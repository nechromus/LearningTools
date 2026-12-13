// Archiv der Welten: Lese-App (Auftrag 57–59). Schritt 2: Gerüst, Einrichtung, Abschicken. Schritt 3: Lesekarten.
// Gleiches Gefühl wie der Schrein der Zahlen, aber nur Bildschirmzeit (keine Spiele, keine Spielzeit, keine Splitter).
// Eigener Speicher (auf dem iPhone hat jede Home-Bildschirm-App ihren eigenen), eigene Geräte-Id, eigenes Protokoll unter
// daten/<name>/lesen/<geraet>/<tag>.json. Bildschirmzeit über das gemeinsame Kassenbuch (js/kasse.js), Quelle lesen-<geraet>.
// Der Zugangsschlüssel bleibt auf dem Gerät und steht nie im Protokoll.
import * as U from '../js/sync.js';
import * as M from '../js/messung.js';
import * as K from '../js/kasse.js';
import * as BS from '../js/bildschirm.js';
import { kasseAblauf } from '../js/kasse-ablauf.js';
import { bildschirmBild } from '../js/bildschirm-bild.js';
import { einrichtungLesen, kameraScan, imHandyBrowser, ERST_HOME } from '../js/einrichtung.js';
import { esc, sechseck } from '../js/render.js';
import * as LL from './lesen-logik.js';
import * as KL from './karte-logik.js';
import * as EN from './entscheidung.js';
import { allesNeuLaden } from '../js/neuladen.js';
import * as FB from '../js/feedback.js';

export const LESE_VERSION = '0.20.1';
// Messpunkte Ladezeit (21.11.): Start, Hochladen, Inhalt, Abschicken. Testgeräte laden keine Messung hoch.
M.init({ app: 'lesen', version: LESE_VERSION });
const KEY = 'archiv-v1', LOG_KEY = 'archiv-v1-log';
const $app = document.getElementById('app');
const tagKey = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const neueId = () => Math.random().toString(36).slice(2, 10);
const ordnerVon = (name) => (name || '').toLowerCase().replace(/ä/g, 'ae').replace(/ö/g, 'oe').replace(/ü/g, 'ue').replace(/ß/g, 'ss').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');

// ---------- Zustand ----------
function laden() {
  let s = {};
  try { s = JSON.parse(localStorage.getItem(KEY) || '{}') || {}; } catch (e) { s = {}; }
  let log = [];
  try { log = JSON.parse(localStorage.getItem(LOG_KEY) || '[]'); } catch (e) { log = []; }
  return {
    name: s.name || '', geraetId: s.geraetId || neueId(), upload: { tage: {}, ...(s.upload || {}) },
    einst: s.einst || null, kasse: s.kasse || null, tag: s.tag || null, pin: s.pin || null, lese: s.lese || null, einrichtungGemeldet: s.einrichtungGemeldet || null, feedbackOffen: Array.isArray(s.feedbackOffen) ? s.feedbackOffen : null, feedbackNeu: s.feedbackNeu || [], entscheid: s.entscheid || {}, entscheidTest: s.entscheidTest || {}, laufend: s.laufend || null, inhaltGemeldet: s.inhaltGemeldet || null, log: Array.isArray(log) ? log : []
  };
}
const S = laden();
function sichern() {
  const { log, ...rest } = S;
  try { localStorage.setItem(KEY, JSON.stringify(rest)); } catch (e) { /* voll: unten kürzen */ }
  try { localStorage.setItem(LOG_KEY, JSON.stringify(log)); } catch (e) { logKuerzen(true); }
}
function protokoll(typ, daten = {}) {
  S.log.push({ ...daten, t: new Date().toISOString(), typ });
  sichern();
}
// Von Anfang an kürzen (Lehre aus der Mathe-App): übertragene Tage nur 7 Tage behalten, bei vollem Speicher die ältesten
function logKuerzen(voll = false) {
  const grenze = tagKey(new Date(Date.now() - 7 * 86400000));
  const heute = tagKey();
  S.log = S.log.filter(e => { const k = tagKey(new Date(e.t)); return k >= grenze || !(S.upload.tage[k] >= 0); });
  if (voll) { const tage = [...new Set(S.log.map(e => tagKey(new Date(e.t))))].sort(); while (tage.length > 2 && JSON.stringify(S.log).length > 1500000) { const alt = tage.shift(); if (alt === heute) break; S.log = S.log.filter(e => tagKey(new Date(e.t)) !== alt); } }
  try { localStorage.setItem(LOG_KEY, JSON.stringify(S.log)); } catch (e) { /* nichts zu machen */ }
}

// Testgerät (wie in der Mathe-App): es wird nichts geschrieben, nur Einstellungen gelesen. „Testen als“ wählt ein Kind
// aus dem Daten-Repo. Lesen gilt auf dem Testgerät immer als freigeschaltet; Bildschirmzeit bleibt nur auf dem Gerät.
const test = () => !!S.upload.testgeraet;
const testAls = () => (test() && S.upload.testAls) || null;
const gross = (o) => o ? o.charAt(0).toUpperCase() + o.slice(1) : '';
const ordner = () => testAls() || ordnerVon(S.name);
M.hochladenMit(() => !test() && bereit() && S.geraetId ? { U, cfg: S.upload, ordner: ordner(), geraet: S.geraetId } : null);
const W = () => (S.einst && S.einst.werte) || {};
const R = () => { const r = LL.leseRegeln(W().lesen); return test() ? { ...r, an: true } : r; };
const bereit = () => !!(S.upload.repo && S.upload.token && (S.name || testAls()));
const offen = () => bereit() && R().an && (W().kasse === true || test());
function heute() { S.tag = LL.tagVon(S.tag, tagKey()); return S.tag; }
function kasse() {
  if (!offen()) return null;
  const quelle = test() ? `test-${S.geraetId}` : K.quelleId('lesen', S.geraetId);
  if (!S.kasse || S.kasse.quelle !== quelle) {
    S.kasse = K.kasseNeu('lesen', S.geraetId, null);
    S.kasse.quelle = quelle;
    if (!test()) protokoll('kasse_start', { quelle, uebertrag: 0 });
  }
  return S.kasse;
}
const ablauf = kasseAblauf({
  app: 'lesen', kasse, cfg: () => S.upload, ordner, geraet: () => S.geraetId,
  heute: () => { const t = heute(); return { tag: t.tag, sek: t.sek }; }, protokoll, sichern
});

// ---------- Übertragung ----------
let syncLaeuft = false;
async function einstellungenHolen() {
  if (!bereit()) return false;
  const e = await U.dateiLesen(S.upload, `daten/${ordner()}/einstellungen.json`);
  const neu = !!e && (!S.einst || e.version !== S.einst.version);
  if (e) S.einst = { version: e.version, werte: { lesen: e.werte.lesen || null, kasse: e.werte.kasse === true, bildschirm: e.werte.bildschirm || null, feedback: e.werte.feedback === true } };
  if (neu) protokoll('einstellungen', { version: e.version });
  sichern();
  return neu;
}
let netzVersuche = 0;
async function syncen(erzwingen = false) {
  if (!bereit() || syncLaeuft) return;
  M.lauf('hochladen');
  try { return await syncenInnen(erzwingen); } finally { M.sichtbar(); }
}
async function syncenInnen(erzwingen) {
  syncLaeuft = true;
  try {
    const neu = await einstellungenHolen();
    if (offen()) await inhaltLaden();
    if (offen()) await entscheidungenSync(erzwingen || neu).catch(() => {});
    if (test()) return; // Testgerät: nur die Einstellungen lesen (das Test-Konto bleibt getrennt vom echten)
    if (kasse()) await ablauf.sync(erzwingen || neu);
    // Protokoll je Tag, beim Hochladen mit dem Server zusammenführen (nie mit weniger überschreiben). Einträge aus Testphasen nie.
    const tage = U.nachTagen(U.ohneTestphasen(S.log), d => tagKey(d));
    for (const tag of Object.keys(tage).sort().filter(k => tage[k].length > (S.upload.tage[k] || 0)).slice(-14)) {
      const pfad = `daten/${ordner()}/lesen/${S.geraetId}/${tag}.json`;
      const server = await U.dateiLesen(S.upload, pfad);
      const eintraege = U.eintraegeZusammen(server && server.eintraege, tage[tag]);
      await U.dateiSchreiben(S.upload, pfad, JSON.stringify({ app: 'archiv', fach: 'lesen', version: LESE_VERSION, nutzer: S.name, geraetId: S.geraetId, tag, hochgeladen: new Date().toISOString(), eintraege }), `Lese-Daten ${tag}`);
      S.upload.tage[tag] = tage[tag].length;
    }
    S.upload.fehler = null;
    netzVersuche = 0;
    logKuerzen();
    feedbackRueckmeldungHolen().catch(() => {});
  } catch (e) {
    // 6.12.: Keine Verbindung (z. B. gleich nach dem Öffnen, Netz noch nicht da): bald noch einmal versuchen,
    // der Hinweis „Übertragung klappt gerade nicht“ erst, wenn es auch danach nicht geht
    if (e && e.status === 0 && netzVersuche < 3) { netzVersuche++; setTimeout(() => syncen(true), 15000); }
    else S.upload.fehler = e.message || 'Fehler';
  } finally {
    syncLaeuft = false;
    sichern();
    if (ansicht === 'start') zeigeStart(false);
    feedbackKnopf();
  }
}

// ---------- Feedback (Wunsch Vater 5.12.): wie in der Übungs-App, Tickets in feedback/ im Daten-Repo ----------
// Knopf am rechten Rand auf Testgeräten immer, sonst mit dem Schalter „Feedback-Knopf“ (werte.feedback) des Kindes.
const feedbackMoeglich = () => !!(S.upload && S.upload.repo && S.upload.token && (S.upload.testgeraet || W().feedback === true));
let FBE = null;
function feedbackKnopf() {
  let k = document.querySelector('.fb-knopf');
  if (!feedbackMoeglich()) { if (k) k.remove(); return; }
  if (!k) {
    k = document.createElement('button');
    k.className = 'fb-knopf'; k.dataset.act = 'feedback'; k.setAttribute('aria-label', 'Feedback geben');
    k.innerHTML = '<svg width="20" height="20" viewBox="0 0 24 24" aria-hidden="true"><path d="M4 5h16v11H9l-5 4z" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/><path d="M8 9h8M8 12h5" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>';
    document.body.appendChild(k);
  }
}
function feedbackKontext() {
  const t = A && INH && INH.texte[A.text];
  return {
    app: `Archiv der Welten ${LESE_VERSION}`, version: LESE_VERSION, zeit: new Date().toISOString(), ansicht,
    nutzer: S.name || null, ordner: S.name ? ordner() : null, testgeraet: !!S.upload.testgeraet, testAls: S.upload.testAls || null,
    inhalt: (INH && INH.stand) || null,
    karte: A ? { nr: A.nr, story: A.story, text: A.text, tv: t ? t.v ?? null : null, frage: A.frage, phase: A.phase, versuch: A.versuch, geruest: A.geruest, ...(A.e ? { entscheidung: A.e.schluessel, wahl: A.e.wahl } : {}), ...(A.anders ? { anders: A.anders } : {}) } : null,
    kanal: ansicht === 'kanal' ? ansichtKanal : null,
    geraet: { ua: navigator.userAgent, breite: window.innerWidth, hoehe: window.innerHeight, dpr: window.devicePixelRatio || 1,
      homeBildschirm: !!(window.navigator.standalone || (window.matchMedia && window.matchMedia('(display-mode: standalone)').matches)) },
    log: JSON.parse(JSON.stringify(S.log.slice(-40)))
  };
}
async function feedbackStart() {
  if (!feedbackMoeglich() || (FBE && FBE.sendet)) return;
  const k = document.querySelector('.fb-knopf');
  if (k) k.classList.add('laedt');
  const kontext = feedbackKontext();
  const bild = await FB.appBild();
  if (k) k.classList.remove('laedt');
  FBE = { bild, foto: null, kontext, sendet: false, text: '' };
  feedbackZeigen();
}
function feedbackZeigen(fehler = '') {
  const e = FBE;
  modal(`<div class="hinweis-text fb-box"><h2 class="modal-titel">Feedback</h2>
    ${e.bild ? `<img class="fb-bild" src="data:image/jpeg;base64,${e.bild}" alt="Bild der App">` : '<p class="gedaempft klein">Das Bild der App hat nicht geklappt. Du kannst ein eigenes Foto anhängen.</p>'}
    <label class="fb-label" for="fb-text">Was ist dir aufgefallen?</label>
    <textarea id="fb-text" class="fb-text" rows="4" maxlength="4000" placeholder="Zum Beispiel: Die Antwort passt nicht zum Text.">${esc(e.text || '')}</textarea>
    <label class="btn btn-klein fb-foto-knopf">${e.foto ? '✓ Foto angehängt · ändern' : '+ Eigenes Foto anhängen'}<input type="file" id="fb-foto" accept="image/*" hidden></label>
    ${fehler ? `<p class="meldung">${esc(fehler)}</p>` : ''}
    <p class="gedaempft klein">Mit dem Text gehen das Bild und der Stand der App mit (Folge, Frage, Version, Gerät).</p>
    <div class="fb-knoepfe"><button class="btn" data-act="modalZu">Abbrechen</button><button class="btn btn-haupt" data-act="feedbackSenden"${e.sendet ? ' disabled' : ''}>${e.sendet ? 'Wird gesendet …' : 'Senden'}</button></div>
  </div>`);
  const f = document.getElementById('fb-foto');
  if (f) f.onchange = async () => {
    if (!FBE || !f.files || !f.files[0]) return;
    FBE.text = (document.getElementById('fb-text') || {}).value || FBE.text;
    FBE.foto = await FB.fotoVerkleinern(f.files[0]);
    feedbackZeigen(FBE.foto ? '' : 'Das Foto konnte nicht gelesen werden.');
  };
}
async function feedbackSenden() {
  if (!FBE || FBE.sendet) return;
  FBE.text = ((document.getElementById('fb-text') || {}).value || '').trim();
  if (!FBE.text) return feedbackZeigen('Schreib kurz, was dir aufgefallen ist.');
  FBE.sendet = true; feedbackZeigen();
  try {
    const id = await FB.senden({ repo: S.upload.repo, token: S.upload.token }, { text: FBE.text, bild: FBE.bild, foto: FBE.foto, kontext: FBE.kontext, von: S.name ? ordner() : 'unbekannt' });
    protokoll('feedback', { id });
    S.feedbackOffen = [...(S.feedbackOffen || []), id];
    sichern();
    FBE = null;
    modal(`<div class="hinweis-text"><h2 class="modal-titel">Danke!</h2><p>Dein Feedback ist angekommen.</p><button class="btn btn-haupt" data-act="modalZu">Schließen</button></div>`);
  } catch (err) {
    FBE.sendet = false;
    feedbackZeigen(`Senden hat nicht geklappt: ${err.message || 'Fehler'}. Versuch es gleich noch einmal.`);
  }
}
// Ist ein eigenes Ticket erledigt, zeigt der Start einmal, was gefunden oder geändert wurde (fuer_kind)
let rueckZuletzt = 0;
async function feedbackRueckmeldungHolen() {
  const u = S.upload;
  if (test() || !u.token || !u.repo || !S.name || Date.now() - rueckZuletzt < 10 * 60 * 1000) return;
  rueckZuletzt = Date.now();
  const ich = ordner();
  if (!Array.isArray(S.feedbackOffen)) {
    // Beim ersten Mal: offene eigene Tickets der Lese-App suchen (erledigte von früher nicht noch einmal melden)
    const liste = (await U.ordnerLesen(u, 'feedback')).filter(f => f.type === 'file' && /\.json$/.test(f.name));
    const eigene = [];
    for (const f of liste) {
      const t = await U.dateiLesen(u, `feedback/${f.name}`).catch(() => null);
      if (t && t.von === ich && String((t.kontext && t.kontext.app) || '').startsWith('Archiv') && t.status !== 'erledigt') eigene.push(t.id);
    }
    S.feedbackOffen = eigene;
  }
  for (const id of S.feedbackOffen.slice()) {
    const t = await U.dateiLesen(u, `feedback/${id}.json`).catch(() => null);
    if (t && t.status === 'erledigt') {
      S.feedbackNeu = [...(S.feedbackNeu || []), { id, text: String(t.text || '').slice(0, 300), fuerKind: String(t.fuer_kind || '').slice(0, 500) }];
      S.feedbackOffen = S.feedbackOffen.filter(x => x !== id);
      protokoll('feedback_erledigt_gemeldet', { id });
    }
  }
  sichern();
  if (ansicht === 'start') feedbackRueckmeldungZeigen();
}
function feedbackRueckmeldungZeigen() {
  const neu = S.feedbackNeu || [];
  const m = document.getElementById('modal');
  if (!neu.length || (m && m.classList.contains('offen'))) return;
  S.feedbackNeu = []; sichern();
  modal(`<div class="hinweis-text"><h2 class="modal-titel">${neu.length > 1 ? 'Deine Meldungen sind erledigt' : 'Deine Meldung ist erledigt'}</h2>
    ${neu.map(x => `<p class="gedaempft">Du hattest geschrieben: „${esc(x.text)}“</p><p>${esc(x.fuerKind || 'Wir haben uns das angesehen und es im Archiv geändert.')}</p>`).join('')}
    <p>Danke fürs Melden!</p><button class="btn btn-haupt" data-act="modalZu">Super</button></div>`);
}

// ---------- Bildschirme ----------
let ansicht = 'start';
const VIDEO = (h) => `<svg width="${h}" height="${h}" viewBox="0 0 40 40" aria-hidden="true"><circle cx="20" cy="20" r="18" fill="#fff" stroke="#2F4F8F" stroke-width="2.5"/><path d="M16 12l12 8-12 8z" fill="#2F4F8F"/></svg>`;
const BUCH = `<path d="M7.2 9.2c1.6-.6 3-.4 4.8.7 1.8-1.1 3.2-1.3 4.8-.7v6.6c-1.6-.6-3-.4-4.8.7-1.8-1.1-3.2-1.3-4.8-.7z" fill="#fff" stroke="#262F70" stroke-width=".8" stroke-linejoin="round"/><path d="M12 9.9v6.6" stroke="#262F70" stroke-width=".7"/>`;
const minTxt = (sek) => BS.minText(sek);

// ---------- Serien (Entscheidung 68, Konzept E): Kanäle oben, Feed mit höchstens 3 Karten ----------
const SERIEN = () => KL.serienListe(INH_ALLE);
const serieZu = (story) => KL.serieVon(SERIEN(), story);
const staffelText = (sr, st) => sr && sr.staffeln.length > 1 ? `Staffel ${st.staffel || sr.staffeln.indexOf(st) + 1}` : '';
const bildImg = (datei, cls, alt = '') => datei ? `<img class="${cls}" data-datei="${esc(datei)}" alt="${esc(alt)}">` : `<span class="${cls} leer"></span>`;
// Blauer Punkt: in der Serie ist heute eine Staffel neu frei
const serieNeu = (sr) => sr.staffeln.some(st => istNeu(st.id));
function kanaeleHtml() {
  const l = SERIEN();
  if (!l.length) return '';
  return `<nav class="tv-kanaele" aria-label="Serien">${l.map(sr => `<button class="tv-kanal" data-act="kanal" data-s="${esc(sr.id)}"><span class="tv-av">${bildImg(sr.bild, 'tv-av-bild')}${serieNeu(sr) ? '<i class="tv-punkt" aria-label="Neu"></i>' : ''}</span><span class="tv-kanal-name">${esc(sr.titel)}</span></button>`).join('')}</nav>`;
}
function weiterKarte(story, f) {
  const t = KL.naechsterText(INH, f, story), fo = KL.folgeVon(INH, t), s = storyVon(story), sr = serieZu(story);
  const stt = staffelText(sr, s);
  const gel = KL.folgenStand(INH, f, story).filter(x => x.gelesen).length;
  const nFragen = Object.values(INH.fragen).filter(q => q.text === t.id).length;
  const cover = t.bild && t.bild.datei ? bildImg(t.bild.datei, 'tv-cover-bild') : `<span class="tv-cover-icon">${bildImg(s.icon, 'tv-cover-ic')}</span>`;
  return `<section class="tv-next">
    <div class="tv-cover tvs-${esc(s.style || 'neutral')}">${cover}<span class="tv-tag">${stt ? stt + ' · ' : ''}${gel}/${fo.y}</span><span class="tv-prog"><i style="width:${Math.round(100 * gel / Math.max(1, fo.y))}%"></i></span></div>
    <div class="tv-info">${bildImg(sr ? sr.bild : s.icon, 'tv-av-klein')}<div><b>${istNeu(story) ? '<span class="tv-marke neu">Neu</span> ' : ''}${esc(s.titel)} · Folge ${fo.x}: ${esc(t.titel)}</b><small>${esc(sr ? sr.titel : '')}${nFragen ? ` · ${nFragen} ${nFragen === 1 ? 'Frage' : 'Fragen'}` : ''}</small></div></div>
    <button class="tv-btn" data-act="lesen"><span class="tv-play"></span>Weiterlesen</button>
  </section>`;
}
function premiereKarte(x) {
  const sr = serieZu(x.story.id), stt = staffelText(sr, x.story);
  return `<section class="tv-premiere"><span class="tv-pr-bild">${bildImg(x.story.icon, 'tv-pr-ic')}<span class="tv-tag blau">${esc(amText(x.am))}</span></span>
    <div><small>${esc(sr ? sr.titel : '')}${stt ? ' · ' + stt : ''}</small><b>${esc(x.story.titel)}</b><small>${esc(x.story.kurz || '')}</small></div></section>`;
}
function wartetKarte(w) {
  const t = eText(w), sr = serieZu(w.story), st = storyVon(w.story) || {}, stt = staffelText(sr, st);
  return `<button class="tv-premiere tv-wartet" data-act="entscheidung" data-s="${esc(w.serie)}"><span class="tv-pr-bild">${bildImg(st.icon, 'tv-pr-ic')}<span class="tv-tag blau">Entscheidung</span></span>
    <div><small>${esc(sr ? sr.titel : st.titel || '')}${stt ? ' · ' + stt : ''} · nach Folge ${t ? t.beat : ''}</small><b>${esc(EN.wartetText(t && t.entscheidung))}</b><small>${w.art === 'nachfrage' ? 'Kurz nachholen ›' : 'Jetzt entscheiden ›'}</small></div></button>`;
}
function neuKarte(st) {
  const sr = serieZu(st.id), stt = staffelText(sr, st);
  return `<button class="tv-premiere tv-neu" data-act="storyWahl" data-s="${esc(st.id)}"><span class="tv-pr-bild">${bildImg(st.icon, 'tv-pr-ic')}<span class="tv-tag blau">Neu</span></span>
    <div><small>${esc(sr ? sr.titel : '')}${stt ? ' · ' + stt : ''}</small><b>${esc(st.titel)}</b><small>Jetzt lesen ›</small></div></button>`;
}
function startKnoepfe() {
  if (!INH || !INH.stories.length) return `<button class="btn btn-haupt btn-gross lese-knopf" disabled>Weiterlesen<span class="unter">${inhaltLaedt ? 'Die Geschichten werden geladen …' : inhaltFehler === 'offline' ? 'Zum ersten Laden braucht die App Internet.' : 'Die ersten Geschichten kommen bald.'}</span></button>`;
  const f = fs();
  const story = standardStory(f);
  // Auftrag 77: wartende Entscheidungen zuerst („… wartet auf deine Entscheidung“)
  const wt = wartend();
  const wtHtml = wt.slice(0, 2).map(wartetKarte).join('');
  const serieId = (story) => (serieZu(story) || { id: story }).id;
  if (wt.length && (!story || wt.some(w => w.serie === serieId(story)))) {
    const neue = INH.stories.filter(x => x.id !== story && istNeu(x.id) && KL.naechsterText(INH, f, x.id)).slice(0, 1);
    return `<p class="tv-ueber">Als Nächstes</p>${wtHtml}${neue.length ? `<p class="tv-ueber">Neu im Archiv</p>${neue.map(neuKarte).join('')}` : ''}`;
  }
  if (!story && engpass.gesperrt) return `<button class="btn btn-haupt btn-gross lese-knopf" data-act="nochmalVersuchen">Noch einmal versuchen<span class="unter">Die Karte von eben kommt noch einmal.</span></button>`;
  if (!story) {
    const bald = KL.demnaechst(INH_ALLE, f, heute().tag);
    bald.forEach(x => morgenMelden(x.story.id, 'start'));
    return `<section class="info-karte"><b>Alle Folgen sind gelesen.</b><div class="gedaempft">Neue Staffeln kommen bald.</div></section>
      ${bald.length ? `<p class="tv-ueber">Neu im Archiv</p>${bald.slice(0, 2).map(premiereKarte).join('')}` : ''}`;
  }
  // Feed (Entscheidung 68): „Als Nächstes“, dann neu freie Staffeln und Ankündigungen, zusammen höchstens 3 Karten
  const neue = INH.stories.filter(x => x.id !== story && istNeu(x.id) && KL.naechsterText(INH, f, x.id));
  const bald = KL.demnaechst(INH_ALLE, f, heute().tag);
  bald.forEach(x => morgenMelden(x.story.id, 'start'));
  const rest = [...neue.map(neuKarte), ...bald.map(premiereKarte)].slice(0, 2);
  return `<p class="tv-ueber">Als Nächstes</p>${wtHtml}${weiterKarte(story, f)}${rest.length ? `<p class="tv-ueber">Neu im Archiv</p>${rest.join('')}` : ''}`;
}
function zeigeStart(syncJetzt = true) {
  bodyStyle(null);
  if (!bereit()) return zeigeEinrichtung();
  ansicht = 'start';
  if (syncJetzt) syncen();
  if (offen() && !INH && !inhaltLaedt) inhaltLaden().then(() => { if (ansicht === 'start') zeigeStart(false); });
  const r = R(), t = heute(), k = kasse();
  const anz = k ? K.anzeige(k) : { sek: 0 };
  const grenze = LL.grenzeSek(r, t.tag), voll = t.sek >= grenze;
  const m = k ? LL.matheHeute(k.fremd, W().bildschirm, t.tag) : { sek: 0, frei: 0 };
  const ab = BS.abSek(W().bildschirm);
  const kopf = `<header class="start-kopf marke">${sechseck(56, '#E3E6F5', '#33408F', BUCH)}<div><h1>Archiv der Welten</h1><p class="gedaempft">Hallo${S.name ? ', ' + esc(S.name) : ''}!</p></div></header>`;
  const testLeiste = test() ? `<button class="test-leiste" data-act="persona"><span class="test-leiste-marke">Testgerät</span>
    <span class="test-leiste-text">Testen als <b>${testAls() ? esc(gross(testAls())) : '…'}</b><span class="klein block">Es wird nichts gesendet. Bildschirmzeit bleibt auf diesem Handy.</span></span><span class="test-leiste-pfeil">Ändern ›</span></button>` : '';
  if (!offen()) {
    $app.innerHTML = `<div class="screen start">${kopf}${testLeiste}<section class="info-karte bald"><b>Das Archiv öffnet bald.</b><div class="gedaempft">Deine Eltern schalten es frei.</div></section><p class="gedaempft bz-mitte klein">Version ${LESE_VERSION}</p></div>`;
    return;
  }
  bodyStyle('tv');
  ansichtKanal = null;
  $app.innerHTML = `
  <div class="screen start tv">
    <header class="tv-kopf"><span class="tv-logo">${sechseck(34, '#1C2440', '#F2994A', BUCH)}<span><b>Archiv der Welten</b><small>Hallo${S.name ? ', ' + esc(S.name) : ''}!</small></span></span></header>
    ${testLeiste}
    ${anz.sek > 0 ? `<section class="bz-karte">
      <span class="bz-icons">${VIDEO(40)}</span>
      <div class="bz-text"><div class="bz-zahl">${minTxt(anz.sek)}</div><div class="gedaempft">Bildschirmzeit gesammelt</div></div>
      ${anz.sek >= ab ? '<button class="btn btn-bz" data-act="bz">Abschicken</button>' : `<div class="bz-ab gedaempft">Ab ${minTxt(ab)} kannst du abschicken. Noch ${minTxt(ab - anz.sek)}</div>`}
    </section>` : ''}
    ${INH ? kanaeleHtml() : ''}
    ${startKnoepfe()}
    <section class="info-karte">
      <div class="info-zeile"><span>Heute gelesen</span><b>${t.karten} ${t.karten === 1 ? 'Karte' : 'Karten'}</b></div>
      <div class="info-zeile"><span>Lese-Zeit</span><b>${minTxt(t.sek)} von ${minTxt(grenze)}</b></div>
      <div class="balken"><i style="width:${Math.min(100, Math.round(100 * t.sek / Math.max(1, grenze)))}%"></i></div>
      ${voll ? '<div class="voll-zeile">Für heute ist deine Lese-Zeit voll. Weiterlesen geht, aber ohne Zeit.</div>' : ''}
      ${W().bildschirm && !test() ? `<div class="info-zeile info-trenner"><span>Aus Mathe heute</span><b>${minTxt(m.sek)}</b></div>
      ${voll && m.frei > 0 ? `<div class="gedaempft klein">In Mathe ist heute noch Zeit frei.</div>` : ''}` : ''}
    </section>
    <p class="gedaempft bz-mitte klein">Version ${LESE_VERSION}${S.upload.fehler ? ' · Übertragung klappt gerade nicht' : ''}</p>
  </div>`;
  bilderEinsetzen();
}

// ---------- Lesekarten (Auftrag 57, Schritt 3) ----------
// Inhalt aus daten/<name>/lesen/inhalt/ (nur lesen). Zwischengespeichert auf dem Gerät, neu geladen, wenn sich index.json ändert.
const INHALT_KEY = 'archiv-v1-inhalt';
// INH_ALLE: alle geprüften Inhalte; INH: nur freie Geschichten (Auftrag 67, eine neue Geschichte pro Tag)
let INH = null, INH_ALLE = null, inhaltFehler = null, inhaltLaedt = null;
const inhaltPfad = (p) => `daten/${ordner()}/lesen/inhalt/${p}`;
// 6.12.: Inhalt im Cache-Speicher des Geräts (localStorage teilt sich das Kontingent mit Übungs- und Eltern-App und war
// für die 180 Texte und 660 Fragen zu klein: dann wurde bei jedem Start alles neu geholt). Alter Stand aus localStorage wird übernommen.
const INHALT_CACHE = 'lese-inhalt-v1', INHALT_URL = 'https://lese.local/inhalt.json';
let inhaltSpeicher;
async function inhaltCache() {
  if (inhaltSpeicher !== undefined) return inhaltSpeicher;
  let x = null;
  try { const r = await (await caches.open(INHALT_CACHE)).match(INHALT_URL); if (r) x = await r.json(); } catch (e) { /* ohne Speicher */ }
  if (!x) { try { x = JSON.parse(localStorage.getItem(INHALT_KEY) || 'null'); } catch (e) { x = null; } }
  inhaltSpeicher = x;
  return x;
}
async function inhaltSichern(roh) {
  inhaltSpeicher = roh;
  try {
    await (await caches.open(INHALT_CACHE)).put(INHALT_URL, new Response(JSON.stringify(roh), { headers: { 'Content-Type': 'application/json' } }));
    try { localStorage.removeItem(INHALT_KEY); } catch (e) { /* egal */ }
    return;
  } catch (e) { /* ohne Cache-Speicher */ }
  try { localStorage.setItem(INHALT_KEY, JSON.stringify(roh)); } catch (e) { /* zu groß: nur im Speicher */ }
}
function inhaltAnwenden(roh) {
  BASIS = KL.inhaltPruefen(roh);
  inhaltNeuRechnen();
  const fehler = [...BASIS.fehler, ...(INH_ALLE.wahlFehler || [])];
  if (fehler.length && roh.index && S.inhaltGemeldet !== roh.index.stand) { protokoll('lese_karte_fehler', { fehler: fehler.slice(0, 30), stand: roh.index.stand }); S.inhaltGemeldet = roh.index.stand; }
}
// ---------- Entscheidungen (Auftrag 77) ----------
// BASIS: alle geprüften Inhalte mit allen Wegen. INH_ALLE: mit den Wahlen gefiltert (vor allem anderen), dazu die anderen
// Wege (anders, ohne Kette). Je Serie eine Datei daten/<name>/lesen/entscheidungen/<serie>.json; auf dem Gerät je Kind-Ordner
// und Serie { datei, sha, offen } (offen = noch nicht hochgeladen). Testgerät: eigener Speicher, schreibt nie.
let BASIS = null;
const entGeladen = {};
const entAlle = () => { const k = test() ? 'entscheidTest' : 'entscheid'; S[k] = S[k] || {}; return (S[k][ordner()] = S[k][ordner()] || {}); };
const entSerie = (sid) => { const a = entAlle(); return (a[sid] = a[sid] || { datei: null, sha: null, offen: {} }); };
function wahlen() { const out = {}; for (const [sid, x] of Object.entries(entAlle())) out[sid] = EN.wahlenVon(x.datei, x.offen); return out; }
function inhaltNeuRechnen() {
  if (!BASIS) return;
  const w = wahlen(), iw = EN.mitWahlen(BASIS, w), aw = EN.andereWegeInhalt(BASIS, w);
  INH_ALLE = Object.keys(aw.texte).length ? { ...iw, texte: { ...iw.texte, ...aw.texte }, fragen: { ...iw.fragen, ...aw.fragen } } : iw;
  INH = INH_ALLE;
  freiAktualisieren();
}
// Dateien der Serien mit Entscheidungen lesen (beim Start immer, sonst nach 5 Min.) und eigene Wahlen hochladen.
// Nur schreiben, wenn die Datei seit dem Lesen unverändert ist; eine gespeicherte Wahl wird nie überschrieben (der Server gilt).
async function entscheidungenSync(erzwingen) {
  if (!BASIS) return;
  let neu = false;
  for (const sid of EN.serienMitEntscheidung(BASIS)) {
    const x = entSerie(sid);
    const hoch = !test() && Object.keys(x.offen || {}).length > 0;
    if (!erzwingen && !hoch && entGeladen[sid] && Date.now() - entGeladen[sid] < 5 * 60000) continue;
    const pf = EN.pfad(ordner(), sid);
    for (let n = 0; n < 4; n++) {
      const r = await U.dateiMitSha(S.upload, pf);
      const alt = JSON.stringify(x.datei);
      x.datei = r.inhalt ? EN.dateiVon(r.inhalt, sid) : null; x.sha = r.sha; entGeladen[sid] = Date.now();
      if (JSON.stringify(x.datei) !== alt) neu = true;
      if (test() || !Object.keys(x.offen || {}).length) break;
      let d = x.datei || EN.dateiVon(null, sid), geaendert = false;
      for (const [k, e] of Object.entries(x.offen)) {
        const r2 = EN.eintragen(d, k, e, `lesen-${S.geraetId}`);
        if (r2.konflikt) { protokoll('lese_entscheidung_konflikt', { serie: sid, schluessel: k, lokal: e.wahl, server: r2.konflikt.wahl }); delete x.offen[k]; neu = true; continue; }
        if (r2.unveraendert) { delete x.offen[k]; continue; }
        d = r2.datei; geaendert = true;
      }
      if (!geaendert) break;
      if (await U.dateiSchreibenWenn(S.upload, pf, JSON.stringify(d, null, 1), x.sha, `Lese-Entscheidung ${sid}`)) { x.datei = d; x.offen = {}; entGeladen[sid] = 0; neu = true; break; }
    }
  }
  sichern();
  if (neu) { inhaltNeuRechnen(); if (ansicht === 'kanal' && ansichtKanal) zeigeKanal(ansichtKanal); }
}
// Entscheidungen, die jetzt dran sind (Entscheidungs-Folge gelesen): voll | nachfrage
const wartend = () => (BASIS && INH_ALLE ? EN.wartende(BASIS, INH_ALLE, fs()) : []);
const eText = (w) => (INH_ALLE && INH_ALLE.texte[w.text]) || null;
// Satz einer Möglichkeit (für den anderen Weg)
function wahlSatz(schluessel, wahl) {
  const t = BASIS && Object.values(BASIS.texte).find(x => x.entscheidung && x.entscheidung.schluessel === schluessel);
  const o = t && t.entscheidung.optionen.find(x => x.wahl === wahl);
  return o ? o.satz || o.text : '';
}
async function inhaltLaden() {
  if (!bereit()) return;
  if (inhaltLaedt) return inhaltLaedt;
  M.lauf('inhalt');
  inhaltLaedt = (async () => {
    const alt0 = await inhaltCache();
    const alt = alt0 && alt0.ordner === ordner() ? alt0 : null;
    if (alt && alt.index && !INH) inhaltAnwenden(alt);
    try {
      const index = await U.dateiLesen(S.upload, inhaltPfad('index.json'));
      if (!index) { INH = null; inhaltFehler = 'leer'; return; }
      if (alt && alt.index && alt.index.stand === index.stand) {
        // storylines.json ist klein: immer neu lesen (Knopftexte, Style, Folgen können sich ohne neuen Stand ändern)
        const sl = await U.dateiLesen(S.upload, inhaltPfad('storylines.json'));
        if (sl && JSON.stringify(sl) !== JSON.stringify(alt.storylines)) { const neu = { ...alt, storylines: sl }; await inhaltSichern(neu); inhaltAnwenden(neu); }
        else if (!INH) inhaltAnwenden(alt);
        return;
      }
      const roh = { ordner: ordner(), index, storylines: await U.dateiLesen(S.upload, inhaltPfad('storylines.json')), texte: {}, fragen: {} };
      // 6.12.: geänderte Dateien zu zehnt parallel holen; was schon geholt ist, bleibt als Vorrat (bricht das Laden ab, geht es beim nächsten Mal dort weiter)
      const vorrat = { texte: { ...((alt && alt.vorrat && alt.vorrat.texte) || {}) }, fragen: { ...((alt && alt.vorrat && alt.vorrat.fragen) || {}) } };
      const nimm = async (art, liste) => {
        const fehlt = [];
        for (const { id, v } of liste || []) {
          const a = (alt && alt[art] && alt[art][id] && alt[art][id].v === v && alt[art][id]) || (vorrat[art][id] && vorrat[art][id].v === v && vorrat[art][id]);
          if (a) roh[art][id] = a; else fehlt.push(id);
        }
        let i = 0;
        const arbeiter = async () => { while (i < fehlt.length) { const id = fehlt[i++]; const x = await U.dateiLesen(S.upload, inhaltPfad(`${art}/${id}.json`)); roh[art][id] = x; if (x) vorrat[art][id] = x; } };
        await Promise.all(Array.from({ length: Math.min(10, fehlt.length) }, arbeiter));
      };
      try { await nimm('texte', index.texte); await nimm('fragen', index.fragen); }
      catch (e) { if (Object.keys(vorrat.texte).length + Object.keys(vorrat.fragen).length) await inhaltSichern({ ...(alt || { ordner: ordner(), index: null, storylines: null, texte: {}, fragen: {} }), vorrat }); throw e; }
      await inhaltSichern(roh);
      inhaltAnwenden(roh);
      inhaltFehler = null;
    } catch (e) { inhaltFehler = INH ? null : (e.status === 0 ? 'offline' : 'fehler'); }
  })().finally(() => { inhaltLaedt = null; M.sichtbar(); });
  return inhaltLaedt;
}
// Bilder und Icons aus dem Daten-Repo (mit Schlüssel), als Blob-Adresse
const BILD_TYP = { svg: 'image/svg+xml', png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg', webp: 'image/webp' };
const bildCache = {};
function bildUrl(datei) {
  if (!datei) return Promise.resolve(null);
  if (!bildCache[datei]) bildCache[datei] = U.dateiBlob(S.upload, inhaltPfad(datei)).then(b => b ? URL.createObjectURL(new Blob([b], { type: BILD_TYP[datei.split('.').pop().toLowerCase()] || b.type })) : null).catch(() => { delete bildCache[datei]; return null; });
  return bildCache[datei];
}
function bilderEinsetzen() {
  document.querySelectorAll('img[data-datei]').forEach(img => bildUrl(img.dataset.datei).then(u => { if (u) img.src = u; else img.replaceWith(Object.assign(document.createElement('span'), { className: 'bild-fehlt', textContent: img.alt || '' })); }));
}
// Zuletzt gespielte Karte in dieser Sitzung (Auftrag 65: eine zurückgelegte Karte kommt nicht direkt nach sich selbst)
let letzteKarte = null, engpass = { frei: null, gesperrt: null };
const fs = () => { S.lese = KL.fortschrittVon(S.lese); if (INH_ALLE) freiAktualisieren(); if (INH) engpass = KL.engpassPruefen(INH, S.lese, letzteKarte); return S.lese; };
// Auftrag 67: gesperrte Geschichten herausnehmen; eine Geschichte mit ab/nach, die zum ersten Mal frei ist, melden
function freiAktualisieren() {
  const f = S.lese = KL.fortschrittVon(S.lese), tag = heute().tag;
  INH = KL.inhaltFrei(INH_ALLE, f, tag);
  for (const st of INH.stories) if (KL.mitTakt(st) && !f.freiSeit[st.id]) {
    f.freiSeit[st.id] = tag;
    protokoll('lese_story_frei', { story: st.id, nach: st.nach || null, seit: st.nach ? f.fertig[st.nach] || null : null, ...(st.ab ? { ab: st.ab } : {}) });
  }
}
// Weiterlesen: die zuletzt gelesene Geschichte; ist sie fertig, zuerst eine heute neu freie (Auftrag 67), sonst die erste offene
function standardStory(f) {
  if (f.letzteStory && KL.naechsterText(INH, f, f.letzteStory)) return f.letzteStory;
  const offen = INH.stories.filter(s => KL.naechsterText(INH, f, s.id));
  return ((offen.find(s => istNeu(s.id)) || offen[0]) || {}).id;
}
// Am Tag der Freigabe „Neu“, bis die erste Karte der Geschichte gelesen ist
const istNeu = (id) => { const f = S.lese || {}; return !!(f.freiSeit && f.freiSeit[id] === heute().tag) && !Object.keys(f.gelesen || {}).some(tid => INH_ALLE && INH_ALLE.texte[tid] && INH_ALLE.texte[tid].story === id); };
const neuMarke = (id) => istNeu(id) ? '<span class="marke-neu">Neu</span>' : '';
function morgenMelden(story, anlass) {
  const f = S.lese, tag = heute().tag, m = f.morgen[story] || (f.morgen[story] = {});
  if (m[anlass] === tag) return;
  m[anlass] = tag; protokoll('lese_story_morgen', { story, anlass });
}
const amText = (am) => am === KL.plusTag(heute().tag, 1) ? 'Morgen neu' : `Neu ab ${Number(am.slice(8, 10))}.${Number(am.slice(5, 7))}.`;
// Styles (Auftrag 58): Name des Faktenkastens, Trennornament und Hintergrund für den ganzen Bildschirm
const STYLES = {
  raumfahrt: { kasten: 'Telemetrie', orn: '— · —', bg: '#0E1726' }, fantasy: { kasten: 'Aus der Chronik', orn: '✦ ✦ ✦', bg: '#F3E7CC' },
  videogames: { kasten: 'Highscore', orn: '▪ ▪ ▪', bg: '#000000' }, scifi: { kasten: 'Scan', orn: '◇ ◇ ◇', bg: '#06222A' },
  musik: { kasten: 'Ticket', orn: '♪ ♪ ♪', bg: '#1B1416' }, seefahrt: { kasten: 'Logbuch', orn: '~ ~ ~', bg: '#E6EEF2' },
  rekord: { kasten: 'Zeitnahme', orn: '› › ›', bg: '#2B2D31' },
  tv: { kasten: '', orn: '', bg: '#0A0E1A' }   // Start und Kanalseite (Entscheidung 68)
};
const styleVon = (story) => { const k = (storyVon(story) || {}).style; return STYLES[k] ? k : 'neutral'; };
function bodyStyle(k) {
  const b = document.body, st = STYLES[k];
  if (st) { b.dataset.style = k; b.style.setProperty('--sbg', st.bg); } else { delete b.dataset.style; b.style.removeProperty('--sbg'); }
  const m = document.querySelector('meta[name=theme-color]'); if (m) m.content = st ? st.bg : '#F4F1E8';
}
const storyVon = (id) => (INH && INH.stories.find(s => s.id === id)) || (INH_ALLE && (INH_ALLE.storyListe || INH_ALLE.stories).find(s => s.id === id));
const iconHtml = (story, gross) => { const s = storyVon(story); return s && s.icon ? `<img class="${gross ? 'icon-gross' : 'icon-klein'}" data-datei="${esc(s.icon)}" alt="">` : ''; };

// Laufende Karte
let A = null;
// textId: bestimmter Text („Wie geht es weiter?“ = nächste Folge, „Noch eine Frage zum Text“ = derselbe Text)
function karteStarten(story, wahl, textId = null) {
  const f = fs();
  const t = textId ? INH.texte[textId] : KL.naechsterText(INH, f, story);
  if (!t) return zeigeWahl();
  if (!f.runde || f.runde.karten >= KL.RUNDE) { f.runde = { nr: ((f.runde && f.runde.nr) || 0) + 1, karten: 0 }; protokoll('lese_runde', { aktion: 'start', nr: f.runde.nr }); }
  const pl = KL.kartePlanen(INH, f, t.id, f.runde.karten + 1, !!f.runde.neuTyp);
  const q = pl.q;
  f.karte += 1; f.letzteStory = story; f.runde.karten += 1;
  if (pl.neu) f.runde.neuTyp = true;
  // Auftrag 64: die wievielte Frage zu diesem Text in dieser Sitzung, und ob der Text heute schon als Karte offen war
  const imText = wahl === 'noch_eine' && A && A.text === t.id ? (A.imText || 1) + 1 : 1;
  const tag = heute().tag;
  if (!f.heute || f.heute.tag !== tag) f.heute = { tag, texte: {} };
  const vorher = !!f.heute.texte[t.id];
  f.heute.texte[t.id] = true;
  const wieder = f.zurueck[q.id] || null;
  // Auftrag 85: Längen-Zuschlag nur für die erste Karte zu einem Text (nicht „Noch eine Frage“, nicht, wenn der Text heute schon offen war)
  const woerter = KL.woerterVon(t), laengeF = imText === 1 && !vorher ? KL.laengeFaktor(woerter) : 1;
  // Auftrag 86: erste Karte zu einem Text absatzweise (nicht „Noch eine Frage“, nicht, wenn der Text heute schon offen war)
  const absatzweise = imText === 1 && !vorher;
  A = { woerter, laengeF, abs: absatzweise ? { n: 1, gesamt: t.absaetze.length, fertig: false } : null, nr: f.karte, platz: f.runde.karten, story, text: t.id, frage: q.id, typ: q.typ, stufe: pl.stufe, geruest: pl.geruest, sicher: pl.sicher, eingewoehnung: pl.eingewoehnung,
    imText, anders: t.anders || null, phase: 'frage', versuch: 1, schonR: [], schonF: [], start: Date.now(), belegHinweis: false, leiter: false, nachgeschlagen: [], antwortGegeben: false, zfNr: 0 };
  neuZiehen(pl.stufe);
  if (A.abs) absatzZeigen(t, 0);
  protokoll('lese_karte_start', { karte: A.nr, text: t.id, frage: q.id, v: q.v ?? null, tv: t.v ?? null, kv: q.kv, fragetyp: q.typ, stufe: pl.stufe, ...(pl.ersatz ? { stufe_ersatz: pl.gewuenscht } : {}), textstufe: t.textstufe, geruest: pl.geruest, typ_schritt: pl.schritt, story, beat: t.beat, platz: A.platz, neu_typ: pl.neu,
    ...(pl.sicher ? { sicher: true } : {}), ...(pl.eingewoehnung ? { eingewoehnung: true } : {}), ...(pl.neuZweiter ? { neu_typ_zweiter: true } : {}), frage_im_text: imText, ...(vorher ? { text_gelesen_vorher: true } : {}), woerter, laenge_faktor: laengeF, ...(t.anders ? { anderer_weg: { schluessel: t.anders.schluessel, wahl: t.anders.wahl } } : {}), wieder: !!wieder, ...(wieder ? { nach_karten: f.karte - wieder.karte } : {}), wahl });
  if (wieder) protokoll('lese_wiederkehr', { frage: q.id, nach_karten: f.karte - wieder.karte, nach_min: Math.round((Date.now() - new Date(wieder.t)) / 60000), ...(f.frei === q.id ? { engpass: true } : {}) });
  sichern();
  zeigeKarte(true);
}
function neuZiehen(abstand) {
  const q = INH.fragen[A.frage];
  const z = KL.ziehen(q, { abstand, schonR: A.schonR, schonF: A.schonF, ohneWortfalle: A.eingewoehnung && A.versuch === 1 });
  A.zug = z.antworten; A.schonR.push(z.r); A.schonF.push(...z.f); A.gezeigt = Date.now();
  // Auftrag 66: Abstand der gezeigten richtigen Antwort und Zahl der gezeigten Wortfallen
  A.zugAbstand = (q.richtigAbstand || [])[z.r] ?? null;
  A.zugWortfallen = z.f.filter(i => q.falsch[i].fehlertyp === 'Wortfalle').length;
}
// ---------- Absatzweise lesen (Auftrag 86) ----------
// Zuerst nur Absatz 1, darunter „Weiter lesen“ (gesperrt für Wörter : 3 s, mindestens 3 s; füllt sich sichtbar).
// Nach dem letzten Absatz erscheint die Frage. Tippen in der Sperre zählt nicht (Knopf ist aus).
const absWoerter = (t, i) => KL.woerterIn(t.saetze[i] ? t.saetze[i].join(' ') : '');
function absatzZeigen(t, i) {
  const w = absWoerter(t, i), sperre = KL.absatzSperreMs(w);
  A.abs.akt = { i, woerter: w, sperre, seit: Date.now(), bis: Date.now() + sperre };
}
let absTimer = null;
function absatzKnopf() {
  clearTimeout(absTimer);
  const k = document.getElementById('weiter-lesen'), a = A && A.abs && A.abs.akt;
  if (!k || !a) return;
  const rest = a.bis - Date.now();
  if (rest <= 0) { k.disabled = false; k.classList.add('frei'); return; }
  const fuell = k.querySelector('i');
  if (fuell) { fuell.style.transition = 'none'; fuell.style.width = `${Math.max(0, 100 - rest / a.sperre * 100)}%`; void fuell.offsetWidth; fuell.style.transition = `width ${rest}ms linear`; fuell.style.width = '100%'; }
  absTimer = setTimeout(absatzKnopf, rest + 30);
}
function weiterLesen() {
  const a = A.abs.akt, t = INH.texte[A.text];
  if (!a || Date.now() < a.bis) return;
  protokoll('lese_absatz', { karte: A.nr, absatz: a.i, woerter: a.woerter, sperre_ms: a.sperre, ms: Date.now() - a.seit });
  if (A.abs.n >= A.abs.gesamt) {
    A.abs.fertig = true; A.abs.akt = null; A.gezeigt = Date.now();
    const nl = nlFelder();
    protokoll('lese_text_fertig', { karte: A.nr, ms_gesamt: Date.now() - A.start, hoch_mal: nl.hoch_mal, hoch_px: nl.hoch_px });
    return zeigeKarte();
  }
  A.abs.n += 1;
  absatzZeigen(t, A.abs.n - 1);
  zeigeKarte(false, false);
  const el = document.querySelector(`[data-abs="${A.abs.n - 1}"]`);
  nlAppScroll();
  if (el) el.scrollIntoView({ block: 'start', behavior: 'smooth' });
}
const absatzweiseLaeuft = () => !!(A && A.abs && !A.abs.fertig);

// ---------- Entscheidungskarte (Auftrag 77, Fragetyp E1) ----------
// Schritte: wählen (keine Wahl ist falsch) → „Warum?“ (3 Gründe, 2 Versuche, Lesestopp und Lesezeit wie bei den Fragen;
// danach zeigt die App den Grund) → „Wo steht das?“ (Absatz, Gerüst nach Treppenschritt) → bestätigen.
// „Noch einmal überlegen“ führt zurück zum Wählen; Lohn und Treppe zählen nur den ersten Durchgang. Gespeichert wird erst beim Bestätigen.
const qAkt = () => (A && A.e ? A.e.q : INH.fragen[A.frage]);
function entscheidungStarten(w, wahl) {
  const f = fs(), t = eText(w);
  if (!t || !t.entscheidung) return zeigeStart(false);
  if (!f.runde || f.runde.karten >= KL.RUNDE) { f.runde = { nr: ((f.runde && f.runde.nr) || 0) + 1, karten: 0 }; protokoll('lese_runde', { aktion: 'start', nr: f.runde.nr }); }
  const ts = KL.typStand(f, EN.TYP);
  f.karte += 1; f.letzteStory = t.story; f.runde.karten += 1;
  A = { nr: f.karte, platz: f.runde.karten, story: t.story, text: t.id, frage: `entscheidung:${w.schluessel}`, typ: EN.TYP, stufe: 1, geruest: ts.geruest, sicher: false, eingewoehnung: false,
    imText: 1, phase: 'e_wahl', versuch: 1, schonR: [], schonF: [], start: Date.now(), belegHinweis: false, leiter: false, nachgeschlagen: [], antwortGegeben: false, zfNr: 0, gezeigt: Date.now(),
    e: { serie: w.serie, schluessel: w.schluessel, wahl: null, q: null, lauf: null, erst: null, umentschieden: 0 } };
  protokoll('lese_karte_start', { karte: A.nr, text: t.id, frage: A.frage, v: null, tv: t.v ?? null, fragetyp: EN.TYP, entscheidung: w.schluessel, serie: w.serie, geruest: ts.geruest, typ_schritt: ts.schritt, story: t.story, beat: t.beat, platz: A.platz, neu_typ: ts.neu, frage_im_text: 1, wieder: false, wahl });
  // Auftrag 86: zuerst der Bildschirm „Jetzt entscheidest du“ (3 s gesperrt)
  A.phase = 'e_intro'; A.introSeit = Date.now();
  sichern();
  zeigeEntscheidungIntro();
}
let eIntroTimer = null;
function zeigeEntscheidungIntro() {
  ansicht = 'karte';
  laufendMerken();
  const t = INH.texte[A.text], sk = styleVon(t.story), s = storyVon(t.story) || {};
  bodyStyle(sk);
  const rest = A.introSeit + KL.E_INTRO_MS - Date.now();
  $app.innerHTML = `<div class="screen les st-${sk}${test() ? ' test' : ''}">
    <div class="top"><button class="ctl-t" data-act="start">‹ Start</button></div>
    <div class="meta">${esc(s.titel || '')} · Folge ${t.beat}</div>
    <div class="e-intro">
      <h2 class="e-intro-titel">Jetzt entscheidest du</h2>
      <p>Das ist keine Quizfrage. Es gibt kein Richtig oder Falsch.</p>
      <p>Die Geschichte geht so weiter, wie du entscheidest.</p>
      <button class="weiter weiter-lesen${rest <= 0 ? ' frei' : ''}" id="e-intro-knopf" data-act="eIntro"${rest <= 0 ? '' : ' disabled'}><i aria-hidden="true"></i><span>Ich entscheide</span></button>
    </div>
  </div>`;
  window.scrollTo(0, 0);
  clearTimeout(eIntroTimer);
  if (rest > 0) {
    const k = document.getElementById('e-intro-knopf'), fuell = k.querySelector('i');
    fuell.style.width = `${Math.max(0, 100 - rest / KL.E_INTRO_MS * 100)}%`; void fuell.offsetWidth;
    fuell.style.transition = `width ${rest}ms linear`; fuell.style.width = '100%';
    eIntroTimer = setTimeout(() => { if (k.isConnected) { k.disabled = false; k.classList.add('frei'); } }, rest + 30);
  }
}
function eIntroWeiter() {
  if (Date.now() < A.introSeit + KL.E_INTRO_MS) return;
  protokoll('lese_entscheidung_intro', { karte: A.nr, schluessel: A.e.schluessel, ms: Date.now() - A.introSeit });
  A.phase = 'e_wahl'; A.gezeigt = Date.now();
  zeigeKarte(true);
}
// Auftrag 86: nach „So machen wir es“ eigener Bildschirm „Deine Entscheidung zählt.“
function zeigeEntscheidungZaehlt() {
  ansicht = 'karte';
  const t = INH.texte[A.text], sk = styleVon(t.story), o = eOption();
  bodyStyle(sk);
  protokoll('lese_entscheidung_bestaetigt_gezeigt', { karte: A.nr, schluessel: A.e.schluessel });
  $app.innerHTML = `<div class="screen les st-${sk}${test() ? ' test' : ''}">
    <div class="top"><button class="ctl-t" data-act="start">‹ Start</button></div>
    <div class="e-intro">
      <h2 class="e-intro-titel">Deine Entscheidung zählt.</h2>
      <p class="e-satz">${esc(o.satz || o.text)}</p>
      <p>Die Geschichte geht jetzt so weiter.</p>
      ${A.lohnPlus > 0 ? `<span class="lohn">+${minTxt(A.lohnPlus)}</span>` : ''}
      <button class="weiter" data-act="eZaehltWeiter">Weiter</button>
    </div>
  </div>`;
  window.scrollTo(0, 0);
}
const eOption = () => { const t = INH.texte[A.text]; return t.entscheidung.optionen.find(o => o.wahl === A.e.wahl); };
function eZug() {
  const g = eOption().gruende;
  A.zug = KL.mischen([{ id: 'r0', t: g.richtig, richtig: true }, ...g.falsch.map((x, i) => ({ id: `f${i}`, t: x.t, richtig: false, f: i, hinweis: x.hinweis }))]);
  A.gezeigt = Date.now();
}
function eWahl(wahl) {
  const t = INH.texte[A.text], o = t.entscheidung.optionen.find(x => x.wahl === wahl);
  if (!o) return;
  A.e.wahl = wahl;
  A.e.q = { id: A.frage, typ: EN.TYP, frage: 'Warum? Welcher Grund steht im Text?', beleg: [o.beleg], belegSatz: o.belegSatz || [], belegHinweis: o.belegHinweis || '', merksatz: '' };
  A.e.lauf = { grundVersuche: 0, grundRichtig: false };
  A.versuch = 1; A.phase = 'frage'; A.belegHinweis = false; A.sperreBis = null; A.sperreWo = null; A.hinweis = null;
  eZug();
  zeigeKarte();
}
function eGrundAntwort(id) {
  const a = A.zug.find(x => x.id === id);
  if (!a) return;
  if (zuSchnellPruefen(a.richtig, id)) return;
  const ms = Date.now() - A.gezeigt;
  A.antwortGegeben = true;
  protokoll('lese_versuch', { karte: A.nr, versuch: A.versuch, gezeigt: A.zug.map(x => x.id), gewaehlt: id, richtig: a.richtig, ms, entscheidung: A.e.schluessel, wahl_e: A.e.wahl, ...nlFelder() });
  if (a.richtig) { A.e.lauf = { grundVersuche: A.versuch, grundRichtig: true }; return eNachGrund(); }
  if (A.versuch >= 2) { A.e.lauf = { grundVersuche: 2, grundRichtig: false }; A.phase = 'e_grundZeigen'; protokoll('lese_aufloesung', { karte: A.nr }); return zeigeKarte(); }
  A.hinweis = a.hinweis;
  if (ms < KL.SCHNELL_MS) { A.phase = 'stopp'; A.stoppBis = Date.now() + KL.STOPP_MS; protokoll('lese_lesestopp', { karte: A.nr, absatz: A.e.q.beleg[0] }); }
  else A.phase = 'hinweis';
  zeigeKarte();
}
// Nach dem Grund: „Wo steht das?“ (nicht bei Gerüst 1: dort ist der Absatz schon markiert)
function eNachGrund() {
  if (A.geruest === 1) return eNachBeleg();
  A.phase = 'beleg'; A.belegVersuch = 1; A.belegSeit = Date.now(); A.sperreWo = null; A.sperreBis = null; zeigeKarte();
}
function eNachBeleg() {
  A.e.lauf.belegHinweis = !!A.belegHinweis;
  if (!A.e.erst) A.e.erst = { ...A.e.lauf };
  A.phase = 'e_bestaetigen'; zeigeKarte();
}
function eBestaetigt() {
  letzteKarte = A.nr;
  const f = fs(), t = INH.texte[A.text], o = eOption(), erst = A.e.erst, lauf = A.e.lauf;
  const ms = Math.min(Date.now() - A.start, KL.KARTE_MAX_MS);
  A.ergebnis = EN.e1Ergebnis(erst);
  const roh = KL.lohnSek(A.ergebnis, false);
  const k = kasse(), vorher = heute().sek;
  const g = k ? LL.verdienen(k, heute(), roh, R(), { ms, neueFolge: false }) : { plus: 0, voll: false };
  A.lohnPlus = g.plus; A.vollJetzt = g.voll && vorher < LL.grenzeSek(R(), heute().tag);
  const jetzt = new Date().toISOString();
  entSerie(A.e.serie).offen[A.e.schluessel] = { wahl: o.wahl, t: jetzt, story: t.story, text: t.id, grund: o.gruende.richtig, grund_versuche: lauf.grundVersuche, grund_richtig: lauf.grundRichtig,
    beleg_richtig: A.geruest === 1 ? null : !lauf.belegHinweis, quelle: 'karte', geraet: S.geraetId };
  protokoll('lese_entscheidung', { serie: A.e.serie, schluessel: A.e.schluessel, story: t.story, text: t.id, wahl: o.wahl, grund_versuche: lauf.grundVersuche, grund_richtig: lauf.grundRichtig,
    beleg_richtig: A.geruest === 1 ? null : !lauf.belegHinweis, umentschieden: A.e.umentschieden, ms: Date.now() - A.start });
  const wechsel = KL.typNachKarte(f, EN.TYP, { erstUndBeleg: A.ergebnis === 'voll', leiter: A.ergebnis === 'aufloesung' });
  protokoll('lese_karte_ende', { karte: A.nr, frage: A.frage, entscheidung: A.e.schluessel, ergebnis: A.ergebnis, beleg_erst: A.geruest === 1 ? null : !erst.belegHinweis, lohn: g.plus, lohn_roh: roh,
    sekunden: Math.round(ms / 1000), nachgeschlagen: A.nachgeschlagen.length, ...(wechsel ? { typ_stufe: wechsel } : {}), typ_schritt: KL.typStand(f, EN.TYP).schritt });
  if (f.runde && f.runde.karten >= KL.RUNDE) protokoll('lese_runde', { aktion: 'ende', nr: f.runde.nr, karten: f.runde.karten });
  A.phase = 'fertig'; S.laufend = null;
  sichern();
  inhaltNeuRechnen();
  if (!test()) syncen();
  zeigeEntscheidungZaehlt();
}
function eTeil(q, t) {
  const e = t.entscheidung, o = A.e.wahl ? eOption() : null;
  switch (A.phase) {
    case 'e_wahl':
      return `<div class="e-kopf" data-ziel>Du entscheidest</div><div class="fr">${esc(e.frage)}</div><p class="e-klein">Keine Wahl ist falsch. Danach suchst du den Grund im Text.</p>
        ${e.optionen.map(x => `<button class="ant e-opt" data-act="eWahl" data-w="${esc(x.wahl)}">${esc(x.text)}</button>`).join('')}`;
    case 'e_grundZeigen':
      return `${eGewaehlt(o)}<div class="blatt" data-ziel><div class="t">Der Grund im Text:</div><p>${esc(o.gruende.richtig)}</p><button class="weiter" data-act="eGrundWeiter">Weiter</button></div>`;
    case 'e_bestaetigen':
      return `<div class="blatt ja e-bestaetigen" data-ziel><div class="t ja">Deine Entscheidung</div><p class="e-satz">${esc(o.satz || o.text)}</p><p>Weil: ${esc(o.gruende.richtig)}</p>
        <p class="e-klein">Danach gilt sie für die ganze Serie.</p>
        <button class="naechste-folge" data-act="eJa"><b>So machen wir es</b></button>
        <button class="wahl" data-act="eNein"><b>Noch einmal überlegen</b></button></div>`;
  }
  return null;
}
const eGewaehlt = (o) => o ? `<div class="e-gewaehlt">Du wählst: <b>${esc(o.satz || o.text)}</b></div>` : '';

// ---------- Nachfrage (Auftrag 77, C): fehlt eine Wahl, die schon einmal da war, nur kurz wählen und bestätigen ----------
let NF = null;
function zeigeNachfrage(w) {
  if (w) NF = { ...w, wahl: null, start: Date.now() };
  const t = NF && eText(NF);
  if (!t) return zeigeStart(false);
  const e = t.entscheidung, sk = styleVon(t.story), s = storyVon(t.story) || {};
  ansicht = 'nachfrage';
  bodyStyle(sk);
  const o = NF.wahl ? e.optionen.find(x => x.wahl === NF.wahl) : null;
  $app.innerHTML = `<div class="screen les st-${sk}">
    <div class="top"><button class="ctl-t" data-act="start">‹ Start</button></div>
    <div class="meta">${esc(s.titel || '')} · Folge ${t.beat}</div>
    <h2 class="les-titel">${esc(EN.wartetText(e))}</h2>
    ${o ? `<div class="blatt ja" data-ziel><div class="t ja">So geht die Geschichte weiter</div><p class="e-satz">${esc(o.satz || o.text)}</p>
        <button class="naechste-folge" data-act="nfJa"><b>Ja, genau so</b></button><button class="wahl" data-act="nfNein"><b>Nein, anders</b></button></div>`
      : `<p>Deine Wahl ist nicht mehr gespeichert. Weißt du noch, wie es war?</p><div class="fr">${esc(e.nachfrage || e.frage)}</div>
        ${e.optionen.map(x => `<button class="ant e-opt" data-act="nfWahl" data-w="${esc(x.wahl)}">${esc(x.satz || x.text)}</button>`).join('')}`}
  </div>`;
  window.scrollTo(0, 0);
}
function nachfrageFertig() {
  const t = eText(NF), jetzt = new Date().toISOString();
  entSerie(NF.serie).offen[NF.schluessel] = { wahl: NF.wahl, t: jetzt, story: t.story, text: t.id, grund: null, grund_versuche: 0, grund_richtig: null, beleg_richtig: null, quelle: 'nachfrage', geraet: S.geraetId };
  protokoll('lese_entscheidung_nachgefragt', { serie: NF.serie, schluessel: NF.schluessel, story: t.story, text: t.id, wahl: NF.wahl, ms: Date.now() - NF.start });
  const serie = NF.serie; NF = null;
  sichern(); inhaltNeuRechnen();
  if (!test()) syncen();
  zeigeKanal(serie);
}
// Einstieg „… wartet auf deine Entscheidung“ (Start, Kanalseite, „Nächste Folge“ nach der Entscheidungs-Folge)
function entscheidungOeffnen(serie, wahl) {
  const w = wartend().find(x => x.serie === serie);
  if (!w) return zeigeStart(false);
  if (w.art === 'nachfrage') return zeigeNachfrage(w);
  entscheidungStarten(w, wahl);
}

// Auftrag 66: laufende Karte merken, damit ein Abbruch (Start, App neu, im Hintergrund beendet) im Protokoll steht
function laufendMerken() {
  if (!A || A.phase === 'fertig') { if (S.laufend) { S.laufend = null; sichern(); } return; }
  S.laufend = { karte: A.nr, frage: A.frage, phase: absatzweiseLaeuft() ? 'lesen' : A.phase, versuch: A.versuch, start: A.start, zuletzt: Date.now(), hintergrund: !!(S.laufend && S.laufend.karte === A.nr && S.laufend.hintergrund) };
  sichern();
}
function abbruch(grund, l = S.laufend) {
  if (!l) return;
  protokoll('lese_karte_abbruch', { karte: l.karte, frage: l.frage, phase: l.phase, versuch: l.versuch, sekunden: Math.round(((grund === 'start' ? Date.now() : l.zuletzt) - l.start) / 1000), grund });
  S.laufend = null; sichern();
}
const satzHtml = (t, i, mark) => t.saetze[i].map((s, j) => {
  let h = esc(s);
  return mark && mark.includes(j) ? `<mark>${h}</mark>` : h;
}).join(' ');
// Beim Beleg-Schritt öffnen die Wörter kein Fenster: der Tipp zählt für den Absatz (Auftrag 62, Punkt 2)
function glossiert(html, glossar, tippbar = true) {
  for (const w of Object.keys(glossar || {})) {
    const e = esc(w).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    html = html.replace(new RegExp(`(^|[^\\wäöüÄÖÜß])(${e})(?=[^\\wäöüÄÖÜß]|$)`), tippbar ? `$1<button class="gl" data-act="gl" data-w="${esc(w)}">$2</button>` : '$1<span class="gl">$2</span>');
  }
  return html;
}
function zeigeKarte(nachOben = false, scrollen = true) {
  ansicht = 'karte';
  laufendMerken();
  const q = qAkt(), t = INH.texte[A.text], f = fs();
  const fo = KL.folgeVon(INH, t), s = storyVon(t.story) || {};
  const b = q ? q.beleg[0] : -1;
  const um = ['leiter1', 'leiter2', 'leiterHinweis', 'merksatz', 'stopp', 'aufloesung', 'belegMarkiert', 'e_grundZeigen'].includes(A.phase) || (A.geruest === 1 && A.phase !== 'fertig');
  const satzMark = ['leiter2', 'leiterHinweis', 'merksatz', 'aufloesung', 'e_grundZeigen'].includes(A.phase) ? q.belegSatz : null;
  const tippbar = A.phase === 'beleg' || A.phase === 'belegHinweis' || A.phase === 'belegMarkiert';
  const belegGesperrt = tippbar && A.sperreWo === belegKey() && A.sperreBis && Date.now() < A.sperreBis;   // Auftrag 84
  const sichtbar = absatzweiseLaeuft() ? A.abs.n : t.absaetze.length;   // Auftrag 86
  const absaetze = t.absaetze.slice(0, sichtbar).map((_, i) => {
    const cls = ['abs', i === b && um ? 'um' : '', i === b && (A.phase === 'stopp' || A.geruest === 1) ? 'mark' : '', tippbar ? 'tippbar' : '', belegGesperrt ? 'gesperrt' : '', A.phase === 'belegMarkiert' && i !== b ? 'aus' : ''].filter(Boolean).join(' ');
    const inner = glossiert(satzHtml(t, i, i === b ? satzMark : null), t.glossar, !tippbar);
    return tippbar ? `<div class="${cls}" data-act="absatz" data-i="${i}" data-abs="${i}" role="button" tabindex="0"><span class="nr">Absatz ${i + 1}</span>${inner}</div>` : `<p class="${cls}" data-abs="${i}"><span class="nr">Absatz ${i + 1}</span>${inner}</p>`;
  }).join('');
  const sk = styleVon(t.story), st = STYLES[sk] || { kasten: 'Fakten', orn: '' };
  bodyStyle(sk);
  const kasten = t.kasten && t.kasten.length ? `<div class="kas k-${sk}"><div class="kt">${esc(st.kasten)}</div>${t.kasten.map(([a, w]) => `<div class="kr"><span>${esc(a)}</span><b>${esc(w)}</b></div>`).join('')}</div>` : '';
  const bild = t.bild ? `<figure class="${t.bild.glatt ? '' : 'pixel'}"><div class="rahmen r-${sk}"><img data-datei="${esc(t.bild.datei)}" alt="${esc(t.bild.alt || '')}"></div><figcaption>${esc(t.bild.quelle || '')}</figcaption></figure>` : '';
  const ersterText = !t.bisher;
  const tipp = !f.nachschlagTipp && Object.keys(t.glossar || {}).length ? `<div class="tipp"><b>Tipp:</b> Wörter mit gestrichelter Linie kannst du antippen. Dann siehst du, was sie bedeuten.<br><button class="ctl-t" data-act="tippOk">Alles klar</button></div>` : '';
  if (tipp && !A.tippGezeigt) { A.tippGezeigt = true; protokoll('lese_tipp', { aktion: 'gezeigt', karte: A.nr }); }
  const dots = Array.from({ length: KL.RUNDE }, (_, i) => `<i class="${i < A.platz ? 'an' : ''}"></i>`).join('');
  const ohneZeit = heute().sek >= LL.grenzeSek(R(), heute().tag);
  $app.innerHTML = `<div class="screen les st-${sk}${test() ? ' test' : ''}">
    <div class="top"><button class="ctl-t" data-act="start">‹ Start</button>${ohneZeit ? '<span class="ohnezeit">ohne Zeit</span>' : ''}<span class="dots">${dots}<span>Karte ${A.platz} von ${KL.RUNDE}</span></span></div>
    ${tipp}
    ${ersterText ? `<div class="shead">${iconHtml(t.story, true)}<span class="st">${esc(s.titel || '')}</span></div>` : ''}
    ${A.anders ? `<div class="anders-kopf"><b>Der andere Weg</b>${esc(wahlSatz(A.anders.schluessel, A.anders.wahl))}</div>` : ''}
    <div class="meta">Folge ${fo.x} von ${fo.y}<span class="badge">${s.art === 'wahr' ? 'Wahr' : 'Erfunden'}</span></div>
    ${s.vorlage && s.art !== 'wahr' ? `<div class="vorlage">${esc(s.vorlage)}</div>` : ''}
    ${t.bisher ? `<div class="bis b-${sk}">${iconHtml(t.story, false)}<div><b>Bisher:</b> ${esc(t.bisher)}</div></div>` : ''}
    <h2 class="les-titel">${esc(t.titel)}</h2>
    ${st.orn ? `<div class="trenner" aria-hidden="true">${st.orn}</div>` : ''}
    ${bild}${absaetze}${absatzweiseLaeuft() ? '' : kasten}
    ${absatzweiseLaeuft() ? weiterLesenHtml() : frageTeil(q, t)}
  </div>`;
  bilderEinsetzen();
  if (nachOben || scrollen) nlAppScroll();
  if (nachOben) window.scrollTo(0, 0);
  else if (scrollen) { const z = document.querySelector('[data-ziel]'); if (z) z.scrollIntoView({ block: 'nearest', behavior: 'smooth' }); }
  if (A.phase === 'stopp') stoppBalken();
  if (absatzweiseLaeuft()) absatzKnopf();
  gelesenBeobachten();
  nlBeobachten();
}
function weiterLesenHtml() {
  const letzter = A.abs.n >= A.abs.gesamt, frei = A.abs.akt && Date.now() >= A.abs.akt.bis;
  return `<button class="weiter weiter-lesen${frei ? ' frei' : ''}" id="weiter-lesen" data-act="weiterLesen"${frei ? '' : ' disabled'}><i aria-hidden="true"></i><span>${letzter ? 'Zur Frage' : 'Weiter lesen'}</span></button>`;
}
// ---------- Nachlesen messen (Wunsch Vater 13.12.) ----------
// Seit der Frage bzw. der letzten Antwort: welche Absätze mindestens 1 s im Bild waren (mindestens zur Hälfte oder das halbe Bild füllend)
// und wie oft nach oben gescrollt wurde (Bewegung von mindestens 80 px; Scrollen durch die App zählt nicht).
// Beim Lesen (absatzweise) zählt das Hochscrollen bis „Zur Frage“ und steht in lese_text_fertig.
const NL_MS = 1000, NL_PX = 80;
let nlBeob = null;
const nlNeu = () => ({ ms: {}, sicht: {}, hoch: 0, hochPx: 0, ign: 0 });
function nlStand() { if (A && !A.nl) A.nl = nlNeu(); return A && A.nl; }
function nlFlush() {
  const n = A && A.nl; if (!n) return;
  const jetzt = Date.now();
  for (const [i, t0] of Object.entries(n.sicht)) { n.ms[i] = (n.ms[i] || 0) + jetzt - t0; n.sicht[i] = jetzt; }
}
// Felder für das Protokoll; danach neu zählen
function nlFelder() {
  const n = nlStand(); if (!n) return {};
  nlFlush();
  const gesehen = Object.entries(n.ms).filter(([, ms]) => ms >= NL_MS).map(([i]) => Number(i)).sort((a, b) => a - b);
  const r = { hoch_mal: n.hoch, hoch_px: Math.round(n.hochPx), nachgelesen: gesehen };
  const sicht = n.sicht; A.nl = nlNeu(); for (const i of Object.keys(sicht)) A.nl.sicht[i] = Date.now();
  return r;
}
function nlBeobachten() {
  if (nlBeob) { nlFlush(); nlBeob.disconnect(); nlBeob = null; }
  if (!A || A.phase === 'fertig' || typeof IntersectionObserver === 'undefined') return;
  const n = nlStand(); n.sicht = {};
  nlBeob = new IntersectionObserver((eintraege) => {
    const m = A && A.nl; if (!m) return;
    for (const e of eintraege) {
      const i = e.target.dataset.abs, an = e.isIntersecting && (e.intersectionRatio >= 0.5 || e.intersectionRect.height >= 0.5 * window.innerHeight);
      if (an && m.sicht[i] == null) m.sicht[i] = Date.now();
      else if (!an && m.sicht[i] != null) { m.ms[i] = (m.ms[i] || 0) + Date.now() - m.sicht[i]; delete m.sicht[i]; }
    }
  }, { threshold: [0, 0.25, 0.5, 0.75, 1] });
  document.querySelectorAll('[data-abs]').forEach(el => nlBeob.observe(el));
}
let nlY = window.scrollY, nlZug = 0, nlTimer = null;
window.addEventListener('scroll', () => {
  const y = window.scrollY, d = nlY - y; nlY = y;
  const n = ansicht === 'karte' && A && A.phase !== 'fertig' ? nlStand() : null;
  if (!n || Date.now() < n.ign) { nlZug = 0; return; }
  if (d > 0) { nlZug += d; n.hochPx += d; }
  clearTimeout(nlTimer);
  nlTimer = setTimeout(() => { if (nlZug >= NL_PX && A && A.nl) A.nl.hoch += 1; nlZug = 0; }, 250);
}, { passive: true });
// Scrollen durch die App (zur Frage, nach oben) nicht mitzählen
function nlAppScroll() { const n = nlStand(); if (n) n.ign = Date.now() + 900; }

// Auftrag 66 („gut“): bis zu welchem Absatz der Text vor der ersten Antwort zu sehen war (mindestens zur Hälfte im Bild oder das halbe Bild füllend)
let absBeob = null;
function gelesenBeobachten() {
  if (absBeob) { absBeob.disconnect(); absBeob = null; }
  if (!A || A.phase !== 'frage' || A.versuch !== 1 || A.gelesenGeloggt || typeof IntersectionObserver === 'undefined') return;
  if (A.absMax == null) A.absMax = -1;
  absBeob = new IntersectionObserver((eintraege) => {
    // gesehen: mindestens zur Hälfte im Bild, oder (lange Absätze) mindestens das halbe Bild füllt
    for (const e of eintraege) if (e.isIntersecting && A && (e.intersectionRatio >= 0.5 || e.intersectionRect.height >= 0.5 * window.innerHeight)) A.absMax = Math.max(A.absMax, Number(e.target.dataset.abs));
  }, { threshold: [0, 0.1, 0.2, 0.3, 0.4, 0.5, 0.75, 1] });
  document.querySelectorAll('[data-abs]').forEach(el => absBeob.observe(el));
}
// Auftrag 76: Lesezeit nach einem Fehler (2./3. Versuch, Zwischenfragen der Leiter).
// Eine falsche Antwort in den ersten 3 s ab dem Zeigen zählt nicht; Hinweis über den Antworten, dann 3 s Sperre für falsche Antworten.
// Tippen in der Sperre wird nicht protokolliert und verlängert sie nicht. Eine richtige Antwort zählt immer. Je Schritt nur einmal.
function zuSchnellWo() {
  if (A.phase === 'frage' && A.versuch >= 2) return 'versuch' + A.versuch;
  if (A.phase === 'leiter1' || A.phase === 'leiter2') return 'zf' + (A.zfNr + 1);
  return null;
}
function zuSchnellPruefen(richtig, gewaehlt) {
  const wo = zuSchnellWo();
  if (!wo || richtig) return false;
  if (A.sperreBis && A.sperreWo === wo) return Date.now() < A.sperreBis; // in der Sperre: nichts protokollieren
  const ms = Date.now() - A.gezeigt;
  if (ms >= KL.SCHNELL_MS) return false;
  A.sperreWo = wo; A.sperreBis = Date.now() + KL.SCHNELL_MS;
  protokoll('lese_zu_schnell', { karte: A.nr, wo, gewaehlt, ms });
  zeigeKarte();
  setTimeout(() => { if (A && A.sperreWo === wo && ansicht === 'karte') zeigeKarte(); }, KL.SCHNELL_MS + 50);
  return true;
}
function zuSchnellHtml(wo, q) {
  if (!A.sperreBis || A.sperreWo !== wo) return '';
  const zu = Date.now() < A.sperreBis;
  const text = wo === 'versuch2' ? `<b>Lies den Hinweis noch einmal. Dann wähle.</b>${A.hinweis ? `<br>${esc(A.hinweis)}` : ''}`
    : wo === 'versuch3' ? `<b>Lies den Merksatz noch einmal. Dann wähle.</b><br>${esc(q.merksatz || '')}`
    : wo === 'zf1' ? '<b>Lies den markierten Absatz noch einmal.</b>' : '<b>Lies den markierten Satz noch einmal.</b>';
  return `<div class="zu-schnell${zu ? ' sperre' : ''}" role="status">${text}</div>`;
}
function frageTeil(q, t) {
  if (A.e) { const h = eTeil(q, t); if (h != null) return h; }
  const b = q.beleg[0] + 1;
  const wo = zuSchnellWo(), gesperrt = !!(wo && A.sperreWo === wo && A.sperreBis && Date.now() < A.sperreBis);
  const ant = (liste, act) => `${zuSchnellHtml(wo, q)}${liste.map(a => `<button class="ant${gesperrt ? ' gesperrt' : ''}" data-act="${act}" data-id="${a.id}">${esc(a.t)}</button>`).join('')}`;
  const frage = `${A.e ? eGewaehlt(eOption()) : ''}${A.imText > 1 ? `<div class="frage-nr" data-ziel>Frage ${A.imText} zum Text</div>` : ''}<div class="fr"${A.imText > 1 ? '' : ' data-ziel'}>${esc(q.frage)}</div>`;
  switch (A.phase) {
    case 'frage':
      return `${A.geruest === 2 && A.versuch === 1 ? `<p class="gerust">${A.e ? 'Der Grund steht' : 'Die Antwort steckt'} in Absatz ${b}.</p>` : ''}${frage}${ant(A.zug, 'antwort')}`;
    case 'hinweis':
      return `${frage}<div class="blatt nn" data-ziel><div class="t nn">Noch nicht.</div><p>${esc(A.hinweis)}</p><button class="weiter" data-act="verstanden">Verstanden</button></div>`;
    case 'stopp':
      return `${frage}<div class="blatt nn" data-ziel><div class="t nn">Noch nicht.</div><p>${esc(A.hinweis)}</p>${/\bLies\b/.test(A.hinweis) ? '' : `<p><b>Lies Absatz ${b} noch einmal.</b></p>`}<div class="ruhe"><i id="stopp-balken"></i></div><button class="weiter" data-act="verstanden" id="stopp-weiter" disabled>Weiter</button></div>`;
    case 'leiter1': case 'leiter2': {
      const zf = q.zf[A.zfNr];
      if (!A.zfOpts || A.zfOpts.nr !== A.zfNr) A.zfOpts = { nr: A.zfNr, liste: KL.mischen([{ id: 'ja', t: zf.richtig }, { id: 'nein', t: zf.falsch }]) };
      const opts = A.zfOpts.liste;
      return `${frage}<div class="blatt" data-ziel><div class="t">${A.phase === 'leiter1' ? 'Wir suchen zusammen.' : 'Lies den markierten Satz.'}</div>${A.phase === 'leiter1' ? `<p>${esc(q.eingrenzen)}</p>` : ''}<p><b>${esc(zf.frage)}</b></p>${ant(opts, 'zf')}</div>`;
    }
    case 'leiterHinweis':
      return `${frage}<div class="blatt nn" data-ziel><div class="t nn">Noch nicht.</div><p>${esc(q.zf[A.zfNr].hinweis)}</p><button class="weiter" data-act="leiterWeiter">Weiter</button></div>`;
    case 'merksatz':
      return `${frage}<div class="blatt ja" data-ziel><div class="t">Merk dir:</div><p>${esc(q.merksatz)}</p><button class="weiter" data-act="merksatzWeiter">Zur Frage</button></div>`;
    case 'beleg':
      return `${frage}<div class="blatt ja" data-ziel><div class="t ja">Richtig!</div><p><b>Wo steht das? Tippe den Absatz an.</b></p>${belegZuSchnellHtml()}</div>`;
    case 'belegHinweis':
      return `${frage}<div class="blatt nn" data-ziel><div class="t nn">Noch nicht.</div><p>${esc(q.belegHinweis)}</p><p><b>Tippe den Absatz an.</b></p>${belegZuSchnellHtml()}</div>`;
    case 'belegMarkiert':
      return `${frage}<div class="blatt" data-ziel><p>${esc(q.belegHinweis)}</p><p><b>Er ist markiert. Tippe ihn an.</b></p></div>`;
    case 'aufloesung':
      return `${frage}<div class="blatt" data-ziel><div class="t">Hier steht es: Absatz ${b}.</div><p>Das heißt: ${esc(q.aufloesung)}</p><button class="weiter" data-act="aufloesungWeiter">Weiter</button></div>`;
    case 'fertig': return endeTeil(q, t);
  }
  return '';
}
function endeTeil(q, t) {
  const f = fs();
  const lohn = A.lohnPlus > 0 ? `<span class="lohn">+${minTxt(A.lohnPlus)}</span>` : (A.ergebnis === 'voll' || A.ergebnis === 'hinweis') ? '<span class="lohn aus">ohne Zeit</span>' : '';
  const eo = A.e ? eOption() : null;
  const kopf = eo ? `<div class="blatt ja" data-ziel style="position:static"><div class="t ja">Entschieden!</div><p class="e-satz">${esc(eo.satz || eo.text)}</p>${lohn}</div>`
    : A.ergebnis === 'aufloesung' ? `<div class="blatt" data-ziel style="position:static"><div class="t">Diese Karte kommt später noch einmal.</div><p>Lies jetzt etwas anderes.</p></div>`
    : A.ergebnis === 'leiter' ? `<div class="blatt ja" data-ziel style="position:static"><div class="t ja">Geschafft!</div><p>Diese Karte kommt später noch einmal.</p></div>`
    : `<div class="blatt ja" data-ziel style="position:static"><div class="t ja">Geschafft!</div>${lohn}</div>`;
  const voll = A.vollJetzt ? `<div class="tipp"><b>Für heute ist deine Lese-Zeit voll.</b><br>Weiterlesen geht. Es bringt heute aber keine Zeit mehr.${LL.matheHeute(S.kasse && S.kasse.fremd, W().bildschirm, heute().tag).frei > 0 && !test() ? '<br><span class="gedaempft">In Mathe ist heute noch Zeit frei.</span>' : ''}</div>` : '';
  if (A.fb) return `${kopf}<div class="fb" data-ziel><div class="fr">Das war die letzte Folge. Wie soll es weitergehen?</div>
    ${['gleich', 'art', 'anders'].map(k => `<button class="ant" data-act="storyFb" data-a="${k}">${esc(A.fb[k])}</button>`).join('')}
    <button class="weissnicht" data-act="storyFb" data-a="weiss_nicht">Weiß nicht</button></div>`;
  if (A.fbFrei) return `${kopf}<div class="fb" data-ziel><div class="fr">Danke! Willst du noch etwas sagen?</div>
    <label class="fb-frei"><span>Schreib es hier. Das ist freiwillig.</span>
      <textarea id="fb-frei" rows="4" maxlength="500" placeholder="Was war gut? Was nicht?"></textarea></label>
    <button class="ant fb-senden" data-act="fbFreiSenden">Abschicken</button>
    <button class="weissnicht" data-act="fbFreiWeg">Nein, weiter</button></div>`;
  const rundeFertig = f.runde && f.runde.karten >= KL.RUNDE ? `<div class="runde-fertig"><b>Runde geschafft!</b> 5 von 5 Karten.</div>` : '';
  // Auftrag 77: der andere Weg hat seine eigene Folge ohne Kette; nach der Entscheidungs-Folge kommt erst die Entscheidung
  if (A.anders) return kopf + voll + rundeFertig + andersEnde(t);
  const wt = !A.e && wartend().find(x => x.text === t.id);
  if (wt) {
    const noch = KL.nochEine(INH, f, A.text);
    return `${kopf}${voll}${rundeFertig}
      <button class="naechste-folge" data-act="entscheidung" data-s="${esc(wt.serie)}" data-ziel><b>Nächste Folge</b><span>Vorher entscheidest du, wie es weitergeht.</span></button>
      ${noch ? `<button class="wahl" data-act="nochEine"><b>Noch eine Frage zum Text</b>Der Text bleibt stehen.</button>` : ''}
      <button class="btn" data-act="start">Zum Start</button>`;
  }
  const weiter = A.ergebnis !== 'aufloesung' || A.e ? KL.weiterText(INH, f, t) : null;
  const noch = A.ergebnis !== 'aufloesung' || A.e ? KL.nochEine(INH, f, A.text) : null;
  const letzte = weiter == null && t.beat === KL.folgeVon(INH, t).y;
  // Nach der letzten offenen Folge springt „weiter“ zurück an eine frühere Folge mit offenen Fragen: dann nicht „Wie geht es weiter?“
  const zurueckInStory = !!weiter && (weiter.beat < t.beat || (weiter.beat === t.beat && (weiter.teil || 0) < (t.teil || 0)));
  const andere = KL.andere(INH, f, A.story);
  // Auftrag 67: nach der letzten Folge die nächste Geschichte ankündigen (nur wenn sie noch gesperrt ist)
  const morgen = t.beat === KL.folgeVon(INH, t).y ? KL.demnaechst(INH_ALLE, f, heute().tag).find(x => x.story.nach === t.story) : null;
  if (morgen) morgenMelden(morgen.story.id, 'ende');
  if (!weiter && !andere.length && !A.engpass) { A.engpass = true; protokoll('lese_engpass', { story: A.story }); }
  // Entscheidung 68: nach der Folge die Playlist der Staffel; „Nächste Folge“ ist der leichteste Weg, nichts anderes lenkt ab
  const sr = serieZu(t.story), stt = staffelText(sr, storyVon(t.story) || {});
  const folgen = KL.folgenStand(INH, f, t.story), y = KL.folgeVon(INH, t).y, gel = folgen.filter(x => x.gelesen).length;
  const i = Math.max(0, folgen.findIndex(x => x.beat === t.beat));
  const playlist = weiter && !zurueckInStory ? `<section class="playlist" data-ziel><div class="pl-kopf"><b>${esc((storyVon(t.story) || {}).titel || '')}</b><small>${esc(sr && sr.staffeln.length > 1 ? sr.titel + ' · ' + stt : sr ? sr.titel : '')} · ${gel}/${y}</small></div>
      ${folgen.slice(Math.max(0, i - 1), i + 3).map(x => `<div class="pl-folge${x.beat === t.beat ? ' eben' : ''}${x.beat === weiter.beat ? ' naechste' : ''}">${nrOderSchloss(x, t.story, sr, f)}<span class="ti"><b>${esc(x.titel)}</b><small>${x.beat === t.beat ? 'eben gelesen' : x.beat === weiter.beat ? 'als Nächstes' : x.gelesen ? '✓ gelesen' : 'offen'}</small></span><span class="st">${x.gelesen ? '✓' : x.beat === weiter.beat ? '›' : ''}</span></div>`).join('')}
    </section>` : '';
  return `${kopf}${voll}${rundeFertig}
    ${playlist}
    ${weiter ? (zurueckInStory
      ? `<button class="wahl" data-act="weiter"><b>Neue Fragen zu ${esc((storyVon(t.story) || {}).titel || 'dieser Geschichte')}</b>Zurück zu Folge ${weiter.beat}${weiter.titel ? ': ' + esc(weiter.titel) : ''}</button>`
      : `<button class="naechste-folge" data-act="weiter"><b>Nächste Folge ${weiter.beat}: ${esc(weiter.titel || '')}</b>${letzte ? '' : `<span>${esc(t.teaser || '')}</span>`}</button>`) : ''}
    ${noch ? `<button class="wahl" data-act="nochEine"><b>Noch eine Frage zum Text</b>Der Text bleibt stehen.</button>` : ''}
    ${morgen ? `<section class="morgen-kasten"><div class="morgen-kopf">${esc(amText(morgen.am))}: <b>${esc(morgen.story.titel)}</b></div>
      <div class="mini">${iconHtml(morgen.story.id, false)}<span>${esc(morgen.story.kurz || '')}</span></div>${t.teaser ? `<p class="morgen-teaser">${esc(t.teaser)}</p>` : ''}</section>`
      : letzte && t.teaser ? `<p class="gedaempft">${esc(t.teaser)}</p>` : ''}
    ${t.beat === KL.folgeVon(INH, t).y ? andereWegeHtml(t.story) : ''}
    ${andere.length && !weiter ? `<p class="wahl-kopf"><b>${morgen ? 'Bis dahin: andere Geschichten' : 'Etwas anderes'}</b></p>${andere.map(s => `<button class="wahl" data-act="storyWahl" data-s="${esc(s.id)}"><span class="mini">${iconHtml(s.id, false)}<span><b>${esc(s.titel)}</b>${neuMarke(s.id)}${esc(s.kurz || '')}</span></span></button>`).join('')}`
      : (!weiter ? '<p>Neue Folgen kommen bald.</p>' : '')}
    <button class="btn" data-act="start">Zum Start</button>`;
}
// Nachtrag 77b (alle Serien, nur Optik): Folgen, vor denen in der Serie noch eine ungelesene Folge liegt, zeigen ein Schloss
const SCHLOSS = '<svg class="schloss" viewBox="0 0 16 18" width="14" height="16" aria-label="Davor fehlt noch eine Folge"><path d="M4 8V5.5a4 4 0 0 1 8 0V8" fill="none" stroke="currentColor" stroke-width="2"/><rect x="1.5" y="8" width="13" height="9" rx="2" fill="currentColor"/></svg>';
function nrOderSchloss(fo, story, sr, f) {
  const zu = sr && !fo.gelesen && KL.lueckeVor(INH, f, sr, story, fo.beat);
  return `<span class="nr${zu ? ' zu' : ''}">${zu ? SCHLOSS : fo.beat}</span>`;
}
// Zeile „… wartet auf deine Entscheidung“ in der Folgenliste (statt der ausgeblendeten Folgen)
function wartetZeile(story) {
  const o = INH_ALLE && Object.values(INH_ALLE.offen || {}).find(x => x.story === story);
  if (!o) return '';
  const w = wartend().find(x => x.text === o.text), t = eText(o);
  const inner = `<span class="nr zu">?</span><span class="ti"><b>${esc(EN.wartetText(t && t.entscheidung))}</b><small>${w ? 'Jetzt entscheiden' : `Nach Folge ${t ? t.beat : ''} entscheidest du, wie es weitergeht.`}</small></span>${w ? '<em class="jetzt">›</em>' : ''}`;
  return w ? `<button class="tv-folge wartet" data-act="entscheidung" data-s="${esc(w.serie)}">${inner}</button>` : `<div class="tv-folge wartet">${inner}</div>`;
}
// „Was wäre gewesen?“ (77b): nach der letzten Folge der Staffel, danach dauerhaft auf der Kanalseite
function andereWegeHtml(story, kanal = false) {
  if (!BASIS) return '';
  const f = fs(), l = EN.andereWege(BASIS, wahlen(), story);
  if (!l.length) return '';
  const tag = heute().tag;
  f.andersAngeboten = f.andersAngeboten || {};
  const knoepfe = l.map(x => {
    const k = `${x.schluessel}|${x.wahl}`;
    if (f.andersAngeboten[k] !== tag) { f.andersAngeboten[k] = tag; protokoll('lese_anderer_weg', { serie: x.serie, story, schluessel: x.schluessel, wahl: x.wahl, aktion: 'angeboten' }); }
    const gel = x.texte.filter(id => f.gelesen[id]).length, offen = x.texte.some(id => INH.texte[id] && KL.frageFuer(INH, f, id));
    const inner = `<b>Der andere Weg: ${esc(x.satz)}</b>${gel ? `${gel} von ${x.texte.length} ${x.texte.length === 1 ? 'Folge' : 'Folgen'} gelesen` : `${x.texte.length} ${x.texte.length === 1 ? 'Folge' : 'Folgen'}`}`;
    return offen ? `<button class="${kanal ? 'tv-anders' : 'wahl'}" data-act="andererWeg" data-serie="${esc(x.serie)}" data-k="${esc(x.schluessel)}" data-w="${esc(x.wahl)}">${inner}</button>` : `<div class="${kanal ? 'tv-anders' : 'wahl'} fertig">${inner} ✓</div>`;
  }).join('');
  sichern();
  return `<p class="${kanal ? 'tv-ueber' : 'wahl-kopf'}"><b>Was wäre gewesen?</b></p>${kanal ? '' : '<p class="gedaempft">Lies, wie es anders gekommen wäre. Deine Entscheidung bleibt.</p>'}${knoepfe}`;
}
// Ende einer Folge auf dem anderen Weg: nächste Folge dieses Wegs oder zurück
function andersEnde(t) {
  const f = fs(), a = t.anders;
  const naechste = Object.values(INH.texte).filter(x => x.anders && x.anders.schluessel === a.schluessel && x.anders.wahl === a.wahl && x.anders.serie === a.serie && x.id !== t.id && KL.frageFuer(INH, f, x.id))
    .sort((x, y) => x.beat - y.beat || (x.teil || 0) - (y.teil || 0))[0];
  const noch = KL.nochEine(INH, f, t.id);
  return `${naechste ? `<button class="naechste-folge" data-act="andererWeg" data-serie="${esc(a.serie)}" data-k="${esc(a.schluessel)}" data-w="${esc(a.wahl)}"><b>Weiter auf dem anderen Weg: Folge ${naechste.beat}</b><span>${esc(naechste.titel || '')}</span></button>` : '<p><b>Das war der andere Weg.</b> Deine Entscheidung bleibt, wie sie ist.</p>'}
    ${noch ? `<button class="wahl" data-act="nochEine"><b>Noch eine Frage zum Text</b>Der Text bleibt stehen.</button>` : ''}
    <button class="wahl" data-act="kanal" data-s="${esc(a.serie)}"><b>Zur Serie</b></button>
    <button class="btn" data-act="start">Zum Start</button>`;
}
let stoppTimer = null;
function stoppBalken() {
  const bar = document.getElementById('stopp-balken'), knopf = document.getElementById('stopp-weiter');
  const bis = A.stoppBis;
  clearInterval(stoppTimer);
  stoppTimer = setInterval(() => {
    const rest = bis - Date.now();
    if (bar) bar.style.width = `${Math.min(100, 100 - (rest / KL.STOPP_MS) * 100)}%`;
    if (rest <= 0) { clearInterval(stoppTimer); if (knopf) knopf.disabled = false; }
  }, 100);
}
// Antwort auf die Hauptfrage
function antworten(id) {
  if (A.e) return eGrundAntwort(id);
  const q = INH.fragen[A.frage];
  const a = A.zug.find(x => x.id === id);
  if (!a) return;
  if (zuSchnellPruefen(a.richtig, id)) return;
  const ms = Date.now() - A.gezeigt;
  A.antwortGegeben = true;
  if (A.versuch === 1 && !A.gelesenGeloggt) {
    A.gelesenGeloggt = true;
    protokoll('lese_gelesen_bis', { karte: A.nr, absatz_max: A.absMax ?? null, absaetze: INH.texte[A.text].absaetze.length, beleg: q.beleg[0], ms_bis_antwort: Date.now() - A.start });
  }
  protokoll('lese_versuch', { karte: A.nr, versuch: A.versuch, gezeigt: A.zug.map(x => x.id), gewaehlt: id, richtig: a.richtig, ...(a.richtig ? {} : { fehlertyp: q.falsch[a.f].fehlertyp }), ms, abstand: A.zugAbstand, wortfallen: A.zugWortfallen, ...nlFelder() });
  if (a.richtig) {
    A.ergebnis = A.versuch === 1 ? 'voll' : A.versuch === 2 ? 'hinweis' : 'leiter';
    if (A.geruest === 1 || A.versuch === 3) return karteFertig();
    A.phase = 'beleg'; A.belegVersuch = 1; A.belegSeit = Date.now(); A.sperreWo = null; A.sperreBis = null; return zeigeKarte();
  }
  if (A.versuch >= 3) { A.phase = 'aufloesung'; A.ergebnis = 'aufloesung'; protokoll('lese_aufloesung', { karte: A.nr }); return zeigeKarte(); }
  A.hinweis = q.falsch[a.f].hinweis;
  if (A.versuch === 2) { A.leiter = true; A.phase = 'leiter1'; A.zfNr = 0; protokoll('lese_leiter', { karte: A.nr, stufe: 'absatz' }); A.gezeigt = Date.now(); return zeigeKarte(); }
  if (ms < KL.SCHNELL_MS) { A.phase = 'stopp'; A.stoppBis = Date.now() + KL.STOPP_MS; protokoll('lese_lesestopp', { karte: A.nr, absatz: q.beleg[0] }); }
  else A.phase = 'hinweis';
  zeigeKarte();
}
function naechsterVersuch(abstand) {
  A.versuch += 1; A.phase = 'frage';
  if (A.e) { eZug(); return zeigeKarte(); }
  neuZiehen(abstand);
  zeigeKarte();
}
function zfAntwort(ok) {
  const zf = INH.fragen[A.frage].zf[A.zfNr];
  if (zuSchnellPruefen(ok, ok ? 'ja' : 'nein')) return;
  protokoll('lese_zf', { karte: A.nr, nr: A.zfNr + 1, richtig: ok, ms: Date.now() - A.gezeigt, ...nlFelder() });
  if (ok) { A.phase = 'merksatz'; return zeigeKarte(); }
  if (A.zfNr === 0) { A.phase = 'leiterHinweis'; return zeigeKarte(); }
  A.phase = 'leiterHinweis'; A.zfZweiterFehler = true; zeigeKarte();
  void zf;
}
function belegAntwort(i) {
  const q = qAkt();
  const ok = i === q.beleg[0];
  if (A.phase === 'belegMarkiert' && !ok) return;
  if (!ok && belegZuSchnell(i)) return;
  protokoll('lese_beleg', { karte: A.nr, versuch: A.belegVersuch, absatz: i, richtig: ok, ...(A.e ? { entscheidung: A.e.schluessel } : {}), ...nlFelder() });
  if (ok) return A.e ? eNachBeleg() : karteFertig();
  A.belegHinweis = true;
  if (A.belegVersuch === 1) { A.belegVersuch = 2; A.phase = 'belegHinweis'; }
  else { A.belegVersuch = 3; A.phase = 'belegMarkiert'; }
  A.belegSeit = Date.now();
  zeigeKarte();
}
// Auftrag 84: Lesezeit beim Beleg-Schritt „Wo steht das?“ (auch in der Entscheidungskarte).
// Ein falscher Tipp in den ersten 3 s ab dem Zeigen des Schritts (bzw. des Hinweises/der Markierung danach) zählt nicht:
// Hinweis „Lies den Absatz, bevor du tippst.“, dann 3 s Sperre für falsche Tipps. Je Tipp-Stelle nur einmal; ein richtiger Tipp zählt immer.
const belegKey = () => 'beleg#' + A.belegVersuch;
function belegZuSchnell(i) {
  const key = belegKey();
  if (A.sperreWo === key) return !!A.sperreBis && Date.now() < A.sperreBis;   // schon einmal hier: in der Sperre nichts protokollieren, danach zählt der Tipp
  const ms = Date.now() - (A.belegSeit || 0);
  if (!A.belegSeit || ms >= KL.SCHNELL_MS) return false;
  A.sperreWo = key; A.sperreBis = Date.now() + KL.SCHNELL_MS;
  protokoll('lese_zu_schnell', { karte: A.nr, wo: A.e ? 'e_beleg' : 'beleg', absatz: i, beleg_versuch: A.belegVersuch, ms });
  zeigeKarte();
  setTimeout(() => { if (A && A.sperreWo === key && ansicht === 'karte') zeigeKarte(); }, KL.SCHNELL_MS + 50);
  return true;
}
function belegZuSchnellHtml() {
  if (!A || A.sperreWo !== belegKey()) return '';
  const zu = A.sperreBis && Date.now() < A.sperreBis;
  return `<div class="zu-schnell${zu ? ' sperre' : ''}" role="status"><b>Lies den Absatz, bevor du tippst.</b></div>`;
}
function karteFertig() {
  letzteKarte = A.nr;
  const f = fs(), q = INH.fragen[A.frage];
  const ms = Math.min(Date.now() - A.start, KL.KARTE_MAX_MS);
  const k = kasse();
  const roh = KL.lohnSek(A.ergebnis, A.belegHinweis, KL.LOHN_SEK * (A.laengeF || 1));
  const vorher = heute().sek;
  const g = k ? LL.verdienen(k, heute(), roh, R(), { ms, neueFolge: !f.gelesen[A.text] }) : { plus: 0, voll: false };
  A.lohnPlus = g.plus; A.vollJetzt = g.voll && vorher < LL.grenzeSek(R(), heute().tag);
  if (A.anders && !f.gelesen[A.text]) protokoll('lese_anderer_weg', { serie: A.anders.serie, story: A.story, schluessel: A.anders.schluessel, wahl: A.anders.wahl, text: A.text, aktion: 'gelesen' });
  f.gelesen[A.text] = true;
  // Auftrag 67: Geschichte fertig, wenn die letzte Folge mit voll, hinweis oder leiter endet (Tag merken)
  { const tt = INH.texte[A.text]; if (!tt.anders && KL.FERTIG_ERGEBNIS.includes(A.ergebnis) && tt.beat === KL.folgeVon(INH, tt).y && !f.fertig[tt.story]) f.fertig[tt.story] = heute().tag; }
  A.fb = A.anders ? null : KL.abschlussFrage(INH, f, INH.texte[A.text]);
  if (A.fb) { A.fbSeit = Date.now(); protokoll('lese_story_feedback_gezeigt', { story: A.story, text: A.text }); }
  if (A.ergebnis === 'voll' || A.ergebnis === 'hinweis') { f.erledigt[q.id] = true; delete f.zurueck[q.id]; }
  else { f.zurueck[q.id] = { karte: A.nr, t: new Date().toISOString() }; protokoll('lese_zurueckgelegt', { karte: A.nr, frage: q.id }); }
  const erstUndBeleg = A.ergebnis === 'voll' && !A.belegHinweis;
  // Sichere Karten zählen nicht für Auf- und Abstieg (Auftrag 63)
  const wechsel = A.sicher ? 0 : KL.typNachKarte(f, q.typ, { erstUndBeleg, leiter: A.leiter });
  if (A.sicher && !f.typen[q.typ]) f.typen[q.typ] = { schritt: 1, hist: [] };
  protokoll('lese_karte_ende', { karte: A.nr, frage: q.id, ergebnis: A.ergebnis, beleg_erst: A.geruest === 1 ? null : !A.belegHinweis, lohn: g.plus, lohn_roh: roh, woerter: A.woerter ?? null, laenge_faktor: A.laengeF || 1, sekunden: Math.round(ms / 1000), nachgeschlagen: A.nachgeschlagen.length, ...(wechsel ? { typ_stufe: wechsel } : {}), typ_schritt: KL.typStand(f, q.typ).schritt });
  if (f.runde && f.runde.karten >= KL.RUNDE) protokoll('lese_runde', { aktion: 'ende', nr: f.runde.nr, karten: f.runde.karten });
  A.phase = 'fertig'; S.laufend = null;
  sichern();
  if (!test()) syncen();
  zeigeKarte();
}
// ---------- Kanalseite einer Serie (Entscheidung 68): Staffeln, die laufende klappt ihre Folgen auf ----------
let ansichtKanal = null, kanalAuf = null;
// Wunsch Eltern 21.11.: Fehlen vor der gewählten Folge noch Folgen der Serie (auch aus einer früheren Staffel),
// zeigt die App eine Warnung; weiter geht es nur mit der ersten fehlenden Folge (Eltern 21.11.: kein Überspringen). Gibt true zurück, wenn die Warnung kam.
let luecke = null;
function lueckePruefen(story, textId, wahl) {
  const sr = serieZu(story), f = fs();
  const t = textId ? INH.texte[textId] : KL.naechsterText(INH, f, story);
  if (!sr || !t) return false;
  const e = KL.lueckeVor(INH, f, sr, story, t.beat);
  if (!e) return false;
  luecke = { story, text: t.id, wahl, erste: e };
  protokoll('lese_luecke', { aktion: 'gezeigt', story, text: t.id, erste_story: e.story, erste_text: e.text });
  const stE = storyVon(e.story), sttE = staffelText(sr, stE), sttZ = staffelText(sr, storyVon(story));
  const titelE = (INH.texte[e.text] || {}).titel || '';
  const ziel = `${sttZ && e.story !== story ? sttZ + ', ' : ''}Folge ${t.beat}`;
  modal(`<h2 class="modal-titel">Dir fehlen noch Folgen</h2>
    <p>Du willst ${esc(ziel)} lesen. Davor fehlt noch ${esc(sttE && e.story !== story ? sttE + ', ' : '')}Folge ${e.beat}.</p>
    <p>Die Folgen bauen aufeinander auf. Deshalb geht es dort weiter.</p>
    <div class="luecke-knoepfe"><button class="btn btn-haupt" data-act="lueckeSpringen">Weiter mit Folge ${e.beat}<span class="unter">${esc([sr.titel, sttE, titelE].filter(Boolean).join(' · '))}</span></button></div>`);
  return true;
}
function zeigeKanal(serieId, auf) {
  const sr = SERIEN().find(x => x.id === serieId);
  if (!sr) return zeigeStart(false);
  if (ansichtKanal !== serieId) { ansichtKanal = serieId; kanalAuf = null; }
  bodyStyle('tv');
  ansicht = 'kanal';
  const f = fs(), tag = heute().tag;
  const weiter = KL.staffelWeiter(INH, f, sr);
  if (auf !== undefined) kanalAuf = auf;
  const offenId = kanalAuf ?? weiter ?? sr.staffeln.find(st => INH.stories.some(x => x.id === st.id))?.id ?? null;
  const folgenGesamt = sr.staffeln.reduce((n, st) => n + (st.folgen || 0), 0);
  let weiterKnopf = '';
  if (weiter) { const t = KL.naechsterText(INH, f, weiter), st = storyVon(weiter), stt = staffelText(sr, st); weiterKnopf = `<button class="tv-btn" data-act="kanalLesen" data-s="${esc(weiter)}"><span class="tv-play"></span>Weiterlesen: ${stt ? stt + ', ' : ''}Folge ${t.beat}</button>`; }
  const zeilen = sr.staffeln.map(st => {
    const stand = KL.staffelStand(INH_ALLE, INH, f, st.id, tag), stt = staffelText(sr, st);
    const kopf = `${stt}${stt && st.jahr ? ' · ' : ''}${st.jahr || ''}`;
    if (stand.art === 'gesperrt') {
      const txt = stand.am ? amText(stand.am) : 'Kommt danach';
      return `<div class="tv-staffel gesperrt"><span class="tv-st-bild">${bildImg(st.icon, 'tv-st-ic')}</span><div><small>${esc(kopf)}</small><b>${esc(st.titel)}</b><span class="tv-marke ${stand.am ? 'blau' : ''}">${stand.am ? '' : '<i class="tv-schloss"></i>'}${esc(txt)}</span></div></div>`;
    }
    const auf = st.id === offenId;
    const status = stand.art === 'fertig' ? `<span class="tv-ok">✓ alle ${stand.folgen} Folgen</span>` : stand.art === 'neu' ? `<span class="tv-marke${istNeu(st.id) ? ' neu' : ''}">${istNeu(st.id) ? 'Neu' : 'Noch nicht gelesen'}</span>` : `<span class="tv-bar"><i style="width:${Math.round(100 * stand.gelesen / Math.max(1, stand.folgen))}%"></i></span>`;
    const liste = auf ? `<div class="tv-folgen">${KL.folgenStand(INH, f, st.id).map(fo => {
      const tid = fo.texte.find(id => KL.frageFuer(INH, f, id));
      const st2 = fo.jetzt ? '<em class="jetzt">Jetzt ›</em>' : fo.gelesen && !fo.offen ? '<em class="ok">✓</em>' : fo.gelesen ? '<em>Frage offen</em>' : '<em>offen</em>';
      const inner = `${nrOderSchloss(fo, st.id, sr, f)}<span class="ti"><b>${esc(fo.titel)}</b><small>${fo.gelesen ? '✓ gelesen' : `${fo.texte.reduce((n, id) => n + Object.values(INH.fragen).filter(q => q.text === id).length, 0)} Fragen`}</small></span>${st2}`;
      return tid ? `<button class="tv-folge${fo.jetzt ? ' jetzt' : ''}" data-act="folge" data-s="${esc(st.id)}" data-t="${esc(tid)}">${inner}</button>` : `<div class="tv-folge fertig">${inner}</div>`;
    }).join('')}${wartetZeile(st.id)}${letzteGelesen(st.id) ? andereWegeHtml(st.id, true) : ''}</div>` : '';
    return `<button class="tv-staffel${auf ? ' auf' : ''}" data-act="staffelAuf" data-s="${esc(st.id)}"><span class="tv-st-bild">${bildImg(st.icon, 'tv-st-ic')}</span><div><small>${esc(kopf)}</small><b>${esc(st.titel)}</b>${status}</div><span class="tv-pfeil">${auf ? '⌃' : '⌄'}</span></button>${liste}`;
  }).join('');
  $app.innerHTML = `<div class="screen start tv kanal">
    <div class="tv-top"><button class="tv-zurueck" data-act="start" aria-label="Zurück zum Start">‹</button></div>
    <header class="tv-kanal-kopf">${bildImg(sr.bild, 'tv-av-gross')}<div><h2>${esc(sr.titel)}</h2>${sr.kurz ? `<small>${esc(sr.kurz)}</small>` : ''}<small>${sr.staffeln.length} ${sr.staffeln.length === 1 ? 'Staffel' : 'Staffeln'}${folgenGesamt ? ` · ${folgenGesamt} Folgen` : ''}</small></div></header>
    ${weiterKnopf}
    <p class="tv-ueber">${sr.staffeln.length > 1 ? 'Staffeln' : 'Folgen'}</p>
    <div class="tv-staffeln">${zeilen}</div>
  </div>`;
  bilderEinsetzen();
}
// Letzte Folge der Staffel hat eine fertige Karte (dann gibt es „Was wäre gewesen?“)
function letzteGelesen(story) {
  const fo = KL.folgenStand(INH, fs(), story), y = (storyVon(story) || {}).folgen || fo.length;
  return fo.some(x => x.beat === y && x.gelesen);
}
// „Etwas anderes“ vom Start aus
function zeigeWahl() {
  bodyStyle(null);
  ansicht = 'wahl';
  const f = fs();
  const liste = INH.stories.filter(s => KL.naechsterText(INH, f, s.id));
  if (!liste.length) protokoll('lese_engpass', { story: null });
  $app.innerHTML = `<div class="screen les">
    <div class="top"><button class="ctl-t" data-act="start">‹ Start</button></div>
    <h2 class="les-titel">Was willst du lesen?</h2>
    ${liste.map(s => { const t = KL.naechsterText(INH, f, s.id), fo = KL.folgeVon(INH, t); return `<button class="wahl" data-act="storyWahl" data-s="${esc(s.id)}"><span class="mini">${iconHtml(s.id, false)}<span><b>${esc(s.titel)}</b>${neuMarke(s.id)}${esc(s.kurz || '')}<span class="gedaempft block">Folge ${fo.x} von ${fo.y}</span></span></span></button>`; }).join('') || '<p>Gerade sind alle Geschichten gelesen. Neue Folgen kommen bald.</p>'}
  </div>`;
  bilderEinsetzen();
}
function lesenWeiter() {
  const f = fs();
  const story = standardStory(f);
  if (!story) return zeigeWahl();
  karteStarten(story, 'start');
}
function glossarZeigen(w, el) {
  const t = INH.texte[A.text];
  const m = document.getElementById('modal');
  protokoll('lese_nachschlagen', { karte: A.nr, wort: w, vor_antwort: !A.antwortGegeben });
  if (!A.nachgeschlagen.includes(w)) A.nachgeschlagen.push(w);
  m.classList.add('offen');
  m.innerHTML = `<div class="modal-hinter" data-act="modalZu"></div><div class="modal-box gl-box" role="dialog" aria-modal="true"><button class="modal-x" data-act="modalZu" aria-label="Schließen">✕</button><h2 class="modal-titel">${esc(w)}</h2><p>${esc(t.glossar[w])}</p></div>`;
  void el;
}

// Abschicken: wie in der Mathe-App. Beim Öffnen reservieren, dann teilen.
let bzBild = null, bzGeschickt = null, bzGeoeffnet = 0;
function resDaten() {
  const r = S.kasse && S.kasse.res;
  return r ? { stand: r.sek, aufgaben: r.aufgaben || 0, ms: r.uebung_ms || 0, msVoll: true, code: r.code, teile: { mathe: r.mathe || 0, lesen: r.lesen || 0, karten: r.lesekarten || 0, folgen: r.folgen || 0 } } : null;
}
function zeigeAbschicken() {
  bodyStyle(null);
  ansicht = 'bz';
  if (bzGeschickt) {
    $app.innerHTML = `<div class="screen bz-screen"><header class="topbar"><button class="btn-text" data-act="start">‹ Zum Start</button></header>
      <div class="bz-gross-icon">${VIDEO(64)}</div><div class="erfolg-titel bz-titel">Abgeschickt!</div>
      <p class="bz-mitte">${minTxt(bzGeschickt.sek)} Bildschirmzeit sind unterwegs zu deinen Eltern.</p>
      <button class="btn btn-haupt btn-gross" data-act="start">Zum Start</button></div>`;
    return;
  }
  const k = kasse();
  if (!k) return zeigeStart();
  const anz = K.anzeige(k), ab = BS.abSek(W().bildschirm);
  if (test() && anz.sek >= ab && !k.res) {
    const r = K.reservieren(null, K.quellenStand(k, {}), { res: null, code: BS.neuerCode(), app: 'lesen', geraet: S.geraetId });
    if (r.eintrag) { k.res = r.eintrag; k.bez = r.datei.bezahlt; sichern(); }
  } else if (!test() && anz.sek >= ab && !ablauf.laeuft() && Date.now() - bzGeoeffnet > 20000) {
    bzGeoeffnet = Date.now();
    M.lauf('abschicken');
    ablauf.reservieren().then(() => { if (ansicht === 'bz') zeigeAbschicken(); M.sichtbar(); });
  }
  const res = resDaten(), jetzt = new Date();
  const fertig = res && res.stand >= ab;
  bzBild = null;
  if (fertig) bildschirmBild({ sekunden: res.stand, aufgaben: res.aufgaben, code: res.code, name: S.name, geuebt: BS.geuebtText(res), teile: BS.teileText(res.teile), karten: res.teile.karten, folgen: res.teile.folgen, fuss: 'Archiv der Welten' }, jetzt).then(f => { bzBild = f; });
  const teile = fertig && res.teile.lesen > 0 && res.teile.mathe > 0
    ? `<div class="bz-teile"><div><b>${minTxt(res.teile.mathe)}</b><span>aus Mathe</span></div><div><b>${minTxt(res.teile.lesen)}</b><span>aus Lesen</span></div></div>` : '';
  const zeilen = fertig ? [res.aufgaben ? `${res.aufgaben} ${res.aufgaben === 1 ? 'Aufgabe' : 'Aufgaben'}` : '', BS.leseText(res.teile.karten, res.teile.folgen)].filter(Boolean).join(' · ') : '';
  let unten;
  if (fertig) unten = `
    <p class="gedaempft bz-mitte">${esc(BS.zeitpunktText(jetzt))} Uhr${zeilen ? '<br>' + zeilen : ''}${BS.geuebtText(res) ? '<br>' + esc(BS.geuebtText(res)) : ''}</p>
    <div><p class="gedaempft bz-mitte bz-code-label">Dein Code</p><div class="bz-code">${esc(res.code.split('').join(' '))}</div></div>
    <button class="btn btn-bz btn-gross" data-act="teilen">Teilen</button>
    <p class="gedaempft bz-mitte">Schick die Nachricht an deine Eltern.<br>Danach steht hier wieder 0.</p>
    <p class="meldung-bz" id="bz-meldung" hidden></p>`;
  else if (anz.sek < ab) unten = `<p class="bz-mitte">${anz.sek > 0 ? `Ab ${minTxt(ab)} kannst du abschicken. Noch ${minTxt(ab - anz.sek)}` : 'Gerade ist nichts zum Abschicken da.'}</p>`;
  else if (ablauf.status.fehler === 'offline') unten = `<p class="bz-mitte">Zum Abschicken braucht die App Internet.<br>Versuch es gleich noch einmal.</p><button class="btn btn-bz btn-gross" data-act="bzNeu">Noch einmal versuchen</button>`;
  else if (ablauf.status.fehler) unten = `<p class="bz-mitte">Das hat gerade nicht geklappt.</p><button class="btn btn-bz btn-gross" data-act="bzNeu">Noch einmal versuchen</button>`;
  else unten = `<p class="gedaempft bz-mitte bz-code-label">Dein Code</p><div class="bz-code bz-code-warten">· · · ·</div><button class="btn btn-bz btn-gross" disabled>Einen Moment …</button>`;
  $app.innerHTML = `<div class="screen bz-screen">
    <header class="topbar"><button class="btn-text" data-act="start">‹ Zurück</button></header>
    <div class="bz-gross-icon">${VIDEO(64)}</div>
    <div class="bz-gross">${minTxt(fertig ? res.stand : anz.sek)}</div>
    <p class="bz-mitte bz-label">Bildschirmzeit</p>
    ${teile}${unten}</div>`;
}
let teilenLaeuft = false, teilenWeg = false;
async function teilen() {
  const res = resDaten();
  if (!res) return;
  const text = (test() ? 'TEST – nicht gültig\n' : '') + BS.nachrichtText({ ...res, aufgaben: res.aufgaben }, new Date(), res.teile).replace(/ · 0 Aufgaben| 0 Aufgaben · /, '');
  let geteilt = false, mitBild = false;
  if (navigator.share) {
    mitBild = !!(bzBild && navigator.canShare && navigator.canShare({ files: [bzBild], text }));
    teilenLaeuft = true; teilenWeg = false;
    try { await navigator.share(mitBild ? { files: [bzBild], text } : { text }); geteilt = true; }
    catch (e) {
      if (e && e.name === 'AbortError') {
        const weg = teilenWeg; teilenLaeuft = false;
        protokoll('teilen_abbruch', { code: res.code, sekunden: res.stand, weg });
        if (weg) nachfragen(mitBild);
        return;
      }
    } finally { teilenLaeuft = false; }
  }
  if (!geteilt) {
    try { await navigator.clipboard.writeText(text); } catch (e) { /* egal */ }
    const m = document.getElementById('bz-meldung');
    if (m && m.hidden) { m.hidden = false; m.textContent = 'Der Text ist kopiert. Füge ihn in deine Nachricht ein. Dann tippe noch einmal auf „Teilen“.'; return; }
  }
  abgeschickt(mitBild);
}
function nachfragen(mitBild) {
  const m = document.getElementById('modal');
  m.classList.add('offen');
  m.innerHTML = `<div class="modal-hinter"></div><div class="modal-box" role="dialog" aria-modal="true"><div class="hinweis-text"><h2 class="modal-titel">Ist die Nachricht angekommen?</h2>
    <p>Hast du sie an deine Eltern geschickt?</p><div class="knopf-reihe"><button class="btn btn-haupt" data-act="angekommen" data-bild="${mitBild ? 1 : 0}">Ja, geschickt</button><button class="btn" data-act="nichtAngekommen">Nein</button></div></div></div>`;
}
function abgeschickt(mitBild, bestaetigt = false) {
  const res = test() ? (() => { const r = S.kasse.res; S.kasse.res = null; sichern(); return r; })() : ablauf.geteilt();
  if (!res) return;
  protokoll('bildschirmzeit', { sekunden: res.sek, aufgaben: res.aufgaben || 0, lesekarten: res.lesekarten || 0, folgen: res.folgen || 0, code: res.code, mathe: res.mathe || 0, lesen: res.lesen || 0, ...(res.uebung_ms ? { uebung_ms: res.uebung_ms } : {}), kasse: true, bild: !!mitBild, ...(bestaetigt ? { bestaetigt: true } : {}) });
  syncen();
  bzGeschickt = { sek: res.sek };
  zeigeAbschicken();
  bzGeschickt = null;
}

// Einrichtung: derselbe QR-Code wie für das Kinder-Handy in der Eltern-App (Einstellungen → „Handy mit QR-Code einrichten“)
let scanStopp = null;
function zeigeEinrichtung(meldung = '') {
  bodyStyle(null);
  ansicht = 'einrichtung';
  // Auftrag 78: einmal am Tag protokollieren (wird nach der Einrichtung hochgeladen)
  { const tag = heute().tag; if (S.einrichtungGemeldet !== tag) { S.einrichtungGemeldet = tag; protokoll('einrichtung_fehlt', { grund: 'kein_schluessel' }); sichern(); } }
  $app.innerHTML = `<div class="screen einrichten">
    <header class="start-kopf marke">${sechseck(56, '#E3E6F5', '#33408F', BUCH)}<div><h1>Archiv der Welten</h1><p class="gedaempft">Einrichten</p></div></header>
    <p><b>Die App ist noch nicht eingerichtet. Ohne Einrichtung werden deine Lesekarten nicht gespeichert und du bekommst keine Bildschirmzeit. Bitte Mama oder Papa, den QR-Code zu scannen.</b></p>
    <button class="btn btn-haupt btn-gross" data-act="scannen">QR-Code scannen</button>
    <p class="gedaempft klein">Den QR-Code findest du in der Eltern-App unter Einstellungen → Kinder-Handy. Mit dem Code „Weitere Eltern-App“ wird dieses Handy ein Testgerät.</p>
    <video id="kamera" playsinline muted hidden></video>
    <details><summary>Link einfügen</summary><textarea id="link" aria-label="Link aus der Eltern-App"></textarea><button class="btn" data-act="linkOk">Übernehmen</button></details>
    ${meldung ? `<p class="meldung">${esc(meldung)}</p>` : ''}
    <p class="gedaempft bz-mitte klein">Version ${LESE_VERSION}</p></div>`;
}
async function einrichten(text) {
  const d = einrichtungLesen(text);
  if (!d || !(d.art === 'eltern' || (d.art === 'kind' && d.name))) { zeigeEinrichtung('Diesen Code kennt die Lese-App nicht. Nimm den Code für das Kinder-Handy.'); return false; }
  try {
    await U.verbindungTesten({ repo: d.repo, token: d.token });
  } catch (e) { zeigeEinrichtung(e.message || 'Keine Verbindung.'); return false; }
  S.name = d.art === 'kind' ? d.name : ''; S.upload = { ...S.upload, repo: d.repo, token: d.token };
  if (d.art === 'eltern') { S.upload.testgeraet = true; protokoll('testgeraet', { an: true }); }
  protokoll('einrichtung_qr', { app: 'archiv', art: d.art });
  history.replaceState(null, '', location.pathname);
  await einstellungenHolen().catch(() => {});
  if (test() && !testAls()) { zeigeStart(false); personaWahl(); return true; }
  zeigeStart();
  return true;
}

// ---------- Elternbereich (Logo 2 Sekunden gedrückt halten, eigener PIN dieser App) ----------
function modal(html) {
  const m = document.getElementById('modal');
  m.classList.add('offen');
  m.innerHTML = `<div class="modal-hinter" data-act="modalZu"></div><div class="modal-box" role="dialog" aria-modal="true"><button class="modal-x" data-act="modalZu" aria-label="Schließen">✕</button>${html}</div>`;
  setTimeout(() => { const i = m.querySelector('input'); if (i) i.focus(); }, 50);
}
function elternZugang() {
  if (!S.pin) modal(`<div class="pin-form"><h2 class="modal-titel">Elternbereich einrichten</h2>
    <p>Lege einen PIN fest (4 bis 8 Ziffern). Damit kommst du später in den Elternbereich: Logo 2 Sekunden gedrückt halten.</p>
    <input id="pin1" type="password" inputmode="numeric" pattern="[0-9]*" autocomplete="off" placeholder="PIN">
    <input id="pin2" type="password" inputmode="numeric" pattern="[0-9]*" autocomplete="off" placeholder="PIN wiederholen">
    <p class="fehler-text" id="pin-fehler"></p><button class="btn btn-haupt" data-act="pinSetzen">Speichern</button></div>`);
  else modal(`<div class="pin-form"><h2 class="modal-titel">Elternbereich</h2>
    <input id="pin" type="password" inputmode="numeric" pattern="[0-9]*" autocomplete="off" placeholder="PIN">
    <p class="fehler-text" id="pin-fehler"></p><button class="btn btn-haupt" data-act="pinPruefen">Öffnen</button></div>`);
}
let kinder = null;
async function personaWahl() {
  modal(`<div class="hinweis-text persona-wahl"><h2 class="modal-titel">Testen als …</h2><p class="gedaempft klein">Liest die Einstellungen dieses Kindes. Es wird nichts gesendet.</p><p class="gedaempft">Wird geladen …</p></div>`);
  try {
    if (!kinder) {
      const dirs = (await U.ordnerLesen(S.upload, 'daten')).filter(f => f.type === 'dir').map(f => f.name);
      kinder = [];
      for (const o of dirs) { try { if (await U.dateiLesen(S.upload, `daten/${o}/einstellungen.json`)) kinder.push(o); } catch (e) { /* weiter */ } }
    }
  } catch (e) { kinder = []; }
  modal(`<div class="hinweis-text persona-wahl"><h2 class="modal-titel">Testen als …</h2><p class="gedaempft klein">Liest die Einstellungen dieses Kindes. Es wird nichts gesendet.</p>
    <div class="persona-liste">${kinder.map(o => `<button class="btn${testAls() === o ? ' btn-haupt' : ''}" data-act="personaSetzen" data-o="${esc(o)}">${esc(gross(o))}</button>`).join('') || '<p>Keine Kinder im Daten-Repo gefunden.</p>'}</div></div>`);
}
function zeigeEltern(meldung = '') {
  ansicht = 'eltern';
  const r = R(), w = W();
  const lesenText = w.lesen ? `${LL.leseRegeln(w.lesen).an ? 'an' : 'aus'} · ${r.max} Min. am Tag · Faktor ${String(r.faktor).replace('.', ',')}` : 'noch nicht eingestellt';
  $app.innerHTML = `<div class="screen eltern-seite">
    <header class="topbar"><button class="btn-text" data-act="start">‹ Zum Start</button></header>
    <h2>Elternbereich</h2>
    ${meldung ? `<p class="meldung">${esc(meldung)}</p>` : ''}
    <section class="info-karte">
      <div class="info-zeile"><span>Name</span><b>${esc(S.name || '–')}</b></div>
      <div class="info-zeile"><span>Lesen für ${esc(gross(ordner()) || '–')}</span><b>${esc(lesenText)}</b></div>
      <div class="info-zeile"><span>Konto gemeinsam</span><b>${w.kasse ? 'an' : 'aus'}</b></div>
      <div class="info-zeile"><span>Übertragung</span><b>${test() ? 'aus (Testgerät)' : S.upload.fehler ? esc(S.upload.fehler) : 'in Ordnung'}</b></div>
      <div class="info-zeile"><span>Version</span><b>${LESE_VERSION}</b></div>
    </section>
    <section class="info-karte">
      <label class="schalter-zeile"><input type="checkbox" data-act="testAn"${test() ? ' checked' : ''}><span><b>Dieses Handy ist ein Testgerät</b><br><span class="gedaempft klein">Es wird nichts gesendet. Lesen ist zum Ausprobieren immer offen. Bildschirmzeit bleibt auf diesem Handy, der Code gilt nicht.</span></span></label>
      ${test() ? `<button class="btn" data-act="persona">Testen als: ${esc(gross(testAls()) || 'bitte wählen')}</button>
      <button class="btn" data-act="testZurueck">Test-Lese-Zeit und Test-Konto löschen</button>` : ''}
    </section>
    <button class="btn" data-act="neuEinrichten">Neu einrichten (QR-Code)</button>
    <button class="btn" data-act="allesNeu">Alles neu laden</button>
    <p class="gedaempft klein">Alles neu laden holt das Archiv und alle Texte frisch vom Server. Hilft, wenn etwas Altes hängen bleibt. Fortschritt und Einrichtung bleiben.</p>
    <p class="gedaempft klein">Lese-Zeit, Lohnfaktor und „Nur heute mehr“ stellt ihr in der Eltern-App ein.</p>
  </div>`;
}
let druckZeit = null;
document.addEventListener('pointerdown', (e) => {
  if (!e.target.closest('.marke svg')) return;
  druckZeit = setTimeout(() => { druckZeit = null; elternZugang(); }, 1500);
});
['pointerup', 'pointercancel', 'pointerleave'].forEach(ev => document.addEventListener(ev, () => { if (druckZeit) { clearTimeout(druckZeit); druckZeit = null; } }));
document.addEventListener('contextmenu', (e) => { if (e.target.closest('.marke')) e.preventDefault(); });

function modalZu() { const m = document.getElementById('modal'); m.classList.remove('offen'); m.innerHTML = ''; }

// ---------- Bedienung ----------
document.addEventListener('click', async (ev) => {
  const el = ev.target.closest('[data-act]');
  if (!el || el.disabled) return;
  switch (el.dataset.act) {
    case 'start': clearInterval(stoppTimer); if (A && A.phase !== 'fertig') abbruch('start'); zeigeStart(); break;
    case 'lesen': if (INH) lesenWeiter(); break;
    case 'nochmalVersuchen': if (INH) { letzteKarte = null; lesenWeiter(); } break;
    case 'anderes': if (INH) zeigeWahl(); break;
    case 'kanal': if (INH) {
      protokoll('lese_serie', { serie: el.dataset.s, anlass: ansicht === 'karte' ? 'ende' : 'start' });
      // Neue Serie (noch keine Folge gelesen): gleich Folge 1 (Wunsch Eltern 21.11.)
      const sr = SERIEN().find(x => x.id === el.dataset.s), e = sr && KL.serieUngelesen(INH, fs(), sr) ? KL.serieErsteOffene(INH, fs(), sr) : null;
      if (e) { protokoll('lese_wahl', { art: 'serie_neu', story: e.story, text: e.text }); karteStarten(e.story, 'kanal', e.text); break; }
      window.scrollTo(0, 0); zeigeKanal(el.dataset.s);
    } break;
    case 'staffelAuf': {
      // Neue Staffel (noch nichts gelesen): gleich ihre erste Folge; fehlen davor Folgen der Serie, erst die Warnung
      const st = el.dataset.s, stand = KL.staffelStand(INH_ALLE, INH, fs(), st, heute().tag);
      const t1 = stand.art === 'neu' ? KL.folgenStand(INH, fs(), st).map(fo => fo.texte.find(id => KL.frageFuer(INH, fs(), id))).find(Boolean) : null;
      if (t1) { if (!lueckePruefen(st, t1, 'kanal')) { protokoll('lese_wahl', { art: 'staffel_neu', story: st, text: t1 }); karteStarten(st, 'kanal', t1); } break; }
    }
      zeigeKanal(ansichtKanal, kanalAuf === el.dataset.s || (kanalAuf == null && KL.staffelWeiter(INH, fs(), SERIEN().find(x => x.id === ansichtKanal)) === el.dataset.s) ? '' : el.dataset.s); break;
    case 'kanalLesen': if (!lueckePruefen(el.dataset.s, null, 'kanal')) karteStarten(el.dataset.s, 'kanal'); break;
    case 'folge': protokoll('lese_wahl', { art: 'folge', story: el.dataset.s, text: el.dataset.t }); if (!lueckePruefen(el.dataset.s, el.dataset.t, 'kanal')) karteStarten(el.dataset.s, 'kanal', el.dataset.t); break;
    case 'lueckeSpringen': { const l = luecke; luecke = null; modalZu(); if (!l) break; protokoll('lese_luecke', { aktion: 'springen', story: l.story, text: l.text, erste_story: l.erste.story, erste_text: l.erste.text }); karteStarten(l.erste.story, l.wahl, l.erste.text); break; }
    case 'storyWahl': { if (ansicht === 'karte' && A) protokoll('lese_wahl', { art: 'anders', story: el.dataset.s }); const w = ansicht === 'karte' ? 'anders' : 'start'; if (!lueckePruefen(el.dataset.s, null, w)) karteStarten(el.dataset.s, w); break; }
    case 'weiter': { const w = KL.weiterText(INH, fs(), INH.texte[A.text]); protokoll('lese_wahl', { art: 'weiter', story: A.story }); karteStarten(A.story, 'weiter', w ? w.id : null); break; }
    case 'nochEine': protokoll('lese_wahl', { art: 'noch_eine', story: A.story, text: A.text }); karteStarten(A.story, 'noch_eine', A.text); break;
    case 'storyFb': if (A && A.fb) {
      const f = fs(), t = INH.texte[A.text];
      protokoll('lese_story_feedback', { story: A.story, antwort: el.dataset.a, gelesen: KL.folgenGelesen(INH, f, A.story), folgen: KL.folgeVon(INH, t).y, ms: Date.now() - A.fbSeit, text: A.text, ...(el.dataset.a !== 'weiss_nicht' ? { knopf: A.fb[el.dataset.a] } : {}) });
      f.gefragt[A.story] = A.text; A.fb = null; A.fbFrei = { antwort: el.dataset.a, seit: Date.now() }; sichern(); zeigeKarte();
    } break;
    // Freitext nach der Abschlussfrage (Wunsch Vater 22.11.): eigener Schritt, damit die Antwort schon gespeichert ist
    case 'fbFreiSenden': if (A && A.fbFrei) {
      const frei = ((document.getElementById('fb-frei') || {}).value || '').trim().slice(0, 500);
      if (frei) protokoll('lese_story_feedback_text', { story: A.story, text: A.text, antwort: A.fbFrei.antwort, freitext: frei, ms: Date.now() - A.fbFrei.seit });
      A.fbFrei = null; sichern(); zeigeKarte();
    } break;
    case 'fbFreiWeg': if (A) { A.fbFrei = null; zeigeKarte(); } break;
    case 'antwort': if (A && A.phase === 'frage') antworten(el.dataset.id); break;
    // Auftrag 77: Entscheidung
    case 'entscheidung': { const w = ansicht === 'karte' ? 'weiter' : ansicht === 'kanal' ? 'kanal' : 'start'; if (ansicht === 'karte' && A) protokoll('lese_wahl', { art: 'entscheidung', story: A.story }); entscheidungOeffnen(el.dataset.s, w); break; }
    case 'eWahl': if (A && A.e && A.phase === 'e_wahl') eWahl(el.dataset.w); break;
    case 'eIntro': if (A && A.e && A.phase === 'e_intro') eIntroWeiter(); break;
    case 'eZaehltWeiter': if (A && A.e && A.phase === 'fertig') zeigeKarte(true); break;
    case 'weiterLesen': if (absatzweiseLaeuft()) weiterLesen(); break;
    case 'eGrundWeiter': if (A && A.e && A.phase === 'e_grundZeigen') eNachGrund(); break;
    case 'eJa': if (A && A.e && A.phase === 'e_bestaetigen') eBestaetigt(); break;
    case 'eNein': if (A && A.e && A.phase === 'e_bestaetigen') { A.e.umentschieden += 1; A.e.wahl = null; A.e.q = null; A.phase = 'e_wahl'; A.versuch = 1; A.belegHinweis = false; zeigeKarte(true); } break;
    case 'nfWahl': if (NF) { NF.wahl = el.dataset.w; zeigeNachfrage(); } break;
    case 'nfNein': if (NF) { NF.wahl = null; zeigeNachfrage(); } break;
    case 'nfJa': if (NF && NF.wahl) nachfrageFertig(); break;
    case 'andererWeg': if (INH && BASIS) {
      const weg = Object.values(INH.texte).filter(t => t.anders && t.anders.serie === el.dataset.serie && t.anders.schluessel === el.dataset.k && t.anders.wahl === el.dataset.w)
        .sort((a, b) => a.beat - b.beat || (a.teil || 0) - (b.teil || 0));
      const tid = (weg.find(t => KL.frageFuer(INH, fs(), t.id)) || {}).id;
      if (!tid) break;
      protokoll('lese_wahl', { art: 'anderer_weg', story: INH.texte[tid].story, text: tid });
      karteStarten(INH.texte[tid].story, 'anderer_weg', tid);
    } break;
    case 'verstanden': if (A && (A.phase === 'hinweis' || A.phase === 'stopp')) naechsterVersuch(Math.max(1, A.stufe - 1)); break;
    case 'zf': if (A && (A.phase === 'leiter1' || A.phase === 'leiter2')) zfAntwort(el.dataset.id === 'ja'); break;
    case 'leiterWeiter': if (A.zfNr === 0) { A.zfNr = 1; A.phase = 'leiter2'; protokoll('lese_leiter', { karte: A.nr, stufe: 'satz' }); A.gezeigt = Date.now(); } else A.phase = 'merksatz'; zeigeKarte(); break;
    case 'merksatzWeiter': naechsterVersuch(1); break;
    case 'absatz': if (A && ['beleg', 'belegHinweis', 'belegMarkiert'].includes(A.phase)) belegAntwort(Number(el.dataset.i)); break;
    case 'aufloesungWeiter': karteFertig(); break;
    case 'tippOk': fs().nachschlagTipp = true; protokoll('lese_tipp', { aktion: 'alles_klar' }); sichern(); zeigeKarte(); break;
    case 'gl': if (A) glossarZeigen(el.dataset.w, el); break;
    case 'bz': zeigeAbschicken(); break;
    case 'bzNeu': bzGeoeffnet = 0; ablauf.status.fehler = null; zeigeAbschicken(); break;
    case 'teilen': teilen(); break;
    case 'angekommen': modalZu(); abgeschickt(el.dataset.bild === '1', true); break;
    case 'nichtAngekommen': modalZu(); protokoll('teilen_nicht_angekommen', {}); break;
    case 'scannen': {
      protokoll('einrichtung_qr_knopf', { grund: 'kein_schluessel' });
      const v = document.getElementById('kamera'); v.hidden = false;
      try { scanStopp = await kameraScan(v, '../vendor/jsQR.js', (txt) => { if (einrichtungLesen(txt)) { einrichten(txt); return true; } return false; }); }
      catch (e) { zeigeEinrichtung(e.message || 'Die Kamera geht gerade nicht. Füge den Link ein.'); }
      break;
    }
    case 'linkOk': einrichten(document.getElementById('link').value); break;
    case 'pinSetzen': {
      const a = document.getElementById('pin1').value, b = document.getElementById('pin2').value;
      if (!/^\d{4,8}$/.test(a)) { document.getElementById('pin-fehler').textContent = 'Bitte 4 bis 8 Ziffern.'; break; }
      if (a !== b) { document.getElementById('pin-fehler').textContent = 'Die beiden PINs sind nicht gleich.'; break; }
      S.pin = a; sichern(); modalZu(); zeigeEltern(); break;
    }
    case 'pinPruefen': if (document.getElementById('pin').value === S.pin) { modalZu(); zeigeEltern(); } else document.getElementById('pin-fehler').textContent = 'Der PIN stimmt nicht.'; break;
    case 'modalZu': modalZu(); break;
    case 'feedback': feedbackStart(); break;
    case 'feedbackSenden': feedbackSenden(); break;
    case 'testAn': {
      const an = el.checked;
      S.upload.testgeraet = an; if (!an) S.upload.testAls = null;
      S.kasse = null; S.einst = null; // Test-Konto und Einstellungen verwerfen
      protokoll('testgeraet', { an }); sichern();
      await einstellungenHolen().catch(() => {});
      zeigeEltern(); break;
    }
    case 'persona': personaWahl(); break;
    case 'personaSetzen': S.upload.testAls = el.dataset.o; S.einst = null; sichern(); modalZu(); await einstellungenHolen().catch(() => {}); if (ansicht === 'eltern') zeigeEltern(); else zeigeStart(); break;
    case 'testZurueck': { if (S.kasse && test()) { S.kasse = null; S.tag = null; sichern(); } zeigeEltern('Test-Lese-Zeit und Test-Konto sind gelöscht.'); break; }
    case 'allesNeu': allesNeuLaden([INHALT_KEY]); break;
    case 'neuEinrichten': S.name = ''; S.upload = { tage: {} }; S.einst = null; S.kasse = test() ? null : S.kasse; sichern(); zeigeEinrichtung(); break;
    case 'eltern': zeigeEltern(); break;
  }
});
document.addEventListener('visibilitychange', () => {
  if (teilenLaeuft && document.hidden) teilenWeg = true;
  // Auftrag 66: Karte im Hintergrund (kommt das Kind zurück: lese_hintergrund; wird die App dabei beendet: Abbruch beim nächsten Start)
  const karteLaeuft = ansicht === 'karte' && A && A.phase !== 'fertig';
  if (document.hidden && karteLaeuft) { A.wegSeit = Date.now(); if (S.laufend) { S.laufend.hintergrund = true; S.laufend.zuletzt = Date.now(); sichern(); } }
  if (!document.hidden && A && A.wegSeit) { if (karteLaeuft) { protokoll('lese_hintergrund', { karte: A.nr, ms: Date.now() - A.wegSeit }); if (S.laufend) S.laufend.hintergrund = false; laufendMerken(); } A.wegSeit = null; }
  if (!document.hidden) { if (ansicht === 'start') zeigeStart(); versionPruefen(); if (S.upload && S.upload.fehler && !test()) syncen(true); }
});

// Neue Version: auf dem Startbildschirm neu laden
async function versionPruefen() {
  try {
    const r = await fetch(`version.json?t=${Date.now()}`, { cache: 'no-store' });
    const v = (await r.json()).version;
    if (v && v !== LESE_VERSION && ansicht === 'start') location.reload();
  } catch (e) { /* offline */ }
}

// Auftrag 66: Karte vom letzten Mal nicht zu Ende gespielt
if (S.laufend) abbruch(S.laufend.hintergrund ? 'hintergrund' : 'app_neu');
// Start: Einrichtungs-Link in der Adresse (Kamera-App) übernehmen
if (einrichtungLesen(location.hash) && imHandyBrowser()) {
  // 24.11.: im Handy-Browser nicht einrichten (Schlüssel bliebe im Browser, nicht in der App auf dem Home-Bildschirm)
  const roh = location.hash; history.replaceState(null, '', location.pathname);
  zeigeStart(); M.sichtbar();
  modal(`<div class="hinweis-text"><h2 class="modal-titel">Erst auf den Home-Bildschirm</h2>${ERST_HOME}<button class="knopf" data-act="modalZu">OK</button></div>`);
} else if (einrichtungLesen(location.hash)) einrichten(location.hash);
else { zeigeStart(); versionPruefen(); if (INH || !offen() || !inhaltLaedt) M.sichtbar(); else inhaltLaedt.then(() => M.sichtbar(), () => M.sichtbar()); }
feedbackKnopf();
setInterval(() => { if (!document.hidden) syncen(); }, 10 * 60 * 1000);
