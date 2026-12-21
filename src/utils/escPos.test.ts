import test from 'node:test';
import assert from 'node:assert/strict';
import { buildEscPosBytes, formatEscPosHex, toEscPosText, wrapLine } from './escPos';
import { generateSeedData } from '../data/seedData';

const seed = generateSeedData();

test('toEscPosText strips Portuguese diacritics safely', () => {
  assert.equal(toEscPosText('Polícia — Ocorrência Nº 10 / Maputoç'), 'Policia - Ocorrencia N 10 / Maputoc');
});

test('wrapLine respects 32-column 58mm width', () => {
  const lines = wrapLine('Apresente este comprovativo na esquadra mais proxima de Maputo', 32);
  assert.ok(lines.length >= 2);
  assert.ok(lines.every((l) => l.length <= 32));
});

test('buildEscPosBytes starts with ESC @ init and ends with GS V partial cut', () => {
  const occ = seed.occurrences[0];
  const bytes = buildEscPosBytes({
    occurrence: occ,
    crimeCategoryName: 'Furto na via pública',
    stationName: '1.ª Esquadra — Baixa',
    settings: { ...seed.settings.thermalPrinter, widthMm: 58, includeQr: true },
    institutionName: seed.settings.institutionName,
  });

  // ESC @
  assert.equal(bytes[0], 0x1b);
  assert.equal(bytes[1], 0x40);
  // Ends with GS V B 0x00
  const n = bytes.length;
  assert.equal(bytes[n - 4], 0x1d);
  assert.equal(bytes[n - 3], 0x56);
  assert.equal(bytes[n - 2], 0x42);
  assert.equal(bytes[n - 1], 0x00);

  const hex = formatEscPosHex(bytes, 64);
  assert.ok(hex.startsWith('0000: 1B 40'));
});
