// Aufgaben-Baukästen: erzeugen Varianten im Projektformat (eng nach den Regeln aus 03-aufgabenformat-und-erstellung.md).
// Jede Aufgabe hat "generator" und "parameter"; die id entsteht aus den Zahlen.

import { zehnerpotenz, einheiten, gewichtskraft, gleichung, formelUmstellen, dichte } from './gen-physik.js';
export { zehnerpotenz, einheiten, gewichtskraft, gleichung, formelUmstellen, dichte };
import { parabel, qgleichung } from './gen-quadrat.js';
export { parabel, qgleichung };
import { einheit, zeit } from './gen-einheiten.js';
import { steigung } from './gen-steigung.js';
export { einheit, zeit };

const M = '−';
const zufall = (rng, a, b) => a + Math.floor(rng() * (b - a + 1));
const wahl = (rng, arr) => arr[Math.floor(rng() * arr.length)];
const mischen = (rng, arr) => { for (let i = arr.length - 1; i > 0; i--) { const j = Math.floor(rng() * (i + 1)); [arr[i], arr[j]] = [arr[j], arr[i]]; } return arr; };
const r1 = x => Math.round(x * 10) / 10;
const r2 = x => Math.round(x * 100) / 100;
const r3 = x => Math.round(x * 1000) / 1000;

export function zahlText(n, nachkomma = null) {
  let s = nachkomma != null ? Math.abs(n).toFixed(nachkomma) : String(Math.round(Math.abs(n) * 1000) / 1000);
  s = s.replace('.', ',');
  return (n < 0 ? M : '') + s;
}
const geld = n => Number.isInteger(n) ? zahlText(n) : zahlText(n, 2);

// ---------- Rundung der Zwischenwerte (Körper) ----------
// Ein Schritt mit `genau` (ungerundeter Wert) ist richtig, wenn die Eingabe ein richtiges Ergebnis ist,
// richtig gerundet auf so viele Stellen, wie getippt wurden (oder die ganze Zahl vom Rechner).
// `varianten`: weitere richtige Ergebnisse, wenn die Zahlen der Schritte davor alle auf 1, 2 oder 3 Stellen gerundet eingesetzt werden.
// `abgeschnitten`: Ergebnisse mit abgeschnittenen Zahlen davor (für den Tipp).
const RUND_STELLEN = [null, 1, 2, 3];
const rdK = (x, k) => k == null ? x : Math.round(x * 10 ** k) / 10 ** k;
const abK = (x, k) => k == null ? x : Math.trunc(x * 10 ** k) / 10 ** k;
const r9 = (x) => Math.round(x * 1e9) / 1e9;
// Alle Zwischenwerte gleich behandelt: ganz oder alle auf k Stellen (gemischte Stellen zählen nicht)
function kombis(werte, f, op) {
  return [...new Set(RUND_STELLEN.map(k => r9(f(...werte.map(w => op(w, k))))))];
}
// Schritt aus einem genauen Wert (z. B. π × 9 × 5)
const gs = (schritt, x) => ({ ...schritt, genau: x });
// Schritt aus Zwischenwerten der Schritte davor: f(…werte)
function gsAus(schritt, werte, f) {
  const x = f(...werte), v = kombis(werte, f, rdK).filter(c => Math.abs(c - x) > 1e-9);
  const ab = kombis(werte, f, abK).filter(c => !v.some(w => Math.abs(w - c) < 1e-9) && Math.abs(c - x) > 1e-9);
  return { ...schritt, genau: x, ...(v.length ? { varianten: v } : {}), ...(ab.length ? { abgeschnitten: ab } : {}) };
}
// Rundungsschritt nach einem Schritt mit `genau`: auch die richtige Rundung jeder richtigen Eingabe davor zählt
function rundenAuch(schritte) {
  for (let i = 1; i < (schritte || []).length; i++) {
    const t = schritte[i], v = schritte[i - 1];
    if (t.runden == null || t.wert == null || v.genau == null) continue;
    const auch = new Set();
    for (const c of [v.genau, ...(v.varianten || [])]) for (const k of RUND_STELLEN) { const z = rdK(rdK(c, k), t.runden); if (Math.abs(z - t.wert) > 1e-9) auch.add(r9(z)); }
    if (auch.size) t.auch = [...auch];
  }
  return schritte;
}

function neu(generator, parameter, felder) {
  if (Array.isArray(felder.schritte)) rundenAuch(felder.schritte);
  const id = `gen-${generator}-${parameter.map(p => String(p).replace('.', ',').replace('-', 'm')).join('_')}`;
  return { id, quelle: 'Baukasten', generator, parameter, bonus: false, ...felder };
}

// ---------- Minus-Zahlen (Schulden-Methode) ----------

function satzErgebnis(res) {
  if (res < 0) return `Am Ende ${-res} € Schulden.`;
  if (res > 0) return `Am Ende ${res} € Geld.`;
  return 'Am Ende genau 0 €.';
}

// Doppeltes Minus (Auftrag 21, ab Freigabe): „a − (−b)“ und „−a − (−b)“. Die ersten 5 mit Zwischenschritt.
// Schulden-Methode: − (−b) heißt, b € Schulden fallen weg → + b.
export function minusMinus(stufe, rng, opts = {}) {
  const max = stufe === 1 ? 20 : 50;
  for (let v = 0; v < 200; v++) {
    const a = wahl(rng, [1, -1]) * zufall(rng, 2, max), b = zufall(rng, 2, max), wert = a + b;
    if (wert === 0 || Math.abs(wert) > 100) continue;
    const rechnung = `${zahlText(a)} − (${M}${b})`;
    const felder = {
      thema: 'minus-zahlen', stufe, form: 'minusminus', rechnung, hinweise: ['euro'],
      loesungsweg: [`${rechnung} = ${zahlText(a)} + ${b} = ${zahlText(wert)}`],
      erklaerung: `− (${M}${b}): ${b} € Schulden fallen weg. Das ist wie ${b} € bekommen. ${satzErgebnis(wert)}`
    };
    if (opts.zwischenschritt) return neu('minus-plus', ['minusminus', 'z', a, b], { ...felder, typ: 'schritte', frage: 'Rechne aus. Schreib den Zwischenschritt auf.',
      schritte: [{ text: `${rechnung} = ${zahlText(a)} +`, wert: b }, { text: `${zahlText(a)} + ${b} =`, wert }] });
    return neu('minus-plus', ['minusminus', a, b], { ...felder, typ: 'zahl', frage: 'Rechne aus.', antwort: { wert } });
  }
}

export function minusPlus(stufe, rng, opts = {}) {
  if (opts.minusminus && rng() < 0.25) return minusMinus(stufe, rng, { zwischenschritt: !((opts.formZaehler || {}).minusminus >= 5) });
  const max = stufe === 1 ? 20 : stufe === 2 ? 50 : 100;
  const anzahl = stufe === 1 ? 1 : stufe === 2 ? wahl(rng, [1, 2]) : wahl(rng, [2, 3]);
  for (let versuch = 0; versuch < 200; versuch++) {
    const start = wahl(rng, [-1, -1, 1]) * zufall(rng, 2, max);
    const ops = [];
    let wert = start, ok = true;
    const verlauf = [start];
    for (let i = 0; i < anzahl; i++) {
      const op = start < 0 && i === 0 ? wahl(rng, ['+', '+', '−']) : wahl(rng, ['+', '−']);
      const n = zufall(rng, 2, max);
      wert = op === '+' ? wert + n : wert - n;
      if (Math.abs(wert) > 100) { ok = false; break; }
      ops.push([op, n]); verlauf.push(wert);
    }
    if (!ok || wert === 0) continue;
    if (anzahl === 1 && start > 0 && ops[0][0] === '+') continue;          // zu leicht
    if (anzahl === 1 && start > 0 && ops[0][1] <= start) continue;         // positives Ergebnis ohne Minus-Thema
    if (opts.fokus === 'vorzeichen' && Math.sign(wert) === Math.sign(start) && rng() < 0.6) continue;
    const rechnung = [zahlText(start), ...ops.map(([o, n]) => `${o} ${n}`)].join(' ');
    const weg = [];
    if (anzahl === 1) weg.push(`${rechnung} = ${zahlText(wert)}`);
    else for (let i = 0; i < ops.length; i++) weg.push(`${zahlText(verlauf[i])} ${ops[i][0]} ${ops[i][1]} = ${zahlText(verlauf[i + 1])}`);
    let erkl;
    if (anzahl === 1) {
      const [o, n] = ops[0];
      if (start < 0 && o === '+') erkl = `${-start} € Schulden, du bekommst ${n} €. ${satzErgebnis(wert)}`;
      else if (start < 0) erkl = `${-start} € Schulden, du leihst dir noch ${n} €. ${satzErgebnis(wert)}`;
      else erkl = `${start} € da, ${n} € ausgegeben. ${satzErgebnis(wert)}`;
    } else erkl = `Rechne Schritt für Schritt von links nach rechts. ${satzErgebnis(wert)}`;
    return neu('minus-plus', [start, ...ops.map(([o, n]) => (o === '+' ? n : -n))], {
      thema: 'minus-zahlen', typ: 'zahl', stufe, rechnung, frage: 'Rechne aus.',
      antwort: { wert }, hinweise: ['euro'], loesungsweg: weg, erklaerung: erkl
    });
  }
  return minusPlus(1, rng);
}

// ---------- Reihenfolge ----------

// Minus vor einer Klammer mit negativem Ergebnis (Auftrag 21, ab Freigabe): „a − (b − c)“ mit b < c.
// Erst die Klammer ausrechnen, dann − (−n) mit der Schulden-Methode. Die ersten 5 in Schritten.
export function klammerNegativ(stufe, rng, opts = {}) {
  for (let v = 0; v < 200; v++) {
    const a = zufall(rng, 2, stufe === 1 ? 20 : 40), b = zufall(rng, 2, 9), c = b + zufall(rng, 1, 9), k = b - c, wert = a - k;
    if (wert > 100) continue;
    const rechnung = `${a} − (${b} − ${c})`;
    const felder = {
      thema: 'reihenfolge', stufe, form: 'klammer_negativ', rechnung, hinweise: ['klammer', 'euro'],
      loesungsweg: [`${b} − ${c} = ${zahlText(k)}`, `${a} − (${zahlText(k)}) = ${a} + ${-k} = ${wert}`],
      erklaerung: `Zuerst die Klammer: ${b} − ${c} = ${zahlText(k)}. Dann fallen ${-k} € Schulden weg: + ${-k}.`
    };
    if (opts.zwischenschritt) return neu('reihenfolge', ['klammer_negativ', 'z', a, b, c], { ...felder, typ: 'schritte', frage: 'Rechne aus. Erst die Klammer.',
      schritte: [{ text: `Klammer: ${b} − ${c} =`, wert: k }, { text: `${a} − (${zahlText(k)}) =`, wert }] });
    return neu('reihenfolge', ['klammer_negativ', a, b, c], { ...felder, typ: 'zahl', frage: 'Rechne aus.', antwort: { wert } });
  }
}

export function reihenfolge(stufe, rng, opts = {}) {
  if (opts.minusminus && rng() < 0.25) return klammerNegativ(stufe, rng, { zwischenschritt: !((opts.formZaehler || {}).klammer_negativ >= 5) });
  for (let v = 0; v < 200; v++) {
    const form = stufe === 1 ? wahl(rng, ['a+b*c', 'a-b*c', '(a+b)*c', '(a-b)*c'])
      : stufe === 2 ? wahl(rng, ['a-(b+c)', 'a+b*c', '(a-b)*c', 'a-b*c'])
      : wahl(rng, ['a-b*cN', 'a-(b+c)', 'a*b-c*d']);
    const a = zufall(rng, 2, stufe === 1 ? 20 : 40), b = zufall(rng, 2, 9), c = zufall(rng, 2, stufe === 3 ? 12 : 9), d = zufall(rng, 2, 9);
    let rechnung, wert, weg, erkl;
    if (form === 'a+b*c') { wert = a + b * c; rechnung = `${a} + ${b} · ${c}`; weg = `${rechnung} = ${a} + ${b * c} = ${wert}`; erkl = `Zuerst Punkt: ${b} · ${c} = ${b * c}.`; }
    if (form === 'a-b*c' || form === 'a-b*cN') {
      wert = a - b * c; rechnung = `${a} − ${b} · ${c}`; weg = `${rechnung} = ${a} − ${b * c} = ${zahlText(wert)}`;
      if (form === 'a-b*c' && wert <= 0) continue;
      if (form === 'a-b*cN' && wert >= 0) continue;
      erkl = `Zuerst Punkt: ${b} · ${c} = ${b * c}.` + (wert < 0 ? ` Dann ${a} € haben, ${b * c} € ausgeben.` : '');
    }
    if (form === '(a+b)*c') { if (a > 12) continue; wert = (a + b) * c; rechnung = `(${a} + ${b}) · ${c}`; weg = `${rechnung} = ${a + b} · ${c} = ${wert}`; erkl = `Zuerst die Klammer: ${a} + ${b} = ${a + b}.`; }
    if (form === '(a-b)*c') { if (a <= b || a - b > 12) continue; wert = (a - b) * c; rechnung = `(${a} − ${b}) · ${c}`; weg = `${rechnung} = ${a - b} · ${c} = ${wert}`; erkl = `Zuerst die Klammer: ${a} − ${b} = ${a - b}.`; }
    if (form === 'a-(b+c)') {
      const bb = zufall(rng, 2, 30), cc = zufall(rng, 2, 30);
      wert = a - (bb + cc); rechnung = `${a} − (${bb} + ${cc})`; weg = `${rechnung} = ${a} − ${bb + cc} = ${zahlText(wert)}`;
      erkl = `Zuerst die Klammer: ${bb} + ${cc} = ${bb + cc}.` + (wert < 0 ? ` Dann ${a} € haben, ${bb + cc} € ausgeben.` : '');
      if (wert === 0) continue;
      return neu('reihenfolge', [form, a, bb, cc], { thema: 'reihenfolge', typ: 'zahl', stufe, rechnung, frage: 'Rechne aus.', antwort: { wert }, hinweise: wert < 0 ? ['klammer', 'euro'] : ['klammer'], loesungsweg: [weg], erklaerung: erkl });
    }
    if (form === 'a*b-c*d') { const aa = zufall(rng, 2, 9); wert = aa * b - c * d; rechnung = `${aa} · ${b} − ${c} · ${d}`; weg = `${rechnung} = ${aa * b} − ${c * d} = ${zahlText(wert)}`; erkl = `Zuerst beide Punkt-Rechnungen: ${aa * b} und ${c * d}.` + (wert < 0 ? ` Dann ${aa * b} € haben, ${c * d} € ausgeben.` : ''); if (wert === 0) continue;
      return neu('reihenfolge', [form, aa, b, c, d], { thema: 'reihenfolge', typ: 'zahl', stufe, rechnung, frage: 'Rechne aus.', antwort: { wert }, hinweise: wert < 0 ? ['klammer', 'euro'] : ['klammer'], loesungsweg: [weg], erklaerung: erkl });
    }
    if (Math.abs(wert) > 100) continue;
    return neu('reihenfolge', [form, a, b, c], { thema: 'reihenfolge', typ: 'zahl', stufe, rechnung, frage: 'Rechne aus.', antwort: { wert }, hinweise: wert < 0 ? ['klammer', 'euro'] : ['klammer'], loesungsweg: [weg], erklaerung: erkl });
  }
}

// ---------- Potenzen ----------

const HOCH = { 2: '²', 3: '³', 4: '⁴' };

export function potenz(stufe, rng, opts = {}) {
  if (opts.bonus) {
    if (rng() < 0.5) {
      const [basis, exp] = wahl(rng, [[2, 4], [3, 4], [10, 4]]);
      const wert = basis ** exp;
      return neu('potenz', [basis, exp], { thema: 'potenzen', typ: 'schritte', stufe: 3, bonus: true, rechnung: `${basis}${HOCH[exp]}`, frage: 'Hoch 4 heißt 4-mal malnehmen. Rechne aus. Schreib die Zwischenergebnisse auf.', schritte: potenzSchritte(basis, exp), hinweise: ['potenz'], loesungsweg: potenzWeg(basis, exp), erklaerung: `Viermal die ${basis} malnehmen.` });
    }
    const [x, y] = wahl(rng, [[[3, 2], [2, 3]], [[5, 2], [3, 3]], [[10, 2], [5, 3]], [[6, 2], [3, 3]], [[4, 3], [7, 2]], [[9, 2], [4, 3]]]);
    const opt = [x, y].map(([b, e]) => `${b}${HOCH[e]}`);
    const w = [x, y].map(([b, e]) => b ** e);
    return neu('potenz-vergleich', [opt.join('|')], { thema: 'potenzen', typ: 'auswahl', stufe: 3, bonus: true, frage: 'Was ist größer?', optionen: opt, antwort: { richtig: w[0] > w[1] ? 0 : 1 }, hinweise: ['potenz'], loesungsweg: [`${opt[0]} = ${w[0]}`, `${opt[1]} = ${w[1]}`], erklaerung: `${Math.max(...w)} ist größer als ${Math.min(...w)}.` });
  }
  let basis, exp;
  if (stufe === 1) { basis = zufall(rng, 2, 10); exp = 2; }
  else { [basis, exp] = wahl(rng, [[11, 2], [12, 2], [20, 2], [30, 2], [40, 2], [2, 3], [3, 3], [4, 3], [5, 3], [10, 3], [zufall(rng, 6, 9), 2]]); }
  const wert = basis ** exp;
  let erkl = exp === 2 ? `Hoch 2: die ${basis} zweimal malnehmen.` : `Hoch 3: die ${basis} dreimal malnehmen.`;
  if (basis % 10 === 0 && exp === 2 && basis > 10) erkl = `Trick: ${basis / 10} · ${basis / 10} = ${(basis / 10) ** 2}, dann zwei Nullen anhängen.`;
  if (basis === 10 && exp === 3) erkl = 'Bei 10 hoch 3 hängst du 3 Nullen an die 1.';
  if (basis === 11 && exp === 2) erkl = 'Tipp: 10 · 11 = 110, dann noch 11 dazu.';
  if (basis === 12 && exp === 2) erkl = 'Tipp: 10 · 12 = 120, dann 2 · 12 = 24 dazu.';
  const kette = Array(exp).fill(basis).join(' · ');
  // Ab Hoch 3 mit Zwischenergebnis (Wunsch Vater, 03 Abschnitt 6.1)
  if (exp >= 3) return neu('potenz', [basis, exp], { thema: 'potenzen', typ: 'schritte', stufe, rechnung: `${basis}${HOCH[exp]}`, frage: 'Rechne aus. Schreib das Zwischenergebnis auf.', schritte: potenzSchritte(basis, exp), hinweise: ['potenz'], loesungsweg: potenzWeg(basis, exp), erklaerung: erkl });
  return neu('potenz', [basis, exp], { thema: 'potenzen', typ: 'zahl', stufe, rechnung: `${basis}${HOCH[exp]}`, frage: 'Rechne aus.', antwort: { wert }, hinweise: ['potenz'], loesungsweg: [`${basis}${HOCH[exp]} = ${kette} = ${wert}`], erklaerung: erkl });
}

// Hoch 3: „Zwischenergebnis =“, Hoch 4: „1. Zwischenergebnis =“, „2. Zwischenergebnis =“; zuletzt „4³ =“
function potenzSchritte(basis, exp) {
  const zw = [];
  for (let k = 2; k < exp; k++) zw.push(basis ** k);
  const schritte = zw.map((w, i) => ({ text: zw.length === 1 ? 'Zwischenergebnis =' : `${i + 1}. Zwischenergebnis =`, wert: w }));
  return [...schritte, { text: `${basis}${HOCH[exp]} =`, wert: basis ** exp }];
}
function potenzWeg(basis, exp) {
  const weg = [];
  for (let k = 1; k < exp; k++) weg.push(`${basis ** k} · ${basis} = ${basis ** (k + 1)}`);
  return weg;
}

// ---------- Einmaleins ----------

export function einmaleins(stufe, rng, opts = {}) {
  // Geteilt ab Stufe 2 (Wunsch Vater); opts.art erzwingt 'mal' oder 'geteilt' (für gemischte Dreierblöcke)
  const geteilt = opts.art ? opts.art === 'geteilt' : stufe >= 2 && rng() < (stufe === 2 ? 0.4 : 0.5);
  let a = stufe === 1 ? zufall(rng, 2, 5) : zufall(rng, 3, 10);
  let b = stufe === 1 ? zufall(rng, 2, 10) : zufall(rng, 6, 10);
  if (rng() < 0.5) [a, b] = [b, a];
  const p = a * b;
  if (geteilt) {
    return neu('einmaleins', ['geteilt', p, a], { thema: 'einmaleins', typ: 'zahl', stufe, rechnung: `${p} : ${a}`, frage: 'Rechne aus.', antwort: { wert: b }, hinweise: ['einmaleins'], loesungsweg: [`${p} : ${a} = ${b}`, `Kontrolle: ${a} · ${b} = ${p}`], erklaerung: `Frag dich: Welche Zahl mal ${a} gibt ${p}?` });
  }
  let weg = [`${a} · ${b} = ${p}`], erkl = `Tauschen ist erlaubt: ${a} · ${b} = ${b} · ${a}.`;
  const neun = a === 9 ? b : b === 9 ? a : null;
  const fuenf = a === 5 ? b : b === 5 ? a : null;
  if (neun) { weg = [`10 · ${neun} = ${10 * neun}`, `${10 * neun} − ${neun} = ${p}`]; erkl = `Mal 9: erst mal 10, dann einmal weniger.`; }
  else if (fuenf && fuenf % 2 === 0) { weg = [`10 · ${fuenf} = ${10 * fuenf}`, `${10 * fuenf} : 2 = ${p}`]; erkl = 'Mal 5: erst mal 10, dann halbieren.'; }
  else if (a === 2 || b === 2) erkl = 'Mal 2 heißt verdoppeln.';
  return neu('einmaleins', ['mal', a, b], { thema: 'einmaleins', typ: 'zahl', stufe, rechnung: `${a} · ${b}`, frage: 'Rechne aus.', antwort: { wert: p }, hinweise: ['einmaleins'], loesungsweg: weg, erklaerung: erkl });
}

// ---------- Mal 10 / durch 10 ----------

export function mal10(stufe, rng) {
  const mal = rng() < 0.5;
  let x;
  if (stufe === 1) x = mal ? zufall(rng, 2, 99) : zufall(rng, 2, 99) * 10;
  else if (stufe === 2) x = mal ? zufall(rng, 11, 99) / 10 : zufall(rng, 11, 99);
  else x = mal ? zufall(rng, 101, 999) / 100 : zufall(rng, 101, 999);
  if (!mal && stufe > 1 && x % 10 === 0) x += 1;
  if (mal && stufe > 1 && Number.isInteger(x)) x += stufe === 2 ? 0.5 : 0.25;
  const wert = mal ? Math.round(x * 100) / 10 : Math.round(x * 10) / 100;
  const rechnung = `${zahlText(x)} ${mal ? '·' : ':'} 10`;
  const regel = Number.isInteger(x) && mal ? 'eine Null anhängen' : mal ? 'Komma 1 Stelle nach rechts' : Number.isInteger(wert) ? 'eine Null weg' : 'Komma 1 Stelle nach links';
  return neu('mal10', [mal ? 'mal' : 'durch', x], { thema: 'mal-10', typ: 'zahl', stufe, rechnung, frage: 'Rechne aus.', antwort: { wert }, hinweise: ['mal10'], loesungsweg: [`${rechnung} → ${regel} → ${zahlText(wert)}`], erklaerung: mal ? 'Mal 10 macht die Zahl größer.' : 'Durch 10 macht die Zahl kleiner.' });
}

// ---------- Prozent von … ----------

const PROZENT_REGEL = { 50: 2, 25: 4, 10: 10, 20: 5 };

export function prozent(stufe, rng, opts = {}) {
  // opts.saetze (Auftrag 36): nur diese Prozentsätze, Ergebnis glatt in Euro
  const liste = stufe === 1 ? [50, 10, 25] : [50, 25, 10, 20, 75];
  const erlaubt = opts.saetze ? liste.filter(x => opts.saetze.includes(x)) : liste;
  const fest = opts.saetze ? wahl(rng, erlaubt.length ? erlaubt : liste) : null; // gleich verteilt, dann passenden Grundwert suchen
  for (let v = 0; v < 400; v++) {
    const p = fest || wahl(rng, liste);
    let g;
    if (p === 50) g = stufe === 1 ? zufall(rng, 5, 100) * 2 : zufall(rng, 5, 150) * (stufe === 2 ? 1 : 2);
    if (p === 10) g = stufe === 1 ? zufall(rng, 2, 50) * 10 : zufall(rng, 11, 300);
    if (p === 25) g = stufe === 1 ? zufall(rng, 2, 25) * 4 : zufall(rng, 3, 60) * 2;
    if (p === 20) g = zufall(rng, 2, 60) * 5;
    if (p === 75) g = zufall(rng, 2, 40) * 4;
    const wert = Math.round(g * p) / 100;
    if ((stufe === 1 || opts.saetze) && !Number.isInteger(wert)) continue;
    if (!Number.isInteger(wert * 100) || wert * 100 % 10 !== 0 && wert * 100 % 50 !== 0 && wert * 100 % 25 !== 0) continue;
    const weg = p === 75 ? [`${g} : 4 = ${geld(g / 4)}`, `${geld(g / 4)} · 3 = ${geld(wert)}`] : [`${g} : ${PROZENT_REGEL[p]} = ${geld(wert)}`];
    const erkl = p === 75 ? 'Erst ein Viertel, dann mal 3.' : `${p} % heißt: durch ${PROZENT_REGEL[p]}.`;
    return neu('prozent', [p, g], { thema: 'prozent', typ: 'zahl', stufe, rechnung: `${p} % von ${g} €`, frage: 'Wie viel Euro sind das?', antwort: { wert, einheit: '€' }, hinweise: ['prozent'], loesungsweg: weg, erklaerung: erkl + (Number.isInteger(wert) ? '' : ` Bei Geld schreibt man ${geld(wert)} €.`) });
  }
}

// ---------- Prozent-Baukasten ----------

export function baukasten(stufe, rng, opts = {}) {
  if (opts.bonus) {
    const g = zufall(rng, 2, 25) * 20;
    const z = g / 10, f = z / 2;
    return neu('baukasten', [15, g, 'bonus'], { thema: 'prozent-baukasten', typ: 'schritte', stufe: 3, bonus: true, frage: `15 % von ${g} €`, schritte: [{ text: '10 % =', wert: z, einheit: '€' }, { text: '5 % =', wert: f, einheit: '€' }, { text: `15 % = ${geld(z)} + ${geld(f)} =`, wert: z + f, einheit: '€' }], hinweise: ['baukasten'], loesungsweg: [`10 % = ${geld(z)} €`, `5 % = ${geld(f)} €`, `15 % = ${geld(z + f)} €`], erklaerung: '15 % sind 10 % und 5 % zusammen.' });
  }
  const p = wahl(rng, [30, 40, 60, 70, 5]);
  let g = p === 5 ? zufall(rng, 2, 25) * 20 : stufe === 3 ? zufall(rng, 3, 100) * 5 : zufall(rng, 2, 40) * 10;
  const z = g / 10;
  const k = p / 10;
  const wert = Math.round(g * p) / 100;
  if (!Number.isInteger(wert * 100)) return baukasten(stufe, rng);
  const zweiter = p === 5 ? `5 % = ${geld(z)} : 2 =` : `${p} % = ${geld(z)} · ${k} =`;
  const weg = [`${g} : 10 = ${geld(z)}`, p === 5 ? `${geld(z)} : 2 = ${geld(wert)}` : `${geld(z)} · ${k} = ${geld(wert)}`];
  const erkl = p === 5 ? '5 % sind die Hälfte von 10 %.' : `${p} % sind ${k}-mal 10 %.`;
  if (stufe === 1) {
    return neu('baukasten', [p, g, 'schritte'], { thema: 'prozent-baukasten', typ: 'schritte', stufe, frage: `${p} % von ${g} €`, schritte: [{ text: '10 % =', wert: z, einheit: '€' }, { text: zweiter, wert, einheit: '€' }], hinweise: ['baukasten'], loesungsweg: weg, erklaerung: erkl });
  }
  return neu('baukasten', [p, g], { thema: 'prozent-baukasten', typ: 'zahl', stufe, rechnung: `${p} % von ${g} €`, frage: 'Wie viel Euro sind das?', antwort: { wert, einheit: '€' }, hinweise: ['baukasten'], loesungsweg: weg, erklaerung: erkl });
}

// ---------- Runden ----------

export function runden(stufe, rng) {
  // Stellen nach dem Komma, auf die gerundet wird (0 = ganze Zahl)
  const d = stufe === 1 ? wahl(rng, [1, 1, 0]) : stufe === 2 ? wahl(rng, [0, 1, 1, 2]) : wahl(rng, [0, 1, 2, 2, 3]);
  const extra = stufe === 1 ? 1 : wahl(rng, [1, 1, 2]);
  const m = d + extra;
  let ganz = stufe === 3 ? wahl(rng, [zufall(rng, 1, 99), 9, 19, 99]) : zufall(rng, 1, 60);
  let ziffern;
  for (let v = 0; v < 200; v++) {
    ziffern = Array.from({ length: m }, () => zufall(rng, 0, 9));
    const sprung = d === 0 ? (ganz % 10 === 9 && ziffern[0] >= 5) : (ziffern[d - 1] === 9 && ziffern[d] >= 5);
    if (stufe === 1 && (sprung || ziffern[d] === 5)) continue;
    if (stufe === 3 && rng() < 0.5) { if (d > 0) ziffern[d - 1] = 9; else ganz = ganz - (ganz % 10) + 9; ziffern[d] = zufall(rng, 5, 9); }
    if (stufe === 2 && rng() < 0.25) ziffern[d] = 5;
    if (ziffern[m - 1] === 0) ziffern[m - 1] = zufall(rng, 1, 9) === ziffern[d] && m - 1 === d ? 1 : (m - 1 === d ? ziffern[d] || 1 : zufall(rng, 1, 9));
    break;
  }
  const N = ganz * 10 ** m + Number(ziffern.join(''));
  const q = Math.floor(N / 10 ** (m - d)) + (ziffern[d] >= 5 ? 1 : 0);
  const wert = q / 10 ** d;
  const auf = ziffern[d] >= 5;
  const zahl = `${ganz},${ziffern.join('')}`;
  const anzeige = zahlText(wert, d);
  const frage = d === 0 ? 'Runde auf eine ganze Zahl.' : d === 1 ? 'Runde auf eine Stelle nach dem Komma.' : `Runde auf ${d} Stellen nach dem Komma.`;
  const strich = d === 0 ? `${ganz}|,${ziffern.join('')}` : `${ganz},${ziffern.slice(0, d).join('')}|${ziffern.slice(d).join('')}`;
  const schau = d === 0 ? 'Schau auf die 1. Stelle nach dem Komma.' : `Schau auf die ${d + 1}. Stelle nach dem Komma.`;
  const erkl = `${schau} Die ${ziffern[d]} heißt ${auf ? 'aufrunden' : 'abrunden'}.` + (auf && ((d > 0 && ziffern[d - 1] === 9) || (d === 0 && ganz % 10 === 9)) ? ' Aus 9 wird 10, darum springt die Stelle davor.' : '');
  return neu('runden', [zahl, d], { thema: 'runden', typ: 'zahl', stufe, rechnung: `${zahl} ≈ ?`, frage, antwort: { wert }, hinweise: d === 1 ? ['runden'] : ['runden', 'runden2'], loesungsweg: [`${strich} → ${auf ? 'aufrunden' : 'abrunden'} → ${anzeige}`], erklaerung: erkl });
}

// ---------- Bruch aus Bild ----------

export function bruchBild(stufe, rng) {
  let bild, z, n, kuerzen = false, erkl = 'Oben die gefärbten Teile, unten alle Teile.';
  if (stufe === 1) {
    if (rng() < 0.6) { n = wahl(rng, [2, 4, 5, 10]); z = zufall(rng, 1, n - 1); bild = { form: 'streifen', teile: n, gefaerbt: z }; }
    else { n = wahl(rng, [2, 4]); z = zufall(rng, 1, n - 1); bild = { form: 'kreis', teile: n, gefaerbt: z }; }
  } else if (stufe === 2) {
    const sp = wahl(rng, [4, 5]); n = 2 * sp; z = zufall(rng, 1, n - 1);
    bild = { form: 'rechteck', zeilen: 2, spalten: sp, gefaerbt: z };
    erkl = `Das Rechteck hat 2 Reihen mit je ${sp} Kästchen. Das sind ${n} Teile.`;
  } else {
    n = 4; z = wahl(rng, [1, 2, 3]); bild = { form: 'quadrat', gefaerbt: z }; kuerzen = true;
    erkl = z === 2 ? '2/4 ist dasselbe wie 1/2.' : 'Das Quadrat hat 4 Felder.';
  }
  return neu('bruch-bild', [bild.form, n, z], { thema: 'bruch-bild', typ: 'bruch', stufe, bild, frage: 'Welcher Bruch ist gefärbt?', antwort: { zaehler: z, nenner: n, kuerzen_erlaubt: kuerzen }, hinweise: ['bruch'], loesungsweg: [`${z} von ${n} Teilen gefärbt → ${z}/${n}`], erklaerung: erkl });
}

// ---------- Kugel ----------

const KUGEL_GESCHICHTEN = [
  { ding: 'Ein Wasserball', satz: 'Er wird am Strand aufgepustet.', frage: 'Wie viel cm³ Luft passt in den Ball?', art: 'V' },
  { ding: 'Ein Fußball', satz: 'Er wird mit einer Pumpe aufgepumpt.', frage: 'Wie viel cm³ Luft passt in den Ball?', art: 'V' },
  { ding: 'Eine Glaskugel', satz: 'Sie ist innen mit Wasser gefüllt.', frage: 'Wie viel cm³ Wasser passt hinein?', art: 'V' },
  { ding: 'Ein Basketball', satz: 'Er ist außen mit Leder überzogen.', frage: 'Wie viel cm² Leder braucht man?', art: 'O' },
  { ding: 'Ein Globus', satz: 'Die Weltkarte ist außen aufgeklebt.', frage: 'Wie viel cm² Papier hat die Weltkarte?', art: 'O' },
  { ding: 'Eine Weihnachtskugel', satz: 'Sie wird außen bemalt.', frage: 'Wie viel cm² Fläche wird bemalt?', art: 'O' },
  // Auftrag 40: Ball, Kugel aus Holz, Seifenblase, Globus
  { ding: 'Eine Kugel aus Holz', satz: 'Sie ist ganz aus Holz.', frage: 'Wie viel cm³ Holz braucht man?', art: 'V' },
  { ding: 'Eine Kugel aus Holz', satz: 'Sie wird ganz mit Farbe angemalt.', frage: 'Wie viel cm² muss man anmalen?', art: 'O' },
  { ding: 'Eine Seifenblase', satz: 'Sie schwebt durch die Luft.', frage: 'Wie viel cm³ Luft ist in der Seifenblase?', art: 'V' },
  { ding: 'Ein Ball', satz: 'Er wird außen mit Stoff bezogen.', frage: 'Wie viel cm² Stoff braucht man?', art: 'O' }
];
// Halbe Kugel (Auftrag 40, ab Freigabe `halbkugel`): Volumen der Kugel : 2
const HALBKUGEL = [
  { text: 'Eine Schüssel hat die Form einer halben Kugel.', frage: 'Wie viel cm³ passen in die Schüssel?' },
  { text: 'Eine Kuppel aus Glas hat die Form einer halben Kugel.', frage: 'Wie viel cm³ Luft ist unter der Kuppel?' },
  { text: 'Eine Halbkugel ist aus Holz.', frage: 'Wie viel cm³ Holz braucht man?' }
];
const KUGEL_R1 = [1, 2, 3, 5, 10];

export function kugel(stufe, rng, opts = {}) {
  if (stufe === 1 && opts.halbkugel && rng() < 0.35) return halbkugel(rng);
  const mitD = stufe >= 2 && rng() < 0.6;
  const r = stufe === 1 ? wahl(rng, KUGEL_R1) : zufall(rng, 3, 12);
  const g = stufe >= 2 && rng() < (stufe === 3 ? 1 : 0.4) ? wahl(rng, KUGEL_GESCHICHTEN) : null;
  const art = g ? g.art : wahl(rng, ['V', 'O']);
  const schritte = [], weg = [];
  // Nachtrag 43b: Schreibweise der Schule „Oberflächeninhalt O“ (O = A_O), mit Auswahl wie bei Geschichten
  const schule = !g && rng() < 0.4;
  if (schule) { schritte.push({ text: 'Volumen oder Oberfläche?', optionen: ['Volumen', 'Oberfläche'], richtig: art === 'V' ? 0 : 1 }); weg.push(art === 'V' ? 'Volumen V → V (Volumen)' : 'Oberflächeninhalt O → A_O (Oberfläche), O ist dasselbe wie A_O'); }
  if (g) { schritte.push({ text: 'Volumen oder Oberfläche?', optionen: ['Volumen', 'Oberfläche'], richtig: art === 'V' ? 0 : 1 }); weg.push(art === 'V' ? '„passt hinein“ → V (Volumen)' : '„außen“ → A_O (Oberfläche)'); }
  if (mitD) { schritte.push({ text: 'Radius r =', wert: r, einheit: 'cm' }); weg.push(`r = ${2 * r} : 2 = ${r} cm`); }
  let x;
  if (art === 'V') {
    x = 4 / 3 * Math.PI * r ** 3;
    schritte.push({ text: 'r · r =', wert: r * r }, { text: 'r³ =', wert: r ** 3 }, gs({ text: `V = 4/3 · π · ${r ** 3} =`, wert: r3(x), toleranz: 0.01 }, x), { text: 'Runde auf eine Stelle nach dem Komma. V ≈', wert: r1(x), einheit: 'cm³', runden: 1 });
    weg.push(`${r} · ${r} = ${r * r}`, `r³ = ${r * r} · ${r} = ${r ** 3}`, `V = 4/3 · π · r³: 4 ÷ 3 × π × ${r ** 3} = ${zahlText(r3(x))}…`, `V ≈ ${zahlText(r1(x), 1)} cm³`);
  } else {
    x = 4 * Math.PI * r ** 2;
    schritte.push({ text: 'r² =', wert: r ** 2 }, gs({ text: `A_O = 4 · π · ${r ** 2} =`, wert: r3(x), toleranz: 0.01 }, x), { text: 'Runde auf eine Stelle nach dem Komma. A_O ≈', wert: r1(x), einheit: 'cm²', runden: 1 });
    weg.push(`r² = ${r} · ${r} = ${r ** 2}`, `A_O = 4 · π · r²: 4 × π × ${r ** 2} = ${zahlText(r3(x))}…`, `A_O ≈ ${zahlText(r1(x), 1)} cm²`);
  }
  const mass = mitD ? `einen Durchmesser von ${2 * r} cm` : `einen Radius von ${r} cm`;
  const felder = {
    thema: 'kugel', typ: 'schritte', stufe, taschenrechner: true, bild: mitD ? { form: 'kugel', d: 2 * r } : { form: 'kugel', r },
    schritte, hinweise: g ? ['kugel', 'runden', 'lang'] : ['kugel', 'runden'], loesungsweg: weg,
    gegeben: [mitD ? { name: 'Durchmesser d', wert: 2 * r, einheit: 'cm' } : { name: 'Radius r', wert: r, einheit: 'cm' }],
    erklaerung: (art === 'V' ? 'Formelsammlung, Kasten Kugel, Zeile Volumen: V = 4/3 · π · r³.' : 'Formelsammlung, Kasten Kugel, Zeile Oberfläche: A_O = 4 · π · r².') + (mitD ? ' In der Formel steht r, nicht d.' : '')
  };
  if (g) { felder.geschichte = `${g.ding} hat ${mass}. ${g.satz}`; felder.frage = g.frage; }
  else if (schule) felder.frage = `Eine Kugel hat ${mitD ? `den Durchmesser d = ${2 * r}` : `den Radius r = ${r}`} cm. ${art === 'V' ? 'Berechne das Volumen V.' : 'Berechne den Oberflächeninhalt O.'}`;
  else felder.frage = mitD ? `Eine Kugel hat den Durchmesser d = ${2 * r} cm. Wie groß ist ${art === 'V' ? 'das Volumen' : 'die Oberfläche'}?` : `Kugel mit r = ${r} cm: Wie groß ist ${art === 'V' ? 'das Volumen' : 'die Oberfläche'}?`;
  return neu('kugel', [art, mitD ? 'd' : 'r', mitD ? 2 * r : r, g ? KUGEL_GESCHICHTEN.indexOf(g) : schule ? 's' : 'x'], felder);
}
function halbkugel(rng) {
  const g = wahl(rng, HALBKUGEL), r = wahl(rng, KUGEL_R1.concat([4, 6]));
  const vk = 4 / 3 * Math.PI * r ** 3, v = vk / 2;
  const schritte = [{ text: 'r³ =', wert: r ** 3 }, gs({ text: 'Volumen der ganzen Kugel: V = 4/3 · π · r³ =', wert: r3(vk), toleranz: 0.01 }, vk),
    gsAus({ text: 'Eine halbe Kugel: Volumen der Kugel : 2 =', wert: r3(v), toleranz: 0.01 }, [vk], (k) => k / 2), { text: 'Runde auf eine Stelle nach dem Komma. V ≈', wert: r1(v), einheit: 'cm³', runden: 1 }];
  return neu('kugel', ['halb', r, HALBKUGEL.indexOf(g)], {
    thema: 'kugel', typ: 'schritte', stufe: 1, form: 'halbkugel', taschenrechner: true, bild: { form: 'kugel', r },
    geschichte: `${g.text} Der Radius ist ${r} cm.`, frage: g.frage,
    gegeben: [{ name: 'Radius r', wert: r, einheit: 'cm' }],
    schritte, hinweise: ['kugel', 'runden'],
    loesungsweg: [`r³ = ${r} · ${r} · ${r} = ${r ** 3}`, `ganze Kugel: 4 ÷ 3 × π × ${r ** 3} = ${zahlText(r3(vk))}…`, `halbe Kugel: ${zahlText(r3(vk))}… : 2 = ${zahlText(r3(v))}…`, `V ≈ ${zahlText(r1(v), 1)} cm³`],
    erklaerung: 'Formelsammlung, Kasten Kugel, Zeile Volumen: V = 4/3 · π · r³. Eine halbe Kugel: Volumen der Kugel : 2. Das steht nicht in der Formelsammlung.'
  });
}

// ---------- Zylinder (03 Abschnitt 6.2) ----------
// Stufe 1: Volumen mit r. Stufe 2: Volumen mit d („Radius r =“ ohne „d : 2“) und Geschichten.
// Stufe 3: Oberfläche (A_G, A_M, A_O) oder Mantel, mit „Was ist gesucht?“. Rechenweg wie auf dem Rechner: π × r² × h.

const ZYL_VOLUMEN = [
  { ding: 'Eine Dose hat die Form eines Zylinders.', pr: 'Sie', frage: 'Wie viel cm³ passen in die Dose?', r: [3, 6], h: [8, 15] },
  { ding: 'Ein Trinkglas hat die Form eines Zylinders.', pr: 'Es', frage: 'Wie viel cm³ Wasser passen in das Glas?', r: [3, 5], h: [8, 14] },
  { ding: 'Eine Regentonne hat die Form eines Zylinders.', pr: 'Sie', frage: 'Wie viel cm³ Wasser passen in die Regentonne?', r: [20, 40, 5], h: [50, 100, 10] },
  { ding: 'Eine Kerze hat die Form eines Zylinders.', pr: 'Sie', frage: 'Wie viel cm³ Wachs hat die Kerze?', r: [2, 5], h: [5, 20] },
  { ding: 'Ein kleiner Pool hat die Form eines Zylinders.', pr: 'Er', frage: 'Wie viel m³ Wasser passen in den Pool?', r: [1, 3], h: [1, 2], m: true }
];
// text(hoch, mass): hoch = „10 cm hoch“, mass = „Der Radius ist 4 cm.“
const ZYL_AUSSEN = [
  { art: 'O', frage: 'Wie viel cm² Blech braucht man für eine Dose?', text: (h, m) => `Eine Fabrik macht Dosen aus Blech. Eine Dose ist ${h}. ${m} Die Dose hat einen Boden und einen Deckel.` },
  { art: 'O', frage: 'Wie viel cm² Papier braucht man?', text: (h, m) => `Eine Geschenkdose ist ${h}. ${m} Die ganze Dose wird mit Papier beklebt, auch Boden und Deckel.` },
  { art: 'M', frage: 'Wie viel cm² Papier braucht man?', text: (h, m) => `Eine Dose ist ${h}. ${m} Um die Dose wird ein Etikett geklebt. Es geht einmal außen herum, nicht auf Boden und Deckel.` },
  { art: 'M', frage: 'Wie viel cm² Papier braucht man?', text: (h, m) => `Eine Laterne hat die Form eines Zylinders. Sie ist ${h}. ${m} Das Papier geht nur einmal außen herum.` },
  { art: 'V', frage: 'Wie viel cm³ Wasser passen in die Vase?', text: (h, m) => `Eine Vase hat die Form eines Zylinders. Sie ist ${h}. ${m}` }
];
const ausBereich = (rng, [a, b, schritt = 1]) => a + schritt * zufall(rng, 0, Math.floor((b - a) / schritt));

export function zylinder(stufe, rng, opts = {}) {
  let art = 'V', g = null, r = zufall(rng, 2, 10), h = zufall(rng, 3, 20), mitD = false, m = false;
  if (stufe === 2) {
    mitD = rng() < 0.7;
    if (rng() < 0.6) { g = wahl(rng, ZYL_VOLUMEN); r = ausBereich(rng, g.r); h = ausBereich(rng, g.h); m = !!g.m; }
  } else if (stufe === 3 && opts.ohneAuswahl) {
    // Etappe „Oberfläche und Mantel“: ohne „Was ist gesucht?“, die Frage nennt, was gesucht ist
    art = rng() < 0.5 ? 'O' : 'M';
  } else if (stufe === 3 && !opts.ohneGesucht4 && (opts.gesucht4 || rng() < 0.25)) {
    return zylinderGesucht4(rng);
  } else if (stufe === 3) {
    if (rng() < 0.35) art = 'O';
    else { g = wahl(rng, ZYL_AUSSEN); art = g.art; r = zufall(rng, 2, 8); h = zufall(rng, 5, 20); mitD = rng() < 0.5; }
  }
  const e = m ? 'm' : 'cm';
  const schritte = [], weg = [];
  if (g && stufe === 3) {
    const opt = art === 'M' ? ['Volumen', 'Mantel'] : ['Volumen', 'Oberfläche'];
    if (art === 'V' && rng() < 0.5) opt[1] = 'Mantel';
    schritte.push({ text: 'Was ist gesucht?', optionen: opt, richtig: art === 'V' ? 0 : 1 });
    weg.push(art === 'V' ? 'passt hinein → V (Volumen)' : art === 'M' ? 'außen herum → A_M (Mantel)' : 'Boden, Deckel und Mantel → A_O (Oberfläche)');
  }
  if (mitD) { schritte.push({ text: 'Radius r =', wert: r, einheit: e }); weg.push(`r = ${2 * r} : 2 = ${r} ${e}`); }
  let x, erkl;
  if (art === 'V') {
    x = Math.PI * r * r * h;
    schritte.push({ text: 'r² =', wert: r * r }, gs({ text: `V = π × ${r * r} × ${h} =`, wert: r3(x), toleranz: 0.01 }, x), { text: 'Runde auf eine Stelle nach dem Komma. V ≈', wert: r1(x), einheit: `${e}³`, runden: 1 });
    weg.push(`r² = ${r} · ${r} = ${r * r}`, `π × ${r * r} × ${h} = ${zahlText(r3(x))}…`, `V ≈ ${zahlText(r1(x), 1)} ${e}³`);
    erkl = 'Formelsammlung, Kasten Zylinder, Zeile Volumen: V = π · r² · h. Erst r², dann mal π und mal h.' + (mitD ? ' In der Formel steht r, nicht d.' : '');
  } else {
    const ag = Math.PI * r * r, am = 2 * Math.PI * r * h, ao = 2 * ag + am;
    const formel = !g; // ohne Geschichte: Formeln stehen in der Beschriftung (Einsetzen ist der Lerninhalt)
    if (art === 'O') schritte.push(gs({ text: formel ? 'A_G = π · r² =' : 'A_G =', wert: r3(ag), toleranz: 0.01, einheit: 'cm²' }, ag));
    schritte.push(gs({ text: formel ? 'A_M = 2 · π · r · h =' : 'A_M =', wert: r3(am), toleranz: 0.01, einheit: 'cm²' }, am));
    if (art === 'O') {
      schritte.push(gsAus({ text: formel ? 'A_O = 2 · A_G + A_M =' : 'A_O =', wert: r3(ao), toleranz: 0.02, einheit: 'cm²' }, [ag, am], (g, m) => 2 * g + m));
      weg.push(`A_G = π × ${r * r} = ${zahlText(r3(ag))}… cm²`);
    }
    weg.push(`A_M = 2 × π × ${r} × ${h} = ${zahlText(r3(am))}… cm²`);
    x = art === 'O' ? ao : am;
    const n = art === 'O' ? 'A_O' : 'A_M';
    if (art === 'O') weg.push(`A_O = 2 × ${zahlText(ag, 2)} + ${zahlText(am, 2)} = ${zahlText(2 * Math.round(ag * 100) / 100 + Math.round(am * 100) / 100, 2)} cm²`);
    schritte.push({ text: `Runde auf eine Stelle nach dem Komma. ${n} ≈`, wert: r1(x), einheit: 'cm²', runden: 1 });
    weg.push(`${n} ≈ ${zahlText(r1(x), 1)} cm²`);
    erkl = art === 'O' ? 'Ein Zylinder hat zwei Kreise (Boden und Deckel) und den Mantel. Formelsammlung, Kasten Zylinder, Zeile Oberfläche: A_O = 2 · A_G + A_M.' : 'Nur außen herum, also nur der Mantel. Formelsammlung, Kasten Zylinder, Zeile Mantelfläche: A_M = 2 · π · r · h.';
  }
  const mass = mitD ? `Der Durchmesser ist ${2 * r} ${e}.` : `Der Radius ist ${r} ${e}.`;
  const felder = {
    thema: 'zylinder', typ: 'schritte', stufe, taschenrechner: true,
    bild: { form: 'zylinder', ...(mitD ? { d: 2 * r } : { r }), h, ...(m ? { einheit: 'm' } : {}) },
    gegeben: [mitD ? { name: 'Durchmesser d', wert: 2 * r, einheit: e } : { name: 'Radius r', wert: r, einheit: e }, { name: 'Höhe h', wert: h, einheit: e }],
    schritte, hinweise: g ? ['zylinder', 'runden', 'lang'] : ['zylinder', 'runden'], loesungsweg: weg, erklaerung: erkl
  };
  if (g) {
    felder.geschichte = g.text ? g.text(`${h} ${e} hoch`, mass) : `${g.ding} ${g.pr} ist ${h} ${e} hoch. ${mass}`;
    felder.frage = g.frage;
  } else {
    const was = art === 'V' ? 'sein Volumen' : art === 'M' ? 'sein Mantel' : 'seine Oberfläche';
    felder.frage = `Ein Zylinder hat ${mitD ? `den Durchmesser d = ${2 * r}` : `den Radius r = ${r}`} ${e} und die Höhe h = ${h} ${e}. Wie groß ist ${was}?`;
  }
  return neu('zylinder', [art, mitD ? 'd' : 'r', mitD ? 2 * r : r, h, g ? (stufe === 3 ? ZYL_AUSSEN : ZYL_VOLUMEN).indexOf(g) : 'x'], felder);
}

// ---------- Geschichten ----------

const NAMEN = [['Emir', 'm'], ['Sara', 'w'], ['Ben', 'm'], ['Lina', 'w'], ['Noah', 'm'], ['Jana', 'w'], ['Paul', 'm'], ['Mia', 'w'], ['Leon', 'm'], ['Ayla', 'w'], ['Malik', 'm'], ['Nele', 'w'], ['Can', 'm'], ['Zoe', 'w']];
const pron = g => g === 'm' ? { er: 'Er', sein: 'seinem', seiner: 'seiner', ihm: 'ihm' } : { er: 'Sie', sein: 'ihrem', seiner: 'ihrer', ihm: 'ihr' };
const VERWANDTE = [['Bruder', 'm'], ['Schwester', 'w'], ['Vater', 'm'], ['Mutter', 'w'], ['Onkel', 'm'], ['Freund', 'm'], ['Freundin', 'w']];
const DINGE = [
  ['eine Kinokarte', 'für eine Kinokarte', 8, 15], ['ein Busticket', 'für ein Busticket', 3, 9], ['einen Döner und ein Getränk', 'für das Essen', 6, 12],
  ['ein Buch', 'für ein Buch', 8, 20], ['ein T-Shirt', 'für ein T-Shirt', 10, 30], ['ein Handyspiel', 'für ein Handyspiel', 5, 40],
  ['Kopfhörer', 'für Kopfhörer', 20, 80], ['Sneaker', 'für Sneaker', 40, 100], ['eine Konzertkarte', 'für eine Konzertkarte', 30, 90], ['ein Videospiel', 'für ein Videospiel', 30, 70]
];
const EINNAHMEN = [['als Taschengeld', 10, 50], ['für Rasenmähen beim Nachbarn', 5, 20], ['zum Geburtstag', 10, 100], ['für Babysitten', 10, 30], ['für Hilfe im Garten', 5, 25]];
const passend = (rng, liste, max, unten = 2, oben = 3) => { const ok = liste.filter(x => x[unten] <= max); const x = wahl(rng, ok.length ? ok : liste); return { x, n: zufall(rng, x[unten], Math.min(x[oben], max)) }; };
const UNNOETIG = ['Draußen scheint die Sonne.', 'Am Abend ist ein Fußballspiel im Fernsehen.', 'Morgen ist Mittwoch.'];

export function geldGeschichte(stufe, rng, opts = {}) {
  const [name, g] = wahl(rng, NAMEN);
  const p = pron(g);
  const max = stufe === 1 ? 20 : stufe === 2 ? 50 : 100;
  const vorlage = stufe === 3 ? wahl(rng, ['schulden-bekommt', 'kauf-leiht', 'kauf-dann-geld']) : wahl(rng, ['schulden-bekommt', 'kauf-leiht', 'noch-mehr-schulden']);
  const [verw, vg] = wahl(rng, VERWANDTE);
  const bei = `bei ${vg === 'm' ? p.sein : p.seiner} ${verw}`;
  let saetze = [], wert, weg, gegeben, erkl, param, karten;
  for (let v = 0; v < 100; v++) {
    const a = zufall(rng, 3, max), b = zufall(rng, 3, max), c = zufall(rng, 3, max);
    if (vorlage === 'schulden-bekommt') {
      const { x: einX, n: b2 } = passend(rng, EINNAHMEN, max, 1, 2);
      const ein = einX[0];
      if (a === b2) continue;
      if (opts.fokus === 'vorzeichen' && b2 > a && rng() < 0.5) continue;
      { const b = b2;
      saetze = [`${name} hat ${a} € Schulden ${bei}.`, `Dann bekommt ${p.er.toLowerCase() === 'er' ? 'er' : 'sie'} ${b} € ${ein}.`, `Mit dem Geld zahlt ${p.er.toLowerCase() === "er" ? "er" : "sie"} sofort Schulden zurück.`];
      wert = -a + b; weg = [`${M}${a} + ${b} = ${zahlText(wert)}`];
      karten = [['Am Anfang', `${M}${a}`, `${a}`], ['Dann', `+ ${b}`, `${M} ${b}`]];
      gegeben = [{ name: 'Schulden am Anfang', wert: a, einheit: '€' }, { name: 'bekommt', wert: b, einheit: '€' }];
      erkl = wert > 0 ? `Die ${a} € Schulden sind weg. Von den ${b} € bleiben ${wert} € übrig.` : `${b} € reichen nicht. Es bleiben ${-wert} € Schulden.`;
      param = [vorlage, a, b]; }
    } else if (vorlage === 'kauf-leiht') {
      const { x: dx, n: b } = passend(rng, DINGE, max);
      const ding = dx[0];
      if (b <= 3) continue;
      const a = zufall(rng, 1, b - 1);
      saetze = [`${name} hat ${a} € im Portemonnaie.`, `${p.er} kauft ${ding} für ${b} €.`, `${vg === 'm' ? 'Sein' : 'Seine'} ${verw} leiht ${p.ihm} das Geld, das fehlt.`];
      if (g === 'w') saetze[2] = `${vg === 'm' ? 'Ihr' : 'Ihre'} ${verw} leiht ${p.ihm} das Geld, das fehlt.`;
      wert = a - b; weg = [`${a} − ${b} = ${zahlText(wert)}`];
      karten = [['Am Anfang', `${a}`, `${M}${a}`], ['Kauf', `${M} ${b}`, `+ ${b}`]];
      gegeben = [{ name: 'Geld am Anfang', wert: a, einheit: '€' }, { name: 'Preis', wert: b, einheit: '€' }];
      erkl = `${name} bezahlt mit ${a} €. Es fehlen ${-wert} €, das sind Schulden.`;
      param = [vorlage, a, b];
    } else if (vorlage === 'noch-mehr-schulden') {
      const { x: dx, n: b } = passend(rng, DINGE, max);
      const fuer = dx[1];
      if (a + b > 100) continue;
      saetze = [`${name} hat schon ${a} € Schulden ${bei}.`, `Am nächsten Tag leiht ${p.er.toLowerCase() === 'er' ? 'er' : 'sie'} sich noch ${b} € ${fuer}.`];
      wert = -a - b; weg = [`${M}${a} − ${b} = ${zahlText(wert)}`];
      karten = [['Am Anfang', `${M}${a}`, `${a}`], ['Dann', `${M} ${b}`, `+ ${b}`]];
      gegeben = [{ name: 'Schulden am Anfang', wert: a, einheit: '€' }, { name: 'leiht sich noch', wert: b, einheit: '€' }];
      erkl = `Die Schulden werden größer: ${a} € und ${b} € sind ${a + b} € Schulden.`;
      param = [vorlage, a, b];
    } else {
      const { x: dx, n: b } = passend(rng, DINGE, max);
      const ding = dx[0];
      const a = zufall(rng, 1, b - 1);
      const { x: ex, n: c } = passend(rng, EINNAHMEN, max, 1, 2);
      if (b <= 3) continue;
      const zw = a - b; wert = zw + c;
      if (wert === 0 || Math.abs(wert) > 100) continue;
      saetze = [`${name} hat ${a} €.`, `${p.er} kauft ${ding} für ${b} € und leiht sich das fehlende Geld.`, `Eine Woche später bekommt ${p.er.toLowerCase() === 'er' ? 'er' : 'sie'} ${c} € ${ex[0]}.`];
      weg = [`${a} − ${b} = ${zahlText(zw)}`, `${zahlText(zw)} + ${c} = ${zahlText(wert)}`];
      karten = [['Am Anfang', `${a}`, `${M}${a}`], ['Kauf', `${M} ${b}`, `+ ${b}`], ['Später', `+ ${c}`, `${M} ${c}`]];
      gegeben = [{ name: 'Geld am Anfang', wert: a, einheit: '€' }, { name: 'Preis', wert: b, einheit: '€' }, { name: 'bekommt später', wert: c, einheit: '€' }];
      erkl = `Nach dem Kauf hat ${name} ${-zw} € Schulden. ${satzErgebnis(wert)}`;
      param = [vorlage, a, b, c];
    }
    break;
  }
  // Ganz kurze Geschichte (1–2 Sätze, ohne Merkzettel) für die kurzen Plätze: Text wird zur Gewohnheit
  if (opts.mini) {
    return neu('geld-mini', [...param, name], {
      thema: 'minus-zahlen', typ: 'zahl', stufe: 1, geschichte: saetze.slice(0, 2).join(' '),
      frage: `Hat ${name} danach Geld oder Schulden? Wie viel?`, antwort: { wert, einheit: '€' },
      hinweise: ['euro'], loesungsweg: weg, erklaerung: erkl
    });
  }
  if (stufe === 3 && rng() < 0.4) saetze.splice(1, 0, wahl(rng, UNNOETIG));
  const lang = saetze.length >= 3;
  // Rechnung legen: je Teil der Geschichte ein Kärtchen wählen (Geld oder Schulden, dazu oder weg)
  const legen = kartenSchritt('Leg die Rechnung. Wähle für jeden Teil ein Kärtchen.', karten, rng);
  const rechnung = karten.map(k => k[1]).join(' ');
  return neu('geld-geschichte', [...param, name], {
    thema: 'minus-zahlen', typ: 'schritte', stufe, geschichte: saetze.join(' '),
    frage: `Hat ${name} danach Geld oder Schulden? Wie viel?`,
    schritte: [legen, { text: `${rechnung} =`, wert, einheit: '€' }],
    hinweise: lang ? ['euro', 'lang'] : ['euro'],
    loesungsweg: [`Rechnung: ${rechnung}`, weg.length > 1 ? weg.join(' → ') : weg[0]], erklaerung: erkl, gegeben
  });
}

// Schritt „Rechnung legen“: karten = [[Bezeichnung, richtig, falsch], …]. Reihenfolge der zwei Kärtchen zufällig.
function kartenSchritt(text, karten, rng) {
  return {
    text,
    karten: karten.map(([label, ok, falsch]) => {
      const vorne = rng() < 0.5;
      return { label, optionen: vorne ? [ok, falsch] : [falsch, ok], richtig: vorne ? 0 : 1 };
    })
  };
}

const LAEDEN = [
  { laden: 'Im Sportgeschäft', nom: 'Ein Paar Fußballschuhe', verb: 'kostet', akk: 'die Fußballschuhe', preise: [60, 80, 90, 100, 120] },
  { laden: 'Im Elektromarkt', nom: 'Kopfhörer', verb: 'kosten', akk: 'die Kopfhörer', preise: [40, 60, 80, 100, 150] },
  { laden: 'Im Spieleladen', nom: 'Ein Videospiel', verb: 'kostet', akk: 'das Videospiel', preise: [40, 50, 60, 70, 80] },
  { laden: 'Im Fahrradladen', nom: 'Ein Fahrradhelm', verb: 'kostet', akk: 'den Helm', preise: [40, 50, 60, 80] },
  { laden: 'Im Modegeschäft', nom: 'Eine Jacke', verb: 'kostet', akk: 'die Jacke', preise: [60, 80, 90, 100, 120] },
  { laden: 'Im Handyladen', nom: 'Eine Handyhülle', verb: 'kostet', akk: 'die Handyhülle', preise: [20, 30, 40, 50] }
];

export function rabattGeschichte(stufe, rng, opts = {}) {
  const l = wahl(rng, LAEDEN);
  const [name] = wahl(rng, NAMEN);
  for (let v = 0; v < 100; v++) {
    const qs = (stufe >= 3 ? [30, 40, 20, 25] : [10, 20, 25, 50]).filter(x => !opts.saetze || opts.saetze.includes(x));
    const q = wahl(rng, qs.length ? qs : [10, 20, 25, 50]);
    const preis = wahl(rng, l.preise);
    const spar = preis * q / 100;
    if (!Number.isInteger(spar * 100) || ((stufe < 3 || opts.saetze) && !Number.isInteger(spar))) continue;
    const neuP = preis - spar;
    const saetze = [`${l.laden} gibt es diese Woche ${q} % Rabatt.`, `${l.nom} ${l.verb} normalerweise ${preis} €.`, `${name} kauft ${l.akk}.`];
    const regel = [30, 40].includes(q) ? `10 % = ${geld(preis / 10)} €, mal ${q / 10} = ${geld(spar)} €` : `${q} % von ${preis} € → ${preis} : ${PROZENT_REGEL[q]} = ${geld(spar)} €`;
    // Erst entscheiden, was zuerst gerechnet wird, dann die Rechnung für den neuen Preis legen
    const zuerst = rng() < 0.5 ? [`Was ${name} spart`, `Was ${name} bezahlt`] : [`Was ${name} bezahlt`, `Was ${name} spart`];
    const legen = kartenSchritt('Leg die Rechnung für den neuen Preis.', [['Preis', `${preis}`, `${geld(spar)}`], ['Rabatt', `${M} ${geld(spar)}`, `+ ${geld(spar)}`]], rng);
    return neu('rabatt-geschichte', [q, preis, LAEDEN.indexOf(l), name], {
      thema: 'rabatt', typ: 'schritte', stufe, geschichte: saetze.join(' '), frage: `Wie viel Euro spart ${name}? Wie viel muss ${name} bezahlen?`,
      schritte: [
        { text: 'Was rechnest du zuerst?', optionen: zuerst, richtig: zuerst.indexOf(`Was ${name} spart`) },
        { text: `Wie viel Euro spart ${name}?`, wert: spar, einheit: '€' },
        legen,
        { text: `Wie viel muss ${name} bezahlen?`, wert: neuP, einheit: '€' }
      ],
      hinweise: ['lang', 'text', [30, 40].includes(q) ? 'baukasten' : 'prozent'],
      loesungsweg: ['Zuerst: was gespart wird (der Rabatt)', regel, `Rechnung: ${preis} − ${geld(spar)}`, `${preis} € − ${geld(spar)} € = ${geld(neuP)} €`],
      erklaerung: 'Erst den Rabatt ausrechnen. Dann vom Preis abziehen.',
      gegeben: [{ name: 'Preis', wert: preis, einheit: '€' }, { name: 'Rabatt', wert: q, einheit: '%' }]
    });
  }
}

// ---------- Prozent mit Formel (Auftrag 30, ab Freigabe prozent_formel; Auftrag 47: Schreibweise der Formelsammlung) ----------
// W/p = G/100. Rechenweg: G und p finden, einsetzen (W bleibt stehen), G : 100 = 1 %, mal p = W.
// Stufe 1 Formel direkt (G nur Hunderter), Stufe 2 Formel im Text (Merkzettel G, p), Stufe 3 Rabatt mit Formel.
// Etwa jede 4. Aufgabe (Form „gpw“): „Was ist G, p und W?“ ohne Rechnen, nur Sätze mit W gesucht.
const PF_P = [5, 8, 12, 15, 18, 20, 25, 30, 35, 40, 45, 60, 65, 75];
const PF_TEXTE = [
  { k: 'bus', g: [20, 32], ganz: true, einheit: 'Kinder', text: (G, p) => `In einer Klasse sind ${G} Kinder. ${p} % kommen mit dem Bus.`, frage: 'Wie viele Kinder kommen mit dem Bus?' },
  { k: 'verein', g: [40, 600], ganz: true, einheit: 'Mitglieder', text: (G, p) => `Ein Sportverein hat ${G} Mitglieder. ${p} % davon spielen Fußball.`, frage: 'Wie viele Mitglieder spielen Fußball?' },
  { k: 'rabatt', g: [20, 600], ganz: false, einheit: '€', text: (G, p, d) => `${d.nom} kostet ${G} €. Heute gibt es ${p} % Rabatt.`, frage: () => 'Wie viel Euro sparst du?' },
  { k: 'erspart', g: [40, 400], ganz: false, einheit: '€', text: (G, p, d, n) => `${n[0]} hat ${G} € gespart. ${n[1] === 'm' ? 'Er' : 'Sie'} gibt ${p} % davon für ${d.akk} aus.`, frage: (d, n) => `Wie viel Euro gibt ${n[0]} aus?` },
  { k: 'saft', g: [200, 600], ganz: false, einheit: 'g', text: (G, p) => `Eine Flasche Saft hat ${G} g Inhalt. ${p} % davon sind Zucker.`, frage: 'Wie viel Gramm Zucker sind darin?' }
];
const PF_DINGE = [{ nom: 'Ein Handy', akk: 'ein Spiel', preis: [150, 600] }, { nom: 'Ein Fahrrad', akk: 'Kopfhörer', preis: [200, 600] }, { nom: 'Eine Jacke', akk: 'ein T-Shirt', preis: [40, 150] }, { nom: 'Ein Spiel', akk: 'eine Konzertkarte', preis: [20, 70] }, { nom: 'Ein Rucksack', akk: 'ein Buch', preis: [25, 90] }, { nom: 'Ein Paar Sneaker', akk: 'Sneaker', preis: [50, 150] }];
const pfW = (G, p) => Math.round(G * p) / 100;
const pf1 = (G) => Math.round(G) / 100;
// Zahl mit Einheit für Texte (Geld mit 2 Stellen)
const pfMit = (x, e) => e === '€' ? `${geld(x)} €` : e ? `${zahlText(x)} ${e}` : zahlText(x);
// Die Schritte ab „Einsetzen“: Formel mit W fest, G : 100 = 1 %, mal p
function pfSchritte(G, p, einheit, wLabel = 'W') {
  const e1 = einheit === '€' || einheit === 'g' ? einheit : '';
  return [
    { text: 'Setz G und p in die Formel ein. W bleibt stehen.', prozentformel: { G, p } },
    { text: '1 % = G : 100 =', wert: pf1(G), einheit: e1 },
    { text: `${wLabel} = 1 % · p =`, wert: pfW(G, p), einheit }
  ];
}
// Lösungsweg wie auf dem Bogen (Nachtrag 47b): vier Schritte, bei Geld 1 % mit 2 Stellen
const pfGeld2 = (x, e) => e === '€' && !Number.isInteger(x) ? `${zahlText(x, 2)} €` : pfMit(x, e);
const pfWeg = (G, p, einheit, wName = 'W') => {
  const e1 = einheit === '€' || einheit === 'g' ? einheit : '';
  return [`1 G und p finden, ${wName === 'W' ? 'W' : 'der Rabatt W'} ist gesucht → G = ${pfMit(G, einheit)}, p = ${p}`,
    `2 einsetzen, W bleibt stehen → W/${p} = ${G}/100`,
    `3 G : 100 = 1 % → ${G} : 100 = ${pfGeld2(pf1(G), e1)}`,
    `4 mal p → W = ${pfGeld2(pf1(G), e1)} · ${p} = ${pfMit(pfW(G, p), einheit)}`];
};
export function prozentFormel(stufe, rng, opts = {}) {
  // Auftrag 54: ab der Freigabe etwa jede 3. Aufgabe p oder G gesucht (opts.pg = erlaubte Formen)
  const pg = (opts.pg || []).filter(f => f === 'p' || f === 'g');
  if (opts.form && pg.includes(opts.form)) { const a = prozentRueck(opts.form, rng, opts); if (a) return a; }
  if (pg.length && rng() < (opts.pgAnteil ?? 1 / 3)) { const a = prozentRueck(wahl(rng, pg), rng, opts); if (a) return a; }
  if (opts.gpw !== false && rng() < (opts.gpwAnteil ?? 0.25)) { const g = prozentGpw(rng, pg.length && rng() < 0.5 ? wahl(rng, pg) : 'w', opts); if (g) return g; }
  for (let v = 0; v < 300; v++) {
    if (stufe === 1) {
      const p = rng() < 1 / 3 ? wahl(rng, [10, 25, 50]) : wahl(rng, PF_P);
      const G = zufall(rng, 1, 9) * 100, W = pfW(G, p);
      return neu('prozent-formel', ['direkt', G, p], {
        thema: 'prozent-formel', typ: 'schritte', stufe, taschenrechner: true, frage: `${p} % von ${G} €`,
        schritte: [{ text: 'G =', wert: G, einheit: '€' }, { text: 'p =', wert: p }, ...pfSchritte(G, p, '€')],
        hinweise: ['formel'], loesungsweg: pfWeg(G, p, '€'),
        erklaerung: 'G ist das Ganze (nach „von“), p die Zahl vor dem %. W ist gesucht.' + ([10, 25, 50].includes(p) ? ' Das geht auch im Kopf, das Ergebnis ist dasselbe.' : '')
      });
    }
    if (stufe === 2) {
      const t = wahl(rng, PF_TEXTE), d = wahl(rng, PF_DINGE), n = wahl(rng, NAMEN);
      const bereich = t.k === 'rabatt' ? d.preis : t.g;
      const p = wahl(rng, PF_P), G = zufall(rng, Math.max(20, bereich[0]), Math.min(600, bereich[1])), W = pfW(G, p);
      if (t.ganz ? !Number.isInteger(W) : !Number.isInteger(W * 100)) continue;
      if (t.einheit === 'g' && !Number.isInteger(W * 10)) continue;
      const frage = typeof t.frage === 'function' ? t.frage(d, n) : t.frage;
      return neu('prozent-formel', ['text', t.k, G, p, PF_DINGE.indexOf(d), NAMEN.indexOf(n)], {
        thema: 'prozent-formel', typ: 'schritte', stufe, kategorie: 'text', taschenrechner: true,
        geschichte: t.text(G, p, d, n), frage,
        gegeben: [{ name: 'G', wert: G, einheit: t.einheit }, { name: 'p', wert: p, einheit: '%' }],
        schritte: pfSchritte(G, p, t.einheit),
        hinweise: ['formel', 'text'], loesungsweg: pfWeg(G, p, t.einheit),
        erklaerung: 'Erst G und p aus dem Text holen. G ist das Ganze, p die Zahl vor dem %. W ist gesucht.'
      });
    }
    // Stufe 3: Rabatt mit Formel
    const d = wahl(rng, PF_DINGE);
    const p = wahl(rng, [10, 15, 20, 25, 30, 40]);
    const G = zufall(rng, d.preis[0], d.preis[1]);
    const W = pfW(G, p), neuP = Math.round((G - W) * 100) / 100;
    if (!Number.isInteger(W * 100)) continue;
    return neu('prozent-formel', ['rabatt', G, p, PF_DINGE.indexOf(d)], {
      thema: 'prozent-formel', typ: 'schritte', stufe, kategorie: 'text', taschenrechner: true,
      geschichte: `${d.nom} kostet ${G} €. Heute gibt es ${p} % Rabatt.`, frage: 'Wie viel kostet es jetzt?',
      gegeben: [{ name: 'G', wert: G, einheit: '€' }, { name: 'p', wert: p, einheit: '%' }],
      schritte: [...pfSchritte(G, p, '€', 'Rabatt W'), { text: 'Neuer Preis = G − W =', wert: neuP, einheit: '€', erinnerung: `G = ${geld(G)} €` }],
      hinweise: ['formel', 'text'], loesungsweg: [...pfWeg(G, p, '€', 'Rabatt'), `Neuer Preis: ${G} € − ${geld(W)} € = ${geld(neuP)} €`],
      erklaerung: 'Erst den Rabatt mit der Formel. Dann vom Preis abziehen.'
    });
  }
  return null;
}
// „Was ist G, p und W?“ (Auftrag 47): ein Satz aus Stufe 2, für G, p und W die passende Zahl wählen; W ist gesucht.
// Auftrag 54: ab den Freigaben prozent_p / prozent_g auch p bzw. G gesucht (Sätze aus PG_TEXTE, parameter[6] = 'p' | 'g').
export function prozentGpw(rng, gesucht = 'w', opts = {}) {
  if (gesucht === 'p' || gesucht === 'g') return prozentGpwRueck(gesucht, rng, opts);
  for (let v = 0; v < 200; v++) {
    const t = wahl(rng, PF_TEXTE), d = wahl(rng, PF_DINGE), n = wahl(rng, NAMEN);
    const bereich = t.k === 'rabatt' ? d.preis : t.g;
    const p = wahl(rng, PF_P), G = zufall(rng, Math.max(20, bereich[0]), Math.min(600, bereich[1]));
    if (t.ganz && !Number.isInteger(pfW(G, p))) continue;
    const frage = typeof t.frage === 'function' ? t.frage(d, n) : t.frage;
    const opt = [pfMit(G, t.einheit), `${p}`, '? (gesucht)'];
    return neu('prozent-formel', ['gpw', t.k, G, p, PF_DINGE.indexOf(d), NAMEN.indexOf(n)], {
      thema: 'prozent-formel', form: 'gpw', typ: 'schritte', stufe: 1, kategorie: 'text',
      geschichte: t.text(G, p, d, n), frage: `${frage} Rechne nicht. Ordne nur zu.`,
      schritte: [
        { text: 'G (Grundwert, das Ganze) =', optionen: opt, richtig: 0, zwei_versuche: true },
        { text: 'p (Prozentsatz, die Zahl vor dem %) =', optionen: opt, richtig: 1, zwei_versuche: true },
        { text: 'W (Prozentwert, der Teil) =', optionen: opt, richtig: 2, zwei_versuche: true }
      ],
      hinweise: ['formel', 'text'], loesungsweg: [`G = ${opt[0]} (das Ganze)`, `p = ${p} (die Zahl vor dem %)`, 'W ist gesucht: der Teil'],
      erklaerung: 'G ist das Ganze, oft nach „von“ oder der Preis. p steht vor dem %. W ist der Teil, den die Frage sucht.'
    });
  }
  return null;
}

// ---------- Prozent rückwärts (Auftrag 54): p gesucht oder G gesucht, über 1 %, ohne Umstellen ----------
// p: 1 % = G : 100, p = W : 1 %.  G: 1 % = W : p, G = 1 % · 100.  Danach zeigt die App die Kontrolle W/p = G/100.
// Zahlen wie Stufe 1: G nur Hunderter (100–900), p aus opts.saetze (befristet) bzw. 10, 20, 25, 50, 15, 30, 40, 75.
const PG_SAETZE = [10, 20, 25, 50, 15, 30, 40, 75];
const PG_DINGE = [{ nom: 'Ein Fahrrad', kurz: 'das Fahrrad' }, { nom: 'Ein Handy', kurz: 'das Handy' }, { nom: 'Ein Laptop', kurz: 'der Laptop' }, { nom: 'Ein Sofa', kurz: 'das Sofa' }, { nom: 'Eine Spielkonsole', kurz: 'die Spielkonsole' }];
const PG_TEXTE = {
  p: [
    { k: 'preis', einheit: '€', text: (G, p, W, d) => `${d.nom} kostet ${G} €. Im Angebot sparst du ${W} €.`, frage: 'Wie viel Prozent sparst du?' },
    { k: 'schule', einheit: 'Kinder', text: (G, p, W) => `Eine Schule hat ${G} Kinder. ${W} Kinder fahren mit dem Bus.`, frage: 'Wie viel Prozent der Kinder fahren mit dem Bus?' },
    { k: 'verein', einheit: 'Mitglieder', text: (G, p, W) => `Ein Sportverein hat ${G} Mitglieder. ${W} davon spielen Fußball.`, frage: 'Wie viel Prozent spielen Fußball?' },
    { k: 'saft', einheit: 'g', pmax: 25, text: (G, p, W) => `Eine Flasche Saft hat ${G} g Inhalt. Davon sind ${W} g Zucker.`, frage: 'Wie viel Prozent sind Zucker?' }
  ],
  g: [
    { k: 'schule', einheit: 'Kinder', text: (G, p, W) => `${p} % der Kinder einer Schule fahren mit dem Bus. Das sind ${W} Kinder.`, frage: 'Wie viele Kinder hat die Schule?' },
    { k: 'verein', einheit: 'Mitglieder', text: (G, p, W) => `${p} % der Mitglieder eines Sportvereins spielen Fußball. Das sind ${W} Mitglieder.`, frage: 'Wie viele Mitglieder hat der Verein?' },
    { k: 'preis', einheit: '€', text: (G, p, W, d) => `${d.nom} ist im Angebot. Du sparst ${p} %. Das sind ${W} €.`, frage: (d) => `Wie viel hat ${d.kurz} vorher gekostet?` },
    { k: 'saft', einheit: 'g', pmax: 25, text: (G, p, W) => `In einer Flasche Saft sind ${p} % Zucker. Das sind ${W} g.`, frage: 'Wie viel Gramm Inhalt hat die Flasche?' }
  ]
};
export const PG_GESUCHT_OPT = ['G (Grundwert, das Ganze)', 'p (Prozentsatz)', 'W (Prozentwert, der Teil)'];
const pgZahlen = (rng, opts, pmax = 100) => {
  const saetze = (opts.saetze && opts.saetze.length ? opts.saetze : PG_SAETZE).filter(x => PG_SAETZE.includes(x) && x <= pmax);
  const p = wahl(rng, saetze.length ? saetze : PG_SAETZE), G = zufall(rng, 1, 9) * 100;
  return { G, p, W: G * p / 100, eins: G / 100 };
};
export function prozentRueck(form, rng, opts = {}) {
  const t = wahl(rng, PG_TEXTE[form]), d = wahl(rng, PG_DINGE);
  const { G, p, W, eins } = pgZahlen(rng, opts, t.pmax);
  const e = t.einheit, e1 = e === '€' || e === 'g' ? e : '';
  const frage = typeof t.frage === 'function' ? t.frage(d) : t.frage;
  const kontrolle = { W, p, G };
  const kText = `W/p = G/100 → ${W}/${p} = ${G}/100 → ${zahlText(eins)} = ${zahlText(eins)}`;
  const schritte = form === 'p'
    ? [{ text: 'Was ist gesucht?', optionen: PG_GESUCHT_OPT, richtig: 1, zwei_versuche: true, gesucht: 'p' },
      { text: '1 % = G : 100 =', wert: eins, einheit: e1 },
      { text: 'p = W : 1 % =', wert: p, einheit: '%' }]
    : [{ text: 'Was ist gesucht?', optionen: PG_GESUCHT_OPT, richtig: 0, zwei_versuche: true, gesucht: 'g' },
      { text: '1 % = W : p =', wert: eins, einheit: e1 },
      { text: 'G = 1 % · 100 =', wert: G, einheit: e }];
  // Variante „Stimmt es?“ als eigener Schritt (nur Vorschau, Vater noch unsicher)
  if (opts.kontrolleSchritt) schritte.push({ text: `Stimmt es? ${kText}`, optionen: ['Ja', 'Nein'], richtig: 0 });
  const weg = form === 'p'
    ? ['1 p ist gesucht: „Wie viel Prozent?“', `2 G : 100 = 1 % → ${G} : 100 = ${pfMit(eins, e1)}`, `3 W : 1 % = p → ${W} : ${zahlText(eins)} = ${p} %`, `Kontrolle: ${kText}`]
    : ['1 G ist gesucht: das Ganze, 100 %', `2 W : p = 1 % → ${W} : ${p} = ${pfMit(eins, e1)}`, `3 1 % · 100 = G → ${zahlText(eins)} · 100 = ${pfMit(G, e)}`, `Kontrolle: ${kText}`];
  return neu('prozent-formel', [form, t.k, G, p, PG_DINGE.indexOf(d)], {
    thema: 'prozent-formel', form, typ: 'schritte', stufe: 1, kategorie: 'text', taschenrechner: true,
    geschichte: t.text(G, p, W, d), frage, schritte, kontrolle,
    hinweise: ['formel', 'text'], loesungsweg: weg,
    erklaerung: form === 'p' ? 'Erst 1 %: G : 100. Dann W : 1 %. So oft passt 1 % in W. Das ist p.' : 'Erst 1 %: W : p. Dann mal 100. So bekommst du das Ganze, G.'
  });
}
// gpw mit p oder G gesucht: der Satz nennt W und die andere Größe
function prozentGpwRueck(form, rng, opts = {}) {
  const t = wahl(rng, PG_TEXTE[form]), d = wahl(rng, PG_DINGE);
  const { G, p, W } = pgZahlen(rng, opts, t.pmax);
  const frage = typeof t.frage === 'function' ? t.frage(d) : t.frage;
  const q = '? (gesucht)';
  const opt = form === 'p' ? [pfMit(G, t.einheit), q, pfMit(W, t.einheit)] : [q, `${p}`, pfMit(W, t.einheit)];
  return neu('prozent-formel', ['gpw', t.k, G, p, PG_DINGE.indexOf(d), -1, form], {
    thema: 'prozent-formel', form: 'gpw', typ: 'schritte', stufe: 1, kategorie: 'text',
    geschichte: t.text(G, p, W, d), frage: `${frage} Rechne nicht. Ordne nur zu.`,
    schritte: [
      { text: 'G (Grundwert, das Ganze) =', optionen: opt, richtig: 0, zwei_versuche: true },
      { text: 'p (Prozentsatz, die Zahl vor dem %) =', optionen: opt, richtig: 1, zwei_versuche: true },
      { text: 'W (Prozentwert, der Teil) =', optionen: opt, richtig: 2, zwei_versuche: true }
    ],
    hinweise: ['formel', 'text'], loesungsweg: form === 'p' ? [`G = ${opt[0]} (das Ganze)`, 'p ist gesucht: „Wie viel Prozent?“', `W = ${opt[2]} (der Teil)`] : ['G ist gesucht: das Ganze', `p = ${p} (die Zahl vor dem %)`, `W = ${opt[2]} (der Teil)`],
    erklaerung: 'G ist das Ganze. p steht vor dem %. W ist der Teil vom Ganzen. Was die Frage sucht, steht nicht im Text.'
  });
}

// ---------- Zylinder „Was wird gesucht?“ mit vier Möglichkeiten (Auftrag 30, Form gesucht4) ----------
const ZYL_GESUCHT4 = [
  { art: 'V', text: 'Ein Glas hat die Form eines Zylinders.', frage: 'Wie viel Wasser passt in das Glas?' },
  { art: 'M', text: 'Ein Etikett wird rund um die Dose geklebt. Deckel und Boden bleiben frei.', frage: 'Wie viel cm² Papier braucht man für das Etikett?' },
  { art: 'O', text: 'Eine Dose wird aus Blech gebaut, mit Deckel und Boden.', frage: 'Wie viel cm² Blech braucht man?' },
  { art: 'G', text: 'Eine Dose steht auf dem Tisch.', frage: 'Wie groß ist der runde Boden der Dose?' },
  { art: 'V', text: 'Ein Eimer hat die Form eines Zylinders.', frage: 'Wie viel Sand passt in den Eimer?' },
  { art: 'O', text: 'Eine Tonne wird ganz angemalt, auch Deckel und Boden.', frage: 'Wie viel cm² muss man anmalen?' },
  { art: 'V', text: 'Ein Topf hat die Form eines Zylinders.', frage: 'Wie viel Farbe passt in den Topf?' },
  { art: 'M', text: 'Ein Papierstreifen geht einmal um die Rolle herum.', frage: 'Wie viel cm² Papier braucht man?' },
  { art: 'G', text: 'Ein Untersetzer soll genau so groß sein wie der Boden einer Vase.', frage: 'Wie groß ist die Fläche des Bodens?' }
];
const GESUCHT4_OPT = ['V (Volumen)', 'A_O (Oberfläche)', 'A_M (Mantel)', 'A_G (Grundfläche)'];
const GESUCHT4_IDX = { V: 0, O: 1, M: 2, G: 3 };
function zylinderGesucht4(rng) {
  const g = wahl(rng, ZYL_GESUCHT4), r = zufall(rng, 2, 8), h = zufall(rng, 4, 20), mitD = rng() < 0.4, art = g.art;
  const ag = Math.PI * r * r, am = 2 * Math.PI * r * h, ao = 2 * ag + am, v = ag * h;
  const schritte = [{ text: 'Was wird gesucht?', optionen: GESUCHT4_OPT, richtig: GESUCHT4_IDX[art] }];
  const weg = [art === 'V' ? '„passt hinein“ → V (Volumen)' : art === 'M' ? '„rund herum“ → A_M (Mantel)' : art === 'O' ? '„alles außen, mit Deckel und Boden“ → A_O (Oberfläche)' : '„der runde Boden“ → A_G (Grundfläche)'];
  if (mitD) { schritte.push({ text: 'Radius r =', wert: r, einheit: 'cm' }); weg.push(`r = ${2 * r} : 2 = ${r} cm`); }
  let x, n, e = 'cm²';
  if (art === 'V') {
    schritte.push({ text: 'r² =', wert: r * r }, gs({ text: `V = π × ${r * r} × ${h} =`, wert: r3(v), toleranz: 0.01 }, v));
    weg.push(`π × ${r * r} × ${h} = ${zahlText(r3(v))}…`); x = v; n = 'V'; e = 'cm³';
  } else if (art === 'G') {
    schritte.push(gs({ text: 'A_G = π · r² =', wert: r3(ag), toleranz: 0.01, einheit: 'cm²' }, ag));
    weg.push(`A_G = π × ${r * r} = ${zahlText(r3(ag))}… cm²`); x = ag; n = 'A_G';
  } else if (art === 'M') {
    schritte.push(gs({ text: 'A_M = 2 · π · r · h =', wert: r3(am), toleranz: 0.01, einheit: 'cm²' }, am));
    weg.push(`A_M = 2 × π × ${r} × ${h} = ${zahlText(r3(am))}… cm²`); x = am; n = 'A_M';
  } else {
    schritte.push(gs({ text: 'A_G = π · r² =', wert: r3(ag), toleranz: 0.01, einheit: 'cm²' }, ag), gs({ text: 'A_M = 2 · π · r · h =', wert: r3(am), toleranz: 0.01, einheit: 'cm²' }, am), gsAus({ text: 'A_O = 2 · A_G + A_M =', wert: r3(ao), toleranz: 0.02, einheit: 'cm²' }, [ag, am], (g, m) => 2 * g + m));
    weg.push(`A_G = ${zahlText(r3(ag))}… cm², A_M = ${zahlText(r3(am))}… cm²`, `A_O = 2 · A_G + A_M = ${zahlText(r3(ao))}… cm²`); x = ao; n = 'A_O';
  }
  schritte.push({ text: `Runde auf eine Stelle nach dem Komma. ${n} ≈`, wert: r1(x), einheit: e, runden: 1 });
  weg.push(`${n} ≈ ${zahlText(r1(x), 1)} ${e}`);
  const mass = `${mitD ? `Der Durchmesser ist ${2 * r} cm` : `Der Radius ist ${r} cm`}, die Höhe ${h} cm.`;
  return neu('zylinder', ['gesucht4', art, ZYL_GESUCHT4.indexOf(g), mitD ? 'd' : 'r', mitD ? 2 * r : r, h], {
    thema: 'zylinder', typ: 'schritte', stufe: 3, form: 'gesucht4', taschenrechner: true,
    bild: { form: 'zylinder', ...(mitD ? { d: 2 * r } : { r }), h },
    geschichte: `${g.text} ${mass}`, frage: g.frage,
    gegeben: [mitD ? { name: 'Durchmesser d', wert: 2 * r, einheit: 'cm' } : { name: 'Radius r', wert: r, einheit: 'cm' }, { name: 'Höhe h', wert: h, einheit: 'cm' }],
    schritte, hinweise: ['zylinder', 'runden', 'lang'], loesungsweg: weg,
    erklaerung: '„passt hinein“ → Volumen. „rund herum“ → Mantel. „alles außen, mit Deckel und Boden“ → Oberfläche. „der Boden“ → Grundfläche.'
  });
}

// ---------- Kegel und Pyramide (Auftrag 30) ----------
// Mehr Abwechslung bei viel Übungszeit; die festen Aufgaben app-kegel-*, app-pyramide-* bleiben.
const KEGEL_TRIPEL = [[3, 4, 5], [6, 8, 10], [5, 12, 13], [9, 12, 15]];
export function kegel(stufe, rng) {
  const u = stufe >= 2 ? rng() : 1, pM = stufe === 3 ? 0.45 : 0.35;
  // Auftrag 40: Oberfläche A_O = π · r · (r + s), s aus s² = r² + h² (Rechner-Wurzel)
  if (u >= pM && u < pM + 0.3) {
    const [r, h, sl] = wahl(rng, KEGEL_TRIPEL), ao = Math.PI * r * (r + sl);
    return neu('kegel', ['oberflaeche', r, h], {
      thema: 'kegel', typ: 'schritte', stufe, taschenrechner: true, form: 'oberflaeche', bild: { form: 'kegel', r, h },
      frage: `Ein Kegel hat den Radius r = ${r} cm und die Höhe h = ${h} cm. Wie groß ist seine Oberfläche?`,
      gegeben: [{ name: 'Radius r', wert: r, einheit: 'cm' }, { name: 'Höhe h', wert: h, einheit: 'cm' }],
      schritte: [{ text: 's² = r² + h² =', wert: r * r + h * h }, { text: `Mantellinie s = √${r * r + h * h} =`, wert: sl, einheit: 'cm' },
        gs({ text: 'A_O = π · r · (r + s) =', wert: r3(ao), toleranz: 0.01, einheit: 'cm²' }, ao),
        { text: 'Runde auf eine Stelle nach dem Komma. A_O ≈', wert: r1(ao), einheit: 'cm²', runden: 1 }],
      hinweise: ['kegel', 'runden'],
      loesungsweg: [`s² = ${r}² + ${h}² = ${r * r} + ${h * h} = ${r * r + h * h}`, `s = √${r * r + h * h} = ${sl} cm (Rechner: √)`, `A_O = π × ${r} × (${r} + ${sl}) = ${zahlText(r3(ao))}… cm²`, `A_O ≈ ${zahlText(r1(ao), 1)} cm²`],
      erklaerung: 'Formelsammlung, Kasten Kegel: Zeile Mantellinie s² = r² + h², Zeile Oberfläche A_O = π · r · (r + s).'
    });
  }
  const mantel = u < pM;
  if (mantel) {
    const [r, h, sl] = wahl(rng, KEGEL_TRIPEL), am = Math.PI * r * sl;
    const opt = rng() < 0.5 ? [`h = ${h} cm`, `s = ${sl} cm`] : [`s = ${sl} cm`, `h = ${h} cm`];
    return neu('kegel', ['mantel', r, h, sl], {
      thema: 'kegel', typ: 'schritte', stufe, taschenrechner: true, bild: { form: 'kegel', r, h, s: sl },
      frage: `Ein Kegel hat den Radius r = ${r} cm, die Höhe h = ${h} cm und die Mantellinie s = ${sl} cm. Wie groß ist sein Mantel?`,
      gegeben: [{ name: 'Radius r', wert: r, einheit: 'cm' }, { name: 'Höhe h', wert: h, einheit: 'cm' }, { name: 'Mantellinie s', wert: sl, einheit: 'cm' }],
      schritte: [{ text: 'Welche Länge brauchst du für den Mantel?', optionen: opt, richtig: opt.findIndex(o => o.startsWith('s')) },
        gs({ text: 'A_M = π · r · s =', wert: r3(am), toleranz: 0.01, einheit: 'cm²' }, am),
        { text: 'Runde auf eine Stelle nach dem Komma. A_M ≈', wert: r1(am), einheit: 'cm²', runden: 1 }],
      hinweise: ['kegel', 'runden'], loesungsweg: ['Mantel → s (schräg außen)', `A_M = π × ${r} × ${sl} = ${zahlText(r3(am))}… cm²`, `A_M ≈ ${zahlText(r1(am), 1)} cm²`],
      erklaerung: 'Für den Mantel brauchst du s, die schräge Linie außen. h ist innen. Formelsammlung, Kasten Kegel, Zeile Mantelfläche: A_M = π · r · s.'
    });
  }
  const mitD = stufe >= 2;
  const r = mitD ? zufall(rng, 2, 8) : zufall(rng, 2, 6), h = zufall(rng, 5, 15);
  const z = Math.PI * r * r * h, v = z / 3;
  const schritte = [], weg = [];
  if (mitD) { schritte.push({ text: 'Radius r =', wert: r, einheit: 'cm' }); weg.push(`r = ${2 * r} : 2 = ${r} cm`); }
  schritte.push({ text: 'r² =', wert: r * r }, gs({ text: `π × ${r * r} × ${h} =`, wert: r3(z), toleranz: 0.01 }, z),
    gsAus({ text: 'Ein Drittel davon (: 3) =', wert: r3(v), toleranz: 0.01 }, [z], (q) => q / 3), { text: 'Runde auf eine Stelle nach dem Komma. V ≈', wert: r1(v), einheit: 'cm³', runden: 1 });
  weg.push(`r² = ${r * r}`, `π × ${r * r} × ${h} = ${zahlText(r3(z))}… (wie Zylinder)`, `: 3 = ${zahlText(r3(v))}…`, `V ≈ ${zahlText(r1(v), 1)} cm³`);
  return neu('kegel', ['volumen', mitD ? 'd' : 'r', mitD ? 2 * r : r, h], {
    thema: 'kegel', typ: 'schritte', stufe, taschenrechner: true, bild: { form: 'kegel', ...(mitD ? { d: 2 * r } : { r }), h },
    frage: `Ein Kegel hat ${mitD ? `den Durchmesser d = ${2 * r}` : `den Radius r = ${r}`} cm und die Höhe h = ${h} cm. Wie groß ist sein Volumen?`,
    gegeben: [mitD ? { name: 'Durchmesser d', wert: 2 * r, einheit: 'cm' } : { name: 'Radius r', wert: r, einheit: 'cm' }, { name: 'Höhe h', wert: h, einheit: 'cm' }],
    schritte, hinweise: ['kegel', 'runden'], loesungsweg: weg,
    erklaerung: 'Formelsammlung, Kasten Kegel, Zeile Volumen: V = 1/3 · π · r² · h. Erst π · r² · h, dann durch 3.' + (mitD ? ' In der Formel steht r, nicht d.' : '')
  });
}
export function pyramide(stufe, rng) {
  for (let v = 0; v < 200; v++) {
    const inM = stufe >= 2 && rng() < 0.25;
    const a = inM ? zufall(rng, 2, 6) : zufall(rng, 3, 12), h = inM ? zufall(rng, 2, 5) : zufall(rng, 4, 15);
    const e = inM ? 'm' : 'cm', ag = a * a, ah = ag * h, vol = ah / 3, ganz = ah % 3 === 0;
    if (stufe === 1 && !ganz) continue;
    const schritte = [{ text: 'A_G = a² =', wert: ag, einheit: `${e}²` }, { text: 'A_G · h =', wert: ah }];
    const weg = [`A_G = ${a} · ${a} = ${ag} ${e}²`, `${ag} · ${h} = ${ah}`];
    if (ganz) { schritte.push({ text: 'Ein Drittel davon (: 3). V =', wert: vol, einheit: `${e}³` }); weg.push(`${ah} : 3 = ${vol} ${e}³`); }
    else {
      schritte.push(gs({ text: 'Ein Drittel davon (: 3) =', wert: r3(vol), toleranz: 0.01 }, vol), { text: 'Runde auf eine Stelle nach dem Komma. V ≈', wert: r1(vol), einheit: `${e}³`, runden: 1 });
      weg.push(`${ah} : 3 = ${zahlText(r3(vol))}…`, `V ≈ ${zahlText(r1(vol), 1)} ${e}³`);
    }
    return neu('pyramide', ['volumen', a, h, e], {
      thema: 'pyramide', typ: 'schritte', stufe, taschenrechner: true, bild: { form: 'pyramide', a, h, ...(inM ? { einheit: 'm' } : {}) },
      ...(inM ? { geschichte: `Ein Zelt hat die Form einer Pyramide. Unten ist ein Quadrat mit der Seite ${a} m. Das Zelt ist ${h} m hoch.`, frage: 'Wie viel m³ Luft sind im Zelt?' }
        : { frage: `Eine Pyramide hat eine quadratische Grundfläche mit der Seite a = ${a} cm. Sie ist h = ${h} cm hoch. Wie groß ist ihr Volumen?` }),
      gegeben: [{ name: 'Seite a', wert: a, einheit: e }, { name: 'Höhe h', wert: h, einheit: e }],
      schritte, hinweise: ganz ? ['pyramide'] : ['pyramide', 'runden'], loesungsweg: weg,
      erklaerung: 'Formelsammlung, Kasten Pyramide, Zeile Volumen: V = 1/3 · A_G · h. Erst A_G = a², dann mal h, dann durch 3.'
    });
  }
  return null;
}

// ---------- Quader und Quader mit ausgeschnittenem Kegel (Auftrag 43, Klassenarbeit 6.11.) ----------
// Quader: V = a · b · c. Stufe 1 ohne Geschichte (2–10), ab Stufe 2 mit Geschichte („Wie viel passt hinein?“).
const QUADER_GESCHICHTEN = [
  { ding: 'Ein Karton', pr: 'Er', frage: 'Wie viel cm³ passen in den Karton?', a: [20, 50, 5], b: [10, 40, 5], c: [10, 30, 5] },
  { ding: 'Eine Kiste', pr: 'Sie', frage: 'Wie viel cm³ passen in die Kiste?', a: [30, 80, 10], b: [20, 50, 10], c: [20, 40, 10] },
  { ding: 'Ein Aquarium', pr: 'Es', frage: 'Wie viel cm³ Wasser passen in das Aquarium?', a: [40, 80, 10], b: [20, 40, 10], c: [30, 50, 10] },
  { ding: 'Eine Schachtel', pr: 'Sie', frage: 'Wie viel cm³ passen in die Schachtel?', a: [6, 15], b: [4, 12], c: [3, 10] }
];
export function quader(stufe, rng) {
  const g = stufe >= 2 ? wahl(rng, QUADER_GESCHICHTEN) : null;
  const a = g ? ausBereich(rng, g.a) : zufall(rng, 2, 10), b = g ? ausBereich(rng, g.b) : zufall(rng, 2, 10), c = g ? ausBereich(rng, g.c) : zufall(rng, 2, 10);
  const v = a * b * c;
  const felder = {
    thema: 'quader', typ: 'schritte', stufe, taschenrechner: true, bild: { form: 'quader', a, b, c },
    gegeben: [{ name: 'Länge a', wert: a, einheit: 'cm' }, { name: 'Breite b', wert: b, einheit: 'cm' }, { name: 'Höhe c', wert: c, einheit: 'cm' }],
    schritte: [{ text: 'V = a · b · c =', wert: v, einheit: 'cm³' }], hinweise: [],
    loesungsweg: [`V = a · b · c = ${a} · ${b} · ${c} = ${v} cm³`],
    erklaerung: 'Formelsammlung, Kasten Quader, Zeile Volumen: V = a · b · c. Länge mal Breite mal Höhe.'
  };
  if (g) { felder.geschichte = `${g.ding} hat die Form eines Quaders. ${g.pr} ist ${a} cm lang, ${b} cm breit und ${c} cm hoch.`; felder.frage = g.frage; }
  else felder.frage = `Ein Quader ist a = ${a} cm lang, b = ${b} cm breit und c = ${c} cm hoch. Wie groß ist sein Volumen?`;
  return neu('quader', g ? ['g', QUADER_GESCHICHTEN.indexOf(g), a, b, c] : ['v', a, b, c], felder);
}

// Quader mit ausgeschnittenem Kegel (ab Freigabe `zusammengesetzt`): Kegel-Spitze zeigt nach unten in den Quader,
// der Grundkreis liegt in der Deckfläche. Nur Volumen, immer abziehen: V = V_Quader − V_Kegel.
// Stufe 1: Bild farbig, r gegeben. Stufe 2: Bild ohne Farben, d gegeben. Stufe 3: Kegel so hoch wie der Quader (h = c), im Bild erkennen.
// Nur Werte, bei denen ganze, auf 1, 2 oder 3 Stellen gerundete Zwischenwerte dasselbe Ergebnis auf 1 Stelle geben.
export const ZG_KOERPER = ['Quader und Kegel', 'Quader und Zylinder', 'Würfel und Pyramide'];
export function quaderKegelOk(vq, vk) {
  const ziel = r1(vq - vk);
  return [1, 2, 3].every(k => r1(vq - rdK(vk, k)) === ziel);
}
export const ZG_WUERFEL = ['Würfel und Kegel', 'Würfel und Zylinder', 'Quader und Pyramide'];
// Nachtrag 43b (Schulmaterial): Würfel mit dem größten Kegel, der hineinpasst (d = a, h = a), a = 6, 8, 10
export function wuerfelKegel(a, rng) {
  const r = a / 2, vq = a ** 3, vk = Math.PI * r * r * a / 3, ges = vq - vk;
  if (!quaderKegelOk(vq, vk)) return null;
  const opt = mischen(rng, ZG_WUERFEL.slice());
  const bo = rng() < 0.5 ? [`d = ${a} cm, so breit wie der Würfel`, `d = ${a / 2} cm, halb so breit`] : [`d = ${a / 2} cm, halb so breit`, `d = ${a} cm, so breit wie der Würfel`];
  const ho = rng() < 0.5 ? [`h = ${a} cm, so hoch wie der Würfel`, 'Das steht nirgends.'] : ['Das steht nirgends.', `h = ${a} cm, so hoch wie der Würfel`];
  const schritte = [
    { text: 'Aus welchen Körpern besteht er?', optionen: opt, richtig: opt.indexOf(ZG_WUERFEL[0]) },
    { text: 'Wie breit ist der Kegel?', optionen: bo, richtig: bo.findIndex(o => o.includes('so breit wie')) },
    { text: 'Wie hoch ist der Kegel?', optionen: ho, richtig: ho.findIndex(o => o.startsWith('h')) },
    { text: 'V_Würfel = a³ =', wert: vq, einheit: 'cm³' },
    { text: 'Radius r =', wert: r, einheit: 'cm' },
    gs({ text: 'V_Kegel = 1/3 · π · r² · h =', wert: r3(vk), toleranz: 0.01, einheit: 'cm³' }, vk),
    { text: 'Zusammenzählen oder abziehen?', optionen: ['zusammenzählen', 'abziehen'], richtig: 1 },
    gsAus({ text: 'V = V_Würfel − V_Kegel =', wert: r3(ges), toleranz: 0.01, einheit: 'cm³' }, [vk], (k) => vq - k),
    { text: 'Runde auf eine Stelle nach dem Komma. V ≈', wert: r1(ges), einheit: 'cm³', runden: 1 }];
  return neu('zusammengesetzt', ['wuerfel-kegel', a], {
    thema: 'zusammengesetzt', typ: 'schritte', stufe: 3, form: 'wuerfel-kegel', taschenrechner: true,
    bild: { form: 'quader-kegel', a, b: a, c: a, d: a, h: a, h_gleich: true, groesster: true },
    frage: `Aus einem Würfel (a = ${a} cm) wird der größte Kegel ausgeschnitten, der hineinpasst. Wie groß ist das Volumen des Körpers?`,
    gegeben: [{ name: 'Seite a vom Würfel', wert: a, einheit: 'cm' }],
    schritte, hinweise: ['kegel', 'runden'],
    loesungsweg: ['Aus welchen Körpern? → Würfel und Kegel (ausgeschnitten)', `Größter Kegel: so breit wie der Würfel → d = ${a} cm`, `so hoch wie der Würfel → h = ${a} cm`,
      `V_Würfel = ${a} · ${a} · ${a} = ${vq} cm³`, `r = ${a} : 2 = ${r} cm`, `V_Kegel = 1 ÷ 3 × π × ${r}² × ${a} = ${zahlText(r3(vk))}… cm³`,
      'Der Kegel ist ausgeschnitten. Er fehlt. → abziehen', `V = ${vq} − ${zahlText(r3(vk))}… = ${zahlText(r3(ges))}… cm³`, `V ≈ ${zahlText(r1(ges), 1)} cm³`],
    erklaerung: 'Der größte Kegel, der in einen Würfel passt, ist so breit und so hoch wie der Würfel: d = a und h = a. Formelsammlung, Kasten Würfel, Zeile Volumen: V = a³. Kasten Kegel, Zeile Volumen: V = 1/3 · π · r² · h. Der Kegel fehlt, also abziehen.'
  });
}
export function zusammengesetzt(stufe, rng) {
  if (stufe === 3 && rng() < 0.4) { const w = wuerfelKegel(wahl(rng, [6, 8, 10]), rng); if (w) return w; }
  for (let v = 0; v < 400; v++) {
    const a = zufall(rng, 6, 12), b = zufall(rng, 6, 12), c = zufall(rng, 6, 12);
    if (a === b && b === c) continue;                                   // kein Würfel
    const r = zufall(rng, 2, 5);
    if (2 * r >= Math.min(a, b)) continue;                              // Kegel passt in die Deckfläche
    const h = stufe === 3 ? c : zufall(rng, 3, c - 1);
    const vq = a * b * c, vk = Math.PI * r * r * h / 3, ges = vq - vk;
    if (!quaderKegelOk(vq, vk)) continue;
    const mitD = stufe === 2;
    const opt = mischen(rng, ZG_KOERPER.slice());
    const schritte = [{ text: 'Aus welchen Körpern besteht er?', optionen: opt, richtig: opt.indexOf(ZG_KOERPER[0]) }];
    const weg = ['Aus welchen Körpern? → Quader und Kegel (ausgeschnitten)'];
    if (stufe === 3) {
      const ho = rng() < 0.5 ? [`h = ${c} cm, so hoch wie der Quader`, 'Das steht nirgends.'] : ['Das steht nirgends.', `h = ${c} cm, so hoch wie der Quader`];
      schritte.push({ text: 'Wie hoch ist der Kegel?', optionen: ho, richtig: ho.findIndex(o => o.startsWith('h')) });
      weg.push(`Die Spitze berührt den Boden → h = c = ${c} cm`);
    }
    schritte.push({ text: 'V_Quader = a · b · c =', wert: vq, einheit: 'cm³' });
    weg.push(`V_Quader = ${a} · ${b} · ${c} = ${vq} cm³`);
    if (mitD) { schritte.push({ text: 'Radius r =', wert: r, einheit: 'cm' }); weg.push(`r = ${2 * r} : 2 = ${r} cm`); }
    schritte.push(gs({ text: 'V_Kegel = 1/3 · π · r² · h =', wert: r3(vk), toleranz: 0.01, einheit: 'cm³' }, vk));
    weg.push(`V_Kegel = 1 ÷ 3 × π × ${r}² × ${h} = ${zahlText(r3(vk))}… cm³`);
    schritte.push({ text: 'Zusammenzählen oder abziehen?', optionen: ['zusammenzählen', 'abziehen'], richtig: 1 });
    weg.push('Der Kegel ist ausgeschnitten. Er fehlt. → abziehen');
    schritte.push(gsAus({ text: 'V = V_Quader − V_Kegel =', wert: r3(ges), toleranz: 0.01, einheit: 'cm³' }, [vk], (k) => vq - k),
      { text: 'Runde auf eine Stelle nach dem Komma. V ≈', wert: r1(ges), einheit: 'cm³', runden: 1 });
    weg.push(`V = ${vq} − ${zahlText(r3(vk))}… = ${zahlText(r3(ges))}… cm³`, `V ≈ ${zahlText(r1(ges), 1)} cm³`);
    const kegelText = stufe === 3 ? `Der Kegel hat den Radius r = ${r} cm. Schau im Bild, wie tief er geht.`
      : mitD ? `Der Kegel hat den Durchmesser d = ${2 * r} cm und die Höhe h = ${h} cm.` : `Der Kegel hat den Radius r = ${r} cm und die Höhe h = ${h} cm.`;
    return neu('zusammengesetzt', ['quader-kegel', a, b, c, mitD ? 'd' : 'r', mitD ? 2 * r : r, stufe === 3 ? 'c' : h], {
      thema: 'zusammengesetzt', typ: 'schritte', stufe, form: 'quader-kegel', taschenrechner: true,
      bild: { form: 'quader-kegel', a, b, c, ...(mitD ? { d: 2 * r } : { r }), h, ...(stufe === 3 ? { h_gleich: true } : {}), ...(stufe === 1 ? { farbig: true } : {}) },
      frage: `Ein Quader ist a = ${a} cm lang, b = ${b} cm breit und c = ${c} cm hoch. Oben ist ein Kegel ausgeschnitten. ${kegelText} Wie groß ist das Volumen des Körpers?`,
      gegeben: [{ name: 'Länge a', wert: a, einheit: 'cm' }, { name: 'Breite b', wert: b, einheit: 'cm' }, { name: 'Höhe c', wert: c, einheit: 'cm' },
        mitD ? { name: 'Durchmesser d vom Kegel', wert: 2 * r, einheit: 'cm' } : { name: 'Radius r vom Kegel', wert: r, einheit: 'cm' },
        ...(stufe === 3 ? [] : [{ name: 'Höhe h vom Kegel', wert: h, einheit: 'cm' }])],
      schritte, hinweise: ['kegel', 'runden'], loesungsweg: weg,
      erklaerung: 'Erst zerlegen: ein Quader, aus dem ein Kegel ausgeschnitten ist. Formelsammlung, Kasten Quader, Zeile Volumen: V = a · b · c. Kasten Kegel, Zeile Volumen: V = 1/3 · π · r² · h. Der Kegel fehlt, also abziehen.' + (mitD ? ' In der Formel steht r, nicht d.' : '') + (stufe === 3 ? ' Die Spitze berührt den Boden: Der Kegel ist so hoch wie der Quader.' : '')
    });
  }
  return null;
}

// ---------- Kreisdiagramm (Auftrag 33) ----------
// Stufe 1: 3 Teile, gefragt 2 Teile mit 50/25/10/20 %. Stufe 2: 3–4 Teile, alle gefragt, der letzte als Bonus.
// Stufe 3: umgekehrt: Anzahl → Prozent, oder ein Teil ohne Prozent („Der Rest“). Jede Anzahl ist ganz.
const KD_FARBEN = ['#1F6F75', '#E9B65A', '#9FC8C8', '#C98A5A'];
const KD_THEMEN = [
  { titel: 'Wie kommst du zur Schule?', wer: 'Schülerinnen und Schüler', teile: [
    ['Bus', 'fahren mit dem Bus'], ['Fahrrad', 'fahren Fahrrad'], ['zu Fuß', 'gehen zu Fuß'], ['Auto', 'kommen mit dem Auto'], ['Bahn', 'fahren mit der Bahn']] },
  { titel: 'Was ist dein Lieblingssport?', wer: 'Jugendliche', teile: [
    ['Fußball', 'mögen Fußball am liebsten'], ['Schwimmen', 'mögen Schwimmen am liebsten'], ['Basketball', 'mögen Basketball am liebsten'], ['Tanzen', 'mögen Tanzen am liebsten'], ['Radfahren', 'mögen Radfahren am liebsten']] },
  { titel: 'Welches Haustier hast du?', wer: 'Kinder', teile: [
    ['Hund', 'haben einen Hund'], ['Katze', 'haben eine Katze'], ['Fische', 'haben Fische'], ['Hase', 'haben einen Hasen'], ['kein Tier', 'haben kein Tier']] },
  { titel: 'Was ist auf deinem Pausenbrot?', wer: 'Schülerinnen und Schüler', teile: [
    ['Käse', 'haben Käse auf dem Brot'], ['Wurst', 'haben Wurst auf dem Brot'], ['Marmelade', 'haben Marmelade auf dem Brot'], ['Gemüse', 'haben Gemüse auf dem Brot'], ['kein Brot', 'haben kein Brot dabei']] },
  { titel: 'Was spielst du am liebsten?', wer: 'Jugendliche', teile: [
    ['Brettspiele', 'spielen am liebsten Brettspiele'], ['Kartenspiele', 'spielen am liebsten Kartenspiele'], ['Videospiele', 'spielen am liebsten Videospiele'], ['Ballspiele', 'spielen am liebsten Ballspiele'], ['Rätsel', 'lösen am liebsten Rätsel']] }
];
const KD_GESAMT = [20, 40, 60, 80, 100, 200];
const KD_P1 = [50, 25, 10, 20], KD_P2 = [50, 25, 10, 20, 15, 30, 40, 5];
const kdGanz = (g, p) => (g * p) % 100 === 0;
function kdProzente(stufe, rng) {
  for (let v = 0; v < 500; v++) {
    if (stufe === 1) {
      const a = wahl(rng, KD_P1), b = wahl(rng, KD_P1.filter(x => x !== a)), rest = 100 - a - b;
      if ([25, 30, 40, 50, 60, 70].includes(rest)) return [a, b, rest];
      continue;
    }
    const n = rng() < 0.5 ? 3 : 4, l = [];
    for (let i = 0; i < n - 1; i++) l.push(wahl(rng, KD_P2));
    const rest = 100 - l.reduce((x, y) => x + y, 0);
    if (rest > 0 && KD_P2.includes(rest)) return [...l, rest].sort((x, y) => y - x);
  }
  return [50, 25, 25];
}
export function kreisdiagramm(stufe, rng) {
  const st = Math.min(3, Math.max(1, stufe || 1));
  const th = wahl(rng, KD_THEMEN);
  for (let v = 0; v < 200; v++) {
    const pz = kdProzente(st, rng);
    const gesamt = wahl(rng, KD_GESAMT.filter(g => pz.every(p => kdGanz(g, p))));
    if (!gesamt) continue;
    const teile = mischen(rng, th.teile.slice()).slice(0, pz.length);
    const seg = pz.map((p, i) => ({ name: teile[i][0], prozent: p, farbe: KD_FARBEN[i % 4], anzahl: gesamt * p / 100, verb: teile[i][1] }));
    const bild = { form: 'kreisdiagramm', titel: th.titel, gesamt, segmente: seg.map(x => ({ name: x.name, prozent: x.prozent, farbe: x.farbe })) };
    const fragen = [], weg = [];
    const anzahlFrage = (x, bonus) => { fragen.push({ frage: `Wie viele ${x.verb}?`, wert: x.anzahl, prozent: x.prozent, art: 'anzahl', ...(bonus ? { bonus: true } : {}) }); weg.push(`${x.prozent} % von ${gesamt} = ${gesamt} · ${x.prozent} : 100 = ${x.anzahl}`); };
    let geschichte = `${gesamt} ${th.wer} wurden gefragt.`, form = 'anzahl';
    if (st === 1) { seg.slice(0, 2).forEach(x => anzahlFrage(x)); }
    else if (st === 2) { seg.forEach((x, i) => anzahlFrage(x, i === seg.length - 1 && seg.length > 2)); }
    else if (rng() < 0.5) {
      // Anzahl → Prozent: ein Teil ohne Prozentzahl im Bild, seine Anzahl steht im Text
      form = 'prozent';
      const k = 1 + Math.floor(rng() * (seg.length - 1)), x = seg[k];
      bild.segmente[k] = { ...bild.segmente[k], prozent_versteckt: true };
      geschichte += ` ${x.anzahl} davon ${x.verb}.`;
      fragen.push({ frage: `Wie viel Prozent ${x.verb}?`, wert: x.prozent, einheit: '%', art: 'prozent' });
      weg.push(`${x.anzahl} von ${gesamt} → ${x.anzahl} : ${gesamt} · 100 = ${x.prozent} %`);
      anzahlFrage(seg[0]);
    } else {
      // Der Rest: der letzte Teil hat keine Prozentzahl
      form = 'rest';
      const k = seg.length - 1, x = seg[k];
      bild.segmente[k] = { ...bild.segmente[k], prozent_versteckt: true };
      fragen.push({ frage: `Wie viel Prozent ${x.verb}?`, wert: x.prozent, einheit: '%', art: 'prozent' });
      weg.push(`Der Rest: 100 % − ${seg.slice(0, k).map(y => y.prozent + ' %').join(' − ')} = ${x.prozent} %`);
      anzahlFrage(x);
    }
    return neu('kreisdiagramm', [st, form, gesamt, ...pz], {
      thema: 'kreisdiagramm', typ: 'mehrfrage', stufe: st, bild, geschichte,
      frage: 'Lies das Kreisdiagramm.', fragen, hinweise: ['diagramm', 'prozent'], loesungsweg: weg,
      erklaerung: st === 3 && form !== 'anzahl' ? 'Alle Teile zusammen sind 100 %.' : `Kontrolle: Alle Teile zusammen sind ${gesamt}.`
    });
  }
  return null;
}

// ---------- Dreierblock ----------

export function block(gen, rng, stufe = 1, opts = {}) {
  const teile = [];
  const ids = new Set();
  // Einmaleins ab Stufe 2: mal und geteilt gemischt (mindestens eine von beiden Arten)
  let arten = gen === 'einmaleins' && stufe >= 2 ? (rng() < 0.5 ? ['mal', 'geteilt', 'mal'] : ['geteilt', 'mal', 'geteilt']) : null;
  // Befristet (Auftrag 36): feste Zahl von Geteilt-Aufgaben im Block, Reihenfolge gemischt
  if (gen === 'einmaleins' && opts.geteilt != null) {
    arten = ['mal', 'mal', 'mal'].map((x, i) => (i < opts.geteilt ? 'geteilt' : 'mal'));
    for (let i = arten.length - 1; i > 0; i--) { const j = Math.floor(rng() * (i + 1)); [arten[i], arten[j]] = [arten[j], arten[i]]; }
  }
  for (let v = 0; v < 80 && teile.length < 3; v++) {
    const t = arten ? GENERATOREN[gen](stufe, rng, { art: arten[teile.length] }) : GENERATOREN[gen](stufe, rng);
    if (t.typ !== 'zahl' || ids.has(t.id)) continue;
    // Runden: alle drei auf dieselbe Stellenzahl, damit die Frage für alle gilt
    if (gen === 'runden' && teile.length && t.parameter[1] !== teile[0].parameter[1]) continue;
    ids.add(t.id); teile.push(t);
  }
  return {
    id: `gen-block-${teile.map(t => t.id.replace('gen-', '')).join('+')}`,
    quelle: 'Baukasten', generator: `block-${gen}`, parameter: teile.map(t => t.parameter),
    thema: teile[0].thema, typ: 'mehrfrage', stufe, bonus: false,
    frage: gen === 'runden' ? (teile[0].parameter[1] === 0 ? 'Runde alle drei auf ganze Zahlen.' : teile[0].frage.replace('Runde auf', 'Runde alle drei auf')) : 'Rechne alle drei aus.',
    fragen: teile.map(t => gen === 'runden'
      ? { frage: t.rechnung.replace(/\s*≈\s*\?$/, ' ≈'), wert: t.antwort.wert, runden: t.parameter[1] }
      : { frage: `${t.rechnung} =`, wert: t.antwort.wert, einheit: t.antwort.einheit || '' }),
    hinweise: teile[0].hinweise, loesungsweg: teile.map(t => t.loesungsweg[t.loesungsweg.length - 1]),
    erklaerung: teile[0].erklaerung.split('.')[0] + '.'
  };
}

// ---------- Daten: Minimum, Maximum, Spannweite (Auftrag 54, Thema „daten“) ----------
// Stufe 1: Tabelle mit 5–8 ganzen Zahlen. Stufe 2: Temperaturen mit Minus oder Laufzeiten mit einer Nachkommastelle.
// Das Maximum steht nie an erster oder letzter Stelle, das Minimum höchstens jede 3. Aufgabe.
const DATEN_KONTEXTE = {
  buecher: { stufe: 1, kopf: 'Kind', zeile: 'Bücher', text: (n) => `${n} Kinder haben gezählt, wie viele Bücher sie im Sommer gelesen haben.`, namen: true, bereich: [1, 15] },
  tore: { stufe: 1, kopf: 'Spiel', zeile: 'Tore', text: (n) => `Ein Team hat in ${n} Spielen so viele Tore geschossen:`, bereich: [0, 7] },
  punkte: { stufe: 1, kopf: 'Runde', zeile: 'Punkte', text: () => 'Bei einem Spiel gab es in jeder Runde Punkte:', bereich: [5, 30] },
  highscore: { stufe: 1, kopf: 'Name', zeile: 'Punkte', text: () => 'Der Highscore in einem Handyspiel:', namen: true, bereich: [1000, 9999] },
  temperatur: { stufe: 2, kopf: 'Tag', zeile: '°C', text: () => 'Temperatur am Morgen, eine Woche im Januar:', tage: true, bereich: [-9, 15], einheit: '°C' },
  lauf: { stufe: 2, kopf: 'Name', zeile: 'Sekunden', text: () => 'Zeiten beim 50-m-Lauf:', namen: true, bereich: [80, 129], komma: true, einheit: 's' }
};
const TAGE = ['Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa', 'So'];
const DATEN_ZAHL = (x, komma) => zahlText(komma ? x / 10 : x, komma ? 1 : null);
export function daten(stufe, rng, opts = {}) {
  const st = stufe >= 2 ? 2 : 1;
  const keys = Object.keys(DATEN_KONTEXTE).filter(k => DATEN_KONTEXTE[k].stufe === st && (!opts.kontext || opts.kontext === k));
  const k = wahl(rng, keys), c = DATEN_KONTEXTE[k];
  for (let v = 0; v < 400; v++) {
    const n = c.tage ? 7 : zufall(rng, 5, c.namen ? 7 : 8);
    const werte = Array.from({ length: n }, () => zufall(rng, c.bereich[0], c.bereich[1]));
    const max = Math.max(...werte), min = Math.min(...werte);
    if (max === min || werte.filter(x => x === max).length > 1 || werte.filter(x => x === min).length > 1) continue;
    const iMax = werte.indexOf(max), iMin = werte.indexOf(min);
    if (iMax === 0 || iMax === n - 1) continue;
    if ((iMin === 0 || iMin === n - 1) && rng() > 1 / 3) continue;
    if (c.tage && !werte.some(x => x < 0)) continue;
    if (c.tage && !werte.some(x => x > 0)) continue;
    const kopf = c.tage ? TAGE.slice(0, n) : c.namen ? mischen(rng, NAMEN.slice()).slice(0, n).map(x => x[0]) : Array.from({ length: n }, (_, i) => String(i + 1));
    const z = (x) => DATEN_ZAHL(x, c.komma), wert = (x) => c.komma ? x / 10 : x;
    const span = c.komma ? (max - min) / 10 : max - min;
    const bild = { form: 'tabelle', kopf: c.kopf, spalten: kopf, zeile: c.zeile, werte: werte.map(wert), ...(c.einheit ? { einheit: c.einheit } : {}) };
    const schritte = [];
    const weg = [`Minimum = ${z(min)}, Maximum = ${z(max)}`, `Spannweite = ${z(max)} − ${min < 0 ? `(${z(min)})` : z(min)} = ${zahlText(span)}`];
    if (k === 'lauf') {
      const opt = mischen(rng, [kopf[iMin], kopf[iMax], kopf.find((_, i) => i !== iMin && i !== iMax)]);
      schritte.push({ text: 'Wer war am schnellsten?', optionen: opt, richtig: opt.indexOf(kopf[iMin]), markiere: wert(min) });
      weg.unshift(`Am schnellsten = die kleinste Zeit: ${kopf[iMin]} mit ${z(min)} s`);
    }
    const e = c.einheit || '';
    schritte.push({ text: st === 1 ? 'Minimum (kleinster Wert) =' : 'Minimum =', wert: wert(min), einheit: e, markiere: wert(min) },
      { text: st === 1 ? 'Maximum (größter Wert) =' : 'Maximum =', wert: wert(max), einheit: e, markiere: wert(max) },
      { text: 'Spannweite = Maximum − Minimum =', wert: span, einheit: e === '°C' ? '°C' : e });
    return neu('daten', [k, ...werte], {
      thema: 'daten', typ: 'schritte', stufe: st, kategorie: 'text',
      geschichte: c.text(n), frage: k === 'lauf' ? 'Wer war am schnellsten? Bestimme Minimum, Maximum und Spannweite.' : 'Bestimme Minimum, Maximum und Spannweite.',
      bild, schritte, hinweise: min < 0 ? ['daten', 'euro'] : ['daten'], loesungsweg: weg,
      erklaerung: 'Schau jede Zahl an. Minimum ist der kleinste Wert, Maximum der größte. Spannweite = Maximum − Minimum.' + (min < 0 ? ' Minus minus wird plus.' : '') + (k === 'lauf' ? ' Beim Laufen ist die kleinste Zeit die schnellste.' : '')
    });
  }
  return null;
}

// ---------- Säulendiagramm (Auftrag 54, Thema „diagramm“) ----------
// Stufe 1: ablesen (am meisten/wenigsten, Wert, Unterschied). Stufe 2: fehlende Säule ergänzen und die Achse beschriften.
const SAEULEN_KONTEXTE = [
  { k: 'sport', titel: 'Lieblingssport der Klasse 7b', kat: 'Sportart', achse: 'Anzahl Kinder', teile: ['Fußball', 'Schwimmen', 'Basketball', 'Reiten', 'Tennis'],
    max: 'Welcher Sport ist am beliebtesten?', min: 'Welcher Sport ist am wenigsten beliebt?', wie: (x) => `Wie viele Kinder mögen ${x} am liebsten?`, mehr: (a, b) => `Wie viele Kinder mehr mögen ${a} als ${b}?` },
  { k: 'essen', titel: 'Lieblingsessen der Klasse 8a', kat: 'Essen', achse: 'Anzahl Kinder', teile: ['Pizza', 'Nudeln', 'Döner', 'Salat', 'Burger'],
    max: 'Welches Essen ist am beliebtesten?', min: 'Welches Essen ist am wenigsten beliebt?', wie: (x) => `Wie viele Kinder essen am liebsten ${x}?`, mehr: (a, b) => `Wie viele Kinder mehr essen am liebsten ${a} als ${b}?` },
  { k: 'tiere', titel: 'Haustiere der Klasse 9c', kat: 'Haustier', achse: 'Anzahl Kinder', teile: ['Hund', 'Katze', 'Hase', 'Fisch', 'Vogel'],
    max: 'Welches Haustier haben die meisten Kinder?', min: 'Welches Haustier haben die wenigsten Kinder?', wie: (x) => `Wie viele Kinder haben ${x === 'Katze' ? 'eine' : 'einen'} ${x}?`, mehr: (a, b) => `Wie viele Kinder mehr haben ${a === 'Katze' ? 'eine' : 'einen'} ${a} als ${b === 'Katze' ? 'eine' : 'einen'} ${b}?` }
];
export function saeulen(stufe, rng, opts = {}) {
  const st = stufe >= 2 ? 2 : 1;
  const c = wahl(rng, SAEULEN_KONTEXTE);
  for (let v = 0; v < 400; v++) {
    const n = zufall(rng, st === 1 ? 3 : 4, 5), oben = rng() < 0.5 ? 10 : 20;
    const kat = mischen(rng, c.teile.slice()).slice(0, n);
    const werte = kat.map(() => zufall(rng, 1, oben - 1));
    const max = Math.max(...werte), min = Math.min(...werte);
    if (werte.filter(x => x === max).length > 1 || werte.filter(x => x === min).length > 1 || new Set(werte).size < n - 1) continue;
    const bild = { form: 'saeulen', titel: c.titel, kategorien: kat, werte, oben, achse: c.achse };
    if (st === 1) {
      const meist = rng() < 0.6, iZ = werte.indexOf(meist ? max : min);
      const andere = mischen(rng, kat.filter((_, i) => i !== iZ)).slice(0, zufall(rng, 1, 2));
      const opt = mischen(rng, [kat[iZ], ...andere]);
      const iW = mischen(rng, kat.map((_, i) => i).filter(i => i !== iZ))[0];
      const paar = mischen(rng, kat.map((_, i) => i)).slice(0, 2).sort((a, b) => werte[b] - werte[a]);
      if (werte[paar[0]] === werte[paar[1]]) continue;
      const [a, b] = paar;
      return neu('saeulen', ['lesen', c.k, oben, ...kat.map(x => c.teile.indexOf(x)), ...werte], {
        thema: 'diagramm', typ: 'schritte', stufe: 1, kategorie: 'text', bild, frage: 'Lies im Diagramm ab.',
        schritte: [
          { text: meist ? c.max : c.min, optionen: opt, richtig: opt.indexOf(kat[iZ]) },
          { text: c.wie(kat[iW]), wert: werte[iW], saeule: iW },
          { text: c.mehr(kat[a], kat[b]), wert: werte[a] - werte[b], unterschied: [a, b] }
        ],
        hinweise: [], loesungsweg: [`${meist ? 'Höchste' : 'Niedrigste'} Säule: ${kat[iZ]}`, `${kat[iW]}: Säule bis ${werte[iW]}`, `${kat[a]} ${werte[a]}, ${kat[b]} ${werte[b]} → ${werte[a]} − ${werte[b]} = ${werte[a] - werte[b]}`],
        erklaerung: 'Fahr mit dem Finger oben an der Säule nach links zur Achse. Dort steht der Wert. „Wie viele mehr“ heißt abziehen.'
      });
    }
    // Stufe 2: eine Säule fehlt, ihr Wert steht im Text; danach die Achse beschriften
    const iF = zufall(rng, 0, n - 1);
    const achsenOpt = mischen(rng, [c.achse, c.kat, 'Prozent']);
    return neu('saeulen', ['ergaenzen', c.k, oben, ...kat.map(x => c.teile.indexOf(x)), ...werte, iF], {
      thema: 'diagramm', typ: 'schritte', stufe: 2, kategorie: 'text', bild: { ...bild, fehlt: iF, achseVersteckt: true },
      geschichte: `In der Tabelle steht: ${kat[iF]} ${werte[iF]} ${werte[iF] === 1 ? 'Kind' : 'Kinder'}. Die Säule fehlt im Diagramm.`,
      frage: 'Ergänze die Säule. Beschrifte die Achse.',
      schritte: [
        { text: `Wie hoch muss die Säule „${kat[iF]}“ sein?`, wert: werte[iF], saeule_setzen: iF },
        { text: 'Was steht an der Achse links?', optionen: achsenOpt, richtig: achsenOpt.indexOf(c.achse), achse: true }
      ],
      hinweise: [], loesungsweg: [`${kat[iF]}: ${werte[iF]} → Säule bis zur Linie ${werte[iF]}`, `Achse links: ${c.achse}`],
      erklaerung: 'Zähl die Linien von 0 nach oben bis zur Zahl aus dem Text. An der Achse links steht, was gezählt wird.'
    });
  }
  return null;
}

// ---------- Kosinus im rechtwinkligen Dreieck (Auftrag 55, Thema „kosinus“) ----------
// Schreibweise der Schule: Hypotenuse, Ankathete zu α, Gegenkathete; cos α = Ankathete : Hypotenuse.
// Stufe 1: Seiten finden (etwa jede 3. Aufgabe eine Rechner-Aufgabe cos 35° = … oder cos α = … → α).
// Stufe 2: zwei Längen (Ankathete, Hypotenuse), Winkel berechnen. Stufe 3: drei Längen oder Sachtext (Rampe, Leiter, Dach).
const KOS_BUCHSTABEN = ['abc', 'rst', 'xyz', 'klm', 'uvw', 'efg'];
const KOS_LAGEN = 10;                 // Lagen des Dreiecks im Bild (Drehung und Spiegelung), siehe render.js dreieckLage
const cosG = (g) => Math.cos(g * Math.PI / 180);
const acosG = (x) => Math.acos(x) * 180 / Math.PI;
const r4 = (x) => Math.round(x * 1e4) / 1e4;
const z4 = (x) => zahlText(x, 4).replace(/,?0+$/, '');   // 0,75 statt 0,7500; sonst 4 Stellen
// Richtige Eingaben für cos α: auf 4 Stellen gerundet; gerundet oder abgeschnitten mit 2–4 Stellen; genauer (Toleranz)
function cosWerte(c) {
  const auch = new Set();
  for (const k of [2, 3, 4]) { auch.add(r9(rdK(c, k))); auch.add(r9(abK(c, k))); }
  return [...auch];
}
const lt = (x, e) => `${zahlText(x)} ${e}`;
// Auftrag 69: Sinus und Tangens. Zähler und Nenner je Funktion (Rollen im Dreieck)
export const TRIG = {
  cos: { z: 'an', n: 'hyp', thema: 'kosinus', f: (g) => Math.cos(g * Math.PI / 180), inv: (x) => Math.acos(x) * 180 / Math.PI },
  sin: { z: 'geg', n: 'hyp', thema: 'sinus', f: (g) => Math.sin(g * Math.PI / 180), inv: (x) => Math.asin(x) * 180 / Math.PI },
  tan: { z: 'geg', n: 'an', thema: 'tangens', f: (g) => Math.tan(g * Math.PI / 180), inv: (x) => Math.atan(x) * 180 / Math.PI }
};
const ROLLE_NAME = { hyp: 'Hypotenuse', an: 'Ankathete', geg: 'Gegenkathete' };
// Seite gesucht (Auftrag 69/73): x oben im Bruch (Zähler-Seite gesucht, Nenner gegeben → mal) oder x unten
// (Nenner-Seite gesucht: Hypotenuse bei sin/cos, Ankathete bei tan, Zähler gegeben → geteilt). Gibt die Zahlen und die drei Seiten fürs Bild.
function trigSeiteZahlen(rng, fn, unten, komma) {
  const T = TRIG[fn], F = T.f;
  for (let v = 0; v < 500; v++) {
    const g = unten ? zufall(rng, 25, 65) : zufall(rng, 20, 70);
    if (g % 5 === 0 && rng() < 0.5) continue;
    if ((fn === 'tan' && g === 45) || (unten && fn !== 'tan' && (g === 30 || g === 60))) continue;   // mal und geteilt wären gleich bzw. zu glatt
    const geg = unten ? (komma ? zufall(rng, 30, 150) / 10 : zufall(rng, 3, 15)) : (komma ? zufall(rng, 40, 160) / 10 : zufall(rng, 4, 20));
    const x = unten ? geg / F(g) : geg * F(g), xr = r2(x);
    if (xr < 1 || xr > 40) continue;
    const xRolle = unten ? T.n : T.z, gRolle = unten ? T.z : T.n;
    const S3 = { [gRolle]: geg, [xRolle]: x };
    if (fn === 'tan') S3.hyp = Math.hypot(S3.an, S3.geg);
    else { const k = T.z === 'an' ? 'geg' : 'an'; S3[k] = Math.sqrt(S3.hyp * S3.hyp - S3[T.z] * S3[T.z]); }
    if (!(S3.an > 0.3 && S3.geg > 0.3)) continue;
    // Varianten: mit gerundetem sin/cos/tan-Wert (2–4 Stellen) gerechnet; das Ergebnis muss trotzdem eindeutig sein
    const vari = [...new Set([2, 3, 4].map(k => r2(unten ? geg / rdK(F(g), k) : geg * rdK(F(g), k))))].filter(y => Math.abs(y - xr) > 1e-9);
    if (unten && vari.some(y => Math.abs(y - xr) > 0.011)) continue;
    return { g, geg, x, xr, vari, S3, xRolle, gRolle };
  }
  return null;
}
const obenUntenSchritt = (unten, fn, geg, g) => ({ text: 'x oben oder unten?', optionen: ['oben → mal', 'unten → geteilt'], richtig: unten ? 1 : 0, rollen: ['oben', 'unten'],
  kos: 'obenunten', zwei_versuche: true, unten, fn, nenner: geg, grad: g });
const seiteRechnen = (d, fn, unten) => ({ text: `x = ${zahlText(d.geg)} ${unten ? ':' : '·'} ${fn} ${d.g}° =`, wert: d.xr, stellen: 2, rundenAuf: 2, genau: r9(d.x),
  ...(d.vari.length ? { varianten: d.vari } : {}), einheit: 'cm', kos: 'seite', grad: d.g, nenner: d.geg, fn, ...(unten ? { unten: true } : {}) });
// Richtige Eingaben für sin/tan: auf 4 Stellen gerundet oder mit 2–3 Stellen gerundet; abgeschnitten nicht (Auftrag 69)
function trigWerte(c) { return [...new Set([2, 3, 4].map(k => r9(rdK(c, k))))]; }
// Sachtexte: Zahlen in der Reihenfolge an, hyp, geg (wie beim Kosinus); die gegebene Kathete berührt den gefragten Winkel
const KOS_SACH = {
  rampe: { e: 'm', winkel: [6, 25], text: (an, hyp, geg) => `Eine Rampe ist ${lt(hyp, 'm')} lang. Waagerecht ist sie ${lt(an, 'm')} lang. Sie ist ${lt(geg, 'm')} hoch.`, frage: (w) => `Wie steil ist die Rampe? Berechne den Winkel ${w} zum Boden.`, deko: 'boden' },
  // Die gegebene Kathete berührt immer den gefragten Winkel (Ankathete zu genau diesem Winkel)
  leiter: { e: 'm', winkel: [60, 78], text: (an, hyp, geg) => `Eine Leiter ist ${lt(hyp, 'm')} lang. Ihr Fuß steht ${lt(an, 'm')} von der Wand weg. Sie reicht ${lt(geg, 'm')} hoch.`, frage: (w) => `Berechne den Winkel ${w} unten zwischen Leiter und Boden.`, deko: 'wand' },
  leiter_wand: { e: 'm', winkel: [12, 30], lage: 'sach-oben', text: (an, hyp, geg) => `Eine Leiter ist ${lt(hyp, 'm')} lang. Sie reicht an der Wand ${lt(an, 'm')} hoch. Ihr Fuß steht ${lt(geg, 'm')} von der Wand weg.`, frage: (w) => `Berechne den Winkel ${w} oben zwischen Leiter und Wand.`, deko: 'wand' },
  dach: { e: 'm', winkel: [25, 55], text: (an, hyp, geg) => `Ein Haus ist ${lt(2 * an, 'm')} breit. Bis zur Mitte sind es ${lt(an, 'm')}. Eine Dachschräge ist ${lt(hyp, 'm')} lang. Das Dach ist ${lt(geg, 'm')} hoch.`, frage: (w) => `Berechne den Winkel ${w} unten an der Traufe.`, deko: 'boden' }
};
// Sinus: Höhe = Gegenkathete, Länge = Hypotenuse
const SIN_SACH = {
  rampe: { winkel: [6, 25], text: (an, hyp, geg) => `Eine Rampe ist ${lt(hyp, 'm')} lang. Sie ist ${lt(geg, 'm')} hoch. Waagerecht ist sie ${lt(an, 'm')} lang.`, frage: (w) => `Wie steil ist die Rampe? Berechne den Winkel ${w} zum Boden.`, deko: 'boden' },
  leiter: { winkel: [60, 78], text: (an, hyp, geg) => `Eine Leiter ist ${lt(hyp, 'm')} lang. Sie reicht an der Wand ${lt(geg, 'm')} hoch. Ihr Fuß steht ${lt(an, 'm')} von der Wand weg.`, frage: (w) => `Berechne den Winkel ${w} unten zwischen Leiter und Boden.`, deko: 'wand' },
  drachen: { winkel: [30, 70], text: (an, hyp, geg) => `Ein Drachen fliegt an einer Schnur. Die Schnur ist ${lt(hyp, 'm')} lang. Der Drachen ist ${lt(geg, 'm')} hoch. Waagerecht ist er ${lt(an, 'm')} weit weg.`, frage: (w) => `Berechne den Winkel ${w} zwischen Schnur und Boden.`, deko: 'boden' }
};
// Tangens: Höhe = Gegenkathete, waagerecht = Ankathete
const TAN_SACH = {
  rampe: { winkel: [6, 25], text: (an, hyp, geg) => `Eine Rampe ist ${lt(geg, 'm')} hoch. Waagerecht ist sie ${lt(an, 'm')} lang. Schräg ist sie ${lt(hyp, 'm')} lang.`, frage: (w) => `Wie steil ist die Rampe? Berechne den Winkel ${w} zum Boden.`, deko: 'boden' },
  dach: { winkel: [25, 55], text: (an, hyp, geg) => `Ein Haus ist ${lt(2 * an, 'm')} breit. Bis zur Mitte sind es ${lt(an, 'm')}. Das Dach ist ${lt(geg, 'm')} hoch. Eine Dachschräge ist ${lt(hyp, 'm')} lang.`, frage: (w) => `Berechne den Winkel ${w} unten an der Traufe.`, deko: 'boden' },
  schatten: { winkel: [20, 65], text: (an, hyp, geg) => `Ein Baum ist ${lt(geg, 'm')} hoch. Sein Schatten ist ${lt(an, 'm')} lang. Von der Baumspitze bis zum Ende des Schattens sind es ${lt(hyp, 'm')}.`, frage: (w) => `Wie hoch steht die Sonne? Berechne den Winkel ${w} am Ende des Schattens.`, deko: 'boden' }
};
const TRIG_SACH = { cos: KOS_SACH, sin: SIN_SACH, tan: TAN_SACH };
const fnText = (fn) => fn;  // sin, cos, tan (klein, wie auf dem Rechner)
const regelText = (fn, w) => `${fn} ${w} = ${ROLLE_NAME[TRIG[fn].z]} : ${ROLLE_NAME[TRIG[fn].n]}`;
export function kosinus(stufe, rng, opts = {}) { return trig('cos', stufe, rng, opts); }
export function sinus(stufe, rng, opts = {}) { return trig('sin', stufe, rng, opts); }
export function tangens(stufe, rng, opts = {}) { return trig('tan', stufe, rng, opts); }
function trig(fn, stufe, rng, opts = {}) {
  const T = TRIG[fn], gen = T.thema, F = T.f, INV = T.inv;
  const st = Math.min(3, Math.max(1, stufe || 1));
  const w = rng() < 0.7 ? 'α' : 'β';
  // Stufe 3 (Auftrag 69): auch „Seite berechnen“ (x oben → mal) und etwa jede 3. Aufgabe mit Auswahl „sin, cos oder tan?“
  let form = opts.form;
  if (!form) {
    if (st === 1) form = rng() < 1 / 3 ? (rng() < 0.5 ? 'cos' : 'umkehr') : 'seiten';
    else if (st === 2) form = 'winkel';
    else { const x = rng(); form = x < 0.3 ? 'seite' : x < 0.65 ? 'sach' : 'winkel'; }
  }
  const mixWahl = opts.wahl ?? (st === 3 && form === 'winkel' && rng() < 1 / 3);
  const hinweise = [gen];
  const fest = { thema: gen, typ: 'schritte', kategorie: 'text', hinweise };
  const fnTeil = fn === 'cos' ? {} : { fn };
  if (form === 'cos' || form === 'umkehr') {
    let g;
    do g = zufall(rng, 10, fn === 'tan' ? 70 : 80); while (g === 60 || (fn === 'sin' && g === 30) || (fn === 'tan' && g === 45) || g % 10 === 0 && rng() < 0.5);
    const c = r4(F(g));
    if (form === 'cos') return neu(gen, [fn === 'cos' ? 'cos' : fn, g], {
      ...fest, form: fn === 'cos' ? 'cos' : fn, stufe: 1, frage: 'Rechne mit dem Taschenrechner. Runde auf 4 Stellen nach dem Komma.',
      schritte: [{ text: `${fn} ${g}° =`, wert: c, auch: trigWerte(F(g)), stellen: 4, rundenAuf: 4, kos: fn, grad: g, ...fnTeil }],
      loesungsweg: [`${fn} ${g} = → ${zahlText(F(g), 6)}…`, `${fn} ${g}° ≈ ${zahlText(c, 4)}`],
      erklaerung: `Tippe ${fn}, dann ${g}, dann =. Runde auf 4 Stellen.${fn === 'cos' ? '' : ' Runden, nicht abschneiden: Schau auf die nächste Ziffer.'}`
    });
    return neu(gen, ['umkehr', g], {
      ...fest, form, stufe: 1, rechnung: `${fn} ${w} = ${zahlText(c, 4)}`, frage: `Wie groß ist der Winkel ${w}? Rechne mit dem Taschenrechner. Runde auf ganze Grad.`,
      schritte: [{ text: `${w} ≈`, wert: g, toleranz: 0.06, rundenAuf: 0, einheit: '°', kos: 'umkehr', cos: c, ...fnTeil }],
      loesungsweg: [`2nd ${fn} ${zahlText(c, 4)} = → ${zahlText(INV(c), 3)}…`, `${w} ≈ ${g}°`],
      erklaerung: `Für den Winkel: 2nd, dann ${fn}. Dann ${zahlText(c, 4)} und =.`
    });
  }
  // Seite x gesucht: keine Buchstaben x, y, z (sonst stehen zwei x im Bild)
  const buchst = wahl(rng, form === 'seite' ? KOS_BUCHSTABEN.filter(b => !b.includes('x')) : KOS_BUCHSTABEN).split('');
  mischen(rng, buchst);
  const [bH, bA, bG] = buchst;                 // Hypotenuse, Ankathete, Gegenkathete
  const B = { hyp: bH, an: bA, geg: bG };
  let lage = form === 'sach' ? 'sach' : zufall(rng, 0, KOS_LAGEN - 1);
  const sortiert = (arr) => arr.slice().sort((x, y) => x.localeCompare(y));
  const rolleVon = (b) => b === bH ? 'hyp' : b === bA ? 'an' : 'geg';
  if (form === 'seiten') {
    let an, geg;
    do { an = zufall(rng, 3, 9); geg = zufall(rng, 3, 9); } while (geg / an < 0.45 || geg / an > 2.2);
    const opt1 = sortiert(buchst), opt2 = sortiert([bA, bG]);
    // Brüche: richtig, Kehrwert und zwei mit falscher Seite. Rolle = welcher Fehler (Tipp und Fehlertyp)
    const br = fn === 'cos' ? [[bA, bH, 'richtig'], [bG, bH, 'geg'], [bH, bA, 'kehr'], [bA, bG, 'hyp']]
      : fn === 'sin' ? [[bG, bH, 'richtig'], [bA, bH, 'an'], [bH, bG, 'kehr'], [bG, bA, 'hyp']]
      : [[bG, bA, 'richtig'], [bA, bG, 'kehr'], [bG, bH, 'hyp'], [bA, bH, 'hyp']];
    mischen(rng, br);
    const z = T.z;
    const schritte = fn === 'tan' ? [
      { text: `Welche Seite ist die Gegenkathete zu ${w}?`, optionen: opt1, richtig: opt1.indexOf(bG), rollen: opt1.map(rolleVon), kos: 'geg', zwei_versuche: true, ...fnTeil },
      { text: `Welche Seite ist die Ankathete zu ${w}?`, optionen: opt2, richtig: opt2.indexOf(bA), rollen: opt2.map(rolleVon), kos: 'an', ...fnTeil },
      { text: `tan ${w} = ?`, optionen: br.map(([a, b]) => `${a}⁄${b}`), richtig: br.findIndex(x => x[2] === 'richtig'), rollen: br.map(x => x[2]), kos: 'bruch', zwei_versuche: true, ...fnTeil }
    ] : [
      { text: 'Welche Seite ist die Hypotenuse?', optionen: opt1, richtig: opt1.indexOf(bH), rollen: opt1.map(rolleVon), kos: 'hyp', zwei_versuche: true, ...fnTeil },
      { text: `Welche Seite ist die ${ROLLE_NAME[z]} zu ${w}?`, optionen: opt2, richtig: opt2.indexOf(B[z]), rollen: opt2.map(rolleVon), kos: z, ...fnTeil },
      { text: `${fn} ${w} = ?`, optionen: br.map(([a, b]) => `${a}⁄${b}`), richtig: br.findIndex(x => x[2] === 'richtig'), rollen: br.map(x => x[2]), kos: 'bruch', zwei_versuche: true, ...fnTeil }
    ];
    const erk = { cos: `Die Hypotenuse liegt gegenüber vom rechten Winkel. Die Ankathete berührt den Winkel ${w}. cos ${w} = Ankathete : Hypotenuse.`,
      sin: `Die Hypotenuse liegt gegenüber vom rechten Winkel. Die Gegenkathete liegt gegenüber vom Winkel ${w}. sin ${w} = Gegenkathete : Hypotenuse.`,
      tan: `Die Gegenkathete liegt gegenüber vom Winkel ${w}. Die Ankathete berührt den Winkel ${w}. tan ${w} = Gegenkathete : Ankathete.` }[fn];
    return neu(gen, ['seiten', bH, bA, bG, w === 'α' ? 'alpha' : 'beta', lage, an, geg], {
      ...fest, form, stufe: 1, frage: `Schau vom Winkel ${w} aus.`,
      bild: { form: 'dreieck', lage, an, geg, winkel: w, namen: { hyp: bH, an: bA, geg: bG } },
      schritte,
      loesungsweg: fn === 'tan' ? [`Gegenkathete zu ${w}: ${bG} (gegenüber vom Winkel ${w})`, `Ankathete zu ${w}: ${bA} (berührt den Winkel ${w})`, `tan ${w} = ${bG}⁄${bA}`]
        : [`Hypotenuse: ${bH} (gegenüber vom rechten Winkel)`, fn === 'cos' ? `Ankathete zu ${w}: ${bA} (berührt den Winkel ${w})` : `Gegenkathete zu ${w}: ${bG} (gegenüber vom Winkel ${w})`, `${fn} ${w} = ${B[z]}⁄${bH}`],
      erklaerung: erk
    });
  }
  const bruchText = (z, n) => Number.isInteger(z) && Number.isInteger(n) ? `${z}/${n}` : `${zahlText(z)} : ${zahlText(n)}`;
  const fnWahl = (k) => ({ text: "sin, cos oder tan?", optionen: [`sin ${w}`, `cos ${w}`, `tan ${w}`], richtig: ['sin', 'cos', 'tan'].indexOf(fn), rollen: ['sin', 'cos', 'tan'], kos: 'fn', zwei_versuche: true, fn, gegeben: k });
  // Seite berechnen (Auftrag 69, Stufe 3): x oben im Bruch → mal; seit Auftrag 73 etwa die Hälfte x unten → geteilt
  if (form === 'seite') {
    const unten = opts.unten != null ? !!opts.unten : rng() < 0.5;
    const d = trigSeiteZahlen(rng, fn, unten, rng() < 0.5);
    if (!d) return null;
    const sx = { ...B, [d.xRolle]: 'x' };
    const opt = ['Hypotenuse', `Ankathete zu ${w}`, `Gegenkathete zu ${w}`];
    const rollen = ['hyp', 'an', 'geg'];
    const Z = ROLLE_NAME[T.z], N = ROLLE_NAME[T.n], G = zahlText(d.geg);
    return neu(gen, ['seite', bH, bA, bG, w === 'α' ? 'alpha' : 'beta', lage, d.g, d.geg, ...(unten ? ['unten'] : [])], {
      ...fest, form, stufe: 3, ...(unten ? { unten: true } : {}),
      frage: `Der Winkel ${w} ist ${d.g}°. Berechne die Seite x. Runde auf 2 Stellen nach dem Komma.`,
      bild: { form: 'dreieck', lage, an: d.S3.an, geg: d.S3.geg, winkel: w, winkelWert: `${d.g}°`, namen: { hyp: sx.hyp, an: sx.an, geg: sx.geg }, laengen: { [d.gRolle]: lt(d.geg, 'cm') } },
      schritte: [
        { text: 'Welche Seite ist x?', optionen: opt, richtig: rollen.indexOf(d.xRolle), rollen, kos: 'gesucht', zwei_versuche: true, ...fnTeil },
        fnWahl(d.gRolle),
        obenUntenSchritt(unten, fn, d.geg, d.g),
        seiteRechnen(d, fn, unten)
      ],
      loesungsweg: unten
        ? [`(1) x ist die ${N}. Gegeben: ${Z} = ${lt(d.geg, 'cm')}`, `(2) ${fn} ${w} = ${Z} : ${N} → ${fn} ${d.g}° = ${G} : x → x steht unten → geteilt`, `(3) x = ${G} : ${fn} ${d.g}° ≈ ${zahlText(d.xr, 2)} cm`]
        : [`(1) x ist die ${Z}. Gegeben: ${N} = ${lt(d.geg, 'cm')}`, `(2) ${fn} ${w} = ${Z} : ${N} → x steht oben → mal`, `(3) x = ${G} · ${fn} ${d.g}° ≈ ${zahlText(d.xr, 2)} cm`],
      erklaerung: unten ? `x steht unten im Bruch. Dann rechnest du geteilt: x = ${Z} : ${fn} ${w}. Runden, nicht abschneiden.` : `x steht oben im Bruch. Dann rechnest du mal: x = ${N} · ${fn} ${w}. Runden, nicht abschneiden.`
    });
  }
  // Winkel berechnen (Stufe 2 und 3)
  const SACH = TRIG_SACH[fn];
  const sk = form === 'sach' ? wahl(rng, Object.keys(SACH)) : null;
  const e = sk ? 'm' : 'cm';
  if (sk && SACH[sk].lage) lage = SACH[sk].lage;
  for (let v = 0; v < 500; v++) {
    const komma = rng() < 0.4;
    // zwei Längen: Nenner und Zähler der Funktion (bei tan beide Katheten)
    let zz, nn;
    if (fn === 'tan') {
      if (sk) { nn = zufall(rng, 15, 80) / 10; zz = zufall(rng, 5, 80) / 10; }
      else if (komma) { nn = zufall(rng, 20, 200) / 10; zz = zufall(rng, 20, 200) / 10; }
      else { nn = zufall(rng, 3, 30); zz = zufall(rng, 3, 30); }
    } else {
      if (sk) { nn = zufall(rng, 25, 80) / 10; zz = zufall(rng, 10, Math.round(nn * 10) - 3) / 10; }
      else if (komma) { nn = zufall(rng, 50, 250) / 10; zz = zufall(rng, 20, Math.round(nn * 10) - 5) / 10; }
      else { nn = zufall(rng, 8, 40); zz = zufall(rng, 3, nn - 2); }
    }
    const c = zz / nn, g = INV(c);
    const S3 = { [T.z]: zz, [T.n]: nn };
    if (fn === 'tan') S3.hyp = r1(Math.hypot(zz, nn)); else S3[T.z === 'an' ? 'geg' : 'an'] = r1(Math.sqrt(nn * nn - zz * zz));
    const { an, hyp, geg } = S3;
    const wb = sk ? SACH[sk].winkel : [20, 70];
    if (g < wb[0] || g > wb[1]) continue;
    if (Number.isInteger(r9(c * 10)) && st >= 2 && rng() < 0.7) continue;    // nicht zu oft glatt (0,5; 0,8)
    const drittes = fn === 'tan' ? hyp : fn === 'cos' ? geg : an;
    if (drittes <= 0 || Math.abs(geg - an) < 0.3) continue;
    // Mit Auswahl „sin, cos oder tan?“ nur die zwei passenden Längen (sonst passt jede Funktion)
    const drei = st >= 3 && !mixWahl;
    const ks = drei ? ['hyp', 'an', 'geg'] : [T.z, T.n];
    const L = Object.fromEntries(ks.map(k => [k, lt(S3[k], e)]));
    const gegeben = ks.map(k => [B[k], S3[k]]);
    const optL = gegeben.slice().sort((x, y) => x[0].localeCompare(y[0])).map(([b, z]) => `${b} = ${lt(z, e)}`);
    const rolle = (o) => o.startsWith(bH + ' ') ? 'hyp' : o.startsWith(bA + ' ') ? 'an' : 'geg';
    const cw = r4(c), auch = trigWerte(c);
    const winkelVar = [...new Set([cw, ...auch].map(x => r9(INV(x))))].filter(x => Math.abs(x - r9(g)) > 1e-9);
    const gr = r1(g);
    const geg0 = sk ? SACH[sk] : null;
    const zuerst = sk ? geg0.text(an, hyp, geg) : null;
    const zweiV = drei ? { zwei_versuche: true } : {};
    const seitenSchritte = mixWahl ? [fnWahl(T.n)] : fn === 'tan' ? [
      { text: `Welche Länge ist die Gegenkathete zu ${w}?`, optionen: optL, richtig: optL.findIndex(o => rolle(o) === 'geg'), rollen: optL.map(rolle), kos: 'geg', ...zweiV, ...fnTeil },
      { text: `Welche Länge ist die Ankathete zu ${w}?`, optionen: optL, richtig: optL.findIndex(o => rolle(o) === 'an'), rollen: optL.map(rolle), kos: 'an', ...zweiV, ...fnTeil }
    ] : [
      { text: 'Welche Länge ist die Hypotenuse?', optionen: optL, richtig: optL.findIndex(o => rolle(o) === 'hyp'), rollen: optL.map(rolle), kos: 'hyp', ...zweiV, ...fnTeil },
      { text: `Welche Länge ist die ${ROLLE_NAME[T.z]} zu ${w}?`, optionen: optL, richtig: optL.findIndex(o => rolle(o) === T.z), rollen: optL.map(rolle), kos: T.z, ...zweiV, ...fnTeil }
    ];
    const wertTeil = fn === 'cos'
      ? { text: `cos ${w} = Ankathete : Hypotenuse =`, wert: cw, auch, stellen: 4, rundenAuf: 4, kos: 'wert', an, hyp, ...(drei ? { gegl: geg } : {}) }
      : { text: `${regelText(fn, w)} =`, wert: cw, auch, stellen: 4, rundenAuf: 4, kos: 'wert', an, hyp, gegl: geg, fn };
    return neu(gen, [sk || (drei ? 'drei' : 'zwei'), bH, bA, bG, w === 'α' ? 'alpha' : 'beta', lage, ...(fn === 'cos' ? [an, hyp, ...(drei ? [geg] : [])] : [zz, nn, ...(drei ? [drittes] : [])]), ...(mixWahl ? ['wahl'] : [])], {
      ...fest, form, stufe: st >= 3 ? 3 : 2, ...(mixWahl ? { wahl: true } : {}),
      ...(zuerst ? { geschichte: zuerst } : {}),
      frage: sk ? `${geg0.frage(w)} Runde auf 1 Stelle nach dem Komma.` : `Berechne den Winkel ${w}. Runde auf 1 Stelle nach dem Komma.`,
      bild: { form: 'dreieck', lage, an, geg: fn === 'cos' ? Math.sqrt(hyp * hyp - an * an) : geg, winkel: w, namen: { hyp: bH, an: bA, geg: bG }, laengen: L, ...(sk ? { deko: geg0.deko } : {}) },
      schritte: [
        ...seitenSchritte,
        wertTeil,
        { text: `${w} ≈`, wert: gr, stellen: 1, rundenAuf: 1, genau: r9(g), ...(winkelVar.length ? { varianten: winkelVar } : {}), einheit: '°', kos: 'winkel', cos: c, ...fnTeil }
      ],
      loesungsweg: [`(1) ${fn} ${w} = ${B[T.z]}⁄${B[T.n]}`, `(2) ${fn} ${w} = ${bruchText(zz, nn)} ${Number.isInteger(r9(c * 1e4)) ? '=' : '≈'} ${z4(cw)}`, `(3) 2nd ${fn} ${z4(cw)} → ${w} ≈ ${zahlText(gr, 1)}°`],
      erklaerung: fn === 'cos' ? `Die Hypotenuse liegt gegenüber vom rechten Winkel. Die Ankathete berührt den Winkel ${w}. cos ${w} = Ankathete : Hypotenuse. Für den Winkel: 2nd, dann cos.`
        : `${regelText(fn, w)}. Für den Winkel: 2nd, dann ${fn}. Runden, nicht abschneiden.`
    });
  }
  return null;
}

// ---------- sin, cos, tan gemischt (Auftrag 70, Thema „trig-mix“) ----------
// Welche Funktion, mit oder ohne 2nd? Funktion zufällig (nie 3-mal hintereinander dieselbe, opts.letzteFn),
// gesucht zufällig Winkel oder Seite (x oben → mal; Hypotenuse gesucht noch nicht).
// Form „taste“ (etwa 40 %, nur Auswahl) oder „rechnen“ (dieselben Auswahl-Schritte, dann rechnen wie in den Baukästen).
// Eigene Stufe gibt es nicht (immer 1); die Stufen von kosinus, sinus, tangens bleiben unberührt.
export const TRIG_TASTEN = ['sin', 'cos', 'tan', '2nd sin', '2nd cos', '2nd tan'];
export function trigMix(stufe, rng, opts = {}) {
  const letzte = Array.isArray(opts.letzteFn) ? opts.letzteFn.slice(-2) : [];
  let fn;
  do fn = wahl(rng, ['sin', 'cos', 'tan']); while (letzte.length === 2 && letzte[0] === fn && letzte[1] === fn);
  const form = opts.form || (rng() < 0.4 ? 'taste' : 'rechnen');
  const gesucht = opts.gesucht || (rng() < 0.5 ? 'winkel' : 'seite');
  const T = TRIG[fn], F = T.f, INV = T.inv;
  const w = rng() < 0.7 ? 'α' : 'β';
  const winkel = gesucht === 'winkel';
  const buchst = wahl(rng, winkel ? KOS_BUCHSTABEN : KOS_BUCHSTABEN.filter(b => !b.includes('x'))).split('');
  mischen(rng, buchst);
  const [bH, bA, bG] = buchst;
  const B = { hyp: bH, an: bA, geg: bG };
  const lage = zufall(rng, 0, KOS_LAGEN - 1);
  const fest = { thema: 'trig-mix', typ: 'schritte', kategorie: 'text', hinweise: ['trig'], form, stufe: 1, fn, gesucht };
  const merksatz = 'Winkel gesucht → erst teilen, dann 2nd. Seite gesucht → ohne 2nd: x oben → mal, x unten → geteilt.';
  const tasteRichtig = TRIG_TASTEN.indexOf(winkel ? `2nd ${fn}` : fn);
  const auswahl = (zahlen, sd) => {
    const s = [
      { text: 'Was ist gesucht?', optionen: ['Winkel', 'Seite'], richtig: winkel ? 0 : 1, rollen: ['winkel', 'seite'], kos: 'tgesucht', gesucht, zwei_versuche: true, fn },
      { text: 'sin, cos oder tan?', optionen: [`sin ${w}`, `cos ${w}`, `tan ${w}`], richtig: ['sin', 'cos', 'tan'].indexOf(fn), rollen: ['sin', 'cos', 'tan'], kos: 'fn', zwei_versuche: true, fn, gegeben: T.n },
      { text: 'Welche Taste brauchst du?', optionen: TRIG_TASTEN.slice(), richtig: tasteRichtig, rollen: ['sin', 'cos', 'tan', '2sin', '2cos', '2tan'], kos: 'taste', gesucht, zwei_versuche: true, fn, tasten: true }
    ];
    if (winkel) {
      const opt = [`${zahlText(zahlen[0])} ÷ ${zahlText(zahlen[1])} =`, fn];
      const r = rng() < 0.5 ? [0, 1] : [1, 0];
      s.push({ text: 'Was tippst du zuerst?', optionen: r.map(i => opt[i]), richtig: r.indexOf(0), rollen: r.map(i => ['teilen', 'fn'][i]), kos: 'zuerst', zwei_versuche: true, fn });
    }
    // Seite gesucht (Auftrag 73): Form taste „Was tippst du?“ (mal oder geteilt), Form rechnen „x oben oder unten?“
    if (sd) {
      const G = zahlText(sd.d.geg);
      if (form === 'taste') s.push({ text: 'Was tippst du?', optionen: [`${G} × ${fn} ${sd.d.g} =`, `${G} ÷ ${fn} ${sd.d.g} =`], richtig: sd.unten ? 1 : 0, rollen: ['mal', 'geteilt'],
        kos: 'tippen', zwei_versuche: true, unten: sd.unten, fn, nenner: sd.d.geg, grad: sd.d.g });
      else s.push(obenUntenSchritt(sd.unten, fn, sd.d.geg, sd.d.g));
    }
    return s;
  };
  if (winkel) {
    for (let v = 0; v < 800; v++) {
      const komma = form === 'rechnen' && rng() < 0.4;
      let zz, nn;
      if (fn === 'tan') { if (komma) { nn = zufall(rng, 20, 200) / 10; zz = zufall(rng, 20, 200) / 10; } else { nn = zufall(rng, 3, 30); zz = zufall(rng, 3, 30); } }
      else if (komma) { nn = zufall(rng, 50, 250) / 10; zz = zufall(rng, 20, Math.round(nn * 10) - 5) / 10; }
      else { nn = zufall(rng, 5, 30); zz = zufall(rng, 2, nn - 1); }
      const c = zz / nn, g = INV(c);
      if (!(g >= 15 && g <= 75)) continue;
      // Auftrag 70: aus dem auf 4 Stellen gerundeten Wert kommt derselbe Winkel heraus wie aus dem genauen (Bogen: 5 : 9 → 56,2° / 56,3°)
      if (r1(INV(r4(c))) !== r1(g)) continue;
      if (Math.abs(r1(g) * 10 - Math.round(g * 10)) > 1e-9) continue;
      const S3 = { [T.z]: zz, [T.n]: nn };
      if (fn === 'tan') S3.hyp = Math.hypot(zz, nn); else S3[T.z === 'an' ? 'geg' : 'an'] = Math.sqrt(nn * nn - zz * zz);
      if (Math.abs(S3.geg - S3.an) < 0.3) continue;
      const L = { [T.z]: lt(zz, 'cm'), [T.n]: lt(nn, 'cm') };
      const cw = r4(c), auch = trigWerte(c), gr = r1(g);
      const winkelVar = [...new Set([cw, ...auch].map(x => r9(INV(x))))].filter(x => Math.abs(x - r9(g)) > 1e-9);
      const schritte = auswahl([zz, nn]);
      if (form === 'rechnen') schritte.push(
        { text: `${regelText(fn, w)} =`, wert: cw, auch, stellen: 4, rundenAuf: 4, kos: 'wert', an: S3.an, hyp: S3.hyp, gegl: S3.geg, fn },
        { text: `${w} ≈`, wert: gr, stellen: 1, rundenAuf: 1, genau: r9(g), ...(winkelVar.length ? { varianten: winkelVar } : {}), einheit: '°', kos: 'winkel', cos: c, fn }
      );
      const z4w = z4(cw);
      return neu('trig-mix', [form, fn, 'winkel', lage, w === 'α' ? 'alpha' : 'beta', zz, nn], {
        ...fest,
        frage: form === 'taste' ? `Berechne den Winkel ${w}. Du musst nicht rechnen: Wähle nur die richtigen Tasten.` : `Berechne den Winkel ${w}. Runde auf 1 Stelle nach dem Komma.`,
        bild: { form: 'dreieck', lage, an: S3.an, geg: S3.geg, winkel: w, namen: { hyp: bH, an: bA, geg: bG }, laengen: L },
        schritte,
        loesungsweg: [
          `(1) Gesucht ist der Winkel ${w}. Gegeben: ${ROLLE_NAME[T.z]} und ${ROLLE_NAME[T.n]} → ${fn}`,
          `(2) Erst teilen: ${zahlText(zz)} ÷ ${zahlText(nn)} = ${z4w}`,
          `(3) Dann 2nd ${fn}: ${w} ≈ ${zahlText(gr, 1)}°`,
          merksatz
        ],
        erklaerung: `${regelText(fn, w)}. Der Winkel ist gesucht: erst ${ROLLE_NAME[T.z]} ÷ ${ROLLE_NAME[T.n]}, dann 2nd ${fn}.`
      });
    }
    return null;
  }
  // Seite gesucht: x oben → x = Länge · sin/cos/tan g°; x unten (Auftrag 73, etwa die Hälfte) → x = Länge : sin/cos/tan g°
  const unten = opts.unten != null ? !!opts.unten : rng() < 0.5;
  const d = trigSeiteZahlen(rng, fn, unten, form === 'rechnen' && rng() < 0.4);
  if (!d) return null;
  const sx = { ...B, [d.xRolle]: 'x' };
  const schritte = auswahl(null, { d, unten });
  if (form === 'rechnen') schritte.push(seiteRechnen(d, fn, unten));
  const G = zahlText(d.geg);
  return neu('trig-mix', [form, fn, 'seite', lage, w === 'α' ? 'alpha' : 'beta', d.g, d.geg, ...(unten ? ['unten'] : [])], {
    ...fest, ...(unten ? { unten: true } : {}),
    frage: form === 'taste' ? `Der Winkel ${w} ist ${d.g}°. Berechne die Seite x. Du musst nicht rechnen: Wähle nur die richtigen Tasten.` : `Der Winkel ${w} ist ${d.g}°. Berechne die Seite x. Runde auf 2 Stellen nach dem Komma.`,
    bild: { form: 'dreieck', lage, an: d.S3.an, geg: d.S3.geg, winkel: w, winkelWert: `${d.g}°`, namen: { hyp: sx.hyp, an: sx.an, geg: sx.geg }, laengen: { [d.gRolle]: lt(d.geg, 'cm') } },
    schritte,
    loesungsweg: [
      `(1) Gesucht ist die Seite x (${ROLLE_NAME[d.xRolle]}). Gegeben: ${w} = ${d.g}° und ${ROLLE_NAME[d.gRolle]} = ${lt(d.geg, 'cm')} → ${fn}`,
      unten ? `(2) ${fn} ${d.g}° = ${G} : x → x steht unten → geteilt, ohne 2nd: x = ${G} : ${fn} ${d.g}°` : `(2) x steht oben → mal, ohne 2nd: x = ${G} · ${fn} ${d.g}°`,
      ...(form === 'rechnen' ? [`(3) x ≈ ${zahlText(d.xr, 2)} cm`] : []),
      merksatz
    ],
    erklaerung: `${regelText(fn, w)}. Die Seite x ist gesucht: x = ${ROLLE_NAME[d.gRolle]} ${unten ? ':' : '·'} ${fn} ${w}. Ohne 2nd.`
  });
}

// ---------- Lösungsweg selbst schreiben (sin, cos, tan; Thema „trig-weg“, Wunsch Eltern 22.11.) ----------
// Stufe 1: Zeile für Zeile die nächste Zeile aus 3 Möglichkeiten wählen. Die falschen sind typische Fehler.
// Seite gesucht: Formel → Umgestellt → Ergebnis. Winkel gesucht: Formel → Wert → Umkehr → Ergebnis.
// Jede Zeile ist ein Auswahl-Schritt mit kos: 'weg', etappe und rollen (Fehlerart je Möglichkeit).
export const WEG_NAME = { formel: 'Formel', wert: 'Wert', umkehr: 'Winkel mit 2nd', umgestellt: 'Umgestellt', ergebnis: 'Ergebnis' };
export const WEG_ETAPPEN = { seite: ['formel', 'umgestellt', 'ergebnis'], winkel: ['formel', 'wert', 'umkehr', 'ergebnis'] };
export const WEG_STUFE_MAX = 4;   // bisher gebaute Stufen
export function trigWeg(stufe, rng, opts = {}) {
  const fn = opts.fn || wahl(rng, ['sin', 'cos', 'tan']);
  const gesucht = opts.gesucht || (rng() < 0.5 ? 'winkel' : 'seite');
  const T = TRIG[fn], F = T.f, INV = T.inv;
  const andere = ['sin', 'cos', 'tan'].filter(f => f !== fn);
  const w = rng() < 0.7 ? 'α' : 'β';
  const winkel = gesucht === 'winkel';
  // Im Lösungsweg heißt die Unbekannte immer x: keine Buchstaben x, y, z
  const buchst = wahl(rng, KOS_BUCHSTABEN.filter(b => !b.includes('x'))).split('');
  mischen(rng, buchst);
  const [bH, bA, bG] = buchst;
  const B = { hyp: bH, an: bA, geg: bG };
  const lage = zufall(rng, 0, KOS_LAGEN - 1);
  const st = Math.min(WEG_STUFE_MAX, Math.max(1, stufe || 1));
  const FORM = ['wahl', 'anfang', 'benannt', 'frei'][st - 1];
  const fest = { thema: 'trig-weg', typ: 'schritte', kategorie: 'text', hinweise: ['trig'], form: FORM, stufe: st, fn, gesucht };
  // Stufe 2–4: Zeilen selbst schreiben. zeilen = richtige Zeile je Etappe, start = vorgegebener Anfang (Stufe 2),
  // bau = Bausteine (Stufe 2; ohne Bausteine: Zahl tippen), ctx = alles, was die Prüfung braucht (js/weg.js)
  const schreiben = (etappen, zeilen, start, bau, einheit) => {
    if (st === 4) return [{ text: 'Zeile 1', kos: 'wegfrei', weg: true, frei: true, zeile: 1, fn, gesucht, tastatur: 'voll' }];
    return etappen.map((e, i) => ({ text: `Zeile ${i + 1}`, kos: 'wegzeile', weg: true, zeile: i + 1, etappe: e, fn, gesucht, loesung: zeilen[e],
      ...(st === 2 ? { start: start[e], ...(bau[e] ? { bausteine: bau[e] } : { zahl: true }), ...(einheit[e] ? { einheit: einheit[e] } : {}) } : { name: WEG_NAME[e], tastatur: 'voll' }) }));
  };
  const z = (x, k = 4) => zahlText(x, k).replace(/,?0+$/, '');
  // Eine Zeile: richtig + zwei falsche (je [Text, Rolle]); doppelte Texte fallen weg
  const zeile = (nr, etappe, richtig, falsch) => {
    const opt = [[richtig, 'richtig']];
    for (const f of falsch) if (f && !opt.some(o => o[0] === f[0])) opt.push(f);
    const sel = opt.slice(0, 3);
    mischen(rng, sel);
    return { text: `Zeile ${nr}`, anzeige: nr === 1 ? 'Womit fängst du an?' : 'Was schreibst du als Nächstes?', optionen: sel.map(o => o[0]), richtig: sel.findIndex(o => o[1] === 'richtig'),
      rollen: sel.map(o => o[1]), kos: 'weg', etappe, zeile: nr, weg: true, zwei_versuche: true, fn, gesucht, spalte: true };
  };
  if (!winkel) {
    // Auftrag 73: etwa die Hälfte x unten (sin 35° = 6 : x → x = 6 : sin 35°)
    const unten = opts.unten != null ? !!opts.unten : rng() < 0.5;
    const d = trigSeiteZahlen(rng, fn, unten, rng() < 0.4);
    if (!d) return null;
    const { g, geg: nen, x, xr } = d;
    const ab = Math.trunc(x * 100 + 1e-9) / 100;
    const rad = r2(unten ? nen / F(g * 180 / Math.PI) : nen * F(g * 180 / Math.PI));
    const anders = r2(unten ? nen * F(g) : nen / F(g));          // mal statt geteilt bzw. geteilt statt mal
    const andereFn = r2(unten ? nen / TRIG[andere[0]].f(g) : nen * TRIG[andere[0]].f(g));
    const N = zahlText(nen);
    const schritte = unten ? [
      zeile(1, 'formel', `${fn} ${g}° = ${N} : x`, [[`${andere[0]} ${g}° = ${N} : x`, 'fn'], [`${fn} ${g}° = x : ${N}`, 'kehr']]),
      zeile(2, 'umgestellt', `x = ${N} : ${fn} ${g}°`, [[`x = ${N} · ${fn} ${g}°`, 'mal'], [`x = ${N} : ${fn}⁻¹(${g})`, 'umkehr']]),
      zeile(3, 'ergebnis', `x ≈ ${zahlText(xr, 2)} cm`, [Math.abs(ab - xr) > 1e-9 ? [`x ≈ ${zahlText(ab, 2)} cm`, 'abgeschnitten'] : null, anders > 0 ? [`x ≈ ${zahlText(anders, 2)} cm`, 'mal'] : null, rad > 0 && rad < 1000 ? [`x ≈ ${zahlText(rad, 2)} cm`, 'rad'] : null, [`x ≈ ${zahlText(andereFn, 2)} cm`, 'fn']])
    ] : [
      zeile(1, 'formel', `${fn} ${g}° = x : ${N}`, [[`${andere[0]} ${g}° = x : ${N}`, 'fn'], [`${fn} ${g}° = ${N} : x`, 'kehr']]),
      zeile(2, 'umgestellt', `x = ${N} · ${fn} ${g}°`, [[`x = ${N} : ${fn} ${g}°`, 'geteilt'], [`x = ${N} · ${fn}⁻¹(${g})`, 'umkehr']]),
      zeile(3, 'ergebnis', `x ≈ ${zahlText(xr, 2)} cm`, [Math.abs(ab - xr) > 1e-9 ? [`x ≈ ${zahlText(ab, 2)} cm`, 'abgeschnitten'] : null, anders > 0 && anders < 1000 ? [`x ≈ ${zahlText(anders, 2)} cm`, 'geteilt'] : null, rad > 0 ? [`x ≈ ${zahlText(rad, 2)} cm`, 'rad'] : null, [`x ≈ ${zahlText(andereFn, 2)} cm`, 'fn']])
    ];
    for (const sc of schritte) Object.assign(sc, { weg_n: nen, weg_g: g, ...(unten ? { weg_unten: true } : {}) });
    const zeilen = { formel: schritte[0].optionen[schritte[0].richtig], umgestellt: schritte[1].optionen[schritte[1].richtig], ergebnis: schritte[2].optionen[schritte[2].richtig] };
    const weg = { gesucht: 'seite', fn, w, u: x, g, n: nen, stellen: 2, zeilen, ...(unten ? { unten: true } : {}) };
    const sch = st === 1 ? schritte : schreiben(WEG_ETAPPEN.seite, zeilen,
      { formel: `${fn} ${g}° =`, umgestellt: 'x =', ergebnis: 'x ≈' },
      { formel: ['x', N, ':', '·'], umgestellt: [N, '·', ':', `${fn} ${g}°`, `${fn}⁻¹(${g})`] }, { ergebnis: 'cm' });
    return neu('trig-weg', [FORM, fn, 'seite', lage, w === 'α' ? 'alpha' : 'beta', g, nen, ...(unten ? ['unten'] : [])], {
      ...fest, ...(unten ? { unten: true } : {}), weg, schritte: sch, ...(st === 4 ? { ende: 'x ≈ …' } : {}),
      frage: `Der Winkel ${w} ist ${g}°. Berechne die Seite x. ${st === 4 ? 'Schreib den ganzen Weg selbst. Am Ende steht x ≈ … (2 Stellen nach dem Komma).' : 'Schreib den Weg Zeile für Zeile.'}`,
      bild: { form: 'dreieck', lage, an: d.S3.an, geg: d.S3.geg, winkel: w, winkelWert: `${g}°`, namen: { ...B, [d.xRolle]: 'x' }, laengen: { [d.gRolle]: lt(nen, 'cm') } },
      loesungsweg: schritte.map(s => s.optionen[s.richtig]),
      erklaerung: unten ? `${regelText(fn, w)}. x steht unten: erst die Formel, dann ${N} geteilt durch ${fn} ${g}°, dann runden.` : `${regelText(fn, w)}. x steht oben: erst die Formel, dann mal ${N}, dann runden.`
    });
  }
  for (let v = 0; v < 800; v++) {
    let zz, nn;
    if (fn === 'tan') { nn = zufall(rng, 3, 30); zz = zufall(rng, 3, 30); } else { nn = zufall(rng, 5, 30); zz = zufall(rng, 2, nn - 1); }
    const c = zz / nn, g = INV(c);
    if (!(g >= 15 && g <= 75) || r1(INV(r4(c))) !== r1(g)) continue;
    const S3 = { [T.z]: zz, [T.n]: nn };
    if (fn === 'tan') S3.hyp = Math.hypot(zz, nn); else S3[T.z === 'an' ? 'geg' : 'an'] = Math.sqrt(nn * nn - zz * zz);
    if (Math.abs(S3.geg - S3.an) < 0.3) continue;
    const cw = r4(c), gr = r1(g);
    const gleich = Number.isInteger(r9(c * 1e4)) ? '=' : '≈';
    if (Math.abs(r1(90 - g) - gr) < 0.05) continue;
    const schritte = [
      zeile(1, 'formel', `${fn} ${w} = ${zz} : ${nn}`, [[`${andere[0]} ${w} = ${zz} : ${nn}`, 'fn'], [`${fn} ${w} = ${nn} : ${zz}`, 'kehr']]),
      zeile(2, 'wert', `${fn} ${w} ${gleich} ${z(cw)}`, [[`${fn} ${w} = ${fn}(${zz} : ${nn}) ≈ ${zahlText(F(c), 6)}`, 'vomBruch'], [`${w} ${gleich} ${z(cw)}`, 'wertWinkel']]),
      zeile(3, 'umkehr', `${w} = ${fn}⁻¹(${z(cw)})`, [[`${w} = ${fn}(${z(cw)})`, 'ohne2nd'], [`${w} = ${andere[1]}⁻¹(${z(cw)})`, 'fn']]),
      zeile(4, 'ergebnis', `${w} ≈ ${zahlText(gr, 1)}°`, [[`${fn} ${w} ≈ ${zahlText(gr, 1)}`, 'name'], [`${w} ≈ ${zahlText(r1(90 - g), 1)}°`, 'komplement']])
    ];
    const zeilen = Object.fromEntries(WEG_ETAPPEN.winkel.map((e, i) => [e, schritte[i].optionen[schritte[i].richtig]]));
    const weg = { gesucht: 'winkel', fn, w, u: g, zz, nn, stellen: 1, zeilen };
    const sch = st === 1 ? schritte : schreiben(WEG_ETAPPEN.winkel, zeilen,
      { formel: `${fn} ${w} =`, wert: `${fn} ${w} ${gleich}`, umkehr: `${w} =`, ergebnis: `${w} ≈` },
      { formel: [String(zz), String(nn), ':', '·'], umkehr: [`${fn}⁻¹`, fn, '(', z(cw), ')'] }, { ergebnis: '°' });
    return neu('trig-weg', [FORM, fn, 'winkel', lage, w === 'α' ? 'alpha' : 'beta', zz, nn], {
      ...fest, weg, schritte: sch, ...(st === 4 ? { ende: `${w} ≈ …°` } : {}),
      frage: `Berechne den Winkel ${w}. ${st === 4 ? `Schreib den ganzen Weg selbst. Am Ende steht ${w} ≈ …° (1 Stelle nach dem Komma).` : 'Schreib den Weg Zeile für Zeile.'}`,
      bild: { form: 'dreieck', lage, an: S3.an, geg: S3.geg, winkel: w, namen: B, laengen: { [T.z]: lt(zz, 'cm'), [T.n]: lt(nn, 'cm') } },
      loesungsweg: schritte.map(s => s.optionen[s.richtig]),
      erklaerung: `${regelText(fn, w)}. Der Winkel ist gesucht: erst teilen, dann 2nd ${fn}. Unten steht nur der Winkel.`
    });
  }
  return null;
}

export const GENERATOREN = {
  'minus-plus': minusPlus, 'reihenfolge': reihenfolge, 'potenz': potenz, 'einmaleins': einmaleins, 'mal10': mal10,
  'prozent': prozent, 'baukasten': baukasten, 'runden': runden, 'bruch-bild': bruchBild, 'kugel': kugel, 'zylinder': zylinder,
  'geld-geschichte': geldGeschichte, 'rabatt-geschichte': rabattGeschichte, 'prozent-formel': prozentFormel, 'kegel': kegel, 'pyramide': pyramide, 'kreisdiagramm': kreisdiagramm, 'quader': quader, 'zusammengesetzt': zusammengesetzt, 'daten': daten, 'saeulen': saeulen, 'kosinus': kosinus, 'sinus': sinus, 'tangens': tangens, 'trig-mix': trigMix, 'trig-weg': trigWeg,
  'zehnerpotenz': zehnerpotenz, 'einheiten': einheiten, 'gewichtskraft': gewichtskraft, 'gleichung': gleichung, 'formel-umstellen': formelUmstellen, 'dichte': dichte,
  'parabel': parabel, 'qgleichung': qgleichung, 'einheit': einheit, 'zeit': zeit, 'steigung': steigung
};

// Welche Baukästen zu welchem Übungsthema gehören
export const THEMA_GENERATOREN = {
  'minus-zahlen': ['minus-plus', 'minus-plus', 'reihenfolge'], 'reihenfolge': ['reihenfolge'], 'potenzen': ['potenz'],
  'bruch-bild': ['bruch-bild'], 'zuordnung': ['bruch-bild'], 'prozent': ['prozent'], 'prozent-baukasten': ['baukasten'],
  'prozent-formel': ['prozent-formel'], 'rabatt': ['prozent', 'baukasten'], 'neuer-preis': ['prozent', 'baukasten'], 'kreisdiagramm': ['kreisdiagramm'],
  'runden': ['runden'], 'kugel': ['potenz', 'runden'], 'zylinder': ['zylinder'], 'kegel': ['kegel'], 'pyramide': ['pyramide'], 'quader': ['quader'], 'zusammengesetzt': ['zusammengesetzt'], 'einmaleins': ['einmaleins'], 'mal-10': ['mal10'], 'daten': ['daten'], 'diagramm': ['saeulen'], 'kosinus': ['kosinus'], 'sinus': ['sinus'], 'tangens': ['tangens'], 'trig-mix': ['trig-mix'], 'trig-weg': ['trig-weg'], 'steigung': ['steigung'],
  'zehnerpotenzen': ['zehnerpotenz'], 'einheiten': ['einheit'], 'zeit': ['zeit'], 'gewichtskraft': ['gewichtskraft'], 'umstellen': ['gleichung', 'formel-umstellen'], 'dichte': ['dichte'],
  'quadr-funktionen': ['parabel'], 'quadr-gleichungen': ['qgleichung']
};
export const MIX_GENERATOREN = ['einmaleins', 'potenz', 'mal10', 'prozent', 'runden', 'bruch-bild', 'minus-plus', 'reihenfolge', 'baukasten', 'einmaleins'];
export const BLOCK_GENERATOREN = ['einmaleins', 'potenz', 'mal10', 'minus-plus', 'einmaleins'];
export const KOPF_GENERATOREN = ['minus-plus', 'reihenfolge', 'potenz', 'einmaleins', 'mal10', 'prozent', 'baukasten', 'runden', 'bruch-bild'];
// Nur für Tests
export const __test = { gs, gsAus, rundenAuch };
