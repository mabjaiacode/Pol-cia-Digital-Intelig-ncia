import {
  ApiKeyRecord,
  AppSettings,
  AttachmentMeta,
  AuditLogEntry,
  CrimeType,
  DemoUser,
  DiligenceEntry,
  MaputoDistrictId,
  Occurrence,
  OccurrenceStatus,
  OperationalEntity,
  PoliceStation,
  PriorityLevel,
  ShiftType,
  UserRole,
  WebhookConfig,
  WebhookDeliveryLog,
} from '../types';
import { DISTRICT_BY_ID } from './maputoGeo';
import { createAuditEntry } from '../utils/auditChain';
import { sha256Sync } from '../utils/crypto';
import { deriveShiftFromIso } from '../utils/intelligence';

// Deterministic PRNG (Mulberry32) so seed dataset is reproducible and rich
function createRng(seed = 20260419): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export const DEFAULT_SETTINGS: AppSettings = {
  id: 'default',
  institutionName: 'Polícia Digital & Inteligência — Maputo',
  subUnitName: 'Comando Operacional Municipal (PoC)',
  accentColor: '#1D4ED8',
  footerNotice:
    'PoC de Demonstração — Todos os registos iniciais, entidades, suspeitos e dados estatísticos são fictícios e armazenados localmente neste navegador.',
  patrolWeights: {
    frequencyWeight: 2.5,
    severityWeight: 3.0,
    coverageGapWeight: 1.2,
  },
  thermalPrinter: {
    widthMm: 58,
    headerLine1: 'PDI - MAPUTO',
    headerLine2: 'COMPROVATIVO DE OCORRENCIA',
    includeQr: true,
    footerText: 'PoC Demonstracao - Dados ficticios',
  },
};

export const SEED_CRIME_TYPES: CrimeType[] = [
  { id: 'ct-furto', code: 'FRT', name: 'Furto na via pública', severity: 2, slaHours: 48, color: '#1D4ED8', active: true },
  { id: 'ct-roubo', code: 'ROB', name: 'Roubo com ameaça', severity: 4, slaHours: 24, color: '#B91C1C', active: true },
  { id: 'ct-viatura', code: 'VTR', name: 'Furto/Subtracção de viatura', severity: 4, slaHours: 12, color: '#991B1B', active: true },
  { id: 'ct-arromb', code: 'ARB', name: 'Arrombamento residencial/comercial', severity: 3, slaHours: 36, color: '#B45309', active: true },
  { id: 'ct-burla', code: 'BRL', name: 'Burla digital / Carteira móvel', severity: 3, slaHours: 72, color: '#0369A1', active: true },
  { id: 'ct-acidente', code: 'ACD', name: 'Acidente de viação com fuga', severity: 4, slaHours: 16, color: '#C2410C', active: true },
  { id: 'ct-desordem', code: 'DSR', name: 'Perturbação da ordem pública', severity: 2, slaHours: 24, color: '#475569', active: true },
  { id: 'ct-dano', code: 'DAN', name: 'Dano / Vandalismo patrimonial', severity: 2, slaHours: 48, color: '#64748B', active: true },
  { id: 'ct-violencia', code: 'VLD', name: 'Violência doméstica', severity: 5, slaHours: 6, color: '#7F1D1D', active: true },
  { id: 'ct-estupef', code: 'EST', name: 'Posse / Tráfico suspeito', severity: 4, slaHours: 24, color: '#0F172A', active: true },
];

export const SEED_STATIONS: PoliceStation[] = [
  { id: 'st-1', code: '1.ª ESQ', name: '1.ª Esquadra — Baixa / Central', district: MaputoDistrictId.KAMPFUMO, neighborhood: 'Central A', lat: -25.9708, lng: 32.5732, active: true },
  { id: 'st-2', code: '2.ª ESQ', name: '2.ª Esquadra — Polana Cimento', district: MaputoDistrictId.KAMPFUMO, neighborhood: 'Polana Cimento A', lat: -25.9642, lng: 32.5931, active: true },
  { id: 'st-3', code: '3.ª ESQ', name: '3.ª Esquadra — Alto Maé / Nlhamankulu', district: MaputoDistrictId.NLHAMANKULU, neighborhood: 'Alto Maé B', lat: -25.9554, lng: 32.5678, active: true },
  { id: 'st-4', code: '4.ª ESQ', name: '4.ª Esquadra — Xipamanine', district: MaputoDistrictId.NLHAMANKULU, neighborhood: 'Xipamanine', lat: -25.9462, lng: 32.5585, active: true },
  { id: 'st-5', code: '5.ª ESQ', name: '5.ª Esquadra — Maxaquene', district: MaputoDistrictId.KAMAXAKENI, neighborhood: 'Maxaquene A', lat: -25.9361, lng: 32.5972, active: true },
  { id: 'st-6', code: '6.ª ESQ', name: '6.ª Esquadra — Hulene / Mavalane', district: MaputoDistrictId.KAMAVOTA, neighborhood: 'Hulene A', lat: -25.9012, lng: 32.6024, active: true },
  { id: 'st-7', code: '7.ª ESQ', name: '7.ª Esquadra — Costa do Sol', district: MaputoDistrictId.KAMAVOTA, neighborhood: 'Costa do Sol', lat: -25.8695, lng: 32.6335, active: true },
  { id: 'st-8', code: '8.ª ESQ', name: '8.ª Esquadra — Zimpeto', district: MaputoDistrictId.KAMUBUKWANA, neighborhood: 'Zimpeto', lat: -25.8554, lng: 32.5682, active: true },
  { id: 'st-9', code: '9.ª ESQ', name: 'Posto Policial — KaTembe Ferry', district: MaputoDistrictId.KATEMBE, neighborhood: 'Incassane', lat: -26.0042, lng: 32.5612, active: true },
  { id: 'st-10', code: '10.ª ESQ', name: 'Posto Policial — Ilha da Inhaca', district: MaputoDistrictId.KANYAKA, neighborhood: 'Inguane', lat: -26.0014, lng: 32.9098, active: true },
];

export const SEED_USERS: DemoUser[] = [
  { id: 'u-cmd', name: 'Com. Armando Cossa', badge: 'CMD-0104', role: UserRole.COMMANDER, email: 'comando.demo@maputo.local', stationId: 'st-1', passwordDemo: 'demo123' },
  { id: 'u-off', name: 'Ag. Helena Matusse', badge: 'AGT-2218', role: UserRole.OFFICER, email: 'esquadra.demo@maputo.local', stationId: 'st-2', passwordDemo: 'demo123' },
  { id: 'u-inv', name: 'Insp. Mateus Nhantumbo', badge: 'INV-0842', role: UserRole.INVESTIGATOR, email: 'investigacao.demo@maputo.local', stationId: 'st-1', passwordDemo: 'demo123' },
  { id: 'u-cit', name: 'Lurdes Chissano (Cidadã)', role: UserRole.CITIZEN, email: 'cidadao.demo@maputo.local', passwordDemo: 'demo123' },
  { id: 'u-aud', name: 'Dr. Tomás Macamo (Observatório)', role: UserRole.AUDITOR, email: 'auditor.demo@maputo.local', passwordDemo: 'demo123' },
];

const FIRST_NAMES = ['Ana', 'Carlos', 'Lúcia', 'João', 'Fátima', 'Bento', 'Sérgio', 'Rosa', 'Paulo', 'Nádia', 'Mateus', 'Celina', 'Rui', 'Marta', 'Dércio', 'Amina'];
const LAST_NAMES = ['Machel', 'Chissano', 'Mondlane', 'Cossa', 'Matusse', 'Sitoe', 'Guebuza', 'Tembe', 'Nhaca', 'Nhampossa', 'Bila', 'Muianga', 'Langa', 'Nuvunga', 'Uamusse', 'Zunguza'];
const OFFICER_NAMES = ['Ag. Helena Matusse', 'Ag. Samuel Bila', 'Ag. Beatriz Langa', 'Ag. Fernando Sitoe', 'Ag. Cremilda Tembe'];
const DESCRIPTIONS: Record<string, string[]> = {
  'ct-furto': [
    'Subtracção de telemóvel e carteira em paragem de chapa durante hora de ponta.',
    'Furto de mala pessoal junto à entrada de estabelecimento comercial sem uso de violência.',
    'Desaparecimento de acessórios de viatura estacionada em via pública iluminada parcialmente.',
  ],
  'ct-roubo': [
    'Abordagem por dois indivíduos não identificados em motorizada com ameaça verbal.',
    'Exigência de bens pessoais no passeio próximo a cruzamento pouco movimentado.',
    'Roubo de mochila e telefone no regresso do trabalho durante o período nocturno.',
  ],
  'ct-viatura': [
    'Desaparecimento de viatura ligeira estacionada junto a condomínio residencial.',
    'Subtracção de motorizada comercial durante entrega no final da tarde.',
  ],
  'ct-arromb': [
    'Sinais de arrombamento na fechadura lateral de estabelecimento comercial durante a madrugada.',
    'Tentativa de entrada forçada pela janela traseira de residência; danos materiais registados.',
  ],
  'ct-burla': [
    'Transferência indevida por carteira móvel após contacto telefónico fraudulento.',
    'Anúncio falso de venda de equipamento electrónico com pagamento antecipado não entregue.',
  ],
  'ct-acidente': [
    'Colisão ligeira seguida de abandono do local pela viatura interveniente.',
    'Embate em estrutura de passeio e gradeamento municipal com fuga imediata.',
  ],
  'ct-desordem': [
    'Ruído excessivo e altercação verbal na via pública após o horário regulamentar.',
    'Concentração com bloqueio parcial do acesso rodoviário secundário.',
  ],
  'ct-dano': [
    'Dano em luminária pública e sinalização de trânsito no cruzamento principal.',
    'Vandalização de vitrine comercial sem subtracção de artigos.',
  ],
  'ct-violencia': [
    'Pedido de apoio urgente por ocorrência de agressão em contexto doméstico.',
    'Comunicação de ameaça reiterada no domicílio; solicitada protecção imediata.',
  ],
  'ct-estupef': [
    'Comunicação comunitária sobre movimentação suspeita recorrente em terreno baldio.',
    'Apreensão preliminar de substância não identificada para perícia laboratorial.',
  ],
};

const DISTRICT_WEIGHTS: Array<{ id: MaputoDistrictId; weight: number }> = [
  { id: MaputoDistrictId.KAMPFUMO, weight: 22 },
  { id: MaputoDistrictId.NLHAMANKULU, weight: 16 },
  { id: MaputoDistrictId.KAMAXAKENI, weight: 15 },
  { id: MaputoDistrictId.KAMAVOTA, weight: 16 },
  { id: MaputoDistrictId.KAMUBUKWANA, weight: 14 },
  { id: MaputoDistrictId.KATEMBE, weight: 10 },
  { id: MaputoDistrictId.KANYAKA, weight: 7 },
];

function pickWeightedDistrict(rng: () => number): MaputoDistrictId {
  const total = DISTRICT_WEIGHTS.reduce((s, d) => s + d.weight, 0);
  let r = rng() * total;
  for (const d of DISTRICT_WEIGHTS) {
    r -= d.weight;
    if (r <= 0) return d.id;
  }
  return MaputoDistrictId.KAMPFUMO;
}

export interface FullSeedBundle {
  occurrences: Occurrence[];
  diligences: DiligenceEntry[];
  attachments: AttachmentMeta[];
  entities: OperationalEntity[];
  auditLogs: AuditLogEntry[];
  crimeTypes: CrimeType[];
  stations: PoliceStation[];
  users: DemoUser[];
  webhooks: WebhookConfig[];
  webhookLogs: WebhookDeliveryLog[];
  apiKeys: ApiKeyRecord[];
  settings: AppSettings;
}

export function generateSeedData(referenceNowMs = Date.now()): FullSeedBundle {
  const rng = createRng(20260419);
  const occurrences: Occurrence[] = [];
  const diligences: DiligenceEntry[] = [];
  const attachments: AttachmentMeta[] = [];
  const entities: OperationalEntity[] = [];
  const auditLogs: AuditLogEntry[] = [];

  const totalCount = 84;
  const usedProtocols = new Set<string>();
  const usedBos = new Set<string>();

  for (let i = 0; i < totalCount; i++) {
    const districtId = pickWeightedDistrict(rng);
    const geo = DISTRICT_BY_ID[districtId];
    const neighborhood = geo.neighborhoods[Math.floor(rng() * geo.neighborhoods.length)];
    const refPoint = geo.defaultReferencePoints[Math.floor(rng() * geo.defaultReferencePoints.length)];

    // Spread across the last 90 days with slight bias toward evening/night peak hours
    const daysAgo = rng() * 89;
    const hourPick = rng();
    const hour =
      hourPick < 0.2
        ? 6 + Math.floor(rng() * 8) // Morning
        : hourPick < 0.62
        ? 14 + Math.floor(rng() * 8) // Afternoon peak
        : rng() < 0.72
        ? 22 + Math.floor(rng() * 2) // Late evening
        : Math.floor(rng() * 6); // Early morning
    const minute = Math.floor(rng() * 60);
    const occDate = new Date(referenceNowMs - daysAgo * 86400_000);
    occDate.setHours(hour, minute, 0, 0);
    const occurredAt = occDate.toISOString();

    const createdDate = new Date(occDate.getTime() + (0.3 + rng() * 3.5) * 3600_000);
    const createdAt = new Date(Math.min(createdDate.getTime(), referenceNowMs - 600_000)).toISOString();

    const crime = SEED_CRIME_TYPES[Math.floor(rng() * SEED_CRIME_TYPES.length)];
    const stationPool = SEED_STATIONS.filter((s) => s.district === districtId);
    const station = stationPool.length > 0 ? stationPool[Math.floor(rng() * stationPool.length)] : SEED_STATIONS[0];

    // Status distribution
    const stRoll = rng();
    let status: OccurrenceStatus;
    if (stRoll < 0.2) status = OccurrenceStatus.PRE_OCCURRENCE;
    else if (stRoll < 0.42) status = OccurrenceStatus.BO_OPEN;
    else if (stRoll < 0.68) status = OccurrenceStatus.UNDER_INVESTIGATION;
    else if (stRoll < 0.85) status = OccurrenceStatus.FORWARDED;
    else status = OccurrenceStatus.ARCHIVED;

    // Priority derived from crime severity + slight randomness
    const pRoll = crime.severity + (rng() > 0.78 ? 1 : rng() < 0.2 ? -1 : 0);
    const priority =
      pRoll >= 5
        ? PriorityLevel.CRITICAL
        : pRoll === 4
        ? PriorityLevel.HIGH
        : pRoll === 3
        ? PriorityLevel.MEDIUM
        : PriorityLevel.LOW;

    let protoNum = 1000 + i * 73 + Math.floor(rng() * 50);
    while (usedProtocols.has(`MPZ-2026-${protoNum}`)) protoNum++;
    const protocol = `MPZ-2026-${String(protoNum).slice(-4)}`;
    usedProtocols.add(protocol);

    const isValidated = status !== OccurrenceStatus.PRE_OCCURRENCE;
    let boNumber: string | undefined;
    let validatedAt: string | undefined;
    if (isValidated) {
      let boSeq = 3000 + i * 41;
      while (usedBos.has(`BO-MPZ-2026-${boSeq}`)) boSeq++;
      boNumber = `BO-MPZ-2026-${String(boSeq).slice(-4)}`;
      usedBos.add(boNumber);
      const valMs = new Date(createdAt).getTime() + (0.5 + rng() * 14) * 3600_000;
      validatedAt = new Date(Math.min(valMs, referenceNowMs - 180_000)).toISOString();
    }

    const updatedAt = validatedAt
      ? new Date(Math.min(new Date(validatedAt).getTime() + rng() * 24 * 3600_000, referenceNowMs)).toISOString()
      : createdAt;

    const reporterFull = `${FIRST_NAMES[Math.floor(rng() * FIRST_NAMES.length)]} ${LAST_NAMES[Math.floor(rng() * LAST_NAMES.length)]}`;
    const isAnonymous = rng() < 0.16;
    const descPool = DESCRIPTIONS[crime.id] ?? DESCRIPTIONS['ct-furto'];
    const description = descPool[Math.floor(rng() * descPool.length)];
    const officerName = OFFICER_NAMES[Math.floor(rng() * OFFICER_NAMES.length)];

    const latJitter = districtId === MaputoDistrictId.KANYAKA ? (rng() - 0.5) * 0.028 : (rng() - 0.5) * 0.024;
    const lngJitter = districtId === MaputoDistrictId.KANYAKA ? (rng() - 0.5) * 0.018 : (rng() - 0.5) * 0.026;

    const id = `occ-${i + 1}`;
    const verificationCode = sha256Sync(protocol).slice(0, 6).toUpperCase();

    const occ: Occurrence = {
      id,
      protocol,
      boNumber,
      verificationCode,
      crimeTypeId: crime.id,
      status,
      priority,
      perceivedUrgency:
        priority === PriorityLevel.CRITICAL
          ? 'Emergência'
          : priority === PriorityLevel.HIGH
          ? 'Alta'
          : priority === PriorityLevel.MEDIUM
          ? 'Média'
          : 'Baixa',
      shift: deriveShiftFromIso(occurredAt),
      occurredAt,
      createdAt,
      validatedAt,
      updatedAt,
      district: districtId,
      neighborhood,
      referencePoint: refPoint,
      lat: Number((geo.centerLat + latJitter).toFixed(5)),
      lng: Number((geo.centerLng + lngJitter).toFixed(5)),
      description,
      publicSummary: isValidated
        ? `Ocorrência validada e encaminhada sob responsabilidade da ${station.name}.`
        : 'Pré-ocorrência recebida. Aguarda conferência presencial de identidade na esquadra.',
      estimatedDeadlineHours: crime.slaHours,
      isAnonymous,
      reporterName: isAnonymous ? 'Declarante com anonimato parcial' : reporterFull,
      reporterPhone: isAnonymous ? 'Protegido' : `+258 8${4 + (i % 4)} ${100 + ((i * 17) % 899)} ${200 + ((i * 31) % 799)}`,
      reporterDocType: isValidated ? (i % 5 === 0 ? 'Passaporte' : i % 7 === 0 ? 'DIRE' : 'BI') : undefined,
      reporterDocNumber: isValidated ? `110100${String(100000 + i * 791).slice(-6)}M` : undefined,
      identityVerified: isValidated,
      assignedStationId: station.id,
      assignedOfficerId: isValidated ? 'u-off' : undefined,
      assignedOfficerName: isValidated ? officerName : undefined,
      internalNotes: isValidated ? 'Registo fictício criado para avaliação da PoC. Nenhuma pessoa real envolvida.' : undefined,
      createdByUserId: 'u-cit',
      synced: true,
    };

    occurrences.push(occ);

    // Seed initial diligences
    diligences.push({
      id: `dil-${i}-1`,
      occurrenceId: id,
      kind: 'NOTE',
      title: 'Pré-ocorrência submetida pelo canal digital',
      details: `Protocolo ${protocol} registado em ${districtId} (${neighborhood}) com código de verificação ${verificationCode}.`,
      authorName: isAnonymous ? 'Cidadão (Anonimato Parcial)' : reporterFull,
      authorRole: UserRole.CITIZEN,
      createdAt,
      isPublicUpdate: true,
    });

    if (isValidated && validatedAt) {
      diligences.push({
        id: `dil-${i}-2`,
        occurrenceId: id,
        kind: 'VALIDATION',
        title: `Convertida em BO Oficial (${boNumber})`,
        details: `Conferência de identidade realizada na ${station.name}. Atribuída ao turno ${occ.shift}.`,
        authorName: officerName,
        authorRole: UserRole.OFFICER,
        createdAt: validatedAt,
        isPublicUpdate: true,
      });
    }

    if (status === OccurrenceStatus.UNDER_INVESTIGATION || status === OccurrenceStatus.FORWARDED) {
      diligences.push({
        id: `dil-${i}-3`,
        occurrenceId: id,
        kind: 'DISPATCH',
        title: 'Despacho para equipa de investigação',
        details: 'Solicitada recolha de imagens nas proximidades e oitiva complementar do declarante.',
        authorName: 'Insp. Mateus Nhantumbo',
        authorRole: UserRole.INVESTIGATOR,
        createdAt: updatedAt,
        isPublicUpdate: false,
      });
    }

    // Seed simulated attachment metadata for ~35% of cases
    if (i % 3 === 0) {
      attachments.push({
        id: `att-${i}-1`,
        occurrenceId: id,
        fileName: `evidencia_demo_${protocol.slice(-4)}.jpg`,
        mimeType: 'image/jpeg',
        sizeBytes: 245000 + (i * 18341) % 850000,
        sha256: sha256Sync(`att:${protocol}:${i}`),
        addedAt: createdAt,
        addedBy: isAnonymous ? 'Cidadão' : reporterFull,
      });
    }

    // Seed fictional linked operational entities for ~40% of validated cases
    if (isValidated && i % 2 === 0) {
      entities.push({
        id: `ent-${i}-1`,
        occurrenceId: id,
        type: i % 4 === 0 ? 'VEHICLE' : i % 6 === 0 ? 'SUSPECT' : 'ITEM',
        label:
          i % 4 === 0
            ? 'Viatura Ligeira (Fictícia)'
            : i % 6 === 0
            ? `Suspeito Não Identificado #${i + 1}`
            : 'Equipamento Electrónico / Bem',
        identifier:
          i % 4 === 0
            ? `MPM-${100 + i}-MC`
            : i % 6 === 0
            ? `REF-FIC-${String(i + 1).padStart(3, '0')}`
            : `IMEI-DEMO-${String(10000 + i * 7)}`,
        description:
          i % 4 === 0
            ? 'Cor cinzenta, avistada nas proximidades do ponto de referência.'
            : i % 6 === 0
            ? 'Perfil descritivo fictício apenas para demonstração do módulo de vínculos.'
            : 'Bem declarado como subtraído ou danificado no relato inicial.',
        status: i % 6 === 0 ? 'Em verificação' : 'Registado',
        addedAt: validatedAt ?? createdAt,
        addedBy: officerName,
      });
    }
  }

  // Sort occurrences newest first
  occurrences.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());

  // Build hash-chained initial audit log (latest 15 events + genesis)
  let prev: AuditLogEntry | undefined;
  const genesis = createAuditEntry({
    id: 'aud-0',
    action: 'SYSTEM_SEED',
    entityType: 'DATABASE',
    actorName: 'Sistema PoC Local',
    actorRole: UserRole.COMMANDER,
    summary: `Base local inicializada com ${occurrences.length} ocorrências fictícias em 7 distritos de Maputo.`,
    timestamp: new Date(referenceNowMs - 90 * 86400_000).toISOString(),
  });
  auditLogs.push(genesis);
  prev = genesis;

  const sampleForAudit = [...occurrences].slice(0, 12).reverse();
  sampleForAudit.forEach((occ, idx) => {
    const entry = createAuditEntry({
      previous: prev,
      id: `aud-${idx + 1}`,
      occurrenceId: occ.id,
      action: occ.boNumber ? 'BO_VALIDATED' : 'PRE_OCCURRENCE_CREATED',
      entityType: 'OCCURRENCE',
      actorName: occ.assignedOfficerName ?? occ.reporterName,
      actorRole: occ.boNumber ? UserRole.OFFICER : UserRole.CITIZEN,
      summary: occ.boNumber
        ? `BO ${occ.boNumber} validado a partir do protocolo ${occ.protocol} (${occ.district}).`
        : `Pré-ocorrência ${occ.protocol} submetida em ${occ.district}.`,
      timestamp: occ.validatedAt ?? occ.createdAt,
    });
    auditLogs.push(entry);
    prev = entry;
  });

  const webhooks: WebhookConfig[] = [
    {
      id: 'wh-1',
      name: 'Central de Despacho Municipal (Simulado)',
      event: 'bo.validated',
      targetUrl: 'local://dispatch-center/hooks/bo-validated',
      active: true,
      createdAt: new Date(referenceNowMs - 14 * 86400_000).toISOString(),
    },
    {
      id: 'wh-2',
      name: 'Alerta de Prioridade Crítica (Simulado)',
      event: 'case.critical_opened',
      targetUrl: 'local://command-alert/hooks/critical',
      active: true,
      createdAt: new Date(referenceNowMs - 10 * 86400_000).toISOString(),
    },
  ];

  const webhookLogs: WebhookDeliveryLog[] = [
    {
      id: 'whl-1',
      webhookId: 'wh-1',
      webhookName: 'Central de Despacho Municipal (Simulado)',
      event: 'bo.validated',
      payloadSummary: `{"protocol":"${occurrences[0]?.protocol ?? 'MPZ-2026-1000'}","district":"${occurrences[0]?.district ?? 'KaMpfumo'}"}`,
      statusCode: 200,
      deliveredAt: new Date(referenceNowMs - 3600_000).toISOString(),
      latencyMs: 18,
    },
  ];

  const apiKeys: ApiKeyRecord[] = [
    {
      id: 'key-1',
      name: 'Integração Portal Municipal (Demo)',
      prefix: 'pdi_mpz_',
      keyPreview: 'pdi_mpz_••••7A9F',
      createdAt: new Date(referenceNowMs - 20 * 86400_000).toISOString(),
      revoked: false,
      lastUsedAt: new Date(referenceNowMs - 7200_000).toISOString(),
    },
  ];

  return {
    occurrences,
    diligences,
    attachments,
    entities,
    auditLogs,
    crimeTypes: SEED_CRIME_TYPES,
    stations: SEED_STATIONS,
    users: SEED_USERS,
    webhooks,
    webhookLogs,
    apiKeys,
    settings: DEFAULT_SETTINGS,
  };
}
