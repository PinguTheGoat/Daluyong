import { useEffect, useRef, useState } from 'react';
import { motion } from 'motion/react';
import { X } from 'lucide-react';
import type { FloodSeverity, Language, ReportCategory } from '@shared/types';
import { CATEGORY_LABELS, SEVERITY_LABELS, UI_TEXT } from '../i18n/translations';
import { api } from '../services/api';

interface ReportFloodModalProps {
  language: Language;
  initialLocation: { name: string; latitude: number; longitude: number };
  onClose: () => void;
  onSubmitted: () => void;
}

export function ReportFloodModal({
  language,
  initialLocation,
  onClose,
  onSubmitted,
}: ReportFloodModalProps) {
  const t = UI_TEXT[language];
  const dialogRef = useRef<HTMLDialogElement>(null);
  const locationInputRef = useRef<HTMLInputElement>(null);
  const descInputRef = useRef<HTMLTextAreaElement>(null);

  const [locationName, setLocationName] = useState(initialLocation.name);
  const [category, setCategory] = useState<ReportCategory>('flood_depth');
  const [severity, setSeverity] = useState<FloodSeverity>('knee');
  const [description, setDescription] = useState('');
  const [reporterName, setReporterName] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [locationInvalid, setLocationInvalid] = useState(false);
  const [descInvalid, setDescInvalid] = useState(false);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (!dialog.open) {
      dialog.showModal();
    }
    const handleCancel = (e: Event) => {
      e.preventDefault();
      onClose();
    };
    dialog.addEventListener('cancel', handleCancel);
    return () => {
      dialog.removeEventListener('cancel', handleCancel);
      if (dialog.open) dialog.close();
    };
  }, [onClose]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const locMissing = !locationName.trim();
    const descMissing = !description.trim();
    setLocationInvalid(locMissing);
    setDescInvalid(descMissing);

    if (locMissing || descMissing) {
      setError(t.modalValidationError);
      if (locMissing) locationInputRef.current?.focus();
      else descInputRef.current?.focus();
      return;
    }

    setSubmitting(true);
    setError(null);
    try {
      await api.createReport({
        locationName: locationName.trim(),
        latitude: initialLocation.latitude,
        longitude: initialLocation.longitude,
        category,
        severity,
        description: description.trim(),
        reporterName: reporterName.trim() || 'Community Spotter',
      });
      onSubmitted();
      onClose();
    } catch {
      setError(t.modalSubmitError);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby="report-flood-title"
      onClick={(e) => {
        if (e.target === dialogRef.current) onClose();
      }}
      className="m-auto w-[calc(100%-2rem)] max-w-md rounded-3xl border border-white/15 bg-transparent p-0 text-white shadow-2xl backdrop:bg-black/70 backdrop:backdrop-blur-sm"
    >
      <motion.div
        initial={{ opacity: 0, scale: 0.98 }}
        animate={{ opacity: 1, scale: 1 }}
        transition={{ duration: 0.25, ease: 'easeOut' }}
        className="glass-hud scroll-contain max-h-[90dvh] overflow-y-auto rounded-3xl p-5"
      >
        <div className="flex items-center justify-between gap-3">
          <h2 id="report-flood-title" className="font-display text-base font-bold text-white">
            {t.modalTitle}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close report dialog"
            className="btn-press rounded-xl p-1.5 text-[var(--text-muted)] hover:bg-white/10 hover:text-white"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <form onSubmit={handleSubmit} noValidate className="mt-4 space-y-3.5 text-sm">
          <div>
            <label htmlFor="report-loc" className="block text-xs font-medium text-[var(--text-secondary)]">
              {t.modalLocationLabel}
            </label>
            <input
              ref={locationInputRef}
              id="report-loc"
              name="locationName"
              type="text"
              value={locationName}
              aria-invalid={locationInvalid}
              aria-describedby={error ? 'report-form-error' : undefined}
              onChange={(e) => {
                setLocationName(e.target.value);
                if (locationInvalid) setLocationInvalid(false);
              }}
              className="mt-1 w-full rounded-xl border border-white/15 bg-white/5 px-3 py-2 text-base sm:text-sm text-white"
            />
            <p className="font-mono-num mt-1 text-[11px] text-[var(--text-muted)]">
              {initialLocation.latitude.toFixed(4)}, {initialLocation.longitude.toFixed(4)}
            </p>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label htmlFor="report-category" className="block text-xs font-medium text-[var(--text-secondary)]">
                {t.modalCategoryLabel}
              </label>
              <select
                id="report-category"
                name="category"
                value={category}
                onChange={(e) => setCategory(e.target.value as ReportCategory)}
                className="mt-1 w-full rounded-xl border border-white/15 bg-[#071222] px-2.5 py-2 text-base sm:text-sm text-white"
              >
                {(['flood_depth', 'clogged_drain', 'seawall_breach', 'road_impassable'] as ReportCategory[]).map(
                  (cat) => (
                    <option key={cat} value={cat}>
                      {CATEGORY_LABELS[language][cat]}
                    </option>
                  )
                )}
              </select>
            </div>

            <div>
              <label htmlFor="report-severity" className="block text-xs font-medium text-[var(--text-secondary)]">
                {t.modalSeverityLabel}
              </label>
              <select
                id="report-severity"
                name="severity"
                value={severity}
                onChange={(e) => setSeverity(e.target.value as FloodSeverity)}
                className="mt-1 w-full rounded-xl border border-white/15 bg-[#071222] px-2.5 py-2 text-base sm:text-sm text-white"
              >
                {(['ankle', 'knee', 'waist', 'chest_plus', 'impassable'] as FloodSeverity[]).map(
                  (sev) => (
                    <option key={sev} value={sev}>
                      {SEVERITY_LABELS[language][sev]}
                    </option>
                  )
                )}
              </select>
            </div>
          </div>

          <div>
            <label htmlFor="report-desc" className="block text-xs font-medium text-[var(--text-secondary)]">
              {t.modalDescLabel}
            </label>
            <textarea
              ref={descInputRef}
              id="report-desc"
              name="description"
              rows={3}
              value={description}
              aria-invalid={descInvalid}
              aria-describedby={error ? 'report-form-error' : undefined}
              onChange={(e) => {
                setDescription(e.target.value);
                if (descInvalid) setDescInvalid(false);
              }}
              placeholder={t.modalDescPlaceholder}
              className="mt-1 w-full rounded-xl border border-white/15 bg-white/5 px-3 py-2 text-base sm:text-sm text-white placeholder-[var(--text-muted)]"
            />
          </div>

          <div>
            <label htmlFor="report-reporter" className="block text-xs font-medium text-[var(--text-secondary)]">
              {t.modalReporterLabel}
            </label>
            <input
              id="report-reporter"
              name="reporterName"
              type="text"
              autoComplete="nickname"
              value={reporterName}
              onChange={(e) => setReporterName(e.target.value)}
              placeholder={t.modalReporterPlaceholder}
              className="mt-1 w-full rounded-xl border border-white/15 bg-white/5 px-3 py-2 text-base sm:text-sm text-white placeholder-[var(--text-muted)]"
            />
          </div>

          {error && (
            <p id="report-form-error" role="alert" className="text-xs font-medium text-rose-300">
              {error}
            </p>
          )}

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="btn-press rounded-xl border border-white/15 bg-white/5 px-4 py-2 text-xs font-medium text-[var(--text-secondary)] hover:text-white"
            >
              {t.modalCancel}
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="btn-press rounded-xl bg-[var(--accent-solid)] px-4 py-2 text-xs font-semibold text-[var(--text-on-accent)] hover:bg-[var(--accent-solid-hover)] disabled:opacity-50"
            >
              {submitting ? t.modalSubmitting : t.modalSubmit}
            </button>
          </div>
        </form>
      </motion.div>
    </dialog>
  );
}
