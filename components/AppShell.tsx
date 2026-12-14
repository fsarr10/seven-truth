'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { AnimatePresence, motion } from 'motion/react';
import { Menu, X, LogOut } from 'lucide-react';
import { can, ROLE_LABELS, type PermissionUser } from '@/lib/permissions';
import { logoutAction } from '@/app/actions/auth-actions';
import { MotionRoot, PageReveal } from './MotionPrimitives';

interface NavItem {
  href: string;
  label: string;
  visible: boolean;
}

const EASE_DRAWER: [number, number, number, number] = [0.32, 0.72, 0, 1];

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
  const [mobileOpen, setMobileOpen] = useState(false);

  const navItems: NavItem[] = [
    {
      href: '/admin',
      label: 'Vue admin',
      visible: can(user, 'read', 'admin_dashboard'),
    },
    {
      href: '/patron',
      label: 'Tableau patron',
      visible: can(user, 'read', 'patron_dashboard'),
    },
    {
      href: '/my',
      label: 'Mon espace',
      visible: user.role !== 'patron',
    },
    {
      href: '/reservations',
      label: 'Réservations',
      visible: can(user, 'read', 'reservations'),
    },
    {
      href: '/finance',
      label: 'Finances',
      visible: can(user, 'read', 'finance') && user.role === 'admin',
    },
    {
      href: '/equipment',
      label: 'Matériel',
      visible: can(user, 'read', 'equipment'),
    },
    {
      href: '/projects',
      label: 'Projets',
      visible: can(user, 'read', 'projects'),
    },
    {
      href: '/content',
      label: 'Publications',
      visible: can(user, 'read', 'content_posts'),
    },
    {
      href: '/admin/users',
      label: 'Comptes',
      visible: can(user, 'read', 'users'),
    },
    {
      href: '/admin/audit',
      label: 'Audit',
      visible: can(user, 'read', 'audit_log'),
    },
    {
      href: '/admin/settings',
      label: 'Paramètres',
      visible: can(user, 'read', 'settings'),
    },
  ].filter((item) => item.visible);

  const isActive = (href: string) => {
    if (href === '/admin') return pathname === '/admin';
    return pathname === href || pathname.startsWith(`${href}/`);
  };

  return (
    <MotionRoot>
      <div className="min-h-screen flex flex-col">
        <header
          className="sticky top-0 z-30 border-b backdrop-blur-sm"
          style={{
            backgroundColor: 'rgba(243, 239, 228, 0.94)',
            borderColor: 'var(--color-border-strong)',
          }}
        >
          <div className="st-shell-container py-3 flex items-center justify-between gap-4">
            <div className="flex items-center gap-6 min-w-0">
              <Link
                href="/dashboard"
                className="flex items-center gap-2.5 shrink-0 no-underline group"
              >
                <span
                  className="font-display inline-flex items-center justify-center w-8 h-8 text-base transition-transform duration-150 group-hover:scale-105"
                  style={{
                    backgroundColor: 'var(--color-ink)',
                    color: 'var(--color-paper)',
                  }}
                >
                  7T
                </span>
                <span className="font-display text-xl tracking-normal">
                  {companyName}
                </span>
              </Link>

              <nav
                aria-label="Navigation principale"
                className="hidden lg:flex items-center gap-1 flex-wrap"
              >
                {navItems.map((item) => {
                  const active = isActive(item.href);
                  return (
                    <Link
                      key={item.href}
                      href={item.href}
                      aria-current={active ? 'page' : undefined}
                      className="relative px-2.5 py-1.5 text-sm font-medium rounded-sm no-underline"
                      style={{
                        color: active ? 'var(--color-paper)' : 'var(--color-ink)',
                      }}
                    >
                      {active && (
                        <motion.span
                          layoutId="nav-active-pill"
                          transition={{
                            type: 'spring',
                            stiffness: 480,
                            damping: 36,
                          }}
                          className="absolute inset-0 rounded-sm"
                          style={{ backgroundColor: 'var(--color-ink)' }}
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
                <span
                  className="text-xs leading-tight"
                  style={{ color: 'var(--color-ink-muted)' }}
                >
                  {ROLE_LABELS[user.role]}
                </span>
              </div>

              <form action={logoutAction}>
                <button
                  type="submit"
                  className="st-btn-secondary text-xs px-2.5 py-1.5"
                  aria-label="Déconnexion"
                  title="Se déconnecter"
                >
                  <LogOut className="w-3.5 h-3.5" aria-hidden="true" />
                  <span className="hidden sm:inline">Déconnexion</span>
                </button>
              </form>

              <button
                type="button"
                className="lg:hidden st-btn-secondary p-2"
                aria-expanded={mobileOpen}
                aria-label="Ouvrir le menu"
                onClick={() => setMobileOpen((prev) => !prev)}
              >
                {mobileOpen ? (
                  <X className="w-4 h-4" aria-hidden="true" />
                ) : (
                  <Menu className="w-4 h-4" aria-hidden="true" />
                )}
              </button>
            </div>
          </div>

          <AnimatePresence>
            {mobileOpen && (
              <motion.nav
                key="mobile-nav"
                initial={{ opacity: 0, y: -8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -8 }}
                transition={{ duration: 0.2, ease: EASE_DRAWER }}
                aria-label="Menu mobile"
                className="lg:hidden border-t px-5 py-3 flex flex-col gap-1"
                style={{
                  backgroundColor: 'var(--color-paper)',
                  borderColor: 'var(--color-border)',
                }}
              >
                <div
                  className="pb-2 mb-2 border-b text-xs"
                  style={{
                    borderColor: 'var(--color-border)',
                    color: 'var(--color-ink-muted)',
                  }}
                >
                  Connecté en tant que <strong>{user.name}</strong> ({ROLE_LABELS[user.role]})
                </div>
                {navItems.map((item) => {
                  const active = isActive(item.href);
                  return (
                    <Link
                      key={item.href}
                      href={item.href}
                      onClick={() => setMobileOpen(false)}
                      className="px-3 py-2 text-sm font-medium rounded-sm no-underline"
                      style={
                        active
                          ? {
                              backgroundColor: 'var(--color-ink)',
                              color: 'var(--color-paper)',
                            }
                          : { color: 'var(--color-ink)' }
                      }
                    >
                      {item.label}
                    </Link>
                  );
                })}
              </motion.nav>
            )}
          </AnimatePresence>
        </header>

        <main className="flex-1 py-6 md:py-8">
          <div className="st-shell-container">
            <PageReveal key={pathname}>{children}</PageReveal>
          </div>
        </main>

        <footer
          className="border-t py-4 text-xs"
          style={{
            borderColor: 'var(--color-border)',
            color: 'var(--color-ink-subtle)',
          }}
        >
          <div className="st-shell-container flex flex-wrap items-center justify-between gap-2">
            <span>{companyName} — Thiès, Sénégal</span>
            <span className="font-mono-num">
              Fuseau Africa/Dakar (UTC+0) — Monnaie FCFA
            </span>
          </div>
        </footer>
      </div>
    </MotionRoot>
  );
}
