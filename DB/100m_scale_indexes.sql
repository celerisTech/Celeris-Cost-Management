-- =============================================================================
-- Celeris CCMS - 1 Crore (10M) Users & 10 Crore (100M) Rows Performance Indexes
-- Safe, idempotent migration for MySQL 8.0+ (adds indexes only if missing).
-- Run: mysql -u <user> -p <database> < DB/100m_scale_indexes.sql
-- =============================================================================

DELIMITER $$

DROP PROCEDURE IF EXISTS ccms_add_index_if_missing$$
CREATE PROCEDURE ccms_add_index_if_missing(
  IN tbl_name VARCHAR(64),
  IN idx_name VARCHAR(64),
  IN idx_cols VARCHAR(255)
)
BEGIN
  DECLARE tbl_exists INT DEFAULT 0;
  DECLARE idx_exists INT DEFAULT 0;

  SELECT COUNT(1) INTO tbl_exists
  FROM information_schema.tables
  WHERE table_schema = DATABASE()
    AND table_name = tbl_name;

  IF tbl_exists > 0 THEN
    SELECT COUNT(1) INTO idx_exists
    FROM information_schema.statistics
    WHERE table_schema = DATABASE()
      AND table_name = tbl_name
      AND index_name = idx_name;

    IF idx_exists = 0 THEN
      SET @ddl = CONCAT('ALTER TABLE `', tbl_name, '` ADD INDEX `', idx_name, '` (', idx_cols, ')');
      PREPARE stmt FROM @ddl;
      EXECUTE stmt;
      DEALLOCATE PREPARE stmt;
    END IF;
  END IF;
END$$

DELIMITER ;

-- -----------------------------------------------------------------------------
-- 1. Users & Auth (1 Crore+ rows)
-- -----------------------------------------------------------------------------
CALL ccms_add_index_if_missing('ccms_users', 'idx_users_phone_active', 'CM_Phone_Number, CM_Is_Active');
CALL ccms_add_index_if_missing('ccms_users', 'idx_users_active_name', 'CM_Is_Active, CM_Full_Name');
CALL ccms_add_index_if_missing('ccms_users', 'idx_users_company_role', 'CM_Company_ID, CM_Role_ID');
CALL ccms_add_index_if_missing('ccms_users', 'idx_users_email', 'CM_Email');
CALL ccms_add_index_if_missing('ccms_users', 'idx_users_fullname', 'CM_Full_Name');

-- -----------------------------------------------------------------------------
-- 2. Privileges & Navigation (Hot path on every authenticated request)
-- -----------------------------------------------------------------------------
CALL ccms_add_index_if_missing('ccms_privilege_master', 'idx_priv_user_nav', 'CM_User_ID, CM_Nav_Link_ID');
CALL ccms_add_index_if_missing('ccms_privilege_master', 'idx_priv_role_user_nav', 'CM_Role_ID, CM_User_ID, CM_Nav_Link_ID');
CALL ccms_add_index_if_missing('ccms_companies', 'idx_companies_status', 'CM_Is_Status');

-- -----------------------------------------------------------------------------
-- 3. Projects, Milestones, Tasks & Updates (10 Crore+ rows)
-- -----------------------------------------------------------------------------
CALL ccms_add_index_if_missing('ccms_projects', 'idx_projects_created', 'CM_Created_At DESC');
CALL ccms_add_index_if_missing('ccms_projects', 'idx_projects_name', 'CM_Project_Name');
CALL ccms_add_index_if_missing('ccms_projects', 'idx_projects_company_status', 'CM_Company_ID, CM_Status');
CALL ccms_add_index_if_missing('ccms_projects', 'idx_projects_leader', 'CM_Project_Leader_ID');
CALL ccms_add_index_if_missing('ccms_projects', 'idx_projects_customer', 'CM_Customer_ID');

CALL ccms_add_index_if_missing('ccms_milestone', 'idx_milestone_project_start', 'CM_Project_ID, CM_Planned_Start_Date');

CALL ccms_add_index_if_missing('ccms_task_master', 'idx_task_project_due', 'CM_Project_ID, CM_Due_Date');
CALL ccms_add_index_if_missing('ccms_task_master', 'idx_task_milestone_due', 'CM_Milestone_ID, CM_Due_Date');
CALL ccms_add_index_if_missing('ccms_task_master', 'idx_task_engineer_assign', 'CM_Engineer_ID, CM_Assign_Date');

CALL ccms_add_index_if_missing('ccms_task_update', 'idx_task_update_task_id', 'CM_Task_ID, CM_Update_ID');
CALL ccms_add_index_if_missing('ccms_task_update', 'idx_task_update_task_date', 'CM_Task_ID, CM_Update_Date');
CALL ccms_add_index_if_missing('ccms_task_update', 'idx_task_update_project_date', 'CM_Project_ID, CM_Update_Date');

CALL ccms_add_index_if_missing('ccms_task_testing', 'idx_task_testing_task_id', 'CM_Task_ID, CM_Testing_ID');
CALL ccms_add_index_if_missing('ccms_task_deployment', 'idx_task_deployment_task_id', 'CM_Task_ID, CM_Deployment_ID');
CALL ccms_add_index_if_missing('ccms_live_host_support', 'idx_lhs_project', 'CM_Project_ID');
CALL ccms_add_index_if_missing('ccms_solar_estimates', 'idx_solar_est_project_created', 'CM_Project_ID, CM_Created_At');

-- -----------------------------------------------------------------------------
-- 4. Labor, Attendance, Incentives & Salary Reports (10 Crore+ rows)
-- -----------------------------------------------------------------------------
CALL ccms_add_index_if_missing('ccms_attendance', 'idx_att_date_status_labor', 'CM_Attendance_Date, CM_Status, CM_Labor_ID');
CALL ccms_add_index_if_missing('ccms_attendance', 'idx_att_labor_date', 'CM_Labor_ID, CM_Attendance_Date');
CALL ccms_add_index_if_missing('ccms_attendance', 'idx_att_project_labor', 'CM_Project_ID, CM_Labor_ID');

CALL ccms_add_index_if_missing('ccms_incentives', 'idx_inc_date_labor', 'CM_Incentive_Date, CM_Labor_ID');
CALL ccms_add_index_if_missing('ccms_incentives', 'idx_inc_labor_date', 'CM_Labor_ID, CM_Incentive_Date');

CALL ccms_add_index_if_missing('ccms_labor', 'idx_labor_name', 'CM_First_Name, CM_Last_Name');
CALL ccms_add_index_if_missing('ccms_labor', 'idx_labor_phone', 'CM_Phone_Number');

-- -----------------------------------------------------------------------------
-- 5. CRM & Sales Pipeline (10 Crore+ rows)
-- -----------------------------------------------------------------------------
CALL ccms_add_index_if_missing('ccms_sales_lead', 'idx_sales_lead_del_created', 'CM_Is_Deleted, CM_Created_At DESC');
CALL ccms_add_index_if_missing('ccms_sales_lead', 'idx_sales_lead_del_status_created', 'CM_Is_Deleted, CM_Lead_Status, CM_Created_At');
CALL ccms_add_index_if_missing('ccms_sales_lead', 'idx_sales_lead_del_exec_created', 'CM_Is_Deleted, CM_Executive_ID, CM_Created_At');
CALL ccms_add_index_if_missing('ccms_sales_lead', 'idx_sales_lead_phone', 'CM_Phone');

CALL ccms_add_index_if_missing('ccms_sales_visit', 'idx_sales_visit_lead_del_status', 'CM_Lead_ID, CM_Is_Deleted, CM_Visit_Status');
CALL ccms_add_index_if_missing('ccms_sales_visit', 'idx_sales_visit_del_created', 'CM_Is_Deleted, CM_Created_At DESC');
CALL ccms_add_index_if_missing('ccms_sales_amc', 'idx_sales_amc_del_created', 'CM_Is_Deleted, CM_Created_At DESC');
CALL ccms_add_index_if_missing('ccms_sales_payment', 'idx_sales_pay_del_date', 'CM_Is_Deleted, CM_Payment_Date DESC');

-- -----------------------------------------------------------------------------
-- 6. Notifications & Chat (10 Crore+ rows)
-- -----------------------------------------------------------------------------
CALL ccms_add_index_if_missing('ccms_notifications', 'idx_notif_user_read_date', 'CM_User_ID, CM_Is_Read, CM_Notification_Date DESC');
CALL ccms_add_index_if_missing('ccms_notifications', 'idx_notif_sender_date', 'CM_Sender_ID, CM_Notification_Date DESC');
CALL ccms_add_index_if_missing('ccms_notification_replies', 'idx_notif_replies_notif_date', 'CM_Notification_ID, CM_Reply_Date');
CALL ccms_add_index_if_missing('ccms_employee_chats', 'idx_emp_chats_proj_created', 'CM_Project_ID, CM_Created_At');

DROP PROCEDURE IF EXISTS ccms_add_index_if_missing;
