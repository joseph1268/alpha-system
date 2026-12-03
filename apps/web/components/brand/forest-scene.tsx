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

export function ForestScene({ className }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 1440 900" preserveAspectRatio="xMidYMax slice" aria-hidden focusable="false">
      <defs>
        <linearGradient id="fs-sky" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#030303" />
          <stop offset="0.55" stopColor="#0d0c0b" />
          <stop offset="1" stopColor="#1a1816" />
        </linearGradient>
        <radialGradient id="fs-moon" cx="0.5" cy="0.5" r="0.5">
          <stop offset="0" stopColor="#f4f2ee" stopOpacity="0.95" />
          <stop offset="0.6" stopColor="#cfcac2" stopOpacity="0.9" />
          <stop offset="1" stopColor="#cfcac2" stopOpacity="0" />
        </radialGradient>
        <radialGradient id="fs-halo" cx="0.5" cy="0.5" r="0.5">
          <stop offset="0" stopColor="#e8dcc4" stopOpacity="0.14" />
          <stop offset="1" stopColor="#e8dcc4" stopOpacity="0" />
        </radialGradient>
        <linearGradient id="fs-fog" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#8a8378" stopOpacity="0" />
          <stop offset="1" stopColor="#8a8378" stopOpacity="0.10" />
        </linearGradient>
      </defs>
      <rect width="1440" height="900" fill="url(#fs-sky)" />
      <g fill="#eeece7">
        {[[120,90,1.2],[260,160,0.8],[410,60,1],[520,210,0.7],[700,110,1.1],[860,70,0.8],[980,180,0.9],[1180,120,1.2],[1320,60,0.7],[1390,220,0.9],[60,260,0.7],[330,300,0.6],[640,40,0.6],[1060,40,0.8]].map(([x,y,r],i)=>(
          <circle key={i} cx={x} cy={y} r={r} opacity={0.35 + (i % 4) * 0.12} />
        ))}
      </g>
      <circle cx="700" cy="150" r="260" fill="url(#fs-halo)" />
      <circle cx="700" cy="150" r="54" fill="url(#fs-moon)" />
      <path d="M0 560 L140 430 L230 490 L360 360 L470 450 L560 400 L700 300 L820 420 L930 380 L1060 270 L1190 400 L1300 350 L1440 440 L1440 900 L0 900Z" fill="#1b1a18" />
      <path d="M700 300 L740 340 L720 338 L760 372 L700 340 L680 350Z M1060 270 L1100 312 L1078 308 L1110 340 L1058 300 L1040 312Z" fill="#5b5750" opacity="0.6" />
      <path d="M0 620 L180 520 L300 580 L430 500 L580 590 L720 520 L860 600 L1010 510 L1160 590 L1300 540 L1440 600 L1440 900 L0 900Z" fill="#121110" />
      <rect y="520" width="1440" height="200" fill="url(#fs-fog)" />
      <path d={pines(7, 700, 34, 70, 150, 1440)} fill="#0b0a09" />
      <path d={pines(21, 790, 26, 110, 230, 1440)} fill="#070605" />
      <path d={pines(43, 880, 18, 170, 330, 1440)} fill="#030303" />
    </svg>
  );
}
