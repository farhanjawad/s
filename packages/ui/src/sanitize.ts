const unsafeKaTeXCommands = [
  '\\href',
  '\\url',
  '\\includegraphics',
  '\\htmlClass',
  '\\htmlStyle',
  '\\htmlId',
  '\\cssId',
  '\\require',
];

export function sanitizeMarkdown(markdown: string): string {
  return markdown
    .replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, '')
    .replace(/<!--[\s\S]*?-->/g, '')
    .replace(/<\/?[^>]+>/g, '');
}

export function sanitizeKaTeX(katex: string): string {
  let safe = katex;
  for (const command of unsafeKaTeXCommands) {
    safe = safe.split(command).join('');
  }
  return safe;
}
