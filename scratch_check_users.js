const mysql = require('mysql2/promise');
const fs = require('fs');

let envConfig = {};
try {
  const envContent = fs.readFileSync('.env', 'utf8');
  envContent.split(/\r?\n/).forEach(line => {
    const trimmed = line.trim();
    if (trimmed && !trimmed.startsWith('#')) {
      const idx = trimmed.indexOf('=');
      if (idx !== -1) {
        envConfig[trimmed.substring(0, idx).trim()] = trimmed.substring(idx + 1).trim().replace(/^['"]|['"]$/g, '');
      }
    }
  });
} catch(e) {}

async function check() {
  const pool = mysql.createPool({
    host: envConfig.DB_HOST || '127.0.0.1',
    user: envConfig.DB_USER || 'root',
    password: envConfig.DB_PASSWORD || '',
    database: envConfig.DB_NAME || 'celeris_ccms'
  });
  
  const [cols] = await pool.query('DESCRIBE ccms_users');
  console.log('USER COLS:', cols.map(c => c.Field));
  
  const [users] = await pool.query('SELECT CM_User_ID, CM_Full_Name, CM_Role_ID, CM_Is_Active FROM ccms_users');
  console.log('USERS COUNT:', users.length);
  console.log('USERS:', users);
  
  await pool.end();
}
check().catch(console.error);

