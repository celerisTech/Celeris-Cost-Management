// app/api/labors/route.ts
import { NextRequest } from 'next/server';
import getDb from '../../utils/db';
import { cachedJson } from '../../utils/apiCache';

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const limitParam = parseInt(searchParams.get('limit') || '500', 10);
    const limit = Number.isFinite(limitParam) ? Math.min(Math.max(limitParam, 1), 2000) : 500;
    const offsetParam = parseInt(searchParams.get('offset') || '0', 10);
    const offset = Number.isFinite(offsetParam) ? Math.max(offsetParam, 0) : 0;

    return await cachedJson(
      `labors:list:${limit}:${offset}`,
      60_000,
      async () => {
        const db = await getDb();
        const [rows] = await db.query(
          `SELECT * FROM ccms_labor ORDER BY CM_Labor_Type_ID DESC LIMIT ${limit} OFFSET ${offset}`
        );
        return rows;
      },
      'private, max-age=30, stale-while-revalidate=120'
    );
  } catch (error) {
    console.error('Error fetching labor types:', error);
    const res = new Response(
      JSON.stringify({ error: 'Failed to fetch labor types' }),
      { status: 500, headers: { 'Content-Type': 'application/json' } }
    );
    res.headers.set('Cache-Control', 'no-store');
    return res;
  }
}
