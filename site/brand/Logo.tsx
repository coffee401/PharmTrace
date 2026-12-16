import { SITE } from "../site.ts";

export function Wordmark({ size = 24, className = "", title = SITE.name }: { size?: number; className?: string; title?: string }) {
  return (
    <span className={`inline-flex items-center gap-[0.3em] whitespace-nowrap font-bold leading-none tracking-[-0.035em] ${className}`} style={{ fontFamily: "Georgia, 'Times New Roman', serif", fontSize: Math.round(size * 0.8) }} aria-label={title} role="img">
      <img src="/logo.svg" alt="" width={size} height={size} />
      <span aria-hidden="true">{SITE.name}</span>
    </span>
  );
}

/** The compact brand sign doubles as a progress indicator. */
export function RingMark({ className = "", spinning = false }: { className?: string; spinning?: boolean }) {
  return (
    <img src="/logo.svg" alt="" className={className} style={spinning ? { animation: "spin-slow 1.1s linear infinite" } : undefined} />
  );
}
