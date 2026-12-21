import {
  CrimeType,
  FilterState,
  MaputoDistrictId,
  Occurrence,
  OccurrenceStatus,
  PatrolRecommendation,
  PatrolWeights,
  PoliceStation,
  PriorityLevel,
  PublicOccurrenceView,
  ShiftType,
  STATUS_LABELS,
} from '../types';
import { formatDateTimePt } from './formatters';

export const DEFAULT_FILTERS: FilterState = {
  period: '90d',
  district: 'ALL',
  neighborhood: 'ALL',
  crimeTypeId: 'ALL',
  shift: 'ALL',
  status: 'ALL',
  priority: 'ALL',
  search: '',
};

export function getPeriodDays(period: FilterState['period']): number | null {
  switch (period) {
    case '7d': return 7;
    case '30d': return 30;
    case '90d': return 90;
    default: return null;
  }
}

export function deriveShiftFromIso(iso: string): ShiftType {
  const h = new Date(iso).getHours();
  if (h >= 6 && h < 14) return ShiftType.MORNING;
  if (h >= 14 && h < 22) return ShiftType.AFTERNOON;
  return ShiftType.NIGHT;
}

export function filterOccurrences(
  occurrences: Occurrence[],
  filters: FilterState,
  referenceNowMs = Date.now()
): Occurrence[] {
  const days = getPeriodDays(filters.period);
  const cutoffMs = days !== null ? referenceNowMs - days * 86400_000 : null;
  const q = filters.search.trim().toLowerCase();

  return occurrences.filter((occ) => {
    const occMs = new Date(occ.occurredAt).getTime();
    if (cutoffMs !== null && occMs < cutoffMs) return false;
    if (filters.district !== 'ALL' && occ.district !== filters.district) return false;
    if (filters.neighborhood !== 'ALL' && occ.neighborhood !== filters.neighborhood) return false;
    if (filters.crimeTypeId !== 'ALL' && occ.crimeTypeId !== filters.crimeTypeId) return false;
    if (filters.shift !== 'ALL' && occ.shift !== filters.shift) return false;
    if (filters.status !== 'ALL' && occ.status !== filters.status) return false;
    if (filters.priority !== 'ALL' && occ.priority !== filters.priority) return false;
    if (q) {
      const hay = [
        occ.protocol,
        occ.boNumber ?? '',
        occ.district,
        occ.neighborhood,
        occ.referencePoint,
        occ.description,
        occ.reporterName,
      ]
        .join(' ')
        .toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });
}

export interface IntelligenceKpis {
  total: number;
  validatedCount: number;
  conversionRatePct: number;
  variationPct: number | null;
  avgValidationHours: number;
  criticalOpenCount: number;
  preOccurrencePendingCount: number;
}

export function computeKpis(
  allOccurrences: Occurrence[],
  filtered: Occurrence[],
  filters: FilterState,
  referenceNowMs = Date.now()
): IntelligenceKpis {
  const total = filtered.length;
  const validated = filtered.filter((o) => Boolean(o.validatedAt));
  const validatedCount = validated.length;
  const conversionRatePct = total > 0 ? Math.round((validatedCount / total) * 1000) / 10 : 0;

  let avgValidationHours = 0;
  if (validated.length > 0) {
    const sumHours = validated.reduce((acc, o) => {
      const diff = new Date(o.validatedAt!).getTime() - new Date(o.createdAt).getTime();
      return acc + Math.max(0.2, diff / 3600_000);
    }, 0);
    avgValidationHours = Math.round((sumHours / validated.length) * 10) / 10;
  }

  const criticalOpenCount = filtered.filter(
    (o) =>
      o.priority === PriorityLevel.CRITICAL &&
      o.status !== OccurrenceStatus.ARCHIVED &&
      o.status !== OccurrenceStatus.FORWARDED
  ).length;

  const preOccurrencePendingCount = filtered.filter(
    (o) => o.status === OccurrenceStatus.PRE_OCCURRENCE
  ).length;

  // Compute variation vs preceding equivalent period (when period !== 'all')
  let variationPct: number | null = null;
  const days = getPeriodDays(filters.period);
  if (days !== null) {
    const prevStart = referenceNowMs - days * 2 * 86400_000;
    const prevEnd = referenceNowMs - days * 86400_000;
    const prevMatches = allOccurrences.filter((occ) => {
      const ms = new Date(occ.occurredAt).getTime();
      if (ms < prevStart || ms >= prevEnd) return false;
      if (filters.district !== 'ALL' && occ.district !== filters.district) return false;
      if (filters.neighborhood !== 'ALL' && occ.neighborhood !== filters.neighborhood) return false;
      if (filters.crimeTypeId !== 'ALL' && occ.crimeTypeId !== filters.crimeTypeId) return false;
      if (filters.shift !== 'ALL' && occ.shift !== filters.shift) return false;
      if (filters.status !== 'ALL' && occ.status !== filters.status) return false;
      if (filters.priority !== 'ALL' && occ.priority !== filters.priority) return false;
      return true;
    });
    if (prevMatches.length > 0) {
      variationPct = Math.round(((total - prevMatches.length) / prevMatches.length) * 1000) / 10;
    } else {
      variationPct = null;
    }
  }

  return {
    total,
    validatedCount,
    conversionRatePct,
    variationPct,
    avgValidationHours,
    criticalOpenCount,
    preOccurrencePendingCount,
  };
}

/** Returns a 7 x 24 matrix indexed by [dayOfWeek (0=Dom..6=Sáb)][hour (0..23)] */
export function buildTemporalHeatmap(occurrences: Occurrence[]): {
  matrix: number[][];
  maxCell: number;
} {
  const matrix = Array.from({ length: 7 }, () => new Array(24).fill(0));
  let maxCell = 0;
  for (const o of occurrences) {
    const d = new Date(o.occurredAt);
    const dow = d.getDay();
    const hr = d.getHours();
    matrix[dow][hr] += 1;
    if (matrix[dow][hr] > maxCell) maxCell = matrix[dow][hr];
  }
  return { matrix, maxCell };
}

export interface CrimeDistributionItem {
  crimeTypeId: string;
  name: string;
  code: string;
  color: string;
  count: number;
  pct: number;
}

export function buildCrimeDistribution(
  occurrences: Occurrence[],
  crimeTypes: CrimeType[]
): CrimeDistributionItem[] {
  const counts = new Map<string, number>();
  for (const o of occurrences) {
    counts.set(o.crimeTypeId, (counts.get(o.crimeTypeId) ?? 0) + 1);
  }
  const total = occurrences.length || 1;
  return crimeTypes
    .map((ct) => {
      const count = counts.get(ct.id) ?? 0;
      return {
        crimeTypeId: ct.id,
        name: ct.name,
        code: ct.code,
        color: ct.color,
        count,
        pct: Math.round((count / total) * 1000) / 10,
      };
    })
    .filter((i) => i.count > 0)
    .sort((a, b) => b.count - a.count);
}

export interface NeighborhoodRankItem {
  district: MaputoDistrictId;
  neighborhood: string;
  count: number;
  criticalCount: number;
}

export function buildNeighborhoodRanking(
  occurrences: Occurrence[],
  limit = 7
): NeighborhoodRankItem[] {
  const map = new Map<string, NeighborhoodRankItem>();
  for (const o of occurrences) {
    const key = `${o.district}::${o.neighborhood}`;
    const existing = map.get(key) ?? {
      district: o.district,
      neighborhood: o.neighborhood,
      count: 0,
      criticalCount: 0,
    };
    existing.count += 1;
    if (o.priority === PriorityLevel.CRITICAL || o.priority === PriorityLevel.HIGH) {
      existing.criticalCount += 1;
    }
    map.set(key, existing);
  }
  return Array.from(map.values())
    .sort((a, b) => b.count - a.count || b.criticalCount - a.criticalCount)
    .slice(0, limit);
}

export interface TrendPoint {
  label: string;
  key: string;
  occurrences: number;
  validated: number;
}

export function buildTrendSeries(
  occurrences: Occurrence[],
  buckets = 10,
  referenceNowMs = Date.now(),
  daysSpan = 90
): TrendPoint[] {
  const bucketMs = (daysSpan * 86400_000) / buckets;
  const startMs = referenceNowMs - daysSpan * 86400_000;
  const points: TrendPoint[] = Array.from({ length: buckets }, (_, i) => {
    const endDate = new Date(startMs + (i + 1) * bucketMs);
    const label = `${String(endDate.getDate()).padStart(2, '0')}/${String(endDate.getMonth() + 1).padStart(2, '0')}`;
    return { label, key: `b${i}`, occurrences: 0, validated: 0 };
  });

  for (const o of occurrences) {
    const ms = new Date(o.occurredAt).getTime();
    if (ms < startMs) continue;
    const idx = Math.min(buckets - 1, Math.max(0, Math.floor((ms - startMs) / bucketMs)));
    points[idx].occurrences += 1;
    if (o.validatedAt) points[idx].validated += 1;
  }
  return points;
}

const SHIFT_WINDOW: Record<ShiftType, string> = {
  [ShiftType.MORNING]: '06h00–14h00',
  [ShiftType.AFTERNOON]: '14h00–22h00',
  [ShiftType.NIGHT]: '22h00–06h00',
};

/**
 * Transparent descriptive patrol allocation heuristic:
 * Score = (Frequência × Peso_Frequência) + (Gravidade_Média × Peso_Gravidade) + (Horas_Sem_Ronda × Peso_Cobertura)
 */
export function computePatrolRecommendations(
  occurrences: Occurrence[],
  crimeTypes: CrimeType[],
  weights: PatrolWeights,
  limit = 5
): PatrolRecommendation[] {
  if (occurrences.length === 0) return [];
  const crimeMap = new Map(crimeTypes.map((c) => [c.id, c]));

  const groups = new Map<
    string,
    {
      district: MaputoDistrictId;
      neighborhood: string;
      shiftCounts: Record<ShiftType, number>;
      count: number;
      severitySum: number;
    }
  >();

  for (const o of occurrences) {
    const key = `${o.district}::${o.neighborhood}`;
    const g = groups.get(key) ?? {
      district: o.district,
      neighborhood: o.neighborhood,
      shiftCounts: {
        [ShiftType.MORNING]: 0,
        [ShiftType.AFTERNOON]: 0,
        [ShiftType.NIGHT]: 0,
      },
      count: 0,
      severitySum: 0,
    };
    g.count += 1;
    g.shiftCounts[o.shift] += 1;
    g.severitySum += crimeMap.get(o.crimeTypeId)?.severity ?? 2;
    groups.set(key, g);
  }

  // Deterministic pseudo-hours-since-last-patrol based on neighborhood name hash (range 2..14h)
  const calcHoursGap = (name: string, district: string): number => {
    let h = 0;
    const s = `${district}:${name}`;
    for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) % 1000;
    return 2 + (h % 13);
  };

  const scored = Array.from(groups.values()).map((g) => {
    const avgSeverity = Math.round((g.severitySum / g.count) * 10) / 10;
    const hoursSinceLastPatrol = calcHoursGap(g.neighborhood, g.district);
    const score =
      g.count * weights.frequencyWeight +
      avgSeverity * weights.severityWeight +
      hoursSinceLastPatrol * weights.coverageGapWeight;

    let recommendedShift = ShiftType.AFTERNOON;
    let maxShift = -1;
    for (const st of [ShiftType.MORNING, ShiftType.AFTERNOON, ShiftType.NIGHT]) {
      if (g.shiftCounts[st] > maxShift) {
        maxShift = g.shiftCounts[st];
        recommendedShift = st;
      }
    }

    const suggestedOfficers = score >= 35 ? 6 : score >= 24 ? 4 : 2;
    const rationale = `Concentração descritiva de ${g.count} registo(s) no período filtrado, gravidade média ${avgSeverity.toFixed(1)}/5 e intervalo estimado de ${hoursSinceLastPatrol}h sem ronda registada; pico no turno ${recommendedShift === ShiftType.NIGHT ? 'nocturno' : recommendedShift === ShiftType.AFTERNOON ? 'da tarde' : 'da manhã'}.`;

    return {
      rank: 0,
      district: g.district,
      neighborhood: g.neighborhood,
      recommendedShift,
      timeWindow: SHIFT_WINDOW[recommendedShift],
      occurrenceCount: g.count,
      avgSeverity,
      hoursSinceLastPatrol,
      score: Math.round(score * 10) / 10,
      suggestedOfficers,
      rationale,
    };
  });

  return scored
    .sort((a, b) => b.score - a.score)
    .slice(0, limit)
    .map((item, i) => ({ ...item, rank: i + 1 }));
}

/**
 * Strictly masked public lookup projection.
 * NEVER includes reporter name, phone, doc number, exact street/reference point, suspects, or internal notes.
 */
export function buildPublicOccurrenceView(
  occ: Occurrence,
  crimeTypes: CrimeType[],
  stations: PoliceStation[]
): PublicOccurrenceView {
  const crime = crimeTypes.find((c) => c.id === occ.crimeTypeId);
  const station = stations.find((s) => s.id === occ.assignedStationId);
  const deadlineDate = new Date(
    new Date(occ.createdAt).getTime() + occ.estimatedDeadlineHours * 3600_000
  );

  return {
    protocol: occ.protocol,
    boNumber: occ.boNumber,
    status: occ.status,
    statusLabel:
      occ.status === OccurrenceStatus.PRE_OCCURRENCE
        ? 'Pré-Ocorrência (Aguarda Validação na Esquadra)'
        : STATUS_LABELS[occ.status],
    district: occ.district,
    crimeCategory: crime ? crime.name : 'Ocorrência Registada',
    registeredAt: formatDateTimePt(occ.createdAt),
    lastPublicUpdateAt: formatDateTimePt(occ.updatedAt),
    stationName: station ? station.name : `Esquadra de triagem — ${occ.district}`,
    estimatedDeadline: formatDateTimePt(deadlineDate.toISOString()),
    publicMessage:
      occ.publicSummary ||
      'Registo em acompanhamento pela unidade competente. Dados pessoais e detalhes operacionais estão protegidos.',
  };
}

/** Safe CSV cell escaping with formula-injection neutralization */
export function escapeCsvCell(value: string | number | boolean | null | undefined): string {
  const raw = value === null || value === undefined ? '' : String(value);
  const neutralized = /^[=+\-@\t\r]/.test(raw) ? `'${raw}` : raw;
  return `"${neutralized.replace(/"/g, '""')}"`;
}

export function buildAnonymizedDistrictCsv(
  occurrences: Occurrence[],
  crimeTypes: CrimeType[]
): string {
  const districts = Object.values(MaputoDistrictId);
  const header = ['Distrito Municipal', 'Total Registos', 'BOs Validados', 'Taxa Validacao (%)', 'Principal Categoria'].map(escapeCsvCell).join(',');
  const crimeMap = new Map(crimeTypes.map((c) => [c.id, c.name]));

  const rows = districts.map((d) => {
    const list = occurrences.filter((o) => o.district === d);
    const val = list.filter((o) => Boolean(o.validatedAt)).length;
    const rate = list.length ? ((val / list.length) * 100).toFixed(1) : '0.0';
    const catCount = new Map<string, number>();
    for (const o of list) catCount.set(o.crimeTypeId, (catCount.get(o.crimeTypeId) ?? 0) + 1);
    let topCat = '—';
    let topN = 0;
    for (const [id, n] of catCount.entries()) {
      if (n > topN) {
        topN = n;
        topCat = crimeMap.get(id) ?? id;
      }
    }
    return [d, list.length, val, rate, topCat].map(escapeCsvCell).join(',');
  });

  return [header, ...rows].join('\n');
}
