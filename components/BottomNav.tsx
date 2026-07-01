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
      className="fixed bottom-0 inset-x-0 z-40 border-t border-[var(--surface-2)] bg-[var(--surface)]"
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
                className="flex min-h-[56px] flex-col items-center justify-center gap-1 text-xs"
                style={{ color: active ? "var(--amber)" : "var(--cream)" }}
              >
                <Icon size={22} aria-hidden />
                <span>{label}</span>
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
