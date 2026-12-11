import { useEffect, useRef, useState } from "react";
import DiceBox, { type DiceBoxDieResult } from "@3d-dice/dice-box";
import { invoke } from "@tauri-apps/api/core";
import { listen } from "@tauri-apps/api/event";
import QRCode from "qrcode";
import { Sparkles, Skull, Smartphone, Crown } from "lucide-react";
import type {
  DieOutcome,
  DieType,
  LanStatus,
  OverlaySettings,
  RollRequest,
  RollResult,
} from "../shared/types";
import {
  buildDiceBoxNotations,
  computeRollResult,
  dieSides,
  formatModifier,
} from "../shared/diceNotation";
import {
  getInitialLocale,
  normalizeLocale,
  TRANSLATIONS,
  type Locale,
} from "../shared/i18n";
import {
  playCritSound,
  playFumbleSound,
  playResultPop,
  playRollSound,
  preloadRollSounds,
} from "../shared/sound";

interface QrPayload {
  show: boolean;
  url: string | null;
}

function normalizeDieType(raw: DiceBoxDieResult): DieType {
  const str = String(raw.dieType || raw.sides || "d20").toLowerCase();
  if (str === "100" || str === "d100") return "d100";
  if (str === "20" || str === "d20") return "d20";
  if (str === "12" || str === "d12") return "d12";
  if (str === "10" || str === "d10") return "d10";
  if (str === "8" || str === "d8") return "d8";
  if (str === "6" || str === "d6") return "d6";
  if (str === "4" || str === "d4") return "d4";
  return "d20";
}

export function OverlayApp() {
  const diceBoxRef = useRef<DiceBox | null>(null);
  const initStartedRef = useRef(false);
  const readyRef = useRef(false);

  const queueRef = useRef<RollRequest[]>([]);
  const seenRollIdsRef = useRef<Set<string>>(new Set());
  const processingRef = useRef(false);
  const fadeTimerRef = useRef<number | null>(null);
  const clearTimerRef = useRef<number | null>(null);

  const initialLocale = getInitialLocale();
  const [locale, setLocale] = useState<Locale>(initialLocale);
  const t = TRANSLATIONS[locale];

  const settingsRef = useRef<OverlaySettings>({
    visible: true,
    monitorIndex: 0,
    clickThrough: true,
    autoFadeSeconds: 6,
    soundEnabled: true,
    diceScale: 6,
    language: initialLocale,
  });

  const [activeRoller, setActiveRoller] = useState<{
    name: string;
    color: string;
    label?: string;
    source: "dm" | "player";
  } | null>(null);
  const [result, setResult] = useState<RollResult | null>(null);
  const [fading, setFading] = useState(false);
  const [canvasVisible, setCanvasVisible] = useState(true);
  const [qrState, setQrState] = useState<{
    show: boolean;
    url: string | null;
    dataUrl: string | null;
  }>({ show: false, url: null, dataUrl: null });

  const clearTimers = () => {
    if (fadeTimerRef.current !== null) {
      window.clearTimeout(fadeTimerRef.current);
      fadeTimerRef.current = null;
    }
    if (clearTimerRef.current !== null) {
      window.clearTimeout(clearTimerRef.current);
      clearTimerRef.current = null;
    }
  };

  const clearBoardNow = () => {
    clearTimers();
    setResult(null);
    setActiveRoller(null);
    setFading(false);
    diceBoxRef.current?.clear();
  };

  const scheduleAutoFade = () => {
    clearTimers();
    const fadeSeconds = Math.max(2, settingsRef.current.autoFadeSeconds);
    fadeTimerRef.current = window.setTimeout(() => {
      setFading(true);
      setCanvasVisible(false);
      clearTimerRef.current = window.setTimeout(() => {
        diceBoxRef.current?.clear();
        setResult(null);
        setActiveRoller(null);
        setFading(false);
        setCanvasVisible(true);
      }, 650);
    }, fadeSeconds * 1000);
  };

  const processQueue = async () => {
    if (processingRef.current || !readyRef.current || !diceBoxRef.current) {
      return;
    }
    const next = queueRef.current.shift();
    if (!next) return;

    processingRef.current = true;
    clearTimers();
    setFading(false);
    setCanvasVisible(true);
    setResult(null);
    setActiveRoller({
      name: next.rollerName,
      color: next.rollerColor,
      label: next.label,
      source: next.source,
    });

    try {
      const notations = buildDiceBoxNotations(next.dice, next.mode);
      const totalDiceCount = next.dice.reduce((sum, d) => sum + d.count, 0);

      if (settingsRef.current.soundEnabled) {
        playRollSound(totalDiceCount);
      }

      const rawResults = await diceBoxRef.current.roll(notations, {
        themeColor: next.rollerColor,
      });

      const outcomes: DieOutcome[] = rawResults.map((r) => {
        const die = normalizeDieType(r);
        return {
          die,
          sides: dieSides(die),
          value: Number(r.value) || 1,
        };
      });

      const computed = computeRollResult(
        next,
        outcomes,
        settingsRef.current.language
      );
      setResult(computed);

      if (settingsRef.current.soundEnabled) {
        if (computed.isCrit) {
          playCritSound();
        } else if (computed.isFumble) {
          playFumbleSound();
        } else {
          playResultPop();
        }
      }

      try {
        await invoke("report_roll_result", { result: computed });
      } catch (err) {
        console.error("Failed to report roll result:", err);
      }

      if (queueRef.current.length > 0) {
        await new Promise((res) => window.setTimeout(res, 2200));
        processingRef.current = false;
        void processQueue();
      } else {
        processingRef.current = false;
        scheduleAutoFade();
      }
    } catch (err) {
      console.error("DiceBox roll failed:", err);
      processingRef.current = false;
      if (queueRef.current.length > 0) {
        void processQueue();
      }
    }
  };

  // Initialize DiceBox once
  useEffect(() => {
    if (initStartedRef.current) return;
    initStartedRef.current = true;
    preloadRollSounds();

    const initBox = async () => {
      try {
        const savedSettings = await invoke<OverlaySettings>(
          "get_overlay_settings"
        );
        const lang = normalizeLocale(savedSettings.language);
        settingsRef.current = { ...savedSettings, language: lang };
        setLocale(lang);
      } catch {
        // Running outside Tauri preview
      }

      const box = new DiceBox({
        container: "#dice-box-stage",
        assetPath: "/assets/dice-box/",
        theme: "default",
        themeColor: "#dc2626",
        offscreen: false,
        enableShadows: true,
        shadowTransparency: 0.65,
        lightIntensity: 1.15,
        scale: settingsRef.current.diceScale || 6,
        gravity: 1.45,
        throwForce: 6.2,
        spinForce: 5.2,
        startingHeight: 9,
        settleTimeout: 4500,
      });

      await box.init();
      diceBoxRef.current = box;
      readyRef.current = true;

      if (queueRef.current.length > 0) {
        void processQueue();
      }
    };

    void initBox();
  }, []);

  // Subscribe to Tauri backend events
  useEffect(() => {
    const unlisteners: Array<() => void> = [];
    let cancelled = false;

    const updateQr = async (payload: QrPayload) => {
      if (!payload.show || !payload.url) {
        setQrState({ show: false, url: null, dataUrl: null });
        return;
      }
      try {
        const dataUrl = await QRCode.toDataURL(payload.url, {
          width: 240,
          margin: 2,
          color: { dark: "#1d1009", light: "#fdf8ee" },
        });
        if (!cancelled) {
          setQrState({ show: true, url: payload.url, dataUrl });
        }
      } catch (err) {
        console.error("QR generation failed:", err);
      }
    };

    const setupListeners = async () => {
      try {
        const lanStatus = await invoke<LanStatus>("get_lan_status");
        if (lanStatus.showQrOnTv && lanStatus.url) {
          void updateQr({ show: true, url: lanStatus.url });
        }
      } catch {
        // Non-Tauri preview
      }

      try {
        const register = async <T,>(
          eventName: string,
          handler: (payload: T) => void
        ) => {
          const unlisten = await listen<T>(eventName, (event) =>
            handler(event.payload)
          );
          if (cancelled) {
            unlisten();
          } else {
            unlisteners.push(unlisten);
          }
        };

        await register<RollRequest>("roll-request", (payload) => {
          if (seenRollIdsRef.current.has(payload.id)) {
            return;
          }
          seenRollIdsRef.current.add(payload.id);
          if (seenRollIdsRef.current.size > 100) {
            const first = seenRollIdsRef.current.values().next().value;
            if (first) seenRollIdsRef.current.delete(first);
          }
          queueRef.current.push(payload);
          void processQueue();
        });

        await register<void>("clear-dice", () => {
          queueRef.current = [];
          clearBoardNow();
        });

        await register<OverlaySettings>(
          "overlay-settings-changed",
          (payload) => {
            const prevScale = settingsRef.current.diceScale;
            const lang = normalizeLocale(payload.language);
            settingsRef.current = { ...payload, language: lang };
            setLocale(lang);
            if (
              diceBoxRef.current &&
              Math.abs(prevScale - payload.diceScale) > 0.05
            ) {
              void diceBoxRef.current.updateConfig({
                scale: payload.diceScale,
              });
            }
          }
        );

        await register<QrPayload>("qr-visibility-changed", (payload) => {
          void updateQr(payload);
        });
      } catch {
        // Non-Tauri preview
      }
    };

    void setupListeners();

    return () => {
      cancelled = true;
      clearTimers();
      unlisteners.forEach((fn) => fn());
    };
  }, []);

  return (
    <div className="fixed inset-0 w-screen h-screen overflow-hidden pointer-events-none select-none bg-transparent">
      {/* 3D Physics Dice Canvas */}
      <div
        id="dice-box-stage"
        style={{ opacity: canvasVisible ? 1 : 0 }}
      />

      {/* Rolling indicator pill while dice are tumbling */}
      {activeRoller && !result && (
        <div className="fixed bottom-10 left-1/2 -translate-x-1/2 z-20 animate-pop-in">
          <div className="flex items-center gap-3 px-6 py-2.5 rounded-full plaque-surface border border-[#c79a4b]/65">
            <span
              className="w-3 h-3 rounded-full animate-pulse ring-2 ring-[#f3d999]/50"
              style={{ backgroundColor: activeRoller.color }}
            />
            <span className="font-tabletop text-base font-bold text-[#f8ecd6] tracking-wide">
              {activeRoller.name}
            </span>
            {activeRoller.label && (
              <span className="text-sm text-[#e0c8a4] border-l border-[#c79a4b]/35 pl-3">
                {activeRoller.label}
              </span>
            )}
            <span className="text-xs uppercase tracking-widest text-[#cfa862]">
              {t.rollingStatus}
            </span>
          </div>
        </div>
      )}

      {/* Animated Handcrafted Mahogany & Velvet Result Plaque */}
      {result && (
        <div
          className={`fixed bottom-10 left-1/2 -translate-x-1/2 z-30 ${
            fading ? "animate-fade-out" : "animate-pop-in"
          }`}
        >
          <div
            className={`relative min-w-[360px] max-w-[660px] rounded-2xl plaque-surface px-7 py-5 border-2 ${
              result.isCrit
                ? "border-[#f3d27a]"
                : result.isFumble
                ? "border-[#c9384a]"
                : "border-[#c79a4b]/80"
            }`}
          >
            {/* Decorative brass corner studs */}
            <span className="brass-rivet absolute top-3 left-3" />
            <span className="brass-rivet absolute top-3 right-3" />
            <span className="brass-rivet absolute bottom-3 left-3" />
            <span className="brass-rivet absolute bottom-3 right-3" />

            {/* Top velvet/gold crest bar */}
            <div
              className="absolute inset-x-12 top-0 h-1 rounded-b-full opacity-95"
              style={{
                backgroundColor: result.isCrit
                  ? "#f5d47a"
                  : result.isFumble
                  ? "#d93c4e"
                  : result.rollerColor,
              }}
            />

            {/* Header: Who rolled + label + Crit/Fumble badge */}
            <div className="flex items-center justify-between gap-4 mb-3 pt-0.5">
              <div className="flex items-center gap-2.5 min-w-0">
                <span
                  className="inline-flex items-center justify-center w-8 h-8 rounded-full text-white shrink-0 shadow-md ring-2 ring-[#ebd094]/60"
                  style={{ backgroundColor: result.rollerColor }}
                >
                  {result.source === "dm" ? (
                    <Crown className="w-4 h-4" />
                  ) : (
                    <Smartphone className="w-4 h-4" />
                  )}
                </span>
                <div className="truncate">
                  <span className="font-tabletop text-xl font-bold text-[#fbf0dc] tracking-wide">
                    {result.rollerName}
                  </span>
                  {result.label && (
                    <span className="ml-2.5 text-xs font-semibold text-[#f3dc9f] bg-[#4c0d18] border border-[#c79a4b]/45 px-2.5 py-0.5 rounded-full">
                      {result.label}
                    </span>
                  )}
                </div>
              </div>

              {result.isCrit && (
                <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-gradient-to-b from-[#f5dc99]/25 to-[#b88635]/20 border border-[#f3d27a] text-[#fbe49d] text-xs font-extrabold uppercase tracking-wider shrink-0 shadow">
                  <Sparkles className="w-3.5 h-3.5" />
                  {t.critBadge}
                </span>
              )}
              {result.isFumble && (
                <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#5e0d18]/90 border border-[#e35d6c] text-[#ffd4da] text-xs font-extrabold uppercase tracking-wider shrink-0 shadow">
                  <Skull className="w-3.5 h-3.5" />
                  {t.fumbleBadge}
                </span>
              )}
            </div>

            {/* Main Total + Breakdown */}
            <div className="flex items-center justify-between gap-6">
              <div className="flex flex-col gap-2">
                <div className="text-xs font-semibold uppercase tracking-widest text-[#d4b88c]">
                  {result.notation}
                </div>
                <div className="flex flex-wrap items-center gap-1.5">
                  {result.dice.map((d, i) => (
                    <span
                      key={`${d.die}-${i}`}
                      className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-sm font-bold border ${
                        d.dropped
                          ? "bg-[#150b07]/70 border-[#c79a4b]/15 text-[#7a6450] line-through opacity-65"
                          : d.die === "d20" && d.value === 20
                          ? "bg-[#4f3911]/85 border-[#f3d27a] text-[#fce7a6]"
                          : d.die === "d20" && d.value === 1
                          ? "bg-[#560d18]/90 border-[#e05b6b] text-[#ffd4da]"
                          : "bg-[#190d08]/90 border-[#c79a4b]/40 text-[#f8ecd6]"
                      }`}
                    >
                      <span className="text-[11px] font-medium text-[#b99d79] uppercase">
                        {d.die}
                      </span>
                      <span className="font-tabletop text-base">{d.value}</span>
                    </span>
                  ))}

                  {result.modifier !== 0 && (
                    <span className="inline-flex items-center px-2.5 py-1 rounded-md text-sm font-bold bg-[#460c16]/90 border border-[#c79a4b]/50 text-[#f4dc9d]">
                      {formatModifier(result.modifier)}
                    </span>
                  )}
                </div>
              </div>

              <div className="flex flex-col items-end shrink-0 pl-5 border-l border-[#c79a4b]/30">
                <span className="text-[10px] font-semibold uppercase tracking-[0.2em] text-[#cfa862]">
                  {t.total}
                </span>
                <span
                  className={`font-tabletop text-6xl font-black leading-none tracking-tight tabular-nums ${
                    result.isCrit
                      ? "text-[#fbe18f] drop-shadow-[0_0_22px_rgba(243,210,122,0.55)]"
                      : result.isFumble
                      ? "text-[#eb6474] drop-shadow-[0_0_20px_rgba(217,60,78,0.55)]"
                      : "text-[#fdf4e3]"
                  }`}
                >
                  {result.total}
                </span>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Optional Floating QR Wooden Placard on TV (toggled by DM) */}
      {qrState.show && qrState.dataUrl && qrState.url && (
        <div className="fixed top-7 right-7 z-40 animate-pop-in">
          <div className="relative w-64 rounded-2xl plaque-surface border-2 border-[#c79a4b]/80 p-4 flex flex-col items-center text-center">
            <span className="brass-rivet absolute top-2.5 left-2.5" />
            <span className="brass-rivet absolute top-2.5 right-2.5" />
            <span className="brass-rivet absolute bottom-2.5 left-2.5" />
            <span className="brass-rivet absolute bottom-2.5 right-2.5" />

            <div className="flex items-center gap-2 font-tabletop text-[#f5dda4] font-bold text-sm mb-2.5 tracking-wide">
              <Smartphone className="w-4 h-4 shrink-0 text-[#ebd094]" />
              <span>{t.qrCardTitle}</span>
            </div>
            <div className="bg-[#fdf8ee] p-2 rounded-xl border-2 border-[#c79a4b]/70 shadow-inner">
              <img
                src={qrState.dataUrl}
                alt="DiceLayer QR"
                className="w-44 h-44 block"
              />
            </div>
            <p className="mt-2.5 text-[11px] text-[#e0c8a4] leading-snug">
              {t.qrCardSubtitle}
            </p>
            <div className="mt-1.5 px-2.5 py-1 rounded-md bg-[#140a06] border border-[#c79a4b]/35 text-[11px] font-mono text-[#f2d692] break-all">
              {qrState.url}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
