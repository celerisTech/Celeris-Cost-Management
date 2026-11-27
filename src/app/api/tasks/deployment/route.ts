// src/app/api/tasks/deployment/route.ts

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
        test.CM_Tester_ID,
        u_test.CM_Full_Name AS Tester_Name,
        test.CM_Testing_Status,
        test.CM_Completed_Date AS Testing_Completed_Date,
        dep.CM_Deployment_ID,
        dep.CM_Deployer_ID,
        u_dep.CM_Full_Name AS Deployer_Name,
        COALESCE(dep.CM_Deployment_Status, 'Assign Task') AS CM_Deployment_Status,
        dep.CM_Assign_Date AS Deployment_Assign_Date,
        dep.CM_Due_Date AS Deployment_Due_Date,
        dep.CM_Completed_Date AS Deployment_Completed_Date,
        dep.CM_Remarks AS Deployment_Remarks,
        dep.CM_Work_Hours AS Deployment_Work_Hours,
        dep.CM_Updated_At AS Deployment_Updated_At
      FROM ccms_task_master t
      LEFT JOIN ccms_milestone m ON t.CM_Milestone_ID = m.CM_Milestone_ID
      LEFT JOIN ccms_users u_dev ON t.CM_Engineer_ID = u_dev.CM_User_ID
      LEFT JOIN ccms_task_testing test ON t.CM_Task_ID = test.CM_Task_ID
      LEFT JOIN ccms_users u_test ON test.CM_Tester_ID = u_test.CM_User_ID
      LEFT JOIN ccms_task_deployment dep ON t.CM_Task_ID = dep.CM_Task_ID
      LEFT JOIN ccms_users u_dep ON dep.CM_Deployer_ID = u_dep.CM_User_ID
      WHERE t.CM_Project_ID = ? 
        AND (test.CM_Testing_Status = 'Completed' OR dep.CM_Deployment_ID IS NOT NULL)
      ORDER BY 
        CASE 
          WHEN COALESCE(dep.CM_Deployment_Status, 'Assign Task') = 'Assign Task' THEN 1
          WHEN dep.CM_Deployment_Status = 'Pending' THEN 2
          WHEN dep.CM_Deployment_Status = 'Completed' THEN 3
          ELSE 4
        END,
        t.CM_Due_Date ASC
    `;

    const [rows] = await db.query(query, [projectId]);
    const response = NextResponse.json({ success: true, tasks: rows });
    response.headers.set("Cache-Control", "no-store");
    return response;
  } catch (error: any) {
    console.error("Error fetching deployment tasks:", error);
    return NextResponse.json({ error: error.message || "Failed to fetch deployment tasks" }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  try {
    const db = await getDb();
    const body = await request.json();
    const { action, taskId, projectId, deployerId, assignDate, dueDate, remarks, workHours, status } = body;

    if (!taskId) {
      return NextResponse.json({ error: "Task ID is required" }, { status: 400 });
    }

    if (action === "assign") {
      if (!projectId) {
        return NextResponse.json({ error: "Project ID is required" }, { status: 400 });
      }
      if (!deployerId) {
        return NextResponse.json({ error: "Member for deployment is required" }, { status: 400 });
      }

      const pAssign = parseDateForDb(assignDate) || new Date().toISOString().split("T")[0];
      const pDue = parseDateForDb(dueDate);
      if (pDue && pAssign && pDue < pAssign) {
        return NextResponse.json({ error: "Deployment Due Date cannot be earlier than Assign Date" }, { status: 400 });
      }

      // Assigning automatically moves it to 'Pending' as requested by the user
      const upsertQuery = `
        INSERT INTO ccms_task_deployment 
          (CM_Task_ID, CM_Project_ID, CM_Deployer_ID, CM_Deployment_Status, CM_Assign_Date, CM_Due_Date, CM_Remarks)
        VALUES (?, ?, ?, 'Pending', ?, ?, ?)
        ON DUPLICATE KEY UPDATE
          CM_Deployer_ID = VALUES(CM_Deployer_ID),
          CM_Deployment_Status = 'Pending',
          CM_Assign_Date = VALUES(CM_Assign_Date),
          CM_Due_Date = VALUES(CM_Due_Date),
          CM_Remarks = VALUES(CM_Remarks)
      `;

      await db.query(upsertQuery, [
        taskId,
        projectId,
        deployerId,
        parseDateForDb(assignDate) || new Date().toISOString().split("T")[0],
        parseDateForDb(dueDate),
        remarks || null
      ]);

      // Record update in ccms_task_update
      try {
        await db.query(
          `INSERT INTO ccms_task_update 
            (CM_Update_ID, CM_Task_ID, CM_Project_ID, CM_Engineer_ID, CM_Update_Date, CM_Status, CM_Remarks, CM_Work_Hours, CM_Uploaded_By, CM_Uploaded_At)
          VALUES (NULL, ?, ?, ?, CURDATE(), 'Pending', 'Deployment: Assigned & Pending', 0, ?, NOW())`,
          [taskId, projectId, deployerId, deployerId]
        );
      } catch (e) {
        console.error("Error logging task update for deployment assign:", e);
      }

      return NextResponse.json({ success: true, message: "Member assigned and moved to Pending" });
    }

    if (action === "complete") {
      const parsedAssignDate = parseDateForDb(assignDate);
      const parsedDueDate = parseDateForDb(dueDate);

      // Moves to 'Completed'
      const updateQuery = `
        UPDATE ccms_task_deployment 
        SET 
          CM_Deployment_Status = 'Completed',
          CM_Completed_Date = CURDATE(),
          CM_Remarks = COALESCE(?, CM_Remarks),
          CM_Work_Hours = COALESCE(?, CM_Work_Hours),
          CM_Deployer_ID = CASE WHEN ? IS NOT NULL THEN ? ELSE CM_Deployer_ID END,
          CM_Assign_Date = CASE WHEN ? IS NOT NULL THEN ? ELSE CM_Assign_Date END,
          CM_Due_Date = CASE WHEN ? IS NOT NULL THEN ? ELSE CM_Due_Date END
        WHERE CM_Task_ID = ?
      `;
      await db.query(updateQuery, [
        remarks || null,
        workHours || 0,
        deployerId || null,
        deployerId || null,
        parsedAssignDate,
        parsedAssignDate,
        parsedDueDate,
        parsedDueDate,
        taskId
      ]);

      try {
        const [taskInfo]: any = await db.query(
          `SELECT t.CM_Project_ID, COALESCE(dep.CM_Deployer_ID, t.CM_Engineer_ID) AS Engineer_ID
           FROM ccms_task_master t
           LEFT JOIN ccms_task_deployment dep ON t.CM_Task_ID = dep.CM_Task_ID
           WHERE t.CM_Task_ID = ?`,
          [taskId]
        );
        const pId = taskInfo && taskInfo[0]?.CM_Project_ID;
        const engId = (taskInfo && taskInfo[0]?.Engineer_ID) || null;
        if (pId && engId) {
          await db.query(
            `INSERT INTO ccms_task_update 
              (CM_Update_ID, CM_Task_ID, CM_Project_ID, CM_Engineer_ID, CM_Update_Date, CM_Status, CM_Remarks, CM_Work_Hours, CM_Uploaded_By, CM_Uploaded_At)
            VALUES (NULL, ?, ?, ?, CURDATE(), 'Completed', COALESCE(?, 'Deployment stage completed'), ?, ?, NOW())`,
            [taskId, pId, engId, remarks || null, workHours || 0, engId]
          );
        }
      } catch (e) {
        console.error("Error logging task update for deployment complete:", e);
      }

      return NextResponse.json({ success: true, message: "Deployment completed successfully" });
    }

    if (action === "update") {
      const newStatus = status || "Pending";
      const parsedAssignDate = parseDateForDb(assignDate);
      const parsedDueDate = parseDateForDb(dueDate);

      if (parsedDueDate && parsedAssignDate && parsedDueDate < parsedAssignDate) {
        return NextResponse.json({ error: "Deployment Due Date cannot be earlier than Assign Date" }, { status: 400 });
      }

      const updateQuery = `
        UPDATE ccms_task_deployment 
        SET 
          CM_Deployment_Status = ?,
          CM_Remarks = COALESCE(?, CM_Remarks),
          CM_Work_Hours = COALESCE(?, CM_Work_Hours),
          CM_Assign_Date = CASE WHEN ? IS NOT NULL THEN ? ELSE CM_Assign_Date END,
          CM_Due_Date = CASE WHEN ? IS NOT NULL THEN ? ELSE CM_Due_Date END,
          CM_Deployer_ID = COALESCE(?, CM_Deployer_ID),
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
        deployerId || null,
        newStatus,
        taskId
      ]);

      try {
        const [taskInfo]: any = await db.query(
          `SELECT t.CM_Project_ID, COALESCE(dep.CM_Deployer_ID, t.CM_Engineer_ID) AS Engineer_ID
           FROM ccms_task_master t
           LEFT JOIN ccms_task_deployment dep ON t.CM_Task_ID = dep.CM_Task_ID
           WHERE t.CM_Task_ID = ?`,
          [taskId]
        );
        const pId = taskInfo && taskInfo[0]?.CM_Project_ID;
        const engId = (taskInfo && taskInfo[0]?.Engineer_ID) || null;
        if (pId && engId) {
          await db.query(
            `INSERT INTO ccms_task_update 
              (CM_Update_ID, CM_Task_ID, CM_Project_ID, CM_Engineer_ID, CM_Update_Date, CM_Status, CM_Remarks, CM_Work_Hours, CM_Uploaded_By, CM_Uploaded_At)
            VALUES (NULL, ?, ?, ?, CURDATE(), ?, COALESCE(?, 'Deployment update'), ?, ?, NOW())`,
            [taskId, pId, engId, newStatus, remarks || null, workHours || 0, engId]
          );
        }
      } catch (e) {
        console.error("Error logging task update for deployment update:", e);
      }

      return NextResponse.json({ success: true, message: "Deployment task updated successfully" });
    }

    return NextResponse.json({ error: "Invalid action" }, { status: 400 });
  } catch (error: any) {
    console.error("Error updating deployment task:", error);
    return NextResponse.json({ error: error.message || "Failed to update deployment task" }, { status: 500 });
  }
}
