import React, { useMemo, useState } from 'react';
import { Search, ShieldCheck, Lock } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { buildPublicOccurrenceView } from '../../utils/intelligence';
import { OccurrenceStatus } from '../../types';

export const PublicLookupView: React.FC = () => {
  const { occurrences, crimeTypes, stations } = useApp();
  const [input, setInput] = useState('');
  const [searchedCode, setSearchedCode] = useState<string | null>(null);

  const sampleCodes = useMemo(
    () => occurrences.slice(0, 4).map((o) => o.boNumber || o.protocol),
    [occurrences]
  );

  const publicResult = useMemo(() => {
    if (!searchedCode) return null;
    const code = searchedCode.trim().toUpperCase();
    const matched = occurrences.find(
      (o) =>
        o.protocol.toUpperCase() === code ||
        (o.boNumber && o.boNumber.toUpperCase() === code)
    );
    if (!matched) return undefined;
    return buildPublicOccurrenceView(matched, crimeTypes, stations);
  }, [searchedCode, occurrences, crimeTypes, stations]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!input.trim()) return;
    setSearchedCode(input.trim());
  };

  return (
    <div className="max-w-2xl mx-auto space-y-6">
      <div>
        <h1 className="text-xl sm:text-2xl font-bold text-slate-900 tracking-tight">
          Consulta Pública por Protocolo
        </h1>
        <p className="text-sm text-slate-600 mt-0.5">
          Verifique o estado de um protocolo <span className="font-mono">MPZ-2026-XXXX</span> ou{' '}
          <span className="font-mono">BO-MPZ-2026-XXXX</span>. Dados pessoais e detalhes de investigação são ocultados.
        </p>
      </div>

      <form onSubmit={handleSubmit} className="bg-white border border-slate-200 rounded-xl p-4 sm:p-5 space-y-3">
        <label htmlFor="pub-code" className="block text-xs font-semibold text-slate-700">
          Código do Protocolo ou Boletim de Ocorrência
        </label>
        <div className="flex flex-col sm:flex-row gap-2.5">
          <input
            id="pub-code"
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value.toUpperCase())}
            placeholder="Ex.: MPZ-2026-1000"
            className="flex-1 min-h-[44px] border border-slate-300 rounded-lg px-3 text-sm font-mono uppercase tabular-nums"
          />
          <button
            type="submit"
            className="min-h-[44px] inline-flex items-center justify-center gap-2 px-5 rounded-lg bg-slate-900 text-white text-sm font-semibold hover:bg-slate-800 whitespace-nowrap"
          >
            <Search className="h-4 w-4" aria-hidden="true" />
            Consultar
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-2 pt-1 text-[11px] text-slate-500">
          <span>Exemplos rápidos:</span>
          {sampleCodes.map((code) => (
            <button
              key={code}
              type="button"
              onClick={() => {
                setInput(code);
                setSearchedCode(code);
              }}
              className="font-mono font-semibold text-blue-700 hover:underline tabular-nums"
            >
              {code}
            </button>
          ))}
        </div>
      </form>

      {searchedCode && publicResult === undefined && (
        <div className="bg-white border border-slate-200 rounded-xl p-6 text-center space-y-1.5">
          <p className="text-sm font-semibold text-slate-900">Protocolo não encontrado</p>
          <p className="text-xs text-slate-600">
            Verifique o código introduzido ({searchedCode}) e tente novamente.
          </p>
        </div>
      )}

      {publicResult && (
        <article className="bg-white border border-slate-200 rounded-xl p-5 sm:p-6 space-y-4" data-testid="public-result">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-slate-200 pb-3">
            <div>
              <p className="text-xs text-slate-500">Protocolo consultado</p>
              <p className="font-mono text-lg font-bold text-slate-900 tabular-nums">
                {publicResult.protocol}
                {publicResult.boNumber ? ` · ${publicResult.boNumber}` : ''}
              </p>
            </div>
            <span
              className={`text-xs font-bold ${
                publicResult.status === OccurrenceStatus.PRE_OCCURRENCE
                  ? 'text-amber-800'
                  : publicResult.status === OccurrenceStatus.FORWARDED || publicResult.status === OccurrenceStatus.BO_OPEN
                  ? 'text-emerald-700'
                  : publicResult.status === OccurrenceStatus.UNDER_INVESTIGATION
                  ? 'text-blue-700'
                  : 'text-slate-700'
              }`}
            >
              {publicResult.statusLabel}
            </span>
          </div>

          <dl className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
            <div>
              <dt className="text-slate-500">Tipologia</dt>
              <dd className="font-semibold text-slate-900 mt-0.5">{publicResult.crimeCategory}</dd>
            </div>
            <div>
              <dt className="text-slate-500">Distrito Municipal</dt>
              <dd className="font-semibold text-slate-900 mt-0.5">{publicResult.district}</dd>
            </div>
            <div>
              <dt className="text-slate-500">Data de Registo</dt>
              <dd className="font-mono tabular-nums font-semibold text-slate-900 mt-0.5">{publicResult.registeredAt}</dd>
            </div>
            <div>
              <dt className="text-slate-500">Última Actualização Pública</dt>
              <dd className="font-mono tabular-nums font-semibold text-slate-900 mt-0.5">{publicResult.lastPublicUpdateAt}</dd>
            </div>
            <div>
              <dt className="text-slate-500">Unidade Responsável</dt>
              <dd className="font-semibold text-slate-900 mt-0.5">{publicResult.stationName}</dd>
            </div>
            <div>
              <dt className="text-slate-500">Prazo Estimado</dt>
              <dd className="font-mono tabular-nums font-semibold text-slate-900 mt-0.5">{publicResult.estimatedDeadline}</dd>
            </div>
          </dl>

          <p className="text-xs text-slate-700 bg-slate-50 border border-slate-200 rounded-lg p-3 leading-relaxed">
            {publicResult.publicMessage}
          </p>

          <div className="flex items-start gap-2 text-[11px] text-slate-600 pt-1">
            <Lock className="h-3.5 w-3.5 text-slate-500 shrink-0 mt-0.5" aria-hidden="true" />
            <p>
              Mascaramento estrito activo: nomes de denunciantes, contactos, moradas exactas, suspeitos e notas internas nunca são exibidos neste canal público.
            </p>
          </div>
        </article>
      )}

      <div className="flex items-center gap-2 text-xs text-slate-500">
        <ShieldCheck className="h-4 w-4 text-emerald-700 shrink-0" aria-hidden="true" />
        <span>Consulta executada directamente sobre o armazenamento local (IndexedDB).</span>
      </div>
    </div>
  );
};
