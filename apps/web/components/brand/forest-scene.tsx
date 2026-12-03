import { unit } from '@/lib/unit';
/**
 * Cenário noturno: céu, lua, montanhas em camadas e floresta de pinheiros.
 * Decorativo (aria-hidden). Silhuetas geradas de forma determinística.
 */
function pines(seed: number, baseY: number, count: number, minH: number, maxH: number, width: number) {
  let s = seed;
  const rnd = () => ((s = (s * 9301 + 49297) % 233280) / 233280);
  let d = `M0 ${baseY + 200} L0 ${baseY}`;
  const step = width / count;
  for (let i = 0; i <= count; i++) {
    const x = i * step + (rnd() - 0.5) * step * 0.6;
    const h = minH + rnd() * (maxH - minH);
    const w = step * (0.45 + rnd() * 0.35);
    d += ` L${(x - w).toFixed(1)} ${baseY} L${(x - w * 0.55).toFixed(1)} ${(baseY - h * 0.45).toFixed(1)} L${(x - w * 0.8).toFixed(1)} ${(baseY - h * 0.42).toFixed(1)} L${(x - w * 0.35).toFixed(1)} ${(baseY - h * 0.78).toFixed(1)} L${(x - w * 0.55).toFixed(1)} ${(baseY - h * 0.75).toFixed(1)} L${x.toFixed(1)} ${(baseY - h).toFixed(1)} L${(x + w * 0.55).toFixed(1)} ${(baseY - h * 0.75).toFixed(1)} L${(x + w * 0.35).toFixed(1)} ${(baseY - h * 0.78).toFixed(1)} L${(x + w * 0.8).toFixed(1)} ${(baseY - h * 0.42).toFixed(1)} L${(x + w * 0.55).toFixed(1)} ${(baseY - h * 0.45).toFixed(1)} L${(x + w).toFixed(1)} ${baseY}`;
  }
  return `${d} L${width} ${baseY} L${width} ${baseY + 200} Z`;
}

/** Cores do cenário por unidade: Alphas em cinza-noite, Leoas com céu e serra em vinho. */
const SCENES = {
  alphas: {
    sky0: '#030303', sky1: '#0d0c0b', sky2: '#1a1816', moon0: '#f4f2ee', moon1: '#cfcac2', halo: '#e8dcc4', fog: '#8a8378',
    stars: '#eeece7', ridge1: '#1b1a18', snow: '#5b5750', ridge2: '#121110', pine1: '#0b0a09', pine2: '#070605', pine3: '#030303',
  },
  leoas: {
    sky0: '#030202', sky1: '#140708', sky2: '#2a0d10', moon0: '#f6efe6', moon1: '#d9c3a5', halo: '#e8b954', fog: '#6e1420',
    stars: '#efe6dc', ridge1: '#2b0f12', snow: '#6b3a33', ridge2: '#180809', pine1: '#0e0506', pine2: '#080404', pine3: '#030202',
  },
} as const;
const S = SCENES[unit.key];

export function ForestScene({ className }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 1440 900" preserveAspectRatio="xMidYMax slice" aria-hidden focusable="false">
      <defs>
        <linearGradient id="fs-sky" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={S.sky0} />
          <stop offset="0.55" stopColor={S.sky1} />
          <stop offset="1" stopColor={S.sky2} />
        </linearGradient>
        <radialGradient id="fs-moon" cx="0.5" cy="0.5" r="0.5">
          <stop offset="0" stopColor={S.moon0} stopOpacity="0.95" />
          <stop offset="0.6" stopColor={S.moon1} stopOpacity="0.9" />
          <stop offset="1" stopColor={S.moon1} stopOpacity="0" />
        </radialGradient>
        <radialGradient id="fs-halo" cx="0.5" cy="0.5" r="0.5">
          <stop offset="0" stopColor={S.halo} stopOpacity="0.14" />
          <stop offset="1" stopColor={S.halo} stopOpacity="0" />
        </radialGradient>
        <linearGradient id="fs-fog" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={S.fog} stopOpacity="0" />
          <stop offset="1" stopColor={S.fog} stopOpacity="0.10" />
        </linearGradient>
      </defs>
      <rect width="1440" height="900" fill="url(#fs-sky)" />
      <g fill={S.stars}>
        {[[120,90,1.2],[260,160,0.8],[410,60,1],[520,210,0.7],[700,110,1.1],[860,70,0.8],[980,180,0.9],[1180,120,1.2],[1320,60,0.7],[1390,220,0.9],[60,260,0.7],[330,300,0.6],[640,40,0.6],[1060,40,0.8]].map(([x,y,r],i)=>(
          <circle key={i} cx={x} cy={y} r={r} opacity={0.35 + (i % 4) * 0.12} />
        ))}
      </g>
      <circle cx="700" cy="150" r="260" fill="url(#fs-halo)" />
      <circle cx="700" cy="150" r="54" fill="url(#fs-moon)" />
      <path d="M0 560 L140 430 L230 490 L360 360 L470 450 L560 400 L700 300 L820 420 L930 380 L1060 270 L1190 400 L1300 350 L1440 440 L1440 900 L0 900Z" fill={S.ridge1} />
      <path d="M700 300 L740 340 L720 338 L760 372 L700 340 L680 350Z M1060 270 L1100 312 L1078 308 L1110 340 L1058 300 L1040 312Z" fill={S.snow} opacity="0.6" />
      <path d="M0 620 L180 520 L300 580 L430 500 L580 590 L720 520 L860 600 L1010 510 L1160 590 L1300 540 L1440 600 L1440 900 L0 900Z" fill={S.ridge2} />
      <rect y="520" width="1440" height="200" fill="url(#fs-fog)" />
      <path d={pines(7, 700, 34, 70, 150, 1440)} fill={S.pine1} />
      <path d={pines(21, 790, 26, 110, 230, 1440)} fill={S.pine2} />
      <path d={pines(43, 880, 18, 170, 330, 1440)} fill={S.sky0} />
    </svg>
  );
}
