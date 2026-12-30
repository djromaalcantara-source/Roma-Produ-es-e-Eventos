import { LogOut, ShieldAlert } from 'lucide-react';
import { RomaLogo } from './RomaLogo';

interface AccessDeniedProps {
  email: string;
  onSignOut: () => Promise<void>;
  reason?: 'not_granted' | 'inactive' | 'no_venues';
}

export function AccessDenied({
  email,
  onSignOut,
  reason = 'not_granted',
}: AccessDeniedProps) {
  const description =
    reason === 'inactive'
      ? 'O acesso desta conta foi temporariamente desativado pela Roma Produções e Eventos.'
      : reason === 'no_venues'
      ? 'Sua conta está cadastrada, mas ainda não há restaurantes ou agendas de artistas liberados.'
      : 'Esta conta Google ainda não foi liberada pela Roma Produções e Eventos.';

  return (
    <div className="min-h-screen flex items-center justify-center bg-[#F6F7F9] px-6 py-12">
      <div className="max-w-md w-full bg-white border border-slate-200 rounded-xl p-10 text-center">
        <div className="flex justify-center mb-6">
          <RomaLogo variant="full" />
        </div>

        <div className="mx-auto w-14 h-14 rounded-2xl liquid-glass-icon-light lg-light-amber text-amber-700 flex items-center justify-center mb-4">
          <ShieldAlert className="w-6 h-6 relative z-10" />
        </div>

        <h1 className="font-display text-lg font-semibold text-slate-900 mb-2">
          Acesso restrito
        </h1>
        <p className="text-sm text-slate-600 leading-relaxed mb-3">
          {description}
        </p>
        <p className="text-xs font-mono text-slate-500 bg-slate-50 border border-slate-200 rounded-lg py-2 px-3 mb-7 break-all">
          {email}
        </p>

        <button
          type="button"
          onClick={onSignOut}
          className="w-full h-10 px-4 rounded-lg bg-slate-900 text-white text-sm font-medium hover:bg-slate-800 transition-colors inline-flex items-center justify-center gap-2 cursor-pointer"
        >
          <LogOut className="w-4 h-4" />
          Sair e trocar de conta
        </button>
      </div>
    </div>
  );
}
