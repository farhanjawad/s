export const buttonClass = 'inline-flex items-center justify-center rounded-md px-4 py-2 font-medium';
export const cardClass = 'rounded-lg border bg-white p-4 shadow-sm';
export const inputClass = 'rounded-md border px-3 py-2';
export const badgeClass = 'inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-medium';
export const alertClass = 'rounded-md border p-4';
export const separatorClass = 'h-px w-full bg-gray-200';
export const visuallyHiddenClass = 'sr-only';
export const cn = (...parts: Array<string | false | null | undefined>): string =>
  parts.filter(Boolean).join(' ');
