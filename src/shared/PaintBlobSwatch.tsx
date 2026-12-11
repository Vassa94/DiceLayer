import { Check } from "lucide-react";

/**
 * 8 distinct organic paint-dab / palette-blob paths (viewBox 0 0 40 40)
 * so every color swatch looks like a real glossy dab of tabletop paint
 * resting on the wood surface rather than a flat geometric circle.
 */
const BLOB_PATHS = [
  "M20.5 4.2C27.4 3.5 34.8 8.3 35.9 15.6C37 22.8 32.8 32.4 25.4 35.1C18.1 37.8 8.9 34.5 5.4 27.6C1.9 20.7 4.7 11.4 10.6 7.1C13.6 4.9 17 4.5 20.5 4.2Z",
  "M18.8 4.6C25.9 3.2 33.4 6.9 35.7 13.8C38 20.6 34.5 29.8 28.1 34.1C21.7 38.4 11.4 36.2 6.8 29.9C2.3 23.7 3.7 13.9 9.2 8.7C12 6 15.2 5.3 18.8 4.6Z",
  "M22.1 4.4C29.1 5.3 35.4 10.9 35.8 18.2C36.2 25.4 30.8 33.1 23.6 35.4C16.5 37.7 8.1 33.8 5.1 26.8C2.1 19.7 5.6 10.5 12.1 6.7C15.3 4.8 18.7 4 22.1 4.4Z",
  "M19.4 4.1C26.8 3.9 34.1 8.8 36 16.1C37.9 23.4 33.1 31.8 26.1 35C19.2 38.2 9.8 35.4 5.9 28.6C2 21.8 4.4 12.1 10.4 7.4C13.2 5.2 16 4.2 19.4 4.1Z",
  "M21.6 4.5C28.4 4.9 35 10.1 35.9 17.3C36.8 24.5 31.7 32.9 24.5 35.3C17.4 37.7 9.2 34.6 5.6 27.9C2.1 21.2 4.8 11.6 11.1 7.2C14.2 5 18 4.3 21.6 4.5Z",
  "M18.2 4.8C25.3 3.4 33.7 7.6 35.9 14.8C38.1 22 33.9 30.9 27.1 34.7C20.4 38.4 10.8 35.8 6.4 29.3C2 22.8 4.1 12.9 9.9 8C12.5 5.8 15 5.4 18.2 4.8Z",
  "M21 4.2C28 4.1 34.9 9.4 35.9 16.7C36.9 24 32.1 32.3 25 35.1C17.9 37.9 8.9 34.9 5.3 28.1C1.7 21.3 4.9 11.4 11.2 7.1C14.3 4.9 17.6 4.2 21 4.2Z",
  "M19.8 4.5C27 3.8 34.4 8.7 36 16C37.6 23.2 32.9 32.1 25.8 35.1C18.7 38.1 9.5 35 5.8 28.2C2.1 21.4 4.5 11.9 10.5 7.3C13.5 5.1 16.5 4.8 19.8 4.5Z",
];

function shadeHex(hex: string, factor: number): string {
  const clean = hex.replace("#", "");
  if (clean.length !== 6) return hex;
  const r = parseInt(clean.slice(0, 2), 16);
  const g = parseInt(clean.slice(2, 4), 16);
  const b = parseInt(clean.slice(4, 6), 16);
  const clamp = (v: number) => Math.max(0, Math.min(255, Math.round(v)));
  const nr = clamp(r * factor);
  const ng = clamp(g * factor);
  const nb = clamp(b * factor);
  return `#${nr.toString(16).padStart(2, "0")}${ng
    .toString(16)
    .padStart(2, "0")}${nb.toString(16).padStart(2, "0")}`;
}

function tintHex(hex: string, mixWhite: number): string {
  const clean = hex.replace("#", "");
  if (clean.length !== 6) return hex;
  const r = parseInt(clean.slice(0, 2), 16);
  const g = parseInt(clean.slice(2, 4), 16);
  const b = parseInt(clean.slice(4, 6), 16);
  const clamp = (v: number) => Math.max(0, Math.min(255, Math.round(v)));
  const nr = clamp(r + (255 - r) * mixWhite);
  const ng = clamp(g + (255 - g) * mixWhite);
  const nb = clamp(b + (255 - b) * mixWhite);
  return `#${nr.toString(16).padStart(2, "0")}${ng
    .toString(16)
    .padStart(2, "0")}${nb.toString(16).padStart(2, "0")}`;
}

interface PaintBlobSwatchProps {
  hex: string;
  title: string;
  index: number;
  selected: boolean;
  onClick: () => void;
  size?: "sm" | "lg";
  showCheck?: boolean;
}

export function PaintBlobSwatch({
  hex,
  title,
  index,
  selected,
  onClick,
  size = "sm",
  showCheck = false,
}: PaintBlobSwatchProps) {
  const path = BLOB_PATHS[index % BLOB_PATHS.length];
  const gradId = `paint-blob-${size}-${index}-${hex.replace("#", "")}`;
  const light = tintHex(hex, 0.32);
  const dark = shadeHex(hex, 0.52);

  return (
    <button
      type="button"
      title={title}
      aria-label={title}
      aria-pressed={selected}
      onClick={onClick}
      className={`relative inline-flex items-center justify-center transition-transform duration-150 cursor-pointer focus:outline-none ${
        size === "lg" ? "w-14 h-12" : "w-7 h-7"
      } ${
        selected
          ? "scale-115 drop-shadow-[0_0_6px_rgba(243,217,153,0.75)]"
          : "opacity-85 hover:opacity-100 hover:scale-105"
      }`}
    >
      <svg
        viewBox="0 0 40 40"
        className="w-full h-full overflow-visible"
        aria-hidden="true"
      >
        <defs>
          <radialGradient id={gradId} cx="35%" cy="30%" r="70%">
            <stop offset="0%" stopColor={light} />
            <stop offset="52%" stopColor={hex} />
            <stop offset="100%" stopColor={dark} />
          </radialGradient>
        </defs>

        {/* Grounded paint-thickness shadow on dark wood */}
        <path
          d={path}
          transform="translate(0.9, 1.8)"
          fill="rgba(0, 0, 0, 0.55)"
        />

        {/* Selected brass halo */}
        {selected && (
          <path
            d={path}
            fill="none"
            stroke="#f5dc99"
            strokeWidth="3.2"
            strokeLinejoin="round"
          />
        )}

        {/* Thick acrylic/enamel paint body */}
        <path
          d={path}
          fill={`url(#${gradId})`}
          stroke={selected ? "#23140c" : "rgba(235, 208, 148, 0.25)"}
          strokeWidth={selected ? "1.1" : "0.7"}
        />

        {/* Wet-paint primary specular gloss arc */}
        <path
          d="M12.2 13.8C13.9 10.2 18 8.3 22 8.7C23.5 8.8 24.1 10.3 22.8 11.1C19.6 11.7 16.5 13.3 14.8 16.1C13.8 17.5 11.5 15.6 12.2 13.8Z"
          fill="rgba(255, 250, 240, 0.48)"
        />

        {/* Secondary tiny wet gloss dot */}
        <ellipse
          cx="11.6"
          cy="19.6"
          rx="1.5"
          ry="2.2"
          transform="rotate(-14 11.6 19.6)"
          fill="rgba(255, 250, 240, 0.34)"
        />

        {/* Subtle impasto ridge along bottom-right curve */}
        <path
          d="M29.5 23.5C28.8 27.6 25.4 31 21 32.1"
          fill="none"
          stroke="rgba(255, 240, 215, 0.16)"
          strokeWidth="1.5"
          strokeLinecap="round"
        />
      </svg>

      {showCheck && selected && (
        <Check className="w-4 h-4 text-white drop-shadow-[0_1px_3px_rgba(0,0,0,0.85)] absolute pointer-events-none" />
      )}
    </button>
  );
}
