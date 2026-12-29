import React, { useEffect, useState } from 'react';
import { Lock, ShieldCheck, X } from 'lucide-react';
import { apiFetch, setAuthToken } from '../lib/api';
import type { AuthUser } from '../types';

interface AuthModalProps {
  open: boolean;
  bootstrapRequired: boolean;
  onClose: () => void;
  onAuthenticated: (user: AuthUser) => void;
}

export const AuthModal: React.FC<AuthModalProps> = ({
  open,
  bootstrapRequired,
  onClose,
  onAuthenticated,
}) => {
  const [mode, setMode] = useState<'login' | 'setup'>(
    bootstrapRequired ? 'setup' : 'login'
  );
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [bootstrapPasscode, setBootstrapPasscode] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (open) {
      setMode(bootstrapRequired ? 'setup' : 'login');
      setError('');
    }
  }, [open, bootstrapRequired]);

  if (!open) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      let resp: { token: string; user: AuthUser };
      if (mode === 'setup') {
        resp = await apiFetch('/api/auth/setup', {
          method: 'POST',
          body: JSON.stringify({ fullName, email, password, bootstrapPasscode }),
        });
      } else {
        resp = await apiFetch('/api/auth/login', {
          method: 'POST',
          body: JSON.stringify({ email, password }),
        });
      }
      setAuthToken(resp.token);
      onAuthenticated(resp.user);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Pengesahan gagal.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs">
      <div className="w-full max-w-md border border-slate-200 bg-white p-6 shadow-xl dark:border-slate-800 dark:bg-slate-900">
        <div className="mb-5 flex items-start justify-between border-b border-slate-200 pb-4 dark:border-slate-800">
          <div>
            <p className="text-xs font-semibold tracking-wider text-amber-600 uppercase dark:text-amber-400">
              Akses Pentadbir Sahaja · RBAC
            </p>
            <h2 className="mt-1 text-lg font-bold text-slate-900 dark:text-white">
              {mode === 'setup'
                ? 'Aktifkan Akaun Super Admin'
                : 'Log Masuk Admin'}
            </h2>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              Guru boleh terus menggunakan aplikasi ini tanpa perlu log masuk.
            </p>
          </div>
          <button
            onClick={onClose}
            className="p-1 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200"
            aria-label="Tutup"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="mb-4 flex gap-1 border-b border-slate-200 dark:border-slate-800">
          <button
            type="button"
            onClick={() => {
              setMode('login');
              setError('');
            }}
            className={`px-3 py-2 text-xs font-semibold whitespace-nowrap ${
              mode === 'login'
                ? 'border-b-2 border-[#1F5F52] text-[#1F5F52] dark:border-emerald-400 dark:text-emerald-400'
                : 'text-slate-500 hover:text-slate-800 dark:text-slate-400'
            }`}
          >
            Log Masuk Admin
          </button>
          <button
            type="button"
            onClick={() => {
              setMode('setup');
              setError('');
            }}
            className={`px-3 py-2 text-xs font-semibold whitespace-nowrap ${
              mode === 'setup'
                ? 'border-b-2 border-amber-600 text-amber-700 dark:border-amber-400 dark:text-amber-400'
                : 'text-slate-500 hover:text-slate-800 dark:text-slate-400'
            }`}
          >
            {bootstrapRequired ? 'Persediaan Super Admin' : 'Pemulihan Admin'}
          </button>
        </div>

        {mode === 'setup' && (
          <div className="mb-4 border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900 dark:border-amber-900/50 dark:bg-amber-950/40 dark:text-amber-200">
            {bootstrapRequired
              ? 'Tiada Super Admin didaftarkan lagi. Cipta akaun Super Admin pertama untuk mengakses Pengurusan Admin.'
              : 'Super Admin telah wujud. Masukkan kod laluan persediaan persekitaran (jika dikonfigurasi) untuk menambah Super Admin.'}
          </div>
        )}

        {error && (
          <div className="mb-4 border border-red-200 bg-red-50 px-3 py-2 text-xs font-medium text-red-700 dark:border-red-900/60 dark:bg-red-950/40 dark:text-red-300">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-3.5">
          {mode === 'setup' && (
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                Nama Penuh Admin
              </label>
              <input
                type="text"
                required
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                placeholder="cth: NORLEILA BINTI ISMAIL"
                className="w-full border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
              />
            </div>
          )}

          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">
              E-mel Admin
            </label>
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="admin@moe-dl.edu.my"
              className="w-full border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">
              Kata Laluan
            </label>
            <input
              type="password"
              required
              minLength={6}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Minimum 6 aksara"
              className="w-full border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
            />
          </div>

          {mode === 'setup' && !bootstrapRequired && (
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                Kod Laluan Persediaan (ADMIN_BOOTSTRAP_PASSCODE)
              </label>
              <input
                type="password"
                value={bootstrapPasscode}
                onChange={(e) => setBootstrapPasscode(e.target.value)}
                className="w-full border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
              />
            </div>
          )}

          <button
            type="submit"
            disabled={loading}
            className="flex w-full items-center justify-center gap-2 bg-[#1F5F52] px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-[#184B41] disabled:opacity-60"
          >
            {mode === 'setup' ? (
              <ShieldCheck className="h-4 w-4" />
            ) : (
              <Lock className="h-4 w-4" />
            )}
            {loading
              ? 'Sedang memproses...'
              : mode === 'setup'
              ? 'Cipta Akaun Super Admin'
              : 'Log Masuk Admin'}
          </button>
        </form>
      </div>
    </div>
  );
};
