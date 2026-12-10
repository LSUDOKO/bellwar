import type { Ctx, Env, P } from "./core";
import type { Film } from "./film";
import { smooth } from "./gallery";
import { capsule, cb, ell, inkCel, noodle, paintFills, place, qb, schedule, type Part } from "./rubberHoseKit";

// BELLWAR CAST · meme stickers in one shared rubber-hose rig.
// MEDIUM: modern cartoon sticker. One heavy ink contour that stops where a nearer shape starts,
// flat cel colour, ONE hard shadow cel on the side away from the light, one lifted highlight,
// noodle limbs with no elbow, white four-digit gloves (or red boxing gloves), pie-cut pupils.
// LIGHT: upper left, so every shadow cel sits on the right of its form.
// Every character is an object that IS its torso (a bell, a coin, a money bag, a rocket, a gong,
// a bull's head, an apple in a gladiator helmet), a face on its body, limbs from its sides.
// No background: the canvas stays transparent and the sticker border is added after the render.

const OW = 15, LIMB = 32, FACE_W = 9;
const K = { gold: "#ffc83a", goldShade: "#e08a12", goldHi: "#fff2b0", lip: "#f2a81e", lipShade: "#c8700c", lime: "#6ce736", limeShade: "#3fae1c", white: "#ffffff", whiteShade: "#d9c6f2", mouth: "#4a0a1c", tongue: "#ff6f91", blush: "#ff8fb0", shoe: "#1a0b2e", shoeHi: "#7b4bb0", red: "#ff4d5e", redShade: "#c92a3f", blue: "#2775ca", blueShade: "#1b5799", tan: "#f0c987", tanShade: "#c9944f", bronze: "#e9a83c", bronzeShade: "#b8701b", green: "#7ccc1f", greenShade: "#4f8f0c", snout: "#c4f28a", horn: "#fff1cf", hornShade: "#d9b97a", plume: "#ff4d5e", steel: "#b9b2c9", steelShade: "#7d7591", flame: "#ffb02e", flameHi: "#fff27a", purple: "#8137b9" };

type Fill = { pts: P[]; col: string; rank: number; alpha?: number };
const fill = (pts: P[], col: string, alpha?: number): Fill => ({ pts, col, rank: 1, alpha });
const T = (pts: P[], o: P, s = 1, a = 0) => place(pts, o, a, s, s);
const part = (fills: Fill[], outline: P[][] = fills.length ? [fills[0].pts] : [], details: Part["details"] = [], ow = OW): Part => ({ fills, outline, ow, orank: 1, details });
const line = (pts: P[], w = FACE_W) => ({ pts, w, rank: 1 });

// ---------------------------------------------------------------- shared parts
const GLOVE: P[][] = [smooth([[-17, -10], [-21, -28], [-15, -45], [0, -49], [15, -45], [20, -28], [17, -10]], true, 5), capsule([-12, -38], [-17, -72], 7.6), capsule([1, -40], [2, -81], 7.9), capsule([13, -38], [19, -69], 7.3), capsule([-15, -22], [-37, -40], 7.6), smooth([[-20, 4], [0, 7], [20, 4], [17, -13], [0, -10], [-17, -13]], true, 5)];
const FIST: P[][] = [smooth([[-30, -10], [-34, -40], [-20, -62], [10, -66], [32, -52], [34, -22], [24, -6], [0, -2]], true, 6), capsule([-26, -40], [6, -46], 9), smooth([[-22, 6], [0, 10], [22, 6], [19, -10], [0, -6], [-19, -10]], true, 5)];
const BOX: P[][] = [smooth([[-40, -8], [-48, -50], [-30, -86], [8, -96], [42, -78], [50, -40], [38, -8], [0, 0]], true, 6), smooth([[-44, -34], [-64, -44], [-66, -20], [-46, -10]], true, 4), smooth([[-30, 8], [0, 14], [30, 8], [28, -12], [0, -6], [-28, -12]], true, 4)];
const SHOE: P[] = smooth([[-18, -10], [-4, -15], [20, -14], [42, -20], [62, -10], [66, 7], [52, 21], [0, 22], [-22, 18], [-27, 4]], true, 6);

type Hand = { at: P; ang: number; kind: "glove" | "fist" | "box"; mir: boolean };
const hand = (h: Hand, s = 1.7): Part[] => {
  if (h.kind === "box") {
    const sh = BOX.map((p) => place(p, h.at, h.ang, s, s, h.mir));
    return [part([fill(sh[0], K.red), fill(place(ell(12, -46, 24, 30, 0, 18), h.at, h.ang, s, s, h.mir), K.redShade), fill(place(ell(-14, -70, 12, 7, -0.5, 12), h.at, h.ang, s, s, h.mir), "#ffd0d6")], [sh[0]]), part([fill(sh[1], K.red)], [sh[1]]), part([fill(sh[2], K.white)], [sh[2]])];
  }
  const shapes = (h.kind === "fist" ? FIST : GLOVE).map((p) => place(p, h.at, h.ang, s, s, h.mir));
  const det = h.kind === "fist" ? [line(place([[-18, -28], [14, -34]], h.at, h.ang, s, s, h.mir), 6), line(place([[-14, -44], [12, -50]], h.at, h.ang, s, s, h.mir), 6)] : [[[-7, -17], [-6, -33]], [[1, -17], [1, -35]], [[9, -17], [9, -32]]].map((p) => line(place(p as P[], h.at, h.ang, s, s, h.mir), 6));
  return [{ fills: shapes.map((p) => fill(p, K.white)), outline: shapes, ow: 10, orank: 2, details: det }];
};
const arm = (sh: P, h: Hand, bend: number): Part => ({ fills: [], outline: [], ow: 0, orank: 2, details: [{ pts: noodle(sh, [h.at[0] + (h.mir ? 6 : -6), h.at[1] + 22], bend), w: LIMB, rank: 2 }] });
const legs = (hipL: P, hipR: P, fL: P, fR: P, col = K.shoe): Part[] => [
  { fills: [], outline: [], ow: 0, orank: 2, details: [{ pts: noodle(hipL, fL, -24), w: LIMB + 2, rank: 2 }, { pts: noodle(hipR, fR, 24), w: LIMB + 2, rank: 2 }] },
  ...[[fL, true], [fR, false]].map(([f, mir]) => { const s = place(SHOE, f as P, 0, 2.2, 2.2, mir as boolean); return part([fill(s, col), fill(place(ell(30, -6, 14, 6, -0.3, 14), f as P, 0, 2.2, 2.2, mir as boolean), K.shoeHi)], [s]); }),
];

// a face, eyes centred on c, scaled by s
type Mood = { shades?: boolean; angry?: boolean; mouth?: "grin" | "smirk" | "none" };
const face = (c: P, s: number, m: Mood = {}): Part[] => {
  const F = (pts: P[]) => T(pts, c, s), out: Part[] = [];
  if (m.shades) {
    const lens = smooth([[-138, -36], [-18, -36], [-24, 12], [-58, 42], [-110, 38], [-138, 8]], true, 5), lensR = lens.map(([x, y]) => [-x, y] as P);
    out.push(part([fill(F(lens), "#140a24"), fill(F(lensR), "#140a24"), fill(F(smooth([[-112, -22], [-80, -22], [-104, 10], [-120, 4]], true, 3)), "#8b6bd6"), fill(F(smooth([[30, -22], [62, -22], [38, 10], [24, 4]], true, 3)), "#8b6bd6")], [F(lens), F(lensR)], [line(F([[-24, -26], [24, -26]]), 12 * s), line(F([[-138, -30], [-176, -44]]), 10 * s), line(F([[138, -30], [176, -44]]), 10 * s)], 10));
  } else {
    const eye = (x: number) => ell(x, 0, 46, 62, 0, 30);
    const pupil = (x: number): P[] => { const cx = x + 12, cy = 12, p: P[] = [[cx, cy]]; for (let i = 0; i <= 24; i++) { const a = -1.9 + (i / 24) * (Math.PI * 2 - 0.9); p.push([cx + Math.cos(a) * 21, cy + Math.sin(a) * 30]); } return p; };
    const brows = m.angry ? [qb([-122, -100], [-76, -92], [-26, -60]), qb([26, -60], [76, -92], [122, -100])] : [qb([-118, -80], [-76, -92], [-26, -60]), qb([26, -60], [76, -94], [118, -82])];
    out.push(part([fill(F(eye(-62)), K.white), fill(F(eye(62)), K.white), fill(F(pupil(-62)), "#000"), fill(F(pupil(62)), "#000")], [F(eye(-62)), F(eye(62))], brows.map((b) => line(F(b), 20 * s)), 10));
  }
  out.push({ fills: [fill(F(ell(-122, 76, 30, 18)), K.blush, 0.7), fill(F(ell(122, 76, 30, 18)), K.blush, 0.55)], outline: [], ow: 0, orank: 1, details: [], knock: false });
  if ((m.mouth ?? "grin") === "grin") {
    const mouth: P[] = [...cb([-104, 86], [-40, 106], [40, 106], [104, 82], 12), ...cb([104, 82], [96, 186], [-90, 190], [-104, 86], 16).slice(1)];
    const teeth: P[] = [...cb([-96, 92], [-40, 108], [40, 108], [96, 88], 10), ...cb([80, 110], [36, 128], [-36, 128], [-82, 114], 10)];
    const tongue: P[] = [...cb([-50, 164], [-30, 132], [36, 130], [56, 162], 10), ...cb([56, 162], [30, 182], [-26, 182], [-50, 164], 8).slice(1)];
    out.push(part([fill(F(mouth), K.mouth), fill(F(tongue), K.tongue), fill(F(teeth), K.white)], [F(mouth)], [line(F(qb([-116, 76], [-122, 92], [-110, 104])), 9 * s), line(F(qb([116, 72], [122, 88], [110, 100])), 9 * s)], 10));
  } else if (m.mouth === "smirk") {
    out.push(part([], [], [line(F(qb([-70, 100], [10, 140], [86, 88])), 14 * s), line(F(qb([86, 88], [98, 82], [100, 70])), 10 * s)]));
  }
  return out;
};

// ---------------------------------------------------------------- the cast
type Char = () => Part[];

const bellringer: Char = () => {
  const O: P = [540, 790], B = (p: P[]) => T(p, O);
  const BODY = smooth([[0, -470], [98, -458], [158, -410], [180, -330], [184, -238], [204, -156], [242, -104], [262, -72], [200, -62], [0, -58], [-200, -62], [-262, -72], [-242, -104], [-204, -156], [-184, -238], [-180, -330], [-158, -410], [-98, -458]], true, 6);
  const SHADE = smooth([[98, -458], [158, -410], [180, -330], [184, -238], [204, -156], [242, -104], [262, -72], [200, -62], [150, -80], [134, -160], [126, -250], [120, -340], [86, -420]], true, 5);
  const LIP = smooth([[-282, -84], [0, -100], [282, -84], [290, -48], [0, -30], [-290, -48]], true, 6);
  const BAND = smooth([[-170, -398], [0, -432], [170, -398], [180, -352], [0, -386], [-180, -352]], true, 6);
  const TAIL1 = smooth([[172, -392], [236, -428], [292, -414], [250, -380], [180, -360]], true, 5), TAIL2 = smooth([[176, -372], [240, -352], [282, -308], [232, -318], [178, -350]], true, 5);
  const hL: Hand = { at: [205, 250], ang: -0.35, kind: "fist", mir: true }, hR: Hand = { at: [905, 420], ang: 0.4, kind: "glove", mir: false };
  return [
    ...legs(B([[-80, -40]])[0], B([[80, -40]])[0], [410, 960], [680, 960]),
    part([fill(B(ell(0, -6, 46, 44)), K.lip), fill(B(ell(14, 4, 26, 30, 0, 20)), K.lipShade), fill(B(ell(-16, -16, 10, 8, -0.5, 12)), K.goldHi)]),
    part([fill(B(ell(0, -494, 48, 36)), K.gold), fill(B(ell(18, -490, 26, 28, 0, 18)), K.goldShade), fill(B(ell(-18, -506, 12, 7, -0.4, 12)), K.goldHi)]),
    part([fill(B(BODY), K.gold), fill(B(SHADE), K.goldShade), fill(B(smooth([[-118, -390], [-100, -414], [-88, -368], [-100, -250], [-122, -214], [-134, -300]], true, 5)), K.goldHi)]),
    part([fill(B(LIP), K.lip), fill(B(smooth([[150, -92], [282, -84], [290, -48], [150, -36], [176, -64]], true, 4)), K.lipShade), fill(B(smooth([[-240, -84], [-150, -92], [-160, -80], [-236, -74]], true, 3)), K.goldHi)]),
    part([fill(B(TAIL2), K.limeShade)]), part([fill(B(TAIL1), K.lime)]),
    part([fill(B(BAND), K.lime), fill(B(smooth([[90, -414], [170, -398], [180, -352], [100, -372]], true, 3)), K.limeShade)]),
    ...face(B([[0, -282]])[0], 1, { angry: true }),
    arm(B([[-182, -230]])[0], hL, -50), arm(B([[184, -230]])[0], hR, 40), ...hand(hL), ...hand(hR),
  ];
};

const coin: Char = () => {
  const O: P = [540, 470];
  const C = (p: P[]) => T(p, O), hL: Hand = { at: [190, 250], ang: -0.4, kind: "fist", mir: true }, hR: Hand = { at: [890, 250], ang: 0.4, kind: "fist", mir: false };
  return [
    ...legs(C([[-80, 230]])[0], C([[80, 230]])[0], [420, 975], [670, 975]),
    part([fill(C(ell(26, 8, 250, 256, 0, 48)), K.goldShade)]),
    part([fill(C(ell(0, 0, 250, 256, 0, 48)), K.gold), fill(C(smooth([[150, -200], [236, -80], [240, 60], [180, 190], [90, 244], [160, 120], [190, -10], [180, -130]], true, 5)), K.lip), fill(C(smooth([[-170, -170], [-120, -214], [-150, -150], [-196, -60], [-200, -110]], true, 4)), K.goldHi)], [C(ell(0, 0, 250, 256, 0, 48))], [{ pts: C(ell(0, 0, 204, 210, 0, 44)), w: 8, closed: true, rank: 1, col: "#b8650a" }]),
    ...face(C([[0, -40]])[0], 0.92, { shades: true }),
    arm(C([[-238, 40]])[0], hL, 60), arm(C([[238, 40]])[0], hR, -60), ...hand(hL), ...hand(hR),
  ];
};

const bag: Char = () => {
  const O: P = [540, 640], G = (p: P[]) => T(p, O);
  const BODY = smooth([[-70, -320], [70, -320], [64, -284], [176, -200], [248, -40], [236, 120], [156, 210], [0, 232], [-156, 210], [-236, 120], [-248, -40], [-176, -200], [-64, -284]], true, 6);
  const SHADE = smooth([[64, -284], [176, -200], [248, -40], [236, 120], [156, 210], [60, 228], [150, 150], [190, 20], [170, -130], [90, -250]], true, 5);
  const RUFF = smooth([[-62, -300], [-130, -392], [-50, -370], [0, -420], [50, -370], [130, -392], [62, -300]], true, 5);
  const S: P[][] = [cb([28, -30], [14, -48], [-32, -44], [-28, -14], 10), cb([-28, -14], [-24, 8], [30, 2], [28, 30], 10), cb([28, 30], [24, 52], [-16, 52], [-30, 32], 10)];
  const hL: Hand = { at: [205, 560], ang: -0.2, kind: "glove", mir: true }, hR: Hand = { at: [880, 360], ang: 0.5, kind: "fist", mir: false };
  return [
    ...legs(G([[-90, 200]])[0], G([[90, 200]])[0], [420, 975], [670, 975]),
    part([fill(G(RUFF), K.tan), fill(G(smooth([[20, -372], [50, -370], [130, -392], [62, -300], [30, -310]], true, 3)), K.tanShade)]),
    part([fill(G(BODY), K.tan), fill(G(SHADE), K.tanShade), fill(G(smooth([[-150, -170], [-110, -200], [-160, -100], [-200, -20], [-196, -80]], true, 4)), "#fff0cf")]),
    part([fill(G(smooth([[-84, -326], [84, -326], [92, -290], [-92, -290]], true, 3)), K.lime)]),
    part([fill(G(ell(0, 110, 78, 78, 0, 36)), K.blue), fill(G(ell(14, 120, 52, 56, 0, 24)), K.blueShade, 0.5)], [G(ell(0, 110, 78, 78, 0, 36))], [{ pts: G(ell(0, 110, 60, 60, 0, 32)), w: 6, closed: true, rank: 1, col: K.white }, ...S.map((s) => ({ pts: G(s.map(([x, y]) => [x * 0.8, y * 0.8 + 110] as P)), w: 10, rank: 1, col: K.white })), { pts: G([[0, 64], [0, 156]]), w: 8, rank: 1, col: K.white }]),
    ...face(G([[0, -120]])[0], 0.8, {}),
    arm(G([[-236, -10]])[0], hL, -30), arm(G([[236, -40]])[0], hR, -50), ...hand(hL), ...hand(hR),
  ];
};

const rocket: Char = () => {
  const O: P = [520, 560], A = 0.22, R = (p: P[]) => T(p, O, 1, A);
  const BODY = smooth([[0, -440], [76, -350], [124, -190], [134, 40], [114, 200], [-114, 200], [-134, 40], [-124, -190], [-76, -350]], true, 6);
  const NOSE = smooth([[0, -440], [76, -350], [96, -300], [0, -320], [-96, -300], [-76, -350]], true, 5);
  const FIN = smooth([[-120, 60], [-210, 160], [-220, 260], [-150, 220], [-114, 190]], true, 5), FINR = FIN.map(([x, y]) => [-x, y] as P);
  const FLAME = smooth([[-80, 226], [0, 214], [80, 226], [60, 330], [20, 420], [0, 480], [-20, 420], [-60, 330]], true, 6);
  const FLAME2 = smooth([[-44, 232], [44, 232], [30, 320], [0, 390], [-30, 320]], true, 5);
  const hL: Hand = { at: [190, 420], ang: -0.6, kind: "glove", mir: true }, hR: Hand = { at: [900, 250], ang: 0.5, kind: "fist", mir: false };
  return [
    part([fill(R(FLAME), K.flame), fill(R(FLAME2), K.flameHi)]),
    part([fill(R(smooth([[-70, 196], [70, 196], [60, 236], [-60, 236]], true, 3)), K.steelShade)]),
    part([fill(R(FIN), K.red), fill(R(smooth([[-170, 150], [-210, 160], [-220, 260], [-186, 240]], true, 3)), K.redShade)]), part([fill(R(FINR), K.red), fill(R(smooth([[170, 150], [210, 160], [220, 260], [186, 240]], true, 3)), K.redShade)]),
    part([fill(R(BODY), K.white), fill(R(smooth([[76, -350], [124, -190], [134, 40], [114, 200], [60, 200], [86, 30], [86, -180], [60, -320]], true, 5)), K.whiteShade), fill(R(NOSE), K.red), fill(R(smooth([[-112, 120], [112, 120], [116, 160], [-116, 160]], true, 3)), K.purple)], [R(BODY)], [{ pts: R([[-96, -300], [0, -320], [96, -300]]), w: 8, rank: 1 }]),
    ...face(R([[0, -150]])[0], 0.7, {}),
    arm(R([[-128, -20]])[0], hL, -40), arm(R([[128, -60]])[0], hR, -40), ...hand(hL), ...hand(hR),
  ];
};

const gong: Char = () => {
  const O: P = [520, 470], G = (p: P[]) => T(p, O);
  const hL: Hand = { at: [190, 360], ang: -0.5, kind: "glove", mir: true }, hR: Hand = { at: [860, 300], ang: 0.2, kind: "fist", mir: false };
  const malletTip: P = [960, 120];
  return [
    ...legs(G([[-80, 230]])[0], G([[80, 230]])[0], [400, 975], [650, 975]),
    part([fill(G(ell(24, 10, 256, 256, 0, 48)), K.bronzeShade)]),
    part([fill(G(ell(0, 0, 256, 256, 0, 48)), K.bronze), fill(G(smooth([[150, -200], [240, -80], [244, 60], [180, 190], [90, 246], [160, 120], [194, -10], [180, -130]], true, 5)), K.bronzeShade), fill(G(smooth([[-170, -170], [-120, -214], [-150, -150], [-196, -60], [-200, -110]], true, 4)), K.goldHi)], [G(ell(0, 0, 256, 256, 0, 48))], [1, 2].map((k) => ({ pts: G(ell(0, 0, 256 - k * 34, 256 - k * 34, 0, 44)), w: 6, closed: true, rank: 1, col: "#a5600f" }))),
    ...face(G([[0, -30]])[0], 0.9, { angry: true }),
    part([], [], [{ pts: [hR.at, malletTip], w: 22, rank: 2, col: "#7a4a1c" }]), part([fill(ell(malletTip[0], malletTip[1], 52, 44, 0.4, 28), K.red), fill(ell(malletTip[0] + 14, malletTip[1] + 10, 28, 24, 0.4, 20), K.redShade)]),
    arm(G([[-246, 50]])[0], hL, -40), arm(G([[246, 20]])[0], hR, -40), ...hand(hL), ...hand(hR),
  ];
};

const bull: Char = () => {
  const O: P = [540, 560], B = (p: P[]) => T(p, O);
  const HEAD = smooth([[0, -320], [140, -300], [220, -210], [244, -60], [210, 90], [126, 190], [0, 210], [-126, 190], [-210, 90], [-244, -60], [-220, -210], [-140, -300]], true, 6);
  const HORN = smooth([[-150, -290], [-250, -330], [-320, -430], [-300, -470], [-240, -400], [-130, -350]], true, 5), HORNR = HORN.map(([x, y]) => [-x, y] as P);
  const EAR = ell(-262, -150, 66, 34, -0.35, 24), EARR = EAR.map(([x, y]) => [-x, y] as P);
  const hL: Hand = { at: [170, 300], ang: -0.3, kind: "box", mir: true }, hR: Hand = { at: [910, 300], ang: 0.3, kind: "box", mir: false };
  return [
    ...legs(B([[-90, 190]])[0], B([[90, 190]])[0], [410, 975], [680, 975], "#2a1a0e"),
    part([fill(B(HORN), K.horn), fill(B(smooth([[-250, -330], [-320, -430], [-300, -470], [-270, -410], [-220, -350]], true, 3)), K.hornShade)]),
    part([fill(B(HORNR), K.horn), fill(B(smooth([[250, -330], [320, -430], [300, -470], [290, -400], [240, -340]], true, 3)), K.hornShade)]),
    part([fill(B(EAR), K.green), fill(B(ell(-262, -146, 40, 18, -0.35, 18)), "#ffb3c6")]), part([fill(B(EARR), K.greenShade), fill(B(ell(262, -146, 40, 18, 0.35, 18)), "#e892a8")]),
    part([fill(B(HEAD), K.green), fill(B(smooth([[140, -300], [220, -210], [244, -60], [210, 90], [126, 190], [60, 206], [150, 90], [180, -60], [170, -200]], true, 5)), K.greenShade), fill(B(smooth([[-150, -250], [-110, -280], [-160, -180], [-190, -100], [-190, -170]], true, 4)), "#c8f58a")]),
    ...face(B([[0, -150]])[0], 0.82, { angry: true, mouth: "none" }),
    part([fill(B(ell(0, 80, 160, 100, 0, 40)), K.snout), fill(B(ell(40, 96, 110, 70, 0, 30)), "#a4d96a", 0.6)], [B(ell(0, 80, 160, 100, 0, 40))], [line(B(qb([-70, 140], [0, 170], [70, 140])), 12)]),
    part([fill(B(ell(-56, 62, 22, 30, 0.2, 18)), "#2a1a0e"), fill(B(ell(56, 62, 22, 30, -0.2, 18)), "#2a1a0e")], [B(ell(-56, 62, 22, 30, 0.2, 18)), B(ell(56, 62, 22, 30, -0.2, 18))], [], 8),
    part([], [], [{ pts: B(ell(0, 118, 42, 40, 0, 30)).concat([B(ell(0, 118, 42, 40, 0, 30))[0]]), w: 16, rank: 1, col: K.gold }]),
    arm(B([[-236, 40]])[0], hL, 60), arm(B([[236, 40]])[0], hR, -60), ...hand(hL), ...hand(hR),
  ];
};

const apple: Char = () => {
  const O: P = [540, 600], A = (p: P[]) => T(p, O);
  const BODY = smooth([[0, -250], [120, -300], [230, -230], [260, -60], [210, 130], [110, 240], [0, 220], [-110, 240], [-210, 130], [-260, -60], [-230, -230], [-120, -300]], true, 6);
  const HELM = smooth([[-250, -150], [-230, -290], [-130, -380], [0, -410], [130, -380], [230, -290], [250, -150], [180, -170], [0, -190], [-180, -170]], true, 6);
  const PLUME = smooth([[-40, -400], [-150, -480], [-60, -560], [80, -560], [170, -480], [40, -400]], true, 6);
  const hL: Hand = { at: [170, 560], ang: -0.2, kind: "glove", mir: true }, hR: Hand = { at: [910, 300], ang: 0.4, kind: "fist", mir: false };
  return [
    ...legs(A([[-90, 210]])[0], A([[90, 210]])[0], [410, 975], [680, 975]),
    part([fill(A(PLUME), K.plume), fill(A(smooth([[60, -560], [170, -480], [40, -400], [70, -480]], true, 3)), K.redShade)], [A(PLUME)], [[-60, 40], [-20, 60], [20, 60], [60, 40]].map(([x, d]) => line(A(qb([x, -410], [x * 1.2, -470], [x * 1.1, -510 - d / 4])), 6))),
    part([fill(A(BODY), K.red), fill(A(smooth([[120, -300], [230, -230], [260, -60], [210, 130], [110, 240], [60, 230], [150, 120], [190, -60], [180, -200]], true, 5)), K.redShade), fill(A(smooth([[-180, -120], [-150, -170], [-190, -60], [-200, 20], [-216, -40]], true, 4)), "#ffb3bb")]),
    part([fill(A(HELM), K.gold), fill(A(smooth([[130, -380], [230, -290], [250, -150], [180, -170], [190, -280]], true, 4)), K.goldShade), fill(A(smooth([[-150, -330], [-90, -370], [-180, -250], [-196, -230]], true, 3)), K.goldHi)], [A(HELM)], [line(A([[0, -404], [0, -196]]), 10)]),
    ...face(A([[0, -40]])[0], 0.85, { angry: true, mouth: "smirk" }),
    arm(A([[-250, 0]])[0], hL, -30), arm(A([[250, -20]])[0], hR, -50), ...hand(hL), ...hand(hR),
  ];
};

// ---------------------------------------------------------------- render
const draw = (c: Char) => (ctx: Ctx, _f: number, env: Env) => {
  ctx.setTransform(env.scale, 0, 0, env.scale, 0, 0);
  ctx.clearRect(0, 0, env.W, env.H);
  const ps = c(), sch = schedule(ps);
  const mk = () => { const L = env.canvas(Math.round(env.W * env.scale), Math.round(env.H * env.scale)); L.ctx.setTransform(env.scale, 0, 0, env.scale, 0, 0); return L; };
  const F = mk(), Kc = mk();
  paintFills(F.ctx, ps, sch.fill, 1);
  inkCel(Kc.ctx, ps, sch.ink, 1);
  ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.drawImage(F.canvas as CanvasImageSource, 0, 0);
  ctx.drawImage(Kc.canvas as CanvasImageSource, 0, 0);
  ctx.restore();
};
const film = (id: string, c: Char): Film => ({ meta: { title: id, W: 1080, H: 1080, fps: 30, bpm: 60, durationFrames: 1 }, assets: { images: {} }, shots: [{ id, start: 0, end: 1, draw: draw(c) }] });

export const castBellringer = film("bellringer", bellringer);
export const castCoin = film("coin", coin);
export const castBag = film("bag", bag);
export const castRocket = film("rocket", rocket);
export const castGong = film("gong", gong);
export const castBull = film("bull", bull);
export const castApple = film("apple", apple);
