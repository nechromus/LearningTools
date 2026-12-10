// Steigung in Prozent und Steigungswinkel (Auftrag 83, nur Tobias): Baukasten „steigung“ (Thema steigung).
// Bild wie auf den Bögen W12: waagerechte Strecke unten, Höhe rechts, rechter Winkel rechts unten, α links.
// Steigung in % = Höhe : waagerecht · 100 = tan α · 100. Ist eine Länge auf der Schräge gemessen, braucht man sin.
// Typische Fehler erkennt logic.js (steigungFehler) aus `steig` am Schritt.

const zufall = (rng, a, b) => a + Math.floor(rng() * (b - a + 1));
const wahl = (rng, arr) => arr[Math.floor(rng() * arr.length)];
const glatt = (x) => Math.round(x * 1e9) / 1e9;
const rd = (x, k) => Math.round((x + 1e-12) * 10 ** k) / 10 ** k;
const KG = Math.PI / 180;
const tanG = (g) => Math.tan(g * KG), atanG = (x) => Math.atan(x) / KG, asinG = (x) => Math.asin(x) / KG;
const zt = (x, k = null) => (k != null ? glatt(x).toFixed(k) : String(glatt(x))).replace('.', ',');
const m = (x) => zt(x) + ' m';

// Zahlen des Schulblatts (Hausaufgabe) nicht nehmen: 35 %, 3,4°, 310 m auf 2,4 km, 95 m / 52 m, 38°, 14 % auf 1,5 km, 4,2 km / 1950 m
const SCHULE_P = [35, 14], SCHULE_G = [38, 3.4], SCHULE_L = [2400, 1500, 4200, 52, 310, 95, 1950], SCHULE_H = SCHULE_L;

function neu(parameter, felder) {
  const id = `gen-steigung-${parameter.map(p => String(p).replace('.', ',').replace('-', 'm')).join('_')}`;
  return { id, quelle: 'Baukasten', generator: 'steigung', parameter, bonus: false, fach: 'mathe', thema: 'steigung', typ: 'schritte', kategorie: 'text', hinweise: ['steigung'], ...felder };
}
// Gleiches Ergebnis auf 1 Stelle, auch wenn der Bruch auf 2–4 Stellen gerundet weiterverwendet wird
const robust = (f, x) => [2, 3, 4].every(k => rd(f(rd(x, k)), 1) === rd(f(x), 1));
// Rundung auf 1 Stelle eindeutig (nicht genau auf …,x5)
const eindeutig = (x) => Math.abs(x * 10 - Math.floor(x * 10) - 0.5) > 0.02 && !SCHULE_G.includes(rd(x, 1)) && !SCHULE_P.includes(rd(x, 1));

// Geschichten (etwa jede 4. Aufgabe): ein Satz vorweg
const RAHMEN = {
  strasse: 'Eine Straße führt einen Berg hinauf.',
  wanderweg: 'Ein Wanderweg geht durch die Berge.',
  piste: 'Eine Skipiste geht den Hang hinunter.',
  rampe: 'Vor einer Schule wird eine Rampe gebaut.',
  dach: 'Ein Haus bekommt ein neues Dach.',
  seilbahn: 'Eine Seilbahn fährt auf einen Berg.',
  schanze: 'Eine Skischanze hat einen langen Anlauf.'
};
const DING = { strasse: 'Die Straße', wanderweg: 'Der Weg', piste: 'Die Piste', rampe: 'Die Rampe', dach: 'Das Dach', seilbahn: 'Das Seil', schanze: 'Der Anlauf' };

// Steigung in Prozent aus dem Winkel (Stufe 1)
function w2p(rng, geschichte) {
  let g;
  do g = zufall(rng, 2, 30); while (g === 6 || SCHULE_G.includes(g) || !eindeutig(tanG(g) * 100) || Number.isInteger(rd(tanG(g) * 100, 1)));
  const p = tanG(g) * 100, ort = geschichte ? wahl(rng, ['strasse', 'wanderweg', 'piste']) : null;
  return neu(['w2p', g, ...(ort ? [ort] : [])], {
    form: 'w2p', stufe: 1, teilschritt: 'trigo.steigung@1', ...(ort ? { geschichte: true } : {}),
    frage: `${ort ? RAHMEN[ort] + ' ' + DING[ort] : 'Ein Weg'} hat einen Steigungswinkel von ${g}°. Wie viel Prozent Steigung sind das? Runde auf 1 Stelle nach dem Komma.`,
    bild: { form: 'steigung', winkel: `α = ${g}°`, prozent: '? %', bildwinkel: g },
    schritte: [{ text: 'Steigung = tan α · 100 =', wert: rd(p, 1), stellen: 1, rundenAuf: 3, genau: glatt(p), einheit: '%', teilschritt: 'trigo.steigung@1', steig: { art: 'p', g } }],
    loesungsweg: [`tan ${g} · 100 = → ${zt(p, 3)}…`, `Steigung ≈ ${zt(rd(p, 1))} %`],
    erklaerung: `Tippe tan ${g} =, dann · 100. Runde auf 1 Stelle.`
  });
}
// Winkel aus der Steigung in Prozent (Stufe 1)
const P_LISTE = [4, 5, 6, 7, 8, 9, 10, 12, 15, 16, 18, 20, 22, 24, 25, 28, 30, 40, 45, 50, 60, 75, 80];
function p2w(rng, geschichte) {
  let p;
  do p = wahl(rng, P_LISTE); while (SCHULE_P.includes(p) || !eindeutig(atanG(p / 100)) || Number.isInteger(rd(atanG(p / 100), 1)));
  const g = atanG(p / 100), ort = geschichte ? wahl(rng, ['strasse', 'wanderweg', 'piste']) : null;
  return neu(['p2w', p, ...(ort ? [ort] : [])], {
    form: 'p2w', stufe: 1, teilschritt: 'trigo.steigung@1', ...(ort ? { geschichte: true } : {}),
    frage: `${ort ? RAHMEN[ort] + ' ' : ''}Auf einem Schild steht: ${p} % Steigung. Wie groß ist der Steigungswinkel α? Runde auf 1 Stelle nach dem Komma.`,
    bild: { form: 'steigung', winkel: 'α = ?', prozent: `${p} %`, schild: true },
    schritte: [
      { text: `tan α = ${p} : 100 =`, wert: p / 100, genau: p / 100, stellen: 2, teilschritt: 'trigo.steigung@1', steig: { art: 'r', p } },
      { text: 'α ≈', wert: rd(g, 1), stellen: 1, rundenAuf: 3, genau: glatt(g), einheit: '°', teilschritt: 'trigo.steigung@1', steig: { art: 'w', r: p / 100, p } }
    ],
    loesungsweg: [`tan α = ${p} : 100 = ${zt(p / 100)}`, `2nd tan ${zt(p / 100)} = → ${zt(g, 3)}…`, `α ≈ ${zt(rd(g, 1))}°`],
    erklaerung: `Erst ${p} : 100 = ${zt(p / 100)}. Dann 2nd tan.`
  });
}
// Höhe und waagerechte Strecke gegeben (Stufe 2; Stufe 3 auch mit km)
function hl(rng, geschichte, km) {
  for (let v = 0; v < 500; v++) {
    const L = km ? zufall(rng, 6, 60) * 100 : wahl(rng, [zufall(rng, 4, 60) * 50, zufall(rng, 10, 40) * 10]);
    const H = km ? zufall(rng, 4, 60) * 5 : zufall(rng, 2, 60) * (L >= 500 ? 5 : 1);
    if (SCHULE_L.includes(L) || SCHULE_H.includes(H)) continue;
    const r = H / L, p = r * 100, g = atanG(r);
    if (p < 2 || p > 40 || Math.abs(p - Math.round(p)) < 1e-9 && rng() < 0.6) continue;
    if (Number.isInteger(rd(p, 1)) && Math.abs(p - rd(p, 1)) > 1e-9) continue;   // 6,97 → 7,0: lieber nicht
    if (L < 200 || !eindeutig(p) || !eindeutig(g) || Number.isInteger(rd(g, 1)) || !robust(atanG, r)) continue;
    // Wer den Winkel aus dem gerundeten Prozentwert rechnet, muss dasselbe herausbekommen
    if (rd(atanG(rd(p, 1) / 100), 1) !== rd(g, 1) || rd(atanG(rd(p, 2) / 100), 1) !== rd(g, 1)) continue;
    const ort = geschichte ? wahl(rng, ['strasse', 'wanderweg', 'piste']) : null;
    const Lt = km ? `${zt(L / 1000)} km` : m(L);
    const satz = `${ort ? RAHMEN[ort] + ' ' + DING[ort] : 'Ein Weg'} steigt auf ${Lt} waagerecht um ${m(H)}.`;
    const vor = km ? [{ text: 'waagerecht in m =', wert: L, genau: L, einheit: 'm', teilschritt: 'trigo.steigung@3', steig: { art: 'm', km: L / 1000 } }] : [];
    const ts = km ? 'trigo.steigung@3' : 'trigo.steigung@2';
    return neu([km ? 'km' : 'hl', 'hl', L, H, ...(ort ? [ort] : [])], {
      form: km ? 'km' : 'hl', stufe: km ? 3 : 2, teilschritt: ts, ...(ort ? { geschichte: true } : {}),
      frage: `${satz} Wie viel Prozent Steigung sind das? Wie groß ist der Steigungswinkel α? Runde jeweils auf 1 Stelle nach dem Komma.`,
      bild: { form: 'steigung', waag: Lt, hoch: m(H), winkel: 'α = ?', prozent: '? %' },
      schritte: [...vor,
        { text: 'Steigung = Höhe : waagerecht · 100 =', wert: rd(p, 1), stellen: 1, rundenAuf: 3, genau: glatt(p), einheit: '%', teilschritt: ts, steig: { art: 'p', H, L, ...(km ? { km: true } : {}) } },
        { text: 'α = tan⁻¹(Höhe : waagerecht) ≈', wert: rd(g, 1), stellen: 1, rundenAuf: 3, genau: glatt(g), einheit: '°', teilschritt: ts, steig: { art: 'w', r, H, L, p: rd(p, 1), ...(km ? { km: true } : {}) } }],
      loesungsweg: [...(km ? [`${zt(L / 1000)} km = ${zt(L)} m`] : []), `${zt(H)} : ${zt(L)} · 100 = → ${zt(p, 3)}…`, `Steigung ≈ ${zt(rd(p, 1))} %`,
        `2nd tan (${zt(H)} : ${zt(L)}) = → ${zt(g, 3)}…`, `α ≈ ${zt(rd(g, 1))}°`],
      erklaerung: `${km ? `1 km = 1000 m: ${zt(L / 1000)} km = ${zt(L)} m. ` : ''}Steigung = ${zt(H)} : ${zt(L)} · 100. Winkel: 2nd tan (${zt(H)} : ${zt(L)}).`
    });
  }
  return null;
}
// Höhe aus Prozent und waagerechter Strecke (Stufe 2; Stufe 3 auch mit km)
function p2h(rng, geschichte, km) {
  for (let v = 0; v < 300; v++) {
    const p = wahl(rng, [3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 15, 16, 18, 20, 25]);
    const L = km ? zufall(rng, 6, 60) * 100 : wahl(rng, [zufall(rng, 3, 50) * 100, zufall(rng, 20, 90) * 10]);
    if (SCHULE_P.includes(p) || SCHULE_L.includes(L) || (km && L % 1000 === 0 && rng() < 0.5)) continue;
    const H = glatt(L * p / 100);
    if (rd(H, 2) !== H) continue;
    const ort = geschichte ? wahl(rng, ['strasse', 'wanderweg', 'piste']) : null;
    const Lt = km ? `${zt(L / 1000)} km` : m(L);
    const vor = km ? [{ text: 'waagerecht in m =', wert: L, genau: L, einheit: 'm', teilschritt: 'trigo.steigung@3', steig: { art: 'm', km: L / 1000 } }] : [];
    const ts = km ? 'trigo.steigung@3' : 'trigo.steigung@2';
    return neu([km ? 'km' : 'p2h', 'p2h', p, L, ...(ort ? [ort] : [])], {
      form: km ? 'km' : 'p2h', stufe: km ? 3 : 2, teilschritt: ts, ...(ort ? { geschichte: true } : {}),
      frage: `${ort ? RAHMEN[ort] + ' ' + DING[ort] : 'Eine Straße'} hat ${p} % Steigung. Waagerecht gemessen sind es ${Lt}. Wie viele Meter geht es hoch?`,
      bild: { form: 'steigung', waag: Lt, hoch: '?', prozent: `${p} %` },
      schritte: [...vor, { text: 'Höhe = waagerecht · p : 100 =', wert: H, genau: H, stellen: 2, einheit: 'm', teilschritt: ts, steig: { art: 'h', p, L, ...(km ? { km: true } : {}) } }],
      loesungsweg: [...(km ? [`${zt(L / 1000)} km = ${zt(L)} m`] : []), `${zt(L)} · ${p} : 100 = ${zt(H)}`, `Höhe = ${zt(H)} m`],
      erklaerung: `${km ? `${zt(L / 1000)} km = ${zt(L)} m. ` : ''}${p} % heißt: auf 100 m geht es ${p} m hoch. Höhe = ${zt(L)} · ${p} : 100.`
    });
  }
  return null;
}
// Schräge oder waagerecht? (Stufe 3) Etwa 2 von 3 Aufgaben: Länge auf der Schräge → sin. Sonst waagerecht → tan.
const SCHRAEG = {
  rampe: { S: (rng) => zufall(rng, 30, 120) / 10, H: (rng) => zufall(rng, 3, 15) / 10, max: 0.6, s: (S, H) => `Eine Rampe ist ${m(S)} lang. Sie führt ${m(H)} hoch.`, w: (L, H) => `Eine Rampe überbrückt waagerecht ${m(L)}. Sie führt ${m(H)} hoch.` },
  seilbahn: { S: (rng) => zufall(rng, 50, 300) * 10, H: (rng) => zufall(rng, 20, 180) * 5, max: 0.6, s: (S, H) => `Das Seil einer Seilbahn ist ${m(S)} lang. Die Bergstation liegt ${m(H)} höher als die Talstation.`, w: (L, H) => `Von der Talstation zur Bergstation einer Seilbahn sind es waagerecht ${m(L)}. Die Bergstation liegt ${m(H)} höher.` },
  schanze: { S: (rng) => zufall(rng, 60, 120), H: (rng) => zufall(rng, 25, 60), max: 0.6, s: (S, H) => `Der Anlauf einer Skischanze ist ${m(S)} lang. Oben ist er ${m(H)} höher als unten.`, w: (L, H) => `Der Anlauf einer Skischanze ist waagerecht gemessen ${m(L)} lang. Oben ist er ${m(H)} höher als unten.` },
  dach: { S: (rng) => zufall(rng, 40, 90) / 10, H: (rng) => zufall(rng, 15, 50) / 10, max: 0.75, s: (S, H) => `Eine Dachfläche ist von der Traufe bis zum First ${m(S)} lang. Der First ist ${m(H)} höher als die Traufe.`, w: (L, H) => `Von der Traufe bis unter den First sind es waagerecht ${m(L)}. Der First ist ${m(H)} höher als die Traufe.` }
};
function schraeg(rng) {
  const ort = wahl(rng, Object.keys(SCHRAEG)), K = SCHRAEG[ort];
  const aufSchraege = rng() < 2 / 3;
  for (let v = 0; v < 500; v++) {
    const S = glatt(K.S(rng)), H = glatt(K.H(rng));
    if (SCHULE_L.includes(S) || SCHULE_H.includes(H)) continue;
    const r = H / S;
    if (r < 0.05 || r > K.max) continue;
    const g = aufSchraege ? asinG(r) : atanG(r), f = aufSchraege ? asinG : atanG;
    const gAnders = aufSchraege ? atanG(r) : asinG(r);
    if (!eindeutig(g) || Number.isInteger(rd(g, 1)) || !robust(f, r) || rd(gAnders, 1) === rd(g, 1)) continue;
    const text = aufSchraege ? K.s(S, H) : K.w(S, H);
    const fn = aufSchraege ? 'sin' : 'tan';
    const ts = 'trigo.steigung@3';
    return neu(['schraeg', aufSchraege ? 's' : 'w', ort, S, H], {
      form: 'schraeg', stufe: 3, teilschritt: ts, geschichte: true, aufSchraege,
      frage: `${text} Wie groß ist der Steigungswinkel α? Runde auf 1 Stelle nach dem Komma.`,
      bild: { form: 'steigung', ...(aufSchraege ? { schraeg: m(S) } : { waag: m(S) }), hoch: m(H), winkel: 'α = ?' },
      schritte: [
        { text: 'Ist die Länge waagerecht oder auf der Schräge gemessen?', optionen: ['waagerecht', 'auf der Schräge'], richtig: aufSchraege ? 1 : 0, zwei_versuche: true, teilschritt: 'trigo.seiten@2',
          fehlerWahl: aufSchraege ? [{ typ: 'steigung-tan-statt-sin', text: `${DINGS[ort]} liegt schräg. Die Länge ist die schräge Seite, die Hypotenuse.` }, null]
            : [null, { typ: 'steigung-sin-statt-tan', text: 'Hier steht „waagerecht“. Die Länge liegt unten am Boden.' }] },
        { text: 'sin, cos oder tan?', optionen: ['sin', 'cos', 'tan'], richtig: aufSchraege ? 0 : 2, zwei_versuche: true, teilschritt: ts,
          fehlerWahl: aufSchraege ? [null, { typ: 'trig-falsche-funktion', text: 'Höhe und Schräge: Gegenkathete und Hypotenuse. Das ist sin.' }, { typ: 'steigung-tan-statt-sin', text: 'Die Länge ist schräg gemessen, nicht waagerecht. Höhe : Schräge → sin.' }]
            : [{ typ: 'steigung-sin-statt-tan', text: 'Die Länge ist waagerecht gemessen. Höhe : waagerecht → tan.' }, { typ: 'trig-falsche-funktion', text: 'Höhe und waagerecht: Gegenkathete und Ankathete. Das ist tan.' }, null] },
        { text: `α = ${fn}⁻¹(Höhe : ${aufSchraege ? 'Schräge' : 'waagerecht'}) ≈`, wert: rd(g, 1), stellen: 1, rundenAuf: 3, genau: glatt(g), einheit: '°', teilschritt: ts, steig: { art: aufSchraege ? 'ws' : 'w', r, H, L: S } }
      ],
      loesungsweg: [aufSchraege ? `${zt(S)} m liegen auf der Schräge → Hypotenuse → sin` : `${zt(S)} m liegen waagerecht → Ankathete → tan`,
        `2nd ${fn} (${zt(H)} : ${zt(S)}) = → ${zt(g, 3)}…`, `α ≈ ${zt(rd(g, 1))}°`],
      erklaerung: aufSchraege ? 'Die Länge liegt auf der Schräge. Dann: sin α = Höhe : Schräge.' : 'Die Länge liegt waagerecht. Dann: tan α = Höhe : waagerecht.'
    });
  }
  return null;
}
const DINGS = { rampe: 'Die Rampe', seilbahn: 'Das Seil', schanze: 'Der Anlauf', dach: 'Die Dachfläche' };

// Stufe 1: w2p, p2w. Stufe 2: hl, p2h. Stufe 3: schraeg (40 %), km (30 %), sonst hl/p2h.
export function steigung(stufe, rng = Math.random, opts = {}) {
  const st = Math.min(3, Math.max(1, stufe || 1));
  const geschichte = opts.geschichte ?? rng() < 0.25;
  let form = opts.form;
  if (!form) {
    if (st === 1) form = rng() < 0.5 ? 'w2p' : 'p2w';
    else if (st === 2) form = rng() < 0.55 ? 'hl' : 'p2h';
    else { const x = rng(); form = x < 0.4 ? 'schraeg' : x < 0.7 ? 'km' : rng() < 0.55 ? 'hl' : 'p2h'; }
  }
  let a = null;
  if (form === 'w2p') a = w2p(rng, geschichte);
  else if (form === 'p2w') a = p2w(rng, geschichte);
  else if (form === 'hl') a = hl(rng, geschichte, false);
  else if (form === 'p2h') a = p2h(rng, geschichte, false);
  else if (form === 'km') a = rng() < 0.55 ? hl(rng, geschichte, true) : p2h(rng, geschichte, true);
  else if (form === 'schraeg') a = schraeg(rng);
  if (a && st === 3 && a.stufe < 3) a.stufe = 3;   // Stufe der Aufgabe = Stufe des Baukastens
  if (a) {
    // Neigung im Bild: echter Winkel, aber zwischen 12° und 38°, damit Höhe und Winkel gut zu sehen sind
    const w = a.schritte.find(t => t.einheit === '°'), par = a.parameter;
    const echt = w ? w.genau : par[0] === 'w2p' ? par[1] : atanG(par[2] / 100);
    a.bild.neigung = Math.round(Math.min(38, Math.max(14, echt)));
  }
  return a;
}
