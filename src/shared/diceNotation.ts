import type { DiceTerm, DieOutcome, DieType, RollMode, RollRequest, RollResult } from "./types";
import { TRANSLATIONS, type Locale } from "./i18n";

export function dieSides(die: DieType): number {
  return Number(die.slice(1));
}

/**
 * Formats a human-readable dice notation string like "1d20 + 5" or "2d20 (Advantage) + 3".
 */
export function formatNotation(
  dice: DiceTerm[],
  modifier: number,
  mode: RollMode,
  locale: Locale = "es"
): string {
  const valid = dice.filter((d) => d.count > 0);
  if (valid.length === 0) return "";

  const t = TRANSLATIONS[locale] ?? TRANSLATIONS.es;
  const isSingleD20WithMode =
    mode !== "normal" &&
    valid.length === 1 &&
    valid[0].die === "d20" &&
    valid[0].count === 1;

  let base: string;
  if (isSingleD20WithMode) {
    base =
      mode === "advantage"
        ? `2d20 (${t.advantage})`
        : `2d20 (${t.disadvantage})`;
  } else {
    base = valid.map((d) => `${d.count}${d.die}`).join(" + ");
  }

  if (modifier > 0) return `${base} + ${modifier}`;
  if (modifier < 0) return `${base} - ${Math.abs(modifier)}`;
  return base;
}

/**
 * Builds the dice list to hand to @3d-dice/dice-box.
 * For d20 with advantage/disadvantage on a single d20, rolls 2d20 so both dice physically roll.
 */
export function buildDiceBoxNotations(
  dice: DiceTerm[],
  mode: RollMode
): string[] {
  const valid = dice.filter((d) => d.count > 0);
  if (
    mode !== "normal" &&
    valid.length === 1 &&
    valid[0].die === "d20" &&
    valid[0].count === 1
  ) {
    return ["2d20"];
  }
  return valid.map((d) => `${d.count}${d.die}`);
}

/**
 * Computes a complete RollResult from raw individual die outcomes returned by DiceBox.
 */
export function computeRollResult(
  request: RollRequest,
  rawDice: DieOutcome[],
  locale: Locale = "es"
): RollResult {
  const outcomes: DieOutcome[] = rawDice.map((d) => ({ ...d, dropped: false }));

  const isAdvDis =
    request.mode !== "normal" &&
    outcomes.length === 2 &&
    outcomes[0].die === "d20" &&
    outcomes[1].die === "d20";

  if (isAdvDis) {
    if (request.mode === "advantage") {
      if (outcomes[0].value >= outcomes[1].value) {
        outcomes[1].dropped = true;
      } else {
        outcomes[0].dropped = true;
      }
    } else if (request.mode === "disadvantage") {
      if (outcomes[0].value <= outcomes[1].value) {
        outcomes[1].dropped = true;
      } else {
        outcomes[0].dropped = true;
      }
    }
  }

  const kept = outcomes.filter((d) => !d.dropped);
  const diceTotal = kept.reduce((acc, d) => acc + d.value, 0);
  const total = diceTotal + request.modifier;

  const keptD20s = kept.filter((d) => d.die === "d20");
  const isCrit = keptD20s.length === 1 && keptD20s[0].value === 20;
  const isFumble = keptD20s.length === 1 && keptD20s[0].value === 1;

  return {
    id: request.id,
    rollerName: request.rollerName,
    rollerColor: request.rollerColor,
    source: request.source,
    notation: formatNotation(request.dice, request.modifier, request.mode, locale),
    dice: outcomes,
    diceTotal,
    modifier: request.modifier,
    total,
    mode: request.mode,
    label: request.label,
    isCrit,
    isFumble,
    timestamp: Date.now(),
  };
}

export function formatModifier(mod: number): string {
  if (mod > 0) return `+${mod}`;
  return `${mod}`;
}
