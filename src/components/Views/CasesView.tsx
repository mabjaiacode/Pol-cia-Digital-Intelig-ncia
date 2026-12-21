import React, { useMemo, useState } from 'react';
import {
  List,
  Columns3,
  Search,
  X,
  Printer,
  Bluetooth,
  Plus,
  Trash2,
  ShieldCheck,
  ShieldAlert,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import {
  DiligenceEntry,
  MaputoDistrictId,
  OccurrenceStatus,
  OperationalEntity,
  PRIORITY_LABELS,
  PriorityLevel,
  SHIFT_LABELS,
  STATUS_LABELS,
} from '../../types';
import { filterOccurrences } from '../../utils/intelligence';
import { verifyAuditChain } from '../../utils/auditChain';
import { formatBytes, formatDateTimePt, hoursElapsed, maskDocumentNumber } from '../../utils/formatters';

const STATUS_COLUMNS: OccurrenceStatus[] = [
  OccurrenceStatus.PRE_OCCURRENCE,
  OccurrenceStatus.BO_OPEN,
  OccurrenceStatus.UNDER_INVESTIGATION,
  OccurrenceStatus.FORWARDED,
  OccurrenceStatus.ARCHIVED,
];

function statusTextColor(st: OccurrenceStatus): string {
  switch (st) {
    case OccurrenceStatus.PRE_OCCURRENCE: return 'text-amber-800';
    case OccurrenceStatus.BO_OPEN: return 'text-emerald-700';
    case OccurrenceStatus.UNDER_INVESTIGATION: return 'text-blue-700';
    case OccurrenceStatus.FORWARDED: return 'text-emerald-800';
    default: return 'text-slate-600';
  }
}

function priorityTextColor(p: PriorityLevel): string {
  switch (p) {
    case PriorityLevel.CRITICAL: return 'text-red-700 font-bold';
    case PriorityLevel.HIGH: return 'text-amber-800 font-semibold';
    case PriorityLevel.MEDIUM: return 'text-blue-700 font-medium';
    default: return 'text-slate-600';
  }
}

export const CasesView: React.FC = () => {
  const {
    occurrences,
    diligences,
    attachments,
    entities,
    auditLogs,
    crimeTypes,
    stations,
    selectedCaseId,
    setSelectedCaseId,
    updateOccurrenceStatus,
    addDiligence,
    addOperationalEntity,
    deleteOperationalEntity,
    openThermalModal,
    openPrintReport,
  } = useApp();

  const [viewMode, setViewMode] = useState<'table' | 'board'>('table');
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<OccurrenceStatus | 'ALL'>('ALL');
  const [priorityFilter, setPriorityFilter] = useState<PriorityLevel | 'ALL'>('ALL');
  const [districtFilter, setDistrictFilter] = useState<MaputoDistrictId | 'ALL'>('ALL');
  const [periodFilter, setPeriodFilter] = useState<'7d' | '30d' | '90d' | 'all'>('all');
  const [crimeFilter, setCrimeFilter] = useState<string>('ALL');

  const [detailTab, setDetailTab] = useState<'summary' | 'timeline' | 'entities' | 'audit'>('summary');

  // Add diligence form
  const [dilKind, setDilKind] = useState<DiligenceEntry['kind']>('NOTE');
  const [dilTitle, setDilTitle] = useState('');
  const [dilDetails, setDilDetails] = useState('');
  const [dilPublic, setDilPublic] = useState(false);

  // Add entity form
  const [entType, setEntType] = useState<OperationalEntity['type']>('SUSPECT');
  const [entLabel, setEntLabel] = useState('');
  const [entIdent, setEntIdent] = useState('');
  const [entDesc, setEntDesc] = useState('');

  const crimeMap = useMemo(() => new Map(crimeTypes.map((c) => [c.id, c])), [crimeTypes]);
  const stationMap = useMemo(() => new Map(stations.map((s) => [s.id, s])), [stations]);

  const filtered = useMemo(
    () =>
      filterOccurrences(occurrences, {
        period: periodFilter,
        district: districtFilter,
        neighborhood: 'ALL',
        crimeTypeId: crimeFilter,
        shift: 'ALL',
        status: statusFilter,
        priority: priorityFilter,
        search,
      }),
    [occurrences, periodFilter, districtFilter, crimeFilter, statusFilter, priorityFilter, search]
  );

  const selectedCase = useMemo(
    () => occurrences.find((o) => o.id === selectedCaseId) ?? null,
    [occurrences, selectedCaseId]
  );

  const caseDiligences = useMemo(
    () => (selectedCase ? diligences.filter((d) => d.occurrenceId === selectedCase.id) : []),
    [diligences, selectedCase]
  );
  const caseAttachments = useMemo(
    () => (selectedCase ? attachments.filter((a) => a.occurrenceId === selectedCase.id) : []),
    [attachments, selectedCase]
  );
  const caseEntities = useMemo(
    () => (selectedCase ? entities.filter((e) => e.occurrenceId === selectedCase.id) : []),
    [entities, selectedCase]
  );
  const caseAudit = useMemo(
    () =>
      selectedCase
        ? auditLogs.filter((a) => a.occurrenceId === selectedCase.id).sort((a, b) => b.sequence - a.sequence)
        : [],
    [auditLogs, selectedCase]
  );
  const chainVerification = useMemo(() => verifyAuditChain(auditLogs), [auditLogs]);

  const handleAddDiligence = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedCase || !dilTitle.trim()) return;
    await addDiligence(selectedCase.id, dilKind, dilTitle.trim(), dilDetails.trim() || 'Registo operacional.', dilPublic);
    setDilTitle('');
    setDilDetails('');
    setDilPublic(false);
  };

  const handleAddEntity = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedCase || !entLabel.trim()) return;
    await addOperationalEntity({
      occurrenceId: selectedCase.id,
      type: entType,
      label: entLabel.trim(),
      identifier: entIdent.trim() || 'N/D',
      description: entDesc.trim() || 'Vínculo fictício registado para demonstração.',
      status: 'Em verificação',
    });
    setEntLabel('');
    setEntIdent('');
    setEntDesc('');
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold text-slate-900 tracking-tight">
            Gestão de Ocorrências &amp; Investigação
          </h1>
          <p className="text-sm text-slate-600 mt-0.5 tabular-nums">
            {filtered.length} registo(s) visível(eis) · Clique numa ocorrência para abrir o processo completo.
          </p>
        </div>

        <div className="inline-flex items-center gap-1 p-1 bg-slate-200/70 rounded-lg self-start sm:self-auto">
          <button
            type="button"
            onClick={() => setViewMode('table')}
            className={`min-h-[36px] inline-flex items-center gap-1.5 px-3 rounded-md text-xs font-semibold transition-colors whitespace-nowrap ${
              viewMode === 'table' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <List className="h-3.5 w-3.5" aria-hidden="true" />
            Tabela
          </button>
          <button
            type="button"
            onClick={() => setViewMode('board')}
            className={`min-h-[36px] inline-flex items-center gap-1.5 px-3 rounded-md text-xs font-semibold transition-colors whitespace-nowrap ${
              viewMode === 'board' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <Columns3 className="h-3.5 w-3.5" aria-hidden="true" />
            Quadro
          </button>
        </div>
      </div>

      {/* Filters */}
      <div className="bg-white border border-slate-200 rounded-xl p-3.5 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-7 gap-2.5">
        <div className="relative lg:col-span-2">
          <Search className="h-4 w-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" aria-hidden="true" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Protocolo, BO, bairro ou texto..."
            aria-label="Pesquisar ocorrências"
            className="w-full min-h-[38px] pl-9 pr-3 border border-slate-300 rounded-md text-xs"
          />
        </div>
        <select
          aria-label="Filtrar por estado"
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value as OccurrenceStatus | 'ALL')}
          className="min-h-[38px] border border-slate-300 rounded-md px-2 text-xs bg-white"
        >
          <option value="ALL">Todos estados</option>
          {STATUS_COLUMNS.map((s) => (
            <option key={s} value={s}>{STATUS_LABELS[s]}</option>
          ))}
        </select>
        <select
          aria-label="Filtrar por prioridade"
          value={priorityFilter}
          onChange={(e) => setPriorityFilter(e.target.value as PriorityLevel | 'ALL')}
          className="min-h-[38px] border border-slate-300 rounded-md px-2 text-xs bg-white"
        >
          <option value="ALL">Prioridades</option>
          {Object.values(PriorityLevel).map((p) => (
            <option key={p} value={p}>{PRIORITY_LABELS[p]}</option>
          ))}
        </select>
        <select
          aria-label="Filtrar por distrito"
          value={districtFilter}
          onChange={(e) => setDistrictFilter(e.target.value as MaputoDistrictId | 'ALL')}
          className="min-h-[38px] border border-slate-300 rounded-md px-2 text-xs bg-white"
        >
          <option value="ALL">Distritos</option>
          {Object.values(MaputoDistrictId).map((d) => (
            <option key={d} value={d}>{d}</option>
          ))}
        </select>
        <select
          aria-label="Filtrar por tipologia"
          value={crimeFilter}
          onChange={(e) => setCrimeFilter(e.target.value)}
          className="min-h-[38px] border border-slate-300 rounded-md px-2 text-xs bg-white truncate"
        >
          <option value="ALL">Tipologias</option>
          {crimeTypes.map((c) => (
            <option key={c.id} value={c.id}>{c.name}</option>
          ))}
        </select>
        <select
          aria-label="Filtrar por período"
          value={periodFilter}
          onChange={(e) => setPeriodFilter(e.target.value as typeof periodFilter)}
          className="min-h-[38px] border border-slate-300 rounded-md px-2 text-xs bg-white"
        >
          <option value="all">Qualquer data</option>
          <option value="7d">7 dias</option>
          <option value="30d">30 dias</option>
          <option value="90d">90 dias</option>
        </select>
      </div>

      {/* Table View */}
      {viewMode === 'table' ? (
        <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-xs text-left">
              <thead className="bg-slate-50 border-b border-slate-200 text-slate-600 font-semibold">
                <tr>
                  <th className="px-4 py-2.5">Protocolo / BO</th>
                  <th className="px-4 py-2.5">Tipologia</th>
                  <th className="px-4 py-2.5">Local</th>
                  <th className="px-4 py-2.5">Estado</th>
                  <th className="px-4 py-2.5">Prioridade</th>
                  <th className="px-4 py-2.5 text-right">Registo</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filtered.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="px-4 py-10 text-center text-slate-500">
                      Nenhuma ocorrência corresponde aos filtros.
                    </td>
                  </tr>
                ) : (
                  filtered.slice(0, 60).map((occ) => (
                    <tr
                      key={occ.id}
                      onClick={() => {
                        setSelectedCaseId(occ.id);
                        setDetailTab('summary');
                      }}
                      className={`cursor-pointer transition-colors ${
                        selectedCaseId === occ.id ? 'bg-slate-100' : 'hover:bg-slate-50'
                      }`}
                    >
                      <td className="px-4 py-3 font-mono tabular-nums whitespace-nowrap">
                        <span className="font-bold text-slate-900">{occ.boNumber || occ.protocol}</span>
                        {occ.boNumber && <span className="block text-[10px] text-slate-500">{occ.protocol}</span>}
                      </td>
                      <td className="px-4 py-3 font-medium text-slate-800 max-w-[210px] truncate">
                        {crimeMap.get(occ.crimeTypeId)?.name ?? occ.crimeTypeId}
                      </td>
                      <td className="px-4 py-3 text-slate-700 whitespace-nowrap">
                        {occ.neighborhood}
                        <span className="text-slate-400"> · </span>
                        {occ.district}
                      </td>
                      <td className={`px-4 py-3 font-semibold whitespace-nowrap ${statusTextColor(occ.status)}`}>
                        {STATUS_LABELS[occ.status]}
                      </td>
                      <td className={`px-4 py-3 whitespace-nowrap ${priorityTextColor(occ.priority)}`}>
                        {PRIORITY_LABELS[occ.priority]}
                      </td>
                      <td className="px-4 py-3 text-right font-mono tabular-nums text-slate-600 whitespace-nowrap">
                        {formatDateTimePt(occ.createdAt)}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      ) : (
        /* Kanban Status Board */
        <div className="overflow-x-auto pb-2">
          <div className="grid grid-cols-5 gap-3 min-w-[960px]">
            {STATUS_COLUMNS.map((st) => {
              const items = filtered.filter((o) => o.status === st);
              return (
                <div key={st} className="bg-slate-100/80 border border-slate-200 rounded-xl p-2.5 space-y-2">
                  <div className="flex items-center justify-between px-1 py-1">
                    <h2 className={`text-xs font-bold ${statusTextColor(st)}`}>{STATUS_LABELS[st]}</h2>
                    <span className="font-mono text-[11px] font-semibold text-slate-600 tabular-nums">
                      {items.length}
                    </span>
                  </div>
                  <div className="space-y-2 max-h-[540px] overflow-y-auto pr-0.5">
                    {items.slice(0, 15).map((occ) => (
                      <button
                        key={occ.id}
                        type="button"
                        onClick={() => {
                          setSelectedCaseId(occ.id);
                          setDetailTab('summary');
                        }}
                        className="w-full text-left bg-white border border-slate-200 rounded-lg p-3 hover:border-slate-400 transition-colors space-y-1"
                      >
                        <div className="flex items-baseline justify-between gap-1">
                          <span className="font-mono text-[11px] font-bold text-slate-900 tabular-nums">
                            {occ.boNumber || occ.protocol}
                          </span>
                          <span className={`text-[10px] ${priorityTextColor(occ.priority)}`}>
                            {PRIORITY_LABELS[occ.priority]}
                          </span>
                        </div>
                        <p className="text-xs font-medium text-slate-800 line-clamp-2">
                          {crimeMap.get(occ.crimeTypeId)?.name}
                        </p>
                        <p className="text-[11px] text-slate-500">
                          {occ.neighborhood} · {occ.district}
                        </p>
                      </button>
                    ))}
                    {items.length === 0 && (
                      <p className="text-[11px] text-slate-500 text-center py-6">Sem registos</p>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Case Detail Drawer / Modal */}
      {selectedCase && (
        <div
          className="fixed inset-0 z-50 bg-slate-900/50 flex justify-end"
          role="dialog"
          aria-modal="true"
          aria-label={`Detalhe do processo ${selectedCase.boNumber || selectedCase.protocol}`}
        >
          <div className="bg-white w-full max-w-2xl h-full flex flex-col border-l border-slate-300 shadow-2xl">
            <div className="px-5 py-4 border-b border-slate-200 flex items-start justify-between gap-3 bg-slate-50 shrink-0">
              <div className="min-w-0">
                <p className="font-mono text-base font-bold text-slate-900 tabular-nums">
                  {selectedCase.boNumber ? `${selectedCase.boNumber} · ${selectedCase.protocol}` : selectedCase.protocol}
                </p>
                <p className="text-xs text-slate-600 mt-0.5">
                  {crimeMap.get(selectedCase.crimeTypeId)?.name} · {selectedCase.neighborhood}, {selectedCase.district}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedCaseId(null)}
                aria-label="Fechar detalhe do caso"
                className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-lg text-slate-600 hover:bg-slate-200"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {/* Quick actions & status change */}
            <div className="px-5 py-3 border-b border-slate-200 flex flex-wrap items-center justify-between gap-2 shrink-0">
              <div className="flex items-center gap-2">
                <label htmlFor="case-status-sel" className="text-[11px] font-semibold text-slate-600">Estado:</label>
                <select
                  id="case-status-sel"
                  value={selectedCase.status}
                  onChange={(e) => updateOccurrenceStatus(selectedCase.id, e.target.value as OccurrenceStatus)}
                  className="min-h-[34px] border border-slate-300 rounded-md px-2 text-xs font-semibold bg-white"
                >
                  {STATUS_COLUMNS.map((st) => (
                    <option key={st} value={st}>{STATUS_LABELS[st]}</option>
                  ))}
                </select>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => openPrintReport({ kind: 'occurrence', occurrence: selectedCase, title: `Processo ${selectedCase.boNumber || selectedCase.protocol}` })}
                  className="min-h-[34px] inline-flex items-center gap-1.5 px-2.5 rounded-md border border-slate-300 text-xs font-semibold text-slate-800 hover:bg-slate-50"
                >
                  <Printer className="h-3.5 w-3.5" aria-hidden="true" />
                  A4 / PDF
                </button>
                <button
                  type="button"
                  onClick={() => openThermalModal(selectedCase)}
                  className="min-h-[34px] inline-flex items-center gap-1.5 px-2.5 rounded-md border border-slate-300 text-xs font-semibold text-slate-800 hover:bg-slate-50"
                >
                  <Bluetooth className="h-3.5 w-3.5" aria-hidden="true" />
                  Térmico
                </button>
              </div>
            </div>

            {/* Tabs */}
            <div className="px-5 border-b border-slate-200 flex items-center gap-1 overflow-x-auto shrink-0">
              {([
                { id: 'summary', label: 'Resumo & BO' },
                { id: 'timeline', label: `Diligências (${caseDiligences.length})` },
                { id: 'entities', label: `Vínculos (${caseEntities.length})` },
                { id: 'audit', label: `Auditoria (${caseAudit.length})` },
              ] as const).map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setDetailTab(t.id)}
                  className={`min-h-[42px] px-3 text-xs font-semibold border-b-2 transition-colors whitespace-nowrap ${
                    detailTab === t.id
                      ? 'border-slate-900 text-slate-900'
                      : 'border-transparent text-slate-500 hover:text-slate-800'
                  }`}
                >
                  {t.label}
                </button>
              ))}
            </div>

            {/* Tab Content */}
            <div className="flex-1 overflow-y-auto p-5 space-y-5 text-xs">
              {detailTab === 'summary' && (
                <>
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-4 border-b border-slate-200 pb-4">
                    <div>
                      <p className="text-slate-500">Prioridade</p>
                      <p className={`mt-0.5 ${priorityTextColor(selectedCase.priority)}`}>{PRIORITY_LABELS[selectedCase.priority]}</p>
                    </div>
                    <div>
                      <p className="text-slate-500">SLA / Tempo Decorrido</p>
                      <p className="font-mono tabular-nums font-semibold text-slate-900 mt-0.5">
                        {hoursElapsed(selectedCase.createdAt)}h / {selectedCase.estimatedDeadlineHours}h
                      </p>
                    </div>
                    <div>
                      <p className="text-slate-500">Turno</p>
                      <p className="font-semibold text-slate-900 mt-0.5">{SHIFT_LABELS[selectedCase.shift]}</p>
                    </div>
                    <div>
                      <p className="text-slate-500">Esquadra</p>
                      <p className="font-semibold text-slate-900 mt-0.5">{stationMap.get(selectedCase.assignedStationId ?? '')?.name ?? 'A atribuir'}</p>
                    </div>
                    <div>
                      <p className="text-slate-500">Declarante</p>
                      <p className="font-semibold text-slate-900 mt-0.5">{selectedCase.reporterName}</p>
                    </div>
                    <div>
                      <p className="text-slate-500">Documento</p>
                      <p className="font-mono font-semibold text-slate-900 mt-0.5">
                        {selectedCase.reporterDocType ? `${selectedCase.reporterDocType} ${maskDocumentNumber(selectedCase.reporterDocNumber)}` : 'Pendente'}
                      </p>
                    </div>
                  </div>

                  <div>
                    <h3 className="font-semibold text-slate-900 mb-1.5">Relato</h3>
                    <p className="text-slate-700 leading-relaxed bg-slate-50 border border-slate-200 rounded-lg p-3">
                      {selectedCase.description}
                    </p>
                  </div>

                  <div>
                    <h3 className="font-semibold text-slate-900 mb-1.5">Anexos (Metadados e Hash SHA-256)</h3>
                    {caseAttachments.length === 0 ? (
                      <p className="text-slate-500">Nenhum anexo associado.</p>
                    ) : (
                      <ul className="divide-y divide-slate-200 border border-slate-200 rounded-lg">
                        {caseAttachments.map((att) => (
                          <li key={att.id} className="px-3 py-2">
                            <p className="font-semibold text-slate-900">{att.fileName} <span className="font-normal text-slate-500">({formatBytes(att.sizeBytes)})</span></p>
                            <p className="font-mono text-[10px] text-slate-500 break-all">SHA-256: {att.sha256}</p>
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>
                </>
              )}

              {detailTab === 'timeline' && (
                <div className="space-y-4">
                  <form onSubmit={handleAddDiligence} className="bg-slate-50 border border-slate-200 rounded-lg p-3.5 space-y-2.5">
                    <p className="font-semibold text-slate-900">Registar nova diligência</p>
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                      <select
                        value={dilKind}
                        onChange={(e) => setDilKind(e.target.value as DiligenceEntry['kind'])}
                        className="min-h-[36px] border border-slate-300 rounded px-2 bg-white"
                      >
                        <option value="NOTE">Despacho / Nota</option>
                        <option value="HEARING">Oitiva</option>
                        <option value="FORENSICS">Perícia</option>
                        <option value="DISPATCH">Encaminhamento</option>
                      </select>
                      <input
                        type="text"
                        required
                        value={dilTitle}
                        onChange={(e) => setDilTitle(e.target.value)}
                        placeholder="Título da diligência"
                        className="sm:col-span-2 min-h-[36px] border border-slate-300 rounded px-2.5 bg-white"
                      />
                    </div>
                    <textarea
                      rows={2}
                      value={dilDetails}
                      onChange={(e) => setDilDetails(e.target.value)}
                      placeholder="Detalhes da diligência..."
                      className="w-full border border-slate-300 rounded p-2 bg-white"
                    />
                    <div className="flex items-center justify-between gap-2">
                      <label className="flex items-center gap-1.5 text-[11px] text-slate-700 cursor-pointer">
                        <input type="checkbox" checked={dilPublic} onChange={(e) => setDilPublic(e.target.checked)} />
                        Visível como resumo público (sem dados sensíveis)
                      </label>
                      <button
                        type="submit"
                        className="min-h-[34px] inline-flex items-center gap-1 px-3 rounded bg-slate-900 text-white font-semibold hover:bg-slate-800"
                      >
                        <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                        Adicionar
                      </button>
                    </div>
                  </form>

                  <ol className="divide-y divide-slate-200 border border-slate-200 rounded-lg">
                    {caseDiligences.map((d) => (
                      <li key={d.id} className="p-3 space-y-1">
                        <div className="flex items-baseline justify-between gap-2">
                          <span className="font-semibold text-slate-900">{d.title}</span>
                          <span className="font-mono text-[10px] text-slate-500 tabular-nums shrink-0">{formatDateTimePt(d.createdAt)}</span>
                        </div>
                        <p className="text-slate-700">{d.details}</p>
                        <p className="text-[11px] text-slate-500">Por {d.authorName}</p>
                      </li>
                    ))}
                  </ol>
                </div>
              )}

              {detailTab === 'entities' && (
                <div className="space-y-4">
                  <form onSubmit={handleAddEntity} className="bg-slate-50 border border-slate-200 rounded-lg p-3.5 space-y-2.5">
                    <p className="font-semibold text-slate-900">Associar vínculo operacional (fictício)</p>
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                      <select
                        value={entType}
                        onChange={(e) => setEntType(e.target.value as OperationalEntity['type'])}
                        className="min-h-[36px] border border-slate-300 rounded px-2 bg-white"
                      >
                        <option value="SUSPECT">Suspeito (Fictício)</option>
                        <option value="VEHICLE">Viatura / Matrícula</option>
                        <option value="ITEM">Bem Furtado</option>
                        <option value="EVIDENCE">Evidência</option>
                      </select>
                      <input
                        type="text"
                        required
                        value={entLabel}
                        onChange={(e) => setEntLabel(e.target.value)}
                        placeholder="Designação"
                        className="min-h-[36px] border border-slate-300 rounded px-2.5 bg-white"
                      />
                      <input
                        type="text"
                        value={entIdent}
                        onChange={(e) => setEntIdent(e.target.value)}
                        placeholder="Identificador / Matrícula"
                        className="min-h-[36px] border border-slate-300 rounded px-2.5 font-mono bg-white"
                      />
                    </div>
                    <div className="flex gap-2">
                      <input
                        type="text"
                        value={entDesc}
                        onChange={(e) => setEntDesc(e.target.value)}
                        placeholder="Descrição complementar..."
                        className="flex-1 min-h-[36px] border border-slate-300 rounded px-2.5 bg-white"
                      />
                      <button
                        type="submit"
                        className="min-h-[36px] inline-flex items-center gap-1 px-3 rounded bg-slate-900 text-white font-semibold hover:bg-slate-800 whitespace-nowrap"
                      >
                        <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                        Vincular
                      </button>
                    </div>
                  </form>

                  {caseEntities.length === 0 ? (
                    <p className="text-slate-500">Sem vínculos operacionais registados neste caso.</p>
                  ) : (
                    <ul className="divide-y divide-slate-200 border border-slate-200 rounded-lg">
                      {caseEntities.map((ent) => (
                        <li key={ent.id} className="p-3 flex items-start justify-between gap-3">
                          <div className="space-y-0.5 min-w-0">
                            <p className="font-semibold text-slate-900">
                              {ent.label} <span className="font-mono text-[11px] font-normal text-slate-500">· {ent.identifier}</span>
                            </p>
                            <p className="text-slate-600">{ent.description}</p>
                            <p className="text-[10px] text-slate-500">{ent.type} · Registado por {ent.addedBy}</p>
                          </div>
                          <button
                            type="button"
                            onClick={() => deleteOperationalEntity(ent.id)}
                            aria-label={`Remover vínculo ${ent.label}`}
                            className="text-slate-400 hover:text-red-700 p-1"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              )}

              {detailTab === 'audit' && (
                <div className="space-y-3">
                  <div className="flex items-center gap-2 p-3 rounded-lg border border-slate-200 bg-slate-50">
                    {chainVerification.valid ? (
                      <ShieldCheck className="h-4 w-4 text-emerald-700 shrink-0" aria-hidden="true" />
                    ) : (
                      <ShieldAlert className="h-4 w-4 text-red-700 shrink-0" aria-hidden="true" />
                    )}
                    <p className="font-semibold text-slate-900">
                      {chainVerification.valid
                        ? `Cadeia íntegra (${chainVerification.totalEntries} blocos SHA-256 verificados)`
                        : chainVerification.reason}
                    </p>
                  </div>

                  <ul className="divide-y divide-slate-200 border border-slate-200 rounded-lg">
                    {caseAudit.map((a) => (
                      <li key={a.id} className="p-3 space-y-1">
                        <div className="flex items-baseline justify-between gap-2">
                          <span className="font-semibold text-slate-900">{a.action}</span>
                          <span className="font-mono text-[10px] text-slate-500 tabular-nums">#{a.sequence} · {formatDateTimePt(a.timestamp)}</span>
                        </div>
                        <p className="text-slate-700">{a.summary}</p>
                        <p className="font-mono text-[10px] text-slate-500 break-all">
                          prev: {a.prevHash.slice(0, 14)}… → hash: {a.hash.slice(0, 18)}…
                        </p>
                      </li>
                    ))}
                    {caseAudit.length === 0 && (
                      <li className="p-4 text-slate-500 text-center">Sem eventos específicos na janela inicial da cadeia.</li>
                    )}
                  </ul>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
