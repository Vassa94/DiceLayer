import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  Dices,
  Wifi,
  WifiOff,
  User,
  RotateCcw,
  Sparkles,
  Skull,
  ShieldAlert,
  History,
  Globe,
} from "lucide-react";
import type {
  ClientWsMessage,
  DiceTerm,
  DieType,
  RollMode,
  RollResult,
  ServerWsMessage,
} from "../shared/types";
import { ALL_DICE_TYPES, DICE_COLOR_PRESETS } from "../shared/colors";
import { PaintBlobSwatch } from "../shared/PaintBlobSwatch";
import { formatModifier, formatNotation } from "../shared/diceNotation";
import {
  getInitialLocale,
  LOCALE_OPTIONS,
  saveLocale,
  TRANSLATIONS,
  type Locale,
} from "../shared/i18n";

const STORAGE_NAME_KEY = "dicelayer_player_name";
const STORAGE_COLOR_KEY = "dicelayer_player_color";

export function MobileApp() {
  const [locale, setLocale] = useState<Locale>(() => getInitialLocale());
  const t = TRANSLATIONS[locale];
  const localeRef = useRef<Locale>(locale);
  useEffect(() => {
    localeRef.current = locale;
  }, [locale]);

  const changeLocale = (next: Locale) => {
    setLocale(next);
    saveLocale(next);
  };

  const savedName =
    typeof window !== "undefined"
      ? window.localStorage.getItem(STORAGE_NAME_KEY) || ""
      : "";
  const savedColor =
    typeof window !== "undefined"
      ? window.localStorage.getItem(STORAGE_COLOR_KEY) ||
        DICE_COLOR_PRESETS[3].hex
      : DICE_COLOR_PRESETS[3].hex;

  const [playerName, setPlayerName] = useState<string>(savedName);
  const [playerColor, setPlayerColor] = useState<string>(savedColor);
  const [editingProfile, setEditingProfile] = useState<boolean>(
    savedName.trim().length === 0
  );

  // Connection state
  const wsRef = useRef<WebSocket | null>(null);
  const reconnectTimerRef = useRef<number | null>(null);
  const [connected, setConnected] = useState<boolean>(false);
  const [playersAllowed, setPlayersAllowed] = useState<boolean>(true);
  const [statusBanner, setStatusBanner] = useState<string | null>(null);
  const [pendingRollId, setPendingRollId] = useState<string | null>(null);
  const [myLastResult, setMyLastResult] = useState<RollResult | null>(null);
  const [history, setHistory] = useState<RollResult[]>([]);
  const [showHistory, setShowHistory] = useState<boolean>(false);

  // Dice builder state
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
  const [label, setLabel] = useState<string>("");

  const profileRef = useRef({ name: playerName, color: playerColor });
  useEffect(() => {
    profileRef.current = { name: playerName, color: playerColor };
  }, [playerName, playerColor]);

  const sendMessage = useCallback((msg: ClientWsMessage) => {
    const ws = wsRef.current;
    if (ws && ws.readyState === WebSocket.OPEN) {
      ws.send(JSON.stringify(msg));
    }
  }, []);

  // WebSocket lifecycle with auto-reconnect
  useEffect(() => {
    let unmounted = false;

    const connect = () => {
      if (unmounted) return;
      const protocol = window.location.protocol === "https:" ? "wss:" : "ws:";
      const wsUrl = `${protocol}//${window.location.host}/ws`;
      const ws = new WebSocket(wsUrl);
      wsRef.current = ws;

      ws.onopen = () => {
        if (unmounted) return;
        setConnected(true);
        setStatusBanner(null);
        const { name, color } = profileRef.current;
        if (name.trim()) {
          ws.send(
            JSON.stringify({
              type: "register",
              name: name.trim(),
              color,
            } satisfies ClientWsMessage)
          );
        }
      };

      ws.onmessage = (event) => {
        try {
          const msg = JSON.parse(String(event.data)) as ServerWsMessage;
          if (msg.type === "welcome") {
            setPlayersAllowed(msg.playersAllowed);
            setHistory(msg.history || []);
          } else if (msg.type === "players_allowed") {
            setPlayersAllowed(msg.allowed);
          } else if (msg.type === "roll_queued") {
            setPendingRollId(msg.request.id);
          } else if (msg.type === "roll_result") {
            setHistory((prev) => {
              if (prev.some((r) => r.id === msg.result.id)) return prev;
              return [msg.result, ...prev].slice(0, 30);
            });
            setPendingRollId((cur) => {
              if (cur === msg.result.id) {
                setMyLastResult(msg.result);
                return null;
              }
              return cur;
            });
          } else if (msg.type === "error") {
            setPendingRollId(null);
            const curT = TRANSLATIONS[localeRef.current];
            const localized =
              msg.code === "players_paused"
                ? curT.wsErrPaused
                : msg.code === "invalid_dice"
                ? curT.wsErrInvalidDice
                : msg.code === "invalid_message"
                ? curT.wsErrInvalidMsg
                : msg.message;
            setStatusBanner(localized);
            window.setTimeout(() => setStatusBanner(null), 4000);
          }
        } catch {
          // Ignore malformed message
        }
      };

      ws.onclose = () => {
        if (unmounted) return;
        setConnected(false);
        reconnectTimerRef.current = window.setTimeout(connect, 2000);
      };

      ws.onerror = () => {
        ws.close();
      };
    };

    connect();

    return () => {
      unmounted = true;
      if (reconnectTimerRef.current !== null) {
        window.clearTimeout(reconnectTimerRef.current);
      }
      wsRef.current?.close();
    };
  }, []);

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

  const saveProfile = (e?: React.FormEvent) => {
    e?.preventDefault();
    const trimmed = playerName.trim();
    if (!trimmed) {
      setStatusBanner(t.enterNameError);
      return;
    }
    window.localStorage.setItem(STORAGE_NAME_KEY, trimmed);
    window.localStorage.setItem(STORAGE_COLOR_KEY, playerColor);
    setPlayerName(trimmed);
    setEditingProfile(false);
    setStatusBanner(null);
    sendMessage({ type: "register", name: trimmed, color: playerColor });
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

  const handleRoll = () => {
    if (!connected || !playersAllowed || diceTerms.length === 0) return;
    sendMessage({
      type: "roll",
      dice: diceTerms,
      modifier,
      mode: canUseAdvDis ? mode : "normal",
      label: label.trim() || undefined,
    });
  };

  // Profile setup screen (Handcrafted Mahogany & Velvet Card)
  if (editingProfile) {
    return (
      <div className="min-h-screen wood-bg text-[#f6ebd8] flex items-center justify-center p-5">
        <form
          onSubmit={saveProfile}
          className="relative w-full max-w-sm wood-panel rounded-2xl p-6 flex flex-col gap-5"
        >
          <span className="brass-rivet absolute top-3 left-3 pointer-events-none" />
          <span className="brass-rivet absolute top-3 right-3 pointer-events-none" />
          <span className="brass-rivet absolute bottom-3 left-3 pointer-events-none" />
          <span className="brass-rivet absolute bottom-3 right-3 pointer-events-none" />

          {/* Language switcher inside onboarding */}
          <div className="flex justify-end">
            <div className="relative flex items-center">
              <Globe className="w-3.5 h-3.5 text-[#c79a4b] absolute left-2.5 pointer-events-none" />
              <select
                aria-label={t.languageLabel}
                value={locale}
                onChange={(e) => changeLocale(e.target.value as Locale)}
                className="pl-7 pr-2.5 py-1 rounded-md wood-input text-xs"
              >
                {LOCALE_OPTIONS.map((opt) => (
                  <option
                    key={opt.code}
                    value={opt.code}
                    className="bg-[#1f120b]"
                  >
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="text-center space-y-1.5">
            <div
              className="w-14 h-14 mx-auto rounded-2xl flex items-center justify-center shadow-lg border-2 border-[#ebd094]/60"
              style={{ backgroundColor: playerColor }}
            >
              <Dices className="w-7 h-7 text-white" />
            </div>
            <h1 className="font-tabletop text-2xl font-bold tracking-wide text-[#fbf0dc]">
              DiceLayer
            </h1>
            <p className="text-xs text-[#c6b092]">{t.mobileProfileSubtitle}</p>
          </div>

          <div className="space-y-2">
            <label className="block text-xs font-semibold text-[#dfcaa9]">
              {t.playerNameLabel}
            </label>
            <input
              type="text"
              autoFocus
              value={playerName}
              onChange={(e) => setPlayerName(e.target.value)}
              placeholder={t.playerNamePlaceholder}
              maxLength={28}
              className="w-full px-4 py-3 rounded-xl wood-input text-base"
            />
          </div>

          <div className="space-y-2">
            <label className="block text-xs font-semibold text-[#dfcaa9]">
              {t.yourDiceColor}
            </label>
            <div className="grid grid-cols-4 gap-2 place-items-center velvet-tray rounded-xl px-3 py-3">
              {DICE_COLOR_PRESETS.map((c, idx) => (
                <PaintBlobSwatch
                  key={c.hex}
                  hex={c.hex}
                  index={idx}
                  title={t.colorNames[c.hex] ?? c.name}
                  selected={playerColor === c.hex}
                  onClick={() => setPlayerColor(c.hex)}
                  size="lg"
                  showCheck
                />
              ))}
            </div>
          </div>

          {statusBanner && (
            <p className="text-xs text-[#f28482] text-center">{statusBanner}</p>
          )}

          <button
            type="submit"
            className="w-full py-3.5 rounded-xl velvet-cta font-tabletop font-bold text-base tracking-wide text-[#fdf3df] transition active:scale-95"
          >
            {t.joinTable}
          </button>
        </form>
      </div>
    );
  }

  return (
    <div className="min-h-screen wood-bg text-[#f6ebd8] flex flex-col max-w-md mx-auto pb-8">
      {/* Sticky Mahogany Header */}
      <header className="px-4 py-3 wood-header flex items-center justify-between gap-2 sticky top-0 z-20">
        <button
          type="button"
          onClick={() => setEditingProfile(true)}
          className="flex items-center gap-2.5 text-left min-w-0"
        >
          <span
            className="w-9 h-9 rounded-full flex items-center justify-center text-white font-bold shadow shrink-0 ring-2 ring-[#ebd094]/60"
            style={{ backgroundColor: playerColor }}
          >
            <User className="w-4 h-4" />
          </span>
          <div className="min-w-0">
            <div className="font-tabletop text-sm font-bold text-[#fbf0dc] truncate">
              {playerName}
            </div>
            <div className="flex items-center gap-1 text-[11px]">
              {connected ? (
                <>
                  <Wifi className="w-3 h-3 text-[#74c69d]" />
                  <span className="text-[#95d5b2]">{t.connectedToTv}</span>
                </>
              ) : (
                <>
                  <WifiOff className="w-3 h-3 text-[#ebd094]" />
                  <span className="text-[#ebd094]">{t.reconnecting}</span>
                </>
              )}
            </div>
          </div>
        </button>

        <div className="flex items-center gap-1.5 shrink-0">
          <div className="relative flex items-center">
            <Globe className="w-3.5 h-3.5 text-[#c79a4b] absolute left-2 pointer-events-none" />
            <select
              aria-label={t.languageLabel}
              value={locale}
              onChange={(e) => changeLocale(e.target.value as Locale)}
              className="pl-6 pr-1.5 py-1.5 rounded-md bg-[#160c07] border border-[#c79a4b]/35 text-[11px] font-semibold text-[#ebd094] focus:outline-none focus:border-[#ebd094]"
            >
              {LOCALE_OPTIONS.map((opt) => (
                <option key={opt.code} value={opt.code} className="bg-[#1f120b]">
                  {opt.short}
                </option>
              ))}
            </select>
          </div>

          <button
            type="button"
            onClick={() => setShowHistory((h) => !h)}
            className={`px-2.5 py-1.5 rounded-md text-xs font-semibold border flex items-center gap-1.5 ${
              showHistory
                ? "bg-[#65111f] border-[#ebd094]/70 text-[#fae7bd]"
                : "bg-[#160c07] border-[#c79a4b]/35 text-[#dfd0b8]"
            }`}
          >
            <History className="w-3.5 h-3.5 text-[#ebd094]" />
            <span>{t.tableHistoryBtn}</span>
          </button>
        </div>
      </header>

      <main className="flex-1 p-4 space-y-4">
        {!playersAllowed && (
          <div className="rounded-xl bg-[#4c0c16] border border-[#c79a4b]/60 p-3 flex items-center gap-2.5 text-[#f7e2b5] text-xs">
            <ShieldAlert className="w-4 h-4 shrink-0 text-[#ebd094]" />
            <span>{t.dmPausedBanner}</span>
          </div>
        )}

        {statusBanner && (
          <div className="rounded-xl bg-[#4c0c16] border border-[#e05b6b]/60 p-3 text-[#ffd4da] text-xs">
            {statusBanner}
          </div>
        )}

        {showHistory ? (
          <section className="space-y-2.5">
            <div className="flex items-center justify-between">
              <h2 className="font-tabletop text-xs font-bold uppercase tracking-wider text-[#d8be98]">
                {t.recentTableRolls}
              </h2>
              <button
                type="button"
                onClick={() => setShowHistory(false)}
                className="text-xs text-[#ebd094] font-semibold"
              >
                {t.backToDice}
              </button>
            </div>
            {history.length === 0 ? (
              <p className="text-center py-10 text-xs text-[#9d856a] italic">
                {t.noRecordedRolls}
              </p>
            ) : (
              history.map((item) => (
                <div
                  key={item.id}
                  className="rounded-xl wood-panel p-3 flex items-center justify-between gap-3"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5">
                      <span
                        className="w-2.5 h-2.5 rounded-full shrink-0 ring-1 ring-[#ebd094]/50"
                        style={{ backgroundColor: item.rollerColor }}
                      />
                      <span className="text-xs font-bold text-[#f6ebd8] truncate">
                        {item.rollerName}
                      </span>
                      {item.label && (
                        <span className="text-[10px] px-1.5 py-0.5 rounded bg-[#460c16] border border-[#c79a4b]/30 text-[#ebd094] truncate">
                          {item.label}
                        </span>
                      )}
                    </div>
                    <div className="text-[11px] text-[#bca485] mt-0.5">
                      {item.notation}
                    </div>
                  </div>
                  <div
                    className={`font-tabletop text-2xl font-black tabular-nums ${
                      item.isCrit
                        ? "text-[#f5d47a]"
                        : item.isFumble
                        ? "text-[#e65c6c]"
                        : "text-[#fdf3df]"
                    }`}
                  >
                    {item.total}
                  </div>
                </div>
              ))
            )}
          </section>
        ) : (
          <>
            {/* Last personal result feedback */}
            {myLastResult && (
              <div
                className={`rounded-xl wood-panel p-4 flex items-center justify-between gap-4 ${
                  myLastResult.isCrit
                    ? "!border-[#f3d27a]"
                    : myLastResult.isFumble
                    ? "!border-[#c9384a]"
                    : ""
                }`}
              >
                <div className="min-w-0 space-y-1">
                  <div className="flex items-center gap-1.5">
                    <span className="text-[11px] font-bold uppercase tracking-wider text-[#cfa862]">
                      {t.yourLastResult}
                    </span>
                    {myLastResult.isCrit && (
                      <Sparkles className="w-4 h-4 text-[#f5d47a]" />
                    )}
                    {myLastResult.isFumble && (
                      <Skull className="w-4 h-4 text-[#e65c6c]" />
                    )}
                  </div>
                  <div className="text-xs text-[#e0c8a4]">
                    {myLastResult.notation} → [
                    {myLastResult.dice
                      .map((d) => (d.dropped ? `~${d.value}~` : `${d.value}`))
                      .join(", ")}
                    ]
                    {myLastResult.modifier !== 0 &&
                      ` ${formatModifier(myLastResult.modifier)}`}
                  </div>
                </div>
                <div
                  className={`font-tabletop text-4xl font-black tabular-nums leading-none ${
                    myLastResult.isCrit
                      ? "text-[#f5d47a]"
                      : myLastResult.isFumble
                      ? "text-[#e65c6c]"
                      : "text-[#fdf3df]"
                  }`}
                >
                  {myLastResult.total}
                </div>
              </div>
            )}

            {/* Crimson Velvet Dice Tray */}
            <section className="relative velvet-tray rounded-2xl px-4 pt-4 pb-5 flex flex-col gap-2.5">
              <span className="brass-rivet absolute top-2.5 left-2.5 pointer-events-none" />
              <span className="brass-rivet absolute top-2.5 right-2.5 pointer-events-none" />
              <span className="brass-rivet absolute bottom-2.5 left-2.5 pointer-events-none" />
              <span className="brass-rivet absolute bottom-2.5 right-2.5 pointer-events-none" />

              <div className="flex items-center justify-between px-1">
                <span className="text-xs font-bold uppercase tracking-wider text-[#e2cba6]">
                  {t.chooseYourDice}
                </span>
                <button
                  type="button"
                  onClick={clearPool}
                  className="text-xs text-[#e2cba6] flex items-center gap-1 active:text-white"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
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
                      className={`relative rounded-xl border p-3 flex flex-col items-center justify-center active:scale-95 transition ${
                        count > 0
                          ? "bg-gradient-to-b from-[#3b2114] to-[#23120a] border-[#ebd094] shadow-md"
                          : "bg-[#22070c]/65 border-[#c79a4b]/30"
                      }`}
                    >
                      <span
                        className={`font-tabletop text-base font-bold uppercase ${
                          count > 0 ? "text-[#f7e1a8]" : "text-[#eedcc0]"
                        }`}
                      >
                        {die}
                      </span>
                      {count > 0 && (
                        <>
                          <span className="absolute -top-2 -right-2 min-w-6 h-6 px-1.5 rounded-full bg-gradient-to-b from-[#f5dc99] to-[#b88635] text-[#1c0f08] border border-[#fff2cf]/70 text-xs font-black flex items-center justify-center shadow">
                            {count}
                          </span>
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              adjustDie(die, -1);
                            }}
                            className="mt-1.5 px-2.5 py-0.5 rounded-md bg-[#140a06]/85 border border-[#c79a4b]/30 text-xs font-bold text-[#d7be98]"
                          >
                            −1
                          </button>
                        </>
                      )}
                    </div>
                  );
                })}

                <button
                  type="button"
                  onClick={() => {
                    setPool({
                      d4: 0,
                      d6: 0,
                      d8: 0,
                      d10: 0,
                      d12: 0,
                      d20: 1,
                      d100: 0,
                    });
                    setMode("normal");
                  }}
                  className="rounded-xl border border-dashed border-[#c79a4b]/45 bg-[#1b0509]/50 p-3 flex flex-col items-center justify-center active:scale-95"
                >
                  <span className="text-[10px] text-[#d8be98] uppercase font-semibold">
                    {t.quickShort}
                  </span>
                  <span className="font-tabletop text-sm font-bold text-[#ebd094]">
                    1d20
                  </span>
                </button>
              </div>
            </section>

            {/* Modifier + Advantage/Disadvantage (Wood Panel) */}
            <section className="wood-panel rounded-2xl p-3.5 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-bold text-[#dfcaa9]">
                  {t.modifier}
                </span>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => setModifier((m) => Math.max(-99, m - 5))}
                    className="px-2.5 py-2 rounded-lg bg-[#160c07] border border-[#c79a4b]/25 text-xs font-bold text-[#cbb597] active:bg-[#2c1910]"
                  >
                    −5
                  </button>
                  <button
                    type="button"
                    onClick={() => setModifier((m) => Math.max(-99, m - 1))}
                    className="px-3 py-2 rounded-lg bg-[#160c07] border border-[#c79a4b]/35 text-sm font-bold text-[#f6ebd8] active:bg-[#2c1910]"
                  >
                    −1
                  </button>
                  <span className="w-12 text-center font-tabletop text-lg font-bold text-[#f2d68d] tabular-nums">
                    {formatModifier(modifier)}
                  </span>
                  <button
                    type="button"
                    onClick={() => setModifier((m) => Math.min(99, m + 1))}
                    className="px-3 py-2 rounded-lg bg-[#160c07] border border-[#c79a4b]/35 text-sm font-bold text-[#f6ebd8] active:bg-[#2c1910]"
                  >
                    +1
                  </button>
                  <button
                    type="button"
                    onClick={() => setModifier((m) => Math.min(99, m + 5))}
                    className="px-2.5 py-2 rounded-lg bg-[#160c07] border border-[#c79a4b]/25 text-xs font-bold text-[#cbb597] active:bg-[#2c1910]"
                  >
                    +5
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-3 gap-1.5 bg-[#140b07] p-1 rounded-xl border border-[#c79a4b]/25">
                {(
                  [
                    ["disadvantage", t.disadvantage],
                    ["normal", t.normal],
                    ["advantage", t.advantage],
                  ] as const
                ).map(([val, text]) => (
                  <button
                    key={val}
                    type="button"
                    disabled={!canUseAdvDis && val !== "normal"}
                    onClick={() => setMode(val)}
                    className={`py-2 rounded-lg text-xs font-bold transition disabled:opacity-35 ${
                      (canUseAdvDis ? mode : "normal") === val
                        ? val === "advantage"
                          ? "bg-[#1f5c3a] border border-[#74c69d]/50 text-[#e8fff1]"
                          : val === "disadvantage"
                          ? "bg-[#7a1625] border border-[#f28482]/50 text-[#ffecee]"
                          : "bg-[#3b2316] border border-[#c79a4b]/45 text-[#f6ebd8]"
                        : "text-[#9d856a]"
                    }`}
                  >
                    {text}
                  </button>
                ))}
              </div>
            </section>

            {/* Optional Label */}
            <section className="space-y-2">
              <input
                type="text"
                value={label}
                onChange={(e) => setLabel(e.target.value)}
                placeholder={t.mobileLabelPlaceholder}
                maxLength={40}
                className="w-full px-3.5 py-2.5 rounded-xl wood-input text-sm"
              />
              <div className="flex flex-wrap gap-1.5">
                {t.quickLabels.map((ql) => (
                  <button
                    key={ql}
                    type="button"
                    onClick={() => setLabel(label === ql ? "" : ql)}
                    className={`px-2.5 py-1 rounded-full text-xs font-medium border ${
                      label === ql
                        ? "bg-[#65111f] border-[#ebd094]/70 text-[#fae7bd]"
                        : "bg-[#190e09] border-[#c79a4b]/25 text-[#b59c7c]"
                    }`}
                  >
                    {ql}
                  </button>
                ))}
              </div>
            </section>

            {/* Launch Roll CTA */}
            <button
              type="button"
              disabled={
                !connected ||
                !playersAllowed ||
                totalDiceCount === 0 ||
                pendingRollId !== null
              }
              onClick={handleRoll}
              className="w-full py-4 px-5 rounded-2xl velvet-cta text-[#fdf3df] font-tabletop font-bold text-base tracking-wide flex items-center justify-center gap-2.5 active:scale-[0.98] disabled:opacity-40 transition"
            >
              <Dices
                className={`w-6 h-6 text-[#f4d996] ${
                  pendingRollId ? "animate-spin" : ""
                }`}
              />
              <span>
                {pendingRollId
                  ? t.rollingOnTv
                  : totalDiceCount > 0
                  ? `${t.rollOnTv} — ${notationPreview}`
                  : t.selectADie}
              </span>
            </button>
          </>
        )}
      </main>
    </div>
  );
}
