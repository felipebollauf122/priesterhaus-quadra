"use client";
import Link from "next/link";
import Image from "next/image";
import { usePathname } from "next/navigation";
import { LayoutDashboard, CalendarRange, ClipboardList, BarChart3, Settings, LogOut } from "lucide-react";
import { useAdminAuth } from "@/lib/admin-context";

const items = [
  { href: "/admin", label: "Dashboard", Icon: LayoutDashboard },
  { href: "/admin/agenda", label: "Agenda", Icon: CalendarRange },
  { href: "/admin/reservas", label: "Reservas", Icon: ClipboardList },
  { href: "/admin/relatorios", label: "Relatórios", Icon: BarChart3 },
  { href: "/admin/configuracoes", label: "Config.", Icon: Settings },
];

/** Bottom nav on mobile; fixed left sidebar with the brand on md+. */
export function AdminNav() {
  const path = usePathname();
  const { sair } = useAdminAuth();
  return (
    <nav
      className="fixed bottom-0 inset-x-0 z-40 border-t border-madeira-3 bg-brasa/95 backdrop-blur md:inset-x-auto md:left-0 md:top-0 md:bottom-0 md:flex md:w-56 md:flex-col md:border-t-0 md:border-r md:border-madeira-3"
      style={{ paddingBottom: "env(safe-area-inset-bottom)" }}
    >
      <div className="hidden px-5 pt-7 pb-4 text-center md:block">
        <Image src="/priesterhaus-logo.png" alt="" width={72} height={67} priority className="mx-auto h-auto" />
        <p className="mt-1 text-[0.55rem] uppercase tracking-[0.4em] text-cream-dim">Quadra</p>
        <p className="font-display text-base font-bold uppercase tracking-wide text-cream">
          Priesterhaus
        </p>
      </div>
      <ul className="mx-auto flex max-w-2xl md:mt-4 md:w-full md:flex-1 md:flex-col">
        {items.map(({ href, label, Icon }) => {
          const active = path === href;
          return (
            <li key={href} className="flex-1 md:flex-none">
              <Link
                href={href}
                aria-current={active ? "page" : undefined}
                className={`flex min-h-[58px] flex-col items-center justify-center gap-1 text-[0.65rem] font-medium transition-colors md:min-h-0 md:flex-row md:justify-start md:gap-3 md:rounded-lg md:px-4 md:py-2.5 md:text-sm md:mx-3 md:my-0.5 md:hover:bg-amber/5 ${
                  active ? "text-amber md:bg-amber/10" : "text-cream-dim"
                }`}
              >
                <Icon size={20} aria-hidden strokeWidth={active ? 2.4 : 1.8} />
                <span>{label}</span>
              </Link>
            </li>
          );
        })}
      </ul>

      {/* Sair — fixado no rodapé da sidebar (apenas desktop) */}
      <button
        onClick={sair}
        className="mx-3 mb-5 hidden items-center gap-3 rounded-lg px-4 py-2.5 text-sm font-medium text-croceta transition-colors hover:bg-croceta/10 md:flex"
      >
        <LogOut size={20} aria-hidden strokeWidth={1.8} />
        <span>Sair</span>
      </button>
    </nav>
  );
}
