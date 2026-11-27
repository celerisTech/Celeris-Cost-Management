import { NextRequest, NextResponse } from 'next/server';
import getDb from '../../../utils/db';
import { RowDataPacket, ResultSetHeader } from 'mysql2';

export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest) {
    try {
        const { searchParams } = new URL(req.url);
        const date = searchParams.get('date');
        let reportType = searchParams.get('reportType') || 'day'; // day, week, month
        if (reportType === 'undefined') reportType = 'day';

        if (!date) {
            return NextResponse.json(
                { success: false, error: 'Date is required' },
                { status: 400 }
            );
        }

        const db = await getDb();

        // Calculate date range based on report type
        let startDate: string;
        let endDate: string;
        let dateLabel: string;

        const formatToYYYYMMDD = (d: Date | string) => {
            if (typeof d === 'string') return d.slice(0, 10);
            const y = d.getFullYear();
            const m = String(d.getMonth() + 1).padStart(2, '0');
            const day = String(d.getDate()).padStart(2, '0');
            return `${y}-${m}-${day}`;
        };

        const parseHours = (val: any) => {
            if (!val) return 0;
            if (typeof val === 'number') return val;
            const str = String(val);
            const colonIdx = str.indexOf(':');
            if (colonIdx !== -1) {
                const h = parseInt(str.slice(0, colonIdx), 10) || 0;
                const m = parseInt(str.slice(colonIdx + 1), 10) || 0;
                return h + (m || 0) / 60;
            }
            return parseFloat(str) || 0;
        };

        if (reportType === 'week') {
            // Calculate week range (Saturday to Friday)
            const selectedDate = new Date(date);
            const dayOfWeek = selectedDate.getDay(); // 0 (Sun) to 6 (Sat)
            const diffToSaturday = dayOfWeek === 6 ? 0 : -(dayOfWeek + 1);

            const weekStart = new Date(selectedDate);
            weekStart.setDate(selectedDate.getDate() + diffToSaturday);

            const weekEnd = new Date(weekStart);
            weekEnd.setDate(weekStart.getDate() + 6);

            startDate = formatToYYYYMMDD(weekStart);
            endDate = formatToYYYYMMDD(weekEnd);
            dateLabel = `${startDate} to ${endDate}`;
        } else if (reportType === 'month') {
            // Calculate month range
            const selectedDate = new Date(date);
            const year = selectedDate.getFullYear();
            const month = selectedDate.getMonth();

            const monthStart = new Date(year, month, 1);
            const monthEnd = new Date(year, month + 1, 0);

            startDate = formatToYYYYMMDD(monthStart);
            endDate = formatToYYYYMMDD(monthEnd);

            const monthNames = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
            dateLabel = `${monthNames[month]} ${year}`;
        } else {
            // Day view
            startDate = date;
            endDate = date;
            dateLabel = date;
        }

        // Fetch labors and attendance in parallel for maximum speed
        let labors: RowDataPacket[];
        let attendance: RowDataPacket[];
        try {
            const [laborsResult, attendanceResult] = await Promise.all([
                db.query<RowDataPacket[]>(
                    `SELECT 
                        l.CM_Labor_Type_ID, 
                        l.CM_Labor_Code,
                        l.CM_First_Name, 
                        l.CM_Last_Name,
                        l.CM_Labor_Type,
                        l.CM_Labor_Roll,
                        l.CM_Phone_Number,
                        l.CM_Company_ID
                    FROM ccms_labor l
                    WHERE l.CM_Status = 'Active'`
                ),
                db.query<RowDataPacket[]>(
                    `SELECT 
                        a.CM_Labor_ID,
                        a.CM_Attendance_Date,
                        a.CM_Project_ID,
                        p.CM_Project_Name,
                        a.CM_Status, 
                        a.CM_In_Time, 
                        a.CM_Out_Time, 
                        a.CM_Total_Working_Hours, 
                        a.CM_Remarks 
                    FROM ccms_attendance a
                    LEFT JOIN ccms_projects p ON a.CM_Project_ID = p.CM_Project_ID
                    WHERE a.CM_Attendance_Date BETWEEN ? AND ?`,
                    [startDate, endDate]
                ),
            ]);
            labors = laborsResult[0];
            attendance = attendanceResult[0];
        } catch (err: any) {
            console.error("Error fetching report data:", err);
            throw new Error(`Failed to fetch report data: ${err.message}`);
        }

        if (reportType === 'day') {
            // Day view: build lookup map in O(A)
            const attendanceMap = new Map<string, any>();
            for (let i = 0; i < attendance.length; i++) {
                attendanceMap.set(attendance[i].CM_Labor_ID, attendance[i]);
            }

            let present = 0;
            let absent = 0;
            let halfDay = 0;
            let onDuty = 0;
            let holiday = 0;
            let weekOff = 0;

            const report = new Array(labors.length);
            for (let i = 0; i < labors.length; i++) {
                const labor = labors[i];
                const attRecord = attendanceMap.get(labor.CM_Labor_Type_ID);
                const status = attRecord ? attRecord.CM_Status : 'Absent';

                if (status === 'Present') present++;
                else if (status === 'Absent') absent++;
                else if (status === 'Half-Day') halfDay++;
                else if (status === 'On-Duty') onDuty++;
                else if (status === 'Holiday') holiday++;
                else if (status === 'Week-Off') weekOff++;

                report[i] = {
                    laborTypeId: labor.CM_Labor_Type_ID,
                    laborCode: labor.CM_Labor_Code,
                    firstName: labor.CM_First_Name,
                    lastName: labor.CM_Last_Name,
                    fullName: `${labor.CM_First_Name || ''} ${labor.CM_Last_Name || ''}`.trim(),
                    type: labor.CM_Labor_Type,
                    role: labor.CM_Labor_Roll,
                    phone: labor.CM_Phone_Number,
                    companyId: labor.CM_Company_ID,
                    projectId: attRecord ? attRecord.CM_Project_ID : null,
                    projectName: attRecord ? attRecord.CM_Project_Name : null,
                    status,
                    inTime: attRecord ? attRecord.CM_In_Time : null,
                    outTime: attRecord ? attRecord.CM_Out_Time : null,
                    totalHours: attRecord ? attRecord.CM_Total_Working_Hours : null,
                    remarks: attRecord ? attRecord.CM_Remarks : null,
                };
            }

            const summary = {
                total: labors.length,
                present,
                absent,
                halfDay,
                onDuty,
                holiday,
                weekOff,
            };

            return NextResponse.json({
                success: true,
                data: {
                    reportType: 'day',
                    date: dateLabel,
                    summary,
                    details: report
                }
            });

        } else if (reportType === 'week') {
            // Group attendance by labor ID and date once in O(A)
            const attByLaborAndDate = new Map<string, Map<string, any>>();
            for (let i = 0; i < attendance.length; i++) {
                const att = attendance[i];
                let laborMap = attByLaborAndDate.get(att.CM_Labor_ID);
                if (!laborMap) {
                    laborMap = new Map();
                    attByLaborAndDate.set(att.CM_Labor_ID, laborMap);
                }
                const dateKey = typeof att.CM_Attendance_Date === 'string'
                    ? att.CM_Attendance_Date.slice(0, 10)
                    : formatToYYYYMMDD(att.CM_Attendance_Date);
                laborMap.set(dateKey, att);
            }

            // Pre-calculate 7 days dates
            const weekDates: string[] = [];
            const currentDate = new Date(startDate);
            for (let i = 0; i < 7; i++) {
                weekDates.push(formatToYYYYMMDD(currentDate));
                currentDate.setDate(currentDate.getDate() + 1);
            }

            let totalPresent = 0;
            let totalAbsent = 0;

            const report = new Array(labors.length);
            for (let l = 0; l < labors.length; l++) {
                const labor = labors[l];
                const laborMap = attByLaborAndDate.get(labor.CM_Labor_Type_ID);

                let present = 0;
                let absent = 0;
                let holiday = 0;
                let halfDay = 0;
                let onDuty = 0;
                let weekOff = 0;
                let totalHours = 0;

                const days = new Array(7);
                for (let d = 0; d < 7; d++) {
                    const dateStr = weekDates[d];
                    const attRecord = laborMap ? laborMap.get(dateStr) : undefined;
                    const status = attRecord ? attRecord.CM_Status : 'Absent';
                    const hours = parseHours(attRecord?.CM_Total_Working_Hours);

                    if (status === 'Present') present++;
                    else if (status === 'Absent') absent++;
                    else if (status === 'Holiday') holiday++;
                    else if (status === 'Half-Day') halfDay++;
                    else if (status === 'On-Duty') onDuty++;
                    else if (status === 'Week-Off') weekOff++;

                    totalHours += hours;

                    days[d] = {
                        date: dateStr,
                        status,
                        projectId: attRecord ? attRecord.CM_Project_ID : null,
                        projectName: attRecord ? attRecord.CM_Project_Name : null,
                        inTime: attRecord ? attRecord.CM_In_Time : null,
                        outTime: attRecord ? attRecord.CM_Out_Time : null,
                        totalHours: attRecord ? attRecord.CM_Total_Working_Hours : null,
                        remarks: attRecord ? attRecord.CM_Remarks : null,
                    };
                }

                totalPresent += present;
                totalAbsent += absent;

                report[l] = {
                    laborTypeId: labor.CM_Labor_Type_ID,
                    laborCode: labor.CM_Labor_Code,
                    fullName: `${labor.CM_First_Name || ''} ${labor.CM_Last_Name || ''}`.trim(),
                    type: labor.CM_Labor_Type,
                    companyId: labor.CM_Company_ID,
                    days,
                    weekSummary: {
                        present,
                        absent,
                        holiday,
                        halfDay,
                        onDuty,
                        weekOff,
                        totalHours: Math.round(totalHours * 100) / 100
                    }
                };
            }

            const summary = {
                total: labors.length,
                avgPresent: Math.round(totalPresent / 7),
                avgAbsent: Math.round(totalAbsent / 7),
                totalPresent,
                totalAbsent,
                workingDays: 7
            };

            return NextResponse.json({
                success: true,
                data: {
                    reportType: 'week',
                    date: dateLabel,
                    startDate,
                    endDate,
                    summary,
                    details: report
                }
            });

        } else if (reportType === 'month') {
            // Group attendance by labor ID and date once in O(A)
            const attByLaborAndDate = new Map<string, Map<string, any>>();
            for (let i = 0; i < attendance.length; i++) {
                const att = attendance[i];
                let laborMap = attByLaborAndDate.get(att.CM_Labor_ID);
                if (!laborMap) {
                    laborMap = new Map();
                    attByLaborAndDate.set(att.CM_Labor_ID, laborMap);
                }
                const dateKey = typeof att.CM_Attendance_Date === 'string'
                    ? att.CM_Attendance_Date.slice(0, 10)
                    : formatToYYYYMMDD(att.CM_Attendance_Date);
                laborMap.set(dateKey, att);
            }

            // Calculate days in month
            const start = new Date(startDate);
            const end = new Date(endDate);
            const totalDays = Math.round((end.getTime() - start.getTime()) / (1000 * 60 * 60 * 24)) + 1;

            // Pre-calculate month dates
            const monthDates: string[] = [];
            const currentDate = new Date(startDate);
            for (let i = 0; i < totalDays; i++) {
                monthDates.push(formatToYYYYMMDD(currentDate));
                currentDate.setDate(currentDate.getDate() + 1);
            }

            let sumPresentDays = 0;
            let sumAbsentDays = 0;
            let sumTotalHours = 0;

            const report = new Array(labors.length);
            for (let l = 0; l < labors.length; l++) {
                const labor = labors[l];
                const laborMap = attByLaborAndDate.get(labor.CM_Labor_Type_ID);

                let presentDays = 0;
                let absentDays = 0;
                let holidayDays = 0;
                let onDutyDays = 0;
                let halfDays = 0;
                let weekOffDays = 0;
                let totalHours = 0;
                let workingCount = 0;

                const dailyData = new Array(totalDays);
                for (let d = 0; d < totalDays; d++) {
                    const dateStr = monthDates[d];
                    const attRecord = laborMap ? laborMap.get(dateStr) : undefined;
                    const status = attRecord ? attRecord.CM_Status : 'Absent';
                    const hours = parseHours(attRecord?.CM_Total_Working_Hours);

                    if (status === 'Present') {
                        presentDays++;
                        workingCount++;
                    } else if (status === 'Absent') {
                        absentDays++;
                    } else if (status === 'Holiday') {
                        holidayDays++;
                    } else if (status === 'On-Duty') {
                        onDutyDays++;
                        workingCount++;
                    } else if (status === 'Half-Day') {
                        halfDays++;
                        workingCount++;
                    } else if (status === 'Week-Off') {
                        weekOffDays++;
                    }

                    totalHours += hours;

                    dailyData[d] = {
                        date: dateStr,
                        status,
                        projectId: attRecord ? attRecord.CM_Project_ID : null,
                        projectName: attRecord ? attRecord.CM_Project_Name : null,
                        hours: attRecord ? attRecord.CM_Total_Working_Hours : 0
                    };
                }

                totalHours = Math.round(totalHours * 100) / 100;
                sumPresentDays += presentDays;
                sumAbsentDays += absentDays;
                sumTotalHours += totalHours;

                const avgHoursPerDay = workingCount > 0 ? Math.round((totalHours / workingCount) * 10) / 10 : 0;

                report[l] = {
                    laborTypeId: labor.CM_Labor_Type_ID,
                    laborCode: labor.CM_Labor_Code,
                    fullName: `${labor.CM_First_Name || ''} ${labor.CM_Last_Name || ''}`.trim(),
                    type: labor.CM_Labor_Type,
                    companyId: labor.CM_Company_ID,
                    monthSummary: {
                        totalDays,
                        presentDays,
                        absentDays,
                        holidayDays,
                        onDutyDays,
                        halfDays,
                        weekOffDays,
                        totalHours,
                        avgHoursPerDay
                    },
                    dailyData
                };
            }

            const summary = {
                total: labors.length,
                totalDays,
                avgPresent: labors.length > 0 ? Math.round(sumPresentDays / labors.length) : 0,
                avgAbsent: labors.length > 0 ? Math.round(sumAbsentDays / labors.length) : 0,
                totalHours: Math.round(sumTotalHours * 100) / 100
            };

            return NextResponse.json({
                success: true,
                data: {
                    reportType: 'month',
                    date: dateLabel,
                    startDate,
                    endDate,
                    summary,
                    details: report
                }
            });
        }

        return NextResponse.json(
            { success: false, error: 'Invalid report type' },
            { status: 400 }
        );

    } catch (error: any) {
        console.error('Error fetching report:', error);
        return NextResponse.json(
            { 
                success: false, 
                error: 'Internal Server Error', 
                message: error.message,
                stack: process.env.NODE_ENV === 'development' ? error.stack : undefined 
            },
            { status: 500 }
        );
    }
}

export async function POST(req: NextRequest) {
    try {
        const body = await req.json();
        const {
            laborTypeId,
            date,
            status,
            inTime,
            outTime,
            totalHours,
            remarks,
            companyId,
            projectId,
            updatedBy
        } = body;

        if (!laborTypeId || !date || !status) {
            return NextResponse.json(
                { success: false, error: 'Missing required fields' },
                { status: 400 }
            );
        }

        const db = await getDb();

        // Check if record exists
        const [existing] = await db.query<RowDataPacket[]>(
            'SELECT CM_Attendance_ID FROM ccms_attendance WHERE CM_Labor_ID = ? AND CM_Attendance_Date = ?',
            [laborTypeId, date]
        );

        if (existing.length > 0) {
            // Update
            await db.query<ResultSetHeader>(
                `UPDATE ccms_attendance SET 
                    CM_Status = ?, 
                    CM_In_Time = ?, 
                    CM_Out_Time = ?, 
                    CM_Total_Working_Hours = ?, 
                    CM_Remarks = ?,
                    CM_Uploaded_At = NOW(),
                    CM_Uploaded_By = ?
                WHERE CM_Labor_ID = ? AND CM_Attendance_Date = ?`,
                [status, inTime, outTime, totalHours, remarks, updatedBy, laborTypeId, date]
            );
        } else {
            // Insert
            await db.query<ResultSetHeader>(
                `INSERT INTO ccms_attendance 
                (CM_Labor_ID, CM_Attendance_Date, CM_Company_ID, CM_Project_ID, CM_Status, CM_In_Time, CM_Out_Time, CM_Total_Working_Hours, CM_Remarks, CM_Created_At, CM_Created_By)
                VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, NOW(), ?)`,
                [laborTypeId, date, companyId, projectId, status, inTime, outTime, totalHours, remarks, updatedBy]
            );
        }

        return NextResponse.json({ success: true, message: 'Attendance updated successfully' });

    } catch (error: any) {
        console.error('Error updating attendance:', error);
        return NextResponse.json(
            { success: false, error: error.message || 'Internal Server Error' },
            { status: 500 }
        );
    }
}
