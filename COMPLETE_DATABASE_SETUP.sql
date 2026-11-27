-- ==============================================================================
-- CELERIS COST MANAGEMENT SYSTEM (CCMS) - COMPLETE DATABASE SETUP
-- Database: celeris_ccms
-- ==============================================================================

-- 1. ADD NEW COLUMNS TO EXISTING TABLES (If they already exist)
-- ------------------------------------------------------------------------------
ALTER TABLE ccms_task_master 
  ADD COLUMN IF NOT EXISTS CM_Task_Type VARCHAR(50) DEFAULT 'Development',
  ADD COLUMN IF NOT EXISTS CM_Working_Date DATE DEFAULT NULL AFTER CM_Assign_Date;

ALTER TABLE ccms_users 
  ADD COLUMN IF NOT EXISTS CM_Current_Project_ID VARCHAR(50) DEFAULT NULL;

ALTER TABLE ccms_sales_lead 
  ADD COLUMN IF NOT EXISTS CM_Proposal_Doc LONGTEXT DEFAULT NULL;

ALTER TABLE ccms_sales_amc 
  ADD COLUMN IF NOT EXISTS CM_AMC_Type VARCHAR(50) DEFAULT 'Website';

ALTER TABLE ccms_sales_payment 
  ADD COLUMN IF NOT EXISTS CM_AMC_ID INT DEFAULT NULL;


-- 2. CREATE NEW FEATURE TABLES
-- ------------------------------------------------------------------------------

-- (A) Franchise Tasks & Partner Center Visits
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

-- (B) QA & Bug Testing Workflow Tasks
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

-- (C) Staging & Production Deployment Tasks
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

-- (D) Live Host Support Tickets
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

-- (E) CRM Sales Leads Pipeline
CREATE TABLE IF NOT EXISTS ccms_sales_lead (
  CM_Lead_ID VARCHAR(20) PRIMARY KEY,
  CM_Client_Name VARCHAR(150) NOT NULL,
  CM_Company_Name VARCHAR(150) DEFAULT NULL,
  CM_Contact_Number VARCHAR(50) DEFAULT NULL,
  CM_Email VARCHAR(150) DEFAULT NULL,
  CM_City VARCHAR(100) DEFAULT NULL,
  CM_Industrial_Type VARCHAR(100) DEFAULT NULL,
  CM_Product_Required VARCHAR(150) DEFAULT NULL,
  CM_Expected_Budget DECIMAL(15,2) DEFAULT 0,
  CM_Proposal_Doc LONGTEXT DEFAULT NULL,
  CM_Lead_Status VARCHAR(50) DEFAULT 'New Lead',
  CM_Created_By VARCHAR(50) DEFAULT NULL,
  CM_Created_At DATETIME DEFAULT CURRENT_TIMESTAMP,
  CM_Updated_At DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CM_Is_Deleted TINYINT(1) DEFAULT 0,
  INDEX idx_lead_status (CM_Lead_Status),
  INDEX idx_lead_deleted (CM_Is_Deleted)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

-- (F) Field Visits & Follow-up Logs
CREATE TABLE IF NOT EXISTS ccms_sales_visit (
  CM_Visit_ID INT AUTO_INCREMENT PRIMARY KEY,
  CM_Lead_ID VARCHAR(20) NOT NULL,
  CM_Visit_Date DATE NOT NULL,
  CM_Purpose VARCHAR(255) DEFAULT NULL,
  CM_Executive_ID VARCHAR(50) DEFAULT NULL,
  CM_Demo_Given VARCHAR(10) DEFAULT 'No',
  CM_Visit_Product VARCHAR(150) DEFAULT NULL,
  CM_Visit_Status VARCHAR(50) DEFAULT 'Follow-up Needed',
  CM_Remarks TEXT DEFAULT NULL,
  CM_Next_Follow_Up_Date DATE DEFAULT NULL,
  CM_Next_Follow_Up_Time TIME DEFAULT NULL,
  CM_Created_By VARCHAR(50) DEFAULT NULL,
  CM_Created_At DATETIME DEFAULT CURRENT_TIMESTAMP,
  CM_Updated_At DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  INDEX idx_visit_lead (CM_Lead_ID),
  INDEX idx_visit_date (CM_Visit_Date),
  INDEX idx_visit_next_followup (CM_Next_Follow_Up_Date)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

-- (G) Annual Maintenance Contracts (AMC)
CREATE TABLE IF NOT EXISTS ccms_sales_amc (
  CM_AMC_ID INT AUTO_INCREMENT PRIMARY KEY,
  CM_Lead_ID VARCHAR(20) NOT NULL,
  CM_Domain_Link VARCHAR(250) DEFAULT NULL,
  CM_Start_Date DATE DEFAULT NULL,
  CM_Expiry_Date DATE DEFAULT NULL,
  CM_Amount DECIMAL(15,2) DEFAULT NULL,
  CM_AMC_Type VARCHAR(50) DEFAULT 'Website',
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

-- (H) Client Payments for Leads & AMCs
CREATE TABLE IF NOT EXISTS ccms_sales_payment (
  CM_Payment_ID INT AUTO_INCREMENT PRIMARY KEY,
  CM_Lead_ID VARCHAR(20) NOT NULL,
  CM_AMC_ID INT DEFAULT NULL,
  CM_Amount_Paid DECIMAL(15,2) NOT NULL,
  CM_Payment_Date DATE NOT NULL,
  CM_Payment_Mode VARCHAR(50) DEFAULT 'Online',
  CM_Reference_Number VARCHAR(100) DEFAULT NULL,
  CM_Invoice_Number VARCHAR(100) DEFAULT NULL,
  CM_Notes TEXT DEFAULT NULL,
  CM_Created_By VARCHAR(50) DEFAULT NULL,
  CM_Created_At DATETIME DEFAULT CURRENT_TIMESTAMP,
  CM_Updated_At DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CM_Is_Deleted TINYINT(1) DEFAULT 0,
  INDEX idx_pay_lead (CM_Lead_ID),
  INDEX idx_pay_amc (CM_AMC_ID),
  INDEX idx_pay_date (CM_Payment_Date)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

-- (I) Lead Products & Requirements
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

-- (J) Dynamic Application Settings
CREATE TABLE IF NOT EXISTS ccms_settings (
  CM_Setting_ID INT AUTO_INCREMENT PRIMARY KEY,
  CM_Setting_Key VARCHAR(100) NOT NULL UNIQUE,
  CM_Setting_Value LONGTEXT DEFAULT NULL,
  CM_Description VARCHAR(255) DEFAULT NULL,
  CM_Created_At DATETIME DEFAULT CURRENT_TIMESTAMP,
  CM_Updated_At DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;


-- 3. AUTO-ID TRIGGERS (Required for generating TSK, CUS, PRJ IDs without errors)
-- ------------------------------------------------------------------------------
DELIMITER $$

DROP TRIGGER IF EXISTS trg_bi_ccms_task_master$$
CREATE TRIGGER trg_bi_ccms_task_master
BEFORE INSERT ON ccms_task_master
FOR EACH ROW
BEGIN
    DECLARE last_id INT DEFAULT 0;
    IF NEW.CM_Task_ID IS NULL OR NEW.CM_Task_ID = '' THEN
        SELECT IFNULL(MAX(CAST(SUBSTRING(CM_Task_ID, 4) AS UNSIGNED)), 0)
        INTO last_id FROM ccms_task_master;
        SET NEW.CM_Task_ID = CONCAT('TSK', LPAD(last_id + 1, 6, '0'));
    END IF;
END$$

DROP TRIGGER IF EXISTS trg_bi_ccms_customer$$
CREATE TRIGGER trg_bi_ccms_customer
BEFORE INSERT ON ccms_customer
FOR EACH ROW
BEGIN
    DECLARE last_id INT DEFAULT 0;
    IF NEW.CM_Customer_ID IS NULL OR NEW.CM_Customer_ID = '' THEN
        SELECT IFNULL(MAX(CAST(SUBSTRING(CM_Customer_ID, 4) AS UNSIGNED)), 0)
        INTO last_id FROM ccms_customer;
        SET NEW.CM_Customer_ID = CONCAT('CUS', LPAD(last_id + 1, 6, '0'));
    END IF;
END$$

DELIMITER ;

