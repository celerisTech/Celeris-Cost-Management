// src/app/api/milestones/route.ts

import { NextResponse, NextRequest } from "next/server";
import getDb from "@/app/utils/db";

function parseDateForDb(d: any) {
  if (!d) return null;
  if (typeof d === 'string') {
    const trimmed = d.trim();
    const ddmmyyyy = trimmed.match(/^(\d{1,2})[-/](\d{1,2})[-/](\d{4})$/);
    if (ddmmyyyy) {
      return `${ddmmyyyy[3]}-${ddmmyyyy[2].padStart(2, '0')}-${ddmmyyyy[1].padStart(2, '0')}`;
    }
    const yyyymmdd = trimmed.match(/^(\d{4})[-/](\d{1,2})[-/](\d{1,2})$/);
    if (yyyymmdd) {
      return `${yyyymmdd[1]}-${yyyymmdd[2].padStart(2, '0')}-${yyyymmdd[3].padStart(2, '0')}`;
    }
  }
  const date = new Date(d);
  if (!isNaN(date.getTime())) {
    return date.toISOString().split('T')[0];
  }
  return null;
}

export async function GET(request: NextRequest) {
  try {
    const db = await getDb();
    const url = new URL(request.url);
    const projectId = url.searchParams.get('projectId');
    const milestoneId = url.searchParams.get('milestoneId');

    if (milestoneId) {
      // Get single milestone
      const [milestone] = await db.query(
        `SELECT * FROM ccms_milestone WHERE CM_Milestone_ID = ?`,
        [milestoneId]
      );

      if (Array.isArray(milestone) && milestone.length > 0) {
        const res = NextResponse.json(milestone[0]);
        res.headers.set('Cache-Control', 'no-store');
        return res;
      } else {
        const res = NextResponse.json({ error: "Milestone not found." }, { status: 404 });
        res.headers.set('Cache-Control', 'no-store');
        return res;
      }
    } else if (projectId) {
      // Get all milestones for a project
      const [milestones] = await db.query(
        `SELECT * FROM ccms_milestone WHERE CM_Project_ID = ? ORDER BY CM_Planned_Start_Date ASC`,
        [projectId]
      );

      const res = NextResponse.json(milestones);
      res.headers.set('Cache-Control', 'no-store');
      return res;
    } else {
      const res = NextResponse.json({ error: "Project ID or Milestone ID is required." }, { status: 400 });
      res.headers.set('Cache-Control', 'no-store');
      return res;
    }
  } catch (error: any) {
    console.error('Error fetching milestones:', error);
    const res = NextResponse.json(
      { error: 'Failed to fetch milestones.' },
      { status: 500 }
    );
    res.headers.set('Cache-Control', 'no-store');
    return res;
  }
}

export async function POST(request: Request) {
  const url = new URL(request.url);
  let method = url.searchParams.get("_method");
  let body: any = null;

  if (!method) {
    const clonedRequest = request.clone();
    try {
      body = await clonedRequest.json();
      method = body?._method;
    } catch (e) {
      // Ignored
    }
  }

  if (method === "DELETE") {
    const milestoneId = (body && body.id) || url.searchParams.get('milestoneId');
    if (!milestoneId) {
      return NextResponse.json({ error: 'Milestone ID is required for deletion' }, { status: 400 });
    }

    try {
      const db = await getDb();

      // Check if milestone is used in ccms_task_master table
      const [tasks]: any = await db.query(
        `SELECT COUNT(*) as count FROM ccms_task_master WHERE CM_Milestone_ID = ?`,
        [milestoneId]
      );
      const taskCount = Array.isArray(tasks) && tasks.length > 0 ? tasks[0].count : 0;

      if (taskCount > 0) {
        return NextResponse.json(
          { error: 'Cannot delete milestone because it has tasks associated with it' },
          { status: 400 }
        );
      }

      await db.query(
        `DELETE FROM ccms_milestone WHERE CM_Milestone_ID = ?`,
        [milestoneId]
      );

      return NextResponse.json({ success: true, message: 'Milestone deleted successfully' });
    } catch (err: any) {
      console.error('Error deleting milestone:', err);
      return NextResponse.json(
        { error: 'Failed to delete milestone', details: err.message },
        { status: 500 }
      );
    }
  }

  if (method === "PUT") return PUT(request);

  try {
    const db = await getDb();
    const body = await request.json();

    // Validate required fields: Project ID and Milestone Name
    let projectId = body.CM_Project_ID;
    const milestoneName = body.CM_Milestone_Name;

    if (!projectId) {
      // Fallback: check if we can get the latest project if user is currently creating one
      const [latestProj]: any = await db.query(
        `SELECT CM_Project_ID FROM ccms_projects ORDER BY CM_Created_At DESC LIMIT 1`
      );
      if (Array.isArray(latestProj) && latestProj.length > 0) {
        projectId = latestProj[0].CM_Project_ID;
      }
    }

    if (!projectId || !milestoneName) {
      const missing: string[] = [];
      if (!projectId) missing.push("CM_Project_ID");
      if (!milestoneName) missing.push("CM_Milestone_Name");
      const res = NextResponse.json({ error: `Missing required fields: ${missing.join(', ')}`, missing }, { status: 400 });
      res.headers.set('Cache-Control', 'no-store');
      return res;
    }

    const createdBy = body.CM_Created_By || body.CM_Uploaded_By || 'Admin';
    const uploadedBy = body.CM_Uploaded_By || createdBy;

    // Format dates for MySQL
    let startDate = parseDateForDb(body.CM_Planned_Start_Date);
    let endDate = parseDateForDb(body.CM_Planned_End_Date);

    if (startDate && endDate && endDate < startDate) {
      const res = NextResponse.json({ error: "Milestone Planned End Date must be on or after Planned Start Date" }, { status: 400 });
      res.headers.set('Cache-Control', 'no-store');
      return res;
    }

    if (!startDate) {
      startDate = new Date().toISOString().split('T')[0];
    }
    if (!endDate) {
      endDate = startDate;
    }

    // Insert the milestone
    const [insertResult]: any = await db.query(
      `INSERT INTO ccms_milestone (
         CM_Project_ID, CM_Milestone_Name, CM_Description,
        CM_Planned_Start_Date, CM_Planned_End_Date, CM_Status, CM_Percentage_Weightage,
        CM_Created_By, CM_Created_At, CM_Uploaded_By, CM_Uploaded_At
      ) VALUES ( ?, ?, ?, ?, ?, ?, ?, ?, NOW(), ?, NOW())`,
      [
        projectId,
        milestoneName,
        body.CM_Description || null,
        startDate,
        endDate,
        body.CM_Status || 'Not Started',
        body.CM_Percentage_Weightage || 0,
        createdBy,
        uploadedBy
      ]
    );

    // Get the inserted ID
    const [rows]: any = await db.query(
      `SELECT CM_Milestone_ID FROM ccms_milestone WHERE CM_Project_ID = ? ORDER BY CM_Milestone_ID DESC LIMIT 1`,
      [projectId]
    );

    const newMilestoneId = (Array.isArray(rows) && rows.length > 0) ? rows[0].CM_Milestone_ID : (insertResult?.insertId || null);

    const res = NextResponse.json({
      success: true,
      message: "Milestone created successfully.",
      CM_Milestone_ID: newMilestoneId
    }, { status: 201 });
    res.headers.set('Cache-Control', 'no-store');
    return res;
  } catch (error: any) {
    console.error("Error creating milestone:", error);
    const res = NextResponse.json(
      { error: "Failed to create milestone.", details: error.message },
      { status: 500 }
    );
    res.headers.set('Cache-Control', 'no-store');
    return res;
  }
}

async function PUT(request: Request) {
  try {
    const db = await getDb();
    const body = await request.json();

    const { CM_Milestone_ID } = body;

    if (!CM_Milestone_ID) {
      const res = NextResponse.json(
        { error: 'Milestone ID is required for updates.' },
        { status: 400 }
      );
      res.headers.set('Cache-Control', 'no-store');
      return res;
    }

    // Format dates
    let startDate = parseDateForDb(body.CM_Planned_Start_Date);
    let endDate = parseDateForDb(body.CM_Planned_End_Date);

    if (startDate && endDate && endDate < startDate) {
      const res = NextResponse.json({ error: "Milestone Planned End Date must be on or after Planned Start Date" }, { status: 400 });
      res.headers.set('Cache-Control', 'no-store');
      return res;
    }

    const uploadedBy = body.CM_Uploaded_By || body.CM_Created_By || 'Admin';

    // Update milestone
    await db.query(
      `UPDATE ccms_milestone SET
        CM_Project_ID = ?,
        CM_Milestone_Name = ?,
        CM_Description = ?,
        CM_Planned_Start_Date = ?,
        CM_Planned_End_Date = ?,
        CM_Status = ?,
        CM_Percentage_Weightage = ?,
        CM_Uploaded_By = ?,
        CM_Uploaded_At = NOW()
      WHERE CM_Milestone_ID = ?`,
      [
        body.CM_Project_ID,
        body.CM_Milestone_Name,
        body.CM_Description || null,
        startDate,
        endDate,
        body.CM_Status || 'Not Started',
        body.CM_Percentage_Weightage || 0,
        uploadedBy,
        CM_Milestone_ID
      ]
    );

    const res = NextResponse.json(
      { success: true, message: "Milestone updated successfully.", CM_Milestone_ID },
      { status: 200 }
    );
    res.headers.set('Cache-Control', 'no-store');
    return res;
  } catch (error: any) {
    console.error("Error updating milestone:", error);
    const res = NextResponse.json(
      { error: "Failed to update milestone.", details: error.message },
      { status: 500 }
    );
    res.headers.set('Cache-Control', 'no-store');
    return res;
  }
}
