import { getEnabledFeatures } from "@scientica/console/lib/console/features";

const descriptions: Record<string, string> = {
  "teacher.notes": "Publish lesson notes and keep class resources organized.",
  "teacher.questions": "Create, review, and reuse approved question versions.",
  "teacher.reports": "Review question issues and record clear outcomes.",
  "teacher.exams": "Build assessments and lock the selected question set.",
  "teacher.marks": "Enter written marks with validation and an audit trail.",
  "teacher.master-classes": "Manage course links and session information.",
  "teacher.qa": "Respond to questions in your assigned teaching contexts.",
  "teacher.inquiries": "Reply to inquiries through a privacy-safe view.",
};

export default function TeacherConsolePage() {
  const features = getEnabledFeatures("teacher", ["teacher"]);
  return (
    <main className="teacher-dashboard">
      <section className="teacher-welcome">
        <p className="teacher-eyebrow">YOUR WORKSPACE</p>
        <h1>Good work starts here.</h1>
        <p>Plan lessons, prepare assessments, and stay connected with your students from one place.</p>
        <span className="teacher-welcome-mark" aria-hidden="true">S</span>
      </section>
      <section className="teacher-tools-section" aria-labelledby="teacher-tools-heading">
        <div className="teacher-section-heading">
          <div>
            <p className="teacher-eyebrow">TEACHING TOOLS</p>
            <h2 id="teacher-tools-heading">What would you like to work on?</h2>
          </div>
          <span>{features.length} workspaces</span>
        </div>
        <div className="teacher-tool-grid">
          {features.map((feature, index) => (
            <a className="teacher-tool-card" href={feature.href} key={feature.id}>
              <span className="teacher-tool-index">{String(index + 1).padStart(2, "0")}</span>
              <h3>{feature.label}</h3>
              <p>{descriptions[feature.id] ?? "Open this workspace to continue."}</p>
              <span className="teacher-tool-cta">Open workspace <span aria-hidden="true">-&gt;</span></span>
            </a>
          ))}
        </div>
        {features.length === 0 ? (
          <div className="teacher-empty-state">
            <h3>No workspaces are enabled</h3>
            <p>Contact your administrator to request access to teacher tools.</p>
          </div>
        ) : null}
      </section>
    </main>
  );
}
