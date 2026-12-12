"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useTheme } from "next-themes";
import {
  LayoutDashboard,
  Building2,
  Trophy,
  PhoneCall,
  ShieldCheck,
  Search,
  Bell,
  Sun,
  Moon,
  PanelLeftClose,
  PanelLeftOpen,
  LogOut,
  Menu,
  X,
  AlertCircle,
  Clock,
  CheckCheck,
  ExternalLink,
} from "lucide-react";
import { cn, formatDate } from "@/lib/utils";
import type { AuthUser } from "@/lib/auth";

interface NotificationItem {
  id: string;
  title: string;
  message: string;
  type: string;
  linkUrl: string | null;
  isRead: boolean;
  createdAt: string;
}

interface FollowUpAlert {
  id: string;
  schoolId: string;
  contactName: string;
  nextAction: string | null;
  followUpDate: string;
  school: { id: string; name: string; city: string | null };
}

interface SearchResults {
  schools: Array<{
    id: string;
    name: string;
    city: string | null;
    status: string;
    educationBoard: string | null;
    researchScore: number;
  }>;
  contacts: Array<{
    id: string;
    name: string;
    designation: string;
    schoolId: string;
    school: { name: string };
  }>;
  pitches: Array<{
    id: string;
    title: string;
    pitchType: string;
    schoolId: string;
    school: { name: string };
  }>;
  competitions: Array<{
    id: string;
    name: string;
    format: string;
    eligibleGrades: string;
  }>;
}

export function AppShell({
  user,
  orgName,
  children,
}: {
  user: AuthUser;
  orgName: string;
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const { theme, setTheme } = useTheme();
  const [mounted, setMounted] = useState(false);
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);

  // Global search state
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [searchResults, setSearchResults] = useState<SearchResults | null>(null);
  const [searching, setSearching] = useState(false);

  // Notifications state
  const [notifOpen, setNotifOpen] = useState(false);
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [followUps, setFollowUps] = useState<FollowUpAlert[]>([]);

  useEffect(() => {
    setMounted(true);
  }, []);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setSearchOpen((prev) => !prev);
      }
      if (e.key === "Escape") {
        setSearchOpen(false);
        setNotifOpen(false);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  const loadNotifications = async () => {
    try {
      const res = await fetch("/api/notifications");
      if (res.ok) {
        const data = await res.json();
        setNotifications(data.notifications || []);
        setFollowUps(data.followUps || []);
      }
    } catch {
      // ignore
    }
  };

  useEffect(() => {
    loadNotifications();
  }, [pathname]);

  useEffect(() => {
    if (!searchOpen) return;
    if (searchQuery.trim().length < 2) {
      setSearchResults(null);
      return;
    }
    const timer = setTimeout(async () => {
      setSearching(true);
      try {
        const res = await fetch(
          `/api/search?q=${encodeURIComponent(searchQuery.trim())}`
        );
        if (res.ok) {
          setSearchResults(await res.json());
        }
      } finally {
        setSearching(false);
      }
    }, 220);
    return () => clearTimeout(timer);
  }, [searchQuery, searchOpen]);

  const unreadCount = notifications.filter((n) => !n.isRead).length;
  const overdueCount = followUps.filter(
    (f) => new Date(f.followUpDate) < new Date()
  ).length;
  const totalAlerts = unreadCount + overdueCount;

  const markAllRead = async () => {
    await fetch("/api/notifications", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ markAllRead: true }),
    });
    setNotifications((prev) => prev.map((n) => ({ ...n, isRead: true })));
  };

  const handleLogout = async () => {
    await fetch("/api/auth/logout", { method: "POST" });
    router.push("/login");
    router.refresh();
  };

  const navItems = [
    { href: "/dashboard", label: "Dashboard", icon: LayoutDashboard },
    { href: "/schools", label: "Schools", icon: Building2 },
    { href: "/outreach", label: "Outreach Queue", icon: PhoneCall },
    { href: "/competitions", label: "Competitions KB", icon: Trophy },
    ...(user.role === "ADMIN"
      ? [{ href: "/admin", label: "Admin Console", icon: ShieldCheck }]
      : []),
  ];

  const isActive = (href: string) =>
    pathname === href || (href !== "/dashboard" && pathname.startsWith(href));

  return (
    <div className="min-h-screen flex bg-[#f8fafc] dark:bg-[#0b0d12] text-slate-900 dark:text-zinc-100">
      {/* Desktop Sidebar */}
      <aside
        className={cn(
          "hidden md:flex flex-col border-r border-slate-200 dark:border-zinc-800 bg-white dark:bg-[#12151c] transition-all duration-150 shrink-0",
          collapsed ? "w-14" : "w-56"
        )}
      >
        <div className="h-12 flex items-center justify-between px-3 border-b border-slate-200 dark:border-zinc-800">
          {!collapsed && (
            <Link href="/dashboard" className="flex items-center gap-2 min-w-0">
              <div className="h-6 w-6 rounded bg-indigo-600 text-white flex items-center justify-center text-xs font-bold shrink-0">
                O
              </div>
              <div className="truncate">
                <span className="text-xs font-semibold tracking-tight block leading-none">
                  Outreach
                </span>
                <span className="text-[10px] text-slate-400 dark:text-zinc-500 truncate block mt-0.5">
                  {orgName}
                </span>
              </div>
            </Link>
          )}
          <button
            type="button"
            onClick={() => setCollapsed((c) => !c)}
            title={collapsed ? "Expand sidebar" : "Collapse sidebar"}
            className="p-1.5 rounded text-slate-400 hover:text-slate-700 hover:bg-slate-100 dark:hover:bg-zinc-800 dark:hover:text-zinc-200 mx-auto"
          >
            {collapsed ? (
              <PanelLeftOpen className="h-4 w-4" />
            ) : (
              <PanelLeftClose className="h-4 w-4" />
            )}
          </button>
        </div>

        <nav className="flex-1 p-2 space-y-0.5">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = isActive(item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                title={collapsed ? item.label : undefined}
                className={cn(
                  "flex items-center gap-2.5 rounded-md px-2.5 py-1.5 text-xs font-medium transition-colors",
                  active
                    ? "bg-indigo-50 text-indigo-700 dark:bg-indigo-950/60 dark:text-indigo-300"
                    : "text-slate-600 hover:bg-slate-100 hover:text-slate-900 dark:text-zinc-400 dark:hover:bg-zinc-800/70 dark:hover:text-zinc-100",
                  collapsed && "justify-center px-0"
                )}
              >
                <Icon className="h-4 w-4 shrink-0" />
                {!collapsed && <span className="truncate">{item.label}</span>}
              </Link>
            );
          })}
        </nav>

        <div className="p-2 border-t border-slate-200 dark:border-zinc-800">
          <div
            className={cn(
              "flex items-center gap-2 rounded-md p-1.5",
              collapsed && "justify-center"
            )}
          >
            <div
              className="h-6 w-6 rounded-full flex items-center justify-center text-[11px] font-semibold text-white shrink-0"
              style={{ backgroundColor: user.avatarColor }}
            >
              {user.name.slice(0, 2).toUpperCase()}
            </div>
            {!collapsed && (
              <div className="min-w-0 flex-1">
                <p className="text-xs font-medium truncate">{user.name}</p>
                <p className="text-[10px] text-slate-400 dark:text-zinc-500 truncate">
                  {user.role === "ADMIN" ? "Administrator" : "Researcher"}
                </p>
              </div>
            )}
          </div>
          <button
            type="button"
            onClick={handleLogout}
            title="Sign out"
            className={cn(
              "mt-1 w-full flex items-center gap-2 rounded-md px-2.5 py-1.5 text-xs text-slate-500 hover:bg-slate-100 hover:text-rose-600 dark:text-zinc-400 dark:hover:bg-zinc-800 dark:hover:text-rose-400",
              collapsed && "justify-center px-0"
            )}
          >
            <LogOut className="h-3.5 w-3.5 shrink-0" />
            {!collapsed && <span>Sign out</span>}
          </button>
        </div>
      </aside>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 md:hidden flex">
          <div
            className="fixed inset-0 bg-black/50"
            onClick={() => setMobileOpen(false)}
          />
          <div className="relative w-64 bg-white dark:bg-[#12151c] border-r border-slate-200 dark:border-zinc-800 flex flex-col z-10">
            <div className="h-12 flex items-center justify-between px-4 border-b border-slate-200 dark:border-zinc-800">
              <span className="text-sm font-semibold">Outreach</span>
              <button
                type="button"
                onClick={() => setMobileOpen(false)}
                className="p-1 text-slate-500"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <nav className="flex-1 p-2 space-y-1">
              {navItems.map((item) => {
                const Icon = item.icon;
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    onClick={() => setMobileOpen(false)}
                    className={cn(
                      "flex items-center gap-2.5 rounded-md px-3 py-2 text-xs font-medium",
                      isActive(item.href)
                        ? "bg-indigo-50 text-indigo-700 dark:bg-indigo-950/60 dark:text-indigo-300"
                        : "text-slate-600 dark:text-zinc-400"
                    )}
                  >
                    <Icon className="h-4 w-4" />
                    <span>{item.label}</span>
                  </Link>
                );
              })}
            </nav>
            <div className="p-3 border-t border-slate-200 dark:border-zinc-800">
              <button
                type="button"
                onClick={handleLogout}
                className="flex items-center gap-2 text-xs text-rose-600 dark:text-rose-400"
              >
                <LogOut className="h-3.5 w-3.5" />
                Sign out ({user.name})
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Main Column */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Topbar */}
        <header className="h-12 sticky top-0 z-30 flex items-center justify-between gap-3 border-b border-slate-200 dark:border-zinc-800 bg-white/95 dark:bg-[#12151c]/95 backdrop-blur px-3 md:px-5">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              className="md:hidden p-1.5 rounded text-slate-500 hover:bg-slate-100 dark:hover:bg-zinc-800"
            >
              <Menu className="h-4 w-4" />
            </button>

            <button
              type="button"
              onClick={() => setSearchOpen(true)}
              className="flex items-center gap-2 h-8 w-52 sm:w-72 rounded-md border border-slate-200 dark:border-zinc-800 bg-slate-50 dark:bg-zinc-900/70 px-2.5 text-xs text-slate-400 dark:text-zinc-500 hover:border-slate-300 dark:hover:border-zinc-700 transition-colors"
            >
              <Search className="h-3.5 w-3.5" />
              <span className="truncate flex-1 text-left">
                Search schools, research, pitches...
              </span>
              <kbd className="hidden sm:inline-block rounded border border-slate-200 dark:border-zinc-700 bg-white dark:bg-zinc-800 px-1 py-0.5 text-[10px] font-mono">
                Ctrl K
              </kbd>
            </button>
          </div>

          <div className="flex items-center gap-1.5">
            {mounted && (
              <button
                type="button"
                onClick={() => setTheme(theme === "dark" ? "light" : "dark")}
                title="Toggle light/dark mode"
                className="h-8 w-8 rounded-md flex items-center justify-center text-slate-500 hover:bg-slate-100 hover:text-slate-900 dark:text-zinc-400 dark:hover:bg-zinc-800 dark:hover:text-zinc-100"
              >
                {theme === "dark" ? (
                  <Sun className="h-4 w-4" />
                ) : (
                  <Moon className="h-4 w-4" />
                )}
              </button>
            )}

            <div className="relative">
              <button
                type="button"
                onClick={() => {
                  setNotifOpen((o) => !o);
                  if (!notifOpen) loadNotifications();
                }}
                title="Notifications & Follow-ups"
                className="relative h-8 w-8 rounded-md flex items-center justify-center text-slate-500 hover:bg-slate-100 hover:text-slate-900 dark:text-zinc-400 dark:hover:bg-zinc-800 dark:hover:text-zinc-100"
              >
                <Bell className="h-4 w-4" />
                {totalAlerts > 0 && (
                  <span className="absolute top-1 right-1 h-4 min-w-4 px-1 rounded-full bg-rose-600 text-white text-[10px] font-semibold flex items-center justify-center">
                    {totalAlerts > 9 ? "9+" : totalAlerts}
                  </span>
                )}
              </button>

              {notifOpen && (
                <div className="absolute right-0 mt-1.5 w-80 sm:w-96 rounded-lg border border-slate-200 dark:border-zinc-800 bg-white dark:bg-[#12151c] shadow-lg z-50 overflow-hidden">
                  <div className="flex items-center justify-between px-3 py-2 border-b border-slate-200 dark:border-zinc-800">
                    <span className="text-xs font-semibold">
                      Alerts & Follow-ups
                    </span>
                    {unreadCount > 0 && (
                      <button
                        type="button"
                        onClick={markAllRead}
                        className="text-[11px] text-indigo-600 dark:text-indigo-400 hover:underline flex items-center gap-1"
                      >
                        <CheckCheck className="h-3 w-3" /> Mark all read
                      </button>
                    )}
                  </div>
                  <div className="max-h-96 overflow-y-auto divide-y divide-slate-100 dark:divide-zinc-800">
                    {followUps.length > 0 && (
                      <div className="p-2.5 bg-amber-50/40 dark:bg-amber-950/20">
                        <p className="text-[11px] font-semibold text-amber-800 dark:text-amber-300 mb-1.5 flex items-center gap-1">
                          <Clock className="h-3 w-3" /> Follow-ups Due / Overdue
                        </p>
                        <div className="space-y-1.5">
                          {followUps.slice(0, 5).map((f) => {
                            const isOverdue =
                              new Date(f.followUpDate) < new Date();
                            return (
                              <Link
                                key={f.id}
                                href={`/schools/${f.schoolId}?tab=outreach`}
                                onClick={() => setNotifOpen(false)}
                                className="block rounded border border-slate-200/80 dark:border-zinc-800 bg-white dark:bg-zinc-900 p-2 hover:border-indigo-400"
                              >
                                <div className="flex items-center justify-between gap-2">
                                  <span className="text-xs font-medium truncate">
                                    {f.school.name}
                                  </span>
                                  <span
                                    className={cn(
                                      "text-[10px] font-medium shrink-0",
                                      isOverdue
                                        ? "text-rose-600 dark:text-rose-400"
                                        : "text-amber-600 dark:text-amber-400"
                                    )}
                                  >
                                    {isOverdue ? "Overdue: " : "Due: "}
                                    {formatDate(f.followUpDate)}
                                  </span>
                                </div>
                                <p className="text-[11px] text-slate-500 dark:text-zinc-400 truncate mt-0.5">
                                  {f.contactName} —{" "}
                                  {f.nextAction || "Follow up required"}
                                </p>
                              </Link>
                            );
                          })}
                        </div>
                      </div>
                    )}

                    {notifications.length === 0 ? (
                      <div className="p-4 text-center text-xs text-slate-400">
                        No notifications yet.
                      </div>
                    ) : (
                      notifications.map((n) => (
                        <div
                          key={n.id}
                          className={cn(
                            "px-3 py-2.5 text-xs hover:bg-slate-50 dark:hover:bg-zinc-900/50",
                            !n.isRead && "bg-indigo-50/40 dark:bg-indigo-950/20"
                          )}
                        >
                          <div className="flex items-start justify-between gap-2">
                            <p className="font-medium text-slate-800 dark:text-zinc-100">
                              {n.title}
                            </p>
                            <span className="text-[10px] text-slate-400 shrink-0">
                              {formatDate(n.createdAt)}
                            </span>
                          </div>
                          <p className="text-[11px] text-slate-500 dark:text-zinc-400 mt-0.5">
                            {n.message}
                          </p>
                          {n.linkUrl && (
                            <Link
                              href={n.linkUrl}
                              onClick={() => setNotifOpen(false)}
                              className="inline-flex items-center gap-1 text-[11px] text-indigo-600 dark:text-indigo-400 hover:underline mt-1"
                            >
                              Open <ExternalLink className="h-2.5 w-2.5" />
                            </Link>
                          )}
                        </div>
                      ))
                    )}
                  </div>
                </div>
              )}
            </div>
          </div>
        </header>

        {/* Main Content */}
        <main className="flex-1 min-w-0 p-3 md:p-5">{children}</main>
      </div>

      {/* Global Command Search Modal */}
      {searchOpen && (
        <div
          className="fixed inset-0 z-50 flex items-start justify-center pt-16 bg-black/50 backdrop-blur-[1px] p-4"
          onClick={() => setSearchOpen(false)}
        >
          <div
            className="w-full max-w-xl rounded-lg border border-slate-200 dark:border-zinc-800 bg-white dark:bg-[#12151c] shadow-2xl overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center gap-2 px-3 py-2.5 border-b border-slate-200 dark:border-zinc-800">
              <Search className="h-4 w-4 text-slate-400" />
              <input
                autoFocus
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search schools, cities, research findings, contacts, pitches, competitions..."
                className="flex-1 bg-transparent text-xs outline-none placeholder:text-slate-400"
              />
              <button
                type="button"
                onClick={() => setSearchOpen(false)}
                className="text-[11px] text-slate-400 hover:text-slate-600 px-1.5 py-0.5 rounded border border-slate-200 dark:border-zinc-700"
              >
                ESC
              </button>
            </div>
            <div className="max-h-[420px] overflow-y-auto p-2 space-y-3">
              {searchQuery.trim().length < 2 ? (
                <p className="text-xs text-slate-400 text-center py-6">
                  Type at least 2 characters to search across Outreach.
                </p>
              ) : searching ? (
                <p className="text-xs text-slate-400 text-center py-6">
                  Searching...
                </p>
              ) : searchResults ? (
                <>
                  {searchResults.schools.length === 0 &&
                    searchResults.contacts.length === 0 &&
                    searchResults.pitches.length === 0 &&
                    searchResults.competitions.length === 0 && (
                      <div className="py-8 text-center text-xs text-slate-400 flex flex-col items-center gap-1">
                        <AlertCircle className="h-4 w-4" />
                        No matching records found.
                      </div>
                    )}

                  {searchResults.schools.length > 0 && (
                    <div>
                      <p className="px-2 pb-1 text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                        Schools & Research
                      </p>
                      {searchResults.schools.map((s) => (
                        <Link
                          key={s.id}
                          href={`/schools/${s.id}`}
                          onClick={() => setSearchOpen(false)}
                          className="flex items-center justify-between px-2.5 py-1.5 rounded hover:bg-slate-100 dark:hover:bg-zinc-800 text-xs"
                        >
                          <div>
                            <span className="font-medium">{s.name}</span>
                            <span className="text-slate-400 ml-2">
                              {s.city || "Unknown city"} • {s.educationBoard}
                            </span>
                          </div>
                          <span className="font-mono text-[11px] text-indigo-600 dark:text-indigo-400">
                            {s.researchScore}%
                          </span>
                        </Link>
                      ))}
                    </div>
                  )}

                  {searchResults.contacts.length > 0 && (
                    <div>
                      <p className="px-2 pb-1 text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                        Management Contacts
                      </p>
                      {searchResults.contacts.map((c) => (
                        <Link
                          key={c.id}
                          href={`/schools/${c.schoolId}`}
                          onClick={() => setSearchOpen(false)}
                          className="flex items-center justify-between px-2.5 py-1.5 rounded hover:bg-slate-100 dark:hover:bg-zinc-800 text-xs"
                        >
                          <span>
                            <span className="font-medium">{c.name}</span>{" "}
                            <span className="text-slate-400">
                              ({c.designation})
                            </span>
                          </span>
                          <span className="text-[11px] text-slate-400">
                            {c.school.name}
                          </span>
                        </Link>
                      ))}
                    </div>
                  )}

                  {searchResults.pitches.length > 0 && (
                    <div>
                      <p className="px-2 pb-1 text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                        Personalised Pitches
                      </p>
                      {searchResults.pitches.map((p) => (
                        <Link
                          key={p.id}
                          href={`/schools/${p.schoolId}?tab=pitch`}
                          onClick={() => setSearchOpen(false)}
                          className="flex items-center justify-between px-2.5 py-1.5 rounded hover:bg-slate-100 dark:hover:bg-zinc-800 text-xs"
                        >
                          <span className="font-medium">{p.title}</span>
                          <span className="text-[11px] text-slate-400">
                            {p.school.name} • {p.pitchType}
                          </span>
                        </Link>
                      ))}
                    </div>
                  )}

                  {searchResults.competitions.length > 0 && (
                    <div>
                      <p className="px-2 pb-1 text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                        Competitions Knowledge Base
                      </p>
                      {searchResults.competitions.map((comp) => (
                        <Link
                          key={comp.id}
                          href="/competitions"
                          onClick={() => setSearchOpen(false)}
                          className="flex items-center justify-between px-2.5 py-1.5 rounded hover:bg-slate-100 dark:hover:bg-zinc-800 text-xs"
                        >
                          <span className="font-medium">{comp.name}</span>
                          <span className="text-[11px] text-slate-400">
                            {comp.format} • Grades {comp.eligibleGrades}
                          </span>
                        </Link>
                      ))}
                    </div>
                  )}
                </>
              ) : null}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
