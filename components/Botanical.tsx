/**
 * Faint gold hop-vine flourish used behind inner-page headers (date and
 * time pickers). Decorative only — hidden from assistive tech.
 */
export function Botanical({ className = "" }: { className?: string }) {
  return (
    <svg
      aria-hidden
      viewBox="0 0 180 180"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.2}
      className={`pointer-events-none absolute right-[-24px] top-[15px] h-[165px] w-[160px] text-amber/20 ${className}`}
    >
      <path d="M168 4C108 29 91 75 75 125M142 18c-25 9-35 26-46 47M128 50c-21 5-32 19-42 36M112 82c-19 6-25 17-31 32" />
      <path d="M136 24c-5-19-19-20-28-14 2 19 16 29 28 14ZM120 55c-3-17-15-21-26-15 2 17 12 27 26 15ZM102 88c-4-15-16-17-25-8 4 15 14 21 25 8ZM92 119c-8-13-20-12-27-2 7 13 18 17 27 2Z" />
      <path d="M151 45c10-15 25-11 28 1-9 15-20 19-28-1ZM132 78c11-12 23-7 25 3-11 13-20 15-25-3ZM111 110c12-10 23-4 23 8-12 10-21 10-23-8Z" />
    </svg>
  );
}
