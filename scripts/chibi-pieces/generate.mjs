// Generates the standalone chibi piece SVGs (white + -schwarz variants).
// Usage: node scripts/chibi-pieces/generate.mjs <out-dir>
// Then:  node scripts/build-chibi-sprite.mjs <out-dir>/chibi
// The other comic styles (asterix, ligne-claire, popart) can be enabled by
// passing their names as extra arguments.
import fs from 'node:fs'
import path from 'node:path'

const ROOT = process.argv[2]
if (!ROOT) throw new Error('usage: generate.mjs <out-dir> [styles...]')
const WANTED = process.argv.length > 3 ? process.argv.slice(3) : ['chibi']

// ---------- Stile ----------
const STYLES = {
  asterix: {
    title: 'Asterix-Stil',
    sw: 4,
    ink: '#1e1a16',
    headScale: 1,
    vars: '--piece:#f4ecdb;--shade:#d9c8a4;--skin:#f7c9a3;--cheek:#ee9f86;--hair:#f2d36b;--hair2:#cbbd9c;--gold:#f0bf2e;--patch:#232020;--dye:#7fa3d9;--check:#6f8fc4;--plaid:#c0503a;--wool:var(--piece);--sheep:#ece2cf',
    black: '--piece:#3d3835;--shade:#26221f;--patch:#f4ecdb',
  },
  'ligne-claire': {
    title: 'Ligne claire',
    sw: 2.2,
    ink: '#111',
    headScale: 1,
    vars: '--piece:#f8f4ea;--shade:#e4dccb;--skin:#f5d2b4;--cheek:transparent;--hair:#f5cf3c;--hair2:#d2c6a8;--gold:#f2b705;--patch:#111;--dye:#4b84d6;--check:#3d6fbf;--plaid:#d23c2a;--wool:var(--piece);--sheep:#f1e8d6',
    black: '--piece:#2e3440;--shade:#1d222b;--patch:#f8f4ea',
  },
  chibi: {
    title: 'Chibi / Kawaii',
    viewBox: '-8 -48 216 356',
    sw: 3.5,
    ink: '#4a3530',
    headScale: 1.3,
    vars: '--piece:#fffaf2;--shade:#f2e2cc;--skin:#ffdcc2;--cheek:#ff8fa3;--hair:#ffe07a;--hair2:#e3d5b8;--gold:#ffcf4d;--patch:#4a3530;--dye:#9cc3ff;--check:#a9c1f5;--plaid:#ff8a7a;--wool:var(--piece);--sheep:#f6ecdc',
    black: '--piece:#5b4a63;--shade:#3f3346;--patch:#fffaf2',
  },
  popart: {
    title: 'Pop-Art',
    sw: 5,
    ink: '#000',
    headScale: 1,
    vars: '--piece:#fff4c2;--shade:#ffd23f;--skin:#ffc4ab;--cheek:#e8202a;--hair:#ffde00;--hair2:#f0e6c8;--gold:#ffde00;--patch:#000;--dye:#1e56d8;--check:#1e56d8;--plaid:#e8202a;--wool:var(--piece);--sheep:#ffe9d6;--dot:#ff6b6b',
    black: '--piece:#20204a;--shade:#3b3bb0;--patch:#fff4c2;--dot:#5a5ad6',
    pop: true,
  },
}

// ---------- Stil-abhängige Gesichtsteile ----------
function makeKit(S) {
  const st = S.name
  const eye = (kind, x, y, dir = 1) => {
    if (st === 'ligne-claire') {
      if (kind === 'squint')
        return `<path class="no" d="M${x - 7} ${y} Q${x} ${y - 5} ${x + 7} ${y}"/>`
      if (kind === 'bead')
        return `<circle class="i n" cx="${x}" cy="${y}" r="4.2"/>`
      return (
        `<ellipse class="i n" cx="${x + 1}" cy="${y}" rx="2.4" ry="3.2"/>` +
        (kind === 'smug'
          ? `<path class="no" d="M${x - 6} ${y - 5} H${x + 6}"/>`
          : '')
      )
    }
    if (st === 'chibi') {
      if (kind === 'squint')
        return `<path class="no" stroke-width="4" d="M${x - 7} ${y + 2} Q${x} ${y - 7} ${x + 7} ${y + 2}"/>`
      const ry = kind === 'dot' ? 6 : 8.5,
        rx = kind === 'dot' ? 4.5 : 6.5
      return (
        `<ellipse class="i n" cx="${x}" cy="${y}" rx="${rx}" ry="${ry}"/><circle class="w n" cx="${x - 2}" cy="${y - ry / 2.4}" r="${rx / 2.4}"/><circle class="w n" cx="${x + 2.4}" cy="${y + ry / 3}" r="${rx / 5}"/>` +
        (kind === 'smug'
          ? `<path class="no" stroke-width="3" d="M${x - 8} ${y - ry + 1} Q${x} ${y - ry - 3} ${x + 8} ${y - ry + 1}"/>`
          : '')
      )
    }
    if (st === 'popart') {
      if (kind === 'squint')
        return `<path class="no" stroke-width="5" d="M${x - 8} ${y} Q${x} ${y - 7} ${x + 8} ${y}"/><path class="no" stroke-width="3" d="M${x + 8 * dir} ${y} l${4 * dir} -4"/>`
      if (kind === 'bead' || kind === 'dot')
        return `<circle class="i n" cx="${x}" cy="${y}" r="${kind === 'dot' ? 3.6 : 5.5}"/><circle class="w n" cx="${x - 1.6}" cy="${y - 2}" r="1.8"/>`
      return (
        `<path class="w" stroke-width="3" d="M${x - 8} ${y} Q${x} ${y - 8} ${x + 8} ${y} Q${x} ${y + 6} ${x - 8} ${y}Z"/><circle class="n" style="fill:#1e56d8" cx="${x + 1}" cy="${y}" r="3.6"/><circle class="i n" cx="${x + 1}" cy="${y}" r="1.8"/>` +
        `<path class="no" stroke-width="5" d="M${x - 9} ${y - 1} Q${x} ${y - 10} ${x + 9} ${y - 1}"/><path class="no" stroke-width="2.5" d="M${x + 8 * dir} ${y - 3} l${4 * dir} -4 M${x + 4 * dir} ${y - 6} l${2 * dir} -5"/>`
      )
    }
    // asterix
    if (kind === 'squint')
      return `<path class="no" d="M${x - 8} ${y} Q${x} ${y - 6} ${x + 8} ${y}"/><path class="no" stroke-width="2" d="M${x + 10 * dir} ${y - 3} l${5 * dir} -2 M${x + 10 * dir} ${y + 3} l${5 * dir} 1"/>`
    if (kind === 'bead')
      return `<circle class="i n" cx="${x}" cy="${y}" r="5"/><circle class="w n" cx="${x - 1.5}" cy="${y - 2}" r="1.6"/>`
    if (kind === 'dot') return `<circle class="i n" cx="${x}" cy="${y}" r="3"/>`
    return (
      `<ellipse class="w" cx="${x}" cy="${y}" rx="7" ry="5"/><circle class="i n" cx="${x + 2}" cy="${y + 1}" r="3"/>` +
      (kind === 'smug'
        ? `<path class="no" stroke-width="5" d="M${x - 8} ${y - 2} Q${x} ${y - 7} ${x + 8} ${y - 2}"/>`
        : '')
    )
  }
  const eyes = (kind, x1, x2, y) => eye(kind, x1, y, -1) + eye(kind, x2, y, 1)
  const nose = (x, y, rx, ry) => {
    if (st === 'ligne-claire')
      return `<path class="no" d="M${x - 3} ${y - 6} Q${x + 5} ${y} ${x - 2} ${y + 4}"/>`
    if (st === 'chibi')
      return `<ellipse class="n" style="fill:var(--cheek)" opacity=".8" cx="${x}" cy="${y}" rx="2.5" ry="1.8"/>`
    if (st === 'popart')
      return `<path class="no" stroke-width="3.5" d="M${x - 2} ${y - 8} Q${x + 7} ${y + 2} ${x} ${y + 5} M${x - 6} ${y + 5} q3 2 6 0"/>`
    return `<ellipse class="k" cx="${x}" cy="${y}" rx="${rx}" ry="${ry}"/><circle class="w n" cx="${x - 3}" cy="${y - 3}" r="${Math.min(rx, ry) / 3.2}"/>`
  }
  const cheeks = (x1, x2, y, r = 7) => {
    if (st === 'ligne-claire') return ''
    if (st === 'chibi')
      return [x1, x2]
        .map(
          (x) =>
            `<ellipse class="n" style="fill:var(--cheek)" opacity=".55" cx="${x}" cy="${y + 2}" rx="${r + 1}" ry="${r * 0.6}"/><path class="no" stroke="#ff6f8a" stroke-width="1.8" d="M${x - 4} ${y + 3} l2 -3 M${x} ${y + 3} l2 -3 M${x + 4} ${y + 3} l2 -3"/>`,
        )
        .join('')
    if (st === 'popart')
      return [x1, x2]
        .map(
          (x) =>
            `<circle class="n" fill="url(#rd)" cx="${x}" cy="${y}" r="${r + 1}"/>`,
        )
        .join('')
    return [x1, x2]
      .map((x) => `<circle class="ch" cx="${x}" cy="${y}" r="${r}"/>`)
      .join('')
  }
  const head = (pivotY, body, scale = S.headScale) =>
    scale === 1
      ? `<g>${body}</g>`
      : `<g transform="translate(100 ${pivotY}) scale(${scale}) translate(-100 -${pivotY})">${body}</g>`
  const cloud = (cs, cls) =>
    cs
      .map(
        ([x, y, r]) => `<circle class="${cls}" cx="${x}" cy="${y}" r="${r}"/>`,
      )
      .join('') +
    cs
      .map(
        ([x, y, r]) =>
          `<circle class="${cls} n" cx="${x}" cy="${y}" r="${r - S.sw / 2}"/>`,
      )
      .join('')
  return { eye, eyes, nose, cheeks, head, cloud }
}

// ---------- Figuren ----------
const PIECES = {
  koenig: [
    'König',
    (
      K,
    ) => `<path class="p" d="M66 262 Q72 205 80 168 L120 168 Q128 205 134 262Z"/>
<g class="n" fill="var(--dye)" opacity=".75"><ellipse cx="88" cy="196" rx="6" ry="3"/><ellipse cx="110" cy="188" rx="7" ry="3"/><ellipse cx="97" cy="222" rx="8" ry="3"/><ellipse cx="119" cy="236" rx="6" ry="3"/><ellipse cx="82" cy="246" rx="7" ry="3"/><ellipse cx="104" cy="252" rx="6" ry="3"/><ellipse cx="76" cy="220" rx="4" ry="2.5"/><ellipse cx="122" cy="210" rx="4" ry="2.5"/></g>
<path class="no" stroke-width="2.5" d="M86 176 L100 192 L114 176"/>
<rect class="k" x="90" y="142" width="20" height="18"/>
<ellipse class="p" cx="100" cy="164" rx="30" ry="8"/>
${K.head(
  156,
  `<circle class="k" cx="64" cy="114" r="9"/><circle class="k" cx="136" cy="114" r="9"/>
<ellipse class="k" cx="100" cy="112" rx="36" ry="38"/>
<path class="h" d="M63 112 Q56 70 94 64 Q134 60 140 106 Q134 94 127 98 Q122 86 112 96 Q104 84 95 97 Q86 86 80 101 Q72 92 63 112Z"/>
<path class="h" d="M118 66 Q126 52 120 44 Q132 50 128 66Z"/>
<path class="g" d="M70 76 L72 48 L86 62 L100 40 L114 62 L128 48 L130 76 Q100 84 70 76Z"/>
<circle class="w" stroke-width="2" cx="100" cy="68" r="4"/>
<path class="g" d="M96 42 L96 32 L89 32 L89 25 L96 25 L96 16 L104 16 L104 25 L111 25 L111 32 L104 32 L104 42Z"/>
${K.eyes('smug', 86, 114, 112)}${K.cheeks(77, 124, 130)}${K.nose(102, 125, 10, 8)}
<path class="no" d="M84 139 Q98 147 116 135 M116 135 l5 -1"/>`,
)}`,
  ],

  dame: [
    'Dame',
    (
      K,
    ) => `<ellipse style="fill:#b08d5f" cx="46" cy="214" rx="15" ry="9" transform="rotate(-30 46 214)"/>
<ellipse style="fill:#b08d5f" cx="154" cy="214" rx="15" ry="9" transform="rotate(30 154 214)"/>
${K.cloud(
  [
    [80, 162, 16],
    [120, 162, 16],
    [100, 156, 16],
    [72, 186, 18],
    [128, 186, 18],
    [66, 212, 19],
    [134, 212, 19],
    [62, 240, 20],
    [138, 240, 20],
    [80, 250, 20],
    [120, 250, 20],
    [100, 252, 20],
    [100, 205, 30],
    [100, 180, 22],
    [84, 228, 22],
    [116, 228, 22],
  ],
  'p',
)}
<g class="no" stroke-width="2.5"><path d="M86 196 q6 -6 12 0 M106 216 q6 -6 12 0 M78 232 q6 -6 12 0 M112 182 q5 -5 10 0 M96 240 q6 -6 12 0"/></g>
<ellipse class="g" cx="100" cy="150" rx="24" ry="6"/>
${K.head(
  150,
  `<ellipse class="sh" cx="62" cy="106" rx="21" ry="9" transform="rotate(18 62 106)"/>
<ellipse class="sh" cx="138" cy="106" rx="21" ry="9" transform="rotate(-18 138 106)"/>
<path class="sh" d="M78 96 Q76 80 100 78 Q124 80 122 96 Q130 130 124 146 Q100 160 76 146 Q70 130 78 96Z"/>
${K.cloud(
  [
    [86, 86, 12],
    [100, 80, 13],
    [114, 86, 12],
    [92, 94, 10],
    [108, 94, 10],
  ],
  'p',
)}
<path class="g" d="M74 74 L68 44 L84 60 L100 32 L116 60 L132 44 L126 74 Q100 82 74 74Z"/>
<circle class="g" cx="68" cy="42" r="5"/><circle class="g" cx="100" cy="29" r="5"/><circle class="g" cx="132" cy="42" r="5"/>
<circle style="fill:#d6455a" stroke-width="2" cx="100" cy="68" r="4.5"/><circle class="w" stroke-width="2" cx="84" cy="68" r="3"/><circle class="w" stroke-width="2" cx="116" cy="68" r="3"/>
${K.eyes('bead', 92, 108, 108)}
<path class="no" stroke-width="2.5" d="M86 102 l-4 -4 M89 101 l-2 -5 M114 102 l4 -4 M111 101 l2 -5"/>
${K.cheeks(80, 120, 132, 6)}
<path class="no" style="stroke:#6b4a33" stroke-width="3" d="M84 136 Q100 150 118 134 M84 136 l-3 -4 M118 134 l3 -4 M100 143 v5"/>`,
)}`,
  ],

  laeufer: [
    'Läufer',
    (
      K,
    ) => `<defs><clipPath id="lc"><path d="M70 262 Q76 210 84 172 L116 172 Q124 210 130 262Z"/></clipPath></defs>
<path class="p" d="M70 262 Q76 210 84 172 L116 172 Q124 210 130 262Z"/>
<g clip-path="url(#lc)" class="n"><g class="s"><rect x="60" y="188" width="80" height="12"/><rect x="60" y="226" width="80" height="12"/><rect x="86" y="170" width="10" height="100"/><rect x="108" y="170" width="10" height="100"/></g>
<g fill="none" style="stroke:var(--plaid)" stroke-width="2"><path d="M60 206 H140 M60 246 H140 M80 170 V270 M122 170 V270"/></g></g>
<path class="no" stroke-width="2.5" d="M100 174 V262"/>
<rect class="k" x="92" y="146" width="16" height="22"/>
<ellipse class="p" cx="100" cy="170" rx="28" ry="7"/>
${K.head(
  158,
  `${K.cloud(
    [
      [70, 112, 14],
      [130, 112, 14],
      [67, 132, 12],
      [133, 132, 12],
      [74, 94, 14],
      [126, 94, 14],
    ],
    'hg',
  )}
<circle class="k" cx="70" cy="124" r="7"/><circle class="k" cx="130" cy="124" r="7"/>
<circle class="no" stroke-width="2.5" cx="70" cy="139" r="4"/><circle class="no" stroke-width="2.5" cx="130" cy="139" r="4"/>
<ellipse class="k" cx="100" cy="118" rx="30" ry="34"/>
${K.cloud(
  [
    [80, 94, 8],
    [92, 97, 7],
    [108, 97, 7],
    [120, 94, 8],
  ],
  'hg',
)}
<path class="p" d="M72 92 Q70 50 100 24 Q130 50 128 92 Q100 100 72 92Z"/>
<path class="s" stroke-width="3" d="M116 46 L88 78 L94 82 L120 52Z"/>
<path class="g" d="M72 86 Q100 94 128 86 L128 93 Q100 101 72 93Z"/>
<circle class="p" cx="100" cy="20" r="8"/>
<path class="no" stroke-width="3" d="M80 106 Q88 101 95 105 M105 105 Q112 101 120 106"/>
${K.eyes('normal', 88, 112, 116)}${K.cheeks(80, 120, 132)}${K.nose(101, 128, 9, 8)}
<path class="w" stroke-width="3" d="M84 139 Q100 156 116 139 Q100 145 84 139Z"/>`,
)}`,
  ],

  springer: [
    'Springer',
    (
      K,
    ) => `<path class="no" stroke-width="14" d="M125 246 Q155 236 151 212 Q149 198 159 194"/>
<path class="no" style="stroke:var(--piece)" stroke-width="7" d="M125 246 Q155 236 151 212 Q149 198 159 194"/>
<path class="pa" d="M114 74 Q132 56 142 72 Q138 88 126 90Z"/>
<path class="p" d="M75 262 Q69 222 76 192 Q79 176 82 166 Q60 162 44 159 Q30 157 26 146 Q22 133 34 128 Q50 122 64 110 Q68 92 82 80 Q100 68 116 78 Q128 94 130 120 Q134 160 131 200 Q128 236 126 262Z"/>
<g class="no" stroke-width="2.5"><path d="M128 112 l7 2 M131 136 l7 1 M132 160 l7 0 M131 184 l7 -1 M30 152 l-4 5 M38 156 l-2 6 M46 158 l0 6"/></g>
<path class="pa" d="M82 80 Q90 50 112 56 Q122 62 118 76 Q104 70 96 88Z"/>
<path class="no" stroke-width="4" d="M66 96 Q76 90 86 96"/>
${K.eye('bead', 77, 108, -1)}${K.cheeks(90, -999, 128, 6)}
<ellipse class="i" cx="31" cy="136" rx="9" ry="8"/><circle class="w n" cx="28" cy="133" r="2"/>
<path class="no" d="M29 150 Q44 155 58 148"/>
<path class="no" stroke-width="7" d="M81 182 Q103 192 131 177"/>
<circle class="g" stroke-width="2.5" cx="103" cy="190" r="6"/>
<g class="n pa"><circle cx="105" cy="214" r="3.5"/><circle cx="117" cy="212" r="3.5"/></g>
<path class="no" style="stroke:var(--patch)" stroke-width="6" d="M99 222 Q110 233 121 220"/>`,
  ],

  turm: [
    'Turm',
    (
      K,
    ) => `<defs><clipPath id="tc"><path d="M58 262 L66 150 L134 150 L142 262Z"/></clipPath></defs>
<path class="p" d="M58 262 L66 150 L134 150 L142 262Z"/>
<g clip-path="url(#tc)" class="n" style="fill:var(--check)" opacity=".55"><rect x="50" y="160" width="100" height="8"/><rect x="50" y="184" width="100" height="8"/><rect x="50" y="208" width="100" height="8"/><rect x="50" y="232" width="100" height="8"/><rect x="72" y="150" width="8" height="120"/><rect x="96" y="150" width="8" height="120"/><rect x="120" y="150" width="8" height="120"/></g>
<path style="fill:#2f2f33" d="M64 154 L72 154 L80 262 L70 262Z"/><path style="fill:#2f2f33" d="M136 154 L128 154 L120 262 L130 262Z"/>
${K.head(
  160,
  `<circle class="k" cx="64" cy="114" r="9"/><circle class="k" cx="136" cy="114" r="9"/>
<path class="k" d="M66 78 L134 78 Q140 120 130 152 L70 152 Q60 120 66 78Z"/>
<path class="h" d="M64 82 Q60 96 66 104 Q68 92 74 86Z M136 82 Q140 96 134 104 Q132 92 126 86Z"/>
<path class="p" d="M52 72 L52 34 L72 34 L72 48 L88 48 L88 34 L112 34 L112 48 L128 48 L128 34 L148 34 L148 72Z"/>
<rect class="p" x="48" y="70" width="104" height="14" rx="3"/>
<path class="no" stroke-width="2" d="M60 52 h8 M100 40 v6 M136 56 h8"/>
<path class="w" stroke-width="3" d="M74 98 Q84 88 96 96 Q86 94 76 100Z M126 98 Q116 88 104 96 Q114 94 124 100Z"/>
${K.eyes('squint', 86, 114, 108)}<g><circle class="n" fill="#fff" opacity=".3" cx="85" cy="108" r="12"/><circle class="n" fill="#fff" opacity=".3" cx="115" cy="108" r="12"/><circle class="no" stroke-width="3.5" cx="85" cy="108" r="12"/><circle class="no" stroke-width="3.5" cx="115" cy="108" r="12"/><path class="no" stroke-width="3.5" d="M97 106 Q100 103 103 106 M73 105 L64 110 M127 105 L136 110"/><path class="no" stroke="#fff" stroke-width="2.5" d="M78 101 q3 -3 7 -3 M108 101 q3 -3 7 -3"/></g><path class="w" stroke-width="3" d="M74 98 Q84 88 96 96 Q86 94 76 100Z M126 98 Q116 88 104 96 Q114 94 124 100Z"/>${K.cheeks(78, 122, 120)}
<path class="w" d="M66 118 Q66 160 84 190 Q100 214 116 190 Q134 160 134 118 Q126 140 112 134 Q100 130 88 134 Q74 140 66 118Z"/>
<path class="no" stroke-width="2" stroke="#b9b4a6" d="M82 160 q4 14 10 22 M100 160 v32 M118 160 q-4 14 -10 22"/>
<path style="fill:#c4463a" stroke-width="3" d="M90 146 Q100 156 110 146 Q100 149 90 146Z"/>
<path class="w" d="M80 138 Q92 128 100 135 Q108 128 120 138 Q108 144 100 139 Q92 144 80 138Z"/>
${K.nose(101, 122, 13, 11)}`,
)}`,
  ],

  bauer: [
    'Bauer',
    (
      K,
    ) => `<path class="p" d="M70 262 Q80 200 92 168 L108 168 Q120 200 130 262Z"/>
<path class="no" stroke-width="2.5" stroke-opacity=".35" d="M82 250 Q86 210 94 178"/>
<ellipse class="p" cx="100" cy="167" rx="20" ry="6"/>
${K.head(
  166,
  `<circle class="p" cx="100" cy="136" r="30"/>
<ellipse class="w n" cx="89" cy="123" rx="8" ry="5" opacity=".75" transform="rotate(-30 89 123)"/>
<path class="no" stroke-width="3" d="M85 131 L96 137 M115 131 L104 137"/>
${K.eyes('dot', 93, 107, 143)}
<path class="no" stroke-width="3" d="M93 155 Q100 150 107 155"/>`,
  1 + (STYLE_NOW.headScale - 1) / 2,
)}`,
  ],
}
let STYLE_NOW

function css(S) {
  const pop = S.pop ? `.p{fill:url(#pd)}.k{fill:url(#sd)}` : ''
  return `<style>
svg{${S.vars};--ink:${S.ink}}
svg.black{${S.black}}
.o{stroke:var(--ink);stroke-width:${S.sw};stroke-linejoin:round;stroke-linecap:round}
.n{stroke:none}.p{fill:var(--piece)}.s{fill:var(--shade)}.k{fill:var(--skin)}.h{fill:var(--hair)}.hg{fill:var(--hair2)}.g{fill:var(--gold)}.i{fill:var(--ink)}.pa{fill:var(--patch)}.w{fill:#fff}.no{fill:none}.sh{fill:var(--sheep)}
.ch{fill:var(--cheek);opacity:.45;stroke:none}${pop}
</style>`
}
function defs(S) {
  if (!S.pop) return ''
  return `<defs>
<pattern id="pd" width="7" height="7" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="7" height="7" style="fill:var(--piece)"/><circle cx="3.5" cy="3.5" r="1.4" style="fill:var(--shade)"/></pattern>
<pattern id="sd" width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="6" height="6" style="fill:var(--skin)"/><circle cx="3" cy="3" r="1.1" style="fill:var(--dot)"/></pattern>
<pattern id="rd" width="5" height="5" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><circle cx="2.5" cy="2.5" r="1.5" fill="#e8202a"/></pattern>
</defs>`
}
const BASE = `<path class="p" d="M34 292 Q34 272 64 268 L136 268 Q166 272 166 292 Q166 306 100 306 Q34 306 34 292Z"/>
<path class="s n" d="M40 294 Q100 310 160 294 Q158 302 100 303 Q42 302 40 294Z"/>`
const COLLAR = `<ellipse class="p" cx="100" cy="266" rx="50" ry="9"/><path class="no" stroke-width="2.5" d="M58 271 Q100 280 142 271"/>`

const index = []
for (const [name, S] of Object.entries(STYLES)) {
  if (!WANTED.includes(name)) continue
  S.name = name
  STYLE_NOW = S
  const K = makeKit(S),
    dir = path.join(ROOT, name)
  fs.mkdirSync(dir, { recursive: true })
  for (const [id, [, fn]] of Object.entries(PIECES)) {
    const body = fn(K)
    for (const black of [false, true]) {
      const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${S.viewBox || '0 0 200 320'}" class="piece ${id}${black ? ' black' : ''}">${css(S)}${defs(S)}<g class="o">${BASE}${body}${COLLAR}</g></svg>\n`
      fs.writeFileSync(
        path.join(dir, `${id}${black ? '-schwarz' : ''}.svg`),
        svg,
      )
    }
  }
  index.push([name, S.title])
}
console.log('ok', index.map((i) => i[0]).join(', '))
