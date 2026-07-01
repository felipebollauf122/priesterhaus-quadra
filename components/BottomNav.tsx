"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { CalendarDays, ClipboardList, MapPin } from "lucide-react";

const items = [
  { href: "/", label: "Reservar", Icon: CalendarDays },
  { href: "/minhas-reservas", label: "Minhas reservas", Icon: ClipboardList },
  { href: "/contato", label: "Contato", Icon: MapPin },
];

export function BottomNav() {
  const path = usePathname();
  return (
    <nav
      className="fixed bottom-0 inset-x-0 z-40 border-t-2 border-madeira-3 bg-brasa/95 backdrop-blur"
      style={{ paddingBottom: "env(safe-area-inset-bottom)" }}
    >
      <ul className="mx-auto flex max-w-md">
        {items.map(({ href, label, Icon }) => {
          const active = path === href;
          return (
            <li key={href} className="flex-1">
              <Link
                href={href}
                aria-current={active ? "page" : undefined}
                className={`flex min-h-[58px] flex-col items-center justify-center gap-1 text-[0.7rem] font-medium ${
                  active ? "text-amber" : "text-cream-dim"
                }`}
              >
                <Icon size={22} aria-hidden strokeWidth={active ? 2.4 : 1.8} />
                <span>{label}</span>
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
