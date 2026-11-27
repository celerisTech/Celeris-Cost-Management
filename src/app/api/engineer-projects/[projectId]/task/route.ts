// 'src\\app\\api\\engineer-projects\\[projectId]\\task\\route.ts'
import { NextResponse } from "next/server";
import getDb from "@/app/utils/db";

export async function GET(
  req: Request,
  context: { params: Promise<{ projectId: string }> }
) {
  const { projectId } = await context.params;

  const url = new URL(req.url);
  const engineerId = url.searchParams.get("engineerId");

  if (!projectId) {
    return NextResponse.json({ error: "Project ID is required" }, { status: 400 });
  }
  if (!engineerId) {
    return NextResponse.json({ error: "Engineer ID is required" }, { status: 400 });
  }

  try {
    const db = await getDb();
    
    // Fetch Dev, Testing & Deployment Tasks for this project
    const [rows]: any = await db.query(
      `SELECT 
         t.CM_Task_ID,
         t.CM_Task_Name,
         t.CM_Task_Type,
         t.CM_Project_ID,
         COALESCE(dep.CM_Deployer_ID, test.CM_Tester_ID, t.CM_Engineer_ID) AS CM_Engineer_ID,
         COALESCE(dep.CM_Assign_Date, test.CM_Assign_Date, t.CM_Assign_Date) AS CM_Assign_Date,
         COALESCE(dep.CM_Due_Date, test.CM_Due_Date, t.CM_Due_Date) AS CM_Due_Date,
         t.CM_Is_Active,
         t.CM_Image_URL,
         t.CM_Created_By,
         t.CM_Created_At,
         t.CM_Uploaded_By,
         t.CM_Milestone_ID,
         m.CM_Milestone_Name,
         CASE 
           WHEN dep.CM_Deployment_Status = 'Pending' THEN 'Pending'
           WHEN dep.CM_Deployment_Status = 'Completed' THEN 'Completed'
           WHEN test.CM_Testing_Status = 'Pending' THEN 'Pending'
           WHEN test.CM_Testing_Status = 'Assign Task' THEN 'Pending'
           ELSE COALESCE(
             (SELECT tu.CM_Status FROM ccms_task_update tu WHERE tu.CM_Task_ID = t.CM_Task_ID ORDER BY tu.CM_Update_Date DESC, tu.CM_Uploaded_At DESC LIMIT 1),
             'Pending'
           )
         END AS task_status,
         test.CM_Testing_Status,
         dep.CM_Deployment_Status,
         CASE
           WHEN dep.CM_Deployment_Status IS NOT NULL THEN 'Deployment'
           WHEN test.CM_Testing_Status IS NOT NULL THEN 'Testing'
           ELSE 'Development'
         END AS CM_Stage
       FROM ccms_task_master t
       LEFT JOIN ccms_milestone m ON t.CM_Milestone_ID = m.CM_Milestone_ID
       LEFT JOIN ccms_task_testing test ON t.CM_Task_ID = test.CM_Task_ID
       LEFT JOIN ccms_task_deployment dep ON t.CM_Task_ID = dep.CM_Task_ID
       WHERE t.CM_Project_ID = ? 
         AND (t.CM_Engineer_ID = ? OR test.CM_Tester_ID = ? OR dep.CM_Deployer_ID = ?)
       ORDER BY t.CM_Assign_Date ASC`,
      [projectId, engineerId, engineerId, engineerId]
    );

    const tasks = Array.isArray(rows) ? rows : [];
    const res = NextResponse.json(tasks);
    res.headers.set('Cache-Control', 'no-store');
    return res;
  } catch (error) {
    console.error("Error fetching tasks:", error);
    const res = NextResponse.json({ error: "Internal Server Error" }, { status: 500 });
    res.headers.set('Cache-Control', 'no-store');
    return res;
  }
}
