export enum UserRole {
  CITIZEN = 'CITIZEN',
  OFFICER = 'OFFICER',
  INVESTIGATOR = 'INVESTIGATOR',
  COMMANDER = 'COMMANDER',
  AUDITOR = 'AUDITOR',
}

export enum OccurrenceStatus {
  PRE_OCCURRENCE = 'PRE_OCCURRENCE',
  BO_OPEN = 'BO_OPEN',
  UNDER_INVESTIGATION = 'UNDER_INVESTIGATION',
  FORWARDED = 'FORWARDED',
  ARCHIVED = 'ARCHIVED',
}

export enum PriorityLevel {
  LOW = 'LOW',
  MEDIUM = 'MEDIUM',
  HIGH = 'HIGH',
  CRITICAL = 'CRITICAL',
}

export enum ShiftType {
  MORNING = 'MORNING',   // 06h–14h
  AFTERNOON = 'AFTERNOON', // 14h–22h
  NIGHT = 'NIGHT',       // 22h–06h
}

export enum MaputoDistrictId {
  KAMPFUMO = 'KaMpfumo',
  NLHAMANKULU = 'Nlhamankulu',
  KAMAXAKENI = 'KaMaxakeni',
  KAMAVOTA = 'KaMavota',
  KAMUBUKWANA = 'KaMubukwana',
  KATEMBE = 'KaTembe',
  KANYAKA = 'KaNyaka',
}

export type AppView =
  | 'intelligence'
  | 'citizen-wizard'
  | 'triage'
  | 'cases'
  | 'public-lookup'
  | 'civic'
  | 'apis'
  | 'settings';

export type IdentityDocType = 'BI' | 'Passaporte' | 'DIRE' | 'Carta de Condução';

export interface DemoUser {
  id: string;
  name: string;
  badge?: string;
  role: UserRole;
  email: string;
  stationId?: string;
  passwordDemo: string;
}

export interface CrimeType {
  id: string;
  code: string;
  name: string;
  severity: 1 | 2 | 3 | 4 | 5;
  slaHours: number;
  color: string;
  active: boolean;
}

export interface PoliceStation {
  id: string;
  code: string;
  name: string;
  district: MaputoDistrictId;
  neighborhood: string;
  lat: number;
  lng: number;
  active: boolean;
}

export interface AttachmentMeta {
  id: string;
  occurrenceId: string;
  fileName: string;
  mimeType: string;
  sizeBytes: number;
  sha256: string;
  addedAt: string;
  addedBy: string;
}

export interface OperationalEntity {
  id: string;
  occurrenceId: string;
  type: 'SUSPECT' | 'VEHICLE' | 'ITEM' | 'EVIDENCE';
  label: string;
  identifier: string; // e.g. plate, serial, masked ID
  description: string;
  status: string;
  addedAt: string;
  addedBy: string;
}

export interface DiligenceEntry {
  id: string;
  occurrenceId: string;
  kind: 'DISPATCH' | 'HEARING' | 'FORENSICS' | 'STATUS_CHANGE' | 'NOTE' | 'VALIDATION';
  title: string;
  details: string;
  authorName: string;
  authorRole: UserRole;
  createdAt: string;
  isPublicUpdate: boolean;
}

export interface AuditLogEntry {
  id: string;
  sequence: number;
  occurrenceId?: string;
  action: string;
  entityType: string;
  actorName: string;
  actorRole: UserRole;
  summary: string;
  timestamp: string;
  prevHash: string;
  hash: string;
}

export interface Occurrence {
  id: string;
  protocol: string;       // MPZ-2026-XXXX
  boNumber?: string;      // BO-MPZ-2026-XXXX
  verificationCode: string;
  crimeTypeId: string;
  status: OccurrenceStatus;
  priority: PriorityLevel;
  perceivedUrgency: 'Baixa' | 'Média' | 'Alta' | 'Emergência';
  shift: ShiftType;
  occurredAt: string;     // ISO
  createdAt: string;      // ISO
  validatedAt?: string;   // ISO
  updatedAt: string;      // ISO
  district: MaputoDistrictId;
  neighborhood: string;
  referencePoint: string;
  lat: number;
  lng: number;
  description: string;
  publicSummary: string;
  estimatedDeadlineHours: number;
  // Sensitive fields (never exposed in public lookup or civil society view)
  isAnonymous: boolean;
  reporterName: string;
  reporterPhone: string;
  reporterDocType?: IdentityDocType;
  reporterDocNumber?: string;
  identityVerified?: boolean;
  assignedStationId?: string;
  assignedOfficerId?: string;
  assignedOfficerName?: string;
  declarantSignatureDataUrl?: string;
  officerSignatureDataUrl?: string;
  internalNotes?: string;
  createdByUserId?: string;
  synced: boolean;
}

export interface WebhookConfig {
  id: string;
  name: string;
  event: 'pre_occurrence.created' | 'bo.validated' | 'case.critical_opened' | 'case.status_changed';
  targetUrl: string;
  active: boolean;
  createdAt: string;
}

export interface WebhookDeliveryLog {
  id: string;
  webhookId: string;
  webhookName: string;
  event: string;
  payloadSummary: string;
  statusCode: number;
  deliveredAt: string;
  latencyMs: number;
}

export interface ApiKeyRecord {
  id: string;
  name: string;
  prefix: string;
  keyPreview: string;
  createdAt: string;
  revoked: boolean;
  lastUsedAt?: string;
}

export interface SyncQueueItem {
  id: string;
  operation: 'CREATE' | 'UPDATE' | 'DELETE';
  entity: string;
  label: string;
  createdAt: string;
  synced: boolean;
}

export interface PatrolWeights {
  frequencyWeight: number;   // 0..5
  severityWeight: number;    // 0..5
  coverageGapWeight: number; // 0..5
}

export interface ThermalPrinterSettings {
  widthMm: 58 | 80;
  headerLine1: string;
  headerLine2: string;
  includeQr: boolean;
  footerText: string;
}

export interface AppSettings {
  id: 'default';
  institutionName: string;
  subUnitName: string;
  accentColor: '#1D4ED8' | '#0F172A' | '#0369A1' | '#1E3A8A';
  footerNotice: string;
  patrolWeights: PatrolWeights;
  thermalPrinter: ThermalPrinterSettings;
}

export interface FilterState {
  period: '7d' | '30d' | '90d' | 'all';
  district: MaputoDistrictId | 'ALL';
  neighborhood: string | 'ALL';
  crimeTypeId: string | 'ALL';
  shift: ShiftType | 'ALL';
  status: OccurrenceStatus | 'ALL';
  priority: PriorityLevel | 'ALL';
  search: string;
}

export interface PatrolRecommendation {
  rank: number;
  district: MaputoDistrictId;
  neighborhood: string;
  recommendedShift: ShiftType;
  timeWindow: string;
  occurrenceCount: number;
  avgSeverity: number;
  hoursSinceLastPatrol: number;
  score: number;
  suggestedOfficers: number;
  rationale: string;
}

export interface PublicOccurrenceView {
  protocol: string;
  boNumber?: string;
  status: OccurrenceStatus;
  statusLabel: string;
  district: MaputoDistrictId;
  crimeCategory: string;
  registeredAt: string;
  lastPublicUpdateAt: string;
  stationName: string;
  estimatedDeadline: string;
  publicMessage: string;
}

export interface BackupPayload {
  schemaVersion: number;
  exportedAt: string;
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

export const ROLE_LABELS: Record<UserRole, string> = {
  [UserRole.CITIZEN]: 'Cidadão',
  [UserRole.OFFICER]: 'Agente de Esquadra',
  [UserRole.INVESTIGATOR]: 'Investigador',
  [UserRole.COMMANDER]: 'Comandante / Analista',
  [UserRole.AUDITOR]: 'Auditor / Sociedade Civil',
};

export const STATUS_LABELS: Record<OccurrenceStatus, string> = {
  [OccurrenceStatus.PRE_OCCURRENCE]: 'Pré-Ocorrência',
  [OccurrenceStatus.BO_OPEN]: 'BO Aberto',
  [OccurrenceStatus.UNDER_INVESTIGATION]: 'Em Investigação',
  [OccurrenceStatus.FORWARDED]: 'Encaminhado',
  [OccurrenceStatus.ARCHIVED]: 'Arquivado',
};

export const PRIORITY_LABELS: Record<PriorityLevel, string> = {
  [PriorityLevel.LOW]: 'Baixa',
  [PriorityLevel.MEDIUM]: 'Média',
  [PriorityLevel.HIGH]: 'Alta',
  [PriorityLevel.CRITICAL]: 'Crítica',
};

export const SHIFT_LABELS: Record<ShiftType, string> = {
  [ShiftType.MORNING]: 'Manhã (06h–14h)',
  [ShiftType.AFTERNOON]: 'Tarde (14h–22h)',
  [ShiftType.NIGHT]: 'Noite (22h–06h)',
};

export const ROLE_DEFAULT_VIEW: Record<UserRole, AppView> = {
  [UserRole.CITIZEN]: 'citizen-wizard',
  [UserRole.OFFICER]: 'triage',
  [UserRole.INVESTIGATOR]: 'cases',
  [UserRole.COMMANDER]: 'intelligence',
  [UserRole.AUDITOR]: 'civic',
};

export const ROLE_PERMISSIONS: Record<UserRole, AppView[]> = {
  [UserRole.CITIZEN]: ['citizen-wizard', 'public-lookup'],
  [UserRole.OFFICER]: ['triage', 'cases', 'citizen-wizard', 'public-lookup'],
  [UserRole.INVESTIGATOR]: ['cases', 'triage', 'intelligence', 'public-lookup'],
  [UserRole.COMMANDER]: [
    'intelligence',
    'cases',
    'triage',
    'citizen-wizard',
    'public-lookup',
    'civic',
    'apis',
    'settings',
  ],
  [UserRole.AUDITOR]: ['civic', 'public-lookup'],
};
