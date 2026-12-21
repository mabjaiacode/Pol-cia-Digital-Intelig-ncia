import React, { useState } from 'react';
import { Plus, Trash2, RotateCcw, Download, Upload } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { AppSettings, MaputoDistrictId, ROLE_LABELS, UserRole } from '../../types';
import { DISTRICT_BY_ID } from '../../data/maputoGeo';
import { downloadTextFile } from '../../utils/formatters';

export const SettingsView: React.FC = () => {
  const {
    settings,
    updateSettings,
    crimeTypes,
    saveCrimeType,
    deleteCrimeType,
    stations,
    saveStation,
    deleteStation,
    users,
    saveUser,
    deleteUser,
    resetDemoData,
    exportBackup,
    importBackup,
    notify,
  } = useApp();

  const [tab, setTab] = useState<'general' | 'patrol' | 'crimes' | 'stations' | 'printer' | 'users'>('general');

  // New Crime Type form
  const [ctName, setCtName] = useState('');
  const [ctCode, setCtCode] = useState('');
  const [ctSeverity, setCtSeverity] = useState<1 | 2 | 3 | 4 | 5>(3);
  const [ctSla, setCtSla] = useState(24);
  const [ctColor, setCtColor] = useState('#1D4ED8');

  // New Station form
  const [stCode, setStCode] = useState('');
  const [stName, setStName] = useState('');
  const [stDistrict, setStDistrict] = useState<MaputoDistrictId>(MaputoDistrictId.KAMPFUMO);
  const [stNeighborhood, setStNeighborhood] = useState(DISTRICT_BY_ID[MaputoDistrictId.KAMPFUMO].neighborhoods[0]);

  // New User form
  const [usrName, setUsrName] = useState('');
  const [usrEmail, setUsrEmail] = useState('');
  const [usrRole, setUsrRole] = useState<UserRole>(UserRole.OFFICER);

  const [confirmReset, setConfirmReset] = useState(false);

  const saveGeneralField = (patch: Partial<AppSettings>) => {
    updateSettings({ ...settings, ...patch });
  };

  const handleExport = async () => {
    const payload = await exportBackup();
    downloadTextFile('pdi-maputo-backup.json', JSON.stringify(payload, null, 2), 'application/json');
    notify('Backup JSON exportado', undefined, 'success');
  };

  const handleImport = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const json = JSON.parse(await file.text());
      await importBackup(json);
    } catch (err) {
      notify('Erro ao importar backup', err instanceof Error ? err.message : 'Ficheiro inválido.', 'error');
    }
    e.target.value = '';
  };

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-xl sm:text-2xl font-bold text-slate-900 tracking-tight">Configurações do Sistema</h1>
        <p className="text-sm text-slate-600 mt-0.5">
          Parâmetros institucionais, tipologias, esquadras, impressora térmica e pesos da heurística persistidos no IndexedDB.
        </p>
      </div>

      {/* Tabs */}
      <div className="flex flex-wrap items-center gap-1 p-1 bg-slate-200/70 rounded-lg">
        {([
          { id: 'general', label: 'Instituição' },
          { id: 'patrol', label: 'Heurística de Patrulhas' },
          { id: 'crimes', label: 'Tipologias' },
          { id: 'stations', label: 'Esquadras' },
          { id: 'printer', label: 'Impressora Térmica' },
          { id: 'users', label: 'Utilizadores Demo' },
        ] as const).map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setTab(t.id)}
            className={`min-h-[36px] px-3 rounded-md text-xs font-semibold transition-colors whitespace-nowrap ${
              tab === t.id ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {/* General Settings */}
      {tab === 'general' && (
        <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-5 max-w-3xl">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="cfg-inst" className="block text-xs font-semibold text-slate-700 mb-1">Nome institucional</label>
              <input
                id="cfg-inst"
                type="text"
                value={settings.institutionName}
                onChange={(e) => saveGeneralField({ institutionName: e.target.value })}
                className="w-full min-h-[40px] border border-slate-300 rounded-lg px-3 text-sm"
              />
            </div>
            <div>
              <label htmlFor="cfg-sub" className="block text-xs font-semibold text-slate-700 mb-1">Subunidade</label>
              <input
                id="cfg-sub"
                type="text"
                value={settings.subUnitName}
                onChange={(e) => saveGeneralField({ subUnitName: e.target.value })}
                className="w-full min-h-[40px] border border-slate-300 rounded-lg px-3 text-sm"
              />
            </div>
          </div>

          <div>
            <span className="block text-xs font-semibold text-slate-700 mb-2">Cor de destaque institucional (paleta sóbria)</span>
            <div className="flex flex-wrap gap-2">
              {(['#1D4ED8', '#0F172A', '#0369A1', '#1E3A8A'] as const).map((hex) => (
                <button
                  key={hex}
                  type="button"
                  onClick={() => {
                    saveGeneralField({ accentColor: hex });
                    notify('Cor de destaque actualizada', hex, 'success');
                  }}
                  className={`min-h-[38px] px-3 rounded-lg border text-xs font-mono flex items-center gap-2 ${
                    settings.accentColor === hex ? 'border-slate-900 bg-slate-100 font-bold' : 'border-slate-300'
                  }`}
                >
                  <span className="h-3.5 w-3.5 rounded-full inline-block" style={{ backgroundColor: hex }} />
                  {hex}
                </button>
              ))}
            </div>
          </div>

          <div>
            <label htmlFor="cfg-footer" className="block text-xs font-semibold text-slate-700 mb-1">Texto de aviso no rodapé</label>
            <textarea
              id="cfg-footer"
              rows={2}
              value={settings.footerNotice}
              onChange={(e) => saveGeneralField({ footerNotice: e.target.value })}
              className="w-full border border-slate-300 rounded-lg p-3 text-xs"
            />
          </div>

          <div className="border-t border-slate-200 pt-4 flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={handleExport}
                className="min-h-[40px] inline-flex items-center gap-1.5 px-3.5 rounded-lg border border-slate-300 text-xs font-semibold text-slate-900 hover:bg-slate-50"
              >
                <Download className="h-4 w-4" aria-hidden="true" />
                Exportar Backup JSON
              </button>
              <label className="min-h-[40px] inline-flex items-center gap-1.5 px-3.5 rounded-lg border border-slate-300 text-xs font-semibold text-slate-900 hover:bg-slate-50 cursor-pointer">
                <Upload className="h-4 w-4" aria-hidden="true" />
                Importar Backup JSON
                <input type="file" accept=".json,application/json" className="hidden" onChange={handleImport} />
              </label>
            </div>

            {!confirmReset ? (
              <button
                type="button"
                onClick={() => setConfirmReset(true)}
                className="min-h-[40px] inline-flex items-center gap-1.5 px-3.5 rounded-lg border border-red-300 text-red-700 text-xs font-semibold hover:bg-red-50"
              >
                <RotateCcw className="h-4 w-4" aria-hidden="true" />
                Repor Dados de Demonstração
              </button>
            ) : (
              <div className="flex items-center gap-2">
                <span className="text-xs font-semibold text-red-700">Confirmar reposição total?</span>
                <button
                  type="button"
                  onClick={async () => {
                    await resetDemoData();
                    setConfirmReset(false);
                  }}
                  className="min-h-[36px] px-3 rounded-lg bg-red-700 text-white text-xs font-semibold"
                >
                  Sim, repor
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmReset(false)}
                  className="min-h-[36px] px-3 rounded-lg border border-slate-300 text-xs font-semibold"
                >
                  Cancelar
                </button>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Patrol Weights */}
      {tab === 'patrol' && (
        <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-5 max-w-2xl">
          <div>
            <h2 className="text-base font-semibold text-slate-900">Pesos da Heurística de Alocação de Patrulhas</h2>
            <p className="text-xs text-slate-600 mt-1">
              As alterações recalculam imediatamente as recomendações exibidas no Painel de Inteligência.
            </p>
          </div>
          <div className="font-mono text-xs bg-slate-50 border border-slate-200 rounded-lg p-3 text-slate-800">
            Score = (Frequência × {settings.patrolWeights.frequencyWeight}) + (Gravidade_Média × {settings.patrolWeights.severityWeight}) + (Horas_Sem_Ronda × {settings.patrolWeights.coverageGapWeight})
          </div>

          <div className="space-y-4">
            <label className="block space-y-1">
              <span className="flex justify-between text-xs font-semibold text-slate-700">
                <span>Peso da Frequência</span>
                <span className="font-mono tabular-nums">{settings.patrolWeights.frequencyWeight}</span>
              </span>
              <input
                type="range"
                min="0"
                max="5"
                step="0.5"
                value={settings.patrolWeights.frequencyWeight}
                onChange={(e) =>
                  saveGeneralField({
                    patrolWeights: { ...settings.patrolWeights, frequencyWeight: Number(e.target.value) },
                  })
                }
                className="w-full accent-slate-900"
              />
            </label>

            <label className="block space-y-1">
              <span className="flex justify-between text-xs font-semibold text-slate-700">
                <span>Peso da Gravidade Média (1–5)</span>
                <span className="font-mono tabular-nums">{settings.patrolWeights.severityWeight}</span>
              </span>
              <input
                type="range"
                min="0"
                max="5"
                step="0.5"
                value={settings.patrolWeights.severityWeight}
                onChange={(e) =>
                  saveGeneralField({
                    patrolWeights: { ...settings.patrolWeights, severityWeight: Number(e.target.value) },
                  })
                }
                className="w-full accent-slate-900"
              />
            </label>

            <label className="block space-y-1">
              <span className="flex justify-between text-xs font-semibold text-slate-700">
                <span>Peso de Horas sem Ronda</span>
                <span className="font-mono tabular-nums">{settings.patrolWeights.coverageGapWeight}</span>
              </span>
              <input
                type="range"
                min="0"
                max="5"
                step="0.2"
                value={settings.patrolWeights.coverageGapWeight}
                onChange={(e) =>
                  saveGeneralField({
                    patrolWeights: { ...settings.patrolWeights, coverageGapWeight: Number(e.target.value) },
                  })
                }
                className="w-full accent-slate-900"
              />
            </label>
          </div>
        </div>
      )}

      {/* Crime Types CRUD */}
      {tab === 'crimes' && (
        <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              if (!ctName.trim() || !ctCode.trim()) return;
              await saveCrimeType({
                id: `ct-${Date.now()}`,
                name: ctName.trim(),
                code: ctCode.trim().toUpperCase(),
                severity: ctSeverity,
                slaHours: ctSla,
                color: ctColor,
                active: true,
              });
              setCtName('');
              setCtCode('');
            }}
            className="grid grid-cols-1 sm:grid-cols-6 gap-2.5 items-end border-b border-slate-200 pb-4"
          >
            <div className="sm:col-span-2">
              <label className="block text-[11px] font-semibold text-slate-600 mb-1">Nome da tipologia</label>
              <input type="text" required value={ctName} onChange={(e) => setCtName(e.target.value)} className="w-full min-h-[38px] border border-slate-300 rounded-md px-2.5 text-xs" />
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-slate-600 mb-1">Código</label>
              <input type="text" required maxLength={5} value={ctCode} onChange={(e) => setCtCode(e.target.value)} className="w-full min-h-[38px] border border-slate-300 rounded-md px-2.5 text-xs font-mono uppercase" />
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-slate-600 mb-1">Gravidade (1–5)</label>
              <select value={ctSeverity} onChange={(e) => setCtSeverity(Number(e.target.value) as 1 | 2 | 3 | 4 | 5)} className="w-full min-h-[38px] border border-slate-300 rounded-md px-2 text-xs bg-white">
                {[1, 2, 3, 4, 5].map((n) => <option key={n} value={n}>{n}</option>)}
              </select>
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-slate-600 mb-1">SLA (horas)</label>
              <input type="number" min={1} max={720} value={ctSla} onChange={(e) => setCtSla(Number(e.target.value))} className="w-full min-h-[38px] border border-slate-300 rounded-md px-2.5 text-xs font-mono" />
            </div>
            <div className="flex gap-2">
              <input type="color" value={ctColor} onChange={(e) => setCtColor(e.target.value)} aria-label="Cor da tipologia" className="h-[38px] w-10 border border-slate-300 rounded-md cursor-pointer" />
              <button type="submit" className="flex-1 min-h-[38px] inline-flex items-center justify-center gap-1 rounded-md bg-slate-900 text-white text-xs font-semibold">
                <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                Adicionar
              </button>
            </div>
          </form>

          <div className="overflow-x-auto">
            <table className="w-full text-xs text-left">
              <thead className="bg-slate-50 border-b border-slate-200 text-slate-600">
                <tr>
                  <th className="px-3 py-2">Código</th>
                  <th className="px-3 py-2">Tipologia</th>
                  <th className="px-3 py-2 text-right">Gravidade</th>
                  <th className="px-3 py-2 text-right">SLA</th>
                  <th className="px-3 py-2 text-right">Acção</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {crimeTypes.map((c) => (
                  <tr key={c.id}>
                    <td className="px-3 py-2 font-mono font-bold">
                      <span className="inline-block h-2.5 w-2.5 rounded-full mr-2" style={{ backgroundColor: c.color }} />
                      {c.code}
                    </td>
                    <td className="px-3 py-2 font-medium text-slate-900">{c.name}</td>
                    <td className="px-3 py-2 text-right font-mono tabular-nums">{c.severity}/5</td>
                    <td className="px-3 py-2 text-right font-mono tabular-nums">{c.slaHours}h</td>
                    <td className="px-3 py-2 text-right">
                      <button
                        type="button"
                        onClick={() => deleteCrimeType(c.id)}
                        aria-label={`Remover ${c.name}`}
                        className="text-slate-400 hover:text-red-700 p-1"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Stations CRUD */}
      {tab === 'stations' && (
        <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              if (!stName.trim() || !stCode.trim()) return;
              const geo = DISTRICT_BY_ID[stDistrict];
              await saveStation({
                id: `st-${Date.now()}`,
                code: stCode.trim().toUpperCase(),
                name: stName.trim(),
                district: stDistrict,
                neighborhood: stNeighborhood,
                lat: geo.centerLat,
                lng: geo.centerLng,
                active: true,
              });
              setStName('');
              setStCode('');
            }}
            className="grid grid-cols-1 sm:grid-cols-5 gap-2.5 items-end border-b border-slate-200 pb-4"
          >
            <div>
              <label className="block text-[11px] font-semibold text-slate-600 mb-1">Código</label>
              <input type="text" required value={stCode} onChange={(e) => setStCode(e.target.value)} placeholder="11.ª ESQ" className="w-full min-h-[38px] border border-slate-300 rounded-md px-2.5 text-xs font-mono" />
            </div>
            <div className="sm:col-span-2">
              <label className="block text-[11px] font-semibold text-slate-600 mb-1">Nome da Esquadra / Posto</label>
              <input type="text" required value={stName} onChange={(e) => setStName(e.target.value)} className="w-full min-h-[38px] border border-slate-300 rounded-md px-2.5 text-xs" />
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-slate-600 mb-1">Distrito</label>
              <select
                value={stDistrict}
                onChange={(e) => {
                  const d = e.target.value as MaputoDistrictId;
                  setStDistrict(d);
                  setStNeighborhood(DISTRICT_BY_ID[d].neighborhoods[0]);
                }}
                className="w-full min-h-[38px] border border-slate-300 rounded-md px-2 text-xs bg-white"
              >
                {Object.values(MaputoDistrictId).map((d) => <option key={d} value={d}>{d}</option>)}
              </select>
            </div>
            <button type="submit" className="min-h-[38px] inline-flex items-center justify-center gap-1 rounded-md bg-slate-900 text-white text-xs font-semibold">
              <Plus className="h-3.5 w-3.5" aria-hidden="true" />
              Adicionar
            </button>
          </form>

          <ul className="divide-y divide-slate-100">
            {stations.map((s) => (
              <li key={s.id} className="py-2.5 flex items-center justify-between gap-3 text-xs">
                <div>
                  <p className="font-semibold text-slate-900">
                    <span className="font-mono text-slate-500 mr-2">{s.code}</span>
                    {s.name}
                  </p>
                  <p className="text-[11px] text-slate-500">{s.neighborhood}, {s.district}</p>
                </div>
                <div className="flex items-center gap-3">
                  <button
                    type="button"
                    onClick={() => saveStation({ ...s, active: !s.active })}
                    className={`font-semibold ${s.active ? 'text-emerald-700' : 'text-slate-400'}`}
                  >
                    {s.active ? 'Activa' : 'Inactiva'}
                  </button>
                  <button
                    type="button"
                    onClick={() => deleteStation(s.id)}
                    aria-label={`Remover ${s.name}`}
                    className="text-slate-400 hover:text-red-700 p-1"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </li>
            ))}
          </ul>
        </div>
      )}

      {/* Thermal Printer Defaults */}
      {tab === 'printer' && (
        <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-4 max-w-2xl">
          <div>
            <span className="block text-xs font-semibold text-slate-700 mb-1.5">Largura padrão do papel</span>
            <div className="flex gap-2">
              {([58, 80] as const).map((w) => (
                <button
                  key={w}
                  type="button"
                  onClick={() => saveGeneralField({ thermalPrinter: { ...settings.thermalPrinter, widthMm: w } })}
                  className={`min-h-[40px] px-4 rounded-lg border text-xs font-semibold ${
                    settings.thermalPrinter.widthMm === w ? 'bg-slate-900 text-white border-slate-900' : 'border-slate-300 text-slate-700'
                  }`}
                >
                  {w}mm
                </button>
              ))}
            </div>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label htmlFor="prt-h1" className="block text-xs font-semibold text-slate-700 mb-1">Cabeçalho Linha 1</label>
              <input
                id="prt-h1"
                type="text"
                value={settings.thermalPrinter.headerLine1}
                onChange={(e) => saveGeneralField({ thermalPrinter: { ...settings.thermalPrinter, headerLine1: e.target.value } })}
                className="w-full min-h-[40px] border border-slate-300 rounded-lg px-3 text-xs font-mono"
              />
            </div>
            <div>
              <label htmlFor="prt-h2" className="block text-xs font-semibold text-slate-700 mb-1">Cabeçalho Linha 2</label>
              <input
                id="prt-h2"
                type="text"
                value={settings.thermalPrinter.headerLine2}
                onChange={(e) => saveGeneralField({ thermalPrinter: { ...settings.thermalPrinter, headerLine2: e.target.value } })}
                className="w-full min-h-[40px] border border-slate-300 rounded-lg px-3 text-xs font-mono"
              />
            </div>
          </div>
          <div>
            <label htmlFor="prt-ft" className="block text-xs font-semibold text-slate-700 mb-1">Rodapé do talão</label>
            <input
              id="prt-ft"
              type="text"
              value={settings.thermalPrinter.footerText}
              onChange={(e) => saveGeneralField({ thermalPrinter: { ...settings.thermalPrinter, footerText: e.target.value } })}
              className="w-full min-h-[40px] border border-slate-300 rounded-lg px-3 text-xs font-mono"
            />
          </div>
          <label className="flex items-center gap-2 text-xs font-semibold text-slate-800 cursor-pointer">
            <input
              type="checkbox"
              checked={settings.thermalPrinter.includeQr}
              onChange={(e) => saveGeneralField({ thermalPrinter: { ...settings.thermalPrinter, includeQr: e.target.checked } })}
              className="h-4 w-4 rounded border-slate-300"
            />
            Incluir comando nativo QR Code (GS ( k) nos talões térmicos
          </label>
        </div>
      )}

      {/* Demo Users */}
      {tab === 'users' && (
        <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              if (!usrName.trim() || !usrEmail.trim()) return;
              await saveUser({
                id: `u-${Date.now()}`,
                name: usrName.trim(),
                email: usrEmail.trim(),
                role: usrRole,
                passwordDemo: 'demo123',
              });
              setUsrName('');
              setUsrEmail('');
            }}
            className="grid grid-cols-1 sm:grid-cols-4 gap-2.5 border-b border-slate-200 pb-4"
          >
            <input type="text" required value={usrName} onChange={(e) => setUsrName(e.target.value)} placeholder="Nome completo" className="min-h-[38px] border border-slate-300 rounded-md px-2.5 text-xs" />
            <input type="email" required value={usrEmail} onChange={(e) => setUsrEmail(e.target.value)} placeholder="email@maputo.local" className="min-h-[38px] border border-slate-300 rounded-md px-2.5 text-xs" />
            <select value={usrRole} onChange={(e) => setUsrRole(e.target.value as UserRole)} className="min-h-[38px] border border-slate-300 rounded-md px-2 text-xs bg-white">
              {Object.values(UserRole).map((r) => <option key={r} value={r}>{ROLE_LABELS[r]}</option>)}
            </select>
            <button type="submit" className="min-h-[38px] inline-flex items-center justify-center gap-1 rounded-md bg-slate-900 text-white text-xs font-semibold">
              <Plus className="h-3.5 w-3.5" aria-hidden="true" />
              Criar Utilizador
            </button>
          </form>

          <ul className="divide-y divide-slate-100">
            {users.map((u) => (
              <li key={u.id} className="py-2.5 flex items-center justify-between gap-2 text-xs">
                <div>
                  <p className="font-semibold text-slate-900">{u.name} <span className="font-normal text-slate-500">· {ROLE_LABELS[u.role]}</span></p>
                  <p className="font-mono text-[11px] text-slate-500">{u.email} · senha demo: {u.passwordDemo}</p>
                </div>
                {users.length > 1 && (
                  <button
                    type="button"
                    onClick={() => deleteUser(u.id)}
                    aria-label={`Remover utilizador ${u.name}`}
                    className="text-slate-400 hover:text-red-700 p-1"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                )}
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
};
