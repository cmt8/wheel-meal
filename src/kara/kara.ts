// Kara is drawn by this file. Every pose and every outfit is assembled from the same parts, so she
// stays one character: the same head, proportions and line weights everywhere. The app builds the
// pictures when it needs them, so there are no image files for her.
// Canvas for every pose: 600 x 680 units.
/* eslint-disable */

export type KaraPose = 'idle' | 'spin' | 'cheer' | 'pout' | 'sleepy'
export type OutfitId = 'classic' | 'pastel' | 'midnight' | 'citypop' | 'drivein'

const BASE = {
  ink: '#1B1740',
  skin: '#FFE7D6', skinSh: '#FFC9B2',
  hair: '#3A2E8E', hairHi: '#EDE6FF', hairSh: '#281F68',
  bao: '#FFF8EC', baoSh: '#F3D9BC',
  red: '#E4352B', redSh: '#B4202A',
  sky: '#7CC8FF', skySh: '#4FA5EA',
  pink: '#FF7EB6', pinkSh: '#E4589A',
  lemon: '#FFE66D', lemonSh: '#F4BE2E',
  white: '#FFFFFF', whiteSh: '#D9E4F7',
  eye: '#F59A0C', eyeHi: '#FFDD6B', eyeSh: '#A84A00',
  mouth: '#7A1F45', tongue: '#FF8FB0',
  blush: '#FF9BBE', blushLine: '#F0669A',
  bun: '#F2A93B', bunSh: '#D98520', patty: '#6A3B4E',
  // What she wears. An outfit changes these and little else.
  dress: '#7CC8FF', dressSh: '#4FA5EA', hem: '#FFFFFF', pattern: '#FFFFFF',
  apron: '#FFFFFF', apronSh: '#D9E4F7', heart: '#FF7EB6', belt: '#FFFFFF',
  sleeve: '#7CC8FF', cuff: '#FFFFFF', collar: '#FFFFFF', gem: '#FFE66D', tie: '#FF7EB6',
  sock: '#FFFFFF', hand: '#FFE7D6',
  skate: '#FF7EB6', skateTrim: '#FFFFFF', wheel: '#FFE66D', stopper: '#E4352B',
  bow: '#E4352B', bowSh: '#B4202A', bowHi: '#FF8A7A', band: '#E4352B', bandHi: '#FF8A7A',
  trim: '#FF2E88', trim2: '#22D3EE',
}
type Palette = typeof BASE

export interface Outfit {
  id: OutfitId
  name: string
  colors: Partial<Palette>
  apron: boolean
  skirt: 'plain' | 'frill' | 'racing' | 'dots' | 'stripes'
  top: 'collar' | 'ribbon' | 'zip' | 'sailor' | 'bowtie'
  hair: 'plain' | 'tiara' | 'check' | 'shades' | 'cap'
  wings: boolean
  prop: 'tray' | 'flag'
}

export const OUTFITS: Record<OutfitId, Outfit> = {
  // The carhop she has always been.
  classic: { id: 'classic', name: 'Carhop', colors: {}, apron: true, skirt: 'plain', top: 'collar', hair: 'plain', wings: false, prop: 'tray' },
  // A magical girl who is still a maid: frilled skirt, big ribbon, a star in her hair, small wings.
  pastel: {
    id: 'pastel', name: 'Magical maid',
    colors: {
      dress: '#F9BFD7', dressSh: '#EE9DC2', hem: '#FFFDF7', apron: '#FFFDF7', apronSh: '#E9E0F6', heart: '#C9B6F2', belt: '#FFFDF7',
      sleeve: '#D8CBF6', cuff: '#FFFDF7', collar: '#FFFDF7', gem: '#FBE7A1', tie: '#C9B6F2',
      skate: '#BFE8DA', skateTrim: '#FFFDF7', wheel: '#FBE7A1', stopper: '#F9BFD7',
      bow: '#C9B6F2', bowSh: '#A994E0', bowHi: '#EEE6FF', band: '#C9B6F2', bandHi: '#EEE6FF',
    },
    apron: true, skirt: 'frill', top: 'ribbon', hair: 'tiara', wings: true, prop: 'tray',
  },
  // A race queen: racing dress with a chequered hem, gloves and the flag.
  midnight: {
    id: 'midnight', name: 'Race queen',
    colors: {
      dress: '#23214A', dressSh: '#15142F', hem: '#22D3EE', belt: '#F4F4FF',
      sleeve: '#23214A', cuff: '#FF2E88', collar: '#FF2E88', gem: '#22D3EE',
      sock: '#23214A', hand: '#F4F4FF',
      skate: '#F4F4FF', skateTrim: '#FF2E88', wheel: '#22D3EE', stopper: '#FF2E88',
      bow: '#FF2E88', bowSh: '#C2185B', bowHi: '#FF8FC0', band: '#F4F4FF', bandHi: '#FFFFFF',
    },
    apron: false, skirt: 'racing', top: 'zip', hair: 'check', wings: false, prop: 'flag',
  },
  // A seaside summer: polka dots, a sailor collar and sunglasses pushed up into her hair.
  citypop: {
    id: 'citypop', name: 'Seaside',
    colors: {
      dress: '#FF7A66', dressSh: '#E85B50', hem: '#FFF6E6', pattern: '#FFF6E6', belt: '#F7C04A',
      sleeve: '#FFF6E6', cuff: '#2BA6A6', collar: '#FFF6E6', gem: '#2BA6A6', tie: '#2BA6A6',
      skate: '#2BA6A6', skateTrim: '#FFF6E6', wheel: '#F7C04A', stopper: '#FF7A66',
      bow: '#F7C04A', bowSh: '#DB9A26', bowHi: '#FFE39A', band: '#2BA6A6', bandHi: '#8FDAD6',
    },
    apron: false, skirt: 'dots', top: 'sailor', hair: 'shades', wings: false, prop: 'tray',
  },
  // A drive-in uniform: candy stripes, apron, bow tie and a paper cap.
  drivein: {
    id: 'drivein', name: 'Drive-in',
    colors: {
      dress: '#E0474C', dressSh: '#B8303A', hem: '#FFF8EC', pattern: '#FFF8EC', apron: '#FFF8EC', apronSh: '#EBDCC4', heart: '#7FD1B9', belt: '#FFF8EC',
      sleeve: '#FFF8EC', cuff: '#E0474C', collar: '#FFF8EC', gem: '#7FD1B9', tie: '#7FD1B9',
      skate: '#FFF8EC', skateTrim: '#E0474C', wheel: '#7FD1B9', stopper: '#E0474C',
      bow: '#7FD1B9', bowSh: '#4FAE96', bowHi: '#C9F1E4', band: '#E0474C', bandHi: '#FF9A93',
    },
    apron: true, skirt: 'stripes', top: 'bowtie', hair: 'cap', wings: false, prop: 'tray',
  },
}

const OUT = 8 // outer outline
const IN = 5 // inner detail line
const BORDER = 11 // white sticker border

const f = (n: number) => Math.round(n * 100) / 100
type O = Record<string, any>

function kit(sil: boolean, outfit: Outfit) {
  const C: Palette = { ...BASE, ...outfit.colors }

  let clipN = 0;
  const attrs = (o: O) => Object.entries(o).map(([k, v]) => `${k}="${v}"`).join(' ');
  // generic shape. opts: fill, stroke, sw, detail (skip in silhouette pass), extra
  const shape = (tag: string, geom: O, o: O = {}): string => {
    const { fill = 'none', stroke = C.ink, sw = OUT, detail = false, extra = '', noSil = false, op, cap = 'round' } = o;
    if (sil) {
      if (detail || noSil) return '';
      const w = (stroke === 'none' ? 0 : sw) + 2 * BORDER;
      return `<${tag} ${attrs(geom)} fill="${fill === 'none' ? 'none' : '#fff'}" stroke="#fff" stroke-width="${w}" stroke-linejoin="round" stroke-linecap="round"/>`;
    }
    const s = stroke === 'none' ? 'stroke="none"' : `stroke="${stroke}" stroke-width="${sw}" stroke-linejoin="round" stroke-linecap="${cap}"`;
    return `<${tag} ${attrs(geom)} fill="${fill}" ${s}${op != null ? ` opacity="${op}"` : ''}${extra ? ' ' + extra : ''}/>`;
  };
  const P = (d: string, o?: O) => shape('path', { d }, o);
  const E = (cx: number, cy: number, rx: number, ry: number, o?: O) => shape('ellipse', { cx: f(cx), cy: f(cy), rx: f(rx), ry: f(ry) }, o);
  const G = (transform: string, ...kids: any[]) => `<g transform="${transform}">${kids.flat().join('')}</g>`;
  // limb: a stroked centre line with an ink casing
  const tube = (d: string, w: number, color: string, o: O = {}) => {
    if (sil) return `<path d="${d}" fill="none" stroke="#fff" stroke-width="${w + 2 * OUT + 2 * BORDER}" stroke-linejoin="round" stroke-linecap="${o.cap || 'round'}"/>`;
    return `<path d="${d}" fill="none" stroke="${C.ink}" stroke-width="${w + 2 * OUT}" stroke-linejoin="round" stroke-linecap="${o.cap || 'round'}"/>` +
      `<path d="${d}" fill="none" stroke="${color}" stroke-width="${w}" stroke-linejoin="round" stroke-linecap="${o.cap || 'round'}"/>`;
  };
  // detail only, clipped to a shape (never part of silhouette)
  const clipped = (clipD: string, ...kids: any[]) => {
    if (sil) return '';
    const id = `c${++clipN}`;
    return `<clipPath id="${id}"><path d="${clipD}"/></clipPath><g clip-path="url(#${id})">${kids.flat().join('')}</g>`;
  };
  const starD = (cx: number, cy: number, R: number, r: number, rot = -90, n = 5) => {
    let d = '';
    for (let i = 0; i < n * 2; i++) {
      const a = (rot + i * 180 / n) * Math.PI / 180, rr = i % 2 ? r : R;
      d += `${i ? 'L' : 'M'}${f(cx + rr * Math.cos(a))} ${f(cy + rr * Math.sin(a))} `;
    }
    return d + 'Z';
  };
  const star = (cx: number, cy: number, R: number, o: O = {}) => P(starD(cx, cy, R, R * (o.inner || 0.5), o.rot ?? -90), { fill: o.fill || C.lemon, sw: o.sw ?? 6, ...o });

  // ---------------------------------------------------------------- head
  // origin = centre of face. Face spans x -124..124, y -140..124.
  const HAIRCAP = 'M -139 -14 C -148 -98 -92 -158 0 -158 C 92 -158 148 -98 139 -14 ' +
    'C 134 2 126 12 113 17 C 114 0 108 -24 95 -42 C 91 -22 78 -6 59 0 C 62 -14 57 -32 45 -46 ' +
    'C 36 -18 18 8 -5 24 C -3 4 -13 -28 -30 -47 C -34 -24 -45 -6 -62 2 C -60 -12 -70 -30 -84 -43 ' +
    'C -93 -22 -101 0 -115 17 C -127 12 -135 2 -139 -14 Z';
  // The jagged band of light across the fringe, as cel-painted hair has it.
  const HAIRSHINE = (() => {
    const at = (t: number) => {
      const u = 1 - t;
      const x = u * u * u * -124 + 3 * u * u * t * -100 + 3 * u * t * t * -40 + t * t * t * 44;
      const y = u * u * u * -40 + 3 * u * u * t * -80 + 3 * u * t * t * -96 + t * t * t * -86;
      return [x, y];
    };
    const n = 12, top: string[] = [], bottom: string[] = [];
    for (let i = 0; i <= n; i++) {
      const [x, y] = at(i / n);
      top.push(`${f(x)} ${f(y - (i % 2 ? 15 : 4))}`);
      bottom.push(`${f(x)} ${f(y + (i % 2 ? 3 : 15))}`);
    }
    return `M ${top.join(' L ')} L ${bottom.reverse().join(' L ')} Z`;
  })();
  const facePath = (p = 0) => `M -123 -30 C -135 22 ${-129 - 17 * p} ${72 + 4 * p} -86 98 C -54 118 -24 124 0 124 ` +
    `C 24 124 54 118 86 98 C ${129 + 17 * p} ${72 + 4 * p} 135 22 123 -30 C 118 -100 60 -140 0 -140 C -60 -140 -118 -100 -123 -30 Z`;

  const eyeOpen = (cx: number, cy: number, side: number, o: O = {}) => {
    const { wide = false, star: starEye = false, look = 0 } = o;
    // Old-school cel eyes: tall ovals, the top half of the iris in shadow, one big highlight
    // and one small one, a heavy upper lash with a wing, and a lid crease above it.
    const rx = wide ? 29 : 27, ry = wide ? 39 : 38;
    const irx = wide ? 18 : 22.5, iry = wide ? 25 : 33;
    const s = side; // -1 viewer-left eye, +1 viewer-right eye
    return G(`translate(${cx},${cy - 4})`,
      E(0, 0, rx, ry, { fill: C.white, stroke: 'none', detail: true }),
      E(look, 3, irx, iry, { fill: C.eye, stroke: 'none', detail: true }),
      // top half of the iris in shadow
      P(`M ${look - irx} 3 A ${irx} ${iry} 0 0 1 ${look + irx} 3 Q ${look} ${iry * 0.3} ${look - irx} 3 Z`, { fill: C.eyeSh, stroke: 'none', detail: true }),
      E(look, 3 + iry * 0.56, irx * 0.66, iry * 0.3, { fill: C.eyeHi, stroke: 'none', detail: true }),
      starEye
        ? P(starD(look, 3, 19, 8.5), { fill: C.white, stroke: 'none', detail: true })
        : E(look, 1, wide ? 7 : 8.5, wide ? 10 : 14, { fill: C.ink, stroke: 'none', detail: true }),
      // lash, wing and two lower lashes at the outer corner
      P(`M ${-rx - 4} ${-ry * 0.34} C ${-rx * 0.8} ${-ry - 8} ${rx * 0.8} ${-ry - 8} ${rx + 4} ${-ry * 0.34}`, { sw: 12, detail: true }),
      P(`M ${s * (rx + 1)} ${-ry * 0.42} l ${s * 13} -9`, { sw: 7.5, detail: true }),
      P(`M ${s * (rx + 2)} ${-ry * 0.12} l ${s * 9} -2`, { sw: 5, detail: true }),
      // lid crease
      P(`M ${-rx * 0.72} ${-ry - 15} Q 0 ${-ry - 23} ${rx * 0.72} ${-ry - 15}`, { sw: 3.5, detail: true }),
      // lower lid hint
      P(`M ${-rx * 0.5} ${ry + 1} Q 0 ${ry + 5} ${rx * 0.5} ${ry + 1}`, { sw: 3.5, stroke: C.skinSh, detail: true }),
      starEye ? '' : [
        E(look - 8, -15, wide ? 7.5 : 10, wide ? 9.5 : 13, { fill: C.white, stroke: 'none', detail: true, extra: `transform="rotate(${-18} ${look - 8} -15)"` }),
        E(look + 9, 17, wide ? 3.5 : 5, wide ? 3.5 : 5, { fill: C.white, stroke: 'none', detail: true }),
      ],
    );
  };
  // happy closed eye "^" (wink / smile); sleepy closed eye "u"
  const eyeArc = (cx: number, cy: number, side: number, kind: string) => {
    const s = side;
    if (kind === 'sleep') return G(`translate(${cx},${cy + 10})`,
      P('M -27 -4 Q 0 16 27 -4', { sw: 9, detail: true }),
      P(`M ${s * 26} -3 l ${s * 9} 6`, { sw: 6, detail: true }),
      P(`M ${s * 15} 5 l ${s * 6} 9`, { sw: 6, detail: true }));
    return G(`translate(${cx},${cy + 4})`,
      P('M -28 10 Q 0 -24 28 10', { sw: 10, detail: true }),
      P(`M ${s * 26} 7 l ${s * 12} -3`, { sw: 6.5, detail: true }));
  };
  // half-lidded, looking away (pout)
  const eyeLid = (cx: number, cy: number, side: number, look: number) => G(`translate(${cx},${cy + 6}) rotate(${-side * 9})`,
    P('M -28 -8 L 28 -8 C 28 14 16 28 0 28 C -16 28 -28 14 -28 -8 Z', { fill: C.white, stroke: 'none', detail: true }),
    clipped('M -28 -8 L 28 -8 C 28 14 16 28 0 28 C -16 28 -28 14 -28 -8 Z',
      E(look, 2, 20, 24, { fill: C.eye, stroke: 'none', detail: true }),
      E(look, 14, 13, 9, { fill: C.eyeHi, stroke: 'none', detail: true }),
      E(look, 3, 8, 11, { fill: C.ink, stroke: 'none', detail: true }),
      E(look - 8, -1, 5, 5, { fill: C.white, stroke: 'none', detail: true })),
    P('M -32 -8 L 32 -8', { sw: 10, detail: true }),
    P(`M ${side * 30} -8 l ${side * 11} -5`, { sw: 6.5, detail: true }),
    P('M -14 31 Q 0 35 14 31', { sw: 3.5, stroke: C.skinSh, detail: true }));

  const mouths: Record<string, (sc?: number) => string> = {
    smug: () => G('translate(3,90)',
      P('M -16 -6 Q 2 1 21 -10 Q 19 13 3 15 Q -12 14 -16 -6 Z', { fill: C.mouth, sw: IN, detail: true }),
      P('M -6 9 Q 4 4 14 8 Q 8 14 3 14 Q -3 14 -6 9 Z', { fill: C.tongue, stroke: 'none', detail: true }),
      P('M -10 -4.5 L -2 -2.5 L -7 6 Z', { fill: C.white, stroke: 'none', detail: true })),
    open: (sc = 1) => G(`translate(0,84) scale(${sc})`,
      P('M -25 -6 Q 0 2 25 -6 Q 26 30 0 31 Q -26 30 -25 -6 Z', { fill: C.mouth, sw: IN, detail: true }),
      P('M -15 23 Q 0 9 15 23 Q 8 29 0 29 Q -8 29 -15 23 Z', { fill: C.tongue, stroke: 'none', detail: true }),
      P('M -18 -2.5 Q 0 3.5 18 -2.5 L 16 3 Q 0 8 -16 3 Z', { fill: C.white, stroke: 'none', detail: true })),
    o: () => G('translate(0,92)', E(0, 0, 9, 11, { fill: C.mouth, sw: IN, detail: true })),
    pout: () => G('translate(0,94)', P('M -11 5 Q -6 -5 0 1 Q 6 -5 11 5', { sw: IN + 0.5, detail: true })),
    sleep: () => G('translate(0,92)',
      E(0, 0, 10, 8, { fill: C.mouth, sw: IN, detail: true }),
      P('M 7 5 C 5 16 9 24 14 24 C 20 24 21 15 14 6 Z', { fill: C.sky, sw: 4, detail: true })),
  };

  const bao = (cx: number, cy: number, rot = 0, sc = 1) => {
    const body = 'M -51 16 C -57 -16 -34 -42 -8 -46 C -8 -55 6 -58 8 -47 C 34 -43 57 -16 51 16 C 48 38 24 46 0 46 C -24 46 -48 38 -51 16 Z';
    return G(`translate(${cx},${cy}) rotate(${rot}) scale(${sc})`,
      // little collar of hair where the cover sits on the head
      E(0, 40, 30, 14, { fill: C.hair, sw: OUT }),
      P(body, { fill: C.bao }),
      clipped(body,
        P('M -60 14 C -40 34 40 34 60 14 L 60 60 L -60 60 Z', { fill: C.baoSh, stroke: 'none', detail: true }),
        E(-24, -18, 9, 6, { fill: C.white, stroke: 'none', detail: true, extra: 'transform="rotate(-35 -24 -18)"' })),
      P('M 0 -45 Q -16 -30 -31 -6', { sw: 4.5, detail: true }),
      P('M 0 -45 Q -4 -22 -14 4', { sw: 4.5, detail: true }),
      P('M 0 -45 Q 8 -22 5 8', { sw: 4.5, detail: true }),
      P('M 0 -45 Q 20 -28 25 0', { sw: 4.5, detail: true }),
      P('M 2 -46 Q 30 -36 40 -14', { sw: 4.5, detail: true }),
      P(body, { fill: 'none' }));
  };

  const bow = (cx: number, cy: number, rot = 0, sc = 1, flutter = 0) => G(`translate(${cx},${cy}) rotate(${rot}) scale(${sc})`,
    // tails
    P(`M -6 4 C -14 20 ${-24 - flutter} 36 ${-36 - flutter} 46 L ${-14 - flutter} 50 C -8 36 0 20 4 8 Z`, { fill: C.bowSh, sw: 6 }),
    P(`M 6 4 C 16 18 ${28 + flutter} 30 ${42 + flutter} 36 L ${26 + flutter} 50 C 14 38 4 22 -2 8 Z`, { fill: C.bow, sw: 6 }),
    // loops
    P('M 0 0 C -12 -26 -42 -34 -50 -14 C -55 2 -46 22 -28 19 C -16 16 -6 8 0 0 Z', { fill: C.bow, sw: 6 }),
    P('M 0 0 C 12 -26 42 -34 50 -14 C 55 2 46 22 28 19 C 16 16 6 8 0 0 Z', { fill: C.bow, sw: 6 }),
    P('M -12 -2 Q -26 -6 -36 -2', { sw: 4, detail: true }),
    P('M 12 -2 Q 26 -6 36 -2', { sw: 4, detail: true }),
    E(-33, -16, 7, 3.5, { fill: C.bowHi, stroke: 'none', detail: true, extra: 'transform="rotate(-20 -33 -16)"' }),
    E(0, 1, 10, 12, { fill: C.bow, sw: 6 }));

  const blush = (x: number, y: number, big = false) => G(`translate(${x},${y})`,
    E(0, 0, big ? 25 : 20, big ? 14 : 10.5, { fill: C.blush, stroke: 'none', detail: true, op: 0.85 }),
    P('M -9 5 l 5 -10 M 0 5 l 5 -10 M 9 5 l 5 -10', { stroke: C.blushLine, sw: 3, detail: true }));

  const BAND = 'M -150 -50 C -124 -112 -62 -134 0 -134 C 62 -134 124 -112 150 -50';
  // What sits in her hair besides the ribbon: it changes with the outfit.
  const hairExtra = (): string => {
    if (outfit.hair === 'tiara') return [
      star(0, -137, 21, { fill: C.gem, sw: 6 }),
      star(-44, -128, 9, { fill: C.white, sw: 4.5, rot: -100 }), star(44, -128, 9, { fill: C.white, sw: 4.5, rot: -80 }),
    ].join('');
    if (outfit.hair === 'shades') return G('translate(0,-104) rotate(-3)',
      P('M -70 -4 C -72 -24 -52 -30 -34 -28 C -14 -26 -6 -18 -8 0 C -10 16 -24 22 -40 20 C -58 18 -68 10 -70 -4 Z', { fill: C.dress, sw: 6, noSil: true }),
      P('M 70 -4 C 72 -24 52 -30 34 -28 C 14 -26 6 -18 8 0 C 10 16 24 22 40 20 C 58 18 68 10 70 -4 Z', { fill: C.dress, sw: 6, noSil: true }),
      P('M -8 -8 Q 0 -14 8 -8', { sw: 6, detail: true }),
      P('M -58 -10 L -42 -18 M 20 -12 L 36 -20', { stroke: C.white, sw: 5, detail: true }));
    if (outfit.hair === 'cap') {
      const cap = 'M -58 6 L -46 -36 Q 0 -54 46 -36 L 58 6 Q 0 -10 -58 6 Z';
      return G('translate(-4,-146) rotate(-7)',
        P(cap, { fill: C.white }),
        clipped(cap, P('M -64 10 Q 0 -8 64 10 L 60 -8 Q 0 -26 -60 -8 Z', { fill: C.band, stroke: 'none', detail: true })),
        P('M 0 -45 L 0 -18', { sw: 3.5, detail: true }),
        P(cap, { fill: 'none' }));
    }
    return '';
  };

  /**
   * head({eyes, mouth, brows, puff, bowFlutter})
   * eyes: 'wink' | 'open' | 'wide' | 'star' | 'sleep' | 'pout' | 'happy'
   */
  const head = (o: O = {}) => {
    const { eyes = 'open', mouth = 'smug', puff = 0, bowFlutter = 0, sweat = false } = o;
    const EY = 40, EX = 61;
    const eyeL = () => {
      if (eyes === 'sleep') return eyeArc(-EX, EY, -1, 'sleep');
      if (eyes === 'happy') return eyeArc(-EX, EY, -1, 'happy');
      if (eyes === 'pout') return eyeLid(-EX, EY, -1, 9);
      return eyeOpen(-EX, EY, -1, { wide: eyes === 'wide', star: eyes === 'star' });
    };
    const eyeR = () => {
      if (eyes === 'sleep') return eyeArc(EX, EY, 1, 'sleep');
      if (eyes === 'wink' || eyes === 'happy') return eyeArc(EX, EY, 1, 'happy');
      if (eyes === 'pout') return eyeLid(EX, EY, 1, 9);
      return eyeOpen(EX, EY, 1, { wide: eyes === 'wide', star: eyes === 'star' });
    };
    return [
      // back of the hair
      P('M -141 18 C -156 -84 -100 -160 0 -160 C 100 -160 156 -84 141 18 C 138 58 124 82 106 94 L -106 94 C -124 82 -138 58 -141 18 Z', { fill: C.hairSh }),
      // face
      P(facePath(puff), { fill: C.skin }),
      clipped(facePath(puff),
        // cel shadow under the fringe
        P('M -140 -160 L 140 -160 L 140 0 C 100 22 60 14 44 -22 C 30 16 4 36 -8 38 C -10 14 -20 -8 -32 -24 C -44 6 -70 22 -140 6 Z', { fill: C.skinSh, stroke: 'none', detail: true, op: 0.55 })),
      blush(-88, 74, puff > 0), blush(88, 74, puff > 0),
      eyeL(), eyeR(),
      mouths[mouth](mouth === 'open' ? (o.mouthScale || 1) : undefined),
      // side locks
      P('M -139 -34 C -150 24 -142 74 -117 104 C -112 72 -103 30 -100 -24 Z', { fill: C.hair }),
      P('M 139 -34 C 150 24 142 74 117 104 C 112 72 103 30 100 -24 Z', { fill: C.hair }),
      // fringe + cap
      P(HAIRCAP, { fill: C.hair }),
      clipped(HAIRCAP,
        P(HAIRSHINE, { fill: C.hairHi, stroke: 'none', detail: true }),
        // ribbon band across the crown
        tube(BAND, 15, C.band),
        outfit.hair === 'check'
          // a chequered ribbon: dark blocks along the band
          ? P(BAND, { stroke: C.ink, sw: 15, detail: true, cap: 'butt', extra: 'stroke-dasharray="13 13"' })
          : P('M -100 -118 C -60 -136 -20 -139 10 -138', { stroke: C.bandHi, sw: 4, detail: true })),
      P(HAIRCAP, { fill: 'none' }),
      hairExtra(),
      bao(-98, -147, -16), bao(98, -147, 16),
      bow(132, -78, 28, 0.86, bowFlutter),
      sweat ? P('M 150 -6 C 140 12 142 26 152 26 C 162 26 164 12 150 -6 Z', { fill: C.sky, sw: 5 }) : '',
    ].join('');
  };

  // ---------------------------------------------------------------- body bits
  const BOOT = 'M -19 -24 L 18 -24 L 20 4 C 36 6 54 14 54 30 L 54 37 L -24 37 L -22 4 Z';
  // skate: origin at the ankle, toe toward +x. flip with scale(-1,1).
  const skate = (x: number, y: number, dir = 1, rot = 0) => G(`translate(${x},${y}) rotate(${rot}) scale(${dir},1)`,
    E(-8, 50, 13, 13, { fill: C.wheel, sw: 6 }), E(36, 50, 13, 13, { fill: C.wheel, sw: 6 }),
    E(-8, 50, 3.5, 3.5, { fill: C.ink, stroke: 'none', detail: true }), E(36, 50, 3.5, 3.5, { fill: C.ink, stroke: 'none', detail: true }),
    E(57, 37, 6, 6, { fill: C.stopper, sw: 5 }),
    P(BOOT, { fill: C.skate }),
    clipped(BOOT,
      P('M 30 0 C 34 14 34 26 30 40 L 60 40 L 60 0 Z', { fill: C.skateTrim, stroke: 'none', detail: true }),
      P('M -30 -30 L 30 -30 L 30 -12 L -30 -12 Z', { fill: C.skateTrim, stroke: 'none', detail: true }),
      P('M -30 27 L 60 27 L 60 40 L -30 40 Z', { fill: C.ink, stroke: 'none', detail: true })),
    P('M -21 -12 L 19 -12', { sw: 4, detail: true }),
    P('M 30 8 C 33 16 33 22 31 28', { sw: 4, detail: true }),
    P('M 8 -2 L 20 2 M 8 8 L 22 11', { sw: 4, stroke: C.skateTrim === C.skate ? C.white : C.skateTrim, detail: true }),
    P(BOOT, { fill: 'none' }));

  const leg = (hx: number, hy: number, ax: number, ay: number, kx?: number, ky?: number) => {
    // thigh (skin) then long sock
    const mx = kx ?? (hx + ax) / 2, my = ky ?? (hy + ay) / 2;
    return tube(`M ${hx} ${hy} L ${mx} ${my} L ${ax} ${ay}`, 25, C.skin) +
      tube(`M ${f(mx + (hx - mx) * 0.1)} ${f(my + (hy - my) * 0.1)} L ${mx} ${my} L ${ax} ${ay}`, 25, C.sock);
  };
  const arm = (pts: number[][], o: O = {}) => {
    // pts: [shoulder, elbow, hand]; sleeve covers the shoulder
    const [s, e, h] = pts;
    const d = o.curve ? `M ${s[0]} ${s[1]} Q ${e[0]} ${e[1]} ${h[0]} ${h[1]}` : `M ${s[0]} ${s[1]} L ${e[0]} ${e[1]} L ${h[0]} ${h[1]}`;
    return tube(d, 19, C.skin) + (o.noHand ? '' : E(h[0], h[1], 14, 14, { fill: C.hand }));
  };
  const sleeve = (x: number, y: number, rot = 0) => G(`translate(${x},${y}) rotate(${rot})${outfit.id === 'pastel' ? ' scale(1.16)' : ''}`,
    E(0, 0, 23, 20, { fill: C.sleeve }),
    clipped('M -23 0 A 23 20 0 0 0 23 0 A 23 20 0 0 0 -23 0 Z',
      P('M -30 9 Q 0 20 30 9 L 30 30 L -30 30 Z', { fill: C.cuff, stroke: 'none', detail: true })),
    P('M -20 9 Q 0 17 20 9', { sw: 4, detail: true }),
    E(0, 0, 23, 20, { fill: 'none' }));

  // Small wings on her back, for the magical outfit. Drawn before everything else on the body.
  const back = (): string => {
    if (!outfit.wings) return '';
    const wing = 'M -28 34 C -58 -14 -112 -30 -138 -6 C -122 -2 -116 8 -116 18 C -104 14 -96 22 -96 34 C -84 30 -74 38 -74 50 C -58 50 -42 46 -28 44 Z';
    const one = (dir: number) => G(`scale(${dir},1)`,
      P(wing, { fill: C.white }),
      P('M -50 30 C -70 6 -98 -4 -120 -2 M -52 40 C -68 28 -84 24 -98 26', { stroke: C.whiteSh, sw: 4, detail: true }));
    return one(1) + one(-1);
  };

  // The dress, origin at the base of the neck. flare widens the skirt. The outfit decides the
  // pattern on the cloth, whether there is an apron, and what sits at the collar.
  const dress = (o: O = {}) => {
    const { flare = 0, sway = 0 } = o;
    const hw = 80 + flare, hy = 138 - flare * 0.25;
    const skirt = `M -35 62 C -52 84 ${-hw + 8 + sway} 110 ${-hw + sway} ${hy} Q ${-hw * 0.5 + sway} ${hy + 14} ${sway} ${hy + 11} Q ${hw * 0.5 + sway} ${hy + 14} ${hw + sway} ${hy} C ${hw - 8 + sway} 110 52 84 35 62 Z`;
    const apron = `M -33 68 C -42 92 ${-50 - flare * 0.5 + sway * 0.7} 108 ${-53 - flare * 0.55 + sway * 0.8} ${hy - 13} Q ${sway * 0.8} ${hy + 3} ${53 + flare * 0.55 + sway * 0.8} ${hy - 13} C ${50 + flare * 0.5 + sway * 0.7} 108 42 92 33 68 Z`;
    const bodice = 'M -41 8 C -46 30 -40 50 -35 66 L 35 66 C 40 50 46 30 41 8 C 22 -2 -22 -2 -41 8 Z';
    const hem = (dy: number) => `M ${-hw + sway - 4} ${hy - 9 + dy} Q ${sway} ${hy + 6 + dy} ${hw + sway + 4} ${hy - 9 + dy}`;

    // a scalloped petticoat that shows under the hem
    let frill = '';
    if (outfit.skirt === 'frill') {
      const n = 6, w = hw + 8;
      let d = `M ${f(-w + sway)} ${f(hy - 14)}`;
      for (let i = 0; i < n; i++) {
        const t0 = i / n, t1 = (i + 1) / n;
        const px = (t: number) => -w + sway + 2 * w * t, py = (t: number) => hy + 2 + 13 * (1 - (2 * t - 1) ** 2);
        d += ` L ${f(px(t0))} ${f(py(t0))} Q ${f(px((t0 + t1) / 2))} ${f(py((t0 + t1) / 2) + 26)} ${f(px(t1))} ${f(py(t1))}`;
      }
      d += ` L ${f(w + sway)} ${f(hy - 14)} Z`;
      frill = P(d, { fill: C.apron, sw: 6 });
    }

    // what is painted on the cloth of the skirt
    let cloth: string[] = [];
    if (outfit.skirt === 'dots') {
      const spots: number[][] = [[-52, 96], [-18, 84], [20, 98], [52, 88], [-70, 124], [-36, 118], [0, 122], [36, 126], [70, 118], [-58, 148], [-20, 146], [22, 148], [60, 146]];
      cloth = spots.map(([x, y]) => E(x * (hw / 80) + sway * ((y - 62) / 76), y, 6.5, 6.5, { fill: C.pattern, stroke: 'none', detail: true }));
    } else if (outfit.skirt === 'stripes') {
      for (let i = -5; i <= 5; i++) {
        const t = i / 5.5;
        cloth.push(P(`M ${f(t * 36)} 60 L ${f(t * (hw + 4) + sway)} ${f(hy + 18)}`, { stroke: C.pattern, sw: 5, detail: true }));
      }
    } else if (outfit.skirt === 'racing') {
      cloth = [
        // side panels
        P(`M -36 60 C -56 86 ${-hw + sway} 112 ${-hw - 8 + sway} ${hy + 20} L ${-hw * 0.52 + sway} ${hy + 20} C ${-hw * 0.5} 110 -30 84 -22 60 Z`, { fill: C.trim, stroke: 'none', detail: true }),
        P(`M 36 60 C 56 86 ${hw + sway} 112 ${hw + 8 + sway} ${hy + 20} L ${hw * 0.52 + sway} ${hy + 20} C ${hw * 0.5} 110 30 84 22 60 Z`, { fill: C.trim, stroke: 'none', detail: true }),
        // chequered hem: two rows of blocks, offset
        P(hem(3), { stroke: C.white, sw: 30, detail: true, cap: 'butt' }),
        P(hem(-4.5), { stroke: C.ink, sw: 15, detail: true, cap: 'butt', extra: 'stroke-dasharray="15 15"' }),
        P(hem(10.5), { stroke: C.ink, sw: 15, detail: true, cap: 'butt', extra: 'stroke-dasharray="15 15" stroke-dashoffset="15"' }),
        P(hem(-13.5), { stroke: C.trim2, sw: 4, detail: true }),
      ];
    }

    const collar = (w: number, drop: number) => [
      P(`M 0 12 L ${-w} 2 Q ${-w - 6} ${drop - 7} -13 ${drop} Z`, { fill: C.collar, sw: 6 }),
      P(`M 0 12 L ${w} 2 Q ${w + 6} ${drop - 7} 13 ${drop} Z`, { fill: C.collar, sw: 6 }),
    ].join('');
    let top: string;
    if (outfit.top === 'ribbon') top = [
      collar(27, 27),
      // a big ribbon with a star at the knot
      P('M 0 20 C -10 2 -40 -2 -44 16 C -46 32 -34 44 -18 38 C -10 34 -4 28 0 20 Z', { fill: C.tie, sw: 6 }),
      P('M 0 20 C 10 2 40 -2 44 16 C 46 32 34 44 18 38 C 10 34 4 28 0 20 Z', { fill: C.tie, sw: 6 }),
      P('M -5 26 L -16 56 L -2 50 L 0 30 Z', { fill: C.tie, sw: 5 }), P('M 5 26 L 16 56 L 2 50 L 0 30 Z', { fill: C.tie, sw: 5 }),
      star(0, 21, 13, { fill: C.gem, sw: 5 }),
    ].join('');
    else if (outfit.top === 'zip') top = [
      P('M 0 20 L 0 62', { stroke: C.trim2, sw: 5, detail: true }),
      collar(27, 27),
      E(0, 18, 5.5, 7.5, { fill: C.gem, sw: 4.5 }),
    ].join('');
    else if (outfit.top === 'sailor') top = [
      // wide sailor collar with a line near its edge, and a knotted scarf
      P('M 0 26 L -34 0 Q -46 26 -22 46 Z', { fill: C.collar, sw: 6 }),
      P('M 0 26 L 34 0 Q 46 26 22 46 Z', { fill: C.collar, sw: 6 }),
      P('M -33 14 Q -34 28 -20 38 M 33 14 Q 34 28 20 38', { stroke: C.tie, sw: 4, detail: true }),
      P('M 0 30 L -13 58 L 0 52 L 13 58 Z', { fill: C.tie, sw: 5 }),
      E(0, 30, 8, 7, { fill: C.tie, sw: 5 }),
    ].join('');
    else if (outfit.top === 'bowtie') top = [
      collar(27, 27),
      P('M 0 17 L -19 6 L -19 28 Z', { fill: C.tie, sw: 5 }), P('M 0 17 L 19 6 L 19 28 Z', { fill: C.tie, sw: 5 }),
      E(0, 17, 5.5, 6, { fill: C.tie, sw: 4.5 }),
    ].join('');
    else top = collar(27, 27) + E(0, 15, 6.5, 6.5, { fill: C.gem, sw: 4.5 });

    return [
      P('M -13 -20 L 13 -20 L 13 12 L -13 12 Z', { fill: C.skinSh }),
      frill,
      P(skirt, { fill: C.dress }),
      clipped(skirt,
        P(`M ${hw + sway} ${hy} L ${hw * 0.55 + sway} ${hy + 20} L 20 60 L 60 60 Z`, { fill: C.dressSh, stroke: 'none', detail: true }),
        cloth,
        outfit.skirt === 'racing' ? '' : P(hem(0), { stroke: C.hem, sw: 5, detail: true })),
      P(skirt, { fill: 'none' }),
      P(bodice, { fill: C.dress }),
      outfit.skirt === 'stripes' ? clipped(bodice, [-26, -13, 0, 13, 26].map((x) => P(`M ${x} -4 L ${x * 1.1} 70`, { stroke: C.pattern, sw: 5, detail: true }))) : '',
      outfit.skirt === 'dots' ? clipped(bodice, [[-24, 44], [22, 50], [-2, 54]].map(([x, y]) => E(x, y, 6, 6, { fill: C.pattern, stroke: 'none', detail: true }))) : '',
      outfit.skirt === 'racing' ? clipped(bodice,
        P('M -50 0 L -27 0 L -22 70 L -50 70 Z', { fill: C.trim, stroke: 'none', detail: true }),
        P('M 50 0 L 27 0 L 22 70 L 50 70 Z', { fill: C.trim, stroke: 'none', detail: true })) : '',
      outfit.skirt === 'stripes' || outfit.skirt === 'dots' || outfit.skirt === 'racing' ? P(bodice, { fill: 'none' }) : '',
      outfit.apron ? [
        P(apron, { fill: C.apron }),
        clipped(apron, P(`M 30 60 L 70 60 L 80 150 L ${40 + sway} 150 Z`, { fill: C.apronSh, stroke: 'none', detail: true })),
        P(apron, { fill: 'none' }),
        P('M -23 16 Q 0 10 23 16 L 27 64 L -27 64 Z', { fill: C.apron }),
      ].join('') : '',
      P('M -37 60 L 37 60 L 38 73 L -38 73 Z', { fill: C.belt }),
      outfit.apron
        // heart on the apron
        ? P(`M ${sway * 0.5} ${f(113)} c -5 -9 -19 -7 -17 4 c 1 8 10 13 17 19 c 7 -6 16 -11 17 -19 c 2 -11 -12 -13 -17 -4 Z`, { fill: C.heart, sw: 4.5, detail: true })
        : E(0, 66.5, 8, 8, { fill: C.gem, sw: 4.5, detail: true }),
      top,
    ].join('');
  };

  // A chequered flag on a short pole. Origin is where the hand grips it; the cloth flies to +x.
  const flag = (x: number, y: number, rot = 0, dir = 1) => {
    const cloth = 'M 2 -214 C 34 -230 66 -200 118 -216 L 118 -138 C 66 -122 34 -152 2 -136 Z';
    const blocks: string[] = [];
    for (let r = 0; r < 5; r++) for (let c = 0; c < 6; c++) if ((r + c) % 2 === 0) {
      blocks.push(P(`M ${c * 20} ${-236 + r * 20} h 20 v 20 h -20 Z`, { fill: C.ink, stroke: 'none', detail: true }));
    }
    return G(`translate(${x},${y}) rotate(${rot}) scale(${dir},1)`,
      tube('M 0 26 L 0 -216', 6, '#F4F4FF'),
      P(cloth, { fill: C.white }),
      clipped(cloth, blocks),
      P(cloth, { fill: 'none' }),
      E(0, -222, 7, 7, { fill: C.trim2, sw: 5 }));
  };

  // tray with a burger and a soda. origin = centre of the tray top.
  const tray = (x: number, y: number, rot = 0, o: O = {}) => G(`translate(${x},${y}) rotate(${rot})`,
    P('M -62 0 L -62 11 A 62 15 0 0 0 62 11 L 62 0 Z', { fill: C.lemonSh }),
    E(0, 0, 62, 15, { fill: C.lemon }),
    E(-6, -1, 44, 8, { fill: '#FFF3A8', stroke: 'none', detail: true }),
    o.empty ? '' : [
      // soda
      G('translate(-28,-6)',
        P('M 6 -54 L 16 -84 L 26 -82', { sw: 12 }), P('M 6 -54 L 16 -84 L 26 -82', { stroke: C.sky, sw: 5, detail: true }),
        P('M -17 -48 L 17 -48 L 12 0 Q 0 4 -12 0 Z', { fill: C.white, sw: 6 }),
        clipped('M -17 -48 L 17 -48 L 12 0 Q 0 4 -12 0 Z', P('M -20 -30 L 20 -30 L 20 -16 L -20 -16 Z', { fill: C.pink, stroke: 'none', detail: true })),
        P('M -20 -50 Q 0 -57 20 -50 L 20 -45 Q 0 -40 -20 -45 Z', { fill: C.white, sw: 5 })),
      // burger
      G('translate(24,-8)',
        P('M -27 -4 Q -27 6 -19 6 L 19 6 Q 27 6 27 -4 Z', { fill: C.bun, sw: 6 }),
        P('M -30 -15 L 30 -15 L 30 -4 L -30 -4 Z', { fill: C.patty, sw: 6 }),
        P('M -31 -19 L 31 -19 L 22 -10 L 14 -17 L 4 -8 L -6 -17 L -16 -10 L -24 -17 Z', { fill: C.lemon, sw: 5 }),
        P('M -29 -19 C -29 -46 29 -46 29 -19 Z', { fill: C.bun, sw: 6 }),
        P('M -10 -35 l 4 -3 M 4 -38 l 5 1 M 13 -29 l 4 -2 M -18 -27 l 3 -3', { stroke: C.bao, sw: 3.5, detail: true })),
    ]);

  return { C, P, E, G, tube, clipped, star, starD, head, bao, bow, skate, leg, arm, sleeve, dress, tray, flag, back, blush, sil, outfit };
}
type Kit = ReturnType<typeof kit>

const SH = (k: Kit, x: number, y: number, rx: number) => k.E(x, y, rx, 11, { fill: k.C.ink, stroke: 'none', noSil: true, op: 0.16 });

const poses: Record<KaraPose, (k: Kit) => string> = {
  // hand on hip, wink, tray held out
  idle(k: Kit) {
    const { C, G, E, head, skate, leg, arm, sleeve, dress, tray, flag, back, star, outfit } = k;
    return [
      G('translate(300,360) rotate(2) scale(1.1)',
        back(),
        leg(-22, 126, -32, 190), leg(22, 126, 40, 186),
        skate(-32, 190, -1, 0), skate(40, 186, 1, -20),
        arm([[-48, 26], [-100, 70], [-146, 34]], { noHand: true }),
        dress({ sway: 3 }),
        sleeve(-50, 24, 18),
        arm([[52, 28], [102, 60], [56, 90]]),
        sleeve(50, 24, -18),
      ),
      outfit.prop === 'flag' ? flag(146, 400, -30) : '',
      G('translate(298,244) rotate(-5)', head({ eyes: 'wink', mouth: 'smug' })),
      outfit.prop === 'flag' ? '' : G('translate(140,384) rotate(-4) scale(1.12)', tray(0, 0, 0)),
      E(146, 404, 15, 13, { fill: C.hand }),
      star(462, 318, 17, { rot: -80 }),
      star(486, 290, 9, { rot: -100, sw: 5 }),
    ].join('');
  },

  // arms up, wide eyes, mid-twirl on one skate
  spin(k: Kit) {
    const { C, G, P, head, skate, leg, arm, sleeve, dress, back, star } = k;
    const ml = (d: string) => P(d, { sw: 7 });
    return [
      G('translate(300,360) rotate(-8) scale(1.1)',
        back(),
        leg(22, 124, 112, 118, 70, 150),
        skate(112, 118, 1, -74),
        leg(-14, 126, -12, 190),
        skate(-12, 190, -1, 6),
        dress({ flare: 24, sway: -8 }),
        arm([[-50, 26], [-122, 26], [-172, -52]], { curve: true }),
        arm([[50, 26], [122, 26], [172, -52]], { curve: true }),
        sleeve(-52, 22, 50), sleeve(52, 22, -50),
      ),
      G('translate(296,246) rotate(6)', head({ eyes: 'wide', mouth: 'open', bowFlutter: 10, mouthScale: 0.9 })),
      // twirl lines (manga motion arcs)
      ml('M 128 470 C 108 500 112 540 134 566'), ml('M 96 500 C 88 520 90 540 100 556'),
      ml('M 500 498 C 522 528 516 566 492 590'), ml('M 532 528 C 540 546 538 562 530 576'),
      ml('M 214 632 C 262 648 330 648 372 634'),
      star(86, 236, 16, { rot: -70 }), star(528, 400, 12, { rot: -100, sw: 5 }), star(506, 146, 10, { rot: -85, sw: 5, fill: C.white }),
    ].join('');
  },

  // jumping, star eyes, order ticket in the air
  cheer(k: Kit) {
    const { C, G, P, E, head, skate, leg, arm, sleeve, dress, flag, back, star, outfit } = k;
    return [
      SH(k, 300, 668, 80),
      P('M 236 632 l 0 18 M 364 632 l 0 18 M 300 626 l 0 26', { sw: 7 }),
      G('translate(300,350) scale(1.1)',
        back(),
        leg(-20, 124, -74, 168, -40, 160), leg(20, 124, 74, 168, 40, 160),
        skate(-74, 168, -1, -32), skate(74, 168, 1, 32),
        dress({ flare: 14 }),
        arm([[-50, 24], [-112, 0], [-160, -70]], { curve: true }),
        arm([[50, 24], [112, 0], [160, -70]], { curve: true, noHand: true }),
        sleeve(-52, 20, 60), sleeve(52, 20, -60),
      ),
      outfit.prop === 'flag' ? flag(478, 274, 24, -1) : G('translate(482,254) rotate(18)',
        P('M -24 -34 L 24 -34 L 24 30 L 16 36 L 8 30 L 0 36 L -8 30 L -16 36 L -24 30 Z', { fill: C.white, sw: 6 }),
        P('M -13 -20 L 13 -20 M -13 -8 L 13 -8 M -13 4 L 4 4', { sw: 4, detail: true }),
        P('M 9 16 c -3 -5 -10 -4 -9 2 c 1 4 5 7 9 10 c 4 -3 8 -6 9 -10 c 1 -6 -6 -7 -9 -2 Z', { fill: C.pink, stroke: 'none', detail: true })),
      E(476, 276, 15, 15, { fill: C.hand }),
      G('translate(300,236) rotate(-3)', head({ eyes: 'star', mouth: 'open', bowFlutter: 6, mouthScale: 1.08 })),
      star(84, 214, 20, { rot: -75 }), star(112, 318, 10, { rot: -95, sw: 5, fill: C.white }),
      star(538, 330, 13, { rot: -85, sw: 5 }), star(70, 420, 11, { rot: -100, sw: 5, fill: C.pink }),
    ].join('');
  },

  // veto: cheeks puffed, arms crossed, looking away
  pout(k: Kit) {
    const { C, G, P, E, head, skate, leg, arm, sleeve, dress, back } = k;
    return [
      G('translate(300,360) scale(1.1)',
        back(),
        leg(-22, 126, -36, 190), leg(22, 126, 38, 188),
        skate(-36, 190, -1, 0), skate(38, 188, 1, -16),
        dress({}),
        // far arm, tucked under
        arm([[50, 26], [66, 66], [-24, 50]], { noHand: true }),
        sleeve(52, 24, -8),
        // near arm on top, hand resting on the other arm
        arm([[-50, 26], [-66, 66], [30, 46]]),
        sleeve(-52, 24, 8),
      ),
      G('translate(302,246) rotate(5)', head({ eyes: 'pout', mouth: 'pout', puff: 1 })),
      // anger mark
      G('translate(120,150) rotate(-12)',
        P('M -6 -24 Q -6 -6 -24 -6 M 6 -24 Q 6 -6 24 -6 M -6 24 Q -6 6 -24 6 M 6 24 Q 6 6 24 6', { sw: 15 }),
        P('M -6 -24 Q -6 -6 -24 -6 M 6 -24 Q 6 -6 24 -6 M -6 24 Q -6 6 -24 6 M 6 24 Q 6 6 24 6', { stroke: C.red, sw: 7, detail: true })),
      // hmph puff
      G('translate(498,352)',
        P('M -26 8 C -34 -8 -16 -20 -6 -12 C 0 -28 26 -24 24 -6 C 38 -4 36 18 20 18 L -14 18 C -24 18 -30 14 -26 8 Z', { fill: C.white, sw: 6 }),
        E(-50, 16, 7, 6, { fill: C.white, sw: 5 })),
    ].join('');
  },

  // empty wheel / error: sat down, dozing over her empty tray
  sleepy(k: Kit) {
    const { C, G, P, E, head, skate, leg, arm, sleeve, dress, tray, back } = k;
    const Z = (x: number, y: number, s: number, r: number) => G(`translate(${x},${y}) rotate(${r}) scale(${s})`,
      P('M -14 -16 L 14 -16 L -14 16 L 14 16', { sw: 15 }),
      P('M -14 -16 L 14 -16 L -14 16 L 14 16', { stroke: C.white, sw: 6.5, detail: true }));
    return [
      G('translate(300,486) scale(1.1)',
        back(),
        // legs out in a V, skates resting on their heels
        leg(-24, 108, -112, 118), leg(24, 108, 112, 118),
        skate(-112, 118, -1, 82), skate(112, 118, 1, -82),
        dress({ flare: 16 }),
        arm([[-50, 26], [-84, 66], [-70, 98]], { noHand: true }),
        arm([[50, 26], [84, 66], [70, 98]], { noHand: true }),
        sleeve(-52, 26, 10), sleeve(52, 26, -10),
      ),
      // empty tray in her lap, hands on the rim
      G('translate(300,602) scale(1.5,1.2)', tray(0, 0, 0, { empty: true })),
      E(222, 596, 15, 14, { fill: C.hand }), E(378, 596, 15, 14, { fill: C.hand }),
      G('translate(312,404) rotate(10)', head({ eyes: 'sleep', mouth: 'o' })),
      // sleep bubble
      E(382, 494, 29, 29, { fill: '#CDEBFF', sw: 6 }),
      E(372, 483, 8, 6, { fill: C.white, stroke: 'none', detail: true }),
      Z(506, 262, 1.25, -8), Z(548, 196, 0.95, 8), Z(572, 144, 0.7, -6),
    ].join('');
  },
};

/** The whole picture for one pose in one outfit, as SVG text. */
export function karaSvg(pose: KaraPose, outfitId: OutfitId = 'classic'): string {
  const outfit = OUTFITS[outfitId] ?? OUTFITS.classic
  const body = poses[pose](kit(false, outfit))
  const sticker = poses[pose](kit(true, outfit))
  return (
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 600 680" width="200" height="226.67">' +
    `<title>Kara: ${pose}</title><g id="sticker">${sticker}</g><g id="kara">${body}</g></svg>\n`
  )
}

const urls = new Map<string, string>()

/** An address for the picture that an <img> can show. Each one is built once and kept. */
export function karaUrl(pose: KaraPose, outfitId: OutfitId = 'classic'): string {
  const key = `${outfitId}:${pose}`
  let url = urls.get(key)
  if (!url) {
    url = URL.createObjectURL(new Blob([karaSvg(pose, outfitId)], { type: 'image/svg+xml' }))
    urls.set(key, url)
  }
  return url
}
