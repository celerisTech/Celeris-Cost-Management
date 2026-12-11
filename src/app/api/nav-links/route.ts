import { NextRequest, NextResponse } from "next/server";
import jwt from "jsonwebtoken";
import { getJwtSecret } from "@/app/utils/auth";
import { getGroupedNavLinks } from "@/app/utils/navLinksCache";

export async function GET(request: NextRequest) {
  try {
    const token = request.cookies.get("ccms_token")?.value;
    if (!token) {
      const res = NextResponse.json(
        { success: false, error: "Unauthorized" },
        { status: 401 }
      );
      res.headers.set("Cache-Control", "no-store");
      return res;
    }

    let decoded: any;
    try {
      decoded = jwt.verify(token, getJwtSecret());
    } catch {
      const res = NextResponse.json(
        { success: false, error: "Invalid or expired token" },
        { status: 403 }
      );
      res.headers.set("Cache-Control", "no-store");
      return res;
    }

    const url = new URL(request.url);
    const userId = url.searchParams.get("userId");

    const tokenUserId = decoded?.CM_User_ID || decoded?.id || decoded?.userId || decoded?.user_id;
    if (!userId || (tokenUserId && userId !== tokenUserId)) {
      const res = NextResponse.json(
        { success: false, error: "Forbidden" },
        { status: 403 }
      );
      res.headers.set("Cache-Control", "no-store");
      return res;
    }

    const grouped = await getGroupedNavLinks(userId, decoded?.role || null);

    const res = NextResponse.json({
      success: true,
      data: grouped,
      count: Object.keys(grouped).length,
    });
    res.headers.set("Cache-Control", "private, max-age=60, stale-while-revalidate=300");
    return res;
  } catch (err: any) {
    console.error("Error fetching nav links:", err);
    const res = NextResponse.json(
      {
        success: false,
        error: "Server error",
        message: err.message,
      },
      { status: 500 }
    );
    res.headers.set("Cache-Control", "no-store");
    return res;
  }
}
