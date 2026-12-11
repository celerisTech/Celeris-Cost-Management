import { NextRequest, NextResponse } from "next/server";
import getDb from "../../utils/db";
import { cachedJson } from "../../utils/apiCache";

export async function GET(request: NextRequest) {
  try {
    return await cachedJson(
      "get-companies:active",
      5 * 60_000,
      async () => {
        const db = await getDb();
        const [rows] = await db.execute(
          "SELECT CM_Company_ID, CM_Company_Name FROM ccms_companies WHERE CM_Is_Status = 'Active'"
        );
        return { success: true, companies: rows };
      },
      "private, max-age=120, stale-while-revalidate=300"
    );
  } catch (error) {
    console.error(error);
    const res = NextResponse.json(
      { success: false, message: "Failed to fetch companies" },
      { status: 500 }
    );
    res.headers.set("Cache-Control", "no-store");
    return res;
  }
}
