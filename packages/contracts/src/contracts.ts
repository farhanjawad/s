import { z } from 'zod';

export const printReserveSchema = z.object({
  examId: z.string().min(1),
  examSetId: z.string().min(1),
  quantity: z.number().int().positive(),
});

export const desktopVersionSchema = z.enum(['0.1.0']);

export const signedQrPayloadSchema = z.object({
  keyId: z.string().min(1),
  examId: z.string().min(1),
  examSetId: z.string().min(1),
  batchId: z.string().min(1),
  printedPaperId: z.string().min(1),
  serialNo: z.string().min(1),
  signature: z.string().min(1),
});

export const reservedPaperSchema = z.object({
  printedPaperId: z.string().min(1),
  serialNo: z.string().min(1),
  shuffleSeed: z.number().int().nonnegative(),
  qrToken: z.string().min(1),
  orderedExamSetQuestionIds: z.array(z.string().regex(/^[1-9][0-9]*$/)).min(1),
});

export const printReserveResponseSchema = z.object({
  batchId: z.string().min(1),
  papers: z.array(reservedPaperSchema).min(1),
});

export const printVoidReprintSchema = z.object({
  reason: z.string().trim().min(1).max(2000),
});

export const bubbleClassificationSchema = z.enum(['clear', 'blank', 'multiple', 'unclear']);

export const omrResponseSchema = z.object({
  examSetQuestionId: z.string().regex(/^[1-9][0-9]*$/),
  markedLabels: z.array(z.string().min(1)).default([]),
  readStatus: bubbleClassificationSchema,
});

export const omrIngestSchema = z.object({
  scanId: z.string().uuid(),
  examId: z.string().min(1),
  printedPaperId: z.string().min(1),
  qrToken: z.string().min(1),
  studentId: z.string().min(1).optional(),
  detectedRollNo: z.string().regex(/^[0-9]{6}$/).optional(),
  localArchiveRef: z.string().min(1),
  neonObjectKey: z.string().min(1),
  scannedAt: z.string().datetime(),
  responses: z.array(omrResponseSchema).default([]),
});

export const omrUploadAuthorizationSchema = z.object({
  scanId: z.string().uuid(),
  examId: z.string().min(1),
  printedPaperId: z.string().min(1),
});

export const omrUploadAuthorizationResponseSchema = z.object({
  uploadUrl: z.url(),
  objectKey: z.string().min(1),
  expiresAt: z.string().datetime(),
  requiredContentType: z.literal('image/webp'),
});

export const qstashWebhookSchema = z.object({
  signature: z.string().min(1),
  rawBody: z.string().min(1),
});

export const foundationBoundarySchema = z.object({
  service: z.enum(['portal', 'console', 'api', 'desktop']),
  requestId: z.string().uuid(),
  occurredAt: z.string().datetime(),
});

export type PrintReserve = z.infer<typeof printReserveSchema>;
export type OmrIngest = z.infer<typeof omrIngestSchema>;
export type QstashWebhook = z.infer<typeof qstashWebhookSchema>;
export type FoundationBoundary = z.infer<typeof foundationBoundarySchema>;
export type DesktopVersion = z.infer<typeof desktopVersionSchema>;
export type SignedQrPayload = z.infer<typeof signedQrPayloadSchema>;
export type ReservedPaper = z.infer<typeof reservedPaperSchema>;
export type PrintReserveResponse = z.infer<typeof printReserveResponseSchema>;
export type PrintVoidReprint = z.infer<typeof printVoidReprintSchema>;
export type OmrResponse = z.infer<typeof omrResponseSchema>;
export type OmrUploadAuthorization = z.infer<typeof omrUploadAuthorizationSchema>;
export type OmrUploadAuthorizationResponse = z.infer<typeof omrUploadAuthorizationResponseSchema>;

export const questionStateSchema = z.enum(['draft', 'in_review', 'approved', 'archived']);
export const examSetNameSchema = z.enum(['A', 'B', 'C', 'D']);
export const reportStateSchema = z.enum(['open', 'resolved', 'dismissed']);

export const teacherContextSchema = z.object({
  branchId: z.string().min(1),
  courseId: z.string().min(1),
  subjectId: z.string().min(1).optional(),
  chapterId: z.string().min(1).optional(),
  topicId: z.string().min(1).optional(),
  batchId: z.string().min(1).optional(),
  examId: z.string().min(1).optional(),
});

export const classNoteSchema = z.object({
  context: teacherContextSchema,
  bodyMd: z.string().min(1).refine(value => !/<(?:script|iframe|object|embed)\b/i.test(value)),
  filePath: z.string().min(1).optional(),
});

export const questionSchema = z.object({
  context: teacherContextSchema,
  bodyMd: z.string().min(1).refine(value => !/<(?:script|iframe|object|embed)\b/i.test(value)),
  options: z.array(z.object({
    label: z.string().min(1),
    bodyMd: z.string().min(1),
    isCorrect: z.boolean(),
  })).min(2),
  mediaPaths: z.array(z.string().min(1)).default([]),
});

export const questionReportTriageSchema = z.object({
  reportId: z.string().min(1),
  outcome: z.enum(['resolved', 'dismissed']),
  note: z.string().trim().min(1).max(2000),
});

export const examSchema = z.object({
  context: teacherContextSchema,
  title: z.string().trim().min(1).max(200),
  mode: z.enum(['online', 'offline']),
  hasMcq: z.boolean(),
  hasWritten: z.boolean(),
});

export const writtenMarksSchema = z.object({
  attemptId: z.string().min(1),
  marks: z.number().finite().nonnegative(),
  maximum: z.number().finite().positive(),
  reason: z.string().trim().min(1).max(2000),
});

export const masterClassSchema = z.object({
  context: teacherContextSchema,
  title: z.string().trim().min(1).max(200),
  videoUrl: z.url().refine(value => {
    try {
      return new URL(value).protocol === 'https:';
    } catch {
      return false;
    }
  }),
  startsAt: z.string().datetime().optional(),
  endsAt: z.string().datetime().optional(),
});

export const replySchema = z.object({
  contextId: z.string().min(1),
  bodyMd: z.string().trim().min(1).max(10000).refine(value => !/<(?:script|iframe|object|embed)\b/i.test(value)),
});

export const portalStudentLoginSchema = z.object({
  registrationNo: z.string().regex(/^[0-9]{10}$/),
  rollNo: z.string().regex(/^[0-9]{6}$/),
});

export const portalGuardianLoginSchema = z.object({
  phone: z.string().trim().regex(/^\+[1-9]\d{7,14}$/),
  password: z.string().min(8).max(128),
  turnstileToken: z.string().trim().min(1),
});

export const portalChildSelectionSchema = z.object({
  childId: z.string().min(1),
});

export const liveExamAnswerSchema = z.object({
  attemptId: z.string().min(1),
  sessionToken: z.string().min(16),
  questionId: z.string().min(1),
  selectedLabels: z.array(z.string().min(1).max(8)).max(10),
  isFlagged: z.boolean().optional(),
});

export const liveExamSubmissionSchema = z.object({
  attemptId: z.string().min(1),
  sessionToken: z.string().min(16),
  submitKey: z.string().uuid(),
});

export const portalInquirySchema = z.object({
  studentId: z.string().min(1),
  subject: z.string().trim().min(1).max(200),
  bodyMd: z.string().trim().min(1).max(10000).refine(value => !/<(?:script|iframe|object|embed)\b/i.test(value)),
});

export const portalQuestionReportSchema = z.object({
  questionId: z.string().min(1),
  examId: z.string().min(1).optional(),
  reasonType: z.enum(['typo', 'wrong_key', 'unclear_diagram', 'out_of_syllabus']),
  note: z.string().trim().min(1).max(2000),
});

export const liveExamQuestionSchema = z.object({
  id: z.string().min(1),
  position: z.number().int().nonnegative(),
  bodyMd: z.string().min(1),
  options: z.array(z.object({
    label: z.string().min(1),
    bodyMd: z.string().min(1),
  })).min(2),
  isFlagged: z.boolean(),
  selectedLabels: z.array(z.string()).default([]),
});

export type PortalStudentLogin = z.infer<typeof portalStudentLoginSchema>;
export type PortalChildSelection = z.infer<typeof portalChildSelectionSchema>;
export type LiveExamAnswer = z.infer<typeof liveExamAnswerSchema>;
export type LiveExamSubmission = z.infer<typeof liveExamSubmissionSchema>;
export type PortalInquiry = z.infer<typeof portalInquirySchema>;
export type PortalQuestionReport = z.infer<typeof portalQuestionReportSchema>;
export type LiveExamQuestion = z.infer<typeof liveExamQuestionSchema>;

