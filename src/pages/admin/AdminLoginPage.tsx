import React, { useEffect, useState } from 'react';
import {
  createUserWithEmailAndPassword,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
} from 'firebase/auth';
import { ArrowLeft, Eye, EyeOff, KeyRound, Loader2, Lock, Mail } from 'lucide-react';
import { usePortal } from '../../context/PortalContext';
import { OFFICIAL_LOGO_URL } from '../../data/seedCatalog';
import { auth } from '../../lib/firebase';

interface AdminLoginPageProps {
  onSuccess: () => void;
  onBackPortal: () => void;
}

async function parseJsonSafe(res: Response): Promise<Record<string, any>> {
  const raw = await res.text();
  if (!raw) return {};
  try {
    return JSON.parse(raw) as Record<string, any>;
  } catch {
    return {
      error:
        res.status >= 500
          ? `Erro no servidor (${res.status}). Tente novamente em alguns segundos.`
          : 'Resposta inesperada do servidor de autenticação.',
    };
  }
}

export const AdminLoginPage: React.FC<AdminLoginPageProps> = ({ onSuccess, onBackPortal }) => {
  const { setAdminSession, signInWithGoogleAdmin, logAudit } = usePortal();
  const [email, setEmail] = useState('admin@x.com');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [infoMsg, setInfoMsg] = useState<string | null>(null);
  const [serverConfigured, setServerConfigured] = useState<boolean | null>(null);

  useEffect(() => {
    fetch('/api/admin/auth/status', { credentials: 'include' })
      .then((r) => (r.ok ? parseJsonSafe(r) : null))
      .then((data) => {
        if (data) {
          setServerConfigured(Boolean(data.configured));
          if (data.adminEmail) setEmail(data.adminEmail);
        }
      })
      .catch(() => setServerConfigured(true));
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setInfoMsg(null);
    setLoading(true);

    const normalizedEmail = email.trim().toLowerCase();

    try {
      // 1. Try Firebase Email/Password if enabled in Firebase Console
      try {
        const fbCred = await signInWithEmailAndPassword(auth, normalizedEmail, password);
        const token = await fbCred.user.getIdToken();
        setAdminSession({
          email: fbCred.user.email || normalizedEmail,
          role: 'SUPERADMINISTRADOR',
          token,
          mode: 'firebase',
        });
        void logAudit('Login administrativo Firebase', 'security', `Acesso por ${normalizedEmail}`, 'security');
        onSuccess();
        return;
      } catch {
        // Fallback smoothly to server-verified authentication when Email/Password provider isn't active in Firebase Console
      }

      // 2. Server-verified authentication (or atomic first-run claim when ADMIN_PASSWORD isn't set in env)
      const endpoint =
        serverConfigured === false ? '/api/admin/auth/bootstrap' : '/api/admin/auth/login';

      let res = await fetch(endpoint, {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: normalizedEmail, password }),
      });
      let data = await parseJsonSafe(res);

      if (res.status === 409 && data.code === 'NEEDS_BOOTSTRAP') {
        setServerConfigured(false);
        res = await fetch('/api/admin/auth/bootstrap', {
          method: 'POST',
          credentials: 'include',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ email: normalizedEmail, password }),
        });
        data = await parseJsonSafe(res);
      }

      if (!res.ok) {
        throw new Error(data.error || 'E-mail ou senha inválidos.');
      }

      // Optional non-blocking sync with Firebase Email/Password if enabled in Firebase Console
      if (!auth.currentUser) {
        void createUserWithEmailAndPassword(auth, normalizedEmail, password).catch(() => {});
      }

      setAdminSession({
        email: data.user.email,
        role: data.user.role,
        mustChangePassword: data.user.mustChangePassword,
        token: data.token,
        mode: 'server',
      });
      void logAudit('Login administrativo', 'security', `Acesso concedido para ${data.user.email}`, 'security');
      onSuccess();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Não foi possível entrar no painel.');
    } finally {
      setLoading(false);
    }
  };

  const handleGoogleSignIn = async () => {
    setError(null);
    setLoading(true);
    try {
      await signInWithGoogleAdmin();
      onSuccess();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Falha no login com Google.');
    } finally {
      setLoading(false);
    }
  };

  const handleRecoverPassword = async () => {
    setError(null);
    setInfoMsg(null);
    try {
      await sendPasswordResetEmail(auth, email.trim());
      setInfoMsg('E-mail de redefinição enviado pelo Firebase Authentication.');
    } catch {
      setInfoMsg(
        'Para redefinir a senha administrativa do servidor, atualize ADMIN_PASSWORD nas variáveis de ambiente da Vercel ou altere dentro de Segurança no painel.'
      );
    }
  };

  return (
    <div className="min-h-screen bg-[#F3F6F4] flex flex-col items-center justify-center p-4">
      <div className="w-full max-w-md bg-white border border-stone-200 rounded-2xl p-8 shadow-sm space-y-6">
        <div className="text-center space-y-1.5">
          <div className="flex justify-center mb-2">
            <img
              src={OFFICIAL_LOGO_URL}
              alt="Folha Serrana TV"
              referrerPolicy="no-referrer"
              className="h-14 sm:h-16 w-auto max-w-[240px] object-contain bg-transparent select-none"
            />
          </div>
          <h1 className="font-editorial text-2xl font-bold text-[#111111]">Administração</h1>
          <p className="text-xs font-medium text-zinc-800">
            Um canal a serviço do povo! — Acesso restrito à equipe autorizada
          </p>
        </div>

        {serverConfigured === false && (
          <div className="bg-emerald-50 border border-emerald-200 rounded-xl p-3 text-xs text-emerald-900">
            <strong>Primeiro acesso:</strong> digite seu e-mail e defina a senha inicial (mínimo 6 caracteres) para ativar e abrir o painel imediatamente.
          </div>
        )}

        <form onSubmit={(e) => void handleSubmit(e)} className="space-y-4">
          <div className="space-y-1">
            <label className="text-xs font-bold text-[#1A1A1A]">E-mail administrativo</label>
            <div className="relative">
              <Mail className="w-4 h-4 text-zinc-600 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="admin@x.com"
                className="w-full pl-9 pr-3 py-2.5 text-sm text-[#1A1A1A] border border-stone-300 rounded-lg focus:outline-none focus:border-[#006a4f]"
              />
            </div>
          </div>

          <div className="space-y-1">
            <label className="text-xs font-bold text-[#1A1A1A]">Senha</label>
            <div className="relative">
              <Lock className="w-4 h-4 text-zinc-600 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type={showPassword ? 'text' : 'password'}
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Digite sua senha"
                className="w-full pl-9 pr-10 py-2.5 text-sm text-[#1A1A1A] border border-stone-300 rounded-lg focus:outline-none focus:border-[#006a4f]"
              />
              <button
                type="button"
                onClick={() => setShowPassword((v) => !v)}
                aria-label={showPassword ? 'Ocultar senha' : 'Mostrar senha'}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-zinc-700 hover:text-[#111111]"
              >
                {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
          </div>

          {error && (
            <div className="text-xs text-red-700 bg-red-50 border border-red-200 rounded-lg px-3 py-2">
              {error}
            </div>
          )}

          {infoMsg && (
            <div className="text-xs text-blue-800 bg-blue-50 border border-blue-200 rounded-lg px-3 py-2">
              {infoMsg}
            </div>
          )}

          <button
            type="submit"
            disabled={loading}
            className="w-full py-2.5 bg-[#006a4f] hover:bg-[#205d39] text-white text-sm font-semibold rounded-lg transition-colors flex items-center justify-center gap-2 disabled:opacity-60"
          >
            {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : null}
            {serverConfigured === false ? 'Ativar Senha e Entrar' : 'Entrar'}
          </button>
        </form>

        <div className="relative flex items-center py-1">
          <div className="flex-grow border-t border-stone-200" />
          <span className="shrink mx-3 text-[11px] font-semibold uppercase tracking-wider text-zinc-700">
            ou acesso Firebase
          </span>
          <div className="flex-grow border-t border-stone-200" />
        </div>

        <button
          type="button"
          disabled={loading}
          onClick={() => void handleGoogleSignIn()}
          className="w-full py-2.5 border border-stone-300 bg-white hover:bg-stone-50 text-[#1A1A1A] text-xs font-semibold rounded-lg transition-colors flex items-center justify-center gap-2"
        >
          Entrar com Google (Gravação Permanente no Banco)
        </button>

        <div className="flex items-center justify-between pt-2 text-xs font-medium text-zinc-800">
          <button
            type="button"
            onClick={onBackPortal}
            className="inline-flex items-center gap-1 hover:text-[#006a4f]"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            Voltar ao Portal
          </button>
          <button
            type="button"
            onClick={() => void handleRecoverPassword()}
            className="inline-flex items-center gap-1 hover:text-[#006a4f]"
          >
            <KeyRound className="w-3.5 h-3.5" />
            Recuperar senha
          </button>
        </div>
      </div>
    </div>
  );
};
