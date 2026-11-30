// Prüfung der Geschichten mit Entscheidung (Auftrag 77, 77b) für die Lese-Werkstatt.
// Aufruf beim Export: entscheidungenPruefen(roh) mit roh = { index, storylines, texte: {id: text}, fragen: {id: frage} }
// (wie im Ordner daten/<name>/lesen/inhalt/). Gibt { ok, fehler [{id, grund, ...}], kombinationen } zurück.
// Geprüft wird jede Kombination von Wahlen einer Serie (bis MAX_KOMBI, sonst eine Warnung).
import { inhaltPruefen } from '../lesen/karte-logik.js';
import { serienOrdnung, serieVonStory, vor, mitWahlen, andereWegeInhalt, textMitWahlen } from '../lesen/entscheidung.js';

export const MAX_KOMBI = 20000;

export function entscheidungenPruefen(roh) {
  const inh = inhaltPruefen(roh);
  const fehler = inh.fehler.map(f => ({ ...f, art: 'inhalt' }));
  const ord = serienOrdnung(inh);
  const sid = (t) => serieVonStory(inh, t.story, ord);
  const add = (id, grund, mehr = {}) => fehler.push({ id, grund, ...mehr });
  // 1. Entscheidungen je Serie
  const je = {};   // serie → { schluessel → { text, wahlen } }
  for (const t of Object.values(inh.texte).filter(x => x.entscheidung).sort((a, b) => vor(ord, a, b))) {
    const e = t.entscheidung, s = sid(t);
    je[s] = je[s] || {};
    if (!e.schluessel || !/^[a-z0-9_]+$/.test(e.schluessel)) { add(t.id, 'schluessel'); continue; }
    if (je[s][e.schluessel]) { add(t.id, 'schluessel-doppelt', { schluessel: e.schluessel }); continue; }
    if (!e.frage) add(t.id, 'frage');
    if (!e.nachfrage) add(t.id, 'nachfrage');
    const opt = Array.isArray(e.optionen) ? e.optionen : [];
    if (opt.length < 2 || opt.length > 3) add(t.id, 'optionen-anzahl');
    const wahlen = [];
    for (const o of opt) {
      const id = `${t.id}:${o.wahl}`;
      if (!o.wahl || wahlen.includes(o.wahl)) { add(id, 'wahl'); continue; }
      wahlen.push(o.wahl);
      for (const k of ['text', 'satz', 'belegHinweis']) if (!o[k]) add(id, k);
      const g = o.gruende || {};
      if (!g.richtig) add(id, 'grund-richtig');
      if (!Array.isArray(g.falsch) || g.falsch.length !== 2 || g.falsch.some(x => !x || !x.t || !x.hinweis)) add(id, 'gruende-falsch');
      if (!(o.beleg >= 0 && o.beleg < t.absaetze.length)) add(id, 'beleg');
      else if (!Array.isArray(o.belegSatz) || !o.belegSatz.length || o.belegSatz.some(x => !(x >= 0 && x < t.saetze[o.beleg].length))) add(id, 'belegSatz');
    }
    je[s][e.schluessel] = { text: t, wahlen };
  }
  // 2. Jeder weg- und wenn-Schlüssel hat eine frühere Entscheidungs-Folge derselben Serie, die Wahl gibt es dort
  const pruefeWenn = (id, t, wenn, gleichErlaubt = false) => {
    for (const [k, soll] of Object.entries(wenn || {})) {
      const e = (je[sid(t)] || {})[k];
      if (!e) { add(id, 'schluessel-unbekannt', { schluessel: k }); continue; }
      const d = vor(ord, e.text, t);
      if (d > 0 || (d === 0 && !gleichErlaubt)) add(id, 'schluessel-spaeter', { schluessel: k });
      for (const w of Array.isArray(soll) ? soll : [soll]) if (!e.wahlen.includes(w)) add(id, 'wahl-unbekannt', { schluessel: k, wahl: w });
    }
  };
  for (const t of Object.values(inh.texte)) {
    if (t.weg) pruefeWenn(t.id, t, { [t.weg.schluessel]: t.weg.wahl });
    t.absaetze.forEach((a, i) => { if (a && a.wenn) pruefeWenn(`${t.id}#${i + 1}`, t, a.wenn); });
    for (const feld of ['bisher', 'teaser']) if (Array.isArray(t[feld])) t[feld].forEach(x => x && x.wenn && pruefeWenn(`${t.id}:${feld}`, t, x.wenn));
    if (t.bild) for (const feld of ['alt', 'quelle']) if (Array.isArray(t.bild[feld])) t.bild[feld].forEach(x => x && x.wenn && pruefeWenn(`${t.id}:bild.${feld}`, t, x.wenn));
    if (t.entscheidung && t.weg && t.weg.schluessel === t.entscheidung.schluessel) add(t.id, 'weg-eigene-entscheidung');
  }
  for (const q of Object.values(inh.fragen)) if (q.wenn) pruefeWenn(q.id, inh.texte[q.text], q.wenn);
  // 3. Jede Kombination: je Beat genau eine sichtbare Folge, kein Beleg auf einem fehlenden Absatz, jeder Text hat Fragen
  let kombinationen = 0;
  for (const [s, ent] of Object.entries(je)) {
    const keys = Object.keys(ent);
    let kombis = [{}];
    for (const k of keys) { kombis = kombis.flatMap(w => ent[k].wahlen.map(x => ({ ...w, [k]: x }))); if (kombis.length > MAX_KOMBI) break; }
    if (kombis.length > MAX_KOMBI) { add(s, 'zu-viele-kombinationen', { anzahl: kombis.length }); kombis = kombis.slice(0, MAX_KOMBI); }
    // Auch jeder Zwischenstand (Wahlen nur bis zur n-ten Entscheidung) muss gehen
    const reihe = keys.slice().sort((a, b) => vor(ord, ent[a].text, ent[b].text));
    const staende = [];
    for (let n = 0; n < reihe.length; n++) for (const w of kombis) { const x = {}; reihe.slice(0, n).forEach(k => { x[k] = w[k]; }); staende.push(x); }
    const gesehen = new Set();
    for (const w of [...kombis, ...staende]) {
      const sig = JSON.stringify(w); if (gesehen.has(sig)) continue; gesehen.add(sig);
      kombinationen++;
      const iw = mitWahlen(inh, { [s]: w });
      const voll = Object.keys(w).length === keys.length;
      for (const f of iw.wahlFehler) add(f.id, 'beleg-absatz-fehlt', { wahlen: w });
      const stories = [...ord.entries()].filter(([, o]) => o.serie === s).map(([id]) => id);
      for (const st of stories) {
        const beats = new Map();
        for (const t of Object.values(iw.texte).filter(x => x.story === st)) {
          const key = `${t.beat}.${t.teil || 0}`;
          if (beats.has(key)) add(t.id, 'beat-doppelt', { wahlen: w, auch: beats.get(key) }); else beats.set(key, t.id);
          if (!Object.values(iw.fragen).some(q => q.text === t.id)) add(t.id, 'keine-frage', { wahlen: w });
          if (t.entscheidung) for (const o of t.entscheidung.optionen) if (o.beleg == null) add(`${t.id}:${o.wahl}`, 'beleg-absatz-fehlt', { wahlen: w });
        }
        if (voll) {
          // alle Beats, die es im ganzen Inhalt gibt, sind mit vollen Wahlen da (keine Lücke)
          const alle = new Set(Object.values(inh.texte).filter(x => x.story === st).map(x => `${x.beat}.${x.teil || 0}`));
          for (const b of alle) if (!beats.has(b)) add(`${st}#${b}`, 'beat-fehlt', { wahlen: w });
        }
      }
      // Der andere Weg: Weg-Folgen der anderen Wahlen gehen mit dieser Kombination
      if (voll) {
        const aw = andereWegeInhalt(inh, { [s]: w });
        for (const t of Object.values(aw.texte)) {
          if (!Object.values(aw.fragen).some(q => q.text === t.id)) add(t.id, 'anderer-weg-ohne-frage', { wahlen: w });
          const voller = textMitWahlen(inh.texte[t.id], { ...w, [t.weg.schluessel]: t.weg.wahl });
          for (const q of Object.values(inh.fragen).filter(q => q.text === t.id)) if (voller.absatzMap[(q.beleg || [])[0]] === undefined) add(q.id, 'beleg-absatz-fehlt', { wahlen: { ...w, [t.weg.schluessel]: t.weg.wahl } });
        }
      }
    }
  }
  // gleiche Fehler nur einmal
  const eins = new Map();
  for (const f of fehler) { const k = `${f.id}|${f.grund}`; if (!eins.has(k)) eins.set(k, f); }
  return { ok: eins.size === 0, fehler: [...eins.values()], kombinationen };
}
