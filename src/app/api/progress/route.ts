// app/api/progress/route.ts
import { NextResponse } from "next/server";
import getDb from "@/app/utils/db";
import { cachedJson } from "@/app/utils/apiCache";

export async function GET() {
  try {
    return await cachedJson(
      "progress:global",
      30_000,
      async () => {
        const db = await getDb();

        const [rows] = await db.query(`
          SELECT 
            p.CM_Project_ID AS projectId,
            p.CM_Project_Name AS name,
            p.CM_Planned_Start_Date AS startDate,
            p.CM_Planned_End_Date AS endDate,
            COUNT(DISTINCT t.CM_Task_ID) AS totalTasks,
            COUNT(DISTINCT CASE WHEN u.CM_Status = 'Completed' THEN t.CM_Task_ID END) AS completedTasks
          FROM (
            SELECT CM_Project_ID, CM_Project_Name, CM_Planned_Start_Date, CM_Planned_End_Date
            FROM ccms_projects
            ORDER BY CM_Planned_End_Date ASC
            LIMIT 200
          ) p
          LEFT JOIN ccms_task_master t 
            ON p.CM_Project_ID = t.CM_Project_ID
          LEFT JOIN (
            SELECT tu.CM_Task_ID, tu.CM_Status
            FROM ccms_task_update tu
            INNER JOIN (
              SELECT CM_Task_ID, MAX(CM_Update_ID) AS max_id
              FROM ccms_task_update
              GROUP BY CM_Task_ID
            ) latest ON tu.CM_Update_ID = latest.max_id
          ) u ON t.CM_Task_ID = u.CM_Task_ID
          GROUP BY p.CM_Project_ID, p.CM_Project_Name, p.CM_Planned_Start_Date, p.CM_Planned_End_Date
          ORDER BY p.CM_Planned_End_Date ASC
        `);

        return rows;
      },
      "private, max-age=15, stale-while-revalidate=60"
    );
  } catch (error) {
    console.error("Error fetching project progress:", error);
    const res = NextResponse.json(
      { error: "Failed to fetch project progress" },
      { status: 500 }
    );
    res.headers.set('Cache-Control', 'no-store');
    return res;
  }
}