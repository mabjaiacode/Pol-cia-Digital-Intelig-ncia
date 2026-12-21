import React, { useMemo } from 'react';
import { Download, Printer, ShieldCheck } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { MaputoDistrictId } from '../../types';
import { buildAnonymizedDistrictCsv } from '../../utils/intelligence';
import { downloadTextFile } from '../../utils/formatters';
import { verifyAuditChain } from '../../utils/auditChain';

export const CivicView: React.FC = () => {
  const { occurrences, crimeTypes, auditLogs, openPrintReport, notify } = useApp();

  const chainCheck = useMemo(() => verifyAuditChain(auditLogs), [auditLogs]);

  const districtStats = useMemo(() => {
    const crimeMap = new Map(crimeTypes.map((c) => [c.id, c.name]));
    return Object.values(MaputoDistrictId).map((d) => {
      const list = occurrences.filter((o) => o.district === d);
      const validated = list.filter((o) => Boolean(o.validatedAt)).length;
      const nightCount = list.filter((o) => o.shift === 'NIGHT').length;
      const catCounts = new Map<string, number>();
      for (const o of list) catCounts.set(o.crimeTypeId, (catCounts.get(o.crimeTypeId) ?? 0) + 1);
      let topCategory = '—';
      let max = 0;
      for (const [id, n] of catCounts.entries()) {
        if (n > max) {
          max = n;
          topCategory = crimeMap.get(id) ?? id;
        }
      }
      return {
        district: d,
        total: list.length,
        validated,
        validationRate: list.length ? Math.round((validated / list.length) * 1000) / 10 : 0,
        nightRatio: list.length ? Math.round((nightCount / list.length) * 100) : 0,
        topCategory,
        urbanFocus:
          nightCount / (list.length || 1) >= 0.38
            ? 'Reforço de iluminação pública e presença nocturna'
            : 'Prevenção comunitária e mobilidade segura em paragens',
      };
    });
  }, [occurrences, crimeTypes]);

  const maxTotal = Math.max(1, ...districtStats.map((d) => d.total));

  const handleExportCsv = () => {
    const csv = buildAnonymizedDistrictCsv(occurrences, crimeTypes);
    downloadTextFile('maputo-estatisticas-anonimizadas.csv', csv, 'text/csv;charset=utf-8');
    notify('CSV anonimizado exportado', 'Sem dados pessoais ou coordenadas exatas.', 'success');
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold text-slate-900 tracking-tight">
            Visão Institucional &amp; Sociedade Civil
          </h1>
          <p className="text-sm text-slate-600 mt-0.5">
            Indicadores agregados e totalmente anonimizados por distrito municipal de Maputo.
          </p>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={handleExportCsv}
            className="min-h-[40px] inline-flex items-center gap-2 px-3.5 py-2 rounded-lg border border-slate-300 bg-white text-xs font-semibold text-slate-900 hover:bg-slate-50 whitespace-nowrap"
          >
            <Download className="h-4 w-4" aria-hidden="true" />
            Exportar CSV
          </button>
          <button
            type="button"
            onClick={() =>
              openPrintReport({
                kind: 'civic',
                title: 'Relatório Público Anonimizado — Maputo',
              })
            }
            className="min-h-[40px] inline-flex items-center gap-2 px-3.5 py-2 rounded-lg bg-slate-900 text-white text-xs font-semibold hover:bg-slate-800 whitespace-nowrap"
          >
            <Printer className="h-4 w-4" aria-hidden="true" />
            Exportar PDF
          </button>
        </div>
      </div>

      {/* Audit Integrity Summary */}
      <div className="bg-white border border-slate-200 rounded-xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-start gap-3">
          <ShieldCheck className={`h-5 w-5 shrink-0 mt-0.5 ${chainCheck.valid ? 'text-emerald-700' : 'text-red-700'}`} aria-hidden="true" />
          <div>
            <p className="text-sm font-semibold text-slate-900">
              {chainCheck.valid
                ? 'Trilha de auditoria agregada íntegra (SHA-256 encadeado)'
                : 'Atenção: divergência detectada na trilha de auditoria'}
            </p>
            <p className="text-xs text-slate-600 tabular-nums">
              {chainCheck.totalEntries} evento(s) registados localmente · Zero nomes de denunciantes, contactos ou suspeitos expostos nesta vista.
            </p>
          </div>
        </div>
      </div>

      {/* District Volume Bars */}
      <section className="bg-white border border-slate-200 rounded-xl p-4 sm:p-5 space-y-4">
        <h2 className="text-base font-semibold text-slate-900">Volume de Registos por Distrito Municipal</h2>
        <div className="space-y-3">
          {districtStats
            .slice()
            .sort((a, b) => b.total - a.total)
            .map((d) => (
              <div key={d.district} className="space-y-1">
                <div className="flex items-baseline justify-between text-xs gap-2">
                  <span className="font-semibold text-slate-900">{d.district}</span>
                  <span className="font-mono tabular-nums text-slate-600">
                    {d.total} registos · {d.validationRate}% validados · {d.nightRatio}% nocturno
                  </span>
                </div>
                <div className="h-2.5 w-full bg-slate-100 rounded-full overflow-hidden">
                  <div
                    className="h-full bg-slate-900 rounded-full"
                    style={{ width: `${Math.max(4, (d.total / maxTotal) * 100)}%` }}
                  />
                </div>
              </div>
            ))}
        </div>
      </section>

      {/* Prevention & Urbanism Table */}
      <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="px-4 sm:px-5 py-3.5 border-b border-slate-200">
          <h2 className="text-base font-semibold text-slate-900">Áreas Prioritárias para Iluminação e Urbanismo Preventivo</h2>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-xs text-left">
            <thead className="bg-slate-50 border-b border-slate-200 text-slate-600 font-semibold">
              <tr>
                <th className="px-4 py-2.5">Distrito Municipal</th>
                <th className="px-4 py-2.5 text-right">Registos</th>
                <th className="px-4 py-2.5">Principal Tipologia</th>
                <th className="px-4 py-2.5 text-right">Incidência Nocturna</th>
                <th className="px-4 py-2.5">Prioridade Preventiva</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {districtStats.map((d) => (
                <tr key={d.district} className="hover:bg-slate-50">
                  <td className="px-4 py-3 font-semibold text-slate-900 whitespace-nowrap">{d.district}</td>
                  <td className="px-4 py-3 text-right font-mono tabular-nums">{d.total}</td>
                  <td className="px-4 py-3 text-slate-700">{d.topCategory}</td>
                  <td className="px-4 py-3 text-right font-mono tabular-nums">{d.nightRatio}%</td>
                  <td className="px-4 py-3 text-slate-700">{d.urbanFocus}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
};
