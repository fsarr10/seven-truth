'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { AnimatePresence, motion } from 'motion/react';
import { Menu, X, LogOut } from 'lucide-react';
import { can, ROLE_LABELS, type PermissionUser } from '@/lib/permissions';
import { logoutAction } from '@/app/actions/auth-actions';
import { EASE_EDITORIAL, MotionRoot, PageReveal } from './MotionPrimitives';
import { EditorialToastProvider } from './ui/ModalAndToast';

interface NavItem {
  href: string;
  label: string;
  shortLabel: string;
  visible: boolean;
}

export function AppShell({
  user,
  companyName,
  children,
}: {
  user: PermissionUser & { name: string; email: string };
  companyName: string;
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const navItems: NavItem[] = [
    {
      href: '/admin',
      label: 'Pilotage',
      shortLabel: 'Pilotage',
      visible: can(user, 'read', 'admin_dashboard'),
    },
    {
      href: '/patron',
      label: 'Direction',
      shortLabel: 'Direction',
      visible: can(user, 'read', 'patron_dashboard'),
    },
    {
      href: '/my',
      label: 'Mon espace',
      shortLabel: 'Tâches',
      visible: user.role !== 'patron',
    },
    {
      href: '/reservations',
      label: 'Salles',
      shortLabel: 'Salles',
      visible: can(user, 'read', 'reservations'),
    },
    {
      href: '/finance',
      label: 'Finances',
      shortLabel: 'Finances',
      visible: can(user, 'read', 'finance') && user.role === 'admin',
    },
    {
      href: '/equipment',
      label: 'Matériel',
      shortLabel: 'Matériel',
      visible: can(user, 'read', 'equipment'),
    },
    {
      href: '/projects',
      label: 'Projets',
      shortLabel: 'Projets',
      visible: can(user, 'read', 'projects'),
    },
    {
      href: '/content',
      label: 'Publications',
      shortLabel: 'Médias',
      visible: can(user, 'read', 'content_posts'),
    },
    {
      href: '/admin/users',
      label: 'Comptes',
      shortLabel: 'Comptes',
      visible: can(user, 'read', 'users'),
    },
    {
      href: '/admin/audit',
      label: 'Audit',
      shortLabel: 'Audit',
      visible: can(user, 'read', 'audit_log'),
    },
    {
      href: '/admin/settings',
      label: 'Paramètres',
      shortLabel: 'Réglages',
      visible: can(user, 'read', 'settings'),
    },
  ].filter((item) => item.visible);

  const isActive = (href: string) => {
    if (href === '/admin') return pathname === '/admin';
    return pathname === href || pathname.startsWith(`${href}/`);
  };

  const bottomPrimaryItems = navItems.slice(0, 4);

  return (
    <MotionRoot>
      <EditorialToastProvider>
        <div className="min-h-screen flex flex-col bg-paper text-ink">
          {/* Top Editorial Masthead */}
          <header className="sticky top-0 z-30 bg-paper border-b border-ink">
            <div className="st-shell-container min-h-16 py-2.5 flex items-center justify-between gap-4">
              <div className="flex items-center gap-5 min-w-0">
                <Link
                  href="/dashboard"
                  className="font-display text-lg tracking-normal no-underline shrink-0 text-ink"
                >
                  {companyName.toUpperCase()}
                </Link>

                <nav
                  aria-label="Navigation principale"
                  className="hidden lg:flex items-center gap-0.5 flex-wrap"
                >
                  {navItems.map((item) => {
                    const active = isActive(item.href);
                    return (
                      <Link
                        key={item.href}
                        href={item.href}
                        aria-current={active ? 'page' : undefined}
                        className="relative px-2.5 py-1.5 text-xs font-medium no-underline whitespace-nowrap"
                        style={{
                          color: active ? '#FAF7F0' : '#111111',
                        }}
                      >
                        {active && (
                          <motion.span
                            layoutId="nav-active-editorial"
                            transition={{
                              duration: 0.24,
                              ease: EASE_EDITORIAL,
                            }}
                            className="absolute inset-0 bg-ink"
                            aria-hidden="true"
                          />
                        )}
                        <span className="relative z-10">{item.label}</span>
                      </Link>
                    );
                  })}
                </nav>
              </div>

              <div className="flex items-center gap-3">
                <div className="hidden sm:flex flex-col items-end text-right">
                  <span className="text-sm font-medium leading-tight">
                    {user.name}
                  </span>
                  <span className="font-mono-num text-xs text-neutral-500 leading-tight">
                    {ROLE_LABELS[user.role]}
                  </span>
                </div>

                <form action={logoutAction}>
                  <button
                    type="submit"
                    className="st-btn-secondary text-xs px-3 py-1.5 min-h-0 h-9"
                    aria-label="Déconnexion"
                    title="Se déconnecter"
                  >
                    <LogOut className="w-3.5 h-3.5" aria-hidden="true" />
                    <span className="hidden sm:inline">Déconnexion</span>
                  </button>
                </form>

                <button
                  type="button"
                  className="lg:hidden st-btn-secondary p-2 min-h-0 h-9 w-9"
                  aria-expanded={mobileMenuOpen}
                  aria-label="Ouvrir le menu plein écran"
                  onClick={() => setMobileMenuOpen(true)}
                >
                  <Menu className="w-4 h-4" aria-hidden="true" />
                </button>
              </div>
            </div>
          </header>

          {/* Full-screen mobile navigation sheet */}
          <AnimatePresence>
            {mobileMenuOpen && (
              <motion.div
                key="internal-fullscreen-nav"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.22, ease: EASE_EDITORIAL }}
                className="fixed inset-0 z-50 bg-paper flex flex-col justify-between p-6 lg:hidden overflow-y-auto"
                role="dialog"
                aria-modal="true"
                aria-label="Navigation espace interne"
              >
                <div>
                  <div className="flex items-center justify-between pb-4 border-b border-ink">
                    <div>
                      <span className="font-display text-lg block">
                        {companyName.toUpperCase()}
                      </span>
                      <span className="font-mono-num text-xs text-neutral-500">
                        {user.name} — {ROLE_LABELS[user.role]}
                      </span>
                    </div>
                    <button
                      type="button"
                      aria-label="Fermer le menu"
                      onClick={() => setMobileMenuOpen(false)}
                      className="st-btn-secondary p-2 min-h-0 h-10 w-10"
                    >
                      <X className="w-5 h-5" aria-hidden="true" />
                    </button>
                  </div>

                  <nav className="flex flex-col divide-y divide-neutral-300 my-6">
                    {navItems.map((item, idx) => {
                      const active = isActive(item.href);
                      return (
                        <Link
                          key={item.href}
                          href={item.href}
                          onClick={() => setMobileMenuOpen(false)}
                          className="py-3.5 flex items-baseline justify-between no-underline"
                        >
                          <span className="font-display text-xl">
                            {item.label}
                          </span>
                          <span
                            className="font-mono-num text-xs"
                            style={{
                              color: active ? '#D7261E' : '#5C584F',
                            }}
                          >
                            {active ? 'ACTIF' : `0${idx + 1}`}
                          </span>
                        </Link>
                      );
                    })}
                  </nav>
                </div>

                <div className="pt-4 border-t border-ink flex items-center justify-between text-xs font-mono-num">
                  <span>THIÈS, SÉNÉGAL</span>
                  <span>AFRICA/DAKAR · FCFA</span>
                </div>
              </motion.div>
            )}
          </AnimatePresence>

          {/* Main Content */}
          <main className="flex-1 py-6 md:py-10 pb-24 lg:pb-12">
            <div className="st-shell-container">
              <PageReveal key={pathname}>{children}</PageReveal>
            </div>
          </main>

          {/* Desktop Footer */}
          <footer className="hidden lg:block border-t border-neutral-300 py-4 text-xs text-neutral-500">
            <div className="st-shell-container flex flex-wrap items-center justify-between gap-2 font-mono-num">
              <span>{companyName.toUpperCase()} · THIÈS, SÉNÉGAL</span>
              <span>FUSEAU AFRICA/DAKAR (UTC+0) · MONNAIE FCFA</span>
            </div>
          </footer>

          {/* Mobile Fixed Bottom Navigation Bar (< 1024px) */}
          <nav
            aria-label="Accès rapide mobile"
            className="lg:hidden fixed bottom-0 inset-x-0 z-30 bg-paper border-t border-ink grid"
            style={{
              gridTemplateColumns: `repeat(${bottomPrimaryItems.length + 1}, minmax(0, 1fr))`,
            }}
          >
            {bottomPrimaryItems.map((item) => {
              const active = isActive(item.href);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className="h-14 flex flex-col items-center justify-center text-xs font-medium no-underline border-r border-neutral-300"
                  style={
                    active
                      ? {
                          backgroundColor: '#111111',
                          color: '#FAF7F0',
                        }
                      : {
                          color: '#111111',
                        }
                  }
                >
                  <span className="truncate px-1">{item.shortLabel}</span>
                </Link>
              );
            })}
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              className="h-14 flex flex-col items-center justify-center text-xs font-mono-num font-medium cursor-pointer"
            >
              Plus
            </button>
          </nav>
        </div>
      </EditorialToastProvider>
    </MotionRoot>
  );
}
