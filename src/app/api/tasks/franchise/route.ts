import { NextResponse, NextRequest } from "next/server";
import getDb from "@/app/utils/db";

function parseDateForDb(d: any) {
  if (!d) return null;
  if (typeof d === "string") {
    const trimmed = d.trim();
    const ddmmyyyy = trimmed.match(/^(\d{1,2})[-/](\d{1,2})[-/](\d{4})$/);
    if (ddmmyyyy) {
      return `${ddmmyyyy[3]}-${ddmmyyyy[2].padStart(2, "0")}-${ddmmyyyy[1].padStart(2, "0")}`;
    }
    const yyyymmdd = trimmed.match(/^(\d{4})[-/](\d{1,2})[-/](\d{1,2})$/);
    if (yyyymmdd) {
      return `${yyyymmdd[1]}-${yyyymmdd[2].padStart(2, "0")}-${yyyymmdd[3].padStart(2, "0")}`;
    }
  }
  const date = new Date(d);
  if (!isNaN(date.getTime())) {
    return date.toISOString().split("T")[0];
  }
  return null;
}

export async function GET(request: NextRequest) {
  try {
    const db = await getDb();
    const url = new URL(request.url);
    const projectId = url.searchParams.get("projectId");
    const memberId = url.searchParams.get("memberId");

    let whereConditions: string[] = [];
    let queryParams: any[] = [];

    if (projectId) {
      whereConditions.push("f.CM_Project_ID = ?");
      queryParams.push(projectId);
    }

    if (memberId) {
      whereConditions.push("f.CM_Assigned_Member_ID = ?");
      queryParams.push(memberId);
    }

    const whereClause = whereConditions.length > 0 ? `WHERE ${whereConditions.join(" AND ")}` : "";

    const query = `
      SELECT 
        f.CM_Franchise_Task_ID,
        f.CM_Task_Code,
        f.CM_Project_ID,
        COALESCE(p.CM_Project_Name, 'General Franchise Work') AS CM_Project_Name,
        p.CM_Project_Code,
        f.CM_Title AS CM_Task_Name,
        f.CM_Title,
        f.CM_Assigned_Member_ID,
        u.CM_Full_Name AS Engineer_Name,
        u.CM_Email AS Engineer_Email,
        u.CM_Phone_Number AS Engineer_Phone,
        TRIM(r.CM_Role_Description) AS CM_Role_Description,
        f.CM_Assign_Date,
        f.CM_Due_Date,
        f.CM_Completed_Date,
        COALESCE(f.CM_Status, 'Pending') AS CM_Status,
        COALESCE(f.CM_Follow_Up_Needed, 'No') AS CM_Follow_Up_Needed,
        f.CM_Customer_Name,
        f.CM_Customer_Phone,
        f.CM_Follow_Up_Notes,
        f.CM_Follow_Ups,
        f.CM_Remarks,
        f.CM_Created_By,
        f.CM_Created_At,
        f.CM_Updated_At,
        'Franchise' AS CM_Stage
      FROM ccms_task_franchise f
      LEFT JOIN ccms_users u ON f.CM_Assigned_Member_ID = u.CM_User_ID
      LEFT JOIN ccms_roles_master r ON u.CM_Role_ID = r.CM_Role_ID
      LEFT JOIN ccms_projects p ON f.CM_Project_ID = p.CM_Project_ID
      ${whereClause}
      ORDER BY f.CM_Created_At DESC
    `;

    const [rows]: any = await db.query(query, queryParams);
    return NextResponse.json({ success: true, tasks: Array.isArray(rows) ? rows : [] });
  } catch (error: any) {
    console.error("GET /api/tasks/franchise error:", error);
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  try {
    const db = await getDb();
    const body = await request.json();
    const {
      action,
      franchiseTaskId,
      taskCode,
      title,
      projectId,
      memberId,
      assignDate,
      dueDate,
      remarks,
      status,
      followUpNeeded,
      customerName,
      customerPhone,
      followUpNotes,
      createdBy
    } = body;

    // 1. Create a new Franchise Task
    if (action === "create" || !action) {
      if (!title || !title.trim()) {
        return NextResponse.json({ success: false, error: "Franchise task title is required" }, { status: 400 });
      }
      if (!memberId) {
        return NextResponse.json({ success: false, error: "Assigned member is required" }, { status: 400 });
      }

      const generatedCode = taskCode || `FRN-${Date.now().toString().slice(-6)}`;
      const parsedAssignDate = parseDateForDb(assignDate) || new Date().toISOString().split("T")[0];
      const parsedDueDate = parseDateForDb(dueDate);

      if (parsedDueDate && parsedAssignDate && parsedDueDate < parsedAssignDate) {
        return NextResponse.json(
          { success: false, error: `Due date cannot be earlier than assign date (${parsedAssignDate})` },
          { status: 400 }
        );
      }

      const initialStatus = status || "Pending";
      const parsedCompletedDate = initialStatus === "Completed"
        ? (parseDateForDb(body.completedDate) || new Date().toISOString().split("T")[0])
        : null;

      const [insertRes]: any = await db.query(
        `INSERT INTO ccms_task_franchise 
          (CM_Task_Code, CM_Project_ID, CM_Title, CM_Assigned_Member_ID, CM_Assign_Date, CM_Due_Date, CM_Completed_Date, CM_Remarks, CM_Created_By, CM_Status)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          generatedCode,
          projectId || null,
          title.trim(),
          memberId,
          parsedAssignDate,
          parsedDueDate,
          parsedCompletedDate,
          remarks || null,
          createdBy || "Admin",
          initialStatus
        ]
      );

      return NextResponse.json({
        success: true,
        message: "Franchise task created successfully",
        taskId: insertRes?.insertId,
        taskCode: generatedCode
      });
    }

    // 2. Update status and follow-up details
    if (action === "update") {
      const identifier = franchiseTaskId || taskCode;
      if (!identifier) {
        return NextResponse.json({ success: false, error: "Task identifier is required" }, { status: 400 });
      }

      const isFollowUp = followUpNeeded === true || followUpNeeded === "Yes";
      const finalStatus = isFollowUp ? "Pending" : (status || "Pending");
      const isCompleted = finalStatus === "Completed";
      const completedDate = isCompleted
        ? (parseDateForDb(body.completedDate) || new Date().toISOString().split("T")[0])
        : null;

      const whereCol = franchiseTaskId ? "CM_Franchise_Task_ID = ?" : "CM_Task_Code = ?";

      let primaryName = customerName ? customerName.trim() : null;
      let primaryPhone = customerPhone ? customerPhone.trim() : null;
      let primaryNotes = followUpNotes || null;
      let primaryDate = parseDateForDb(dueDate);
      let followUpsJson: string | null = null;

      if (Array.isArray(body.followUps) && body.followUps.length > 0) {
        const validFollowUps = body.followUps.filter(
          (f: any) => f && (f.name?.trim() || f.phone?.trim() || f.notes?.trim() || f.date?.trim())
        );
        if (validFollowUps.length > 0) {
          primaryName = validFollowUps[0].name?.trim() || null;
          primaryPhone = validFollowUps[0].phone?.trim() || null;
          primaryNotes = validFollowUps[0].notes?.trim() || null;
          if (validFollowUps[0].date) {
            primaryDate = parseDateForDb(validFollowUps[0].date);
          }
          followUpsJson = JSON.stringify(validFollowUps);
        }
      } else if (primaryName || primaryPhone || primaryNotes) {
        followUpsJson = JSON.stringify([{ name: primaryName, phone: primaryPhone, date: primaryDate, notes: primaryNotes }]);
      }

      await db.query(
        `UPDATE ccms_task_franchise 
         SET CM_Status = ?,
             CM_Follow_Up_Needed = ?,
             CM_Customer_Name = ?,
             CM_Customer_Phone = ?,
             CM_Follow_Up_Notes = ?,
             CM_Follow_Ups = ?,
             CM_Due_Date = COALESCE(?, CM_Due_Date),
             CM_Remarks = COALESCE(?, CM_Remarks),
             CM_Completed_Date = ?
         WHERE ${whereCol}`,
        [
          finalStatus,
          isFollowUp ? "Yes" : "No",
          primaryName,
          primaryPhone,
          primaryNotes,
          followUpsJson,
          primaryDate,
          remarks || null,
          completedDate,
          identifier
        ]
      );

      return NextResponse.json({ success: true, message: "Franchise task updated successfully" });
    }

    // 3. Update single follow-up person details & fix follow-up date
    if (action === "update_followup") {
      const identifier = franchiseTaskId || taskCode;
      if (!identifier) {
        return NextResponse.json({ success: false, error: "Task identifier is required" }, { status: 400 });
      }

      const whereCol = franchiseTaskId ? "CM_Franchise_Task_ID = ?" : "CM_Task_Code = ?";
      const [existingRows]: any = await db.query(
        `SELECT CM_Follow_Ups, CM_Customer_Name, CM_Customer_Phone, CM_Follow_Up_Notes, CM_Due_Date 
         FROM ccms_task_franchise WHERE ${whereCol}`,
        [identifier]
      );

      if (!existingRows || existingRows.length === 0) {
        return NextResponse.json({ success: false, error: "Task not found" }, { status: 404 });
      }

      const current = existingRows[0];
      let currentFollowUps: any[] = [];
      if (current.CM_Follow_Ups) {
        try {
          const parsed = typeof current.CM_Follow_Ups === "string" ? JSON.parse(current.CM_Follow_Ups) : current.CM_Follow_Ups;
          if (Array.isArray(parsed)) currentFollowUps = parsed;
        } catch (e) {}
      }

      const idx = typeof body.followUpIndex === "number" ? body.followUpIndex : 0;
      const parsedDate = parseDateForDb(body.date);
      const updatedContact = {
        name: body.name !== undefined ? (body.name || "").trim() : (currentFollowUps[idx]?.name || current.CM_Customer_Name || ""),
        phone: body.phone !== undefined ? (body.phone || "").trim() : (currentFollowUps[idx]?.phone || current.CM_Customer_Phone || ""),
        date: parsedDate !== null ? parsedDate : (currentFollowUps[idx]?.date || (current.CM_Due_Date ? String(current.CM_Due_Date).split("T")[0] : null)),
        notes: body.notes !== undefined ? (body.notes || "").trim() : (currentFollowUps[idx]?.notes || current.CM_Follow_Up_Notes || "")
      };

      if (currentFollowUps.length > idx) {
        currentFollowUps[idx] = updatedContact;
      } else {
        currentFollowUps.push(updatedContact);
      }

      const primaryName = currentFollowUps[0]?.name || null;
      const primaryPhone = currentFollowUps[0]?.phone || null;
      const primaryNotes = currentFollowUps[0]?.notes || null;
      const primaryDate = parseDateForDb(updatedContact.date) || parseDateForDb(currentFollowUps[0]?.date) || parseDateForDb(current.CM_Due_Date);

      await db.query(
        `UPDATE ccms_task_franchise
         SET CM_Follow_Ups = ?,
             CM_Customer_Name = ?,
             CM_Customer_Phone = ?,
             CM_Follow_Up_Notes = ?,
             CM_Due_Date = COALESCE(?, CM_Due_Date),
             CM_Follow_Up_Needed = 'Yes'
         WHERE ${whereCol}`,
        [
          JSON.stringify(currentFollowUps),
          primaryName,
          primaryPhone,
          primaryNotes,
          primaryDate,
          identifier
        ]
      );

      return NextResponse.json({
        success: true,
        message: "Follow-up contact details and date updated successfully",
        followUps: currentFollowUps
      });
    }

    // 4. Delete single follow-up contact
    if (action === "delete_followup") {
      const identifier = franchiseTaskId || taskCode;
      if (!identifier) {
        return NextResponse.json({ success: false, error: "Task identifier is required" }, { status: 400 });
      }

      const whereCol = franchiseTaskId ? "CM_Franchise_Task_ID = ?" : "CM_Task_Code = ?";
      const [existingRows]: any = await db.query(
        `SELECT CM_Follow_Ups, CM_Customer_Name, CM_Customer_Phone, CM_Follow_Up_Notes, CM_Due_Date 
         FROM ccms_task_franchise WHERE ${whereCol}`,
        [identifier]
      );

      if (!existingRows || existingRows.length === 0) {
        return NextResponse.json({ success: false, error: "Task not found" }, { status: 404 });
      }

      const current = existingRows[0];
      let currentFollowUps: any[] = [];
      if (current.CM_Follow_Ups) {
        try {
          const parsed = typeof current.CM_Follow_Ups === "string" ? JSON.parse(current.CM_Follow_Ups) : current.CM_Follow_Ups;
          if (Array.isArray(parsed)) currentFollowUps = parsed;
        } catch (e) {}
      }

      if (currentFollowUps.length === 0 && (current.CM_Customer_Name || current.CM_Customer_Phone || current.CM_Follow_Up_Notes)) {
        currentFollowUps = [{
          name: current.CM_Customer_Name || "",
          phone: current.CM_Customer_Phone || "",
          date: current.CM_Due_Date ? String(current.CM_Due_Date).split("T")[0] : null,
          notes: current.CM_Follow_Up_Notes || ""
        }];
      }

      const idx = typeof body.followUpIndex === "number" ? body.followUpIndex : 0;
      if (idx >= 0 && idx < currentFollowUps.length) {
        currentFollowUps.splice(idx, 1);
      }

      const hasRemaining = currentFollowUps.length > 0;
      const primaryName = hasRemaining ? (currentFollowUps[0]?.name || null) : null;
      const primaryPhone = hasRemaining ? (currentFollowUps[0]?.phone || null) : null;
      const primaryNotes = hasRemaining ? (currentFollowUps[0]?.notes || null) : null;
      const followUpNeeded = hasRemaining ? "Yes" : "No";
      const followUpsJson = hasRemaining ? JSON.stringify(currentFollowUps) : null;

      await db.query(
        `UPDATE ccms_task_franchise
         SET CM_Follow_Ups = ?,
             CM_Customer_Name = ?,
             CM_Customer_Phone = ?,
             CM_Follow_Up_Notes = ?,
             CM_Follow_Up_Needed = ?
         WHERE ${whereCol}`,
        [
          followUpsJson,
          primaryName,
          primaryPhone,
          primaryNotes,
          followUpNeeded,
          identifier
        ]
      );

      return NextResponse.json({
        success: true,
        message: "Follow-up contact deleted successfully",
        followUps: currentFollowUps,
        followUpNeeded
      });
    }

    return NextResponse.json({ success: false, error: "Invalid action" }, { status: 400 });
  } catch (error: any) {
    console.error("POST /api/tasks/franchise error:", error);
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}

export async function DELETE(request: NextRequest) {
  try {
    const db = await getDb();
    const url = new URL(request.url);
    const id = url.searchParams.get("id");

    if (!id) {
      return NextResponse.json({ success: false, error: "Task ID is required" }, { status: 400 });
    }

    await db.query("DELETE FROM ccms_task_franchise WHERE CM_Franchise_Task_ID = ? OR CM_Task_Code = ?", [id, id]);
    return NextResponse.json({ success: true, message: "Franchise task deleted successfully" });
  } catch (error: any) {
    console.error("DELETE /api/tasks/franchise error:", error);
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}

