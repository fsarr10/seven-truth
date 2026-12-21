'use client';

import React, { useEffect, useRef, useState } from 'react';
import dynamic from 'next/dynamic';
import Image from 'next/image';
import Link from 'next/link';
import * as Accordion from '@radix-ui/react-accordion';
import { AnimatePresence, motion } from 'motion/react';
import {
  ArrowUpRight,
  Bot,
  Globe,
  Menu,
  MessageSquare,
  Plus,
  Server,
  ShieldCheck,
  Smartphone,
  Star,
  Workflow,
  X,
} from 'lucide-react';
import {
  ABOUT_CONTENT,
  ABOUT_STRIP_IMAGES,
  DIGITAL_INTRO,
  DIGITAL_SERVICES_DATA,
  EQUIPMENT_CATALOG,
  FAQ_ITEMS,
  GEAR_CATEGORY_LABELS,
  HERO_CONTENT,
  METRICS_TILES,
  NAV_LINKS,
  PROJECT_TYPES,
  PROJECTS_STACK,
  REAL_TESTIMONIALS,
  SENLUDO_SHOWCASE,
  SERVICES_DATA,
  SITE_META,
  type DigitalServiceItem,
  type GearCategory,
} from '@/content/site-data';
import { contactFormSchema } from '@/lib/contact-schema';
import { setVinylPhase, vinylScrollStore } from '@/lib/vinyl-scroll-store';
import { LenisScrollSync, PageFadeShell } from '@/components/ExperienceProviders';
import { StaticVinylDisc } from '@/components/StaticVinylDisc';
import {
  GlassActionButton,
  GlassBadge,
  GlassCard,
  GlassTabs,
  LiquidGlassProvider,
} from '@/components/liquid-glass/LiquidGlassEngine';

const EASE_EDITORIAL: [number, number, number, number] = [0.22, 1, 0.36, 1];

const LazyVinyl3DStage = dynamic(() => import('@/components/Vinyl3DStage'), {
  ssr: false,
  loading: () => null,
});

function MissingPhotoBlock({
  label,
  className = '',
}: {
  label: string;
  className?: string;
}) {
  return (
    <div
      className={`bg-neutral-100 border border-neutral-200 flex items-center justify-center p-6 text-center ${className}`}
    >
      <span className="font-mono-num text-xs text-ink font-medium px-3 py-1.5 bg-paper border border-neutral-300 rounded-[14px]">
        {label}
      </span>
    </div>
  );
}

function MetricCounter({
  value,
  suffix = '',
  reducedMotion,
}: {
  value: number | null;
  suffix?: string;
  reducedMotion: boolean;
}) {
  const [displayValue, setDisplayValue] = useState<number>(value ?? 0);
  const elRef = useRef<HTMLSpanElement>(null);
  const hasAnimated = useRef(false);

  useEffect(() => {
    if (value === null) return;
    if (reducedMotion) {
      setDisplayValue(value);
      return;
    }

    const node = elRef.current;
    if (!node) return;

    const io = new IntersectionObserver(
      (entries) => {
        if (!entries[0]?.isIntersecting || hasAnimated.current) return;
        hasAnimated.current = true;
        const start = performance.now();
        const duration = 650;
        const tick = (now: number) => {
          const progress = Math.min(1, (now - start) / duration);
          const eased = 1 - Math.pow(1 - progress, 3);
          setDisplayValue(Math.round(value * eased));
          if (progress < 1) requestAnimationFrame(tick);
        };
        requestAnimationFrame(tick);
      },
      { threshold: 0.35 }
    );
    io.observe(node);
    return () => io.disconnect();
  }, [value, reducedMotion]);

  if (value === null) {
    return (
      <span
        ref={elRef}
        className="font-mono-num text-lg md:text-xl font-bold tracking-tight block"
      >
        [À FOURNIR]
      </span>
    );
  }

  return (
    <span
      ref={elRef}
      className="font-mono-num text-2xl md:text-3xl font-bold tracking-tight block"
    >
      {displayValue}
      {suffix}
    </span>
  );
}

export function PublicExperience({
  initialContactSent,
  initialContactError,
}: {
  initialContactSent?: string;
  initialContactError?: string;
}) {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const [activeSection, setActiveSection] = useState<string>('#accueil');
  const [enable3DStage, setEnable3DStage] = useState(false);
  const [prefersReducedMotion, setPrefersReducedMotion] = useState(false);

  // Services accordion (default open: first service)
  const [openServiceId, setOpenServiceId] = useState<string>(
    SERVICES_DATA[0]?.id ?? 'tournage-photo'
  );
  // FAQ accordion (default open: first item)
  const [openFaqId, setOpenFaqId] = useState<string>(FAQ_ITEMS[0]?.id ?? '');
  // Equipment filter
  const [gearCategory, setGearCategory] = useState<'all' | GearCategory>('all');

  // Contact form state
  const [contactName, setContactName] = useState('');
  const [contactPhone, setContactPhone] = useState('');
  const [projectType, setProjectType] = useState(PROJECT_TYPES[0] ?? '');
  const [contactMessage, setContactMessage] = useState('');
  const [consentChecked, setConsentChecked] = useState(false);
  const [contactError, setContactError] = useState<string | null>(
    initialContactError ?? null
  );
  const [contactSubmitting, setContactSubmitting] = useState(false);
  const [contactConfirmed, setContactConfirmed] = useState<{
    referenceCode: string;
    name: string;
    projectType: string;
    mailtoUrl: string;
  } | null>(null);

  const topSentinelRef = useRef<HTMLDivElement>(null);
  const heroSectionRef = useRef<HTMLElement>(null);
  const aboutSectionRef = useRef<HTMLElement>(null);
  const servicesSectionRef = useRef<HTMLElement>(null);
  const projectsSectionRef = useRef<HTMLElement>(null);

  // Navbar threshold via IntersectionObserver (zero scroll event listener)
  useEffect(() => {
    const sentinel = topSentinelRef.current;
    if (!sentinel) return;
    const io = new IntersectionObserver(
      (entries) => {
        setScrolled(!entries[0]?.isIntersecting);
      },
      { threshold: 0 }
    );
    io.observe(sentinel);
    return () => io.disconnect();
  }, []);

  // Active nav section indicator via IntersectionObserver
  useEffect(() => {
    const ids = ['accueil', 'services', 'digital', 'projets', 'location', 'contact'];
    const els = ids
      .map((id) => document.getElementById(id))
      .filter((el): el is HTMLElement => Boolean(el));
    if (els.length === 0) return;

    const io = new IntersectionObserver(
      (entries) => {
        const visible = entries
          .filter((e) => e.isIntersecting)
          .sort((a, b) => b.intersectionRatio - a.intersectionRatio)[0];
        if (visible?.target?.id) {
          setActiveSection(`#${visible.target.id}`);
        }
      },
      { rootMargin: '-30% 0px -55% 0px', threshold: [0.05, 0.2] }
    );
    els.forEach((el) => io.observe(el));
    return () => io.disconnect();
  }, []);

  // Device capability & reduced-motion gate for deferred 3D vinyl
  useEffect(() => {
    const reduced = window.matchMedia(
      '(prefers-reduced-motion: reduce)'
    ).matches;
    setPrefersReducedMotion(reduced);
    if (reduced) {
      setEnable3DStage(false);
      return;
    }

    const isDesktop = window.innerWidth >= 1024;
    const nav = navigator as Navigator & {
      deviceMemory?: number;
      connection?: { saveData?: boolean };
    };
    const lowMemory =
      typeof nav.deviceMemory === 'number' && nav.deviceMemory < 4;
    const lowCores =
      typeof nav.hardwareConcurrency === 'number' &&
      nav.hardwareConcurrency < 4;
    const saveData = Boolean(nav.connection?.saveData);

    if (!isDesktop || lowMemory || lowCores || saveData) {
      setEnable3DStage(false);
      return;
    }

    const timer = window.setTimeout(() => setEnable3DStage(true), 160);
    return () => window.clearTimeout(timer);
  }, []);

  // GSAP ScrollTrigger choreography: 3D vinyl scroll conductor on desktop only
  useEffect(() => {
    const reduced = window.matchMedia(
      '(prefers-reduced-motion: reduce)'
    ).matches;
    if (reduced || window.innerWidth < 1024) return;

    let ctx: { revert: () => void } | undefined;
    let cancelled = false;

    const initGsap = async () => {
      const [{ default: gsap }, { ScrollTrigger }] = await Promise.all([
        import('gsap'),
        import('gsap/ScrollTrigger'),
      ]);
      if (cancelled) return;

      gsap.registerPlugin(ScrollTrigger);

      ctx = gsap.context(() => {
        ScrollTrigger.create({
          trigger: document.body,
          start: 'top top',
          end: 'bottom bottom',
          onUpdate: (self) => {
            vinylScrollStore.scrollSpin = self.progress * Math.PI * 3.5;
          },
        });

        if (heroSectionRef.current) {
          ScrollTrigger.create({
            trigger: heroSectionRef.current,
            start: 'top top',
            end: 'bottom center',
            onEnter: () => setVinylPhase('hero'),
            onEnterBack: () => setVinylPhase('hero'),
          });
        }

        if (aboutSectionRef.current) {
          ScrollTrigger.create({
            trigger: aboutSectionRef.current,
            start: 'top center',
            end: 'bottom center',
            onEnter: () => setVinylPhase('about'),
            onEnterBack: () => setVinylPhase('about'),
          });
        }

        if (servicesSectionRef.current) {
          ScrollTrigger.create({
            trigger: servicesSectionRef.current,
            start: 'top center',
            end: 'bottom center',
            onEnter: () => setVinylPhase('services'),
            onEnterBack: () => setVinylPhase('services'),
          });
        }

        if (projectsSectionRef.current) {
          ScrollTrigger.create({
            trigger: projectsSectionRef.current,
            start: 'top center',
            end: 'bottom center',
            onEnter: () => setVinylPhase('projects'),
            onEnterBack: () => setVinylPhase('projects'),
            onLeave: () => setVinylPhase('hidden'),
          });
        }
      });
    };

    const timer = window.setTimeout(initGsap, 180);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
      ctx?.revert();
    };
  }, []);

  const activeService =
    SERVICES_DATA.find((s) => s.id === openServiceId) ?? SERVICES_DATA[0]!;

  const filteredEquipment =
    gearCategory === 'all'
      ? EQUIPMENT_CATALOG
      : EQUIPMENT_CATALOG.filter((item) => item.category === gearCategory);

  const handleRequestGearQuote = (gearName: string) => {
    setProjectType('Location de matériel');
    setContactMessage(`Demande de devis pour : ${gearName}`);
    setContactConfirmed(null);
    setContactError(null);
    const target = document.getElementById('contact');
    target?.scrollIntoView({
      behavior: prefersReducedMotion ? 'auto' : 'smooth',
    });
    window.setTimeout(() => document.getElementById('ct-name')?.focus(), 250);
  };

  const handleRequestDigitalService = (serviceTitle: string) => {
    setProjectType('Seven Truth Digital (site, app, automatisation)');
    setContactMessage(`Projet Seven Truth Digital : ${serviceTitle}`);
    setContactConfirmed(null);
    setContactError(null);
    const target = document.getElementById('contact');
    target?.scrollIntoView({
      behavior: prefersReducedMotion ? 'auto' : 'smooth',
    });
    window.setTimeout(() => document.getElementById('ct-name')?.focus(), 250);
  };

  const renderDigitalIcon = (iconKey: DigitalServiceItem['iconKey']) => {
    const props = {
      className: 'w-5 h-5 text-vermilion',
      strokeWidth: 1.5,
      'aria-hidden': true as const,
    };
    switch (iconKey) {
      case 'web':
        return <Globe {...props} />;
      case 'mobile':
        return <Smartphone {...props} />;
      case 'automation':
        return <Workflow {...props} />;
      case 'whatsapp':
        return <MessageSquare {...props} />;
      case 'hosting':
        return <Server {...props} />;
      case 'security':
        return <ShieldCheck {...props} />;
      case 'ai':
        return <Bot {...props} />;
    }
  };

  const handleContactSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setContactError(null);

    const parsed = contactFormSchema.safeParse({
      name: contactName,
      phone: contactPhone,
      projectType,
      message: contactMessage,
      consent: consentChecked,
    });

    if (!parsed.success) {
      setContactError(
        parsed.error.issues[0]?.message ?? 'Veuillez vérifier votre saisie.'
      );
      return;
    }

    setContactSubmitting(true);
    try {
      const res = await fetch('/api/contact', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(parsed.data),
      });
      const json = await res.json();
      if (!res.ok || !json.ok) {
        setContactError(json.error ?? 'Envoi impossible pour le moment.');
        return;
      }
      setContactConfirmed(json.contact);
    } catch {
      setContactError('Connexion indisponible. Réessayez dans un instant.');
    } finally {
      setContactSubmitting(false);
    }
  };

  return (
    <PageFadeShell>
      <LiquidGlassProvider>
        <LenisScrollSync />
        {enable3DStage && <LazyVinyl3DStage />}

      <div id="accueil" className="min-h-screen bg-paper text-ink relative">
        <div
          ref={topSentinelRef}
          aria-hidden="true"
          className="absolute top-0 left-0 h-6 w-px pointer-events-none"
        />
        {/* ===============================================================
            1. EN-TÊTE ET HERO SCINDÉ
        =============================================================== */}
        <header
          className="fixed top-0 inset-x-0 z-40 transition-colors duration-fast ease-editorial"
          style={{
            backgroundColor: scrolled ? '#FFFFFF' : 'rgba(255, 255, 255, 0.94)',
            borderBottom: scrolled
              ? '1px solid #111111'
              : '1px solid #EBEBEB',
          }}
        >
          <div className="st-container h-16 flex items-center justify-between gap-4">
            <a
              href="#accueil"
              className="no-underline inline-flex items-center shrink-0"
              aria-label="Seven Truth, accueil"
            >
              <img
                src="/images/seven-truth-logo.png"
                alt="Seven Truth"
                width={122}
                height={71}
                className="h-9 w-auto block"
              />
            </a>

            {/* Desktop navigation (> 900px) */}
            <nav
              aria-label="Navigation principale"
              className="hidden min-[901px]:flex items-center gap-6 text-sm font-medium"
            >
              {NAV_LINKS.map((item) => {
                const isActive = activeSection === item.href;
                return (
                  <a
                    key={item.href}
                    href={item.href}
                    aria-current={isActive ? 'page' : undefined}
                    className={`py-1 no-underline transition-colors duration-fast border-b-2 ${
                      isActive
                        ? 'text-vermilion border-vermilion font-semibold'
                        : 'text-ink border-transparent hover:text-vermilion'
                    }`}
                  >
                    {item.label}
                  </a>
                );
              })}
            </nav>

            <a
              href="#contact"
              className="hidden min-[901px]:inline-flex st-btn-accent text-sm py-2 px-4 min-h-[40px] no-underline"
            >
              Votre projet
            </a>

            {/* Tablet & mobile (<= 900px): round menu button top right */}
            <button
              type="button"
              aria-label="Ouvrir le menu"
              aria-expanded={mobileMenuOpen}
              onClick={() => setMobileMenuOpen(true)}
              className="min-[901px]:hidden w-11 h-11 rounded-full border border-ink bg-paper text-ink inline-flex items-center justify-center hover:bg-neutral-50 cursor-pointer"
            >
              <Menu className="w-5 h-5" aria-hidden="true" />
            </button>
          </div>
        </header>

        {/* Full-screen tablet/mobile navigation overlay */}
        <AnimatePresence>
          {mobileMenuOpen && (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.22, ease: EASE_EDITORIAL }}
              role="dialog"
              aria-modal="true"
              aria-label="Menu de navigation"
              className="fixed inset-0 z-50 bg-paper flex flex-col justify-between p-6 min-[901px]:hidden"
            >
              <div className="flex items-center justify-between pb-4 border-b border-neutral-200">
                <img
                  src="/images/seven-truth-logo.png"
                  alt="Seven Truth"
                  width={122}
                  height={71}
                  className="h-9 w-auto block"
                />
                <button
                  type="button"
                  aria-label="Fermer le menu"
                  onClick={() => setMobileMenuOpen(false)}
                  className="w-11 h-11 rounded-full border border-ink bg-paper text-ink inline-flex items-center justify-center cursor-pointer"
                >
                  <X className="w-5 h-5" aria-hidden="true" />
                </button>
              </div>

              <nav className="flex flex-col gap-3 py-6">
                {NAV_LINKS.map((item, idx) => (
                  <a
                    key={item.href}
                    href={item.href}
                    onClick={() => setMobileMenuOpen(false)}
                    className="flex items-baseline justify-between border-b border-neutral-200 pb-3 no-underline text-ink"
                  >
                    <span className="font-display text-2xl">{item.label}</span>
                    <span className="font-mono-num text-xs text-vermilion">
                      0{idx + 1}
                    </span>
                  </a>
                ))}
              </nav>

              <div className="pt-4 border-t border-neutral-200 flex items-center justify-between font-mono-num text-xs text-neutral-500">
                <span>THIÈS · SÉNÉGAL</span>
                <span>10H00 A 19H00</span>
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Split Hero fitting cleanly within desktop viewport */}
        <section
          ref={heroSectionRef}
          className="pt-24 pb-12 lg:pt-28 lg:pb-16 min-[901px]:min-h-[calc(100svh-16px)] flex items-center border-b border-neutral-200 relative z-20"
        >
          <div className="st-container w-full">
            <div className="grid grid-cols-1 min-[901px]:grid-cols-12 gap-8 lg:gap-12 items-center">
              {/* Left: Badge, max 2-line H1, short paragraph, primary CTA */}
              <div className="min-[901px]:col-span-6 space-y-6">
                <GlassBadge>{HERO_CONTENT.badge}</GlassBadge>

                <h1 className="font-display text-2xl sm:text-3xl lg:text-4xl text-ink uppercase">
                  {HERO_CONTENT.titleLine1}
                  <br />
                  {HERO_CONTENT.titleLine2}
                </h1>

                <p className="text-base lg:text-lg text-neutral-700 max-w-xl">
                  {HERO_CONTENT.intro}
                </p>

                <div className="flex flex-wrap items-center gap-3 pt-2">
                  <GlassActionButton
                    href="#contact"
                    testId="hero-contact-cta"
                  >
                    {HERO_CONTENT.primaryCta}
                  </GlassActionButton>
                  <a
                    href="#digital"
                    className="st-btn-outline no-underline"
                  >
                    {HERO_CONTENT.secondaryCta}
                  </a>
                </div>
              </div>

              {/* Right: Large 14px rounded image/video frame + static vinyl fallback on <=900px */}
              <div className="min-[901px]:col-span-6">
                <div className="relative rounded-[14px] overflow-hidden border border-neutral-200 bg-neutral-50 aspect-[16/11] lg:aspect-[16/10]">
                  <Image
                    src={HERO_CONTENT.mediaFallbackImage}
                    alt={HERO_CONTENT.mediaFallbackAlt}
                    width={1200}
                    height={750}
                    priority
                    sizes="(max-width: 900px) 100vw, 50vw"
                    className="w-full h-full object-cover block"
                  />
                  <span className="st-placeholder-tag absolute top-4 left-4">
                    {HERO_CONTENT.mediaLabel}
                  </span>

                  {/* Static vinyl badge on tablet/mobile or reduced motion */}
                  <div className="lg:hidden absolute bottom-3 right-3">
                    <StaticVinylDisc size={76} side="A" />
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* ===============================================================
            2. QUI NOUS SOMMES + BANDE D'IMAGES AU SURVOL
        =============================================================== */}
        <section
          ref={aboutSectionRef}
          id="equipe"
          className="st-section-gap border-b border-neutral-200 relative z-20 bg-paper/95"
        >
          <div className="st-container space-y-12">
            <div className="grid grid-cols-1 min-[901px]:grid-cols-12 gap-6 lg:gap-12 items-start">
              <div className="min-[901px]:col-span-5">
                <h2 className="font-display text-2xl lg:text-3xl text-ink uppercase">
                  {ABOUT_CONTENT.title}
                </h2>
              </div>
              <div className="min-[901px]:col-span-7">
                <p className="text-base lg:text-lg text-neutral-700 leading-relaxed max-w-2xl">
                  {ABOUT_CONTENT.paragraph}
                </p>
              </div>
            </div>

            {/* Slowly scrolling image strip (pauses cleanly on hover) */}
            <div
              className="st-marquee-wrapper overflow-hidden"
              aria-label="Aperçu des espaces et de l'équipement Seven Truth"
            >
              <div className="st-marquee-track-left gap-5">
                {[...ABOUT_STRIP_IMAGES, ...ABOUT_STRIP_IMAGES].map(
                  (item, idx) => (
                    <div
                      key={`${item.id}-${idx}`}
                      className="shrink-0 w-[260px] sm:w-[320px] lg:w-[360px]"
                    >
                      <div className="rounded-[14px] overflow-hidden border border-neutral-200 aspect-[4/3] bg-neutral-100">
                        {item.photoUrl ? (
                          <Image
                            src={item.photoUrl}
                            alt={idx >= ABOUT_STRIP_IMAGES.length ? '' : item.photoAlt}
                            width={720}
                            height={540}
                            sizes="(max-width: 640px) 260px, 360px"
                            className="w-full h-full object-cover block"
                          />
                        ) : (
                          <MissingPhotoBlock
                            label={item.label}
                            className="w-full h-full border-0"
                          />
                        )}
                      </div>
                      <p className="mt-2.5 text-sm font-medium text-neutral-700 truncate">
                        {item.label}
                      </p>
                    </div>
                  )
                )}
              </div>
            </div>
          </div>
        </section>

        {/* ===============================================================
            3. CHIFFRES (4 TUILES ROUGES #D7261E)
        =============================================================== */}
        <section
          aria-label="Repères Seven Truth"
          className="st-section-gap border-b border-neutral-200 relative z-20 bg-paper"
        >
          <div className="st-container">
            <div className="grid grid-cols-4 max-[900px]:grid-cols-2 max-[560px]:grid-cols-1 gap-4 lg:gap-6">
              {METRICS_TILES.map((tile) => (
                <div
                  key={tile.id}
                  data-testid={`metric-tile-${tile.id}`}
                  className="rounded-[14px] bg-vermilion text-white p-6 min-h-[168px] flex flex-col justify-between"
                >
                  <span className="text-sm font-medium text-white">
                    {tile.label}
                  </span>
                  <MetricCounter
                    value={tile.value}
                    suffix={tile.suffix}
                    reducedMotion={prefersReducedMotion}
                  />
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* ===============================================================
            4. SERVICES (ACCORDÉON + IMAGE FIXE À DROITE SUR DESKTOP)
        =============================================================== */}
        <section
          ref={servicesSectionRef}
          id="services"
          className="st-section-gap border-b border-neutral-200 relative z-20 bg-paper/95"
        >
          <div className="st-container space-y-10">
            <div className="space-y-2 max-w-2xl">
              <span className="font-mono-num text-xs text-vermilion font-semibold uppercase tracking-wider">
                Services
              </span>
              <h2 className="font-display text-2xl lg:text-3xl text-ink uppercase">
                Média et tech réunis
              </h2>
            </div>

            <div className="grid grid-cols-1 min-[901px]:grid-cols-12 gap-8 lg:gap-12 items-start">
              {/* Mobile: image sits ABOVE accordion */}
              <div className="min-[901px]:hidden">
                <div className="rounded-[14px] overflow-hidden border border-neutral-200 aspect-[16/10] bg-neutral-100">
                  {activeService.imageUrl ? (
                    <Image
                      src={activeService.imageUrl}
                      alt={activeService.imageAlt}
                      width={960}
                      height={600}
                      sizes="100vw"
                      className="w-full h-full object-cover block"
                    />
                  ) : (
                    <MissingPhotoBlock
                      label={activeService.imagePlaceholderLabel}
                      className="w-full h-full border-0"
                    />
                  )}
                </div>
              </div>

              {/* Accordion column */}
              <div className="min-[901px]:col-span-6">
                <Accordion.Root
                  type="single"
                  collapsible
                  value={openServiceId}
                  onValueChange={(val) => {
                    if (val) setOpenServiceId(val);
                  }}
                  className="border-t border-neutral-200"
                >
                  {SERVICES_DATA.map((service) => {
                    const isOpen = openServiceId === service.id;
                    return (
                      <Accordion.Item
                        key={service.id}
                        value={service.id}
                        className="border-b border-neutral-200"
                      >
                        <Accordion.Header>
                          <Accordion.Trigger className="w-full py-5 flex items-center justify-between gap-4 text-left cursor-pointer group min-h-[60px]">
                            <div className="flex items-baseline gap-4">
                              <span className="font-mono-num text-xs text-vermilion font-semibold">
                                {service.number}
                              </span>
                              <span className="font-display text-xl lg:text-2xl text-ink">
                                {service.title}
                              </span>
                            </div>
                            <span
                              aria-hidden="true"
                              className="w-9 h-9 rounded-full border border-ink inline-flex items-center justify-center shrink-0 transition-transform duration-fast ease-editorial"
                              style={{
                                transform: isOpen
                                  ? 'rotate(45deg)'
                                  : 'rotate(0deg)',
                              }}
                            >
                              <Plus className="w-4 h-4" />
                            </span>
                          </Accordion.Trigger>
                        </Accordion.Header>
                        <Accordion.Content className="pb-6 pl-9 pr-4 text-base text-neutral-700 leading-relaxed">
                          {service.summary}
                        </Accordion.Content>
                      </Accordion.Item>
                    );
                  })}
                </Accordion.Root>
              </div>

              {/* Desktop right: fixed/sticky visual changing with open service */}
              <div className="hidden min-[901px]:block min-[901px]:col-span-6 min-[901px]:sticky min-[901px]:top-24">
                <div className="rounded-[14px] overflow-hidden border border-neutral-200 aspect-[4/3] bg-neutral-100">
                  {activeService.imageUrl ? (
                    <Image
                      src={activeService.imageUrl}
                      alt={activeService.imageAlt}
                      width={1000}
                      height={750}
                      sizes="50vw"
                      className="w-full h-full object-cover block"
                    />
                  ) : (
                    <MissingPhotoBlock
                      label={activeService.imagePlaceholderLabel}
                      className="w-full h-full border-0"
                    />
                  )}
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* ===============================================================
            4B. SEVEN TRUTH DIGITAL + BLOC SENLUDO
        =============================================================== */}
        <section
          id="digital"
          className="st-section-gap border-b border-neutral-200 relative z-20"
          style={{
            backgroundColor: '#F8F8FA',
            backgroundImage:
              'radial-gradient(at 12% 18%, rgba(215, 38, 30, 0.08) 0%, transparent 45%), radial-gradient(at 88% 72%, rgba(17, 17, 17, 0.05) 0%, transparent 45%)',
          }}
        >
          <div className="st-container space-y-12">
            <div className="space-y-4 max-w-2xl">
              <GlassBadge>Services digitaux</GlassBadge>
              <h2 className="font-display text-2xl lg:text-3xl text-ink uppercase">
                Seven Truth Digital
              </h2>
              <p className="text-base text-neutral-700">
                {DIGITAL_INTRO}
              </p>
            </div>

            {/* 7 Digital Services Grid */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
              {DIGITAL_SERVICES_DATA.map((srv) => (
                <GlassCard
                  key={srv.id}
                  className="hover:border-ink p-6 flex flex-col justify-between gap-5"
                >
                  <div className="space-y-3">
                    <div className="w-10 h-10 rounded-[14px] border border-neutral-200 bg-paper inline-flex items-center justify-center">
                      {renderDigitalIcon(srv.iconKey)}
                    </div>
                    <h3 className="font-semibold text-base text-ink">
                      {srv.title}
                    </h3>
                    <p className="text-sm text-neutral-700">
                      {srv.description}
                    </p>
                  </div>

                  <button
                    type="button"
                    onClick={() => handleRequestDigitalService(srv.title)}
                    className="inline-flex items-center gap-1.5 text-sm font-semibold text-vermilion hover:underline text-left cursor-pointer min-h-[44px]"
                  >
                    Parler de ce service
                    <ArrowUpRight className="w-4 h-4" aria-hidden="true" />
                  </button>
                </GlassCard>
              ))}
            </div>

            {/* Senludo Red Showcase Block */}
            <div
              data-testid="senludo-block"
              className="rounded-[14px] bg-vermilion text-white p-6 sm:p-10 lg:p-12 grid grid-cols-1 min-[901px]:grid-cols-12 gap-8 items-center"
            >
              <div className="min-[901px]:col-span-7 space-y-5">
                <div className="flex flex-wrap items-center gap-3">
                  <img
                    src={SENLUDO_SHOWCASE.logoUrl}
                    alt="Logo Senludo"
                    width={48}
                    height={48}
                    className="w-11 h-11 rounded-[14px] bg-white p-1 block"
                  />
                  <span className="font-mono-num text-xs px-3 py-1 rounded-[14px] border border-white/50 text-white">
                    Statut : {SENLUDO_SHOWCASE.status}
                  </span>
                </div>

                <h3 className="font-display text-2xl lg:text-3xl text-white uppercase">
                  {SENLUDO_SHOWCASE.title}
                </h3>

                <p className="text-base text-white/95 max-w-xl">
                  {SENLUDO_SHOWCASE.description}
                </p>

                <div className="flex flex-wrap items-center gap-3 pt-2">
                  <a
                    href={SENLUDO_SHOWCASE.websiteUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="st-btn-white no-underline text-sm"
                  >
                    Voir senludo.com
                    <ArrowUpRight className="w-4 h-4" aria-hidden="true" />
                  </a>

                  {SENLUDO_SHOWCASE.status === 'Disponible' &&
                  SENLUDO_SHOWCASE.appStoreUrl ? (
                    <a
                      href={SENLUDO_SHOWCASE.appStoreUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="st-btn-white no-underline text-sm"
                    >
                      App Store
                    </a>
                  ) : (
                    <button
                      type="button"
                      disabled
                      data-testid="senludo-appstore-btn"
                      className="st-btn-white text-sm"
                    >
                      App Store : Bientôt disponible
                    </button>
                  )}

                  {SENLUDO_SHOWCASE.status === 'Disponible' &&
                  SENLUDO_SHOWCASE.googlePlayUrl ? (
                    <a
                      href={SENLUDO_SHOWCASE.googlePlayUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="st-btn-white no-underline text-sm"
                    >
                      Google Play
                    </a>
                  ) : (
                    <button
                      type="button"
                      disabled
                      data-testid="senludo-play-btn"
                      className="st-btn-white text-sm"
                    >
                      Google Play : Bientôt disponible
                    </button>
                  )}
                </div>
              </div>

              <div className="min-[901px]:col-span-5 flex justify-center">
                <div className="w-[240px] sm:w-[260px] rounded-[28px] border-4 border-white/85 bg-ink overflow-hidden p-1.5">
                  <div className="rounded-[20px] overflow-hidden aspect-[9/19] bg-ink">
                    <Image
                      src={SENLUDO_SHOWCASE.screenshotUrl}
                      alt={SENLUDO_SHOWCASE.screenshotAlt}
                      width={520}
                      height={1100}
                      sizes="260px"
                      className="w-full h-full object-cover object-top block"
                    />
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* ===============================================================
            5. PROJETS (CARTES EMPILÉES AU SCROLL)
        =============================================================== */}
        <section
          ref={projectsSectionRef}
          id="projets"
          className="st-section-gap border-b border-neutral-200 relative z-20 bg-paper"
        >
          <div className="st-container space-y-10">
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
              <div className="space-y-2">
                <span className="font-mono-num text-xs text-vermilion font-semibold uppercase tracking-wider">
                  Projets
                </span>
                <h2 className="font-display text-2xl lg:text-3xl text-ink uppercase">
                  Réalisations sélectionnées
                </h2>
              </div>
              <span className="st-placeholder-tag">[Projets à fournir]</span>
            </div>

            <div className="space-y-8">
              {PROJECTS_STACK.map((project, idx) => {
                const isRed = project.variant === 'red';
                return (
                  <article
                    key={project.id}
                    className={`rounded-[14px] overflow-hidden border transition-transform duration-base ease-editorial min-[901px]:sticky ${
                      isRed
                        ? 'bg-vermilion text-white border-vermilion'
                        : 'bg-paper text-ink border-neutral-200'
                    }`}
                    style={{
                      top: `${96 + idx * 20}px`,
                      zIndex: 10 + idx,
                    }}
                  >
                    {/* Desktop: 21/8 top image, Mobile: 16/10 top image */}
                    <div className="relative aspect-[16/10] min-[901px]:aspect-[21/8] w-full bg-neutral-100 overflow-hidden">
                      {project.imageUrl ? (
                        <Image
                          src={project.imageUrl}
                          alt={project.imageAlt}
                          width={1400}
                          height={533}
                          sizes="(max-width: 900px) 100vw, 1300px"
                          className="w-full h-full object-cover block"
                        />
                      ) : (
                        <MissingPhotoBlock
                          label={project.imagePlaceholderLabel}
                          className="w-full h-full border-0"
                        />
                      )}
                      <span className="st-placeholder-tag absolute top-4 left-4">
                        {project.imagePlaceholderLabel}
                      </span>
                    </div>

                    <div className="p-6 lg:p-8 grid grid-cols-1 min-[901px]:grid-cols-12 gap-6 items-start">
                      <div className="min-[901px]:col-span-7 space-y-3">
                        <div className="flex flex-wrap items-center gap-2">
                          <span
                            className={`font-mono-num text-xs font-semibold ${
                              isRed ? 'text-white' : 'text-vermilion'
                            }`}
                          >
                            {project.number}
                          </span>
                          {project.tags.map((tag) => (
                            <span
                              key={tag}
                              className={`font-mono-num text-xs px-2.5 py-0.5 rounded-[14px] border ${
                                isRed
                                  ? 'border-white/50 text-white'
                                  : 'border-neutral-300 text-neutral-700'
                              }`}
                            >
                              {tag}
                            </span>
                          ))}
                        </div>

                        <h3 className="font-display text-xl lg:text-2xl">
                          {project.title}
                        </h3>
                        <p
                          className={`text-base line-clamp-3 min-[901px]:line-clamp-none ${
                            isRed ? 'text-white/95' : 'text-neutral-700'
                          }`}
                        >
                          {project.summary}
                        </p>
                      </div>

                      <div
                        className={`hidden min-[901px]:block min-[901px]:col-span-5 pl-6 border-l ${
                          isRed ? 'border-white/35' : 'border-neutral-200'
                        }`}
                      >
                        <p
                          className={`text-sm font-mono-num uppercase mb-2 ${
                            isRed ? 'text-white/90' : 'text-neutral-500'
                          }`}
                        >
                          Retour client
                        </p>
                        <p
                          className={`text-base ${
                            isRed ? 'text-white' : 'text-neutral-700'
                          }`}
                        >
                          {project.clientQuote ??
                            '[Citation client réelle à fournir]'}
                        </p>
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          </div>
        </section>

        {/* ===============================================================
            6. TÉMOIGNAGES (AFFICHÉE UNIQUEMENT LORSQUE DES AVIS RÉELS EXISTENT)
        =============================================================== */}
        {REAL_TESTIMONIALS.length > 0 && (
          <section
            aria-label="Témoignages clients"
            className="st-section-gap border-b border-neutral-200 relative z-20 bg-neutral-50"
          >
            <div className="st-container space-y-8">
              <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
                <div className="space-y-2">
                  <span className="font-mono-num text-xs text-vermilion font-semibold uppercase tracking-wider">
                    Témoignages
                  </span>
                  <h2 className="font-display text-2xl lg:text-3xl text-ink uppercase">
                    Retours de clients
                  </h2>
                </div>
              </div>

              <div className="space-y-5 st-marquee-wrapper overflow-hidden">
                <div className="st-marquee-track-left gap-5">
                  {[...REAL_TESTIMONIALS, ...REAL_TESTIMONIALS].map((t, idx) => (
                    <article
                      key={`${t.id}-row1-${idx}`}
                      className="st-card p-6 w-[320px] sm:w-[380px] shrink-0 space-y-4"
                    >
                      <div className="flex items-center gap-1 text-vermilion">
                        {Array.from({ length: t.rating }).map((_, s) => (
                          <Star
                            key={s}
                            className="w-4 h-4 fill-vermilion"
                            aria-hidden="true"
                          />
                        ))}
                      </div>
                      <p className="text-base text-ink">{t.quote}</p>
                      <div className="flex items-center gap-3 pt-2">
                        {t.photoUrl && (
                          <img
                            src={t.photoUrl}
                            alt={t.authorName}
                            width={40}
                            height={40}
                            className="w-10 h-10 rounded-full object-cover"
                          />
                        )}
                        <div>
                          <div className="text-sm font-semibold text-ink">
                            {t.authorName}
                          </div>
                          <div className="text-xs text-neutral-500">
                            {t.authorRole}
                          </div>
                        </div>
                      </div>
                    </article>
                  ))}
                </div>

                <div className="st-marquee-track-right gap-5">
                  {[...REAL_TESTIMONIALS, ...REAL_TESTIMONIALS].map((t, idx) => (
                    <article
                      key={`${t.id}-row2-${idx}`}
                      className="st-card p-6 w-[320px] sm:w-[380px] shrink-0 space-y-4"
                    >
                      <div className="flex items-center gap-1 text-vermilion">
                        {Array.from({ length: t.rating }).map((_, s) => (
                          <Star
                            key={s}
                            className="w-4 h-4 fill-vermilion"
                            aria-hidden="true"
                          />
                        ))}
                      </div>
                      <p className="text-base text-ink">{t.quote}</p>
                      <div className="flex items-center gap-3 pt-2">
                        {t.photoUrl && (
                          <img
                            src={t.photoUrl}
                            alt={t.authorName}
                            width={40}
                            height={40}
                            className="w-10 h-10 rounded-full object-cover"
                          />
                        )}
                        <div>
                          <div className="text-sm font-semibold text-ink">
                            {t.authorName}
                          </div>
                          <div className="text-xs text-neutral-500">
                            {t.authorRole}
                          </div>
                        </div>
                      </div>
                    </article>
                  ))}
                </div>
              </div>
            </div>
          </section>
        )}

        {/* ===============================================================
            7. LOCATION DE MATÉRIEL (SANS PRIX INVENTÉS, BOUTON DEVIS -> CONTACT)
        =============================================================== */}
        <section
          id="location"
          className="st-section-gap border-b border-neutral-200 relative z-20 bg-paper"
        >
          <div className="st-container space-y-10">
            <div className="flex flex-col min-[901px]:flex-row min-[901px]:items-end justify-between gap-6">
              <div className="space-y-2">
                <span className="font-mono-num text-xs text-vermilion font-semibold uppercase tracking-wider">
                  Location
                </span>
                <h2 className="font-display text-2xl lg:text-3xl text-ink uppercase">
                  Matériel disponible sur devis
                </h2>
              </div>

              <GlassTabs
                ariaLabel="Filtrer le matériel par catégorie"
                value={gearCategory}
                onChange={setGearCategory}
                items={(['all', 'son', 'image', 'lumiere', 'sono'] as const).map(
                  (cat) => ({
                    value: cat,
                    label: GEAR_CATEGORY_LABELS[cat],
                  })
                )}
              />
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              {filteredEquipment.map((item) => (
                <article
                  key={item.id}
                  className="rounded-[14px] border border-neutral-200 bg-paper overflow-hidden grid grid-cols-1 lg:grid-cols-12"
                >
                  <div className="lg:col-span-5 relative bg-neutral-100 border-b lg:border-b-0 lg:border-r border-neutral-200">
                    {item.photoUrl ? (
                      <Image
                        src={item.photoUrl}
                        alt={item.photoAlt}
                        width={600}
                        height={450}
                        sizes="(max-width: 1024px) 100vw, 300px"
                        className="w-full h-52 lg:h-full object-cover block"
                      />
                    ) : (
                      <MissingPhotoBlock
                        label={item.placeholderLabel}
                        className="w-full h-52 lg:h-full border-0"
                      />
                    )}
                    <span className="st-placeholder-tag absolute top-3 left-3">
                      {item.placeholderLabel}
                    </span>
                  </div>

                  <div className="lg:col-span-7 p-6 flex flex-col justify-between gap-5">
                    <div className="space-y-2">
                      <span className="font-mono-num text-xs text-vermilion font-semibold uppercase">
                        {GEAR_CATEGORY_LABELS[item.category]}
                      </span>
                      <h3 className="font-semibold text-lg text-ink">
                        {item.name}
                      </h3>
                      <p className="text-base text-neutral-700">{item.specs}</p>
                    </div>

                    <button
                      type="button"
                      onClick={() => handleRequestGearQuote(item.name)}
                      className="st-btn-outline text-sm w-full"
                    >
                      Demander un devis
                    </button>
                  </div>
                </article>
              ))}
            </div>
          </div>
        </section>

        {/* ===============================================================
            8. FAQ (COLONNE GAUCHE STICKY, DROITE ACCORDÉON)
        =============================================================== */}
        <section
          id="faq"
          className="st-section-gap border-b border-neutral-200 relative z-20 bg-paper"
        >
          <div className="st-container">
            <div className="grid grid-cols-1 min-[901px]:grid-cols-12 gap-8 lg:gap-12 items-start">
              <div className="min-[901px]:col-span-4 min-[901px]:sticky min-[901px]:top-28 space-y-5">
                <span className="font-mono-num text-xs text-vermilion font-semibold uppercase tracking-wider">
                  Questions fréquentes
                </span>
                <h2 className="font-display text-2xl lg:text-3xl text-ink uppercase">
                  Avant de démarrer
                </h2>
                <p className="text-base text-neutral-700">
                  Les réponses officielles sont en cours de validation par l’équipe Seven Truth.
                </p>
                <a href="#contact" className="st-btn-accent no-underline">
                  Discutons de votre projet
                </a>
              </div>

              <div className="min-[901px]:col-span-8">
                <Accordion.Root
                  type="single"
                  collapsible
                  value={openFaqId}
                  onValueChange={(val) => setOpenFaqId(val)}
                  className="border-t border-neutral-200"
                >
                  {FAQ_ITEMS.map((faq) => {
                    const isOpen = openFaqId === faq.id;
                    return (
                      <Accordion.Item
                        key={faq.id}
                        value={faq.id}
                        className="border-b border-neutral-200"
                      >
                        <Accordion.Header>
                          <Accordion.Trigger className="w-full py-5 flex items-center justify-between gap-4 text-left cursor-pointer min-h-[56px]">
                            <span className="text-base lg:text-lg font-medium text-ink">
                              {faq.question}
                            </span>
                            <span
                              aria-hidden="true"
                              className="w-8 h-8 rounded-full border border-neutral-300 inline-flex items-center justify-center shrink-0 transition-transform duration-fast ease-editorial"
                              style={{
                                transform: isOpen
                                  ? 'rotate(45deg)'
                                  : 'rotate(0deg)',
                              }}
                            >
                              <Plus className="w-4 h-4" />
                            </span>
                          </Accordion.Trigger>
                        </Accordion.Header>
                        <Accordion.Content className="pb-5 pr-8 text-base text-neutral-700">
                          {faq.answer}
                        </Accordion.Content>
                      </Accordion.Item>
                    );
                  })}
                </Accordion.Root>
              </div>
            </div>
          </div>
        </section>

        {/* ===============================================================
            9. CONTACT (BLOC ROUGE #D7261E À COINS ARRONDIS 14PX, TEXTE BLANC)
        =============================================================== */}
        <section id="contact" className="st-section-gap relative z-20 bg-paper">
          <div className="st-container">
            <div className="rounded-[14px] bg-vermilion text-white p-6 sm:p-10 lg:p-14 grid grid-cols-1 min-[901px]:grid-cols-12 gap-10 lg:gap-12 items-start">
              {/* Left: title, Thiès address, phone, email, socials */}
              <div className="min-[901px]:col-span-5 space-y-6">
                <span className="font-mono-num text-xs uppercase tracking-wider text-white/90 block">
                  Contact
                </span>
                <h2 className="font-display text-2xl lg:text-3xl text-white uppercase">
                  Parlons de votre prochain projet
                </h2>

                <div className="space-y-3 text-base text-white">
                  <div>
                    <span className="font-mono-num text-xs text-white/80 block">
                      ADRESSE À THIÈS
                    </span>
                    <span>{SITE_META.addressDisplay}</span>
                  </div>
                  <div>
                    <span className="font-mono-num text-xs text-white/80 block">
                      TÉLÉPHONE
                    </span>
                    <span className="font-mono-num">{SITE_META.phoneDisplay}</span>
                  </div>
                  <div>
                    <span className="font-mono-num text-xs text-white/80 block">
                      E-MAIL
                    </span>
                    <a
                      href={`mailto:${SITE_META.email}`}
                      className="text-white underline"
                    >
                      {SITE_META.email}
                    </a>
                  </div>
                  <div>
                    <span className="font-mono-num text-xs text-white/80 block">
                      HORAIRES
                    </span>
                    <span>{SITE_META.hoursDisplay}</span>
                  </div>
                </div>

                <div className="flex flex-wrap gap-4 pt-2 border-t border-white/25 text-sm">
                  {SITE_META.socials.map((s) => (
                    <a
                      key={s.label}
                      href={s.href}
                      target="_blank"
                      rel="noreferrer"
                      className="text-white underline"
                    >
                      {s.label}
                    </a>
                  ))}
                </div>
              </div>

              {/* Right: WhatsApp button (disabled until official number validated) + consent form */}
              <div className="min-[901px]:col-span-7 space-y-6">
                <div className="p-4 rounded-[14px] bg-white/10 border border-white/30 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div>
                    <div className="font-semibold text-base text-white">
                      Messagerie directe WhatsApp
                    </div>
                    <div className="text-sm text-white/90">
                      {SITE_META.whatsappValidated
                        ? 'Disponible du lundi au samedi.'
                        : 'Bouton désactivé tant que le numéro officiel n’est pas validé.'}
                    </div>
                  </div>
                  <button
                    type="button"
                    disabled={!SITE_META.whatsappValidated}
                    data-testid="whatsapp-cta-btn"
                    className="st-btn-white shrink-0"
                  >
                    Écrire sur WhatsApp
                  </button>
                </div>

                {initialContactSent && !contactConfirmed && (
                  <div
                    role="status"
                    className="p-4 rounded-[14px] bg-white text-ink text-sm font-medium"
                  >
                    Demande transmise ({initialContactSent}). Merci pour votre confiance.
                  </div>
                )}

                {contactConfirmed ? (
                  <div
                    role="status"
                    data-testid="contact-confirmation"
                    className="rounded-[14px] bg-white text-ink p-6 space-y-4"
                  >
                    <div className="font-display text-xl">
                      DEMANDE ENVOYÉE ({contactConfirmed.referenceCode})
                    </div>
                    <p className="text-base text-neutral-700">
                      Merci {contactConfirmed.name}. Votre demande concernant «{' '}
                      {contactConfirmed.projectType} » a bien été préparée.
                    </p>
                    <div className="flex flex-wrap gap-3">
                      <a
                        href={contactConfirmed.mailtoUrl}
                        className="st-btn-ink no-underline text-sm"
                      >
                        Ouvrir dans votre messagerie
                      </a>
                      <button
                        type="button"
                        onClick={() => setContactConfirmed(null)}
                        className="st-btn-outline text-sm"
                      >
                        Envoyer un autre message
                      </button>
                    </div>
                  </div>
                ) : (
                  <form
                    action="/api/contact"
                    method="POST"
                    onSubmit={handleContactSubmit}
                    className="space-y-4"
                  >
                    {contactError && (
                      <div
                        role="alert"
                        data-testid="contact-error"
                        className="p-3.5 rounded-[14px] bg-white text-vermilion text-sm font-semibold"
                      >
                        {contactError}
                      </div>
                    )}

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <div>
                        <label
                          htmlFor="ct-name"
                          className="st-label text-white"
                        >
                          Nom complet
                        </label>
                        <input
                          id="ct-name"
                          name="name"
                          type="text"
                          required
                          value={contactName}
                          onChange={(e) => setContactName(e.target.value)}
                          placeholder="Votre nom"
                          className="st-input"
                        />
                      </div>
                      <div>
                        <label
                          htmlFor="ct-phone"
                          className="st-label text-white"
                        >
                          Téléphone
                        </label>
                        <input
                          id="ct-phone"
                          name="phone"
                          type="tel"
                          required
                          value={contactPhone}
                          onChange={(e) => setContactPhone(e.target.value)}
                          placeholder="+221 77..."
                          className="st-input font-mono-num"
                        />
                      </div>
                    </div>

                    <div>
                      <label htmlFor="ct-type" className="st-label text-white">
                        Type de projet
                      </label>
                      <select
                        id="ct-type"
                        name="projectType"
                        value={projectType}
                        onChange={(e) => setProjectType(e.target.value)}
                        className="st-select"
                      >
                        {PROJECT_TYPES.map((pt) => (
                          <option key={pt} value={pt}>
                            {pt}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label htmlFor="ct-msg" className="st-label text-white">
                        Message
                      </label>
                      <textarea
                        id="ct-msg"
                        name="message"
                        rows={3}
                        required
                        value={contactMessage}
                        onChange={(e) => setContactMessage(e.target.value)}
                        placeholder="Décrivez votre projet ou le matériel souhaité..."
                        className="st-textarea"
                      />
                    </div>

                    <label className="flex items-start gap-3 text-sm text-white cursor-pointer">
                      <input
                        type="checkbox"
                        name="consent"
                        checked={consentChecked}
                        onChange={(e) => setConsentChecked(e.target.checked)}
                        required
                        className="mt-1 w-4 h-4 shrink-0"
                      />
                      <span>
                        J’accepte que Seven Truth utilise ces informations uniquement pour répondre à ma demande.
                      </span>
                    </label>

                    <button
                      type="submit"
                      disabled={contactSubmitting}
                      data-testid="contact-submit-btn"
                      className="st-btn-white w-full sm:w-auto"
                    >
                      {contactSubmitting
                        ? 'Envoi en cours...'
                        : 'Envoyer la demande'}
                    </button>
                  </form>
                )}
              </div>
            </div>
          </div>
        </section>

        {/* ===============================================================
            10. PIED DE PAGE
        =============================================================== */}
        <footer className="border-t border-neutral-200 bg-paper text-ink relative z-20">
          <div className="st-container py-12 space-y-10">
            <div className="flex flex-col max-[560px]:items-start min-[561px]:flex-row min-[561px]:items-end justify-between gap-8">
              <div className="space-y-3">
                <img
                  src="/images/seven-truth-logo.png"
                  alt="Seven Truth"
                  width={200}
                  height={116}
                  className="h-14 lg:h-16 w-auto block"
                />
                <p className="text-sm text-neutral-500">
                  Studio média, label et solutions digitales à Thiès, Sénégal.
                </p>
              </div>

              <nav
                aria-label="Liens rapides"
                className="flex flex-wrap gap-x-6 gap-y-2 text-sm font-medium"
              >
                {NAV_LINKS.map((item) => (
                  <a
                    key={item.href}
                    href={item.href}
                    className="no-underline text-ink hover:text-vermilion"
                  >
                    {item.label}
                  </a>
                ))}
              </nav>
            </div>

            <div className="pt-6 border-t border-neutral-200 flex flex-col max-[560px]:items-start min-[561px]:flex-row min-[561px]:items-center justify-between gap-4 text-xs text-neutral-500">
              <span>
                © {new Date().getFullYear()} Seven Truth · Réalisation technique :{' '}
                <strong className="text-ink font-medium">
                  {SITE_META.techCredit}
                </strong>
              </span>
              <Link
                href="/mentions-legales"
                className="text-ink underline"
              >
                Mentions légales et politique de confidentialité
              </Link>
            </div>
          </div>
        </footer>
      </div>
      </LiquidGlassProvider>
    </PageFadeShell>
  );
}
