import React, { useMemo, useState } from 'react';
import {
  FileText,
  FilterX,
  RotateCcw,
  SlidersHorizontal,
  ArrowUpRight,
  ArrowDownRight,
  ShieldAlert,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import {
  MaputoDistrictId,
  OccurrenceStatus,
  SHIFT_LABELS,
  ShiftType,
  STATUS_LABELS,
} from '../../types';
import { DISTRICT_BY_ID } from '../../data/maputoGeo';
import {
  buildCrimeDistribution,
  buildNeighborhoodRanking,
  buildTemporalHeatmap,
  buildTrendSeries,
  computeKpis,
  computePatrolRecommendations,
  filterOccurrences,
  getPeriodDays,
} from '../../utils/intelligence';
import { MaputoVectorMap } from '../Map/MaputoVectorMap';

const DAY_LABELS = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'];

export const IntelligenceView: React.FC = () => {
  const {
    occurrences,
    crimeTypes,
    stations,
    settings,
    filters,
    setFilters,
    resetFilters,
    openCaseDetail,
    openPrintReport,
    setActiveView,
    canAccess,
  } = useApp();

  const [showMobileFilters, setShowMobileFilters] = useState(false);

  const filtered = useMemo(
    () => filterOccurrences(occurrences, filters),
    [occurrences, filters]
  );

  const kpis = useMemo(
    () => computeKpis(occurrences, filtered, filters),
    [occurrences, filtered, filters]
  );

  const heatmap = useMemo(() => buildTemporalHeatmap(filtered), [filtered]);
  const crimeDist = useMemo(
    () => buildCrimeDistribution(filtered, crimeTypes),
    [filtered, crimeTypes]
  );
  const topNeighborhoods = useMemo(
    () => buildNeighborhoodRanking(filtered, 7),
    [filtered]
  );
  const trendSpan = getPeriodDays(filters.period) ?? 90;
  const trend = useMemo(
    () => buildTrendSeries(filtered, 9, Date.now(), trendSpan),
    [filtered, trendSpan]
  );
  const patrolRecs = useMemo(
    () => computePatrolRecommendations(filtered, crimeTypes, settings.patrolWeights, 5),
    [filtered, crimeTypes, settings.patrolWeights]
  );

  const neighborhoodsForDistrict =
    filters.district === 'ALL'
      ? []
      : DISTRICT_BY_ID[filters.district].neighborhoods;

  const hasActiveFilters =
    filters.period !== '90d' ||
    filters.district !== 'ALL' ||
    filters.neighborhood !== 'ALL' ||
    filters.crimeTypeId !== 'ALL' ||
    filters.shift !== 'ALL' ||
    filters.status !== 'ALL';

  const maxTrend = Math.max(1, ...trend.map((p) => Math.max(p.occurrences, p.validated)));

  return (
    <div className="space-y-6">
      {/* Page Title & Primary Action */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold text-slate-900 tracking-tight text-balance">
            Painel de Inteligência Operacional
          </h1>
          <p className="text-sm text-slate-600 mt-0.5 tabular-nums">
            Município de Maputo · {filtered.length} de {occurrences.length} ocorrências no filtro actual
          </p>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => setShowMobileFilters((v) => !v)}
            className="lg:hidden min-h-[42px] inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-300 bg-white text-xs font-semibold text-slate-900"
          >
            <SlidersHorizontal className="h-4 w-4" aria-hidden="true" />
            Filtros
          </button>
          <button
            type="button"
            onClick={() =>
              openPrintReport({
                kind: 'executive',
                title: 'Relatório Executivo — Inteligência Maputo',
              })
            }
            className="min-h-[42px] inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-slate-900 text-white text-xs font-semibold hover:bg-slate-800 whitespace-nowrap"
          >
            <FileText className="h-4 w-4" aria-hidden="true" />
            Relatório Executivo PDF
          </button>
        </div>
      </div>

      {/* Global Dynamic Filter Bar */}
      <section
        aria-label="Filtros globais de inteligência"
        className={`bg-white border border-slate-200 rounded-xl p-3.5 sm:p-4 ${
          showMobileFilters ? 'block' : 'hidden lg:block'
        }`}
      >
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-3">
          <div>
            <label htmlFor="flt-period" className="block text-[11px] font-semibold text-slate-600 mb-1">
              Período
            </label>
            <select
              id="flt-period"
              value={filters.period}
              onChange={(e) => setFilters((f) => ({ ...f, period: e.target.value as typeof f.period }))}
              className="w-full min-h-[38px] border border-slate-300 rounded-md px-2.5 text-xs font-medium bg-white text-slate-900"
            >
              <option value="7d">Últimos 7 dias</option>
              <option value="30d">Últimos 30 dias</option>
              <option value="90d">Últimos 90 dias</option>
              <option value="all">Todos os registos</option>
            </select>
          </div>

          <div>
            <label htmlFor="flt-district" className="block text-[11px] font-semibold text-slate-600 mb-1">
              Distrito Municipal
            </label>
            <select
              id="flt-district"
              value={filters.district}
              onChange={(e) =>
                setFilters((f) => ({
                  ...f,
                  district: e.target.value as MaputoDistrictId | 'ALL',
                  neighborhood: 'ALL',
                }))
              }
              className="w-full min-h-[38px] border border-slate-300 rounded-md px-2.5 text-xs font-medium bg-white text-slate-900"
            >
              <option value="ALL">Todos os 7 distritos</option>
              {Object.values(MaputoDistrictId).map((d) => (
                <option key={d} value={d}>{d}</option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="flt-neigh" className="block text-[11px] font-semibold text-slate-600 mb-1">
              Bairro
            </label>
            <select
              id="flt-neigh"
              disabled={filters.district === 'ALL'}
              value={filters.neighborhood}
              onChange={(e) => setFilters((f) => ({ ...f, neighborhood: e.target.value }))}
              className="w-full min-h-[38px] border border-slate-300 rounded-md px-2.5 text-xs font-medium bg-white text-slate-900 disabled:bg-slate-100 disabled:text-slate-500"
            >
              <option value="ALL">Todos os bairros</option>
              {neighborhoodsForDistrict.map((b) => (
                <option key={b} value={b}>{b}</option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="flt-crime" className="block text-[11px] font-semibold text-slate-600 mb-1">
              Tipologia Criminal
            </label>
            <select
              id="flt-crime"
              value={filters.crimeTypeId}
              onChange={(e) => setFilters((f) => ({ ...f, crimeTypeId: e.target.value }))}
              className="w-full min-h-[38px] border border-slate-300 rounded-md px-2.5 text-xs font-medium bg-white text-slate-900"
            >
              <option value="ALL">Todas as tipologias</option>
              {crimeTypes.map((c) => (
                <option key={c.id} value={c.id}>{c.name}</option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="flt-shift" className="block text-[11px] font-semibold text-slate-600 mb-1">
              Turno
            </label>
            <select
              id="flt-shift"
              value={filters.shift}
              onChange={(e) => setFilters((f) => ({ ...f, shift: e.target.value as ShiftType | 'ALL' }))}
              className="w-full min-h-[38px] border border-slate-300 rounded-md px-2.5 text-xs font-medium bg-white text-slate-900"
            >
              <option value="ALL">Todos os turnos</option>
              {Object.values(ShiftType).map((s) => (
                <option key={s} value={s}>{SHIFT_LABELS[s]}</option>
              ))}
            </select>
          </div>

          <div className="flex items-end gap-2">
            <div className="flex-1">
              <label htmlFor="flt-status" className="block text-[11px] font-semibold text-slate-600 mb-1">
                Estado
              </label>
              <select
                id="flt-status"
                value={filters.status}
                onChange={(e) => setFilters((f) => ({ ...f, status: e.target.value as OccurrenceStatus | 'ALL' }))}
                className="w-full min-h-[38px] border border-slate-300 rounded-md px-2.5 text-xs font-medium bg-white text-slate-900"
              >
                <option value="ALL">Todos</option>
                {Object.values(OccurrenceStatus).map((st) => (
                  <option key={st} value={st}>{STATUS_LABELS[st]}</option>
                ))}
              </select>
            </div>
            {hasActiveFilters && (
              <button
                type="button"
                onClick={resetFilters}
                title="Limpar filtros"
                aria-label="Limpar todos os filtros"
                className="min-h-[38px] min-w-[38px] flex items-center justify-center rounded-md border border-slate-300 text-slate-700 hover:bg-slate-100"
              >
                <RotateCcw className="h-4 w-4" />
              </button>
            )}
          </div>
        </div>
      </section>

      {/* 5 Dynamic KPIs (Flat single-elevation strip) */}
      <section aria-label="Indicadores principais" className="grid grid-cols-2 lg:grid-cols-5 gap-3 sm:gap-4">
        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <p className="text-xs font-medium text-slate-600">Total de Ocorrências</p>
          <p className="text-2xl sm:text-3xl font-bold text-slate-900 font-mono tabular-nums mt-1.5" data-testid="kpi-total">
            {kpis.total}
          </p>
          <p className="text-[11px] text-slate-500 mt-1 tabular-nums">
            {kpis.preOccurrencePendingCount} aguarda(m) validação
          </p>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <p className="text-xs font-medium text-slate-600">Conversão Pré → BO</p>
          <p className="text-2xl sm:text-3xl font-bold text-emerald-700 font-mono tabular-nums mt-1.5" data-testid="kpi-conversion">
            {kpis.conversionRatePct}%
          </p>
          <p className="text-[11px] text-slate-500 mt-1 tabular-nums">
            {kpis.validatedCount} validada(s) em BO
          </p>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <p className="text-xs font-medium text-slate-600">Variação vs. Anterior</p>
          <div className="flex items-center gap-1.5 mt-1.5">
            <p className="text-2xl sm:text-3xl font-bold text-slate-900 font-mono tabular-nums">
              {kpis.variationPct === null ? '—' : `${kpis.variationPct > 0 ? '+' : ''}${kpis.variationPct}%`}
            </p>
            {kpis.variationPct !== null && kpis.variationPct !== 0 && (
              kpis.variationPct > 0 ? (
                <ArrowUpRight className="h-5 w-5 text-amber-700 shrink-0" aria-hidden="true" />
              ) : (
                <ArrowDownRight className="h-5 w-5 text-emerald-700 shrink-0" aria-hidden="true" />
              )
            )}
          </div>
          <p className="text-[11px] text-slate-500 mt-1">
            {kpis.variationPct === null ? 'Base inicial de 90 dias' : `Período anterior (${filters.period})`}
          </p>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <p className="text-xs font-medium text-slate-600">Tempo Médio Validação</p>
          <p className="text-2xl sm:text-3xl font-bold text-blue-700 font-mono tabular-nums mt-1.5">
            {kpis.avgValidationHours}h
          </p>
          <p className="text-[11px] text-slate-500 mt-1">Pré-ocorrência → BO</p>
        </div>

        <div className="col-span-2 lg:col-span-1 bg-white border border-slate-200 rounded-xl p-4">
          <p className="text-xs font-medium text-slate-600">Críticos em Aberto</p>
          <div className="flex items-center gap-2 mt-1.5">
            <p className="text-2xl sm:text-3xl font-bold text-red-700 font-mono tabular-nums" data-testid="kpi-critical">
              {kpis.criticalOpenCount}
            </p>
            {kpis.criticalOpenCount > 0 && (
              <ShieldAlert className="h-5 w-5 text-red-700 shrink-0" aria-hidden="true" />
            )}
          </div>
          <p className="text-[11px] text-slate-500 mt-1">Prioridade crítica activa</p>
        </div>
      </section>

      {filtered.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-xl p-10 text-center space-y-3">
          <FilterX className="h-8 w-8 text-slate-400 mx-auto" aria-hidden="true" />
          <h2 className="text-base font-semibold text-slate-900">Nenhuma ocorrência encontrada neste filtro</h2>
          <p className="text-sm text-slate-600">Alargue o período ou remova filtros de distrito/tipologia para visualizar dados.</p>
          <button
            type="button"
            onClick={resetFilters}
            className="min-h-[40px] px-4 py-2 rounded-lg bg-slate-900 text-white text-xs font-semibold hover:bg-slate-800"
          >
            Repor filtros
          </button>
        </div>
      ) : (
        <>
          {/* Map + Temporal Heatmap Split */}
          <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-stretch">
            <section className="xl:col-span-7 bg-white border border-slate-200 rounded-xl p-4 sm:p-5 flex flex-col">
              <div className="mb-3">
                <h2 className="text-base font-semibold text-slate-900">Mapa Territorial de Maputo</h2>
                <p className="text-xs text-slate-600">
                  Vetores locais (7 distritos, incluindo KaTembe e KaNyaka). Clique num distrito para filtrar.
                </p>
              </div>
              <MaputoVectorMap
                occurrences={filtered}
                stations={stations}
                selectedDistrict={filters.district}
                onSelectDistrict={(d) => setFilters((f) => ({ ...f, district: d, neighborhood: 'ALL' }))}
                onPointClick={(occ) => openCaseDetail(occ.id)}
              />
            </section>

            {/* Right: Top 5 Patrol Recommendations (Transparent Heuristic) */}
            <section className="xl:col-span-5 bg-white border border-slate-200 rounded-xl p-4 sm:p-5 flex flex-col">
              <div className="flex items-start justify-between gap-2 mb-3">
                <div>
                  <h2 className="text-base font-semibold text-slate-900">Assistente de Patrulhas</h2>
                  <p className="text-xs text-slate-600">
                    Heurística descritiva transparente (sem modelos preditivos opacos).
                  </p>
                </div>
                {canAccess('settings') && (
                  <button
                    type="button"
                    onClick={() => setActiveView('settings')}
                    className="text-xs font-semibold text-blue-700 hover:underline whitespace-nowrap shrink-0"
                  >
                    Ajustar pesos
                  </button>
                )}
              </div>

              <div className="text-[11px] font-mono bg-slate-50 border border-slate-200 rounded-md px-2.5 py-2 text-slate-700 mb-3">
                Score = (Freq × {settings.patrolWeights.frequencyWeight}) + (Grav × {settings.patrolWeights.severityWeight}) + (Horas × {settings.patrolWeights.coverageGapWeight})
              </div>

              <div className="divide-y divide-slate-200 flex-1">
                {patrolRecs.map((rec) => (
                  <div key={`${rec.district}-${rec.neighborhood}`} className="py-3 first:pt-1 last:pb-0 space-y-1">
                    <div className="flex items-baseline justify-between gap-2">
                      <button
                        type="button"
                        onClick={() =>
                          setFilters((f) => ({
                            ...f,
                            district: rec.district,
                            neighborhood: rec.neighborhood,
                          }))
                        }
                        className="text-sm font-semibold text-slate-900 hover:text-blue-700 text-left"
                      >
                        {rec.rank}. {rec.neighborhood}
                      </button>
                      <span className="font-mono text-xs font-bold text-slate-900 tabular-nums shrink-0">
                        Índice {rec.score}
                      </span>
                    </div>
                    <p className="text-[11px] text-slate-600 tabular-nums">
                      {rec.district} · {rec.timeWindow} · {rec.suggestedOfficers} agentes sugeridos
                    </p>
                    <p className="text-xs text-slate-600 leading-snug">{rec.rationale}</p>
                  </div>
                ))}
              </div>
            </section>
          </div>

          {/* Temporal Heatmap (Day × Hour) */}
          <section className="bg-white border border-slate-200 rounded-xl p-4 sm:p-5 space-y-3">
            <div>
              <h2 className="text-base font-semibold text-slate-900">Mapa de Calor Temporal (Dia da Semana × Hora)</h2>
              <p className="text-xs text-slate-600">
                Identificação descritiva de janelas horárias de maior registo no período seleccionado.
              </p>
            </div>
            <div className="overflow-x-auto pb-1">
              <div className="min-w-[620px]">
                <div className="grid grid-cols-[44px_repeat(24,minmax(0,1fr))] gap-1 mb-1">
                  <span />
                  {Array.from({ length: 24 }, (_, h) => (
                    <span key={h} className="text-[10px] font-mono text-slate-500 text-center tabular-nums">
                      {h % 3 === 0 ? `${String(h).padStart(2, '0')}` : ''}
                    </span>
                  ))}
                </div>
                {heatmap.matrix.map((row, dow) => (
                  <div key={dow} className="grid grid-cols-[44px_repeat(24,minmax(0,1fr))] gap-1 mb-1">
                    <span className="text-[11px] font-semibold text-slate-600 flex items-center">{DAY_LABELS[dow]}</span>
                    {row.map((val, hr) => {
                      const ratio = heatmap.maxCell > 0 ? val / heatmap.maxCell : 0;
                      const bg =
                        val === 0
                          ? '#F1F5F9'
                          : ratio < 0.34
                          ? '#BFDBFE'
                          : ratio < 0.67
                          ? '#3B82F6'
                          : '#0F172A';
                      const fg = ratio >= 0.34 ? '#FFFFFF' : '#334155';
                      return (
                        <div
                          key={hr}
                          title={`${DAY_LABELS[dow]} ${String(hr).padStart(2, '0')}h–${String((hr + 1) % 24).padStart(2, '0')}h: ${val} ocorrência(s)`}
                          style={{ backgroundColor: bg, color: fg }}
                          className="h-6 rounded-[3px] flex items-center justify-center text-[10px] font-mono tabular-nums"
                        >
                          {val > 0 ? val : ''}
                        </div>
                      );
                    })}
                  </div>
                ))}
              </div>
            </div>
          </section>

          {/* Bottom Analytics Trio: Trend + Crime Distribution + Neighborhood Ranking */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
            {/* Trend Chart (Local SVG) */}
            <section className="bg-white border border-slate-200 rounded-xl p-4 sm:p-5 space-y-3">
              <div>
                <h2 className="text-sm font-semibold text-slate-900">Evolução: Ocorrências vs. Validações</h2>
                <p className="text-xs text-slate-600">Registos totais (azul-noite) e BOs validados (verde).</p>
              </div>
              <svg viewBox="0 0 360 175" className="w-full h-44 block" role="img" aria-label="Gráfico de barras de tendência temporal">
                {[0, 0.5, 1].map((t) => {
                  const y = 142 - t * 116;
                  return (
                    <g key={t}>
                      <line x1="28" x2="352" y1={y} y2={y} stroke="#E2E8F0" strokeWidth="1" />
                      <text x="22" y={y + 3} textAnchor="end" fontSize="9" fill="#64748B">
                        {Math.round(maxTrend * t)}
                      </text>
                    </g>
                  );
                })}
                {trend.map((pt, i) => {
                  const x = 36 + i * 35;
                  const hOcc = (pt.occurrences / maxTrend) * 116;
                  const hVal = (pt.validated / maxTrend) * 116;
                  return (
                    <g key={pt.key}>
                      <rect x={x} y={142 - hOcc} width="11" height={Math.max(1, hOcc)} rx="2" fill="#0F172A">
                        <title>{`${pt.label}: ${pt.occurrences} ocorrências`}</title>
                      </rect>
                      <rect x={x + 13} y={142 - hVal} width="11" height={Math.max(1, hVal)} rx="2" fill="#15803D">
                        <title>{`${pt.label}: ${pt.validated} validadas`}</title>
                      </rect>
                      <text x={x + 12} y="160" textAnchor="middle" fontSize="8.5" fill="#475569">
                        {i % 2 === 0 ? pt.label : ''}
                      </text>
                    </g>
                  );
                })}
              </svg>
            </section>

            {/* Crime Type Distribution */}
            <section className="bg-white border border-slate-200 rounded-xl p-4 sm:p-5 space-y-3">
              <div>
                <h2 className="text-sm font-semibold text-slate-900">Distribuição por Tipologia</h2>
                <p className="text-xs text-slate-600">Clique numa categoria para filtrar o painel.</p>
              </div>
              <div className="space-y-2.5">
                {crimeDist.slice(0, 6).map((item) => (
                  <button
                    key={item.crimeTypeId}
                    type="button"
                    onClick={() =>
                      setFilters((f) => ({
                        ...f,
                        crimeTypeId: f.crimeTypeId === item.crimeTypeId ? 'ALL' : item.crimeTypeId,
                      }))
                    }
                    className="w-full text-left group"
                  >
                    <div className="flex items-baseline justify-between gap-2 text-xs mb-1">
                      <span className="font-medium text-slate-800 group-hover:text-blue-700 truncate">
                        {item.name}
                      </span>
                      <span className="font-mono tabular-nums text-slate-600 shrink-0">
                        {item.count} ({item.pct}%)
                      </span>
                    </div>
                    <div className="h-2 w-full bg-slate-100 rounded-full overflow-hidden">
                      <div
                        className="h-full rounded-full transition-all duration-200"
                        style={{ width: `${Math.max(4, item.pct)}%`, backgroundColor: item.color }}
                      />
                    </div>
                  </button>
                ))}
              </div>
            </section>

            {/* Neighborhood Ranking */}
            <section className="bg-white border border-slate-200 rounded-xl p-4 sm:p-5 space-y-3">
              <div>
                <h2 className="text-sm font-semibold text-slate-900">Bairros com Maior Incidência</h2>
                <p className="text-xs text-slate-600">Clique num bairro para isolar o setor.</p>
              </div>
              <div className="divide-y divide-slate-100">
                {topNeighborhoods.map((n, idx) => (
                  <button
                    key={`${n.district}-${n.neighborhood}`}
                    type="button"
                    onClick={() =>
                      setFilters((f) => ({
                        ...f,
                        district: n.district,
                        neighborhood: n.neighborhood,
                      }))
                    }
                    className="w-full py-2 flex items-center justify-between gap-2 text-left hover:bg-slate-50 px-1 -mx-1 rounded"
                  >
                    <div className="min-w-0">
                      <p className="text-xs font-semibold text-slate-900 truncate">
                        {idx + 1}. {n.neighborhood}
                      </p>
                      <p className="text-[11px] text-slate-500">{n.district}</p>
                    </div>
                    <div className="text-right tabular-nums shrink-0">
                      <p className="text-xs font-mono font-bold text-slate-900">{n.count}</p>
                      <p className="text-[10px] text-red-700">{n.criticalCount} alta/crít.</p>
                    </div>
                  </button>
                ))}
              </div>
            </section>
          </div>
        </>
      )}
    </div>
  );
};
