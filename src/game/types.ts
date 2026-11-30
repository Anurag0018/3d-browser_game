export type Quality = "low" | "medium" | "high";
export type TimeOfDay = "night" | "dusk" | "dawn" | "storm";
export type WeatherMode = "auto" | "clear" | "rain" | "storm" | "fog";
export type CameraMode = "chase" | "hood";
export type GamePhase = "loading" | "menu" | "playing" | "paused" | "gameover";

export interface GameSettings {
  quality: Quality;
  timeOfDay: TimeOfDay;
  weather: WeatherMode;
  camera: CameraMode;
  master: number;
  music: number;
  sfx: number;
  shake: boolean;
  touchSteer: boolean;
}

export const DEFAULT_SETTINGS: GameSettings = {
  quality: "high",
  timeOfDay: "night",
  weather: "auto",
  camera: "chase",
  master: 0.8,
  music: 0.5,
  sfx: 0.85,
  shake: true,
  touchSteer: true,
};

export interface HudState {
  score: number;
  distance: number;
  speed: number;
  topSpeed: number;
  timeLeft: number;
  integrity: number;
  boost: number;
  parcels: number;
  gates: number;
  combo: number;
  multiplier: number;
  nextGate: number;
  weather: string;
  weatherIntensity: number;
  clock: string;
  nearMisses: number;
  boosting: boolean;
}

export interface RunResult {
  score: number;
  distance: number;
  parcels: number;
  gates: number;
  topSpeed: number;
  nearMisses: number;
  reason: "time" | "wreck";
  date: string;
}

export interface HighScore extends RunResult {
  id: string;
  callsign: string;
  rank?: number;
}

export type GameEvent =
  | { kind: "toast"; label: string; sub?: string; tone?: "mint" | "amber" | "coral" | "cyan" }
  | { kind: "damage"; amount: number }
  | { kind: "pulse"; tone: "mint" | "amber" | "coral" };

export interface EngineCallbacks {
  onProgress?: (pct: number, note: string) => void;
  onReady?: () => void;
  onHud?: (s: HudState) => void;
  onEvent?: (e: GameEvent) => void;
  onGameOver?: (r: RunResult) => void;
  onPhase?: (p: "menu" | "playing" | "paused" | "gameover") => void;
  onLightning?: () => void;
}

export const emptyHud = (): HudState => ({
  score: 0,
  distance: 0,
  speed: 0,
  topSpeed: 0,
  timeLeft: 75,
  integrity: 100,
  boost: 55,
  parcels: 0,
  gates: 0,
  combo: 0,
  multiplier: 1,
  nextGate: 320,
  weather: "RAIN",
  weatherIntensity: 1,
  clock: "23:48",
  nearMisses: 0,
  boosting: false,
});

export const HIGH_SCORES_KEY = "nightshift.scores.v1";
export const SETTINGS_KEY = "nightshift.settings.v1";
export const CALLSIGN_KEY = "nightshift.callsign.v1";

export function loadHighScores(): HighScore[] {
  try {
    const raw = localStorage.getItem(HIGH_SCORES_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter((r) => r && typeof r.score === "number")
      .sort((a, b) => b.score - a.score)
      .slice(0, 8);
  } catch {
    return [];
  }
}

export function saveHighScore(result: RunResult, callsign: string): HighScore[] {
  const list = loadHighScores();
  const entry: HighScore = {
    ...result,
    callsign,
    id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
  };
  const next = [...list, entry].sort((a, b) => b.score - a.score).slice(0, 8);
  try {
    localStorage.setItem(HIGH_SCORES_KEY, JSON.stringify(next));
  } catch {
    /* storage full / blocked */
  }
  return next;
}

export function loadSettings(): GameSettings {
  try {
    const raw = localStorage.getItem(SETTINGS_KEY);
    if (!raw) return { ...DEFAULT_SETTINGS };
    return { ...DEFAULT_SETTINGS, ...JSON.parse(raw) };
  } catch {
    return { ...DEFAULT_SETTINGS };
  }
}

export function saveSettings(s: GameSettings) {
  try {
    localStorage.setItem(SETTINGS_KEY, JSON.stringify(s));
  } catch {
    /* ignore */
  }
}

export function loadCallsign(): string {
  try {
    return localStorage.getItem(CALLSIGN_KEY) || "NOMAD-07";
  } catch {
    return "NOMAD-07";
  }
}

export function saveCallsign(v: string) {
  try {
    localStorage.setItem(CALLSIGN_KEY, v);
  } catch {
    /* ignore */
  }
}

export function fmt(n: number, digits = 0) {
  return n.toLocaleString("en-US", { maximumFractionDigits: digits, minimumFractionDigits: digits });
}
