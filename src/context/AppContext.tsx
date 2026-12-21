import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import {
  ApiKeyRecord,
  AppSettings,
  AppView,
  AttachmentMeta,
  AuditLogEntry,
  BackupPayload,
  CrimeType,
  DemoUser,
  DiligenceEntry,
  FilterState,
  IdentityDocType,
  MaputoDistrictId,
  Occurrence,
  OccurrenceStatus,
  OperationalEntity,
  PoliceStation,
  PriorityLevel,
  ROLE_DEFAULT_VIEW,
  ROLE_PERMISSIONS,
  SyncQueueItem,
  UserRole,
  WebhookConfig,
  WebhookDeliveryLog,
} from '../types';
import {
  clearStore,
  deleteFromStore,
  exportBackupJson,
  hydrateDatabase,
  importBackupJson,
  putInStore,
  seedDatabase,
} from '../db/indexedDb';
import { DEFAULT_SETTINGS } from '../data/seedData';
import { createAuditEntry } from '../utils/auditChain';
import {
  generateUniqueBoNumber,
  generateUniqueProtocol,
  generateVerificationCode,
} from '../utils/formatters';
import { DEFAULT_FILTERS, deriveShiftFromIso } from '../utils/intelligence';

export interface ToastItem {
  id: string;
  title: string;
  description?: string;
  tone: 'info' | 'success' | 'warning' | 'error';
}

export interface CreatePreOccurrenceInput {
  crimeTypeId: string;
  perceivedUrgency: 'Baixa' | 'Média' | 'Alta' | 'Emergência';
  occurredAt: string;
  district: MaputoDistrictId;
  neighborhood: string;
  referencePoint: string;
  lat: number;
  lng: number;
  description: string;
  isAnonymous: boolean;
  reporterName: string;
  reporterPhone: string;
  attachments: Array<Omit<AttachmentMeta, 'id' | 'occurrenceId' | 'addedAt' | 'addedBy'>>;
}

export interface ValidateOccurrenceInput {
  occurrenceId: string;
  stationId: string;
  officerName: string;
  priority: PriorityLevel;
  docType: IdentityDocType;
  docNumber: string;
  identityVerified: boolean;
  declarantSignatureDataUrl?: string;
  officerSignatureDataUrl?: string;
  internalNotes?: string;
}

interface PrintReportPayload {
  kind: 'occurrence' | 'executive' | 'civic';
  occurrence?: Occurrence;
  title: string;
}

interface AppContextValue {
  ready: boolean;
  activeView: AppView;
  setActiveView: (v: AppView) => void;
  activeUser: DemoUser;
  switchUser: (user: DemoUser) => void;
  switchRoleQuick: (role: UserRole) => void;
  canAccess: (view: AppView) => boolean;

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
  syncQueue: SyncQueueItem[];

  filters: FilterState;
  setFilters: React.Dispatch<React.SetStateAction<FilterState>>;
  resetFilters: () => void;

  selectedCaseId: string | null;
  setSelectedCaseId: (id: string | null) => void;
  openCaseDetail: (id: string) => void;

  toasts: ToastItem[];
  notify: (title: string, description?: string, tone?: ToastItem['tone']) => void;
  dismissToast: (id: string) => void;

  // Modals
  thermalModalOccurrence: Occurrence | null;
  openThermalModal: (occ: Occurrence) => void;
  closeThermalModal: () => void;

  printReport: PrintReportPayload | null;
  openPrintReport: (payload: PrintReportPayload) => void;
  closePrintReport: () => void;

  loginModalOpen: boolean;
  setLoginModalOpen: (open: boolean) => void;

  // Mutations backed by IndexedDB
  createPreOccurrence: (input: CreatePreOccurrenceInput) => Promise<Occurrence>;
  validateOccurrence: (input: ValidateOccurrenceInput) => Promise<Occurrence>;
  updateOccurrenceStatus: (occurrenceId: string, status: OccurrenceStatus, note?: string) => Promise<void>;
  addDiligence: (occurrenceId: string, kind: DiligenceEntry['kind'], title: string, details: string, isPublicUpdate: boolean) => Promise<void>;
  addOperationalEntity: (entity: Omit<OperationalEntity, 'id' | 'addedAt' | 'addedBy'>) => Promise<void>;
  deleteOperationalEntity: (id: string) => Promise<void>;

  saveCrimeType: (ct: CrimeType) => Promise<void>;
  deleteCrimeType: (id: string) => Promise<void>;
  saveStation: (st: PoliceStation) => Promise<void>;
  deleteStation: (id: string) => Promise<void>;
  saveUser: (user: DemoUser) => Promise<void>;
  deleteUser: (id: string) => Promise<void>;
  updateSettings: (next: AppSettings) => Promise<void>;

  saveWebhook: (wh: WebhookConfig) => Promise<void>;
  deleteWebhook: (id: string) => Promise<void>;
  fireWebhookEvent: (event: WebhookConfig['event'], summary: string) => Promise<number>;
  createApiKey: (name: string) => Promise<ApiKeyRecord>;
  revokeApiKey: (id: string) => Promise<void>;

  simulateSyncNow: () => Promise<void>;
  resetDemoData: () => Promise<void>;
  exportBackup: () => Promise<BackupPayload>;
  importBackup: (payload: BackupPayload) => Promise<void>;
}

const SESSION_USER_KEY = 'pdi_maputo_session_user_id';
const AppContext = createContext<AppContextValue | null>(null);

export const AppProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [ready, setReady] = useState(false);
  const [activeView, setActiveViewState] = useState<AppView>('intelligence');
  const [occurrences, setOccurrences] = useState<Occurrence[]>([]);
  const [diligences, setDiligences] = useState<DiligenceEntry[]>([]);
  const [attachments, setAttachments] = useState<AttachmentMeta[]>([]);
  const [entities, setEntities] = useState<OperationalEntity[]>([]);
  const [auditLogs, setAuditLogs] = useState<AuditLogEntry[]>([]);
  const [crimeTypes, setCrimeTypes] = useState<CrimeType[]>([]);
  const [stations, setStations] = useState<PoliceStation[]>([]);
  const [users, setUsers] = useState<DemoUser[]>([]);
  const [webhooks, setWebhooks] = useState<WebhookConfig[]>([]);
  const [webhookLogs, setWebhookLogs] = useState<WebhookDeliveryLog[]>([]);
  const [apiKeys, setApiKeys] = useState<ApiKeyRecord[]>([]);
  const [settings, setSettings] = useState<AppSettings>(DEFAULT_SETTINGS);
  const [syncQueue, setSyncQueue] = useState<SyncQueueItem[]>([]);
  const [activeUserId, setActiveUserId] = useState<string>('u-cmd');

  const [filters, setFilters] = useState<FilterState>(DEFAULT_FILTERS);
  const [selectedCaseId, setSelectedCaseId] = useState<string | null>(null);
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const [thermalModalOccurrence, setThermalModalOccurrence] = useState<Occurrence | null>(null);
  const [printReport, setPrintReport] = useState<PrintReportPayload | null>(null);
  const [loginModalOpen, setLoginModalOpen] = useState(false);

  const auditRef = useRef<AuditLogEntry[]>([]);
  auditRef.current = auditLogs;
  const webhooksRef = useRef<WebhookConfig[]>([]);
  webhooksRef.current = webhooks;

  const notify = useCallback((title: string, description?: string, tone: ToastItem['tone'] = 'info') => {
    const id = `t-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    setToasts((prev) => [...prev.slice(-3), { id, title, description, tone }]);
    window.setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 4200);
  }, []);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const applyHydrated = useCallback((state: Awaited<ReturnType<typeof hydrateDatabase>>) => {
    setOccurrences(state.occurrences);
    setDiligences(state.diligences);
    setAttachments(state.attachments);
    setEntities(state.entities);
    setAuditLogs(state.auditLogs);
    setCrimeTypes(state.crimeTypes);
    setStations(state.stations);
    setUsers(state.users);
    setWebhooks(state.webhooks);
    setWebhookLogs(state.webhookLogs);
    setApiKeys(state.apiKeys);
    setSettings(state.settings);
    setSyncQueue(state.syncQueue);
  }, []);

  useEffect(() => {
    let mounted = true;
    hydrateDatabase()
      .then((state) => {
        if (!mounted) return;
        applyHydrated(state);
        const savedUserId = localStorage.getItem(SESSION_USER_KEY);
        if (savedUserId && state.users.some((u) => u.id === savedUserId)) {
          setActiveUserId(savedUserId);
          const u = state.users.find((x) => x.id === savedUserId)!;
          setActiveViewState(ROLE_DEFAULT_VIEW[u.role]);
        }
        // Apply sober accent CSS variable
        document.documentElement.style.setProperty('--accent-primary', state.settings.accentColor);
        setReady(true);
      })
      .catch((err) => {
        console.error(err);
        if (mounted) {
          notify('Armazenamento local indisponível', 'Verifique se o navegador permite IndexedDB.', 'error');
          setReady(true);
        }
      });
    return () => {
      mounted = false;
    };
  }, [applyHydrated, notify]);

  const activeUser = useMemo(() => {
    return users.find((u) => u.id === activeUserId) ?? users[0] ?? {
      id: 'u-cmd',
      name: 'Com. Armando Cossa',
      role: UserRole.COMMANDER,
      email: 'comando.demo@maputo.local',
      passwordDemo: 'demo123',
    };
  }, [users, activeUserId]);

  const canAccess = useCallback(
    (view: AppView) => ROLE_PERMISSIONS[activeUser.role].includes(view),
    [activeUser.role]
  );

  const setActiveView = useCallback(
    (v: AppView) => {
      if (!ROLE_PERMISSIONS[activeUser.role].includes(v)) {
        notify('Acesso restrito ao perfil actual', 'Altere o perfil no topo para aceder a este módulo.', 'warning');
        return;
      }
      setActiveViewState(v);
    },
    [activeUser.role, notify]
  );

  const switchUser = useCallback(
    (user: DemoUser) => {
      setActiveUserId(user.id);
      localStorage.setItem(SESSION_USER_KEY, user.id);
      if (!ROLE_PERMISSIONS[user.role].includes(activeView)) {
        setActiveViewState(ROLE_DEFAULT_VIEW[user.role]);
      }
      setSelectedCaseId(null);
      notify(`Perfil activo: ${user.name}`, undefined, 'info');
    },
    [activeView, notify]
  );

  const switchRoleQuick = useCallback(
    (role: UserRole) => {
      const candidate = users.find((u) => u.role === role);
      if (candidate) {
        setActiveUserId(candidate.id);
        localStorage.setItem(SESSION_USER_KEY, candidate.id);
        setActiveViewState(ROLE_DEFAULT_VIEW[role]);
        setSelectedCaseId(null);
        notify(`Modo de demonstração alterado`, candidate.name, 'info');
      }
    },
    [users, notify]
  );

  const openCaseDetail = useCallback(
    (id: string) => {
      setSelectedCaseId(id);
      if (ROLE_PERMISSIONS[activeUser.role].includes('cases')) {
        setActiveViewState('cases');
      }
    },
    [activeUser.role]
  );

  const enqueueSync = useCallback(async (operation: SyncQueueItem['operation'], entity: string, label: string) => {
    const item: SyncQueueItem = {
      id: `sq-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      operation,
      entity,
      label,
      createdAt: new Date().toISOString(),
      synced: false,
    };
    await putInStore('syncQueue', item);
    setSyncQueue((prev) => [item, ...prev]);
  }, []);

  const appendAudit = useCallback(
    async (params: {
      occurrenceId?: string;
      action: string;
      entityType: string;
      summary: string;
      actor?: DemoUser;
    }) => {
      const sorted = [...auditRef.current].sort((a, b) => a.sequence - b.sequence);
      const prev = sorted[sorted.length - 1];
      const actor = params.actor ?? activeUser;
      const entry = createAuditEntry({
        previous: prev,
        id: `aud-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        occurrenceId: params.occurrenceId,
        action: params.action,
        entityType: params.entityType,
        actorName: actor.name,
        actorRole: actor.role,
        summary: params.summary,
      });
      await putInStore('auditLogs', entry);
      setAuditLogs((cur) => [...cur, entry]);
    },
    [activeUser]
  );

  const fireWebhookEvent = useCallback(
    async (event: WebhookConfig['event'], summary: string): Promise<number> => {
      const matched = webhooksRef.current.filter((w) => w.active && w.event === event);
      const newLogs: WebhookDeliveryLog[] = [];
      for (const wh of matched) {
        const log: WebhookDeliveryLog = {
          id: `whl-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          webhookId: wh.id,
          webhookName: wh.name,
          event,
          payloadSummary: summary,
          statusCode: 200,
          deliveredAt: new Date().toISOString(),
          latencyMs: 11 + Math.floor(Math.random() * 24),
        };
        await putInStore('webhookLogs', log);
        newLogs.push(log);
      }
      if (newLogs.length > 0) {
        setWebhookLogs((prev) => [...newLogs, ...prev].slice(0, 60));
      }
      return newLogs.length;
    },
    []
  );

  const createPreOccurrence = useCallback(
    async (input: CreatePreOccurrenceInput): Promise<Occurrence> => {
      const usedProtocols = new Set(occurrences.map((o) => o.protocol));
      const protocol = generateUniqueProtocol(usedProtocols);
      const verificationCode = generateVerificationCode();
      const now = new Date().toISOString();
      const crime = crimeTypes.find((c) => c.id === input.crimeTypeId);
      const defaultStation = stations.find((s) => s.district === input.district && s.active) ?? stations[0];

      const priority: PriorityLevel =
        input.perceivedUrgency === 'Emergência'
          ? PriorityLevel.CRITICAL
          : input.perceivedUrgency === 'Alta'
          ? PriorityLevel.HIGH
          : input.perceivedUrgency === 'Média'
          ? PriorityLevel.MEDIUM
          : PriorityLevel.LOW;

      const occ: Occurrence = {
        id: `occ-${Date.now()}`,
        protocol,
        verificationCode,
        crimeTypeId: input.crimeTypeId,
        status: OccurrenceStatus.PRE_OCCURRENCE,
        priority,
        perceivedUrgency: input.perceivedUrgency,
        shift: deriveShiftFromIso(input.occurredAt),
        occurredAt: input.occurredAt,
        createdAt: now,
        updatedAt: now,
        district: input.district,
        neighborhood: input.neighborhood,
        referencePoint: input.referencePoint,
        lat: input.lat,
        lng: input.lng,
        description: input.description,
        publicSummary: 'Pré-ocorrência recebida. Aguarda conferência presencial de identidade na esquadra.',
        estimatedDeadlineHours: crime?.slaHours ?? 48,
        isAnonymous: input.isAnonymous,
        reporterName: input.isAnonymous ? 'Declarante com anonimato parcial' : input.reporterName.trim(),
        reporterPhone: input.isAnonymous ? 'Protegido' : input.reporterPhone.trim(),
        assignedStationId: defaultStation?.id,
        createdByUserId: activeUser.id,
        synced: navigator.onLine,
      };

      await putInStore('occurrences', occ);
      setOccurrences((prev) => [occ, ...prev]);

      // Store attachment metadata locally with SHA-256 hashes
      const createdAtts: AttachmentMeta[] = [];
      for (const att of input.attachments) {
        const meta: AttachmentMeta = {
          ...att,
          id: `att-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          occurrenceId: occ.id,
          addedAt: now,
          addedBy: occ.isAnonymous ? 'Cidadão (Anonimato Parcial)' : occ.reporterName,
        };
        await putInStore('attachments', meta);
        createdAtts.push(meta);
      }
      if (createdAtts.length > 0) {
        setAttachments((prev) => [...createdAtts, ...prev]);
      }

      const initialDil: DiligenceEntry = {
        id: `dil-${Date.now()}-1`,
        occurrenceId: occ.id,
        kind: 'NOTE',
        title: 'Pré-ocorrência submetida pelo cidadão',
        details: `Protocolo ${protocol} gerado localmente em ${occ.district} (${occ.neighborhood}). ${createdAtts.length} anexo(s) com hash SHA-256.`,
        authorName: occ.isAnonymous ? 'Cidadão (Anonimato Parcial)' : occ.reporterName,
        authorRole: UserRole.CITIZEN,
        createdAt: now,
        isPublicUpdate: true,
      };
      await putInStore('diligences', initialDil);
      setDiligences((prev) => [...prev, initialDil]);

      await appendAudit({
        occurrenceId: occ.id,
        action: 'PRE_OCCURRENCE_CREATED',
        entityType: 'OCCURRENCE',
        summary: `Pré-ocorrência ${protocol} criada em ${occ.district} (${occ.neighborhood}).`,
      });

      await fireWebhookEvent(
        'pre_occurrence.created',
        JSON.stringify({ protocol, district: occ.district, priority: occ.priority })
      );
      if (occ.priority === PriorityLevel.CRITICAL) {
        await fireWebhookEvent(
          'case.critical_opened',
          JSON.stringify({ protocol, district: occ.district, category: crime?.name ?? occ.crimeTypeId })
        );
      }
      await enqueueSync('CREATE', 'OCCURRENCE', `Pré-ocorrência ${protocol}`);
      notify('Pré-ocorrência registada', `Protocolo ${protocol} guardado localmente.`, 'success');
      return occ;
    },
    [occurrences, crimeTypes, stations, activeUser.id, appendAudit, fireWebhookEvent, enqueueSync, notify]
  );

  const validateOccurrence = useCallback(
    async (input: ValidateOccurrenceInput): Promise<Occurrence> => {
      const target = occurrences.find((o) => o.id === input.occurrenceId);
      if (!target) throw new Error('Ocorrência não encontrada.');
      const usedBos = new Set(occurrences.map((o) => o.boNumber).filter(Boolean) as string[]);
      const boNumber = target.boNumber ?? generateUniqueBoNumber(usedBos);
      const now = new Date().toISOString();
      const station = stations.find((s) => s.id === input.stationId);

      const updated: Occurrence = {
        ...target,
        boNumber,
        status:
          target.status === OccurrenceStatus.PRE_OCCURRENCE
            ? OccurrenceStatus.BO_OPEN
            : target.status,
        priority: input.priority,
        assignedStationId: input.stationId,
        assignedOfficerId: activeUser.id,
        assignedOfficerName: input.officerName || activeUser.name,
        reporterDocType: input.docType,
        reporterDocNumber: input.docNumber,
        identityVerified: input.identityVerified,
        declarantSignatureDataUrl: input.declarantSignatureDataUrl ?? target.declarantSignatureDataUrl,
        officerSignatureDataUrl: input.officerSignatureDataUrl ?? target.officerSignatureDataUrl,
        internalNotes: input.internalNotes ?? target.internalNotes,
        validatedAt: target.validatedAt ?? now,
        updatedAt: now,
        publicSummary: `BO Oficial ${boNumber} validado pela ${station?.name ?? 'esquadra competente'}.`,
        synced: navigator.onLine,
      };

      await putInStore('occurrences', updated);
      setOccurrences((prev) => prev.map((o) => (o.id === updated.id ? updated : o)));

      const dil: DiligenceEntry = {
        id: `dil-${Date.now()}`,
        occurrenceId: updated.id,
        kind: 'VALIDATION',
        title: `Convertida em BO Oficial (${boNumber})`,
        details: `Identidade conferida (${input.docType}). Atribuída à ${station?.name ?? 'esquadra'}. Agente: ${updated.assignedOfficerName}.`,
        authorName: activeUser.name,
        authorRole: activeUser.role,
        createdAt: now,
        isPublicUpdate: true,
      };
      await putInStore('diligences', dil);
      setDiligences((prev) => [...prev, dil]);

      await appendAudit({
        occurrenceId: updated.id,
        action: 'BO_VALIDATED',
        entityType: 'OCCURRENCE',
        summary: `Protocolo ${updated.protocol} validado como ${boNumber} (${station?.code ?? 'ESQ'}).`,
      });
      await fireWebhookEvent(
        'bo.validated',
        JSON.stringify({ protocol: updated.protocol, boNumber, district: updated.district, station: station?.code })
      );
      await enqueueSync('UPDATE', 'OCCURRENCE', `Validação ${boNumber}`);
      notify('BO Oficial emitido', `${boNumber} pronto para impressão ou talão térmico.`, 'success');
      return updated;
    },
    [occurrences, stations, activeUser, appendAudit, fireWebhookEvent, enqueueSync, notify]
  );

  const updateOccurrenceStatus = useCallback(
    async (occurrenceId: string, status: OccurrenceStatus, note?: string) => {
      const target = occurrences.find((o) => o.id === occurrenceId);
      if (!target) return;
      const now = new Date().toISOString();
      const updated: Occurrence = {
        ...target,
        status,
        updatedAt: now,
        publicSummary: `Estado actualizado para "${status === OccurrenceStatus.BO_OPEN ? 'BO Aberto' : status === OccurrenceStatus.UNDER_INVESTIGATION ? 'Em Investigação' : status === OccurrenceStatus.FORWARDED ? 'Encaminhado' : status === OccurrenceStatus.ARCHIVED ? 'Arquivado' : 'Pré-Ocorrência'}".`,
      };
      await putInStore('occurrences', updated);
      setOccurrences((prev) => prev.map((o) => (o.id === occurrenceId ? updated : o)));

      const dil: DiligenceEntry = {
        id: `dil-${Date.now()}`,
        occurrenceId,
        kind: 'STATUS_CHANGE',
        title: `Estado alterado: ${target.status} → ${status}`,
        details: note || 'Actualização de tramitação processual.',
        authorName: activeUser.name,
        authorRole: activeUser.role,
        createdAt: now,
        isPublicUpdate: true,
      };
      await putInStore('diligences', dil);
      setDiligences((prev) => [...prev, dil]);

      await appendAudit({
        occurrenceId,
        action: 'STATUS_CHANGED',
        entityType: 'OCCURRENCE',
        summary: `Caso ${target.boNumber || target.protocol} alterado para ${status}.`,
      });
      await fireWebhookEvent(
        'case.status_changed',
        JSON.stringify({ protocol: target.protocol, status })
      );
      await enqueueSync('UPDATE', 'OCCURRENCE', `Estado ${target.protocol} → ${status}`);
      notify('Estado actualizado', `${target.boNumber || target.protocol}`, 'success');
    },
    [occurrences, activeUser, appendAudit, fireWebhookEvent, enqueueSync, notify]
  );

  const addDiligence = useCallback(
    async (
      occurrenceId: string,
      kind: DiligenceEntry['kind'],
      title: string,
      details: string,
      isPublicUpdate: boolean
    ) => {
      const target = occurrences.find((o) => o.id === occurrenceId);
      if (!target) return;
      const now = new Date().toISOString();
      const dil: DiligenceEntry = {
        id: `dil-${Date.now()}`,
        occurrenceId,
        kind,
        title,
        details,
        authorName: activeUser.name,
        authorRole: activeUser.role,
        createdAt: now,
        isPublicUpdate,
      };
      await putInStore('diligences', dil);
      setDiligences((prev) => [...prev, dil]);

      const updated: Occurrence = { ...target, updatedAt: now };
      await putInStore('occurrences', updated);
      setOccurrences((prev) => prev.map((o) => (o.id === occurrenceId ? updated : o)));

      await appendAudit({
        occurrenceId,
        action: 'DILIGENCE_ADDED',
        entityType: 'DILIGENCE',
        summary: `Diligência "${title}" registada em ${target.boNumber || target.protocol}.`,
      });
      notify('Diligência registada', title, 'success');
    },
    [occurrences, activeUser, appendAudit, notify]
  );

  const addOperationalEntity = useCallback(
    async (entity: Omit<OperationalEntity, 'id' | 'addedAt' | 'addedBy'>) => {
      const record: OperationalEntity = {
        ...entity,
        id: `ent-${Date.now()}`,
        addedAt: new Date().toISOString(),
        addedBy: activeUser.name,
      };
      await putInStore('entities', record);
      setEntities((prev) => [record, ...prev]);
      await appendAudit({
        occurrenceId: entity.occurrenceId,
        action: 'ENTITY_LINKED',
        entityType: entity.type,
        summary: `Vínculo operacional adicionado: ${entity.label} (${entity.identifier}).`,
      });
      notify('Vínculo adicionado', entity.label, 'success');
    },
    [activeUser.name, appendAudit, notify]
  );

  const deleteOperationalEntity = useCallback(
    async (id: string) => {
      const existing = entities.find((e) => e.id === id);
      await deleteFromStore('entities', id);
      setEntities((prev) => prev.filter((e) => e.id !== id));
      if (existing) {
        await appendAudit({
          occurrenceId: existing.occurrenceId,
          action: 'ENTITY_REMOVED',
          entityType: existing.type,
          summary: `Vínculo operacional removido: ${existing.label}.`,
        });
      }
      notify('Vínculo removido', undefined, 'info');
    },
    [entities, appendAudit, notify]
  );

  const saveCrimeType = useCallback(async (ct: CrimeType) => {
    await putInStore('crimeTypes', ct);
    setCrimeTypes((prev) => {
      const exists = prev.some((c) => c.id === ct.id);
      return exists ? prev.map((c) => (c.id === ct.id ? ct : c)) : [...prev, ct];
    });
    notify('Tipologia guardada', ct.name, 'success');
  }, [notify]);

  const deleteCrimeType = useCallback(async (id: string) => {
    await deleteFromStore('crimeTypes', id);
    setCrimeTypes((prev) => prev.filter((c) => c.id !== id));
    notify('Tipologia removida', undefined, 'info');
  }, [notify]);

  const saveStation = useCallback(async (st: PoliceStation) => {
    await putInStore('stations', st);
    setStations((prev) => {
      const exists = prev.some((s) => s.id === st.id);
      return exists ? prev.map((s) => (s.id === st.id ? st : s)) : [...prev, st];
    });
    notify('Unidade policial guardada', st.name, 'success');
  }, [notify]);

  const deleteStation = useCallback(async (id: string) => {
    await deleteFromStore('stations', id);
    setStations((prev) => prev.filter((s) => s.id !== id));
    notify('Unidade removida', undefined, 'info');
  }, [notify]);

  const saveUser = useCallback(async (user: DemoUser) => {
    await putInStore('users', user);
    setUsers((prev) => {
      const exists = prev.some((u) => u.id === user.id);
      return exists ? prev.map((u) => (u.id === user.id ? user : u)) : [...prev, user];
    });
    notify('Utilizador de demonstração guardado', user.name, 'success');
  }, [notify]);

  const deleteUser = useCallback(async (id: string) => {
    await deleteFromStore('users', id);
    setUsers((prev) => prev.filter((u) => u.id !== id));
    notify('Utilizador removido', undefined, 'info');
  }, [notify]);

  const updateSettings = useCallback(async (next: AppSettings) => {
    await putInStore('settings', next);
    setSettings(next);
    document.documentElement.style.setProperty('--accent-primary', next.accentColor);
  }, []);

  const saveWebhook = useCallback(async (wh: WebhookConfig) => {
    await putInStore('webhooks', wh);
    setWebhooks((prev) => {
      const exists = prev.some((w) => w.id === wh.id);
      return exists ? prev.map((w) => (w.id === wh.id ? wh : w)) : [...prev, wh];
    });
    notify('Webhook local guardado', wh.name, 'success');
  }, [notify]);

  const deleteWebhook = useCallback(async (id: string) => {
    await deleteFromStore('webhooks', id);
    setWebhooks((prev) => prev.filter((w) => w.id !== id));
    notify('Webhook removido', undefined, 'info');
  }, [notify]);

  const createApiKey = useCallback(async (name: string): Promise<ApiKeyRecord> => {
    const suffix = Math.random().toString(36).slice(2, 6).toUpperCase();
    const record: ApiKeyRecord = {
      id: `key-${Date.now()}`,
      name,
      prefix: 'pdi_mpz_',
      keyPreview: `pdi_mpz_••••${suffix}`,
      createdAt: new Date().toISOString(),
      revoked: false,
    };
    await putInStore('apiKeys', record);
    setApiKeys((prev) => [record, ...prev]);
    notify('Chave API simulada emitida', record.keyPreview, 'success');
    return record;
  }, [notify]);

  const revokeApiKey = useCallback(async (id: string) => {
    const target = apiKeys.find((k) => k.id === id);
    if (!target) return;
    const updated = { ...target, revoked: true };
    await putInStore('apiKeys', updated);
    setApiKeys((prev) => prev.map((k) => (k.id === id ? updated : k)));
    notify('Chave API revogada', target.name, 'warning');
  }, [apiKeys, notify]);

  const simulateSyncNow = useCallback(async () => {
    const count = syncQueue.length;
    await clearStore('syncQueue');
    setSyncQueue([]);
    notify(
      count > 0 ? 'Sincronização simulada concluída' : 'Fila já está vazia',
      count > 0 ? `${count} operação(ões) confirmadas localmente.` : 'Todos os registos estão guardados no IndexedDB.',
      'success'
    );
  }, [syncQueue.length, notify]);

  const resetDemoData = useCallback(async () => {
    const fresh = await seedDatabase();
    applyHydrated(fresh);
    setFilters(DEFAULT_FILTERS);
    setSelectedCaseId(null);
    document.documentElement.style.setProperty('--accent-primary', fresh.settings.accentColor);
    notify('Dados de demonstração repostos', `${fresh.occurrences.length} ocorrências fictícias recriadas.`, 'success');
  }, [applyHydrated, notify]);

  const exportBackup = useCallback(async () => exportBackupJson(), []);

  const importBackup = useCallback(
    async (payload: BackupPayload) => {
      const hydrated = await importBackupJson(payload);
      applyHydrated(hydrated);
      document.documentElement.style.setProperty('--accent-primary', hydrated.settings.accentColor);
      notify('Backup JSON restaurado', `${hydrated.occurrences.length} ocorrências importadas.`, 'success');
    },
    [applyHydrated, notify]
  );

  const resetFilters = useCallback(() => setFilters(DEFAULT_FILTERS), []);

  return (
    <AppContext.Provider
      value={{
        ready,
        activeView,
        setActiveView,
        activeUser,
        switchUser,
        switchRoleQuick,
        canAccess,
        occurrences,
        diligences,
        attachments,
        entities,
        auditLogs,
        crimeTypes,
        stations,
        users,
        webhooks,
        webhookLogs,
        apiKeys,
        settings,
        syncQueue,
        filters,
        setFilters,
        resetFilters,
        selectedCaseId,
        setSelectedCaseId,
        openCaseDetail,
        toasts,
        notify,
        dismissToast,
        thermalModalOccurrence,
        openThermalModal: setThermalModalOccurrence,
        closeThermalModal: () => setThermalModalOccurrence(null),
        printReport,
        openPrintReport: setPrintReport,
        closePrintReport: () => setPrintReport(null),
        loginModalOpen,
        setLoginModalOpen,
        createPreOccurrence,
        validateOccurrence,
        updateOccurrenceStatus,
        addDiligence,
        addOperationalEntity,
        deleteOperationalEntity,
        saveCrimeType,
        deleteCrimeType,
        saveStation,
        deleteStation,
        saveUser,
        deleteUser,
        updateSettings,
        saveWebhook,
        deleteWebhook,
        fireWebhookEvent,
        createApiKey,
        revokeApiKey,
        simulateSyncNow,
        resetDemoData,
        exportBackup,
        importBackup,
      }}
    >
      {children}
    </AppContext.Provider>
  );
};

export function useApp(): AppContextValue {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp deve ser utilizado dentro de AppProvider');
  return ctx;
}
