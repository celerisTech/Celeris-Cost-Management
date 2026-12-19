import { NextRequest, NextResponse } from 'next/server';
import getDb from '@/app/utils/db';
import { cachedJson } from '@/app/utils/apiCache';

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const rawSearch = (searchParams.get('search') || '').trim();
    const limitParam = parseInt(searchParams.get('limit') || (rawSearch ? '20' : '50'), 10);
    const limit = Number.isFinite(limitParam) ? Math.min(Math.max(limitParam, 1), 100) : 20;

    const cacheKey = `users-search:${rawSearch.toLowerCase()}:${limit}`;

    return await cachedJson(
      cacheKey,
      15_000,
      async () => {
        const connection = await getDb();

        let query = `
          SELECT 
            u.CM_User_ID,
            u.CM_Company_ID,
            u.CM_Role_ID,
            r.CM_Role_Description,
            u.CM_First_Name,
            u.CM_Last_Name,
            u.CM_Full_Name,
            u.CM_Phone_Number,
            u.CM_Email,
            u.CM_Photo_URL,
            u.CM_Is_Active
          FROM ccms_users AS u
          LEFT JOIN ccms_roles_master AS r 
            ON u.CM_Role_ID = r.CM_Role_ID
            AND u.CM_Company_ID = r.CM_Company_ID
          WHERE u.CM_Is_Active = 'Active'
        `;

        const params: any[] = [];

        // Index-backed prefix routing: avoids 10M-row full table scan from leading '%...' OR queries
        if (rawSearch !== '') {
          const prefix = `${rawSearch}%`;
          if (/^\d+$/.test(rawSearch)) {
            query += ` AND u.CM_Phone_Number LIKE ?`;
            params.push(prefix);
          } else if (rawSearch.includes('@')) {
            query += ` AND u.CM_Email LIKE ?`;
            params.push(prefix);
          } else {
            query += ` AND u.CM_Full_Name LIKE ?`;
            params.push(prefix);
          }
        }

        query += `
          ORDER BY u.CM_Full_Name ASC
          LIMIT ${limit}
        `;

        const [rows] = await connection.query(query, params);
        const users = rows as any[];

        return {
          success: true,
          data: users,
          count: users.length,
        };
      },
      'private, max-age=15, stale-while-revalidate=30'
    );
  } catch (error) {
    console.error('Error searching users:', error);
    const res = NextResponse.json(
      {
        success: false,
        message: 'Internal server error',
        error: process.env.NODE_ENV === 'development' ? (error as Error).message : undefined
      },
      { status: 500 }
    );
    res.headers.set('Cache-Control', 'no-store');
    return res;
  }
}
