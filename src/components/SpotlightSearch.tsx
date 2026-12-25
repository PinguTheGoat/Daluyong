import { useEffect, useRef, useState } from 'react';
import { motion } from 'motion/react';
import { LocateFixed, MapPin, Search, Trash2, X } from 'lucide-react';
import type { GeocodingResult, Language, PhHotspotLive, WatchedLocation } from '@shared/types';
import { RISK_TOKENS, UI_TEXT } from '../i18n/translations';
import { api } from '../services/api';

interface SpotlightSearchProps {
  open: boolean;
  language: Language;
  hotspots: PhHotspotLive[];
  watchlist: WatchedLocation[];
  onClose: () => void;
  onSelectLocation: (lat: number, lng: number, name: string) => void;
  onRemoveWatchlist: (id: string) => void;
}

export function SpotlightSearch({
  open,
  language,
  hotspots,
  watchlist,
  onClose,
  onSelectLocation,
  onRemoveWatchlist,
}: SpotlightSearchProps) {
  const t = UI_TEXT[language];
  const dialogRef = useRef<HTMLDialogElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  const [query, setQuery] = useState('');
  const [results, setResults] = useState<GeocodingResult[]>([]);
  const [searching, setSearching] = useState(false);
  const [locating, setLocating] = useState(false);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (open && !dialog.open) {
      dialog.showModal();
      setTimeout(() => inputRef.current?.focus(), 40);
    } else if (!open && dialog.open) {
      dialog.close();
    }
  }, [open]);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    const handleCancel = (e: Event) => {
      e.preventDefault();
      onClose();
    };
    dialog.addEventListener('cancel', handleCancel);
    return () => dialog.removeEventListener('cancel', handleCancel);
  }, [onClose]);

  useEffect(() => {
    const trimmed = query.trim();
    if (trimmed.length < 2) {
      setResults([]);
      return;
    }
    const timer = setTimeout(async () => {
      setSearching(true);
      try {
        const res = await api.searchLocations(trimmed);
        setResults(res);
      } catch {
        setResults([]);
      } finally {
        setSearching(false);
      }
    }, 260);
    return () => clearTimeout(timer);
  }, [query]);

  const handleUseMyLocation = () => {
    if (!navigator.geolocation) return;
    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setLocating(false);
        onSelectLocation(
          pos.coords.latitude,
          pos.coords.longitude,
          language === 'tl' ? 'Kasalukuyang lokasyon' : 'My current location'
        );
        onClose();
      },
      () => setLocating(false),
      { enableHighAccuracy: true, timeout: 8000 }
    );
  };

  if (!open) return null;

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby="spotlight-title"
      onClick={(e) => {
        if (e.target === dialogRef.current) onClose();
      }}
      className="m-auto mt-14 w-[calc(100%-1.5rem)] max-w-2xl rounded-3xl border border-white/15 bg-transparent p-0 text-[var(--text-primary)] shadow-2xl backdrop:bg-black/70 backdrop:backdrop-blur-sm"
    >
      <motion.div
        initial={{ opacity: 0, scale: 0.98 }}
        animate={{ opacity: 1, scale: 1 }}
        transition={{ duration: 0.2, ease: 'easeOut' }}
        className="glass-hud scroll-contain max-h-[80dvh] overflow-y-auto rounded-3xl p-4 sm:p-5"
      >
        <h2 id="spotlight-title" className="sr-only">
          {t.searchLabel}
        </h2>

        {/* Search Input Row */}
        <div className="flex items-center gap-2 border-b border-white/10 pb-3">
          <Search className="h-4 w-4 shrink-0 text-sky-300" aria-hidden="true" />
          <label htmlFor="spotlight-input" className="sr-only">
            {t.searchLabel}
          </label>
          <input
            ref={inputRef}
            id="spotlight-input"
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={t.searchPlaceholder}
            className="w-full bg-transparent text-base sm:text-sm text-white placeholder-[var(--text-muted)] focus:outline-none"
          />
          {searching && <span className="text-xs text-[var(--text-muted)]">…</span>}
          <button
            type="button"
            onClick={handleUseMyLocation}
            disabled={locating}
            className="btn-press inline-flex shrink-0 items-center gap-1.5 rounded-xl border border-white/15 bg-white/5 px-3 py-1.5 text-xs font-medium text-sky-300 hover:bg-white/10 disabled:opacity-50"
          >
            <LocateFixed className="h-3.5 w-3.5" aria-hidden="true" />
            <span className="hidden sm:inline">{t.useMyLocation}</span>
          </button>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close search"
            className="btn-press rounded-xl p-1.5 text-[var(--text-muted)] hover:bg-white/10 hover:text-white"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        {/* Search Results */}
        {results.length > 0 && (
          <div className="mt-4">
            <div className="text-[10px] font-semibold uppercase tracking-[0.08em] text-[var(--text-muted)]">
              {language === 'tl' ? 'Mga resulta' : 'Search results'}
            </div>
            <div className="mt-2 divide-y divide-white/8">
              {results.map((item) => {
                const label = [item.name, item.admin1, item.country].filter(Boolean).join(', ');
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      onSelectLocation(item.latitude, item.longitude, label);
                      setQuery('');
                      onClose();
                    }}
                    className="flex w-full items-center justify-between gap-3 rounded-xl px-2.5 py-2.5 text-left text-xs hover:bg-white/10"
                  >
                    <div className="flex min-w-0 items-center gap-2.5">
                      <MapPin className="h-3.5 w-3.5 shrink-0 text-sky-300" aria-hidden="true" />
                      <div className="min-w-0">
                        <div className="truncate font-semibold text-white">{item.name}</div>
                        <div className="truncate text-[11px] text-[var(--text-muted)]">
                          {[item.admin1, item.country].filter(Boolean).join(' • ')}
                        </div>
                      </div>
                    </div>
                    {item.country_code === 'PH' && (
                      <span className="font-mono-num shrink-0 rounded-md bg-sky-400/15 px-2 py-0.5 text-[10px] font-semibold text-sky-300">
                        PH
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* Saved Watchlist */}
        {watchlist.length > 0 && (
          <div className="mt-5">
            <div className="text-[10px] font-semibold uppercase tracking-[0.08em] text-[var(--text-muted)]">
              {t.navWatchlist}
            </div>
            <div className="mt-2 flex flex-wrap gap-2">
              {watchlist.map((loc) => {
                const hex = loc.lastRiskLevel ? RISK_TOKENS[loc.lastRiskLevel].hex : '#38bdf8';
                return (
                  <div
                    key={loc.id}
                    className="inline-flex items-center gap-1 rounded-full border border-white/12 bg-white/5 pl-3 pr-1.5 py-1 text-xs"
                  >
                    <button
                      type="button"
                      onClick={() => {
                        onSelectLocation(loc.latitude, loc.longitude, loc.name);
                        onClose();
                      }}
                      className="inline-flex items-center gap-2 text-white hover:text-sky-300"
                    >
                      <span
                        className="h-2 w-2 rounded-full"
                        style={{ backgroundColor: hex }}
                        aria-hidden="true"
                      />
                      <span className="font-medium">{loc.name}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => onRemoveWatchlist(loc.id)}
                      aria-label={`${t.remove} ${loc.name}`}
                      className="rounded-full p-1 text-[var(--text-muted)] hover:bg-white/10 hover:text-rose-300"
                    >
                      <Trash2 className="h-3 w-3" aria-hidden="true" />
                    </button>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* 14 Philippines Hotspots */}
        {hotspots.length > 0 && (
          <div className="mt-5">
            <div className="text-[10px] font-semibold uppercase tracking-[0.08em] text-[var(--text-muted)]">
              {t.hotspotsPanelTitle}
            </div>
            <div className="mt-2 grid grid-cols-1 gap-1.5 sm:grid-cols-2">
              {hotspots.map((spot) => {
                const token = RISK_TOKENS[spot.risk.level];
                return (
                  <button
                    key={spot.id}
                    type="button"
                    onClick={() => {
                      onSelectLocation(spot.latitude, spot.longitude, spot.name);
                      onClose();
                    }}
                    className="btn-press flex items-center justify-between gap-2 rounded-xl border border-white/8 bg-white/[0.03] px-3 py-2 text-left text-xs hover:bg-white/10"
                  >
                    <div className="flex min-w-0 items-center gap-2">
                      <span
                        className="h-2 w-2 shrink-0 rounded-full"
                        style={{ backgroundColor: token.hex }}
                        aria-hidden="true"
                      />
                      <div className="min-w-0">
                        <div className="truncate font-medium text-white">{spot.name}</div>
                        <div className="truncate text-[10px] text-[var(--text-muted)]">
                          {spot.region}
                        </div>
                      </div>
                    </div>
                    <span className="font-mono-num shrink-0 text-[11px] font-semibold text-sky-200">
                      {spot.seaLevelMsl !== null ? `${spot.seaLevelMsl.toFixed(2)}m` : '—'}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        )}
      </motion.div>
    </dialog>
  );
}
