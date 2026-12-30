import { useRef, useState } from 'react';
import { RomaLogo } from './RomaLogo';

interface AuthGateProps {
  onSignIn: () => Promise<void>;
}

const HERO_IMAGE = '/assets/aistudio/IMG_3554_0e0e47ed.jpeg';

const SILENT_AUTH_CODES = new Set([
  'auth/popup-closed-by-user',
  'auth/cancelled-popup-request',
]);

function getAuthErrorMessage(code?: string): string {
  switch (code) {
    case 'auth/popup-blocked':
      return 'O navegador bloqueou a janela de login. Libere pop-ups para este site e tente novamente.';
    case 'auth/unauthorized-domain':
      return 'Este domínio não está autorizado para login no Firebase.';
    case 'auth/network-request-failed':
      return 'Sem conexão no momento. Verifique sua internet e tente novamente.';
    default:
      return 'Não foi possível entrar com o Google. Tente novamente.';
  }
}

export function AuthGate({ onSignIn }: AuthGateProps) {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [imgFailed, setImgFailed] = useState(false);
  const inFlightRef = useRef(false);

  const handleClick = async () => {
    if (inFlightRef.current) return;
    inFlightRef.current = true;
    setError('');
    setLoading(true);
    try {
      await onSignIn();
    } catch (err) {
      const code =
        typeof err === 'object' && err !== null && 'code' in err
          ? String((err as { code: unknown }).code)
          : undefined;
      if (code && SILENT_AUTH_CODES.has(code)) {
        return;
      }
      console.error('Erro no login:', err);
      setError(getAuthErrorMessage(code));
    } finally {
      inFlightRef.current = false;
      setLoading(false);
    }
  };

  return (
    <div className="relative min-h-screen overflow-hidden bg-slate-950 flex flex-col lg:grid lg:grid-cols-12">
      {/* Full-bleed atmospheric photo backdrop so Liquid Glass genuinely refracts real tones */}
      <div className="absolute inset-0 pointer-events-none" aria-hidden="true">
        {!imgFailed ? (
          <img
            src={HERO_IMAGE}
            alt=""
            referrerPolicy="no-referrer"
            onError={() => setImgFailed(true)}
            className="w-full h-full object-cover object-[42%_22%] scale-105 blur-2xl opacity-55 lg:opacity-45"
          />
        ) : (
          <div className="w-full h-full bg-gradient-to-br from-slate-900 via-slate-800 to-teal-950" />
        )}
        <div className="liquid-glass-auth-glow absolute inset-0" />
      </div>

      {/* Crisp photography panel on desktop */}
      <div className="relative hidden lg:block overflow-hidden lg:col-span-7">
        {!imgFailed ? (
          <img
            src={HERO_IMAGE}
            alt="Apresentação de música ao vivo"
            referrerPolicy="no-referrer"
            onError={() => setImgFailed(true)}
            className="absolute inset-0 w-full h-full object-cover object-[42%_22%]"
          />
        ) : (
          <div className="absolute inset-0 bg-gradient-to-br from-slate-900 via-slate-800 to-teal-950" />
        )}
        <div className="absolute inset-0 bg-gradient-to-r from-black/15 via-black/10 to-slate-950/45" />
      </div>

      {/* Liquid Glass login panel */}
      <div className="relative z-10 flex-1 flex items-center justify-center p-6 sm:p-10 lg:col-span-5">
        <div className="liquid-glass-card liquid-content-enter w-full max-w-sm rounded-3xl p-8 sm:p-10 text-center">
          <div className="relative z-10">
            <div className="flex justify-center mb-6">
              <RomaLogo variant="full" className="drop-shadow-[0_4px_12px_rgba(15,23,42,0.12)]" />
            </div>

            <p className="text-sm font-medium text-slate-800/90 mb-8 text-balance">
              Gestão de Agenda Musical
            </p>

            {error && (
              <div className="mb-4 px-3.5 py-2.5 rounded-xl bg-rose-50/80 backdrop-blur-md border border-rose-200/80 text-sm text-rose-800 text-left shadow-xs">
                {error}
              </div>
            )}

            <button
              type="button"
              disabled={loading}
              onClick={handleClick}
              className="liquid-glass-btn-dark w-full h-12 px-5 rounded-2xl text-white text-sm font-semibold flex items-center justify-center gap-3 disabled:opacity-70 cursor-pointer whitespace-nowrap"
            >
              {loading ? (
                <span
                  aria-hidden="true"
                  className="relative z-10 w-4 h-4 rounded-full border-2 border-white/35 border-t-white animate-spin shrink-0"
                />
              ) : (
                <svg className="relative z-10 w-4 h-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
                  <path
                    fill="#FFFFFF"
                    d="M21.35 11.1h-9.17v2.73h6.51c-.33 3.81-3.5 5.44-6.5 5.44C8.36 19.27 5 16.25 5 12c0-4.1 3.2-7.27 7.2-7.27 3.09 0 4.9 1.97 4.9 1.97L19 4.72S16.56 2 12.1 2C6.42 2 2.03 6.8 2.03 12c0 5.05 4.13 10 10.22 10 5.35 0 9.25-3.67 9.25-9.09 0-1.15-.15-1.81-.15-1.81z"
                  />
                </svg>
              )}
              <span className="relative z-10">
                {loading ? 'Conectando...' : 'Entrar com Google'}
              </span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
