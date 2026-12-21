import { Occurrence, ThermalPrinterSettings } from '../types';
import { formatDateTimePt } from './formatters';

export interface ReceiptData {
  occurrence: Occurrence;
  crimeCategoryName: string;
  stationName: string;
  settings: ThermalPrinterSettings;
  institutionName: string;
}

/**
 * Transliterates Portuguese diacritics to clean printable ASCII for universal ESC/POS thermal heads.
 */
export function toEscPosText(input: string): string {
  return input
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/ç/g, 'c')
    .replace(/Ç/g, 'C')
    .replace(/—|–/g, '-')
    .replace(/[^\x20-\x7E\n]/g, '');
}

export function wrapLine(text: string, width: number): string[] {
  const clean = toEscPosText(text);
  const words = clean.split(/\s+/).filter(Boolean);
  if (words.length === 0) return [''];
  const lines: string[] = [];
  let current = '';
  for (const word of words) {
    if ((current + (current ? ' ' : '') + word).length <= width) {
      current = current ? `${current} ${word}` : word;
    } else {
      if (current) lines.push(current);
      if (word.length > width) {
        for (let i = 0; i < word.length; i += width) {
          lines.push(word.slice(i, i + width));
        }
        current = '';
      } else {
        current = word;
      }
    }
  }
  if (current) lines.push(current);
  return lines;
}

export function buildEscPosBytes(data: ReceiptData): Uint8Array {
  const cols = data.settings.widthMm === 80 ? 48 : 32;
  const sep = '-'.repeat(cols);
  const dsep = '='.repeat(cols);
  const out: number[] = [];

  const pushBytes = (...b: number[]) => out.push(...b);
  const pushStr = (s: string) => {
    const clean = toEscPosText(s);
    for (let i = 0; i < clean.length; i++) out.push(clean.charCodeAt(i));
  };
  const pushLine = (s = '') => {
    pushStr(s);
    pushBytes(0x0a); // LF
  };

  // ESC @ - Initialize printer
  pushBytes(0x1b, 0x40);
  // ESC a 1 - Center align
  pushBytes(0x1b, 0x61, 0x01);
  // ESC E 1 - Bold ON
  pushBytes(0x1b, 0x45, 0x01);
  // GS ! 0x11 - Double width & height
  pushBytes(0x1d, 0x21, 0x11);
  for (const line of wrapLine(data.settings.headerLine1 || 'PRM - MAPUTO', Math.floor(cols / 2))) {
    pushLine(line);
  }
  // GS ! 0x00 - Normal size
  pushBytes(0x1d, 0x21, 0x00);
  for (const line of wrapLine(data.settings.headerLine2 || data.institutionName, cols)) {
    pushLine(line);
  }
  pushBytes(0x1b, 0x45, 0x00); // Bold OFF
  pushLine(dsep);

  // Title
  const isOfficial = Boolean(data.occurrence.boNumber);
  pushBytes(0x1b, 0x45, 0x01);
  pushLine(isOfficial ? 'RECIBO OFICIAL DE BO' : 'COMPROVATIVO PRE-OCORRENCIA');
  pushBytes(0x1b, 0x45, 0x00);
  pushLine();

  // Left align details
  pushBytes(0x1b, 0x61, 0x00);
  pushBytes(0x1b, 0x45, 0x01);
  pushLine(`PROTOCOLO: ${data.occurrence.protocol}`);
  if (data.occurrence.boNumber) {
    pushLine(`BO OFICIAL: ${data.occurrence.boNumber}`);
  }
  pushBytes(0x1b, 0x45, 0x00);
  pushLine(`COD. VERIF: ${data.occurrence.verificationCode}`);
  pushLine(sep);

  for (const l of wrapLine(`DATA: ${formatDateTimePt(data.occurrence.createdAt)}`, cols)) pushLine(l);
  for (const l of wrapLine(`TIPO: ${data.crimeCategoryName}`, cols)) pushLine(l);
  for (const l of wrapLine(`DISTRITO: ${data.occurrence.district}`, cols)) pushLine(l);
  for (const l of wrapLine(`BAIRRO: ${data.occurrence.neighborhood}`, cols)) pushLine(l);
  for (const l of wrapLine(`ESQUADRA: ${data.stationName}`, cols)) pushLine(l);
  for (const l of wrapLine(`URGENCIA: ${data.occurrence.perceivedUrgency}`, cols)) pushLine(l);
  pushLine(sep);

  if (isOfficial) {
    pushLine(`DECLARANTE: ${data.occurrence.isAnonymous ? 'ANONIMO PARCIAL' : data.occurrence.reporterName}`);
    pushLine(`AGENTE: ${data.occurrence.assignedOfficerName || 'Em triagem'}`);
    pushLine(`PRAZO SLA: ${data.occurrence.estimatedDeadlineHours}h`);
    pushLine(sep);
  } else {
    for (const l of wrapLine('Apresente este talao na esquadra mais proxima para validacao e emissao do BO oficial.', cols)) {
      pushLine(l);
    }
    pushLine(sep);
  }

  // Native ESC/POS QR Code (GS ( k)
  if (data.settings.includeQr) {
    const qrPayload = `PDI-MPZ|${data.occurrence.boNumber || data.occurrence.protocol}|${data.occurrence.verificationCode}`;
    const qrBytes = Array.from(toEscPosText(qrPayload)).map((ch) => ch.charCodeAt(0));
    const pL = (qrBytes.length + 3) & 0xff;
    const pH = ((qrBytes.length + 3) >>> 8) & 0xff;

    pushBytes(0x1b, 0x61, 0x01); // Center
    // Model 2
    pushBytes(0x1d, 0x28, 0x6b, 0x04, 0x00, 0x31, 0x41, 0x32, 0x00);
    // Module size 5
    pushBytes(0x1d, 0x28, 0x6b, 0x03, 0x00, 0x31, 0x43, 0x05);
    // Error correction Level M (49)
    pushBytes(0x1d, 0x28, 0x6b, 0x03, 0x00, 0x31, 0x45, 0x31);
    // Store data
    pushBytes(0x1d, 0x28, 0x6b, pL, pH, 0x31, 0x50, 0x30, ...qrBytes);
    // Print QR
    pushBytes(0x1d, 0x28, 0x6b, 0x03, 0x00, 0x31, 0x51, 0x30);
    pushLine();
  }

  // Footer
  pushBytes(0x1b, 0x61, 0x01);
  for (const l of wrapLine(data.settings.footerText || 'PoC Demonstracao - Dados ficticios', cols)) {
    pushLine(l);
  }
  pushLine('Armazenado localmente (IndexedDB)');
  pushBytes(0x0a, 0x0a, 0x0a);

  // GS V 66 0 - Feed and partial cut
  pushBytes(0x1d, 0x56, 0x42, 0x00);

  return new Uint8Array(out);
}

export function formatEscPosHex(bytes: Uint8Array, maxBytes = 1024): string {
  const slice = bytes.slice(0, maxBytes);
  const lines: string[] = [];
  for (let i = 0; i < slice.length; i += 16) {
    const chunk = slice.slice(i, i + 16);
    const hex = Array.from(chunk)
      .map((b) => b.toString(16).toUpperCase().padStart(2, '0'))
      .join(' ');
    const ascii = Array.from(chunk)
      .map((b) => (b >= 0x20 && b <= 0x7e ? String.fromCharCode(b) : '.'))
      .join('');
    lines.push(`${i.toString(16).toUpperCase().padStart(4, '0')}: ${hex.padEnd(47, ' ')}  |${ascii}|`);
  }
  if (bytes.length > maxBytes) {
    lines.push(`... (+${bytes.length - maxBytes} bytes restantes no ficheiro .bin)`);
  }
  return lines.join('\n');
}

// Common BLE GATT serial printer service UUIDs used by 58mm/80mm portable thermal printers
const THERMAL_BLE_SERVICES = [
  '000018f0-0000-1000-8000-00805f9b34fb',
  '0000ffe0-0000-1000-8000-00805f9b34fb',
  'e7810a71-73ae-499d-8c15-faa9aef0c3f2',
  '49535343-fe7d-4ae5-8fa9-9fafd205e455',
];

export interface BluetoothPrintResult {
  success: boolean;
  deviceName?: string;
  message: string;
}

export function isWebBluetoothAvailable(): boolean {
  return typeof navigator !== 'undefined' && 'bluetooth' in navigator;
}

export async function printViaWebBluetooth(bytes: Uint8Array): Promise<BluetoothPrintResult> {
  if (!isWebBluetoothAvailable()) {
    return {
      success: false,
      message: 'Web Bluetooth não está disponível neste navegador. Utilize o simulador, copie o HEX, descarregue o ficheiro .bin ou imprima via browser.',
    };
  }

  try {
    const bt = (navigator as unknown as {
      bluetooth: {
        requestDevice: (opts: unknown) => Promise<{
          name?: string;
          gatt?: {
            connect: () => Promise<{
              getPrimaryServices: () => Promise<Array<{
                getCharacteristics: () => Promise<Array<{
                  properties: { write?: boolean; writeWithoutResponse?: boolean };
                  writeValue?: (val: BufferSource) => Promise<void>;
                  writeValueWithoutResponse?: (val: BufferSource) => Promise<void>;
                }>>;
              }>>;
            }>;
            disconnect: () => void;
          };
        }>;
      };
    }).bluetooth;

    const device = await bt.requestDevice({
      acceptAllDevices: true,
      optionalServices: THERMAL_BLE_SERVICES,
    });

    if (!device.gatt) {
      return { success: false, message: 'O dispositivo selecionado não suporta ligação GATT.' };
    }

    const server = await device.gatt.connect();
    const services = await server.getPrimaryServices();

    let writableChar: {
      properties: { write?: boolean; writeWithoutResponse?: boolean };
      writeValue?: (val: BufferSource) => Promise<void>;
      writeValueWithoutResponse?: (val: BufferSource) => Promise<void>;
    } | null = null;

    for (const service of services) {
      const chars = await service.getCharacteristics();
      for (const ch of chars) {
        if (ch.properties.writeWithoutResponse || ch.properties.write) {
          writableChar = ch;
          break;
        }
      }
      if (writableChar) break;
    }

    if (!writableChar) {
      device.gatt.disconnect();
      return {
        success: false,
        deviceName: device.name,
        message: 'Nenhuma característica BLE de escrita encontrada na impressora selecionada.',
      };
    }

    // Write in 100-byte BLE MTU chunks
    const chunkSize = 100;
    for (let i = 0; i < bytes.length; i += chunkSize) {
      const chunk = bytes.slice(i, i + chunkSize);
      if (writableChar.writeValueWithoutResponse) {
        await writableChar.writeValueWithoutResponse(chunk);
      } else if (writableChar.writeValue) {
        await writableChar.writeValue(chunk);
      }
    }

    device.gatt.disconnect();
    return {
      success: true,
      deviceName: device.name || 'Impressora Térmica BLE',
      message: `Talão ESC/POS (${bytes.length} bytes) enviado com sucesso para ${device.name || 'impressora BLE'}.`,
    };
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Operação cancelada.';
    return {
      success: false,
      message: `Ligação Bluetooth interrompida: ${msg}`,
    };
  }
}
