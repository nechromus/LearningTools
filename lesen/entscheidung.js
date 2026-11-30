// Archiv der Welten: Geschichten mit Entscheidung (Auftrag 77, 77a, 77b). Ohne DOM, testbar mit node.
//
// Inhalt (Format 60, erweitert):
// - texte/<id>.json optional `entscheidung { schluessel, frage, nachfrage, wartet?, optionen [{ wahl, text, satz,
//   gruende { richtig, falsch [{t, hinweis}] }, beleg, belegSatz, belegHinweis }] }` an der Entscheidungs-Folge,
//   optional `weg { schluessel, wahl }` (Folge nur für diesen Weg).
// - `absaetze` (und `saetze` an derselben Stelle), `bisher`, `bild.alt`, `bild.quelle`, `teaser` dürfen Varianten
//   `{ wenn: { <schluessel>: wahl | [wahlen] }, text }` haben; Fragen dürfen `wenn` haben.
// - Absatz-Nummern (`beleg` der Fragen und Möglichkeiten) zählen im ganzen Text, mit allen Varianten. Die App rechnet sie
//   auf die sichtbaren Absätze um.
// Die App filtert den Inhalt mit den gespeicherten Wahlen, bevor sie irgendetwas anderes rechnet (77a, Kern).

export const FORMAT = 'lese-entscheidungen-1';
export const VERLAUF_MAX = 500;
export const TYP = 'E1';

export const absText = (a) => typeof a === 'string' ? a : (a && typeof a.text === 'string' ? a.text : '');
const istVariante = (a) => !!(a && typeof a === 'object' && !Array.isArray(a) && a.wenn);

// Passt eine Bedingung zu den Wahlen? Fehlt eine Wahl, passt sie nicht.
export function passt(wenn, w) {
  if (!wenn || typeof wenn !== 'object') return true;
  return Object.entries(wenn).every(([k, soll]) => w && w[k] != null && (Array.isArray(soll) ? soll.includes(w[k]) : soll === w[k]));
}
// Text mit Varianten: Zeichenkette bleibt; Liste aus Zeichenketten und { wenn, text } → passende Teile, mit Leerzeichen
export function variante(v, w) {
  if (!Array.isArray(v)) return istVariante(v) ? (passt(v.wenn, w) ? v.text : null) : v;
  const teile = v.filter(x => !istVariante(x) || passt(x.wenn, w)).map(absText).filter(Boolean);
  return teile.length ? teile.join(' ') : null;
}

// ---------- Serien und Reihenfolge ----------
// Serie einer Geschichte (storylines[].serie, sonst die Geschichte selbst) und Platz der Staffel in der Serie
export function serienOrdnung(inh) {
  const alle = inh.storyListe || inh.stories || [];
  const def = new Set((inh.serien || []).map(x => x.id));
  const je = new Map();
  for (const s of alle) {
    const sid = s.serie && def.has(s.serie) ? s.serie : s.id;
    if (!je.has(sid)) je.set(sid, []);
    je.get(sid).push(s);
  }
  const m = new Map();
  for (const [sid, l] of je) l.slice().sort((a, b) => (a.staffel || 1) - (b.staffel || 1)).forEach((s, i) => m.set(s.id, { serie: sid, platz: i }));
  return m;
}
export const serieVonStory = (inh, story, ord = serienOrdnung(inh)) => (ord.get(story) || { serie: story }).serie;
// Vergleich zweier Texte derselben Serie: Staffel, Folge, Teil
export function vor(ord, a, b) {
  const pa = (ord.get(a.story) || { platz: 0 }).platz, pb = (ord.get(b.story) || { platz: 0 }).platz;
  return pa - pb || a.beat - b.beat || (a.teil || 0) - (b.teil || 0);
}
const hatWahlen = (t) => !!(t.weg || t.entscheidung || (t.absaetze || []).some(istVariante) || Array.isArray(t.bisher) || Array.isArray(t.teaser)
  || (t.bild && (Array.isArray(t.bild.alt) || Array.isArray(t.bild.quelle))));
export const mitEntscheidungen = (inh) => Object.values(inh.texte).some(hatWahlen) || Object.values(inh.fragen).some(q => q.wenn);
// Serien, in denen es Entscheidungen gibt (für diese lädt die App die Datei)
export function serienMitEntscheidung(inh) {
  const ord = serienOrdnung(inh), s = new Set();
  for (const t of Object.values(inh.texte)) if (t.entscheidung) s.add(serieVonStory(inh, t.story, ord));
  return [...s].sort();
}

// ---------- Ein Text mit Wahlen ----------
// Gibt den Text mit den passenden Absätzen (und saetze an derselben Stelle) zurück und map: Absatz im ganzen Text → sichtbarer Absatz.
export function textMitWahlen(t, w) {
  const map = {}, absaetze = [], saetze = [];
  (t.absaetze || []).forEach((a, i) => {
    if (istVariante(a) && !passt(a.wenn, w)) return;
    map[i] = absaetze.length; absaetze.push(absText(a)); saetze.push((t.saetze || [])[i]);
  });
  const neu = { ...t, absaetze, saetze };
  if (t.bisher !== undefined) neu.bisher = variante(t.bisher, w);
  if (t.teaser !== undefined) neu.teaser = variante(t.teaser, w);
  if (t.bild && typeof t.bild === 'object') neu.bild = { ...t.bild, ...(t.bild.alt !== undefined ? { alt: variante(t.bild.alt, w) } : {}), ...(t.bild.quelle !== undefined ? { quelle: variante(t.bild.quelle, w) } : {}) };
  if (t.entscheidung) neu.entscheidung = { ...t.entscheidung, optionen: (t.entscheidung.optionen || []).map(o => ({ ...o, beleg: map[o.beleg] ?? null, belegGanz: o.beleg })) };
  neu.absatzMap = map;
  return neu;
}
// Frage passend zum gefilterten Text (Beleg umgerechnet); null, wenn ihr Beleg-Absatz nicht zu sehen ist
export function frageMitWahlen(q, tNeu) {
  const b = (q.beleg || [])[0];
  if (tNeu.absatzMap[b] === undefined) return null;
  return { ...q, beleg: [tNeu.absatzMap[b], ...(q.beleg || []).slice(1).map(x => tNeu.absatzMap[x]).filter(x => x !== undefined)], belegGanz: q.beleg };
}

// ---------- Inhalt mit Wahlen (vor allem anderen) ----------
// wahlen = { <serie>: { <schluessel>: wahl } }. Gibt den Inhalt zurück, in dem es nur noch den gewählten Weg gibt:
// - Weg-Folgen einer anderen (oder fehlenden) Wahl fehlen,
// - nach der ersten noch offenen Entscheidung einer Serie fehlen alle späteren Folgen der Serie (offen[serie]),
// - Absätze und Fragen mit nicht passendem wenn fehlen.
// Zusätzlich: offen { serie: { schluessel, text, story } }, fehler (Fragen, deren Beleg nicht zu sehen ist).
export function mitWahlen(inh, wahlen = {}) {
  if (!mitEntscheidungen(inh)) return { ...inh, offen: {}, wahlFehler: [] };
  const ord = serienOrdnung(inh);
  const wv = (sid) => wahlen[sid] || {};
  const sichtbar = Object.values(inh.texte).filter(t => !t.weg || wv(serieVonStory(inh, t.story, ord))[t.weg.schluessel] === t.weg.wahl);
  // erste offene Entscheidung je Serie
  const offen = {};
  for (const t of sichtbar.filter(x => x.entscheidung).sort((a, b) => vor(ord, a, b))) {
    const sid = serieVonStory(inh, t.story, ord);
    if (offen[sid] || wv(sid)[t.entscheidung.schluessel] != null) continue;
    offen[sid] = { schluessel: t.entscheidung.schluessel, text: t.id, story: t.story };
  }
  const texte = {}, fragen = {}, wahlFehler = [];
  for (const t of sichtbar) {
    const sid = serieVonStory(inh, t.story, ord);
    if (offen[sid] && vor(ord, t, inh.texte[offen[sid].text]) > 0) continue;
    texte[t.id] = textMitWahlen(t, wv(sid));
  }
  for (const q of Object.values(inh.fragen)) {
    const t = texte[q.text];
    if (!t || !passt(q.wenn, wv(serieVonStory(inh, t.story, ord)))) continue;
    const q2 = frageMitWahlen(q, t);
    if (q2) fragen[q.id] = q2; else wahlFehler.push({ id: q.id, grund: 'beleg-absatz' });
  }
  const mitText = new Set(Object.values(texte).map(t => t.story));
  return { ...inh, stories: inh.stories.filter(s => mitText.has(s.id)), texte, fragen, offen, wahlFehler };
}

// ---------- Offene Entscheidungen ----------
// Entscheidungen, die jetzt dran sind: die Entscheidungs-Folge hat eine fertige Karte (fs.gelesen).
// art: voll (Entscheidungskarte mit Grund und Lohn) | nachfrage (spätere Folgen der Serie sind schon gelesen:
// die Wahl war schon einmal da, ist aber verloren oder von den Eltern zurückgesetzt; nur wählen und bestätigen).
export function wartende(inhBasis, inhW, fs) {
  const ord = serienOrdnung(inhBasis), out = [];
  for (const [sid, o] of Object.entries(inhW.offen || {})) {
    const t = inhBasis.texte[o.text];
    if (!t || !fs.gelesen[o.text]) continue;
    const spaeter = Object.values(inhBasis.texte).some(x => fs.gelesen[x.id] && serieVonStory(inhBasis, x.story, ord) === sid && vor(ord, x, t) > 0);
    out.push({ serie: sid, schluessel: o.schluessel, text: o.text, story: o.story, art: spaeter ? 'nachfrage' : 'voll' });
  }
  return out;
}
export const wartetText = (e) => (e && e.wartet) || 'Die Geschichte wartet auf deine Entscheidung.';

// ---------- Der andere Weg (77b) ----------
// Je Entscheidung mit Weg-Folgen und je nicht gewählter Möglichkeit ein Eintrag. Weg-Folgen ohne Kette und Lücke:
// sie bekommen anders { serie, schluessel, wahl }. wenn derselben Entscheidung gilt dort mit der anderen Wahl, alle anderen
// mit der echten Wahl. Spätere Folgen außerhalb des Wegs gehören nicht dazu.
export function andereWege(inhBasis, wahlen, story) {
  const ord = serienOrdnung(inhBasis), sid = serieVonStory(inhBasis, story, ord), w = wahlen[sid] || {};
  const out = [];
  const eTexte = Object.values(inhBasis.texte).filter(t => t.story === story && t.entscheidung).sort((a, b) => vor(ord, a, b));
  for (const et of eTexte) {
    const e = et.entscheidung, echt = w[e.schluessel];
    if (echt == null) continue;
    for (const o of e.optionen || []) {
      if (o.wahl === echt) continue;
      const texte = Object.values(inhBasis.texte).filter(t => t.weg && t.weg.schluessel === e.schluessel && t.weg.wahl === o.wahl && serieVonStory(inhBasis, t.story, ord) === sid)
        .sort((a, b) => vor(ord, a, b)).map(t => t.id);
      if (texte.length) out.push({ serie: sid, schluessel: e.schluessel, wahl: o.wahl, satz: o.satz || o.text, knopf: o.text, text: et.id, texte });
    }
  }
  return out;
}
// Texte und Fragen aller anderen Wege, zum Einmischen in den Inhalt (getrennt erkennbar an anders)
export function andereWegeInhalt(inhBasis, wahlen) {
  const ord = serienOrdnung(inhBasis), texte = {}, fragen = {};
  for (const t of Object.values(inhBasis.texte)) {
    if (!t.weg) continue;
    const sid = serieVonStory(inhBasis, t.story, ord), w = wahlen[sid] || {};
    if (w[t.weg.schluessel] == null || w[t.weg.schluessel] === t.weg.wahl) continue;
    const w2 = { ...w, [t.weg.schluessel]: t.weg.wahl };
    // Wahlen nach der Entscheidung, die es auf diesem Weg (noch) nicht gibt, bleiben die echten
    const neu = textMitWahlen(t, w2);
    neu.anders = { serie: sid, schluessel: t.weg.schluessel, wahl: t.weg.wahl };
    texte[t.id] = neu;
    for (const q of Object.values(inhBasis.fragen)) {
      if (q.text !== t.id || !passt(q.wenn, w2)) continue;
      const q2 = frageMitWahlen(q, neu);
      if (q2) { q2.anders = true; fragen[q.id] = q2; }
    }
  }
  return { texte, fragen };
}

// ---------- Lohn der Entscheidungskarte ----------
// Grund und Absatz im 1. Versuch: voll. Grund im 2. Versuch oder Absatz mit Hinweis: halber Lohn (hinweis).
// Grund nicht gefunden: 0 (aufloesung), die Karte wird aber nicht zurückgelegt.
export function e1Ergebnis({ grundVersuche, grundRichtig, belegHinweis }) {
  if (!grundRichtig) return 'aufloesung';
  return grundVersuche === 1 && !belegHinweis ? 'voll' : 'hinweis';
}

// ---------- Datei daten/<name>/lesen/entscheidungen/<serie>.json ----------
export const pfad = (ordner, serie) => `daten/${ordner}/lesen/entscheidungen/${serie}.json`;
export function dateiVon(x, serie) {
  const d = x && typeof x === 'object' ? x : {};
  return { format: FORMAT, serie: d.serie || serie, geaendert: d.geaendert || null, entscheidungen: d.entscheidungen && typeof d.entscheidungen === 'object' ? d.entscheidungen : {}, verlauf: Array.isArray(d.verlauf) ? d.verlauf : [] };
}
// Eine Wahl eintragen. Eine gespeicherte Wahl wird nie überschrieben: dann { datei, konflikt: gespeicherte Wahl } bzw. gleich: unveraendert.
export function eintragen(datei, schluessel, eintrag, von) {
  const d = dateiVon(datei);
  const alt = d.entscheidungen[schluessel];
  if (alt) return { datei: d, ...(alt.wahl !== eintrag.wahl ? { konflikt: alt } : { unveraendert: true }) };
  const t = eintrag.t || new Date().toISOString();
  return { datei: { ...d, geaendert: t, entscheidungen: { ...d.entscheidungen, [schluessel]: { ...eintrag, t } },
    verlauf: [...d.verlauf, { t, aktion: 'gewaehlt', schluessel, wahl: eintrag.wahl, von }].slice(-VERLAUF_MAX) } };
}
// Zurücksetzen (nur Eltern-App)
export function zuruecksetzen(datei, schluessel, von, t = new Date().toISOString()) {
  const d = dateiVon(datei);
  const alt = d.entscheidungen[schluessel];
  if (!alt) return d;
  const e = { ...d.entscheidungen }; delete e[schluessel];
  return { ...d, geaendert: t, entscheidungen: e, verlauf: [...d.verlauf, { t, aktion: 'zurueckgesetzt', schluessel, wahl: alt.wahl, von }].slice(-VERLAUF_MAX) };
}
// Wahlen einer Serie: gespeicherte (Server) und noch nicht hochgeladene; der Server gilt
export function wahlenVon(datei, offen = {}) {
  const w = {};
  for (const [k, e] of Object.entries(offen || {})) if (e && e.wahl != null) w[k] = e.wahl;
  for (const [k, e] of Object.entries((datei && datei.entscheidungen) || {})) if (e && e.wahl != null) w[k] = e.wahl;
  return w;
}
