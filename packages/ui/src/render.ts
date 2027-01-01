import katex from "katex";
import "katex/contrib/mhchem/mhchem";
import Prism from "prismjs";
import { sanitizeKaTeX } from "./sanitize";

export function renderKaTeX(input: string, displayMode = false): string {
  return katex.renderToString(sanitizeKaTeX(input), {
    displayMode,
    throwOnError: true,
    strict: "error",
    trust: false,
  });
}

export function highlightPrism(code: string, language = "plaintext"): string {
  const grammar = Prism.languages[language] ?? Prism.languages.plain ?? Prism.languages.javascript;
  if (!grammar) throw new Error(`Prism grammar is unavailable for ${language}`);
  return Prism.highlight(code, grammar, language);
}
