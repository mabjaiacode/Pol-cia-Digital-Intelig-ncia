import React from 'react';
import { Printer, X } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import {
  MaputoDistrictId,
  PRIORITY_LABELS,
  SHIFT_LABELS,
  STATUS_LABELS,
} from '../../types';
import { formatDateTimePt, maskDocumentNumber } from '../../utils/formatters';
import {
  buildCrimeDistribution,
  buildNeighborhoodRanking,
  computeKpis,
  computePatrolRecommendations,
  filterOccurrences,
} from '../../utils/intelligence';
import { QrCodeSvg } from './QrCodeSvg';

export const PrintReportModal: React.FC = () => {
  const {
    printReport,
    closePrintReport,
    crimeTypes,
    stations,
    settings,
    occurrences,
    filters,
    diligences,
    auditLogs,
  } = useApp();

  if (!printReport) return null;

  const filtered = filterOccurrences(occurrences, filters);
  const kpis = computeKpis(occurrences, filtered, filters);
  const topCrimes = buildCrimeDistribution(filtered, crimeTypes).slice(0, 6);
  const topNeighborhoods = buildNeighborhoodRanking(filtered, 6);
  const patrolRecs = computePatrolRecommendations(filtered, crimeTypes, settings.patrolWeights, 5);

  const occ = printReport.occurrence;
  const occCrime = occ ? crimeTypes.find((c) => c.id === occ.crimeTypeId) : undefined;
  const occStation = occ ? stations.find((s) => s.id === occ.assignedStationId) : undefined;
  const occDiligences = occ ? diligences.filter((d) => d.occurrenceId === occ.id) : [];

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-900/60 flex items-start justify-center p-2 sm:p-6 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-label="Pré-visualização de impressão A4"
    >
      <div className="bg-white border border-slate-300 rounded-xl shadow-2xl w-full max-w-4xl overflow-hidden my-auto">
        <div className="no-print flex items-center justify-between gap-4 px-5 py-3.5 bg-slate-50 border-b border-slate-200">
          <div>
            <h2 className="text-sm font-semibold text-slate-900">{printReport.title}</h2>
            <p className="text-xs text-slate-600">Formato A4 institucional — use “Guardar como PDF” na janela de impressão.</p>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => window.print()}
              className="min-h-[40px] inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-slate-900 text-white text-xs font-semibold hover:bg-slate-800 whitespace-nowrap"
            >
              <Printer className="h-4 w-4" aria-hidden="true" />
              Exportar PDF / Imprimir
            </button>
            <button
              type="button"
              onClick={closePrintReport}
              aria-label="Fechar pré-visualização A4"
              className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-lg text-slate-600 hover:bg-slate-200"
            >
              <X className="h-5 w-5" />
            </button>
          </div>
        </div>

        <div className="print-document relative p-6 sm:p-10 bg-white text-slate-900 text-sm space-y-6">
          <div className="print-watermark print-only">PoC — DADOS FICTÍCIOS</div>

          {/* Institutional Header */}
          <div className="flex items-start justify-between gap-4 border-b-2 border-slate-900 pb-4">
            <div>
              <p className="text-xs font-semibold text-slate-600 tracking-wide">República de Moçambique · Município de Maputo</p>
              <h1 className="text-xl font-bold text-slate-900 mt-1">{settings.institutionName}</h1>
              <p className="text-xs text-slate-600">{settings.subUnitName}</p>
            </div>
            <div className="text-right text-xs text-slate-600 tabular-nums shrink-0">
              <p className="font-semibold text-slate-900">{printReport.title}</p>
              <p>Emitido em: {formatDateTimePt(new Date().toISOString())}</p>
              <p>Documento: PoC / Dados Fictícios</p>
            </div>
          </div>

          {printReport.kind === 'occurrence' && occ && (
            <>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 border-b border-slate-200 pb-4">
                <div className="sm:col-span-2 space-y-1.5">
                  <p className="text-xs font-semibold text-slate-500">Identificação do Processo</p>
                  <p className="font-mono text-lg font-bold tabular-nums">
                    {occ.boNumber ? `${occ.boNumber} (${occ.protocol})` : occ.protocol}
                  </p>
                  <p className="text-xs text-slate-700">
                    Estado: <span className="font-semibold">{STATUS_LABELS[occ.status]}</span>
                    {' · '}Prioridade: <span className="font-semibold">{PRIORITY_LABELS[occ.priority]}</span>
                    {' · '}Código de verificação: <span className="font-mono font-semibold">{occ.verificationCode}</span>
                  </p>
                </div>
                <div className="flex sm:justify-end">
                  <QrCodeSvg value={`PDI-MPZ|${occ.boNumber || occ.protocol}|${occ.verificationCode}`} size={96} />
                </div>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-3 gap-4 text-xs">
                <div><p className="text-slate-500">Categoria</p><p className="font-semibold mt-0.5">{occCrime?.name ?? occ.crimeTypeId}</p></div>
                <div><p className="text-slate-500">Distrito Municipal</p><p className="font-semibold mt-0.5">{occ.district}</p></div>
                <div><p className="text-slate-500">Bairro</p><p className="font-semibold mt-0.5">{occ.neighborhood}</p></div>
                <div><p className="text-slate-500">Ponto de referência</p><p className="font-semibold mt-0.5">{occ.referencePoint}</p></div>
                <div><p className="text-slate-500">Data/Hora do facto</p><p className="font-semibold mt-0.5 tabular-nums">{formatDateTimePt(occ.occurredAt)}</p></div>
                <div><p className="text-slate-500">Turno</p><p className="font-semibold mt-0.5">{SHIFT_LABELS[occ.shift]}</p></div>
                <div><p className="text-slate-500">Esquadra responsável</p><p className="font-semibold mt-0.5">{occStation?.name ?? 'A atribuir'}</p></div>
                <div><p className="text-slate-500">Declarante</p><p className="font-semibold mt-0.5">{occ.isAnonymous ? 'Anonimato parcial' : occ.reporterName}</p></div>
                <div><p className="text-slate-500">Documento conferido</p><p className="font-semibold mt-0.5 font-mono">{occ.reporterDocType ? `${occ.reporterDocType} ${maskDocumentNumber(occ.reporterDocNumber)}` : 'Pendente'}</p></div>
              </div>

              <div>
                <h3 className="text-xs font-semibold text-slate-500 mb-1.5">Relato dos Factos</h3>
                <p className="text-sm text-slate-800 leading-relaxed border border-slate-200 rounded-md p-3 bg-slate-50">
                  {occ.description}
                </p>
              </div>

              {occDiligences.length > 0 && (
                <div>
                  <h3 className="text-xs font-semibold text-slate-500 mb-2">Histórico de Diligências</h3>
                  <table className="w-full text-xs border-collapse border border-slate-200">
                    <thead>
                      <tr className="bg-slate-100 text-left">
                        <th className="p-2 border border-slate-200">Data/Hora</th>
                        <th className="p-2 border border-slate-200">Registo</th>
                        <th className="p-2 border border-slate-200">Autor</th>
                      </tr>
                    </thead>
                    <tbody>
                      {occDiligences.map((d) => (
                        <tr key={d.id}>
                          <td className="p-2 border border-slate-200 tabular-nums whitespace-nowrap">{formatDateTimePt(d.createdAt)}</td>
                          <td className="p-2 border border-slate-200"><span className="font-semibold">{d.title}</span> — {d.details}</td>
                          <td className="p-2 border border-slate-200">{d.authorName}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}

              <div className="grid grid-cols-2 gap-8 pt-6">
                <div className="border-t border-slate-400 pt-2 text-center text-xs">
                  {occ.declarantSignatureDataUrl && (
                    <img src={occ.declarantSignatureDataUrl} alt="Assinatura do declarante" className="h-14 mx-auto -mt-16 mb-2" />
                  )}
                  <p className="font-semibold">Assinatura do Declarante</p>
                </div>
                <div className="border-t border-slate-400 pt-2 text-center text-xs">
                  {occ.officerSignatureDataUrl && (
                    <img src={occ.officerSignatureDataUrl} alt="Assinatura do agente" className="h-14 mx-auto -mt-16 mb-2" />
                  )}
                  <p className="font-semibold">{occ.assignedOfficerName || 'Agente Responsável'}</p>
                </div>
              </div>
            </>
          )}

          {printReport.kind === 'executive' && (
            <>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs border-b border-slate-200 pb-4 tabular-nums">
                <div className="border border-slate-200 p-3 rounded"><p className="text-slate-500">Total Registos</p><p className="text-xl font-bold mt-1">{kpis.total}</p></div>
                <div className="border border-slate-200 p-3 rounded"><p className="text-slate-500">Taxa de Conversão BO</p><p className="text-xl font-bold mt-1">{kpis.conversionRatePct}%</p></div>
                <div className="border border-slate-200 p-3 rounded"><p className="text-slate-500">Tempo Médio Validação</p><p className="text-xl font-bold mt-1">{kpis.avgValidationHours}h</p></div>
                <div className="border border-slate-200 p-3 rounded"><p className="text-slate-500">Críticos em Aberto</p><p className="text-xl font-bold mt-1">{kpis.criticalOpenCount}</p></div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-6 text-xs">
                <div>
                  <h3 className="font-semibold text-slate-900 mb-2">Principais Tipologias Criminais</h3>
                  <table className="w-full border-collapse border border-slate-200">
                    <thead><tr className="bg-slate-100 text-left"><th className="p-2 border border-slate-200">Tipologia</th><th className="p-2 border border-slate-200 text-right">Qtd</th><th className="p-2 border border-slate-200 text-right">%</th></tr></thead>
                    <tbody>
                      {topCrimes.map((c) => (
                        <tr key={c.crimeTypeId}>
                          <td className="p-2 border border-slate-200">{c.name}</td>
                          <td className="p-2 border border-slate-200 text-right tabular-nums">{c.count}</td>
                          <td className="p-2 border border-slate-200 text-right tabular-nums">{c.pct}%</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                <div>
                  <h3 className="font-semibold text-slate-900 mb-2">Bairros com Maior Incidência</h3>
                  <table className="w-full border-collapse border border-slate-200">
                    <thead><tr className="bg-slate-100 text-left"><th className="p-2 border border-slate-200">Bairro</th><th className="p-2 border border-slate-200">Distrito</th><th className="p-2 border border-slate-200 text-right">Qtd</th></tr></thead>
                    <tbody>
                      {topNeighborhoods.map((n) => (
                        <tr key={`${n.district}-${n.neighborhood}`}>
                          <td className="p-2 border border-slate-200">{n.neighborhood}</td>
                          <td className="p-2 border border-slate-200">{n.district}</td>
                          <td className="p-2 border border-slate-200 text-right tabular-nums">{n.count}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>

              <div className="text-xs">
                <h3 className="font-semibold text-slate-900 mb-2">Sugestões de Patrulha (Heurística Descritiva Transparente)</h3>
                <table className="w-full border-collapse border border-slate-200">
                  <thead><tr className="bg-slate-100 text-left"><th className="p-2 border border-slate-200">#</th><th className="p-2 border border-slate-200">Setor</th><th className="p-2 border border-slate-200">Janela</th><th className="p-2 border border-slate-200 text-right">Índice</th><th className="p-2 border border-slate-200 text-right">Efetivo</th></tr></thead>
                  <tbody>
                    {patrolRecs.map((r) => (
                      <tr key={`${r.district}-${r.neighborhood}`}>
                        <td className="p-2 border border-slate-200 tabular-nums">{r.rank}</td>
                        <td className="p-2 border border-slate-200">{r.neighborhood} ({r.district})</td>
                        <td className="p-2 border border-slate-200 tabular-nums">{r.timeWindow}</td>
                        <td className="p-2 border border-slate-200 text-right tabular-nums">{r.score}</td>
                        <td className="p-2 border border-slate-200 text-right tabular-nums">{r.suggestedOfficers} agentes</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </>
          )}

          {printReport.kind === 'civic' && (
            <div className="text-xs space-y-3">
              <p className="text-slate-700">Dados agregados e totalmente anonimizados por distrito municipal (sem nomes, moradas ou contactos).</p>
              <table className="w-full border-collapse border border-slate-200">
                <thead>
                  <tr className="bg-slate-100 text-left">
                    <th className="p-2 border border-slate-200">Distrito Municipal</th>
                    <th className="p-2 border border-slate-200 text-right">Total Registos</th>
                    <th className="p-2 border border-slate-200 text-right">BOs Validados</th>
                    <th className="p-2 border border-slate-200 text-right">Taxa Validação</th>
                  </tr>
                </thead>
                <tbody>
                  {Object.values(MaputoDistrictId).map((d) => {
                    const list = occurrences.filter((o) => o.district === d);
                    const val = list.filter((o) => Boolean(o.validatedAt)).length;
                    const rate = list.length ? ((val / list.length) * 100).toFixed(1) : '0.0';
                    return (
                      <tr key={d}>
                        <td className="p-2 border border-slate-200 font-medium">{d}</td>
                        <td className="p-2 border border-slate-200 text-right tabular-nums">{list.length}</td>
                        <td className="p-2 border border-slate-200 text-right tabular-nums">{val}</td>
                        <td className="p-2 border border-slate-200 text-right tabular-nums">{rate}%</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}

          {/* Audit footer */}
          <div className="border-t border-slate-300 pt-3 text-[11px] text-slate-600 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-1">
            <span>{settings.footerNotice}</span>
            <span className="font-mono tabular-nums shrink-0">
              Registos na trilha: {auditLogs.length}
            </span>
          </div>
        </div>
      </div>
    </div>
  );
};
