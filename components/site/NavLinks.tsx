"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { NAV_ITEMS } from "@/lib/content";

export function isActive(pathname: string, href: string): boolean {
  if (href === "/") return pathname === "/";
  return pathname === href || pathname.startsWith(`${href}/`);
}

/** Vodoravna navigacija za tablet i desktop. */
export function NavLinks() {
  const pathname = usePathname();
  return (
    <ul className="flex items-center gap-1">
      {NAV_ITEMS.map((item) => {
        const active = isActive(pathname, item.href);
        return (
          <li key={item.href}>
            <Link
              href={item.href}
              aria-current={active ? "page" : undefined}
              className={`relative flex h-10 items-center whitespace-nowrap rounded-sm px-2.5 text-[0.9375rem] xl:px-3 font-medium transition-colors ${
                active ? "text-white" : "text-fog hover:text-white"
              }`}
            >
              {"compact" in item ? (
                <>
                  {/* Kraći naziv između 1024 i 1280 px da sve stavke stanu u jedan red */}
                  <span className="xl:hidden">{item.compact}</span>
                  <span className="hidden xl:inline">{item.label}</span>
                </>
              ) : (
                item.label
              )}
              {active && <span aria-hidden="true" className="absolute inset-x-2.5 -bottom-[13px] h-[3px] bg-red xl:inset-x-3" />}
            </Link>
          </li>
        );
      })}
    </ul>
  );
}
