/**
 * Demand Pulse presentation rules, shared by the page and its tests. The
 * database (demand_pulse) decides what may be shown; this only turns its
 * answer into plain words. Dependency-free so node tests can import it.
 */

/** The only windows the database answers for (fixed, to limit what comparing periods can reveal). */
export const PULSE_WINDOWS = [7, 30, 90] as const;
export type PulseWindow = (typeof PULSE_WINDOWS)[number];
export const DEFAULT_WINDOW: PulseWindow = 30;

/** At least this many different neighbours must have asked before a topic shows. */
export const MIN_AUTHORS = 5;

export function parseWindow(value: unknown): PulseWindow {
  const n = Number(Array.isArray(value) ? value[0] : value);
  return (PULSE_WINDOWS as readonly number[]).includes(n) ? (n as PulseWindow) : DEFAULT_WINDOW;
}

export type PulseSection = "top" | "open" | "recurring";
export type PulseRow = { section: string; rank: number; category_slug: string; category_label: string; band: string };
export type PulseItem = { slug: string; label: string; band: string };

const BANDS = new Set(["5-9", "10-19", "20-49", "50-99", "100+"]);

/** "5-9" -> "5–9". Anything unexpected is dropped rather than shown. */
export function bandLabel(band: string): string | null {
  return BANDS.has(band) ? band.replace("-", "–") : null;
}

/** Group the database rows by section, in rank order, dropping anything malformed. */
export function groupPulse(rows: PulseRow[]): Record<PulseSection, PulseItem[]> {
  const out: Record<PulseSection, PulseItem[]> = { top: [], open: [], recurring: [] };
  for (const r of [...rows].sort((a, b) => a.rank - b.rank)) {
    const band = bandLabel(r.band);
    if (!band || !(r.section in out)) continue;
    out[r.section as PulseSection].push({ slug: r.category_slug, label: r.category_label, band });
  }
  return out;
}
