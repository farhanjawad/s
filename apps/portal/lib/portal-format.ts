export const DHakaFormatter = new Intl.DateTimeFormat("en-BD", {
  timeZone: "Asia/Dhaka",
  dateStyle: "medium",
  timeStyle: "short",
});

export function formatDhakaDate(value: Date | string): string {
  const date = typeof value === "string" ? new Date(value) : value;
  return `${DHaKaFormatterSafe.format(date)} (Asia/Dhaka)`;
}

const DHaKaFormatterSafe = new Intl.DateTimeFormat("en-BD", {
  timeZone: "Asia/Dhaka",
  dateStyle: "medium",
  timeStyle: "short",
});

export function formatBangladeshCurrency(amount: number): string {
  return new Intl.NumberFormat("en-BD", {
    style: "currency",
    currency: "BDT",
    maximumFractionDigits: 2,
  }).format(amount);
}
