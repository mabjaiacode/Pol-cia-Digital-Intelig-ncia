import React, { useState } from 'react';
import { ShieldCheck, X, LogIn } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { ROLE_LABELS } from '../../types';

export const LoginModal: React.FC = () => {
  const { loginModalOpen, setLoginModalOpen, users, switchUser, activeUser, notify } = useApp();
  const [email, setEmail] = useState(activeUser.email);
  const [password, setPassword] = useState('demo123');
  const [error, setError] = useState('');

  if (!loginModalOpen) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const matched = users.find(
      (u) => u.email.toLowerCase() === email.trim().toLowerCase() && u.passwordDemo === password
    );
    if (!matched) {
      setError('Credenciais inválidas. Utilize um dos perfis de demonstração abaixo (palavra-passe: demo123).');
      return;
    }
    setError('');
    switchUser(matched);
    setLoginModalOpen(false);
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-900/60 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="login-modal-title"
    >
      <div className="bg-white border border-slate-300 rounded-xl shadow-2xl w-full max-w-lg overflow-hidden">
        <div className="flex items-center justify-between px-5 py-4 bg-slate-900 text-white">
          <div className="flex items-center gap-2.5">
            <ShieldCheck className="h-5 w-5" aria-hidden="true" />
            <div>
              <h2 id="login-modal-title" className="text-sm font-semibold">Acesso Simulado (RBAC Local)</h2>
              <p className="text-xs text-slate-300">Autenticação demonstrativa sem servidor externo</p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setLoginModalOpen(false)}
            aria-label="Fechar ecrã de login"
            className="text-slate-300 hover:text-white p-1"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="p-5 space-y-5">
          <form onSubmit={handleSubmit} className="space-y-3">
            <div>
              <label htmlFor="login-email" className="block text-xs font-semibold text-slate-700 mb-1">
                E-mail institucional / demonstração
              </label>
              <input
                id="login-email"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
                className="w-full min-h-[42px] px-3 py-2 text-sm border border-slate-300 rounded-lg focus:border-slate-900"
              />
            </div>
            <div>
              <label htmlFor="login-pass" className="block text-xs font-semibold text-slate-700 mb-1">
                Palavra-passe de demonstração
              </label>
              <input
                id="login-pass"
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
                className="w-full min-h-[42px] px-3 py-2 text-sm border border-slate-300 rounded-lg focus:border-slate-900"
              />
            </div>
            {error && <p className="text-xs text-red-700 font-medium">{error}</p>}
            <button
              type="submit"
              className="w-full min-h-[44px] inline-flex items-center justify-center gap-2 rounded-lg bg-slate-900 text-white text-sm font-semibold hover:bg-slate-800"
            >
              <LogIn className="h-4 w-4" aria-hidden="true" />
              Entrar na Sessão Local
            </button>
          </form>

          <div className="border-t border-slate-200 pt-4 space-y-2">
            <p className="text-xs font-semibold text-slate-700">Ou seleccione um perfil imediato:</p>
            <div className="grid grid-cols-1 gap-1.5">
              {users.map((u) => {
                const isActive = u.id === activeUser.id;
                return (
                  <button
                    key={u.id}
                    type="button"
                    onClick={() => {
                      switchUser(u);
                      setLoginModalOpen(false);
                      notify(`Sessão iniciada como ${ROLE_LABELS[u.role]}`, u.name, 'success');
                    }}
                    className={`w-full text-left px-3 py-2.5 rounded-lg border text-xs flex items-center justify-between gap-2 transition-colors ${
                      isActive
                        ? 'border-slate-900 bg-slate-100 font-semibold text-slate-900'
                        : 'border-slate-200 hover:bg-slate-50 text-slate-800'
                    }`}
                  >
                    <span className="truncate">
                      <span className="font-semibold">{ROLE_LABELS[u.role]}</span>
                      <span className="text-slate-500"> · {u.name}</span>
                    </span>
                    <span className="font-mono text-[11px] text-slate-500 shrink-0">demo123</span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
