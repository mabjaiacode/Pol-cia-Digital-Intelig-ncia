import {
  MaputoDistrictId,
  OccurrenceStatus,
  PriorityLevel,
  ShiftType,
} from '../types';
import { hydrateDatabase } from '../db/indexedDb';
import {
  buildCrimeDistribution,
  buildNeighborhoodRanking,
  buildPublicOccurrenceView,
  computeKpis,
  computePatrolRecommendations,
  DEFAULT_FILTERS,
  filterOccurrences,
} from '../utils/intelligence';

export interface MockApiResponse {
  status: number;
  statusText: string;
  latencyMs: number;
  endpoint: string;
  method: string;
  timestamp: string;
  headers: Record<string, string>;
  body: unknown;
}

export interface ApiEndpointDefinition {
  id: string;
  method: 'GET' | 'POST' | 'PATCH';
  path: string;
  summary: string;
  description: string;
  sampleParams?: string;
  sampleBody?: string;
}

export const API_ENDPOINTS: ApiEndpointDefinition[] = [
  {
    id: 'list-occ',
    method: 'GET',
    path: '/api/v1/occurrences',
    summary: 'Listar ocorrências com filtros',
    description: 'Retorna ocorrências armazenadas no IndexedDB com suporte a filtros por distrito, estado, prioridade e turno.',
    sampleParams: '?district=KaMpfumo&status=BO_OPEN',
  },
  {
    id: 'pre-reg',
    method: 'POST',
    path: '/api/v1/occurrences/pre-register',
    summary: 'Submeter pré-ocorrência',
    description: 'Regista uma nova pré-ocorrência cidadã e gera protocolo MPZ-2026-XXXX.',
    sampleBody: JSON.stringify(
      {
        crimeTypeId: 'ct-furto',
        district: 'KaMpfumo',
        neighborhood: 'Polana Cimento A',
        referencePoint: 'Av. Julius Nyerere (simulado)',
        description: 'Teste via API Playground local.',
        perceivedUrgency: 'Média',
        isAnonymous: true,
      },
      null,
      2
    ),
  },
  {
    id: 'validate-bo',
    method: 'PATCH',
    path: '/api/v1/occurrences/{protocol}/validate',
    summary: 'Validar pré-ocorrência em BO Oficial',
    description: 'Converte um protocolo MPZ em BO-MPZ oficial na esquadra e dispara webhook local bo.validated.',
    sampleParams: 'MPZ-2026-XXXX',
    sampleBody: JSON.stringify(
      {
        stationId: 'st-2',
        priority: 'HIGH',
        officerName: 'Ag. Helena Matusse',
      },
      null,
      2
    ),
  },
  {
    id: 'public-lookup',
    method: 'GET',
    path: '/api/v1/occurrences/public/{protocol}',
    summary: 'Consulta pública mascarada',
    description: 'Retorna exclusivamente estado, distrito, categoria, esquadra e prazo — zero dados pessoais.',
    sampleParams: 'MPZ-2026-XXXX',
  },
  {
    id: 'intel-summary',
    method: 'GET',
    path: '/api/v1/intelligence/summary',
    summary: 'Resumo de inteligência policial',
    description: 'Retorna KPIs dinâmicos, distribuição por tipologia e ranking de bairros.',
    sampleParams: '?period=30d',
  },
  {
    id: 'patrol-rec',
    method: 'GET',
    path: '/api/v1/patrols/recommendations',
    summary: 'Recomendações de patrulha',
    description: 'Executa a heurística descritiva transparente com os pesos configurados localmente.',
    sampleParams: '?limit=5',
  },
];

export interface MockApiHandlers {
  onCreatePreOccurrence?: (body: Record<string, unknown>) => Promise<unknown>;
  onValidateOccurrence?: (protocol: string, body: Record<string, unknown>) => Promise<unknown>;
}

export async function invokeMockApi(
  endpointId: string,
  opts: { params?: string; bodyJson?: string; apiKey?: string },
  handlers?: MockApiHandlers
): Promise<MockApiResponse> {
  const started = performance.now();
  await new Promise((r) => setTimeout(r, 12 + Math.floor(Math.random() * 28)));

  const wrap = (method: string, endpoint: string, status: number, statusText: string, body: unknown): MockApiResponse => ({
    status,
    statusText,
    latencyMs: Math.max(4, Math.round(performance.now() - started)),
    endpoint,
    method,
    timestamp: new Date().toISOString(),
    headers: {
      'content-type': 'application/json; charset=utf-8',
      'x-pdi-gateway': 'local-indexeddb-poc',
      'x-pdi-auth': opts.apiKey ? 'api-key-provided' : 'session-local',
    },
    body,
  });

  const db = await hydrateDatabase();
  const q = new URLSearchParams((opts.params ?? '').replace(/^\?/, ''));

  switch (endpointId) {
    case 'list-occ': {
      const filters = {
        ...DEFAULT_FILTERS,
        period: (q.get('period') as '7d' | '30d' | '90d' | 'all') || 'all',
        district: (q.get('district') as MaputoDistrictId) || 'ALL',
        status: (q.get('status') as OccurrenceStatus) || 'ALL',
        priority: (q.get('priority') as PriorityLevel) || 'ALL',
        shift: (q.get('shift') as ShiftType) || 'ALL',
      };
      const items = filterOccurrences(db.occurrences, filters);
      return wrap('GET', `/api/v1/occurrences${opts.params ?? ''}`, 200, 'OK', {
        total: items.length,
        data: items.slice(0, 20).map((o) => ({
          protocol: o.protocol,
          boNumber: o.boNumber ?? null,
          district: o.district,
          neighborhood: o.neighborhood,
          status: o.status,
          priority: o.priority,
          shift: o.shift,
          occurredAt: o.occurredAt,
        })),
        truncated: items.length > 20,
      });
    }

    case 'pre-reg': {
      let parsed: Record<string, unknown>;
      try {
        parsed = JSON.parse(opts.bodyJson || '{}');
      } catch {
        return wrap('POST', '/api/v1/occurrences/pre-register', 400, 'Bad Request', {
          error: 'Corpo JSON inválido.',
        });
      }
      if (!parsed.district || !parsed.description) {
        return wrap('POST', '/api/v1/occurrences/pre-register', 422, 'Unprocessable Entity', {
          error: 'Campos obrigatórios: district, description.',
        });
      }
      if (handlers?.onCreatePreOccurrence) {
        const created = await handlers.onCreatePreOccurrence(parsed);
        return wrap('POST', '/api/v1/occurrences/pre-register', 201, 'Created', created);
      }
      return wrap('POST', '/api/v1/occurrences/pre-register', 501, 'Not Implemented', { error: 'Handler indisponível.' });
    }

    case 'validate-bo': {
      const protocol = (opts.params || '').trim().toUpperCase();
      if (!protocol) {
        return wrap('PATCH', '/api/v1/occurrences/{protocol}/validate', 400, 'Bad Request', {
          error: 'Indique um número de protocolo MPZ-2026-XXXX.',
        });
      }
      let parsed: Record<string, unknown>;
      try {
        parsed = JSON.parse(opts.bodyJson || '{}');
      } catch {
        return wrap('PATCH', `/api/v1/occurrences/${protocol}/validate`, 400, 'Bad Request', {
          error: 'Corpo JSON inválido.',
        });
      }
      if (handlers?.onValidateOccurrence) {
        try {
          const result = await handlers.onValidateOccurrence(protocol, parsed);
          return wrap('PATCH', `/api/v1/occurrences/${protocol}/validate`, 200, 'OK', result);
        } catch (err) {
          return wrap('PATCH', `/api/v1/occurrences/${protocol}/validate`, 404, 'Not Found', {
            error: err instanceof Error ? err.message : 'Protocolo não encontrado.',
          });
        }
      }
      return wrap('PATCH', `/api/v1/occurrences/${protocol}/validate`, 501, 'Not Implemented', { error: 'Handler indisponível.' });
    }

    case 'public-lookup': {
      const code = (opts.params || '').trim().toUpperCase();
      const target = db.occurrences.find(
        (o) => o.protocol.toUpperCase() === code || (o.boNumber && o.boNumber.toUpperCase() === code)
      );
      if (!target) {
        return wrap('GET', `/api/v1/occurrences/public/${code || 'UNKNOWN'}`, 404, 'Not Found', {
          error: 'Nenhum protocolo encontrado com o código indicado.',
        });
      }
      return wrap(
        'GET',
        `/api/v1/occurrences/public/${code}`,
        200,
        'OK',
        buildPublicOccurrenceView(target, db.crimeTypes, db.stations)
      );
    }

    case 'intel-summary': {
      const period = (q.get('period') as '7d' | '30d' | '90d' | 'all') || '30d';
      const filters = { ...DEFAULT_FILTERS, period };
      const filtered = filterOccurrences(db.occurrences, filters);
      return wrap('GET', `/api/v1/intelligence/summary${opts.params ?? ''}`, 200, 'OK', {
        period,
        kpis: computeKpis(db.occurrences, filtered, filters),
        crimeDistribution: buildCrimeDistribution(filtered, db.crimeTypes).slice(0, 6),
        topNeighborhoods: buildNeighborhoodRanking(filtered, 5),
      });
    }

    case 'patrol-rec': {
      const limit = Math.min(10, Math.max(1, Number(q.get('limit') || 5)));
      const recs = computePatrolRecommendations(
        db.occurrences,
        db.crimeTypes,
        db.settings.patrolWeights,
        limit
      );
      return wrap('GET', `/api/v1/patrols/recommendations?limit=${limit}`, 200, 'OK', {
        formula: 'Score = (Frequencia * Peso_Freq) + (Gravidade_Media * Peso_Grav) + (Horas_Sem_Ronda * Peso_Cobertura)',
        weights: db.settings.patrolWeights,
        recommendations: recs,
      });
    }

    default:
      return wrap('GET', endpointId, 404, 'Not Found', { error: 'Endpoint desconhecido.' });
  }
}

export function buildOpenApiSpec(): Record<string, unknown> {
  return {
    openapi: '3.0.3',
    info: {
      title: 'Polícia Digital & Inteligência — Maputo API',
      version: '1.0.0-poc',
      description: 'Especificação OpenAPI 3.0 para futura migração do MockApiService (IndexedDB) para backend institucional.',
    },
    servers: [{ url: '/api/v1', description: 'Local Gateway (PoC Browser / IndexedDB)' }],
    paths: {
      '/occurrences': {
        get: {
          summary: 'Lista ocorrências filtráveis',
          parameters: [
            { name: 'period', in: 'query', schema: { type: 'string', enum: ['7d', '30d', '90d', 'all'] } },
            { name: 'district', in: 'query', schema: { type: 'string' } },
            { name: 'status', in: 'query', schema: { type: 'string' } },
            { name: 'priority', in: 'query', schema: { type: 'string' } },
          ],
          responses: { '200': { description: 'Lista paginada de ocorrências' } },
        },
      },
      '/occurrences/pre-register': {
        post: {
          summary: 'Regista uma pré-ocorrência cidadã',
          responses: { '201': { description: 'Pré-ocorrência criada com protocolo MPZ' } },
        },
      },
      '/occurrences/{protocol}/validate': {
        patch: {
          summary: 'Converte pré-ocorrência em BO Oficial',
          parameters: [{ name: 'protocol', in: 'path', required: true, schema: { type: 'string' } }],
          responses: { '200': { description: 'BO oficial validado' }, '404': { description: 'Protocolo não encontrado' } },
        },
      },
      '/occurrences/public/{protocol}': {
        get: {
          summary: 'Consulta pública estritamente mascarada',
          parameters: [{ name: 'protocol', in: 'path', required: true, schema: { type: 'string' } }],
          responses: { '200': { description: 'Estado público sem PII' } },
        },
      },
      '/intelligence/summary': {
        get: {
          summary: 'Resumo de KPIs e distribuição criminal',
          responses: { '200': { description: 'Resumo agregado' } },
        },
      },
      '/patrols/recommendations': {
        get: {
          summary: 'Recomendações transparentes de alocação de patrulhas',
          responses: { '200': { description: 'Top setores prioritários' } },
        },
      },
    },
  };
}
