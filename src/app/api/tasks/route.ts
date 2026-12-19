// src/app/api/tasks/route.ts

import { NextResponse, NextRequest } from "next/server";
import getDb from "@/app/utils/db";

function parseDateForDb(d: any) {
  if (!d) return null;
  if (typeof d === 'string') {
    const trimmed = d.trim();
    const ddmmyyyy = trimmed.match(/^(\d{1,2})[-/](\d{1,2})[-/](\d{4})$/);
    if (ddmmyyyy) {
      const yr = parseInt(ddmmyyyy[3], 10);
      if (yr < 2000) return null;
      return `${ddmmyyyy[3]}-${ddmmyyyy[2].padStart(2, '0')}-${ddmmyyyy[1].padStart(2, '0')}`;
    }
    const yyyymmdd = trimmed.match(/^(\d{4})[-/](\d{1,2})[-/](\d{1,2})$/);
    if (yyyymmdd) {
      const yr = parseInt(yyyymmdd[1], 10);
      if (yr < 2000) return null;
      return `${yyyymmdd[1]}-${yyyymmdd[2].padStart(2, '0')}-${yyyymmdd[3].padStart(2, '0')}`;
    }
  }
  const date = new Date(d);
  if (!isNaN(date.getTime())) {
    const yr = date.getFullYear();
    if (yr < 2000) return null;
    return `${yr}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
  }
  return null;
}

function validateTaskDates(assignDateStr: string | null, dueDateStr: string | null, isNew: boolean = true) {
  if (!assignDateStr) return "Assign date is required and must be a valid date.";
  if (!dueDateStr) return "Due date is required and must be a valid date.";

  const aMatch = assignDateStr.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  const dMatch = dueDateStr.match(/^(\d{4})-(\d{2})-(\d{2})$/);

  if (!aMatch || !dMatch) {
    return "Invalid date format. Expected YYYY-MM-DD with 4-digit year.";
  }

  const aYear = parseInt(aMatch[1], 10);
  const dYear = parseInt(dMatch[1], 10);

  if (aYear < 2000 || dYear < 2000) {
    return "Please enter a valid 4-digit year (year 2000 or later).";
  }

  // Due date must be on or after assign date
  if (dueDateStr < assignDateStr) {
    return "Due date must be on or after the assign date.";
  }

  return null;
}

export async function GET(request: NextRequest) {
  try {
    const db = await getDb();
    const url = new URL(request.url);
    const projectId = url.searchParams.get('projectId');
    const taskId = url.searchParams.get('taskId');
    const milestoneId = url.searchParams.get('milestoneId');

    if (taskId) {
      // Get a single task by ID
      const [task] = await db.query(`
        SELECT 
          t.*,
          u.CM_Full_Name AS Engineer_Name,
          m.CM_Milestone_Name,
          test.CM_Testing_ID,
          test.CM_Tester_ID,
          u_test.CM_Full_Name AS Tester_Name,
          test.CM_Testing_Status,
          dep.CM_Deployment_ID,
          dep.CM_Deployment_Status
        FROM 
          ccms_task_master t
        LEFT JOIN 
          ccms_users u ON t.CM_Engineer_ID = u.CM_User_ID
        LEFT JOIN
          ccms_milestone m ON t.CM_Milestone_ID = m.CM_Milestone_ID
        LEFT JOIN (
          SELECT CM_Task_ID, CM_Testing_ID, CM_Tester_ID, CM_Testing_Status
          FROM ccms_task_testing
          WHERE CM_Task_ID = ?
          ORDER BY CM_Testing_ID DESC
          LIMIT 1
        ) test ON t.CM_Task_ID = test.CM_Task_ID
        LEFT JOIN ccms_users u_test ON test.CM_Tester_ID = u_test.CM_User_ID
        LEFT JOIN (
          SELECT CM_Task_ID, CM_Deployment_ID, CM_Deployment_Status
          FROM ccms_task_deployment
          WHERE CM_Task_ID = ?
          ORDER BY CM_Deployment_ID DESC
          LIMIT 1
        ) dep ON t.CM_Task_ID = dep.CM_Task_ID
        WHERE 
          t.CM_Task_ID = ?
      `, [taskId, taskId, taskId]);

      if (task && Array.isArray(task) && task.length > 0) {
        const res = NextResponse.json(task[0]);
        res.headers.set('Cache-Control', 'no-store');
        return res;
      } else {
        const res = NextResponse.json({ error: "Task not found" }, { status: 404 });
        res.headers.set('Cache-Control', 'no-store');
        return res;
      }
    } else if (milestoneId) {
      // Get tasks for a specific milestone
      const [tasks] = await db.query(`
        SELECT 
          t.CM_Task_ID,
          t.CM_Task_Name,
          t.CM_Task_Type,
          t.CM_Milestone_ID,
          t.CM_Engineer_ID,
          u.CM_Full_Name AS Engineer_Name,
          t.CM_Assign_Date,
          t.CM_Due_Date,
          t.CM_Is_Active,
          t.CM_Image_URL,
          t.CM_Created_At,
          t.CM_Created_By
        FROM 
          ccms_task_master t
        LEFT JOIN 
          ccms_users u ON t.CM_Engineer_ID = u.CM_User_ID
        WHERE 
          t.CM_Milestone_ID = ?
        ORDER BY 
          t.CM_Due_Date ASC, 
          t.CM_Task_Name ASC
      `, [milestoneId]);

      return NextResponse.json(tasks);
    } else if (projectId) {
      // Get all tasks for a project
      const [tasks] = await db.query(`
           SELECT 
            t.CM_Task_ID,
            t.CM_Task_Name,
            t.CM_Task_Type,
            t.CM_Milestone_ID,
            m.CM_Milestone_Name,
            m.CM_Status AS CM_Milestone_Status,
            m.CM_Planned_Start_Date AS CM_Milestone_Start_Date,
            m.CM_Planned_End_Date AS CM_Milestone_End_Date,
            t.CM_Engineer_ID,
            u.CM_Full_Name AS Engineer_Name,
            t.CM_Assign_Date,
            t.CM_Due_Date,
            t.CM_Is_Active,
            t.CM_Image_URL,
            t.CM_Created_At,
            t.CM_Created_By,
            test.CM_Testing_ID,
            test.CM_Tester_ID,
            u_test.CM_Full_Name AS Tester_Name,
            test.CM_Testing_Status,
            dep.CM_Deployment_ID,
            dep.CM_Deployment_Status
          FROM 
            ccms_task_master t
          LEFT JOIN 
            ccms_users u ON t.CM_Engineer_ID = u.CM_User_ID
          LEFT JOIN
            ccms_milestone m ON t.CM_Milestone_ID = m.CM_Milestone_ID
          LEFT JOIN (
            SELECT tt.CM_Task_ID, MAX(tt.CM_Testing_ID) AS MaxTestID
            FROM ccms_task_testing tt
            INNER JOIN ccms_task_master tm ON tt.CM_Task_ID = tm.CM_Task_ID
            WHERE tm.CM_Project_ID = ?
            GROUP BY tt.CM_Task_ID
          ) latest_test ON t.CM_Task_ID = latest_test.CM_Task_ID
          LEFT JOIN ccms_task_testing test ON latest_test.MaxTestID = test.CM_Testing_ID
          LEFT JOIN ccms_users u_test ON test.CM_Tester_ID = u_test.CM_User_ID
          LEFT JOIN (
            SELECT td.CM_Task_ID, MAX(td.CM_Deployment_ID) AS MaxDepID
            FROM ccms_task_deployment td
            INNER JOIN ccms_task_master tm ON td.CM_Task_ID = tm.CM_Task_ID
            WHERE tm.CM_Project_ID = ?
            GROUP BY td.CM_Task_ID
          ) latest_dep ON t.CM_Task_ID = latest_dep.CM_Task_ID
          LEFT JOIN ccms_task_deployment dep ON latest_dep.MaxDepID = dep.CM_Deployment_ID
          WHERE 
            t.CM_Project_ID = ?
          ORDER BY 
            m.CM_Planned_Start_Date ASC,
            t.CM_Due_Date ASC, 
            t.CM_Task_Name ASC
      `, [projectId, projectId, projectId]);

      const res = NextResponse.json(tasks);
      res.headers.set('Cache-Control', 'no-store');
      return res;
    } else {
      const res = NextResponse.json({ error: "Project ID, Milestone ID, or Task ID is required" }, { status: 400 });
      res.headers.set('Cache-Control', 'no-store');
      return res;
    }
  } catch (error: any) {
    console.error('Error fetching tasks:', error);
    const res = NextResponse.json(
      { error: 'Failed to fetch tasks' },
      { status: 500 }
    );
    res.headers.set('Cache-Control', 'no-store');
    return res;
  }
}

export async function POST(request: Request) {
  try {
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
      const taskId = (body && body.id) || url.searchParams.get('taskId');
      if (!taskId) {
        return NextResponse.json({ error: 'Task ID is required for deletion' }, { status: 400 });
      }

      const db = await getDb();

      // Disallow deletion if task is assigned for testing
      const [testCheck]: any = await db.query(
        `SELECT CM_Testing_ID, CM_Tester_ID FROM ccms_task_testing WHERE CM_Task_ID = ?`,
        [taskId]
      );
      if (Array.isArray(testCheck) && testCheck.length > 0 && testCheck[0].CM_Tester_ID) {
        return NextResponse.json(
          { error: 'Cannot delete task because it has already been assigned for testing' },
          { status: 400 }
        );
      }

      const [updates]: any = await db.query(
        `SELECT COUNT(*) as count FROM ccms_task_update WHERE CM_Task_ID = ?`,
        [taskId]
      );
      const updateCount = Array.isArray(updates) && updates.length > 0 ? updates[0].count : 0;

      if (updateCount > 0) {
        return NextResponse.json(
          { error: 'Cannot delete task because it has updates recorded in the database' },
          { status: 400 }
        );
      }

      await db.query(
        `DELETE FROM ccms_task_master WHERE CM_Task_ID = ?`,
        [taskId]
      );

      return NextResponse.json({ success: true, message: 'Task deleted successfully' });
    }

    if (method === "PUT") {
      return PUT(request);
    }

    const db = await getDb();
    if (!body) {
      body = await request.json();
    }

    let projectId = body.CM_Project_ID;
    if (!projectId) {
      const [latestProj]: any = await db.query(
        `SELECT CM_Project_ID, CM_Company_ID FROM ccms_projects ORDER BY CM_Created_At DESC LIMIT 1`
      );
      if (Array.isArray(latestProj) && latestProj.length > 0) {
        projectId = latestProj[0].CM_Project_ID;
        if (!body.CM_Company_ID) body.CM_Company_ID = latestProj[0].CM_Company_ID;
      }
    }

    let companyId = body.CM_Company_ID;
    if (!companyId && projectId) {
      const [projRows]: any = await db.query(
        `SELECT CM_Company_ID FROM ccms_projects WHERE CM_Project_ID = ?`,
        [projectId]
      );
      if (Array.isArray(projRows) && projRows.length > 0 && projRows[0].CM_Company_ID) {
        companyId = projRows[0].CM_Company_ID;
      }
    }
    if (!companyId) companyId = 'COM000001';

    const engineerId = body.CM_Engineer_ID;
    if (!projectId || !engineerId) {
      const missing: string[] = [];
      if (!projectId) missing.push("CM_Project_ID");
      if (!engineerId) missing.push("CM_Engineer_ID");
      return NextResponse.json({ error: `Missing required fields: ${missing.join(', ')}`, missing }, { status: 400 });
    }

    const createdBy = body.CM_Created_By || body.CM_Uploaded_By || 'Admin';
    const uploadedBy = body.CM_Uploaded_By || createdBy;

    // Ensure a milestone exists for this project so no query/trigger ever breaks
    let milestoneId = body.CM_Milestone_ID || null;
    if (!milestoneId && projectId) {
      try {
        const [existingMiles]: any = await db.query(
          `SELECT CM_Milestone_ID FROM ccms_milestone WHERE CM_Project_ID = ? ORDER BY CM_Created_At ASC LIMIT 1`,
          [projectId]
        );
        if (Array.isArray(existingMiles) && existingMiles.length > 0 && existingMiles[0].CM_Milestone_ID) {
          milestoneId = existingMiles[0].CM_Milestone_ID;
        } else {
          const [lastMile]: any = await db.query(
            `SELECT MAX(CAST(SUBSTRING(CM_Milestone_ID, 5) AS UNSIGNED)) as maxId FROM ccms_milestone`
          );
          const nextNum = (Array.isArray(lastMile) && lastMile.length > 0 && lastMile[0].maxId ? lastMile[0].maxId : 0) + 1;
          milestoneId = `MILE${String(nextNum).padStart(6, '0')}`;
          await db.query(
            `INSERT INTO ccms_milestone (
              CM_Milestone_ID, CM_Project_ID, CM_Milestone_Name, CM_Description, 
              CM_Planned_Start_Date, CM_Planned_End_Date, CM_Status, CM_Percentage_Weightage,
              CM_Created_By, CM_Created_At, CM_Uploaded_By, CM_Uploaded_At
            ) VALUES (?, ?, 'General Tasks', 'Default milestone for project tasks', NOW(), DATE_ADD(NOW(), INTERVAL 30 DAY), 'Active', 0, 'System', NOW(), 'System', NOW())`,
            [milestoneId, projectId]
          );
        }
      } catch (mileErr) {
        console.error('Error resolving default milestone for task:', mileErr);
      }
    }

    // Format dates for MySQL
    let assignDate = parseDateForDb(body.CM_Assign_Date);
    let workingDate = parseDateForDb(body.CM_Working_Date) || assignDate;
    let dueDate = parseDateForDb(body.CM_Due_Date);

    const dateValidationError = validateTaskDates(assignDate, dueDate, true);
    if (dateValidationError) {
      return NextResponse.json({ error: dateValidationError }, { status: 400 });
    }

    const taskType = body.CM_Task_Type === 'Issues' ? 'Issues' : 'Development';

    // Insert with NULL ID → trigger will auto-generate CM_Task_ID (like TSK000001)
    await db.query(
      `INSERT INTO ccms_task_master (
        CM_Task_ID, CM_Task_Name, CM_Task_Type, CM_Milestone_ID, CM_Company_ID, CM_Project_ID, 
        CM_Engineer_ID, CM_Assign_Date, CM_Working_Date, CM_Due_Date, CM_Is_Active, CM_Image_URL, 
        CM_Created_By, CM_Created_At, CM_Uploaded_By, CM_Uploaded_At
      ) VALUES (NULL, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'Active', ?, ?, NOW(), ?, NOW())`,
      [
        body.CM_Task_Name || null,
        taskType,
        milestoneId || null,
        companyId,
        projectId,
        engineerId,
        assignDate,
        workingDate,
        dueDate,
        body.CM_Image_URL || null,
        createdBy,
        uploadedBy
      ]
    );

    // Get the inserted ID
    const [rows]: any = await db.query(
      `SELECT CM_Task_ID FROM ccms_task_master WHERE CM_Project_ID = ? ORDER BY CM_Created_At DESC LIMIT 1`,
      [projectId]
    );

    const newTaskId = Array.isArray(rows) && rows.length > 0 ? rows[0].CM_Task_ID : null;

    const res = NextResponse.json({
      success: true,
      message: "Task assigned successfully",
      CM_Task_ID: newTaskId
    }, { status: 201 });
    res.headers.set('Cache-Control', 'no-store');
    return res;
  } catch (error: any) {
    console.error("Error inserting task:", error);
    const res = NextResponse.json({ error: "Failed to assign task", details: error.message }, { status: 500 }); res.headers.set('Cache-Control', 'no-store');
    return res;
  }
}

export async function PUT(request: Request) {
  try {
    const db = await getDb();
    const body = await request.json();

    console.log("Received task update request:", body);

    const { CM_Task_ID } = body;

    if (!CM_Task_ID) {
      const res = NextResponse.json(
        { error: 'Task ID is required for updates' },
        { status: 400 }
      );
      res.headers.set('Cache-Control', 'no-store');
      return res;
    }

    // Disallow editing if task is already assigned for testing
    const [testRows]: any = await db.query(
      `SELECT CM_Testing_ID, CM_Tester_ID FROM ccms_task_testing WHERE CM_Task_ID = ?`,
      [CM_Task_ID]
    );
    if (Array.isArray(testRows) && testRows.length > 0 && testRows[0].CM_Tester_ID) {
      return NextResponse.json(
        { error: 'Cannot edit this task because it has already been assigned for testing' },
        { status: 400 }
      );
    }

    const requiredFields = [
      "CM_Engineer_ID",
      "CM_Assign_Date",
      "CM_Due_Date"
    ];

    const missing = requiredFields.filter(f => !body[f]);
    if (missing.length) {
      return NextResponse.json({ error: "Missing required fields", missing }, { status: 400 });
    }

    // Format dates properly for MySQL
    let assignDate = parseDateForDb(body.CM_Assign_Date);
    let workingDate = parseDateForDb(body.CM_Working_Date);
    let dueDate = parseDateForDb(body.CM_Due_Date);

    const dateValidationError = validateTaskDates(assignDate, dueDate, false);
    if (dateValidationError) {
      return NextResponse.json({ error: dateValidationError }, { status: 400 });
    }

    // Update the task
    const updateResult = await db.query(
      `UPDATE ccms_task_master SET
        CM_Task_Name = ?,
        CM_Task_Type = COALESCE(?, CM_Task_Type),
        CM_Milestone_ID = COALESCE(?, CM_Milestone_ID),
        CM_Company_ID = ?,
        CM_Project_ID = ?,
        CM_Engineer_ID = ?,
        CM_Assign_Date = ?,
        CM_Working_Date = COALESCE(?, CM_Working_Date, ?),
        CM_Due_Date = ?,
        CM_Is_Active = ?,
        CM_Image_URL = ?,
        CM_Uploaded_By = ?,
        CM_Uploaded_At = NOW()
      WHERE CM_Task_ID = ?`,
      [
        body.CM_Task_Name || null,
        body.CM_Task_Type || null,
        body.CM_Milestone_ID || null,
        body.CM_Company_ID,
        body.CM_Project_ID,
        body.CM_Engineer_ID,
        assignDate,
        workingDate,
        assignDate,
        dueDate,
        body.CM_Is_Active || "Active",
        body.CM_Image_URL || null,
        body.CM_Uploaded_By || body.CM_Created_By || null,
        CM_Task_ID
      ]
    );

    console.log("Task update result:", updateResult);


    const res = NextResponse.json(
      { success: true, message: "Task updated successfully", CM_Task_ID },
      { status: 200 }
    );
    res.headers.set('Cache-Control', 'no-store');
    return res;
  } catch (error: any) {
    console.error("Error updating task:", error);
    const res = NextResponse.json(
      { error: "Failed to update task", details: error.message, stack: error.stack },
      { status: 500 }
    );
    res.headers.set('Cache-Control', 'no-store');
    return res;
  }
}

export async function DELETE(request: Request) {
  try {
    const db = await getDb();
    const url = new URL(request.url);
    const taskId = url.searchParams.get('taskId');

    if (!taskId) {
      const res = NextResponse.json(
        { error: 'Task ID is required for deletion' },
        { status: 400 }
      );
      res.headers.set('Cache-Control', 'no-store');
      return res;
    }

    // Check if task exists
    const [existingTask] = await db.query(
      `SELECT CM_Task_ID FROM ccms_task_master WHERE CM_Task_ID = ?`,
      [taskId]
    );

    if (!Array.isArray(existingTask) || existingTask.length === 0) {
      const res = NextResponse.json(
        { error: 'Task not found' },
        { status: 404 }
      );
      res.headers.set('Cache-Control', 'no-store');
      return res;
    }

    // Start a transaction or run checks
    try {
      // Check if task is used in ccms_task_update table
      const [updates]: any = await db.query(
        `SELECT COUNT(*) as count FROM ccms_task_update WHERE CM_Task_ID = ?`,
        [taskId]
      );
      const updateCount = Array.isArray(updates) && updates.length > 0 ? updates[0].count : 0;

      if (updateCount > 0) {
        const res = NextResponse.json(
          { error: 'Cannot delete task because it has updates recorded in the database' },
          { status: 400 }
        );
        res.headers.set('Cache-Control', 'no-store');
        return res;
      }

      // Now it's safe to delete the task
      await db.query(
        `DELETE FROM ccms_task_master WHERE CM_Task_ID = ?`,
        [taskId]
      );

      const res = NextResponse.json(
        { success: true, message: 'Task deleted successfully' },
        { status: 200 }
      );
      res.headers.set('Cache-Control', 'no-store');
      return res;
    } catch (error) {
      throw error;
    }
  } catch (error: any) {
    console.error('Error deleting task:', error);
    const res = NextResponse.json(
      { error: 'Failed to delete task', details: error.message },
      { status: 500 }
    );
    res.headers.set('Cache-Control', 'no-store');
    return res;
  }
}
