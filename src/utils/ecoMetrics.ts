/**
 * Sustainability Orchestrator — Ecologits-style energy:
 * E = (TTFT + Throughput × outputTokens) × PUE × hardwareCoeff
 * 1:10 I/O: decoding (throughput × N_out) is 10× as intensive per token as the TTFT / input path.
 * Ecologits API (optional) merged through the same refinement (never raw-only).
 */

import {
  apiCostSavedUsd,
  estimateOutputTokensForPrompt,
  estimateOutputTokensSavedDelta,
  type OptimizationSavingsDelta,
} from "./calculator";

export const PUE_FACTOR = 1.15;
/** Output (generation) path is 10× more energy-intensive than input reading / TTFT path per token. */
export const IO_GENERATION_MULTIPLIER = 10;

/**
 * TTFT term: pre-output compute scales with prompt (context) size (kWh before PUE).
 * Maps “time-to-first-token” energy density per input token.
 */
export const TTFT_KWH_PER_INPUT_TOKEN = 0.0000015;
/**
 * Throughput term: per output token before PUE; tied to TTFT via 1:10 I/O rule.
 * Effectively decoding is IO_GENERATION_MULTIPLIER × (TTFT density) per output token.
 */
export const THROUGHPUT_KWH_PER_OUTPUT_TOKEN =
  TTFT_KWH_PER_INPUT_TOKEN * IO_GENERATION_MULTIPLIER;

export type HardwareGeneration = "blackwell_2026" | "legacy_h100";

export const HARDWARE_COEFFICIENT: Record<HardwareGeneration, number> = {
  blackwell_2026: 0.8,
  legacy_h100: 1.2,
};

const STORAGE_HARDWARE_KEY = "eco_hardware_generation" as const;

export async function getHardwareCoefficient(): Promise<number> {
  try {
    const data = await chrome.storage.local.get(STORAGE_HARDWARE_KEY);
    const gen = data[STORAGE_HARDWARE_KEY] as HardwareGeneration | undefined;
    if (gen === "legacy_h100") {
      return HARDWARE_COEFFICIENT.legacy_h100;
    }
  } catch {
    /* ignore */
  }
  return HARDWARE_COEFFICIENT.blackwell_2026;
}

export function estimateOutputTokens(promptText: string): number {
  return estimateOutputTokensForPrompt(promptText);
}

/**
 * E_pre = TTFT(input) + Throughput × N_out  with 1:10 I/O baked into THROUGHPUT constant.
 * E = E_pre × PUE × hardwareCoeff
 */
export function ttftEnergyKwh(inputTokens: number): number {
  return inputTokens * TTFT_KWH_PER_INPUT_TOKEN;
}

export function throughputEnergyKwh(outputTokens: number): number {
  return outputTokens * THROUGHPUT_KWH_PER_OUTPUT_TOKEN;
}

export function localRefinedEnergyKwh(
  inputTokens: number,
  outputTokens: number,
  hardwareCoeff: number,
): number {
  const prePue =
    ttftEnergyKwh(inputTokens) + throughputEnergyKwh(outputTokens);
  return prePue * PUE_FACTOR * hardwareCoeff;
}

export function carbonGramsFromKwh(
  energyKwh: number,
  gridGPerKWh: number,
): number {
  return energyKwh * gridGPerKWh;
}

export type PromptFootprint = {
  energyKwh: number;
  carbonG: number;
  wh: number;
};

export function footprintFromTokens(
  inputTokens: number,
  promptText: string,
  gridGPerKWh: number,
  hardwareCoeff: number,
): PromptFootprint {
  const outTok = estimateOutputTokens(promptText);
  const energyKwh = localRefinedEnergyKwh(
    inputTokens,
    outTok,
    hardwareCoeff,
  );
  const carbonG = carbonGramsFromKwh(energyKwh, gridGPerKWh);
  return { energyKwh, carbonG, wh: energyKwh * 1000 };
}

/**
 * If Ecologits returns a scalar kWh, still apply PUE + hardware (API may omit DC overhead).
 */
export function refineRawApiEnergyKwh(
  apiKwh: number,
  hardwareCoeff: number,
): number {
  if (!Number.isFinite(apiKwh) || apiKwh < 0) {
    return 0;
  }
  return apiKwh * PUE_FACTOR * hardwareCoeff;
}

type EcologitsLikeJson = {
  energy_kwh?: number;
  energy_wh?: number;
  total_energy_kwh?: number;
  carbon_kg?: number;
  carbon_g?: number;
};

const DEFAULT_ECOLOGITS_PATH =
  "https://api.ecologits.ai/v1/estimate" as const;

export async function fetchEcologitsEstimateJson(body: {
  input_tokens: number;
  output_tokens: number;
  model?: string;
}): Promise<EcologitsLikeJson | null> {
  try {
    const stored = await chrome.storage.local.get([
      "ecologits_api_key",
      "ecologits_base_url",
    ]);
    const apiKey = stored.ecologits_api_key as string | undefined;
    const baseUrl =
      (stored.ecologits_base_url as string | undefined) ||
      DEFAULT_ECOLOGITS_PATH;

    const res = (await chrome.runtime.sendMessage({
      type: "ECO_ECOLOGITS_PROXY",
      url: baseUrl,
      method: "POST" as const,
      headers: {
        "Content-Type": "application/json",
        ...(apiKey ? { Authorization: `Bearer ${apiKey}` } : {}),
      },
      body: JSON.stringify(body),
    })) as
      | { ok: true; status: number; json: unknown }
      | { ok: false; error?: string; status?: number };

    if (!res || !res.ok || !("json" in res)) {
      return null;
    }
    const json = res.json;
    if (!json || typeof json !== "object") {
      return null;
    }
    return json as EcologitsLikeJson;
  } catch {
    return null;
  }
}

function scalarKwhFromEcologitsPayload(j: EcologitsLikeJson): number | null {
  if (typeof j.energy_kwh === "number" && Number.isFinite(j.energy_kwh)) {
    return j.energy_kwh;
  }
  if (typeof j.total_energy_kwh === "number" && Number.isFinite(j.total_energy_kwh)) {
    return j.total_energy_kwh;
  }
  if (typeof j.energy_wh === "number" && Number.isFinite(j.energy_wh)) {
    return j.energy_wh / 1000;
  }
  return null;
}

/**
 * Full footprint for a prompt: tries Ecologits, then blends with local refined model
 * (uses the stricter of API-refined vs local for energy when API returns a scalar).
 */
export async function computePromptFootprint(
  inputTokens: number,
  promptText: string,
  gridGPerKWh: number,
  modelHint?: string,
): Promise<PromptFootprint> {
  const hardwareCoeff = await getHardwareCoefficient();
  const outTok = estimateOutputTokens(promptText);

  const localKwh = localRefinedEnergyKwh(inputTokens, outTok, hardwareCoeff);

  const apiJson = await fetchEcologitsEstimateJson({
    input_tokens: inputTokens,
    output_tokens: outTok,
    model: modelHint,
  });
  const rawApi = apiJson ? scalarKwhFromEcologitsPayload(apiJson) : null;
  const apiRefined =
    rawApi !== null ? refineRawApiEnergyKwh(rawApi, hardwareCoeff) : null;

  const energyKwh =
    apiRefined !== null ? Math.max(localKwh, apiRefined) : localKwh;

  let carbonG = carbonGramsFromKwh(energyKwh, gridGPerKWh);
  if (
    apiJson &&
    typeof apiJson.carbon_g === "number" &&
    Number.isFinite(apiJson.carbon_g)
  ) {
    carbonG = Math.max(carbonG, apiJson.carbon_g * hardwareCoeff);
  } else if (
    apiJson &&
    typeof apiJson.carbon_kg === "number" &&
    Number.isFinite(apiJson.carbon_kg)
  ) {
    carbonG = Math.max(carbonG, apiJson.carbon_kg * 1000 * hardwareCoeff);
  }

  return { energyKwh, carbonG, wh: energyKwh * 1000 };
}

export function estimateOrchestratedWhSaved(
  originalInputTokens: number,
  originalPrompt: string,
  optimizedInputTokens: number,
  optimizedPrompt: string,
  gridGPerKWh: number,
  hardwareCoeff: number,
): number {
  const whBefore = footprintFromTokens(
    originalInputTokens,
    originalPrompt,
    gridGPerKWh,
    hardwareCoeff,
  ).wh;
  const whAfter = footprintFromTokens(
    optimizedInputTokens,
    optimizedPrompt,
    gridGPerKWh,
    hardwareCoeff,
  ).wh;
  return Math.max(0, whBefore - whAfter);
}

export function buildOrchestrationSavingsDelta(
  originalInputTokens: number,
  originalPrompt: string,
  optimizedInputTokens: number,
  optimizedPrompt: string,
  gridGPerKWh: number,
  hardwareCoeff: number,
): OptimizationSavingsDelta {
  const tokensSaved = Math.max(0, originalInputTokens - optimizedInputTokens);
  const outputTokensSaved = estimateOutputTokensSavedDelta(
    originalPrompt,
    optimizedPrompt,
    tokensSaved,
    originalInputTokens,
  );
  const before = footprintFromTokens(
    originalInputTokens,
    originalPrompt,
    gridGPerKWh,
    hardwareCoeff,
  );
  const after = footprintFromTokens(
    optimizedInputTokens,
    optimizedPrompt,
    gridGPerKWh,
    hardwareCoeff,
  );
  return {
    tokensSaved,
    outputTokensSaved,
    energySavedKwh: Math.max(0, before.energyKwh - after.energyKwh),
    carbonSavedGrams: Math.max(0, before.carbonG - after.carbonG),
    moneySavedUsd: apiCostSavedUsd(tokensSaved),
  };
}

/** Uses Ecologits (when configured) + refinement for ledger accuracy on Apply. */
export async function buildOrchestrationSavingsDeltaAsync(
  originalInputTokens: number,
  originalPrompt: string,
  optimizedInputTokens: number,
  optimizedPrompt: string,
  gridGPerKWh: number,
): Promise<OptimizationSavingsDelta> {
  const tokensSaved = Math.max(0, originalInputTokens - optimizedInputTokens);
  const outputTokensSaved = estimateOutputTokensSavedDelta(
    originalPrompt,
    optimizedPrompt,
    tokensSaved,
    originalInputTokens,
  );
  const [before, after] = await Promise.all([
    computePromptFootprint(originalInputTokens, originalPrompt, gridGPerKWh),
    computePromptFootprint(optimizedInputTokens, optimizedPrompt, gridGPerKWh),
  ]);
  return {
    tokensSaved,
    outputTokensSaved,
    energySavedKwh: Math.max(0, before.energyKwh - after.energyKwh),
    carbonSavedGrams: Math.max(0, before.carbonG - after.carbonG),
    moneySavedUsd: apiCostSavedUsd(tokensSaved),
  };
}
