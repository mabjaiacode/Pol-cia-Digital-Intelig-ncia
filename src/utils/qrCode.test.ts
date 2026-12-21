import test from 'node:test';
import assert from 'node:assert/strict';
import { generateQrMatrix } from './qrCode';

test('generateQrMatrix produces deterministic square ISO matrix with finder patterns', () => {
  const m1 = generateQrMatrix('PDI-MPZ|MPZ-2026-1024|AB12CD');
  const m2 = generateQrMatrix('PDI-MPZ|MPZ-2026-1024|AB12CD');
  assert.deepEqual(m1, m2);
  assert.equal(m1.modules.length, m1.size);
  assert.ok(m1.size >= 21 && m1.size <= 41);

  // Top-left finder corners must be dark
  assert.equal(m1.modules[0][0], true);
  assert.equal(m1.modules[0][6], true);
  assert.equal(m1.modules[6][0], true);
  assert.equal(m1.modules[6][6], true);
  // Center of top-left finder pattern must be dark
  assert.equal(m1.modules[3][3], true);
  // Separator next to finder must be light
  assert.equal(m1.modules[7][0], false);
  // Dark module at (size - 8, 8)
  assert.equal(m1.modules[m1.size - 8][8], true);
});

test('generateQrMatrix scales version up for longer payloads', () => {
  const shortQr = generateQrMatrix('MPZ-2026-1000');
  const longQr = generateQrMatrix('PDI-MPZ|BO-MPZ-2026-9999|VERIFICATION-TOKEN-2026-MAPUTO-KAMPFUMO-LONG');
  assert.ok(longQr.version > shortQr.version);
  assert.ok(longQr.size > shortQr.size);
});
