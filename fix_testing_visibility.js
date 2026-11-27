const fs = require('fs');

// 1. Update src/app/api/engineer-projects/[projectId]/task/route.ts
const taskRoutePath = 'src/app/api/engineer-projects/[projectId]/task/route.ts';
let taskRoute = fs.readFileSync(taskRoutePath, 'utf8');

const oldSelect = `          CASE 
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
          dep.CM_Deployment_Status`;

const newSelect = `          CASE 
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
          test.CM_Tester_ID,
          dep.CM_Deployer_ID,
          t.CM_Engineer_ID AS Dev_Engineer_ID,
          CASE
            WHEN dep.CM_Deployment_Status IS NOT NULL AND dep.CM_Deployment_Status != '' THEN 'Deployment'
            WHEN test.CM_Testing_Status IS NOT NULL AND test.CM_Testing_Status != '' THEN 'Testing'
            ELSE 'Development'
          END AS stage_name`;

taskRoute = taskRoute.replace(oldSelect, newSelect);
fs.writeFileSync(taskRoutePath, taskRoute, 'utf8');
console.log('Updated [projectId]/task/route.ts');


// 2. Update src/app/api/engineer-projects/route.ts
const engProjectsRoutePath = 'src/app/api/engineer-projects/route.ts';
let engRoute = fs.readFileSync(engProjectsRoutePath, 'utf8');

const oldEngSelect = `        test.CM_Testing_Status,
        dep.CM_Deployment_Status`;

const newEngSelect = `        test.CM_Testing_Status,
        dep.CM_Deployment_Status,
        test.CM_Tester_ID,
        dep.CM_Deployer_ID,
        CASE
          WHEN dep.CM_Deployment_Status IS NOT NULL AND dep.CM_Deployment_Status != '' THEN 'Deployment'
          WHEN test.CM_Testing_Status IS NOT NULL AND test.CM_Testing_Status != '' THEN 'Testing'
          ELSE 'Development'
        END AS stage_name`;

if (engRoute.includes(oldEngSelect)) {
  engRoute = engRoute.replace(oldEngSelect, newEngSelect);
  fs.writeFileSync(engProjectsRoutePath, engRoute, 'utf8');
  console.log('Updated engineer-projects/route.ts');
}


// 3. Update src/app/api/task-update/[taskId]/route.ts to sync testing and deployment tables
const taskUpdateRoutePath = 'src/app/api/task-update/[taskId]/route.ts';
let updateRoute = fs.readFileSync(taskUpdateRoutePath, 'utf8');

const targetInsert = `      // 1. Insert task update
      await connection.execute(
        \`INSERT INTO ccms_task_update 
          (CM_Task_ID, CM_Project_ID, CM_Engineer_ID, CM_Update_Date, CM_Status, CM_Remarks, CM_Work_Hours, CM_Uploaded_By, CM_Image_URL, CM_Uploaded_At)
         VALUES ( ?, ?, ?, ?, ?, ?, ?, ?, ?, NOW())\`,
        [// Generate a unique ID for the update
          taskId,
          projectId,
          engineerId,
          updateDate || new Date().toISOString().split('T')[0],
          status,
          remarks, 
          workHours,
          uploadedBy,
          imagePath,
        ]
      );`;

const replacementInsert = `      // 1. Insert task update
      await connection.execute(
        \`INSERT INTO ccms_task_update 
          (CM_Task_ID, CM_Project_ID, CM_Engineer_ID, CM_Update_Date, CM_Status, CM_Remarks, CM_Work_Hours, CM_Uploaded_By, CM_Image_URL, CM_Uploaded_At)
         VALUES ( ?, ?, ?, ?, ?, ?, ?, ?, ?, NOW())\`,
        [
          taskId,
          projectId,
          engineerId,
          updateDate || new Date().toISOString().split('T')[0],
          status,
          remarks, 
          workHours,
          uploadedBy,
          imagePath,
        ]
      );

      // Sync status with ccms_task_testing if engineer is tester or task in testing
      try {
        await connection.execute(
          \`UPDATE ccms_task_testing 
            SET CM_Testing_Status = ?,
                CM_Remarks = COALESCE(?, CM_Remarks),
                CM_Work_Hours = CM_Work_Hours + ?,
                CM_Completed_Date = IF(? = 'Completed', CURDATE(), CM_Completed_Date)
            WHERE CM_Task_ID = ? AND (CM_Tester_ID = ? OR CM_Tester_ID IS NULL)\`,
          [status, remarks || null, workHours || 0, status, taskId, engineerId]
        );
      } catch (err) {
        console.error('Error syncing testing update:', err);
      }

      // Sync status with ccms_task_deployment if engineer is deployer or task in deployment
      try {
        await connection.execute(
          \`UPDATE ccms_task_deployment 
            SET CM_Deployment_Status = ?,
                CM_Remarks = COALESCE(?, CM_Remarks),
                CM_Work_Hours = CM_Work_Hours + ?,
                CM_Completed_Date = IF(? = 'Completed', CURDATE(), CM_Completed_Date)
            WHERE CM_Task_ID = ? AND (CM_Deployer_ID = ? OR CM_Deployer_ID IS NULL)\`,
          [status, remarks || null, workHours || 0, status, taskId, engineerId]
        );
      } catch (err) {
        console.error('Error syncing deployment update:', err);
      }`;

if (updateRoute.includes(targetInsert)) {
  updateRoute = updateRoute.replace(targetInsert, replacementInsert);
  fs.writeFileSync(taskUpdateRoutePath, updateRoute, 'utf8');
  console.log('Updated task-update/[taskId]/route.ts');
}


// 4. Update TaskUpdateClient.jsx
const clientPath = 'src/app/engineer/taskupdate/TaskUpdateClient.jsx';
let clientContent = fs.readFileSync(clientPath, 'utf8');

// Update getTaskDelayInfo to prioritize testing and deployment status over stale dev updates
const oldGetTaskDelayInfo = `  // Get delay information for a specific task based on actual updates
  const getTaskDelayInfo = (task) => {
    if (!task) return { isDelayed: false, delayDays: 0, latestStatus: 'Not Updated' };

    const latestUpdate = getLatestUpdate(task.CM_Task_ID);
    const dueDate = new Date(task.CM_Due_Date);
    const now = new Date();

    if (!latestUpdate) {
      const delayDays = calculateDelayDays(task.CM_Due_Date, now.toISOString().split('T')[0]);

      return {
        isDelayed: delayDays > 0,
        delayDays: delayDays,
        latestStatus: task.task_status || "Not Started",
        lastUpdated: 'Never'
      };
    }

    const updateDate = latestUpdate.CM_Update_Date;
    const delayDays = calculateDelayDays(task.CM_Due_Date, updateDate);

    return {
      isDelayed: delayDays > 0,
      delayDays: delayDays,
      latestStatus: task.task_status || latestUpdate.CM_Status || "Not Updated",
      lastUpdated: latestUpdate ? formatDateTime(latestUpdate.CM_Uploaded_At) : 'Never'
    };
  };`;

const newGetTaskDelayInfo = `  // Get delay information for a specific task based on actual updates
  const getTaskDelayInfo = (task) => {
    if (!task) return { isDelayed: false, delayDays: 0, latestStatus: 'Not Updated' };

    const latestUpdate = getLatestUpdate(task.CM_Task_ID);
    const now = new Date();

    // 1. If task is in Testing stage (either assigned as tester or has testing status)
    if (task.stage_name === 'Testing' || (task.CM_Testing_Status && !task.CM_Deployment_Status)) {
      const delayDays = calculateDelayDays(task.CM_Due_Date, now.toISOString().split('T')[0]);
      return {
        isDelayed: delayDays > 0,
        delayDays: delayDays,
        latestStatus: task.CM_Testing_Status || task.task_status || "Pending",
        lastUpdated: latestUpdate ? formatDateTime(latestUpdate.CM_Uploaded_At) : 'Never'
      };
    }

    // 2. If task is in Deployment stage
    if (task.stage_name === 'Deployment' || task.CM_Deployment_Status) {
      const delayDays = calculateDelayDays(task.CM_Due_Date, now.toISOString().split('T')[0]);
      return {
        isDelayed: delayDays > 0,
        delayDays: delayDays,
        latestStatus: task.CM_Deployment_Status || task.task_status || "Pending",
        lastUpdated: latestUpdate ? formatDateTime(latestUpdate.CM_Uploaded_At) : 'Never'
      };
    }

    // 3. Regular development task
    if (!latestUpdate) {
      const delayDays = calculateDelayDays(task.CM_Due_Date, now.toISOString().split('T')[0]);

      return {
        isDelayed: delayDays > 0,
        delayDays: delayDays,
        latestStatus: task.task_status || "Not Started",
        lastUpdated: 'Never'
      };
    }

    const updateDate = latestUpdate.CM_Update_Date;
    const delayDays = calculateDelayDays(task.CM_Due_Date, updateDate);

    return {
      isDelayed: delayDays > 0,
      delayDays: delayDays,
      latestStatus: latestUpdate.CM_Status || task.task_status || "Not Updated",
      lastUpdated: latestUpdate ? formatDateTime(latestUpdate.CM_Uploaded_At) : 'Never'
    };
  };`;

clientContent = clientContent.replace(oldGetTaskDelayInfo, newGetTaskDelayInfo);

// Add Stage Badge (Testing / Deployment / Development) next to task name in Desktop Table
const oldTableTaskName = `                            <td className="px-3 py-2 border border-slate-300 font-medium text-blue-600">
                              <div className="flex flex-col items-start gap-1">
                                <span>{task.CM_Task_Name}</span>`;

const newTableTaskName = `                            <td className="px-3 py-2 border border-slate-300 font-medium text-blue-600">
                              <div className="flex flex-col items-start gap-1.5">
                                <div className="flex items-center gap-2 flex-wrap">
                                  <span className="font-bold text-slate-800">{task.CM_Task_Name}</span>
                                  {/* Workflow Stage Badge */}
                                  {(task.stage_name === "Testing" || (task.CM_Testing_Status && !task.CM_Deployment_Status)) ? (
                                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-100 text-amber-800 border border-amber-300 shadow-xs">
                                      🧪 Testing
                                    </span>
                                  ) : (task.stage_name === "Deployment" || task.CM_Deployment_Status) ? (
                                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-purple-100 text-purple-800 border border-purple-300 shadow-xs">
                                      🚀 Deployment
                                    </span>
                                  ) : (
                                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-blue-50 text-blue-700 border border-blue-200 shadow-xs">
                                      💻 Development
                                    </span>
                                  )}
                                </div>`;

clientContent = clientContent.replace(oldTableTaskName, newTableTaskName);

// Add Stage Badge next to task name in Mobile Card View
const oldMobileTaskName = `                        <div>
                          <h3 className="font-bold text-blue-600 text-sm leading-tight">{task.CM_Task_Name}</h3>`;

const newMobileTaskName = `                        <div>
                          <div className="flex items-center gap-2 flex-wrap mb-1">
                            <h3 className="font-bold text-slate-900 text-sm leading-tight">{task.CM_Task_Name}</h3>
                            {(task.stage_name === "Testing" || (task.CM_Testing_Status && !task.CM_Deployment_Status)) ? (
                              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-100 text-amber-800 border border-amber-300 shadow-xs">
                                🧪 Testing
                              </span>
                            ) : (task.stage_name === "Deployment" || task.CM_Deployment_Status) ? (
                              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-purple-100 text-purple-800 border border-purple-300 shadow-xs">
                                🚀 Deployment
                              </span>
                            ) : (
                              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-blue-50 text-blue-700 border border-blue-200 shadow-xs">
                                💻 Development
                              </span>
                            )}
                          </div>`;

clientContent = clientContent.replace(oldMobileTaskName, newMobileTaskName);

fs.writeFileSync(clientPath, clientContent, 'utf8');
console.log('Updated TaskUpdateClient.jsx with stage badges and testing pending status!');

