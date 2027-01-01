export type AcademicSessionInput = {
  name: string;
  startsOn: string;
  endsOn: string;
};

export function validateAcademicSessionRange(input: AcademicSessionInput): string | null {
  const name = input.name.trim();
  if (!name) {
    return "Session name is required";
  }
  const startsOn = new Date(`${input.startsOn}T00:00:00Z`);
  const endsOn = new Date(`${input.endsOn}T00:00:00Z`);
  if (Number.isNaN(startsOn.getTime()) || Number.isNaN(endsOn.getTime())) {
    return "Valid start and end dates are required";
  }
  if (endsOn < startsOn) {
    return "End date must be on or after start date";
  }
  return null;
}
