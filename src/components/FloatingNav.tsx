import { motion } from 'motion/react';
import {
  Activity,
  Globe,
  MessageSquareWarning,
  Search,
  ShieldAlert,
  Sparkles,
} from 'lucide-react';
import type { Language } from '@shared/types';
import { BRAND } from '../config/brand';
import { UI_TEXT } from '../i18n/translations';

export type AppTab = 'overview' | 'map' | 'ph' | 'community' | 'prep';

interface FloatingNavProps {
  activeTab: AppTab;
  onTabChange: (tab: AppTab) => void;
  language: Language;
  onToggleLanguage: () => void;
  onOpenSearch: () => void;
  reportsCount: number;
}

export function FloatingNav({
  activeTab,
  onTabChange,
  language,
  onToggleLanguage,
  onOpenSearch,
  reportsCount,
}: FloatingNavProps) {
  const t = UI_TEXT[language];

  const items: Array<{ id: AppTab; label: string; shortLabel: string; icon: React.ReactNode; badge?: number }> = [
    {
      id: 'overview',
      label: language === 'tl' ? 'Buod' : 'Overview',
      shortLabel: language === 'tl' ? 'Buod' : 'Home',
      icon: <Sparkles className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />,
    },
    {
      id: 'map',
      label: language === 'tl' ? '3D Mapa' : '3D Map',
      shortLabel: language === 'tl' ? 'Mapa' : 'Map',
      icon: <Globe className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />,
    },
    {
      id: 'ph',
      label: language === 'tl' ? 'PH Sensors' : 'PH Sensors',
      shortLabel: 'Sensors',
      icon: <Activity className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />,
    },
    {
      id: 'community',
      label: t.navCommunity,
      shortLabel: language === 'tl' ? 'Ulat' : 'Reports',
      icon: <MessageSquareWarning className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />,
      badge: reportsCount > 0 ? reportsCount : undefined,
    },
    {
      id: 'prep',
      label: language === 'tl' ? 'Kahandaan' : 'Prep',
      shortLabel: language === 'tl' ? 'Handa' : 'Prep',
      icon: <ShieldAlert className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />,
    },
  ];

  return (
    <>
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:left-3 focus:top-3 focus:z-[60] focus:rounded-full focus:bg-[var(--accent-solid)] focus:px-3.5 focus:py-1.5 focus:text-xs focus:font-semibold focus:text-[var(--text-on-accent)]"
      >
        {t.skipToContent}
      </a>

      {/* Desktop Floating Frosted Pill Navigation */}
      <header className="pointer-events-none fixed inset-x-0 top-3 z-40 hidden justify-center px-4 md:flex">
        <div className="glass-pill pointer-events-auto flex items-center gap-1.5 rounded-full p-1.5">
          {/* Brand Mark */}
          <button
            type="button"
            onClick={() => onTabChange('overview')}
            aria-label={`${BRAND.name} — ${language === 'tl' ? 'Buod' : 'Overview'}`}
            className="btn-press flex items-center gap-2 rounded-full pl-2.5 pr-3 py-1.5 text-white hover:bg-white/10"
          >
            <svg viewBox="0 0 28 28" className="h-4 w-4 text-sky-300" fill="none" aria-hidden="true">
              <path
                d="M3 16.5C6.2 12 9.8 12 13 16.5C16.2 21 19.8 21 25 14"
                stroke="currentColor"
                strokeWidth="2.4"
                strokeLinecap="round"
              />
              <circle cx="14" cy="7.5" r="2.2" fill="currentColor" />
            </svg>
            <span className="font-display text-sm font-bold tracking-tight">{BRAND.name}</span>
          </button>

          <span className="h-4 w-px bg-white/12" aria-hidden="true" />

          {/* Navigation Pills */}
          <nav aria-label="Primary" className="flex items-center gap-0.5">
            {items.map((item) => {
              const active = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onTabChange(item.id)}
                  aria-current={active ? 'page' : undefined}
                  className={`btn-press relative inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-medium whitespace-nowrap ${
                    active ? 'text-white' : 'text-[var(--text-secondary)] hover:text-white'
                  }`}
                >
                  {active && (
                    <motion.span
                      layoutId="glass-nav-pill"
                      transition={{ type: 'spring', duration: 0.35, bounce: 0 }}
                      className="absolute inset-0 rounded-full bg-white/14 border border-white/15"
                      aria-hidden="true"
                    />
                  )}
                  <span className="relative z-10 inline-flex items-center gap-1.5">
                    {item.icon}
                    <span>{item.label}</span>
                    {item.badge !== undefined && (
                      <span className="font-mono-num rounded-full bg-amber-400/20 px-1.5 py-0.5 text-[10px] font-bold text-amber-200">
                        {item.badge}
                      </span>
                    )}
                  </span>
                </button>
              );
            })}
          </nav>

          <span className="h-4 w-px bg-white/12" aria-hidden="true" />

          {/* Spotlight Search + Language */}
          <button
            type="button"
            onClick={onOpenSearch}
            aria-label={t.searchLabel}
            className="btn-press inline-flex items-center gap-2 rounded-full bg-white/8 px-3 py-1.5 text-xs font-medium text-[var(--text-secondary)] hover:bg-white/14 hover:text-white"
          >
            <Search className="h-3.5 w-3.5 text-sky-300" aria-hidden="true" />
            <span className="hidden lg:inline">{language === 'tl' ? 'Maghanap' : 'Search'}</span>
            <kbd className="font-mono-num hidden rounded bg-white/10 px-1.5 py-0.5 text-[10px] text-[var(--text-muted)] lg:inline">
              ⌘K
            </kbd>
          </button>

          <button
            type="button"
            onClick={onToggleLanguage}
            aria-label={t.switchLang}
            className="btn-press font-mono-num rounded-full px-2.5 py-1.5 text-xs font-semibold text-white hover:bg-white/12"
          >
            {language === 'en' ? 'EN' : 'TL'}
          </button>
        </div>
      </header>

      {/* Mobile Top Minimal Bar + Bottom Floating Pill */}
      <header className="pointer-events-none fixed inset-x-0 top-2.5 z-40 flex items-center justify-between px-3 md:hidden">
        <button
          type="button"
          onClick={() => onTabChange('overview')}
          className="glass-pill pointer-events-auto flex items-center gap-2 rounded-full px-3 py-1.5 text-white"
        >
          <svg viewBox="0 0 28 28" className="h-4 w-4 text-sky-300" fill="none" aria-hidden="true">
            <path
              d="M3 16.5C6.2 12 9.8 12 13 16.5C16.2 21 19.8 21 25 14"
              stroke="currentColor"
              strokeWidth="2.4"
              strokeLinecap="round"
            />
            <circle cx="14" cy="7.5" r="2.2" fill="currentColor" />
          </svg>
          <span className="font-display text-xs font-bold">{BRAND.name}</span>
        </button>

        <div className="pointer-events-auto flex items-center gap-1.5">
          <button
            type="button"
            onClick={onOpenSearch}
            aria-label={t.searchLabel}
            className="glass-pill btn-press flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-medium text-white"
          >
            <Search className="h-3.5 w-3.5 text-sky-300" aria-hidden="true" />
            <span>{language === 'tl' ? 'Hanap' : 'Search'}</span>
          </button>
          <button
            type="button"
            onClick={onToggleLanguage}
            aria-label={t.switchLang}
            className="glass-pill btn-press font-mono-num rounded-full px-2.5 py-1.5 text-xs font-semibold text-white"
          >
            {language === 'en' ? 'EN' : 'TL'}
          </button>
        </div>
      </header>

      <nav
        aria-label="Primary mobile"
        className="glass-pill fixed bottom-3 left-3 right-3 z-40 flex items-center justify-around rounded-full px-1.5 py-1 md:hidden"
      >
        {items.map((item) => {
          const active = activeTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onTabChange(item.id)}
              aria-current={active ? 'page' : undefined}
              className={`btn-press flex flex-1 flex-col items-center justify-center gap-0.5 rounded-full py-1.5 text-[10px] font-medium ${
                active ? 'bg-white/14 text-white' : 'text-[var(--text-muted)]'
              }`}
            >
              {item.icon}
              <span>{item.shortLabel}</span>
            </button>
          );
        })}
      </nav>
    </>
  );
}
