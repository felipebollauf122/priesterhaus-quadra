"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Home, Search, CalendarDays, ChevronsDown } from "lucide-react";

const items = [
  { href: "/", label: "Início", Icon: Home },
  { href: "/reservar", label: "Reservar", Icon: Search },
  { href: "/minhas-reservas", label: "Minhas Reservas", Icon: CalendarDays },
  { href: "/contato", label: "Mais", Icon: ChevronsDown },
];

export function BottomNav() {
  const path = usePathname();
  return (
    <nav
      className="fixed bottom-0 inset-x-0 z-40 border-t border-madeira-3 bg-brasa/95 backdrop-blur"
      style={{ paddingBottom: "env(safe-area-inset-bottom)" }}
    >
      <ul className="mx-auto flex max-w-md">
        {items.map(({ href, label, Icon }) => {
          const active = href === "/" ? path === "/" : path.startsWith(href);
          return (
            <li key={href} className="flex-1">
              <Link
                href={href}
                aria-current={active ? "page" : undefined}
                className={`flex min-h-[58px] flex-col items-center justify-center gap-1 text-[0.65rem] font-medium ${
                  active ? "text-amber" : "text-cream-dim"
                }`}
              >
                <Icon size={21} aria-hidden strokeWidth={active ? 2.4 : 1.8} />
                <span>{label}</span>
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
