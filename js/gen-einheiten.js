// Einheiten und Zeit (Auftrag 80, nur Tobias): Baukästen „einheit“ (Thema einheiten) und „zeit“ (Thema zeit).
// Darstellung wie auf dem Bogen W12: eine Treppe, große Einheit links, kleine rechts. Nach rechts mal, nach links durch.
// Typische Fehler stehen am Schritt (`typische` bei Zahlen, `fehlerWahl` bei Auswahl), `kommaTipp` für Ziffern richtig, Komma falsch.
// `geld2`: Euro-Ergebnis mit 2 Stellen (3,50 €); 3,5 zählt als richtig, mit Tipp (app.js, Ereignis geld_tipp).

const zufall = (rng, a, b) => a + Math.floor(rng() * (b - a + 1));
const wahl = (rng, arr) => arr[Math.floor(rng() * arr.length)];
const mischen = (rng, arr) => { for (let i = arr.length - 1; i > 0; i--) { const j = Math.floor(rng() * (i + 1)); [arr[i], arr[j]] = [arr[j], arr[i]]; } return arr; };
const glatt = (x) => Math.round(x * 1e9) / 1e9;
const zt = (x) => String(glatt(x)).replace('.', ',');
const euro = (x) => glatt(x).toFixed(2).replace('.', ',');
const zahlE = (x, e) => (e === '€' ? euro(x) : zt(x)) + ' ' + e;

function neu(generator, parameter, felder) {
  for (const t of felder.schritte || []) if (Array.isArray(t.typische)) {
    const gesehen = new Set();
    t.typische = t.typische.filter(f => Number.isFinite(f.wert) && Math.abs(f.wert - t.wert) > 1e-9 && !gesehen.has(glatt(f.wert)) && gesehen.add(glatt(f.wert)));
    if (!t.typische.length) delete t.typische;
  }
  const id = `gen-${generator}-${parameter.map(p => String(p).replace('.', ',').replace('-', 'm')).join('_')}`;
  return { id, quelle: 'Baukasten', generator, parameter, bonus: false, fach: 'mathe', ...felder };
}

// ---------- Treppen ----------
export const TREPPEN = {
  laenge: { einheiten: ['km', 'm', 'cm', 'mm'], faktoren: [1000, 100, 10] },
  gewicht: { einheiten: ['t', 'kg', 'g'], faktoren: [1000, 1000] },
  geld: { einheiten: ['€', 'ct'], faktoren: [100] },
  zeit: { einheiten: ['Tag', 'h', 'min', 's'], faktoren: [24, 60, 60] }
};
const faktor = (art, i, j) => { const f = TREPPEN[art].faktoren; let p = 1; for (let k = Math.min(i, j); k < Math.max(i, j); k++) p *= f[k]; return p; };
const ALLE_F = [10, 100, 1000];

// Teilschritte (Katalog der Lernplattform: einh.laenge, einh.masse, geld.einheit; neu vorgeschlagen: einh.wahl, einh.ordnen)
function tsUmrechnen(art, von, nach, komma) {
  if (art === 'geld') return komma ? 'geld.einheit@2' : 'geld.einheit@1';
  if (art === 'gewicht') return komma ? 'einh.masse@3' : (von === 't' || nach === 't') ? 'einh.masse@2' : 'einh.masse@1';
  return komma ? 'einh.laenge@3' : (von === 'km' || nach === 'km' || Math.abs(TREPPEN.laenge.einheiten.indexOf(von) - TREPPEN.laenge.einheiten.indexOf(nach)) > 1) ? 'einh.laenge@2' : 'einh.laenge@1';
}

// Schritt „x von = … nach“ mit typischen Fehlern
function umrechnenSchritt(art, x, von, nach, text = null) {
  const E = TREPPEN[art].einheiten, i = E.indexOf(von), j = E.indexOf(nach), f = faktor(art, i, j), runter = j > i;
  const wert = glatt(runter ? x * f : x / f);
  const tR = runter ? `Von ${von} zu ${nach} geht es auf der Treppe nach rechts. Nach rechts heißt mal ${f}.` : `Von ${von} zu ${nach} geht es auf der Treppe nach links. Nach links heißt durch ${f}.`;
  const typische = [{ wert: glatt(runter ? x / f : x * f), typ: 'einheit-richtung', text: tR }];
  for (const g of ALLE_F) if (g !== f) typische.push({ wert: glatt(runter ? x * g : x / g), typ: 'einheit-faktor', text: `Schau auf die Treppe: Von ${von} zu ${nach} ist es ${runter ? 'mal' : 'durch'} ${f}, nicht ${g}.` });
  const komma = !Number.isInteger(glatt(x)) || !Number.isInteger(wert);
  const s = {
    text: text || `${zahlE(x, von)} =`, wert, einheit: nach, typische,
    kommaTipp: `Die Ziffern stimmen. ${runter ? 'Mal' : 'Durch'} ${f}: Das Komma rutscht ${String(f).length - 1} ${String(f).length - 1 === 1 ? 'Stelle' : 'Stellen'} nach ${runter ? 'rechts' : 'links'}.`,
    teilschritt: tsUmrechnen(art, von, nach, komma)
  };
  if (nach === '€' && !Number.isInteger(wert) && Math.round(wert * 100) % 10 === 0) s.geld2 = true;
  return s;
}

// ---------- Baukasten „einheit“ ----------
// Stufe 1: ganze Zahlen, eine Stufe, glatte Ergebnisse (Geld auch 3,50 €). Stufe 2: mit Komma oder zwei Stufen (m ↔ mm).
// Stufe 3: „Welche Einheit passt?“ oder „Ordne von klein nach groß“ (Auswahl aus 3). Etwa jede 4. Aufgabe (Stufe 1 und 2) eine kurze Alltagsaufgabe mit Merkzettel.
const BEREICH = { 10: [2, 25], 100: [2, 15], 1000: [2, 9] };
function umrechnenAufgabe(stufe, rng, opts) {
  const art = opts.art || (() => { const r = rng(); return r < 0.5 ? 'laenge' : r < 0.8 ? 'gewicht' : 'geld'; })();
  const E = TREPPEN[art].einheiten;
  let i, j, form;
  if (stufe >= 2 && art === 'laenge' && rng() < 0.3) { form = 'zwei'; [i, j] = rng() < 0.5 ? [1, 3] : [3, 1]; }
  else { form = stufe >= 2 ? 'komma' : 'ganz'; const k = zufall(rng, 0, E.length - 2); [i, j] = rng() < 0.5 ? [k, k + 1] : [k + 1, k]; }
  const von = E[i], nach = E[j], f = faktor(art, i, j), runter = j > i;
  let x;
  if (form === 'zwei') x = runter ? zufall(rng, 2, 9) : zufall(rng, 2, 9) * f;
  else if (form === 'ganz') {
    if (art === 'geld' && !runter) x = zufall(rng, 2, 9) * 100 + (rng() < 0.5 ? 50 : 0);
    else { const [a, b] = BEREICH[f]; x = runter ? zufall(rng, a, b) : zufall(rng, a, b) * f; }
  } else if (runter) {
    if (art === 'geld') { do x = zufall(rng, 105, 1295) / 100; while (Number.isInteger(x) || Math.round(x * 100) % 5); }
    else { do x = zufall(rng, 11, 95) / 10; while (Number.isInteger(x)); }
  } else if (art === 'geld') { do x = zufall(rng, 1, 399) * 5; while (x % 100 === 0); }
  else if (f === 10) { do x = zufall(rng, 3, 95); while (x % 10 === 0); }
  else if (f === 100) { do x = zufall(rng, 1, 99) * 5; while (x % 100 === 0); }
  else { do x = zufall(rng, 1, 59) * 50; while (x % 1000 === 0); }
  x = glatt(x);
  const s = umrechnenSchritt(art, x, von, nach);
  return neu('einheit', [art, form, von, nach, x], {
    thema: 'einheiten', typ: 'schritte', stufe, form, art, kategorie: 'thema',
    frage: 'Rechne um. Schau auf die Treppe.',
    bild: { form: 'treppe', art, von, nach },
    schritte: [s], hinweise: ['einheiten'],
    loesungsweg: [`${zahlE(x, von)} → ${nach}: ${runter ? 'nach rechts, mal' : 'nach links, durch'} ${f}`, `${zt(x)} ${runter ? '·' : ':'} ${f} = ${art === 'geld' && nach === '€' ? euro(s.wert) : zt(s.wert)} → ${zahlE(s.wert, nach)}`],
    erklaerung: runter ? `Von der großen Einheit zur kleinen: mal ${f}. Das Komma rutscht nach rechts.` : `Von der kleinen Einheit zur großen: durch ${f}. Das Komma rutscht nach links.`,
    teilschritt: s.teilschritt
  });
}

// Alltag mit Merkzettel: erst umrechnen, dann zusammen
function alltagAufgabe(stufe, rng) {
  const k = wahl(rng, ['rucksack', 'weg', 'broetchen', 'regal']);
  const nicht = (text) => ({ typ: 'einheit-nicht-umgerechnet', text });
  if (k === 'rucksack') {
    const a = zufall(rng, 1, 4), b = wahl(rng, [250, 500, 750, 800, 1200, 1500]);
    const s1 = umrechnenSchritt('gewicht', b, 'g', 'kg', `Laptop ${zt(b)} g =`), sum = glatt(a + b / 1000);
    return neu('einheit', ['alltag', k, a, b], {
      thema: 'einheiten', typ: 'schritte', stufe, form: 'alltag', art: 'gewicht', kategorie: 'text',
      geschichte: `Ein Rucksack wiegt ${a} kg. Der Laptop darin wiegt ${b} g.`, frage: 'Wie viel kg sind es zusammen?',
      gegeben: [{ name: 'Rucksack', wert: a, einheit: 'kg' }, { name: 'Laptop', wert: b, einheit: 'g' }],
      schritte: [s1, { text: 'zusammen =', wert: sum, einheit: 'kg', typische: [{ wert: a + b, ...nicht('Erst alles in kg umrechnen. Dann zusammenzählen.') }], teilschritt: 'einh.masse@3' }],
      hinweise: ['einheiten', 'text'], loesungsweg: [`${b} g = ${zt(b / 1000)} kg`, `${a} kg + ${zt(b / 1000)} kg = ${zt(sum)} kg`],
      erklaerung: 'Zusammenzählen geht nur in derselben Einheit. Darum zuerst g in kg umrechnen: durch 1000.', teilschritt: 'einh.masse@3'
    });
  }
  if (k === 'weg') {
    const a = zufall(rng, 11, 25) / 10, b = zufall(rng, 6, 18) * 50;
    if (Number.isInteger(a)) return alltagAufgabe(stufe, rng);
    const s1 = umrechnenSchritt('laenge', a, 'km', 'm', `Schulweg ${zt(a)} km =`), sum = glatt(a * 1000 + b);
    return neu('einheit', ['alltag', k, a, b], {
      thema: 'einheiten', typ: 'schritte', stufe, form: 'alltag', art: 'laenge', kategorie: 'text',
      geschichte: `Lea läuft ${zt(a)} km zur Schule. Danach geht sie noch ${b} m zum Sportplatz.`, frage: 'Wie viele Meter läuft sie zusammen?',
      gegeben: [{ name: 'Schulweg', wert: a, einheit: 'km' }, { name: 'zum Sportplatz', wert: b, einheit: 'm' }],
      schritte: [s1, { text: 'zusammen =', wert: sum, einheit: 'm', typische: [{ wert: glatt(a + b), ...nicht('Erst alles in m umrechnen. Dann zusammenzählen.') }], teilschritt: 'einh.laenge@3' }],
      hinweise: ['einheiten', 'text'], loesungsweg: [`${zt(a)} km = ${zt(a * 1000)} m`, `${zt(a * 1000)} m + ${b} m = ${zt(sum)} m`],
      erklaerung: 'Zusammenzählen geht nur in derselben Einheit. Darum zuerst km in m umrechnen: mal 1000.', teilschritt: 'einh.laenge@3'
    });
  }
  if (k === 'broetchen') {
    const n = zufall(rng, 2, 6), c = zufall(rng, 5, 19) * 5, ct = n * c;
    const s2 = umrechnenSchritt('geld', ct, 'ct', '€', 'in Euro =');
    return neu('einheit', ['alltag', k, n, c], {
      thema: 'einheiten', typ: 'schritte', stufe, form: 'alltag', art: 'geld', kategorie: 'text',
      geschichte: `Tom kauft ${n} Brötchen. Ein Brötchen kostet ${c} ct.`, frage: 'Wie viel Euro bezahlt er?',
      gegeben: [{ name: 'Brötchen', wert: n, einheit: '' }, { name: '1 Brötchen', wert: c, einheit: 'ct' }],
      schritte: [{ text: `${n} · ${c} ct =`, wert: ct, einheit: 'ct', teilschritt: 'geld.rechnen@3' }, s2],
      hinweise: ['einheiten', 'text'], loesungsweg: [`${n} · ${c} ct = ${ct} ct`, `${ct} ct : 100 = ${euro(ct / 100)} €`],
      erklaerung: 'Erst den Preis in ct ausrechnen. Dann in Euro: durch 100. Bei Euro immer 2 Stellen nach dem Komma.', teilschritt: 'geld.rechnen@3'
    });
  }
  const n = zufall(rng, 2, 4), b = zufall(rng, 11, 19) * 5, cm = n * b;
  const s2 = umrechnenSchritt('laenge', cm, 'cm', 'm', 'in Meter =');
  return neu('einheit', ['alltag', k, n, b], {
    thema: 'einheiten', typ: 'schritte', stufe, form: 'alltag', art: 'laenge', kategorie: 'text',
    geschichte: `Ein Regal ist ${b} cm breit. ${n} gleiche Regale stehen nebeneinander.`, frage: 'Wie viele Meter sind sie zusammen breit?',
    gegeben: [{ name: '1 Regal', wert: b, einheit: 'cm' }, { name: 'Regale', wert: n, einheit: '' }],
    schritte: [{ text: `${n} · ${b} cm =`, wert: cm, einheit: 'cm', teilschritt: 'einh.laenge@3' }, s2],
    hinweise: ['einheiten', 'text'], loesungsweg: [`${n} · ${b} cm = ${cm} cm`, `${cm} cm : 100 = ${zt(cm / 100)} m`],
    erklaerung: 'Erst die Breite in cm ausrechnen. Dann in Meter: durch 100.', teilschritt: 'einh.laenge@3'
  });
}

const DINGE = {
  laenge: [['Eine Tür ist 2 … hoch.', 'm'], ['Ein Bleistift ist 17 … lang.', 'cm'], ['Bis zur Oma sind es 12 … mit dem Auto.', 'km'], ['Eine Ameise ist 4 … lang.', 'mm'],
    ['Ein Zimmer ist 4 … lang.', 'm'], ['Ein Handy ist 15 … lang.', 'cm'], ['Ein Marathon ist 42 … lang.', 'km'], ['Ein Reiskorn ist 5 … lang.', 'mm'],
    ['Ein Fußballfeld ist 100 … lang.', 'm'], ['Ein Schulheft ist 30 … hoch.', 'cm'], ['Der Schulweg ist 2 … lang.', 'km'], ['Eine Münze ist 2 … dick.', 'mm']],
  gewicht: [['Ein Apfel wiegt 150 ….', 'g'], ['Ein Schüler wiegt 55 ….', 'kg'], ['Ein kleines Auto wiegt 1 ….', 't'], ['Ein Brief wiegt 20 ….', 'g'],
    ['Eine Packung Mehl wiegt 1 ….', 'kg'], ['Ein Elefant wiegt 5 ….', 't'], ['Eine Tafel Schokolade wiegt 100 ….', 'g'], ['Ein Hund wiegt 30 ….', 'kg']]
};
const VERGLEICH = {
  laenge: 'Stell dir das Ding vor. 1 mm: so dick wie eine Münze. 1 cm: so breit wie ein Fingernagel. 1 m: ein großer Schritt. 1 km: etwa 12 Minuten zu Fuß.',
  gewicht: 'Stell dir das Ding vor. 1 g: eine Büroklammer. 1 kg: eine große Flasche Wasser. 1 t: so schwer wie ein Auto.'
};
function wahlAufgabe(rng) {
  const art = rng() < 0.6 ? 'laenge' : 'gewicht';
  const nr = zufall(rng, 0, DINGE[art].length - 1), [satz, richtig] = DINGE[art][nr];
  const opt = TREPPEN[art].einheiten.slice();
  return neu('einheit', ['wahl', art, nr], {
    thema: 'einheiten', typ: 'schritte', stufe: 3, form: 'wahl', art, kategorie: 'thema',
    frage: satz.replace('…', '___'),
    schritte: [{ text: 'Welche Einheit passt?', optionen: opt, richtig: opt.indexOf(richtig), zwei_versuche: true,
      fehlerWahl: opt.map((o, i) => (o === richtig ? null : { typ: 'einheit-wahl', text: VERGLEICH[art] })), teilschritt: 'einh.wahl@1' }],
    hinweise: ['einheiten'], loesungsweg: [satz.replace('…', richtig)],
    erklaerung: VERGLEICH[art], teilschritt: 'einh.wahl@1'
  });
}

// Ordnen: drei Größen in verschiedenen Einheiten. Die Reihenfolge nur nach der Zahl wäre falsch.
const ORDNEN = [
  { art: 'laenge', basis: 'mm', ein: ['m', 'cm', 'mm'], f: { m: 1000, cm: 10, mm: 1 }, bereich: [80, 140], schritt: 10 },
  { art: 'laenge', basis: 'm', ein: ['km', 'm', 'm'], f: { km: 1000, m: 1 }, bereich: [32, 48], schritt: 50 },
  { art: 'gewicht', basis: 'g', ein: ['kg', 'g', 'kg'], f: { kg: 1000, g: 1 }, bereich: [80, 140], schritt: 10 },
  { art: 'geld', basis: 'ct', ein: ['€', 'ct', '€'], f: { '€': 100, ct: 1 }, bereich: [30, 60], schritt: 5 }
];
function ordnenAufgabe(rng) {
  const o = wahl(rng, ORDNEN);
  for (let v = 0; v < 200; v++) {
    const w = [0, 1, 2].map(() => zufall(rng, o.bereich[0], o.bereich[1]) * o.schritt);
    if (new Set(w).size < 3 || Math.min(...w.map((a, i) => Math.min(...w.filter((_, k) => k !== i).map(b => Math.abs(a - b))))) < 2 * o.schritt) continue;
    const ein = mischen(rng, o.ein.slice());
    const teile = w.map((x, i) => ({ x, e: ein[i], z: x / o.f[ein[i]] }));
    if (teile.some(t => (t.e === '€' ? Math.round(t.z * 100) !== t.z * 100 : !Number.isInteger(glatt(t.z * 100))))) continue;
    const txt = (t) => zahlE(t.z, t.e);
    const richtig = teile.slice().sort((a, b) => a.x - b.x), naiv = teile.slice().sort((a, b) => a.z - b.z);
    const key = (l) => l.map(txt).join(' < ');
    if (key(richtig) === key(naiv)) continue;
    const andere = [[0, 2, 1], [1, 0, 2], [2, 1, 0], [1, 2, 0], [2, 0, 1]].map(p => p.map(k => richtig[k])).find(l => key(l) !== key(naiv) && key(l) !== key(richtig));
    const opt = mischen(rng, [key(richtig), key(naiv), key(andere)]);
    const tipp = { typ: 'einheit-ordnen', text: `Nicht nur auf die Zahl schauen. Rechne zuerst alle in ${o.basis === 'ct' ? 'ct' : o.basis} um. Dann vergleichen.` };
    return neu('einheit', ['ordnen', o.art, ...teile.map(t => `${t.x}${t.e === '€' ? 'eur' : t.e}`)], {
      thema: 'einheiten', typ: 'schritte', stufe: 3, form: 'ordnen', art: o.art, kategorie: 'thema',
      frage: `Ordne von klein nach groß: ${teile.map(txt).join('  ·  ')}`,
      bild: { form: 'treppe', art: o.art },
      schritte: [{ text: 'Welche Reihenfolge stimmt?', optionen: opt, richtig: opt.indexOf(key(richtig)), zwei_versuche: true,
        fehlerWahl: opt.map(x => (x === key(richtig) ? null : tipp)), teilschritt: 'einh.ordnen@1' }],
      hinweise: ['einheiten'],
      loesungsweg: [...teile.map(t => `${txt(t)} = ${zt(t.x)} ${o.basis}`), key(richtig)],
      erklaerung: `Alle in dieselbe Einheit umrechnen (hier ${o.basis}). Dann siehst du, was kleiner ist.`, teilschritt: 'einh.ordnen@1'
    });
  }
  return wahlAufgabe(rng);
}

export function einheit(stufe, rng, opts = {}) {
  const st = Math.max(1, Math.min(3, stufe || 1));
  if (st === 3 && rng() < 0.7) return rng() < 0.5 ? wahlAufgabe(rng) : ordnenAufgabe(rng);
  if (st >= 2 && !opts.ohneAlltag && rng() < 0.25) return { ...alltagAufgabe(2, rng), stufe: st };
  const a = umrechnenAufgabe(Math.min(st, 2), rng, opts);
  return st === 3 ? { ...a, stufe: 3 } : a;
}

// ---------- Baukasten „zeit“ ----------
// Treppe Tag ·24 h ·60 min ·60 s. Stufe 1: umrechnen (h → min, min → h und min, h und min → min, Tag → h, s ↔ min).
// Stufe 2: ½ h, ¼ h, ¾ h, 1 ½ h → min; „Stimmt das?“; „Welche Einheit passt?“. Stufe 3 (ab Freigabe zeitspanne): Zeitspanne, Endzeit.
const MIT100 = 'Bei der Zeit rechnest du mit 60, nicht mit 100. 1 h = 60 min.';
const uhr = (h, m) => `${h}:${String(m).padStart(2, '0')}`;
const hm = (min) => `${Math.floor(min / 60)} h${min % 60 ? ` ${min % 60} min` : ''}`;
const zeitBild = (von, nach) => ({ form: 'treppe', art: 'zeit', von, nach });
function zeitBasis(felder, param) {
  return neu('zeit', param, { thema: 'zeit', typ: 'schritte', kategorie: 'thema', hinweise: ['zeit'], ...felder });
}
function zeitUmrechnen(rng) {
  const form = wahl(rng, ['h2min', 'min2hmin', 'min2hmin', 'hmin2min', 'hmin2min', 'tag2h', 's2min', 'min2s']);
  if (form === 'h2min') {
    const a = zufall(rng, 2, 6);
    return zeitBasis({ stufe: 1, form, frage: 'Rechne in Minuten um.', bild: zeitBild('h', 'min'),
      schritte: [{ text: `${a} h =`, wert: a * 60, einheit: 'min', typische: [{ wert: a * 100, typ: 'zeit-mit-100', text: MIT100 }], teilschritt: 'zeit.einheit@1' }],
      loesungsweg: [`1 h = 60 min`, `${a} · 60 = ${a * 60} min`], erklaerung: 'Von h zu min: mal 60.', teilschritt: 'zeit.einheit@1' }, [form, a]);
  }
  if (form === 'min2hmin') {
    let m; do m = zufall(rng, 13, 47) * 5; while (m % 60 === 0);
    const h = Math.floor(m / 60), r = m % 60;
    return zeitBasis({ stufe: 1, form, frage: `Rechne ${m} min in Stunden und Minuten um.`, bild: zeitBild('min', 'h'),
      schritte: [
        { text: `${m} min =`, wert: h, einheit: 'h', typische: [{ wert: Math.floor(m / 100), typ: 'zeit-mit-100', text: MIT100 }], teilschritt: 'zeit.einheit@2' },
        { text: 'und', wert: r, einheit: 'min', typische: [{ wert: m % 100, typ: 'zeit-mit-100', text: MIT100 }, { wert: m, typ: 'spanne-minuten-ueber-60', text: '60 min sind 1 h. Wie viele Minuten bleiben übrig?' }], teilschritt: 'zeit.einheit@2' }
      ],
      loesungsweg: [`${h} h = ${h * 60} min`, `${m} − ${h * 60} = ${r} min`, `${m} min = ${h} h ${r} min`], erklaerung: 'Wie oft passen 60 min hinein? Das sind die Stunden. Der Rest sind die Minuten.', teilschritt: 'zeit.einheit@2' }, [form, m]);
  }
  if (form === 'hmin2min') {
    const h = zufall(rng, 1, 3), m = zufall(rng, 1, 11) * 5;
    return zeitBasis({ stufe: 1, form, frage: 'Rechne in Minuten um.', bild: zeitBild('h', 'min'),
      schritte: [{ text: `${h} h ${m} min =`, wert: h * 60 + m, einheit: 'min', typische: [{ wert: h * 100 + m, typ: 'zeit-mit-100', text: MIT100 }], teilschritt: 'zeit.einheit@2' }],
      loesungsweg: [`${h} h = ${h * 60} min`, `${h * 60} + ${m} = ${h * 60 + m} min`], erklaerung: 'Erst die Stunden in Minuten (mal 60). Dann die Minuten dazu.', teilschritt: 'zeit.einheit@2' }, [form, h, m]);
  }
  if (form === 'tag2h') {
    const a = zufall(rng, 2, 4);
    return zeitBasis({ stufe: 1, form, frage: 'Rechne in Stunden um.', bild: zeitBild('Tag', 'h'),
      schritte: [{ text: `${a} Tage =`, wert: a * 24, einheit: 'h', typische: [{ wert: a * 60, typ: 'zeit-mit-100', text: '1 Tag hat 24 h. Also mal 24.' }, { wert: a * 100, typ: 'zeit-mit-100', text: '1 Tag hat 24 h. Also mal 24.' }], teilschritt: 'zeit.einheit@1' }],
      loesungsweg: [`1 Tag = 24 h`, `${a} · 24 = ${a * 24} h`], erklaerung: 'Ein Tag hat 24 Stunden.', teilschritt: 'zeit.einheit@1' }, [form, a]);
  }
  const a = zufall(rng, 2, 6), runter = form === 'min2s';
  return zeitBasis({ stufe: 1, form, frage: runter ? 'Rechne in Sekunden um.' : 'Rechne in Minuten um.', bild: zeitBild(runter ? 'min' : 's', runter ? 's' : 'min'),
    schritte: [{ text: runter ? `${a} min =` : `${a * 60} s =`, wert: runter ? a * 60 : a, einheit: runter ? 's' : 'min',
      typische: [{ wert: runter ? a * 100 : glatt(a * 60 / 100), typ: 'zeit-mit-100', text: 'Bei der Zeit rechnest du mit 60, nicht mit 100. 1 min = 60 s.' }], teilschritt: 'zeit.einheit@1' }],
    loesungsweg: ['1 min = 60 s', runter ? `${a} · 60 = ${a * 60} s` : `${a * 60} : 60 = ${a} min`], erklaerung: runter ? 'Von min zu s: mal 60.' : 'Von s zu min: durch 60.', teilschritt: 'zeit.einheit@1' }, [form, a]);
}
const BRUCH_H = [['½ h', 30, 0.5], ['¼ h', 15, 0.25], ['¾ h', 45, 0.75], ['1 ½ h', 90, 1.5], ['2 ½ h', 150, 2.5], ['1 ¼ h', 75, 1.25]];
function zeitBruch(rng) {
  const nr = zufall(rng, 0, BRUCH_H.length - 1), [t, w, d] = BRUCH_H[nr];
  const typische = [{ wert: Math.round(d * 100), typ: 'zeit-mit-100', text: MIT100 }];
  if (d % 1) typische.push({ wert: Math.floor(d) * 60 + Math.round((d % 1) * 100), typ: 'zeit-dezimal', text: `${t} ist nicht ${Math.floor(d) ? Math.floor(d) + ' h ' : ''}${Math.round((d % 1) * 100)} min. ½ h = 30 min, ¼ h = 15 min.` });
  return zeitBasis({ stufe: 2, form: 'bruch', frage: 'Rechne in Minuten um.', bild: zeitBild('h', 'min'),
    schritte: [{ text: `${t} =`, wert: w, einheit: 'min', typische, teilschritt: 'zeit.einheit@3' }],
    loesungsweg: ['1 h = 60 min', '½ h = 30 min, ¼ h = 15 min, ¾ h = 45 min', `${t} = ${w} min`], erklaerung: '½ h ist die Hälfte von 60 min: 30 min. ¼ h ist ein Viertel: 15 min.', teilschritt: 'zeit.einheit@3' }, ['bruch', nr]);
}
// „Stimmt das?“: wahr oder mit typischem Fehler (mit 100 gerechnet, Komma als Minuten)
const STIMMT = [
  ['2 h = 120 min', true, null], ['100 min = 1 h 40 min', true, null], ['1,5 h = 90 min', true, null], ['3 h = 180 min', true, null], ['75 min = 1 h 15 min', true, null], ['2 Tage = 48 h', true, null],
  ['1,5 h = 1 h 50 min', false, 'zeit-dezimal', '1,5 h = 1 h 30 min'], ['2,5 h = 2 h 50 min', false, 'zeit-dezimal', '2,5 h = 2 h 30 min'],
  ['1 h 30 min = 130 min', false, 'zeit-mit-100', '1 h 30 min = 90 min'], ['2 h = 200 min', false, 'zeit-mit-100', '2 h = 120 min'], ['1 h 20 min = 120 min', false, 'zeit-mit-100', '1 h 20 min = 80 min'],
  ['150 min = 1 h 50 min', false, 'zeit-mit-100', '150 min = 2 h 30 min']
];
function zeitStimmt(rng) {
  const nr = zufall(rng, 0, STIMMT.length - 1), [satz, wahr, typ, richtigSatz] = STIMMT[nr];
  const opt = ['richtig', 'falsch'];
  const tipp = typ === 'zeit-dezimal' ? { typ, text: '1,5 h ist eineinhalb Stunden: 1 h 30 min. Das Komma heißt nicht Minuten.' } : typ ? { typ, text: MIT100 } : { typ: 'zeit-stimmt', text: 'Rechne nach: 1 h = 60 min.' };
  return zeitBasis({ stufe: 2, form: 'stimmt', frage: satz, bild: zeitBild('h', 'min'),
    schritte: [{ text: 'Stimmt das?', optionen: opt, richtig: wahr ? 0 : 1, fehlerWahl: opt.map((_, i) => (i === (wahr ? 0 : 1) ? null : tipp)), teilschritt: typ === 'zeit-dezimal' || /,/.test(satz) ? 'zeit.einheit@3' : 'zeit.einheit@2' }],
    loesungsweg: [wahr ? `${satz} → richtig` : `falsch: ${richtigSatz}`], erklaerung: 'Bei der Zeit: 1 h = 60 min, nicht 100 min.', teilschritt: /,/.test(satz) ? 'zeit.einheit@3' : 'zeit.einheit@2' }, ['stimmt', nr]);
}
const ZEIT_DINGE = [['Ein 100-m-Lauf dauert 15 ….', 's'], ['Zähne putzen dauert 3 ….', 'min'], ['Ein Schultag dauert 6 ….', 'h'], ['Die Herbstferien dauern 14 ….', 'Tage'],
  ['Eine Pause dauert 15 ….', 'min'], ['Ein Kinofilm dauert 2 ….', 'h'], ['Ein Wochenende dauert 2 ….', 'Tage'], ['Ein Handy entsperren dauert 1 ….', 's'],
  ['Nudeln kochen dauert 10 ….', 'min'], ['Eine Nacht schlafen dauert 9 ….', 'h']];
function zeitWahl(rng) {
  const nr = zufall(rng, 0, ZEIT_DINGE.length - 1), [satz, richtig] = ZEIT_DINGE[nr], opt = ['s', 'min', 'h', 'Tage'];
  const tipp = { typ: 'zeit-wahl', text: 'Stell es dir vor. 1 s: einmal klatschen. 1 min: ein Lied ist etwa 3 min. 1 h: eine Schulstunde und noch ein bisschen. 1 Tag: 24 h.' };
  return zeitBasis({ stufe: 2, form: 'wahl', frage: satz.replace('…', '___'),
    schritte: [{ text: 'Welche Einheit passt?', optionen: opt, richtig: opt.indexOf(richtig), zwei_versuche: true, fehlerWahl: opt.map(o => (o === richtig ? null : tipp)), teilschritt: 'zeit.wahl@1' }],
    loesungsweg: [satz.replace('…', richtig)], erklaerung: tipp.text, teilschritt: 'zeit.wahl@1' }, ['wahl', nr]);
}
// Zeitspanne: Bis zur vollen Stunde, volle Stunden, Rest, zusammen (wie Bogen W12 T4)
const SPANNE_TEXTE = [
  (a, b) => `Ein Film beginnt um ${a} und endet um ${b}.`, (a, b) => `Die Schule beginnt um ${a} und endet um ${b}.`,
  (a, b) => `Ein Zug fährt um ${a} ab und kommt um ${b} an.`, (a, b) => `Ein Ausflug mit dem Bus beginnt um ${a}. Um ${b} sind alle zurück.`
];
function zeitSpanne(rng) {
  for (let v = 0; v < 200; v++) {
    const h1 = zufall(rng, 7, 18), m1 = zufall(rng, 1, 11) * 5, voll = zufall(rng, 1, 3), m2 = zufall(rng, 1, 11) * 5, h2 = h1 + 1 + voll;
    if (h2 > 22) continue;
    const bis = 60 - m1, sum = bis + m2, ges = voll * 60 + sum, gH = Math.floor(ges / 60), gM = ges % 60;
    const ueber = sum >= 60;
    if (ueber && rng() < 0.6) continue;  // etwa jede 4. Aufgabe mit Übertrag (über 60 min)
    const A = uhr(h1, m1), B = uhr(h2, m2), t = rng() < 0.5 ? zufall(rng, 0, SPANNE_TEXTE.length - 1) : null;
    const dez = Math.round(((h2 + m2 / 100) - (h1 + m1 / 100)) * 100);  // Uhrzeiten wie Dezimalzahlen abgezogen
    const tUeber = { typ: 'spanne-minuten-ueber-60', text: `${sum} min sind mehr als 60 min. Mach daraus 1 h ${sum - 60} min.` };
    const tDez = { typ: 'spanne-end-minus-start', text: 'Uhrzeiten nicht wie Kommazahlen abziehen. Mach Sprünge am Zeitstrahl: bis zur vollen Stunde, volle Stunden, Rest.' };
    const minTyp = [...(ueber ? [{ wert: sum, ...tUeber }] : []), ...(m2 < m1 ? [{ wert: dez % 100, ...tDez }] : [])];
    const hTyp = ueber ? [{ wert: voll, ...tUeber }] : [];
    return zeitBasis({ stufe: 3, form: 'spanne', kategorie: t != null ? 'text' : 'thema',
      ...(t != null ? { geschichte: SPANNE_TEXTE[t](A, B) } : {}), frage: t != null ? 'Wie lange dauert es?' : `Von ${A} bis ${B}. Wie lange dauert es?`,
      bild: { form: 'zeitstrahl', marken: [A, uhr(h1 + 1, 0), uhr(h2, 0), B] },
      schritte: [
        { text: `Bis zur vollen Stunde (${A} → ${uhr(h1 + 1, 0)}) =`, wert: bis, einheit: 'min', typische: [{ wert: m1, typ: 'spanne-volle-stunde', text: `Von ${A} bis ${uhr(h1 + 1, 0)}: Wie viele Minuten fehlen bis 60?` }, { wert: 100 - m1, typ: 'spanne-volle-stunde', text: `Eine Stunde hat 60 min, nicht 100. Von ${A} bis ${uhr(h1 + 1, 0)}: 60 − ${m1}.` }], teilschritt: 'zeit.spanne@3' },
        { text: `Volle Stunden (${uhr(h1 + 1, 0)} → ${uhr(h2, 0)}) =`, wert: voll, einheit: 'h', typische: [{ wert: h2 - h1, typ: 'spanne-volle-stunde', text: `Zähl nur die vollen Stunden von ${uhr(h1 + 1, 0)} bis ${uhr(h2, 0)}.` }], teilschritt: 'zeit.spanne@3' },
        { text: `Rest (${uhr(h2, 0)} → ${B}) =`, wert: m2, einheit: 'min', teilschritt: 'zeit.spanne@3' },
        { text: 'Zusammen =', wert: gH, einheit: 'h', typische: hTyp, teilschritt: 'zeit.spanne@3' },
        { text: 'und', wert: gM, einheit: 'min', typische: minTyp, teilschritt: 'zeit.spanne@3' }
      ],
      loesungsweg: [`${A} → ${uhr(h1 + 1, 0)}: ${bis} min`, `${uhr(h1 + 1, 0)} → ${uhr(h2, 0)}: ${voll} h`, `${uhr(h2, 0)} → ${B}: ${m2} min`,
        `${bis} min + ${voll} h + ${m2} min = ${ueber ? `${voll} h ${sum} min = ` : ''}${gH} h ${gM} min`],
      erklaerung: 'Mach drei Sprünge am Zeitstrahl: bis zur vollen Stunde, die vollen Stunden, den Rest. Dann zusammenzählen. 60 min sind 1 h.', teilschritt: 'zeit.spanne@3' },
    ['spanne', h1, m1, h2, m2]);
  }
  return null;
}
const ENDE_TEXTE = [(a, d) => `Ein Film beginnt um ${a}. Er dauert ${d} min.`, (a, d) => `Der Bus fährt um ${a} ab. Die Fahrt dauert ${d} min.`, (a, d) => `Das Training beginnt um ${a}. Es dauert ${d} min.`];
function zeitEnde(rng) {
  for (let v = 0; v < 200; v++) {
    const h = zufall(rng, 7, 19), m = zufall(rng, 7, 11) * 5, d = zufall(rng, 4, 11) * 5, bis = 60 - m, rest = d - bis;
    if (rest <= 0 || rest >= 60) continue;
    const A = uhr(h, m), t = zufall(rng, 0, ENDE_TEXTE.length - 1);
    const tUeber = { typ: 'spanne-minuten-ueber-60', text: `${m} + ${d} = ${m + d} min. Das ist mehr als 60. Mach erst den Sprung zur vollen Stunde.` };
    return zeitBasis({ stufe: 3, form: 'ende', kategorie: 'text', geschichte: ENDE_TEXTE[t](A, d), frage: 'Wann ist es zu Ende?',
      bild: { form: 'zeitstrahl', marken: [A, uhr(h + 1, 0), '?'] },
      schritte: [
        { text: `Bis zur vollen Stunde (${A} → ${uhr(h + 1, 0)}) =`, wert: bis, einheit: 'min', typische: [{ wert: m, typ: 'spanne-volle-stunde', text: `Von ${A} bis ${uhr(h + 1, 0)}: Wie viele Minuten fehlen bis 60?` }, { wert: 100 - m, typ: 'spanne-volle-stunde', text: `Eine Stunde hat 60 min, nicht 100. 60 − ${m}.` }], teilschritt: 'zeit.ende@2' },
        { text: `Rest dazu: ${d} min − ${bis} min =`, wert: rest, einheit: 'min', teilschritt: 'zeit.ende@2' },
        { text: 'Ende: Stunde =', wert: h + 1, einheit: '', typische: [{ wert: h, ...tUeber }], teilschritt: 'zeit.ende@2' },
        { text: 'Ende: Minuten =', wert: rest, einheit: '', typische: [{ wert: m + d, ...tUeber }], teilschritt: 'zeit.ende@2' }
      ],
      loesungsweg: [`${A} → ${uhr(h + 1, 0)}: ${bis} min`, `${d} − ${bis} = ${rest} min bleiben`, `${uhr(h + 1, 0)} + ${rest} min = ${uhr(h + 1, rest)}`],
      erklaerung: 'Erst bis zur vollen Stunde springen. Dann den Rest dazu.', teilschritt: 'zeit.ende@2' }, ['ende', h, m, d]);
  }
  return null;
}
export function zeit(stufe, rng, opts = {}) {
  const st = Math.max(1, Math.min(3, stufe || 1));
  if (st === 3) return rng() < 1 / 3 ? zeitEnde(rng) : zeitSpanne(rng);
  if (st === 2) { const r = rng(); const a = r < 0.4 ? zeitBruch(rng) : r < 0.7 ? zeitStimmt(rng) : r < 0.85 ? zeitWahl(rng) : zeitUmrechnen(rng); return { ...a, stufe: 2 }; }
  return zeitUmrechnen(rng);
}
export const __zeit = { hm };
