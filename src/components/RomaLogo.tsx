interface RomaLogoProps {
  variant?: 'mark' | 'full';
  className?: string;
}

/**
 * Vetor fiel à identidade visual da Roma Produções e Eventos:
 * fone de ouvido amarelo dourado com silhueta de guitarra preta ao centro.
 */
export function RomaLogo({ variant = 'mark', className = '' }: RomaLogoProps) {
  if (variant === 'full') {
    return (
      <div className={`inline-flex flex-col items-center select-none ${className}`}>
        <svg
          viewBox="0 0 220 185"
          className="w-40 h-auto"
          role="img"
          aria-label="Logo Roma Produções e Eventos"
        >
          {/* Yellow headphone arc (split around guitar neck) */}
          <path
            d="M43 108 C43 60, 68 38, 97 34 L97 48 C76 52, 57 70, 57 108 Z"
            fill="#FFE156"
          />
          <path
            d="M177 108 C177 60, 152 38, 123 34 L123 48 C144 52, 163 70, 163 108 Z"
            fill="#FFE156"
          />

          {/* Left ear cup (yellow outer + black inner cushion) */}
          <path
            d="M42 106 C38 106, 36 112, 36 128 C36 146, 39 156, 48 158 C53 159, 57 156, 57 150 L57 106 Z"
            fill="#FFE156"
          />
          <rect x="59" y="108" width="9" height="49" rx="4.5" fill="#0A0A0A" />

          {/* Right ear cup (yellow outer + black inner cushion) */}
          <path
            d="M178 106 C182 106, 184 112, 184 128 C184 146, 181 156, 172 158 C167 159, 163 156, 163 150 L163 106 Z"
            fill="#FFE156"
          />
          <rect x="152" y="108" width="9" height="49" rx="4.5" fill="#0A0A0A" />

          {/* Black guitar silhouette */}
          {/* Headstock & tuning pegs */}
          <circle cx="101" cy="14" r="2.1" fill="#0A0A0A" />
          <circle cx="101" cy="20" r="2.1" fill="#0A0A0A" />
          <circle cx="101" cy="26" r="2.1" fill="#0A0A0A" />
          <circle cx="119" cy="14" r="2.1" fill="#0A0A0A" />
          <circle cx="119" cy="20" r="2.1" fill="#0A0A0A" />
          <circle cx="119" cy="26" r="2.1" fill="#0A0A0A" />
          <path
            d="M103 10 C106 8, 114 8, 117 10 L116 30 L113.5 34 L106.5 34 L104 30 Z"
            fill="#0A0A0A"
          />
          {/* Neck */}
          <rect x="106.5" y="33" width="7" height="58" fill="#0A0A0A" />
          {/* Body (single-cut classic electric guitar) */}
          <path
            d="M106.5 89
               C99 89, 95 97, 94 102
               C91 102, 87 95, 84 95
               C81 95, 80 100, 82 106
               C85 113, 86 116, 81 122
               C74 131, 74 147, 81 158
               C88 168, 99 173, 110 173
               C121 173, 132 168, 139 158
               C146 147, 146 131, 139 122
               C134 116, 135 113, 138 106
               C140 100, 139 95, 136 95
               C133 95, 129 102, 126 102
               C125 97, 121 89, 113.5 89 Z"
            fill="#0A0A0A"
          />
          {/* Pickguard */}
          <path
            d="M115 103 L125 130 C125 133, 121 135, 116 134 Z"
            fill="#FFFFFF"
          />
          {/* Bridge */}
          <rect x="101" y="143" width="18" height="2.8" rx="1.4" fill="#FFFFFF" />
          {/* Control knobs */}
          <circle cx="129" cy="143" r="2.7" fill="#FFFFFF" />
          <circle cx="135" cy="148" r="2.7" fill="#FFFFFF" />
          <circle cx="124" cy="153" r="2.7" fill="#FFFFFF" />
          <circle cx="130" cy="158" r="2.7" fill="#FFFFFF" />
        </svg>

        <div className="text-center -mt-1 leading-none">
          <div
            className="font-display font-black tracking-tight text-4xl"
            style={{ color: '#FFE156', textShadow: '0 1px 0 rgba(15,23,42,0.08)' }}
          >
            ROMA
          </div>
          <div className="mt-1.5 text-[11px] font-bold tracking-[0.22em] text-slate-950 uppercase">
            Produções &amp; Eventos
          </div>
        </div>
      </div>
    );
  }

  return (
    <svg
      viewBox="30 6 160 172"
      className={className}
      role="img"
      aria-label="Roma Produções e Eventos"
    >
      <path
        d="M43 108 C43 60, 68 38, 97 34 L97 48 C76 52, 57 70, 57 108 Z"
        fill="#FFE156"
      />
      <path
        d="M177 108 C177 60, 152 38, 123 34 L123 48 C144 52, 163 70, 163 108 Z"
        fill="#FFE156"
      />
      <path
        d="M42 106 C38 106, 36 112, 36 128 C36 146, 39 156, 48 158 C53 159, 57 156, 57 150 L57 106 Z"
        fill="#FFE156"
      />
      <rect x="59" y="108" width="9" height="49" rx="4.5" fill="#0A0A0A" />
      <path
        d="M178 106 C182 106, 184 112, 184 128 C184 146, 181 156, 172 158 C167 159, 163 156, 163 150 L163 106 Z"
        fill="#FFE156"
      />
      <rect x="152" y="108" width="9" height="49" rx="4.5" fill="#0A0A0A" />
      <circle cx="101" cy="14" r="2.1" fill="#0A0A0A" />
      <circle cx="101" cy="20" r="2.1" fill="#0A0A0A" />
      <circle cx="101" cy="26" r="2.1" fill="#0A0A0A" />
      <circle cx="119" cy="14" r="2.1" fill="#0A0A0A" />
      <circle cx="119" cy="20" r="2.1" fill="#0A0A0A" />
      <circle cx="119" cy="26" r="2.1" fill="#0A0A0A" />
      <path
        d="M103 10 C106 8, 114 8, 117 10 L116 30 L113.5 34 L106.5 34 L104 30 Z"
        fill="#0A0A0A"
      />
      <rect x="106.5" y="33" width="7" height="58" fill="#0A0A0A" />
      <path
        d="M106.5 89
           C99 89, 95 97, 94 102
           C91 102, 87 95, 84 95
           C81 95, 80 100, 82 106
           C85 113, 86 116, 81 122
           C74 131, 74 147, 81 158
           C88 168, 99 173, 110 173
           C121 173, 132 168, 139 158
           C146 147, 146 131, 139 122
           C134 116, 135 113, 138 106
           C140 100, 139 95, 136 95
           C133 95, 129 102, 126 102
           C125 97, 121 89, 113.5 89 Z"
        fill="#0A0A0A"
      />
      <path
        d="M115 103 L125 130 C125 133, 121 135, 116 134 Z"
        fill="#FFFFFF"
      />
      <rect x="101" y="143" width="18" height="2.8" rx="1.4" fill="#FFFFFF" />
      <circle cx="129" cy="143" r="2.7" fill="#FFFFFF" />
      <circle cx="135" cy="148" r="2.7" fill="#FFFFFF" />
      <circle cx="124" cy="153" r="2.7" fill="#FFFFFF" />
      <circle cx="130" cy="158" r="2.7" fill="#FFFFFF" />
    </svg>
  );
}
