const mysql = require('mysql2/promise');

async function checkPrj75() {
  const pool = mysql.createPool({
    host: '127.0.0.1',
    user: 'root',
    password: '123456',
    database: 'celeris_ccms',
  });

  const [rows] = await pool.query(
    `SELECT t.CM_Task_ID, t.CM_Task_Name, t.CM_Engineer_ID, u.CM_Full_Name,
            test.CM_Testing_ID, test.CM_Tester_ID, u_test.CM_Full_Name as Tester_Name, 
            test.CM_Testing_Status, test.CM_Assign_Date, test.CM_Due_Date
     FROM ccms_task_master t
     LEFT JOIN ccms_users u ON t.CM_Engineer_ID = u.CM_User_ID
     LEFT JOIN ccms_task_testing test ON t.CM_Task_ID = test.CM_Task_ID
     LEFT JOIN ccms_users u_test ON test.CM_Tester_ID = u_test.CM_User_ID
     WHERE t.CM_Project_ID = 'PRJ000075'`
  );
  console.log('All tasks in PRJ000075:');
  console.table(rows);

  await pool.end();
}

checkPrj75().catch(console.error);
