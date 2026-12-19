export type RosterRow = { name: string; phone: string };

export const MAX_UPLOAD_ROWS = 2000;
export const MAX_UPLOAD_BYTES = 2 * 1024 * 1024;

/** Indian mobile → "+91XXXXXXXXXX", or null. Mirrors private.normalize_in_phone in SQL. */
export function normalizeIndianMobile(input: string): string | null {
  const digits = input.replace(/\D/g, "");
  let ten: string;
  if (digits.length === 10) ten = digits;
  else if (digits.length === 11 && digits.startsWith("0")) ten = digits.slice(1);
  else if (digits.length === 12 && digits.startsWith("91")) ten = digits.slice(2);
  else return null;
  return /^[6-9]\d{9}$/.test(ten) ? `+91${ten}` : null;
}

/** Minimal CSV reader: quotes, escaped quotes, CRLF, and comma, semicolon or tab separators. */
export function parseCsv(text: string): string[][] {
  const clean = text.replace(/^\uFEFF/, "");
  const first = clean.split(/\r?\n/, 1)[0] ?? "";
  const delimiter = [",", ";", "\t"].sort((a, b) => first.split(b).length - first.split(a).length)[0];
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = "";
  let quoted = false;

  for (let i = 0; i < clean.length; i++) {
    const ch = clean[i];
    if (quoted) {
      if (ch === '"' && clean[i + 1] === '"') {
        cell += '"';
        i++;
      } else if (ch === '"') quoted = false;
      else cell += ch;
    } else if (ch === '"') quoted = true;
    else if (ch === delimiter) {
      row.push(cell);
      cell = "";
    } else if (ch === "\n" || ch === "\r") {
      if (ch === "\r" && clean[i + 1] === "\n") i++;
      row.push(cell);
      rows.push(row);
      row = [];
      cell = "";
    } else cell += ch;
  }
  if (cell !== "" || row.length) {
    row.push(cell);
    rows.push(row);
  }
  return rows;
}

const NAME_HEADERS = /^(full\s*name|name|member|member\s*name|resident|owner)/i;
const PHONE_HEADERS = /(mobile|phone|contact|whatsapp|number|cell|mob)/i;

function cellText(value: unknown): string {
  if (value == null) return "";
  if (typeof value === "number") return Number.isFinite(value) ? value.toLocaleString("fullwide", { useGrouping: false }) : "";
  return String(value).trim();
}

/**
 * Turns a spreadsheet (first row may be a header) into name/number pairs.
 * Looks for "Name" and "Mobile/Phone" headers, else uses column 1 and 2.
 */
export function rowsFromSheet(sheet: unknown[][]): RosterRow[] {
  const table = sheet.map((r) => r.map(cellText)).filter((r) => r.some(Boolean));
  if (!table.length) return [];

  let nameCol = 0;
  let phoneCol = 1;
  let start = 0;
  const header = table[0];
  const hName = header.findIndex((h) => NAME_HEADERS.test(h));
  const hPhone = header.findIndex((h) => PHONE_HEADERS.test(h));
  if (hName >= 0 || hPhone >= 0) {
    start = 1;
    if (hName >= 0) nameCol = hName;
    if (hPhone >= 0) phoneCol = hPhone;
    if (hName < 0) nameCol = header.findIndex((_, i) => i !== phoneCol);
    if (hPhone < 0) phoneCol = header.findIndex((_, i) => i !== nameCol);
  } else if (normalizeIndianMobile(header[0] ?? "") && !normalizeIndianMobile(header[1] ?? "")) {
    nameCol = 1;
    phoneCol = 0;
  }

  return table.slice(start).map((r) => ({ name: (r[nameCol] ?? "").slice(0, 80), phone: r[phoneCol] ?? "" }));
}

export async function parseRosterFile(file: File): Promise<RosterRow[]> {
  if (file.size > MAX_UPLOAD_BYTES) throw new Error("That file is too large. Keep it under 2 MB.");
  const name = file.name.toLowerCase();
  if (name.endsWith(".xlsx")) {
    const { readSheet } = await import("read-excel-file/browser");
    return rowsFromSheet((await readSheet(file)) as unknown[][]);
  }
  if (name.endsWith(".csv") || name.endsWith(".txt") || name.endsWith(".tsv")) {
    return rowsFromSheet(parseCsv(await file.text()));
  }
  throw new Error("Upload an Excel (.xlsx) or CSV file. If you have an older .xls, save it as .xlsx first.");
}
