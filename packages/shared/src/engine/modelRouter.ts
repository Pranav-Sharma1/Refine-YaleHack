import type { EcoTaskKind } from "../types/ecoprompt";

/** Krater.AI Efficiency Index–inspired routing: one greenest pick per task. */
export type RecommendedModel = {
  name: string;
  siteUrl: string;
  energySavings: string;
};

const COMPLEX_MATH =
  /\b(integral|matrix|eigenvalue|differential|proof|theorem|calculus|derivative|gradient|optimization problem)\b/i;

function isHeavyTask(taskKind: EcoTaskKind, draftText: string): boolean {
  if (taskKind === "code") {
    return true;
  }
  return COMPLEX_MATH.test(draftText);
}

function isLightTask(taskKind: EcoTaskKind): boolean {
  return (
    taskKind === "summarize" ||
    taskKind === "explain" ||
    taskKind === "general" ||
    taskKind === "write"
  );
}

/** Summary / edit-style work that fits “Instant” (low-latency) models. */
export function isInstantReadyTask(
  taskKind: EcoTaskKind,
  draftText: string,
): boolean {
  if (isHeavyTask(taskKind, draftText)) {
    return false;
  }
  return (
    taskKind === "summarize" ||
    taskKind === "explain" ||
    taskKind === "write" ||
    taskKind === "general"
  );
}

const URLS = {
  gemini: "https://gemini.google.com/app",
  claude: "https://claude.ai/new",
  perplexity: "https://www.perplexity.ai/",
  chatgpt: "https://chatgpt.com/",
} as const;

/** ChatGPT “Thinking” / reasoning / non-Instant model surfaces (2026 agentic UI). */
export function detectThinkingModelChatGPT(currentUrl: string): boolean {
  if (!currentUrl.includes("chatgpt.com")) {
    return false;
  }
  try {
    const switcher =
      document.querySelector('[data-testid="model-switcher"]')?.textContent ??
      "";
    const s = switcher.toLowerCase();
    if (
      s.includes("mini") ||
      s.includes("instant") ||
      s.includes("flash") ||
      s.includes("4o mini")
    ) {
      return false;
    }
    if (
      /\bthinking\b|\breasoning\b|\bdeep research\b/i.test(s) ||
      /\bo3\b|\bo1\b|\b4\.1\b/.test(s)
    ) {
      return true;
    }
    if (s.includes("gpt-4") && !s.includes("mini")) {
      return true;
    }
    const probe = document.body?.innerText?.slice(0, 12_000) ?? "";
    if (/\bthinking mode\b|\breasoning model\b/i.test(probe)) {
      return true;
    }
  } catch {
    return false;
  }
  return false;
}

/**
 * Heuristic: user appears to have a high-compute model selected for simple work.
 */
export function detectHeavyModelSurface(currentUrl: string): boolean {
  try {
    if (currentUrl.includes("chatgpt.com")) {
      if (detectThinkingModelChatGPT(currentUrl)) {
        return true;
      }
      const switcher =
        document.querySelector('[data-testid="model-switcher"]')
          ?.textContent ?? "";
      const s = switcher.toLowerCase();
      if (s.includes("mini") || s.includes("haiku") || s.includes("flash")) {
        return false;
      }
      if (s.includes("o3") || s.includes("o1") || s.includes("4.1")) {
        return true;
      }
      if (s.includes("gpt-4") && !s.includes("mini")) {
        return true;
      }
    }
    if (currentUrl.includes("claude.ai")) {
      const t =
        document.querySelector('[aria-label*="Model" i]')?.textContent ??
        document.body?.innerText?.slice(0, 12_000) ??
        "";
      return /\bopus\b|sonnet\s*4|claude\s*opus/i.test(t);
    }
    if (currentUrl.includes("gemini.google.com")) {
      const t = document.body?.innerText?.slice(0, 12_000) ?? "";
      return /\bultra\b|2\.5\s*pro(?!.*flash)/i.test(t);
    }
  } catch {
    return false;
  }
  return false;
}

export function shouldWarnHeavyModelForLightTask(
  taskKind: EcoTaskKind,
  draftText: string,
  currentUrl: string,
): boolean {
  if (!isLightTask(taskKind) || isHeavyTask(taskKind, draftText)) {
    return false;
  }
  return detectHeavyModelSurface(currentUrl);
}

export function formatKraterIndexSuggestion(model: RecommendedModel): string {
  return `🌿 Krater Index Suggestion: Swap to ${model.name} to save ${model.energySavings} energy.`;
}

export function getRecommendedModel(
  currentUrl: string,
  taskKind: EcoTaskKind,
  draftText: string,
): RecommendedModel | null {
  const heavy = isHeavyTask(taskKind, draftText);
  const light = isLightTask(taskKind) && !heavy;

  if (!light && !heavy) {
    return null;
  }

  const onChat = currentUrl.includes("chatgpt.com");
  const onClaude = currentUrl.includes("claude.ai");
  const onGemini = currentUrl.includes("gemini.google.com");

  if (heavy) {
    const rec: RecommendedModel = {
      name: "Claude 3.5 Haiku",
      siteUrl: URLS.claude,
      energySavings: "~55%",
    };
    if (onClaude) {
      rec.name = "Claude Haiku (in-app)";
      rec.siteUrl = currentUrl.split("#")[0] || URLS.claude;
      rec.energySavings = "~50%";
    }
    return rec;
  }

  const flashRec: RecommendedModel = {
    name: "Gemini 1.5 Flash",
    siteUrl: URLS.gemini,
    energySavings: "~90%",
  };

  if (onGemini) {
    flashRec.name = "Gemini 1.5 Flash (in-app)";
    flashRec.siteUrl = currentUrl.split("#")[0] || URLS.gemini;
    return flashRec;
  }

  if (
    onChat &&
    isInstantReadyTask(taskKind, draftText) &&
    detectThinkingModelChatGPT(currentUrl)
  ) {
    return {
      name: "GPT-4o mini",
      siteUrl: URLS.chatgpt,
      energySavings: "~90%",
    };
  }

  if (onChat) {
    return {
      name: "Gemini 1.5 Flash",
      siteUrl: URLS.gemini,
      energySavings: "~90%",
    };
  }

  return flashRec;
}

/** @deprecated Use getRecommendedModel — kept for gradual migration */
export type ModelRecommendation = RecommendedModel;
export function getModelRecommendation(
  currentUrl: string,
  taskKind: EcoTaskKind,
  draftText: string,
): RecommendedModel | null {
  return getRecommendedModel(currentUrl, taskKind, draftText);
}
