import { roundNum, toNumberOrNull } from './raporCalculations.js';

export const DEFAULT_SOAL_TYPES = {
  PG: {
    kode: 'PG',
    label: 'Pilihan Ganda',
    benar: 1,
    hampirBenar: null,
    salah: 0,
    hasHampir: false,
  },
  ISIAN: {
    kode: 'ISIAN',
    label: 'Isian Singkat',
    benar: 2,
    hampirBenar: null,
    salah: 0.5,
    hasHampir: false,
  },
  URAIAN: {
    kode: 'URAIAN',
    label: 'Uraian / Essai',
    benar: 3,
    hampirBenar: 2.5,
    salah: 1,
    hasHampir: true,
  },
};

export function createDefaultPointsConfig() {
  return {
    PG: { benar: 1, hampirBenar: null, salah: 0 },
    ISIAN: { benar: 2, hampirBenar: null, salah: 0.5 },
    URAIAN: { benar: 3, hampirBenar: 2.5, salah: 1 },
  };
}

export function resolveItemPoints(rawVal, itemType, pointsConfig) {
  const cfg = pointsConfig?.[itemType] || DEFAULT_SOAL_TYPES[itemType] || DEFAULT_SOAL_TYPES.PG;
  if (rawVal === null || rawVal === undefined || rawVal === '') return null;

  if (typeof rawVal === 'string') {
    const token = rawVal.trim().toUpperCase();
    if (token === 'B' || token === 'BENAR') return Number(cfg.benar);
    if (token === 'HB' || token === 'HAMPIR' || token === 'HAMPIR BENAR') {
      return cfg.hampirBenar !== null && cfg.hampirBenar !== undefined
        ? Number(cfg.hampirBenar)
        : Number(cfg.benar);
    }
    if (token === 'S' || token === 'SALAH') return Number(cfg.salah);
  }

  const num = toNumberOrNull(rawVal);
  if (num === null) return null;
  const minP = Number(cfg.salah ?? 0);
  const maxP = Number(cfg.benar ?? 1);
  return Math.min(Math.max(minP, maxP), Math.max(Math.min(minP, maxP), num));
}

export function applyPapScale(papPct, scaleMin = 65, scaleMax = 100, useScale = true) {
  if (papPct === null || papPct === undefined) return null;
  if (!useScale) return roundNum(papPct, 2);
  const minVal = Number(scaleMin ?? 65);
  const maxVal = Number(scaleMax ?? 100);
  const scaled = minVal + (papPct / 100) * (maxVal - minVal);
  return roundNum(scaled, 2);
}

export function classifyDifficulty(pIndex) {
  if (pIndex === null || pIndex === undefined) {
    return { label: '-', variant: 'slate' };
  }
  if (pIndex > 0.7) return { label: 'Mudah', variant: 'emerald' };
  if (pIndex >= 0.3) return { label: 'Sedang', variant: 'sky' };
  return { label: 'Sukar', variant: 'amber' };
}

/**
 * Compute full Anabut results:
 * - Per-student overall PAP % (0-100) & Scaled Lingkup Materi / Assessment Score (default Min 65 - Max 100)
 * - Per-student breakdown per TP (PAP % + Scaled Score)
 * - Per-item Difficulty Index (Indeks Kesukaran P) + classification (Mudah / Sedang / Sukar)
 */
export function calcAnabutSummary({
  items = [],
  pointsConfig = createDefaultPointsConfig(),
  responses = {},
  students = [],
  scaleMin = 65,
  scaleMax = 100,
  useScale = true,
}) {
  const safePts = pointsConfig || createDefaultPointsConfig();

  // Group items by tpId
  const tpGroups = {};
  items.forEach((it) => {
    if (!it.tpId) return;
    if (!tpGroups[it.tpId]) tpGroups[it.tpId] = [];
    tpGroups[it.tpId].push(it);
  });

  const itemStats = items.map((it) => {
    const cfg = safePts[it.type] || DEFAULT_SOAL_TYPES[it.type] || DEFAULT_SOAL_TYPES.PG;
    const minP = Number(cfg.salah ?? 0);
    const maxP = Number(cfg.benar ?? 1);
    const span = maxP - minP;

    let sumScore = 0;
    let filledCount = 0;
    let fullCorrectCount = 0;

    students.forEach((st) => {
      const raw = responses?.[st.id]?.[it.id];
      const sc = resolveItemPoints(raw, it.type, safePts);
      if (sc !== null) {
        sumScore += sc;
        filledCount += 1;
        if (sc >= maxP) fullCorrectCount += 1;
      }
    });

    const avgScore = filledCount > 0 ? sumScore / filledCount : null;
    const pIndex =
      avgScore !== null && span > 0 ? roundNum(Math.max(0, Math.min(1, (avgScore - minP) / span)), 2) : null;
    const diff = classifyDifficulty(pIndex);

    return {
      itemId: it.id,
      no: it.no,
      type: it.type,
      tpId: it.tpId,
      minP,
      maxP,
      filledCount,
      fullCorrectCount,
      avgScore: avgScore !== null ? roundNum(avgScore, 2) : null,
      pIndex,
      difficultyLabel: diff.label,
      difficultyVariant: diff.variant,
    };
  });

  const studentResults = {};
  students.forEach((st) => {
    const stResp = responses?.[st.id] || {};
    let totalGain = 0;
    let totalSpan = 0;
    let totalRawPoints = 0;
    let filledItems = 0;

    const perTpGain = {};
    const perTpSpan = {};
    const perTpFilled = {};
    const perTpRaw = {};

    items.forEach((it) => {
      const cfg = safePts[it.type] || DEFAULT_SOAL_TYPES[it.type] || DEFAULT_SOAL_TYPES.PG;
      const minP = Number(cfg.salah ?? 0);
      const maxP = Number(cfg.benar ?? 1);
      const span = Math.max(0.0001, maxP - minP);
      const sc = resolveItemPoints(stResp[it.id], it.type, safePts);

      if (sc !== null) {
        filledItems += 1;
        totalRawPoints += sc;
        totalGain += sc - minP;
        totalSpan += span;

        if (it.tpId) {
          perTpGain[it.tpId] = (perTpGain[it.tpId] || 0) + (sc - minP);
          perTpSpan[it.tpId] = (perTpSpan[it.tpId] || 0) + span;
          perTpFilled[it.tpId] = (perTpFilled[it.tpId] || 0) + 1;
          perTpRaw[it.tpId] = (perTpRaw[it.tpId] || 0) + sc;
        }
      }
    });

    const papTotalPct =
      filledItems > 0 && totalSpan > 0 ? roundNum((totalGain / totalSpan) * 100, 2) : null;
    const finalTotalScore = applyPapScale(papTotalPct, scaleMin, scaleMax, useScale);

    const perTp = {};
    Object.keys(tpGroups).forEach((tpId) => {
      const tpItems = tpGroups[tpId];
      const count = tpItems.length;
      const fCount = perTpFilled[tpId] || 0;
      const span = perTpSpan[tpId] || 0;
      const papPct = fCount > 0 && span > 0 ? roundNum((perTpGain[tpId] / span) * 100, 2) : null;
      const finalScore = applyPapScale(papPct, scaleMin, scaleMax, useScale);

      perTp[tpId] = {
        tpId,
        itemCount: count,
        filledCount: fCount,
        pointsPerItemRaw: count > 0 ? roundNum(100 / count, 1) : 0,
        rawPointsSum: roundNum(perTpRaw[tpId] || 0, 2),
        papPct,
        finalScore,
      };
    });

    studentResults[st.id] = {
      studentId: st.id,
      filledItems,
      totalItems: items.length,
      totalRawPoints: roundNum(totalRawPoints, 2),
      papTotalPct,
      finalTotalScore,
      perTp,
    };
  });

  const tpMeta = Object.entries(tpGroups).map(([tpId, tpItems]) => ({
    tpId,
    itemCount: tpItems.length,
    pointsPerItem: tpItems.length > 0 ? roundNum(100 / tpItems.length, 1) : 0,
    scaledPointsPerItem:
      tpItems.length > 0
        ? roundNum(((Number(scaleMax ?? 100) - Number(scaleMin ?? 65)) / tpItems.length), 2)
        : 0,
  }));

  return {
    itemStats,
    studentResults,
    tpMeta,
  };
}
