import type {
  MarineHourlyPoint,
  RiskAssessment,
  RiskLevel,
  RiverDailyPoint,
  TideExtreme,
  WeatherHourlyPoint,
} from './types';

interface RiskInput {
  elevationM: number | null;
  currentSeaLevelM: number | null;
  currentWaveHeightM: number | null;
  currentPressureMsl: number;
  currentWindGustsKmh: number;
  hourlyMarine: MarineHourlyPoint[];
  hourlyWeather: WeatherHourlyPoint[];
  dailyRiver: RiverDailyPoint[];
  marineSource: 'direct' | 'nearest_coast' | 'inland_only';
}

function clamp(val: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, val));
}

function findCurrentHourIndex(times: string[], nowIsoPrefix?: string): number {
  if (times.length === 0) return 0;
  const target = nowIsoPrefix ?? new Date().toISOString().slice(0, 13);
  const idx = times.findIndex((t) => t.slice(0, 13) >= target);
  return idx === -1 ? 0 : idx;
}

export function extractTideExtremes(
  hourlyMarine: MarineHourlyPoint[],
  startIndex: number
): {
  tideTrend: 'rising' | 'falling' | 'steady' | 'unknown';
  nextHighTide: TideExtreme | null;
  nextLowTide: TideExtreme | null;
} {
  const valid = hourlyMarine
    .slice(startIndex, startIndex + 36)
    .filter((p): p is MarineHourlyPoint & { seaLevelMsl: number } => p.seaLevelMsl !== null);

  if (valid.length < 3) {
    return { tideTrend: 'unknown', nextHighTide: null, nextLowTide: null };
  }

  const diff = valid[1].seaLevelMsl - valid[0].seaLevelMsl;
  const tideTrend = diff > 0.02 ? 'rising' : diff < -0.02 ? 'falling' : 'steady';

  let nextHighTide: TideExtreme | null = null;
  let nextLowTide: TideExtreme | null = null;

  for (let i = 1; i < valid.length - 1; i++) {
    const prev = valid[i - 1].seaLevelMsl;
    const curr = valid[i].seaLevelMsl;
    const next = valid[i + 1].seaLevelMsl;

    if (!nextHighTide && curr >= prev && curr > next) {
      nextHighTide = { type: 'high', time: valid[i].time, heightM: Number(curr.toFixed(2)) };
    }
    if (!nextLowTide && curr <= prev && curr < next) {
      nextLowTide = { type: 'low', time: valid[i].time, heightM: Number(curr.toFixed(2)) };
    }
    if (nextHighTide && nextLowTide) break;
  }

  return { tideTrend, nextHighTide, nextLowTide };
}

export function assessCompoundRisk(input: RiskInput): RiskAssessment {
  const marineIdx = findCurrentHourIndex(input.hourlyMarine.map((p) => p.time));
  const weatherIdx = findCurrentHourIndex(input.hourlyWeather.map((p) => p.time));

  const { tideTrend, nextHighTide, nextLowTide } = extractTideExtremes(input.hourlyMarine, marineIdx);

  // 1. Sea Level / High Tide Factor (0-25)
  let seaLevelPoints = 0;
  const next12hSeaLevels = input.hourlyMarine
    .slice(marineIdx, marineIdx + 12)
    .map((p) => p.seaLevelMsl)
    .filter((v): v is number => v !== null);
  const peakSeaLevel = next12hSeaLevels.length > 0 ? Math.max(...next12hSeaLevels) : input.currentSeaLevelM;

  if (input.marineSource !== 'inland_only' && peakSeaLevel !== null) {
    if (peakSeaLevel >= 1.5) seaLevelPoints = 25;
    else if (peakSeaLevel >= 1.1) seaLevelPoints = 19;
    else if (peakSeaLevel >= 0.8) seaLevelPoints = 13;
    else if (peakSeaLevel >= 0.5) seaLevelPoints = 7;
    else seaLevelPoints = 2;

    if (tideTrend === 'rising' && seaLevelPoints >= 7) {
      seaLevelPoints = clamp(seaLevelPoints + 2, 0, 25);
    }
    if (input.marineSource === 'nearest_coast') {
      seaLevelPoints = Math.round(seaLevelPoints * 0.7);
    }
  }

  // 2. Wave & Storm Surge Signal (0-20)
  let surgeWavePoints = 0;
  const next6hWaves = input.hourlyMarine
    .slice(marineIdx, marineIdx + 6)
    .map((p) => p.waveHeight)
    .filter((v): v is number => v !== null);
  const peakWave = next6hWaves.length > 0 ? Math.max(...next6hWaves) : input.currentWaveHeightM ?? 0;

  if (input.marineSource !== 'inland_only') {
    if (peakWave >= 3.5) surgeWavePoints += 10;
    else if (peakWave >= 2.2) surgeWavePoints += 7;
    else if (peakWave >= 1.2) surgeWavePoints += 4;
    else if (peakWave >= 0.6) surgeWavePoints += 1;
  }

  if (input.currentPressureMsl < 992) surgeWavePoints += 8;
  else if (input.currentPressureMsl < 1002) surgeWavePoints += 5;
  else if (input.currentPressureMsl < 1008) surgeWavePoints += 2;

  if (input.currentWindGustsKmh >= 75) surgeWavePoints += 5;
  else if (input.currentWindGustsKmh >= 45) surgeWavePoints += 2;

  surgeWavePoints = clamp(surgeWavePoints, 0, 20);

  // 3. Rainfall Intensity (0-25)
  const rainNext6hMm = Number(
    input.hourlyWeather
      .slice(weatherIdx, weatherIdx + 6)
      .reduce((sum, p) => sum + (p.precipitation || 0), 0)
      .toFixed(1)
  );
  const rainNext24hMm = Number(
    input.hourlyWeather
      .slice(weatherIdx, weatherIdx + 24)
      .reduce((sum, p) => sum + (p.precipitation || 0), 0)
      .toFixed(1)
  );

  let rainfallPoints = 0;
  if (rainNext6hMm >= 60 || rainNext24hMm >= 120) rainfallPoints = 25;
  else if (rainNext6hMm >= 30 || rainNext24hMm >= 65) rainfallPoints = 19;
  else if (rainNext6hMm >= 12 || rainNext24hMm >= 30) rainfallPoints = 12;
  else if (rainNext6hMm >= 3 || rainNext24hMm >= 10) rainfallPoints = 5;

  // 4. River Discharge Anomaly (0-15)
  let riverPoints = 0;
  let riverRatio: number | null = null;
  const todayIso = new Date().toISOString().slice(0, 10);
  const relevantRiver =
    input.dailyRiver.find((d) => d.date >= todayIso && d.discharge !== null) ??
    input.dailyRiver.find((d) => d.discharge !== null);

  if (relevantRiver && relevantRiver.discharge !== null && relevantRiver.dischargeMedian && relevantRiver.dischargeMedian > 0.5) {
    riverRatio = Number((relevantRiver.discharge / relevantRiver.dischargeMedian).toFixed(2));
    if (riverRatio >= 3.0) riverPoints = 15;
    else if (riverRatio >= 2.0) riverPoints = 11;
    else if (riverRatio >= 1.4) riverPoints = 6;
    else if (riverRatio >= 1.15) riverPoints = 2;
  }

  // 5. Low Coastal Elevation Vulnerability (0-15)
  // Low elevation amplifies active water/rain triggers; alone it adds only a mild baseline note.
  let elevationPoints = 0;
  const activeWaterTrigger = seaLevelPoints + surgeWavePoints + rainfallPoints + riverPoints;
  if (input.elevationM !== null) {
    if (input.elevationM <= 3) {
      elevationPoints = activeWaterTrigger >= 18 ? 15 : activeWaterTrigger >= 8 ? 8 : 3;
    } else if (input.elevationM <= 8) {
      elevationPoints = activeWaterTrigger >= 22 ? 9 : activeWaterTrigger >= 10 ? 4 : 1;
    }
  }

  const score = clamp(
    seaLevelPoints + surgeWavePoints + rainfallPoints + riverPoints + elevationPoints,
    0,
    100
  );

  let level: RiskLevel = 'normal';
  if (score >= 75) level = 'danger';
  else if (score >= 50) level = 'advisory';
  else if (score >= 25) level = 'watch';

  // Build plain-language drivers
  const driversEn: string[] = [];
  const driversTl: string[] = [];

  if (seaLevelPoints >= 13 && peakSeaLevel !== null) {
    driversEn.push(`high sea level (${peakSeaLevel.toFixed(2)} m)`);
    driversTl.push(`mataas na tubig-dagat (${peakSeaLevel.toFixed(2)} m)`);
  }
  if (surgeWavePoints >= 7) {
    driversEn.push(`rough waves / low pressure (${input.currentPressureMsl.toFixed(0)} hPa)`);
    driversTl.push(`malakas na alon / mababang pressure (${input.currentPressureMsl.toFixed(0)} hPa)`);
  }
  if (rainfallPoints >= 12) {
    driversEn.push(`heavy rainfall (${rainNext24hMm} mm / 24h)`);
    driversTl.push(`malakas na ulan (${rainNext24hMm} mm / 24h)`);
  }
  if (riverPoints >= 6 && riverRatio !== null) {
    driversEn.push(`elevated river flow (${riverRatio}x normal)`);
    driversTl.push(`mataas na agos ng ilog (${riverRatio}x ng normal)`);
  }
  if (elevationPoints >= 8 && input.elevationM !== null) {
    driversEn.push(`low ground elevation (${input.elevationM.toFixed(0)} m)`);
    driversTl.push(`mababang lupa (${input.elevationM.toFixed(0)} m)`);
  }

  let summaryEn = '';
  let summaryTl = '';
  let actionsEn: string[] = [];
  let actionsTl: string[] = [];

  if (level === 'danger') {
    summaryEn = `High compound flood danger driven by ${driversEn.join(', ') || 'multiple water hazards'}. Coastal and low-lying streets may flood rapidly.`;
    summaryTl = `Mataas ang panganib ng baha dahil sa ${driversTl.join(', ') || 'sabayang pagtaas ng tubig'}. Maaaring mabilis bumaha sa baybayin at mababang lugar.`;
    actionsEn = [
      'Move vehicles, electronics, and essential documents above ground level immediately.',
      'Avoid wading through floodwaters or crossing overflowing coastal roads.',
      'Prepare your Go-Bag (E-Balde) and monitor local Barangay / MDRRMO evacuation advisories.',
    ];
    actionsTl = [
      'Itaas agad ang mga sasakyan, gamit sa bahay, at mahahalagang dokumento.',
      'Iwasan ang paglusong sa baha o pagtawid sa umaapaw na kalsada.',
      'Ihanda ang Go-Bag (E-Balde) at makinig sa abiso ng Barangay o MDRRMO.',
    ];
  } else if (level === 'advisory') {
    summaryEn = `Flood advisory active due to ${driversEn.join(', ') || 'elevated coastal and weather conditions'}. Drainage in low-lying zones may back up.`;
    summaryTl = `May babala sa posibleng pagbaha dahil sa ${driversTl.join(', ') || 'pagtaas ng tubig at ulan'}. Maaaring bumagal ang daloy ng kanal.`;
    actionsEn = [
      'Check street drainage near your home and clear debris if safe to do so.',
      'Keep phones and power banks charged; park vehicles on higher ground.',
      'Monitor the tide peak and RainViewer radar before commuting.',
    ];
    actionsTl = [
      'Suriin at linisin ang baradong kanal malapit sa bahay kung ligtas.',
      'I-charge ang cellphone at power bank; iparada ang sasakyan sa mataas na lugar.',
      'Subaybayan ang peak ng high tide at live rain radar bago bumiyahe.',
    ];
  } else if (level === 'watch') {
    summaryEn = `Elevated watch: ${driversEn.join(', ') || 'moderate tide or rain activity'}. Minor street ponding is possible in flood-prone spots.`;
    summaryTl = `Mag-ingat: may ${driversTl.join(', ') || 'katamtamang pagtaas ng tubig o ulan'}. Posible ang mababaw na tubig sa mga bahain na kalsada.`;
    actionsEn = [
      'Stay aware of upcoming high-tide windows if living near waterways or coasts.',
      'Pin this location to your Watchlist to get notified if conditions worsen.',
    ];
    actionsTl = [
      'Alamin ang oras ng high tide kung nakatira malapit sa dagat o ilog.',
      'I-save ang lugar sa Watchlist para makatanggap ng alerto kung lumala ang panahon.',
    ];
  } else {
    summaryEn = 'Conditions are currently normal with no significant compound flood signals.';
    summaryTl = 'Normal ang kalagayan sa ngayon at walang malakas na senyales ng pagbaha.';
    actionsEn = [
      'Keep your emergency contacts and Go-Bag checklist updated ahead of typhoon season.',
    ];
    actionsTl = [
      'Panatilihing handa ang emergency contacts at Go-Bag checklist bago pa ang bagyo.',
    ];
  }

  return {
    score,
    level,
    breakdown: {
      seaLevelPoints,
      surgeWavePoints,
      rainfallPoints,
      riverPoints,
      elevationPoints,
    },
    drivers: driversEn,
    summaryEn,
    summaryTl,
    actionsEn,
    actionsTl,
    tideTrend,
    nextHighTide,
    nextLowTide,
    rainNext6hMm,
    rainNext24hMm,
    riverRatio,
  };
}
