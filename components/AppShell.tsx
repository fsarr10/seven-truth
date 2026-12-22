'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { motion } from 'motion/react';
import {
  Calendar,
  Camera,
  ChevronRight,
  Clapperboard,
  Eye,
  FolderKanban,
  LayoutDashboard,
  LogOut,
  MoreHorizontal,
  Settings,
  ShieldCheck,
  Users,
  Wallet,
  X,
} from 'lucide-react';
import { can, ROLE_LABELS, type PermissionUser } from '@/lib/permissions';
import { logoutAction } from '@/app/actions/auth-actions';
import { EASE_EDITORIAL, MotionRoot, PageReveal } from './MotionPrimitives';
import { EditorialToastProvider } from './ui/ModalAndToast';
import { LiquidGlassProvider } from './liquid-glass/LiquidGlassEngine';

interface NavEntry {
  href: string;
  label: string;
  shortLabel: string;
  visible: boolean;
  icon: React.ComponentType<{
    className?: string;
    strokeWidth?: number;
    'aria-hidden'?: boolean;
  }>;
}

export function AppShell({
  user,
  companyName,
  children,
}: {
  user: PermissionUser & { name: string };
  companyName: string;
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const [tabletExpanded, setTabletExpanded] = useState(false);
  const [mobileMoreOpen, setMobileMoreOpen] = useState(false);

  const navItems: NavEntry[] = [
    {
      href: '/admin',
      label: 'Tableau de bord',
      shortLabel: 'Admin',
      visible: user.role === 'admin',
      icon: LayoutDashboard,
    },
    {
      href: '/patron',
      label: user.role === 'admin' ? 'Vue direction' : 'Tableau de bord',
      shortLabel: 'Direction',
      visible: can(user, 'read', 'patron_dashboard'),
      icon: Eye,
    },
    {
      href: '/my',
      label: 'Mes tâches',
      shortLabel: 'Tâches',
      visible: user.role !== 'patron',
      icon: LayoutDashboard,
    },
    {
      href: '/reservations',
      label: 'Réservations',
      shortLabel: 'Salles',
      visible: can(user, 'read', 'reservations'),
      icon: Calendar,
    },
    {
      href: '/equipment',
      label: 'Matériel',
      shortLabel: 'Matériel',
      visible: can(user, 'read', 'equipment'),
      icon: Camera,
    },
    {
      href: '/projects',
      label: 'Projets',
      shortLabel: 'Projets',
      visible: can(user, 'read', 'projects'),
      icon: FolderKanban,
    },
    {
      href: '/content',
      label: 'Publications',
      shortLabel: 'Médias',
      visible: can(user, 'read', 'content_posts'),
      icon: Clapperboard,
    },
    {
      href: '/finance',
      label: 'Finance',
      shortLabel: 'Finance',
      visible: can(user, 'read', 'finance'),
      icon: Wallet,
    },
    {
      href: '/admin/users',
      label: 'Équipe',
      shortLabel: 'Équipe',
      visible: can(user, 'read', 'users'),
      icon: Users,
    },
    {
      href: '/admin/audit',
      label: 'Journal',
      shortLabel: 'Audit',
      visible: can(user, 'read', 'audit_log'),
      icon: ShieldCheck,
    },
    {
      href: '/admin/settings',
      label: 'Paramètres',
      shortLabel: 'Réglages',
      visible: can(user, 'read', 'settings'),
      icon: Settings,
    },
  ].filter((item) => item.visible);

  // Deduplicate Tableau de bord for admin (keep Admin + Mes tâches)
  const isActive = (href: string) => {
    if (href === '/admin') return pathname === '/admin';
    return pathname === href || pathname.startsWith(`${href}/`);
  };

  // Mobile bottom bar: up to 5 main sections + "Plus" button
  const mobilePrimaryItems = navItems.slice(0, 5);
  const mobileExtraItems = navItems.slice(5);

  return (
    <MotionRoot>
      <LiquidGlassProvider>
        <EditorialToastProvider>
        <div className="min-h-screen flex bg-paper text-ink">
          {/* ===============================================================
              DESKTOP (>=1024px) & TABLET (640px-1023px) GLASS SIDEBAR
          =============================================================== */}
          <aside
            aria-label="Navigation latérale"
            onMouseEnter={() => setTabletExpanded(true)}
            onMouseLeave={() => setTabletExpanded(false)}
            className={`hidden sm:flex flex-col justify-between fixed top-3 bottom-3 left-3 z-30 st-glass transition-all duration-base ease-editorial ${
              tabletExpanded ? 'w-[248px]' : 'w-[76px] lg:w-[248px]'
            }`}
          >
            <div className="p-3.5 space-y-5 overflow-y-auto">
              {/* Brand header + Tablet expand toggle */}
              <div className="flex items-center justify-between gap-2 pb-3 border-b border-neutral-200">
                <Link
                  href="/dashboard"
                  aria-label={companyName}
                  className="inline-flex items-center gap-2.5 no-underline shrink-0"
                >
                  <img
                    src="/images/seven-truth-logo.png"
                    alt={companyName}
                    width={104}
                    height={60}
                    className={`w-auto block transition-all duration-fast ${
                      tabletExpanded
                        ? 'h-9'
                        : 'h-7 lg:h-9'
                    }`}
                  />
                </Link>

                <button
                  type="button"
                  aria-label={
                    tabletExpanded ? 'Réduire le menu' : 'Déplier le menu'
                  }
                  onClick={() => setTabletExpanded((v) => !v)}
                  className="lg:hidden w-8 h-8 rounded-full border border-neutral-300 bg-white inline-flex items-center justify-center text-ink hover:border-violet cursor-pointer"
                >
                  <ChevronRight
                    className={`w-4 h-4 transition-transform duration-fast ${
                      tabletExpanded ? 'rotate-180' : ''
                    }`}
                    strokeWidth={1.5}
                    aria-hidden={true}
                  />
                </button>
              </div>

              {/* Navigation items with sliding violet active indicator (250ms) */}
              <nav aria-label="Sections de l'espace interne" className="space-y-1">
                {navItems.map((item) => {
                  const active = isActive(item.href);
                  const Icon = item.icon;
                  return (
                    <Link
                      key={item.href}
                      href={item.href}
                      aria-label={item.label}
                      aria-current={active ? 'page' : undefined}
                      className={`relative flex items-center gap-3 px-3 py-2.5 rounded-[12px] text-sm font-medium no-underline transition-colors duration-fast ${
                        active
                          ? 'text-violet-deep font-semibold'
                          : 'text-neutral-500 hover:text-ink hover:bg-white/60'
                      }`}
                    >
                      {active && (
                        <motion.span
                          layoutId="st-nav-indicator"
                          transition={{ duration: 0.25, ease: EASE_EDITORIAL }}
                          className="absolute inset-0 rounded-[12px] bg-vermilion-tint border border-vermilion -z-10"
                          aria-hidden="true"
                        />
                      )}
                      <Icon
                        className={`w-6 h-6 shrink-0 ${
                          active ? 'text-violet' : 'text-neutral-500'
                        }`}
                        strokeWidth={1.5}
                        aria-hidden={true}
                      />
                      <span
                        className={`truncate ${
                          tabletExpanded ? 'inline' : 'hidden lg:inline'
                        }`}
                      >
                        {item.label}
                      </span>
                    </Link>
                  );
                })}
              </nav>
            </div>

            {/* Bottom profile + logout */}
            <div className="p-3.5 border-t border-neutral-200 space-y-2.5">
              <div
                className={`px-2 ${
                  tabletExpanded ? 'block' : 'hidden lg:block'
                }`}
              >
                <div className="text-sm font-semibold text-ink truncate">
                  {user.name}
                </div>
                <div className="text-xs font-medium text-violet-deep truncate">
                  {ROLE_LABELS[user.role]}
                </div>
              </div>

              <form action={logoutAction}>
                <button
                  type="submit"
                  aria-label="Déconnexion"
                  className="w-full st-btn-secondary py-2 px-3 min-h-[40px] text-xs"
                >
                  <LogOut
                    className="w-5 h-5 shrink-0"
                    strokeWidth={1.5}
                    aria-hidden={true}
                  />
                  <span
                    className={tabletExpanded ? 'inline' : 'hidden lg:inline'}
                  >
                    Déconnexion
                  </span>
                </button>
              </form>
            </div>
          </aside>

          {/* ===============================================================
              MAIN CONTENT AREA (centered max-w 1440px)
          =============================================================== */}
          <div className="flex-1 min-w-0 sm:pl-[92px] lg:pl-[264px] pb-[calc(6rem+env(safe-area-inset-bottom))] sm:pb-8">
            {/* Mobile top compact header (<= 639px) */}
            <header className="sm:hidden sticky top-2 z-30 st-glass mx-3 mt-2 px-4 h-14 flex items-center justify-between">
              <Link href="/dashboard" aria-label={companyName}>
                <img
                  src="/images/seven-truth-logo.png"
                  alt={companyName}
                  width={96}
                  height={56}
                  className="h-8 w-auto block"
                />
              </Link>
              <span className="st-badge">{ROLE_LABELS[user.role]}</span>
            </header>

            <main className="st-shell-container py-6 sm:py-8">
              <PageReveal>{children}</PageReveal>
            </main>
          </div>

          {/* ===============================================================
              MOBILE BOTTOM NAV (<= 639px): 5 main sections + "Plus"
          =============================================================== */}
          <nav
            aria-label="Navigation mobile"
            className="sm:hidden fixed bottom-2 inset-x-2 z-30 st-glass px-1.5 pt-1.5 pb-[calc(0.375rem+env(safe-area-inset-bottom))]"
          >
            <div className="grid grid-cols-6 gap-1">
              {mobilePrimaryItems.map((item) => {
                const active = isActive(item.href);
                const Icon = item.icon;
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    aria-label={item.label}
                    aria-current={active ? 'page' : undefined}
                    className={`flex flex-col items-center justify-center py-1.5 px-1 rounded-[12px] text-[10px] font-medium no-underline min-h-[44px] transition-transform duration-150 active:scale-95 ${
                      active
                        ? 'bg-violet text-white font-semibold'
                        : 'text-neutral-500'
                    }`}
                  >
                    <Icon
                      className="w-5 h-5 mb-0.5"
                      strokeWidth={1.5}
                      aria-hidden={true}
                    />
                    <span className="truncate max-w-full">
                      {item.shortLabel}
                    </span>
                  </Link>
                );
              })}

              <button
                type="button"
                aria-label="Plus de sections"
                aria-expanded={mobileMoreOpen}
                onClick={() => setMobileMoreOpen(true)}
                className="flex flex-col items-center justify-center py-1.5 px-1 rounded-[12px] text-[10px] font-medium text-neutral-500 min-h-[44px] cursor-pointer"
              >
                <MoreHorizontal
                  className="w-5 h-5 mb-0.5"
                  strokeWidth={1.5}
                  aria-hidden={true}
                />
                <span>Plus</span>
              </button>
            </div>
          </nav>

          {/* Mobile "Plus" drawer */}
          {mobileMoreOpen && (
            <div
              role="dialog"
              aria-modal="true"
              aria-label="Menu complet"
              onClick={(e) => {
                if (e.target === e.currentTarget) setMobileMoreOpen(false);
              }}
              className="sm:hidden fixed inset-0 z-50 bg-ink/50 flex items-end"
            >
              <div className="w-full max-h-[82vh] overflow-y-auto bg-white rounded-t-[18px] p-5 pb-[calc(1.25rem+env(safe-area-inset-bottom))] space-y-4 border-t border-neutral-200">
                <div className="flex items-center justify-between pb-3 border-b border-neutral-200">
                  <div>
                    <div className="text-sm font-semibold text-ink">
                      {user.name}
                    </div>
                    <div className="text-xs text-violet-deep">
                      {ROLE_LABELS[user.role]}
                    </div>
                  </div>
                  <button
                    type="button"
                    aria-label="Fermer le menu"
                    onClick={() => setMobileMoreOpen(false)}
                    className="w-10 h-10 rounded-full border border-neutral-300 inline-flex items-center justify-center"
                  >
                    <X className="w-5 h-5" strokeWidth={1.5} aria-hidden={true} />
                  </button>
                </div>

                {mobileExtraItems.length > 0 && (
                  <div className="grid grid-cols-2 gap-2">
                    {mobileExtraItems.map((item) => {
                      const Icon = item.icon;
                      return (
                        <Link
                          key={item.href}
                          href={item.href}
                          onClick={() => setMobileMoreOpen(false)}
                          className="flex items-center gap-2.5 p-3 rounded-[12px] border border-neutral-200 text-sm font-medium text-ink no-underline"
                        >
                          <Icon
                            className="w-5 h-5 text-violet"
                            strokeWidth={1.5}
                            aria-hidden={true}
                          />
                          <span>{item.label}</span>
                        </Link>
                      );
                    })}
                  </div>
                )}

                <form action={logoutAction}>
                  <button type="submit" className="st-btn-secondary w-full">
                    <LogOut className="w-4 h-4" strokeWidth={1.5} aria-hidden={true} />
                    Déconnexion
                  </button>
                </form>
              </div>
            </div>
          )}
        </div>
      </EditorialToastProvider>
      </LiquidGlassProvider>
    </MotionRoot>
  );
}
