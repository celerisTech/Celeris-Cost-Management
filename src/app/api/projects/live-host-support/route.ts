import { NextResponse, NextRequest } from "next/server";
import getDb from "@/app/utils/db";

export async function GET(request: NextRequest) {
  try {
    const db = await getDb();
    const url = new URL(request.url);
    const projectId = url.searchParams.get("projectId");

    if (!projectId) {
      return NextResponse.json({ success: false, error: "Project ID is required" }, { status: 400 });
    }

    const [rows]: any = await db.query(
      `SELECT 
         CM_Support_ID,
         CM_Project_ID,
         CM_Customer_Name,
         CM_Customer_Feedback,
         CM_Created_By,
         CM_Created_At,
         CM_Updated_At
       FROM ccms_live_host_support
       WHERE CM_Project_ID = ?
       ORDER BY CM_Created_At DESC`,
      [projectId]
    );

    return NextResponse.json({ success: true, feedbacks: Array.isArray(rows) ? rows : [] });
  } catch (error: any) {
    console.error("GET /api/projects/live-host-support error:", error);
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  try {
    const db = await getDb();
    const body = await request.json();
    const { projectId, customerName, customerFeedback, createdBy } = body;

    if (!projectId) {
      return NextResponse.json({ success: false, error: "Project ID is required" }, { status: 400 });
    }
    if (!customerName || !customerName.trim()) {
      return NextResponse.json({ success: false, error: "Customer name is required" }, { status: 400 });
    }
    if (!customerFeedback || !customerFeedback.trim()) {
      return NextResponse.json({ success: false, error: "Customer feedback is required" }, { status: 400 });
    }

    const [insertResult]: any = await db.query(
      `INSERT INTO ccms_live_host_support 
        (CM_Project_ID, CM_Customer_Name, CM_Customer_Feedback, CM_Created_By)
       VALUES (?, ?, ?, ?)`,
      [
        projectId,
        customerName.trim(),
        customerFeedback.trim(),
        createdBy || "Admin"
      ]
    );

    // Check whether ALL tasks for this project are completed before marking the project as Completed
    const [pendingRows]: any = await db.query(
      `SELECT COUNT(DISTINCT t.CM_Task_ID) AS pendingTasks
       FROM ccms_task_master t
       LEFT JOIN (
         SELECT tu.CM_Task_ID, tu.CM_Status
         FROM ccms_task_update tu
         INNER JOIN (
           SELECT CM_Task_ID, MAX(CM_Update_ID) AS max_id
           FROM ccms_task_update
           GROUP BY CM_Task_ID
         ) latest ON tu.CM_Update_ID = latest.max_id
       ) u ON t.CM_Task_ID = u.CM_Task_ID
       LEFT JOIN ccms_task_testing test ON t.CM_Task_ID = test.CM_Task_ID
       LEFT JOIN ccms_task_deployment dep ON t.CM_Task_ID = dep.CM_Task_ID
       WHERE t.CM_Project_ID = ?
         AND (
           (dep.CM_Deployment_ID IS NOT NULL AND COALESCE(dep.CM_Deployment_Status, 'Pending') != 'Completed')
           OR (dep.CM_Deployment_ID IS NULL AND test.CM_Testing_ID IS NOT NULL AND COALESCE(test.CM_Testing_Status, 'Pending') != 'Completed')
           OR (dep.CM_Deployment_ID IS NULL AND test.CM_Testing_ID IS NULL AND COALESCE(u.CM_Status, 'Pending') != 'Completed')
         )`,
      [projectId]
    );

    const pendingTasks = Number(pendingRows?.[0]?.pendingTasks || 0);
    const allCompleted = pendingTasks === 0;

    let projectStatus = "Active";
    if (allCompleted) {
      projectStatus = "Completed";
      await db.query(
        "UPDATE ccms_projects SET CM_Status = 'Completed', CM_Uploaded_At = NOW() WHERE CM_Project_ID = ?",
        [projectId]
      );
    } else {
      // If some tasks are still in progress or not completed, do not mark project as Completed
      projectStatus = "Active";
      await db.query(
        "UPDATE ccms_projects SET CM_Status = 'Active', CM_Uploaded_At = NOW() WHERE CM_Project_ID = ?",
        [projectId]
      );
    }

    return NextResponse.json({
      success: true,
      message: allCompleted
        ? "Customer feedback recorded successfully! All tasks completed - project marked as Completed."
        : "Customer feedback recorded successfully. Project status remains In Progress because some tasks are not completed yet.",
      projectStatus,
      allTasksCompleted: allCompleted,
      supportId: insertResult?.insertId
    });
  } catch (error: any) {
    console.error("POST /api/projects/live-host-support error:", error);
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}

export async function PUT(request: NextRequest) {
  try {
    const db = await getDb();
    const body = await request.json();
    const { supportId, customerName, customerFeedback } = body;

    if (!supportId) {
      return NextResponse.json({ success: false, error: "Support ID is required" }, { status: 400 });
    }
    if (!customerName || !customerName.trim()) {
      return NextResponse.json({ success: false, error: "Customer name is required" }, { status: 400 });
    }
    if (!customerFeedback || !customerFeedback.trim()) {
      return NextResponse.json({ success: false, error: "Customer feedback is required" }, { status: 400 });
    }

    await db.query(
      `UPDATE ccms_live_host_support
       SET CM_Customer_Name = ?,
           CM_Customer_Feedback = ?
       WHERE CM_Support_ID = ?`,
      [customerName.trim(), customerFeedback.trim(), supportId]
    );

    return NextResponse.json({ success: true, message: "Customer feedback updated successfully" });
  } catch (error: any) {
    console.error("PUT /api/projects/live-host-support error:", error);
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}

export async function DELETE(request: NextRequest) {
  try {
    const db = await getDb();
    const url = new URL(request.url);
    const supportId = url.searchParams.get("supportId");

    if (!supportId) {
      return NextResponse.json({ success: false, error: "Support ID is required" }, { status: 400 });
    }

    // Fetch project ID before deleting
    const [existing]: any = await db.query(
      "SELECT CM_Project_ID FROM ccms_live_host_support WHERE CM_Support_ID = ?",
      [supportId]
    );
    const projId = existing && existing[0]?.CM_Project_ID;

    await db.query("DELETE FROM ccms_live_host_support WHERE CM_Support_ID = ?", [supportId]);

    // If feedback is deleted, move project status to Pending
    let projectStatus = "Pending";
    if (projId) {
      const [remaining]: any = await db.query(
        "SELECT COUNT(*) as count FROM ccms_live_host_support WHERE CM_Project_ID = ?",
        [projId]
      );
      const remainingCount = remaining && remaining[0]?.count ? Number(remaining[0].count) : 0;
      if (remainingCount === 0) {
        // As requested: if feedback is deleted, move back to Pending
        await db.query(
          "UPDATE ccms_projects SET CM_Status = 'Pending', CM_Uploaded_At = NOW() WHERE CM_Project_ID = ?",
          [projId]
        );
        projectStatus = "Pending";
      } else {
        // If other feedback still remains, re-check whether all tasks are completed
        const [tasks]: any = await db.query(
          `SELECT t.CM_Task_ID,
                  COALESCE(
                    (SELECT tu.CM_Status 
                     FROM ccms_task_update tu 
                     WHERE tu.CM_Task_ID = t.CM_Task_ID 
                     ORDER BY tu.CM_Update_Date DESC, tu.CM_Uploaded_At DESC 
                     LIMIT 1),
                    'Pending'
                  ) AS latest_status,
                  (SELECT tt.CM_Testing_Status 
                   FROM ccms_task_testing tt 
                   WHERE tt.CM_Task_ID = t.CM_Task_ID 
                   LIMIT 1) AS testing_status
           FROM ccms_task_master t
           WHERE t.CM_Project_ID = ?`,
          [projId]
        );
        const hasTasks = Array.isArray(tasks) && tasks.length > 0;
        const allCompleted =
          hasTasks &&
          tasks.every((t: any) => t.latest_status === "Completed" || t.testing_status === "Completed");

        projectStatus = allCompleted ? "Completed" : "Pending";
        await db.query(
          "UPDATE ccms_projects SET CM_Status = ?, CM_Uploaded_At = NOW() WHERE CM_Project_ID = ?",
          [projectStatus, projId]
        );
      }
    }

    return NextResponse.json({
      success: true,
      message: "Feedback deleted successfully. Project status updated to " + projectStatus + ".",
      projectStatus
    });
  } catch (error: any) {
    console.error("DELETE /api/projects/live-host-support error:", error);
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}

