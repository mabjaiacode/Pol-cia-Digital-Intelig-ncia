import { AuditLogEntry, UserRole } from '../types';
import { sha256Sync } from './crypto';

export const GENESIS_HASH = '0'.repeat(64);

export function computeAuditHash(
  entry: Omit<AuditLogEntry, 'hash'>
): string {
  const canonical = [
    entry.sequence,
    entry.id,
    entry.occurrenceId ?? '',
    entry.action,
    entry.entityType,
    entry.actorName,
    entry.actorRole,
    entry.summary,
    entry.timestamp,
    entry.prevHash,
  ].join('|');
  return sha256Sync(canonical);
}

export function createAuditEntry(params: {
  previous?: AuditLogEntry;
  id: string;
  occurrenceId?: string;
  action: string;
  entityType: string;
  actorName: string;
  actorRole: UserRole;
  summary: string;
  timestamp?: string;
}): AuditLogEntry {
  const prevHash = params.previous ? params.previous.hash : GENESIS_HASH;
  const sequence = params.previous ? params.previous.sequence + 1 : 1;
  const partial: Omit<AuditLogEntry, 'hash'> = {
    id: params.id,
    sequence,
    occurrenceId: params.occurrenceId,
    action: params.action,
    entityType: params.entityType,
    actorName: params.actorName,
    actorRole: params.actorRole,
    summary: params.summary,
    timestamp: params.timestamp ?? new Date().toISOString(),
    prevHash,
  };
  return {
    ...partial,
    hash: computeAuditHash(partial),
  };
}

export interface ChainVerificationResult {
  valid: boolean;
  totalEntries: number;
  brokenAtSequence?: number;
  reason?: string;
}

export function verifyAuditChain(entries: AuditLogEntry[]): ChainVerificationResult {
  if (entries.length === 0) {
    return { valid: true, totalEntries: 0 };
  }
  const sorted = [...entries].sort((a, b) => a.sequence - b.sequence);
  let expectedPrev = GENESIS_HASH;

  for (const item of sorted) {
    if (item.prevHash !== expectedPrev) {
      return {
        valid: false,
        totalEntries: sorted.length,
        brokenAtSequence: item.sequence,
        reason: `Hash anterior divergente no registo #${item.sequence}.`,
      };
    }
    const recomputed = computeAuditHash({
      id: item.id,
      sequence: item.sequence,
      occurrenceId: item.occurrenceId,
      action: item.action,
      entityType: item.entityType,
      actorName: item.actorName,
      actorRole: item.actorRole,
      summary: item.summary,
      timestamp: item.timestamp,
      prevHash: item.prevHash,
    });
    if (recomputed !== item.hash) {
      return {
        valid: false,
        totalEntries: sorted.length,
        brokenAtSequence: item.sequence,
        reason: `Integridade comprometida no hash do registo #${item.sequence}.`,
      };
    }
    expectedPrev = item.hash;
  }

  return { valid: true, totalEntries: sorted.length };
}
