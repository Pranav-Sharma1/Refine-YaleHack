import { getEncoding } from "js-tiktoken";
import type { AnalyzeResult, EcoTaskKind } from "../types/ecoprompt";

/** Carbon/energy math for saved prompts uses ecoMetrics: E = (TTFT + Throughput×N_out)×PUE. */

const STOP_ADJECTIVES =
  /\b(fabulous|amazing|wonderful|awesome|incredible|lovely|best|fantastic|superb|outstanding|brilliant|excellent|kindly|please|pretty|quite|really|very|just)\b/gi;

const LEADING_CARRIER =
  /^(?:the|a|an)\s+(?:fabulous|amazing|wonderful|awesome|lovely|fantastic\s+)?(?:book|novel|article|paper|post|piece|text|document)\s+/i;

const SCRUB_PHRASES: readonly string[] = [
  "i would love",
  "i'd love",
  "i want",
  "i need",
  "could you",
  "would you",
  "can you",
  "i was wondering",
  "wondering if",
  "if you could",
  "if possible",
];

const SCRUB_PATTERN =
  /\bchatgpt\b|\bhello\b|\bhi\b|\bhey\b|\b(?:good\s+)?(?:morning|afternoon|evening)\b|\bthank you\b|\bthanks\b|\bhope you\b/gi;

let encoder: ReturnType<typeof getEncoding> | undefined;

function escapeRegExp(s: string): string {
  return s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function tokenEstimateFallback(text: string): number {
  try {
    const words = text.split(/\s+/).filter((w) => w.length > 0);
    if (words.length > 0) {
      return Math.max(1, Math.round(words.length * 1.3));
    }
  } catch {
    /* fall through */
  }
  return Math.max(1, Math.ceil((text?.length ?? 0) / 4));
}

export function countPromptTokens(text: string): number {
  try {
    if (typeof text !== "string" || text.length === 0) {
      return 0;
    }
    if (!encoder) {
      encoder = getEncoding("cl100k_base");
    }
    const n = encoder.encode(text).length;
    if (!Number.isFinite(n) || n < 0) {
      return tokenEstimateFallback(text);
    }
    return n;
  } catch (err) {
    console.error("[EcoPrompt] Tokenization failed:", err);
    return tokenEstimateFallback(text);
  }
}

function uniqueSuggestions(items: string[]): string[] {
  return [...new Set(items.filter((s) => s.trim().length > 0))];
}

function scrubFillers(text: string): string {
  let s = text;
  const sorted = [...SCRUB_PHRASES].sort((a, b) => b.length - a.length);
  for (const phrase of sorted) {
    s = s.replace(new RegExp(escapeRegExp(phrase), "gi"), " ");
  }
  s = s.replace(SCRUB_PATTERN, " ");
  return s.replace(/\s+/g, " ").trim();
}

function mineSubject(raw: string, suggestions: string[]): string {
  const t = raw.replace(/\s+/g, " ").trim();

  const quoted = t.match(/"([^"]{2,240})"|'([^']{2,240})'/);
  if (quoted) {
    const inner = (quoted[1] ?? quoted[2] ?? "").trim();
    if (inner.length >= 2) {
      suggestions.push("Subject mined from quoted string");
      return incinerateAdjectives(inner, suggestions);
    }
  }

  const about = t.match(/\babout\s+(.+?)(?:[.!?]|$)/i);
  if (about?.[1]?.trim()) {
    suggestions.push("Subject mined after “about”");
    return incinerateAdjectives(about[1].trim(), suggestions);
  }

  const on = t.match(/\bon\s+(.+?)(?:[.!?]|$)/i);
  if (on?.[1]?.trim()) {
    suggestions.push("Subject mined after “on”");
    return incinerateAdjectives(on[1].trim(), suggestions);
  }

  const of = t.match(/\bof\s+(?:the|a|an)?\s*(.+?)(?:[.!?]|$)/i);
  if (of?.[1]?.trim()) {
    suggestions.push("Subject mined after “of”");
    return incinerateAdjectives(of[1].trim(), suggestions);
  }

  suggestions.push("Subject fallback: full scrubbed line");
  return incinerateAdjectives(t, suggestions);
}

function incinerateAdjectives(subject: string, suggestions: string[]): string {
  let s = subject.trim();
  const before = s;
  s = s.replace(LEADING_CARRIER, "");
  if (s !== before) {
    suggestions.push("Removed carrier phrase (e.g. “the fabulous book”)");
  }
  s = s.replace(STOP_ADJECTIVES, " ");
  if (s.replace(/\s+/g, " ") !== before.replace(/\s+/g, " ")) {
    suggestions.push("Stripped energy-wasting adjectives / filler words");
  }
  return s.replace(/\s+/g, " ").replace(/^[,.\s]+|[,.\s]+$/g, "").trim();
}

const ACTION_TABLE: ReadonlyArray<{
  kind: EcoTaskKind;
  label: string;
  re: RegExp;
}> = [
  {
    kind: "summarize",
    label: "Summarize",
    re: /\b(summariz|summary|tl;?dr|synopsis|recap)\b/i,
  },
  {
    kind: "explain",
    label: "Explain",
    re: /\b(explain|what is|what are|why does|why do|how does|describe|clarify)\b/i,
  },
  { kind: "code", label: "Code", re: /\b(code|implement|function|debug|refactor|program|script)\b/i },
  { kind: "write", label: "Write", re: /\b(write|draft|compose|author|pen)\b/i },
  {
    kind: "analyze",
    label: "Analyze",
    re: /\b(analy[sz]e|analyse|compare|evaluate|assess|examine)\b/i,
  },
];

function minePersona(raw: string): string {
  const actAs = raw.match(/\bact\s+as\s+(.+?)(?:[.!?\n]|$)/i);
  if (actAs?.[1]?.trim()) {
    return actAs[1].trim().slice(0, 200);
  }
  const youAre = raw.match(
    /\byou\s+are\s+(?:a|an)?\s*(.+?)(?:[.!?\n]|$)/i,
  );
  if (youAre?.[1]?.trim()) {
    return youAre[1].trim().slice(0, 200);
  }
  return "General eco-conscious user";
}

function mineIntent(lower: string, suggestions: string[]): {
  kind: EcoTaskKind;
  label: string;
} {
  for (const row of ACTION_TABLE) {
    if (row.re.test(lower)) {
      suggestions.push(`Intent: ${row.label} (action verb detected)`);
      return { kind: row.kind, label: row.label };
    }
  }
  suggestions.push("Intent defaulted to Explain");
  return { kind: "general", label: "Explain" };
}

function buildAtomicPrompt(actionLabel: string, subject: string): string {
  const sub = subject.length > 0 ? subject : "the topic";
  const core = `${actionLabel} ${sub}`.replace(/\s+/g, " ").trim();
  return `${core}. Answer in 3 concise bullet points.`.replace(/\s+/g, " ").trim();
}

function isAlreadyOptimizedAtomic(text: string): boolean {
  const n = text.replace(/\s+/g, " ").trim();
  if (!/Answer in 3 concise bullet points\.?$/i.test(n)) {
    return false;
  }
  if (!/^(Summarize|Explain|Code|Write|Analyze)\s+.+\./i.test(n)) {
    return false;
  }
  STOP_ADJECTIVES.lastIndex = 0;
  if (STOP_ADJECTIVES.test(n)) {
    return false;
  }
  SCRUB_PATTERN.lastIndex = 0;
  if (SCRUB_PATTERN.test(n)) {
    return false;
  }
  return true;
}

export type QualityRetentionIndex = {
  /** 0–100 composite score. */
  score: number;
  /** Same task class (e.g. explain vs code) detected in both original and optimized. */
  intentAligned: boolean;
  /** Jaccard overlap of meaningful words between original and optimized (0–1). */
  subjectOverlap01: number;
  /** Format / length cues in the original are preserved in the optimized prompt. */
  formatPreserved: boolean;
  /** Optimized prompt has clear role + task + deliverable structure. */
  promptStructureSolid: boolean;
};

const STOP_WORDS = new Set([
  "the", "a", "an", "is", "are", "and", "or", "to", "of",
  "in", "for", "on", "at", "by", "it", "be", "do", "did",
  "was", "has", "have", "not", "but", "so", "as", "this",
  "that", "with", "from", "you", "i", "we",
]);

const FORMAT_RE =
  /\b(bullet|list|table|numbered|json|format|outline|paragraph|section|points?|steps?)\b/i;

export function computeQualityRetentionIndex(
  original: string,
  optimized: string,
): QualityRetentionIndex {
  const origLower = original.toLowerCase();
  const optLower = optimized.toLowerCase();

  const intentAligned = (() => {
    for (const row of ACTION_TABLE) {
      if (row.re.test(origLower)) {
        return row.re.test(optLower) || /^(summarize|explain|code|write|analyze)\s/i.test(optimized.trim());
      }
    }
    return /^(summarize|explain|code|write|analyze)\s/i.test(optimized.trim());
  })();

  const origWords = new Set(
    origLower.split(/\W+/).filter((w) => w.length > 2 && !STOP_WORDS.has(w)),
  );
  const optWords = new Set(
    optLower.split(/\W+/).filter((w) => w.length > 2 && !STOP_WORDS.has(w)),
  );
  const intersection = [...origWords].filter((w) => optWords.has(w)).length;
  const union = new Set([...origWords, ...optWords]).size;
  const subjectOverlap01 = union > 0 ? intersection / union : 0;

  const origHasFormat = FORMAT_RE.test(original);
  const formatPreserved = !origHasFormat || FORMAT_RE.test(optimized);

  const promptStructureSolid =
    /^(Summarize|Explain|Code|Write|Analyze)\s+\S.+\./i.test(optimized.trim());

  const score = Math.min(
    100,
    (intentAligned ? 26 : 0) +
      Math.round(subjectOverlap01 * 24) +
      (formatPreserved ? 25 : 0) +
      (promptStructureSolid ? 25 : 0),
  );

  return { score, intentAligned, subjectOverlap01, formatPreserved, promptStructureSolid };
}

export function analyzePrompt(text: string): AnalyzeResult {
  const suggestions: string[] = [];
  const originalTokens = countPromptTokens(text);
  const isAlreadyOptimized = isAlreadyOptimizedAtomic(text);

  const scrubbed = scrubFillers(text);
  const lower = text.toLowerCase();

  const { kind: taskKind, label: actionLabel } = mineIntent(lower, suggestions);
  let subject = "";

  try {
    subject = mineSubject(scrubbed, suggestions);
  } catch (e) {
    console.error("[EcoPrompt] Subject miner failed:", e);
    subject = incinerateAdjectives(scrubbed, suggestions);
  }

  const optimizedText = buildAtomicPrompt(actionLabel, subject);
  const optimizedTokens = countPromptTokens(optimizedText);
  const tokensSaved = Math.max(0, originalTokens - optimizedTokens);

  const deduped = uniqueSuggestions(suggestions);
  const isOptimized =
    !isAlreadyOptimized &&
    (tokensSaved > 0 ||
      deduped.length > 0 ||
      optimizedText.replace(/\s+/g, " ").trim() !==
        text.replace(/\s+/g, " ").trim());

  return {
    optimizedText,
    suggestions: deduped,
    tokensSaved,
    isOptimized,
    isAlreadyOptimized,
    taskKind,
    persona: minePersona(text),
  };
}
