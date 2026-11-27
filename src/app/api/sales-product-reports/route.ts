import { NextRequest, NextResponse } from 'next/server';
import getDb from '@/app/utils/db';

// Helper for safe JSON response handling BigInts and nulls
function safeJsonResponse(data: any, status = 200) {
  try {
    const serialized = JSON.parse(
      JSON.stringify(data, (key, value) =>
        typeof value === 'bigint' ? Number(value) : value
      )
    );
    return NextResponse.json(serialized, {
      status,
      headers: {
        'Cache-Control': 'no-store, no-cache, must-revalidate, proxy-revalidate'
      }
    });
  } catch (err: any) {
    console.error('JSON Serialization Error:', err);
    return NextResponse.json({ error: 'Serialization Error', details: err.message }, { status: 500 });
  }
}

// Classify a lead into its current stage for a SPECIFIC product.
// Once a customer has a 'Converted' visit/project for this product, they stay in Convert even if later visits have other statuses.
function classifyLeadStage(lead: any, prodVisits: any[], prodProject: any, inConversionTable: boolean) {
  const lastVisit = prodVisits[0] || null;
  const lastVisitStatus = (lastVisit?.CM_Visit_Status || '').trim();
  const projStatus = (prodProject?.CM_Status || '').trim();
  const leadStatus = (lead?.CM_Lead_Status || '').trim();
  const effectiveStatus = lastVisitStatus || projStatus || leadStatus;
  const hasProductStatus = Boolean(lastVisitStatus || projStatus);

  const hasConvertedVisitForProduct = prodVisits.some(
    (v: any) => (v.CM_Visit_Status || '').trim() === 'Converted'
  );

  const isConverted =
    hasConvertedVisitForProduct ||
    projStatus === 'Converted' ||
    (!hasProductStatus && (leadStatus === 'Converted' || inConversionTable));

  const isProposalSent =
    !isConverted &&
    (effectiveStatus === 'Proposal Sent' ||
      (lastVisit ? Number(lastVisit.CM_Proposal_Value) > 0 : Boolean(prodProject?.CM_Proposal_Doc || lead?.CM_Proposal_Doc)));

  const isDemoGiven =
    !isConverted &&
    !isProposalSent &&
    (effectiveStatus === 'Demo Given' ||
      lastVisit?.CM_Demo_Given === 'Yes' ||
      (!hasProductStatus && leadStatus === 'Demo Given'));

  const isFollowup =
    !isConverted &&
    !isProposalSent &&
    !isDemoGiven &&
    ['Follow Up', 'Follow-up Call', 'Follow-up Needed'].includes(effectiveStatus);

  return {
    is_converted: isConverted ? 1 : 0,
    is_proposal_sent: isProposalSent ? 1 : 0,
    is_demo_given: isDemoGiven ? 1 : 0,
    is_followup: isFollowup ? 1 : 0,
    effective_status: isConverted ? 'Converted' : (effectiveStatus || 'New Lead'),
  };
}

export async function GET(request: NextRequest) {
  try {
    const db = await getDb();
    const url = request.nextUrl;
    const productId = url.searchParams.get('productId');
    const leadId = url.searchParams.get('leadId');
    const fromDate = url.searchParams.get('fromDate')?.trim() || '';
    const toDate = url.searchParams.get('toDate')?.trim() || '';

    // Case 1: Fetch single customer details (details, visit history, payments)
    if (leadId) {
      const [leadRows]: any = await db.query(`
        SELECT 
          sl.*,
          u.CM_Full_Name AS Executive_Name,
          ind.CM_Industrial_Name,
          cat.CM_Category_Name,
          sub.CM_Subcategory_Name
        FROM ccms_sales_lead sl
        LEFT JOIN ccms_users u ON sl.CM_Sales_Executive_ID COLLATE utf8mb4_unicode_ci = u.CM_User_ID COLLATE utf8mb4_unicode_ci
        LEFT JOIN ccms_industrial ind ON sl.CM_Industrial_ID = ind.CM_Industrial_ID
        LEFT JOIN ccms_sales_category cat ON sl.CM_Category_ID = cat.CM_Category_ID
        LEFT JOIN ccms_sales_subcategory sub ON sl.CM_Subcategory_ID = sub.CM_Subcategory_ID
        WHERE sl.CM_Lead_ID = ? AND sl.CM_Is_Deleted = 0
        LIMIT 1
      `, [leadId]);

      if (!leadRows || leadRows.length === 0) {
        return safeJsonResponse({ error: 'Customer not found' }, 404);
      }
      const customer = leadRows[0];

      // If productId is provided, filter visit history to only that selected product
      let targetProductName = '';
      if (productId) {
        const [pRows]: any = await db.query(
          'SELECT Product_Name FROM ccms_visit_products WHERE Product_ID = ? LIMIT 1',
          [productId]
        );
        if (pRows && pRows.length > 0) {
          targetProductName = (pRows[0].Product_Name || '').trim();
        }
      }

      // Fetch Visits (filtered by selected product if productId is present)
      let visitFilterSql = '';
      const visitQueryParams: any[] = [leadId];
      if (targetProductName) {
        visitFilterSql = ' AND (sv.CM_Visit_Products = ? OR sv.CM_Visit_Products LIKE ?)';
        visitQueryParams.push(targetProductName, `%${targetProductName}%`);
      }

      const [visits]: any = await db.query(`
        SELECT 
          sv.*,
          u.CM_Full_Name AS Executive_Name
        FROM ccms_sales_visit sv
        LEFT JOIN ccms_users u ON sv.CM_Sales_Executive_ID COLLATE utf8mb4_unicode_ci = u.CM_User_ID COLLATE utf8mb4_unicode_ci
        WHERE sv.CM_Lead_ID = ? AND sv.CM_Is_Deleted = 0 ${visitFilterSql}
        ORDER BY sv.CM_Visit_Date DESC, sv.CM_Visit_ID DESC
      `, visitQueryParams);

      // Fetch Payments
      const [payments]: any = await db.query(`
        SELECT *
        FROM ccms_sales_payment
        WHERE CM_Lead_ID = ? AND CM_Is_Deleted = 0
        ORDER BY CM_Payment_Date DESC, CM_Payment_ID DESC
      `, [leadId]);

      // Fetch Projects
      const [projects]: any = await db.query(`
        SELECT *
        FROM ccms_sales_lead_projects
        WHERE CM_Lead_ID = ? AND CM_Is_Deleted = 0
        ORDER BY CM_Lead_Project_ID DESC
      `, [leadId]);

      // Fetch Conversion record if exists
      const [conversions]: any = await db.query(`
        SELECT sc.*, p.CM_Project_Name, p.CM_Project_Code
        FROM ccms_sales_project_conversion sc
        LEFT JOIN ccms_projects p ON sc.CM_Project_ID COLLATE utf8mb4_unicode_ci = p.CM_Project_ID COLLATE utf8mb4_unicode_ci
        WHERE sc.CM_Lead_ID = ? AND sc.CM_Is_Deleted = 0
        LIMIT 1
      `, [leadId]);

      // Calculate payment totals
      let totalPaid = 0;
      let totalPending = 0;
      (payments || []).forEach((p: any) => {
        const amt = parseFloat(p.CM_Amount || '0') || 0;
        if (p.CM_Payment_Status === 'Paid') {
          totalPaid += amt;
        } else if (p.CM_Payment_Status === 'Pending') {
          totalPending += amt;
        }
      });

      return safeJsonResponse({
        success: true,
        customer,
        visits: visits || [],
        payments: payments || [],
        projects: projects || [],
        conversion: conversions && conversions.length > 0 ? conversions[0] : null,
        paymentSummary: {
          totalPaid,
          totalPending,
          totalTransactions: payments ? payments.length : 0
        }
      });
    }

    // Case 2: Fetch specific product and all associated customers
    if (productId) {
      // Find the product
      const [prodRows]: any = await db.query(`
        SELECT Product_ID, Product_Name, Color_Code, Is_Active
        FROM ccms_visit_products
        WHERE Product_ID = ?
        LIMIT 1
      `, [productId]);

      if (!prodRows || prodRows.length === 0) {
        return safeJsonResponse({ error: 'Product not found' }, 404);
      }
      const product = prodRows[0];
      const targetName = product.Product_Name.trim();

      // Build optional date conditions
      let leadDateCond = '';
      const leadDateParams: any[] = [];
      if (fromDate) {
        leadDateCond += ' AND DATE(CM_Created_At) >= ?';
        leadDateParams.push(fromDate);
      }
      if (toDate) {
        leadDateCond += ' AND DATE(CM_Created_At) <= ?';
        leadDateParams.push(toDate);
      }

      let visitDateCond = '';
      const visitDateParams: any[] = [];
      if (fromDate) {
        visitDateCond += ' AND CM_Visit_Date >= ?';
        visitDateParams.push(fromDate);
      }
      if (toDate) {
        visitDateCond += ' AND CM_Visit_Date <= ?';
        visitDateParams.push(toDate);
      }

      // Find matching lead IDs using UNION for high performance
      const [idRows]: any = await db.query(`
        SELECT DISTINCT CM_Lead_ID FROM ccms_sales_lead WHERE CM_Is_Deleted = 0 AND (CM_Product_Required = ? OR CM_Product_Required LIKE ?) ${leadDateCond}
        UNION
        SELECT DISTINCT CM_Lead_ID FROM ccms_sales_visit WHERE CM_Is_Deleted = 0 AND (CM_Visit_Products = ? OR CM_Visit_Products LIKE ?) ${visitDateCond}
        UNION
        SELECT DISTINCT CAST(CM_Lead_ID AS UNSIGNED) AS CM_Lead_ID FROM ccms_sales_lead_projects WHERE CM_Is_Deleted = 0 AND (CM_Product_Name = ? OR CM_Product_Name LIKE ?) ${leadDateCond}
      `, [
        targetName, `%${targetName}%`, ...leadDateParams,
        targetName, `%${targetName}%`, ...visitDateParams,
        targetName, `%${targetName}%`, ...leadDateParams
      ]);

      const leadIds = (idRows || []).map((r: any) => r.CM_Lead_ID).filter(Boolean);

      let customers: any[] = [];
      if (leadIds.length > 0) {
        let dateCond = '';
        const queryParams: any[] = [targetName, `%${targetName}%`, leadIds];
        if (fromDate) {
          dateCond += ' AND DATE(sl.CM_Created_At) >= ?';
          queryParams.push(fromDate);
        }
        if (toDate) {
          dateCond += ' AND DATE(sl.CM_Created_At) <= ?';
          queryParams.push(toDate);
        }

        const [leads]: any = await db.query(`
          SELECT 
            sl.CM_Lead_ID,
            sl.CM_Client_Name,
            sl.CM_Company_Name,
            sl.CM_Phone,
            sl.CM_Alt_Phone,
            sl.CM_Email,
            sl.CM_City,
            sl.CM_Address,
            sl.CM_Lead_Source,
            sl.CM_Product_Required,
            sl.CM_Expected_Budget,
            sl.CM_Lead_Status,
            sl.CM_Followup_Status,
            sl.CM_Next_Follow_Up_Date,
            sl.CM_Next_Follow_Up_Time,
            sl.CM_Remarks,
            sl.CM_Proposal_Doc,
            sl.CM_Created_At,
            u.CM_Full_Name AS Executive_Name,
            (SELECT COUNT(*) FROM ccms_sales_visit sv_cnt WHERE sv_cnt.CM_Lead_ID = sl.CM_Lead_ID AND sv_cnt.CM_Is_Deleted = 0 AND (sv_cnt.CM_Visit_Products = ? OR sv_cnt.CM_Visit_Products LIKE ?)) AS total_visits,
            (SELECT COALESCE(SUM(sp_pd.CM_Amount), 0) FROM ccms_sales_payment sp_pd WHERE sp_pd.CM_Lead_ID = sl.CM_Lead_ID AND sp_pd.CM_Payment_Status = 'Paid' AND sp_pd.CM_Is_Deleted = 0) AS total_paid,
            (SELECT COALESCE(SUM(sp_pg.CM_Amount), 0) FROM ccms_sales_payment sp_pg WHERE sp_pg.CM_Lead_ID = sl.CM_Lead_ID AND sp_pg.CM_Payment_Status = 'Pending' AND sp_pg.CM_Is_Deleted = 0) AS total_pending
          FROM ccms_sales_lead sl
          LEFT JOIN ccms_users u ON sl.CM_Sales_Executive_ID COLLATE utf8mb4_unicode_ci = u.CM_User_ID COLLATE utf8mb4_unicode_ci
          WHERE sl.CM_Lead_ID IN (?) AND sl.CM_Is_Deleted = 0 ${dateCond}
          ORDER BY sl.CM_Lead_ID DESC
        `, queryParams);

        const [leadVisits]: any = await db.query(`
          SELECT CM_Lead_ID, CM_Visit_Products, CM_Visit_Status, CM_Demo_Given, CM_Proposal_Value
          FROM ccms_sales_visit
          WHERE CM_Lead_ID IN (?) AND CM_Is_Deleted = 0
            AND (CM_Visit_Products = ? OR CM_Visit_Products LIKE ?)
          ORDER BY CM_Visit_Date DESC, CM_Visit_ID DESC
        `, [leadIds, targetName, `%${targetName}%`]);

        const [leadProjs]: any = await db.query(`
          SELECT CM_Lead_ID, CM_Product_Name, CM_Status, CM_Proposal_Doc
          FROM ccms_sales_lead_projects
          WHERE CM_Lead_ID IN (?) AND CM_Is_Deleted = 0
            AND (CM_Product_Name = ? OR CM_Product_Name LIKE ?)
          ORDER BY CM_Lead_Project_ID DESC
        `, [leadIds, targetName, `%${targetName}%`]);

        const [leadConversions]: any = await db.query(`
          SELECT CM_Lead_ID
          FROM ccms_sales_project_conversion
          WHERE CM_Lead_ID IN (?) AND CM_Is_Deleted = 0
        `, [leadIds]);

        const convLeadSet = new Set((leadConversions || []).map((r: any) => Number(r.CM_Lead_ID)));
        const prodVisitsMap = new Map<number, any[]>();
        for (const v of leadVisits || []) {
          const lid = Number(v.CM_Lead_ID);
          if (!prodVisitsMap.has(lid)) {
            prodVisitsMap.set(lid, []);
          }
          prodVisitsMap.get(lid)!.push(v);
        }
        const prodProjMap = new Map<number, any>();
        for (const lp of leadProjs || []) {
          const lid = Number(lp.CM_Lead_ID);
          if (!prodProjMap.has(lid)) {
            prodProjMap.set(lid, lp);
          }
        }

        customers = (leads || []).map((lead: any) => {
          const lid = Number(lead.CM_Lead_ID);
          const pVisits = prodVisitsMap.get(lid) || [];
          const prodProj = prodProjMap.get(lid) || null;
          const stage = classifyLeadStage(lead, pVisits, prodProj, convLeadSet.has(lid));
          return {
            ...lead,
            is_converted: stage.is_converted,
            is_proposal_sent: stage.is_proposal_sent,
            is_demo_given: stage.is_demo_given,
            is_followup: stage.is_followup,
            last_visit_status: stage.effective_status,
          };
        });

        customers.sort((a: any, b: any) => {
          const aStatus = (a.last_visit_status || a.CM_Lead_Status || '').trim().toLowerCase();
          const bStatus = (b.last_visit_status || b.CM_Lead_Status || '').trim().toLowerCase();
          const aLast = aStatus === 'not interested' || aStatus === 'rejected' ? 1 : 0;
          const bLast = bStatus === 'not interested' || bStatus === 'rejected' ? 1 : 0;
          return aLast - bLast;
        });
      }

      // Compute counts
      const totalCustomers = customers.length;
      const convertedCount = customers.filter(c => c.is_converted === 1).length;
      const demoCount = customers.filter(c => c.is_demo_given === 1).length;
      const proposalCount = customers.filter(c => c.is_proposal_sent === 1).length;
      const followupCount = customers.filter(c => c.is_followup === 1).length;

      return safeJsonResponse({
        success: true,
        product,
        counts: {
          totalCustomers,
          convertedCount,
          demoCount,
          proposalCount,
          followupCount
        },
        customers
      });
    }

    // Case 3: Fetch list of all products with counts & high-level summary
    const [products]: any = await db.query(`
      SELECT Product_ID, Product_Name, Color_Code, Is_Active 
      FROM ccms_visit_products 
      WHERE Is_Active = 1 
      ORDER BY Product_Name ASC
    `);

    // Fetch leads
    const [leads]: any = await db.query(`
      SELECT CM_Lead_ID, CM_Product_Required, CM_Lead_Status, CM_Proposal_Doc, DATE(CM_Created_At) AS created_date
      FROM ccms_sales_lead 
      WHERE CM_Is_Deleted = 0
    `);

    // Fetch visits
    let visitSql = `
      SELECT CM_Lead_ID, CM_Visit_Products, CM_Demo_Given, CM_Visit_Status, CM_Proposal_Value, CM_Visit_Date
      FROM ccms_sales_visit 
      WHERE CM_Is_Deleted = 0
    `;
    const visitParams: any[] = [];
    if (fromDate) {
      visitSql += ' AND CM_Visit_Date >= ?';
      visitParams.push(fromDate);
    }
    if (toDate) {
      visitSql += ' AND CM_Visit_Date <= ?';
      visitParams.push(toDate);
    }
    visitSql += ' ORDER BY CM_Visit_Date DESC, CM_Visit_ID DESC';
    const [visits]: any = await db.query(visitSql, visitParams);

    // Fetch lead projects
    const [leadProjects]: any = await db.query(`
      SELECT CM_Lead_ID, CM_Product_Name, CM_Status, CM_Proposal_Doc 
      FROM ccms_sales_lead_projects 
      WHERE CM_Is_Deleted = 0
      ORDER BY CM_Lead_Project_ID DESC
    `);

    // Fetch conversions
    const [conversions]: any = await db.query(`
      SELECT CM_Lead_ID 
      FROM ccms_sales_project_conversion 
      WHERE CM_Is_Deleted = 0
    `);

    const convSet = new Set((conversions || []).map((c: any) => Number(c.CM_Lead_ID)));

    // Group visits by leadId
    const visitsByLead = new Map<number, any[]>();
    for (const v of visits || []) {
      const lid = Number(v.CM_Lead_ID);
      if (!visitsByLead.has(lid)) visitsByLead.set(lid, []);
      visitsByLead.get(lid)!.push(v);
    }

    // Group lead projects by leadId
    const lpByLead = new Map<number, any[]>();
    for (const lp of leadProjects || []) {
      const lid = Number(lp.CM_Lead_ID);
      if (!lpByLead.has(lid)) lpByLead.set(lid, []);
      lpByLead.get(lid)!.push(lp);
    }

    const allCustomerSet = new Set<number>();
    const allConvertedSet = new Set<number>();
    const allDemoSet = new Set<number>();
    const allProposalSet = new Set<number>();
    const allFollowupSet = new Set<number>();

    const productList = (products || []).map((p: any) => {
      const pName = p.Product_Name.trim().toLowerCase();

      const matchedLeadIds = new Set<number>();
      const demoLeadIds = new Set<number>();
      const proposalLeadIds = new Set<number>();
      const convertedLeadIds = new Set<number>();
      const followupLeadIds = new Set<number>();

      for (const l of leads || []) {
        const lid = Number(l.CM_Lead_ID);
        const vList = visitsByLead.get(lid) || [];

        if (fromDate || toDate) {
          const cDate = l.created_date ? String(l.created_date).slice(0, 10) : '';
          const leadInDateRange =
            Boolean(cDate) &&
            (!fromDate || cDate >= fromDate) &&
            (!toDate || cDate <= toDate);
          if (!leadInDateRange && vList.length === 0) {
            continue;
          }
        }

        const lProd = (l.CM_Product_Required || '').toLowerCase();
        let matched = lProd.includes(pName);

        if (!matched) {
          for (const v of vList) {
            const vProd = (v.CM_Visit_Products || '').toLowerCase();
            if (vProd.includes(pName)) {
              matched = true;
              break;
            }
          }
        }

        if (!matched) {
          const lpList = lpByLead.get(lid) || [];
          for (const lp of lpList) {
            const lpProd = (lp.CM_Product_Name || '').toLowerCase();
            if (lpProd.includes(pName)) {
              matched = true;
              break;
            }
          }
        }

        if (matched) {
          matchedLeadIds.add(lid);
          allCustomerSet.add(lid);

          const prodVisits = vList.filter((v: any) => (v.CM_Visit_Products || '').toLowerCase().includes(pName));
          const lpList = lpByLead.get(lid) || [];
          const prodProj = lpList.find((lp: any) => (lp.CM_Product_Name || '').toLowerCase().includes(pName)) || null;
          const stage = classifyLeadStage(l, prodVisits, prodProj, convSet.has(lid));

          if (stage.is_converted) {
            convertedLeadIds.add(lid);
            allConvertedSet.add(lid);
          }
          if (stage.is_demo_given) {
            demoLeadIds.add(lid);
            allDemoSet.add(lid);
          }
          if (stage.is_proposal_sent) {
            proposalLeadIds.add(lid);
            allProposalSet.add(lid);
          }
          if (stage.is_followup) {
            followupLeadIds.add(lid);
            allFollowupSet.add(lid);
          }
        }
      }

      return {
        Product_ID: p.Product_ID,
        Product_Name: p.Product_Name,
        Color_Code: p.Color_Code || 'blue',
        Is_Active: p.Is_Active,
        totalCustomers: matchedLeadIds.size,
        convertedCount: convertedLeadIds.size,
        demoCount: demoLeadIds.size,
        proposalCount: proposalLeadIds.size,
        followupCount: followupLeadIds.size
      };
    });

    return safeJsonResponse({
      success: true,
      summary: {
        totalProducts: productList.length,
        totalCustomers: allCustomerSet.size,
        totalConverted: allConvertedSet.size,
        totalDemos: allDemoSet.size,
        totalProposals: allProposalSet.size,
        totalFollowups: allFollowupSet.size
      },
      products: productList
    });
  } catch (error: any) {
    console.error('Error in sales-product-reports API:', error);
    return safeJsonResponse({ error: 'Failed to generate product report', details: error.message }, 500);
  }
}
