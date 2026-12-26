interface RomaLogoProps {
  variant?: 'mark' | 'full';
  className?: string;
}

const FULL_LOGO_SRC = '/assets/aistudio/Co_pia_de_ROMA_120621a2.png';
const MARK_LOGO_SRC = '/logo-mark.png';

/**
 * Logo oficial da Roma Produções e Eventos.
 */
export function RomaLogo({ variant = 'mark', className = '' }: RomaLogoProps) {
  if (variant === 'full') {
    return (
      <img
        src={FULL_LOGO_SRC}
        alt="Roma Produções e Eventos"
        referrerPolicy="no-referrer"
        className={`w-48 h-auto object-contain select-none ${className}`}
      />
    );
  }

  return (
    <img
      src={MARK_LOGO_SRC}
      alt="Roma Produções e Eventos"
      referrerPolicy="no-referrer"
      className={`object-contain select-none ${className}`}
    />
  );
}
