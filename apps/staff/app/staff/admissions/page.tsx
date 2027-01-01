import { AdmissionEditor } from "@scientica/console/components/AdmissionEditor";
import { getAdmissionCatalog, getAdmissions } from "@scientica/console/lib/console/leadActions";

export const dynamic = "force-dynamic";

export default async function AdmissionsPage() {
  const [admissions, catalog] = await Promise.all([
    getAdmissions(),
    getAdmissionCatalog(),
  ]);
  return (
    <section>
      <h1>Admissions</h1>
      <p>Create a student admission directly without a front-desk lead.</p>
      <AdmissionEditor branches={catalog.branches} />
      {admissions.length === 0 ? (
        <p>No admissions are assigned to your staff account.</p>
      ) : (
        <div className="console-table-wrap">
          <table>
            <thead>
              <tr>
                <th>Student</th>
                <th>Roll number</th>
                <th>Registration number</th>
                <th>Branch</th>
              </tr>
            </thead>
            <tbody>
              {admissions.map(admission => (
                <tr key={admission.student_id}>
                  <td>{admission.student_name}</td>
                  <td>{admission.roll_no}</td>
                  <td>{admission.registration_no}</td>
                  <td>{admission.branch_name}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
