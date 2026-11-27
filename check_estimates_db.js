const mysql = require('mysql2/promise');

async function run() {
  const conn = await mysql.createConnection({
    host: '127.0.0.1',
    user: 'root',
    password: process.env.DB_PASSWORD || '123456',
    database: 'celeris_ccms',
  });

  const [projs] = await conn.query(`
    SELECT CM_Project_ID, CM_Project_Code, CM_Project_Name, CM_Estimated_Cost
    FROM ccms_projects
    ORDER BY CM_Created_At DESC
    LIMIT 10
  `);
  console.log('Projects estimated cost:', projs);

  // Check ccms_solar_estimates
  const [estimates] = await conn.query(`
    SELECT * FROM ccms_solar_estimates LIMIT 5
  `);
  console.log('Solar estimates:', estimates);

  await conn.end();
}

run().catch(console.error);

