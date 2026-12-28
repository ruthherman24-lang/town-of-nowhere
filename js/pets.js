/* ============================================================
   PETS OF NOWHERE — pet illustrations + page
   ============================================================ */
(() => {
  const grid = document.getElementById('pet-grid');
  if (!grid) return;
  const O = '#7A2E24';
  const esc = (s) => String(s).replace(/[&<>"']/g, m => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[m]));
  const lighten = (hex, amt = .5) => {
    const n = parseInt(hex.slice(1), 16);
    const r = (n >> 16) & 255, g = (n >> 8) & 255, b = n & 255;
    const f = (c) => Math.round(c + (255 - c) * amt).toString(16).padStart(2, '0');
    return `#${f(r)}${f(g)}${f(b)}`;
  };

  function petArt(p) {
    if (p.art) return `<img class="pet-img" src="${p.art}?v=147" alt="${esc(p.name)} — ${esc(p.species)}">`;
    const b = p.colors.body, a = p.colors.accent;
    const l = lighten(b, .45);
    const gid = `pet-${p.id}`;
    const eyes = (x1, x2, y, r = 7) => `<circle cx="${x1}" cy="${y}" r="${r}" fill="${O}"/><circle cx="${x2}" cy="${y}" r="${r}" fill="${O}"/><circle cx="${x1 - r * .3}" cy="${y - r * .35}" r="${r * .32}" fill="#FFF"/><circle cx="${x2 - r * .3}" cy="${y - r * .35}" r="${r * .32}" fill="#FFF"/>`;
    let art = '';

    switch (p.kind) {
      case 'bunny':
        art = `
          <ellipse cx="84" cy="66" rx="17" ry="50" fill="${b}" transform="rotate(-8 84 66)"/>
          <ellipse cx="136" cy="66" rx="17" ry="50" fill="${b}" transform="rotate(8 136 66)"/>
          <ellipse cx="84" cy="70" rx="8" ry="34" fill="${a}" transform="rotate(-8 84 70)" stroke="none"/>
          <ellipse cx="136" cy="70" rx="8" ry="34" fill="${a}" transform="rotate(8 136 70)" stroke="none"/>
          <circle cx="110" cy="138" r="49" fill="${b}"/>
          ${eyes(90, 130, 130, 7)}
          <path d="M104 146h12l-6 7Z" fill="${a}"/>
          <path d="M110 153q-9 11-18 3M110 153q9 11 18 3" fill="none" stroke-width="3.2"/>
          <rect x="105" y="158" width="10" height="9" rx="3" fill="#FFFDF8" stroke-width="2"/>
        `;
        break;
      case 'bat':
        art = `
          <path d="M36 128Q10 96 28 66Q48 86 54 104Z" fill="${b}"/>
          <path d="M184 128Q210 96 192 66Q172 86 166 104Z" fill="${b}"/>
          <path d="M70 98 52 44l50 32Z" fill="${b}"/><path d="M150 98 168 44l-50 32Z" fill="${b}"/>
          <path d="M74 86 66 62l26 18Z" fill="${a}" stroke="none"/><path d="M146 86 154 62l-26 18Z" fill="${a}" stroke="none"/>
          <circle cx="110" cy="128" r="50" fill="${b}"/>
          <circle cx="90" cy="122" r="7" fill="#FFFDF8" stroke="none"/><circle cx="130" cy="122" r="7" fill="#FFFDF8" stroke="none"/>
          <circle cx="90" cy="123" r="3.6" fill="${O}" stroke="none"/><circle cx="130" cy="123" r="3.6" fill="${O}" stroke="none"/>
          <path d="M100 148l5 10 5-10" fill="#FFFDF8"/>
        `;
        break;
      case 'robot':
        art = `
          <path d="M110 64V36" fill="none" stroke-width="4"/>
          <circle cx="110" cy="28" r="10" fill="${a}"/>
          <rect x="52" y="64" width="116" height="104" rx="28" fill="${b}"/>
          <circle cx="46" cy="116" r="9" fill="${a}"/><circle cx="174" cy="116" r="9" fill="${a}"/>
          <circle cx="86" cy="106" r="15" fill="#FFFDF8"/><circle cx="86" cy="108" r="7" fill="${O}"/>
          <circle cx="134" cy="106" r="15" fill="#FFFDF8"/><circle cx="134" cy="108" r="7" fill="${O}"/>
          <rect x="86" y="136" width="48" height="16" rx="8" fill="#FFFDF8"/>
          <path d="M98 136v16M110 136v16M122 136v16" stroke-width="2.4"/>
          <circle cx="70" cy="84" r="5" fill="${a}" stroke="none"/><circle cx="150" cy="84" r="5" fill="${a}" stroke="none"/>
        `;
        break;
      case 'butterfly':
        art = `
          <path d="M104 120Q46 58 28 108Q52 150 104 136Z" fill="${b}"/>
          <path d="M116 120Q174 58 192 108Q168 150 116 136Z" fill="${b}"/>
          <path d="M104 140Q56 170 68 200Q96 194 106 164Z" fill="${b}"/>
          <path d="M116 140Q164 170 152 200Q124 194 114 164Z" fill="${b}"/>
          <circle cx="56" cy="100" r="9" fill="${a}" stroke="none"/><circle cx="164" cy="100" r="9" fill="${a}" stroke="none"/>
          <circle cx="82" cy="168" r="6" fill="${a}" stroke="none"/><circle cx="138" cy="168" r="6" fill="${a}" stroke="none"/>
          <ellipse cx="110" cy="150" rx="9" ry="42" fill="${a}"/>
          <circle cx="110" cy="108" r="13" fill="${b}"/>
          <path d="M102 98Q84 66 68 64" fill="none" stroke-width="3.4"/><path d="M118 98Q136 66 152 64" fill="none" stroke-width="3.4"/>
          <circle cx="66" cy="62" r="5" fill="${a}"/><circle cx="154" cy="62" r="5" fill="${a}"/>
        `;
        break;
      case 'chihuahua':
        art = `
          <path d="M62 106Q36 96 42 58Q68 66 86 92Z" fill="${b}"/>
          <path d="M158 106Q184 96 178 58Q152 66 134 92Z" fill="${b}"/>
          <path d="M66 96Q52 86 55 68Q70 74 82 92Z" fill="${a}" stroke="none"/>
          <path d="M154 96Q168 86 165 68Q150 74 138 92Z" fill="${a}" stroke="none"/>
          <circle cx="110" cy="130" r="48" fill="${b}"/>
          <ellipse cx="110" cy="152" rx="27" ry="20" fill="${l}"/>
          <ellipse cx="110" cy="143" rx="10" ry="7.5" fill="${O}"/>
          <path d="M110 150v8M98 162q12 10 24 0" fill="none" stroke-width="3.2"/>
          <ellipse cx="110" cy="176" rx="8" ry="10" fill="${a}"/>
          ${eyes(88, 132, 122, 6.5)}
        `;
        break;
      case 'dog':
        art = `
          <ellipse cx="56" cy="120" rx="20" ry="36" fill="${b}" transform="rotate(14 56 120)"/>
          <ellipse cx="164" cy="120" rx="20" ry="36" fill="${b}" transform="rotate(-14 164 120)"/>
          <circle cx="110" cy="128" r="50" fill="${b}"/>
          <ellipse cx="110" cy="152" rx="29" ry="22" fill="${l}"/>
          <ellipse cx="110" cy="142" rx="11" ry="8" fill="${O}"/>
          <path d="M110 150v8M98 163q12 10 24 0" fill="none" stroke-width="3.2"/>
          <ellipse cx="110" cy="180" rx="9" ry="11" fill="${a}"/>
          ${eyes(88, 132, 120, 6.5)}
        `;
        break;
      case 'goose':
        art = `
          <path d="M92 236Q84 186 98 150l34 6q-10 34-6 80Z" fill="${b}"/>
          <ellipse cx="114" cy="118" rx="38" ry="34" fill="${b}"/>
          <path d="M150 122q46 0 40 16-20 6-40-2Z" fill="${a}"/>
          <path d="M100 74q14-8 24 4-13-1-24-4Z" fill="${b}"/>
          <circle cx="128" cy="106" r="7" fill="${O}"/><circle cx="126" cy="104" r="2.6" fill="#FFF" stroke="none"/>
          <path d="M148 132q6 4 0 8" fill="none" stroke-width="2.6"/>
          <path d="M92 214q22 8 44 0" fill="none" stroke-width="3"/>
        `;
        break;
      case 'mouse':
        art = `
          <circle cx="64" cy="76" r="32" fill="${b}"/><circle cx="156" cy="76" r="32" fill="${b}"/>
          <circle cx="64" cy="76" r="17" fill="${a}" stroke="none"/><circle cx="156" cy="76" r="17" fill="${a}" stroke="none"/>
          <circle cx="110" cy="134" r="48" fill="${b}"/>
          <ellipse cx="110" cy="158" rx="24" ry="19" fill="${l}"/>
          <circle cx="110" cy="152" r="6.5" fill="${a}"/>
          <path d="M104 164q6 6 12 0" fill="none" stroke-width="3"/>
          <path d="M84 154H50M86 164H54M136 154h34M134 164h32" fill="none" stroke-width="2.4" opacity=".8"/>
          ${eyes(88, 132, 122, 6.5)}
        `;
        break;
      case 'fish':
        art = `
          <path d="M50 122 12 92Q26 122 12 152Z" fill="${a}"/>
          <ellipse cx="100" cy="122" rx="52" ry="30" fill="${b}"/>
          <ellipse cx="100" cy="134" rx="38" ry="14" fill="${a}" stroke="none" opacity=".8"/>
          <path d="M88 94Q104 74 120 96Z" fill="${a}"/>
          <circle cx="128" cy="112" r="8" fill="#FFFDF8"/><circle cx="129.5" cy="113" r="4" fill="${O}"/><circle cx="127.6" cy="111" r="1.6" fill="#FFF" stroke="none"/>
          <path d="M146 126q7 4 0 8" fill="none" stroke-width="2.6"/>
          <g fill="${a}" stroke="none"><circle cx="40" cy="56" r="5"/><circle cx="172" cy="74" r="4"/><circle cx="164" cy="180" r="5"/><circle cx="52" cy="186" r="4"/></g>
        `;
        break;
      case 'owl':
        art = `
          <path d="M66 88 58 44l34 26Z" fill="${b}"/><path d="M154 88 162 44l-34 26Z" fill="${b}"/>
          <ellipse cx="110" cy="140" rx="62" ry="72" fill="${b}"/>
          <circle cx="86" cy="118" r="24" fill="#FFFDF8"/><circle cx="134" cy="118" r="24" fill="#FFFDF8"/>
          <circle cx="86" cy="120" r="10" fill="${O}"/><circle cx="134" cy="120" r="10" fill="${O}"/>
          <circle cx="83" cy="116" r="3.4" fill="#FFF" stroke="none"/><circle cx="131" cy="116" r="3.4" fill="#FFF" stroke="none"/>
          <path d="M110 128l-11 16h22Z" fill="${a}"/>
          <path d="M92 168q18 10 36 0M98 182q12 7 24 0" fill="none" stroke-width="3" opacity=".7"/>
          <path d="M92 210v12M128 210v12" stroke-width="4"/>
        `;
        break;
      case 'ferret':
        art = `
          <circle cx="68" cy="90" r="18" fill="${b}"/><circle cx="152" cy="90" r="18" fill="${b}"/>
          <circle cx="68" cy="90" r="9" fill="${a}" stroke="none"/><circle cx="152" cy="90" r="9" fill="${a}" stroke="none"/>
          <ellipse cx="110" cy="134" rx="54" ry="44" fill="${b}"/>
          <path d="M58 122Q110 104 162 122Q110 144 58 122Z" fill="${a}" stroke="none" opacity=".6"/>
          <ellipse cx="110" cy="162" rx="26" ry="19" fill="#FFFDF8"/>
          <ellipse cx="110" cy="153" rx="9" ry="7" fill="${O}"/>
          <path d="M110 160v6M102 168q8 6 16 0" fill="none" stroke-width="3"/>
          ${eyes(88, 132, 118, 6.5)}
        `;
        break;
      case 'toad':
        art = `
          <ellipse cx="110" cy="156" rx="72" ry="48" fill="${b}"/>
          <ellipse cx="110" cy="180" rx="46" ry="20" fill="${l}" stroke="none" opacity=".8"/>
          <circle cx="74" cy="102" r="22" fill="${b}"/><circle cx="146" cy="102" r="22" fill="${b}"/>
          <circle cx="74" cy="100" r="12" fill="#FFFDF8"/><circle cx="146" cy="100" r="12" fill="#FFFDF8"/>
          <circle cx="74" cy="101" r="6" fill="${O}"/><circle cx="146" cy="101" r="6" fill="${O}"/>
          <path d="M52 160Q110 186 168 160" fill="none" stroke-width="3.6"/>
          <circle cx="100" cy="138" r="3.4" fill="${O}" stroke="none"/><circle cx="120" cy="138" r="3.4" fill="${O}" stroke="none"/>
          <g fill="${a}" stroke="none"><circle cx="48" cy="140" r="5"/><circle cx="172" cy="140" r="5"/><circle cx="64" cy="182" r="4"/><circle cx="156" cy="182" r="4"/></g>
        `;
        break;
      default: /* cat */
        art = `
          <path d="M64 94 54 40l46 30Z" fill="${b}"/><path d="M156 94l10-54-46 30Z" fill="${b}"/>
          <path d="M68 84 62 56l26 18Z" fill="${a}" stroke="none"/><path d="M152 84l6-28-26 18Z" fill="${a}" stroke="none"/>
          <circle cx="110" cy="126" r="52" fill="${b}"/>
          ${eyes(88, 132, 120, 7)}
          <path d="M104 134h12l-6 7Z" fill="${a}"/>
          <path d="M110 141q-9 11-18 3M110 141q9 11 18 3" fill="none" stroke-width="3.2"/>
          <path d="M54 138H84M56 150H82M166 138h-30M164 150h-26" fill="none" stroke-width="2.4" opacity=".75"/>
        `;
    }

    return `
<svg class="pet-svg" viewBox="0 0 220 240" preserveAspectRatio="xMidYMid slice" role="img" aria-label="${esc(p.name)}, a ${esc(p.species.toLowerCase())}">
  <defs>
    <linearGradient id="${gid}-bg" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="${lighten(a, .72)}"/><stop offset="100%" stop-color="${lighten(b, .6)}"/>
    </linearGradient>
    <clipPath id="${gid}-clip"><rect width="220" height="240" rx="18"/></clipPath>
  </defs>
  <g clip-path="url(#${gid}-clip)">
    <rect width="220" height="240" rx="18" fill="url(#${gid}-bg)"/>
    <g fill="${a}" opacity=".55">
      <path d="M32 52c.8 5.4 3 7.5 8.4 8.4-5.4.9-7.6 3-8.4 8.4-.8-5.4-3-7.5-8.4-8.4 5.4-.9 7.6-3 8.4-8.4Z"/>
      <path d="M188 178c.6 4 2.2 5.5 6.2 6.2-4 .7-5.6 2.2-6.2 6.2-.6-4-2.2-5.5-6.2-6.2 4-.7 5.6-2.2 6.2-6.2Z"/>
    </g>
    <g stroke="${O}" stroke-width="3.6" stroke-linejoin="round" stroke-linecap="round">${art}</g>
  </g>
</svg>`;
  }

  grid.innerHTML = PETS.map(p => {
    const owner = CHAR_BY_ID[p.owner];
    const spot = owner ? (SPOT_BY_ID[owner.lives] || SPOT_BY_ID[owner.works]) : null;
    return `
    <article class="pet-card card" id="pet-${p.id}">
      <div class="pet-art">${petArt(p)}</div>
      <div class="pet-body">
        <h3 class="pet-name">${esc(p.name)} <span class="pet-species">${esc(p.species)}</span></h3>
        <p class="pet-note">${esc(p.note)}</p>
        ${owner ? `<a class="pet-owner" href="character.html?id=${owner.id}">
          ${App.miniPortrait(owner)}
          <span class="pet-owner-text">
            <span class="pet-owner-name">with ${esc(owner.name)}</span>
            <span class="pet-owner-where">${esc(spot ? spot.name : 'somewhere in town')}</span>
          </span>
          ${App.ICON.arrow('ico-arrow')}
        </a>` : ''}
      </div>
    </article>`;
  }).join('');
})();
