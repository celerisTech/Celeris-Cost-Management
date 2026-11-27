import AttendanceForm from "./AttendanceForm";

export default function Temporary() {
  return (
    <div>
      <h2 className="text-sm sm:text-base font-bold text-[#0f2847] mb-3 flex items-center gap-2">
        <span className="w-1 h-4 bg-[#A64D20] rounded-full inline-block" />
        Temporary Employee Attendance
      </h2>
      <AttendanceForm laborType="Temporary" />
    </div>
  );
}
