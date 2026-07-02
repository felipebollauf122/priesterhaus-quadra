/**
 * Decorative Oktoberfest banner — hand-drawn SVG beer steins, pretzel and hops
 * on an enamel-plaque strip. Purely ornamental (aria-hidden). Replaces the old
 * "Casa do Padre + clock" LED panel in the header.
 */
export function OktoberfestBanner() {
  return (
    <div
      aria-hidden
      className="mx-auto mt-4 flex max-w-[19rem] items-center justify-center gap-5 rounded-full border border-madeira-3 bg-madeira/70 px-5 py-2.5 shadow-[inset_0_1px_0_rgba(255,255,255,0.05),0_4px_12px_rgba(0,0,0,0.4)]"
    >
      <Hops />
      <Stein />
      <Pretzel />
      <Stein flip />
      <Hops />
    </div>
  );
}

/** Clinking beer stein (caneca de chopp com espuma). */
function Stein({ flip = false }: { flip?: boolean }) {
  return (
    <svg
      width="30"
      height="34"
      viewBox="0 0 30 34"
      fill="none"
      className="shrink-0"
      style={{ transform: flip ? "scaleX(-1) rotate(8deg)" : "rotate(-8deg)" }}
    >
      {/* mug body */}
      <rect x="5" y="10" width="15" height="21" rx="2.5" fill="#E8A54B" stroke="#F2E8D5" strokeWidth="1.6" />
      {/* beer line + fill shading */}
      <rect x="6.5" y="13" width="12" height="16.5" rx="1.5" fill="#C77E2E" opacity="0.55" />
      {/* foam */}
      <path d="M4.5 11c1-3 4-3 5-1 1-2.4 4.2-2.4 5.2 0 1-2.2 4-1.8 4.8 1z" fill="#F5EFDD" stroke="#F2E8D5" strokeWidth="1" strokeLinejoin="round" />
      {/* handle */}
      <path d="M20 15c4 0 6 2 6 5s-2 5-6 5" stroke="#F2E8D5" strokeWidth="1.8" fill="none" strokeLinecap="round" />
    </svg>
  );
}

/** Bavarian pretzel (brezel). */
function Pretzel() {
  return (
    <svg width="30" height="28" viewBox="0 0 30 28" fill="none" className="shrink-0">
      <path
        d="M15 6c-3-5-11-4-11 3 0 5 5 8 11 12 6-4 11-7 11-12 0-7-8-8-11-3z"
        fill="none"
        stroke="#C77E2E"
        strokeWidth="3"
        strokeLinecap="round"
      />
      <path
        d="M9 8c3 3 9 9 12 12M21 8C18 11 12 17 9 20"
        stroke="#C77E2E"
        strokeWidth="3"
        strokeLinecap="round"
      />
      {/* salt flecks */}
      <g fill="#F2E8D5">
        <circle cx="11" cy="9" r="0.9" />
        <circle cx="19" cy="9" r="0.9" />
        <circle cx="15" cy="16" r="0.9" />
      </g>
    </svg>
  );
}

/** Hop cone (lúpulo). */
function Hops() {
  return (
    <svg width="16" height="30" viewBox="0 0 16 30" fill="none" className="shrink-0">
      <path d="M8 2v6" stroke="#6B7B4A" strokeWidth="1.5" strokeLinecap="round" />
      <g fill="#8CA05E" stroke="#6B7B4A" strokeWidth="0.8">
        <path d="M8 7c-4 1-6 4-5 8 3 0 6-2 6-5z" />
        <path d="M8 7c4 1 6 4 5 8-3 0-6-2-6-5z" />
        <path d="M8 13c-3.5 1-5 4-4 7.5 2.6 0 5-1.8 5-4.5z" />
        <path d="M8 13c3.5 1 5 4 4 7.5-2.6 0-5-1.8-5-4.5z" />
        <path d="M8 19c-2.6 1-3.6 3.4-2.8 6 2 0 3.8-1.5 3.8-3.6z" />
        <path d="M8 19c2.6 1 3.6 3.4 2.8 6-2 0-3.8-1.5-3.8-3.6z" />
      </g>
    </svg>
  );
}
