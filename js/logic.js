// Reine Logik ohne Bildschirm: Antworten, Fehlertypen, Spielzeit, Auswahl, Rechner, 2048.
// Alles hier ist ohne Browser testbar (siehe tests/).

export const SUPER = { '⁰': 0, '¹': 1, '²': 2, '³': 3, '⁴': 4, '⁵': 5, '⁶': 6, '⁷': 7, '⁸': 8, '⁹': 9 };

// ---------- Zahlen lesen ----------

export function parseZahl(text) {
  if (text == null) return { ok: false };
  const s = String(text).trim().replace(/\s+/g, '').replace(/[−–]/g, '-').replace(',', '.');
  if (!/^-?(\d+(\.\d*)?|\.\d+)$/.test(s)) return { ok: false };
  const teile = s.replace('-', '').split('.');
  const nachkomma = teile[1] ? teile[1].length : 0;
  return { ok: true, wert: Number(s), nachkomma };
}

export const gleich = (a, b) => Math.abs(a - b) < 1e-9;

// Ziel: { wert, toleranz?, runden?, gueltige? } (gueltige: Anzahl gültiger Ziffern, Physik)
// Zahl (schon ausgerechnet, z. B. aus Zahl · 10ⁿ) gegen das Ziel prüfen
export function pruefeWert(wert, ziel) {
  if (!Number.isFinite(wert)) return false;
  if (ziel.gueltige) return pruefeGueltig(wert, ziel.wert, ziel.gueltige);
  if (ziel.toleranz != null) return Math.abs(wert - ziel.wert) <= ziel.toleranz + 1e-9;
  return Math.abs(wert - ziel.wert) <= 1e-9 * Math.max(1, Math.abs(ziel.wert));
}
// Ist x (mit k Nachkommastellen getippt) der Wert c, richtig gerundet auf k Stellen? Mindestens 1 Stelle, außer c ist ganz.
// Viele Stellen (ganze Zahl vom Rechner) haben einen kleinen Spielraum für die Anzeige des Rechners.
export function rundetRichtig(x, k, c) {
  if (Number.isInteger(c) && Math.abs(x - c) < 1e-9) return true;
  if (k < 1) return false;
  return Math.abs(x - c) <= 0.5 * 10 ** -k * (1 + 1e-9) + 1e-9 * Math.max(1, Math.abs(c));
}
const kandidaten = (ziel) => [ziel.genau, ...(ziel.varianten || [])];
export function pruefeZahl(text, ziel) {
  const p = parseZahl(text);
  if (!p.ok) return false;
  if (ziel.gueltige) return pruefeGueltig(p.wert, ziel.wert, ziel.gueltige);
  // Kosinus (Nachtrag 56b): Längere, ungerundete Eingaben zählen, wenn sie auf n Stellen gerundet stimmen
  if (ziel.rundenAuf != null && p.nachkomma >= ziel.rundenAuf) {
    const n = ziel.rundenAuf, r = (x) => Math.round((x + Math.sign(x) * 1e-9) * 10 ** n) / 10 ** n;
    if ([ziel.wert, ziel.genau, ...(ziel.varianten || []), ...(ziel.auch || [])].some(c => typeof c === 'number' && gleich(r(p.wert), r(c)))) return true;
  }
  // Körper-Baukästen: nur richtig gerundete Ergebnisse (auch mit gerundeten Zwischenwerten), nicht abgeschnitten
  if (ziel.genau != null) return kandidaten(ziel).some(c => rundetRichtig(p.wert, p.nachkomma, c));
  if (ziel.auch && ziel.auch.some(z => gleich(p.wert, z))) return true;
  if (ziel.toleranz != null) {
    if (Math.abs(p.wert - ziel.wert) <= ziel.toleranz + 1e-9) return true;
    // „die ersten Nachkommastellen“: abgeschnitten oder gerundet, ab 2 Stellen
    if (p.nachkomma >= 2) {
      const f = 10 ** p.nachkomma;
      const ab = Math.trunc(ziel.wert * f) / f;
      const ge = Math.round(ziel.wert * f) / f;
      if (gleich(p.wert, ab) || gleich(p.wert, ge)) return true;
    }
    return false;
  }
  return gleich(p.wert, ziel.wert);
}

export function pruefeBruch(zText, nText, antwort) {
  const z = parseZahl(zText), n = parseZahl(nText);
  if (!z.ok || !n.ok || n.wert === 0) return false;
  if (gleich(z.wert, antwort.zaehler) && gleich(n.wert, antwort.nenner)) return true;
  if (antwort.kuerzen_erlaubt) return gleich(z.wert * antwort.nenner, n.wert * antwort.zaehler);
  return false;
}

// „3²“ → 9, „10³“ → 1000. null, wenn kein Potenz-Ausdruck.
export function potenzWert(ausdruck) {
  const m = /^\s*(\d+)([⁰¹²³⁴⁵⁶⁷⁸⁹]+)\s*$/.exec(ausdruck || '');
  if (!m) return null;
  const exp = Number([...m[2]].map(c => SUPER[c]).join(''));
  return { basis: Number(m[1]), exp, wert: Number(m[1]) ** exp };
}

// ---------- Typische Fehler erkennen ----------

// Auswahl-Schritte bei Körpern: falsche Länge gewählt. Gibt { typ, text } oder null zurück.
export function erkenneWahlFehler(aufgabe, teil, gewaehlt) {
  if (!teil || !Array.isArray(teil.optionen) || gewaehlt === teil.richtig) return null;
  if (Array.isArray(teil.fehlerWahl) && teil.fehlerWahl[gewaehlt]) return teil.fehlerWahl[gewaehlt]; // 24.11.: am Schritt hinterlegt (Baukästen parabel, qgleichung)
  const o = String(teil.optionen[gewaehlt] || ''), frage = teil.text || '';
  if (aufgabe.thema === 'pyramide' && /Volumen/.test(frage) && /^hₛ/.test(o)) return { typ: 'pyramide-hs-statt-h', text: 'hₛ liegt außen auf der Seitenfläche. Für das Volumen brauchst du h: von der Spitze gerade nach unten.' };
  if (aufgabe.thema === 'pyramide' && /Seitenfl/.test(frage) && /^h\s*=/.test(o)) return { typ: 'pyramide-h-statt-hs', text: 'Die Seitenfläche ist ein Dreieck außen. Seine Höhe ist hₛ.' };
  if (aufgabe.thema === 'kegel' && /Mantel/.test(frage) && /^h\s*=/.test(o)) return { typ: 'kegel-h-statt-s', text: aufgabe.generator === 'kegel' ? 'A_M (Mantel) → s (schräg außen). h ist innen.' : 'Für A_M (Mantel) brauchst du s, die schräge Linie außen.' };
  // Quader mit ausgeschnittenem Kegel (Auftrag 43)
  if (aufgabe.thema === 'zusammengesetzt' && /^Aus welchen/.test(frage)) return { typ: 'zerlegen', text: `Außen ist ein ${aufgabe.form === 'wuerfel-kegel' ? 'Würfel' : 'Quader'}. Der Teil, der fehlt, ist unten spitz und oben rund: ein Kegel.` };
  if (aufgabe.thema === 'zusammengesetzt' && /^Wie breit ist der Kegel/.test(frage)) return { typ: 'kegel-breite-bild', text: 'Der größte Kegel geht oben von Rand zu Rand. Er ist so breit wie der Würfel: d = a.' };
  if (aufgabe.thema === 'zusammengesetzt' && /^Zusammenz/.test(frage)) return { typ: 'zusammen-statt-abziehen', text: 'Der Kegel ist ausgeschnitten. Er fehlt. Also abziehen.' };
  if (aufgabe.thema === 'zusammengesetzt' && /^Wie hoch ist der Kegel/.test(frage)) return { typ: 'kegel-hoehe-bild', text: `Schau ins Bild: Die Spitze berührt den Boden. Also ist der Kegel so hoch wie der ${aufgabe.form === 'wuerfel-kegel' ? 'Würfel' : 'Quader'}.` };
  // Kosinus (Auftrag 55): Seite gewählt
  if (istTrig(aufgabe) && Array.isArray(teil.rollen)) {
    const r = teil.rollen[gewaehlt];
    const n = (aufgabe.bild && aufgabe.bild.winkel) || 'α';
    const fn = teil.fn || 'cos';
    if (teil.kos === 'fn') return trigFalsch(teil.fn, n);
    // Auftrag 72: Welche zwei Seiten kommen vor?
    if (teil.kos === 'seiten') return { typ: 'trig-seiten', text: `Wo ist der rechte Winkel? Gegenüber liegt die Hypotenuse. Die Ankathete berührt ${n}.` };
    // Auftrag 70: Winkel oder Seite, welche Taste, was zuerst
    if (teil.kos === 'tgesucht') return teil.gesucht === 'winkel'
      ? { typ: 'trig-gesucht', text: `Zwei Längen sind gegeben. Gesucht ist der Winkel ${n}.` }
      : { typ: 'trig-gesucht', text: 'Der Winkel ist gegeben. Gesucht ist die Seite x.' };
    if (teil.kos === 'taste') {
      const zweit = String(r || '').startsWith('2');
      if (teil.gesucht === 'winkel' && !zweit) return { typ: 'trig-taste-ohne-2nd', text: 'Der Winkel ist gesucht. Dann brauchst du 2nd.' };
      if (teil.gesucht === 'seite' && zweit) return { typ: 'trig-taste-umkehr', text: 'Die Seite ist gesucht. Dann ohne 2nd: x = Zahl · ' + fn + '.' };
      return trigFalsch(fn, n);
    }
    if (teil.kos === 'zuerst') return { typ: 'trig-erst-funktion', text: `Erst die zwei Seiten teilen. Dann 2nd ${fn}.` };
    // Auftrag 73: x oben oder unten? / Was tippst du?
    if (teil.kos === 'obenunten' || teil.kos === 'tippen') return teil.unten ? untenMal(fn, teil.nenner, teil.grad)
      : { typ: 'trig-seite-geteilt', text: `x steht oben im Bruch → mal: x = ${String(teil.nenner).replace('.', ',')} · ${fn} ${teil.grad}°.` };
    if (teil.kos === 'gesucht' && teil.rollen[teil.richtig] === 'hyp') return fn === 'cos' ? KOS_TIPP.hyp : TRIG_TIPP(fn, n).hyp;
    // Lösungsweg Zeile für Zeile (trig-weg, 22.11.): Tipp je Art der gewählten falschen Zeile
    if (teil.kos === 'weg') return WEG_TIPP(r, fn, n, teil);
    if (fn === 'cos') {
      if (teil.kos === 'hyp') return KOS_TIPP.hyp;
      if (teil.kos === 'an') return r === 'hyp' ? KOS_TIPP.hyp : kosGeg(n);
      if (teil.kos === 'bruch') return r === 'geg' ? kosGeg(n) : r === 'kehr' ? KOS_TIPP.kehr : KOS_TIPP.hyp;
      if (teil.kos === 'gesucht') return r === 'hyp' ? KOS_TIPP.hyp : kosGeg(n);
    }
    const T = TRIG_TIPP(fn, n);
    if (teil.kos === 'hyp') return T.hyp;
    if (teil.kos === 'gesucht') return r === 'hyp' ? T.hyp : T.seite;
    if (teil.kos === 'geg' || teil.kos === 'an') return r === 'hyp' ? T.hyp : T.seite;
    if (teil.kos === 'bruch') return r === 'kehr' ? T.kehr : r === 'an' ? T.seite : T.hyp;
  }
  // „Was ist G, p und W?“ (Auftrag 47)
  if (aufgabe.form === 'gpw') {
    // Reihenfolge der Knöpfe immer G, p, W; „? (gesucht)“ steht beim Gesuchten (Auftrag 54: auch p oder G)
    const zu = teil.richtig, g = gewaehlt, q = teil.optionen.findIndex(x => /gesucht/.test(String(x)));
    if ((zu === 0 && g === 1) || (zu === 1 && g === 0)) return PF_VERTAUSCHT;
    if (g === q) return { typ: 'formel-gpw', text: ['G steht im Text: das Ganze, 100 %.', 'p steht im Text: die Zahl vor dem %.', 'W steht im Text: der Teil vom Ganzen.'][zu] };
    if (zu === q) return { typ: 'formel-gpw', text: ['G ist gesucht: das Ganze. Es steht nicht im Text.', 'p ist gesucht: „Wie viel Prozent?“ Es steht nicht im Text.', 'W ist der Teil, den die Frage sucht. Er steht nicht im Text.'][zu] };
    return { typ: 'formel-gpw', text: 'W ist der Teil vom Ganzen. G ist das Ganze, 100 %.' };
  }
  // Prozent rückwärts (Auftrag 54): „Was ist gesucht?“
  if (aufgabe.thema === 'prozent-formel' && (aufgabe.form === 'p' || aufgabe.form === 'g') && /gesucht/.test(frage))
    return { typ: 'formel-gesucht', text: aufgabe.form === 'p' ? '„Wie viel Prozent?“ → p ist gesucht.' : 'Gesucht ist das Ganze, 100 %. Das ist G.' };
  // Säulendiagramm: Achse beschriften (Auftrag 54)
  if (aufgabe.thema === 'diagramm' && teil.achse) return { typ: 'achse-beschriftung', text: 'An der Achse links stehen die Zahlen. Sie zählen, wie viele es sind.' };
  // Zylinder „Was wird gesucht?“ mit vier Möglichkeiten (Auftrag 30)
  if (aufgabe.form === 'gesucht4' && /gesucht/.test(frage)) return { typ: 'zylinder-gesucht', text: '„passt hinein“ → V (Volumen). „rund herum“ → A_M (Mantel). „alles außen, mit Deckel und Boden“ → A_O (Oberfläche). „der Boden“ → A_G (Grundfläche).' };
  return null;
}
// Trigonometrie (Auftrag 55, 69): Kosinus, Sinus, Tangens
export const TRIG_THEMEN = ['kosinus', 'sinus', 'tangens', 'trig-mix', 'trig-weg', 'steigung'];   // Auftrag 83: Steigung (Rechner mit 2nd sin cos tan, kein Kopf-Bonus, Lesezeit)
export const istTrig = (a) => !!(a && TRIG_THEMEN.includes(a.thema));
// Lösungsweg (trig-weg, 22.11.): Fehlerart der gewählten Zeile → Fehlertyp und kurzer Tipp
// Auftrag 73: x unten, aber mal gerechnet/gewählt
const untenMal = (fn, N, g) => ({ typ: 'trig-unten-mal', text: N != null && g != null ? `x steht unten → geteilt: x = ${String(N).replace('.', ',')} : ${fn} ${g}°.` : 'x steht unten → geteilt.' });
function WEG_TIPP(r, fn, n, teil) {
  const [z, nn] = TZ[fn] || TZ.cos;
  switch (r) {
    case 'fn': return trigFalsch(fn, n);
    case 'kehr': return { typ: fn === 'cos' ? 'cos-kehrwert' : `${fn}-kehrwert`, text: `${fn} ${n} = ${RN[z]} : ${RN[nn]}. Die ${RN[nn]} steht unten.` };
    case 'geteilt': return { typ: 'trig-seite-geteilt', text: 'x steht oben im Bruch. Dann rechnest du mal.' };
    case 'mal': return untenMal(teil.fn || fn, teil.weg_n, teil.weg_g);
    case 'umkehr': return { typ: 'trig-taste-umkehr', text: `Die Seite ist gesucht. Dann ohne 2nd: x = Zahl ${teil.weg_unten ? ':' : '·'} ${fn}.` };
    case 'ohne2nd': return { typ: 'trig-taste-ohne-2nd', text: `Der Winkel ist gesucht. Dann brauchst du 2nd: ${fn}⁻¹.` };
    case 'vomBruch': return { typ: 'trig-vom-bruch', text: `Erst teilen. Hier noch kein ${fn} drücken.` };
    case 'wertWinkel': return { typ: 'trig-wert-statt-winkel', text: `Die Zahl ist der ${fn}-Wert. Vor ihr steht ${fn} ${n}, nicht ${n}.` };
    case 'abgeschnitten': return TRIG_ABGESCHNITTEN;
    case 'rad': return { typ: 'trig-rad', text: 'Der Rechner muss in Grad rechnen (DEG).' };
    case 'name': return { typ: 'weg-name', text: `Unten steht nur der Winkel: ${n} ≈ …°. Ohne ${fn} davor.` };
    case 'komplement': return { typ: 'weg-anderer-winkel', text: `Das ist der andere Winkel. ${n} ist im Bild markiert.` };
  }
  return null;
}
// Kosinus (Auftrag 55): Tipps kurz und wörtlich wie auf der Karte
const KOS_TIPP = {
  hyp: { typ: 'cos-hypotenuse', text: 'Die Hypotenuse liegt gegenüber vom rechten Winkel.' },
  kehr: { typ: 'cos-kehrwert', text: 'cos = Ankathete : Hypotenuse. Die Hypotenuse steht unten.' },
  wert: { typ: 'cos-wert-statt-winkel', text: 'Das ist der cos-Wert. Für den Winkel: 2nd, dann cos.' },
  umkehr: { typ: 'cos-statt-umkehr', text: 'Für den Winkel: 2nd, dann cos. Dann die Zahl von oben.' },
  vomBruch: { typ: 'cos-vom-bruch', text: 'Hier noch kein cos drücken. Erst teilen: Ankathete ÷ Hypotenuse.' },
  rad: { typ: 'cos-rad', text: 'Dein Rechner rechnet nicht in Grad. Stell ihn auf DEG.' }
};
const kosGeg = (n = 'α') => ({ typ: 'cos-gegenkathete', text: `Die Ankathete berührt den Winkel ${n}.` });
const kosNah = (a, b, d = 0.01) => Number.isFinite(b) && Math.abs(a - b) <= d;
const KG = Math.PI / 180;
function kosFehler(teil, w, n) {
  if (teil.kos === 'wert' && teil.hyp) {
    const an = teil.an, hyp = teil.hyp, geg = teil.gegl;
    if (kosNah(w, teil.wert)) return null;
    if (kosNah(w, Math.cos(an / hyp * KG), 0.0006) || kosNah(w, Math.cos(hyp / an * KG), 0.0006)) return KOS_TIPP.vomBruch;  // cos(Ankathete ÷ Hypotenuse) gerechnet (Nachtrag 56b)
    if (kosNah(w, hyp / an)) return KOS_TIPP.kehr;
    if (geg != null && kosNah(w, geg / hyp)) return kosGeg(n);
    if (geg != null && (kosNah(w, an / geg) || kosNah(w, geg / an))) return KOS_TIPP.hyp;
    if (geg != null && kosNah(w, hyp / geg)) return KOS_TIPP.kehr;
    return null;
  }
  if (teil.kos === 'winkel' || teil.kos === 'umkehr') {
    const c = teil.cos, g = Math.acos(c) / KG;
    if (kosNah(w, teil.wert, 0.06)) return null;
    if (kosNah(w, c, 0.006)) return KOS_TIPP.wert;
    if (kosNah(w, Math.cos(c * KG), 0.001) || kosNah(w, Math.cos(c), 0.001)) return KOS_TIPP.umkehr;
    if (kosNah(w, Math.acos(c), 0.006)) return KOS_TIPP.rad;
    if (teil.kos === 'winkel' && kosNah(w, 90 - g, 0.15)) return kosGeg(n);
    return null;
  }
  if (teil.kos === 'cos' && teil.grad != null) {
    if (kosNah(w, teil.wert, 0.006)) return null;
    if (kosNah(w, Math.cos(teil.grad), 0.006)) return KOS_TIPP.rad;
  }
  return null;
}
// ---------- Sinus und Tangens (Auftrag 69) ----------
const RN = { hyp: 'Hypotenuse', an: 'Ankathete', geg: 'Gegenkathete' };
const TZ = { cos: ['an', 'hyp'], sin: ['geg', 'hyp'], tan: ['geg', 'an'] };
const TF = { cos: (g) => Math.cos(g * KG), sin: (g) => Math.sin(g * KG), tan: (g) => Math.tan(g * KG) };
const TI = { cos: (x) => Math.acos(x) / KG, sin: (x) => Math.asin(x) / KG, tan: (x) => Math.atan(x) / KG };
const TFr = { cos: Math.cos, sin: Math.sin, tan: Math.tan }, TIr = { cos: Math.acos, sin: Math.asin, tan: Math.atan };
export const TRIG_ABGESCHNITTEN = { typ: 'trig-abgeschnitten', text: 'Runden, nicht abschneiden: Schau auf die nächste Ziffer.' };
function trigFalsch(fn, n = 'α') {
  const [z, nn] = TZ[fn] || TZ.cos;
  return { typ: 'trig-falsche-funktion', text: `Welche Seiten hast du? ${RN[z]} und ${RN[nn]}: ${fn} ${n} = ${RN[z]} : ${RN[nn]}.` };
}
function TRIG_TIPP(fn, n) {
  const p = fn === 'sin' ? 'sin' : 'tan';
  return {
    hyp: { typ: `${p}-hypotenuse`, text: fn === 'tan' ? 'tan braucht keine Hypotenuse. tan = Gegenkathete : Ankathete.' : 'Die Hypotenuse liegt gegenüber vom rechten Winkel.' },
    seite: fn === 'sin' ? { typ: 'sin-ankathete', text: `Die Gegenkathete liegt gegenüber vom Winkel ${n}. Die Ankathete berührt ihn.` }
      : { typ: 'tan-kehrwert', text: `Die Gegenkathete liegt gegenüber vom Winkel ${n}. Die Ankathete berührt ihn.` },
    kehr: { typ: `${p}-kehrwert`, text: fn === 'sin' ? 'sin = Gegenkathete : Hypotenuse. Die Hypotenuse steht unten.' : 'tan = Gegenkathete : Ankathete. Die Ankathete steht unten.' }
  };
}
// Abgeschnitten statt gerundet: Eingabe = genauer Wert mit k Stellen abgeschnitten, aber nicht gleich dem gerundeten
function abgeschnitten(w, x, kMin, kMax) {
  for (let k = kMin; k <= kMax; k++) {
    const ab = Math.trunc(x * 10 ** k + 1e-9) / 10 ** k, rd = Math.round(x * 10 ** k) / 10 ** k;
    if (Math.abs(ab - rd) > 1e-9 && Math.abs(w - ab) < 1e-9) return true;
  }
  return false;
}
// Gibt { typ, text } zurück oder null (dann prüft kosFehler weiter, nur für cos)
function trigZahlFehler(teil, w, n) {
  const fn = teil.fn || 'cos';
  const T = TRIG_TIPP(fn, n);
  const andere = ['sin', 'cos', 'tan'].filter(f => f !== fn);
  if (teil.kos === 'wert') {
    const L = { an: teil.an, hyp: teil.hyp, geg: teil.gegl };
    const [z, nn] = TZ[fn], c = L[z] / L[nn];
    if (kosNah(w, teil.wert, 0.00006)) return null;
    if (abgeschnitten(w, c, 2, 4)) return TRIG_ABGESCHNITTEN;
    if (fn === 'cos') return null;
    if (kosNah(w, TF[fn](c), 0.0006) || kosNah(w, TF[fn](1 / c), 0.0006)) return { typ: 'trig-vom-bruch', text: `Hier noch kein ${fn} drücken. Erst teilen: ${RN[z]} ÷ ${RN[nn]}.` };
    if (kosNah(w, 1 / c)) return T.kehr;
    if (L.geg != null && L.an != null && L.hyp != null) {
      if (fn === 'sin') { if (kosNah(w, L.an / L.hyp) || kosNah(w, L.hyp / L.an)) return T.seite; if (kosNah(w, L.geg / L.an) || kosNah(w, L.an / L.geg)) return T.hyp; }
      if (fn === 'tan') { if ([L.geg / L.hyp, L.an / L.hyp, L.hyp / L.an, L.hyp / L.geg].some(x => kosNah(w, x))) return T.hyp; }
    }
    return null;
  }
  if (teil.kos === 'winkel' || teil.kos === 'umkehr') {
    const c = teil.cos, g = TI[fn](c);
    if (kosNah(w, teil.wert, 0.06)) return null;
    if (teil.kos === 'winkel' && abgeschnitten(w, g, 1, 1)) return TRIG_ABGESCHNITTEN;
    if (teil.kos === 'umkehr' && abgeschnitten(w, g, 0, 0)) return TRIG_ABGESCHNITTEN;
    if (fn === 'cos') {
      if (kosNah(w, TI.tan(c), 0.15)) return trigFalsch('cos', n);
      return null;
    }
    if (kosNah(w, c, 0.006)) return { typ: 'trig-wert-statt-winkel', text: `Das ist der ${fn}-Wert. Für den Winkel: 2nd, dann ${fn}.` };
    if (kosNah(w, TF[fn](c), 0.001) || kosNah(w, TFr[fn](c), 0.001)) return { typ: `${fn}-statt-umkehr`, text: `Für den Winkel: 2nd, dann ${fn}. Dann die Zahl von oben.` };
    if (Number.isFinite(TIr[fn](c)) && kosNah(w, TIr[fn](c), 0.006)) return { typ: 'trig-rad', text: 'Dein Rechner rechnet nicht in Grad. Stell ihn auf DEG.' };
    if (teil.kos === 'winkel' && kosNah(w, 90 - g, 0.15)) return T.seite;
    if (andere.some(f => Number.isFinite(TI[f](c)) && kosNah(w, TI[f](c), 0.15))) return trigFalsch(fn, n);
    return null;
  }
  if (teil.kos === fn && teil.grad != null) {   // Rechner-Aufgabe sin/cos/tan 35° =
    const x = TF[fn](teil.grad);
    if (kosNah(w, teil.wert, 0.00006)) return null;
    if (abgeschnitten(w, x, 2, 4)) return TRIG_ABGESCHNITTEN;
    if (fn === 'cos') return null;
    if (kosNah(w, TFr[fn](teil.grad), 0.006)) return { typ: 'trig-rad', text: 'Dein Rechner rechnet nicht in Grad. Stell ihn auf DEG.' };
    if (andere.some(f => kosNah(w, TF[f](teil.grad), 0.0006))) return { typ: 'trig-falsche-funktion', text: `Hier ist ${fn} gefragt. Tippe ${fn}, nicht ${andere.join(' oder ')}.` };
    return null;
  }
  if (teil.kos === 'seite' && teil.unten) {     // Auftrag 73: x = Länge : sin/cos/tan
    const x = teil.nenner / TF[fn](teil.grad);
    if (kosNah(w, teil.wert, 0.006)) return null;
    if (abgeschnitten(w, x, 1, 2)) return TRIG_ABGESCHNITTEN;
    if (kosNah(w, teil.nenner * TF[fn](teil.grad), 0.02)) return untenMal(fn, teil.nenner, teil.grad);
    if (andere.some(f => kosNah(w, teil.nenner / TF[f](teil.grad), 0.02) || kosNah(w, teil.nenner * TF[f](teil.grad), 0.02))) return trigFalsch(fn, n);
    if (kosNah(w, teil.nenner / TFr[fn](teil.grad), 0.02)) return { typ: 'trig-rad', text: 'Dein Rechner rechnet nicht in Grad. Stell ihn auf DEG.' };
    return null;
  }
  if (teil.kos === 'seite') {     // x = Nenner · sin/cos/tan
    const x = teil.nenner * TF[fn](teil.grad);
    if (kosNah(w, teil.wert, 0.006)) return null;
    if (abgeschnitten(w, x, 1, 2)) return TRIG_ABGESCHNITTEN;
    if (kosNah(w, teil.nenner / TF[fn](teil.grad), 0.02)) return { typ: 'trig-seite-geteilt', text: `x steht oben im Bruch. Dann rechnest du mal: x = ${String(teil.nenner).replace('.', ',')} · ${fn} ${teil.grad}°.` };
    if (andere.some(f => kosNah(w, teil.nenner * TF[f](teil.grad), 0.02) || kosNah(w, teil.nenner / TF[f](teil.grad), 0.02))) return trigFalsch(fn, n);
    if (kosNah(w, teil.nenner * TFr[fn](teil.grad), 0.02)) return { typ: 'trig-rad', text: 'Dein Rechner rechnet nicht in Grad. Stell ihn auf DEG.' };
    return null;
  }
  return null;
}
// Prozent mit Formel: G und p aus den Parametern (direkt|rabatt: [art, G, p, …], text: [art, k, G, p, …])
const PF_VERTAUSCHT = { typ: 'formel-g-p-vertauscht', text: 'G ist das Ganze: die Zahl nach „von“, zum Beispiel der Preis.' };
function pfGp(a) {
  const par = a.parameter || [];
  if (par[0] === 'text' || par[0] === 'gpw' || par[0] === 'p' || par[0] === 'g') return [par[2], par[3]];
  if (par[0] === 'direkt' || par[0] === 'rabatt') return [par[1], par[2]];
  return null;
}
// Formel einsetzen (Auftrag 47): W/p = G/100, eingetippt p (unten links) und G (oben rechts)
export function pfEinsetzenFehler(G, p, z, n) {
  if (gleich(z, p) && gleich(n, G)) return PF_VERTAUSCHT;
  if (gleich(n, p) && !gleich(z, G)) return { typ: 'formel-einsetzen', text: 'Oben rechts steht G: das Ganze, 100 %.' };
  if (gleich(z, G) && !gleich(n, p)) return { typ: 'formel-einsetzen', text: 'Unten links steht p: die Zahl vor dem %.' };
  return { typ: 'formel-einsetzen', text: 'Unten links p, die Zahl vor dem %. Oben rechts G, das Ganze.' };
}
// Merkzettel: falsche Zahl aus dem Text. Gibt { typ, text } oder null zurück.
export function erkenneMerkFehler(aufgabe, label, eingabeText) {
  const p = parseZahl(eingabeText);
  if (!p.ok || aufgabe.generator !== 'prozent-formel') return null;
  const gp = pfGp(aufgabe);
  if (!gp) return null;
  if ((/^G\b/.test(label || '') && gleich(p.wert, gp[1])) || (/^p\b/.test(label || '') && gleich(p.wert, gp[0]))) return PF_VERTAUSCHT;
  return null;
}
// ---------- Steigung (Auftrag 83) ----------
// teil.steig: { art: 'p' (Prozent), 'r' (tan α = p : 100), 'w' (Winkel über tan⁻¹), 'ws' (Winkel über sin⁻¹, Länge schräg), 'h' (Höhe), 'm' (km → m) }
const KGr = Math.PI / 180;
const sz = (x, k = null) => (k != null ? (Math.round(x * 10 ** k) / 10 ** k).toFixed(k) : String(Math.round(x * 1e6) / 1e6)).replace('.', ',');
export function steigungFehler(teil, w, eingabeText = '') {
  const s = teil.steig, ziel = teil.wert, genau = teil.genau != null ? teil.genau : ziel;
  const nah = (x, rel = 0.004, abs = 0.0006) => Number.isFinite(x) && Math.abs(w - x) <= Math.max(Math.abs(x) * rel, abs);
  if (nah(genau, 1e-9, 1e-9) || (teil.stellen != null && Math.abs(w - ziel) < 1e-9)) return null;
  const tg = (g) => Math.tan(g * KGr), atg = (x) => Math.atan(x) / KGr, asg = (x) => Math.asin(x) / KGr;
  const ohne = { typ: 'steigung-ohne-100', text: 'Prozent heißt: mal 100.' };
  const kmTipp = { typ: 'steigung-km', text: '1 km = 1000 m. Rechne erst die km in m um.' };
  const abgeschn = () => { const k = (String(eingabeText).split(/[,.]/)[1] || '').length; if (k < 1) return false; const ab = Math.trunc(genau * 10 ** k + 1e-9) / 10 ** k, r = Math.round(genau * 10 ** k) / 10 ** k; return Math.abs(ab - r) > 1e-9 && Math.abs(w - ab) < 1e-9; };
  if (s.art === 'p') {
    const r = s.H != null ? s.H / s.L : tg(s.g);
    if (nah(r)) return ohne;
    if (s.H != null && (nah(s.L / s.H * 100) || nah(s.L / s.H))) return { typ: 'steigung-kehrwert', text: `Die Höhe steht oben: ${sz(s.H)} : ${sz(s.L)} · 100.` };
    if (s.km && (nah(r * 100000) || nah(r * 100 / 1000) || nah(r * 100000 / 100))) return kmTipp;
    if (s.g != null && nah(s.g, 0, 1e-9)) return { typ: 'steigung-prozent-als-winkel', text: `${s.g}° sind nicht ${s.g} %. Rechne tan ${s.g}° · 100.` };
    if (s.H != null) {
      const gr = Math.round(atg(r) * 10) / 10, ueber = tg(gr) * 100;
      if (Math.abs(ueber - r * 100) > 0.006 && (nah(ueber, 0.0005, 0.006) || Math.abs(w - Math.round(ueber * 10) / 10) < 1e-9)) return { typ: 'steigung-gerundeter-winkel', text: `Rechne direkt: Höhe : waagerecht · 100 = ${sz(s.H)} : ${sz(s.L)} · 100.` };
      if (nah(atg(r), 0.003, 0.06)) return { typ: 'steigung-prozent-als-winkel', text: 'Das ist der Winkel in Grad. Gefragt sind Prozent: Höhe : waagerecht · 100.' };
    }
    if (abgeschn()) return { typ: 'trig-abgeschnitten', text: 'Runden, nicht abschneiden: Schau auf die nächste Ziffer.' };
    return null;
  }
  if (s.art === 'r') {
    if (nah(s.p, 0, 1e-9)) return { typ: 'steigung-prozent-in-tan', text: `tan α = ${s.p} : 100 = ${sz(s.p / 100)}.` };
    if (nah(tg(s.p)) || nah(atg(s.p / 100), 0.003, 0.06)) return { typ: 'steigung-prozent-in-tan', text: `Hier noch kein tan drücken. Nur teilen: ${s.p} : 100.` };
    return null;
  }
  if (s.art === 'w' || s.art === 'ws') {
    const r = s.r, sin = s.art === 'ws', fn = sin ? 'sin' : 'tan', inv = sin ? asg : atg;
    const zahl = s.H != null ? `${sz(s.H)} : ${sz(s.L)}` : `${s.p} : 100`;
    if (s.p != null && s.H == null && nah(atg(s.p), 0.002, 0.06)) return { typ: 'steigung-prozent-in-tan', text: `Erst ${s.p} : 100 = ${sz(s.p / 100)}. Dann 2nd tan.` };
    if (s.H != null && s.p != null && nah(atg(s.p), 0.002, 0.06)) return { typ: 'steigung-prozent-in-tan', text: `Erst Höhe : waagerecht = ${sz(r, 4)}. Dann 2nd tan. Nicht 2nd tan ${sz(s.p)}.` };
    if (s.km && (nah(atg(r * 1000), 0.002, 0.06) || nah(atg(r / 1000), 0.002, 0.0006))) return kmTipp;
    if (sin && nah(atg(r), 0.002, 0.06)) return { typ: 'steigung-tan-statt-sin', text: `Die ${sz(s.L)} m liegen auf der Schräge. Das ist die Hypotenuse: sin α = ${zahl}.` };
    if (!sin && s.H != null && Number.isFinite(asg(r)) && nah(asg(r), 0.002, 0.06) && teil.text && /waagerecht/.test(teil.text)) return { typ: 'steigung-sin-statt-tan', text: `Die ${sz(s.L)} m liegen waagerecht. Dann tan α = ${zahl}.` };
    if (nah(90 - inv(r), 0.003, 0.06) || nah(inv(1 / r), 0.003, 0.06)) return { typ: 'steigung-kehrwert', text: `Die Höhe steht oben: ${zahl}.` };
    if (s.p != null && nah(s.p, 0.0005, 0.006)) return { typ: 'steigung-prozent-als-winkel', text: `${sz(s.p)} % sind nicht ${sz(s.p)}°. Rechne 2nd tan (${zahl}).` };
    if (nah(r)) return { typ: 'trig-wert-statt-winkel', text: `Das ist der ${fn}-Wert. Für den Winkel: 2nd, dann ${fn}.` };
    if (!sin && (nah(tg(r)) || nah(Math.tan(r)))) return { typ: 'tan-statt-umkehr', text: 'Für den Winkel: 2nd, dann tan. Dann die Zahl von oben.' };
    if (sin && (nah(Math.sin(r * KGr)) || nah(Math.sin(r)))) return { typ: 'sin-statt-umkehr', text: 'Für den Winkel: 2nd, dann sin. Dann die Zahl von oben.' };
    if (nah(sin ? Math.asin(r) : Math.atan(r), 0.003, 0.0006)) return { typ: 'trig-rad', text: 'Dein Rechner rechnet nicht in Grad. Stell ihn auf DEG.' };
    if (abgeschn()) return { typ: 'trig-abgeschnitten', text: 'Runden, nicht abschneiden: Schau auf die nächste Ziffer.' };
    return null;
  }
  if (s.art === 'h') {
    if (nah(s.L * s.p)) return { typ: 'steigung-ohne-100', text: `Prozent heißt: durch 100. ${sz(s.L)} · ${s.p} : 100.` };
    if (s.km && (nah(s.L / 1000 * s.p / 100) || nah(s.L / 1000 * s.p))) return kmTipp;
    if (nah(s.L * tg(s.p))) return { typ: 'steigung-prozent-als-winkel', text: `${s.p} % sind nicht ${s.p}°. Höhe = ${sz(s.L)} · ${s.p} : 100.` };
    if (nah(s.L / s.p * 100) || nah(s.L / s.p)) return { typ: 'steigung-kehrwert', text: `Höhe = waagerecht · p : 100 = ${sz(s.L)} · ${s.p} : 100.` };
    return null;
  }
  if (s.art === 'm') {
    if (nah(s.km * 100) || nah(s.km * 10) || nah(s.km, 0, 1e-9) || nah(s.km / 1000)) return kmTipp;
    return null;
  }
  return null;
}
// Gibt { typ, text } oder null zurück. teil = Schritt/Frage-Objekt oder null.

export function erkenneFehler(aufgabe, teil, eingabeText) {
  const p = parseZahl(eingabeText);
  if (!p.ok) return null;
  const w = p.wert;
  const ziel = teil ? teil.wert : aufgabe.antwort && aufgabe.antwort.wert;
  if (ziel == null) return null;
  // 24.11.: typische Fehler am Schritt (Baukästen parabel, qgleichung)
  if (teil && Array.isArray(teil.typische)) { const f = teil.typische.find(x => gleich(w, x.wert)); if (f) return { typ: f.typ, text: f.text }; }
  // Auftrag 83: Steigung in Prozent und Steigungswinkel
  if (teil && teil.steig) { const f = steigungFehler(teil, w, eingabeText); if (f) return f; }
  // Auftrag 80: Einheiten – Ziffern richtig, Komma falsch (und nicht schon falscher Faktor)
  if (teil && teil.kommaTipp && !gleich(w, ziel) && w !== 0 && ziffernGleich(w, ziel)) return { typ: 'einheit-komma', text: teil.kommaTipp };

  // Doppeltes Minus und Minus vor einer Klammer mit Minus innen (Auftrag 21)
  const par = (aufgabe.parameter || []).filter(x => typeof x === 'number');
  const ttx = teil ? teil.text || '' : '';
  if (aufgabe.form === 'minusminus' && par.length >= 2) {
    const [a, b] = par.slice(-2);
    if (gleich(w, a - b) || (/\+\s*$/.test(ttx) && gleich(w, -b))) return { typ: 'minusminus-nicht-gedreht', text: 'Schulden fallen weg. Das ist wie Geld bekommen.' };
  }
  if (aufgabe.form === 'klammer_negativ' && par.length >= 3) {
    const [a, b, c] = par.slice(-3);
    if (gleich(w, a - (c - b)) || (/^Klammer/.test(ttx) && gleich(w, c - b))) return { typ: 'klammer-negativ', text: 'Erst die Klammer ausrechnen. Was kommt in der Klammer heraus?' };
  }

  // Kosinus (Auftrag 55)
  if (istTrig(aufgabe) && teil && teil.kos) {
    const f = trigZahlFehler(teil, w, (aufgabe.bild && aufgabe.bild.winkel) || 'α') || kosFehler(teil, w, (aufgabe.bild && aufgabe.bild.winkel) || 'α');
    if (f) return f;
  }
  // Daten (Auftrag 54): Minimum, Maximum, Spannweite aus einer Tabelle
  if (aufgabe.thema === 'daten' && aufgabe.bild && Array.isArray(aufgabe.bild.werte) && teil) {
    const ws = aufgabe.bild.werte, mn = Math.min(...ws), mx = Math.max(...ws), rand = [ws[0], ws[ws.length - 1]];
    const zt = (x) => String(x).replace('-', '−').replace('.', ',');
    if (/^Spannweite/.test(ttx)) {
      if (gleich(w, mx)) return { typ: 'spannweite-max', text: 'Spannweite = Maximum − Minimum.' };
      if (gleich(w, mx + mn) && mn !== 0) return mn < 0 && gleich(w, mx - Math.abs(mn))
        ? { typ: 'spannweite-minusminus', text: `${zt(mx)} − (${zt(mn)}): Minus minus wird plus.` }
        : { typ: 'spannweite-summe', text: 'Spannweite = Maximum − Minimum. Abziehen, nicht zusammenzählen.' };
      if (mn < 0 && gleich(w, mx - Math.abs(mn))) return { typ: 'spannweite-minusminus', text: `${zt(mx)} − (${zt(mn)}): Minus minus wird plus.` };
    }
    if (/^Minimum/.test(ttx) && mn < 0 && !gleich(w, mn)) {
      const ohne = Math.min(...ws.filter(x => x >= 0));
      if (gleich(w, Math.abs(mn)) || gleich(w, ohne)) return { typ: 'daten-min-ohne-minus', text: 'Zahlen mit Minus sind kleiner als 0. Je größer die Zahl nach dem Minus, desto kleiner.' };
    }
    if (/^(Minimum|Maximum)/.test(ttx) && !gleich(w, ziel) && rand.some(x => gleich(w, x)))
      return { typ: 'daten-erster-letzter', text: `Schau jede Zahl an. Die ${/^Minimum/.test(ttx) ? 'kleinste' : 'größte'} steht nicht immer am Anfang oder am Ende.` };
  }
  // Säulendiagramm ablesen (Auftrag 54)
  if (aufgabe.thema === 'diagramm' && aufgabe.bild && Array.isArray(aufgabe.bild.werte) && teil) {
    const ws = aufgabe.bild.werte;
    if (Array.isArray(teil.unterschied)) {
      const [a, b] = teil.unterschied;
      if (gleich(w, ws[a] + ws[b])) return { typ: 'diagramm-summe-statt-unterschied', text: '„Wie viele mehr“ heißt abziehen: größere Zahl minus kleinere.' };
    }
    if (Number.isInteger(teil.saeule) && !gleich(w, ziel)) {
      const i = teil.saeule;
      if ([ws[i - 1], ws[i + 1]].some(x => x != null && gleich(w, x))) return { typ: 'diagramm-nachbar', text: 'Das ist die Säule daneben. Fahr von der richtigen Säule oben nach links zur Achse.' };
      if (gleich(Math.abs(w - ziel), 1)) return { typ: 'diagramm-strich', text: 'Zähl die Linien noch einmal von 0 nach oben.' };
    }
  }

  // Prozent mit Formel (Auftrag 30): ohne : 100, G und p vertauscht, Rabatt statt neuer Preis
  if (aufgabe.generator === 'prozent-formel') {
    const gp = pfGp(aufgabe);
    if (gp) {
      const [G, p] = gp;
      if (/^G =\s*$/.test(ttx) && gleich(w, p)) return PF_VERTAUSCHT;
      if (/^p =\s*$/.test(ttx) && gleich(w, G)) return PF_VERTAUSCHT;
      // Auftrag 54: p gesucht (1 % = G : 100, p = W : 1 %) und G gesucht (1 % = W : p, G = 1 % · 100)
      const Wr = G * p / 100, eins = G / 100;
      if (/^p = W : 1 %/.test(ttx) && !gleich(w, p)) {
        if (gleich(w, Wr * eins)) return { typ: 'formel-p-mal-statt-geteilt', text: 'p = W : 1 %. Teilen, nicht mal.' };
        if (gleich(w, Wr / G)) return { typ: 'formel-p-w-durch-g', text: 'Teile W durch 1 %, nicht durch G.' };
      }
      if (/^1 % = W : p/.test(ttx) && !gleich(w, eins) && gleich(w, Wr * p)) return { typ: 'formel-g-w-mal-p', text: '1 % = W : p. Teilen, nicht mal.' };
      if (/^G = 1 % · 100/.test(ttx) && !gleich(w, G) && gleich(w, eins)) return { typ: 'formel-g-ist-1prozent', text: 'Das ist 1 %. G sind 100 %: mal 100.' };
      if (/W = G/.test(ttx) && gleich(w, G * p)) return { typ: 'formel-ohne-100', text: 'Hast du durch 100 geteilt?' };
      // Auftrag 47: 1 % = G : 100 mit falschem Komma; mal p ohne : 100
      if (/^1 % = G : 100/.test(ttx) && !gleich(w, G / 100) && ziffernGleich(w, G / 100)) return { typ: 'formel-1prozent', text: 'Durch 100: Das Komma rutscht zwei Stellen nach links.', tafel: { x: G, mal: false, stellen: 2 } };
      if (/^1 % = G : 100/.test(ttx) && gleich(w, G)) return { typ: 'formel-1prozent', text: 'Durch 100: Das Komma rutscht zwei Stellen nach links.', tafel: { x: G, mal: false, stellen: 2 } };
      if (/1 % · p/.test(ttx) && gleich(w, G * p)) return { typ: 'formel-ohne-100', text: 'Erst 1 %: G : 100. Dann mal p.' };
      if (/^Neuer Preis/.test(ttx) && gleich(w, G * p / 100)) return { typ: 'formel-rabatt-statt-preis', text: 'Das ist der Rabatt. Wie viel kostet es jetzt? G − Rabatt.' };
    }
  }

  // Neuer Preis (Auftrag 53): 1 % statt G genommen (1 % − W, auch als Betrag, oder 1 % + W); negative Preise
  if (/^(Neuer Preis|Rabatt W)/.test(ttx)) {
    const sch = Array.isArray(aufgabe.schritte) ? aufgabe.schritte : [];
    const s1 = sch.find(x => /^1 %/.test(String(x.text || ''))), sW = sch.find(x => /^Rabatt W/.test(String(x.text || '')));
    if (/^Neuer Preis/.test(ttx) && s1 && sW && Number.isFinite(s1.wert) && Number.isFinite(sW.wert) && !gleich(w, ziel)) {
      const eins = s1.wert, W = sW.wert, nah = (x) => Math.abs(w - x) <= 0.011 + 1e-9;
      if (nah(eins - W) || nah(W - eins) || nah(eins + W)) {
        const G = Math.round((ziel + W) * 100) / 100, gT = Number.isInteger(G) ? String(G) : G.toFixed(2).replace('.', ',');
        return { typ: 'formel-1prozent-statt-g', text: `G ist der Preis vom Anfang: G = ${gT} €. Nicht 1 %. Rechne G − W.` };
      }
    }
    if (w < 0) return { typ: 'formel-preis-negativ', text: 'Ein Preis ist nie kleiner als 0. Schau, welche Zahlen du abziehst.' };
  }

  // Mal 10 / durch 10 (Auftrag 36), auch im Dreierblock und bei festen Aufgaben
  if (aufgabe.thema === 'mal-10' || /block-mal10/.test(aufgabe.generator || '')) {
    const f = mal10Fehler(aufgabe.rechnung, w, ziel);
    if (f) return f;
  }
  // Einmaleins geteilt (Auftrag 36): über die Malfolge, ohne das Ergebnis zu verraten
  if (aufgabe.thema === 'einmaleins') {
    const g = /^\s*(\d+)\s*:\s*(\d+)\s*=?\s*$/.exec(String(aufgabe.rechnung || ''));
    if (g) { const p = Number(g[1]), a = Number(g[2]); return { typ: 'einmaleins-geteilt', text: `Welche Zahl mal ${a} gibt ${p}? Zähl in ${a}er-Schritten: ${[a, 2 * a, 3 * a].filter(x => x < p).slice(0, 3).join(', ')}, … bis ${p}. Wie viele Schritte?`, loesung: `${a} · ${p / a} = ${p} → ${p} : ${a} = ${p / a}` }; }
  }

  // Radius aus Durchmesser: Rechenweg steht nicht in der Frage, Tipp erst nach einem Fehler
  if (teil && /^Radius\b/.test(teil.text || '')) {
    if (gleich(w, 2 * ziel)) return { typ: 'kugel-d-statt-r', text: 'Das ist der Durchmesser. Der Radius ist halb so lang.' };
    return { typ: 'radius', text: 'Der Radius geht von der Mitte bis zum Rand. Das ist der halbe Durchmesser.' };
  }

  // Potenz: 5² mit 10 beantwortet
  const pot = potenzWert(aufgabe.rechnung);
  if (pot && gleich(w, pot.basis * pot.exp) && !gleich(w, pot.wert)) {
    return { typ: 'potenz-mal', text: `Hoch ${pot.exp} heißt: ${Array(pot.exp).fill(pot.basis).join(' · ')}, nicht ${pot.basis} · ${pot.exp}.` };
  }

  // Hoch 3: Endergebnis = Zwischenergebnis (erst zweimal malgenommen)
  const t3 = teil ? teil.text || '' : aufgabe.rechnung || '';
  if (/³\s*=?\s*$/.test(t3) && ziel > 1) {
    const b = Math.round(Math.cbrt(ziel));
    if (b ** 3 === ziel && gleich(w, b * b)) return { typ: 'potenz-zweimal', text: 'Du hast erst zweimal malgenommen. Hoch 3 heißt dreimal.' };
  }

  const bild = aufgabe.bild || {};
  const nah = (a, b) => Math.abs(a - b) <= Math.max(Math.abs(b) * 0.01, 0.05);
  const ttext = teil ? teil.text || '' : '';
  const koerper = ['zylinder', 'kegel', 'pyramide'].includes(aufgabe.thema);
  const schritte = aufgabe.schritte || [];
  const vorher = teil ? schritte[schritte.indexOf(teil) - 1] : null;

  // Quader mit ausgeschnittenem Kegel (Auftrag 43): zusammengezählt statt abgezogen, Drittel vergessen
  if (aufgabe.thema === 'zusammengesetzt' && teil && teil.wert != null && bild.a) {
    const p = parseZahl(eingabeText), r = bild.r != null ? bild.r : bild.d / 2;
    const vq = bild.a * bild.b * bild.c, vk = Math.PI * r * r * bild.h / 3;
    if (p.ok && /^V = V_|≈\s*$/.test(ttext) && !nah(p.wert, teil.wert) && nah(p.wert, vq + vk)) return { typ: 'zusammen-statt-abziehen', text: 'Der Kegel ist ausgeschnitten. Er fehlt. Also abziehen.' };
    if (p.ok && /^V_Kegel/.test(ttext) && nah(p.wert, vk * 3)) return { typ: 'kegel-drittel-vergessen', text: 'Das Drittel nicht vergessen! Erst π · r² · h, dann durch 3.' };
    if (p.ok && /^V_Kegel/.test(ttext) && bild.d != null && nah(p.wert, vk * 4)) return { typ: 'd-statt-r', text: 'In der Formel steht r, nicht d. Der Radius ist halb so lang.' };
  }
  // Kreisdiagramm (Auftrag 33): Prozentzahl statt Anzahl eingegeben
  if (aufgabe.thema === 'kreisdiagramm' && teil && /^Wie viele\b/.test(teil.frage || teil.text || '') && aufgabe.bild && aufgabe.bild.gesamt) {
    const p = parseZahl(eingabeText);
    if (p.ok && !gleich(p.wert, teil.wert) && (aufgabe.bild.segmente || []).some(sg => !sg.prozent_versteckt && gleich(sg.prozent, p.wert)))
      return { typ: 'kreis-prozent-statt-anzahl', text: `Gefragt ist die Anzahl: Wie viele von ${aufgabe.bild.gesamt}?` };
  }
  // Abgeschnitten statt gerundet (Körper-Baukästen mit genau): 50,26 statt 50,27 oder Ergebnis aus abgeschnittenen Zahlen
  if (teil && teil.genau != null) {
    const p = parseZahl(eingabeText), k = p.ok ? p.nachkomma : 0;
    const ab = (c) => k >= 1 && gleich(p.wert, Math.trunc(c * 10 ** k) / 10 ** k);
    if (p.ok && ([teil.genau, ...(teil.varianten || [])].some(ab) || (teil.abgeschnitten || []).some(c => rundetRichtig(p.wert, k, c))))
      return { typ: 'abgeschnitten', text: 'Runde richtig: Schau auf die nächste Stelle. Oder nimm die ganze Zahl vom Rechner.' };
  }
  if (koerper && teil && teil.wert != null) {
    // Kegel/Pyramide: Drittel vergessen
    if (/Drittel/.test(ttext) && vorher && vorher.wert != null && nah(w, vorher.wert)) {
      if (aufgabe.generator === 'kegel') return { typ: 'kegel-drittel-vergessen', text: 'Das Drittel nicht vergessen! Erst wie Zylinder, dann durch 3.' };
      if (aufgabe.generator === 'pyramide') return { typ: 'drittel-vergessen', text: 'Das Drittel nicht vergessen! Erst A_G (Grundfläche) · h, dann durch 3.' };
      return { typ: 'drittel-vergessen', text: 'Hast du an das Drittel gedacht? Teile durch 3.' };
    }
    if ((aufgabe.generator === 'kegel' || aufgabe.generator === 'pyramide') && /≈\s*$/.test(ttext) && nah(w, teil.wert * 3)) {
      return aufgabe.generator === 'kegel' ? { typ: 'kegel-drittel-vergessen', text: 'Das Drittel nicht vergessen! Erst wie Zylinder, dann durch 3.' } : { typ: 'drittel-vergessen', text: 'Das Drittel nicht vergessen! Erst A_G (Grundfläche) · h, dann durch 3.' };
    }
    if (aufgabe.thema !== 'zylinder' && /\bV\s*[=≈]\s*$/.test(ttext) && nah(w, teil.wert * 3)) {
      return { typ: 'drittel-vergessen', text: aufgabe.thema === 'kegel' ? 'Ein Kegel ist nur ein Drittel. Teile durch 3.' : 'Eine Pyramide ist nur ein Drittel. Teile durch 3.' };
    }
    // Pyramide: Mantel nur 1 Dreieck
    if (aufgabe.thema === 'pyramide' && /A_M/.test(ttext) && nah(w, teil.wert / 4)) {
      return { typ: 'pyramide-ein-dreieck', text: 'Die Pyramide hat 4 Dreiecke außen. A_M = 2a · hₛ.' };
    }
    // Pyramide (Auftrag 42): Mantel mit h statt hₛ
    if (aufgabe.thema === 'pyramide' && /^A_M/.test(ttext) && Array.isArray(aufgabe.gegeben)) {
      const g = (re) => { const x = aufgabe.gegeben.find(e => re.test(e.name)); return x ? Number(x.wert) : null; };
      const pa = g(/^Seite a/), ph = g(/^Höhe h$/);
      if (pa != null && ph != null && nah(w, 2 * pa * ph) && !nah(w, teil.wert)) return { typ: 'pyramide-h-statt-hs', text: 'Für A_M (Mantel) brauchst du hₛ, die Höhe außen. Nicht h.' };
    }
    const r = bild.r != null ? bild.r : bild.d != null ? bild.d / 2 : null;
    if (r != null) {
      // Kegel: Mantel mit h statt s
      if (aufgabe.thema === 'kegel' && /A_M/.test(ttext) && bild.h != null && nah(w, Math.PI * r * bild.h)) {
        return { typ: 'kegel-h-statt-s', text: 'Für A_M (Mantel) brauchst du s, die schräge Linie außen.' };
      }
      // Oberfläche: Zahl der Kreise
      if (/A_O/.test(ttext) && aufgabe.thema === 'kegel' && nah(w, teil.wert + Math.PI * r * r)) {
        return { typ: 'kegel-zwei-kreise', text: 'Ein Kegel hat nur einen Kreis: unten.' };
      }
      if (/A_O/.test(ttext) && aufgabe.thema === 'zylinder' && nah(w, teil.wert - Math.PI * r * r)) {
        return { typ: 'zylinder-ein-kreis', text: 'Ein Zylinder hat zwei Kreise: Boden und Deckel.' };
      }
      // Mit d statt r gerechnet
      if (bild.d != null && ((/A_G/.test(ttext) && nah(w, teil.wert * 4)) || (/A_M/.test(ttext) && aufgabe.thema !== 'pyramide' && nah(w, teil.wert * 2)) ||
        (/^r²/.test(ttext) && gleich(w, bild.d * bild.d)))) {
        return { typ: 'd-statt-r', text: 'Schau nochmal: In der Formel steht r, nicht d.' };
      }
    }
  }

  // Kugel: mit d statt r gerechnet
  if (aufgabe.thema === 'kugel' && bild.d && teil && teil.wert != null) {
    const r = bild.d / 2, d = bild.d;
    const text = teil.text || '';
    const dStattR =
      (gleich(teil.wert, r) && gleich(w, d)) ||
      (/r²/.test(text) && gleich(teil.wert, r * r) && gleich(w, d * d)) ||
      (/r³/.test(text) && gleich(teil.wert, r ** 3) && gleich(w, d ** 3));
    if (dStattR) return { typ: 'kugel-d-statt-r', text: 'Schau nochmal: In der Formel steht r, nicht d.' };
  }

  // Kugel-Volumen ohne 4/3
  if (aufgabe.thema === 'kugel' && teil && /4\s*[÷/]\s*3/.test(teil.text || '')) {
    const nah = (a, b) => Math.abs(a - b) <= Math.abs(b) * 0.01;
    if (nah(w, teil.wert * 3 / 4) || nah(w, teil.wert * 3)) {
      return { typ: 'kugel-ohne-4-3', text: 'Hast du an 4 ÷ 3 gedacht?' };
    }
  }

  // Rabatt: Ersparnis statt neuem Preis
  if (aufgabe.typ === 'mehrfrage' && teil && /(bezahl|kostet)/i.test(teil.frage || '')) {
    const spar = (aufgabe.fragen || []).find(f => f !== teil && /spar/i.test(f.frage) && f.wert != null);
    if (spar && gleich(w, spar.wert) && !gleich(w, teil.wert)) {
      return { typ: 'rabatt-ersparnis', text: 'Das ist, was man spart. Was kostet es dann?' };
    }
  }
  if (aufgabe.typ === 'schritte' && teil && /(neuer preis|bezahl|kostet)/i.test(teil.text || '')) {
    const spar = (aufgabe.schritte || []).find(s => s !== teil && s.wert != null && /spar/i.test(s.text || ''));
    if (spar && gleich(w, spar.wert)) {
      return { typ: 'rabatt-ersparnis', text: 'Das ist, was man spart. Was kostet es dann?' };
    }
  }

  // Minus-Zahlen: richtiger Betrag, falsches Vorzeichen
  if (ziel !== 0 && gleich(w, -ziel)) {
    const text = aufgabe.geschichte
      ? 'Fast! Hat die Person am Ende Geld oder Schulden?'
      : 'Fast! Ist das am Ende Geld oder Schulden?';
    return { typ: 'vorzeichen', text };
  }

  // Runden: richtige Stelle, aber nicht gerundet (abgeschnitten)
  if ((teil && teil.runden) || aufgabe.thema === 'runden') {
    const d = aufgabe.generator === 'runden' ? aufgabe.parameter[1] : teil && teil.runden != null ? teil.runden : 1;
    const stelle = d === 0 ? 'die 1. Stelle nach dem Komma' : `die ${d + 1}. Stelle nach dem Komma`;
    return { typ: 'runden', text: `Schau auf ${stelle}. 5 bis 9 heißt aufrunden.` };
  }

  return null;
}

// ---------- Fehler genauer einordnen (Lernplattform, Okay Vater 14.11.) ----------
// Nur für das Protokoll (versuch.fehler). Der gezeigte Tipp bleibt der alte, außer bei den drei Runden-Werten in NEUE_TIPPS.
export const NEUE_TIPPS = {
  'runden-als-ziffer': 'Auf eine Stelle heißt: eine Ziffer nach dem Komma bleibt stehen. Die Eins gehört nicht in die Antwort.',
  'runden-null': 'Zähl die Stellen nach dem Komma ab, auch die Null.',
  'runden-uebertrag': 'Aus 9 wird 0, die Stelle davor wird eins größer: 19,96 → 20,0.'
};
// Dezimalzahl als Ziffern (ohne Rundungsfehler): '35,8794' → { i: '35', f: '8794', m: 4 }
function dezVon(s) {
  const t = String(s == null ? '' : s).replace(/\s+/g, '').replace(/[−–]/g, '-').replace(',', '.');
  if (!/^\d+(\.\d+)?$/.test(t)) return null;
  const [i, f = ''] = t.split('.');
  return { i, f, m: f.length };
}
const dezWert = (i, f) => Number(`${i}.${f || '0'}`);
function dezGeschnitten(x, k) { return k >= x.m ? { i: x.i, f: x.f } : { i: x.i, f: x.f.slice(0, k) }; }
function dezGerundet(x, k) {
  if (k >= x.m) return { i: x.i, f: x.f };
  let q = BigInt(x.i + x.f.slice(0, k)) + (Number(x.f[k]) >= 5 ? 1n : 0n);
  const s = q.toString().padStart(k + 1, '0');
  return { i: k ? s.slice(0, -k) : s, f: k ? s.slice(-k) : '' };
}
const dezZahl = (d) => dezWert(d.i, d.f);
// Runden-Regeln (Abschnitt 1). x = Zahl vor dem Runden (Text), n = verlangte Stellen. Gibt die Liste der passenden Werte zurück.
export function rundenArten(xText, n, eingabeText) {
  const x = dezVon(xText), p = parseZahl(eingabeText);
  if (!x || !p.ok || !Number.isInteger(n) || n < 0) return [];
  const w = p.wert, k = p.nachkomma, richtig = dezZahl(dezGerundet(x, n));
  if (gleich(w, richtig)) return [];
  const treffer = new Set();
  if (k < n && (gleich(w, dezZahl(dezGerundet(x, k))) || gleich(w, dezZahl(dezGeschnitten(x, k))))) treffer.add('runden-zu-frueh');
  if (n >= 1 && gleich(w, Number(`${x.i}.${n}`))) treffer.add('runden-als-ziffer');
  if (k === x.m && gleich(Math.abs(w - dezWert(x.i, x.f)), 10 ** -x.m)) treffer.add('runden-hochgezaehlt');
  if (x.m > n) {
    const ab = dezZahl(dezGeschnitten(x, n)), dahinter = Number(x.f[n]);
    if (dahinter <= 4 && gleich(w, ab + 10 ** -n)) treffer.add('runden-auf-statt-ab');
    if (dahinter >= 5 && gleich(w, ab)) treffer.add('runden-ab-statt-auf');
    if (dahinter >= 5) {
      const D = x.i + x.f.slice(0, n);
      if (/9$/.test(D) && [D.slice(0, -1) + '0', D.replace(/9+$/, (m) => '0'.repeat(m.length))].some(D2 => gleich(w, Number(D2) / 10 ** n))) treffer.add('runden-uebertrag');
    }
  }
  for (const b of [dezGerundet(x, n), dezGeschnitten(x, n)]) {
    for (let j = 0; j < b.f.length; j++) if (b.f[j] === '0' && gleich(w, dezWert(b.i, b.f.slice(0, j) + b.f.slice(j + 1)))) treffer.add('runden-null');
  }
  if (k > n && (gleich(w, dezWert(x.i, x.f)) || gleich(w, dezZahl(dezGeschnitten(x, k))) || gleich(w, dezZahl(dezGerundet(x, k))))) treffer.add('runden-nicht-gerundet');
  return [...treffer];
}
const ziffernVon = (s) => String(s).replace(/[^0-9]/g, '');
const zahlZiffern = (z) => ziffernVon(String(Math.round(Math.abs(z) * 1e6) / 1e6)).replace(/^0+/, '');
// Allgemeine Regeln (Abschnitt 2), ohne Tastenmuster
export function allgemeineArten(w, ziel, andere = [], eingabeText = '') {
  const t = new Set();
  if (gleich(w, ziel)) return [];
  if (ziel !== 0 && w !== 0) for (const f of [10, 100, 1000]) if (Math.abs(w - ziel * f) < 1e-9 * Math.max(1, Math.abs(ziel * f)) || Math.abs(w - ziel / f) < 1e-9 * Math.max(1, Math.abs(ziel))) t.add('komma-verschoben');
  if (andere.some(v => Number.isFinite(v) && !gleich(v, ziel) && gleich(w, v))) t.add('anderer-teil');
  if (gleich(Math.abs(w - ziel), 1)) t.add('um-eins');
  // Entscheidung der Eltern 15.11. (LK-077): um-eins geht vor knapp
  if (ziel !== 0 && Math.abs(w - ziel) < Math.abs(ziel) * 0.01 && !t.has('um-eins')) t.add('knapp');
  const a = ziffernVon(eingabeText).replace(/^0+/, ''), b = zahlZiffern(ziel);
  if (a.length >= 2 && a !== b && a.length === b.length && [...a].sort().join('') === [...b].sort().join('')) t.add('zahlendreher');
  return [...t];
}
// Tastenmuster: höchstens zwei verschiedene Ziffern, die sich wiederholen (55, 545, 2222). Ohne 0, damit runde Zahlen wie 100 nicht zählen.
export function istTastenmuster(eingabeText) {
  const z = ziffernVon(eingabeText), v = new Set(z);
  return z.length >= 2 && v.size <= 2 && z.length > v.size && !v.has('0');
}
// Themen-Regeln (Abschnitt 3)
export function themenArten(aufgabe, teil, w, ziel) {
  const t = new Set();
  if (gleich(w, ziel)) return [];
  const rechnung = String(aufgabe.rechnung || '');
  if (aufgabe.thema === 'einmaleins') {
    const m = /^\s*(\d+)\s*[·×]\s*(\d+)\s*=?\s*$/.exec(rechnung), g = /^\s*(\d+)\s*:\s*(\d+)\s*=?\s*$/.exec(rechnung);
    if (m) {
      const a = Number(m[1]), b = Number(m[2]);
      const nachbar = [(a - 1) * b, (a + 1) * b, a * (b - 1), a * (b + 1)].some(v => gleich(w, v));
      // Nachbaraufgabe liegt immer auch in der Reihe: dann nur „nachbar“
      if (nachbar) t.add('einmaleins-nachbar');
      else if (Number.isInteger(w) && w > 0 && ((w % a === 0 && w / a <= 10) || (w % b === 0 && w / b <= 10))) t.add('einmaleins-reihe');
    } else if (g && (gleich(w, ziel - 1) || gleich(w, ziel + 1))) t.add('einmaleins-nachbar');
  }
  const pot = potenzWert(rechnung);
  if (pot && pot.exp >= 2 && [pot.basis - 1, pot.basis + 1].some(b => gleich(w, b ** pot.exp))) t.add('potenz-nachbarbasis');
  if (aufgabe.thema === 'zylinder' && teil && /^A_M/.test(teil.text || '')) {
    const bild = aufgabe.bild || {}, r = bild.r != null ? bild.r : bild.d != null ? bild.d / 2 : null;
    const nah = (a, b) => Math.abs(a - b) <= Math.max(Math.abs(b) * 0.01, 0.05);
    if (r != null) {
      if (nah(w, 2 * Math.PI * r) || nah(w, Math.PI * r)) t.add('zylinder-hoehe-vergessen');
      if (nah(w, Math.PI * r * r)) t.add('zylinder-grundflaeche-statt-mantel');
    }
  }
  if (aufgabe.thema === 'minus-zahlen' && rechnung && !/[()]/.test(rechnung)) {
    const s = rechnung.replace(/[−–]/g, '-').replace(/=.*$/, '');
    const terme = [...s.matchAll(/([+-])?\s*(\d+(?:[.,]\d+)?)/g)].map(m => (m[1] === '-' ? -1 : 1) * Number(m[2].replace(',', '.')));
    if (terme.length >= 2 && terme.some(v => v < 0)) {
      const summe = terme.reduce((x, v) => x + Math.abs(v), 0);
      if (gleich(Math.abs(w), summe)) t.add('minus-betraege');
    }
  }
  return [...t];
}
// Zahl vor dem Runden: Runden-Aufgabe (parameter[0]), Dreierblock (Zahl im Fragetext), sonst der Schritt davor
export function rundenXVon(aufgabe, teil) {
  if (aufgabe.generator === 'runden' && Array.isArray(aufgabe.parameter)) return [String(aufgabe.parameter[0])];
  const ft = teil && /^\s*([\d.,]+)\s*≈/.exec(String(teil.frage || ''));
  if (ft) return [ft[1]];
  const fr = !teil && /^\s*([\d.,]+)\s*≈/.exec(String(aufgabe.rechnung || ''));
  if (fr) return [fr[1]];
  const sch = Array.isArray(aufgabe.schritte) ? aufgabe.schritte : [];
  const i = teil ? sch.indexOf(teil) : -1, v = i > 0 ? sch[i - 1] : null;
  return v && Number.isFinite(v.wert) ? [String(v.wert)] : [];
}
// Neuer, genauerer Wert für versuch.fehler oder null (= alter Wert bleibt).
// alt = Ergebnis von erkenneFehler. ctx: { x: weitere Zahlen vor dem Runden (Text), andere: Soll der anderen Felder }
// Reihenfolge: vorhandener Typ > Themen-Regel > Runden-Regel > allgemeine Regel > Tastenmuster; zwei Treffer gleichen Ranges → alter Wert.
export function feinerFehler(aufgabe, teil, eingabeText, alt, ctx = {}) {
  if (alt && alt.typ !== 'runden') return null;
  const p = parseZahl(eingabeText);
  if (!p.ok) return null;
  const w = p.wert, ziel = teil ? teil.wert : aufgabe.antwort && aufgabe.antwort.wert;
  if (!Number.isFinite(ziel) || gleich(w, ziel)) return null;
  const eins = (l) => (l.length === 1 ? l[0] : l.length > 1 ? false : undefined);
  let r = eins(themenArten(aufgabe, teil, w, ziel));
  if (r !== undefined) return r || null;
  if (alt && alt.typ === 'runden') {
    const fq = String(aufgabe.frage || '');
    const n = aufgabe.generator === 'runden' ? aufgabe.parameter[1] : teil && teil.runden != null ? teil.runden
      : /ganze Zahl/.test(fq) ? 0 : /auf (\d) Stellen/.test(fq) ? Number(/auf (\d) Stellen/.exec(fq)[1]) : 1;
    const xs = [...new Set([...rundenXVon(aufgabe, teil), ...(ctx.x || [])].map(String))];
    const arten = new Set(xs.flatMap(x => rundenArten(x, n, eingabeText)));
    r = eins([...arten]);
    if (r !== undefined) return r || null;
  }
  r = eins(allgemeineArten(w, ziel, ctx.andere || [], eingabeText));
  if (r !== undefined) return r || null;
  return istTastenmuster(eingabeText) ? 'tastenmuster' : null;
}

// ---------- Spielzeit ----------

export const BASIS_SEKUNDEN = 180;

// Spielzeit-Regeln. Werte in Minuten (eine Nachkommastelle), Anteile 1 = alles, 0,5 = Hälfte, 0 = nichts.
// Werden in der Eltern-App eingestellt; ohne Einstellung gelten diese Standardwerte.
export const SPIELZEIT_STANDARD = Object.freeze({ staffel: Object.freeze([1, 1.5, 2, 2.5]), zweit: 0.5, rechner: 0.5, hilfe: 0.5, basisMin: 3, kopf: 1.5,
  muehe: Object.freeze({ kurz: 0.5, normal: 1, lang: 1.5, schwer: 2 }), bonus: 1.5, durchklick: false, hilfeAb: 0 });
// Lohn nach Mühe (Auftrag 18): Faktor je Aufgabenart, Bonus bei der Wiederholung nach dem Durchklick-Hinweis,
// Sperre für „Hilf mir“ am Anfang jedes Schritts (Sekunden)
export const MUEHE_GRUPPEN = ['kurz', 'normal', 'lang', 'schwer'];
export const MUEHE_FAKTOREN = [0.25, 0.5, 0.75, 1, 1.5, 2, 3];
export const BONUS_FAKTOREN = [1, 1.25, 1.5, 2];
export const HILFE_AB = [0, 10, 20, 30];
const ANTEILE = [0, 0.5, 1];
// Kopf-Bonus: Rechner wäre erlaubt, wurde aber nicht benutzt (1 = aus)
export const KOPF_FAKTOREN = [1, 1.25, 1.5, 2];

function minutenWert(x, standard, max) {
  const n = Number(x);
  if (!Number.isFinite(n)) return standard;
  return Math.round(Math.min(max, Math.max(0, n)) * 10) / 10;
}

export function spielzeitRegeln(r) {
  const S0 = SPIELZEIT_STANDARD;
  if (!r || typeof r !== 'object') r = {};
  const staffel = S0.staffel.map((w, i) => minutenWert(Array.isArray(r.staffel) ? r.staffel[i] : undefined, w, 10));
  const m = r.muehe && typeof r.muehe === 'object' ? r.muehe : {};
  return {
    staffel,
    muehe: Object.fromEntries(MUEHE_GRUPPEN.map(g => [g, MUEHE_FAKTOREN.includes(m[g]) ? m[g] : S0.muehe[g]])),
    bonus: BONUS_FAKTOREN.includes(r.bonus) ? r.bonus : S0.bonus,
    durchklick: typeof r.durchklick === 'boolean' ? r.durchklick : S0.durchklick,
    hilfeAb: HILFE_AB.includes(r.hilfeAb) ? r.hilfeAb : S0.hilfeAb,
    zweit: ANTEILE.includes(r.zweit) ? r.zweit : S0.zweit,
    rechner: ANTEILE.includes(r.rechner) ? r.rechner : S0.rechner,
    hilfe: ANTEILE.includes(r.hilfe) ? r.hilfe : S0.hilfe,
    basisMin: minutenWert(r.basisMin, S0.basisMin, 15),
    kopf: KOPF_FAKTOREN.includes(r.kopf) ? r.kopf : S0.kopf,
    ...(gruppenVon(r.gruppen) ? { gruppen: gruppenVon(r.gruppen) } : {})
  };
}
// Auftrag 52: Mühe-Gruppe je Thema für ein Kind festlegen (spielzeit.gruppen { thema: gruppe }).
// Gilt nicht für Detektiv-Aufgaben und nicht für die Form gpw („Was ist G, p und W?“ bleibt kurz).
function gruppenVon(g) {
  if (!g || typeof g !== 'object' || Array.isArray(g)) return null;
  const ok = Object.entries(g).filter(([k, v]) => /^[a-z0-9-]{1,40}$/.test(k) && MUEHE_GRUPPEN.includes(v));
  return ok.length ? Object.fromEntries(ok.sort(([a], [b]) => a.localeCompare(b))) : null;
}

export function minutenFuerPosition(pos, regeln = SPIELZEIT_STANDARD) {
  const st = regeln.staffel;
  if (pos <= 3) return st[0];
  if (pos <= 6) return st[1];
  if (pos <= 9) return st[2];
  return st[3];
}

// Kurzer Text für einen Anteil: „die halbe Spielzeit“ usw.
export function anteilText(a) {
  return a >= 1 ? 'die volle Spielzeit' : a > 0 ? 'die halbe Spielzeit' : 'keine Spielzeit';
}

// Mühe-Gruppe einer Aufgabe (Auftrag 18). umformen: in Schritten umgeformt.
const DICHTE_GRUPPE = { rho: 'normal', umrechnen: 'normal', quader: 'lang', 'masse-volumen': 'lang', vergleich: 'lang', verhaeltnis: 'lang', gewichtskraft: 'schwer' };
export function muehGruppe(a, { umformen = false, gruppen = null } = {}) {
  if (!a) return 'normal';
  const fest = gruppen && a.typ !== 'detektiv' && a.form !== 'gpw' && gruppen[a.thema];
  if (fest) return fest;
  const g = String(a.generator || '');
  if (a.thema === 'dichte' && DICHTE_GRUPPE[a.variante]) return DICHTE_GRUPPE[a.variante];
  if (a.thema === 'formelsammlung') return 'kurz';                         // „Finde es“ (Auftrag 40)
  if (a.form === 'gpw') return 'kurz';                                      // „Was ist G, p und W?“ (Auftrag 47)
  if (a.thema === 'quader') return 'normal';                               // Quader-Volumen (Auftrag 43)
  if (a.thema === 'trig-mix') return a.form === 'taste' ? 'kurz' : 'normal';  // Auftrag 70
  if (a.thema === 'trig-weg') return (a.stufe || 1) <= 1 ? 'kurz' : (a.stufe || 1) === 2 ? 'normal' : 'lang';  // Lösungsweg (22.11.)
  if (a.thema === 'quadr-funktionen' || a.thema === 'quadr-gleichungen') return a.form === 'form' ? 'kurz' : ['pqrund', 'sache', 'ergaenzung'].includes(a.form) ? 'lang' : 'normal'; // 24.11.
  if (a.thema === 'daten' || a.thema === 'diagramm' || istTrig(a)) return (a.stufe || 1) >= 2 ? 'normal' : 'kurz'; // Auftrag 54, 55, 69
  if (KOERPER.includes(a.thema) || a.typ === 'detektiv' || a.modus === 'knobeln') return 'schwer';
  if (a.typ === 'auswahl') return 'normal';
  if (a.fach === 'physik' && a.geschichte) return 'schwer';                 // Physik-Geschichten
  if (umformen) return 'lang';                                              // „In Schritten umformen“
  if (a.bild && a.bild.linien) return 'lang';                               // „Gleich viel gefärbt“
  if (g.startsWith('block') || a.typ === 'bruch') return 'kurz';
  if (g === 'zehnerpotenz') return a.stufe === 1 ? 'kurz' : 'normal';       // schreiben / rechnen
  if (g === 'einheiten') return 'kurz';
  if (g === 'einheit') return (a.stufe || 1) >= 3 || a.form === 'alltag' ? 'normal' : 'kurz';   // Auftrag 80
  if (g === 'zeit') return a.form === 'spanne' || a.form === 'ende' ? 'normal' : 'kurz';
  if (g === 'gleichung') return a.stufe === 1 ? 'kurz' : 'normal';
  if (g === 'formel-umstellen' || a.typ === 'formel') return 'normal';
  if (['mehrfrage', 'zuordnung'].includes(a.typ)) return 'lang';
  if (a.typ === 'schritte' && a.thema !== 'potenzen') return 'lang';
  if (a.geschichte && a.geschichte.length > 120) return 'lang';
  if (a.typ === 'zahl' && !a.geschichte && a.thema !== 'prozent' && !a.fach) return 'kurz';
  return 'normal';
}
export const muehFaktor = (a, regeln = SPIELZEIT_STANDARD, opts) => ((regeln.muehe || SPIELZEIT_STANDARD.muehe)[muehGruppe(a, { ...(opts || {}), gruppen: regeln.gruppen || null })] ?? 1);

// ergebnis: 'erst' | 'zweit' | 'loesung'; strafe: 'keine' | 'halb' | 'null'
// muehe: Faktor je Aufgabenart; zweitVoll: 2. Versuch ohne zu schnelle Eingaben (volle Zeit); bonus: Faktor bei der Wiederholung
export function sekundenFuerAufgabe({ ergebnis, serienPos, strafe = 'keine', rechnerHalb = false, hilfe = false, langHalb = false, kopf = false, regeln = SPIELZEIT_STANDARD, muehe = 1, zweitVoll = false, bonus = 1 }) {
  let min = minutenFuerPosition(serienPos, regeln) * muehe * bonus;
  if (kopf) min *= regeln.kopf ?? SPIELZEIT_STANDARD.kopf; // im Kopf gerechnet, obwohl der Rechner erlaubt war
  if (rechnerHalb) min *= regeln.rechner;
  if (langHalb) min *= 0.5; // „Mehr Hilfe“ (langer Hinweis) in Stufe 2
  if (hilfe) min *= regeln.hilfe ?? SPIELZEIT_STANDARD.hilfe;
  if (ergebnis === 'zweit') { if (!zweitVoll) min *= regeln.zweit; }
  else if (ergebnis !== 'erst') min = 0;
  if (strafe === 'halb') min /= 2;
  if (strafe === 'null') min = 0;
  return Math.round(min * 60);
}

// n = wievieltes Verlassen heute (1, 2, 3 …)
export function strafeFuerVerlassen(n) {
  if (n <= 0) return 'keine';
  if (n <= 2) return 'halb';
  return 'null';
}

export function tagKey(d = new Date()) {
  const p = n => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

export function stundenSlot(d = new Date()) {
  return `${tagKey(d)}-${String(d.getHours()).padStart(2, '0')}`;
}

// Gibt den Slot zurück, wenn jetzt Basiszeit abgeholt werden darf, sonst null.
export function basisSlotJetzt(now, einstellungen, letzterSlot) {
  const h = now.getHours();
  const von = einstellungen.basisVon ?? 14, bis = einstellungen.basisBis ?? 21;
  if (h < von || h >= bis) return null;
  const slot = stundenSlot(now);
  return slot === letzterSlot ? null : slot;
}

export function formatZeit(sek) {
  sek = Math.max(0, Math.round(sek));
  const m = Math.floor(sek / 60), s = sek % 60;
  return `${m}:${String(s).padStart(2, '0')}`;
}

export function formatMinuten(sek) {
  const min = sek / 60;
  const t = Number.isInteger(min) ? String(min) : min.toFixed(1).replace('.', ',');
  return `${t} Min.`;
}

// ---------- Aufgabenauswahl ----------

export const MUSTER = ['aufwaermen', 'thema', 'thema', 'text', 'thema', 'abschluss', 'bonus'];

const AUFWAERM_THEMEN = ['potenzen', 'reihenfolge', 'bruch-bild', 'zuordnung', 'prozent'];

export function passtKategorie(a, kategorie, thema) {
  // Fehler-Detektiv nur über den eigenen Platz (höchstens 1 pro 10 Aufgaben, siehe app.js)
  if (a.typ === 'detektiv' || kategorie === 'detektiv') return kategorie === 'detektiv' && a.typ === 'detektiv' && !a.bonus;
  switch (kategorie) {
    case 'aufwaermen': return !a.bonus && AUFWAERM_THEMEN.includes(a.thema) && a.stufe <= 2 && a.thema !== thema;
    case 'thema': return !a.bonus && a.thema === thema;
    case 'text': return !a.bonus && !!a.geschichte && !KOERPER.includes(a.thema);
    case 'abschluss': return !a.bonus && (a.thema === 'runden' || a.thema === 'kugel');
    case 'bonus': return !!a.bonus;
    case 'struktur': return !a.bonus && !KOERPER.includes(a.thema) && (['schritte', 'zuordnung', 'bruch'].includes(a.typ) || (a.typ === 'mehrfrage' && !!a.bild));
    default: return !a.bonus;
  }
}

// statistik: { [id]: { gesehen, zuletzt (Zähler), letztesErgebnis, letzterTag } }
// verlauf: { zaehler, letzteIds: [...], themaZuletzt: { [thema]: { ergebnis, stufe } } }
export function waehleAufgabe(aufgaben, { kategorie, thema, statistik = {}, verlauf = {}, heute, gesperrt = null }, rng = Math.random) {
  const zaehler = verlauf.zaehler || 0;
  const letzte = verlauf.letzteIds || [];
  let pool = aufgaben.filter(a => passtKategorie(a, kategorie, thema));
  if (!pool.length) pool = aufgaben.filter(a => !a.bonus);
  if (!pool.length) pool = aufgaben.slice();
  // Nach „Zeig mir die Lösung“ (Auftrag 32): dieselbe Aufgabe erst nach 20 Minuten Übungszeit
  if (gesperrt && gesperrt.size) { const o = pool.filter(a => !gesperrt.has(a.id)); if (o.length) pool = o; }
  // nicht direkt wiederholen
  const ohneLetzte = pool.filter(a => !letzte.slice(-4).includes(a.id));
  if (ohneLetzte.length) pool = ohneLetzte;

  // Nach einem Lösungsweg beim Thema: leichter weitermachen
  const tz = verlauf.themaZuletzt && verlauf.themaZuletzt[thema];
  if (kategorie === 'thema' && tz && tz.ergebnis === 'loesung') {
    const leichter = pool.filter(a => a.stufe < tz.stufe);
    if (leichter.length) pool = leichter;
  }

  const bewerte = a => {
    const s = statistik[a.id];
    if (!s) return 1000 + rng();                         // noch nie gesehen
    let p = 0;
    if ((s.letztesErgebnis === 'loesung' || s.letztesErgebnis === 'teil') && !s.ersetzt && zaehler - s.zuletzt >= 3) p += 2000; // fällig zur Wiederholung (nicht, wenn schon eine andere Aufgabe derselben Art kam)
    if (s.letzterTag !== heute) p += 500;
    p += Math.min(zaehler - s.zuletzt, 400);              // lange nicht gesehen
    if (s.letztesErgebnis === 'erst') p -= 50;
    return p + rng();
  };
  pool.sort((x, y) => bewerte(y) - bewerte(x));
  return pool[0];
}

export function mischen(arr, rng = Math.random) {
  const a = arr.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

// ---------- Taschenrechner ----------
// Ausdruck mit × ÷ − + ( ) π ² ³ √ und Komma. Gibt Zahl oder null zurück.

const HOCH = '⁰¹²³⁴⁵⁶⁷⁸⁹⁻';
export function rechne(ausdruck) {
  let s = (ausdruck || '').replace(/\s+/g, '');
  // offene Klammern am Ende schließen (cos(35 = cos(35))
  const offen = (s.match(/\(/g) || []).length - (s.match(/\)/g) || []).length;
  if (offen > 0 && /\(/.test(s)) s += ')'.repeat(offen);
  const tokens = [];
  let i = 0;
  while (i < s.length) {
    const c = s[i];
    if (/[0-9,.]/.test(c)) {
      let j = i;
      while (j < s.length && /[0-9,.]/.test(s[j])) j++;
      const zahl = s.slice(i, j).replace(',', '.');
      if ((zahl.match(/\./g) || []).length > 1) return null;
      tokens.push({ t: 'n', v: Number(zahl) });
      i = j;
    } else if (c === 'π') { tokens.push({ t: 'n', v: Math.PI }); i++; }
    else if (/^(cos|sin|tan)⁻¹/.test(s.slice(i))) { tokens.push({ t: 'fn', f: 'a' + s.slice(i, i + 3) }); i += 5; }   // in Grad (Auftrag 55, 69)
    else if (/^(cos|sin|tan)/.test(s.slice(i))) { tokens.push({ t: 'fn', f: s.slice(i, i + 3) }); i += 3; }
    else if (HOCH.includes(c)) {
      // Hochzahl aus hochgestellten Ziffern (x², x³ und xⁿ): ²³, ⁸, ¹², ⁻³
      let j = i, z = '';
      while (j < s.length && HOCH.includes(s[j])) { z += String(HOCH.indexOf(s[j])).replace('10', '-'); j++; }
      if (!/^-?\d+$/.test(z)) return null;
      tokens.push({ t: 'post', v: Number(z) }); i = j;
    }
    else if (c === '√') { tokens.push({ t: 'wurzel' }); i++; }
    else if ('+−-×÷*/·:'.includes(c)) {
      const op = { '−': '-', '×': '*', '÷': '/', '·': '*', ':': '/' }[c] || c;
      tokens.push({ t: 'op', v: op }); i++;
    } else if (c === '(' || c === ')') { tokens.push({ t: c }); i++; }
    else return null;
  }
  // implizites Mal: 2π, 2(…), π(…), )(
  const mit = [];
  for (const tk of tokens) {
    const prev = mit[mit.length - 1];
    if (prev && (prev.t === 'n' || prev.t === ')' || prev.t === 'post') && (tk.t === 'n' || tk.t === '(' || tk.t === 'wurzel' || tk.t === 'fn')) {
      mit.push({ t: 'op', v: '*' });
    }
    mit.push(tk);
  }
  let pos = 0;
  const peek = () => mit[pos];
  const next = () => mit[pos++];
  function primaer() {
    const tk = next();
    if (!tk) throw 0;
    let v;
    if (tk.t === 'n') v = tk.v;
    else if (tk.t === '(') { v = summe(); if (!next() || mit[pos - 1].t !== ')') throw 0; }
    else if (tk.t === 'op' && tk.v === '-') return -primaer();
    else if (tk.t === 'op' && tk.v === '+') return primaer();
    else if (tk.t === 'wurzel') { const w = primaer(); if (w < 0) throw 0; return Math.sqrt(w); }
    else if (tk.t === 'fn') {
      const x = primaer();
      if (tk.f === 'cos' || tk.f === 'sin' || tk.f === 'tan') {
        if (tk.f === 'tan' && Math.abs(((x % 180) + 180) % 180 - 90) < 1e-9) throw 0;
        return Math.round(Math[tk.f](x * Math.PI / 180) * 1e12) / 1e12;
      }
      if (tk.f === 'atan') return Math.round(Math.atan(x) * 180 / Math.PI * 1e10) / 1e10;
      if (x < -1 || x > 1) throw 0;
      return Math.round(Math[tk.f](x) * 180 / Math.PI * 1e10) / 1e10;
    }
    else throw 0;
    while (peek() && peek().t === 'post') v = v ** next().v;
    return v;
  }
  function produkt() {
    let v = primaer();
    while (peek() && peek().t === 'op' && (peek().v === '*' || peek().v === '/')) {
      const op = next().v, r = primaer();
      v = op === '*' ? v * r : v / r;
    }
    return v;
  }
  function summe() {
    let v = produkt();
    while (peek() && peek().t === 'op' && (peek().v === '+' || peek().v === '-')) {
      const op = next().v, r = produkt();
      v = op === '+' ? v + r : v - r;
    }
    return v;
  }
  try {
    if (!mit.length) return null;
    const v = summe();
    if (pos !== mit.length || !Number.isFinite(v)) return null;
    return v;
  } catch { return null; }
}

export function formatRechnerZahl(v) {
  if (v == null) return 'Fehler';
  let t = Number(v.toPrecision(12)).toString();
  if (/e/.test(t)) t = v.toFixed(6);
  return t.replace('-', '−').replace('.', ',');
}

// ---------- 2048 ----------

export function leeresFeld() { return Array.from({ length: 4 }, () => [0, 0, 0, 0]); }

export function neueKachel(feld, rng = Math.random) {
  const frei = [];
  feld.forEach((z, r) => z.forEach((v, c) => { if (!v) frei.push([r, c]); }));
  if (!frei.length) return null;
  const [r, c] = frei[Math.floor(rng() * frei.length)];
  feld[r][c] = rng() < 0.9 ? 2 : 4;
  return [r, c];
}

function schiebeZeile(zeile) {
  const werte = zeile.filter(v => v);
  const neu = [], merges = [];
  let punkte = 0;
  for (let i = 0; i < werte.length; i++) {
    if (werte[i] === werte[i + 1]) {
      neu.push(werte[i] * 2); punkte += werte[i] * 2; merges.push(neu.length - 1); i++;
    } else neu.push(werte[i]);
  }
  while (neu.length < 4) neu.push(0);
  return { neu, punkte, merges };
}

// richtung: 'links' | 'rechts' | 'hoch' | 'runter'
export function bewege(feld, richtung) {
  const f = feld.map(z => z.slice());
  let punkte = 0, bewegt = false;
  const verschmolzen = [];
  for (let i = 0; i < 4; i++) {
    let zeile;
    if (richtung === 'links') zeile = f[i].slice();
    if (richtung === 'rechts') zeile = f[i].slice().reverse();
    if (richtung === 'hoch') zeile = [f[0][i], f[1][i], f[2][i], f[3][i]];
    if (richtung === 'runter') zeile = [f[3][i], f[2][i], f[1][i], f[0][i]];
    const { neu, punkte: p, merges } = schiebeZeile(zeile);
    punkte += p;
    for (let k = 0; k < 4; k++) {
      let r, c;
      if (richtung === 'links') { r = i; c = k; }
      if (richtung === 'rechts') { r = i; c = 3 - k; }
      if (richtung === 'hoch') { r = k; c = i; }
      if (richtung === 'runter') { r = 3 - k; c = i; }
      if (f[r][c] !== neu[k]) bewegt = true;
      f[r][c] = neu[k];
      if (merges.includes(k)) verschmolzen.push([r, c]);
    }
  }
  return { feld: f, punkte, bewegt, verschmolzen };
}

export function kannBewegen(feld) {
  return ['links', 'rechts', 'hoch', 'runter'].some(r => bewege(feld, r).bewegt);
}

export function hoechsteKachel(feld) {
  return Math.max(...feld.flat());
}

// ---------- Aufgaben aus JSON kontrollieren (Elternbereich, Tools) ----------

export const TYPEN = ['zahl', 'auswahl', 'bruch', 'schritte', 'zuordnung', 'mehrfrage', 'zehnerpotenz', 'formel', 'detektiv'];
export const THEMEN = ['minus-zahlen', 'reihenfolge', 'potenzen', 'bruch-bild', 'zuordnung', 'prozent', 'prozent-baukasten', 'prozent-formel', 'rabatt', 'neuer-preis', 'kreisdiagramm', 'runden', 'kugel', 'einmaleins', 'mal-10', 'zylinder', 'kegel', 'pyramide', 'zehnerpotenzen', 'einheiten', 'gewichtskraft', 'umstellen', 'dichte', 'quader', 'zusammengesetzt', 'daten', 'diagramm', 'kosinus', 'sinus', 'tangens', 'trig-mix', 'trig-weg', 'quadr-funktionen', 'quadr-gleichungen', 'zeit', 'steigung'];
// Fach je Thema (Auftrag 13). Fehlt das Feld fach an der Aufgabe, gilt das Fach des Themas.
export const PHYSIK_THEMEN = ['zehnerpotenzen', 'einheiten', 'gewichtskraft', 'dichte'];
export const fachVon = (a) => (a && (a.fach || (PHYSIK_THEMEN.includes(a.thema) ? 'physik' : 'mathe'))) || 'mathe';
// Körper mit Taschenrechner: eigene Plätze (Schritte und Abschluss), nicht bei Text und Struktur aus dem allgemeinen Pool
export const KOERPER = ['kugel', 'zylinder', 'kegel', 'pyramide', 'quader', 'zusammengesetzt'];
export const BILDFORMEN = ['streifen', 'kreis', 'quadrat', 'rechteck', 'kreisdiagramm', 'kugel', 'zylinder', 'kegel', 'pyramide', 'quader', 'quader-kegel', 'tabelle', 'saeulen', 'dreieck', 'parabel', 'treppe', 'zeitstrahl', 'steigung'];

export function kontrolliereAufgabe(a, hinweisIds, vorhandeneIds = new Set()) {
  const f = [];
  const id = a && a.id ? a.id : '(ohne id)';
  if (!a || typeof a !== 'object') return [`Eintrag ist kein Objekt`];
  for (const feld of ['id', 'thema', 'typ', 'stufe', 'frage', 'hinweise', 'loesungsweg', 'erklaerung']) {
    if (a[feld] == null || a[feld] === '') f.push(`${id}: Feld „${feld}“ fehlt`);
  }
  if (typeof a.bonus !== 'boolean') f.push(`${id}: Feld „bonus“ muss true oder false sein`);
  if (a.typ && !TYPEN.includes(a.typ)) f.push(`${id}: unbekannter typ „${a.typ}“`);
  // Schnell-Check der Themenwahl (Auftrag 74): Themen der Lernplattform, zugeordnet über den Teilschritt
  if (a.thema && !THEMEN.includes(a.thema) && !(a.zweck === 'kurzpruefung' && a.teilschritt)) f.push(`${id}: unbekanntes thema „${a.thema}“`);
  if (a.stufe != null && ![1, 2, 3].includes(a.stufe)) f.push(`${id}: stufe muss 1, 2 oder 3 sein`);
  if (vorhandeneIds.has(a.id)) f.push(`${id}: id gibt es schon`);
  if (Array.isArray(a.hinweise)) {
    for (const h of a.hinweise) if (!hinweisIds.includes(h)) f.push(`${id}: Hinweis „${h}“ gibt es nicht`);
  } else if (a.hinweise != null) f.push(`${id}: hinweise muss eine Liste sein`);
  if (a.bild && a.bild.form && !BILDFORMEN.includes(a.bild.form)) f.push(`${id}: unbekannte Bildform „${a.bild.form}“`);
  if (a.taschenrechner != null && typeof a.taschenrechner !== 'boolean') f.push(`${id}: taschenrechner muss true oder false sein`);
  if (a.gegeben != null) {
    if (!Array.isArray(a.gegeben)) f.push(`${id}: gegeben muss eine Liste sein`);
    else a.gegeben.forEach((g, i) => { if (!g || !g.name || typeof g.wert !== 'number') f.push(`${id}: gegeben ${i + 1} braucht name und wert`); });
  }
  const text = JSON.stringify(a);
  // Doppeltes Minus ist seit 2026-10-24 erlaubt (Auftrag 21, Wunsch Vater); die Prüfung darauf ist entfernt.
  if (a.fach != null && !['mathe', 'physik'].includes(a.fach)) f.push(`${id}: fach muss mathe oder physik sein`);
  if (a.modus != null && a.modus !== 'knobeln') f.push(`${id}: unbekannter modus „${a.modus}“`);
  if (a.modus === 'knobeln' && !(Array.isArray(a.schritte) && a.schritte.length)) f.push(`${id}: knobeln braucht schritte für „In Schritten rechnen“`);
  if (a.modus === 'knobeln' && a.typ === 'schritte' && !(a.antwort && (typeof a.antwort.wert === 'number' || typeof a.antwort.mantisse === 'number'))) f.push(`${id}: knobeln braucht antwort (Ergebnisfeld)`);
  if (a.wissenspunkte != null && !(typeof a.wissenspunkte.knobeln === 'number' && typeof a.wissenspunkte.schritte === 'number')) f.push(`${id}: wissenspunkte braucht knobeln und schritte`);
  if (/\d - \d|"-\d/.test(JSON.stringify([a.rechnung, a.frage, a.geschichte, a.loesungsweg]))) f.push(`${id}: Bindestrich statt echtem Minus „−“`);
  if (text.includes('^')) f.push(`${id}: enthält ^ – bitte hochgestellte Zahlen (² ³) verwenden`);
  if (/prüfung/i.test(text)) f.push(`${id}: enthält das Wort „Prüfung“`);
  switch (a.typ) {
    case 'zahl': if (!a.antwort || typeof a.antwort.wert !== 'number') f.push(`${id}: antwort.wert fehlt`); break;
    case 'auswahl': if (!Array.isArray(a.optionen) || !a.antwort || typeof a.antwort.richtig !== 'number') f.push(`${id}: optionen oder antwort.richtig fehlen`); break;
    case 'bruch': if (!a.antwort || typeof a.antwort.zaehler !== 'number' || typeof a.antwort.nenner !== 'number') f.push(`${id}: antwort.zaehler/nenner fehlen`); break;
    case 'schritte':
      if (!Array.isArray(a.schritte) || !a.schritte.length) f.push(`${id}: schritte fehlen`);
      else a.schritte.forEach((s, i) => {
        if (s.karten) {
          if (!Array.isArray(s.karten) || !s.karten.length || s.karten.some(k => !Array.isArray(k.optionen) || k.optionen.length < 2 || typeof k.richtig !== 'number' || !k.optionen[k.richtig]))
            f.push(`${id}: Schritt ${i + 1}: karten braucht je Platz optionen und richtig`);
        }
        else if (s.optionen) { if (typeof s.richtig !== 'number') f.push(`${id}: Schritt ${i + 1} braucht „richtig“`); }
        else if (s.linien_waehlen) {
          const r = s.linien_waehlen.richtig, n = ((a.bild || {}).linien || []).length;
          if (!Array.isArray(r) || !r.length || r.some(x => !Number.isInteger(x) || x < 0 || x >= n)) f.push(`${id}: Schritt ${i + 1}: linien_waehlen.richtig passt nicht zu bild.linien`);
        }
        else if (s.bruch) { if (typeof s.bruch.zaehler !== 'number' || typeof s.bruch.nenner !== 'number') f.push(`${id}: Schritt ${i + 1}: bruch braucht zaehler und nenner`); }
        else if (s.prozentformel) { if (typeof s.prozentformel.G !== 'number' || typeof s.prozentformel.p !== 'number') f.push(`${id}: Schritt ${i + 1}: prozentformel braucht G und p`); }
        else if (s.kos === 'wegzeile' || s.kos === 'wegfrei') { if (!a.weg || !a.weg.zeilen) f.push(`${id}: Lösungsweg ohne weg.zeilen`); }
        else if (typeof s.wert !== 'number') f.push(`${id}: Schritt ${i + 1} braucht „wert“`);
      });
      break;
    case 'detektiv':
      if (!a.geschichte || !a.fremde_rechnung) f.push(`${id}: detektiv braucht geschichte und fremde_rechnung`);
      if (typeof a.stimmt !== 'boolean') f.push(`${id}: stimmt muss true oder false sein`);
      else if (a.stimmt && !a.bestaetigung) f.push(`${id}: bestaetigung fehlt`);
      else if (!a.stimmt) {
        if (!Array.isArray(a.fehler_optionen) || a.fehler_optionen.length < 2 || !Number.isInteger(a.fehler_richtig) || !a.fehler_optionen[a.fehler_richtig]) f.push(`${id}: fehler_optionen oder fehler_richtig fehlen`);
        if (!a.richtig_rechnen || typeof a.richtig_rechnen.wert !== 'number' || !a.richtig_rechnen.text) f.push(`${id}: richtig_rechnen braucht text und wert`);
      }
      break;
    case 'mehrfrage':
      if (!Array.isArray(a.fragen) || !a.fragen.length) f.push(`${id}: fragen fehlen`);
      else a.fragen.forEach((q, i) => { if (typeof q.wert !== 'number') f.push(`${id}: Frage ${i + 1} braucht „wert“`); });
      break;
    case 'zuordnung':
      if (!Array.isArray(a.gruppen) || a.gruppen.length < 2) f.push(`${id}: gruppen fehlen`);
      break;
    case 'zehnerpotenz': {
      const w = a.antwort || {};
      if (typeof w.mantisse !== 'number' || !Number.isInteger(w.exponent)) f.push(`${id}: antwort.mantisse und antwort.exponent fehlen`);
      else if (Math.abs(w.mantisse) < 1 || Math.abs(w.mantisse) >= 10) f.push(`${id}: mantisse muss zwischen 1 und 10 liegen`);
      break;
    }
    case 'formel': {
      const w = a.antwort || {};
      if (!['auswahl', 'karten', 'frei'].includes(a.eingabe)) f.push(`${id}: eingabe muss auswahl, karten oder frei sein`);
      if (!w.ziel || !w.formel || !Array.isArray(w.variablen)) { f.push(`${id}: antwort braucht ziel, formel und variablen`); break; }
      if (!pruefeFormelFn(`${w.ziel} = ${w.formel}`, w).richtig) f.push(`${id}: antwort.formel lässt sich nicht lesen`);
      if (a.eingabe === 'auswahl') {
        if (!Array.isArray(a.optionen) || typeof w.richtig !== 'number') f.push(`${id}: optionen oder antwort.richtig fehlen`);
        else a.optionen.forEach((o, k) => { if (pruefeFormelFn(o, w).richtig !== (k === w.richtig)) f.push(`${id}: Option ${k + 1} passt nicht zu antwort.richtig`); });
      }
      if (a.eingabe === 'karten' && !(Array.isArray(a.karten) && a.karten.includes(w.ziel) && a.karten.includes('='))) f.push(`${id}: karten brauchen die Zielgröße und „=“`);
      break;
    }
  }
  return f;
}

// ---------- 2048 mit Kachel-Objekten (für Animationen) ----------
// kachel: { id, wert, r, c }

export function kachelnAusFeld(feld, zaehler) {
  const k = [];
  feld.forEach((z, r) => z.forEach((v, c) => { if (v) k.push({ id: zaehler.n++, wert: v, r, c }); }));
  return k;
}

export function feldAusKacheln(kacheln) {
  const f = leeresFeld();
  for (const k of kacheln) f[k.r][k.c] = k.wert;
  return f;
}

export function bewegeKacheln(kacheln, richtung, zaehler) {
  const pos = (i, k) => ({
    links: [i, k], rechts: [i, 3 - k], hoch: [k, i], runter: [3 - k, i]
  })[richtung];
  const gitter = leeresFeld().map(z => z.map(() => null));
  for (const k of kacheln) gitter[k.r][k.c] = k;
  const neu = [], wandernd = [], merges = [];
  let punkte = 0, bewegt = false;
  for (let i = 0; i < 4; i++) {
    const zeile = [];
    for (let k = 0; k < 4; k++) { const [r, c] = pos(i, k); if (gitter[r][c]) zeile.push(gitter[r][c]); }
    let ziel = 0;
    for (let j = 0; j < zeile.length; j++) {
      const [r, c] = pos(i, ziel);
      const a = zeile[j], b = zeile[j + 1];
      if (b && a.wert === b.wert) {
        const w = a.wert * 2;
        wandernd.push({ ...a, r, c }, { ...b, r, c });
        const m = { id: zaehler.n++, wert: w, r, c, neuVerschmolzen: true };
        neu.push(m); merges.push(m);
        punkte += w; bewegt = true; j++;
      } else {
        if (a.r !== r || a.c !== c) bewegt = true;
        neu.push({ id: a.id, wert: a.wert, r, c });
      }
      ziel++;
    }
  }
  return { kacheln: neu, wandernd, merges, punkte, bewegt };
}

export function neueKachelObjekt(kacheln, zaehler, rng = Math.random) {
  const f = feldAusKacheln(kacheln);
  const pos = neueKachel(f, rng);
  if (!pos) return null;
  const k = { id: zaehler.n++, wert: f[pos[0]][pos[1]], r: pos[0], c: pos[1], neuGesetzt: true };
  kacheln.push(k);
  return k;
}

// ---------- Freiwilliger Taschenrechner bei großen Zahlen ----------
// Angeboten bei diesen Themen, wenn in der Aufgabe eine Zahl ab 100 vorkommt. Kostet die halbe Spielzeit.
export const RECHNER_OPTIONAL_THEMEN = ['minus-zahlen', 'reihenfolge', 'prozent', 'prozent-baukasten', 'prozent-formel', 'rabatt', 'neuer-preis', 'kreisdiagramm'];

export function groessteZahl(a) {
  const texte = [a.rechnung, a.geschichte, a.frage, ...(a.fragen || []).map(f => f.frage), ...(a.schritte || []).map(s => s.text || '')].filter(Boolean).join(' ');
  const werte = (texte.match(/\d+(?:[.,]\d+)?/g) || []).map(x => Number(x.replace(',', '.')));
  if (a.antwort && typeof a.antwort.wert === 'number') werte.push(Math.abs(a.antwort.wert));
  for (const t of [...(a.fragen || []), ...(a.schritte || []), ...(a.gegeben || [])]) if (typeof t.wert === 'number') werte.push(Math.abs(t.wert));
  return werte.length ? Math.max(...werte) : 0;
}

export function rechnerOptional(a) {
  return !a.taschenrechner && RECHNER_OPTIONAL_THEMEN.includes(a.thema) && groessteZahl(a) >= 100;
}
// Taschenrechner wäre hier erlaubt (Körper-Aufgaben oder große Zahlen) → im Kopf gerechnet gibt einen Bonus
export function rechnerZulaessig(a) {
  if (fachVon(a) === 'physik') return false; // Physik: Rechner frei, kein Kopf-Bonus
  if (istTrig(a)) return false; // Kosinus, Sinus, Tangens: nur mit Rechner, kein Kopf-Bonus (Auftrag 55)
  return !!a.taschenrechner || rechnerOptional(a) || !kopfGlatt(a);
}
// Rechner frei (ohne Abzug): Aufgaben mit taschenrechner und alle Physik-Aufgaben
// Nur „glatt im Kopf“ rechenbare Aufgaben kosten Zeit mit Rechner (Wunsch Vater, 9.11.):
// Minus-Zahlen und Reihenfolge: alle Zahlen unter 100. Prozent, Prozent-Baukasten, Rabatt, Neuer Preis: alle Ergebnisse ganze Zahlen (keine Cent).
// Alle anderen Arten gelten als glatt (Einmaleins, Mal 10, Potenzen, Runden, Bruch-Bild, Kreisdiagramm, „Was ist G, p und W?“ …).
const GLATT_UNTER_100 = ['minus-zahlen', 'reihenfolge'];
const GLATT_GANZ = ['prozent', 'prozent-baukasten', 'rabatt', 'neuer-preis'];
export function ergebnisWerte(a) {
  const w = [a.antwort && a.antwort.wert, a.richtig_rechnen && a.richtig_rechnen.wert, ...(a.schritte || []).filter(s => !s.optionen).map(s => s.wert),
    ...(a.fragen || []).map(f => f.wert), ...(a.aufgaben || []).map(x => x && x.antwort && x.antwort.wert)];
  return w.filter(x => typeof x === 'number');
}
export function kopfGlatt(a) {
  if (!a) return true;
  if (a.thema === 'quadr-funktionen' || a.thema === 'quadr-gleichungen') return false; // 24.11.: Rechner frei, Kopf-Bonus
  if (a.thema === 'daten') return false; // Auftrag 54: Rechner frei, im Kopf gerechnet Kopf-Bonus
  if (a.thema === 'trig-weg') return (a.stufe || 1) <= 1;   // Lösungsweg: ab Stufe 2 wird gerechnet
  if (istTrig(a)) return !(a.schritte || []).some(x => x.wert != null); // Auftrag 55: mit Zahlen Rechner frei, Seiten finden ohne Rechner
  if (GLATT_UNTER_100.includes(a.thema)) return groessteZahl(a) < 100;
  if (GLATT_GANZ.includes(a.thema)) return ergebnisWerte(a).every(x => Number.isInteger(Math.round(x * 1e6) / 1e6));
  return true;
}
export const rechnerFrei = (a) => !!(a && (a.taschenrechner || fachVon(a) === 'physik' || !kopfGlatt(a)));
// Freiwilliger Rechner wird bei jeder Aufgabe angeboten (kostet Spielzeit), außer dort, wo er ohnehin erlaubt ist
export function rechnerAnbieten(a) {
  return !rechnerFrei(a) && !['auswahl', 'zuordnung', 'formel'].includes(a.typ) && a.thema !== 'formelsammlung' && a.thema !== 'diagramm' && !istTrig(a);
}
// Kopf-Bonus: Rechner erlaubt, nicht geöffnet, App nicht verlassen, Aufgabe gelöst
export function kopfBonus({ aufgabe, rechnerGenutzt, verlassen, ergebnis }) {
  return rechnerZulaessig(aufgabe) && !rechnerGenutzt && !verlassen && (ergebnis === 'erst' || ergebnis === 'zweit');
}

// ---------- Wissenspunkte (nur Gestaltung Sternzeit) ----------
// Mit Feld wissenspunkte: knobeln = ohne Schritte gelöst, schritte = mit Schritten. Sonst 1 fürs Lösen, +1 im 1. Versuch.
export function wissenspunkteFuer(a, { ergebnis, schritte }) {
  if (!a || ergebnis === 'loesung') return 0;
  const wp = a.wissenspunkte;
  if (wp && typeof wp.knobeln === 'number' && typeof wp.schritte === 'number') return schritte ? wp.schritte : wp.knobeln;
  return 1 + (ergebnis === 'erst' ? 1 : 0);
}

// ---------- Einstellungen aus der Eltern-App ----------

// Wendet daten/<name>/einstellungen.json auf den Zustand an (nur wenn die Version neuer ist).
// Baukasten-Stufen werden nur übernommen, wenn sie in einer neueren Version geändert wurden,
// damit die App sie zwischendurch weiter selbst anpassen kann.
import { splitterVon, fernAnwenden as fernSplitter } from './splitter.js';
import { bzRegeln, szRegeln, uzRegeln } from './bildschirm.js';
export const GESTALTUNGEN = ['schrein', 'sternzeit'];
// Bedienung pro Kind (Wünsche aus Aliatras erster Nutzung, 2026-10-22). Schlüssel in einstellungen.json → Feld in S.einstellungen, Standard.
export const BEDIENUNG = [
  { k: 'satzweise', f: 'satzweise', std: true, titel: 'Geschichten Satz für Satz', text: 'Längere Geschichten kommen Satz für Satz mit „Nächster Satz“. Aus: der ganze Text steht gleich da.' },
  { k: 'verstanden', f: 'verstandenKnopf', std: true, titel: '„Verstanden“ nach einem Fehler', text: 'Nach einer falschen Antwort muss der Tipp mit „Verstanden“ bestätigt werden. Aus: der Tipp bleibt stehen, weitertippen genügt.' },
  { k: 'spielzeit_zeigen', f: 'spielzeitZeigen', std: true, titel: 'Spielzeit und Spiele zeigen', text: 'Aus: keine Spielzeit, kein „Abholen“, keine Spiele und keine Minuten in der Aufgabe. Bildschirmzeit bleibt, wenn sie an ist.' },
  { k: 'rechner_frei', f: 'rechnerFrei', std: false, titel: 'Taschenrechner immer ohne Abzug', text: 'An: Der Taschenrechner kostet nie Zeit.' },
  { k: 'umformen_sofort', f: 'umformenSofort', std: false, titel: 'Gleichungen gleich in Schritten umformen', text: 'An: Gleichungen starten direkt mit „In Schritten umformen“, ohne Abzug bei den Wissenspunkten.' },
  { k: 'teil_loesung', f: 'teilLoesung', std: false, titel: 'Teil-Lösung getrennt werten', text: 'An: Kam die Lösung bei einem Zwischenschritt und der Rest wurde selbst gerechnet, zählt die Aufgabe als „Teil-Lösung“ mit anteiliger Zeit. Bei Körpern zählt eine Auswahl in den ersten 3 Sekunden nicht.' },
  { k: 'bogen_sperre', f: 'bogenSperre', std: false, titel: 'App ruht während der Bogen-Zeit', text: 'An: Läuft in der Eltern-App „Bogen beginnt“, gibt es in der Kinder-App keine neuen Aufgaben und keine Spiele. Eine angefangene Aufgabe darf zu Ende gemacht werden. Wieder frei bei „Bogen fertig“, beim Speichern des Feedbacks oder spätestens 1 Stunde nach dem Start.' },
  { k: 'abschlussfrage', f: 'abschlussfrage', std: false, titel: 'Abschlussfrage „Wie war es heute?“', text: 'An: Am Ende einer Übungssitzung (zum Spiel, Bildschirmzeit abschicken, Fertig, Pensum erreicht) kommt einmal je Sitzung „Wie war es heute?“. Freiwillig, mit „Weiter“ zu überspringen. Die Antwort ändert nichts an Lohn, Stufen oder Bildschirmzeit.' },
  { k: 'mehrgeraete', f: 'mehrGeraete', std: false, titel: 'Mehrere Geräte gleichzeitig', text: 'An: Übt das Kind auf zwei Geräten (z. B. Handy und Mac), führt die App beide Spielstände zusammen, statt einen zu verwerfen: Aufgaben, Splitter und Zeit werden zusammengezählt, Fortschritt und Etappen bleiben, bei Themen gilt die neuere Wahl. Abgleich kurz nach jeder Aufgabe.' },
  { k: 'runengruft', f: 'runengruft', std: false, titel: 'Abenteuer „Runengruft“', text: 'An: Ab 300 Runensplittern erscheint ein alter Kobold und bietet das Abenteuer für alle Splitter an. Weitere Etagen kosten 450, 500, 550, 600 Runensplitter.' }
];
// Kürzel mit Namen (Auftrag 35): Auswahl bei Körpern zeigt „V (Volumen)“, „A_O (Oberfläche)“ …
export const KOERPER_THEMEN = ['zylinder', 'kegel', 'pyramide', 'kugel', 'quader', 'zusammengesetzt'];
const KUERZEL_VON = { 'Volumen': 'V', 'Oberfläche': 'A_O', 'Mantel': 'A_M', 'Grundfläche': 'A_G' };
export function mitKuerzel(o) {
  const m = String(o).match(/^(Volumen|Oberfläche|Mantel|Grundfläche)(?:\s+(?:V|A_[OMG]))?(?:\s*\((.+)\))?$/);
  return m ? `${KUERZEL_VON[m[1]]} (${m[1]}${m[2] ? ', ' + m[2] : ''})` : String(o);
}
// Lösungsweg bei Körpern: „→ Volumen“ wird „→ V (Volumen)“
export function kuerzelAufgabe(a) {
  if (!a || !KOERPER_THEMEN.includes(a.thema) || !Array.isArray(a.loesungsweg)) return a;
  const lw = a.loesungsweg.map(z => typeof z === 'string' ? z.replace(/→\s*(Volumen|Oberfläche|Mantel|Grundfläche)\b(?!\s*\()/g, (_, w) => `→ ${KUERZEL_VON[w]} (${w})`) : z);
  return lw.some((z, i) => z !== a.loesungsweg[i]) ? { ...a, loesungsweg: lw } : a;
}
export const FREIGABEN = ['minusminus', 'prozent_formel', 'prozent_formel_2', 'halbkugel', 'fs_suchen', 'zusammengesetzt', 'daten', 'daten_2', 'diagramm', 'diagramm_2', 'prozent_p', 'prozent_g', 'kosinus', 'kosinus_2', 'einheiten', 'einheiten_2', 'einheiten_3', 'zeit', 'zeitspanne', 'steigung', 'steigung_2'];
// Befristete Hilfen (Auftrag 41): gelten bis einschließlich Datum, ohne Datum aus
export const HILFEN_BIS = ['malzeichen_hilfe', 'malzeichen_merk'];
export const hilfeAn = (z, k, heute) => !!(z && z.hilfenBis && z.hilfenBis[k] && heute <= z.hilfenBis[k]);
// Fehlende Malzeichen in einer Formel der Formelsammlung ergänzen (z. B. 4π · r² → 4 · π · r²).
// Gibt Teile [{t, neu}] zurück oder null, wenn kein Mal fehlt.
export function malzeichenErgaenzen(text) {
  const toks = String(text || '').match(/\d+\/\d+|\d+(?:,\d+)?|π|[A-Za-z](?:_[A-Za-z0-9])?|[⁰¹²³⁴⁵⁶⁷⁸⁹]+|\s+|./g) || [];
  const out = []; let vorher = null, raum = '', neu = false;
  for (const t of toks) {
    if (/^\s+$/.test(t)) { raum += t; continue; }
    const wert = /^(\d|π|[A-Za-z])/.test(t), hoch = /^[⁰¹²³⁴⁵⁶⁷⁸⁹]+$/.test(t);
    if (vorher === 'wert' && (wert || t === '(')) { out.push({ t: ' ' }, { t: '·', neu: true }, { t: ' ' }); neu = true; }
    else if (raum) out.push({ t: raum });
    raum = '';
    out.push({ t });
    vorher = wert || hoch || t === ')' ? 'wert' : 'op';
  }
  return neu ? out : null;
}
// ---------- Teil-Lösung und Lesezeit bei Auswahl (Auftrag 37) ----------
// Teil-Lösung: genau eine gezeigte Lösung bei einem Zwischenschritt, alle Schritte danach selbst richtig.
// teile: Pflicht-Teile (ohne Bonus und Merkzettel) mit status. Gibt { anteil } oder null.
export function teilLoesung(teile) {
  const st = (teile || []).map(t => t.status);
  const l = st.map((x, i) => (x === 'loesung' ? i : -1)).filter(i => i >= 0);
  if (l.length !== 1 || l[0] >= st.length - 1) return null;
  if (st.slice(l[0] + 1).some(x => x !== 'erst' && x !== 'zweit')) return null;
  return { anteil: Math.round((st.length - 1) / st.length * 100) / 100, zweit: st.some(x => x === 'zweit') };
}
// Auftrag 51: Bogen-Zeit. Aus den Zeitmessungen der Eltern-App (bogen-feedback/<id>.zeit.json) die laufende finden.
// Gilt höchstens 1 Stunde ab Start (Pausen verlängern nicht). Gibt { bogen, start, bis } oder null zurück.
export const BOGEN_STUNDE_MS = 60 * 60 * 1000;
export function bogenLaufend(messungen, jetzt = Date.now()) {
  let aktiv = null;
  for (const [id, z] of Object.entries(messungen || {})) {
    if (!z || z.laeuft !== true || !z.start) continue;
    const start = new Date(z.start).getTime(), bis = start + BOGEN_STUNDE_MS;
    if (!Number.isFinite(start) || jetzt >= bis || jetzt < start - 5 * 60 * 1000) continue;
    if (!aktiv || bis > aktiv.bis) aktiv = { bogen: id, start: z.start, bis };
  }
  return aktiv;
}
// Grund für das Ende der Sperre: Datei weg = Feedback gespeichert (oder Messung verworfen), laeuft false = „Bogen fertig“
export function bogenFreiGrund(sperre, messungen, jetzt = Date.now()) {
  if (jetzt >= sperre.bis) return 'stunde_um';
  const z = (messungen || {})[sperre.bogen];
  return z && z.laeuft === false ? 'bogen_fertig' : 'feedback';
}
// Auftrag 51: Lösung nur beim Runden am Schluss (Körper-Baukästen, zusammengesetzt), alle Schritte davor selbst richtig.
export const RUNDEN_TEIL_GEN = ['zylinder', 'kegel', 'pyramide', 'kugel', 'quader', 'zusammengesetzt'];
export function teilLoesungRunden(a, teile) {
  if (!a || !RUNDEN_TEIL_GEN.includes(a.generator)) return null;
  const st = (teile || []).map(t => t.status), n = st.length;
  if (n < 2 || st[n - 1] !== 'loesung' || !/^Runde/.test(String(teile[n - 1].label || ''))) return null;
  if (st.slice(0, -1).some(x => x !== 'erst' && x !== 'zweit')) return null;
  return { anteil: Math.round((n - 1) / n * 100) / 100, zweit: st.some(x => x === 'zweit'), rundenAmEnde: true };
}
// Auftrag 51: Ist die Eingabe eine Rundung (oder abgeschnitten) der Zahl davor? Nur dann kommt der Tipp „schon gerundet“.
export function istRundungVon(x, vor) {
  if (!Number.isFinite(x) || !Number.isFinite(vor)) return false;
  for (const k of [2, 1, 0, -1, -2]) {
    const f = 10 ** k;
    if (Math.abs(x - Math.round(vor * f) / f) < 1e-9 || Math.abs(x - Math.trunc(vor * f) / f) < 1e-9) return true;
  }
  return false;
}
// Gleiche Art von Schritt (für „neue Aufgabe, in der dieser Schritt früh kommt“)
export function schrittSchluessel(label) {
  const l = String(label || '');
  if (/gesucht/i.test(l)) return 'gesucht';
  if (/^Welche (Höhe|Länge)/.test(l)) return 'hoehe';
  if (/^Volumen oder/.test(l)) return 'gesucht';
  if (/^Runde/.test(l)) return 'runden';
  return l.replace(/\s*[=≈].*$/, '').trim();
}
// Teilschritt aus dem Kompetenzgraphen der Lernplattform (LK-052, katalog/teilschritte.md im Lernplattform-Daten-Repo).
// Zuerst nur Zylinder und „Finde es“ beim Kasten Zylinder. Passt kein Schritt: null (Feld weglassen).
// t = Teil der Aufgabe (label, merk, gesuchtModus). Die Aufgabe selbst ändert sich nicht.
export function teilschrittVon(a, t) {
  if (!a || !t) return null;
  const l = String(t.label || '');
  if (a.generator === 'finde-es') {
    if (!Array.isArray(a.parameter) || a.parameter[0] !== 'zylinder') return null;
    // Stufe 1: Die App hat die Formelsammlung der Schule, für das Kind die vertraute (Nachtrag 50)
    if (!/^Welche Formel/.test(l)) return 'hilf.formel@1';
    // LK-051: Formel für Mantel oder Oberfläche → zyl.oformel
    return a.parameter[1] === 'Volumen' ? 'zyl.formel@1' : /^(Mantelfläche|Oberfläche)$/.test(a.parameter[1]) ? 'zyl.oformel@1' : 'hilf.formel@1';
  }
  if (a.typ !== 'detektiv') { const n = teilschrittNeu(a, t, l); if (n !== undefined) return n; }
  if (a.thema !== 'zylinder' || a.typ === 'detektiv') return null;
  if (t.merk) return a.geschichte ? 'zyl.angaben@1' : 'zyl.erkennen@1';
  if (t.gesuchtModus === 'wort') return 'zyl.gesucht@1';
  if (t.gesuchtModus || /gesucht/i.test(l)) return 'zyl.gesucht@2';
  const mitD = (a.schritte || []).some(s => /^Radius r =/.test(String(s.text || '')));
  if (/^Radius r =/.test(l)) return 'kreis.rd@1';
  if (/^r² =/.test(l)) return 'pot.quadrat@1';
  // Die Zahlen stehen schon eingesetzt in der Beschriftung, gerechnet wird nur noch (Nachtrag 50)
  if (/^V = π/.test(l)) return 'hilf.rechner@2';
  if (/^A_G =/.test(l)) return mitD ? 'kreis.flaeche@2' : 'kreis.flaeche@1';
  // LK-051: Mantel und Oberfläche
  if (/^A_M =/.test(l)) return zylDezimal(a) ? 'zyl.mantel@3' : mitD ? 'zyl.mantel@2' : 'zyl.mantel@1';
  if (/^A_O =/.test(l)) {
    if (/ohne Deckel|ohne Boden|oben offen/i.test(`${a.geschichte || ''} ${a.frage || ''}`)) return 'zyl.oberflaeche@3';
    const davor = (a.schritte || []).slice(0, (a.schritte || []).findIndex(s => /^A_O =/.test(String(s.text || '')))).map(s => String(s.text || ''));
    return davor.some(x => /^A_G =/.test(x)) && davor.some(x => /^A_M =/.test(x)) ? 'zyl.oberflaeche@1' : 'zyl.oberflaeche@2';
  }
  if (/^Runde/.test(l)) return 'runden.stellen@2'; // auch bei V, A_G, A_M, A_O
  return null;
}
// Kommazahlen bei r, d oder h (gibt es in der App bisher nicht)
const zylDezimal = (a) => [a.bild && a.bild.r, a.bild && a.bild.d, a.bild && a.bild.h, ...(a.gegeben || []).map(g => g.wert)].some(x => typeof x === 'number' && !Number.isInteger(x));
// Oberster Schritt der ganzen Aufgabe für aufgabe_ende (Nachtrag 50): aus dem Runden-Schritt am Schluss.
// V gesucht → zyl.volumen@2, nur A_G → kreis.flaeche, A_M → zyl.mantel, A_O → zyl.oberflaeche (LK-051).
// LK-095 (Auftrag 54 und weitere): Daten, Säulendiagramm, Prozent mit Formel, Kreisdiagramm. undefined = nicht zuständig.
function teilschrittNeu(a, t, l) {
  const q = t.quelle || {};
  if (q.teilschritt && (a.generator === 'parabel' || a.generator === 'qgleichung' || a.generator === 'einheit' || a.generator === 'zeit' || a.generator === 'steigung')) return q.teilschritt; // 24.11., Auftrag 80: steht am Schritt
  if (a.thema === 'daten') return 'mittel.spann@2';                       // Werte ungeordnet in einer Tabelle
  if (a.thema === 'diagramm') {
    if (Number.isInteger(q.saeule_setzen) || t.art === 'saeule') return 'daten.zeichnen@1';
    if (q.achse) return 'daten.zeichnen@3';
    if (Array.isArray(q.unterschied)) return 'daten.rechnen@1';
    return 'daten.lesen@1';                                                // Linien in Einerschritten
  }
  if (a.thema === 'prozent-formel' && a.generator === 'prozent-formel') {
    if (a.form === 'gpw') return 'prozent.gesucht@2';
    if (a.form === 'p') return /gesucht/.test(l) ? 'prozent.gesucht@1' : 'prozent.psatz@2';
    if (a.form === 'g') return /gesucht/.test(l) ? 'prozent.gesucht@2' : 'prozent.gwert@2';
    const par0 = (a.parameter || [])[0];
    if (par0 === 'rabatt') return /^Neuer Preis/.test(l) ? 'prozent.aenderung@2' : 'prozent.formel@2';
    if (par0 === 'text') return 'prozent.formel@2';
    if (par0 === 'direkt') return 'prozent.formel@1';
    return null;
  }
  if (a.thema === 'kreisdiagramm' && a.generator === 'kreisdiagramm') return q.art === 'prozent' ? 'kreisdia.anteil@2' : 'kreisdia.lesen@1';
  // Kosinus (LK-101, Thema trigo der Lernplattform)
  if (istTrig(a) && ['kosinus', 'sinus', 'tangens', 'trig-mix', 'trig-weg'].includes(a.generator)) {
    const k = q.kos, fn = q.fn || 'cos';
    if (k === 'tgesucht') return 'trigo.gesucht@1';      // Auftrag 70
    if (k === 'weg' || k === 'wegzeile' || k === 'wegfrei') return `trigo.weg-${q.etappe || t.wegEtappe || 'frei'}@${a.stufe || 1}`;   // Lösungsweg (22.11.)
    if (k === 'taste' || k === 'zuerst') return 'trigo.taste@1';
    if (k === 'hyp') return 'trigo.hypotenuse@1';
    if (k === 'an') return (a.stufe || 1) >= 3 ? 'trigo.ankathete@2' : 'trigo.ankathete@1';
    if (k === 'geg') return (a.stufe || 1) >= 3 ? 'trigo.gegenkathete@2' : 'trigo.gegenkathete@1';
    if (k === 'bruch') return `trigo.${fn}@1`;
    if (k === 'wert') return `trigo.${fn}@2`;
    if (k === 'fn') return 'trigo.wahl@1';
    if (k === 'seiten') return 'trigo.seiten@1';   // Auftrag 72
    if (k === 'gesucht') return 'trigo.seite@1';
    if (k === 'seite') return q.unten ? 'trigo.seite@3' : 'trigo.seite@2';
    if (k === 'obenunten') return 'trigo.umstellen@1';   // Auftrag 73
    if (k === 'tippen') return 'trigo.taste@1';
    if (k === 'sin' || k === 'tan') return 'trigo.rechner@1';
    if (k === 'winkel') return 'trigo.winkel@2';
    if (k === 'cos') return 'trigo.rechner@1';
    if (k === 'umkehr') return 'trigo.rechner@2';
    return null;
  }
  return undefined;
}
export function teilschrittAufgabe(a) {
  if (a && a.typ !== 'detektiv') {
    if ((a.generator === 'parabel' || a.generator === 'qgleichung' || a.generator === 'einheit' || a.generator === 'zeit' || a.generator === 'steigung') && a.teilschritt) return a.teilschritt; // 24.11., Auftrag 80
    if (a.thema === 'daten') return 'mittel.spann@2';
    if (a.thema === 'diagramm') return (a.stufe || 1) >= 2 ? 'daten.zeichnen@3' : 'daten.rechnen@1';
    if (a.generator === 'prozent-formel') {
      const par0 = (a.parameter || [])[0];
      return a.form === 'gpw' ? 'prozent.gesucht@2' : a.form === 'p' ? 'prozent.psatz@2' : a.form === 'g' ? 'prozent.gwert@2'
        : par0 === 'rabatt' ? 'prozent.aenderung@3' : par0 === 'text' ? 'prozent.formel@2' : par0 === 'direkt' ? 'prozent.formel@1' : null;
    }
    if (a.generator === 'kreisdiagramm') return (a.parameter || [])[1] === 'prozent' ? 'kreisdia.anteil@2' : 'kreisdia.lesen@1';
    if (a.generator === 'trig-weg') return `trigo.weg@${a.stufe || 1}`;
    if (a.generator === 'trig-mix') return a.form === 'taste' ? 'trigo.taste@1' : a.gesucht === 'seite' ? 'trigo.seite@2' : `trigo.${a.fn}@2`;  // Auftrag 70
    if (['kosinus', 'sinus', 'tangens'].includes(a.generator)) {
      const fn = { kosinus: 'cos', sinus: 'sin', tangens: 'tan' }[a.generator];
      return a.form === 'sach' ? 'trigo.sache@1' : a.form === 'seite' ? 'trigo.seite@2' : a.wahl ? 'trigo.wahl@1' : (a.stufe || 1) >= 3 ? `trigo.${fn}@2` : a.stufe === 2 ? 'trigo.winkel@2' : `trigo.${fn}@1`;
    }
  }
  if (!a || a.thema !== 'zylinder' || a.typ === 'detektiv' || !Array.isArray(a.schritte) || !a.schritte.length) return null;
  const l = String(a.schritte[a.schritte.length - 1].text || '');
  if (/\bV ≈/.test(l)) return 'zyl.volumen@2';
  if (/A_G ≈/.test(l)) return 'kreis.flaeche';
  if (/A_M ≈/.test(l)) return 'zyl.mantel';
  if (/A_O ≈/.test(l)) return 'zyl.oberflaeche';
  return null;
}
// Auswahl-Schritte bei Körpern, die man nur nach dem Lesen beantworten kann: 3 Sekunden Lesezeit
export const LESEZEIT_MS = 3000;
export const leseAuswahl = (a, label) => !!a && ((['zylinder', 'kegel', 'pyramide', 'kugel'].includes(a.thema) && /gesucht|^Welche (Höhe|Länge)|^Volumen oder/i.test(String(label || '')))
  || (istTrig(a) && TRIG_LESE.test(String(label || ''))));
// Auftrag 72: Lesezeit bei sin, cos, tan; Auftrag 75: auch „Was ist gesucht?“, „x oben oder unten?“, „Was tippst du?“ und trig-weg Stufe 1 („Zeile N“)
export const TRIG_LESE = /^(Ist die Länge waagerecht|Welche zwei Seiten|sin, cos oder tan\?|Welche Taste|Was tippst du|Was ist gesucht\?$|x oben oder unten\?|Zeile \d+$)/;
// Hinweis bei zu schneller falscher Wahl (sin, cos, tan)
export function trigLeseTipp(label) {
  const l = String(label || '');
  if (/^Welche Taste/.test(l)) return 'Lies noch einmal: Ist ein Winkel oder eine Seite gesucht? Schau ins Bild.';
  if (/^Was ist gesucht\?/.test(l)) return 'Lies noch einmal: Wo steht das Fragezeichen – am Winkel oder an einer Seite?';
  if (/^x oben oder unten|^Was tippst du\?$/.test(l)) return 'Lies noch einmal: Steht x oben oder unten im Bruch?';
  if (/^Zeile \d/.test(l)) return 'Lies alle drei Zeilen, bevor du tippst.';
  if (/^Ist die Länge waagerecht/.test(l)) return 'Lies noch einmal: Liegt die Länge unten am Boden oder auf der Schräge? Schau ins Bild.';  // Auftrag 83
  return 'Lies noch einmal: Welche Seiten sind gegeben? Schau ins Bild.';
}
// Signalwörter im Text markieren (nach mathe(), nur im Text außerhalb von Tags)
const SIGNAL = ['auch Boden und Deckel', 'mit Deckel und Boden', 'Deckel und Boden', 'Boden und Deckel', 'ohne Boden', 'ohne Deckel', 'passt hinein', 'passen hinein', 'rund herum', 'rundherum',
  'gerade nach unten', 'hinein', 'herum', 'füllt', 'gefüllt', 'füllen', 'Inhalt', 'fasst', 'außen', 'ganze', 'ganz', 'Folie', 'Etikett', 'Leder', 'Holz', 'Wachs', 'Boden', 'Deckel', 'beklebt', 'bekleben', 'bemalt', 'bemalen', 'anmalen', 'angemalt', 'streicht', 'Papier', 'Stoff', 'Pappe', 'Blech', 'Farbe', 'Wasser', 'Sand', 'Luft', 'schräg'];
const SIGNAL_RE = new RegExp(`(^|[^\\wäöüÄÖÜß])(${SIGNAL.map(w => w.replace(/ /g, '\\s+')).join('|')})(?=[^\\wäöüÄÖÜß]|$)`, 'g');
// Signalwörter in einem Text (für den Tipp bei „Was ist gesucht?“, Auftrag 40)
export function signalWoerter(text) {
  const out = [];
  for (const m of String(text || '').matchAll(SIGNAL_RE)) if (!out.includes(m[2])) out.push(m[2]);
  return out;
}
export function signalMarkieren(html) {
  return String(html).split(/(<[^>]*>)/).map(t => (t.startsWith('<') ? t : t.replace(SIGNAL_RE, (m, v, w) => `${v}<mark class="signal">${w}</mark>`))).join('');
}
// Befristete Grenzen pro Kind (Auftrag 36), aus einstellungen.json → werte.befristet:
// { bis: 'JJJJ-MM-TT', stufe_max: { <generator>: 1–3 }, stufe_max_bis?: 'JJJJ-MM-TT', einmaleins_geteilt: 0–3 (von 3 im Block), prozent: [Prozentsätze] }
// stufe_max_bis (Auftrag 63b): die Stufen-Grenze endet schon an diesem Tag, die anderen Grenzen erst mit „bis“.
export function befristetNorm(b) {
  if (!b || typeof b !== 'object' || !/^\d{4}-\d{2}-\d{2}$/.test(b.bis || '')) return null;
  const n = { bis: b.bis };
  if (b.stufe_max && typeof b.stufe_max === 'object') {
    const sm = Object.fromEntries(Object.entries(b.stufe_max).filter(([k, v]) => /^[a-z0-9-]+$/.test(k) && [1, 2, 3].includes(v)));
    if (Object.keys(sm).length) n.stufe_max = sm;
    if (n.stufe_max && /^\d{4}-\d{2}-\d{2}$/.test(b.stufe_max_bis || '')) n.stufe_max_bis = b.stufe_max_bis;
  }
  if ([0, 1, 2, 3].includes(b.einmaleins_geteilt)) n.einmaleins_geteilt = b.einmaleins_geteilt;
  if (Array.isArray(b.prozent)) { const l = [...new Set(b.prozent.filter(x => Number.isInteger(x) && x > 0 && x < 100))].sort((x, y) => x - y); if (l.length) n.prozent = l; }
  return n;
}
export function befristetAktiv(z, heute) {
  const b = z && z.befristet;
  if (!b || heute > b.bis) return null;
  if (b.stufe_max && b.stufe_max_bis && heute > b.stufe_max_bis) { const { stufe_max, stufe_max_bis, ...rest } = b; return rest; }
  return b;
}
// Feste Aufgabe in der befristeten Zeit erlaubt? Prozent/Rabatt nur mit den erlaubten Sätzen, Mal 10 ohne Zahlen mit zwei Nachkommastellen
export function befristetErlaubt(a, bef) {
  if (!bef || !a) return true;
  const PT = ['prozent', 'rabatt', 'neuer-preis', 'prozent-baukasten'];
  if (a.generator) {
    if (bef.prozent && PT.includes(a.thema) && typeof (a.parameter || [])[0] === 'number' && !bef.prozent.includes(a.parameter[0])) return false;
    const sm = bef.stufe_max && bef.stufe_max[String(a.generator).replace(/^block-/, '')];
    if (sm && (a.stufe || 1) > sm) return false;
    return true;
  }
  const txt = [a.rechnung, a.frage, a.geschichte, a.fremde_rechnung].filter(x => typeof x === 'string').join(' ');
  if (bef.prozent && PT.includes(a.thema)) {
    const saetze = [...txt.matchAll(/(\d+)\s*%/g)].map(m => Number(m[1]));
    if (saetze.some(x => !bef.prozent.includes(x))) return false;
  }
  if (bef.stufe_max && bef.stufe_max.mal10 && bef.stufe_max.mal10 < 3 && a.thema === 'mal-10' && /\d,\d\d/.test(txt)) return false;
  return true;
}
// Dieselben Ziffern, nur das Komma woanders (400 statt 4, 0,4 statt 4)
const ziffernGleich = (a, b) => ziffern(a) === ziffern(b);
// Mal 10 / durch 10 (Auftrag 36): Fehler erkennen und Stellentafel zeigen
const ziffern = (v) => String(Math.round(Math.abs(v) * 1000) / 1000).replace('.', '').replace(/^0+/, '').replace(/0+$/, '');
export function mal10Fehler(rechnung, w, ziel) {
  const m = /^\s*(\d+(?:,\d+)?)\s*([·:])\s*10\s*=?\s*$/.exec(String(rechnung || ''));
  if (!m) return null;
  const x = Number(m[1].replace(',', '.')), mal = m[2] === '·';
  const tafel = { x, mal };
  if (gleich(w, x)) return { typ: 'mal10-nicht-verschoben', text: `Die Zahl muss sich ändern. Mal 10 wird größer, durch 10 wird kleiner.`, tafel };
  if (ziffern(w) === ziffern(ziel)) {
    if (mal ? w < x : w > x) return { typ: 'mal10-falsche-richtung', text: mal ? 'Mal 10 wird die Zahl größer.' : 'Durch 10 wird die Zahl kleiner.', tafel };
    return { typ: 'mal10-stellen', text: 'Das Komma rutscht genau eine Stelle. Nicht mehr.', tafel };
  }
  return { typ: 'mal10-ziffer-weg', text: 'Alle Ziffern bleiben. Nur das Komma rutscht.', tafel };
}
// Themen, die erst ab ihrem Freigabedatum kommen (Auftrag 30). Steht so ein Thema im Wochenplan unter „gesperrt“, wird es ab dem Datum frei.
export const FREIGABE_THEMEN = { 'prozent-formel': 'prozent_formel', 'zusammengesetzt': 'zusammengesetzt', 'daten': 'daten', 'diagramm': 'diagramm', 'kosinus': 'kosinus', 'einheiten': 'einheiten', 'zeit': 'zeit', 'steigung': 'steigung' };
// Auftrag 80: „einheiten“ war vorher ein Physik-Thema ohne Freigabe; Kinder ohne Freigabe-Eintrag behalten es wie bisher.
export const themaFreigegeben = (z, thema, heute) => !FREIGABE_THEMEN[thema] || (thema === 'einheiten' && !(z && z.freigaben && z.freigaben.einheiten)) || freigegeben(z, FREIGABE_THEMEN[thema], heute);
export const freigegeben = (z, k, heute) => !!(z && z.freigaben && z.freigaben[k] && z.freigaben[k] <= heute);
export const bedienung = (e, k) => { const b = BEDIENUNG.find(x => x.k === k); return typeof (e || {})[b.f] === 'boolean' ? e[b.f] : b.std; };
import { paketeAusWerte } from './lernplan.js';
import { pruefeFormel as pruefeFormelFn, pruefeGueltig } from './physik.js';

// werte.themenwahl { an, vorbelegung {thema: wahl | Antwort der Befragung}, hinweise {thema: text}, etappen_texte {thema: {nr: text}} },
// werte.etappe_min_aufgaben, werte.etappe_min_tage (Auftrag 74, D3). Ohne Abschnitt: null (aus).
export function twRegelnNorm(w) {
  const t = w && w.themenwahl;
  if (!t || typeof t !== 'object') return null;
  const obj = (x) => (x && typeof x === 'object' && !Array.isArray(x) ? x : {});
  const text = (x, n) => String(x == null ? '' : x).slice(0, n);
  const zahl = (x, min, max) => (Number.isInteger(x) && x >= min && x <= max ? x : 0);
  return {
    an: t.an === true,
    vorbelegung: Object.fromEntries(Object.entries(obj(t.vorbelegung)).filter(([k, v]) => /^[a-z0-9-]{1,30}$/.test(k) && typeof v === 'string').map(([k, v]) => [k, text(v, 20)])),
    hinweise: Object.fromEntries(Object.entries(obj(t.hinweise)).filter(([k]) => /^[a-z0-9-]{1,30}$/.test(k)).map(([k, v]) => [k, text(v, 60)])),
    etappen_texte: Object.fromEntries(Object.entries(obj(t.etappen_texte)).filter(([k]) => /^[a-z0-9-]{1,30}$/.test(k)).map(([k, v]) => [k, Object.fromEntries(Object.entries(obj(v)).map(([n, x]) => [n, text(x, 300)]))])),
    etappe_min_aufgaben: zahl(w.etappe_min_aufgaben, 0, 100),
    etappe_min_tage: zahl(w.etappe_min_tage, 0, 30)
  };
}

// app = Version der Übungs-App (Auftrag 82): Hat eine ältere App-Version die Datei angewendet, wendet die neue sie noch einmal an.
// Sonst blieben Werte weg, die die ältere Version noch nicht kannte (6.12.: Version 85 kam mit 2.66.1 an, freigaben.einheiten fehlte).
export function fernAnwenden(z, datei, app = null) {
  const alt = (z.fern && z.fern.version && (!app || z.fern.app === app)) ? z.fern.version : 0;
  if (!datei || typeof datei !== 'object' || !(Number(datei.version) > alt)) return null;
  const w = datei.werte || {};
  const geaendert = [];
  const e = z.einstellungen;
  if (THEMEN.includes(w.thema) && w.thema !== e.thema) { e.thema = w.thema; geaendert.push('thema'); }
  const stunde = x => Number.isInteger(x) && x >= 0 && x <= 24;
  if (stunde(w.basisVon) && stunde(w.basisBis)) {
    const von = Math.min(w.basisVon, w.basisBis), bis = Math.max(w.basisVon, w.basisBis);
    if (von !== e.basisVon || bis !== e.basisBis) { e.basisVon = von; e.basisBis = bis; geaendert.push('basiszeit'); }
  }
  if (typeof w.rechnerAngebot === 'boolean' && w.rechnerAngebot !== (e.rechnerAngebot !== false)) { e.rechnerAngebot = w.rechnerAngebot; geaendert.push('rechnerAngebot'); }
  // Lange Hinweise: 0 gleich lang, 1 frei, 2 halbe Spielzeit, 3 aus
  if ([0, 1, 2, 3].includes(w.langeHinweise) && w.langeHinweise !== (e.langeHinweise ?? 1)) { e.langeHinweise = w.langeHinweise; geaendert.push('langeHinweise'); }
  // „In Schritten umformen“: Start-Stufe (3 beide Seiten selbst, 2 eine Seite, 1 die App vereinfacht)
  if ([1, 2, 3].includes(w.umform_stufe) && w.umform_stufe !== (e.umformStufe ?? 3)) { e.umformStufe = w.umform_stufe; geaendert.push('umformStufe'); }
  for (const b of BEDIENUNG) if (typeof w[b.k] === 'boolean' && w[b.k] !== bedienung(e, b.k)) { e[b.f] = w[b.k]; geaendert.push(b.f); }
  // Spielzeit im Schrein: Höchstwert pro Tag und „nur heute mehr“
  if (w.spielzeitTag && typeof w.spielzeitTag === 'object') {
    const neu = szRegeln(w.spielzeitTag);
    if (JSON.stringify(neu) !== JSON.stringify(szRegeln(z.szRegeln))) geaendert.push('spielzeitTag');
    z.szRegeln = neu;
  }
  if (w.spielzeit) {
    const neu = spielzeitRegeln(w.spielzeit);
    if (JSON.stringify(neu) !== JSON.stringify(spielzeitRegeln(z.spielzeit))) geaendert.push('spielzeit');
    z.spielzeit = neu;
  }
  // Bildschirmzeit: an/aus, Faktor, Höchstwert pro Tag, „nur heute mehr“
  if (w.bildschirm && typeof w.bildschirm === 'object') {
    const neu = bzRegeln(w.bildschirm);
    if (JSON.stringify(neu) !== JSON.stringify(bzRegeln(z.bzRegeln))) geaendert.push('bildschirm');
    z.bzRegeln = neu;
  }
  // Mehrere Pakete pro Kind mit Rolle, Anteil und Etappe (ein altes „paket“ wird ein Grundpaket mit 100 %)
  const liste = paketeAusWerte(w);
  if (liste) {
    // Etappen, die die App selbst weitergeschaltet hat („weiter: automatisch“), bleiben stehen,
    // solange die Eltern-App die Etappe dieses Pakets nicht geändert hat
    const vorher = z.fernEtappen || {};
    for (const p of liste) {
      const lokal = (z.pakete || []).find(x => x.id === p.id);
      if (lokal && p.etappe != null && vorher[p.id] === p.etappe && (lokal.etappe || 0) > p.etappe) p.etappe = lokal.etappe;
    }
    z.fernEtappen = Object.fromEntries(liste.filter(p => p.etappe != null).map(p => [p.id, (w.pakete || []).find(x => x && x.id === p.id)?.etappe ?? p.etappe]));
    if (JSON.stringify(liste) !== JSON.stringify(z.pakete || null)) geaendert.push('pakete');
    z.pakete = liste;
    z.abweichungen = w.abweichungen && typeof w.abweichungen === 'object' ? { ...w.abweichungen } : {};
  }
  // Freigaben pro Kind mit Datum (Auftrag 21): minusminus = doppeltes Minus und Minus vor Klammer mit Minus innen
  if (w.freigaben && typeof w.freigaben === 'object') {
    const neu = {};
    for (const k of FREIGABEN) if (/^\d{4}-\d{2}-\d{2}$/.test(w.freigaben[k] || '')) neu[k] = w.freigaben[k];
    if (JSON.stringify(neu) !== JSON.stringify(z.freigaben || {})) geaendert.push('freigaben');
    z.freigaben = neu;
  }
  // Befristete Hilfen (Auftrag 41)
  {
    const h = w.hilfen_bis && typeof w.hilfen_bis === 'object' ? w.hilfen_bis : {}, neu = {};
    for (const k of HILFEN_BIS) if (/^\d{4}-\d{2}-\d{2}$/.test(h[k] || '')) neu[k] = h[k];
    if (JSON.stringify(neu) !== JSON.stringify(z.hilfenBis || {})) { geaendert.push('hilfen_bis'); z.hilfenBis = neu; }
  }
  // Befristete Grenzen (Auftrag 36): bis einschließlich „bis“, danach wie vorher
  {
    const neu = befristetNorm(w.befristet);
    if (JSON.stringify(neu) !== JSON.stringify(z.befristet || null)) geaendert.push('befristet');
    if (neu) z.befristet = neu; else delete z.befristet;
  }
  // Wochenplan und Eingriffe der Eltern (Auftrag 24): unverändert übernehmen, geprüft wird in js/wochenplan.js.
  // Fehlt der Abschnitt, ist kein Plan da (die App arbeitet wie bisher).
  {
    const wp = w.wochenplan && typeof w.wochenplan === 'object' ? JSON.parse(JSON.stringify(w.wochenplan)) : null;
    const ein = Array.isArray(w.eingriffe) ? JSON.parse(JSON.stringify(w.eingriffe)) : [];
    if (JSON.stringify(wp) !== JSON.stringify(z.wochenplan ?? null)) geaendert.push('wochenplan');
    if (JSON.stringify(ein) !== JSON.stringify(z.eingriffe || [])) geaendert.push('eingriffe');
    z.wochenplan = wp; z.eingriffe = ein;
  }
  // Feedback-Knopf pro Kind (Testgeräte haben ihn immer)
  if (typeof w.feedback === 'boolean' && w.feedback !== !!z.feedbackAn) { z.feedbackAn = w.feedback; geaendert.push('feedback'); }
  // Live-Anzeige pro Kind: App meldet „übt“, „spielt“, „weg“ nach daten/<name>/live.json
  if (typeof w.live === 'boolean' && w.live !== !!z.liveAn) { z.liveAn = w.live; geaendert.push('live'); }
  // Themenwahl und Missionsplanung (Auftrag 74): das Kind steuert seine Themen selbst; Pakete und Wochenplan ruhen
  {
    const neu = twRegelnNorm(w);
    if (JSON.stringify(neu) !== JSON.stringify(z.twRegeln || null)) geaendert.push('themenwahl');
    if (neu) z.twRegeln = neu; else delete z.twRegeln;
  }
  // Kassenbuch der Bildschirmzeit (Auftrag 59): ein Konto für Mathe- und Lese-App
  if (typeof w.kasse === 'boolean' && w.kasse !== !!z.kasseAn) { z.kasseAn = w.kasse; geaendert.push('kasse'); }
  // Auftrag 79: freie Abbrüche ohne Eingabe je Tag (Zahl); ohne Zahl aus
  if ('ueberspringen_grenze' in w) {
    const g = Number.isInteger(w.ueberspringen_grenze) && w.ueberspringen_grenze >= 0 ? Math.min(w.ueberspringen_grenze, 20) : null;
    if (g !== (z.ueberGrenze ?? null)) { if (g == null) delete z.ueberGrenze; else z.ueberGrenze = g; geaendert.push('ueberspringen'); }
  }
  if (typeof w.etappe_anzeigen === 'boolean' && w.etappe_anzeigen !== !!z.etappeAnzeigen) { z.etappeAnzeigen = w.etappe_anzeigen; geaendert.push('etappeAnzeigen'); }
  // Gestaltung pro Kind: schrein (Standard) oder sternzeit („Logbuch Sternzeit“)
  if (GESTALTUNGEN.includes(w.gestaltung) && w.gestaltung !== (z.gestaltung || 'schrein')) { z.gestaltung = w.gestaltung; geaendert.push('gestaltung'); }
  if (typeof w.ansicht_name === 'string' && w.ansicht_name.trim().slice(0, 30) !== (z.ansichtName || '')) { z.ansichtName = w.ansicht_name.trim().slice(0, 30); geaendert.push('ansichtName'); }
  // Übungszeit pro Tag (an, max, nachlauf_prozent, extra nur heute)
  if (w.uebungszeit && typeof w.uebungszeit === 'object') {
    const neu = uzRegeln(w.uebungszeit);
    if (JSON.stringify(neu) !== JSON.stringify(uzRegeln(z.uzRegeln))) geaendert.push('uebungszeit');
    z.uzRegeln = neu;
  }
  // Aufgabenpaket mit Gewichten je Thema (0 aus, 1 wenig, 2 normal, 4 viel)
  if (w.paket && typeof w.paket === 'object' && w.gewichte && typeof w.gewichte === 'object') {
    const gewichte = {};
    for (const t of THEMEN) { const v = Number(w.gewichte[t]); gewichte[t] = [0, 1, 2, 4].includes(v) ? v : 0; }
    if (Object.values(gewichte).some(v => v > 0)) {
      const neu = { id: String(w.paket.id || '').slice(0, 40), name: String(w.paket.name || '').slice(0, 40), gewichte };
      if (JSON.stringify(neu) !== JSON.stringify(z.paket || null)) geaendert.push('paket');
      z.paket = neu;
    }
  }
  if (w.genStufen && typeof w.genStufen === 'object') {
    for (const [g, v] of Object.entries(w.genStufen)) {
      if (!/^[a-z0-9-]{1,30}$/.test(g) || !v || !(Number(v.v) > alt)) continue;
      const stufe = Math.max(1, Math.min(3, Math.round(Number(v.stufe)) || 1));
      z.genStufen[g] = { stufe, folge: 0 };
      geaendert.push('stufe:' + g);
    }
  }
  // Runensplitter: Preise, Bonus, von Hand freigeschaltete Spiele
  if (w.splitter && typeof w.splitter === 'object') {
    z.splitter = splitterVon(z.splitter);
    if (fernSplitter(z.splitter, w.splitter).length) geaendert.push('splitter');
  }
  z.fern = { ...(z.fern || {}), version: Number(datei.version), geaendert: datei.geaendert || null, angewendet: new Date().toISOString(), ...(app ? { app } : {}) };
  return geaendert;
}

// ---------- „Hilf mir“ ----------
// Zeigt Zeilen aus dem Lösungsweg, aber das Ergebnis der neuesten Zeile ist verdeckt („?“).
// Verdeckt wird alles nach dem letzten „=“, „≈“ oder „→“.
export function verdecken(zeile) {
  const s = String(zeile || '');
  const m = [...s.matchAll(/=|≈|→/g)].pop();
  if (!m) return null;
  return s.slice(0, m.index + m[0].length) + ' ?';
}

// Welche Lösungsweg-Zeilen gehören zum aktuellen Teil?
// weg: Zeilen, anzahlTeile: Teile ohne Merkzettel, teilNr: aktueller Teil (ohne Merkzettel, ab 0)
export function hilfeZeilen(weg, anzahlTeile, teilNr) {
  const n = (weg || []).length;
  if (!n) return [];
  if (anzahlTeile <= 1) return weg.map((_, i) => i);   // eine Frage: Schritt für Schritt
  if (n === anzahlTeile) return [teilNr];                // je Teil eine Zeile
  return [Math.min(teilNr, n - 1)];
}

// Was „Hilf mir“ nach `stufe` Mal Tippen zeigt: frühere Zeilen offen, die neueste verdeckt.
// Gibt { zeilen: [text], mehr: bool } zurück. Zeilen ohne „=“ usw. lassen sich nicht verdecken und werden übersprungen.
export function hilfeAnzeige(weg, anzahlTeile, teilNr, stufe) {
  const idx = hilfeZeilen(weg, anzahlTeile, teilNr).filter(i => verdecken(weg[i]));
  const k = Math.max(1, Math.min(stufe, idx.length));
  if (!idx.length) return { zeilen: [], mehr: false };
  const zeilen = idx.slice(0, k).map((i, j) => j === k - 1 ? verdecken(weg[i]) : weg[i]);
  return { zeilen, mehr: k < idx.length };
}

// ---------- Textaufgaben ----------
// Geschichte in Sätze teilen (für „Satz für Satz“)
export function saetzeVon(text) {
  return String(text || '').split(/(?<=[.!?])\s+(?=[A-ZÄÖÜ„"0-9−])/).map(s => s.trim()).filter(Boolean);
}
// Zu schnelle Antwort: zählt nicht als Versuch (Raten bringt nichts, kein Abzug).
// 'text': erster Versuch einer Textaufgabe; 'tipp': nach einem Fehler, bei allen Aufgaben (Auftrag 18). Sonst false.
export const TEXT_MINDEST_MS = 4000;
export function zuSchnell(aufgabe, teil, ms) {
  if ((teil && teil.merk) || !(ms < TEXT_MINDEST_MS)) return false;
  if (teil && (teil.versuche || []).some(v => !v.richtig)) return 'tipp';
  return aufgabe && aufgabe.geschichte ? 'text' : false;
}
// Fehler-Detektiv (Auftrag 18): Ist die Eingabe ein Ergebnis aus der fremden Rechnung? (bis auf die letzte Stelle)
export function fremdeZahl(a, wert) {
  if (!a || a.typ !== 'detektiv' || !Number.isFinite(wert)) return false;
  const zahlen = [...String(a.fremde_rechnung || '').matchAll(/[=≈]\s*([−-]?\d[\d.]*(?:,\d+)?)/g)]
    .map(m => Number(m[1].replace(/\./g, '').replace(',', '.').replace('−', '-')));
  const r = a.richtig_rechnen && Number.isInteger(a.richtig_rechnen.runden) ? a.richtig_rechnen.runden : 2;
  const tol = Math.pow(10, -r) + 1e-9;
  const richtig = a.richtig_rechnen ? Number(a.richtig_rechnen.wert) : NaN;
  // Liegt die fremde Zahl selbst nah an der richtigen (Rundungsfehler), zählt nur genau dieselbe Zahl
  return zahlen.some(z => Number.isFinite(z) && (Math.abs(z - richtig) <= tol ? Math.abs(z - wert) < 1e-9 : Math.abs(z - wert) <= tol));
}
// Name aus der Detektiv-Geschichte im Genitiv: „Pauls“, „Max’“ (null ohne Namen)
export function fremderGenitiv(a) {
  const name = String((a && a.geschichte) || '').split(/\s+/)[0] || '';
  if (!/^[A-ZÄÖÜ][a-zäöüß]+$/.test(name)) return null;
  return name + (/[sxzß]$/.test(name) ? '’' : 's');
}

// Rechnung legen: gewählte Kärtchen prüfen. wahl = [Index je Platz]. Gibt { richtig, falsch: [Plätze] } zurück.
export function pruefeKarten(karten, wahl) {
  const falsch = karten.map((k, i) => (wahl[i] === k.richtig ? -1 : i)).filter(i => i >= 0);
  return { richtig: !falsch.length, falsch };
}

// ---------- Nach „Zeig mir die Lösung“ (Auftrag 32) ----------
export const LOESUNG_SPERRE_MS = 20 * 60 * 1000; // dieselbe feste Aufgabe frühestens nach 20 Minuten Übungszeit
// Art einer Baukasten-Aufgabe: gleiche Form bzw. gleiche Wörter vorne in parameter (z. B. Zylinder „O“ mit „r“,
// Reihenfolge „klammer_negativ“ mit „z“), beim Runden die Stellenzahl, bei Potenzen die Hochzahl.
export function artSchluessel(a) {
  if (!a || !a.generator) return '';
  const p = Array.isArray(a.parameter) ? a.parameter : [];
  if (a.generator === 'runden') return 'stellen:' + p[1];
  if (a.generator === 'potenz') return 'hoch:' + p[1];
  if (a.generator === 'zylinder' && p[0] !== 'gesucht4') return [a.form || '', p[0], p[1], p[4] === 'x' ? 'ohne' : 'geschichte'].join('|');
  const vorne = [];
  for (const x of p) { if (typeof x !== 'string' || /^-?[\d,.]+$/.test(x)) break; vorne.push(x); }
  return [a.form || '', ...vorne].join('|');
}
// Ergebnis zählt als „1. Versuch“? Nicht, wenn dieselbe Aufgabe nach einer gezeigten Lösung wiederkam.
export const erstZaehlt = (ende) => !!ende && ende.ergebnis === 'erst' && !ende.gleiche_aufgabe;

// Auftrag 79: Abbruch ohne Eingabe zählen. Die ersten `grenze` am Tag sind frei (Aufgabe wird verworfen), danach wartet die Aufgabe.
// z.ueber = { tag, n (Abbrüche ohne Eingabe heute), je { id: wie oft diese Aufgabe } }
export function ueberspringenZaehlen(z, id, grenze, heute) {
  if (!z.ueber || z.ueber.tag !== heute) z.ueber = { tag: heute, n: 0, je: {} };
  const u = z.ueber;
  u.n += 1; u.je[id] = (u.je[id] || 0) + 1;
  return { nr: u.n, mal: u.je[id], frei: u.n <= grenze, grenzeJetzt: u.n === grenze + 1 };
}
export const UEBER_LEICHTER_AB = 3;
export const UEBER_HINWEIS = 'Diese Aufgabe wartet noch auf dich. Fang mit dem ersten Schritt an. Hilf mir hilft dir, wenn du nicht weiterkommst.';
