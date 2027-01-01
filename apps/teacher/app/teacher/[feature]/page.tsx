import {
  createClassNote,
  updateClassNoteDraft,
  publishClassNote,
  createDraftFromPublishedNote,
  createDraftQuestion,
  createQuestionVersion,
  transitionQuestion,
  triageQuestionReport,
  getScopedQuestionReports,
  createTeacherExam,
  addExamSetQuestion,
  lockExamSet,
  enterWrittenMarks,
  createMasterClass,
  updateMasterClass,
  replyToThread,
  getScopedQaThreads,
  replyToInquiry,
  getPiiFreeTeacherInquiries,
} from "@scientica/console/lib/console/teacherActions";

const labels: Record<string, string> = {
  notes: "Class notes",
  questions: "Question bank",
  reports: "Question Error Reports",
  exams: "Exam builder",
  marks: "Written marks",
  "master-classes": "Master Classes",
  qa: "Q&A",
  inquiries: "PII-free inquiries",
};

const descriptions: Record<string, string> = {
  notes: "Create and publish class notes for the teaching contexts assigned to you.",
  questions: "Build reusable questions, submit them for review, and manage versions.",
  reports: "Review reported question issues and record how each one was handled.",
  exams: "Create an assessment, add approved questions, then lock its selected set.",
  marks: "Enter written marks for attempts you are authorized to assess.",
  "master-classes": "Add secure session links and associate them with courses or batches.",
  qa: "Read and reply to student threads in your assigned course contexts.",
  inquiries: "Respond to inquiries using anonymized, privacy-safe information.",
};

export default async function TeacherFeaturePage({
  params,
}: {
  params: Promise<{ feature: string }>;
}) {
  const { feature } = await params;
  const label = labels[feature] ?? "Teacher workflow";
  const reports = feature === "reports" ? await getScopedQuestionReports() : [];
  const qaThreads = feature === "qa" ? await getScopedQaThreads() : [];
  const inquiries = feature === "inquiries" ? await getPiiFreeTeacherInquiries() : [];
  return (
    <main className="teacher-feature-page">
      <header className="teacher-feature-header">
        <p className="teacher-eyebrow">TEACHER WORKSPACE</p>
        <h1>{label}</h1>
        <p>{descriptions[feature] ?? "Choose a teaching workflow from the navigation."}</p>
      </header>
      {feature === "notes" ? (
        <>
          <form action={createClassNote} aria-label="Create a class note">
            <input name="branchId" placeholder="Branch ID" required />
            <input name="courseId" placeholder="Course ID" required />
            <input name="subjectId" placeholder="Subject ID" required />
            <input name="classScheduleId" placeholder="Class schedule ID" required />
            <input name="filePath" placeholder="Scoped media key (optional)" />
            <textarea name="bodyMd" placeholder="Class note Markdown" required />
            <button type="submit">Create draft</button>
          </form>
          <form action={publishClassNote} aria-label="Publish or unpublish a class note">
            <input name="noteId" placeholder="Note ID" required />
            <select name="publish"><option value="true">Publish</option><option value="false">Unpublish</option></select>
            <button type="submit">Apply</button>
          </form>
          <form action={updateClassNoteDraft} aria-label="Update a note draft">
            <input name="noteId" placeholder="Draft note ID" required />
            <textarea name="bodyMd" placeholder="Updated draft Markdown" required />
            <button type="submit">Update draft</button>
          </form>
          <form action={createDraftFromPublishedNote} aria-label="Create a draft from a published note">
            <input name="noteId" placeholder="Published note ID" required />
            <button type="submit">Create new draft</button>
          </form>
        </>
      ) : null}
      {feature === "questions" ? (
        <>
          <form action={createDraftQuestion} aria-label="Create a question draft">
            <input name="branchId" placeholder="Branch ID" required />
            <input name="courseId" placeholder="Course ID" required />
            <input name="subjectId" placeholder="Subject ID" required />
            <input name="chapterId" placeholder="Chapter ID" />
            <input name="topicId" placeholder="Topic ID" />
            <textarea name="bodyMd" placeholder="Question Markdown / KaTeX" required />
            <textarea name="options" placeholder='Options JSON: [{"label":"A","bodyMd":"...","isCorrect":true}]' required />
            <textarea name="mediaPaths" placeholder="Media keys, one per line" />
            <button type="submit">Create draft</button>
          </form>
          <form action={createQuestionVersion} aria-label="Create an edited question version">
            <input name="questionId" placeholder="Approved question ID" required />
            <textarea name="bodyMd" placeholder="New draft content" required />
            <button type="submit">Create edited version</button>
          </form>
          <form action={transitionQuestion} aria-label="Change a question status">
            <input name="questionId" placeholder="Question ID" required />
            <select name="to"><option value="in_review">Submit for review</option><option value="approved">Approve</option><option value="archived">Archive</option></select>
            <button type="submit">Transition</button>
          </form>
        </>
      ) : null}
      {feature === "reports" ? (
        <>
          <ul>{reports.map(report => (
            <li key={report.id}>{report.id}: {report.reasonType} - {report.status}</li>
          ))}</ul>
          <form action={triageQuestionReport} aria-label="Triage a question report">
            <input name="reportId" placeholder="Report ID" required />
            <select name="outcome"><option value="resolved">Resolve</option><option value="dismissed">Dismiss</option></select>
            <textarea name="note" placeholder="Outcome note" required />
            <button type="submit">Apply</button>
          </form>
        </>
      ) : null}
      {feature === "exams" ? (
        <>
          <form action={createTeacherExam} aria-label="Create an exam">
            <input name="branchId" placeholder="Branch ID" required />
            <input name="courseId" placeholder="Course ID" required />
            <input name="title" placeholder="Exam title" required />
            <select name="mode"><option value="offline">Offline</option><option value="online">Online</option></select>
            <label><input type="checkbox" name="hasMcq" /> MCQ</label>
            <label><input type="checkbox" name="hasWritten" /> Written</label>
            <button type="submit">Create draft exam</button>
          </form>
          <form action={lockExamSet} aria-label="Lock an exam question set">
            <input name="examId" placeholder="Exam ID" required />
            <input name="examSetId" placeholder="Exam set ID" required />
            <button type="submit">Lock selected set</button>
          </form>
          <form action={addExamSetQuestion} aria-label="Add an approved question to an exam set">
            <input name="examSetId" placeholder="Exam set ID" required />
            <input name="questionId" placeholder="Approved question ID" required />
            <input name="position" type="number" min="1" placeholder="Position" required />
            <button type="submit">Add approved question</button>
          </form>
        </>
      ) : null}
      {feature === "marks" ? (
        <form action={enterWrittenMarks} aria-label="Enter written marks">
          <input name="attemptId" placeholder="Attempt ID" required />
          <input name="marks" type="number" step="0.01" placeholder="Marks" required />
          <input name="maximum" type="number" step="0.01" placeholder="Maximum" required />
          <textarea name="reason" placeholder="Change reason" required />
          <button type="submit">Save marks</button>
        </form>
      ) : null}
      {feature === "master-classes" ? (
        <>
          <form action={createMasterClass} aria-label="Create a Master Class">
            <input name="branchId" placeholder="Branch ID" required />
            <input name="courseId" placeholder="Course ID" required />
            <input name="batchId" placeholder="Batch ID" />
            <input name="title" placeholder="Title" required />
            <input name="videoUrl" type="url" placeholder="HTTPS video URL" required />
            <button type="submit">Create Master Class</button>
          </form>
          <form action={updateMasterClass} aria-label="Update a Master Class">
            <input name="masterClassId" placeholder="Master Class ID" required />
            <input name="title" placeholder="Updated title" required />
            <input name="videoUrl" type="url" placeholder="Updated HTTPS URL" required />
            <button type="submit">Update Master Class</button>
          </form>
        </>
      ) : null}
      {feature === "qa" ? (
        <>
          <ul>{qaThreads.map(thread => (
            <li key={thread.id}>{thread.id}: {thread.title} - {thread.status}</li>
          ))}</ul>
          <form action={replyToThread} aria-label="Reply to a Q and A thread">
            <input name="threadId" placeholder="Q&A thread ID" required />
            <textarea name="bodyMd" placeholder="Reply" required />
            <button type="submit">Post reply</button>
          </form>
        </>
      ) : null}
      {feature === "inquiries" ? (
        <>
          <ul>{inquiries.map(inquiry => (
            <li key={inquiry.id}>{inquiry.id}: {inquiry.subject ?? "General"} - {inquiry.status}</li>
          ))}</ul>
          <form action={replyToInquiry} aria-label="Reply to an inquiry">
            <input name="inquiryId" placeholder="PII-free inquiry ID" required />
            <textarea name="bodyMd" placeholder="Anonymized reply" required />
            <button type="submit">Post reply</button>
          </form>
        </>
      ) : null}
      <a className="teacher-back-link" href="/teacher">&lt;- Back to dashboard</a>
    </main>
  );
}
