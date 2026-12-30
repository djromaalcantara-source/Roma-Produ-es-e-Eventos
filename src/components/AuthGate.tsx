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
    <div className="min-h-screen bg-[#F6F7F9] flex flex-col lg:grid lg:grid-cols-12">
      {/* Clean photography panel */}
      <div className="relative overflow-hidden bg-slate-950 h-[38vh] min-h-[240px] lg:h-auto lg:min-h-screen lg:col-span-7">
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
        <div className="absolute inset-0 bg-black/20" />
      </div>

      {/* Minimal login panel */}
      <div className="flex-1 flex items-center justify-center p-6 sm:p-10 lg:col-span-5">
        <div className="w-full max-w-sm bg-white border border-slate-200 rounded-xl p-10 text-center">
          <div className="flex justify-center mb-6">
            <RomaLogo variant="full" />
          </div>

          <p className="text-sm text-slate-600 mb-8 text-balance">
            Gestão de Agenda Musical
          </p>

          {error && (
            <div className="mb-4 px-3.5 py-2.5 rounded-lg bg-red-50 border border-red-200 text-sm text-red-700 text-left">
              {error}
            </div>
          )}

          <button
            type="button"
            disabled={loading}
            onClick={handleClick}
            className="w-full h-11 px-4 rounded-lg bg-slate-900 text-white text-sm font-medium hover:bg-slate-800 transition-colors flex items-center justify-center gap-3 disabled:opacity-60 cursor-pointer whitespace-nowrap"
          >
            <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
              <path
                fill="#FFFFFF"
                d="M21.35 11.1h-9.17v2.73h6.51c-.33 3.81-3.5 5.44-6.5 5.44C8.36 19.27 5 16.25 5 12c0-4.1 3.2-7.27 7.2-7.27 3.09 0 4.9 1.97 4.9 1.97L19 4.72S16.56 2 12.1 2C6.42 2 2.03 6.8 2.03 12c0 5.05 4.13 10 10.22 10 5.35 0 9.25-3.67 9.25-9.09 0-1.15-.15-1.81-.15-1.81z"
              />
            </svg>
            {loading ? 'Conectando...' : 'Entrar com Google'}
          </button>
        </div>
      </div>
    </div>
  );
}
