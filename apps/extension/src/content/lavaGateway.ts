/**
 * Lava-style cross-site intent transfer: secure packet in chrome.storage.local,
 * unwrap + site-specific DOM injection on arrival.
 */

export const LAVA_PACKET_KEY = "eco_lava_intent_v1" as const;
export const LAVA_PACKET_TS_KEY = "eco_lava_intent_ts_v1" as const;

/** Legacy keys — cleared on consume for one-shot migration. */
export const LEGACY_ECO_PROMPT_KEY = "ecoPrompt_pending" as const;
export const LEGACY_ECO_PROMPT_TS_KEY = "ecoPrompt_pending_timestamp" as const;

export type LavaTargetSite = "chatgpt" | "gemini" | "claude" | "perplexity";

export type LavaIntentPacketV1 = {
  v: 1;
  ts: number;
  prompt: string;
  persona: string;
  targetModel: string;
  targetSite: LavaTargetSite;
  siteUrl: string;
  sourceHost: string;
  /** LaVague-style: after inject, auto-click send where supported. */
  lavaAutoSubmit?: boolean;
};

export type FreshPending = { text: string; ageMs: number };

const DEFAULT_MAX_AGE_MS = 45_000;

function hostLabel(): string {
  try {
    return window.location.hostname || "unknown";
  } catch {
    return "unknown";
  }
}

export function inferTargetSiteFromUrl(targetUrl: string): LavaTargetSite {
  const u = targetUrl.toLowerCase();
  if (u.includes("gemini.google")) return "gemini";
  if (u.includes("claude.ai")) return "claude";
  if (u.includes("perplexity.ai")) return "perplexity";
  return "chatgpt";
}

export async function saveIntentAndNavigate(
  packet: Omit<LavaIntentPacketV1, "v" | "ts" | "sourceHost">,
): Promise<void> {
  const full: LavaIntentPacketV1 = {
    v: 1,
    ts: Date.now(),
    sourceHost: hostLabel(),
    ...packet,
  };
  await chrome.storage.local.set({
    [LAVA_PACKET_KEY]: full,
    [LAVA_PACKET_TS_KEY]: full.ts,
  });
  window.location.href = packet.siteUrl;
}

/** Back-compat: plain text + URL → minimal intent packet. */
export async function saveAndRedirect(
  text: string,
  targetUrl: string,
): Promise<void> {
  await saveIntentAndNavigate({
    prompt: text,
    persona: "EcoPrompt traveler",
    targetModel: "Recommended",
    targetSite: inferTargetSiteFromUrl(targetUrl),
    siteUrl: targetUrl,
  });
}

export async function getFreshIntentPacket(
  maxAgeMs: number = DEFAULT_MAX_AGE_MS,
): Promise<LavaIntentPacketV1 | null> {
  const data = await chrome.storage.local.get([
    LAVA_PACKET_KEY,
    LAVA_PACKET_TS_KEY,
  ]);
  const packet = data[LAVA_PACKET_KEY] as LavaIntentPacketV1 | undefined;
  const ts = data[LAVA_PACKET_TS_KEY] as number | undefined;
  if (!packet || packet.v !== 1 || typeof ts !== "number") {
    return null;
  }
  const ageMs = Date.now() - ts;
  if (ageMs < 0 || ageMs > maxAgeMs) {
    await clearIntentPacket();
    return null;
  }
  return packet;
}

/** One-shot read for content attach: Lava packet (with auto-submit flag) or legacy text-only. */
export async function pullTeleportPayload(
  maxAgeMs: number = DEFAULT_MAX_AGE_MS,
): Promise<{ prompt: string; autoSubmit: boolean } | null> {
  const lava = await getFreshIntentPacket(maxAgeMs);
  if (lava) {
    return {
      prompt: lava.prompt,
      autoSubmit: lava.lavaAutoSubmit === true,
    };
  }
  const legacy = await chrome.storage.local.get([
    LEGACY_ECO_PROMPT_KEY,
    LEGACY_ECO_PROMPT_TS_KEY,
  ]);
  const text = legacy[LEGACY_ECO_PROMPT_KEY] as string | undefined;
  const ts = legacy[LEGACY_ECO_PROMPT_TS_KEY] as number | undefined;
  if (typeof text !== "string" || text.length === 0 || typeof ts !== "number") {
    return null;
  }
  const ageMs = Date.now() - ts;
  if (ageMs < 0 || ageMs > maxAgeMs) {
    await chrome.storage.local.remove([
      LEGACY_ECO_PROMPT_KEY,
      LEGACY_ECO_PROMPT_TS_KEY,
    ]);
    return null;
  }
  return { prompt: text, autoSubmit: false };
}

export async function getFreshPendingPrompt(
  maxAgeMs: number = DEFAULT_MAX_AGE_MS,
): Promise<FreshPending | null> {
  const lava = await getFreshIntentPacket(maxAgeMs);
  if (lava) {
    return { text: lava.prompt, ageMs: Date.now() - lava.ts };
  }
  const legacy = await chrome.storage.local.get([
    LEGACY_ECO_PROMPT_KEY,
    LEGACY_ECO_PROMPT_TS_KEY,
  ]);
  const text = legacy[LEGACY_ECO_PROMPT_KEY] as string | undefined;
  const ts = legacy[LEGACY_ECO_PROMPT_TS_KEY] as number | undefined;
  if (typeof text !== "string" || text.length === 0 || typeof ts !== "number") {
    return null;
  }
  const ageMs = Date.now() - ts;
  if (ageMs < 0 || ageMs > maxAgeMs) {
    await chrome.storage.local.remove([
      LEGACY_ECO_PROMPT_KEY,
      LEGACY_ECO_PROMPT_TS_KEY,
    ]);
    return null;
  }
  return { text, ageMs };
}

export async function clearIntentPacket(): Promise<void> {
  await chrome.storage.local.remove([
    LAVA_PACKET_KEY,
    LAVA_PACKET_TS_KEY,
    LEGACY_ECO_PROMPT_KEY,
    LEGACY_ECO_PROMPT_TS_KEY,
  ]);
}

export async function getPendingPrompt(): Promise<string | null> {
  const fresh = await getFreshPendingPrompt(DEFAULT_MAX_AGE_MS);
  return fresh?.text ?? null;
}

export type SiteKind = LavaTargetSite | "other";

export function detectSiteKind(href: string = window.location.href): SiteKind {
  const h = href.toLowerCase();
  if (h.includes("chatgpt.com")) return "chatgpt";
  if (h.includes("gemini.google.com")) return "gemini";
  if (h.includes("claude.ai")) return "claude";
  if (h.includes("perplexity.ai")) return "perplexity";
  return "other";
}

const CHATGPT_SELECTORS = [
  'textarea[id="prompt-textarea"]',
  'div[id="prompt-textarea"]',
  'div[contenteditable="true"][role="textbox"]',
  '[data-placeholder*="message"]',
  '[aria-label="Message ChatGPT"]',
  'div.ProseMirror[contenteditable="true"]',
  'div.ProseMirror',
  'textarea[placeholder*="Prompt"]',
  'textarea[placeholder*="message"]',
] as const;

const GEMINI_SELECTORS = [
  'div[contenteditable="true"][aria-label*="Enter a prompt" i]',
  'div[contenteditable="true"][aria-label*="prompt" i]',
  'rich-textarea div[contenteditable="true"]',
  'div.ql-editor[contenteditable="true"]',
] as const;

const CLAUDE_SELECTORS = [
  'div[contenteditable="true"][data-placeholder]',
  'div.ProseMirror[contenteditable="true"]',
  'fieldset div[contenteditable="true"]',
] as const;

const PERPLEXITY_SELECTORS = [
  'textarea[placeholder*="Ask" i]',
  'textarea[aria-label*="Ask" i]',
  'div[contenteditable="true"][data-testid*="editor" i]',
] as const;

function firstConnectedInRoot(
  root: Document | ShadowRoot,
  selectors: readonly string[],
): HTMLElement | null {
  for (const sel of selectors) {
    try {
      const el = root.querySelector(sel);
      if (el instanceof HTMLElement && el.isConnected) {
        return el;
      }
    } catch {
      /* invalid selector on some DOMs */
    }
  }
  return null;
}

/**
 * BFS open shadow roots — finds agentic / 2026 ChatGPT shells that host the composer inside shadow DOM.
 */
export function firstConnectedDeep(
  selectors: readonly string[],
): HTMLElement | null {
  const queue: Array<Document | ShadowRoot> = [document];
  const seen = new WeakSet<ShadowRoot>();

  for (let i = 0; i < queue.length; i++) {
    const root = queue[i];
    const hit = firstConnectedInRoot(root, selectors);
    if (hit) {
      return hit;
    }
    try {
      const nodes = root.querySelectorAll("*");
      for (const node of nodes) {
        const sr = node.shadowRoot;
        if (sr && !seen.has(sr)) {
          seen.add(sr);
          queue.push(sr);
        }
      }
    } catch {
      /* cross-origin shadow, etc. */
    }
  }
  return null;
}

function firstConnected(
  selectors: readonly string[],
): HTMLElement | null {
  return firstConnectedDeep(selectors);
}

export function findPromptTargetForSite(
  site: SiteKind,
): HTMLElement | null {
  switch (site) {
    case "chatgpt":
      return firstConnected(CHATGPT_SELECTORS);
    case "gemini":
      return firstConnected(GEMINI_SELECTORS);
    case "claude":
      return firstConnected(CLAUDE_SELECTORS);
    case "perplexity":
      return firstConnected(PERPLEXITY_SELECTORS);
    default:
      return (
        firstConnected(CHATGPT_SELECTORS) ??
        firstConnected(GEMINI_SELECTORS) ??
        firstConnected(CLAUDE_SELECTORS)
      );
  }
}

export function findPromptTarget(): HTMLElement | null {
  return findPromptTargetForSite(detectSiteKind());
}

export function injectIntoPromptTarget(el: HTMLElement, newText: string): void {
  try {
    if (el instanceof HTMLTextAreaElement) {
      const nativeInputValueSetter = Object.getOwnPropertyDescriptor(
        window.HTMLTextAreaElement.prototype,
        "value",
      )?.set;
      nativeInputValueSetter?.call(el, newText);
      el.dispatchEvent(new Event("input", { bubbles: true, composed: true }));
    } else {
      el.focus();
      const isProseMirror =
        el.classList.contains("ProseMirror") ||
        el.getAttribute("data-testid") === "composer-input" ||
        el.closest('[class*="composer"]') !== null;

      if (
        isProseMirror ||
        el.getAttribute("contenteditable") === "true" ||
        el.isContentEditable
      ) {
        const selection = window.getSelection();
        const range = document.createRange();
        range.selectNodeContents(el);
        range.deleteContents();
        const textNode = document.createTextNode(newText);
        range.insertNode(textNode);
        range.setStartAfter(textNode);
        range.collapse(true);
        selection?.removeAllRanges();
        selection?.addRange(range);
      } else {
        el.textContent = newText;
      }

      el.dispatchEvent(
        new InputEvent("input", {
          bubbles: true,
          composed: true,
          inputType: "insertReplacementText",
          data: newText,
        }),
      );
    }
    console.info("🌿 EcoPrompt Lava: prompt injected");
  } catch (e) {
    console.error("[EcoPrompt] Lava injectIntoPromptTarget failed:", e);
  }
}

export function trySubmitAfterInject(anchor: HTMLElement): void {
  const site = detectSiteKind();
  try {
    if (site === "chatgpt") {
      const root = anchor.closest("form") ?? document;
      const sendBtn =
        root.querySelector<HTMLElement>('[data-testid="send-button"]') ??
        root.querySelector<HTMLElement>('button[data-testid*="send" i]') ??
        root.querySelector<HTMLElement>('button[aria-label="Send prompt"]') ??
        root.querySelector<HTMLElement>('button[aria-label="Message ChatGPT"]') ??
        root.querySelector<HTMLElement>('button[aria-label*="Send" i]') ??
        firstConnectedDeep([
          '[data-testid="send-button"]',
          'button[aria-label="Message ChatGPT"]',
          'button[aria-label*="Send" i]',
        ] as const);
      if (sendBtn && !sendBtn.hasAttribute("disabled")) {
        sendBtn.click();
        return;
      }
    }
    if (site === "gemini") {
      const sendBtn =
        document.querySelector<HTMLElement>('button[aria-label*="Send" i]') ??
        document.querySelector<HTMLElement>("button.send-button") ??
        document.querySelector<HTMLElement>('mat-icon[data-mat-icon-name="send"]')?.closest("button");
      if (sendBtn && !sendBtn.hasAttribute("disabled")) {
        sendBtn.click();
        return;
      }
    }
    if (site === "claude") {
      const sendBtn =
        document.querySelector<HTMLElement>('button[aria-label*="Send" i]') ??
        document.querySelector<HTMLElement>('button[data-testid="send-button"]');
      if (sendBtn && !sendBtn.hasAttribute("disabled")) {
        sendBtn.click();
        return;
      }
    }
    if (site === "perplexity") {
      const sendBtn =
        document.querySelector<HTMLElement>('button[aria-label*="Submit" i]') ??
        document.querySelector<HTMLElement>('button[type="submit"]');
      sendBtn?.click();
    }
    anchor.dispatchEvent(
      new KeyboardEvent("keydown", {
        key: "Enter",
        code: "Enter",
        bubbles: true,
        cancelable: true,
      }),
    );
  } catch (e) {
    console.warn("[EcoPrompt] trySubmitAfterInject:", e);
  }
  try {
    anchor.focus();
  } catch {
    /* ignore */
  }
}
