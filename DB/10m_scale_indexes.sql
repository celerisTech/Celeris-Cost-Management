-- =============================================================================
-- Celeris CCMS - High-Scale (1 Crore / 10M+ Users) MySQL Performance Indexes
-- Safe to run on existing production MySQL 8.0+ databases.
-- Uses a stored procedure to add indexes only if they do not already exist.
-- =============================================================================

DELIMITER $$

DROP PROCEDURE IF EXISTS ccms_add_index_if_missing$$
CREATE PROCEDURE ccms_add_index_if_missing(
  IN tbl_name VARCHAR(64),
  IN idx_name VARCHAR(64),
  IN idx_cols VARCHAR(255)
)
BEGIN
  DECLARE idx_exists INT DEFAULT 0;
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
END$$

DELIMITER ;

-- 1. O(log N) login lookup on 1 crore+ ccms_users rows
CALL ccms_add_index_if_missing('ccms_users', 'idx_users_phone_active', 'CM_Phone_Number, CM_Is_Active');
CALL ccms_add_index_if_missing('ccms_users', 'idx_users_company_role', 'CM_Company_ID, CM_Role_ID');
CALL ccms_add_index_if_missing('ccms_users', 'idx_users_email', 'CM_Email');

-- 2. Fast privilege & nav-link joins
CALL ccms_add_index_if_missing('ccms_privilege_master', 'idx_priv_user_nav', 'CM_User_ID, CM_Nav_Link_ID');
CALL ccms_add_index_if_missing('ccms_privilege_master', 'idx_priv_role_user_nav', 'CM_Role_ID, CM_User_ID, CM_Nav_Link_ID');

-- 3. Fast company & notification lookups
CALL ccms_add_index_if_missing('ccms_companies', 'idx_companies_status', 'CM_Is_Status');
CALL ccms_add_index_if_missing('ccms_notifications', 'idx_notif_user_read', 'CM_User_ID, CM_Is_Read, CM_Created_At');

DROP PROCEDURE IF EXISTS ccms_add_index_if_missing;
