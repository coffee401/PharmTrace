import { SITE } from "../site.ts";

export function Wordmark({ size = 24, className = "", title = SITE.name }: { size?: number; className?: string; title?: string }) {
  return (
    <span className={`inline-flex items-center gap-[0.3em] whitespace-nowrap font-bold leading-none tracking-[-0.035em] ${className}`} style={{ fontFamily: "Georgia, 'Times New Roman', serif", fontSize: Math.round(size * 0.8) }} aria-label={title} role="img">
      <RingMark size={size} />
      <span aria-hidden="true">{SITE.name}</span>
    </span>
  );
}

/** Inline the small sign so opening the search overlay never needs an image request. */
export function RingMark({ className = "", spinning = false, size }: { className?: string; spinning?: boolean; size?: number }) {
  return (
    <svg viewBox="0 0 48 48" aria-hidden="true" width={size} height={size} className={className} style={spinning ? { animation: "spin-slow 1.1s linear infinite" } : undefined}>
      <rect width="48" height="48" rx="10" fill="#0f5953" />
      <path transform="rotate(-45 24 18.5)" fill="#fffdf7" fillRule="evenodd" d="M17 11h14a7.5 7.5 0 0 1 0 15H17a7.5 7.5 0 0 1 0-15Zm0 3.5a4 4 0 0 0 0 8h7v-8Z" />
      <path d="M8 32q9 0 16 5.5Q31 32 40 32" fill="none" stroke="#fffdf7" strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}
