import { cn } from "@/lib/utils";

const LETTERS = ["P", "R", "O", "P", "E", "L"];

/**
 * PROPEL in solid white, launched one letter at a time. Each letter shoots up
 * from below the screen on white booster lines drawn from its own bottom edge
 * (the P's stem, the R's stem and leg, the O's curve), fast at first, then eases to
 * a stop in the middle while its booster burns out. The next letter leaves
 * 0.3s after the one before, so the word is complete at about 2.7s.
 * Plays only as the first-visit intro (see app/layout.tsx).
 */
export function PropelLaunch({ size = "screen" }: { size?: "screen" | "panel" }) {
  return (
    <span
      aria-hidden
      className={cn(
        "flex font-display leading-none font-extrabold tracking-[-0.04em] text-white uppercase select-none",
        size === "screen" ? "text-[clamp(4rem,19vw,20rem)]" : "text-[clamp(3rem,12vw,9rem)]",
      )}
    >
      {LETTERS.map((letter, i) => (
        <span
          key={i}
          className="propel-letter"
          style={{ "--i": i } as React.CSSProperties}
        >
          {letter}
          <span className="propel-booster">{letter}</span>
        </span>
      ))}
    </span>
  );
}

