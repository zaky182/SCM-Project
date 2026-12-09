"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";

type UserRole =
  | "ADMIN"
  | "PLANT_MANAGER"
  | "PLANT_PLANNER"
  | "MECHANIC_OPERATOR"
  | "SCM_MANAGER"
  | "PURCHASING"
  | "WAREHOUSE"
  | "VENDOR";

interface SessionUser {
  id: string;
  username: string;
  name: string;
  role: UserRole;
  vendorId: string | null;
  vendorName: string | null;
}

interface NavItem {
  href: string;
  label: string;
  roles: UserRole[];
  icon: React.ReactNode;
}

interface NavGroup {
  title: string;
  items: NavItem[];
}

const ROLE_TEXT: Record<UserRole, string> = {
  ADMIN: "Administrator",
  PLANT_MANAGER: "Plant Manager",
  PLANT_PLANNER: "Plant Planner",
  MECHANIC_OPERATOR: "Mekanik / Operator",
  SCM_MANAGER: "SCM Manager",
  PURCHASING: "Purchasing",
  WAREHOUSE: "Warehouse",
  VENDOR: "Vendor Portal",
};

const ALL_INTERNAL: UserRole[] = [
  "ADMIN",
  "PLANT_MANAGER",
  "PLANT_PLANNER",
  "MECHANIC_OPERATOR",
  "SCM_MANAGER",
  "PURCHASING",
  "WAREHOUSE",
];

const NAV_GROUPS: NavGroup[] = [
  {
    title: "Vendor Portal",
    items: [
      {
        href: "/vendor-portal",
        label: "Permintaan Quotation (RFQ)",
        roles: ["VENDOR"],
        icon: (
          <svg aria-hidden="true" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.75" className="h-5 w-5 shrink-0">
            <path d="M5 3.5h10a1.5 1.5 0 0 1 1.5 1.5v11.5A1.5 1.5 0 0 1 15 18H5a1.5 1.5 0 0 1-1.5-1.5V5A1.5 1.5 0 0 1 5 3.5Z" />
            <path d="M7 8h6M7 11.5h6M7 15h3.5" />
          </svg>
        ),
      },
      {
        href: "/vendor-portal/pos",
        label: "Purchase Order Saya",
        roles: ["VENDOR"],
        icon: (
          <svg aria-hidden="true" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.75" className="h-5 w-5 shrink-0">
            <path d="M3 4h2.5l1.5 8.5h8.5L17 6.5H6" />
            <circle cx="8" cy="15.5" r="1.25" />
            <circle cx="14.5" cy="15.5" r="1.25" />
          </svg>
        ),
      },
    ],
  },
  {
    title: "Operasional",
    items: [
      {
        href: "/",
        label: "Control Tower",
        roles: ALL_INTERNAL,
        icon: (
          <svg aria-hidden="true" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.75" className="h-5 w-5 shrink-0">
            <rect x="2.5" y="2.5" width="6.5" height="6.5" rx="1" />
            <rect x="11" y="2.5" width="6.5" height="4" rx="1" />
            <rect x="11" y="8.5" width="6.5" height="9" rx="1" />
            <rect x="2.5" y="11" width="6.5" height="6.5" rx="1" />
          </svg>
        ),
      },
      {
        href: "/kpi",
        label: "Dashboard KPI & Ekspor",
        roles: ["ADMIN", "PLANT_MANAGER", "SCM_MANAGER"],
        icon: (
          <svg aria-hidden="true" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.75" className="h-5 w-5 shrink-0">
            <path d="M3 16.5h14M5.5 16.5V11M10 16.5V6.5M14.5 16.5V9" />
          </svg>
        ),
      },
    ],
  },
  {
    title: "Dept. Plant",
    items: [
      {
        href: "/plant/units",
        label: "Master Unit & HM",
        roles: ["ADMIN", "PLANT_MANAGER", "PLANT_PLANNER", "MECHANIC_OPERATOR"],
        icon: (
          <svg aria-hidden="true" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.75" className="h-5 w-5 shrink-0">
            <path d="M2.5 12.5h11v-5h-7l-4 5Z" />
            <path d="M13.5 9.5h3l1 3h-4" />
            <circle cx="5.5" cy="14.5" r="2" />
            <circle cx="14.5" cy="14.5" r="2" />
          </svg>
        ),
      },
      {
        href: "/plant/work-orders",
        label: "Work Order & MR",
        roles: ["ADMIN", "PLANT_MANAGER", "PLANT_PLANNER", "MECHANIC_OPERATOR", "SCM_MANAGER", "WAREHOUSE"],
        icon: (
          <svg aria-hidden="true" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.75" className="h-5 w-5 shrink-0">
            <path d="M5 3.5h10a1.5 1.5 0 0 1 1.5 1.5v11.5A1.5 1.5 0 0 1 15 18H5a1.5 1.5 0 0 1-1.5-1.5V5A1.5 1.5 0 0 1 5 3.5Z" />
            <path d="M7 8h6M7 11.5h6M7 15h3.5" />
          </svg>
        ),
      },
      {
        href: "/plant/p2h",
        label: "P2H & Backlog",
        roles: ["ADMIN", "PLANT_MANAGER", "PLANT_PLANNER", "MECHANIC_OPERATOR"],
        icon: (
          <svg aria-hidden="true" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.75" className="h-5 w-5 shrink-0">
            <path d="M4 5.5 6 7.5 9.5 4M11.5 6H17M4 11l2 2 3.5-3.5M11.5 11.5H17M4 16h13" />
          </svg>
        ),
      },
      {
        href: "/plant/pm",
        label: "Jadwal PM & Part Kit",
        roles: ["ADMIN", "PLANT_MANAGER", "PLANT_PLANNER"],
        icon: (
          <svg aria-hidden="true" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.75" className="h-5 w-5 shrink-0">
            <rect x="3" y="4.5" width="14" height="12.5" rx="1.5" />
            <path d="M6.5 2.5v3M13.5 2.5v3M3 8.5h14" />
          </svg>
        ),
      },
      {
        href: "/plant/assets",
        label: "Komponen & Tyre",
        roles: ["ADMIN", "PLANT_MANAGER", "PLANT_PLANNER"],
        icon: (
          <svg aria-hidden="true" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.75" className="h-5 w-5 shrink-0">
            <circle cx="10" cy="10" r="6.5" />
            <circle cx="10" cy="10" r="2.25" />
            <path d="M10 3.5v2M10 14.5v2M3.5 10h2M14.5 10h2" />
          </svg>
        ),
      },
      {
        href: "/plant/fuel",
        label: "Fuel & Lubricant",
        roles: ["ADMIN", "PLANT_MANAGER", "PLANT_PLANNER", "MECHANIC_OPERATOR"],
        icon: (
          <svg aria-hidden="true" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.75" className="h-5 w-5 shrink-0">
            <path d="M4 16.5h9V4.5a1 1 0 0 0-1-1H5a1 1 0 0 0-1 1v12Z" />
            <path d="M6.5 7h4M13 7h2l1.5 2v5a1 1 0 0 1-2 0v-3.5H13" />
          </svg>
        ),
      },
    ],
  },
  {
    title: "Dept. SCM",
    items: [
      {
        href: "/scm/parts",
        label: "Katalog Part & Bin",
        roles: ["ADMIN", "PLANT_MANAGER", "PLANT_PLANNER", "SCM_MANAGER", "PURCHASING", "WAREHOUSE"],
        icon: (
          <svg aria-hidden="true" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.75" className="h-5 w-5 shrink-0">
            <path d="M10 2.5 17 6v8l-7 3.5L3 14V6l7-3.5Z" />
            <path d="M3 6l7 3.5L17 6M10 9.5v8" />
          </svg>
        ),
      },
      {
        href: "/scm/procurement",
        label: "Procurement (PR/PO)",
        roles: ["ADMIN", "SCM_MANAGER", "PURCHASING"],
        icon: (
          <svg aria-hidden="true" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.75" className="h-5 w-5 shrink-0">
            <path d="M3 4h2.5l1.5 8.5h8.5L17 6.5H6" />
            <circle cx="8" cy="15.5" r="1.25" />
            <circle cx="14.5" cy="15.5" r="1.25" />
          </svg>
        ),
      },
      {
        href: "/scm/warehouse",
        label: "Gudang (GR / GI / Retur)",
        roles: ["ADMIN", "SCM_MANAGER", "WAREHOUSE"],
        icon: (
          <svg aria-hidden="true" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.75" className="h-5 w-5 shrink-0">
            <path d="M3 7.5 10 3l7 4.5v9H3v-9Z" />
            <path d="M7 16.5v-5h6v5" />
          </svg>
        ),
      },
      {
        href: "/scm/core-returns",
        label: "Core / Scrap Return",
        roles: ["ADMIN", "PLANT_MANAGER", "SCM_MANAGER", "WAREHOUSE"],
        icon: (
          <svg aria-hidden="true" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.75" className="h-5 w-5 shrink-0">
            <path d="M4 10a6 6 0 0 1 10.2-4.2L16 7.5" />
            <path d="M16 4v3.5h-3.5M16 10a6 6 0 0 1-10.2 4.2L4 12.5" />
            <path d="M4 16v-3.5h3.5" />
          </svg>
        ),
      },
      {
        href: "/scm/ledger",
        label: "Kartu Stok",
        roles: ["ADMIN", "SCM_MANAGER", "PURCHASING", "WAREHOUSE"],
        icon: (
          <svg aria-hidden="true" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.75" className="h-5 w-5 shrink-0">
            <path d="M4 5h12M4 10h12M4 15h8" />
            <circle cx="15.5" cy="15" r="1.5" />
          </svg>
        ),
      },
    ],
  },
  {
    title: "Pengaturan",
    items: [
      {
        href: "/settings/users",
        label: "Manajemen User & Role",
        roles: ["ADMIN"],
        icon: (
          <svg aria-hidden="true" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.75" className="h-5 w-5 shrink-0">
            <circle cx="8" cy="7" r="3" />
            <path d="M2.5 16.5a5.5 5.5 0 0 1 11 0M14 9.5a2.5 2.5 0 1 0 0-5M17.5 16.5a4 4 0 0 0-3-3.8" />
          </svg>
        ),
      },
      {
        href: "/settings/company",
        label: "Kop Surat & Logo",
        roles: ["ADMIN"],
        icon: (
          <svg aria-hidden="true" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.75" className="h-5 w-5 shrink-0">
            <path d="M4 3.5h12a1 1 0 0 1 1 1v11a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1v-11a1 1 0 0 1 1-1Z" />
            <path d="M6 7h8M6 10.5h8M6 14h5" />
          </svg>
        ),
      },
    ],
  },
];

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [user, setUser] = useState<SessionUser | null>(null);
  const menuBtnRef = useRef<HTMLButtonElement>(null);

  const isLoginPage = pathname === "/login";

  useEffect(() => {
    setMobileOpen(false);
  }, [pathname]);

  useEffect(() => {
    if (isLoginPage) return;
    let active = true;
    fetch("/api/auth/status", { cache: "no-store" })
      .then((r) => r.json())
      .then((json) => {
        if (!active) return;
        if (!json.user) {
          router.replace("/login");
          return;
        }
        setUser(json.user);
        if (
          json.user.role === "VENDOR" &&
          !pathname.startsWith("/vendor-portal") &&
          !pathname.startsWith("/print/po/")
        ) {
          router.replace("/vendor-portal");
        }
      })
      .catch(() => undefined);
    return () => {
      active = false;
    };
  }, [isLoginPage, pathname, router]);

  useEffect(() => {
    if (!mobileOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setMobileOpen(false);
        menuBtnRef.current?.focus();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [mobileOpen]);

  const visibleGroups = useMemo(() => {
    if (!user) return [];
    return NAV_GROUPS.map((g) => ({
      ...g,
      items: g.items.filter((it) => it.roles.includes(user.role)),
    })).filter((g) => g.items.length > 0);
  }, [user]);

  async function handleLogout() {
    await fetch("/api/auth/logout", { method: "POST" });
    setUser(null);
    router.replace("/login");
  }

  if (isLoginPage) {
    return <>{children}</>;
  }

  const isActive = (href: string) =>
    href === "/" || href === "/vendor-portal"
      ? pathname === href
      : pathname.startsWith(href);

  return (
    <div className="flex min-h-screen flex-col md:flex-row">
      {/* Mobile Top Header */}
      <header className="sticky top-0 z-30 flex h-14 items-center justify-between border-b border-[#2c3540] bg-[#1c2229] px-4 text-white md:hidden print:hidden">
        <div className="flex items-center gap-3">
          <button
            ref={menuBtnRef}
            type="button"
            onClick={() => setMobileOpen(true)}
            aria-label="Buka menu navigasi"
            aria-expanded={mobileOpen}
            className="inline-flex h-11 w-11 items-center justify-center rounded border border-[#343f4c] text-white hover:bg-[#27303a]"
          >
            <svg aria-hidden="true" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.75" className="h-5 w-5">
              <path d="M3 5.5h14M3 10h14M3 14.5h14" />
            </svg>
          </button>
          <div className="flex items-center gap-2.5">
            <span className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded bg-white p-1">
              <img
                src="/company-logo.png"
                alt="Logo PT Harapan Mitra Lestari"
                width={24}
                height={24}
                className="h-6 w-6 object-contain"
              />
            </span>
            <div className="leading-tight">
              <div className="font-mono text-xs font-bold tracking-tight text-white">
                HML <span className="text-[#f59e0b]">ERP</span>
              </div>
              <div className="text-[10px] text-[#a5b0bd]">PT Harapan Mitra Lestari</div>
            </div>
          </div>
        </div>
      </header>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 flex md:hidden print:hidden" role="dialog" aria-modal="true" aria-label="Navigasi utama">
          <div
            className="fixed inset-0 bg-black/50"
            onClick={() => {
              setMobileOpen(false);
              menuBtnRef.current?.focus();
            }}
          />
          <nav className="relative z-10 flex w-72 max-w-[85vw] flex-col bg-[#1c2229] text-white">
            <div className="flex h-14 items-center justify-between border-b border-[#2c3540] px-4">
              <div className="flex items-center gap-2.5">
                <span className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded bg-white p-1">
                  <img
                    src="/company-logo.png"
                    alt="Logo PT Harapan Mitra Lestari"
                    width={24}
                    height={24}
                    className="h-6 w-6 object-contain"
                  />
                </span>
                <div className="leading-tight">
                  <div className="font-mono text-xs font-bold tracking-tight text-white">
                    HML <span className="text-[#f59e0b]">ERP</span>
                  </div>
                  <div className="text-[10px] text-[#a5b0bd]">PT Harapan Mitra Lestari</div>
                </div>
              </div>
              <button
                type="button"
                onClick={() => {
                  setMobileOpen(false);
                  menuBtnRef.current?.focus();
                }}
                aria-label="Tutup menu navigasi"
                className="inline-flex h-11 w-11 items-center justify-center rounded text-[#cbd2d9] hover:bg-[#27303a] hover:text-white"
              >
                <svg aria-hidden="true" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.75" className="h-5 w-5">
                  <path d="M5 5l10 10M15 5L5 15" />
                </svg>
              </button>
            </div>
            <div className="flex-1 overflow-y-auto px-3 py-4">
              {visibleGroups.map((group) => (
                <div key={group.title} className="mb-5">
                  <div className="mb-1.5 px-3 text-[11px] font-semibold uppercase tracking-wider text-[#8c98a6]">
                    {group.title}
                  </div>
                  <ul className="space-y-1">
                    {group.items.map((item) => {
                      const active = isActive(item.href);
                      return (
                        <li key={item.href}>
                          <Link
                            href={item.href}
                            aria-current={active ? "page" : undefined}
                            className={`relative flex min-h-11 items-center gap-3 rounded px-3 text-sm transition-colors ${
                              active
                                ? "bg-[#27303a] font-semibold text-white"
                                : "text-[#cbd2d9] hover:bg-[#232b34] hover:text-white"
                            }`}
                          >
                            {active && (
                              <span
                                aria-hidden="true"
                                className="absolute inset-y-1.5 left-0 w-1 rounded-r bg-[#d97706]"
                              />
                            )}
                            {item.icon}
                            <span>{item.label}</span>
                          </Link>
                        </li>
                      );
                    })}
                  </ul>
                </div>
              ))}
            </div>
            {user && (
              <div className="border-t border-[#2c3540] p-3 text-xs">
                <div className="font-semibold text-white">{user.name}</div>
                <div className="text-[#a5b0bd]">
                  {ROLE_TEXT[user.role]}
                  {user.vendorName ? ` (${user.vendorName})` : ""}
                </div>
                <button
                  type="button"
                  onClick={handleLogout}
                  className="mt-2 min-h-10 w-full rounded border border-[#4b5563] text-xs font-semibold text-white hover:bg-[#27303a]"
                >
                  Keluar (Logout)
                </button>
              </div>
            )}
          </nav>
        </div>
      )}

      {/* Desktop Rail */}
      <aside
        className={`hidden shrink-0 flex-col border-r border-[#2c3540] bg-[#1c2229] text-white transition-[width] duration-150 md:flex print:hidden ${
          collapsed ? "w-[72px]" : "w-64"
        }`}
      >
        <div className="flex min-h-16 items-center justify-between gap-2 border-b border-[#2c3540] px-3">
          {!collapsed ? (
            <div className="flex min-w-0 items-center gap-2.5">
              <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded bg-white p-1">
                <img
                  src="/company-logo.png"
                  alt="Logo PT Harapan Mitra Lestari"
                  width={28}
                  height={28}
                  className="h-7 w-7 object-contain"
                />
              </span>
              <div className="min-w-0 leading-tight">
                <div className="truncate font-mono text-xs font-bold tracking-tight text-white">
                  HML <span className="text-[#f59e0b]">ERP</span>
                </div>
                <div className="truncate text-[10px] text-[#a5b0bd]">
                  PT Harapan Mitra Lestari
                </div>
              </div>
            </div>
          ) : (
            <span className="mx-auto inline-flex h-8 w-8 shrink-0 items-center justify-center rounded bg-white p-1">
              <img
                src="/company-logo.png"
                alt="Logo PT Harapan Mitra Lestari"
                width={24}
                height={24}
                className="h-6 w-6 object-contain"
              />
            </span>
          )}
          <button
            type="button"
            onClick={() => setCollapsed((v) => !v)}
            aria-expanded={!collapsed}
            aria-label={collapsed ? "Perluas sidebar" : "Ciutkan sidebar"}
            className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded border border-[#323d4a] text-[#cbd2d9] hover:bg-[#27303a] hover:text-white"
          >
            <svg aria-hidden="true" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.75" className="h-4 w-4">
              {collapsed ? <path d="M7.5 4.5 13 10l-5.5 5.5" /> : <path d="M12.5 4.5 7 10l5.5 5.5" />}
            </svg>
          </button>
        </div>

        <nav aria-label="Navigasi utama" className="flex-1 overflow-y-auto px-2.5 py-4">
          {visibleGroups.map((group) => (
            <div key={group.title} className="mb-5">
              {!collapsed ? (
                <div className="mb-1.5 px-2.5 text-[11px] font-semibold uppercase tracking-wider text-[#8c98a6]">
                  {group.title}
                </div>
              ) : (
                <div className="mb-2 border-t border-[#2c3540]" aria-hidden="true" />
              )}
              <ul className="space-y-1">
                {group.items.map((item) => {
                  const active = isActive(item.href);
                  return (
                    <li key={item.href}>
                      <Link
                        href={item.href}
                        title={collapsed ? item.label : undefined}
                        aria-label={collapsed ? item.label : undefined}
                        aria-current={active ? "page" : undefined}
                        className={`relative flex min-h-11 items-center gap-3 rounded px-2.5 text-sm transition-colors ${
                          collapsed ? "justify-center" : ""
                        } ${
                          active
                            ? "bg-[#27303a] font-semibold text-white"
                            : "text-[#cbd2d9] hover:bg-[#232b34] hover:text-white"
                        }`}
                      >
                        {active && (
                          <span
                            aria-hidden="true"
                            className="absolute inset-y-1.5 left-0 w-1 rounded-r bg-[#d97706]"
                          />
                        )}
                        {item.icon}
                        {!collapsed && <span className="truncate">{item.label}</span>}
                      </Link>
                    </li>
                  );
                })}
              </ul>
            </div>
          ))}
        </nav>

        <div className="border-t border-[#2c3540] px-3 py-3 text-xs text-[#8c98a6]">
          {!collapsed && user ? (
            <div>
              <div className="truncate font-semibold text-white">{user.name}</div>
              <div className="truncate text-[11px] text-[#a5b0bd]">
                {ROLE_TEXT[user.role]}
                {user.vendorName ? ` | ${user.vendorName}` : ""}
              </div>
              <button
                type="button"
                onClick={handleLogout}
                className="mt-2.5 min-h-9 w-full rounded border border-[#3c4856] px-2 text-xs font-semibold text-[#e5e7eb] hover:bg-[#27303a]"
              >
                Keluar (Logout)
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={handleLogout}
              title="Keluar (Logout)"
              aria-label="Keluar (Logout)"
              className="mx-auto flex h-9 w-9 items-center justify-center rounded border border-[#3c4856] text-[10px] font-mono text-[#cbd2d9] hover:bg-[#27303a]"
            >
              OUT
            </button>
          )}
        </div>
      </aside>

      {/* Main Content */}
      <main className="min-w-0 flex-1 px-4 py-5 sm:px-6 lg:px-8 print:p-0">
        <div className="mx-auto max-w-7xl print:max-w-none">{children}</div>
      </main>
    </div>
  );
}
