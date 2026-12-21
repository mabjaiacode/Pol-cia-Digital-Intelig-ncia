import React, { useState } from 'react';
import {
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  LocateFixed,
  Paperclip,
  Printer,
  Bluetooth,
  Trash2,
  FilePlus2,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { AttachmentMeta, MaputoDistrictId, Occurrence } from '../../types';
import { DISTRICT_BY_ID } from '../../data/maputoGeo';
import { MaputoVectorMap } from '../Map/MaputoVectorMap';
import { QrCodeSvg } from '../Common/QrCodeSvg';
import { sha256Hex } from '../../utils/crypto';
import { formatBytes, formatDateTimePt } from '../../utils/formatters';

type UrgencyOpt = 'Baixa' | 'Média' | 'Alta' | 'Emergência';
type DraftAttachment = Omit<AttachmentMeta, 'id' | 'occurrenceId' | 'addedAt' | 'addedBy'>;

export const CitizenWizardView: React.FC = () => {
  const {
    crimeTypes,
    stations,
    createPreOccurrence,
    openThermalModal,
    openPrintReport,
    setActiveView,
    canAccess,
    notify,
  } = useApp();

  const activeCrimes = crimeTypes.filter((c) => c.active);
  const [step, setStep] = useState<1 | 2 | 3 | 4>(1);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [createdOcc, setCreatedOcc] = useState<Occurrence | null>(null);

  // Step 1
  const [crimeTypeId, setCrimeTypeId] = useState<string>(activeCrimes[0]?.id ?? 'ct-furto');
  const [urgency, setUrgency] = useState<UrgencyOpt>('Média');
  const [occurredAt, setOccurredAt] = useState<string>(() => {
    const d = new Date();
    d.setMinutes(d.getMinutes() - d.getTimezoneOffset());
    return d.toISOString().slice(0, 16);
  });

  // Step 2
  const [district, setDistrict] = useState<MaputoDistrictId>(MaputoDistrictId.KAMPFUMO);
  const [neighborhood, setNeighborhood] = useState<string>(
    DISTRICT_BY_ID[MaputoDistrictId.KAMPFUMO].neighborhoods[0]
  );
  const [referencePoint, setReferencePoint] = useState<string>('');
  const [coords, setCoords] = useState<{ lat: number; lng: number }>({
    lat: DISTRICT_BY_ID[MaputoDistrictId.KAMPFUMO].centerLat,
    lng: DISTRICT_BY_ID[MaputoDistrictId.KAMPFUMO].centerLng,
  });
  const [gpsStatus, setGpsStatus] = useState<string>('');

  // Step 3
  const [description, setDescription] = useState<string>('');
  const [isAnonymous, setIsAnonymous] = useState<boolean>(false);
  const [reporterName, setReporterName] = useState<string>('');
  const [reporterPhone, setReporterPhone] = useState<string>('');
  const [draftAttachments, setDraftAttachments] = useState<DraftAttachment[]>([]);

  const handleDistrictChange = (d: MaputoDistrictId) => {
    setDistrict(d);
    const geo = DISTRICT_BY_ID[d];
    setNeighborhood(geo.neighborhoods[0]);
    setCoords({ lat: geo.centerLat, lng: geo.centerLng });
  };

  const handleCaptureGps = () => {
    if (!navigator.geolocation) {
      setGpsStatus('Geolocalização indisponível. Clique no mapa de Maputo abaixo.');
      return;
    }
    setGpsStatus('A obter coordenadas GPS do dispositivo...');
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setCoords({
          lat: Number(pos.coords.latitude.toFixed(5)),
          lng: Number(pos.coords.longitude.toFixed(5)),
        });
        setGpsStatus('Coordenadas GPS capturadas com sucesso.');
      },
      () => {
        setGpsStatus('Permissão GPS recusada ou indisponível. Seleccione no mapa abaixo ou ajuste manualmente.');
      },
      { timeout: 6000 }
    );
  };

  const handleFileAttach = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files ?? []);
    if (files.length === 0) return;
    const added: DraftAttachment[] = [];
    for (const file of files) {
      const buf = await file.arrayBuffer();
      const sha256 = await sha256Hex(buf);
      added.push({
        fileName: file.name,
        mimeType: file.type || 'application/octet-stream',
        sizeBytes: file.size,
        sha256,
      });
    }
    setDraftAttachments((prev) => [...prev, ...added]);
    notify(`${added.length} anexo(s) registado(s)`, 'Metadados e hash SHA-256 calculados localmente.', 'success');
    e.target.value = '';
  };

  const handleSimulateAttachment = async () => {
    const fakeName = `evidencia_campo_${Date.now().toString().slice(-4)}.jpg`;
    const sha256 = await sha256Hex(`${fakeName}:${district}:${Date.now()}`);
    setDraftAttachments((prev) => [
      ...prev,
      { fileName: fakeName, mimeType: 'image/jpeg', sizeBytes: 412800, sha256 },
    ]);
    notify('Anexo simulado adicionado', `SHA-256: ${sha256.slice(0, 12)}…`, 'info');
  };

  const validateStep = (target: 1 | 2 | 3): boolean => {
    setErrorMsg(null);
    if (target === 1) {
      if (!crimeTypeId || !occurredAt) {
        setErrorMsg('Seleccione a categoria da ocorrência e a data/hora do evento.');
        return false;
      }
    }
    if (target === 2) {
      if (!district || !neighborhood || !referencePoint.trim()) {
        setErrorMsg('Preencha o distrito, bairro e um ponto de referência reconhecível em Maputo.');
        return false;
      }
    }
    if (target === 3) {
      if (description.trim().length < 15) {
        setErrorMsg('Descreva o ocorrido com pelo menos 15 caracteres para orientar a triagem.');
        return false;
      }
      if (!isAnonymous && reporterName.trim().length < 3) {
        setErrorMsg('Indique o seu nome ou active a opção de anonimato parcial.');
        return false;
      }
    }
    return true;
  };

  const nextStep = () => {
    if (step < 4 && validateStep(step as 1 | 2 | 3)) {
      setStep((s) => (s + 1) as 1 | 2 | 3 | 4);
    }
  };

  const handleSubmit = async () => {
    if (!validateStep(1) || !validateStep(2) || !validateStep(3)) return;
    setSubmitting(true);
    try {
      const occ = await createPreOccurrence({
        crimeTypeId,
        perceivedUrgency: urgency,
        occurredAt: new Date(occurredAt).toISOString(),
        district,
        neighborhood,
        referencePoint: referencePoint.trim(),
        lat: coords.lat,
        lng: coords.lng,
        description: description.trim(),
        isAnonymous,
        reporterName,
        reporterPhone,
        attachments: draftAttachments,
      });
      setCreatedOcc(occ);
    } finally {
      setSubmitting(false);
    }
  };

  const resetWizard = () => {
    setCreatedOcc(null);
    setStep(1);
    setReferencePoint('');
    setDescription('');
    setReporterName('');
    setReporterPhone('');
    setIsAnonymous(false);
    setDraftAttachments([]);
    setErrorMsg(null);
    setGpsStatus('');
  };

  const selectedCrime = activeCrimes.find((c) => c.id === crimeTypeId);

  if (createdOcc) {
    const qrValue = `PDI-MPZ|${createdOcc.protocol}|${createdOcc.verificationCode}`;
    return (
      <div className="max-w-2xl mx-auto space-y-5">
        <div className="bg-white border border-slate-200 rounded-xl p-6 text-center space-y-4">
          <CheckCircle2 className="h-11 w-11 text-emerald-700 mx-auto" aria-hidden="true" />
          <div>
            <p className="text-xs font-semibold text-amber-800">
              Pré-Ocorrência (Aguarda Validação na Esquadra)
            </p>
            <h1 className="text-2xl font-bold text-slate-900 mt-1">
              Comprovativo Emitido com Sucesso
            </h1>
            <p className="text-sm text-slate-600 mt-1">
              Guarde o número de protocolo abaixo e apresente-o numa esquadra em {createdOcc.district}.
            </p>
          </div>

          <div className="bg-slate-50 border border-slate-200 rounded-lg p-4 grid grid-cols-1 sm:grid-cols-2 gap-4 items-center text-left">
            <div className="space-y-2 text-xs">
              <div>
                <p className="text-slate-500">Número de Protocolo</p>
                <p className="font-mono text-xl font-bold text-slate-900 tabular-nums" data-testid="created-protocol">
                  {createdOcc.protocol}
                </p>
              </div>
              <div>
                <p className="text-slate-500">Código Curto de Verificação</p>
                <p className="font-mono text-base font-bold text-slate-900 tabular-nums">
                  {createdOcc.verificationCode}
                </p>
              </div>
              <div>
                <p className="text-slate-500">Local / Data</p>
                <p className="font-semibold text-slate-800">
                  {createdOcc.neighborhood}, {createdOcc.district}
                </p>
                <p className="text-slate-600 tabular-nums">{formatDateTimePt(createdOcc.createdAt)}</p>
              </div>
            </div>
            <div className="flex flex-col items-center">
              <QrCodeSvg value={qrValue} size={140} />
              <p className="font-mono text-[10px] text-slate-500 mt-1.5">QR vetorial offline (ISO 18004)</p>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-2">
            <button
              type="button"
              onClick={() => openPrintReport({ kind: 'occurrence', occurrence: createdOcc, title: `Comprovativo ${createdOcc.protocol}` })}
              className="min-h-[44px] inline-flex items-center justify-center gap-2 rounded-lg bg-slate-900 text-white text-xs font-semibold hover:bg-slate-800 px-4"
            >
              <Printer className="h-4 w-4" aria-hidden="true" />
              Descarregar PDF / Imprimir
            </button>
            <button
              type="button"
              onClick={() => openThermalModal(createdOcc)}
              className="min-h-[44px] inline-flex items-center justify-center gap-2 rounded-lg border border-slate-300 bg-white text-slate-900 text-xs font-semibold hover:bg-slate-50 px-4"
            >
              <Bluetooth className="h-4 w-4" aria-hidden="true" />
              Imprimir Talão Térmico
            </button>
          </div>

          <div className="flex flex-wrap items-center justify-center gap-4 pt-3 border-t border-slate-100 text-xs">
            <button
              type="button"
              onClick={resetWizard}
              className="inline-flex items-center gap-1.5 font-semibold text-slate-700 hover:text-slate-900"
            >
              <FilePlus2 className="h-4 w-4" aria-hidden="true" />
              Nova Pré-Ocorrência
            </button>
            {canAccess('public-lookup') && (
              <button
                type="button"
                onClick={() => setActiveView('public-lookup')}
                className="font-semibold text-blue-700 hover:underline"
              >
                Consultar estado público
              </button>
            )}
          </div>
        </div>
      </div>
    );
  }

  const stepsMeta = [
    { n: 1, title: 'Tipo & Data' },
    { n: 2, title: 'Localização' },
    { n: 3, title: 'Relato & Anexos' },
    { n: 4, title: 'Revisão' },
  ];

  return (
    <div className="max-w-3xl mx-auto space-y-5">
      <div>
        <h1 className="text-xl sm:text-2xl font-bold text-slate-900 tracking-tight">
          Registo de Pré-Ocorrência
        </h1>
        <p className="text-sm text-slate-600 mt-0.5">
          Submeta o aviso preliminar em 4 passos rápidos. A emissão do BO oficial ocorre após validação presencial na esquadra.
        </p>
      </div>

      {/* Progress Bar */}
      <div className="bg-white border border-slate-200 rounded-xl p-4">
        <div className="grid grid-cols-4 gap-2">
          {stepsMeta.map((s) => {
            const done = step > s.n;
            const current = step === s.n;
            return (
              <div key={s.n} className="space-y-1.5">
                <div
                  className={`h-1.5 rounded-full transition-colors ${
                    done ? 'bg-emerald-700' : current ? 'bg-slate-900' : 'bg-slate-200'
                  }`}
                />
                <p
                  className={`text-[11px] font-semibold truncate ${
                    current ? 'text-slate-900' : done ? 'text-emerald-700' : 'text-slate-500'
                  }`}
                >
                  {s.n}. {s.title}
                </p>
              </div>
            );
          })}
        </div>
      </div>

      {/* Step Content */}
      <div className="bg-white border border-slate-200 rounded-xl p-5 sm:p-6 space-y-5">
        {step === 1 && (
          <div className="space-y-4">
            <h2 className="text-base font-semibold text-slate-900">1. Categoria, Urgência e Data do Evento</h2>

            <div>
              <label htmlFor="wiz-crime" className="block text-xs font-semibold text-slate-700 mb-1.5">
                Categoria da ocorrência
              </label>
              <select
                id="wiz-crime"
                value={crimeTypeId}
                onChange={(e) => setCrimeTypeId(e.target.value)}
                className="w-full min-h-[44px] border border-slate-300 rounded-lg px-3 text-sm bg-white text-slate-900"
              >
                {activeCrimes.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name} ({c.code})
                  </option>
                ))}
              </select>
            </div>

            <div>
              <span className="block text-xs font-semibold text-slate-700 mb-1.5">
                Nível de urgência percebida
              </span>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                {(['Baixa', 'Média', 'Alta', 'Emergência'] as UrgencyOpt[]).map((opt) => (
                  <button
                    key={opt}
                    type="button"
                    onClick={() => setUrgency(opt)}
                    className={`min-h-[44px] rounded-lg border text-xs font-semibold transition-colors ${
                      urgency === opt
                        ? opt === 'Emergência'
                          ? 'bg-red-700 text-white border-red-700'
                          : 'bg-slate-900 text-white border-slate-900'
                        : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-50'
                    }`}
                  >
                    {opt}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label htmlFor="wiz-date" className="block text-xs font-semibold text-slate-700 mb-1.5">
                Data e hora aproximada do evento
              </label>
              <input
                id="wiz-date"
                type="datetime-local"
                value={occurredAt}
                onChange={(e) => setOccurredAt(e.target.value)}
                className="w-full sm:w-auto min-h-[44px] border border-slate-300 rounded-lg px-3 text-sm font-mono tabular-nums"
              />
            </div>
          </div>
        )}

        {step === 2 && (
          <div className="space-y-4">
            <h2 className="text-base font-semibold text-slate-900">2. Localização em Maputo</h2>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label htmlFor="wiz-district" className="block text-xs font-semibold text-slate-700 mb-1">
                  Distrito Municipal
                </label>
                <select
                  id="wiz-district"
                  value={district}
                  onChange={(e) => handleDistrictChange(e.target.value as MaputoDistrictId)}
                  className="w-full min-h-[44px] border border-slate-300 rounded-lg px-3 text-sm bg-white"
                >
                  {Object.values(MaputoDistrictId).map((d) => (
                    <option key={d} value={d}>{d}</option>
                  ))}
                </select>
              </div>
              <div>
                <label htmlFor="wiz-neigh" className="block text-xs font-semibold text-slate-700 mb-1">
                  Bairro
                </label>
                <select
                  id="wiz-neigh"
                  value={neighborhood}
                  onChange={(e) => setNeighborhood(e.target.value)}
                  className="w-full min-h-[44px] border border-slate-300 rounded-lg px-3 text-sm bg-white"
                >
                  {DISTRICT_BY_ID[district].neighborhoods.map((b) => (
                    <option key={b} value={b}>{b}</option>
                  ))}
                </select>
              </div>
            </div>

            <div>
              <label htmlFor="wiz-ref" className="block text-xs font-semibold text-slate-700 mb-1">
                Ponto de referência / Avenida
              </label>
              <input
                id="wiz-ref"
                type="text"
                value={referencePoint}
                onChange={(e) => setReferencePoint(e.target.value)}
                placeholder="Ex.: Av. Julius Nyerere, próximo à paragem..."
                className="w-full min-h-[44px] border border-slate-300 rounded-lg px-3 text-sm"
              />
            </div>

            <div className="space-y-2 border-t border-slate-200 pt-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-xs font-semibold text-slate-700">
                  Coordenadas GPS locais (100% offline — sem chave Google Maps)
                </p>
                <button
                  type="button"
                  onClick={handleCaptureGps}
                  className="min-h-[38px] inline-flex items-center gap-1.5 px-3 rounded-lg border border-slate-300 bg-white text-xs font-semibold text-slate-900 hover:bg-slate-50"
                >
                  <LocateFixed className="h-3.5 w-3.5" aria-hidden="true" />
                  Capturar GPS
                </button>
              </div>

              {gpsStatus && <p className="text-xs text-slate-600">{gpsStatus}</p>}

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label htmlFor="wiz-lat" className="block text-[11px] font-medium text-slate-600 mb-0.5">Latitude</label>
                  <input
                    id="wiz-lat"
                    type="number"
                    step="0.0001"
                    value={coords.lat}
                    onChange={(e) => setCoords((c) => ({ ...c, lat: Number(e.target.value) }))}
                    className="w-full min-h-[38px] border border-slate-300 rounded-md px-2.5 text-xs font-mono tabular-nums"
                  />
                </div>
                <div>
                  <label htmlFor="wiz-lng" className="block text-[11px] font-medium text-slate-600 mb-0.5">Longitude</label>
                  <input
                    id="wiz-lng"
                    type="number"
                    step="0.0001"
                    value={coords.lng}
                    onChange={(e) => setCoords((c) => ({ ...c, lng: Number(e.target.value) }))}
                    className="w-full min-h-[38px] border border-slate-300 rounded-md px-2.5 text-xs font-mono tabular-nums"
                  />
                </div>
              </div>

              <MaputoVectorMap
                occurrences={[]}
                stations={stations}
                selectedDistrict={district}
                pickMode
                compact
                pickedCoords={coords}
                onPickCoords={(c) => setCoords(c)}
              />
            </div>
          </div>
        )}

        {step === 3 && (
          <div className="space-y-4">
            <h2 className="text-base font-semibold text-slate-900">3. Relato Detalhado e Anexos Locais</h2>

            <div>
              <label htmlFor="wiz-desc" className="block text-xs font-semibold text-slate-700 mb-1">
                Descrição dos factos
              </label>
              <textarea
                id="wiz-desc"
                rows={4}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Descreva o que aconteceu, horário aproximado e bens ou circunstâncias relevantes (evite dados sensíveis reais nesta demonstração)."
                className="w-full border border-slate-300 rounded-lg p-3 text-sm leading-relaxed"
              />
            </div>

            <label className="flex items-center gap-2.5 text-xs font-semibold text-slate-800 cursor-pointer min-h-[40px]">
              <input
                type="checkbox"
                checked={isAnonymous}
                onChange={(e) => setIsAnonymous(e.target.checked)}
                className="h-4 w-4 rounded border-slate-300 text-slate-900"
              />
              Optar por anonimato parcial na pré-ocorrência (identidade conferida apenas presencialmente na esquadra)
            </label>

            {!isAnonymous && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label htmlFor="wiz-name" className="block text-xs font-semibold text-slate-700 mb-1">
                    Nome completo (fictício para PoC)
                  </label>
                  <input
                    id="wiz-name"
                    type="text"
                    value={reporterName}
                    onChange={(e) => setReporterName(e.target.value)}
                    placeholder="Ex.: Maria Nhantumbo"
                    className="w-full min-h-[44px] border border-slate-300 rounded-lg px-3 text-sm"
                  />
                </div>
                <div>
                  <label htmlFor="wiz-phone" className="block text-xs font-semibold text-slate-700 mb-1">
                    Contacto telefónico (opcional)
                  </label>
                  <input
                    id="wiz-phone"
                    type="tel"
                    value={reporterPhone}
                    onChange={(e) => setReporterPhone(e.target.value)}
                    placeholder="+258 84 000 0000"
                    className="w-full min-h-[44px] border border-slate-300 rounded-lg px-3 text-sm font-mono tabular-nums"
                  />
                </div>
              </div>
            )}

            <div className="border-t border-slate-200 pt-4 space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-xs font-semibold text-slate-700">
                  Anexos (metadados + hash SHA-256 calculado no dispositivo)
                </p>
                <div className="flex items-center gap-2">
                  <label className="min-h-[38px] inline-flex items-center gap-1.5 px-3 rounded-lg border border-slate-300 bg-white text-xs font-semibold text-slate-900 hover:bg-slate-50 cursor-pointer">
                    <Paperclip className="h-3.5 w-3.5" aria-hidden="true" />
                    Escolher ficheiro
                    <input type="file" multiple className="hidden" onChange={handleFileAttach} />
                  </label>
                  <button
                    type="button"
                    onClick={handleSimulateAttachment}
                    className="min-h-[38px] px-3 rounded-lg border border-slate-300 bg-slate-50 text-xs font-semibold text-slate-700 hover:bg-slate-100"
                  >
                    + Anexo simulado
                  </button>
                </div>
              </div>

              {draftAttachments.length > 0 && (
                <ul className="divide-y divide-slate-200 border border-slate-200 rounded-lg">
                  {draftAttachments.map((att, idx) => (
                    <li key={`${att.fileName}-${idx}`} className="px-3 py-2 flex items-center justify-between gap-3 text-xs">
                      <div className="min-w-0">
                        <p className="font-semibold text-slate-900 truncate">{att.fileName}</p>
                        <p className="font-mono text-[10px] text-slate-500 truncate">
                          {formatBytes(att.sizeBytes)} · SHA-256: {att.sha256.slice(0, 20)}…
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => setDraftAttachments((p) => p.filter((_, i) => i !== idx))}
                        aria-label={`Remover ${att.fileName}`}
                        className="text-slate-400 hover:text-red-700 p-1"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        )}

        {step === 4 && (
          <div className="space-y-4">
            <h2 className="text-base font-semibold text-slate-900">4. Revisão e Emissão de Protocolo</h2>
            <p className="text-xs text-slate-600">
              Confirme os dados abaixo antes de gravar no IndexedDB local e gerar o comprovativo com QR Code.
            </p>
            <dl className="divide-y divide-slate-200 border border-slate-200 rounded-lg text-xs">
              <div className="px-4 py-2.5 grid grid-cols-3 gap-2">
                <dt className="text-slate-500 font-medium">Categoria</dt>
                <dd className="col-span-2 font-semibold text-slate-900">{selectedCrime?.name}</dd>
              </div>
              <div className="px-4 py-2.5 grid grid-cols-3 gap-2">
                <dt className="text-slate-500 font-medium">Urgência / Data</dt>
                <dd className="col-span-2 text-slate-900 tabular-nums">{urgency} · {occurredAt.replace('T', ' ')}</dd>
              </div>
              <div className="px-4 py-2.5 grid grid-cols-3 gap-2">
                <dt className="text-slate-500 font-medium">Localização</dt>
                <dd className="col-span-2 text-slate-900">
                  {neighborhood}, {district} — {referencePoint}
                  <span className="block font-mono text-[11px] text-slate-500 tabular-nums">
                    GPS: {coords.lat}, {coords.lng}
                  </span>
                </dd>
              </div>
              <div className="px-4 py-2.5 grid grid-cols-3 gap-2">
                <dt className="text-slate-500 font-medium">Declarante</dt>
                <dd className="col-span-2 text-slate-900">
                  {isAnonymous ? 'Anonimato parcial' : `${reporterName}${reporterPhone ? ` (${reporterPhone})` : ''}`}
                </dd>
              </div>
              <div className="px-4 py-2.5 grid grid-cols-3 gap-2">
                <dt className="text-slate-500 font-medium">Relato</dt>
                <dd className="col-span-2 text-slate-800 leading-relaxed">{description}</dd>
              </div>
              <div className="px-4 py-2.5 grid grid-cols-3 gap-2">
                <dt className="text-slate-500 font-medium">Anexos</dt>
                <dd className="col-span-2 font-mono tabular-nums text-slate-900">{draftAttachments.length} ficheiro(s)</dd>
              </div>
            </dl>
          </div>
        )}

        {errorMsg && (
          <p role="alert" className="text-xs font-semibold text-red-700 bg-red-50 border border-red-200 rounded-lg px-3 py-2">
            {errorMsg}
          </p>
        )}

        {/* Navigation Buttons */}
        <div className="flex items-center justify-between gap-3 pt-2 border-t border-slate-100">
          <button
            type="button"
            disabled={step === 1}
            onClick={() => {
              setErrorMsg(null);
              setStep((s) => Math.max(1, s - 1) as 1 | 2 | 3 | 4);
            }}
            className="min-h-[44px] inline-flex items-center gap-1.5 px-4 rounded-lg border border-slate-300 bg-white text-xs font-semibold text-slate-800 disabled:opacity-40"
          >
            <ChevronLeft className="h-4 w-4" aria-hidden="true" />
            Anterior
          </button>

          {step < 4 ? (
            <button
              type="button"
              onClick={nextStep}
              className="min-h-[44px] inline-flex items-center gap-1.5 px-5 rounded-lg bg-slate-900 text-white text-xs font-semibold hover:bg-slate-800"
            >
              Continuar
              <ChevronRight className="h-4 w-4" aria-hidden="true" />
            </button>
          ) : (
            <button
              type="button"
              disabled={submitting}
              onClick={handleSubmit}
              className="min-h-[44px] inline-flex items-center gap-2 px-5 rounded-lg bg-emerald-700 text-white text-xs font-semibold hover:bg-emerald-800 disabled:opacity-60"
            >
              <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
              {submitting ? 'A emitir protocolo...' : 'Emitir Pré-Ocorrência'}
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
