import { NextResponse } from "next/server";
import getDb from "@/app/utils/db";
import { cachedJson } from "@/app/utils/apiCache";

function buildSargableDateRange(
  col: string,
  monthNum: number | null,
  yearNum: number | null
): { clause: string; params: any[] } {
  if (yearNum && monthNum) {
    const start = `${yearNum}-${String(monthNum).padStart(2, "0")}-01`;
    const nextYear = monthNum === 12 ? yearNum + 1 : yearNum;
    const nextMonth = monthNum === 12 ? 1 : monthNum + 1;
    const end = `${nextYear}-${String(nextMonth).padStart(2, "0")}-01`;
    return { clause: `${col} >= ? AND ${col} < ?`, params: [start, end] };
  }
  if (yearNum) {
    return {
      clause: `${col} >= ? AND ${col} < ?`,
      params: [`${yearNum}-01-01`, `${yearNum + 1}-01-01`],
    };
  }
  if (monthNum) {
    return { clause: `MONTH(${col}) = ?`, params: [monthNum] };
  }
  return { clause: "1=1", params: [] };
}

export async function GET(req: Request) {
  try {
    const { searchParams } = new URL(req.url);

    const monthRaw = searchParams.get("month");
    const yearRaw = searchParams.get("year");
    const monthNum = monthRaw ? parseInt(monthRaw, 10) : null;
    const yearNum = yearRaw ? parseInt(yearRaw, 10) : null;

    if ((monthRaw && (!monthNum || monthNum < 1 || monthNum > 12)) ||
        (yearRaw && (!yearNum || yearNum < 1900 || yearNum > 2200))) {
      return NextResponse.json({ error: "Invalid month or year" }, { status: 400 });
    }

    const limitParam = parseInt(searchParams.get("limit") || "1000", 10);
    const limit = Number.isFinite(limitParam) ? Math.min(Math.max(limitParam, 1), 2000) : 1000;

    const cacheKey = `salary-report:${yearNum || "all"}:${monthNum || "all"}:${limit}`;

    return await cachedJson(
      cacheKey,
      30_000,
      async () => {
        const pool = await getDb();
        const attRange = buildSargableDateRange("a.CM_Attendance_Date", monthNum, yearNum);
        const incRange = buildSargableDateRange("CM_Incentive_Date", monthNum, yearNum);

        const [employees]: any = await pool.query(
          `SELECT 
              l.CM_Labor_Type_ID AS laborId,
              COALESCE(
                  CONCAT(l.CM_First_Name, ' ', l.CM_Last_Name),
                  l.CM_First_Name,
                  l.CM_Last_Name,
                  'Unknown Employee'
              ) AS laborName,
              l.CM_Labor_Code,
              l.CM_Labor_Type,
              l.CM_Status,
              l.CM_Phone_Number,
              l.CM_Wage_Type,
              l.CM_Wage_Amount,

              COALESCE(attendance_data.totalPresentDays, 0) AS totalPresentDays,
              COALESCE(attendance_data.baseSalary, 0) AS baseSalary,

              COALESCE(incentive_data.totalIncentives, 0) AS incentiveAmount,
              incentive_data.incentiveId AS incentiveId,

              ROUND(
                  COALESCE(attendance_data.baseSalary, 0) 
                  + COALESCE(incentive_data.totalIncentives, 0), 
              0) AS totalSalary

          FROM ccms_labor l

          LEFT JOIN (
              SELECT 
                  a.CM_Labor_ID,
                  COUNT(a.CM_Attendance_ID) AS totalPresentDays,
                  SUM(
                      CASE 
                          WHEN l2.CM_Wage_Type = 'PerDay' THEN l2.CM_Wage_Amount
                          WHEN l2.CM_Wage_Type = 'PerHour' THEN IFNULL(a.CM_Total_Working_Hours, 0) * l2.CM_Wage_Amount
                          WHEN l2.CM_Wage_Type = 'PerMonth' THEN (l2.CM_Wage_Amount / 26)
                          ELSE 0
                      END
                  ) AS baseSalary
              FROM ccms_attendance a
              JOIN ccms_labor l2 ON a.CM_Labor_ID = l2.CM_Labor_Type_ID
              WHERE a.CM_Status = 'Present' 
                AND ${attRange.clause}
              GROUP BY a.CM_Labor_ID
          ) AS attendance_data 
              ON l.CM_Labor_Type_ID = attendance_data.CM_Labor_ID

          LEFT JOIN (
              SELECT 
                  CM_Labor_ID,
                  SUM(CM_Incentive_Amount) AS totalIncentives,
                  MAX(CM_Incentive_ID) AS incentiveId
              FROM ccms_incentives
              WHERE ${incRange.clause}
              GROUP BY CM_Labor_ID
          ) AS incentive_data 
              ON l.CM_Labor_Type_ID = incentive_data.CM_Labor_ID

          WHERE 
              attendance_data.totalPresentDays > 0 
              OR incentive_data.totalIncentives > 0

          ORDER BY laborName
          LIMIT ${limit}`,
          [...attRange.params, ...incRange.params]
        );

        // Compute totals in-memory from single pass (eliminates duplicate 100M-row DB scan)
        let allEmployeesPresentDays = 0;
        let allEmployeesBaseSalary = 0;
        let allEmployeesIncentives = 0;
        for (const emp of employees as any[]) {
          allEmployeesPresentDays += Number(emp.totalPresentDays || 0);
          allEmployeesBaseSalary += Number(emp.baseSalary || 0);
          allEmployeesIncentives += Number(emp.incentiveAmount || 0);
        }

        return {
          employees,
          totals: {
            allEmployeesPresentDays,
            allEmployeesBaseSalary: Math.round(allEmployeesBaseSalary),
            allEmployeesIncentives: Math.round(allEmployeesIncentives),
            allEmployeesTotalSalary: Math.round(allEmployeesBaseSalary + allEmployeesIncentives),
          },
        };
      },
      "private, max-age=15, stale-while-revalidate=60"
    );
  } catch (error) {
    console.error(error);
    const res = NextResponse.json({ error: "Something went wrong" }, { status: 500 });
    res.headers.set("Cache-Control", "no-store");
    return res;
  }
}
