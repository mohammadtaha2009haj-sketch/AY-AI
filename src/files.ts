export const FORMATS = ["PDF", "DOCX", "XLSX", "CSV", "TXT", "MD", "CODE"] as const;

type Section = { heading: string; body: string };
type DocumentPayload = {
  title: string;
  kicker: string;
  summary: string;
  sections: Section[];
  rows: string[][];
  code: string;
  language: string;
  persian: boolean;
};

const LANGUAGES = new Set(["typescript", "javascript", "python", "html"]);

export function instruction(format: string, language = "typescript"): string {
  const normalized = String(format || "MD").toUpperCase();
  const lang = LANGUAGES.has(String(language).toLowerCase()) ? String(language).toLowerCase() : "typescript";
  const codeMode = normalized === "CODE";
  return [
    "You are AY AI's professional document-generation engine.",
    "Create a complete, useful, accurate deliverable from the user's brief. Do not mention that you are an AI.",
    "Return ONLY one valid JSON object. No Markdown fences and no text before or after the JSON.",
    'The JSON schema is: {"title":"string","kicker":"string","summary":"string","sections":[{"heading":"string","body":"string"}],"rows":[["column","..."],["value","..."]],"code":"string","language":"typescript|javascript|python|html","persian":true}',
    "Write in the same language as the user's prompt.",
    "title: concise descriptive title; kicker: short category; summary: useful executive summary.",
    "sections: 3 to 8 substantial sections with clear headings and practical content.",
    "rows: for spreadsheet or tabular requests, include a header row and useful data rows; otherwise include a compact relevant table.",
    "code: include complete requested source code when the user asks for code; otherwise use an empty string.",
    "persian: true only when the document is primarily Persian, otherwise false.",
    "Do not invent facts, dates, sources, metrics, or commitments. Mark unknown values as [نیازمند تکمیل] or [TBD].",
    codeMode ? `Selected code language: ${lang}. Put the full compilable code in the code field and explain usage in sections.` : `Requested output format: ${normalized}. Shape the content for that format.`,
    normalized === "CSV" || normalized === "XLSX" ? "Prioritize a clean, consistent table in rows; every row must have the same number of columns." : "",
    normalized === "PDF" || normalized === "DOCX" ? "Use a polished report structure with clear section hierarchy and readable paragraph lengths." : "",
    "User brief follows:"
  ].filter(Boolean).join("\n");
}

function cleanString(value: unknown, fallback = ""): string {
  return typeof value === "string" ? value.trim() : fallback;
}

function parsePayload(raw: string): Partial<DocumentPayload> | null {
  const trimmed = raw.trim().replace(/^\uFEFF/, "");
  const candidates = [trimmed, trimmed.replace(/^```(?:json)?\s*/i, "").replace(/\s*```$/, "")];
  for (const candidate of candidates) {
    try {
      const parsed = JSON.parse(candidate);
      if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) return parsed;
    } catch { /* try next candidate */ }
  }
  const match = trimmed.match(/\{[\s\S]*\}/);
  if (match) {
    try {
      const parsed = JSON.parse(match[0]);
      if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) return parsed;
    } catch { /* malformed model output */ }
  }
  return null;
}

export function toDoc(format: string, raw: string): DocumentPayload | null {
  if (!raw || !raw.trim()) return null;
  const parsed = parsePayload(raw);
  if (!parsed) return null;
  const language = LANGUAGES.has(String(parsed.language || "").toLowerCase()) ? String(parsed.language).toLowerCase() : "typescript";
  const sections = Array.isArray(parsed.sections)
    ? parsed.sections.slice(0, 12).map((section: any) => ({
        heading: cleanString(section?.heading, "Section").slice(0, 160),
        body: cleanString(section?.body).slice(0, 12000)
      })).filter(section => section.body)
    : [];
  const rows = Array.isArray(parsed.rows)
    ? parsed.rows.slice(0, 300).map((row: any) =>
        (Array.isArray(row) ? row : [row]).slice(0, 30).map((cell: unknown) =>
          typeof cell === "string" || typeof cell === "number" || typeof cell === "boolean" ? String(cell).slice(0, 2000) : ""
        )
      )
    : [];
  const title = cleanString(parsed.title, "AY AI document").slice(0, 180);
  const summary = cleanString(parsed.summary).slice(0, 4000);
  const code = cleanString(parsed.code).slice(0, 50000);
  if (!summary && !sections.length && !code && !rows.length) return null;
  if (String(format || "").toUpperCase() === "CODE" && !code) return null;
  return {
    title,
    kicker: cleanString(parsed.kicker, "Generated in AY AI").slice(0, 120),
    summary,
    sections,
    rows,
    code,
    language,
    persian: parsed.persian === true
  };
}
