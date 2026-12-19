import { NextRequest, NextResponse } from "next/server";
import getDb from "@/app/utils/db";
import { cachedJson } from "@/app/utils/apiCache";

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const userId = searchParams.get("user_id");

    if (!userId) {
      return NextResponse.json({ error: "User ID is required" }, { status: 400 });
    }

    return await cachedJson(
      `notif-count:${userId}`,
      10_000,
      async () => {
        const db = await getDb();

        const [[[countRow]], [notifications]]: any = await Promise.all([
          db.execute(
            `SELECT 
               COUNT(*) AS total_notifications,
               SUM(CASE WHEN CM_Is_Read = 0 THEN 1 ELSE 0 END) AS unread_count
             FROM ccms_notifications
             WHERE CM_User_ID = ?`,
            [userId]
          ),
          db.execute(
            `SELECT 
               n.CM_Notification_ID,
               n.CM_User_ID,
               n.CM_Sender_ID,
               n.CM_Message,
               n.CM_Is_Read,
               n.CM_Image,
               n.CM_Notification_Date,
               (SELECT COUNT(*) FROM ccms_notification_replies r WHERE r.CM_Notification_ID = n.CM_Notification_ID) AS reply_count
             FROM ccms_notifications n
             WHERE n.CM_User_ID = ?
             ORDER BY n.CM_Notification_Date DESC
             LIMIT 50`,
            [userId]
          ),
        ]);

        return {
          success: true,
          total_notifications: Number(countRow?.total_notifications ?? 0),
          unread_count: Number(countRow?.unread_count ?? 0),
          notifications,
        };
      },
      "private, max-age=10, stale-while-revalidate=30"
    );
  } catch (error) {
    console.error("Error fetching notifications:", error);
    const res = NextResponse.json({ error: "Failed to fetch notifications" }, { status: 500 });
    res.headers.set('Cache-Control', 'no-store');
    return res;
  }
}
