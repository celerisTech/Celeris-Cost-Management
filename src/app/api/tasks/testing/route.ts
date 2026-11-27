// src/app/api/tasks/testing/route.ts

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
    const projectId = url.searchParams.get("projectId");

    if (!projectId) {
      return NextResponse.json({ error: "Project ID is required" }, { status: 400 });
    }

    const query = `
      SELECT 
        t.CM_Task_ID,
        t.CM_Task_Name,
        COALESCE(t.CM_Task_Type, 'Development') AS CM_Task_Type,
        t.CM_Project_ID,
        t.CM_Milestone_ID,
        m.CM_Milestone_Name,
        t.CM_Engineer_ID,
        u_dev.CM_Full_Name AS Engineer_Name,
        t.CM_Assign_Date AS Dev_Assign_Date,
        t.CM_Due_Date AS Dev_Due_Date,
        t.CM_Image_URL AS Dev_Image_URL,
        COALESCE(tu.CM_Status, 'In Progress') AS Dev_Status,
        tu.CM_Update_Date AS Dev_Completed_Date,
        test.CM_Testing_ID,
        test.CM_Tester_ID,
        u_test.CM_Full_Name AS Tester_Name,
        test.CM_Tester_Team,
        COALESCE(test.CM_Testing_Status, 'Assign Task') AS CM_Testing_Status,
        test.CM_Assign_Date AS Testing_Assign_Date,
        test.CM_Due_Date AS Testing_Due_Date,
        test.CM_Completed_Date AS Testing_Completed_Date,
        test.CM_Remarks AS Testing_Remarks,
        test.CM_Work_Hours AS Testing_Work_Hours,
        test.CM_Updated_At AS Testing_Updated_At
      FROM ccms_task_master t
      LEFT JOIN ccms_milestone m ON t.CM_Milestone_ID = m.CM_Milestone_ID
      LEFT JOIN ccms_users u_dev ON t.CM_Engineer_ID = u_dev.CM_User_ID
      LEFT JOIN (
        SELECT tu1.CM_Task_ID, tu1.CM_Status, tu1.CM_Update_Date
        FROM ccms_task_update tu1
        INNER JOIN (
          SELECT CM_Task_ID, MAX(CM_Update_ID) AS MaxUpdateID
          FROM ccms_task_update
          GROUP BY CM_Task_ID
        ) latest ON tu1.CM_Update_ID = latest.MaxUpdateID
      ) tu ON t.CM_Task_ID = tu.CM_Task_ID
      LEFT JOIN ccms_task_testing test ON t.CM_Task_ID = test.CM_Task_ID
      LEFT JOIN ccms_users u_test ON test.CM_Tester_ID = u_test.CM_User_ID
      WHERE t.CM_Project_ID = ? 
        AND (tu.CM_Status = 'Completed' OR test.CM_Testing_ID IS NOT NULL)
      ORDER BY 
        CASE 
          WHEN COALESCE(test.CM_Testing_Status, 'Assign Task') = 'Assign Task' THEN 1
          WHEN test.CM_Testing_Status = 'Pending' THEN 2
          WHEN test.CM_Testing_Status = 'Completed' THEN 3
          ELSE 4
        END,
        t.CM_Due_Date ASC
    `;

    const [rows] = await db.query(query, [projectId]);
    const response = NextResponse.json({ success: true, tasks: rows });
    response.headers.set("Cache-Control", "no-store");
    return response;
  } catch (error: any) {
    console.error("Error fetching testing tasks:", error);
    return NextResponse.json({ error: error.message || "Failed to fetch testing tasks" }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  try {
    const db = await getDb();
    const body = await request.json();
    const { action, taskId, projectId, testerId, testerTeam, assignDate, dueDate, remarks, workHours, status } = body;

    if (!taskId) {
      return NextResponse.json({ error: "Task ID is required" }, { status: 400 });
    }

    if (action === "assign") {
      if (!projectId) {
        return NextResponse.json({ error: "Project ID is required" }, { status: 400 });
      }
      if (!testerId) {
        return NextResponse.json({ error: "Tester / Member is required" }, { status: 400 });
      }

      const pAssign = parseDateForDb(assignDate) || new Date().toISOString().split("T")[0];
      const pDue = parseDateForDb(dueDate);
      if (pDue && pAssign && pDue < pAssign) {
        return NextResponse.json({ error: "Testing Due Date cannot be earlier than Assign Date" }, { status: 400 });
      }

      const upsertQuery = `
        INSERT INTO ccms_task_testing 
          (CM_Task_ID, CM_Project_ID, CM_Tester_ID, CM_Tester_Team, CM_Testing_Status, CM_Assign_Date, CM_Due_Date, CM_Remarks)
        VALUES (?, ?, ?, ?, 'Assign Task', ?, ?, ?)
        ON DUPLICATE KEY UPDATE
          CM_Tester_ID = VALUES(CM_Tester_ID),
          CM_Tester_Team = VALUES(CM_Tester_Team),
          CM_Assign_Date = VALUES(CM_Assign_Date),
          CM_Due_Date = VALUES(CM_Due_Date),
          CM_Remarks = VALUES(CM_Remarks)
      `;

      await db.query(upsertQuery, [
        taskId,
        projectId,
        testerId,
        testerTeam || null,
        parseDateForDb(assignDate) || new Date().toISOString().split("T")[0],
        parseDateForDb(dueDate),
        remarks || null
      ]);

      return NextResponse.json({ success: true, message: "Tester assigned successfully" });
    }

    if (action === "start") {
      // Moves from 'Assign Task' to 'Pending'
      const updateQuery = `
        UPDATE ccms_task_testing 
        SET CM_Testing_Status = 'Pending'
        WHERE CM_Task_ID = ?
      `;
      const [result]: any = await db.query(updateQuery, [taskId]);

      if (result.affectedRows === 0) {
        if (!projectId) {
          return NextResponse.json({ error: "Project ID required" }, { status: 400 });
        }
        await db.query(
          `INSERT INTO ccms_task_testing (CM_Task_ID, CM_Project_ID, CM_Testing_Status, CM_Assign_Date) VALUES (?, ?, 'Pending', CURDATE())`,
          [taskId, projectId]
        );
      }

      // Record update in ccms_task_update so assigned projects sees Pending
      try {
        const [taskInfo]: any = await db.query(
          `SELECT t.CM_Project_ID, COALESCE(test.CM_Tester_ID, t.CM_Engineer_ID) AS Engineer_ID
           FROM ccms_task_master t
           LEFT JOIN ccms_task_testing test ON t.CM_Task_ID = test.CM_Task_ID
           WHERE t.CM_Task_ID = ?`,
          [taskId]
        );
        const pId = projectId || (taskInfo && taskInfo[0]?.CM_Project_ID);
        const engId = (taskInfo && taskInfo[0]?.Engineer_ID) || null;
        if (pId && engId) {
          await db.query(
            `INSERT INTO ccms_task_update 
              (CM_Update_ID, CM_Task_ID, CM_Project_ID, CM_Engineer_ID, CM_Update_Date, CM_Status, CM_Remarks, CM_Work_Hours, CM_Uploaded_By, CM_Uploaded_At)
            VALUES (NULL, ?, ?, ?, CURDATE(), 'Pending', 'Testing: In Progress / Pending', 0, ?, NOW())`,
            [taskId, pId, engId, engId]
          );
        }
      } catch (e) {
        console.error("Error logging task update for testing start:", e);
      }

      return NextResponse.json({ success: true, message: "Testing started and moved to Pending" });
    }

    if (action === "complete") {
      // Moves to 'Completed'
      const updateQuery = `
        UPDATE ccms_task_testing 
        SET 
          CM_Testing_Status = 'Completed',
          CM_Completed_Date = CURDATE(),
          CM_Remarks = COALESCE(?, CM_Remarks),
          CM_Work_Hours = COALESCE(?, CM_Work_Hours)
        WHERE CM_Task_ID = ?
      `;
      await db.query(updateQuery, [remarks || null, workHours || 0, taskId]);

      // Record completion in ccms_task_update
      try {
        const [taskInfo]: any = await db.query(
          `SELECT t.CM_Project_ID, COALESCE(test.CM_Tester_ID, t.CM_Engineer_ID) AS Engineer_ID
           FROM ccms_task_master t
           LEFT JOIN ccms_task_testing test ON t.CM_Task_ID = test.CM_Task_ID
           WHERE t.CM_Task_ID = ?`,
          [taskId]
        );
        const pId = taskInfo && taskInfo[0]?.CM_Project_ID;
        const engId = (taskInfo && taskInfo[0]?.Engineer_ID) || null;
        if (pId && engId) {
          await db.query(
            `INSERT INTO ccms_task_update 
              (CM_Update_ID, CM_Task_ID, CM_Project_ID, CM_Engineer_ID, CM_Update_Date, CM_Status, CM_Remarks, CM_Work_Hours, CM_Uploaded_By, CM_Uploaded_At)
            VALUES (NULL, ?, ?, ?, CURDATE(), 'Completed', COALESCE(?, 'Testing stage completed'), ?, ?, NOW())`,
            [taskId, pId, engId, remarks || null, workHours || 0, engId]
          );
        }
      } catch (e) {
        console.error("Error logging task update for testing complete:", e);
      }

      return NextResponse.json({ success: true, message: "Testing completed successfully" });
    }

    if (action === "update") {
      const newStatus = status || "Pending";
      const parsedAssignDate = parseDateForDb(assignDate);
      const parsedDueDate = parseDateForDb(dueDate);

      const updateQuery = `
        UPDATE ccms_task_testing 
        SET 
          CM_Testing_Status = ?,
          CM_Remarks = COALESCE(?, CM_Remarks),
          CM_Work_Hours = COALESCE(?, CM_Work_Hours),
          CM_Assign_Date = CASE WHEN ? IS NOT NULL THEN ? ELSE CM_Assign_Date END,
          CM_Due_Date = CASE WHEN ? IS NOT NULL THEN ? ELSE CM_Due_Date END,
          CM_Tester_ID = COALESCE(?, CM_Tester_ID),
          CM_Tester_Team = COALESCE(?, CM_Tester_Team),
          CM_Completed_Date = IF(? = 'Completed', CURDATE(), CM_Completed_Date)
        WHERE CM_Task_ID = ?
      `;
      await db.query(updateQuery, [
        newStatus,
        remarks || null,
        workHours || 0,
        parsedAssignDate,
        parsedAssignDate,
        parsedDueDate,
        parsedDueDate,
        testerId || null,
        testerTeam || null,
        newStatus,
        taskId
      ]);

      try {
        const [taskInfo]: any = await db.query(
          `SELECT t.CM_Project_ID, COALESCE(test.CM_Tester_ID, t.CM_Engineer_ID) AS Engineer_ID
           FROM ccms_task_master t
           LEFT JOIN ccms_task_testing test ON t.CM_Task_ID = test.CM_Task_ID
           WHERE t.CM_Task_ID = ?`,
          [taskId]
        );
        const pId = taskInfo && taskInfo[0]?.CM_Project_ID;
        const engId = (taskInfo && taskInfo[0]?.Engineer_ID) || null;
        if (pId && engId) {
          await db.query(
            `INSERT INTO ccms_task_update 
              (CM_Update_ID, CM_Task_ID, CM_Project_ID, CM_Engineer_ID, CM_Update_Date, CM_Status, CM_Remarks, CM_Work_Hours, CM_Uploaded_By, CM_Uploaded_At)
            VALUES (NULL, ?, ?, ?, CURDATE(), ?, COALESCE(?, 'Testing update'), ?, ?, NOW())`,
            [taskId, pId, engId, newStatus, remarks || null, workHours || 0, engId]
          );
        }
      } catch (e) {
        console.error("Error logging task update for testing update:", e);
      }

      return NextResponse.json({ success: true, message: "Testing task updated successfully" });
    }

    return NextResponse.json({ error: "Invalid action" }, { status: 400 });
  } catch (error: any) {
    console.error("Error updating testing task:", error);
    return NextResponse.json({ error: error.message || "Failed to update testing task" }, { status: 500 });
  }
}
