export type BranchScopeStudent = {
  homeBranchId: bigint;
};

export type EnrollmentBatchRelationship = {
  branchId: bigint;
  status: string;
};

export function withBranchScope(
  student: BranchScopeStudent,
  activeEnrollmentBatches: readonly EnrollmentBatchRelationship[],
): ReadonlySet<bigint> {
  const visibleBranchIds = new Set<bigint>([student.homeBranchId]);
  for (const relationship of activeEnrollmentBatches) {
    if (relationship.status.trim().toLowerCase() === 'active') {
      visibleBranchIds.add(relationship.branchId);
    }
  }
  return visibleBranchIds;
}
