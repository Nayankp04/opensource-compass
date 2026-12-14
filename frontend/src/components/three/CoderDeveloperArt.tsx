import React from 'react';

interface CoderDeveloperArtProps {
  className?: string;
}

/**
 * Custom editorial vector portrait of an open-source developer wearing a dark
 * hoodie, glasses, and headset typing at an angled laptop, colored specifically
 * to blend seamlessly into the #120C08 brown-black & warm amber-tan backdrop.
 */
export function CoderDeveloperArt({ className = '' }: CoderDeveloperArtProps) {
  return (
    <svg
      viewBox="0 0 600 500"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      role="img"
      aria-label="Developer in hoodie with headphones and glasses coding on a laptop with holographic code screens"
    >
      <defs>
        {/* Warm laptop bounce illumination across face & hands */}
        <radialGradient id="laptopLightCone" cx="76%" cy="56%" r="52%">
          <stop offset="0%" stopColor="#FFB347" stopOpacity="0.46" />
          <stop offset="45%" stopColor="#F07D24" stopOpacity="0.2" />
          <stop offset="100%" stopColor="#120C08" stopOpacity="0" />
        </radialGradient>

        {/* Subtle cyan rim accent from behind-left */}
        <radialGradient id="coolBackRim" cx="28%" cy="32%" r="44%">
          <stop offset="0%" stopColor="#38BDF8" stopOpacity="0.22" />
          <stop offset="60%" stopColor="#38BDF8" stopOpacity="0.06" />
          <stop offset="100%" stopColor="#120C08" stopOpacity="0" />
        </radialGradient>

        {/* Warm skin tone shaded toward dark brown behind */}
        <linearGradient id="coderSkinGrad" x1="18%" y1="15%" x2="95%" y2="80%">
          <stop offset="0%" stopColor="#845B43" />
          <stop offset="55%" stopColor="#B88260" />
          <stop offset="88%" stopColor="#E4A97A" />
          <stop offset="100%" stopColor="#FFD099" />
        </linearGradient>

        {/* Hand & forearm illumination facing keyboard */}
        <linearGradient id="handLightGrad" x1="0%" y1="30%" x2="100%" y2="65%">
          <stop offset="0%" stopColor="#9A694D" />
          <stop offset="60%" stopColor="#D69567" />
          <stop offset="100%" stopColor="#FFCA86" />
        </linearGradient>

        {/* Hoodie obsidian-espresso fabric gradient fading cleanly at left edge */}
        <linearGradient id="hoodieMainGrad" x1="12%" y1="75%" x2="90%" y2="25%">
          <stop offset="0%" stopColor="#120C08" stopOpacity="0.35" />
          <stop offset="28%" stopColor="#1C1715" stopOpacity="0.96" />
          <stop offset="78%" stopColor="#2A211D" />
          <stop offset="100%" stopColor="#463326" />
        </linearGradient>

        {/* Hood fold shading */}
        <linearGradient id="hoodFoldGrad" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#3A2F2A" />
          <stop offset="55%" stopColor="#201916" />
          <stop offset="100%" stopColor="#120D0B" />
        </linearGradient>

        {/* Sleek laptop metallic back */}
        <linearGradient id="laptopShellGrad" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#4A3B31" />
          <stop offset="45%" stopColor="#251D18" />
          <stop offset="100%" stopColor="#15100D" />
        </linearGradient>

        {/* Desk line feather gradient */}
        <linearGradient id="deskFadeGrad" x1="0%" y1="0%" x2="100%" y2="0%">
          <stop offset="0%" stopColor="#7C5E48" stopOpacity="0" />
          <stop offset="22%" stopColor="#7C5E48" stopOpacity="0.55" />
          <stop offset="78%" stopColor="#C99052" stopOpacity="0.7" />
          <stop offset="100%" stopColor="#F07D24" stopOpacity="0" />
        </linearGradient>

        {/* Bottom fade mask so torso melts naturally into dark canvas */}
        <linearGradient id="torsoFadeMaskGrad" x1="0%" y1="0%" x2="0%" y2="100%">
          <stop offset="0%" stopColor="#FFFFFF" stopOpacity="1" />
          <stop offset="86%" stopColor="#FFFFFF" stopOpacity="1" />
          <stop offset="100%" stopColor="#FFFFFF" stopOpacity="0" />
        </linearGradient>

        <mask id="artEdgeMask">
          <rect x="0" y="0" width="600" height="500" fill="url(#torsoFadeMaskGrad)" />
        </mask>
      </defs>

      <g mask="url(#artEdgeMask)">
        {/* Back Ambient Glows matching #120C08 aesthetic */}
        <ellipse cx="385" cy="285" rx="185" ry="155" fill="url(#laptopLightCone)" />
        <ellipse cx="215" cy="180" rx="150" ry="130" fill="url(#coolBackRim)" />

        {/* Desk Shadow & Subtle Edge */}
        <path
          d="M115 446 C220 442, 410 442, 560 448 L545 462 C395 458, 225 458, 125 460 Z"
          fill="rgba(18, 12, 8, 0.72)"
        />
        <line
          x1="98"
          y1="444"
          x2="565"
          y2="444"
          stroke="url(#deskFadeGrad)"
          strokeWidth="2"
          strokeLinecap="round"
        />

        {/* BACK HOODIE HOOD & SHOULDERS */}
        <path
          d="M96 226 C88 205, 114 185, 148 188 C184 191, 212 204, 240 218 L244 252 C202 254, 152 258, 112 248 Z"
          fill="url(#hoodFoldGrad)"
          stroke="#5A4537"
          strokeOpacity="0.45"
          strokeWidth="1.5"
        />
        {/* Inner hood drape folds */}
        <path
          d="M112 214 C144 202, 186 212, 222 230"
          stroke="#D9BC85"
          strokeOpacity="0.24"
          strokeWidth="1.8"
          strokeLinecap="round"
        />

        {/* MAIN HOODIE TORSO & FORWARD SLEEVE */}
        <path
          d="M52 440 C58 360, 82 280, 124 236 C160 214, 218 206, 260 232 C280 264, 294 316, 298 378 L322 384 C324 398, 324 418, 314 434 L178 442 C128 444, 78 444, 52 440 Z"
          fill="url(#hoodieMainGrad)"
        />
        {/* Sleeve silhouette reaching forward toward laptop */}
        <path
          d="M150 288 C188 282, 244 334, 304 380 L300 434 C236 436, 168 432, 118 416 C120 370, 134 326, 150 288 Z"
          fill="#1B1512"
          stroke="#4F3C2F"
          strokeOpacity="0.4"
          strokeWidth="1.4"
        />
        {/* Crisp stylized hoodie fold lines catching rim light */}
        <path
          d="M154 294 C194 318, 242 356, 296 382"
          stroke="#F07D24"
          strokeOpacity="0.38"
          strokeWidth="2"
          strokeLinecap="round"
        />
        <path
          d="M108 372 C148 364, 198 370, 246 386"
          stroke="#7A6252"
          strokeOpacity="0.38"
          strokeWidth="1.6"
          strokeLinecap="round"
        />
        <path
          d="M138 338 C176 346, 224 366, 272 396"
          stroke="#3E3028"
          strokeWidth="2.2"
          strokeLinecap="round"
        />
        <path
          d="M72 396 C92 346, 118 286, 146 244"
          stroke="#38BDF8"
          strokeOpacity="0.22"
          strokeWidth="1.6"
          strokeLinecap="round"
        />

        {/* Hoodie collar & drawstring */}
        <path
          d="M216 218 C242 232, 266 258, 268 294 L240 278 C222 252, 210 236, 216 218 Z"
          fill="#2B211C"
          stroke="#735845"
          strokeOpacity="0.45"
          strokeWidth="1.2"
        />
        <path
          d="M254 252 C256 292, 258 332, 254 368"
          stroke="#3C2F28"
          strokeWidth="2.4"
          strokeLinecap="round"
        />
        <path
          d="M242 246 C240 282, 240 318, 240 350"
          stroke="#2E231D"
          strokeWidth="2.2"
          strokeLinecap="round"
        />

        {/* Wrist cuff & typing hand */}
        <path
          d="M276 380 L318 380 C324 398, 323 418, 314 434 L274 432 C278 416, 278 396, 276 380 Z"
          fill="#221A16"
          stroke="#F07D24"
          strokeOpacity="0.32"
          strokeWidth="1.2"
        />
        {/* Fingers & Palm typing on keyboard illuminated amber */}
        <path
          d="M318 386 C340 384, 368 388, 392 400 C408 408, 422 418, 428 424 C422 428, 404 424, 386 416 C374 416, 364 422, 344 424 C326 426, 318 424, 316 418 Z"
          fill="url(#handLightGrad)"
        />
        <path
          d="M372 402 C388 408, 404 416, 418 426 C408 430, 392 424, 376 418"
          fill="#C9885B"
        />
        <path
          d="M356 414 C372 420, 386 426, 402 430"
          stroke="#FFE0B2"
          strokeOpacity="0.55"
          strokeWidth="1.3"
          strokeLinecap="round"
        />

        {/* NECK & CHIN SHADOW */}
        <path
          d="M224 176 L278 188 L272 252 C254 244, 232 230, 214 214 Z"
          fill="#8E634B"
        />
        <path
          d="M228 198 C252 214, 276 226, 294 232"
          stroke="#593A2B"
          strokeWidth="5"
          strokeLinecap="round"
          strokeOpacity="0.55"
        />

        {/* HEAD / FACE PROFILE LOOKING AT LAPTOP */}
        <path
          d="M242 98 C272 82, 326 84, 348 108 C355 122, 353 136, 350 148 L365 182 C366 189, 360 193, 349 193 L346 202 L348 212 L340 220 C338 232, 326 242, 306 244 C282 246, 256 230, 240 206 C228 180, 228 134, 242 98 Z"
          fill="url(#coderSkinGrad)"
        />

        {/* Subtle cheekbone & eye socket contour */}
        <path
          d="M320 158 C328 164, 336 164, 344 160"
          stroke="#3E281E"
          strokeWidth="2.4"
          strokeLinecap="round"
        />
        <path
          d="M318 144 C328 140, 342 141, 351 146"
          stroke="#1C1411"
          strokeWidth="3.6"
          strokeLinecap="round"
        />
        {/* Warm rim along nose bridge & lips */}
        <path
          d="M349 149 L364 182 C364 188, 358 191, 350 191"
          stroke="#FFE2BA"
          strokeOpacity="0.72"
          strokeWidth="1.6"
          strokeLinecap="round"
        />

        {/* BEARD & MUSTACHE */}
        <path
          d="M246 172 C254 198, 278 212, 306 208 C322 204, 336 198, 349 202 C350 208, 342 212, 336 212 L342 222 C338 236, 324 248, 304 248 C276 248, 248 228, 236 196 C234 186, 238 176, 246 172 Z"
          fill="#1B1513"
        />
        {/* Lips visible inside trimmed beard */}
        <path
          d="M332 210 C339 211, 344 211, 347 210"
          stroke="#D6946B"
          strokeWidth="2.2"
          strokeLinecap="round"
        />
        <path
          d="M318 242 C328 240, 336 232, 340 224"
          stroke="#F07D24"
          strokeOpacity="0.55"
          strokeWidth="1.4"
          strokeLinecap="round"
        />

        {/* SWEPT WAVY HAIR CROWN */}
        <path
          d="M210 176 C192 142, 198 98, 232 76 C268 54, 334 54, 362 84 C368 92, 362 106, 352 110 C356 100, 342 96, 320 98 C294 102, 272 116, 256 140 C248 154, 246 170, 240 184 C228 186, 218 182, 210 176 Z"
          fill="#171211"
        />
        {/* Layered hair locks & warm/cool highlights */}
        <path
          d="M222 92 C264 68, 324 66, 356 92"
          stroke="#D9BC85"
          strokeOpacity="0.42"
          strokeWidth="2"
          strokeLinecap="round"
        />
        <path
          d="M206 132 C208 104, 228 84, 260 74"
          stroke="#38BDF8"
          strokeOpacity="0.32"
          strokeWidth="1.6"
          strokeLinecap="round"
        />
        <path
          d="M300 94 C324 88, 346 92, 358 102"
          stroke="#FFB347"
          strokeOpacity="0.48"
          strokeWidth="1.5"
          strokeLinecap="round"
        />

        {/* SLEEK GLASSES WITH REFLECTED CODE GLINT */}
        <path
          d="M270 144 L318 152 L352 152 L350 172 C348 176, 336 178, 324 176 C318 174, 314 166, 316 154 Z"
          fill="rgba(255, 179, 71, 0.14)"
          stroke="#2E2623"
          strokeWidth="2.8"
          strokeLinejoin="round"
        />
        <line x1="262" y1="143" x2="318" y2="152" stroke="#D9BC85" strokeOpacity="0.65" strokeWidth="1.3" />
        <line x1="324" y1="158" x2="342" y2="164" stroke="#FFB347" strokeOpacity="0.7" strokeWidth="1.5" strokeLinecap="round" />

        {/* OVER-EAR HEADPHONES + MIC */}
        {/* Headband arching over hair */}
        <path
          d="M242 126 C244 84, 274 62, 304 64 C290 74, 272 96, 264 128 Z"
          fill="#1D1715"
          stroke="#5C4435"
          strokeWidth="1.4"
        />
        <path
          d="M250 112 C256 86, 276 70, 298 68"
          stroke="#F07D24"
          strokeOpacity="0.55"
          strokeWidth="2.2"
          strokeLinecap="round"
        />
        {/* Ear cup assembly */}
        <g transform="translate(254, 150) rotate(-14)">
          <rect x="-24" y="-30" width="46" height="60" rx="22" fill="#161211" stroke="#4D392C" strokeWidth="2" />
          <rect x="-18" y="-23" width="34" height="46" rx="17" fill="#231B17" stroke="#F07D24" strokeOpacity="0.65" strokeWidth="1.6" />
          <ellipse cx="0" cy="0" rx="10" ry="15" fill="#110E0D" stroke="#D9BC85" strokeOpacity="0.4" strokeWidth="1.2" />
        </g>
        {/* Boom microphone + subtle cable */}
        <path
          d="M258 176 C280 202, 312 222, 344 234"
          stroke="#2A221E"
          strokeWidth="2.5"
          strokeLinecap="round"
        />
        <circle cx="347" cy="235" r="4.2" fill="#181311" stroke="#FFB347" strokeOpacity="0.75" strokeWidth="1.3" />
        <path
          d="M246 180 C244 218, 240 264, 232 308"
          stroke="#191412"
          strokeWidth="1.8"
          strokeLinecap="round"
        />

        {/* OPEN ANGLED LAPTOP ON RIGHT */}
        {/* Glowing Keyboard Light Spill */}
        <ellipse cx="404" cy="426" rx="46" ry="8" fill="#FFB347" fillOpacity="0.28" />
        {/* Laptop Base */}
        <path
          d="M284 432 L456 432 L464 441 L292 441 Z"
          fill="#221B17"
          stroke="#6A513F"
          strokeWidth="1.2"
        />
        <line x1="354" y1="431" x2="438" y2="431" stroke="#FFB347" strokeWidth="2" strokeOpacity="0.75" strokeLinecap="round" />

        {/* Laptop Screen & Shell */}
        <path
          d="M446 436 L520 250 C522 246, 528 247, 530 252 L458 441 Z"
          fill="url(#laptopShellGrad)"
          stroke="#8F6A4A"
          strokeOpacity="0.6"
          strokeWidth="1.3"
        />
        {/* Bright Inner Screen Bezel Facing Coder */}
        <line
          x1="444"
          y1="431"
          x2="517"
          y2="251"
          stroke="#FFB347"
          strokeWidth="3.2"
          strokeLinecap="round"
        />
        <line
          x1="442"
          y1="429"
          x2="514"
          y2="253"
          stroke="#FFF1D0"
          strokeWidth="1.2"
          strokeLinecap="round"
        />
        {/* Subtle back laptop emblem */}
        <circle cx="492" cy="342" r="5" fill="#FFB347" fillOpacity="0.38" />
      </g>
    </svg>
  );
}
