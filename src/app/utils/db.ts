import mysql from 'mysql2/promise';

let pool: mysql.Pool | null = (globalThis as any).__MYSQL_POOL__ || null;
let migrationsRun = (globalThis as any).__MYSQL_MIGRATIONS_RUN__ || false;
let migrationPromise: Promise<void> | null = (globalThis as any).__MYSQL_MIGRATION_PROMISE__ || null;

interface DbConfig {
  host: string;
  user: string;
  password: string;
  database: string;
  waitForConnections: boolean;
  connectionLimit: number;
  maxIdle?: number;
  idleTimeout?: number;
  queueLimit: number;
  connectTimeout: number;
  multipleStatements: boolean;
  dateStrings?: boolean;
  timezone?: string;
  enableKeepAlive?: boolean;
  keepAliveInitialDelay?: number;
}

function createDbPool(config: DbConfig): mysql.Pool {
  return mysql.createPool(config);
}

async function getDb(): Promise<mysql.Pool> {
  const needsPool = !pool;
  // Skip slow DDL auto-migrations in production unless explicitly enabled via RUN_DB_MIGRATIONS=true.
  // Running ~20 sequential DDL/SHOW queries on every Vercel serverless cold start adds several seconds of latency.
  const shouldRunMigrations =
    process.env.RUN_DB_MIGRATIONS === 'true' ||
    (process.env.NODE_ENV !== 'production' && process.env.RUN_DB_MIGRATIONS !== 'false');
  const needsMigration = shouldRunMigrations && !migrationsRun;

  if (needsPool) {
    const isProd = process.env.NODE_ENV === 'production';
    const isServerless = Boolean(process.env.VERCEL || process.env.AWS_LAMBDA_FUNCTION_NAME);
    const defaultPoolSize = isServerless ? 10 : (isProd ? 50 : 25);
    const poolSize = Number(process.env.DB_POOL_SIZE || defaultPoolSize);
    const config: DbConfig = {
      host: (!process.env.DB_HOST || process.env.DB_HOST === 'localhost') ? '127.0.0.1' : process.env.DB_HOST,
      user: process.env.DB_USER || 'root',
      password: process.env.DB_PASSWORD || '',
      database: process.env.DB_NAME || 'celeris_ccms',
      waitForConnections: true,
      connectionLimit: poolSize,
      maxIdle: poolSize,
      idleTimeout: isServerless ? 30000 : 60000,
      queueLimit: Number(process.env.DB_QUEUE_LIMIT || 5000),
      connectTimeout: Number(process.env.DB_CONNECT_TIMEOUT || (isServerless ? 5000 : 10000)),
      multipleStatements: false,
      dateStrings: true,
      timezone: '+00:00',
      enableKeepAlive: true,
      keepAliveInitialDelay: 10000,
    };
    try {
      pool = createDbPool(config);
      (globalThis as any).__MYSQL_POOL__ = pool;
    } catch (poolErr) {
      console.error('❌ Error creating MySQL Pool:', poolErr);
      throw poolErr;
    }
  }

  if (needsMigration && pool) {
    if (!migrationPromise) {
      const activePool = pool;
      migrationPromise = (async () => {
        try {
          // Quick test query
          const [rows] = await activePool.query('SELECT 1 AS test');
          if (!rows || (Array.isArray(rows) && (rows as any[])[0]?.test !== 1)) {
            throw new Error('Database connection test failed');
          }

      // Auto-migrate: Create ccms_settings table
      try {
        await pool.query(`
          CREATE TABLE IF NOT EXISTS ccms_settings (
            setting_key VARCHAR(50) PRIMARY KEY,
            setting_value VARCHAR(255) NOT NULL,
            updated_at DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
          ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
        `);
      } catch (settingsMigrationError) {
        console.error('❌ Auto-migration error for ccms_settings:', settingsMigrationError);
      }

      // Auto-migrate: Check/add CM_Proposal_Doc column in ccms_sales_lead table
      try {
        const [columns]: any = await pool.query(`SHOW COLUMNS FROM ccms_sales_lead LIKE 'CM_Proposal_Doc'`);
        if (!columns || columns.length === 0) {
          console.log('Adding CM_Proposal_Doc column to ccms_sales_lead...');
          await pool.query(`ALTER TABLE ccms_sales_lead ADD COLUMN CM_Proposal_Doc LONGTEXT DEFAULT NULL`);
          console.log('✅ CM_Proposal_Doc column added successfully');
        }
      } catch (migrationError) {
        console.error('❌ Auto-migration error for CM_Proposal_Doc:', migrationError);
      }

      // Auto-migrate: Add CM_Current_Project_ID to ccms_users
      try {
        const [columns]: any = await pool.query(`SHOW COLUMNS FROM ccms_users LIKE 'CM_Current_Project_ID'`);
        if (!columns || columns.length === 0) {
          console.log('Adding CM_Current_Project_ID column to ccms_users...');
          await pool.query(`ALTER TABLE ccms_users ADD COLUMN CM_Current_Project_ID VARCHAR(50) DEFAULT NULL`);
          console.log('✅ CM_Current_Project_ID column added successfully');
        }
      } catch (userMigrationError) {
        console.error('❌ Auto-migration error for CM_Current_Project_ID:', userMigrationError);
      }

      // Auto-migrate: Add CM_Task_Type to ccms_task_master
      try {
        const [columns]: any = await pool.query(`SHOW COLUMNS FROM ccms_task_master LIKE 'CM_Task_Type'`);
        if (!columns || columns.length === 0) {
          console.log('Adding CM_Task_Type column to ccms_task_master...');
          await pool.query(`ALTER TABLE ccms_task_master ADD COLUMN CM_Task_Type VARCHAR(50) DEFAULT 'Development'`);
          console.log('✅ CM_Task_Type column added successfully');
        }
      } catch (taskTypeMigrationError) {
        console.error('❌ Auto-migration error for CM_Task_Type:', taskTypeMigrationError);
      }

      // Auto-migrate: Add CM_Working_Date to ccms_task_master
      try {
        const [columns]: any = await pool.query(`SHOW COLUMNS FROM ccms_task_master LIKE 'CM_Working_Date'`);
        if (!columns || columns.length === 0) {
          console.log('Adding CM_Working_Date column to ccms_task_master...');
          await pool.query(`ALTER TABLE ccms_task_master ADD COLUMN CM_Working_Date DATE DEFAULT NULL`);
          console.log('✅ CM_Working_Date column added successfully');
        }
      } catch (workingDateMigrationError) {
        console.error('❌ Auto-migration error for CM_Working_Date:', workingDateMigrationError);
      }

      // Auto-migrate: Create ccms_sales_lead_projects table if not exists, and seed data
      try {
        await pool.query(`
          CREATE TABLE IF NOT EXISTS ccms_sales_lead_projects (
            CM_Lead_Project_ID INT AUTO_INCREMENT PRIMARY KEY,
            CM_Lead_ID VARCHAR(20) NOT NULL,
            CM_Product_Name VARCHAR(150) NOT NULL,
            CM_Amount DECIMAL(15,2) DEFAULT NULL,
            CM_Proposal_Doc LONGTEXT DEFAULT NULL,
            CM_Status VARCHAR(50) DEFAULT 'New Lead',
            CM_Created_By VARCHAR(20) DEFAULT NULL,
            CM_Created_At DATETIME DEFAULT CURRENT_TIMESTAMP,
            CM_Updated_By VARCHAR(20) DEFAULT NULL,
            CM_Updated_At DATETIME DEFAULT NULL ON UPDATE CURRENT_TIMESTAMP,
            CM_Is_Deleted TINYINT(1) DEFAULT 0,
            INDEX idx_slp_lead (CM_Lead_ID),
            INDEX idx_slp_deleted (CM_Is_Deleted)
          ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
        `);
        console.log('✅ ccms_sales_lead_projects table verified/created successfully');

        // Drop CM_Project_ID column if it was previously created
        try {
          const [cols]: any = await pool.query(`SHOW COLUMNS FROM ccms_sales_lead_projects LIKE 'CM_Project_ID'`);
          if (cols && cols.length > 0) {
            console.log('Dropping CM_Project_ID column from ccms_sales_lead_projects...');
            await pool.query(`ALTER TABLE ccms_sales_lead_projects DROP COLUMN CM_Project_ID`);
            console.log('✅ CM_Project_ID column dropped successfully');
          }
        } catch (dropErr) {
          console.error('Error dropping CM_Project_ID column:', dropErr);
        }

        // Seed data from existing leads
        const [seedResult]: any = await pool.query(`
          INSERT INTO ccms_sales_lead_projects (CM_Lead_ID, CM_Product_Name, CM_Amount, CM_Proposal_Doc, CM_Status, CM_Created_At)
          SELECT 
            sl.CM_Lead_ID, 
            COALESCE(NULLIF(TRIM(sl.CM_Product_Required), ''), 'Default Product'), 
            COALESCE(sl.CM_Expected_Budget, 0), 
            sl.CM_Proposal_Doc, 
            sl.CM_Lead_Status, 
            sl.CM_Created_At
          FROM ccms_sales_lead sl
          WHERE sl.CM_Is_Deleted = 0 
            AND NOT EXISTS (
              SELECT 1 FROM ccms_sales_lead_projects slp WHERE slp.CM_Lead_ID = sl.CM_Lead_ID
            );
        `);
        if (seedResult && seedResult.affectedRows > 0) {
          console.log(`✅ Seeded ${seedResult.affectedRows} existing leads into ccms_sales_lead_projects`);
        }
      } catch (tableError) {
        console.error('❌ Auto-migration error for ccms_sales_lead_projects:', tableError);
      }

      // Auto-migrate: Create ccms_sales_amc table if not exists
      try {
        await pool.query(`
          CREATE TABLE IF NOT EXISTS ccms_sales_amc (
            CM_AMC_ID INT AUTO_INCREMENT PRIMARY KEY,
            CM_Lead_ID VARCHAR(20) NOT NULL,
            CM_Domain_Link VARCHAR(250) DEFAULT NULL,
            CM_Start_Date DATE DEFAULT NULL,
            CM_Expiry_Date DATE DEFAULT NULL,
            CM_Amount DECIMAL(15,2) DEFAULT NULL,
            CM_Status VARCHAR(50) DEFAULT 'Pending',
            CM_Created_By VARCHAR(20) DEFAULT NULL,
            CM_Created_At DATETIME DEFAULT CURRENT_TIMESTAMP,
            CM_Updated_By VARCHAR(20) DEFAULT NULL,
            CM_Updated_At DATETIME DEFAULT NULL ON UPDATE CURRENT_TIMESTAMP,
            CM_Is_Deleted TINYINT(1) DEFAULT 0,
            INDEX idx_amc_lead (CM_Lead_ID),
            INDEX idx_amc_expiry (CM_Expiry_Date),
            INDEX idx_amc_status (CM_Status),
            INDEX idx_amc_deleted (CM_Is_Deleted)
          ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
        `);
        console.log('✅ ccms_sales_amc table verified/created successfully');
      } catch (amcTableError) {
        console.error('❌ Auto-migration error for ccms_sales_amc:', amcTableError);
      }

      // Auto-migrate: Add CM_AMC_Type to ccms_sales_amc if not exists
      try {
        const [columns]: any = await pool.query(`SHOW COLUMNS FROM ccms_sales_amc LIKE 'CM_AMC_Type'`);
        if (!columns || columns.length === 0) {
          console.log('Adding CM_AMC_Type column to ccms_sales_amc...');
          await pool.query(`ALTER TABLE ccms_sales_amc ADD COLUMN CM_AMC_Type VARCHAR(50) DEFAULT 'Website'`);
          console.log('✅ CM_AMC_Type column added successfully');
        }
      } catch (amcAlterError) {
        console.error('❌ Auto-migration error for ccms_sales_amc CM_AMC_Type:', amcAlterError);
      }

      // Auto-migrate: Add CM_AMC_ID to ccms_sales_payment if not exists
      try {
        const [columns]: any = await pool.query(`SHOW COLUMNS FROM ccms_sales_payment LIKE 'CM_AMC_ID'`);
        if (!columns || columns.length === 0) {
          console.log('Adding CM_AMC_ID column to ccms_sales_payment...');
          await pool.query(`ALTER TABLE ccms_sales_payment ADD COLUMN CM_AMC_ID INT DEFAULT NULL`);
          console.log('✅ CM_AMC_ID column added successfully');
        }
      } catch (paymentAlterError) {
        console.error('❌ Auto-migration error for ccms_sales_payment CM_AMC_ID:', paymentAlterError);
      }

      // Auto-migrate: Verify and insert Sales AMC nav link
      try {
        const [existingLink]: any = await pool.query(`SELECT CM_Nav_Link_ID FROM ccms_nav_link WHERE CM_Name = 'Sales AMC'`);
        if (!existingLink || existingLink.length === 0) {
          console.log('Inserting Sales AMC nav link into ccms_nav_link...');
          await pool.query(`
            INSERT INTO ccms_nav_link (CM_Name, CM_Path, CM_Section) 
            VALUES ('Sales AMC', '/dashboard/crm/amc', 'Sales')
          `);
          // Get the inserted link ID
          const [insertedLink]: any = await pool.query(`SELECT CM_Nav_Link_ID FROM ccms_nav_link WHERE CM_Name = 'Sales AMC'`);
          if (insertedLink && insertedLink.length > 0) {
            const navLinkId = insertedLink[0].CM_Nav_Link_ID;
            console.log(`Granting Sales AMC privilege to Admin role for link ID: ${navLinkId}`);
            await pool.query(`
              INSERT INTO ccms_privilege_master (CM_Role_ID, CM_Nav_Link_ID)
              VALUES ('ROL000001', ?)
            `, [navLinkId]);
            console.log('✅ Sales AMC privilege granted successfully');
          }
        }
      } catch (navError) {
        console.error('❌ Auto-migration error for Sales AMC nav link:', navError);
      }

      // Auto-migrate: Create ccms_task_testing table if not exists
      try {
        await pool.query(`
          CREATE TABLE IF NOT EXISTS ccms_task_testing (
            CM_Testing_ID INT AUTO_INCREMENT PRIMARY KEY,
            CM_Task_ID VARCHAR(50) NOT NULL,
            CM_Project_ID VARCHAR(50) NOT NULL,
            CM_Tester_ID VARCHAR(50) DEFAULT NULL,
            CM_Tester_Team VARCHAR(100) DEFAULT NULL,
            CM_Testing_Status VARCHAR(50) DEFAULT 'Assign Task',
            CM_Assign_Date DATE DEFAULT NULL,
            CM_Due_Date DATE DEFAULT NULL,
            CM_Completed_Date DATE DEFAULT NULL,
            CM_Remarks TEXT DEFAULT NULL,
            CM_Work_Hours DECIMAL(5,2) DEFAULT 0,
            CM_Created_At DATETIME DEFAULT CURRENT_TIMESTAMP,
            CM_Updated_At DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
            UNIQUE KEY uk_testing_task (CM_Task_ID),
            INDEX idx_testing_project (CM_Project_ID),
            INDEX idx_testing_status (CM_Testing_Status)
          ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
        `);
        console.log('✅ ccms_task_testing table verified/created successfully');
      } catch (testingTableError) {
        console.error('❌ Auto-migration error for ccms_task_testing:', testingTableError);
      }

      // Auto-migrate: Create ccms_task_deployment table if not exists
      try {
        await pool.query(`
          CREATE TABLE IF NOT EXISTS ccms_task_deployment (
            CM_Deployment_ID INT AUTO_INCREMENT PRIMARY KEY,
            CM_Task_ID VARCHAR(50) NOT NULL,
            CM_Project_ID VARCHAR(50) NOT NULL,
            CM_Deployer_ID VARCHAR(50) DEFAULT NULL,
            CM_Deployment_Status VARCHAR(50) DEFAULT 'Assign Task',
            CM_Assign_Date DATE DEFAULT NULL,
            CM_Due_Date DATE DEFAULT NULL,
            CM_Completed_Date DATE DEFAULT NULL,
            CM_Remarks TEXT DEFAULT NULL,
            CM_Work_Hours DECIMAL(5,2) DEFAULT 0,
            CM_Created_At DATETIME DEFAULT CURRENT_TIMESTAMP,
            CM_Updated_At DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
            UNIQUE KEY uk_deployment_task (CM_Task_ID),
            INDEX idx_deployment_project (CM_Project_ID),
            INDEX idx_deployment_status (CM_Deployment_Status)
          ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
        `);
        console.log('✅ ccms_task_deployment table verified/created successfully');
      } catch (deploymentTableError) {
        console.error('❌ Auto-migration error for ccms_task_deployment:', deploymentTableError);
      }

      // Auto-migrate: Create ccms_task_franchise table if not exists
      try {
        await pool.query(`
          CREATE TABLE IF NOT EXISTS ccms_task_franchise (
            CM_Franchise_Task_ID INT AUTO_INCREMENT PRIMARY KEY,
            CM_Task_Code VARCHAR(50) NOT NULL,
            CM_Project_ID VARCHAR(50) DEFAULT NULL,
            CM_Title VARCHAR(255) NOT NULL,
            CM_Assigned_Member_ID VARCHAR(50) NOT NULL,
            CM_Assign_Date DATE DEFAULT NULL,
            CM_Due_Date DATE DEFAULT NULL,
            CM_Completed_Date DATE DEFAULT NULL,
            CM_Status VARCHAR(50) DEFAULT 'Pending',
            CM_Follow_Up_Needed VARCHAR(10) DEFAULT 'No',
            CM_Customer_Name VARCHAR(150) DEFAULT NULL,
            CM_Customer_Phone VARCHAR(50) DEFAULT NULL,
            CM_Follow_Up_Notes TEXT DEFAULT NULL,
            CM_Follow_Ups JSON DEFAULT NULL,
            CM_Remarks TEXT DEFAULT NULL,
            CM_Created_By VARCHAR(100) DEFAULT NULL,
            CM_Created_At DATETIME DEFAULT CURRENT_TIMESTAMP,
            CM_Updated_At DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
            UNIQUE KEY uk_franchise_code (CM_Task_Code),
            INDEX idx_frn_member (CM_Assigned_Member_ID),
            INDEX idx_frn_status (CM_Status),
            INDEX idx_frn_project (CM_Project_ID)
          ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
        `);
        console.log('✅ ccms_task_franchise table verified/created successfully');
      } catch (franchiseTableError) {
        console.error('❌ Auto-migration error for ccms_task_franchise:', franchiseTableError);
      }

      // Auto-migrate: Create ccms_live_host_support table if not exists
      try {
        await pool.query(`
          CREATE TABLE IF NOT EXISTS ccms_live_host_support (
            CM_Support_ID INT AUTO_INCREMENT PRIMARY KEY,
            CM_Project_ID VARCHAR(50) NOT NULL,
            CM_Customer_Name VARCHAR(150) NOT NULL,
            CM_Customer_Feedback TEXT NOT NULL,
            CM_Created_By VARCHAR(100) DEFAULT NULL,
            CM_Created_At DATETIME DEFAULT CURRENT_TIMESTAMP,
            CM_Updated_At DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
            INDEX idx_support_project (CM_Project_ID)
          ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
        `);
        console.log('✅ ccms_live_host_support table verified/created successfully');
      } catch (supportTableError) {
        console.error('❌ Auto-migration error for ccms_live_host_support:', supportTableError);
      }

      // Auto-migrate: Performance indexes for ccms_attendance and ccms_labor
      try {
        const [attIndexes]: any = await pool.query(`SHOW INDEX FROM ccms_attendance WHERE Key_name = 'idx_att_date'`);
        if (!attIndexes || attIndexes.length === 0) {
          console.log('Adding index idx_att_date to ccms_attendance...');
          await pool.query(`CREATE INDEX idx_att_date ON ccms_attendance (CM_Attendance_Date)`);
          console.log('✅ Index idx_att_date added successfully');
        }
      } catch (attDateErr) {
        // Table or index may already exist
      }

      try {
        const [attLaborIndexes]: any = await pool.query(`SHOW INDEX FROM ccms_attendance WHERE Key_name = 'idx_att_labor_date'`);
        if (!attLaborIndexes || attLaborIndexes.length === 0) {
          console.log('Adding index idx_att_labor_date to ccms_attendance...');
          await pool.query(`CREATE INDEX idx_att_labor_date ON ccms_attendance (CM_Labor_ID, CM_Attendance_Date)`);
          console.log('✅ Index idx_att_labor_date added successfully');
        }
      } catch (attLaborErr) {}

      try {
        const [laborStatusIndexes]: any = await pool.query(`SHOW INDEX FROM ccms_labor WHERE Key_name = 'idx_labor_status'`);
        if (!laborStatusIndexes || laborStatusIndexes.length === 0) {
          console.log('Adding index idx_labor_status to ccms_labor...');
          await pool.query(`CREATE INDEX idx_labor_status ON ccms_labor (CM_Status)`);
          console.log('✅ Index idx_labor_status added successfully');
        }
      } catch (laborStatusErr) {}

      migrationsRun = true;
      (globalThis as any).__MYSQL_MIGRATIONS_RUN__ = true;
      console.log('✅ Database auto-migrations applied successfully');
    } catch (migrateErr) {
      console.error('❌ Database migration/initialization error:', migrateErr);
      migrationsRun = false;
    } finally {
      migrationPromise = null;
      (globalThis as any).__MYSQL_MIGRATION_PROMISE__ = null;
    }
      })();
      (globalThis as any).__MYSQL_MIGRATION_PROMISE__ = migrationPromise;
    }
    await migrationPromise;
  }

  return pool!;
}

export async function queryDb(sql: string, params: any[] = []) {
  const activePool = await getDb();
  return activePool.execute(sql, params);
}

export async function getConnection() {
  const activePool = await getDb();
  return activePool.getConnection();
}

export default getDb;
