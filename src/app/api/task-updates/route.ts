// src/app/api/task-updates/route.ts
import { NextResponse, NextRequest } from "next/server";
import getDb from "@/app/utils/db";

export async function GET(request: NextRequest) {
  try {
    const db = await getDb();
    const url = new URL(request.url);
    const taskId = url.searchParams.get('taskId');
    const projectId = url.searchParams.get('projectId');

    if (!taskId && !projectId) {
      const res = NextResponse.json({ error: 'Either taskId or projectId is required' }, { status: 400 });
      res.headers.set('Cache-Control', 'no-store');
      return res;
    }

    let query = `
      SELECT 
        tu.CM_Update_ID,
        tu.CM_Task_ID,
        t.CM_Task_Name,
        t.CM_Is_Active,
        tu.CM_Project_ID,
        tu.CM_Engineer_ID,
        u.CM_Full_Name AS Engineer_Name,
        tu.CM_Update_Date,
        tu.CM_Status,
        tu.CM_Remarks,
        tu.CM_Work_Hours,
        tu.CM_Image_URL,
        tu.CM_Uploaded_At,
        tu.CM_Uploaded_By,
        up.CM_Full_Name AS Uploaded_By_Name
      FROM 
        ccms_task_update tu
      LEFT JOIN 
        ccms_users u ON tu.CM_Engineer_ID = u.CM_User_ID
      LEFT JOIN 
        ccms_users up ON tu.CM_Uploaded_By = up.CM_User_ID
      LEFT JOIN
        ccms_task_master t ON tu.CM_Task_ID = t.CM_Task_ID
      WHERE 
    `;

    let params = [];

    if (taskId) {
      query += `tu.CM_Task_ID = ?`;
      params.push(taskId);
    } else {
      query += `tu.CM_Project_ID = ?`;
      params.push(projectId);
    }

    query += ` ORDER BY tu.CM_Update_Date DESC`;

    const [updates] = await db.query(query, params);
    const res = NextResponse.json(updates);
    res.headers.set('Cache-Control', 'no-store');
    return res;
  } catch (error: any) {
    console.error('Error fetching task updates:', error);
    const res = NextResponse.json(
      { error: 'Failed to fetch task updates', details: error.message },
      { status: 500 }
    );
    res.headers.set('Cache-Control', 'no-store');
    return res;
  }
}

export async function POST(request: Request) {
  try {
    const db = await getDb();
    const body = await request.json();

    let {
      CM_Task_ID,
      CM_Project_ID,
      CM_Engineer_ID,
      CM_Status,
      CM_Remarks,
      CM_Work_Hours,
      CM_Image_URL,
      CM_Uploaded_By,
      CM_Update_Date
    } = body;

    if (!CM_Task_ID) {
      return NextResponse.json({ error: "Task ID is required" }, { status: 400 });
    }

    if (!CM_Status) {
      return NextResponse.json({ error: "Status is required" }, { status: 400 });
    }

    // Normalize status to standard values
    let normalizedStatus = typeof CM_Status === 'string' ? CM_Status.trim() : String(CM_Status);
    if (normalizedStatus === 'Not Started' || normalizedStatus === 'Not Updated') {
      normalizedStatus = 'Pending';
    }
    if (!['Pending', 'In Progress', 'Completed', 'On Hold', 'Delayed'].includes(normalizedStatus)) {
      normalizedStatus = 'In Progress';
    }
    CM_Status = normalizedStatus;

    // Disallow update if task is already assigned for testing
    const [testRows]: any = await db.query(
      `SELECT CM_Testing_ID, CM_Tester_ID FROM ccms_task_testing WHERE CM_Task_ID = ?`,
      [CM_Task_ID]
    );
    if (Array.isArray(testRows) && testRows.length > 0 && testRows[0].CM_Tester_ID) {
      return NextResponse.json(
        { error: "Cannot add development update because this task has already been assigned for testing" },
        { status: 400 }
      );
    }

    // Lookup task from ccms_task_master if project or engineer is missing
    if (!CM_Project_ID || !CM_Engineer_ID) {
      const [taskRows]: any = await db.query(
        "SELECT CM_Project_ID, CM_Engineer_ID FROM ccms_task_master WHERE CM_Task_ID = ?",
        [CM_Task_ID]
      );
      if (taskRows && taskRows.length > 0) {
        if (!CM_Project_ID) CM_Project_ID = taskRows[0].CM_Project_ID;
        if (!CM_Engineer_ID) CM_Engineer_ID = taskRows[0].CM_Engineer_ID;
      }
    }

    // Default uploaded by to engineer or fallback user if missing
    if (!CM_Uploaded_By) {
      CM_Uploaded_By = CM_Engineer_ID || "USR000001";
    }

    if (!CM_Project_ID) {
      return NextResponse.json({ error: "Project ID is required" }, { status: 400 });
    }

    let updateDate = null;
    if (CM_Update_Date) {
      if (typeof CM_Update_Date === 'string') {
        updateDate = CM_Update_Date.split('T')[0];
      } else if (CM_Update_Date instanceof Date) {
        updateDate = CM_Update_Date.toISOString().split('T')[0];
      }
    }

    const workHours = CM_Work_Hours !== undefined && CM_Work_Hours !== null && CM_Work_Hours !== ''
      ? parseFloat(CM_Work_Hours)
      : null;

    // Insert with NULL ID → trigger will auto-generate CM_Update_ID
    await db.query(
      `INSERT INTO ccms_task_update (
        CM_Update_ID, CM_Task_ID, CM_Project_ID, CM_Engineer_ID,
        CM_Update_Date, CM_Status, CM_Remarks, CM_Work_Hours, 
        CM_Image_URL, CM_Uploaded_By, CM_Uploaded_At
      ) VALUES (NULL, ?, ?, ?, COALESCE(?, NOW()), ?, ?, ?, ?, ?, NOW())`,
      [
        CM_Task_ID,
        CM_Project_ID,
        CM_Engineer_ID || null,
        updateDate,
        CM_Status,
        CM_Remarks || null,
        workHours,
        CM_Image_URL || null,
        CM_Uploaded_By
      ]
    );

    const res = NextResponse.json({ success: true, message: "Task update added successfully" }, { status: 201 });
    res.headers.set('Cache-Control', 'no-store');
    return res;
  } catch (error: any) {
    console.error("Error adding task update:", error);
    const res = NextResponse.json({ error: "Failed to add task update", details: error.message }, { status: 500 });
    res.headers.set('Cache-Control', 'no-store');
    return res;
  }
}

export async function DELETE(request: Request) {
  try {
    const db = await getDb();
    const url = new URL(request.url);
    let updateId = url.searchParams.get('updateId');

    if (!updateId) {
      try {
        const body = await request.json();
        updateId = body?.updateId || body?.CM_Update_ID;
      } catch {}
    }

    if (!updateId) {
      return NextResponse.json({ error: "Update ID is required" }, { status: 400 });
    }

    // Try deleting attached image file if local
    try {
      const [rows]: any = await db.query(
        "SELECT CM_Image_URL FROM ccms_task_update WHERE CM_Update_ID = ?",
        [updateId]
      );
      if (rows && rows.length > 0 && rows[0].CM_Image_URL) {
        const imgUrl = rows[0].CM_Image_URL;
        if (!imgUrl.startsWith('data:image') && !imgUrl.startsWith('http')) {
          const fs = await import("fs/promises");
          const path = await import("path");
          const filePath = path.join(process.cwd(), "public", imgUrl.replace(/^\//, ''));
          await fs.unlink(filePath).catch(() => {});
        }
      }
    } catch (e) {
      console.warn("Could not remove update image file:", e);
    }

    const [result]: any = await db.query(
      "DELETE FROM ccms_task_update WHERE CM_Update_ID = ?",
      [updateId]
    );

    if (result.affectedRows === 0) {
      return NextResponse.json({ error: "Task update not found" }, { status: 404 });
    }

    const res = NextResponse.json({ success: true, message: "Task update deleted successfully" });
    res.headers.set('Cache-Control', 'no-store');
    return res;
  } catch (error: any) {
    console.error("Error deleting task update:", error);
    const res = NextResponse.json({ error: "Failed to delete task update", details: error.message }, { status: 500 });
    res.headers.set('Cache-Control', 'no-store');
    return res;
  }
}
