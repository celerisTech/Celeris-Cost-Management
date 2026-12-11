import { NextResponse } from "next/server";
import getDb from "../../utils/db";
import { cachedJson } from "../../utils/apiCache";

export async function GET() {
  try {
    return await cachedJson(
      "companies:active",
      5 * 60_000,
      async () => {
        const db = await getDb();
        const [rows] = await db.execute(
          "SELECT CM_Company_ID, CM_Company_Name FROM ccms_companies WHERE CM_Is_Status = 'Active'"
        );
        return rows;
      },
      "private, max-age=120, stale-while-revalidate=300"
    );
  } catch (error) {
    console.error("Error fetching companies:", error);
    const res = NextResponse.json({ error: "Failed to fetch companies" }, { status: 500 });
    res.headers.set("Cache-Control", "no-store");
    return res;
  }
}
