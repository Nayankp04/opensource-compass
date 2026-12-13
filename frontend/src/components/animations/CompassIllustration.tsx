export function CompassIllustration({ compact = false }: { compact?: boolean }) {
  return (
    <div
      className={`relative flex items-center justify-center ${compact ? 'w-56 h-56 sm:w-64 sm:h-64' : 'w-72 h-72 sm:w-88 sm:h-88'}`}
    >
      {/* Luminous lavender-cyan 3D ambient glow matching uploaded screenshot */}
      <div className="absolute inset-4 rounded-full bg-gradient-to-tr from-[#8B5CF6]/40 via-[#C4B5FD]/35 to-[#67E8F9]/40 blur-2xl animate-pulse-glow" />

      <svg
        viewBox="0 0 360 360"
        className="w-full h-full drop-shadow-[0_24px_48px_rgba(109,93,251,0.28)] animate-float-slow"
        fill="none"
      >
        <defs>
          <linearGradient id="ringGrad" x1="20" y1="20" x2="340" y2="340" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#7C3AED" />
            <stop offset="50%" stopColor="#A78BFA" />
            <stop offset="100%" stopColor="#38BDF8" />
          </linearGradient>
          <linearGradient id="bezelGlass" x1="70" y1="60" x2="290" y2="300" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.96" />
            <stop offset="55%" stopColor="#EDE9FE" stopOpacity="0.9" />
            <stop offset="100%" stopColor="#DBEAFE" stopOpacity="0.88" />
          </linearGradient>
          <linearGradient id="needleNorth" x1="180" y1="78" x2="180" y2="180" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#4F46E5" />
            <stop offset="100%" stopColor="#7C3AED" />
          </linearGradient>
          <linearGradient id="needleSouth" x1="180" y1="180" x2="180" y2="282" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#C4B5FD" />
            <stop offset="100%" stopColor="#E0E7FF" />
          </linearGradient>
        </defs>

        {/* Elliptical 3D orbital rings */}
        <ellipse
          cx="180"
          cy="180"
          rx="162"
          ry="72"
          transform="rotate(-24 180 180)"
          stroke="url(#ringGrad)"
          strokeWidth="2.5"
          strokeOpacity="0.55"
        />
        <ellipse
          cx="180"
          cy="180"
          rx="148"
          ry="64"
          transform="rotate(24 180 180)"
          stroke="#FFFFFF"
          strokeWidth="2"
          strokeOpacity="0.7"
        />

        {/* Luminous Frosted Lavender Glass Compass Bezel */}
        <circle cx="180" cy="180" r="118" fill="url(#bezelGlass)" stroke="url(#ringGrad)" strokeWidth="6" />
        <circle cx="180" cy="180" r="98" fill="#F8FAFF" fillOpacity="0.82" stroke="rgba(139,92,246,0.28)" strokeWidth="2" />

        {/* Cardinal ticks */}
        <path
          d="M180 86 V98 M180 262 V274 M86 180 H98 M262 180 H274"
          stroke="#7C3AED"
          strokeWidth="3.5"
          strokeLinecap="round"
        />

        {/* Compass Needle */}
        <g transform="rotate(34 180 180)">
          <polygon points="180,92 198,180 180,170 162,180" fill="url(#needleNorth)" />
          <polygon points="180,268 162,180 180,190 198,180" fill="url(#needleSouth)" />
          <circle cx="180" cy="180" r="11" fill="#FFFFFF" stroke="#7C3AED" strokeWidth="3.5" />
        </g>

        {/* Orbiting 3D spheres */}
        <circle cx="318" cy="118" r="11" fill="#6D28D9" />
        <circle cx="298" cy="242" r="9" fill="#38BDF8" />
        <circle cx="62" cy="246" r="10" fill="#7C3AED" />
      </svg>
    </div>
  );
}
