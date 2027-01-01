import { AttendanceScanner } from "@scientica/console/components/AttendanceScanner";

export const dynamic = "force-dynamic";

export default async function AttendancePage({
  searchParams,
}: {
  searchParams: Promise<{ class?: string }>;
}) {
  const { class: classScheduleId = "" } = await searchParams;
  return (
    <section>
      <h1>Browser QR Attendance</h1>
      <input form="attendance-class" name="class" defaultValue={classScheduleId} placeholder="Class schedule ID" />
      <form id="attendance-class" action="/staff/attendance">
        <button type="submit">Load class</button>
      </form>
      {classScheduleId ? <AttendanceScanner classScheduleId={classScheduleId} /> : <p>Enter a class schedule ID.</p>}
    </section>
  );
}
