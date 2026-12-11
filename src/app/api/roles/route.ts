import { NextRequest, NextResponse } from "next/server";
import getDb from "@/app/utils/db";
import { cachedJson } from "@/app/utils/apiCache";

export async function GET(req: NextRequest) {
  try {
    return await cachedJson(
      "roles:all",
      5 * 60_000,
      async () => {
        const db = await getDb();
        const [rows] = await db.execute(
          "SELECT CM_Role_ID, CM_Role_Description FROM ccms_roles_master"
        );
        return { success: true, roles: rows };
      },
      "private, max-age=120, stale-while-revalidate=300"
    );
  } catch (err) {
    const res = NextResponse.json(
      { success: false, error: "Failed to fetch roles" },
      { status: 500 }
    );
    res.headers.set("Cache-Control", "no-store");
    return res;
  }
}
