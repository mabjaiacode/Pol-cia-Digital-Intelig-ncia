import React, { useState } from 'react';
import {
  Play,
  Copy,
  Download,
  KeyRound,
  Webhook,
  Plus,
  Trash2,
  Ban,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import {
  API_ENDPOINTS,
  buildOpenApiSpec,
  invokeMockApi,
  MockApiResponse,
} from '../../services/mockApiService';
import { MaputoDistrictId, PriorityLevel, WebhookConfig } from '../../types';
import { DISTRICT_BY_ID } from '../../data/maputoGeo';
import { downloadTextFile, formatDateTimePt } from '../../utils/formatters';
import { buildAnonymizedDistrictCsv } from '../../utils/intelligence';

export const ApiIntegrationsView: React.FC = () => {
  const {
    occurrences,
    crimeTypes,
    webhooks,
    webhookLogs,
    apiKeys,
    createPreOccurrence,
    validateOccurrence,
    saveWebhook,
    deleteWebhook,
    fireWebhookEvent,
    createApiKey,
    revokeApiKey,
    exportBackup,
    importBackup,
    notify,
  } = useApp();

  const [selectedEndpointId, setSelectedEndpointId] = useState(API_ENDPOINTS[4].id);
  const [paramsInput, setParamsInput] = useState(API_ENDPOINTS[4].sampleParams ?? '');
  const [bodyInput, setBodyInput] = useState(API_ENDPOINTS[4].sampleBody ?? '');
  const [response, setResponse] = useState<MockApiResponse | null>(null);
  const [running, setRunning] = useState(false);

  const [newKeyName, setNewKeyName] = useState('');
  const [whName, setWhName] = useState('');
  const [whEvent, setWhEvent] = useState<WebhookConfig['event']>('bo.validated');
  const [whUrl, setWhUrl] = useState('local://integracao-externa/hook');

  const activeEndpoint = API_ENDPOINTS.find((e) => e.id === selectedEndpointId) ?? API_ENDPOINTS[0];

  const handleSelectEndpoint = (id: string) => {
    setSelectedEndpointId(id);
    const ep = API_ENDPOINTS.find((e) => e.id === id);
    if (!ep) return;
    const sampleProto = occurrences[0]?.protocol ?? 'MPZ-2026-1000';
    setParamsInput(
      ep.sampleParams?.replace('MPZ-2026-XXXX', sampleProto) ?? ''
    );
    setBodyInput(ep.sampleBody ?? '');
    setResponse(null);
  };

  const handleRun = async () => {
    setRunning(true);
    try {
      const res = await invokeMockApi(
        selectedEndpointId,
        {
          params: paramsInput,
          bodyJson: bodyInput,
          apiKey: apiKeys.find((k) => !k.revoked)?.keyPreview,
        },
        {
          onCreatePreOccurrence: async (body) => {
            const dist = (body.district as MaputoDistrictId) || MaputoDistrictId.KAMPFUMO;
            const geo = DISTRICT_BY_ID[dist] ?? DISTRICT_BY_ID[MaputoDistrictId.KAMPFUMO];
            return createPreOccurrence({
              crimeTypeId: (body.crimeTypeId as string) || crimeTypes[0]?.id || 'ct-furto',
              perceivedUrgency: (body.perceivedUrgency as 'Baixa' | 'Média' | 'Alta' | 'Emergência') || 'Média',
              occurredAt: new Date().toISOString(),
              district: dist,
              neighborhood: (body.neighborhood as string) || geo.neighborhoods[0],
              referencePoint: (body.referencePoint as string) || 'API Playground Local',
              lat: geo.centerLat,
              lng: geo.centerLng,
              description: String(body.description),
              isAnonymous: Boolean(body.isAnonymous),
              reporterName: String(body.reporterName || 'Integração Local'),
              reporterPhone: String(body.reporterPhone || ''),
              attachments: [],
            });
          },
          onValidateOccurrence: async (protocol, body) => {
            const found = occurrences.find((o) => o.protocol.toUpperCase() === protocol.toUpperCase());
            if (!found) throw new Error(`Protocolo ${protocol} não encontrado.`);
            return validateOccurrence({
              occurrenceId: found.id,
              stationId: (body.stationId as string) || 'st-1',
              officerName: (body.officerName as string) || 'Agente API Local',
              priority: (body.priority as PriorityLevel) || PriorityLevel.HIGH,
              docType: 'BI',
              docNumber: 'API-VERIF-LOCAL',
              identityVerified: true,
            });
          },
        }
      );
      setResponse(res);
    } finally {
      setRunning(false);
    }
  };

  const handleCopyOpenApi = async () => {
    const json = JSON.stringify(buildOpenApiSpec(), null, 2);
    try {
      await navigator.clipboard.writeText(json);
      notify('OpenAPI 3.0 copiada', 'Especificação JSON pronta para migração backend.', 'success');
    } catch {
      downloadTextFile('pdi-maputo-openapi-3.0.json', json, 'application/json');
    }
  };

  const handleDownloadBackup = async () => {
    const payload = await exportBackup();
    downloadTextFile('pdi-maputo-backup.json', JSON.stringify(payload, null, 2), 'application/json');
    notify('Backup JSON exportado', `${payload.occurrences.length} ocorrências incluídas.`, 'success');
  };

  const handleImportFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      await importBackup(JSON.parse(text));
    } catch (err) {
      notify('Erro ao importar JSON', err instanceof Error ? err.message : 'Formato inválido.', 'error');
    }
    e.target.value = '';
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold text-slate-900 tracking-tight">
            APIs &amp; Integrações Locais (Gateway Simulado)
          </h1>
          <p className="text-sm text-slate-600 mt-0.5">
            Camada REST/JSON interna executada directamente sobre o IndexedDB para testes e migração futura.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleCopyOpenApi}
            className="min-h-[38px] inline-flex items-center gap-1.5 px-3 rounded-lg border border-slate-300 bg-white text-xs font-semibold text-slate-900 hover:bg-slate-50"
          >
            <Copy className="h-3.5 w-3.5" aria-hidden="true" />
            Copiar OpenAPI 3.0
          </button>
          <button
            type="button"
            onClick={() => downloadTextFile('pdi-maputo-openapi-3.0.json', JSON.stringify(buildOpenApiSpec(), null, 2), 'application/json')}
            className="min-h-[38px] inline-flex items-center gap-1.5 px-3 rounded-lg bg-slate-900 text-white text-xs font-semibold hover:bg-slate-800"
          >
            <Download className="h-3.5 w-3.5" aria-hidden="true" />
            Baixar Spec JSON
          </button>
        </div>
      </div>

      {/* Interactive Playground */}
      <section className="bg-white border border-slate-200 rounded-xl overflow-hidden grid grid-cols-1 lg:grid-cols-12">
        <div className="lg:col-span-4 border-b lg:border-b-0 lg:border-r border-slate-200 p-3 space-y-1 bg-slate-50">
          <p className="px-2 py-1 text-[11px] font-semibold text-slate-500">Endpoints REST v1</p>
          {API_ENDPOINTS.map((ep) => {
            const active = ep.id === selectedEndpointId;
            return (
              <button
                key={ep.id}
                type="button"
                onClick={() => handleSelectEndpoint(ep.id)}
                className={`w-full text-left px-2.5 py-2 rounded-lg text-xs transition-colors ${
                  active ? 'bg-slate-900 text-white' : 'hover:bg-slate-200/70 text-slate-800'
                }`}
              >
                <span className={`font-mono font-bold mr-1.5 ${active ? 'text-sky-300' : ep.method === 'GET' ? 'text-emerald-700' : ep.method === 'POST' ? 'text-blue-700' : 'text-amber-700'}`}>
                  {ep.method}
                </span>
                <span className="font-mono text-[11px] break-all">{ep.path}</span>
                <span className={`block text-[11px] mt-0.5 ${active ? 'text-slate-300' : 'text-slate-500'}`}>{ep.summary}</span>
              </button>
            );
          })}
        </div>

        <div className="lg:col-span-8 p-4 sm:p-5 space-y-4">
          <div>
            <p className="font-mono text-xs font-bold text-slate-900">
              {activeEndpoint.method} {activeEndpoint.path}
            </p>
            <p className="text-xs text-slate-600 mt-0.5">{activeEndpoint.description}</p>
          </div>

          <div className="space-y-3">
            {activeEndpoint.sampleParams !== undefined && (
              <div>
                <label htmlFor="api-params" className="block text-[11px] font-semibold text-slate-600 mb-1">
                  Parâmetros / Path
                </label>
                <input
                  id="api-params"
                  type="text"
                  value={paramsInput}
                  onChange={(e) => setParamsInput(e.target.value)}
                  className="w-full min-h-[38px] border border-slate-300 rounded-md px-3 text-xs font-mono"
                />
              </div>
            )}
            {activeEndpoint.sampleBody !== undefined && (
              <div>
                <label htmlFor="api-body" className="block text-[11px] font-semibold text-slate-600 mb-1">
                  Corpo JSON
                </label>
                <textarea
                  id="api-body"
                  rows={6}
                  value={bodyInput}
                  onChange={(e) => setBodyInput(e.target.value)}
                  className="w-full border border-slate-300 rounded-md p-2.5 text-xs font-mono"
                />
              </div>
            )}
            <button
              type="button"
              disabled={running}
              onClick={handleRun}
              className="min-h-[42px] inline-flex items-center gap-2 px-4 rounded-lg bg-slate-900 text-white text-xs font-semibold hover:bg-slate-800 disabled:opacity-60"
            >
              <Play className="h-3.5 w-3.5" aria-hidden="true" />
              {running ? 'A executar...' : 'Executar Pedido Local'}
            </button>
          </div>

          {response && (
            <div className="space-y-2 border-t border-slate-200 pt-3">
              <div className="flex items-center justify-between text-xs font-mono tabular-nums">
                <span className={response.status < 300 ? 'text-emerald-700 font-bold' : 'text-red-700 font-bold'}>
                  HTTP {response.status} {response.statusText}
                </span>
                <span className="text-slate-500">{response.latencyMs} ms · local</span>
              </div>
              <pre
                data-testid="api-response-json"
                className="bg-slate-950 text-slate-100 rounded-lg p-3.5 text-[11px] font-mono overflow-x-auto max-h-72 leading-relaxed"
              >
                {JSON.stringify(response.body, null, 2)}
              </pre>
            </div>
          )}
        </div>
      </section>

      {/* API Keys & Webhooks */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <section className="bg-white border border-slate-200 rounded-xl p-4 sm:p-5 space-y-4">
          <div className="flex items-center gap-2">
            <KeyRound className="h-4 w-4 text-slate-700" aria-hidden="true" />
            <h2 className="text-base font-semibold text-slate-900">Chaves API Simuladas</h2>
          </div>

          <form
            onSubmit={async (e) => {
              e.preventDefault();
              if (!newKeyName.trim()) return;
              await createApiKey(newKeyName.trim());
              setNewKeyName('');
            }}
            className="flex gap-2"
          >
            <input
              type="text"
              value={newKeyName}
              onChange={(e) => setNewKeyName(e.target.value)}
              placeholder="Nome da integração (ex.: Sistema Municipal)"
              className="flex-1 min-h-[38px] border border-slate-300 rounded-md px-3 text-xs"
            />
            <button
              type="submit"
              className="min-h-[38px] inline-flex items-center gap-1 px-3 rounded-md bg-slate-900 text-white text-xs font-semibold"
            >
              <Plus className="h-3.5 w-3.5" aria-hidden="true" />
              Gerar
            </button>
          </form>

          <ul className="divide-y divide-slate-100">
            {apiKeys.map((k) => (
              <li key={k.id} className="py-2.5 flex items-center justify-between gap-2 text-xs">
                <div className="min-w-0">
                  <p className={`font-semibold ${k.revoked ? 'line-through text-slate-400' : 'text-slate-900'}`}>{k.name}</p>
                  <p className="font-mono text-[11px] text-slate-500">{k.keyPreview} · {k.revoked ? 'Revogada' : 'Activa'}</p>
                </div>
                {!k.revoked && (
                  <button
                    type="button"
                    onClick={() => revokeApiKey(k.id)}
                    className="inline-flex items-center gap-1 text-red-700 hover:underline font-semibold whitespace-nowrap"
                  >
                    <Ban className="h-3.5 w-3.5" aria-hidden="true" />
                    Revogar
                  </button>
                )}
              </li>
            ))}
          </ul>
        </section>

        <section className="bg-white border border-slate-200 rounded-xl p-4 sm:p-5 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Webhook className="h-4 w-4 text-slate-700" aria-hidden="true" />
              <h2 className="text-base font-semibold text-slate-900">Webhooks Locais</h2>
            </div>
            <button
              type="button"
              onClick={async () => {
                const count = await fireWebhookEvent('bo.validated', '{"source":"manual-test","demo":true}');
                notify('Evento bo.validated disparado', `${count} entrega(s) registada(s) localmente.`, 'success');
              }}
              className="text-xs font-semibold text-blue-700 hover:underline"
            >
              Testar bo.validated
            </button>
          </div>

          <form
            onSubmit={async (e) => {
              e.preventDefault();
              if (!whName.trim()) return;
              await saveWebhook({
                id: `wh-${Date.now()}`,
                name: whName.trim(),
                event: whEvent,
                targetUrl: whUrl.trim() || 'local://hook',
                active: true,
                createdAt: new Date().toISOString(),
              });
              setWhName('');
            }}
            className="grid grid-cols-1 sm:grid-cols-2 gap-2"
          >
            <input
              type="text"
              value={whName}
              onChange={(e) => setWhName(e.target.value)}
              placeholder="Nome do webhook"
              className="min-h-[36px] border border-slate-300 rounded-md px-2.5 text-xs"
            />
            <select
              value={whEvent}
              onChange={(e) => setWhEvent(e.target.value as WebhookConfig['event'])}
              className="min-h-[36px] border border-slate-300 rounded-md px-2 text-xs bg-white font-mono"
            >
              <option value="pre_occurrence.created">pre_occurrence.created</option>
              <option value="bo.validated">bo.validated</option>
              <option value="case.critical_opened">case.critical_opened</option>
              <option value="case.status_changed">case.status_changed</option>
            </select>
            <input
              type="text"
              value={whUrl}
              onChange={(e) => setWhUrl(e.target.value)}
              className="min-h-[36px] border border-slate-300 rounded-md px-2.5 text-xs font-mono"
            />
            <button type="submit" className="min-h-[36px] rounded-md bg-slate-900 text-white text-xs font-semibold">
              Adicionar Webhook
            </button>
          </form>

          <ul className="divide-y divide-slate-100">
            {webhooks.map((w) => (
              <li key={w.id} className="py-2 flex items-center justify-between gap-2 text-xs">
                <div className="min-w-0">
                  <p className="font-semibold text-slate-900 truncate">{w.name}</p>
                  <p className="font-mono text-[10px] text-slate-500 truncate">{w.event} → {w.targetUrl}</p>
                </div>
                <button
                  type="button"
                  onClick={() => deleteWebhook(w.id)}
                  aria-label={`Remover webhook ${w.name}`}
                  className="text-slate-400 hover:text-red-700 p-1"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </li>
            ))}
          </ul>

          <div className="border-t border-slate-200 pt-3">
            <p className="text-[11px] font-semibold text-slate-600 mb-1.5">Registo recente de entregas</p>
            <div className="max-h-36 overflow-y-auto divide-y divide-slate-100 text-[11px] font-mono">
              {webhookLogs.slice(0, 8).map((l) => (
                <div key={l.id} className="py-1.5 flex items-center justify-between gap-2 tabular-nums">
                  <span className="truncate text-slate-800">{l.event} · {l.statusCode} OK</span>
                  <span className="text-slate-500 shrink-0">{formatDateTimePt(l.deliveredAt)}</span>
                </div>
              ))}
            </div>
          </div>
        </section>
      </div>

      {/* Data Import / Export */}
      <section className="bg-white border border-slate-200 rounded-xl p-4 sm:p-5 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-sm font-semibold text-slate-900">Portabilidade de Dados (JSON / CSV)</h2>
          <p className="text-xs text-slate-600">Exporte ou restaure todo o estado do IndexedDB ou exporte estatísticas anonimizadas.</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleDownloadBackup}
            className="min-h-[38px] px-3 rounded-lg border border-slate-300 text-xs font-semibold text-slate-900 hover:bg-slate-50"
          >
            Exportar Backup JSON
          </button>
          <label className="min-h-[38px] inline-flex items-center px-3 rounded-lg border border-slate-300 text-xs font-semibold text-slate-900 hover:bg-slate-50 cursor-pointer">
            Importar JSON
            <input type="file" accept=".json,application/json" className="hidden" onChange={handleImportFile} />
          </label>
          <button
            type="button"
            onClick={() => {
              downloadTextFile('maputo-anonimizado.csv', buildAnonymizedDistrictCsv(occurrences, crimeTypes), 'text/csv;charset=utf-8');
              notify('CSV exportado', undefined, 'success');
            }}
            className="min-h-[38px] px-3 rounded-lg bg-slate-900 text-white text-xs font-semibold hover:bg-slate-800"
          >
            Exportar CSV Anonimizado
          </button>
        </div>
      </section>
    </div>
  );
};
