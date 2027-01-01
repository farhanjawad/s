export function validateStudentIdentifiers(registrationNo: string, rollNo: string): string | null {
  if (!/^[0-9]{10}$/.test(registrationNo)) {
    return "Registration number must contain exactly 10 digits.";
  }
  if (!/^[0-9]{6}$/.test(rollNo)) {
    return "Roll number must contain exactly 6 digits.";
  }
  return null;
}

export function isStudentIdentifier(value: string): boolean {
  return /^[0-9]{6}$/.test(value) || /^[0-9]{10}$/.test(value);
}
