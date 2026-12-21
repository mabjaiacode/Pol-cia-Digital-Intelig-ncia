import React, { useMemo, useState } from 'react';
import { QrCode, Search, CheckCircle2, Printer, Bluetooth } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import {
  IdentityDocType,
  Occurrence,
  OccurrenceStatus,
  PRIORITY_LABELS,
  PriorityLevel,
} from '../../types';
import { SignaturePad } from '../Common/SignaturePad';
import { formatDateTimePt } from '../../utils/formatters';

export const TriageView: React.FC = () => {
  const {
    occurrences,
    stations,
    crimeTypes,
    activeUser,
    validateOccurrence,
    openThermalModal,
    openPrintReport,
    notify,
  } = useApp();

  const [query, setQuery] = useState('');
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [convertedOcc, setConvertedOcc] = useState<Occurrence | null>(null);

  // Triage form fields
  const [stationId, setStationId] = useState(stations[0]?.id ?? 'st-1');
  const [officerName, setOfficerName] = useState(activeUser.name);
  const [priority, setPriority] = useState<PriorityLevel>(PriorityLevel.MEDIUM);
  const [docType, setDocType] = useState<IdentityDocType>('BI');
  const [docNumber, setDocNumber] = useState('');
  const [identityVerified, setIdentityVerified] = useState(false);
  const [internalNotes, setInternalNotes] = useState('');
  const [declSig, setDeclSig] = useState<string | undefined>();
  const [offSig, setOffSig] = useState<string | undefined>();
  const [formErr, setFormErr] = useState('');

  const pendingList = useMemo(
    () =>
      occurrences.filter((o) => {
        if (!query.trim()) return o.status === OccurrenceStatus.PRE_OCCURRENCE;
        const q = query.trim().toLowerCase();
        return (
          o.protocol.toLowerCase().includes(q) ||
          (o.boNumber && o.boNumber.toLowerCase().includes(q)) ||
          o.district.toLowerCase().includes(q) ||
          o.neighborhood.toLowerCase().includes(q)
        );
      }),
    [occurrences, query]
  );

  const selected = useMemo(
    () => occurrences.find((o) => o.id === selectedId) ?? null,
    [occurrences, selectedId]
  );

  const selectForTriage = (occ: Occurrence) => {
    setSelectedId(occ.id);
    setConvertedOcc(null);
    setStationId(occ.assignedStationId ?? stations.find((s) => s.district === occ.district)?.id ?? stations[0]?.id ?? 'st-1');
    setPriority(occ.priority);
    setDocType(occ.reporterDocType ?? 'BI');
    setDocNumber(occ.reporterDocNumber ?? '');
    setIdentityVerified(Boolean(occ.identityVerified));
    setOfficerName(occ.assignedOfficerName ?? activeUser.name);
    setInternalNotes(occ.internalNotes ?? '');
    setDeclSig(occ.declarantSignatureDataUrl);
    setOffSig(occ.officerSignatureDataUrl);
    setFormErr('');
  };

  const handleSimulateQrScan = () => {
    const firstPending = occurrences.find((o) => o.status === OccurrenceStatus.PRE_OCCURRENCE);
    if (!firstPending) {
      notify('Sem pré-ocorrências pendentes', 'Todas as ocorrências já foram validadas.', 'info');
      return;
    }
    setQuery(firstPending.protocol);
    selectForTriage(firstPending);
    notify('QR Code lido (simulado)', `Protocolo ${firstPending.protocol} carregado.`, 'success');
  };

  const handleValidate = async () => {
    if (!selected) return;
    if (!identityVerified || docNumber.trim().length < 4) {
      setFormErr('Confirme a verificação de identidade e indique o número do documento apresentado.');
      return;
    }
    setFormErr('');
    const result = await validateOccurrence({
      occurrenceId: selected.id,
      stationId,
      officerName,
      priority,
      docType,
      docNumber: docNumber.trim(),
      identityVerified,
      declarantSignatureDataUrl: declSig,
      officerSignatureDataUrl: offSig,
      internalNotes,
    });
    setConvertedOcc(result);
  };

  const crimeMap = useMemo(() => new Map(crimeTypes.map((c) => [c.id, c.name])), [crimeTypes]);

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold text-slate-900 tracking-tight">
            Triagem &amp; Emissão de Boletim Oficial (BO)
          </h1>
          <p className="text-sm text-slate-600 mt-0.5">
            Valide pré-ocorrências por protocolo ou leitura QR, confira identidade e emita o BO oficial.
          </p>
        </div>
        <button
          type="button"
          onClick={handleSimulateQrScan}
          className="min-h-[42px] inline-flex items-center justify-center gap-2 px-4 py-2 rounded-lg bg-slate-900 text-white text-xs font-semibold hover:bg-slate-800 whitespace-nowrap"
        >
          <QrCode className="h-4 w-4" aria-hidden="true" />
          Simular Leitura QR
        </button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Left: Protocol queue */}
        <section className="lg:col-span-5 bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="p-3.5 border-b border-slate-200 space-y-2.5">
            <div className="relative">
              <Search className="h-4 w-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" aria-hidden="true" />
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Pesquisar MPZ-2026-XXXX, bairro..."
                aria-label="Pesquisar protocolo"
                className="w-full min-h-[40px] pl-9 pr-3 border border-slate-300 rounded-lg text-xs font-mono"
              />
            </div>
            <p className="text-[11px] text-slate-600 tabular-nums">
              {pendingList.length} {query.trim() ? 'resultado(s) encontrado(s)' : 'pré-ocorrência(s) aguardando triagem'}
            </p>
          </div>
          <div className="divide-y divide-slate-100 max-h-[520px] overflow-y-auto">
            {pendingList.length === 0 ? (
              <p className="p-6 text-xs text-slate-500 text-center">Nenhum protocolo encontrado.</p>
            ) : (
              pendingList.slice(0, 30).map((occ) => {
                const isSel = occ.id === selectedId;
                return (
                  <button
                    key={occ.id}
                    type="button"
                    onClick={() => selectForTriage(occ)}
                    className={`w-full text-left px-4 py-3 transition-colors ${
                      isSel ? 'bg-slate-100' : 'hover:bg-slate-50'
                    }`}
                  >
                    <div className="flex items-baseline justify-between gap-2">
                      <span className="font-mono text-xs font-bold text-slate-900 tabular-nums">
                        {occ.boNumber || occ.protocol}
                      </span>
                      <span
                        className={`text-[11px] font-semibold ${
                          occ.status === OccurrenceStatus.PRE_OCCURRENCE
                            ? 'text-amber-800'
                            : 'text-emerald-700'
                        }`}
                      >
                        {occ.status === OccurrenceStatus.PRE_OCCURRENCE ? 'Aguarda validação' : 'Validada'}
                      </span>
                    </div>
                    <p className="text-xs font-medium text-slate-800 mt-0.5 truncate">
                      {crimeMap.get(occ.crimeTypeId) ?? occ.crimeTypeId}
                    </p>
                    <p className="text-[11px] text-slate-500 mt-0.5 tabular-nums">
                      {occ.neighborhood}, {occ.district} · {formatDateTimePt(occ.createdAt)}
                    </p>
                  </button>
                );
              })
            )}
          </div>
        </section>

        {/* Right: Validation workspace */}
        <section className="lg:col-span-7 bg-white border border-slate-200 rounded-xl p-5">
          {!selected ? (
            <div className="py-12 text-center space-y-2">
              <p className="text-sm font-semibold text-slate-900">Seleccione uma pré-ocorrência à esquerda</p>
              <p className="text-xs text-slate-600">Ou utilize “Simular Leitura QR” para abrir o próximo protocolo pendente.</p>
            </div>
          ) : convertedOcc ? (
            <div className="py-6 text-center space-y-4">
              <CheckCircle2 className="h-10 w-10 text-emerald-700 mx-auto" aria-hidden="true" />
              <div>
                <p className="text-xs font-semibold text-emerald-700">BO Oficial Emitido e Guardado</p>
                <p className="font-mono text-2xl font-bold text-slate-900 tabular-nums mt-1" data-testid="issued-bo-number">
                  {convertedOcc.boNumber}
                </p>
                <p className="text-xs text-slate-600 mt-1">
                  Origem: {convertedOcc.protocol} · {convertedOcc.district} ({convertedOcc.neighborhood})
                </p>
              </div>
              <div className="flex flex-wrap items-center justify-center gap-2.5">
                <button
                  type="button"
                  onClick={() => openPrintReport({ kind: 'occurrence', occurrence: convertedOcc, title: `BO Oficial ${convertedOcc.boNumber}` })}
                  className="min-h-[42px] inline-flex items-center gap-2 px-4 rounded-lg bg-slate-900 text-white text-xs font-semibold hover:bg-slate-800"
                >
                  <Printer className="h-4 w-4" aria-hidden="true" />
                  Imprimir BO (A4 / PDF)
                </button>
                <button
                  type="button"
                  onClick={() => openThermalModal(convertedOcc)}
                  className="min-h-[42px] inline-flex items-center gap-2 px-4 rounded-lg border border-slate-300 bg-white text-slate-900 text-xs font-semibold hover:bg-slate-50"
                >
                  <Bluetooth className="h-4 w-4" aria-hidden="true" />
                  Talão Térmico QR
                </button>
              </div>
            </div>
          ) : (
            <div className="space-y-4">
              <div className="border-b border-slate-200 pb-3">
                <p className="font-mono text-sm font-bold text-slate-900 tabular-nums">
                  {selected.protocol} {selected.boNumber ? `· ${selected.boNumber}` : ''}
                </p>
                <p className="text-xs text-slate-700 mt-1">{selected.description}</p>
                <p className="text-[11px] text-slate-500 mt-1">
                  Declarante: {selected.reporterName} · {selected.neighborhood}, {selected.district} ({selected.referencePoint})
                </p>
              </div>

              {/* Station & Assignment */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label htmlFor="tr-station" className="block text-xs font-semibold text-slate-700 mb-1">Esquadra / Posto Policial</label>
                  <select
                    id="tr-station"
                    value={stationId}
                    onChange={(e) => setStationId(e.target.value)}
                    className="w-full min-h-[40px] border border-slate-300 rounded-lg px-2.5 text-xs bg-white"
                  >
                    {stations.filter((s) => s.active).map((s) => (
                      <option key={s.id} value={s.id}>{s.name}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label htmlFor="tr-officer" className="block text-xs font-semibold text-slate-700 mb-1">Agente responsável</label>
                  <input
                    id="tr-officer"
                    type="text"
                    value={officerName}
                    onChange={(e) => setOfficerName(e.target.value)}
                    className="w-full min-h-[40px] border border-slate-300 rounded-lg px-3 text-xs"
                  />
                </div>
              </div>

              {/* Identity Verification Checklist */}
              <div className="border border-slate-200 rounded-lg p-3.5 space-y-3 bg-slate-50">
                <p className="text-xs font-semibold text-slate-900">Conferência de Identidade (Simulada)</p>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                  <div>
                    <label htmlFor="tr-doctype" className="block text-[11px] font-medium text-slate-600 mb-0.5">Documento</label>
                    <select
                      id="tr-doctype"
                      value={docType}
                      onChange={(e) => setDocType(e.target.value as IdentityDocType)}
                      className="w-full min-h-[38px] border border-slate-300 rounded-md px-2 text-xs bg-white"
                    >
                      <option value="BI">BI</option>
                      <option value="Passaporte">Passaporte</option>
                      <option value="DIRE">DIRE</option>
                      <option value="Carta de Condução">Carta de Condução</option>
                    </select>
                  </div>
                  <div>
                    <label htmlFor="tr-docnum" className="block text-[11px] font-medium text-slate-600 mb-0.5">Número (mascarado publicamente)</label>
                    <input
                      id="tr-docnum"
                      type="text"
                      value={docNumber}
                      onChange={(e) => setDocNumber(e.target.value)}
                      placeholder="110100123456M"
                      className="w-full min-h-[38px] border border-slate-300 rounded-md px-2.5 text-xs font-mono bg-white"
                    />
                  </div>
                  <div>
                    <label htmlFor="tr-prio" className="block text-[11px] font-medium text-slate-600 mb-0.5">Prioridade</label>
                    <select
                      id="tr-prio"
                      value={priority}
                      onChange={(e) => setPriority(e.target.value as PriorityLevel)}
                      className="w-full min-h-[38px] border border-slate-300 rounded-md px-2 text-xs bg-white"
                    >
                      {Object.values(PriorityLevel).map((p) => (
                        <option key={p} value={p}>{PRIORITY_LABELS[p]}</option>
                      ))}
                    </select>
                  </div>
                </div>
                <label className="flex items-center gap-2 text-xs font-semibold text-slate-800 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={identityVerified}
                    onChange={(e) => setIdentityVerified(e.target.checked)}
                    className="h-4 w-4 rounded border-slate-300"
                  />
                  Confirmo que o documento foi apresentado e conferido presencialmente na esquadra
                </label>
              </div>

              <div>
                <label htmlFor="tr-notes" className="block text-xs font-semibold text-slate-700 mb-1">Notas iniciais internas</label>
                <textarea
                  id="tr-notes"
                  rows={2}
                  value={internalNotes}
                  onChange={(e) => setInternalNotes(e.target.value)}
                  placeholder="Observações operacionais não expostas na consulta pública..."
                  className="w-full border border-slate-300 rounded-lg p-2.5 text-xs"
                />
              </div>

              {/* Dual handwritten signature pads */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-1">
                <SignaturePad label="Assinatura do Declarante" value={declSig} onChange={setDeclSig} />
                <SignaturePad label="Assinatura do Agente" value={offSig} onChange={setOffSig} />
              </div>

              {formErr && (
                <p role="alert" className="text-xs font-semibold text-red-700 bg-red-50 border border-red-200 rounded-lg px-3 py-2">
                  {formErr}
                </p>
              )}

              <button
                type="button"
                onClick={handleValidate}
                className="w-full min-h-[46px] rounded-lg bg-emerald-700 text-white text-sm font-semibold hover:bg-emerald-800 transition-colors"
              >
                Converter em BO Oficial
              </button>
            </div>
          )}
        </section>
      </div>
    </div>
  );
};
