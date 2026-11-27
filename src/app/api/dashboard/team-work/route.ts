import { NextRequest, NextResponse } from "next/server";
import getDb from "@/app/utils/db";

// Base unified query that consolidates tasks assigned across all 3 stages:
// 1. Development Stage (ccms_task_master)
// 2. Testing Stage (ccms_task_testing)
// 3. Deployment Stage (ccms_task_deployment)
// And joins with ccms_users + ccms_roles_master so every assigned person maps to their actual team.
const getBaseTasksQuery = () => `
  SELECT * FROM (
    -- 1. Development Stage Tasks
    SELECT 
      CONCAT('DEV-', t.CM_Task_ID) AS row_id,
      t.CM_Task_ID,
      t.CM_Task_Name,
      COALESCE(t.CM_Task_Type, 'Development') AS CM_Task_Type,
      'Development' AS CM_Stage,
      t.CM_Project_ID,
      COALESCE(p.CM_Project_Name, 'Unassigned Project') AS CM_Project_Name,
      p.CM_Project_Code,
      p.CM_Project_Location,
      t.CM_Milestone_ID,
      COALESCE(m.CM_Milestone_Name, 'General Milestone') AS CM_Milestone_Name,
      t.CM_Engineer_ID AS Assigned_User_ID,
      u.CM_Full_Name AS Engineer_Name,
      u.CM_Email AS Engineer_Email,
      u.CM_Phone_Number AS Engineer_Phone,
      u.CM_Is_Active AS Engineer_Is_Active,
      TRIM(r.CM_Role_Description) AS CM_Role_Description,
      CASE 
        WHEN LOWER(r.CM_Role_Description) LIKE '%implementation%' THEN 'implementation'
        WHEN LOWER(r.CM_Role_Description) LIKE '%sales%' OR LOWER(r.CM_Role_Description) LIKE '%franchise%' THEN 'franchise'
        WHEN LOWER(r.CM_Role_Description) LIKE '%development%' THEN 'development'
        ELSE 'development'
      END AS team_key,
      t.CM_Assign_Date,
      t.CM_Due_Date,
      CASE 
        WHEN tu_latest.CM_Status = 'Completed' THEN 'Completed'
        WHEN tu_latest.CM_Status = 'In Progress' THEN 'In Progress'
        ELSE 'Pending'
      END AS CM_Status,
      tu_latest.CM_Remarks,
      tu_latest.CM_Work_Hours,
      t.CM_Created_At
    FROM ccms_task_master t
    JOIN ccms_users u ON t.CM_Engineer_ID = u.CM_User_ID
    JOIN ccms_roles_master r ON u.CM_Role_ID = r.CM_Role_ID
    LEFT JOIN ccms_projects p ON t.CM_Project_ID = p.CM_Project_ID
    LEFT JOIN ccms_milestone m ON t.CM_Milestone_ID = m.CM_Milestone_ID
    LEFT JOIN (
      SELECT tu.CM_Task_ID, tu.CM_Status, tu.CM_Remarks, tu.CM_Work_Hours, tu.CM_Update_Date
      FROM ccms_task_update tu
      INNER JOIN (
        SELECT CM_Task_ID, MAX(CM_Update_ID) AS max_id
        FROM ccms_task_update
        GROUP BY CM_Task_ID
      ) latest ON tu.CM_Task_ID = latest.CM_Task_ID AND tu.CM_Update_ID = latest.max_id
    ) tu_latest ON t.CM_Task_ID = tu_latest.CM_Task_ID
    WHERE t.CM_Engineer_ID IS NOT NULL

    UNION ALL

    -- 2. Testing Stage Tasks
    SELECT 
      CONCAT('TEST-', tt.CM_Testing_ID) AS row_id,
      t.CM_Task_ID,
      COALESCE(t.CM_Task_Name, 'Testing Task') AS CM_Task_Name,
      COALESCE(t.CM_Task_Type, 'Development') AS CM_Task_Type,
      'Testing' AS CM_Stage,
      tt.CM_Project_ID,
      COALESCE(p.CM_Project_Name, 'Unassigned Project') AS CM_Project_Name,
      p.CM_Project_Code,
      p.CM_Project_Location,
      t.CM_Milestone_ID,
      COALESCE(m.CM_Milestone_Name, 'Testing Phase') AS CM_Milestone_Name,
      tt.CM_Tester_ID AS Assigned_User_ID,
      u.CM_Full_Name AS Engineer_Name,
      u.CM_Email AS Engineer_Email,
      u.CM_Phone_Number AS Engineer_Phone,
      u.CM_Is_Active AS Engineer_Is_Active,
      TRIM(r.CM_Role_Description) AS CM_Role_Description,
      CASE 
        WHEN LOWER(r.CM_Role_Description) LIKE '%implementation%' THEN 'implementation'
        WHEN LOWER(r.CM_Role_Description) LIKE '%sales%' OR LOWER(r.CM_Role_Description) LIKE '%franchise%' THEN 'franchise'
        WHEN LOWER(r.CM_Role_Description) LIKE '%development%' THEN 'development'
        ELSE 'development'
      END AS team_key,
      tt.CM_Assign_Date,
      tt.CM_Due_Date,
      CASE 
        WHEN tt.CM_Testing_Status = 'Completed' THEN 'Completed'
        WHEN tt.CM_Testing_Status = 'In Progress' THEN 'In Progress'
        ELSE 'Pending'
      END AS CM_Status,
      tt.CM_Remarks,
      tt.CM_Work_Hours,
      tt.CM_Created_At
    FROM ccms_task_testing tt
    LEFT JOIN ccms_task_master t ON tt.CM_Task_ID = t.CM_Task_ID
    JOIN ccms_users u ON tt.CM_Tester_ID = u.CM_User_ID
    JOIN ccms_roles_master r ON u.CM_Role_ID = r.CM_Role_ID
    LEFT JOIN ccms_projects p ON tt.CM_Project_ID = p.CM_Project_ID
    LEFT JOIN ccms_milestone m ON t.CM_Milestone_ID = m.CM_Milestone_ID
    WHERE tt.CM_Tester_ID IS NOT NULL

    UNION ALL

    -- 3. Deployment Stage Tasks
    SELECT 
      CONCAT('DEP-', td.CM_Deployment_ID) AS row_id,
      t.CM_Task_ID,
      COALESCE(t.CM_Task_Name, 'Deployment Task') AS CM_Task_Name,
      COALESCE(t.CM_Task_Type, 'Development') AS CM_Task_Type,
      'Deployment' AS CM_Stage,
      td.CM_Project_ID,
      COALESCE(p.CM_Project_Name, 'Unassigned Project') AS CM_Project_Name,
      p.CM_Project_Code,
      p.CM_Project_Location,
      t.CM_Milestone_ID,
      COALESCE(m.CM_Milestone_Name, 'Deployment Phase') AS CM_Milestone_Name,
      td.CM_Deployer_ID AS Assigned_User_ID,
      u.CM_Full_Name AS Engineer_Name,
      u.CM_Email AS Engineer_Email,
      u.CM_Phone_Number AS Engineer_Phone,
      u.CM_Is_Active AS Engineer_Is_Active,
      TRIM(r.CM_Role_Description) AS CM_Role_Description,
      CASE 
        WHEN LOWER(r.CM_Role_Description) LIKE '%implementation%' THEN 'implementation'
        WHEN LOWER(r.CM_Role_Description) LIKE '%sales%' OR LOWER(r.CM_Role_Description) LIKE '%franchise%' THEN 'franchise'
        WHEN LOWER(r.CM_Role_Description) LIKE '%development%' THEN 'development'
        ELSE 'development'
      END AS team_key,
      td.CM_Assign_Date,
      td.CM_Due_Date,
      CASE 
        WHEN td.CM_Deployment_Status = 'Completed' THEN 'Completed'
        WHEN td.CM_Deployment_Status = 'In Progress' THEN 'In Progress'
        ELSE 'Pending'
      END AS CM_Status,
      td.CM_Remarks,
      td.CM_Work_Hours,
      td.CM_Created_At
    FROM ccms_task_deployment td
    LEFT JOIN ccms_task_master t ON td.CM_Task_ID = t.CM_Task_ID
    JOIN ccms_users u ON td.CM_Deployer_ID = u.CM_User_ID
    JOIN ccms_roles_master r ON u.CM_Role_ID = r.CM_Role_ID
    LEFT JOIN ccms_projects p ON td.CM_Project_ID = p.CM_Project_ID
    LEFT JOIN ccms_milestone m ON t.CM_Milestone_ID = m.CM_Milestone_ID
    WHERE td.CM_Deployer_ID IS NOT NULL

    UNION ALL

    -- 4. Franchise Tasks
    SELECT 
      CONCAT('FRN-', f.CM_Franchise_Task_ID) AS row_id,
      f.CM_Task_Code AS CM_Task_ID,
      f.CM_Title AS CM_Task_Name,
      'Franchise' AS CM_Task_Type,
      'Franchise' AS CM_Stage,
      f.CM_Project_ID,
      COALESCE(p.CM_Project_Name, 'General Franchise Work') AS CM_Project_Name,
      p.CM_Project_Code,
      p.CM_Project_Location,
      NULL AS CM_Milestone_ID,
      'Franchise Follow-up' AS CM_Milestone_Name,
      f.CM_Assigned_Member_ID AS Assigned_User_ID,
      u.CM_Full_Name AS Engineer_Name,
      u.CM_Email AS Engineer_Email,
      u.CM_Phone_Number AS Engineer_Phone,
      u.CM_Is_Active AS Engineer_Is_Active,
      TRIM(r.CM_Role_Description) AS CM_Role_Description,
      'franchise' AS team_key,
      f.CM_Assign_Date,
      f.CM_Due_Date,
      CASE 
        WHEN f.CM_Status = 'Completed' THEN 'Completed'
        WHEN f.CM_Status = 'In Progress' THEN 'In Progress'
        ELSE 'Pending'
      END AS CM_Status,
      f.CM_Remarks,
      0.00 AS CM_Work_Hours,
      f.CM_Created_At
    FROM ccms_task_franchise f
    JOIN ccms_users u ON f.CM_Assigned_Member_ID = u.CM_User_ID
    JOIN ccms_roles_master r ON u.CM_Role_ID = r.CM_Role_ID
    LEFT JOIN ccms_projects p ON f.CM_Project_ID = p.CM_Project_ID
    WHERE f.CM_Assigned_Member_ID IS NOT NULL
  ) all_tasks
`;

function buildTeamStats(rows: any[], key: string, name: string) {
  const total = rows.length;
  const completed = rows.filter((r) => r.CM_Status === "Completed").length;
  const inProgress = rows.filter((r) => r.CM_Status === "In Progress").length;
  const pending = rows.filter((r) => r.CM_Status === "Pending").length;
  const projects = new Set(rows.map((r) => r.CM_Project_ID)).size;

  // Extract member breakdown (only active team members should be counted in total_members & active member lists)
  const memberMap = new Map<string, { id: string; name: string; isActive: string; total: number; pending: number; inProgress: number; completed: number }>();
  rows.forEach((r) => {
    const id = r.Assigned_User_ID;
    const mName = r.Engineer_Name ? r.Engineer_Name.trim() : "Unassigned";
    const isActive = (r.Engineer_Is_Active || "Active").trim();
    if (!memberMap.has(id)) {
      memberMap.set(id, { id, name: mName, isActive, total: 0, pending: 0, inProgress: 0, completed: 0 });
    }
    const mem = memberMap.get(id)!;
    mem.total += 1;
    if (r.CM_Status === "Completed") mem.completed += 1;
    else if (r.CM_Status === "In Progress") mem.inProgress += 1;
    else mem.pending += 1;
  });

  // Only retain active members for the active members list & total count
  const activeMembersList = Array.from(memberMap.values())
    .filter((m) => m.isActive.toLowerCase() === "active")
    .sort((a, b) => b.total - a.total);

  const rate = total > 0 ? Math.round((completed / total) * 100) : 0;

  return {
    team_key: key,
    team_name: name,
    total_tasks: total,
    total_projects: key === "franchise" ? 0 : projects,
    total_members: activeMembersList.length,
    completed_tasks: completed,
    in_progress_tasks: inProgress,
    pending_tasks: pending,
    completion_rate: rate,
    members: activeMembersList
  };
}

export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const team = searchParams.get("team")?.toLowerCase();

    const db = await getDb();
    const baseQuery = getBaseTasksQuery();

    // If a specific team is requested (subpage details)
    if (team) {
      let whereClause = "";
      const queryParams: any[] = [];

      if (team === "customer-issues") {
        whereClause = "WHERE all_tasks.CM_Task_Type = 'Issues'";
      } else if (team === "development") {
        whereClause = "WHERE all_tasks.team_key = 'development'";
      } else if (team === "implementation") {
        whereClause = "WHERE all_tasks.team_key = 'implementation'";
      } else if (team === "franchise" || team === "sales") {
        whereClause = "WHERE all_tasks.team_key = 'franchise'";
      } else {
        whereClause = "WHERE all_tasks.team_key = ?";
        queryParams.push(team);
      }

      const [tasks]: any = await db.query(
        `${baseQuery}
         ${whereClause}
         ORDER BY all_tasks.CM_Assign_Date DESC, all_tasks.CM_Created_At DESC`,
        queryParams
      );

      const targetTasks = Array.isArray(tasks) ? tasks : [];
      const teamNameMap: Record<string, string> = {
        implementation: "Implementation Team",
        development: "Development Team",
        franchise: "Franchise Hubs",
        "customer-issues": "Customer Issues & Requirements"
      };

      const targetStats = buildTeamStats(
        targetTasks,
        team,
        teamNameMap[team] || `${team.charAt(0).toUpperCase() + team.slice(1)} Team`
      );

      const res = NextResponse.json({
        success: true,
        stats: targetStats,
        tasks: targetTasks
      });
      res.headers.set("Cache-Control", "no-store, no-cache, must-revalidate");
      return res;
    }

    // Otherwise, overview for all 4 cards
    const [allRows]: any = await db.query(
      `${baseQuery}
       ORDER BY all_tasks.CM_Assign_Date DESC, all_tasks.CM_Created_At DESC`
    );

    const taskList = Array.isArray(allRows) ? allRows : [];

    // Filter by team
    const implTasks = taskList.filter((r: any) => r.team_key === "implementation");
    const devTasks = taskList.filter((r: any) => r.team_key === "development");
    const salesTasks = taskList.filter((r: any) => r.team_key === "franchise");
    // Customer issues: any task marked as an Issue
    const issueTasks = taskList.filter((r: any) => r.CM_Task_Type === "Issues");

    const summaryMap: Record<string, any> = {
      implementation: buildTeamStats(implTasks, "implementation", "Implementation Team"),
      development: buildTeamStats(devTasks, "development", "Development Team"),
      franchise: buildTeamStats(salesTasks, "franchise", "Franchise Hubs"),
      "customer-issues": buildTeamStats(issueTasks, "customer-issues", "Customer Issues & Requirements")
    };

    // Extract recent activity for all 4 cards (top 3 for each)
    const recentByTeam: Record<string, any[]> = {
      implementation: implTasks.slice(0, 3),
      development: devTasks.slice(0, 3),
      franchise: salesTasks.slice(0, 3),
      "customer-issues": issueTasks.slice(0, 3)
    };

    const res = NextResponse.json({
      success: true,
      summary: summaryMap,
      recentTasks: recentByTeam
    });
    res.headers.set("Cache-Control", "no-store, no-cache, must-revalidate");
    return res;
  } catch (error: any) {
    console.error("GET /api/dashboard/team-work error:", error);
    const res = NextResponse.json(
      { success: false, error: "Failed to fetch team work data", details: error.message },
      { status: 500 }
    );
    res.headers.set("Cache-Control", "no-store");
    return res;
  }
}
