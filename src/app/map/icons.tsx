import type { SVGProps } from "react";

const paths = {
  layers:
    "M12 3 2 8.5 12 14l10-5.5L12 3Zm-8.6 9.2L12 17l8.6-4.8M3.4 15.7 12 20.5l8.6-4.8",
  map: "M9 4 3 6.5v13.5L9 17.5l6 2.5 6-2.5V4l-6 2.5L9 4Zm0 0v13.5m6-11V20",
  cube: "M12 2.8 3.5 7.4v9.2L12 21.2l8.5-4.6V7.4L12 2.8Zm0 0v0M3.8 7.6 12 12l8.2-4.4M12 12v9",
  globe:
    "M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18Zm0-18c2.4 2.5 3.6 5.5 3.6 9S14.4 18.5 12 21m0-18C9.6 5.5 8.4 8.5 8.4 12s1.2 6.5 3.6 9M3.5 9h17M3.5 15h17",
  plus: "M12 5v14M5 12h14",
  minus: "M5 12h14",
  reset: "M4 12a8 8 0 1 0 2.4-5.7M4 4v4.5h4.5",
  compass: "m12 3 3.5 9L12 21l-3.5-9L12 3Z",
  sun: "M12 16.5a4.5 4.5 0 1 0 0-9 4.5 4.5 0 0 0 0 9ZM12 2v2m0 16v2M4.2 4.2l1.4 1.4m12.8 12.8 1.4 1.4M2 12h2m16 0h2M4.2 19.8l1.4-1.4M18.4 5.6l1.4-1.4",
  moon: "M20.5 14.2A8.5 8.5 0 1 1 9.8 3.5a6.8 6.8 0 0 0 10.7 10.7Z",
  search: "M10.8 18.1a7.3 7.3 0 1 0 0-14.6 7.3 7.3 0 0 0 0 14.6ZM21 21l-5-5",
  close: "M6 6l12 12M18 6 6 18",
  table: "M3.5 5h17v14h-17V5Zm0 4.7h17M3.5 14.3h17M9.5 9.7V19",
  chevronUp: "m6 15 6-6 6 6",
  check: "m5 12.5 4.5 4.5L19 7.5",
  expand: "M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5",
  chevronDown: "m6 9 6 6 6-6",
  // a column that can be sorted but is not
  sort: "m8 9.5 4-4 4 4M8 14.5l4 4 4-4",
  download: "M12 4v11m0 0-4.5-4.5M12 15l4.5-4.5M4.5 19.5h15",
  back: "M15 5l-7 7 7 7",
  pin: "M12 21s7-6.1 7-11.5a7 7 0 1 0-14 0C5 14.9 12 21 12 21Zm0-8.6a2.9 2.9 0 1 0 0-5.8 2.9 2.9 0 0 0 0 5.8Z",
  filter: "M4 6h16M7 12h10M10 18h4",
  calendar:
    "M5 5h14a1 1 0 0 1 1 1v13a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V6a1 1 0 0 1 1-1Zm-1 5h16M8 3v4M16 3v4",
  chevL: "M15 6l-6 6 6 6",
  chevR: "M9 6l6 6-6 6",
  clock: "M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18Zm0-13v4.5l3 2",
  depth: "M12 4v13m0 0-4-4m4 4 4-4M5 20h14",
  wave: "M2 12h3l2-6 3 12 3-15 3 15 2-6h4",
  dam: "M3 20h18M5 20V9l4-3h6l4 3v11M9 20v-6h6v6",
  // a reservoir: still water (instrument list, beside the dam's own icon)
  water: "M3 8c2-1.8 4-1.8 6 0s4 1.8 6 0 4-1.8 6 0M3 13c2-1.8 4-1.8 6 0s4 1.8 6 0 4-1.8 6 0M3 18c2-1.8 4-1.8 6 0s4 1.8 6 0 4-1.8 6 0",
  // PGA per station: bars of differing height on a base line, the tallest marked (event detail tab)
  bars: "M4 20h16M6.5 20v-6M11 20V9M15.5 20v-8.5M19.5 20v-4M11 5.5v.01",
  // response spectrum: one curve rising to a peak and falling away, over its axes (event detail tab)
  spectrum: "M3.5 3.5v17h17M6 17c2.2 0 2.8-10 5.5-10S14.5 15 20 15.5",
  info: "M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18Zm0-5v-4.5M12 8h.01",
  mouse: "M12 3a6 6 0 0 0-6 6v6a6 6 0 0 0 12 0V9a6 6 0 0 0-6-6ZM12 7v3",
  shapes:
    "M7 10.5a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7ZM14 13.5h6.5V20H14v-6.5ZM17.25 3.5 21 10h-7.5l3.75-6.5ZM7 13.5 10.5 20h-7L7 13.5Z",
} as const;

export type IconName = keyof typeof paths;

export function Icon({
  name,
  ...rest
}: { name: IconName } & SVGProps<SVGSVGElement>) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.8}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      {...rest}
    >
      <path d={paths[name]} />
    </svg>
  );
}

/** Level marker: shape carries the level so it never relies on colour alone. */
export function LevelGlyph({
  level,
  size = 12,
}: {
  level: "normal" | "watch" | "alarm" | "offline";
  size?: number;
}) {
  const common = {
    width: size,
    height: size,
    viewBox: "0 0 12 12",
    "aria-hidden": true as const,
    className: `glyph glyph--${level}`,
  };
  // every level is a circle (the user's call); offline is the hollow one, the rest differ by colour and label
  if (level !== "offline")
    return (
      <svg {...common}>
        <circle cx="6" cy="6" r="4.6" />
      </svg>
    );
  return (
    <svg {...common}>
      <circle cx="6" cy="6" r="4" fill="none" strokeWidth="1.6" />
    </svg>
  );
}
