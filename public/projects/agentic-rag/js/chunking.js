/**
 * Browser-side document chunking playground.
 *
 * Mirrors the project's chunking concepts (ingestion/chunking.py): fixed,
 * recursive, token and heading-aware windows with configurable size and
 * overlap over the NORMALIZED character stream. Offsets are zero-based
 * Unicode character ranges with an exclusive end, matching the project's
 * convention. This is a faithful browser re-implementation for demonstration;
 * the authoritative chunker runs in Python over the full catalog.
 */

const LEXICAL_TOKEN = /\w+|[^\w\s]/gu;
const BREAKS = [/\n\s*\n/g, /\n/g, /\s+/g];

function breakPositions(text, re) {
  const out = [];
  let m;
  re.lastIndex = 0;
  while ((m = re.exec(text)) !== null) {
    out.push(m.index + m[0].length);
    if (m.index === re.lastIndex) re.lastIndex++;
  }
  return out;
}

function preferredEnd(breaks, minimum, maximum) {
  for (const positions of breaks) {
    // largest break position <= maximum
    let lo = 0, hi = positions.length;
    while (lo < hi) {
      const mid = (lo + hi) >> 1;
      if (positions[mid] <= maximum) lo = mid + 1;
      else hi = mid;
    }
    const i = lo - 1;
    if (i >= 0 && positions[i] >= minimum) return positions[i];
  }
  return maximum;
}

/** Heading detection for markdown-ish headings (used for heading strategy). */
function headingSpans(text) {
  const lines = text.split("\n");
  const spans = [];
  let offset = 0;
  let current = { start: 0, heading: null };
  for (const line of lines) {
    const h = line.match(/^(#{1,6})\s+(.*)$/);
    if (h) {
      if (offset > current.start) spans.push({ ...current, end: offset });
      current = { start: offset, heading: h[2].trim() };
    }
    offset += line.length + 1;
  }
  spans.push({ ...current, end: text.length });
  return spans;
}

function windows(text, size, overlap, strategy) {
  const results = [];
  let boundaries;
  if (strategy === "token") {
    const starts = [];
    let m;
    LEXICAL_TOKEN.lastIndex = 0;
    while ((m = LEXICAL_TOKEN.exec(text)) !== null) starts.push(m.index);
    boundaries = [0, ...starts.slice(1), text.length];
  } else {
    boundaries = Array.from({ length: text.length + 1 }, (_, i) => i);
  }
  const breaks =
    strategy === "recursive" || strategy === "heading"
      ? BREAKS.map((re) => breakPositions(text, re))
      : null;

  let start = 0;
  const last = boundaries.length - 1;
  while (start < last) {
    let end = Math.min(last, start + size);
    if (breaks && end < last) {
      const minimum = start + Math.max(overlap + 1, Math.floor(size / 2));
      end = boundariesIndexFor(boundaries, preferredEnd(breaks, boundaries[minimum] ?? minimum, boundaries[end]));
    }
    const oversized = end - start > size;
    const realStart = boundaries[start];
    const realEnd = boundaries[end];
    const slice = text.slice(realStart, realEnd);
    if (slice.trim()) results.push({ start: realStart, end: realEnd, oversized, text: slice });
    if (end === last) break;
    start = oversized ? end : Math.max(start + 1, end - overlap);
  }
  return results;
}

function boundariesIndexFor(boundaries, pos) {
  // For char strategies boundaries[i] === i, so index === pos.
  if (pos >= 0 && pos < boundaries.length && boundaries[pos] === pos) return pos;
  // Binary search for the boundary index whose value is closest <= pos.
  let lo = 0, hi = boundaries.length;
  while (lo < hi) {
    const mid = (lo + hi) >> 1;
    if (boundaries[mid] <= pos) lo = mid + 1;
    else hi = mid;
  }
  return Math.max(0, lo - 1);
}

export function chunk(text, { strategy = "recursive", size = 900, overlap = 120 } = {}) {
  if (!text) return [];
  if (strategy === "heading") {
    const spans = headingSpans(text);
    const out = [];
    for (const span of spans) {
      const sub = text.slice(span.start, span.end);
      for (const w of windows(sub, size, overlap, "recursive")) {
        out.push({
          start: span.start + w.start,
          end: span.start + w.end,
          oversized: w.oversized,
          heading: span.heading,
          text: w.text,
        });
      }
    }
    return out;
  }
  return windows(text, size, overlap, strategy).map((w) => ({ ...w, heading: null }));
}

export const STRATEGIES = [
  { id: "fixed", label: "Fixed", note: "Fixed character windows; may cross headings." },
  { id: "recursive", label: "Recursive", note: "Prefers paragraph → line → whitespace break points." },
  { id: "token", label: "Token-aware", note: "Counts words/punctuation as lexical units." },
  { id: "heading", label: "Heading-aware", note: "Groups by markdown heading, then applies break preferences." },
];
