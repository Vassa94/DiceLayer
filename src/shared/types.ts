import type { Locale } from "./i18n";

export type DieType = "d4" | "d6" | "d8" | "d10" | "d12" | "d20" | "d100";

export type RollMode = "normal" | "advantage" | "disadvantage";

export interface DiceTerm {
  die: DieType;
  count: number;
}

export interface RollRequest {
  id: string;
  rollerName: string;
  rollerColor: string;
  source: "dm" | "player";
  dice: DiceTerm[];
  modifier: number;
  mode: RollMode;
  label?: string;
  timestamp: number;
}

export interface DieOutcome {
  die: DieType;
  sides: number;
  value: number;
  dropped?: boolean;
}

export interface RollResult {
  id: string;
  rollerName: string;
  rollerColor: string;
  source: "dm" | "player";
  notation: string;
  dice: DieOutcome[];
  diceTotal: number;
  modifier: number;
  total: number;
  mode: RollMode;
  label?: string;
  isCrit: boolean;
  isFumble: boolean;
  timestamp: number;
}

export interface MonitorInfo {
  index: number;
  name: string;
  width: number;
  height: number;
  x: number;
  y: number;
  scaleFactor: number;
  isPrimary: boolean;
}

export interface PlayerInfo {
  id: string;
  name: string;
  color: string;
  connectedAt: number;
}

export interface LanStatus {
  running: boolean;
  url: string | null;
  ip: string | null;
  port: number;
  playersAllowed: boolean;
  showQrOnTv: boolean;
  players: PlayerInfo[];
}

export interface OverlaySettings {
  visible: boolean;
  monitorIndex: number;
  clickThrough: boolean;
  autoFadeSeconds: number;
  soundEnabled: boolean;
  diceScale: number;
  language: Locale;
}

export type ClientWsMessage =
  | { type: "register"; name: string; color: string }
  | {
      type: "roll";
      dice: DiceTerm[];
      modifier: number;
      mode: RollMode;
      label?: string;
    }
  | { type: "ping" };

export type ServerWsMessage =
  | {
      type: "welcome";
      playerId: string;
      playersAllowed: boolean;
      history: RollResult[];
    }
  | { type: "players_allowed"; allowed: boolean }
  | { type: "roll_queued"; request: RollRequest }
  | { type: "roll_result"; result: RollResult }
  | { type: "error"; code?: "players_paused" | "invalid_dice" | "invalid_message"; message: string }
  | { type: "pong" };
