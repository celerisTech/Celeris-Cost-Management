import { NextResponse } from "next/server";
import getDb from "@/app/utils/db";
import { cachedJson } from "@/app/utils/apiCache";

type StatsResponse = {
  total_projects: number;
  total_labour: number;
  budget_utilized_percent: number;
};

export async function GET() {
  try {
    return await cachedJson<StatsResponse>(
      "statscards:global",
      30_000,
      async () => {
        const db = await getDb();

        const [[[proj]], [[lab]], [budgetData]]: any = await Promise.all([
          db.execute("SELECT COUNT(*) AS total_projects FROM ccms_projects"),
          db.execute("SELECT COUNT(*) AS total_labour FROM ccms_labor"),
          db.execute(`
            SELECT 
              SUM(COALESCE(NULLIF(p.CM_Estimated_Cost, 0), (SELECT se.CM_Total FROM ccms_solar_estimates se WHERE se.CM_Project_ID = p.CM_Project_ID LIMIT 1), p.CM_Estimated_Cost, 0)) AS total_budget,
              SUM(
                (
                  SELECT IFNULL(SUM(
                    CASE 
                      WHEN l.CM_Wage_Type = 'PerHour' 
                        THEN a.CM_Total_Working_Hours * l.CM_Wage_Amount
                      WHEN l.CM_Wage_Type = 'PerDay' 
                        THEN CASE 
                          WHEN a.CM_Status = 'Present' THEN l.CM_Wage_Amount
                          WHEN a.CM_Status = 'Half-Day' THEN l.CM_Wage_Amount * 0.5
                          ELSE 0
                        END
                      WHEN l.CM_Wage_Type = 'PerMonth' 
                        THEN CASE 
                          WHEN a.CM_Status = 'Present' THEN (l.CM_Wage_Amount / 26)
                          WHEN a.CM_Status = 'Half-Day' THEN (l.CM_Wage_Amount / 26) * 0.5
                          ELSE 0
                        END
                      ELSE 0
                    END
                  ), 0)
                  FROM ccms_attendance a
                  JOIN ccms_labor l ON a.CM_Labor_ID = l.CM_Labor_Type_ID
                  WHERE a.CM_Project_ID = p.CM_Project_ID
                )
              ) AS total_actual_cost
            FROM ccms_projects p
            WHERE p.CM_Estimated_Cost > 0
          `),
        ]);

        const totalProjects = Number(proj?.total_projects ?? 0);
        const totalLabour = Number(lab?.total_labour ?? 0);
        const totalBudget = Number(budgetData[0]?.total_budget ?? 0);
        const totalActualCost = Number(budgetData[0]?.total_actual_cost ?? 0);

        const budgetUtilizedPercent =
          totalBudget > 0 ? Math.round((totalActualCost / totalBudget) * 100) : 0;

        return {
          total_projects: totalProjects,
          total_labour: totalLabour,
          budget_utilized_percent: budgetUtilizedPercent,
        };
      },
      "private, max-age=15, stale-while-revalidate=60"
    );
  } catch (err: any) {
    console.error("/api/statscards error:", err);
    const res = NextResponse.json(
      { error: "Failed to compute stats" },
      { status: 500 }
    );
    res.headers.set("Cache-Control", "no-store");
    return res;
  }
}
