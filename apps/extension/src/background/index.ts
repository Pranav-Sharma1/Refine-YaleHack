import { ECO_GRID_INTENSITY_KEY } from "@shared/utils/storage";

const DEFAULT_US_GRID_G_PER_KWH = 400;
const CARBON_INTENSITY_URL =
  "https://api.carbonintensity.org.uk/intensity";

type BgMessage =
  | { type: "ECO_GET_GRID_INTENSITY" }
  | {
      type: "ECO_ECOLOGITS_PROXY";
      url: string;
      method: "POST";
      headers: Record<string, string>;
      body: string;
    }
  | { action: "NAVIGATE_TAB"; url: string };

async function readStoredIntensity(): Promise<number> {
  const data = await chrome.storage.local.get(ECO_GRID_INTENSITY_KEY);
  const v = data[ECO_GRID_INTENSITY_KEY];
  return typeof v === "number" && Number.isFinite(v)
    ? v
    : DEFAULT_US_GRID_G_PER_KWH;
}

async function persistIntensity(gPerKWh: number): Promise<void> {
  await chrome.storage.local.set({ [ECO_GRID_INTENSITY_KEY]: gPerKWh });
}

export async function fetchLatestGridIntensityGPerKWh(): Promise<number> {
  try {
    const res = await fetch(CARBON_INTENSITY_URL);
    if (!res.ok) {
      return DEFAULT_US_GRID_G_PER_KWH;
    }
    const body = (await res.json()) as {
      data?: Array<{ intensity?: { actual?: number; forecast?: number } }>;
    };
    const first = body.data?.[0]?.intensity;
    const value = first?.actual ?? first?.forecast;
    if (typeof value === "number" && Number.isFinite(value)) {
      return value;
    }
  } catch {
    /* fall through to default */
  }
  return DEFAULT_US_GRID_G_PER_KWH;
}

async function refreshIntensity(): Promise<void> {
  const next = await fetchLatestGridIntensityGPerKWh();
  await persistIntensity(next);
}

chrome.runtime.onInstalled.addListener(() => {
  void persistIntensity(DEFAULT_US_GRID_G_PER_KWH).catch(() => {});
  void refreshIntensity().catch(() => {});
});

chrome.runtime.onStartup.addListener(() => {
  void refreshIntensity().catch(() => {});
});

try {
  chrome.alarms.create("ecoGridIntensity", { periodInMinutes: 60 });
} catch {
  /* ignore if alarms API unavailable */
}

chrome.alarms.onAlarm.addListener((alarm) => {
  if (alarm.name === "ecoGridIntensity") {
    void refreshIntensity().catch(() => {});
  }
});

chrome.runtime.onMessage.addListener(
  (message: BgMessage, _sender, sendResponse) => {
    if ("action" in message && message.action === "NAVIGATE_TAB") {
      void chrome.tabs.update({ url: message.url });
      return true;
    }
    if ("type" in message && message.type === "ECO_GET_GRID_INTENSITY") {
      void readStoredIntensity()
        .then(sendResponse)
        .catch(() => {
          sendResponse(DEFAULT_US_GRID_G_PER_KWH);
        });
      return true;
    }
    if ("type" in message && message.type === "ECO_ECOLOGITS_PROXY") {
      void (async () => {
        try {
          const res = await fetch(message.url, {
            method: message.method,
            headers: message.headers,
            body: message.body,
          });
          const text = await res.text();
          let json: unknown;
          try {
            json = JSON.parse(text) as unknown;
          } catch {
            json = { raw: text };
          }
          sendResponse({ ok: res.ok, status: res.status, json });
        } catch (e) {
          sendResponse({
            ok: false,
            error: e instanceof Error ? e.message : "fetch failed",
          });
        }
      })();
      return true;
    }
    return false;
  },
);

void refreshIntensity().catch(() => {});

