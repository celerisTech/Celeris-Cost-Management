import { NextResponse } from "next/server";
import getDb from "@/app/utils/db";

export async function GET(req: Request) {
  try {
    const db = await getDb();
    const url = new URL(req.url);
    const fromDate = url.searchParams.get("fromDate");
    const toDate = url.searchParams.get("toDate");

    const conditions: string[] = ["t.CM_Engineer_ID IS NOT NULL"];
    const params: any[] = [];

    if (fromDate) {
      conditions.push("DATE(t.CM_Assign_Date) >= ?");
      params.push(fromDate);
    }
    if (toDate) {
      conditions.push("DATE(t.CM_Assign_Date) <= ?");
      params.push(toDate);
    }

    const [rows]: any = await db.query(
      `
      SELECT 
        t.CM_Task_ID,
        t.CM_Task_Name,
        COALESCE(t.CM_Task_Type, 'Development') AS CM_Task_Type,
        t.CM_Project_ID,
        COALESCE(p.CM_Project_Name, 'Unassigned Project') AS CM_Project_Name,
        p.CM_Project_Code,
        t.CM_Milestone_ID,
        COALESCE(m.CM_Milestone_Name, 'General Milestone') AS CM_Milestone_Name,
        t.CM_Engineer_ID AS Engineer_ID,
        u.CM_Full_Name AS Engineer_Name,
        u.CM_Email AS Engineer_Email,
        u.CM_Is_Active AS Engineer_Is_Active,
        TRIM(COALESCE(r.CM_Role_Description, 'Engineer')) AS Role_Name,
        t.CM_Assign_Date,
        t.CM_Due_Date,
        tu_latest.CM_Status AS Latest_Status,
        tu_latest.CM_Update_Date AS Latest_Update_Date,
        tu_latest.CM_Remarks AS Latest_Remarks
      FROM ccms_task_master t
      INNER JOIN ccms_users u ON t.CM_Engineer_ID = u.CM_User_ID
      LEFT JOIN ccms_roles_master r ON u.CM_Role_ID = r.CM_Role_ID
      LEFT JOIN ccms_projects p ON t.CM_Project_ID = p.CM_Project_ID
      LEFT JOIN ccms_milestone m ON t.CM_Milestone_ID = m.CM_Milestone_ID
      LEFT JOIN (
        SELECT tu.CM_Task_ID, tu.CM_Status, tu.CM_Update_Date, tu.CM_Remarks
        FROM ccms_task_update tu
        INNER JOIN (
          SELECT CM_Task_ID, MAX(CM_Update_ID) AS max_id
          FROM ccms_task_update
          GROUP BY CM_Task_ID
        ) latest ON tu.CM_Task_ID = latest.CM_Task_ID AND tu.CM_Update_ID = latest.max_id
      ) tu_latest ON t.CM_Task_ID = tu_latest.CM_Task_ID
      WHERE ${conditions.join(" AND ")}
      ORDER BY u.CM_Full_Name ASC, t.CM_Due_Date ASC, t.CM_Task_ID DESC
    `,
      params
    );

    const today = new Date();
    today.setHours(0, 0, 0, 0);

    const engineerMap = new Map<string, any>();

    for (const row of Array.isArray(rows) ? rows : []) {
      const engId = String(row.Engineer_ID);
      if (!engineerMap.has(engId)) {
        const activeVal = String(row.Engineer_Is_Active ?? "Active").trim().toLowerCase();
        const isActive =
          activeVal !== "inactive" &&
          activeVal !== "0" &&
          activeVal !== "false" &&
          activeVal !== "no";

        engineerMap.set(engId, {
          engineerId: engId,
          engineerName: row.Engineer_Name || "Unknown Engineer",
          engineerEmail: row.Engineer_Email || "",
          roleName: row.Role_Name || "Engineer",
          isActive,
          projectIds: new Set<string>(),
          projectCount: 0,
          totalTasks: 0,
          completedTasks: 0,
          inProgressTasks: 0,
          pendingTasks: 0,
          delayedTasks: 0,
          tasks: [],
        });
      }

      const eng = engineerMap.get(engId);
      if (row.CM_Project_ID) {
        eng.projectIds.add(String(row.CM_Project_ID));
      }

      const rawStatus = (row.Latest_Status || "").trim();
      const dueDate = row.CM_Due_Date ? new Date(row.CM_Due_Date) : null;
      if (dueDate && !isNaN(dueDate.getTime())) {
        dueDate.setHours(0, 0, 0, 0);
      }

      const isCompleted = rawStatus === "Completed";
      const isOverdue = Boolean(dueDate && !isNaN(dueDate.getTime()) && dueDate < today);
      const isDelayed = !isCompleted && (rawStatus === "Delayed" || isOverdue);
      const isInProgress = !isCompleted && !isDelayed && rawStatus === "In Progress";

      let category: "completed" | "delayed" | "in_progress" | "pending" = "pending";
      if (isCompleted) {
        category = "completed";
        eng.completedTasks += 1;
      } else if (isDelayed) {
        category = "delayed";
        eng.delayedTasks += 1;
      } else if (isInProgress) {
        category = "in_progress";
        eng.inProgressTasks += 1;
      } else {
        category = "pending";
        eng.pendingTasks += 1;
      }

      eng.totalTasks += 1;
      eng.tasks.push({
        taskId: row.CM_Task_ID,
        taskName: row.CM_Task_Name || "Untitled Task",
        taskType: row.CM_Task_Type || "Development",
        projectId: row.CM_Project_ID,
        projectName: row.CM_Project_Name || "Unassigned Project",
        projectCode: row.CM_Project_Code || "",
        milestoneName: row.CM_Milestone_Name || "",
        startDate: row.CM_Assign_Date || null,
        endDate: row.CM_Due_Date || null,
        rawStatus: rawStatus || "Not Started",
        category,
        latestRemarks: row.Latest_Remarks || "",
      });
    }

    const engineers = Array.from(engineerMap.values()).map((eng) => ({
      engineerId: eng.engineerId,
      engineerName: eng.engineerName,
      engineerEmail: eng.engineerEmail,
      roleName: eng.roleName,
      isActive: eng.isActive,
      projectCount: eng.projectIds.size,
      totalTasks: eng.totalTasks,
      completedTasks: eng.completedTasks,
      inProgressTasks: eng.inProgressTasks,
      pendingTasks: eng.pendingTasks,
      delayedTasks: eng.delayedTasks,
      tasks: eng.tasks,
    }));

    const res = NextResponse.json({ success: true, data: engineers });
    res.headers.set("Cache-Control", "no-store");
    return res;
  } catch (error: any) {
    console.error("Error generating engineer report:", error);
    const res = NextResponse.json(
      { success: false, error: "Failed to fetch engineer report", details: error.message },
      { status: 500 }
    );
    res.headers.set("Cache-Control", "no-store");
    return res;
  }
}
