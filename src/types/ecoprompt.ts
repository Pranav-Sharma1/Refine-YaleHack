export type EcoTaskKind =
  | "summarize"
  | "explain"
  | "code"
  | "write"
  | "analyze"
  | "general";

export type AnalyzeResult = {
  optimizedText: string;
  suggestions: string[];
  tokensSaved: number;
  isOptimized: boolean;
  isAlreadyOptimized: boolean;
  taskKind: EcoTaskKind;
  /** For Lava intent packets — persona line if user implied a role. */
  persona: string;
};

export type GridIntensityMessage =
  | { type: "ECO_GET_GRID_INTENSITY" }
  | { type: "ECO_GRID_INTENSITY"; gPerKWh: number };
