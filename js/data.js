// SabroS Minigames — Characters, Cars, Modes, Configs & Word Packs

export const CHARACTERS = [
  {
    id: 'sabros',
    name: 'Sabros',
    desc: 'Papas de limón',
    color: '#84cc16',
    svg: `<svg viewBox="0 0 80 80" xmlns="http://www.w3.org/2000/svg">
      <rect width="80" height="80" rx="16" fill="#ecfccb"/>
      <!-- arms & legs -->
      <path d="M18 46 Q8 42 10 32" stroke="#1f2937" stroke-width="4" stroke-linecap="round" fill="none"/>
      <path d="M62 46 Q72 42 70 32" stroke="#1f2937" stroke-width="4" stroke-linecap="round" fill="none"/>
      <path d="M32 64 L29 74 M48 64 L51 74" stroke="#1f2937" stroke-width="4" stroke-linecap="round"/>
      <!-- foil chip bag -->
      <path d="M22 14 L28 17 L34 13 L40 17 L46 13 L52 17 L58 14 L60 63 L52 67 L46 63 L40 67 L34 63 L28 67 L20 63 Z" fill="#84cc16" stroke="#365314" stroke-width="2.5" stroke-linejoin="round"/>
      <path d="M24 22 H56 L58 58 H22 Z" fill="#a3e635" opacity="0.55"/>
      <!-- lemon badge -->
      <circle cx="40" cy="52" r="8" fill="#fef08a" stroke="#4d7c0f" stroke-width="2"/>
      <path d="M40 44 V60 M32 52 H48 M34 46 L46 58 M46 46 L34 58" stroke="#a3e635" stroke-width="1.2"/>
      <!-- eyes & grin -->
      <circle cx="33" cy="31" r="4.5" fill="#fff" stroke="#1f2937" stroke-width="2"/>
      <circle cx="47" cy="31" r="4.5" fill="#fff" stroke="#1f2937" stroke-width="2"/>
      <circle cx="34" cy="31" r="2" fill="#1f2937"/>
      <circle cx="48" cy="31" r="2" fill="#1f2937"/>
      <path d="M33 38 Q40 43 47 38" stroke="#1f2937" stroke-width="2.5" stroke-linecap="round" fill="none"/>
      <text x="40" y="24" font-size="6.5" text-anchor="middle" font-weight="900" fill="#1a2e05" font-family="sans-serif">SABROS</text>
    </svg>`
  },
  {
    id: 'toasty',
    name: 'Toasty',
    desc: 'Furro blanco',
    color: '#f9a8d4',
    svg: `<svg viewBox="0 0 80 80" xmlns="http://www.w3.org/2000/svg">
      <rect width="80" height="80" rx="16" fill="#fce7f3"/>
      <!-- ears -->
      <path d="M18 36 L14 10 L35 24 Z" fill="#fff" stroke="#9ca3af" stroke-width="2.2" stroke-linejoin="round"/>
      <path d="M20 31 L18 16 L31 25 Z" fill="#f9a8d4"/>
      <path d="M62 36 L66 10 L45 24 Z" fill="#fff" stroke="#9ca3af" stroke-width="2.2" stroke-linejoin="round"/>
      <path d="M60 31 L62 16 L49 25 Z" fill="#f9a8d4"/>
      <!-- body/scarf -->
      <path d="M22 76 Q40 52 58 76 Z" fill="#fff" stroke="#9ca3af" stroke-width="2"/>
      <path d="M28 60 Q40 66 52 60 L54 68 Q40 73 26 68 Z" fill="#f472b6"/>
      <!-- head + fluffy cheeks -->
      <path d="M16 46 Q14 26 40 24 Q66 26 64 46 Q68 50 58 55 Q40 66 22 55 Q12 50 16 46 Z" fill="#fff" stroke="#9ca3af" stroke-width="2.2"/>
      <!-- blush -->
      <ellipse cx="25" cy="48" rx="5.5" ry="3" fill="#f9a8d4" opacity="0.8"/>
      <ellipse cx="55" cy="48" rx="5.5" ry="3" fill="#f9a8d4" opacity="0.8"/>
      <!-- cute big eyes -->
      <ellipse cx="31" cy="40" rx="4.5" ry="6" fill="#374151"/>
      <ellipse cx="49" cy="40" rx="4.5" ry="6" fill="#374151"/>
      <circle cx="29.5" cy="37.5" r="2" fill="#fff"/>
      <circle cx="47.5" cy="37.5" r="2" fill="#fff"/>
      <!-- bow -->
      <path d="M51 20 L60 15 L58 25 Z M51 20 L42 15 L44 25 Z" fill="#ec4899"/>
      <circle cx="51" cy="20" r="3" fill="#fbcfe8"/>
      <!-- cat mouth -->
      <path d="M38 47 L40 49 L42 47 M35 51 Q38 54 40 50 Q42 54 45 51" stroke="#374151" stroke-width="2" fill="none" stroke-linecap="round"/>
    </svg>`
  },
  {
    id: 'sonic',
    name: 'Mr Sonic Levels',
    desc: 'Erizo veloz',
    color: '#2563eb',
    svg: `<svg viewBox="0 0 80 80" xmlns="http://www.w3.org/2000/svg">
      <rect width="80" height="80" rx="16" fill="#dbeafe"/>
      <!-- blue spikes -->
      <path d="M40 12 L10 18 L24 30 L8 42 L26 46 L14 58 L38 56 L58 40 L54 16 Z" fill="#1d4ed8" stroke="#1e3a8a" stroke-width="2" stroke-linejoin="round"/>
      <!-- ears -->
      <path d="M36 22 L40 10 L48 22 Z" fill="#2563eb" stroke="#1e3a8a" stroke-width="2"/>
      <path d="M50 22 L58 10 L60 26 Z" fill="#2563eb" stroke="#1e3a8a" stroke-width="2"/>
      <path d="M52 21 L57 14 L58 23 Z" fill="#fde68a"/>
      <!-- head -->
      <circle cx="44" cy="40" r="19" fill="#2563eb" stroke="#1e3a8a" stroke-width="2"/>
      <!-- peach muzzle -->
      <ellipse cx="47" cy="49" rx="14" ry="9" fill="#fed7aa"/>
      <!-- connected eyes -->
      <path d="M33 42 Q32 25 44 33 Q55 25 56 42 Q44 45 33 42 Z" fill="#fff" stroke="#1e3a8a" stroke-width="1.5"/>
      <ellipse cx="40" cy="37" rx="3" ry="5" fill="#16a34a"/>
      <ellipse cx="50" cy="37" rx="3" ry="5" fill="#16a34a"/>
      <ellipse cx="40" cy="37" rx="1.4" ry="3" fill="#111"/>
      <ellipse cx="50" cy="37" rx="1.4" ry="3" fill="#111"/>
      <!-- nose & smirk -->
      <ellipse cx="52" cy="46" rx="3.2" ry="2.2" fill="#111"/>
      <path d="M39 52 Q47 56 54 50" stroke="#7c2d12" stroke-width="2" fill="none" stroke-linecap="round"/>
      <!-- red sneaker collar hint -->
      <rect x="26" y="61" width="30" height="10" rx="5" fill="#ef4444" stroke="#fff" stroke-width="2"/>
    </svg>`
  },
  {
    id: 'miausi',
    name: 'Miausi',
    desc: 'Hank tactical',
    color: '#dc2626',
    svg: `<svg viewBox="0 0 80 80" xmlns="http://www.w3.org/2000/svg">
      <rect width="80" height="80" rx="16" fill="#e5e7eb"/>
      <!-- coat -->
      <path d="M16 76 L24 52 L56 52 L64 76 Z" fill="#1f2937" stroke="#111827" stroke-width="2"/>
      <path d="M24 52 L40 62 L56 52" fill="#374151"/>
      <!-- round madness head -->
      <circle cx="40" cy="36" r="20" fill="#4b5563" stroke="#111827" stroke-width="2.5"/>
      <!-- bandana wrap -->
      <path d="M19 36 Q40 28 61 36 L60 51 Q40 57 20 51 Z" fill="#111827"/>
      <path d="M20 27 Q40 21 60 27 L59 33 Q40 28 21 33 Z" fill="#1f2937"/>
      <!-- flowing bandana tail -->
      <path d="M19 29 L6 22 L10 34 Z" fill="#111827"/>
      <!-- glowing red goggles -->
      <circle cx="32" cy="36" r="7.5" fill="#dc2626" stroke="#111827" stroke-width="2.5"/>
      <circle cx="48" cy="36" r="7.5" fill="#dc2626" stroke="#111827" stroke-width="2.5"/>
      <circle cx="30" cy="34" r="2.2" fill="#fecaca"/>
      <circle cx="46" cy="34" r="2.2" fill="#fecaca"/>
      <rect x="38" y="34" width="4" height="4" fill="#111827"/>
    </svg>`
  },
  {
    id: 'alberto',
    name: 'Alberto',
    desc: 'Fuerte y barbón',
    color: '#92400e',
    svg: `<svg viewBox="0 0 80 80" xmlns="http://www.w3.org/2000/svg">
      <rect width="80" height="80" rx="16" fill="#fef3c7"/>
      <!-- muscular shoulders -->
      <path d="M4 78 Q8 52 40 52 Q72 52 76 78 Z" fill="#5c3419" stroke="#2e180b" stroke-width="2"/>
      <path d="M22 54 H58 L54 78 H26 Z" fill="#f8fafc"/>
      <!-- head bald -->
      <ellipse cx="40" cy="33" rx="17" ry="19" fill="#6b3d1e" stroke="#2e180b" stroke-width="2.2"/>
      <!-- bald shine -->
      <ellipse cx="33" cy="21" rx="6" ry="3" fill="#a86f46" opacity="0.7" transform="rotate(-18 33 21)"/>
      <!-- brows & eyes -->
      <path d="M28 31 L36 33 M52 31 L44 33" stroke="#111827" stroke-width="3" stroke-linecap="round"/>
      <circle cx="33" cy="35" r="2.2" fill="#111"/>
      <circle cx="47" cy="35" r="2.2" fill="#111"/>
      <!-- long thick beard -->
      <path d="M23 39 Q20 62 40 69 Q60 62 57 39 Q49 47 40 44 Q31 47 23 39 Z" fill="#111827" stroke="#000" stroke-width="1.5"/>
      <path d="M33 44 Q40 48 47 44" stroke="#fff" stroke-width="2.5" fill="none" stroke-linecap="round"/>
    </svg>`
  },
  {
    id: 'diddy',
    name: 'Diddy',
    desc: 'Rapero VIP',
    color: '#eab308',
    svg: `<svg viewBox="0 0 80 80" xmlns="http://www.w3.org/2000/svg">
      <rect width="80" height="80" rx="16" fill="#fef9c3"/>
      <!-- white tee + suit jacket -->
      <path d="M12 78 Q14 54 40 54 Q66 54 68 78 Z" fill="#1f2937"/>
      <path d="M28 54 H52 L48 78 H32 Z" fill="#fff"/>
      <!-- gold chain -->
      <path d="M29 56 Q40 70 51 56" stroke="#eab308" stroke-width="3.5" fill="none"/>
      <circle cx="40" cy="66" r="4" fill="#facc15" stroke="#854d0e" stroke-width="1.5"/>
      <!-- head -->
      <ellipse cx="40" cy="34" rx="16.5" ry="18" fill="#6d3e1f" stroke="#2e180b" stroke-width="2"/>
      <!-- fade hair -->
      <path d="M24 27 Q24 14 40 14 Q56 14 56 27 Q48 21 40 21 Q32 21 24 27 Z" fill="#111827"/>
      <!-- cool sunglasses -->
      <rect x="24" y="29" width="14" height="9" rx="3" fill="#09090b" stroke="#facc15" stroke-width="1.5"/>
      <rect x="42" y="29" width="14" height="9" rx="3" fill="#09090b" stroke="#facc15" stroke-width="1.5"/>
      <line x1="38" y1="33" x2="42" y2="33" stroke="#facc15" stroke-width="2"/>
      <!-- goatee & grin -->
      <path d="M33 44 Q40 48 47 44" stroke="#fff" stroke-width="2.5" fill="none" stroke-linecap="round"/>
      <path d="M36 49 Q40 52 44 49" stroke="#111827" stroke-width="3" fill="none" stroke-linecap="round"/>
    </svg>`
  },
  {
    id: 'einstein',
    name: 'Einstein',
    desc: 'CEO de 60 años',
    color: '#64748b',
    svg: `<svg viewBox="0 0 80 80" xmlns="http://www.w3.org/2000/svg">
      <rect width="80" height="80" rx="16" fill="#e2e8f0"/>
      <!-- suit & tie -->
      <path d="M12 78 Q16 54 40 54 Q64 54 68 78 Z" fill="#1e3a5f"/>
      <path d="M30 54 L40 68 L50 54 Z" fill="#fff"/>
      <path d="M38 56 H42 L44 74 L40 78 L36 74 Z" fill="#dc2626"/>
      <!-- fluffy white hair -->
      <circle cx="22" cy="27" r="9" fill="#f8fafc" stroke="#94a3b8" stroke-width="1.5"/>
      <circle cx="58" cy="27" r="9" fill="#f8fafc" stroke="#94a3b8" stroke-width="1.5"/>
      <circle cx="30" cy="18" r="9" fill="#f8fafc" stroke="#94a3b8" stroke-width="1.5"/>
      <circle cx="50" cy="18" r="9" fill="#f8fafc" stroke="#94a3b8" stroke-width="1.5"/>
      <circle cx="40" cy="16" r="10" fill="#f8fafc" stroke="#94a3b8" stroke-width="1.5"/>
      <!-- head -->
      <ellipse cx="40" cy="36" rx="15.5" ry="17" fill="#fde6d2" stroke="#b48d72" stroke-width="1.8"/>
      <!-- glasses -->
      <circle cx="33" cy="35" r="5" fill="none" stroke="#334155" stroke-width="2"/>
      <circle cx="47" cy="35" r="5" fill="none" stroke="#334155" stroke-width="2"/>
      <line x1="38" y1="35" x2="42" y2="35" stroke="#334155" stroke-width="2"/>
      <circle cx="33" cy="35" r="1.8" fill="#111"/>
      <circle cx="47" cy="35" r="1.8" fill="#111"/>
      <!-- big white mustache -->
      <path d="M27 45 Q40 40 53 45 Q47 51 40 47 Q33 51 27 45 Z" fill="#f1f5f9" stroke="#94a3b8" stroke-width="1.2"/>
    </svg>`
  },
  {
    id: 'kirky',
    name: 'Kirky',
    desc: 'Tipo normal',
    color: '#0ea5e9',
    svg: `<svg viewBox="0 0 80 80" xmlns="http://www.w3.org/2000/svg">
      <rect width="80" height="80" rx="16" fill="#e0f2fe"/>
      <!-- hoodie -->
      <path d="M14 78 Q18 54 40 54 Q62 54 66 78 Z" fill="#0284c7"/>
      <path d="M32 54 L40 66 L48 54" fill="none" stroke="#e0f2fe" stroke-width="2.5"/>
      <!-- head -->
      <ellipse cx="40" cy="35" rx="16" ry="18" fill="#ffedd5" stroke="#c29574" stroke-width="1.8"/>
      <!-- neat black hair -->
      <path d="M23 33 Q22 14 40 14 Q58 14 57 33 Q52 22 40 22 Q29 22 23 33 Z" fill="#18181b"/>
      <!-- friendly eyes & smile -->
      <circle cx="34" cy="36" r="2.4" fill="#18181b"/>
      <circle cx="46" cy="36" r="2.4" fill="#18181b"/>
      <path d="M34 45 Q40 49 46 45" stroke="#9a3412" stroke-width="2.2" fill="none" stroke-linecap="round"/>
    </svg>`
  },
  {
    id: 'madurin',
    name: 'Madurin',
    desc: 'Bigote y barba',
    color: '#b91c1c',
    svg: `<svg viewBox="0 0 80 80" xmlns="http://www.w3.org/2000/svg">
      <rect width="80" height="80" rx="16" fill="#fee2e2"/>
      <!-- red shirt -->
      <path d="M12 78 Q15 54 40 54 Q65 54 68 78 Z" fill="#dc2626"/>
      <path d="M32 54 L40 63 L48 54" fill="#fff"/>
      <!-- head tanned -->
      <ellipse cx="40" cy="35" rx="17" ry="18" fill="#b77b52" stroke="#6b3d1e" stroke-width="2"/>
      <!-- black hair -->
      <path d="M22 31 Q22 14 40 14 Q58 14 58 31 Q50 22 40 22 Q30 22 22 31 Z" fill="#111827"/>
      <!-- eyes & brows -->
      <path d="M28 31 H36 M44 31 H52" stroke="#111827" stroke-width="2.6" stroke-linecap="round"/>
      <circle cx="33" cy="35" r="2.3" fill="#111"/>
      <circle cx="47" cy="35" r="2.3" fill="#111"/>
      <!-- thick mustache & beard -->
      <path d="M24 41 Q25 56 40 58 Q55 56 56 41 Q50 48 40 48 Q30 48 24 41 Z" fill="#1f2937"/>
      <path d="M27 43 Q40 38 53 43 Q47 48 40 45 Q33 48 27 43 Z" fill="#09090b"/>
      <path d="M35 48 H45" stroke="#fff" stroke-width="2" stroke-linecap="round"/>
    </svg>`
  },
  {
    id: 'mariano',
    name: 'Mariano',
    desc: 'Mario de Temu',
    color: '#ef4444',
    svg: `<svg viewBox="0 0 80 80" xmlns="http://www.w3.org/2000/svg">
      <rect width="80" height="80" rx="16" fill="#fecaca"/>
      <!-- overalls -->
      <path d="M14 78 Q16 54 40 54 Q64 54 66 78 Z" fill="#ef4444"/>
      <path d="M24 56 H56 V78 H24 Z" fill="#2563eb"/>
      <circle cx="29" cy="60" r="3" fill="#facc15"/>
      <circle cx="51" cy="60" r="3" fill="#facc15"/>
      <!-- face -->
      <ellipse cx="40" cy="38" rx="15.5" ry="16" fill="#fed7aa" stroke="#b45309" stroke-width="1.8"/>
      <!-- crooked Temu cap -->
      <path d="M20 26 Q24 10 44 12 Q60 14 60 28 L24 29 Z" fill="#dc2626" stroke="#7f1d1d" stroke-width="1.8" transform="rotate(-6 40 22)"/>
      <circle cx="40" cy="20" r="6" fill="#fff"/>
      <text x="40" y="23" font-size="9" text-anchor="middle" font-weight="900" fill="#dc2626" transform="rotate(12 40 20)">W</text>
      <!-- goofy uneven eyes -->
      <circle cx="33" cy="35" r="3" fill="#111"/>
      <circle cx="48" cy="33" r="4" fill="#fff" stroke="#111" stroke-width="1.2"/>
      <circle cx="48" cy="33" r="1.8" fill="#111"/>
      <!-- big nose & lopsided stache -->
      <ellipse cx="41" cy="40" rx="5" ry="3.8" fill="#fdba74" stroke="#b45309" stroke-width="1.2"/>
      <path d="M27 45 Q40 41 53 47 Q46 51 40 47 Q33 50 27 45 Z" fill="#27272a"/>
    </svg>`
  },
  {
    id: 'luis',
    name: 'Luis',
    desc: 'Luigi de Temu',
    color: '#22c55e',
    svg: `<svg viewBox="0 0 80 80" xmlns="http://www.w3.org/2000/svg">
      <rect width="80" height="80" rx="16" fill="#bbf7d0"/>
      <!-- overalls -->
      <path d="M16 78 Q18 56 40 56 Q62 56 64 78 Z" fill="#22c55e"/>
      <path d="M26 58 H54 V78 H26 Z" fill="#1d4ed8"/>
      <circle cx="31" cy="62" r="2.8" fill="#facc15"/>
      <circle cx="49" cy="62" r="2.8" fill="#facc15"/>
      <!-- tall thin face -->
      <ellipse cx="40" cy="40" rx="13" ry="18" fill="#ffedd5" stroke="#a16207" stroke-width="1.8"/>
      <!-- off-brand green cap -->
      <path d="M24 27 Q26 11 43 11 Q56 12 57 26 L26 28 Z" fill="#16a34a" stroke="#14532d" stroke-width="1.8" transform="rotate(6 40 20)"/>
      <circle cx="42" cy="19" r="5.5" fill="#fff"/>
      <text x="42" y="22" font-size="9" text-anchor="middle" font-weight="900" fill="#16a34a" transform="rotate(-14 42 19)">7</text>
      <!-- nervous wide eyes -->
      <circle cx="34" cy="36" r="4" fill="#fff" stroke="#111" stroke-width="1.2"/>
      <circle cx="46" cy="36" r="3.2" fill="#fff" stroke="#111" stroke-width="1.2"/>
      <circle cx="35" cy="36" r="1.5" fill="#111"/>
      <circle cx="46" cy="36" r="1.4" fill="#111"/>
      <ellipse cx="40" cy="42" rx="4.2" ry="3.2" fill="#fed7aa" stroke="#a16207" stroke-width="1.2"/>
      <!-- thin goofy stache -->
      <path d="M30 47 Q40 44 50 47 Q44 50 40 48 Q36 50 30 47 Z" fill="#18181b"/>
    </svg>`
  }
];

export const CHAR_MAP = Object.fromEntries(CHARACTERS.map(c => [c.id, c]));

export const CARS = [
  { id: 'twingo', name: 'Twingo', tag: 'Compacto leyenda', body: '#eab308', accent: '#fef08a', speed: 0.96, accel: 1.04, grip: 1.05, shape: 'compact' },
  { id: 'corsa', name: 'Corsa', tag: 'Clásico urbano', body: '#ef4444', accent: '#fca5a5', speed: 0.97, accel: 1.02, grip: 1.03, shape: 'compact' },
  { id: 'lamborghini', name: 'Lamborghini', tag: 'Superdeportivo', body: '#f97316', accent: '#111827', speed: 1.08, accel: 1.05, grip: 1.02, shape: 'super' },
  { id: 'ferrari', name: 'Ferrari', tag: 'V12 italiano', body: '#dc2626', accent: '#facc15', speed: 1.07, accel: 1.07, grip: 1.04, shape: 'super' },
  { id: 'spark', name: 'Spark', tag: 'Mini ágil', body: '#0ea5e9', accent: '#e0f2fe', speed: 0.94, accel: 1.1, grip: 1.1, shape: 'mini' },
  { id: 't800', name: 'T800', tag: 'Camión pesado', body: '#64748b', accent: '#cbd5e1', speed: 1.03, accel: 0.88, grip: 0.95, shape: 'truck' },
  { id: 'hilux', name: 'Hilux', tag: 'Indestructible', body: '#f8fafc', accent: '#334155', speed: 1.0, accel: 0.98, grip: 1.0, shape: 'pickup' },
  { id: 'landcruiser', name: 'Land Cruiser', tag: '4x4 blindado', body: '#14532d', accent: '#86efac', speed: 1.0, accel: 0.95, grip: 1.08, shape: 'suv' },
  { id: 'mustang', name: 'Mustang', tag: 'Muscle V8', body: '#1d4ed8', accent: '#ffffff', speed: 1.06, accel: 1.02, grip: 0.92, shape: 'muscle' },
  { id: 'camaro', name: 'Camaro', tag: 'Bestia drift', body: '#facc15', accent: '#111827', speed: 1.06, accel: 1.01, grip: 0.93, shape: 'muscle' }
];

export const CAR_MAP = Object.fromEntries(CARS.map(c => [c.id, c]));

export function carSVG(car) {
  if (!car) return '';
  const { body, accent, shape } = car;
  if (shape === 'truck') {
    return `<svg viewBox="0 0 120 52" xmlns="http://www.w3.org/2000/svg">
      <rect x="10" y="16" width="58" height="24" rx="4" fill="#475569" stroke="#1e293b" stroke-width="2.5"/>
      <path d="M68 10 H96 L108 26 V40 H68 Z" fill="${body}" stroke="#1e293b" stroke-width="2.5"/>
      <rect x="76" y="14" width="18" height="11" rx="2" fill="#bae6fd"/>
      <rect x="64" y="6" width="4" height="14" fill="#e2e8f0"/>
      <circle cx="28" cy="40" r="9" fill="#111827" stroke="#cbd5e1" stroke-width="2.5"/>
      <circle cx="52" cy="40" r="9" fill="#111827" stroke="#cbd5e1" stroke-width="2.5"/>
      <circle cx="92" cy="40" r="9" fill="#111827" stroke="#cbd5e1" stroke-width="2.5"/>
      <rect x="106" y="29" width="6" height="8" rx="1" fill="${accent}"/>
    </svg>`;
  }
  if (shape === 'super') {
    return `<svg viewBox="0 0 120 52" xmlns="http://www.w3.org/2000/svg">
      <path d="M12 36 L22 26 L48 18 L76 20 L108 30 L110 38 H12 Z" fill="${body}" stroke="#111827" stroke-width="2.5" stroke-linejoin="round"/>
      <path d="M10 24 L20 24 L18 28 H10 Z" fill="${accent}"/>
      <path d="M48 21 L72 22 L84 29 H44 Z" fill="#0f172a"/>
      <circle cx="32" cy="39" r="9" fill="#111827" stroke="#e2e8f0" stroke-width="2.2"/>
      <circle cx="88" cy="39" r="9" fill="#111827" stroke="#e2e8f0" stroke-width="2.2"/>
      <rect x="99" y="29" width="8" height="4" rx="2" fill="#fef08a"/>
    </svg>`;
  }
  if (shape === 'pickup' || shape === 'suv') {
    const cab = shape === 'pickup'
      ? `<path d="M12 24 H52 L60 12 H88 L98 24 L110 28 V40 H12 Z" fill="${body}" stroke="#1e293b" stroke-width="2.5" stroke-linejoin="round"/>`
      : `<path d="M14 14 H90 L100 26 L110 29 V40 H14 Z" fill="${body}" stroke="#1e293b" stroke-width="2.5" stroke-linejoin="round"/>`;
    return `<svg viewBox="0 0 120 52" xmlns="http://www.w3.org/2000/svg">
      ${cab}
      <rect x="${shape === 'pickup' ? 60 : 22}" y="16" width="${shape === 'pickup' ? 24 : 28}" height="10" rx="2" fill="#bae6fd"/>
      ${shape === 'suv' ? '<rect x="56" y="16" width="28" height="10" rx="2" fill="#bae6fd"/>' : ''}
      <rect x="12" y="30" width="98" height="4" fill="${accent}" opacity="0.65"/>
      <circle cx="32" cy="40" r="10" fill="#111827" stroke="#94a3b8" stroke-width="2.5"/>
      <circle cx="88" cy="40" r="10" fill="#111827" stroke="#94a3b8" stroke-width="2.5"/>
    </svg>`;
  }
  if (shape === 'muscle') {
    return `<svg viewBox="0 0 120 52" xmlns="http://www.w3.org/2000/svg">
      <path d="M12 38 L16 24 L42 18 L70 20 L108 26 L110 38 Z" fill="${body}" stroke="#111827" stroke-width="2.5" stroke-linejoin="round"/>
      <path d="M40 21 L66 22 L76 28 H36 Z" fill="#1e293b"/>
      <rect x="20" y="29" width="84" height="4" fill="${accent}"/>
      <circle cx="32" cy="39" r="9" fill="#111827" stroke="#e2e8f0" stroke-width="2.2"/>
      <circle cx="88" cy="39" r="9" fill="#111827" stroke="#e2e8f0" stroke-width="2.2"/>
    </svg>`;
  }
  // compact / mini
  return `<svg viewBox="0 0 120 52" xmlns="http://www.w3.org/2000/svg">
    <path d="M22 38 L24 20 Q40 12 68 15 L92 26 L102 30 V38 Z" fill="${body}" stroke="#1e293b" stroke-width="2.5" stroke-linejoin="round"/>
    <path d="M36 20 Q52 17 66 19 L78 27 H36 Z" fill="#bae6fd"/>
    <rect x="92" y="28" width="9" height="5" rx="2.5" fill="${accent}"/>
    <circle cx="38" cy="39" r="8.5" fill="#111827" stroke="#e2e8f0" stroke-width="2.2"/>
    <circle cx="82" cy="39" r="8.5" fill="#111827" stroke="#e2e8f0" stroke-width="2.2"/>
  </svg>`;
}

export const MODES = [
  {
    id: 'uno',
    name: 'Uno',
    icon: '🃏',
    short: 'Clásico, +10 Caos, Escalera y Modo Gordo',
    minPlayers: 2,
    configs: [
      { key: 'chaos', label: 'Modo Caos (hasta +10)', type: 'toggle', default: true },
      { key: 'ladder', label: 'Modo Escalera', type: 'toggle', default: false },
      { key: 'gordo', label: 'Modo Gordo (3+ jug.)', type: 'toggle', default: false },
      { key: 'stacking', label: 'Acumular +2/+4/+10', type: 'toggle', default: true },
      { key: 'startCards', label: 'Cartas iniciales', type: 'select', default: '7', options: [{ v: '5', l: '5 cartas' }, { v: '7', l: '7 cartas' }, { v: '10', l: '10 cartas' }] }
    ]
  },
  {
    id: 'party',
    name: 'Party',
    icon: '🎲',
    short: 'Tablero tipo Mario Party 9 individual + minijuegos',
    minPlayers: 2,
    configs: [
      { key: 'rounds', label: 'Rondas', type: 'select', default: '6', options: [{ v: '4', l: '4 rondas' }, { v: '6', l: '6 rondas' }, { v: '10', l: '10 rondas' }] },
      { key: 'events', label: 'Casillas locas / Jefe', type: 'toggle', default: true },
      { key: 'minigames', label: 'Minijuego cada turno', type: 'toggle', default: true }
    ]
  },
  {
    id: 'escape',
    name: 'Escape Room',
    icon: '🔐',
    short: 'Sigilo, puzzles y roles: Prisión, Casa y LATAM',
    minPlayers: 2,
    configs: [
      { key: 'map', label: 'Mapa', type: 'select', default: 'prision', options: [{ v: 'prision', l: 'Prisión (Diddy & Poli)' }, { v: 'casa', l: 'Casa (Mamá & Papá)' }, { v: 'latam', l: 'LATAM (Darién → USA)' }] },
      { key: 'duration', label: 'Tiempo límite', type: 'select', default: '150', options: [{ v: '90', l: '1:30 min' }, { v: '150', l: '2:30 min' }, { v: '210', l: '3:30 min' }] },
      { key: 'stealth', label: 'Sigilo estricto', type: 'toggle', default: true }
    ]
  },
  {
    id: 'hide',
    name: 'Escondite',
    icon: '👀',
    short: 'Escóndete o busca en Casa, Prisión o Escuela',
    minPlayers: 2,
    configs: [
      { key: 'map', label: 'Mapa', type: 'select', default: 'casa', options: [{ v: 'casa', l: 'Casa' }, { v: 'prision', l: 'Prisión' }, { v: 'escuela', l: 'Escuela' }] },
      { key: 'duration', label: 'Tiempo de búsqueda', type: 'select', default: '90', options: [{ v: '60', l: '60 s' }, { v: '90', l: '90 s' }, { v: '120', l: '120 s' }] },
      { key: 'fog', label: 'Linterna / Visión corta', type: 'toggle', default: true }
    ]
  },
  {
    id: 'parkour',
    name: 'Trap Parkour',
    icon: '🪤',
    short: '1 tramposo activa trampas desde cámaras vs runners',
    minPlayers: 2,
    configs: [
      { key: 'map', label: 'Mapa', type: 'select', default: 'fabrica', options: [{ v: 'fabrica', l: 'Fábrica de Limón' }, { v: 'volcan', l: 'Puente Volcánico' }, { v: 'torre', l: 'Torre Neón' }] },
      { key: 'lives', label: 'Vidas', type: 'select', default: '3', options: [{ v: '1', l: '1 vida' }, { v: '3', l: '3 vidas' }, { v: '5', l: '5 vidas' }, { v: '999', l: 'Infinitas ∞' }] },
      { key: 'trapCd', label: 'Recarga trampas', type: 'select', default: 'normal', options: [{ v: 'fast', l: 'Rápida (caos)' }, { v: 'normal', l: 'Normal' }, { v: 'slow', l: 'Lenta' }] }
    ]
  },
  {
    id: 'labyrinth',
    name: 'Monster Labyrinth',
    icon: '👹',
    short: 'Laberinto oscuro: 1 bestia caza a los supervivientes',
    minPlayers: 2,
    configs: [
      { key: 'size', label: 'Tamaño del laberinto', type: 'select', default: 'med', options: [{ v: 'small', l: 'Pequeño' }, { v: 'med', l: 'Mediano' }, { v: 'big', l: 'Grande' }] },
      { key: 'duration', label: 'Tiempo', type: 'select', default: '120', options: [{ v: '90', l: '90 s' }, { v: '120', l: '120 s' }, { v: '180', l: '180 s' }] },
      { key: 'keys', label: 'Llaves para salir', type: 'select', default: '3', options: [{ v: '2', l: '2 llaves' }, { v: '3', l: '3 llaves' }, { v: '4', l: '4 llaves' }] }
    ]
  },
  {
    id: 'race',
    name: 'Race',
    icon: '🏎️',
    short: 'Usa tu carro: de Mario Kart arcade a Sim GT/Assetto',
    minPlayers: 1,
    configs: [
      { key: 'submode', label: 'Estilo', type: 'select', default: 'arcade', options: [{ v: 'arcade', l: 'Arcade (Mario Kart + Items)' }, { v: 'hybrid', l: 'Híbrido (Nitro + Drift)' }, { v: 'sim', l: 'Simulación (GT / Assetto)' }] },
      { key: 'track', label: 'Pista', type: 'select', default: 'circuito', options: [{ v: 'circuito', l: 'Circuito SabroS' }, { v: 'costa', l: 'Curvas de la Costa' }, { v: 'desierto', l: 'Rally del Desierto' }] },
      { key: 'laps', label: 'Vueltas', type: 'select', default: '3', options: [{ v: '2', l: '2 vueltas' }, { v: '3', l: '3 vueltas' }, { v: '5', l: '5 vueltas' }] },
      { key: 'items', label: 'Cajas de poder', type: 'toggle', default: true }
    ]
  },
  {
    id: 'word',
    name: 'Adivina la Palabra',
    icon: '💬',
    short: 'Acertijos por tema y submodo Agua con bloques',
    minPlayers: 2,
    configs: [
      { key: 'submode', label: 'Submodo', type: 'select', default: 'agua', options: [{ v: 'classic', l: 'Clásico (Puntos)' }, { v: 'agua', l: 'Modo Agua (Sobrevive)' }] },
      { key: 'theme', label: 'Tema', type: 'select', default: 'mix', options: [{ v: 'mix', l: 'Aleatorio' }, { v: 'comida', l: 'Comida' }, { v: 'juegos', l: 'Videojuegos' }, { v: 'latam', l: 'Cultura LATAM' }, { v: 'animales', l: 'Animales' }] },
      { key: 'rounds', label: 'Rondas', type: 'select', default: '5', options: [{ v: '4', l: '4 rondas' }, { v: '5', l: '5 rondas' }, { v: '7', l: '7 rondas' }] }
    ]
  }
];

export const MODE_MAP = Object.fromEntries(MODES.map(m => [m.id, m]));

export function defaultConfigFor(modeId) {
  const m = MODE_MAP[modeId];
  const cfg = {};
  if (!m) return cfg;
  for (const c of m.configs) cfg[c.key] = c.default;
  return cfg;
}

export const WORD_PACKS = {
  comida: [
    { prompt: 'Algo que siempre lleva una buena hamburguesa', words: ['carne','queso','pan','lechuga','tomate','cebolla','salsa','tocino','pepinillo','ketchup','mostaza','mayonesa','papas','aguacate'] },
    { prompt: 'Comida callejera que se vende en Latinoamérica', words: ['tacos','arepa','empanada','tamal','elote','choripan','pupusa','ceviche','churro','salchipapa','perro','arepas','esquites','tequeño','anticucho'] },
    { prompt: 'Ingredientes o sabores de papas fritas', words: ['limon','sal','queso','bbq','picante','cebolla','crema','jalapeño','papa','aceite','ajo','vinagre','pimienta','sabros'] }
  ],
  juegos: [
    { prompt: 'Cosas que encuentras en Minecraft', words: ['diamante','creeper','picaxe','pico','madera','piedra','lava','agua','aldea','portal','nether','enderman','espada','cofre','carbon','oro','hierro','bed','cama'] },
    { prompt: 'Elementos clásicos de Mario Kart o Party', words: ['estrella','caparazon','banano','platano','dado','hongo','champiñon','moneda','turbo','arcoiris','bomba','rayo','bowser','kart','drift'] },
    { prompt: 'Géneros o términos gamer', words: ['shooter','rpg','sandbox','parkour','boss','jefe','lag','ping','noob','pro','combo','clutch','skin','mapa','nivel','respawn','bot','ranked'] }
  ],
  latam: [
    { prompt: 'Objetos típicos en la casa de la abuela', words: ['chancla','santo','vela','mantel','televisor','sofa','cafetera','taza','abano','abanico','radio','almanaque','olla','cuchara','planta','cuadro'] },
    { prompt: 'Excusas para llegar tarde a clase o trabajo', words: ['trafico','trancon','bus','alarma','lluvia','metro','dormi','enfermo','baño','llaves','desayuno','perro','accidente','paro','uber'] },
    { prompt: 'Países o ciudades famosas de América', words: ['colombia','mexico','argentina','peru','chile','venezuela','brasil','ecuador','bogota','medellin','lima','caracas','miami','panama','uruguay','bolivia'] }
  ],
  animales: [
    { prompt: 'Animales que pueden vivir en el agua', words: ['tiburon','ballena','delfin','pulpo','pez','tortuga','foca','cangrejo','medusa','pinguino','rana','cocodrilo','hipopotamo','camaron','calamar'] },
    { prompt: 'Animales rápidos o peligrosos', words: ['leon','tigre','guepardo','pantera','lobo','oso','cobra','aguila','halcon','jaguar','rinoceronte','bufalo','hiena','puma','erizo'] },
    { prompt: 'Mascotas o animales de granja', words: ['perro','gato','hamster','conejo','vaca','cerdo','caballo','gallina','pato','oveja','cabra','burro','loro','tortuga','pollo'] }
  ]
};

export function pickWordRound(theme) {
  let pool = [];
  if (theme === 'mix' || !WORD_PACKS[theme]) {
    Object.entries(WORD_PACKS).forEach(([k, arr]) => arr.forEach(item => pool.push({ theme: k.toUpperCase(), ...item })));
  } else {
    pool = WORD_PACKS[theme].map(item => ({ theme: theme.toUpperCase(), ...item }));
  }
  return pool[Math.floor(Math.random() * pool.length)];
}
