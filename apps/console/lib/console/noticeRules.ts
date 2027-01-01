export type NoticeScope = {
  branchId: string | null;
  courseId: string | null;
  batchId: string | null;
};

export type NoticeAudienceScope = {
  branchId: string | null;
  courseId: string | null;
  batchId: string | null;
};

export function matchesNoticeAudience(
  notice: NoticeAudienceScope,
  userScopes: readonly NoticeAudienceScope[],
  isGlobalAdmin: boolean,
): boolean {
  if (!notice.branchId && !notice.courseId && !notice.batchId) return isGlobalAdmin;
  return userScopes.some(scope =>
    (!notice.branchId || notice.branchId === scope.branchId)
    && (!notice.courseId || notice.courseId === scope.courseId)
    && (!notice.batchId || notice.batchId === scope.batchId),
  );
}

export function validateNoticeScope(
  scope: NoticeScope,
  isGlobalAdmin: boolean,
  assignedBranchIds: readonly string[],
): string | null {
  if (!scope.branchId && !isGlobalAdmin) {
    return "Only Admin or Director may publish a global notice";
  }
  if (scope.batchId && !scope.branchId) {
    return "A batch notice must include its branch";
  }
  if (scope.branchId && !isGlobalAdmin && !assignedBranchIds.includes(scope.branchId)) {
    return "Notice audience is outside your assigned branch scope";
  }
  return null;
}

export function validateNoticeExpiry(value: string): string | null {
  if (!value) return null;
  const match = /^(\d{4}-\d{2}-\d{2})T(\d{2}):(\d{2})$/.exec(value);
  if (!match) return "Expiration must be a valid local date and time";
  const date = new Date(`${match[1]}T${match[2]}:${match[3]}:00.000Z`);
  if (Number.isNaN(date.getTime()) || date.toISOString().slice(0, 16) !== value) {
    return "Expiration must be a valid local date and time";
  }
  return null;
}
