export type TeacherAssignment = {
  teacherId: string;
  branchId: bigint;
  courseId: bigint;
  subjectId: bigint | null;
  validFrom: string;
  validTo: string | null;
  deletedAt: string | null;
};

export type TeacherScope = {
  branchIds: ReadonlySet<bigint>;
  courseIds: ReadonlySet<bigint>;
  subjectIds: ReadonlySet<bigint>;
};

export function resolveTeacherScope(
  teacherId: string,
  assignments: readonly TeacherAssignment[],
  onDate: Date = new Date(),
): TeacherScope {
  const branchIds = new Set<bigint>();
  const courseIds = new Set<bigint>();
  const subjectIds = new Set<bigint>();
  const on = onDate.toISOString().slice(0, 10);

  for (const assignment of assignments) {
    if (assignment.teacherId !== teacherId || assignment.deletedAt) continue;
    if (assignment.validFrom > on) continue;
    if (assignment.validTo && assignment.validTo < on) continue;
    branchIds.add(assignment.branchId);
    courseIds.add(assignment.courseId);
    if (assignment.subjectId !== null) subjectIds.add(assignment.subjectId);
  }

  return { branchIds, courseIds, subjectIds };
}

