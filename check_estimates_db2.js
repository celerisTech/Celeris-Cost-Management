const mysql = require('mysql2/promise');

async function run() {
  const conn = await mysql.createConnection({
    host: '127.0.0.1',
    user: 'root',
    password: process.env.DB_PASSWORD || '123456',
    database: 'celeris_ccms',
  });

  const [estRows] = await conn.query(`
    SELECT * FROM ccms_solar_estimates WHERE CM_Project_ID = 'PRJ000075'
  `);
  console.log('ccms_solar_estimates for PRJ000075:', estRows);

  const [allEsts] = await conn.query(`
    SELECT CM_ID, CM_Project_ID, CM_Project_Name, CM_Total, CM_Equipment_Total, CM_Labor_Total, CM_Other_Total
    FROM ccms_solar_estimates
    ORDER BY CM_Created_At DESC
    LIMIT 10
  `);
  console.log('Recent ccms_solar_estimates:', allEsts);

  await conn.end();
}

run().catch(console.error);

