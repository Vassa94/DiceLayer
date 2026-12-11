import { useEffect, useMemo, useState } from "react";
import { invoke } from "@tauri-apps/api/core";
import { listen } from "@tauri-apps/api/event";
import QRCode from "qrcode";
import {
  Dices,
  Tv,
  Wifi,
  WifiOff,
  QrCode,
  History,
  Trash2,
  Volume2,
  VolumeX,
  RefreshCw,
  Copy,
  Check,
  Users,
  Sparkles,
  Skull,
  ShieldCheck,
  ShieldAlert,
  Eye,
  EyeOff,
  Eraser,
  RotateCcw,
  Crown,
  Smartphone,
  Globe,
} from "lucide-react";
import type {
  DiceTerm,
  DieType,
  LanStatus,
  MonitorInfo,
  OverlaySettings,
  RollMode,
  RollRequest,
  RollResult,
} from "../shared/types";
import { ALL_DICE_TYPES, DICE_COLOR_PRESETS } from "../shared/colors";
import { PaintBlobSwatch } from "../shared/PaintBlobSwatch";
import { formatModifier, formatNotation } from "../shared/diceNotation";
import {
  getInitialLocale,
  LOCALE_OPTIONS,
  normalizeLocale,
  saveLocale,
  TRANSLATIONS,
  type Locale,
} from "../shared/i18n";

type TabId = "roll" | "tv-lan" | "history";

export function DmApp() {
  const [activeTab, setActiveTab] = useState<TabId>("roll");
  const initialLocale = useMemo(() => getInitialLocale(), []);
  const [locale, setLocale] = useState<Locale>(initialLocale);
  const t = TRANSLATIONS[locale];

  // DM roller state
  const [pool, setPool] = useState<Record<DieType, number>>({
    d4: 0,
    d6: 0,
    d8: 0,
    d10: 0,
    d12: 0,
    d20: 1,
    d100: 0,
  });
  const [modifier, setModifier] = useState<number>(0);
  const [mode, setMode] = useState<RollMode>("normal");
  const [rollerName, setRollerName] = useState<string>("DM");
  const [rollerColor, setRollerColor] = useState<string>(
    DICE_COLOR_PRESETS[0].hex
  );
  const [label, setLabel] = useState<string>("");
  const [isRolling, setIsRolling] = useState<boolean>(false);

  // Monitors & overlay settings
  const [monitors, setMonitors] = useState<MonitorInfo[]>([]);
  const [overlaySettings, setOverlaySettings] = useState<OverlaySettings>({
    visible: true,
    monitorIndex: 0,
    clickThrough: true,
    autoFadeSeconds: 6,
    soundEnabled: true,
    diceScale: 6,
    language: initialLocale,
  });

  // LAN / QR state
  const [lanStatus, setLanStatus] = useState<LanStatus>({
    running: false,
    url: null,
    ip: null,
    port: 4820,
    playersAllowed: true,
    showQrOnTv: false,
    players: [],
  });
  const [qrPreview, setQrPreview] = useState<string | null>(null);
  const [copiedUrl, setCopiedUrl] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // History
  const [history, setHistory] = useState<RollResult[]>([]);

  const diceTerms: DiceTerm[] = useMemo(
    () =>
      ALL_DICE_TYPES.filter((d) => pool[d] > 0).map((die) => ({
        die,
        count: pool[die],
      })),
    [pool]
  );

  const totalDiceCount = useMemo(
    () => diceTerms.reduce((acc, d) => acc + d.count, 0),
    [diceTerms]
  );

  const canUseAdvDis =
    diceTerms.length === 1 &&
    diceTerms[0].die === "d20" &&
    diceTerms[0].count === 1;

  const notationPreview = useMemo(
    () =>
      formatNotation(
        diceTerms,
        modifier,
        canUseAdvDis ? mode : "normal",
        locale
      ),
    [diceTerms, modifier, mode, canUseAdvDis, locale]
  );

  // Initial load + Tauri listeners
  useEffect(() => {
    const unlisteners: Array<() => void> = [];
    let cancelled = false;

    const loadAll = async () => {
      try {
        const [mons, settings, lan, hist] = await Promise.all([
          invoke<MonitorInfo[]>("get_monitors"),
          invoke<OverlaySettings>("get_overlay_settings"),
          invoke<LanStatus>("get_lan_status"),
          invoke<RollResult[]>("get_roll_history"),
        ]);
        if (cancelled) return;
        setMonitors(mons);
        setLanStatus(lan);
        setHistory(hist);

        const syncedSettings: OverlaySettings = {
          ...settings,
          language: initialLocale,
        };
        setOverlaySettings(syncedSettings);
        if (normalizeLocale(settings.language) !== initialLocale) {
          void invoke("update_overlay_settings", { settings: syncedSettings });
        }
      } catch (err) {
        console.warn("Tauri API unavailable (browser preview mode)", err);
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

        await register<RollResult>("roll-result", (payload) => {
          setIsRolling(false);
          setHistory((prev) => {
            if (prev.some((item) => item.id === payload.id)) return prev;
            return [payload, ...prev].slice(0, 50);
          });
        });

        await register<LanStatus>("lan-status-changed", (payload) => {
          setLanStatus(payload);
        });

        await register<OverlaySettings>(
          "overlay-settings-changed",
          (payload) => {
            const lang = normalizeLocale(payload.language);
            setOverlaySettings({ ...payload, language: lang });
            setLocale(lang);
          }
        );
      } catch {
        // Preview outside Tauri
      }
    };

    void loadAll();
    return () => {
      cancelled = true;
      unlisteners.forEach((fn) => fn());
    };
  }, [initialLocale]);

  // Generate QR preview whenever LAN URL changes
  useEffect(() => {
    let active = true;
    if (!lanStatus.url) {
      setQrPreview(null);
      return;
    }
    QRCode.toDataURL(lanStatus.url, {
      width: 200,
      margin: 2,
      color: { dark: "#1d1009", light: "#fdf8ee" },
    })
      .then((dataUrl) => {
        if (active) setQrPreview(dataUrl);
      })
      .catch(() => {
        if (active) setQrPreview(null);
      });
    return () => {
      active = false;
    };
  }, [lanStatus.url]);

  const showError = (msg: string) => {
    setErrorMsg(msg);
    window.setTimeout(() => setErrorMsg(null), 4000);
  };

  const adjustDie = (die: DieType, delta: number) => {
    setPool((prev) => {
      const nextVal = Math.max(0, Math.min(20, prev[die] + delta));
      const next = { ...prev, [die]: nextVal };
      const sum = Object.values(next).reduce((a, b) => a + b, 0);
      if (sum > 25) return prev;
      return next;
    });
  };

  const selectSingleDie = (die: DieType) => {
    setPool({
      d4: 0,
      d6: 0,
      d8: 0,
      d10: 0,
      d12: 0,
      d20: 0,
      d100: 0,
      [die]: 1,
    });
    if (die !== "d20") setMode("normal");
  };

  const clearPool = () => {
    setPool({
      d4: 0,
      d6: 0,
      d8: 0,
      d10: 0,
      d12: 0,
      d20: 0,
      d100: 0,
    });
    setModifier(0);
    setMode("normal");
    setLabel("");
  };

  const handleRoll = async (customReq?: Partial<RollRequest>) => {
    const dice = customReq?.dice ?? diceTerms;
    if (dice.length === 0) {
      showError(t.selectAtLeastOneDie);
      return;
    }

    const reqMode = customReq?.mode ?? (canUseAdvDis ? mode : "normal");
    const request: RollRequest = {
      id: crypto.randomUUID(),
      rollerName: (customReq?.rollerName ?? rollerName).trim() || "DM",
      rollerColor: customReq?.rollerColor ?? rollerColor,
      source: "dm",
      dice,
      modifier: customReq?.modifier ?? modifier,
      mode: reqMode,
      label: (customReq?.label ?? label).trim() || undefined,
      timestamp: Date.now(),
    };

    setIsRolling(true);
    try {
      await invoke("trigger_dm_roll", { request });
    } catch (err) {
      setIsRolling(false);
      showError(String(err));
    }
  };

  const handleClearTvDice = async () => {
    try {
      await invoke("clear_overlay_dice");
    } catch (err) {
      showError(String(err));
    }
  };

  const applySettings = async (patch: Partial<OverlaySettings>) => {
    const next = { ...overlaySettings, ...patch };
    setOverlaySettings(next);
    if (patch.language) {
      setLocale(patch.language);
      saveLocale(patch.language);
    }
    try {
      const updated = await invoke<OverlaySettings>("update_overlay_settings", {
        settings: next,
      });
      setOverlaySettings({
        ...updated,
        language: normalizeLocale(updated.language),
      });
    } catch (err) {
      showError(String(err));
    }
  };

  const handleLanguageChange = (nextLang: Locale) => {
    void applySettings({ language: nextLang });
  };

  const refreshMonitors = async () => {
    try {
      const mons = await invoke<MonitorInfo[]>("get_monitors");
      setMonitors(mons);
    } catch (err) {
      showError(String(err));
    }
  };

  const toggleLanServer = async () => {
    try {
      const status = lanStatus.running
        ? await invoke<LanStatus>("stop_lan_server")
        : await invoke<LanStatus>("start_lan_server");
      setLanStatus(status);
    } catch (err) {
      showError(String(err));
    }
  };

  const toggleQrOnTv = async () => {
    try {
      let current = lanStatus;
      if (!current.running) {
        current = await invoke<LanStatus>("start_lan_server");
        setLanStatus(current);
      }
      const nextStatus = await invoke<LanStatus>("set_show_qr_on_tv", {
        show: !current.showQrOnTv,
      });
      setLanStatus(nextStatus);
    } catch (err) {
      showError(String(err));
    }
  };

  const togglePlayersAllowed = async () => {
    try {
      const status = await invoke<LanStatus>("set_players_allowed", {
        allowed: !lanStatus.playersAllowed,
      });
      setLanStatus(status);
    } catch (err) {
      showError(String(err));
    }
  };

  const copyLanUrl = async () => {
    if (!lanStatus.url) return;
    try {
      await navigator.clipboard.writeText(lanStatus.url);
      setCopiedUrl(true);
      window.setTimeout(() => setCopiedUrl(false), 1800);
    } catch {
      showError(t.copyLinkError);
    }
  };

  const handleClearHistory = async () => {
    try {
      await invoke("clear_roll_history");
      setHistory([]);
    } catch (err) {
      showError(String(err));
    }
  };

  const latestResult = history[0] ?? null;

  return (
    <div className="min-h-screen flex flex-col wood-bg text-[#f6ebd8] select-none">
      {/* Mahogany Header Plank */}
      <header className="px-3.5 py-2.5 wood-header flex items-center justify-between gap-2 sticky top-0 z-20">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="w-8 h-8 rounded-lg bg-gradient-to-b from-[#7d1525] to-[#450913] border border-[#dfc07c]/60 flex items-center justify-center shadow-[inset_0_1px_0_rgba(255,232,185,0.3),0_3px_8px_rgba(0,0,0,0.6)] shrink-0">
            <Dices className="w-4 h-4 text-[#f5dda4]" />
          </div>
          <div className="min-w-0">
            <h1 className="font-tabletop text-[15px] font-bold leading-tight tracking-wide text-[#f6ebd8] truncate">
              DiceLayer
            </h1>
            <p className="text-[11px] text-[#bfa788] leading-tight truncate">
              {t.appSubtitleDm}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          {/* Compact Language Switcher */}
          <div className="relative flex items-center">
            <Globe className="w-3.5 h-3.5 text-[#c79a4b] absolute left-2 pointer-events-none" />
            <select
              aria-label={t.languageLabel}
              value={locale}
              onChange={(e) => handleLanguageChange(e.target.value as Locale)}
              className="pl-6 pr-1.5 py-1.5 rounded-md bg-[#160c07] border border-[#c79a4b]/35 text-[11px] font-semibold text-[#ebd094] hover:border-[#ebd094]/60 focus:outline-none focus:border-[#ebd094] cursor-pointer"
            >
              {LOCALE_OPTIONS.map((opt) => (
                <option key={opt.code} value={opt.code} className="bg-[#1f120b]">
                  {opt.short}
                </option>
              ))}
            </select>
          </div>

          {/* Quick QR on TV button */}
          <button
            onClick={() => void toggleQrOnTv()}
            title={lanStatus.showQrOnTv ? t.hideQrTv : t.showQrTv}
            className={`px-2 py-1.5 rounded-md text-xs font-semibold flex items-center gap-1 transition cursor-pointer border ${
              lanStatus.showQrOnTv
                ? "bg-[#6c1221] border-[#ebd094]/80 text-[#f9e7bc] shadow-inner"
                : "bg-[#160c07] border-[#c79a4b]/35 text-[#dfd0b8] hover:border-[#c79a4b]/65"
            }`}
          >
            <QrCode className="w-3.5 h-3.5 text-[#ebd094]" />
            <span>{t.qrTvShort}</span>
          </button>

          {/* Clear TV dice */}
          <button
            onClick={() => void handleClearTvDice()}
            title={t.clearTvDiceTitle}
            className="p-1.5 rounded-md bg-[#160c07] border border-[#c79a4b]/35 text-[#cbb597] hover:text-[#f6ebd8] hover:border-[#c79a4b]/65 transition cursor-pointer"
          >
            <Eraser className="w-4 h-4" />
          </button>

          {/* Mute / Unmute */}
          <button
            onClick={() =>
              void applySettings({
                soundEnabled: !overlaySettings.soundEnabled,
              })
            }
            title={
              overlaySettings.soundEnabled
                ? t.muteSoundTitle
                : t.unmuteSoundTitle
            }
            className="p-1.5 rounded-md bg-[#160c07] border border-[#c79a4b]/35 text-[#cbb597] hover:text-[#f6ebd8] hover:border-[#c79a4b]/65 transition cursor-pointer"
          >
            {overlaySettings.soundEnabled ? (
              <Volume2 className="w-4 h-4 text-[#ebd094]" />
            ) : (
              <VolumeX className="w-4 h-4 text-[#7c6550]" />
            )}
          </button>
        </div>
      </header>

      {/* Carved Wood Navigation Tabs */}
      <nav className="grid grid-cols-3 gap-1.5 p-2 bg-[#140b07]/90 border-b border-[#c79a4b]/25">
        <button
          onClick={() => setActiveTab("roll")}
          className={`flex items-center justify-center gap-1.5 py-2 rounded-md text-xs font-semibold transition cursor-pointer border ${
            activeTab === "roll"
              ? "bg-gradient-to-b from-[#6a1220] to-[#480a14] border-[#c79a4b]/60 text-[#f9ebd1] shadow-[inset_0_1px_0_rgba(255,225,180,0.2)]"
              : "border-transparent text-[#a89074] hover:text-[#f0dfc2] hover:bg-[#23140c]"
          }`}
        >
          <Dices className="w-3.5 h-3.5" />
          <span>{t.tabRoll}</span>
        </button>

        <button
          onClick={() => setActiveTab("tv-lan")}
          className={`flex items-center justify-center gap-1.5 py-2 rounded-md text-xs font-semibold transition cursor-pointer relative border ${
            activeTab === "tv-lan"
              ? "bg-gradient-to-b from-[#6a1220] to-[#480a14] border-[#c79a4b]/60 text-[#f9ebd1] shadow-[inset_0_1px_0_rgba(255,225,180,0.2)]"
              : "border-transparent text-[#a89074] hover:text-[#f0dfc2] hover:bg-[#23140c]"
          }`}
        >
          <Tv className="w-3.5 h-3.5" />
          <span className="truncate">{t.tabTvLan}</span>
          {lanStatus.running && (
            <span className="w-2 h-2 rounded-full bg-[#e6c373] shadow-[0_0_6px_#e6c373] shrink-0" />
          )}
        </button>

        <button
          onClick={() => setActiveTab("history")}
          className={`flex items-center justify-center gap-1.5 py-2 rounded-md text-xs font-semibold transition cursor-pointer border ${
            activeTab === "history"
              ? "bg-gradient-to-b from-[#6a1220] to-[#480a14] border-[#c79a4b]/60 text-[#f9ebd1] shadow-[inset_0_1px_0_rgba(255,225,180,0.2)]"
              : "border-transparent text-[#a89074] hover:text-[#f0dfc2] hover:bg-[#23140c]"
          }`}
        >
          <History className="w-3.5 h-3.5" />
          <span>{t.tabHistory}</span>
          {history.length > 0 && (
            <span className="text-[10px] px-1.5 py-0.2 rounded-full bg-[#2c1910] border border-[#c79a4b]/35 text-[#ebd094]">
              {history.length}
            </span>
          )}
        </button>
      </nav>

      {/* Error Banner */}
      {errorMsg && (
        <div className="mx-3 mt-2 px-3 py-2 rounded-md bg-[#4c0c16] border border-[#e05263]/60 text-[#ffd6dc] text-xs">
          {errorMsg}
        </div>
      )}

      {/* Main Content */}
      <main className="flex-1 overflow-y-auto p-3.5 space-y-3.5">
        {activeTab === "roll" && (
          <>
            {/* Crimson Velvet Dice Tray framed in Wood & Brass Rivets */}
            <section className="relative velvet-tray rounded-xl px-4 pt-3.5 pb-4 flex flex-col gap-2.5">
              {/* Decorative brass corner studs */}
              <span className="brass-rivet absolute top-2 left-2 pointer-events-none" />
              <span className="brass-rivet absolute top-2 right-2 pointer-events-none" />
              <span className="brass-rivet absolute bottom-2 left-2 pointer-events-none" />
              <span className="brass-rivet absolute bottom-2 right-2 pointer-events-none" />

              <div className="flex items-center justify-between gap-2 px-1">
                <span className="text-[11px] font-semibold uppercase tracking-wider text-[#e2cba6]/90 truncate">
                  {t.diceHint}
                </span>
                <button
                  onClick={clearPool}
                  className="text-[11px] text-[#e2cba6] hover:text-[#fff3db] flex items-center gap-1 cursor-pointer shrink-0"
                >
                  <RotateCcw className="w-3 h-3" />
                  {t.clear}
                </button>
              </div>

              <div className="grid grid-cols-4 gap-2.5">
                {ALL_DICE_TYPES.map((die) => {
                  const count = pool[die];
                  return (
                    <div
                      key={die}
                      onClick={() => adjustDie(die, 1)}
                      onContextMenu={(e) => {
                        e.preventDefault();
                        adjustDie(die, -1);
                      }}
                      className={`relative rounded-lg border p-2.5 flex flex-col items-center justify-center cursor-pointer transition active:scale-95 ${
                        count > 0
                          ? "bg-gradient-to-b from-[#3b2114] to-[#23120a] border-[#ebd094] shadow-[0_4px_12px_rgba(0,0,0,0.6),inset_0_1px_0_rgba(247,228,176,0.3)]"
                          : "bg-[#22070c]/65 border-[#c79a4b]/30 hover:border-[#ebd094]/60 hover:bg-[#2e0910]/80"
                      }`}
                    >
                      <span
                        className={`font-tabletop text-[15px] font-bold uppercase tracking-wide ${
                          count > 0 ? "text-[#f7e1a8]" : "text-[#eedcc0]"
                        }`}
                      >
                        {die}
                      </span>

                      {count > 0 && (
                        <>
                          <span className="absolute -top-2 -right-2 min-w-5 h-5 px-1 rounded-full bg-gradient-to-b from-[#f5dc99] to-[#b88635] text-[#1c0f08] border border-[#fff2cf]/70 text-[11px] font-black flex items-center justify-center shadow-md">
                            {count}
                          </span>
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              adjustDie(die, -1);
                            }}
                            className="mt-1 text-[10px] px-1.5 py-0.5 rounded bg-[#140a06]/85 border border-[#c79a4b]/30 text-[#d7be98] hover:text-[#ffccd3]"
                          >
                            −1
                          </button>
                        </>
                      )}
                    </div>
                  );
                })}

                {/* Quick 1d20 reset shortcut */}
                <button
                  type="button"
                  onClick={() => selectSingleDie("d20")}
                  className="rounded-lg border border-dashed border-[#c79a4b]/45 bg-[#1b0509]/50 hover:bg-[#2c0910]/75 p-2.5 flex flex-col items-center justify-center text-[#d8be98] hover:text-[#fff1d6] transition cursor-pointer"
                >
                  <span className="text-[10px] uppercase font-semibold tracking-wider">
                    {t.onlyShort}
                  </span>
                  <span className="font-tabletop text-sm font-bold text-[#ebd094]">
                    1d20
                  </span>
                </button>
              </div>
            </section>

            {/* Modifier & Advantage/Disadvantage (Carved Wood Panel) */}
            <section className="grid grid-cols-1 gap-3 wood-panel rounded-xl p-3">
              {/* Modifier Row */}
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-semibold text-[#dfcaa9]">
                  {t.modifier}
                </span>
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => setModifier((m) => Math.max(-99, m - 5))}
                    className="px-2 py-1 rounded-md bg-[#160c07] border border-[#c79a4b]/25 hover:border-[#c79a4b]/60 text-xs font-bold text-[#cbb597] cursor-pointer"
                  >
                    −5
                  </button>
                  <button
                    type="button"
                    onClick={() => setModifier((m) => Math.max(-99, m - 1))}
                    className="px-2.5 py-1 rounded-md bg-[#160c07] border border-[#c79a4b]/35 hover:border-[#ebd094]/65 text-xs font-bold text-[#f6ebd8] cursor-pointer"
                  >
                    −1
                  </button>
                  <input
                    type="number"
                    value={modifier}
                    onChange={(e) => {
                      const val = parseInt(e.target.value, 10);
                      setModifier(
                        Number.isNaN(val)
                          ? 0
                          : Math.max(-99, Math.min(99, val))
                      );
                    }}
                    className="w-14 text-center py-1 rounded-md wood-input font-tabletop text-sm font-bold text-[#f2d68d]"
                  />
                  <button
                    type="button"
                    onClick={() => setModifier((m) => Math.min(99, m + 1))}
                    className="px-2.5 py-1 rounded-md bg-[#160c07] border border-[#c79a4b]/35 hover:border-[#ebd094]/65 text-xs font-bold text-[#f6ebd8] cursor-pointer"
                  >
                    +1
                  </button>
                  <button
                    type="button"
                    onClick={() => setModifier((m) => Math.min(99, m + 5))}
                    className="px-2 py-1 rounded-md bg-[#160c07] border border-[#c79a4b]/25 hover:border-[#c79a4b]/60 text-xs font-bold text-[#cbb597] cursor-pointer"
                  >
                    +5
                  </button>
                </div>
              </div>

              {/* Advantage / Disadvantage toggle */}
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-semibold text-[#dfcaa9]">
                  {t.d20Mode}
                </span>
                <div className="grid grid-cols-3 gap-1 bg-[#140b07] p-1 rounded-lg border border-[#c79a4b]/25">
                  {(
                    [
                      ["disadvantage", t.disadvantageShort],
                      ["normal", t.normal],
                      ["advantage", t.advantage],
                    ] as const
                  ).map(([val, text]) => (
                    <button
                      key={val}
                      type="button"
                      disabled={!canUseAdvDis && val !== "normal"}
                      onClick={() => setMode(val)}
                      className={`px-2 py-1 rounded-md text-[11px] font-semibold transition cursor-pointer disabled:opacity-35 disabled:cursor-not-allowed ${
                        (canUseAdvDis ? mode : "normal") === val
                          ? val === "advantage"
                            ? "bg-[#1f5c3a] border border-[#74c69d]/50 text-[#e8fff1]"
                            : val === "disadvantage"
                            ? "bg-[#7a1625] border border-[#f28482]/50 text-[#ffecee]"
                            : "bg-[#3b2316] border border-[#c79a4b]/45 text-[#f6ebd8]"
                          : "text-[#9d856a] hover:text-[#ebd8bc]"
                      }`}
                    >
                      {text}
                    </button>
                  ))}
                </div>
              </div>
            </section>

            {/* Identity, Label & Color */}
            <section className="space-y-2.5 wood-panel rounded-xl p-3">
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-[10px] font-semibold uppercase tracking-wider text-[#b79d7c] mb-1">
                    {t.whoRolls}
                  </label>
                  <input
                    type="text"
                    value={rollerName}
                    onChange={(e) => setRollerName(e.target.value)}
                    placeholder="DM"
                    maxLength={28}
                    className="w-full px-2.5 py-1.5 rounded-md wood-input text-xs"
                  />
                </div>
                <div>
                  <label className="block text-[10px] font-semibold uppercase tracking-wider text-[#b79d7c] mb-1">
                    {t.labelOptional}
                  </label>
                  <input
                    type="text"
                    value={label}
                    onChange={(e) => setLabel(e.target.value)}
                    placeholder={t.labelPlaceholder}
                    maxLength={40}
                    className="w-full px-2.5 py-1.5 rounded-md wood-input text-xs"
                  />
                </div>
              </div>

              {/* Quick label chips */}
              <div className="flex flex-wrap gap-1">
                {t.quickLabels.map((ql) => (
                  <button
                    key={ql}
                    type="button"
                    onClick={() => setLabel(label === ql ? "" : ql)}
                    className={`px-2 py-0.5 rounded-full text-[10px] font-medium border transition cursor-pointer ${
                      label === ql
                        ? "bg-[#65111f] border-[#ebd094]/70 text-[#fae7bd]"
                        : "bg-[#150b07] border-[#c79a4b]/25 text-[#b59c7c] hover:text-[#f6ebd8]"
                    }`}
                  >
                    {ql}
                  </button>
                ))}
              </div>

              {/* Color Swatches (Glossy Paint Blobs on Wood) */}
              <div className="flex items-center justify-between pt-1.5">
                <span className="text-[10px] font-semibold uppercase tracking-wider text-[#b79d7c]">
                  {t.diceColor}
                </span>
                <div className="flex items-center gap-1">
                  {DICE_COLOR_PRESETS.map((c, idx) => (
                    <PaintBlobSwatch
                      key={c.hex}
                      hex={c.hex}
                      index={idx}
                      title={t.colorNames[c.hex] ?? c.name}
                      selected={rollerColor === c.hex}
                      onClick={() => setRollerColor(c.hex)}
                      size="sm"
                    />
                  ))}
                </div>
              </div>
            </section>

            {/* Primary Roll CTA (Crimson Velvet & Brass) */}
            <button
              type="button"
              disabled={totalDiceCount === 0}
              onClick={() => void handleRoll()}
              className="w-full py-3.5 px-4 rounded-xl velvet-cta active:scale-[0.99] disabled:opacity-40 disabled:cursor-not-allowed text-[#fdf3df] font-tabletop font-bold text-[15px] tracking-wide flex items-center justify-center gap-2.5 transition cursor-pointer"
            >
              <Dices
                className={`w-5 h-5 text-[#f4d996] ${
                  isRolling ? "animate-spin" : ""
                }`}
              />
              <span>
                {totalDiceCount > 0
                  ? `${t.rollOnTv} — ${notationPreview}`
                  : t.selectADie}
              </span>
            </button>

            {/* Latest Result Mini Plaque */}
            {latestResult && (
              <div className="rounded-xl wood-panel p-3 flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5">
                    <span
                      className="w-2.5 h-2.5 rounded-full shrink-0 ring-1 ring-[#ebd094]/50"
                      style={{ backgroundColor: latestResult.rollerColor }}
                    />
                    <span className="text-xs font-bold text-[#f6ebd8] truncate">
                      {latestResult.rollerName}
                    </span>
                    {latestResult.label && (
                      <span className="text-[10px] px-1.5 py-0.5 rounded bg-[#3b0c15] border border-[#c79a4b]/30 text-[#ebd094] truncate">
                        {latestResult.label}
                      </span>
                    )}
                    {latestResult.isCrit && (
                      <Sparkles className="w-3.5 h-3.5 text-[#f3d27a] shrink-0" />
                    )}
                    {latestResult.isFumble && (
                      <Skull className="w-3.5 h-3.5 text-[#e65c6c] shrink-0" />
                    )}
                  </div>
                  <div className="text-[11px] text-[#bca485] mt-0.5">
                    {latestResult.notation} → [
                    {latestResult.dice
                      .map((d) => (d.dropped ? `~${d.value}~` : `${d.value}`))
                      .join(", ")}
                    ]
                    {latestResult.modifier !== 0 &&
                      ` ${formatModifier(latestResult.modifier)}`}
                  </div>
                </div>
                <div
                  className={`font-tabletop text-3xl font-black tabular-nums leading-none ${
                    latestResult.isCrit
                      ? "text-[#f5d47a]"
                      : latestResult.isFumble
                      ? "text-[#e65c6c]"
                      : "text-[#fdf3df]"
                  }`}
                >
                  {latestResult.total}
                </div>
              </div>
            )}
          </>
        )}

        {activeTab === "tv-lan" && (
          <>
            {/* Language Selection Card */}
            <section className="flex items-center justify-between gap-3 wood-panel rounded-xl p-3.5">
              <div className="flex items-center gap-2 text-xs font-bold text-[#f6ebd8]">
                <Globe className="w-4 h-4 text-[#ebd094]" />
                <span>{t.languageLabel}</span>
              </div>
              <select
                value={locale}
                onChange={(e) => handleLanguageChange(e.target.value as Locale)}
                className="px-3 py-1.5 rounded-md wood-input text-xs cursor-pointer"
              >
                {LOCALE_OPTIONS.map((opt) => (
                  <option key={opt.code} value={opt.code} className="bg-[#1f120b]">
                    {opt.label}
                  </option>
                ))}
              </select>
            </section>

            {/* TV / Monitor Settings */}
            <section className="space-y-3 wood-panel rounded-xl p-3.5">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2 text-xs font-bold text-[#f6ebd8]">
                  <Tv className="w-4 h-4 text-[#ebd094]" />
                  <span>{t.overlayScreenTitle}</span>
                </div>
                <button
                  type="button"
                  onClick={() => void refreshMonitors()}
                  className="text-[11px] text-[#c6b092] hover:text-[#f6ebd8] flex items-center gap-1 cursor-pointer"
                >
                  <RefreshCw className="w-3 h-3" />
                  {t.detectMonitors}
                </button>
              </div>

              <select
                value={overlaySettings.monitorIndex}
                onChange={(e) =>
                  void applySettings({ monitorIndex: Number(e.target.value) })
                }
                className="w-full px-3 py-2 rounded-md wood-input text-xs"
              >
                {monitors.length === 0 ? (
                  <option value={0} className="bg-[#1f120b]">
                    {t.primaryMonitorFallback}
                  </option>
                ) : (
                  monitors.map((m) => (
                    <option key={m.index} value={m.index} className="bg-[#1f120b]">
                      {m.isPrimary
                        ? t.screenPrimaryLabel(m.index + 1, m.width, m.height)
                        : t.screenSecondaryLabel(
                            m.index + 1,
                            m.width,
                            m.height
                          )}
                    </option>
                  ))
                )}
              </select>

              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() =>
                    void applySettings({ visible: !overlaySettings.visible })
                  }
                  className={`py-2 px-3 rounded-lg text-xs font-semibold border flex items-center justify-center gap-1.5 transition cursor-pointer ${
                    overlaySettings.visible
                      ? "bg-[#1a432b] border-[#6abf8c]/50 text-[#d8f8e4]"
                      : "bg-[#140b07] border-[#c79a4b]/25 text-[#9e8669]"
                  }`}
                >
                  {overlaySettings.visible ? (
                    <Eye className="w-3.5 h-3.5" />
                  ) : (
                    <EyeOff className="w-3.5 h-3.5" />
                  )}
                  <span>
                    {overlaySettings.visible
                      ? t.overlayActive
                      : t.overlayHidden}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() =>
                    void applySettings({
                      clickThrough: !overlaySettings.clickThrough,
                    })
                  }
                  className={`py-2 px-3 rounded-lg text-xs font-semibold border flex items-center justify-center gap-1.5 transition cursor-pointer ${
                    overlaySettings.clickThrough
                      ? "bg-[#3d2314] border-[#c79a4b]/55 text-[#f2d692]"
                      : "bg-[#5e111e] border-[#e27a88]/50 text-[#ffe0e4]"
                  }`}
                >
                  <span>
                    {overlaySettings.clickThrough
                      ? t.clickThroughOn
                      : t.clickThroughOff}
                  </span>
                </button>
              </div>

              {/* Auto-fade & Scale sliders */}
              <div className="space-y-2.5 pt-1">
                <div>
                  <div className="flex justify-between text-[11px] mb-1">
                    <span className="text-[#c6b092]">{t.autoFadeLabel}</span>
                    <span className="font-bold text-[#f2d692]">
                      {overlaySettings.autoFadeSeconds}s
                    </span>
                  </div>
                  <input
                    type="range"
                    min={2}
                    max={15}
                    value={overlaySettings.autoFadeSeconds}
                    onChange={(e) =>
                      void applySettings({
                        autoFadeSeconds: Number(e.target.value),
                      })
                    }
                    className="w-full accent-[#c79a4b] cursor-pointer"
                  />
                </div>

                <div>
                  <div className="flex justify-between text-[11px] mb-1">
                    <span className="text-[#c6b092]">{t.diceScaleLabel}</span>
                    <span className="font-bold text-[#f2d692]">
                      {overlaySettings.diceScale.toFixed(1)}
                    </span>
                  </div>
                  <input
                    type="range"
                    min={4}
                    max={9}
                    step={0.5}
                    value={overlaySettings.diceScale}
                    onChange={(e) =>
                      void applySettings({
                        diceScale: Number(e.target.value),
                      })
                    }
                    className="w-full accent-[#c79a4b] cursor-pointer"
                  />
                </div>
              </div>
            </section>

            {/* LAN Server & QR Code for Players */}
            <section className="space-y-3 wood-panel rounded-xl p-3.5">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-xs font-bold text-[#f6ebd8] min-w-0">
                  {lanStatus.running ? (
                    <Wifi className="w-4 h-4 text-[#ebd094] shrink-0" />
                  ) : (
                    <WifiOff className="w-4 h-4 text-[#8c735a] shrink-0" />
                  )}
                  <span className="truncate">{t.mobileLanTitle}</span>
                </div>

                <button
                  type="button"
                  onClick={() => void toggleLanServer()}
                  className={`px-3 py-1.5 rounded-md text-xs font-bold transition cursor-pointer shrink-0 border ${
                    lanStatus.running
                      ? "bg-[#540d19] text-[#ffd6dc] border-[#df6a79]/50 hover:bg-[#6a1221]"
                      : "bg-[#1f5c3a] text-[#ecfff3] border-[#78c99c]/50 hover:bg-[#266d46]"
                  }`}
                >
                  {lanStatus.running ? t.stopServer : t.startWifi}
                </button>
              </div>

              {!lanStatus.running ? (
                <p className="text-xs text-[#bca485] leading-relaxed">
                  {t.lanDescription}
                </p>
              ) : (
                <div className="space-y-3">
                  {/* URL + Copy */}
                  {lanStatus.url && (
                    <div className="flex items-center gap-1.5">
                      <code className="flex-1 px-2.5 py-1.5 rounded-md wood-input text-xs font-mono text-[#f2d692] truncate">
                        {lanStatus.url}
                      </code>
                      <button
                        type="button"
                        onClick={() => void copyLanUrl()}
                        className="p-2 rounded-md bg-[#160c07] border border-[#c79a4b]/35 hover:border-[#ebd094]/65 text-[#f6ebd8] cursor-pointer"
                        title={t.copyLinkTitle}
                      >
                        {copiedUrl ? (
                          <Check className="w-3.5 h-3.5 text-[#74c69d]" />
                        ) : (
                          <Copy className="w-3.5 h-3.5" />
                        )}
                      </button>
                    </div>
                  )}

                  {/* Show QR on TV CTA */}
                  <button
                    type="button"
                    onClick={() => void toggleQrOnTv()}
                    className={`w-full py-2.5 px-3 rounded-lg text-xs font-bold flex items-center justify-center gap-2 border transition cursor-pointer ${
                      lanStatus.showQrOnTv
                        ? "bg-gradient-to-b from-[#e8c678] to-[#b68635] text-[#1c0f08] border-[#fff0c6]"
                        : "velvet-cta text-[#f8e6bd]"
                    }`}
                  >
                    <QrCode className="w-4 h-4" />
                    <span>
                      {lanStatus.showQrOnTv ? t.hideQrTv : t.showQrTv}
                    </span>
                  </button>

                  {/* QR Preview + Players Toggle */}
                  <div className="flex items-center gap-3 velvet-tray rounded-xl p-2.5">
                    {qrPreview && (
                      <div className="bg-[#fdf8ee] p-1.5 rounded-lg border border-[#c79a4b]/60 shrink-0 shadow">
                        <img
                          src={qrPreview}
                          alt="QR Preview"
                          className="w-20 h-20 block"
                        />
                      </div>
                    )}
                    <div className="flex-1 space-y-2 min-w-0">
                      <button
                        type="button"
                        onClick={() => void togglePlayersAllowed()}
                        className={`w-full py-1.5 px-2.5 rounded-md text-[11px] font-semibold flex items-center justify-center gap-1.5 border cursor-pointer transition ${
                          lanStatus.playersAllowed
                            ? "bg-[#1a432b]/90 border-[#6abf8c]/50 text-[#d8f8e4]"
                            : "bg-[#540d19]/90 border-[#e06a7a]/50 text-[#ffd6dc]"
                        }`}
                      >
                        {lanStatus.playersAllowed ? (
                          <>
                            <ShieldCheck className="w-3.5 h-3.5" />
                            <span>{t.rollsEnabled}</span>
                          </>
                        ) : (
                          <>
                            <ShieldAlert className="w-3.5 h-3.5" />
                            <span>{t.rollsPaused}</span>
                          </>
                        )}
                      </button>
                      <p className="text-[11px] text-[#e3cbb0]/90 leading-snug">
                        {t.firewallHint}
                      </p>
                    </div>
                  </div>

                  {/* Connected Players */}
                  <div className="space-y-1.5">
                    <div className="flex items-center gap-1.5 text-[11px] font-semibold text-[#c6b092]">
                      <Users className="w-3.5 h-3.5 text-[#ebd094]" />
                      <span>{t.connectedPlayers(lanStatus.players.length)}</span>
                    </div>
                    {lanStatus.players.length === 0 ? (
                      <p className="text-[11px] text-[#8f775d] italic">
                        {t.nobodyConnected}
                      </p>
                    ) : (
                      <div className="flex flex-wrap gap-1.5">
                        {lanStatus.players.map((p) => (
                          <span
                            key={p.id}
                            className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[#160c07] border border-[#c79a4b]/35 text-xs font-medium text-[#f6ebd8]"
                          >
                            <span
                              className="w-2.5 h-2.5 rounded-full"
                              style={{ backgroundColor: p.color }}
                            />
                            {p.name}
                          </span>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              )}
            </section>
          </>
        )}

        {activeTab === "history" && (
          <section className="space-y-2.5">
            <div className="flex items-center justify-between">
              <span className="font-tabletop text-xs font-bold tracking-wide text-[#e8d5b8]">
                {t.sessionHistoryTitle}
              </span>
              {history.length > 0 && (
                <button
                  type="button"
                  onClick={() => void handleClearHistory()}
                  className="text-[11px] text-[#e67c8a] hover:text-[#ffb4be] flex items-center gap-1 cursor-pointer"
                >
                  <Trash2 className="w-3 h-3" />
                  {t.clearAll}
                </button>
              )}
            </div>

            {history.length === 0 ? (
              <div className="text-center py-12 text-[#9d856a] text-xs italic">
                {t.noRollsYet}
              </div>
            ) : (
              <div className="space-y-2">
                {history.map((item) => (
                  <div
                    key={item.id}
                    className={`rounded-xl wood-panel p-3 flex items-center justify-between gap-3 ${
                      item.isCrit
                        ? "!border-[#f0cf7b]"
                        : item.isFumble
                        ? "!border-[#c9384a]"
                        : ""
                    }`}
                  >
                    <div className="min-w-0 space-y-1">
                      <div className="flex items-center gap-1.5">
                        <span
                          className="w-5 h-5 rounded-full inline-flex items-center justify-center text-white shrink-0 ring-1 ring-[#ebd094]/50"
                          style={{ backgroundColor: item.rollerColor }}
                        >
                          {item.source === "dm" ? (
                            <Crown className="w-3 h-3" />
                          ) : (
                            <Smartphone className="w-3 h-3" />
                          )}
                        </span>
                        <span className="text-xs font-bold text-[#f6ebd8] truncate">
                          {item.rollerName}
                        </span>
                        {item.label && (
                          <span className="text-[10px] px-1.5 py-0.5 rounded bg-[#460c16] border border-[#c79a4b]/30 text-[#ebd094] truncate">
                            {item.label}
                          </span>
                        )}
                      </div>
                      <div className="text-[11px] text-[#bca485]">
                        {item.notation} ·{" "}
                        {item.dice.map((d, i) => (
                          <span
                            key={i}
                            className={`mr-1 ${
                              d.dropped
                                ? "line-through text-[#78624d]"
                                : "text-[#f6ebd8] font-semibold"
                            }`}
                          >
                            {d.value}
                          </span>
                        ))}
                        {item.modifier !== 0 && (
                          <span className="text-[#ebd094] font-semibold">
                            ({formatModifier(item.modifier)})
                          </span>
                        )}
                      </div>
                    </div>

                    <div className="text-right shrink-0">
                      <div
                        className={`font-tabletop text-2xl font-black tabular-nums leading-none ${
                          item.isCrit
                            ? "text-[#f5d47a]"
                            : item.isFumble
                            ? "text-[#e65c6c]"
                            : "text-[#fdf3df]"
                        }`}
                      >
                        {item.total}
                      </div>
                      <div className="text-[10px] text-[#9b8267] mt-0.5">
                        {new Date(item.timestamp).toLocaleTimeString([], {
                          hour: "2-digit",
                          minute: "2-digit",
                        })}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>
        )}
      </main>
    </div>
  );
}
