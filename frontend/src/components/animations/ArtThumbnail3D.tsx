// Lightweight procedural 3D glass & pastel sculptural thumbnails (inspired by uploaded Glassmorph reference)
export function ArtThumbnail3D({
  variant = 0,
  label,
}: {
  variant?: number;
  label?: string;
}) {
  const v = Math.abs(variant) % 4;

  const themes = [
    'from-[#A5F3FC] via-[#C4B5FD] to-[#FBCFE8]',
    'from-[#BAE6FD] via-[#A78BFA] to-[#818CF8]',
    'from-[#FDE68A] via-[#F9A8D4] to-[#C4B5FD]',
    'from-[#E0E7FF] via-[#93C5FD] to-[#C084FC]',
  ];

  return (
    <div
      className={`relative overflow-hidden rounded-2xl bg-gradient-to-br ${themes[v]} w-full h-full min-h-[104px] flex items-center justify-center shadow-inner`}
    >
      {/* 3D floating sculptural sphere */}
      {v === 0 && (
        <div className="relative flex items-center justify-center">
          <div className="w-16 h-16 rounded-full bg-gradient-to-tr from-[#6D28D9] via-[#8B5CF6] to-[#22D3EE] shadow-[0_14px_28px_-6px_rgba(109,40,217,0.45)]" />
          <div className="absolute -top-2 -right-3 w-7 h-7 rounded-full bg-white/55 backdrop-blur-md border border-white/80" />
          <div className="absolute -bottom-2 -left-3 w-5 h-5 rounded-full bg-[#22D3EE]/70 blur-[1px]" />
        </div>
      )}

      {/* 3D ribbed / layered orb */}
      {v === 1 && (
        <div className="relative flex items-center justify-center">
          <div className="w-16 h-16 rounded-full bg-gradient-to-br from-[#3B82F6] via-[#8B5CF6] to-[#F472B6] shadow-[0_14px_28px_-6px_rgba(59,130,246,0.45)] flex flex-col justify-evenly overflow-hidden p-1">
            <div className="h-1.5 rounded-full bg-white/35" />
            <div className="h-1.5 rounded-full bg-white/25" />
            <div className="h-1.5 rounded-full bg-white/35" />
          </div>
          <div className="absolute -top-1 -left-2 w-6 h-6 rounded-xl rotate-12 bg-white/55 backdrop-blur-md border border-white/80" />
        </div>
      )}

      {/* 3D frosted arch / portal */}
      {v === 2 && (
        <div className="relative flex items-end justify-center">
          <div className="w-16 h-14 rounded-t-full bg-gradient-to-b from-white/75 to-[#8B5CF6]/45 border border-white/80 backdrop-blur-md flex items-end justify-center p-2 shadow-lg">
            <div className="w-6 h-6 rounded-full bg-gradient-to-tr from-[#6D28D9] to-[#22D3EE]" />
          </div>
        </div>
      )}

      {/* 3D stacked discs */}
      {v === 3 && (
        <div className="relative flex flex-col items-center -space-y-2">
          <div className="w-14 h-5 rounded-full bg-white/75 border border-white shadow-md rotate-[-6deg]" />
          <div className="w-16 h-5 rounded-full bg-gradient-to-r from-[#8B5CF6] to-[#22D3EE] shadow-md rotate-[4deg]" />
          <div className="w-12 h-5 rounded-full bg-white/65 border border-white shadow-md rotate-[-3deg]" />
        </div>
      )}

      {label && (
        <span className="absolute bottom-2 left-2 px-2 py-0.5 rounded-full text-[10px] font-bold bg-white/80 text-[#17152D] backdrop-blur-md shadow-xs">
          {label}
        </span>
      )}
    </div>
  );
}
