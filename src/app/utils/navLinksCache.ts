import getDb from "./db";
import globalCache from "./cache";

const NAV_CACHE_TTL_MS = 2 * 60 * 1000; // 2 minutes
const COMPANY_CACHE_TTL_MS = 5 * 60 * 1000; // 5 minutes

export type GroupedNavLinks = Record<string, { href: string; label: string }[]>;

/**
 * Fetch grouped navigation links for a user with in-memory LRU+TTL caching.
 * Role-based links are shared across all users of the same role (ideal for 1 crore+ users).
 */
export async function getGroupedNavLinks(
  userId: string,
  roleId?: string | null
): Promise<GroupedNavLinks> {
  const userCacheKey = `navlinks:user:${userId}`;
  const cachedUserLinks = globalCache.get<GroupedNavLinks>(userCacheKey);
  if (cachedUserLinks) return cachedUserLinks;

  const db = await getDb();

  // Check if user has user-specific privileges
  const [userPrivsCheck]: any = await db.execute(
    `SELECT 1 FROM ccms_privilege_master WHERE CM_User_ID = ? LIMIT 1`,
    [userId]
  );

  const hasUserPrivileges = Array.isArray(userPrivsCheck) && userPrivsCheck.length > 0;

  let rows: any[] = [];
  if (hasUserPrivileges) {
    const [res]: any = await db.execute(
      `SELECT DISTINCT
          nl.CM_Name AS label,
          nl.CM_Path AS href,
          nl.CM_Section AS section
      FROM ccms_nav_link nl
      JOIN ccms_privilege_master pm ON nl.CM_Nav_Link_ID = pm.CM_Nav_Link_ID
      WHERE pm.CM_User_ID = ?
      ORDER BY 
        CASE nl.CM_Section 
          WHEN 'Overview' THEN 1
          WHEN 'Operations' THEN 2
          WHEN 'Administration' THEN 3
          ELSE 4
        END,
        nl.CM_Name`,
      [userId]
    );
    rows = Array.isArray(res) ? res : [];
  } else {
    // Resolve roleId if not provided
    let effectiveRoleId = roleId;
    if (!effectiveRoleId) {
      const [uRows]: any = await db.execute(
        `SELECT CM_Role_ID FROM ccms_users WHERE CM_User_ID = ? LIMIT 1`,
        [userId]
      );
      effectiveRoleId = uRows?.[0]?.CM_Role_ID;
    }

    if (effectiveRoleId) {
      const roleCacheKey = `navlinks:role:${effectiveRoleId}`;
      const cachedRoleLinks = globalCache.get<GroupedNavLinks>(roleCacheKey);
      if (cachedRoleLinks) return cachedRoleLinks;

      const [res]: any = await db.execute(
        `SELECT DISTINCT
            nl.CM_Name AS label,
            nl.CM_Path AS href,
            nl.CM_Section AS section
        FROM ccms_nav_link nl
        JOIN ccms_privilege_master pm ON nl.CM_Nav_Link_ID = pm.CM_Nav_Link_ID
        WHERE pm.CM_Role_ID = ?
          AND pm.CM_User_ID IS NULL
        ORDER BY 
          CASE nl.CM_Section 
            WHEN 'Overview' THEN 1
            WHEN 'Operations' THEN 2
            WHEN 'Administration' THEN 3
            ELSE 4
          END,
          nl.CM_Name`,
        [effectiveRoleId]
      );
      rows = Array.isArray(res) ? res : [];
      const grouped = buildGroupedNavLinks(rows);
      globalCache.set(roleCacheKey, grouped, NAV_CACHE_TTL_MS);
      return grouped;
    }
  }

  const grouped = buildGroupedNavLinks(rows);
  globalCache.set(userCacheKey, grouped, NAV_CACHE_TTL_MS);
  return grouped;
}

function buildGroupedNavLinks(rows: any[]): GroupedNavLinks {
  const grouped: GroupedNavLinks = {};
  for (const item of rows) {
    const section = item.section || "Other";
    if (!grouped[section]) grouped[section] = [];
    grouped[section].push({
      href: item.href || "#",
      label: item.label || "Unknown",
    });
  }

  if (!grouped["Operations"]) {
    grouped["Operations"] = [];
  }
  if (!grouped["Operations"].some((l) => l.href === "/work-logs")) {
    grouped["Operations"].push({ href: "/work-logs", label: "Work Logs" });
  }

  if (
    grouped["Sales"] &&
    !grouped["Sales"].some(
      (l) => l.href === "/dashboard/crm/product-reports" || l.label === "Product Report"
    )
  ) {
    grouped["Sales"].push({
      href: "/dashboard/crm/product-reports",
      label: "Product Report",
    });
  }

  return grouped;
}

/**
 * Fetch company metadata with in-memory caching to avoid repeated DB round-trips on login.
 */
export async function getCachedCompany(companyId: string): Promise<any | null> {
  if (!companyId) return null;
  const cacheKey = `company:${companyId}`;
  const cached = globalCache.get<any>(cacheKey);
  if (cached) return cached;

  const db = await getDb();
  const [companyRows]: any = await db.execute(
    `SELECT 
        c.CM_Company_ID,
        c.CM_Company_Code,
        c.CM_Company_Name,
        c.CM_Address,
        c.CM_Email AS company_email,
        c.CM_Company_Phone,
        c.CM_Created_At,
        c.CM_Company_Logo,
        c.CM_Company_Owner,
        c.CM_Company_Type,
        c.CM_Is_Status
     FROM ccms_companies c
     WHERE c.CM_Company_ID = ?
     LIMIT 1`,
    [companyId]
  );

  if (!Array.isArray(companyRows) || companyRows.length === 0) {
    return null;
  }

  const company = companyRows[0];
  globalCache.set(cacheKey, company, COMPANY_CACHE_TTL_MS);
  return company;
}
