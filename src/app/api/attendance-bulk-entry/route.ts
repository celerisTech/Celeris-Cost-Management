//src\app\api\attendance-bulk-entry
import getDb from '../../utils/db';
import { RowDataPacket } from 'mysql2/promise';

export async function POST(req: Request) {
    try {
        const body = await req.json();
        const db = await getDb();

        const records = Array.isArray(body) ? body : body.records;

        if (!records || !Array.isArray(records) || records.length === 0) {
            return new Response(
                JSON.stringify({
                    success: false,
                    error: 'Invalid request: No attendance records provided'
                }),
                { status: 400, headers: { 'Content-Type': 'application/json' } }
            );
        }

        const results = {
            success: 0,
            failed: 0,
            errors: [] as any[]
        };

        // 1. Validate all records upfront
        const validRecords: any[] = [];
        for (const record of records) {
            if (!record.laborId || !record.date || !record.companyId) {
                results.failed++;
                results.errors.push({
                    laborId: record.laborId,
                    error: `Missing required fields for Labor ID: ${record.laborId}`
                });
            } else {
                validRecords.push(record);
            }
        }

        if (validRecords.length === 0) {
            return new Response(
                JSON.stringify({ success: true, message: `Processed ${records.length} records`, results }),
                { status: 200, headers: { 'Content-Type': 'application/json' } }
            );
        }

        // 2. Single batch lookup for all (CM_Labor_ID, CM_Attendance_Date) pairs
        const pairPlaceholders = validRecords.map(() => '(?, ?)').join(', ');
        const pairParams = validRecords.flatMap((r) => [r.laborId, r.date]);
        const [existingRows] = await db.execute<RowDataPacket[]>(
            `SELECT CM_Attendance_ID, CM_Labor_ID, CM_Attendance_Date
             FROM ccms_attendance
             WHERE (CM_Labor_ID, CM_Attendance_Date) IN (${pairPlaceholders})`,
            pairParams
        );

        const existingMap = new Map<string, any>();
        for (const row of existingRows) {
            const dateStr = typeof row.CM_Attendance_Date === 'string'
                ? row.CM_Attendance_Date.slice(0, 10)
                : new Date(row.CM_Attendance_Date).toISOString().slice(0, 10);
            existingMap.set(`${row.CM_Labor_ID}::${dateStr}`, row.CM_Attendance_ID);
        }

        const toInsert: any[] = [];
        const toUpdate: { id: any; record: any }[] = [];

        for (const record of validRecords) {
            const dateKey = String(record.date).slice(0, 10);
            const existingId = existingMap.get(`${record.laborId}::${dateKey}`);
            if (existingId) {
                toUpdate.push({ id: existingId, record });
            } else {
                toInsert.push(record);
            }
        }

        // 3. Batch INSERT all new records in a single round-trip
        if (toInsert.length > 0) {
            const insertPlaceholders = toInsert
                .map(() => '(?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, NOW(), ?)')
                .join(', ');
            const insertValues = toInsert.flatMap((record) => [
                record.companyId,
                !record.projectId || record.projectId === '' ? null : record.projectId,
                record.laborId,
                record.date,
                record.status,
                record.shift || null,
                record.inTime,
                record.outTime,
                record.totalHours,
                record.remarks || null,
                record.latitude || null,
                record.longitude || null,
                record.accuracy || null,
                record.createdBy
            ]);

            await db.execute(
                `INSERT INTO ccms_attendance 
                (CM_Company_ID, CM_Project_ID, CM_Labor_ID, CM_Attendance_Date, 
                 CM_Status, CM_Shift, CM_In_Time, CM_Out_Time, CM_Total_Working_Hours, CM_Remarks,
                 CM_Latitude, CM_Longitude, CM_Location_Accuracy,
                 CM_Created_At, CM_Created_By)
                VALUES ${insertPlaceholders}`,
                insertValues
            );
            results.success += toInsert.length;
        }

        // 4. Execute updates in parallel
        if (toUpdate.length > 0) {
            const updateResults = await Promise.allSettled(
                toUpdate.map(({ id, record }) =>
                    db.execute(
                        `UPDATE ccms_attendance SET 
                          CM_Company_ID = ?,
                          CM_Project_ID = ?,
                          CM_Status = ?,
                          CM_Shift = ?,
                          CM_In_Time = ?,
                          CM_Out_Time = ?,
                          CM_Total_Working_Hours = ?,
                          CM_Remarks = ?,
                          CM_Latitude = ?,
                          CM_Longitude = ?,
                          CM_Location_Accuracy = ?,
                          CM_Created_By = ?
                        WHERE CM_Attendance_ID = ?`,
                        [
                            record.companyId,
                            !record.projectId || record.projectId === '' ? null : record.projectId,
                            record.status,
                            record.shift || null,
                            record.inTime,
                            record.outTime,
                            record.totalHours,
                            record.remarks || null,
                            record.latitude || null,
                            record.longitude || null,
                            record.accuracy || null,
                            record.createdBy,
                            id
                        ]
                    )
                )
            );

            updateResults.forEach((res, idx) => {
                if (res.status === 'fulfilled') {
                    results.success++;
                } else {
                    results.failed++;
                    results.errors.push({
                        laborId: toUpdate[idx].record.laborId,
                        error: res.reason?.message || 'Update failed'
                    });
                }
            });
        }

        return new Response(
            JSON.stringify({
                success: true,
                message: `Processed ${records.length} records`,
                results
            }),
            { status: 200, headers: { 'Content-Type': 'application/json' } }
        );

    } catch (error: any) {
        console.error('Bulk attendance error:', error);
        return new Response(
            JSON.stringify({
                success: false,
                error: 'Internal server error during bulk processing'
            }),
            { status: 500, headers: { 'Content-Type': 'application/json' } }
        );
    }
}
