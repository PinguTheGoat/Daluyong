import { useEffect, useState } from 'react';
import { CheckSquare, ExternalLink, Square } from 'lucide-react';
import type { Language } from '@shared/types';
import { UI_TEXT } from '../i18n/translations';

const CHECKLIST_STORAGE_KEY = 'daluyong_prep_checklist_v1';

interface ChecklistItem {
  id: string;
  phase: 'before' | 'during' | 'gobag';
  en: string;
  tl: string;
}

const CHECKLIST_ITEMS: ChecklistItem[] = [
  { id: 'b1', phase: 'before', en: 'Know your barangay flood and storm surge hazard zone (UP Project NOAH).', tl: 'Alamin ang flood at storm surge zone ng iyong barangay (UP Project NOAH).' },
  { id: 'b2', phase: 'before', en: 'Clear street gutters and house drains of plastic and leaves.', tl: 'Linisin ang kanal at alulod laban sa plastik at dahon.' },
  { id: 'b3', phase: 'before', en: 'Move appliances, outlets, and vehicles above expected flood level.', tl: 'Itaas ang appliances, saksakan, at sasakyan bago tumaas ang tubig.' },
  { id: 'd1', phase: 'during', en: 'Turn off main circuit breaker if floodwater enters the ground floor.', tl: 'Patayin ang main breaker kapag pumasok na ang baha sa loob ng bahay.' },
  { id: 'd2', phase: 'during', en: 'Never wade or drive through moving floodwater (leptospirosis and current risk).', tl: 'Huwag lumusong o tumawid sa rumaragasang baha.' },
  { id: 'd3', phase: 'during', en: 'Follow LGU or MDRRMO pre-emptive evacuation orders early.', tl: 'Sumunod agad sa maagang paglikas ng Barangay o MDRRMO.' },
  { id: 'g1', phase: 'gobag', en: 'Drinking water (3L per person/day) and ready-to-eat food for 3 days', tl: 'Inuming tubig (3L/tao/araw) at pagkaing hindi na kailangan lutuin (3 araw)' },
  { id: 'g2', phase: 'gobag', en: 'Power bank, flashlight, whistle, and extra batteries', tl: 'Power bank, flashlight, pito (whistle), at extrang baterya' },
  { id: 'g3', phase: 'gobag', en: 'First-aid kit, maintenance medicines, and waterproof ID pouch', tl: 'First-aid kit, gamot, at mga ID/dokumento sa waterproof na lalagyan' },
  { id: 'g4', phase: 'gobag', en: 'Cash in small bills, extra clothes, and rain gear', tl: 'Baryang pera, extrang damit, at kapote' },
];

const PH_HOTLINES = [
  { name: 'National Emergency Hotline', number: '911', note: 'Police, Fire, Medical & Rescue' },
  { name: 'Philippine Red Cross', number: '143', note: 'Disaster Relief & Blood Services' },
  { name: 'MMDA Flood & Traffic', number: '136', note: 'Metro Manila Flood & Road Status' },
  { name: 'NDRRMC Operations Center', number: '(02) 8911-5061', note: 'National Disaster Coordination' },
  { name: 'Philippine Coast Guard', number: '(02) 8527-8481', note: 'Maritime & Coastal Rescue' },
  { name: 'DOST-PAGASA Weather & Flood', number: '(02) 8284-0800', note: 'Official Typhoon & Dam Bulletins' },
];

export function PrepHubView({ language }: { language: Language }) {
  const t = UI_TEXT[language];
  const [checked, setChecked] = useState<Record<string, boolean>>(() => {
    try {
      const saved = localStorage.getItem(CHECKLIST_STORAGE_KEY);
      return saved ? (JSON.parse(saved) as Record<string, boolean>) : {};
    } catch {
      return {};
    }
  });

  useEffect(() => {
    try {
      localStorage.setItem(CHECKLIST_STORAGE_KEY, JSON.stringify(checked));
    } catch {
      // ignore
    }
  }, [checked]);

  const toggle = (id: string) => {
    setChecked((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const completedCount = CHECKLIST_ITEMS.filter((i) => checked[i.id]).length;
  const pct = Math.round((completedCount / CHECKLIST_ITEMS.length) * 100);

  return (
    <div className="mx-auto w-full max-w-[1380px] space-y-6 px-4 pt-20 pb-24 sm:px-6 md:pb-12">
      <header className="glass-card flex flex-wrap items-end justify-between gap-4 rounded-[26px] p-5 sm:p-6">
        <div>
          <div className="font-mono-num text-[11px] font-medium uppercase tracking-[0.08em] text-sky-300">
            OFFLINE READINESS · EMERGENCY DIRECTORY
          </div>
          <h1 className="font-display mt-1 text-2xl font-bold tracking-[-0.02em] text-white">
            {t.prepTitle}
          </h1>
          <p className="mt-1 text-xs text-[var(--text-muted)]">{t.prepSubtitle}</p>
        </div>

        <div className="flex items-center gap-3">
          <div
            role="progressbar"
            aria-label={t.readinessLabel}
            aria-valuenow={completedCount}
            aria-valuemin={0}
            aria-valuemax={CHECKLIST_ITEMS.length}
            className="h-2 w-24 overflow-hidden rounded-full bg-white/10"
          >
            <div
              className="h-full rounded-full bg-emerald-400 transition-[width] duration-200 ease-out"
              style={{ width: `${pct}%` }}
            />
          </div>
          <span className="font-mono-num text-xs font-semibold text-emerald-300">
            {completedCount} / {CHECKLIST_ITEMS.length}
          </span>
        </div>
      </header>

      <div className="grid gap-5 lg:grid-cols-3">
        <div className="space-y-5 lg:col-span-2">
          {(
            [
              { key: 'before', titleEn: 'Before high tide or heavy rain', titleTl: 'Bago ang high tide o malakas na ulan' },
              { key: 'during', titleEn: 'During flooding', titleTl: 'Habang may baha' },
              { key: 'gobag', titleEn: 'E-Balde / Go-Bag essentials', titleTl: 'Laman ng E-Balde / Go-Bag' },
            ] as const
          ).map((section) => (
            <section key={section.key} className="glass-card rounded-[24px] p-5">
              <h2 className="font-display text-sm font-bold text-white">
                {language === 'tl' ? section.titleTl : section.titleEn}
              </h2>
              <div className="mt-3 divide-y divide-white/8">
                {CHECKLIST_ITEMS.filter((i) => i.phase === section.key).map((item) => {
                  const isDone = Boolean(checked[item.id]);
                  return (
                    <button
                      key={item.id}
                      type="button"
                      role="checkbox"
                      aria-checked={isDone}
                      onClick={() => toggle(item.id)}
                      className={`btn-press flex w-full items-start gap-3 py-3 text-left text-xs ${
                        isDone
                          ? 'text-[var(--text-muted)] line-through'
                          : 'text-[var(--text-secondary)] hover:text-white'
                      }`}
                    >
                      {isDone ? (
                        <CheckSquare className="mt-0.5 h-4 w-4 shrink-0 text-emerald-300" aria-hidden="true" />
                      ) : (
                        <Square className="mt-0.5 h-4 w-4 shrink-0 text-[var(--text-muted)]" aria-hidden="true" />
                      )}
                      <span>{language === 'tl' ? item.tl : item.en}</span>
                    </button>
                  );
                })}
              </div>
            </section>
          ))}
        </div>

        <div className="space-y-5">
          <section className="glass-card rounded-[24px] p-5">
            <h2 className="font-display text-sm font-bold text-white">{t.hotlinesTitle}</h2>
            <div className="mt-3 divide-y divide-white/8">
              {PH_HOTLINES.map((h) => (
                <a
                  key={h.name}
                  href={`tel:${h.number.replace(/[^\d+]/g, '')}`}
                  className="flex items-center justify-between gap-2 py-3 text-xs hover:bg-white/[0.03]"
                >
                  <div className="min-w-0">
                    <div className="font-semibold text-white">{h.name}</div>
                    <div className="text-[11px] text-[var(--text-muted)]">{h.note}</div>
                  </div>
                  <span className="font-mono-num shrink-0 font-bold text-rose-300">
                    {h.number}
                  </span>
                </a>
              ))}
            </div>
          </section>

          <section className="glass-card rounded-[24px] p-5">
            <h2 className="font-display text-sm font-bold text-white">{t.portalsTitle}</h2>
            <div className="mt-3 divide-y divide-white/8 text-xs">
              <a
                href="https://noah.up.edu.ph/"
                target="_blank"
                rel="noreferrer"
                className="flex items-center justify-between py-3 text-sky-300 hover:underline"
              >
                <span>UP Project NOAH (Flood &amp; storm surge maps)</span>
                <ExternalLink className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              </a>
              <a
                href="https://bagong.pagasa.dost.gov.ph/flood"
                target="_blank"
                rel="noreferrer"
                className="flex items-center justify-between py-3 text-sky-300 hover:underline"
              >
                <span>DOST-PAGASA flood &amp; dam advisories</span>
                <ExternalLink className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              </a>
              <a
                href="https://www.namria.gov.ph/"
                target="_blank"
                rel="noreferrer"
                className="flex items-center justify-between py-3 text-sky-300 hover:underline"
              >
                <span>NAMRIA official tide tables</span>
                <ExternalLink className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              </a>
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}
