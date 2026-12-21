import React, { useMemo, useState } from 'react';
import { Bluetooth, Copy, Download, Printer, X, Check } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import {
  buildEscPosBytes,
  formatEscPosHex,
  isWebBluetoothAvailable,
  printViaWebBluetooth,
} from '../../utils/escPos';
import { downloadBinaryFile, formatDateTimePt } from '../../utils/formatters';
import { QrCodeSvg } from './QrCodeSvg';

export const ThermalReceiptModal: React.FC = () => {
  const {
    thermalModalOccurrence: occ,
    closeThermalModal,
    crimeTypes,
    stations,
    settings,
    notify,
  } = useApp();

  const [widthMm, setWidthMm] = useState<58 | 80>(settings.thermalPrinter.widthMm);
  const [showHex, setShowHex] = useState(false);
  const [btStatus, setBtStatus] = useState<string | null>(null);
  const [printing, setPrinting] = useState(false);
  const [copied, setCopied] = useState(false);

  const receiptPayload = useMemo(() => {
    if (!occ) return null;
    const crime = crimeTypes.find((c) => c.id === occ.crimeTypeId);
    const station = stations.find((s) => s.id === occ.assignedStationId);
    const data = {
      occurrence: occ,
      crimeCategoryName: crime?.name ?? 'Ocorrência',
      stationName: station?.name ?? `Esquadra — ${occ.district}`,
      settings: { ...settings.thermalPrinter, widthMm },
      institutionName: settings.institutionName,
    };
    const bytes = buildEscPosBytes(data);
    return {
      ...data,
      bytes,
      hex: formatEscPosHex(bytes),
    };
  }, [occ, crimeTypes, stations, settings, widthMm]);

  if (!occ || !receiptPayload) return null;

  const isOfficial = Boolean(occ.boNumber);
  const qrData = `PDI-MPZ|${occ.boNumber || occ.protocol}|${occ.verificationCode}`;

  const handleBluetoothPrint = async () => {
    setPrinting(true);
    setBtStatus(null);
    const result = await printViaWebBluetooth(receiptPayload.bytes);
    setPrinting(false);
    setBtStatus(result.message);
    notify(
      result.success ? 'Impressão BLE enviada' : 'Bluetooth indisponível / cancelado',
      result.message,
      result.success ? 'success' : 'warning'
    );
  };

  const handleCopyHex = async () => {
    try {
      await navigator.clipboard.writeText(receiptPayload.hex);
      setCopied(true);
      notify('Comandos HEX copiados', `${receiptPayload.bytes.length} bytes ESC/POS.`, 'success');
      setTimeout(() => setCopied(false), 1800);
    } catch {
      notify('Não foi possível copiar', 'Seleccione o texto na área HEX.', 'warning');
    }
  };

  const handleDownloadBin = () => {
    downloadBinaryFile(`talao-${occ.boNumber || occ.protocol}-${widthMm}mm.bin`, receiptPayload.bytes);
    notify('Ficheiro .bin descarregado', 'Pronto para envio directo à impressora ESC/POS.', 'success');
  };

  const handleBrowserPrint = () => {
    window.print();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-3 sm:p-6 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-labelledby="thermal-modal-title"
    >
      <div className="bg-white border border-slate-300 rounded-xl shadow-2xl w-full max-w-4xl max-h-[92vh] flex flex-col overflow-hidden">
        <div className="no-print flex items-center justify-between gap-4 px-5 py-3.5 border-b border-slate-200 bg-slate-50">
          <div>
            <h2 id="thermal-modal-title" className="text-base font-semibold text-slate-900">
              Impressão Térmica ESC/POS e Simulador ({widthMm}mm)
            </h2>
            <p className="text-xs text-slate-600 tabular-nums">
              {occ.boNumber ? `${occ.boNumber} · ` : ''}
              {occ.protocol} · {receiptPayload.bytes.length} bytes gerados localmente
            </p>
          </div>
          <button
            type="button"
            onClick={closeThermalModal}
            aria-label="Fechar simulador térmico"
            className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-lg text-slate-600 hover:bg-slate-200 hover:text-slate-900"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-5 grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* Paper preview */}
          <div className="flex flex-col items-center">
            <div className="no-print flex items-center gap-1 p-1 bg-slate-100 rounded-lg mb-4">
              <button
                type="button"
                onClick={() => setWidthMm(58)}
                className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap ${
                  widthMm === 58 ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Papel 58mm (32 col)
              </button>
              <button
                type="button"
                onClick={() => setWidthMm(80)}
                className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap ${
                  widthMm === 80 ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Papel 80mm (48 col)
              </button>
            </div>

            <div
              className={`print-document bg-white border border-slate-300 shadow-sm font-mono text-slate-900 p-4 transition-all ${
                widthMm === 58 ? 'w-[260px] text-[11px]' : 'w-[340px] text-[12px]'
              } leading-relaxed`}
            >
              <div className="text-center border-b-2 border-dashed border-slate-900 pb-2 mb-2">
                <p className="font-bold text-sm tracking-wide">
                  {settings.thermalPrinter.headerLine1 || 'PDI - MAPUTO'}
                </p>
                <p className="text-[10px]">
                  {settings.thermalPrinter.headerLine2 || settings.institutionName}
                </p>
              </div>
              <p className="text-center font-bold mb-2">
                {isOfficial ? 'RECIBO OFICIAL DE BO' : 'COMPROVATIVO PRÉ-OCORRÊNCIA'}
              </p>
              <div className="space-y-0.5 border-b border-dashed border-slate-400 pb-2 mb-2 tabular-nums">
                <p><span className="font-bold">PROTOCOLO:</span> {occ.protocol}</p>
                {occ.boNumber && <p><span className="font-bold">BO OFICIAL:</span> {occ.boNumber}</p>}
                <p><span className="font-bold">COD. VERIF:</span> {occ.verificationCode}</p>
                <p><span className="font-bold">DATA:</span> {formatDateTimePt(occ.createdAt)}</p>
              </div>
              <div className="space-y-0.5 border-b border-dashed border-slate-400 pb-2 mb-2">
                <p><span className="font-bold">TIPO:</span> {receiptPayload.crimeCategoryName}</p>
                <p><span className="font-bold">DISTRITO:</span> {occ.district}</p>
                <p><span className="font-bold">BAIRRO:</span> {occ.neighborhood}</p>
                <p><span className="font-bold">ESQUADRA:</span> {receiptPayload.stationName}</p>
                <p><span className="font-bold">URGÊNCIA:</span> {occ.perceivedUrgency}</p>
              </div>
              {isOfficial ? (
                <div className="space-y-0.5 border-b border-dashed border-slate-400 pb-2 mb-2">
                  <p><span className="font-bold">DECLARANTE:</span> {occ.isAnonymous ? 'ANONIMO PARCIAL' : occ.reporterName}</p>
                  <p><span className="font-bold">AGENTE:</span> {occ.assignedOfficerName || 'Em triagem'}</p>
                  <p><span className="font-bold">SLA:</span> {occ.estimatedDeadlineHours}h</p>
                </div>
              ) : (
                <p className="text-[10px] border-b border-dashed border-slate-400 pb-2 mb-2">
                  Apresente este talão na esquadra mais próxima para validação de identidade e emissão do BO oficial.
                </p>
              )}

              {settings.thermalPrinter.includeQr && (
                <div className="flex flex-col items-center py-2">
                  <QrCodeSvg value={qrData} size={widthMm === 58 ? 112 : 132} />
                  <p className="text-[9px] text-slate-600 mt-1">{qrData}</p>
                </div>
              )}

              <div className="text-center text-[10px] border-t-2 border-dashed border-slate-900 pt-2 mt-1">
                <p>{settings.thermalPrinter.footerText}</p>
                <p className="text-[9px] text-slate-500">Armazenado localmente (IndexedDB)</p>
              </div>
            </div>
          </div>

          {/* Controls & ESC/POS HEX */}
          <div className="no-print space-y-4">
            <div className="border-b border-slate-200 pb-4 space-y-2.5">
              <h3 className="text-sm font-semibold text-slate-900">Acções de Impressão</h3>
              <button
                type="button"
                onClick={handleBluetoothPrint}
                disabled={printing}
                className="w-full min-h-[44px] inline-flex items-center justify-center gap-2 rounded-lg bg-slate-900 text-white text-sm font-semibold px-4 py-2 hover:bg-slate-800 disabled:opacity-60 transition-colors"
              >
                <Bluetooth className="h-4 w-4" aria-hidden="true" />
                {printing ? 'A procurar impressora BLE...' : 'Imprimir via Bluetooth (ESC/POS)'}
              </button>

              {!isWebBluetoothAvailable() && (
                <p className="text-xs text-amber-800 bg-amber-50 border border-amber-200 rounded-md px-3 py-2">
                  Web Bluetooth não está suportado neste browser. Use o pré-visualizador, copie os comandos HEX, descarregue o ficheiro <code className="font-mono">.bin</code> ou imprima via browser.
                </p>
              )}

              {btStatus && (
                <p className="text-xs text-slate-700 bg-slate-100 rounded-md px-3 py-2">{btStatus}</p>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-1">
                <button
                  type="button"
                  onClick={handleBrowserPrint}
                  className="min-h-[42px] inline-flex items-center justify-center gap-2 rounded-lg border border-slate-300 bg-white text-slate-900 text-xs font-semibold px-3 py-2 hover:bg-slate-50"
                >
                  <Printer className="h-4 w-4" aria-hidden="true" />
                  Imprimir via Browser
                </button>
                <button
                  type="button"
                  onClick={handleDownloadBin}
                  className="min-h-[42px] inline-flex items-center justify-center gap-2 rounded-lg border border-slate-300 bg-white text-slate-900 text-xs font-semibold px-3 py-2 hover:bg-slate-50"
                >
                  <Download className="h-4 w-4" aria-hidden="true" />
                  Descarregar .bin
                </button>
              </div>
            </div>

            <div className="space-y-2">
              <div className="flex items-center justify-between gap-2">
                <button
                  type="button"
                  onClick={() => setShowHex((v) => !v)}
                  className="text-xs font-semibold text-blue-700 hover:underline"
                >
                  {showHex ? 'Ocultar comandos HEX ESC/POS' : 'Ver comandos HEX ESC/POS'}
                </button>
                <button
                  type="button"
                  onClick={handleCopyHex}
                  className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-700 hover:text-slate-900"
                >
                  {copied ? <Check className="h-3.5 w-3.5 text-emerald-700" /> : <Copy className="h-3.5 w-3.5" />}
                  {copied ? 'Copiado' : 'Copiar HEX'}
                </button>
              </div>

              {showHex && (
                <pre className="bg-slate-950 text-slate-100 rounded-lg p-3 text-[11px] font-mono overflow-x-auto max-h-64 leading-relaxed">
                  {receiptPayload.hex}
                </pre>
              )}

              <p className="text-xs text-slate-600 leading-relaxed">
                O codificador gera instruções nativas <span className="font-mono">ESC @</span> (inicialização),{' '}
                <span className="font-mono">ESC a</span> (alinhamento), <span className="font-mono">ESC E</span> (negrito),{' '}
                <span className="font-mono">GS ( k</span> (QR Code nativo) e <span className="font-mono">GS V</span> (corte parcial).
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
