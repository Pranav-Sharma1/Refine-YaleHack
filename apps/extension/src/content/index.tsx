import { createRoot, type Root } from "react-dom/client";
import { StrictMode } from "react";
import "../styles/tailwind.css";
import { analyzePrompt, countPromptTokens } from "@shared/engine/analyzer";
import {
  getRecommendedModel,
  shouldWarnHeavyModelForLightTask,
} from "@shared/engine/modelRouter";
import { EcoPromptWidget } from "./Widget";
import {
  findPromptTarget,
  injectIntoPromptTarget,
  saveIntentAndNavigate,
  inferTargetSiteFromUrl,
  trySubmitAfterInject,
  pullTeleportPayload,
} from "./lavaGateway";
import {
  getFreshPendingPrompt,
  clearPendingPrompt,
} from "./redirector";
import { DEFAULT_GRID_G_PER_KWH } from "@shared/utils/calculator";
import {
  buildOrchestrationSavingsDeltaAsync,
  estimateOrchestratedWhSaved,
  getHardwareCoefficient,
} from "@shared/utils/ecoMetrics";
import { incrementEcoAggregateTotals } from "@shared/utils/storage";
import type { AnalyzeResult } from "@shared/types/ecoprompt";

console.log(
  "🌿 EcoPrompt: Injected at " + new Date().toLocaleTimeString(),
);

const DEBOUNCE_MS = 500;
const MIN_ORIGINAL_TOKENS_FOR_WIDGET = 20;
const MIN_RELATIVE_TOKEN_SAVINGS = 0.15;

let widgetHost: HTMLDivElement | null = null;
let reactRoot: Root | null = null;
let dismissedSignature: string | null = null;
let suppressWidgetUntilMs = 0;
let suppressedOptimizedSnapshot: string | null = null;
let activePromptAnchor: HTMLElement | null = null;
let unbindActivePrompt: (() => void) | null = null;

let cachedHardwareCoeff = 0.8;
let cachedGridGPerKWh = DEFAULT_GRID_G_PER_KWH;

void getHardwareCoefficient().then((c) => {
  cachedHardwareCoeff = c;
});
window.setInterval(() => {
  void getHardwareCoefficient().then((c) => {
    cachedHardwareCoeff = c;
  });
}, 60_000);

async function refreshGridCache(): Promise<void> {
  try {
    const v = await chrome.runtime.sendMessage({
      type: "ECO_GET_GRID_INTENSITY",
    });
    if (typeof v === "number" && Number.isFinite(v)) {
      cachedGridGPerKWh = v;
    }
  } catch {
    cachedGridGPerKWh = DEFAULT_GRID_G_PER_KWH;
  }
}
void refreshGridCache();
window.setInterval(() => {
  void refreshGridCache();
}, 60_000);

function destroyWidget() {
  reactRoot?.unmount();
  reactRoot = null;
  widgetHost?.remove();
  widgetHost = null;
}

function resetEmptyInputState() {
  destroyWidget();
  dismissedSignature = null;
  suppressWidgetUntilMs = 0;
  suppressedOptimizedSnapshot = null;
}

function positionWidgetHost(anchor: HTMLElement) {
  if (!widgetHost) {
    return;
  }
  const rect = anchor.getBoundingClientRect();
  const gap = 8;
  widgetHost.style.position = "fixed";
  widgetHost.style.left = `${Math.max(8, rect.left)}px`;
  widgetHost.style.width = `${Math.min(rect.width, window.innerWidth - 16)}px`;
  widgetHost.style.bottom = `${window.innerHeight - rect.top + gap}px`;
  widgetHost.style.zIndex = "2147483647";
}

function analysisSignature(value: string, result: AnalyzeResult): string {
  return `${value}\n${result.optimizedText}\n${result.tokensSaved}\n${result.taskKind}\n${result.suggestions.join("|")}`;
}

function shouldShowWidget(
  result: AnalyzeResult,
  originalTokenCount: number,
): boolean {
  if (result.isAlreadyOptimized || result.isOptimized) {
    return true;
  }
  if (originalTokenCount < MIN_ORIGINAL_TOKENS_FOR_WIDGET) {
    return false;
  }
  const denom = Math.max(originalTokenCount, 1);
  return result.tokensSaved / denom > MIN_RELATIVE_TOKEN_SAVINGS;
}

function renderWidget(
  anchor: HTMLElement,
  draftValue: string,
  result: AnalyzeResult,
) {
  const origTok = countPromptTokens(draftValue);
  const optTok = countPromptTokens(result.optimizedText);
  const whSaved = estimateOrchestratedWhSaved(
    origTok,
    draftValue,
    optTok,
    result.optimizedText,
    cachedGridGPerKWh,
    cachedHardwareCoeff,
  );

  const recommendedModel = getRecommendedModel(
    window.location.href,
    result.taskKind,
    draftValue,
  );

  const showHighEnergyWarning = shouldWarnHeavyModelForLightTask(
    result.taskKind,
    draftValue,
    window.location.href,
  );

  if (!widgetHost) {
    widgetHost = document.createElement("div");
    widgetHost.id = "ecoprompt-widget-host";
    widgetHost.className = "eco-pointer-events-none";
    document.documentElement.appendChild(widgetHost);
    reactRoot = createRoot(widgetHost);
  }

  widgetHost.style.zIndex = "2147483647";
  positionWidgetHost(anchor);

  reactRoot?.render(
    <StrictMode>
      <div className="eco-pointer-events-auto">
        <EcoPromptWidget
          key={analysisSignature(draftValue, result)}
          tokensSaved={result.tokensSaved}
          whSaved={whSaved}
          suggestions={result.suggestions}
          recommendedModel={recommendedModel}
          isAlreadyOptimized={result.isAlreadyOptimized}
          showHighEnergyWarning={showHighEnergyWarning}
          onApply={async () => {
            try {
              const draft = getPromptDraft(anchor);
              const origNow = countPromptTokens(draft);
              const optNow = countPromptTokens(result.optimizedText);

              suppressedOptimizedSnapshot = result.optimizedText.trim();
              suppressWidgetUntilMs = Date.now() + 2000;

              injectIntoPromptTarget(anchor, result.optimizedText);

              await refreshGridCache();
              const delta = await buildOrchestrationSavingsDeltaAsync(
                origNow,
                draft,
                optNow,
                result.optimizedText,
                cachedGridGPerKWh,
              );

              await incrementEcoAggregateTotals(delta);
              destroyWidget();
            } catch (err) {
              console.error("[EcoPrompt] Apply failed:", err);
            }
          }}
          onEcoSwap={async () => {
            if (!recommendedModel) {
              return;
            }
            await saveIntentAndNavigate({
              prompt: result.optimizedText,
              persona: result.persona,
              targetModel: recommendedModel.name,
              targetSite: inferTargetSiteFromUrl(recommendedModel.siteUrl),
              siteUrl: recommendedModel.siteUrl,
              lavaAutoSubmit: true,
            });
          }}
          onDismiss={() => {
            dismissedSignature = analysisSignature(draftValue, result);
            destroyWidget();
          }}
        />
      </div>
    </StrictMode>,
  );
}

function getPromptDraft(el: HTMLElement): string {
  try {
    if (el instanceof HTMLTextAreaElement) {
      return el.value;
    }
    return (el.innerText || el.textContent || "").trim();
  } catch (e) {
    console.error("[EcoPrompt] Error reading prompt draft:", e);
    return "";
  }
}

function isPromptElement(el: Element | null): el is HTMLElement {
  if (!el || !(el instanceof HTMLElement) || !el.isConnected) {
    return false;
  }
  const isChatGPT = el.id === "prompt-textarea";
  const isProseMirror = el.classList.contains("ProseMirror");
  const isMessageShell =
    el.matches?.('[aria-label="Message ChatGPT"]') ||
    (el.getAttribute("data-placeholder")?.toLowerCase().includes("message") ??
      false);
  const isLikelyTextbox =
    el.tagName === "TEXTAREA" ||
    el.getAttribute("contenteditable") === "true" ||
    el.getAttribute("role") === "textbox" ||
    isProseMirror ||
    isMessageShell;
  return isChatGPT || isLikelyTextbox;
}

function attachToPrompt(anchor: HTMLElement) {
  if (
    activePromptAnchor &&
    activePromptAnchor !== anchor &&
    unbindActivePrompt
  ) {
    unbindActivePrompt();
    unbindActivePrompt = null;
    if (activePromptAnchor.isConnected) {
      delete activePromptAnchor.dataset.ecopromptBound;
    }
  }

  if (
    anchor.dataset.ecopromptBound === "1" &&
    anchor.isConnected &&
    activePromptAnchor === anchor
  ) {
    return;
  }

  if (anchor.dataset.ecopromptBound === "1" && anchor !== activePromptAnchor) {
    delete anchor.dataset.ecopromptBound;
  }

  anchor.dataset.ecopromptBound = "1";
  activePromptAnchor = anchor;

  void (async () => {
    const teleport = await pullTeleportPayload(45_000);
    if (!teleport || !anchor.isConnected) {
      return;
    }
    injectIntoPromptTarget(anchor, teleport.prompt);
    await clearPendingPrompt();
    if (teleport.autoSubmit) {
      window.setTimeout(() => trySubmitAfterInject(anchor), 200);
    }
  })();

  let debounceTimer: ReturnType<typeof setTimeout> | undefined;

  const runAnalysis = (raw: string) => {
    if (!anchor.isConnected) {
      destroyWidget();
      return;
    }

    const trimmed = raw.trim();
    if (!trimmed) {
      resetEmptyInputState();
      return;
    }

    if (
      suppressedOptimizedSnapshot !== null &&
      Date.now() < suppressWidgetUntilMs &&
      trimmed === suppressedOptimizedSnapshot
    ) {
      return;
    }

    if (
      suppressedOptimizedSnapshot !== null &&
      trimmed !== suppressedOptimizedSnapshot
    ) {
      suppressWidgetUntilMs = 0;
      suppressedOptimizedSnapshot = null;
    }

    const result = analyzePrompt(raw);
    const sig = analysisSignature(raw, result);
    const originalTok = countPromptTokens(raw);

    if (!shouldShowWidget(result, originalTok)) {
      destroyWidget();
      return;
    }

    if (dismissedSignature === sig) {
      return;
    }

    renderWidget(anchor, raw, result);
  };

  const scheduleAnalysis = () => {
    const v = getPromptDraft(anchor);
    if (!v.trim()) {
      resetEmptyInputState();
      return;
    }
    window.clearTimeout(debounceTimer);
    debounceTimer = window.setTimeout(() => {
      runAnalysis(getPromptDraft(anchor));
    }, DEBOUNCE_MS);
  };

  const hubEvents: (keyof HTMLElementEventMap)[] = [
    "input",
    "paste",
    "change",
    "compositionend",
    "keyup",
    "drop",
  ];

  const onHub = () => {
    scheduleAnalysis();
  };

  for (const ev of hubEvents) {
    anchor.addEventListener(ev, onHub);
  }

  unbindActivePrompt = () => {
    for (const ev of hubEvents) {
      anchor.removeEventListener(ev, onHub);
    }
    unbindActivePrompt = null;
  };

  scheduleAnalysis();
}

function tryBindPrompt(): boolean {
  const el = findPromptTarget();
  if (!el || !isPromptElement(el)) {
    return false;
  }
  attachToPrompt(el);
  return true;
}

function heartbeat() {
  const el = findPromptTarget();

  if (
    activePromptAnchor &&
    (!activePromptAnchor.isConnected ||
      activePromptAnchor.dataset.ecopromptBound !== "1")
  ) {
    if (unbindActivePrompt) {
      unbindActivePrompt();
      unbindActivePrompt = null;
    }
    activePromptAnchor = null;
  }

  if (el && isPromptElement(el)) {
    if (
      !activePromptAnchor ||
      !activePromptAnchor.isConnected ||
      activePromptAnchor !== el
    ) {
      attachToPrompt(el);
    }
  } else if (activePromptAnchor && !activePromptAnchor.isConnected) {
    if (unbindActivePrompt) {
      unbindActivePrompt();
      unbindActivePrompt = null;
    }
    activePromptAnchor = null;
  }

  if (widgetHost && activePromptAnchor?.isConnected) {
    positionWidgetHost(activePromptAnchor);
  }
}

const observer = new MutationObserver(() => {
  void tryBindPrompt();
});

observer.observe(document.documentElement, {
  childList: true,
  subtree: true,
});

window.setInterval(heartbeat, 800);

void tryBindPrompt();
