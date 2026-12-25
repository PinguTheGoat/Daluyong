import * as cheerio from 'cheerio';
import type { PagasaBasinStatus, PagasaDamReading, PagasaFloodSummary } from '../../shared/types';
import { cache } from './cache';

const TEN_MIN = 10 * 60 * 1000;
const PAGASA_FLOOD_URL = 'https://bagong.pagasa.dost.gov.ph/flood';

function parseNum(text: string): number | null {
  const cleaned = text.replace(/[^\d.-]/g, '').trim();
  if (!cleaned) return null;
  const num = Number(cleaned);
  return Number.isFinite(num) ? num : null;
}

export async function getPagasaFloodSummary(): Promise<PagasaFloodSummary> {
  const key = 'ph:pagasa:flood';
  const cached = cache.get<PagasaFloodSummary>(key);
  if (cached) return cached;

  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 10000);
    const res = await fetch(PAGASA_FLOOD_URL, {
      signal: controller.signal,
      headers: {
        'User-Agent': 'DaluyongFloodTracker/1.0 (+https://pagasa.dost.gov.ph)',
      },
    });
    clearTimeout(timer);

    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const html = await res.text();
    const $ = cheerio.load(html);

    const updatedAtText =
      $('.dam-title').closest('.panel-heading').find('h5').text().trim() ||
      'Latest PAGASA Bulletin';

    const dams: PagasaDamReading[] = [];
    const damRows = $('table.dam-table tbody tr').toArray();

    for (let i = 0; i < damRows.length; i++) {
      const row = $(damRows[i]);
      const damCell = row.find('td.current-dam');
      if (damCell.length === 0) continue;

      const cells = row.find('td').toArray().map((el) => $(el).text().trim());
      const nextRowCells =
        i + 1 < damRows.length
          ? $(damRows[i + 1])
              .find('td')
              .toArray()
              .map((el) => $(el).text().trim())
          : [];

      const name = cells[0] || 'Unknown Dam';
      const timePart = cells[1] || '';
      const datePart = nextRowCells[0] || '';
      const observationTime = [timePart, datePart].filter(Boolean).join(' • ');

      const rwlM = parseNum(cells[2] ?? '');
      const changeHours = parseNum(cells[3] ?? '');
      const changeAmountM = parseNum(cells[4] ?? '');
      const nhwlM = parseNum(cells[5] ?? '');
      const deviationFromNhwlM = parseNum(cells[6] ?? '');
      const ruleCurveM = parseNum(cells[7] ?? '');
      const deviationFromRuleCurveM = parseNum(cells[8] ?? '');
      const gatesOpen = parseNum(cells[9] ?? '');
      const gateMeters = parseNum(cells[10] ?? '');
      const inflowCms = parseNum(cells[11] ?? '');
      const outflowCms = parseNum(cells[12] ?? '');

      let status: 'normal' | 'watch' | 'spilling' = 'normal';
      if ((gatesOpen !== null && gatesOpen > 0) || (rwlM !== null && nhwlM !== null && rwlM >= nhwlM)) {
        status = 'spilling';
      } else if (rwlM !== null && nhwlM !== null && nhwlM - rwlM <= 2.0) {
        status = 'watch';
      }

      dams.push({
        name,
        observationTime,
        rwlM,
        changeAmountM,
        changeHours,
        nhwlM,
        deviationFromNhwlM,
        ruleCurveM,
        deviationFromRuleCurveM,
        gatesOpen,
        gateMeters,
        inflowCms,
        outflowCms,
        status,
      });
    }

    // Parse river basin & sub-basin flood watch links
    const basins: PagasaBasinStatus[] = [];
    $('a[href^="/flood/"]').each((_, el) => {
      const href = $(el).attr('href') || '';
      if (href.includes('#')) return;
      const statusText = $(el).text().trim();
      const row = $(el).closest('tr');
      const basinName = row.find('td').first().text().trim();
      if (!basinName || !statusText) return;

      const isSubBasin = basinName.toLowerCase().includes('sub-basin');
      const isAlert = !statusText.toLowerCase().includes('non-flood');

      if (!basins.some((b) => b.name === basinName)) {
        basins.push({
          name: basinName,
          category: isSubBasin ? 'dam_sub_basin' : 'river_basin',
          statusText,
          isAlert,
          url: `https://bagong.pagasa.dost.gov.ph${href}`,
        });
      }
    });

    const summary: PagasaFloodSummary = {
      updatedAtText,
      dams,
      basins,
      sourceUrl: PAGASA_FLOOD_URL,
      fetchedAt: new Date().toISOString(),
    };

    cache.set(key, summary, TEN_MIN);
    return summary;
  } catch {
    const stale = cache.getStale<PagasaFloodSummary>(key);
    if (stale) return { ...stale, stale: true };

    return {
      updatedAtText: 'Temporarily unavailable — check official PAGASA portal',
      dams: [],
      basins: [],
      sourceUrl: PAGASA_FLOOD_URL,
      fetchedAt: new Date().toISOString(),
      stale: true,
    };
  }
}
