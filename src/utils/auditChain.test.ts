import test from 'node:test';
import assert from 'node:assert/strict';
import { createAuditEntry, verifyAuditChain } from './auditChain';
import { UserRole } from '../types';

test('verifyAuditChain validates intact SHA-256 hash chain', () => {
  const e1 = createAuditEntry({
    id: 'a1',
    action: 'SYSTEM_SEED',
    entityType: 'DATABASE',
    actorName: 'Sistema',
    actorRole: UserRole.COMMANDER,
    summary: 'Genesis',
    timestamp: '2026-04-01T10:00:00Z',
  });
  const e2 = createAuditEntry({
    previous: e1,
    id: 'a2',
    action: 'BO_VALIDATED',
    entityType: 'OCCURRENCE',
    actorName: 'Ag. Helena',
    actorRole: UserRole.OFFICER,
    summary: 'Validado',
    timestamp: '2026-04-01T11:00:00Z',
  });
  const res = verifyAuditChain([e1, e2]);
  assert.equal(res.valid, true);
  assert.equal(res.totalEntries, 2);
});

test('verifyAuditChain detects tampered record summary', () => {
  const e1 = createAuditEntry({
    id: 'a1',
    action: 'SYSTEM_SEED',
    entityType: 'DATABASE',
    actorName: 'Sistema',
    actorRole: UserRole.COMMANDER,
    summary: 'Genesis',
    timestamp: '2026-04-01T10:00:00Z',
  });
  const e2 = createAuditEntry({
    previous: e1,
    id: 'a2',
    action: 'BO_VALIDATED',
    entityType: 'OCCURRENCE',
    actorName: 'Ag. Helena',
    actorRole: UserRole.OFFICER,
    summary: 'Original',
    timestamp: '2026-04-01T11:00:00Z',
  });
  const tampered = { ...e2, summary: 'Adulterado' };
  const res = verifyAuditChain([e1, tampered]);
  assert.equal(res.valid, false);
  assert.equal(res.brokenAtSequence, 2);
});
