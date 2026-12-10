// Bildschirme und Ablauf der Übungsapp.
import * as L from './logic.js';
import * as G from './gen.js';
import * as U from './sync.js';
import * as WEG from './weg.js';
import * as M from './messung.js';
import * as FU from './formeluebersicht.js';
import { esc, mathe, bruchHtml, bildSvg, linienSvg, hinweisIcon, hinweisBlatt, formatWert, sechseck, stellentafelHtml, tabelleHtml, saeulenSvg, dreieckSvg, parabelSvg } from './render.js';
import * as GF from './gefaerbt.js';
import { THEMA_NAMEN, GEN_NAMEN, FEHLER_NAMEN } from './namen.js';
import * as P from './paket.js';
import * as B from './bloecke.js';
import { einrichtungLesen, imHandyBrowser, ERST_HOME } from './einrichtung.js';
import { kristallmineStarten } from './kristallmine-ui.js';
import { steinschieberStarten } from './steinschieber-ui.js';
import { runenfallStarten } from './runenfall-ui.js';
import { runenreihenStarten } from './runenreihen-ui.js';
import { hoehlenkarteStarten } from './hoehlenkarte-ui.js';
import { runenbrecherStarten } from './runenbrecher-ui.js';
import { jadeschlangeStarten } from './jadeschlange-ui.js';
import { runengruftStarten } from './runengruft-ui.js';
import * as RGF from './runengruft-freischalten.js';
import { koboldMalen } from './kobold-bild.js';
import * as SP from './splitter.js';
import * as BS from './bildschirm.js';
import * as K from './kasse.js';
import * as BZS from './bz-stufen.js';
import * as LP from './lernplan.js';
import * as W from './wochenplan.js';
import { bildschirmBild } from './bildschirm-bild.js';
import { uebungszeitBild } from './uebungszeit-bild.js';
import * as PH from './physik.js';
import * as SZ from './sternzeit.js';
import * as UF from './umformen.js';
import * as FB from './feedback.js';
import { ANLEITUNGEN } from './anleitungen.js';
import { spielVorschau } from './spielbilder.js';
import { spielstandAus, spielstandKern, spielstandAnwenden, istFrisch, neuesKind } from './store.js';
import * as Z from './zusammen.js';
import { laden, speichern, protokoll, protokollBeobachten, tagAktualisieren, dauerhaftSpeichernAnfragen, hatSpeicherFehler, speicherInfo } from './store.js';
import { allesNeuLaden } from './neuladen.js';
import * as TW from './themenwahl.js';
import * as TWU from './themenwahl-ui.js';

export const APP_VERSION = '2.69.1';
// Messpunkte Ladezeit (21.11.): Start, Hochladen, Abschicken, Formelsammlung. Testgeräte laden keine Messung hoch.
M.init({ app: 'mathe', version: APP_VERSION });

const S = laden();
// Wurde die App mitten in einer Aufgabe beendet? Dann wartet diese Aufgabe.
if (S.laufend) { if (!S.wartet) S.wartet = S.laufend; S.laufend = null; }
let HINWEISE = [], HMAP = {}, BASIS_AUFGABEN = [], BASIS_IDS = new Set(), FORMELN = null, LOGBUCH = [], ARCHIV = [];
const $app = document.getElementById('app');
const $modal = document.getElementById('modal');

let ansicht = 'start';
let km = null;               // laufende Kristallmine (wird bei jedem Bildschirmwechsel beendet und gespeichert)
let ss = null;               // laufender Steinschieber (ebenso)
let rn = null;               // laufender Runenfall (ebenso)
let ms = null;               // laufendes Modul-Spiel { id, spiel } (Runenreihen, Höhlenkarte, Runenbrecher, Jadeschlange)
function setzeAnsicht(name) {
  feedbackKnopfZeigen();
  if (km) { const k = km; km = null; k.beenden(); }
  if (ss) { const k = ss; ss = null; k.beenden(); }
  if (rn) { const k = rn; rn = null; k.beenden(); }
  if (ms) { const k = ms.spiel; ms = null; k.beenden(); }
  ansicht = name; document.body.dataset.ansicht = name;
  // Gestaltung „Logbuch Sternzeit“: nur der Rahmen der App (Start, Aufgaben, Logbuch); Spiele und Elternbereich bleiben
  document.body.classList.toggle('sz', sternzeit() && SZ_ANSICHTEN.includes(name));
  document.title = sternzeit() ? appName() : 'Schrein der Zahlen';
}
const sternzeit = () => S.gestaltung === 'sternzeit';
const SZ_ANSICHTEN = ['start', 'aufgabe', 'wahl', 'logbuch', 'archiv', 'uebungszeit', 'bildschirm', 'logbuchNeu', 'tw'];
const appName = () => S.ansichtName || 'Logbuch Sternzeit';
const sternzeitJetzt = () => PH.sternzeitText(PH.sternzeit(new Date()));
function szKopf() {
  const n = appName();
  const i = n.indexOf(' ');
  const titel = i > 0 ? `${esc(n.slice(0, i))}<br> ${esc(n.slice(i + 1))}` : esc(n);
  return `<div class="sz-kopf"><div class="sz-ellbogen"></div><div class="sz-titelzeile"><div class="sz-titel">${titel}</div><div class="sz-zeit">Sternzeit<b>${sternzeitJetzt()}</b></div></div><div class="sz-leiste"><i></i><i></i><i></i></div></div>`;
}
let A = null;                // aktive Aufgabe
let modalSchliessen = null;  // Callback beim Schließen
let spielSitzung = null;     // { start, sekunden }
let versteckt = null;        // Zeitpunkt, an dem die App verlassen wurde


// Bedienung pro Kind (Eltern-App „Gestaltung, Bedienung und Übungszeit“)
const bed = (k) => L.bedienung(S.einstellungen, k);
// Taschenrechner ohne Abzug: wie Rechner-Anteil 1
const R = () => { const r = L.spielzeitRegeln(S.spielzeit); return bed('rechner_frei') ? { ...r, rechner: 1 } : r; };
const minText = m => `${String(m).replace('.', ',')} ${m === 1 ? 'Minute' : 'Minuten'}`;
const alleAufgaben = () => [...BASIS_AUFGABEN, ...S.extraAufgaben];
const sichern = () => speichern(S);
// Runensplitter: kleiner leuchtender Jade-Splitter
const splitterSymbol = (size = 22) => `<svg width="${size}" height="${size}" viewBox="0 0 24 24" aria-hidden="true" class="splitter-symbol"><polygon points="12,2 18,9 14,22 7,13" fill="#7ff2c6" stroke="#1E7A5F" stroke-width="1.4" stroke-linejoin="round"/><polygon points="12,2 14,22 7,13" fill="#3fbf92" opacity=".75"/><path d="M12 2 L13 12" stroke="#E9FFF6" stroke-width="1" opacity=".8"/></svg>`;
const zeitSymbol = (size = 22) => sechseck(size, '#F5E6C6', '#9A5B06', '<path d="M12 7v5l3 2" stroke="#633806" stroke-width="1.8" fill="none" stroke-linecap="round"/>');

// ---------- Bildschirmzeit (Konsole, Computer, Videos außerhalb der App) ----------
const BZ = () => BS.bzRegeln(S.bzRegeln);
const bzKonto = () => (S.bildschirm = BS.kontoVon(S.bildschirm, L.tagKey()));
let zweck = null;            // wofür in dieser Runde geübt wird: 'spiel' | 'bild' (Frage vor der ersten Aufgabe)
const istBild = () => zweck === 'bild' && BZ().an;
// Bildschirmzeit in Stufen (Auftrag 49): Stand jetzt (vor einer Aufgabe = Stufe beim Start)
const bzStufe = () => { const k = bzKonto(); BS.extraStartMerken(k, BZ()); return BS.stufeVon(k, BZ()); };
const bzStufenAn = () => istBild() && BZ().stufen_an;
// Stand für die Leiste: während der Aufgabe die Stufe beim Start, danach der neue Stand
function bzLeisteStand() {
  if (!bzStufenAn() || !A) return null;
  const st = A.fertig ? BS.stufeVon(bzKonto(), BZ()) : (A.bzStart && A.bzStart.an ? A.bzStart : BS.stufeVon(bzKonto(), BZ()));
  return st.an ? st : null;
}
// Feier nach der Aufgabe (Auftrag 49): voll > Extra-Runde > schneller Bereich > Aufstieg. Nur einmal je Aufgabe.
function bzFeier() {
  if (!BZ().an || !BZ().stufen_an || !A.bild) return '';   // auch wenn nach „voll“ schon zur Spielzeit gewechselt wurde
  const st = BS.stufeVon(bzKonto(), BZ()), r = BZ();
  let art = null;
  if (A.bzExtraNeu) art = 'extra';
  else if (A.bild.voll) art = 'voll';
  else if (A.bzAufstieg) art = A.bzAufstieg.schnell ? 'schnell' : 'auf';
  if (!art) return '';
  if (!A.bzFeierTon && (art === 'voll' || art === 'extra')) { A.bzFeierTon = true; setTimeout(BZS.tonVoll, 250); }
  // Beim Neuzeichnen nach dem Effekt gleich den Endzustand zeigen (kein zweites Mal abspielen)
  const ende = A.bzFeierSeit && Date.now() - A.bzFeierSeit > 300;
  if (!A.bzFeierSeit) A.bzFeierSeit = Date.now();
  const h = BZS.feierHtml(art, { st, vorher: A.bzStart, regeln: r });
  return ende ? h.replace('class="bz-feier ', 'class="bz-feier ende ') : h;
}
const bzZiel = () => { const r = BZ(); const m = r.schnitt ? BS.minutenBis(r.max * 60, r.schnitt, r.faktor, r.stufen) : null; return m ? Math.max(5, Math.round(m / 5) * 5) : null; };   // „etwa 40“: auf 5 gerundet
function bzErklaerung(nochmal = false) {
  protokoll(S, 'merkzettel', { art: 'bildschirm_stufen', aktion: 'gezeigt', ...(nochmal ? { nochmal: true } : {}), ...hb('merkzettel.bildschirm_stufen') });
  sichern();
  oeffneModal(BZS.erklaerungHtml(BZ(), bzZiel()));
}
// Einmalig vor der ersten Aufgabe mit Stufen
function bzErklaerungEinmal() {
  if (!bzStufenAn() || S.verlauf.bzStufenGesehen) return;
  S.verlauf.bzStufenGesehen = true;
  bzErklaerung();
}
// Zeit (Spielzeit oder Bildschirmzeit) in der Aufgabe zeigen? Ohne Spielzeit nur, wenn für Bildschirmzeit geübt wird.
const zeitZeigen = () => bed('spielzeit_zeigen') || istBild();
// „Ab 15 Min. kannst du abschicken. Noch 3 Min.“
const abText = (k) => `Ab ${BS.minText(BS.abSek(BZ()))} kannst du abschicken. Noch ${BS.minText(BS.abSek(BZ()) - k.stand)}`;
// Eigene, neutrale Zeichnungen (keine Marken-Logos)
const konsoleSymbol = (h) => `<svg width="${Math.round(h * 1.6)}" height="${h}" viewBox="0 0 64 40" aria-hidden="true"><rect x="2" y="4" width="14" height="32" rx="7" fill="#5B6B8C"/><rect x="48" y="4" width="14" height="32" rx="7" fill="#5B6B8C"/><rect x="15" y="5" width="34" height="30" rx="3" fill="#1E2A3E"/><rect x="18" y="8" width="28" height="24" rx="1.5" fill="#6C8CCB"/><circle cx="9" cy="14" r="3" fill="#1E2A3E"/><circle cx="55" cy="24" r="3" fill="#1E2A3E"/><circle cx="55" cy="12" r="1.6" fill="#E3EAF7"/><circle cx="58" cy="15" r="1.6" fill="#E3EAF7"/><circle cx="52" cy="15" r="1.6" fill="#E3EAF7"/><path d="M7 26h4M9 24v4" stroke="#E3EAF7" stroke-width="1.6"/></svg>`;
const computerSymbol = (h) => `<svg width="${Math.round(h * 1.2)}" height="${h}" viewBox="0 0 48 40" aria-hidden="true"><rect x="3" y="3" width="42" height="27" rx="3" fill="#1E2A3E"/><rect x="6" y="6" width="36" height="21" rx="1" fill="#8FB0E6"/><path d="M9 22l7-7 5 5 6-8 9 10" stroke="#2F4F8F" stroke-width="2" fill="none"/><rect x="20" y="30" width="8" height="5" fill="#5B6B8C"/><rect x="13" y="35" width="22" height="3" rx="1.5" fill="#5B6B8C"/></svg>`;
const videoSymbol = (h) => `<svg width="${h}" height="${h}" viewBox="0 0 40 40" aria-hidden="true" class="video-symbol"><circle cx="20" cy="20" r="18" fill="#fff" stroke="#2F4F8F" stroke-width="2.5"/><path d="M16 12l12 8-12 8z" fill="#2F4F8F"/></svg>`;
const kopfSymbol = (s) => `<svg width="${s}" height="${s}" viewBox="0 0 24 24" fill="none" stroke="#F5E6C6" stroke-width="1.8" aria-hidden="true"><rect x="5" y="3" width="14" height="18" rx="2"/><path d="M8 7h8M8 12h2M14 12h2M8 16h2M14 16h2"/><path d="M3 3l18 18" stroke="#E9B65A" stroke-width="2.2"/></svg>`;
const vorschauKlein = (id, px) => `<span class="wk-spiel">${spielVorschau(id, Math.round(px))}</span>`;
const schreinIcons = () => `${vorschauKlein('2048', 60)}${vorschauKlein('kristallmine', 60)}${zeitSymbol(56)}${vorschauKlein('runenfall', 60)}`;
const schreinMini = () => `${vorschauKlein('2048', 40)}${zeitSymbol(34)}${vorschauKlein('kristallmine', 40)}`;
const bildIcons = (g = 1) => `${konsoleSymbol(Math.round(44 * g))}${computerSymbol(Math.round(48 * g))}${videoSymbol(Math.round(46 * g))}`;

// ============ Start ============

export async function starten() {
  const eGrund = M.etappe('grunddaten');
  try {
    const [h, a] = await Promise.all([
      fetch('data/hinweise.json').then(r => r.json()),
      fetch('data/aufgaben.json').then(r => r.json())
    ]);
    HINWEISE = h.hinweise;
    HINWEISE.forEach(x => { HMAP[x.id] = x; });
    BASIS_AUFGABEN = a.aufgaben;
    BASIS_IDS = new Set(a.aufgaben.map(x => x.id));
    // Formelübersicht für die Kurz-Hinweise; fehlt sie, gibt es wie früher gleich den langen Hinweis
    FORMELN = await fetch('data/formeluebersicht.json').then(r => r.json()).catch(() => null);
    // Logbuch und Wissensarchiv (Gestaltung Sternzeit); fehlen sie, bleiben die Bereiche leer
    const [lb, wa] = await Promise.all([
      fetch('data/logbuch.json').then(r => r.json()).catch(() => null),
      fetch('data/wissensarchiv.json').then(r => r.json()).catch(() => null)
    ]);
    LOGBUCH = (lb && lb.eintraege) || [];
    ARCHIV = (wa && wa.eintraege) || [];
    await twLaden();
    eGrund();
  } catch (e) {
    $app.innerHTML = `<div class="screen"><div class="karte"><p>Die Aufgaben konnten nicht geladen werden. Schau, ob das Internet an ist, und öffne die App noch einmal.</p></div></div>`;
    return;
  }
  dauerhaftSpeichernAnfragen();
  updateEinrichten();
  document.addEventListener('click', klick);
  document.addEventListener('change', (e) => { if (e.target && e.target.id === 'fb-foto') feedbackFoto(e.target); });
  feedbackKnopfZeigen();
  // Testgerät: Bereich für „Gezielt testen“ gewählt → Übersicht der Stufen aktualisieren
  document.addEventListener('change', (e) => {
    if (e.target && e.target.id === 't-thema') {
      S.testFokusEntwurf = e.target.value;
      // Gezielt testen ist an: neuer Bereich gilt sofort (Stufe bleibt)
      if (testFokus()) { S.testFokus = { thema: e.target.value, stufe: testFokus().stufe }; protokoll(S, 'test_fokus', S.testFokus); sichern(); }
      zeigeEltern();
    }
  });
  document.addEventListener('visibilitychange', sichtbarkeit);
  document.addEventListener('keydown', taste);
  if (BREIT_MQ) { const neu = () => { if (ansicht === 'aufgabe' && A) zeigeAufgabe(); }; BREIT_MQ.addEventListener ? BREIT_MQ.addEventListener('change', neu) : BREIT_MQ.addListener(neu); }
  setInterval(spielTick, 1000);
  setInterval(uebungTick, 5000);
  setInterval(() => { if (ansicht === 'start') zeigeStart(); }, 30000);
  // Einrichtungs-Link aus dem QR-Code (Kamera-App) geöffnet?
  const ausLinkRoh = einrichtungLesen(location.hash);
  const ausLink = ausLinkRoh && ausLinkRoh.art === 'kind' ? ausLinkRoh : null;
  if (location.hash.includes('einrichten=')) history.replaceState(null, '', location.pathname + location.search);
  zeigeStart();
  M.sichtbar();
  M.hochladenMit(() => { const u = S.upload; return S.einstellungen.name && !u.testgeraet && !u.testAls && u.repo && u.token && S.geraetId ? { U, cfg: u, ordner: nutzerOrdner(), geraet: S.geraetId } : null; });
  if (ausLink && imHandyBrowser()) oeffneModal(`<div class="hinweis-text"><h2 class="modal-titel">Erst auf den Home-Bildschirm</h2>${ERST_HOME}<div class="knopf-reihe"><button class="btn btn-haupt" data-act="modalZu">OK</button></div><button class="btn-text klein" data-act="linkImBrowser">Doch hier im Browser einrichten</button></div>`), linkImBrowser = ausLink;
  else if (ausLink) einrichten(ausLink, 'link');
}
let linkImBrowser = null;

// ============ Einrichtung per QR-Code ============

let scanner = null; // { stream, laeuft }

// Repo, Schlüssel und (bei frischem Handy) Name übernehmen. Danach kommt der Spielstand vom Server.
async function einrichten(d, quelle) {
  const nameNeu = d.name && d.name !== S.einstellungen.name ? d.name : '';
  if (nameNeu && S.einstellungen.name && quelle !== 'bestaetigt') {
    oeffneModal(`<div class="hinweis-text"><h2 class="modal-titel">Anderer Name</h2>
      <p>Dieses Handy ist für <b>${esc(S.einstellungen.name)}</b> eingerichtet. Der Code ist für <b>${esc(d.name)}</b>.</p>
      <p>Umstellen auf ${esc(d.name)}? Dann startet das Handy neu für ${esc(d.name)}. Von ${esc(S.einstellungen.name)} bleibt nichts auf dem Handy. Was schon gesichert ist, bleibt auf dem Server.</p>
      <div class="knopf-reihe"><button class="btn btn-haupt" data-act="einrichtenNameJa">Umstellen</button><button class="btn" data-act="modalZu">Abbrechen</button></div></div>`);
    einrichtenWartet = d;
    return;
  }
  if (!d.name && !S.einstellungen.name && !S.upload.testgeraet) {
    oeffneModal(`<div class="hinweis-text"><h2 class="modal-titel">Name fehlt</h2><p>In diesem Code steht kein Name. Bitte in der Eltern-App das Kind auswählen und den Code neu zeigen.</p><button class="btn btn-haupt" data-act="modalZu">OK</button></div>`);
    return;
  }
  oeffneModal(`<div class="hinweis-text"><h2 class="modal-titel">Einrichten …</h2><p>Die Verbindung wird geprüft.</p></div>`);
  try {
    const info = await U.verbindungTesten({ repo: d.repo, token: d.token });
    if (!info.privat) throw new Error('Das Daten-Repo ist öffentlich. Bitte nur ein privates Repo verwenden.');
  } catch (e) {
    oeffneModal(`<div class="hinweis-text"><h2 class="modal-titel">Das hat nicht geklappt</h2><p>${esc(e.message || 'Verbindung nicht möglich.')}</p><button class="btn btn-haupt" data-act="modalZu">OK</button></div>`);
    return;
  }
  if (nameNeu && S.einstellungen.name) await kindWechseln(d, nameNeu);
  else if (nameNeu) S.einstellungen.name = nameNeu;
  S.upload = { ...S.upload, repo: d.repo, token: d.token, fehler: null, tage: {}, standGeprueft: false, standKern: null, standRev: 0, standWartet: false };
  protokoll(S, 'einrichtung_qr', { repo: d.repo, quelle });
  sichern();
  schliesseModal();
  zeigeStart();
  oeffneModal(`<div class="hinweis-text"><h2 class="modal-titel">Eingerichtet</h2><p>Hallo${S.einstellungen.name ? ', ' + esc(S.einstellungen.name) : ''}! Deine Daten werden jetzt gesichert.</p><button class="btn btn-haupt" data-act="modalZu">Weiter</button></div>`);
  if (S.upload.testgeraet) return;
  await syncen(true); // holt einen vorhandenen Spielstand vom Server („Willkommen zurück“)
}
let einrichtenWartet = null;

// Anderes Kind (24.11.): Aliatras Handy bekam einen Code mit „Tobias“ und lud danach ihren Stand in seinen Ordner.
// Jetzt: nicht übertragene Tage noch in den Ordner des bisherigen Kindes schicken, dann leer starten.
async function kindWechseln(d, nameNeu) {
  const alt = S.einstellungen.name, ordnerAlt = nutzerOrdner(alt), u = { ...S.upload, repo: d.repo, token: d.token };
  let tageNachgeholt = 0;
  try {
    const tage = U.nachTagen(U.ohneTestphasen(S.log), e => L.tagKey(e));
    const offen = Object.keys(tage).sort().filter(k => tage[k].length > ((S.upload.tage || {})[k] || 0)).slice(-14);
    for (const tag of offen) {
      const pfad = `daten/${ordnerAlt}/${S.geraetId}/${tag}.json`;
      const server = await U.dateiLesen(u, pfad);
      const eintraege = U.eintraegeZusammen(server && server.eintraege, tage[tag]);
      await U.dateiSchreiben(u, pfad, JSON.stringify({ app: 'lernapp-2048', version: APP_VERSION, nutzer: alt, geraetId: S.geraetId, tag, hochgeladen: new Date().toISOString(), eintraege }), `Lerndaten ${tag}`);
      tageNachgeholt++;
    }
  } catch (e) { /* Wechsel trotzdem: lieber ein Tag fehlt beim bisherigen Kind als falsche Daten beim neuen */ }
  neuesKind(S);
  S.einstellungen.name = nameNeu;
  protokoll(S, 'kind_gewechselt', { von: alt, nach: nameNeu, tage_nachgeholt: tageNachgeholt });
}

function scannerStoppen() {
  if (scanner && scanner.stream) scanner.stream.getTracks().forEach(t => t.stop());
  scanner = null;
}

function jsqrLaden() {
  if (window.jsQR) return Promise.resolve(window.jsQR);
  return new Promise((ok, fehler) => {
    const sc = document.createElement('script');
    sc.src = 'vendor/jsQR.js';
    sc.onload = () => ok(window.jsQR);
    sc.onerror = () => fehler(new Error('Der QR-Leser konnte nicht geladen werden. Ist das Internet an?'));
    document.head.appendChild(sc);
  });
}

async function qrScannen() {
  oeffneModal(`<div class="scan-box">
      <h2 class="modal-titel">QR-Code scannen</h2>
      <p class="gedaempft klein">Halte die Kamera auf den Code in der Eltern-App.</p>
      <div class="scan-bild"><video id="scan-video" playsinline muted autoplay></video><span class="scan-rahmen"></span></div>
      <p class="gedaempft klein" id="scan-info">Kamera wird gestartet …</p>
      <details class="klein"><summary>Kamera geht nicht? Link einfügen</summary>
        <textarea id="scan-text" rows="3" placeholder="Link aus der Eltern-App einfügen"></textarea>
        <button class="btn" data-act="scanText">Übernehmen</button>
      </details>
    </div>`, scannerStoppen);
  const info = () => document.getElementById('scan-info');
  try {
    const [jsQR, stream] = await Promise.all([
      jsqrLaden(),
      navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' }, audio: false })
    ]);
    scanner = { stream };
    const video = document.getElementById('scan-video');
    if (!video) { scannerStoppen(); return; }
    video.srcObject = stream;
    await video.play().catch(() => {});
    const canvas = document.createElement('canvas');
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    if (info()) info().textContent = 'Suche nach dem Code …';
    const runde = () => {
      if (!scanner || !document.getElementById('scan-video')) return scannerStoppen();
      if (video.readyState >= 2 && video.videoWidth) {
        const f = Math.min(1, 640 / Math.max(video.videoWidth, video.videoHeight));
        canvas.width = Math.round(video.videoWidth * f); canvas.height = Math.round(video.videoHeight * f);
        ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
        const code = jsQR(ctx.getImageData(0, 0, canvas.width, canvas.height).data, canvas.width, canvas.height, { inversionAttempts: 'dontInvert' });
        if (code && code.data) {
          const d = einrichtungLesen(code.data);
          if (d && d.art !== 'kind') { if (info()) info().textContent = 'Das ist ein Code für die Eltern-App, nicht für dieses Handy.'; }
          else if (d) { scannerStoppen(); schliesseModal(); einrichten(d, 'kamera'); return; }
          else if (info()) info().textContent = 'Das ist kein Einrichtungs-Code aus der Eltern-App.';
        }
      }
      requestAnimationFrame(runde);
    };
    requestAnimationFrame(runde);
  } catch (e) {
    scannerStoppen();
    if (info()) info().textContent = e && e.name === 'NotAllowedError'
      ? 'Die Kamera ist nicht erlaubt. Du kannst den Link unten einfügen.'
      : (e.message || 'Die Kamera konnte nicht gestartet werden. Du kannst den Link unten einfügen.');
  }
}

// ============ Aktualisierung ============

let swReg = null;
let neueVersion = null;
let neuLadenGeplant = false;

async function updateEinrichten() {
  if ('serviceWorker' in navigator) {
    try {
      swReg = await navigator.serviceWorker.register('sw.js', { updateViaCache: 'none' });
      let warSchonGesteuert = !!navigator.serviceWorker.controller;
      navigator.serviceWorker.addEventListener('controllerchange', () => {
        // Neuer Offline-Speicher ist aktiv: neu laden, sobald es passt
        if (!warSchonGesteuert) { warSchonGesteuert = true; return; }
        neuLadenGeplant = true;
        neuLadenWennRuhig();
      });
    } catch (e) { /* ohne Offline-Speicher weiter */ }
  }
  updatePruefen();
  setInterval(() => { updatePruefen(); syncen(); }, 15 * 60 * 1000);
}

async function updatePruefen() {
  try {
    const r = await fetch(`version.json?t=${Date.now()}`, { cache: 'no-store' });
    const v = (await r.json()).version;
    if (!v || v === APP_VERSION) return;
    neueVersion = v;
    if (swReg) { try { await swReg.update(); } catch (e) { /* egal */ } }
    neuLadenGeplant = true;
    // Ohne aktiven Offline-Speicher-Wechsel trotzdem nach kurzer Zeit neu laden
    setTimeout(neuLadenWennRuhig, 4000);
  } catch (e) { /* offline: später nochmal */ }
}

// Nur neu laden, wenn niemand mitten in einer Aufgabe oder im Spiel ist
function neuLadenWennRuhig() {
  if (!neuLadenGeplant) return;
  if (ansicht === 'start' || ansicht === 'eltern') {
    // Schutz gegen Neuladen in Dauerschleife, falls der Server noch alte Dateien liefert
    let versuch = null;
    try { versuch = JSON.parse(sessionStorage.getItem('update-versuch') || 'null'); } catch (e) { /* egal */ }
    if (versuch && versuch.v === neueVersion && Date.now() - versuch.t < 10 * 60 * 1000) { neuLadenGeplant = false; return; }
    try { sessionStorage.setItem('update-versuch', JSON.stringify({ v: neueVersion, t: Date.now() })); } catch (e) { /* egal */ }
    protokoll(S, 'update', { von: APP_VERSION, nach: neueVersion });
    sichern();
    location.reload();
  } else {
    const b = document.getElementById('update-hinweis');
    if (!b) {
      const d = document.createElement('div');
      d.id = 'update-hinweis';
      d.className = 'update-hinweis';
      d.innerHTML = 'Neue Version ist da. Sie wird geladen, wenn du zurück zum Start gehst.';
      document.body.appendChild(d);
      setTimeout(() => d.remove(), 6000);
    }
  }
}

// ============ Automatische Übertragung ============

let syncLaeuft = false;

function splitterKurz() {
  const sp = SP.splitterVon(S.splitter);
  return { stand: sp.stand, gesamt: sp.gesamt, frei: sp.frei, preise: SP.preise(sp), tage: sp.tage, zielTag: sp.zielTag, boni: sp.boni, verlauf: sp.verlauf.slice(0, 60),
    steinschieber: S.steinschieber ? { level: (S.steinschieber.level || 0) + 1, geschafft: (S.steinschieber.geschafft || []).length } : null,
    runenfall: S.runenfall ? { rekord: Math.max(S.runenfall.rekord || 0, S.runenfall.punkte || 0) } : null };
}

function standDaten() {
  const { pin, ...einstellungen } = S.einstellungen;
  return {
    app: 'lernapp-2048', version: APP_VERSION, nutzer: S.einstellungen.name, geraetId: S.geraetId, stand: new Date().toISOString(),
    einstellungen, guthaben: S.guthaben, spiel: { punkte: S.spiel.punkte, rekord: S.spiel.rekord, maxKachel: S.spiel.maxKachel },
    genStufen: S.genStufen, spielzeit: R(), splitter: splitterKurz(), paket: S.paket, gewichte: gewichte(), fern: S.fern,
    pakete: pakete() ? S.pakete.map(p => ({ id: p.id, name: p.paket.name, rolle: p.rolle, anteil: p.anteil, ...(p.paket.etappen ? { etappe: p.etappe, etappen: p.paket.etappen.length, ...(p.naechste ? { naechste: p.naechste } : {}) } : {}) })) : null,
    etappeAnzeigen: !!S.etappeAnzeigen, gestaltung: S.gestaltung || 'schrein',
    ...(S.wissen ? { wissen: { stand: SZ.wissenVon(S.wissen).stand, archiv: SZ.archivVon(S.archiv).gekauft } } : {}),
    ...(UZ().an ? { uebung: uzKonto() } : {}),
    ...(BZ().an ? { bildschirm: (k => ({ stand: k.stand, tag: k.tag, heute: k.heute, ...(kasse() ? { kasse: { quelle: S.kasse.quelle, n: S.kasse.n, kum: S.kasse.kum, ...(S.kasse.res ? { reserviert: S.kasse.res.code } : {}) } } : {}) }))(bzKonto()) } : {}), statistik: S.statistik, zusammenfassung7Tage: zusammenfassung(7), letzterExport: S.letzterExport,
    speicher: speicherInfo(S)
  };
}

// Ordnername aus dem Namen: Kleinbuchstaben, Umlaute ausgeschrieben, nur a–z, 0–9 und Bindestrich
export function nutzerOrdner(name = S.einstellungen.name) {
  const o = (name || '').toLowerCase().replace(/ä/g, 'ae').replace(/ö/g, 'oe').replace(/ü/g, 'ue').replace(/ß/g, 'ss')
    .replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
  return o || 'ohne-namen';
}

// Testgerät: Einstellungen eines anderen Schülers ausprobieren (nur lesen, es wird nie etwas in seinen Ordner geschrieben)
const testAls = () => (S.upload.testgeraet && S.upload.testAls) || null;
const fernOrdner = () => testAls() || nutzerOrdner();
let testSchueler = null; // [{ ordner }] aus daten/, nur Ordner mit einstellungen.json
async function testSchuelerLaden() {
  const liste = await U.ordnerLesen(S.upload, 'daten');
  const ordner = liste.filter(f => f.type === 'dir').map(f => f.name);
  const mit = await Promise.all(ordner.map(async o => (await U.ordnerLesen(S.upload, `daten/${o}`)).some(f => f.name === 'einstellungen.json') ? o : null));
  testSchueler = mit.filter(Boolean);
  return testSchueler;
}
// Kurzbeschreibung der Pakete für die Test-Leiste: „BOA Grundlagen 50 % · Zylinder 40 % (Etappe 2) · …“
function paketKurz() {
  if (pakete()) return S.pakete.map(p => `${p.paket.name} ${p.anteil} %${p.paket.etappen ? ` (Etappe ${p.etappe})` : ''}`).join(' · ');
  return S.paket ? `Paket ${S.paket.name}` : '';
}

// Testgerät: Persona direkt auf dem Startbildschirm wählen (es wird nichts gesendet)
function personaWahl(fehler = '') {
  const liste = testSchueler ? [null, ...testSchueler] : null;
  oeffneModal(`<div class="hinweis-text persona-wahl"><h2 class="modal-titel">Testen als …</h2>
    <p class="gedaempft klein">Übernimmt Pakete und Einstellungen aus der Eltern-App. Es wird nichts gesendet, beim Schüler ändert sich nichts.</p>
    ${fehler ? `<p class="meldung">${fehler}</p>` : ''}
    ${!S.upload.token ? '<p>Erst im Elternbereich mit dem Daten-Repo verbinden.</p>'
      : liste ? `<div class="persona-liste">${liste.map(o => `<button class="btn${(testAls() || null) === o ? ' btn-haupt' : ''}" data-act="personaSetzen" data-o="${esc(o || '')}">${o ? esc(ordnerName(o)) : 'Eigene Einstellungen'}</button>`).join('')}</div>`
      : '<p class="gedaempft">Schüler werden geladen …</p>'}
    <button class="btn" data-act="modalZu">Schließen</button></div>`);
  if (!liste && S.upload.token) testSchuelerLaden().then(() => personaWahl()).catch(e => personaWahl(esc(e.message || 'Laden hat nicht geklappt.')));
}

async function testAlsSetzen(ordner) {
  S.upload.testAls = ordner || null;
  S.fern = {}; // neu anfangen, damit alle Werte (auch ältere Versionen) übernommen werden
  S.paket = null; S.pakete = null; S.abweichungen = {}; // Schüler ohne Paket nutzt wie in seiner App das Übungsthema
  // Werte, die nur manche Kinder haben, auf den Standard setzen. Sonst bliebe z. B. „Logbuch Sternzeit“ bei Tobias stehen.
  personaZuruecksetzen(S);
  protokoll(S, 'test_als', { ordner: ordner || null });
  sichern();
  await fernHolen(true);
}
function personaZuruecksetzen(z) {
  for (const f of ['gestaltung', 'ansichtName', 'uzRegeln', 'bzRegeln', 'szRegeln', 'etappeAnzeigen', 'fernEtappen', 'feedbackAn', 'liveAn', 'kasseAn', 'freigaben', 'wochenplan', 'eingriffe', 'wp', 'zuletzt', 'twRegeln', 'tw']) delete z[f];
  delete z.einstellungen.umformStufe;
  for (const b of L.BEDIENUNG) delete z.einstellungen[b.f];
}
const ordnerName = (o) => o.charAt(0).toUpperCase() + o.slice(1);

// Einstellungen aus der Eltern-App holen (daten/<name>/einstellungen.json)
let fernLaeuft = false, fernZuletzt = 0;
async function fernHolen(erzwingen = false) {
  const u = S.upload;
  if (!S.einstellungen.name || !u.repo || !u.token || fernLaeuft) return null;
  if (!erzwingen && Date.now() - fernZuletzt < 2 * 60 * 1000) return null;
  fernLaeuft = true; fernZuletzt = Date.now();
  let geaendert = null;
  try {
    const datei = await U.dateiLesen(u, `daten/${fernOrdner()}/einstellungen.json`);
    S.fern = { ...S.fern, geholt: new Date().toISOString(), fehler: null };
    const vorher = { version: (S.fern && S.fern.version) || 0, app: (S.fern && S.fern.app) || null };
    geaendert = L.fernAnwenden(S, datei, APP_VERSION);
    if (geaendert) protokoll(S, 'fern_einstellungen', { version: S.fern.version, geaendert, ...(vorher.version === S.fern.version ? { nochmal: true, app_vorher: vorher.app } : {}) });
    fsLaden();
  } catch (e) {
    S.fern = { ...S.fern, fehler: e.message || 'Unbekannter Fehler' };
    schluesselStatus(e);
  } finally {
    fernLaeuft = false;
    sichern();
  }
  feedbackKnopfZeigen();
  if ((S.startOffen || []).length) startSenden();
  if (geaendert && geaendert.includes('themenwahl')) await twLaden();
  if (geaendert) {
    if (ansicht === 'start') zeigeStart();
    else if (ansicht === 'eltern') zeigeEltern('Neue Einstellungen aus der Eltern-App übernommen.');
  }
  return geaendert;
}

// ---------- Spielstand online ----------
// Der Stand auf dem Server gewinnt immer (Wunsch Vater). Jede gesicherte Fassung hat eine Nummer (rev).
// Ist auf dem Server eine neuere Fassung als die, die dieses Handy zuletzt kannte, wird sie übernommen –
// auch wenn auf dem Handy inzwischen etwas anderes passiert ist. Erst danach wird hochgeladen.
const standPfad = () => `daten/${nutzerOrdner()}/spielstand.json`;
let standLaeuft = false, standNochmal = false, standZuletztGeprueft = 0;
const ruhigeAnsicht = () => ['start', 'eltern', 'anmeldung', 'bogenzeit'].includes(ansicht);
const revVon = (d) => (d && Number(d.rev)) || 0;
// Eigene Fassung auf dem Server (18.11.): Beim Teilen der Bildschirmzeit geht die App in den Hintergrund. Der Upload kommt an,
// aber das Handy merkt sich die neue Nummer (rev) manchmal nicht mehr (App beendet, z. B. durch Qustodio). Danach galt die
// eigene, ältere Fassung als „neuer“ und wurde übernommen: Bildschirmzeit, die seitdem verdient war, war weg (16.–18.11.).
// Eine Fassung von diesem Handy (gleiche geraetId) ist nie neuer als das Handy selbst. Sie wird nie übernommen,
// außer das Handy ist frisch eingerichtet. Andere Geräte: weiter „Server gewinnt“.
function eigeneFassung(datei) {
  const u = S.upload;
  if (!datei || !S.geraetId || datei.geraetId !== S.geraetId || istFrisch(S)) return false;
  if (revVon(datei) > (u.standRev || 0)) {
    protokoll(S, 'spielstand_eigen', { rev: revVon(datei), vorher: u.standRev || 0, gespeichert: datei.gespeichert });
    u.standRev = revVon(datei);
    u.standKern = null; // gleich noch einmal hochladen (der Stand auf dem Handy ist neuer)
  }
  return true;
}

function standUebernehmen(datei, grund) {
  const warFrisch = istFrisch(S);
  const lokaleCodes = (S.bildschirm && S.bildschirm.gesendet) || [];
  const kontoVorher = { ...bzKonto() }, stufenGesehen = !!(S.verlauf && S.verlauf.bzStufenGesehen);
  if (!spielstandAnwenden(S, datei)) return false;
  const u = S.upload;
  u.standRev = revVon(datei);
  u.standKern = spielstandKern(S);
  // Schon abgeschickte Bildschirmzeit nicht wieder aufs Konto holen (alter Stand vom Moment des Teilens).
  // Erst nach standKern: So unterscheidet sich der Stand vom Server und wird gleich wieder hochgeladen.
  const weg = BS.schonGesendetPruefen(bzKonto(), lokaleCodes);
  if (weg) { protokoll(S, 'bildschirm_korrigiert', { ...weg, rev: u.standRev }); standNochmal = true; }
  // Auftrag 51: Übungsminuten am selben Tag nur steigen lassen, Stufen-Erklärung nicht noch einmal
  const ueb = BS.uebungBehalten(bzKonto(), kontoVorher);
  if (ueb) { protokoll(S, 'uebung_behalten', { server_min: Math.round(ueb.vorher / 6000) / 10, lokal_min: Math.round(ueb.nachher / 6000) / 10, rev: u.standRev }); standNochmal = true; }
  if (stufenGesehen && S.verlauf) S.verlauf.bzStufenGesehen = true;
  kasseStand(); // Kassenbuch (Auftrag 59): das Konto kommt nie aus dem Spielstand
  u.standOnline = { gespeichert: datei.gespeichert, geraetId: datei.geraetId };
  u.standWartet = false;
  protokoll(S, 'spielstand_geladen', { von: datei.geraetId, gespeichert: datei.gespeichert, rev: u.standRev, grund });
  sichern();
  if (ansicht === 'start' || ansicht === 'anmeldung') zeigeStart();
  else if (ansicht === 'eltern') zeigeEltern('Spielstand vom Server übernommen.');
  if (warFrisch) {
    oeffneModal(`<div class="hinweis-text"><h2 class="modal-titel">Willkommen zurück${S.einstellungen.name ? ', ' + esc(S.einstellungen.name) : ''}!</h2>
      <p>Deine Spielzeit und deine Spielstände sind wieder da.</p>
      <button class="btn btn-haupt" data-act="modalZu">Weiter</button></div>`);
  }
  return true;
}

// Server prüfen: neuere Fassung übernehmen. Gibt true zurück, wenn übernommen wurde.
// Während einer Aufgabe oder eines Spiels wird nur vorgemerkt und beim nächsten Startbildschirm übernommen.
async function standAbgleich(erzwingen = false) {
  const u = S.upload;
  if (!S.einstellungen.name || u.testgeraet || u.testAls || !u.repo || !u.token) return false;
  if (!erzwingen && Date.now() - standZuletztGeprueft < 20 * 1000) return false;
  standZuletztGeprueft = Date.now();
  const datei = await standLesen();
  u.standGeprueft = true;
  if (!datei) { sichern(); return false; }
  u.standOnline = { gespeichert: datei.gespeichert, geraetId: datei.geraetId };
  if (eigeneFassung(datei)) { u.standWartet = false; sichern(); return false; }
  if (revVon(datei) > (u.standRev || 0) || (!u.standRev && istFrisch(S))) {
    if (mehrGeraete() && zusammenMoeglich()) return standZusammen(datei);
    if (!ruhigeAnsicht()) { u.standWartet = true; sichern(); return false; }
    return standUebernehmen(datei, 'server-neuer');
  }
  sichern();
  return false;
}

// Mehrere Geräte (25.11., Schalter werte.mehrgeraete): Beide Stände zusammenführen statt „Server gewinnt“ (js/zusammen.js).
// Nur wenn dieses Gerät seit dem letzten Abgleich etwas geändert hat; sonst einfach übernehmen.
// Nicht während eines Spiels (dessen Feld liegt im Spielstand), sonst jederzeit, auch während einer Aufgabe.
const mehrGeraete = () => bed('mehrgeraete');
const zusammenMoeglich = () => ruhigeAnsicht() || ansicht === 'aufgabe' || /^tw/.test(String(ansicht || ''));
function standZusammen(datei) {
  const u = S.upload;
  let basis = null;
  try { basis = u.standKern ? JSON.parse(u.standKern).zustand : null; } catch (e) { basis = null; }
  const kern = spielstandKern(S);
  if (!basis || kern === u.standKern) {
    if (!ruhigeAnsicht() && ansicht !== 'aufgabe') { u.standWartet = true; sichern(); return false; }
    return standUebernehmen(datei, 'server-neuer');
  }
  const lokal = spielstandAus(S).zustand;
  const { zustand, konflikte } = Z.zusammenfuehren(basis, lokal, datei.zustand || {});
  const neu = {};
  for (const k of Object.keys(zustand)) if (JSON.stringify(zustand[k]) !== JSON.stringify(lokal[k])) neu[k] = zustand[k];
  const lokaleCodes = (S.bildschirm && S.bildschirm.gesendet) || [];
  if (Object.keys(neu).length) spielstandAnwenden(S, { ...datei, zustand: neu, einstellungen: null });
  const weg = BS.schonGesendetPruefen(bzKonto(), lokaleCodes);
  if (weg) protokoll(S, 'bildschirm_korrigiert', { ...weg, rev: revVon(datei) });
  kasseStand();
  u.standRev = revVon(datei);
  u.standKern = JSON.stringify({ zustand: datei.zustand, einstellungen: datei.einstellungen }); // Basis = Server; der zusammengeführte Stand geht gleich hoch
  u.standOnline = { gespeichert: datei.gespeichert, geraetId: datei.geraetId };
  u.standWartet = false;
  protokoll(S, 'spielstand_zusammen', { von: datei.geraetId, rev: u.standRev, felder: Object.keys(neu), konflikte: konflikte.length, ...(konflikte.length ? { pfade: konflikte.slice(0, 20) } : {}) });
  sichern();
  if (ansicht === 'start') zeigeStart();
  standNochmal = true;
  setTimeout(() => standHochladen(true), 0);
  return true;
}
// Nach jeder fertigen Aufgabe kurz danach hochladen und vor jeder neuen Aufgabe nachsehen (nur mit Schalter)
let standBaldT = null;
function standBald() {
  if (!mehrGeraete()) return;
  clearTimeout(standBaldT);
  standBaldT = setTimeout(() => standHochladen().catch(() => {}), 3000);
}

// Spielstand hochladen, wenn sich etwas geändert hat. Vorher prüfen, ob der Server eine neuere Fassung hat –
// dann gewinnt der Server und es wird nichts hochgeladen.
// Schlüssel abgelaufen oder ohne Rechte (GitHub 401/403/404): Hinweis auf dem Startbildschirm und in der Bildschirmzeit-Nachricht.
// Keine Verbindung (Status 0) zählt nicht. Der nächste erfolgreiche Upload löscht den Hinweis.
const SCHLUESSEL_STATUS = [401, 403, 404];
function schluesselStatus(e) {
  if (e && SCHLUESSEL_STATUS.includes(e.status) && !S.upload.testgeraet) S.upload.schluesselKaputt = { status: e.status, seit: (S.upload.schluesselKaputt && S.upload.schluesselKaputt.seit) || new Date().toISOString() };
}
const schluesselKaputt = () => !!(S.upload.token && S.upload.schluesselKaputt && !S.upload.testgeraet);
const SCHLUESSEL_KIND = 'Deine Übungen werden gerade nicht gesichert. Sag bitte Mama oder Papa Bescheid.';
function schluesselKarte() {
  return schluesselKaputt() ? `<section class="info-karte schluessel-karte"><b>${esc(SCHLUESSEL_KIND)}</b><div class="gedaempft">Deine Zeit und deine Punkte bleiben auf dem Handy.</div>${qrKnopf('abgelaufen', 'btn klein')}</section>` : '';
}
// Spielstand vom Server lesen, mit Kennung (sha): Das Schreiben danach braucht die Datei dann nicht noch einmal zu holen.
// juengerAls: ein Ergebnis, das höchstens so alt ist (ms), wird wiederverwendet.
let standGelesen = null;
async function standLesen(juengerAls = 0) {
  if (juengerAls && standGelesen && Date.now() - standGelesen.t < juengerAls) return standGelesen.datei;
  const { inhalt } = await U.dateiMitSha(S.upload, standPfad());
  standGelesen = { t: Date.now(), datei: inhalt };
  return inhalt;
}
async function standHochladen(erzwingen = false) {
  const u = S.upload;
  if (standLaeuft) { if (erzwingen) standNochmal = true; return false; } // läuft schon: danach noch einmal
  if (!S.einstellungen.name || u.testgeraet || u.testAls || !u.repo || !u.token || u.standWartet) return false;
  standNochmal = false;
  const kern = spielstandKern(S);
  if (!erzwingen && kern === u.standKern) return false;
  standLaeuft = true;
  try {
    const server = await standLesen(5000); // eben beim Abgleich gelesen: nicht noch einmal holen (6.12., Ladezeit)
    u.standGeprueft = true;
    if (server && revVon(server) > (u.standRev || 0) && !eigeneFassung(server)) {
      if (mehrGeraete() && zusammenMoeglich()) { standLaeuft = false; standZusammen(server); return false; }
      if (ruhigeAnsicht()) standUebernehmen(server, 'server-neuer');
      else u.standWartet = true;
      return false;
    }
    const datei = { ...spielstandAus(S), rev: revVon(server) + 1 };
    standGelesen = null;
    await U.dateiSchreiben(u, standPfad(), JSON.stringify(datei), `Spielstand ${datei.rev}`);
    standGelesen = { t: Date.now(), datei };
    u.standRev = datei.rev;
    u.standKern = kern;
    u.standOnline = { gespeichert: datei.gespeichert, geraetId: S.geraetId };
    u.standFehler = null;
    u.schluesselKaputt = null;
    return true;
  } catch (e) {
    u.standFehler = e.message || 'Unbekannter Fehler';
    schluesselStatus(e);
    return false;
  } finally {
    standLaeuft = false;
    sichern();
    // Hat sich während des Hochladens etwas Wichtiges geändert (z. B. Bildschirmzeit abgeschickt), gleich noch einmal
    if (standNochmal) { standNochmal = false; setTimeout(() => standHochladen(true), 0); }
  }
}

// ---------- Kassenbuch der Bildschirmzeit (Auftrag 59) ----------
// Mit Schalter werte.kasse (Tobias): Die verdiente Zeit steht als Buchungen in daten/<name>/konto/mathe-<handy>.json,
// abgeschickt wird über daten/<name>/konto/auszahlungen.json (nur schreiben, wenn unverändert). Das Konto auf dem Handy
// (S.bildschirm.stand) wird daraus berechnet und kommt nie aus einem übernommenen Spielstand. Ohne Schalter: wie bisher.
let kasseGeprueft = null; // einmal geprüftes Kassenbuch (immer dasselbe Objekt, damit laufende Abläufe es nicht verlieren)
const kasseAn = () => !!(S.kasseAn && BZ().an && S.geraetId && S.einstellungen.name && !S.upload.testgeraet && !S.upload.testAls);
function kasse() {
  if (!kasseAn()) return null;
  const quelle = K.quelleId('mathe', S.geraetId);
  if (S.kasse && S.kasse === kasseGeprueft && S.kasse.quelle === quelle) return S.kasse;
  const k = K.kasseVon(S.kasse);
  if (k && k.quelle === quelle) { S.kasse = kasseGeprueft = k; return k; }
  const konto = bzKonto();
  S.kasse = kasseGeprueft = K.kasseNeu('mathe', S.geraetId, konto);
  protokoll(S, 'kasse_start', { quelle, uebertrag: S.kasse.kum, aufgaben: S.kasse.kumA });
  sichern();
  return S.kasse;
}
// Konto für Anzeige und Abschicken aus dem Kassenbuch berechnen
function kasseStand() {
  const k = kasse();
  if (!k) return null;
  const a = K.anzeige(k), konto = bzKonto(), m = a.je.mathe || { a: 0, ms: 0 };
  konto.stand = a.sek; konto.aufgaben = m.a; konto.ms = Object.values(a.je).reduce((s, x) => s + x.ms, 0); konto.msVoll = true;
  if (k.res) konto.code = k.res.code;
  return a;
}
const kassePfadA = () => K.auszahlungsPfad(nutzerOrdner());
// Eigene Buchungen hochladen (nie mit weniger überschreiben)
let kasseHochLaeuft = null;
function kasseHochladen() {
  if (!kasseHochLaeuft) kasseHochLaeuft = kasseHochladenJetzt().finally(() => { kasseHochLaeuft = null; });
  return kasseHochLaeuft;
}
async function kasseHochladenJetzt() {
  const k = kasse(), u = S.upload;
  if (!k || !u.repo || !u.token) return false;
  if (k.n <= k.hochN) return true;
  const pfad = K.quellPfad(nutzerOrdner(), k.quelle);
  const server = await U.dateiLesen(u, pfad);
  if (!K.darfSchreiben(k, server)) {
    // Auf dem Server stehen mehr Buchungen als hier (sollte nicht vorkommen): nichts verlieren, Summen übernehmen
    protokoll(S, 'kasse_server_mehr', { server_n: server.n, lokal_n: k.n });
    Object.assign(k, { n: server.n, kum: Math.max(k.kum, server.kum || 0), kumA: Math.max(k.kumA, server.kumA || 0), kumMs: Math.max(k.kumMs, server.kumMs || 0) });
  }
  const konto = bzKonto(), nVorher = k.n;
  await U.dateiSchreiben(u, pfad, JSON.stringify(K.quellDatei(k, S.geraetId, { tag: konto.tag, sek: konto.heute })), `Konto ${k.quelle} ${k.n}`);
  k.hochN = Math.max(k.hochN, nVorher);
  sichern();
  if (k.n > k.hochN) return kasseHochladenJetzt(); // während des Hochladens neu gebucht
  return true;
}
// Auszahlungen und die anderen Quellen (z. B. Lese-App) lesen. Gibt { inhalt, sha } der Auszahlungen zurück.
async function kasseLesen() {
  const k = kasse(), u = S.upload, o = nutzerOrdner();
  const a = await U.dateiMitSha(u, kassePfadA());
  const liste = await U.ordnerLesen(u, `daten/${o}/${K.ORDNER}`);
  const fremd = [];
  for (const f of liste) {
    if (f.type !== 'file' || !f.name.endsWith('.json') || f.name === 'auszahlungen.json' || f.name === `${k.quelle}.json`) continue;
    try { fremd.push(await U.dateiLesen(u, f.path)); } catch (e) { /* diese Quelle später */ }
  }
  K.serverStand(k, a.inhalt, fremd);
  return a;
}
// Reservieren (beim Öffnen des Abschicken-Bildschirms): Auszahlung mit Code, noch nicht geteilt.
let kasseRes = { laeuft: false, fehler: null };
async function kasseReservieren() {
  const k = kasse(), u = S.upload;
  if (!k || kasseRes.laeuft) return;
  kasseRes = { laeuft: true, fehler: null };
  M.lauf('abschicken');
  try {
    await kasseHochladen();
    for (let versuch = 0; versuch < 4; versuch++) {
      const a = await kasseLesen();
      const code = (k.res && k.res.code) || bzKonto().code || BS.neuerCode();
      const r = K.reservieren(a.inhalt, K.quellenStand(k, k.fremd), { res: k.res, code, app: 'mathe', geraet: S.geraetId, neu: BS.neuerCode });
      if (r.schonGeteilt) { k.res = null; continue; }
      if (!r.datei) break; // nichts Neues zu buchen
      if (await U.dateiSchreibenWenn(u, kassePfadA(), JSON.stringify(r.datei, null, 1), a.sha, `Bildschirmzeit ${r.eintrag.code}`)) {
        k.res = r.eintrag; k.bez = r.datei.bezahlt;
        protokoll(S, 'kasse_reserviert', { code: r.eintrag.code, sekunden: r.eintrag.sek, mathe: r.eintrag.mathe, lesen: r.eintrag.lesen });
        break;
      }
      // jemand anderes (z. B. die Lese-App) war schneller: neu lesen und noch einmal
    }
  } catch (e) {
    kasseRes.fehler = e && e.status === 0 ? 'offline' : 'fehler';
    schluesselStatus(e);
  } finally {
    kasseRes.laeuft = false;
    kasseStand(); sichern();
    if (ansicht === 'bildschirm') zeigeBildschirmzeit();
    M.sichtbar();
  }
}
// Nach dem Teilen: Status „geteilt“ eintragen (Eltern-App zählt nur geteilte als eingelöst). Wird bis zum Erfolg wiederholt.
async function kasseMelden() {
  const k = kasse(), u = S.upload;
  if (!k || !k.melden.length || !u.repo || !u.token) return;
  for (let versuch = 0; versuch < 4 && k.melden.length; versuch++) {
    const a = await U.dateiMitSha(u, kassePfadA());
    let d = a.inhalt;
    for (const c of k.melden) { const neu = K.alsGeteilt(d, c, undefined, S.geraetId); if (neu) d = neu; }
    if (d === a.inhalt || await U.dateiSchreibenWenn(u, kassePfadA(), JSON.stringify(d, null, 1), a.sha, `Bildschirmzeit geteilt ${k.melden.join(', ')}`)) { k.melden = []; break; }
  }
  sichern();
}
let kasseSyncZuletzt = 0;
async function kasseSync() {
  if (!kasse()) return;
  await kasseHochladen();
  await kasseMelden();
  if (Date.now() - kasseSyncZuletzt > 5 * 60 * 1000) { kasseSyncZuletzt = Date.now(); await kasseLesen(); kasseStand(); sichern(); }
}

// ---------- Live-Anzeige für die Eltern-App ----------
// Nur Ereignisse: „startet Übung“, „startet Spiel“, „verlässt die App“. Ein Commit nur, wenn sich der Zustand ändert.
// Das Lebenszeichen dazwischen sind die normalen Lerndaten (höchstens alle 10 Minuten).
let liveZustand = null;
async function liveMelden(zustand, extra = {}) {
  const u = S.upload;
  if (!S.liveAn || !S.einstellungen.name || u.testgeraet || u.testAls || !u.repo || !u.token) return;
  const key = zustand + '|' + (extra.spiel || '');
  if (key === liveZustand) return;
  liveZustand = key;
  const inhalt = { format: 'live-1', zustand, seit: new Date().toISOString(), geraetId: S.geraetId, version: APP_VERSION, ...extra };
  try { await U.dateiSchreiben(u, `daten/${nutzerOrdner()}/live.json`, JSON.stringify(inhalt, null, 1), `Live: ${zustand}`); }
  catch (e) { liveZustand = null; }
}
protokollBeobachten((typ, d) => {
  if (typ === 'aufgabe_start') liveMelden('uebung', { thema: d.thema || null, zweck: zweck || null });
  else if (typ === 'spiel_start' && !d.test) liveMelden('spiel', { spiel: d.spiel || null });
});

async function syncen(erzwingen = false) {
  M.lauf('hochladen');
  try { return await syncenInnen(erzwingen); } finally { M.sichtbar(); }
}
async function syncenInnen(erzwingen) {
  const u = S.upload;
  // Neue Einstellungen übernommen? Dann gleich den Stand melden, damit die Eltern-App es sieht.
  if (await fernHolen(erzwingen)) erzwingen = true;
  bogenPruefen(erzwingen).catch(() => {});
  if (!S.einstellungen.name || u.testgeraet || u.testAls || !u.repo || !u.token) return null;
  try { wpEingriffeMelden(); wpPlanIst('sync'); } catch (e) { /* egal */ }
  try { await standAbgleich(erzwingen); } catch (e) { /* später nochmal */ }
  standHochladen(erzwingen);
  twHochladen().catch(() => {});
  kasseSync().catch(() => {});
  if (syncLaeuft) return null;
  if (!erzwingen && Date.now() - (u.versuch || 0) < 10 * 60 * 1000) return null;
  syncLaeuft = true;
  u.versuch = Date.now();
  let anzahl = 0;
  try {
    const tage = U.nachTagen(U.ohneTestphasen(S.log), d => L.tagKey(d));
    const offen = Object.keys(tage).sort().filter(k => tage[k].length > (u.tage[k] || 0)).slice(-14);
    for (const tag of offen) {
      // Nie mit weniger überschreiben: Was schon auf dem Server liegt, bleibt (z. B. nach vollem Speicher auf dem Handy).
      const pfad = `daten/${nutzerOrdner()}/${S.geraetId}/${tag}.json`;
      const server = await U.dateiLesen(u, pfad);
      const eintraege = U.eintraegeZusammen(server && server.eintraege, tage[tag]);
      const inhalt = JSON.stringify({ app: 'lernapp-2048', version: APP_VERSION, nutzer: S.einstellungen.name, geraetId: S.geraetId, tag, hochgeladen: new Date().toISOString(), eintraege });
      await U.dateiSchreiben(u, pfad, inhalt, `Lerndaten ${tag}`);
      u.tage[tag] = tage[tag].length;
      anzahl++;
    }
    if (anzahl || erzwingen) await U.dateiSchreiben(u, `daten/${nutzerOrdner()}/${S.geraetId}/stand.json`, JSON.stringify(standDaten(), null, 1), 'Stand');
    u.letzter = new Date().toISOString();
    u.fehler = null;
    u.schluesselKaputt = null;
  } catch (e) {
    u.fehler = e.message || 'Unbekannter Fehler';
    schluesselStatus(e);
  } finally {
    syncLaeuft = false;
    sichern();
  }
  return anzahl;
}

// ============ Startbildschirm ============

// Auftrag 78 (4.12.): Ohne Schlüssel keine Übung. Der Name kommt nur noch aus dem QR-Code. Testgeräte dürfen weiter ohne.
const EINRICHTUNG_FEHLT = 'Die App ist noch nicht eingerichtet. Ohne Einrichtung werden deine Übungen nicht gespeichert und du bekommst keine Bildschirmzeit. Bitte Mama oder Papa, den QR-Code zu scannen.';
const EINRICHTUNG_WO = 'Den QR-Code findest du in der Eltern-App unter Einstellungen → Kinder-Handy.';
const eingerichtet = () => !!(S.upload.token || S.upload.testgeraet);
// Ereignis einrichtung_fehlt einmal am Tag je Grund (kein_schluessel | abgelaufen)
function einrichtungFehltMelden(grund) {
  const tag = L.tagKey(new Date());
  S.einrichtungGemeldet = S.einrichtungGemeldet || {};
  if (S.einrichtungGemeldet[grund] === tag) return;
  S.einrichtungGemeldet[grund] = tag;
  protokoll(S, 'einrichtung_fehlt', { grund, ...(grund === 'abgelaufen' && S.upload.schluesselKaputt ? { status: S.upload.schluesselKaputt.status } : {}) });
  sichern();
}
const qrKnopf = (grund, klasse = 'btn btn-haupt btn-gross') => `<button class="${klasse}" data-act="einrichtungQr" data-grund="${grund}">QR-Code scannen</button>`;
function zeigeNichtEingerichtet() {
  setzeAnsicht('anmeldung');
  einrichtungFehltMelden('kein_schluessel');
  $app.innerHTML = `
  <div class="screen anmeldung">
    <div class="anmeldung-logo" id="logo">${sechseck(88, '#DCEDED', '#1F6F75', '<text x="12" y="12.6" text-anchor="middle" dominant-baseline="central" font-family="Cinzel, serif" font-weight="700" font-size="6" fill="#0E4A4F">2048</text>')}</div>
    <h1 class="mitte">Schrein der Zahlen</h1>
    <section class="karte anmeldung-karte">
      <p class="einrichtung-text"><b>${esc(EINRICHTUNG_FEHLT)}</b></p>
      ${qrKnopf('kein_schluessel')}
      <p class="gedaempft klein">${esc(EINRICHTUNG_WO)}</p>
    </section>
  </div>`;
  langDruecken(document.getElementById('logo'), elternZugang);
}

function zeigeAnmeldung(fehler = '') {
  if (!S.upload.testgeraet) return zeigeNichtEingerichtet();
  setzeAnsicht('anmeldung');
  $app.innerHTML = `
  <div class="screen anmeldung">
    <div class="anmeldung-logo">${sechseck(88, '#DCEDED', '#1F6F75', '<text x="12" y="12.6" text-anchor="middle" dominant-baseline="central" font-family="Cinzel, serif" font-weight="700" font-size="6" fill="#0E4A4F">2048</text>')}</div>
    <h1 class="mitte">Schrein der Zahlen</h1>
    <section class="karte anmeldung-karte">
      <p class="gedaempft klein">Testgerät</p>
      <label class="feld-label gross" for="a-name">Wie heißt du?</label>
      <input id="a-name" class="name-feld" type="text" maxlength="20" autocomplete="off" autocapitalize="words" spellcheck="false" placeholder="Dein Vorname">
      <p class="gedaempft" id="a-fehler">${esc(fehler)}</p>
      <button class="btn btn-haupt btn-gross" data-act="anmelden">Los geht's</button>
      <button class="btn-text klein" data-act="qrScannen">Mit QR-Code aus der Eltern-App einrichten</button>
    </section>
  </div>`;
  const f = document.getElementById('a-name');
  f.addEventListener('keydown', e => { if (e.key === 'Enter') anmelden(); });
  setTimeout(() => f.focus(), 50);
}

function anmelden() {
  if (!S.upload.testgeraet) return zeigeNichtEingerichtet();
  const name = (document.getElementById('a-name').value || '').trim().replace(/\s+/g, ' ').slice(0, 20);
  if (name.length < 2) return zeigeAnmeldung('Bitte gib deinen Namen ein.');
  S.einstellungen.name = name;
  S.upload.tage = {};
  S.upload.standGeprueft = false; S.upload.standKern = null; S.upload.standRev = 0; S.upload.standWartet = false;
  protokoll(S, 'anmeldung', { name });
  sichern();
  zeigeStart();
}

// ---------- Neue Spiele freischalten (Runensplitter) ----------

// Alle Spiele: die ersten drei sind immer offen, die übrigen werden mit Runensplittern freigeschaltet
const SPIEL_INFO = {
  '2048': { text: 'Steine verschmelzen', start: () => zeigeSpiel() },
  runenfeld: { text: 'Formen legen', start: () => zeigeRunenfeld() },
  kristallmine: { text: 'Kristalle sammeln', start: () => zeigeKristallmine() },
  steinschieber: { text: 'Steine schieben', start: () => zeigeSteinschieber() },
  runenfall: { text: 'Reihen füllen', start: () => zeigeRunenfallSpiel() },
  runenreihen: { text: 'Drei gleiche', start: () => zeigeModulSpiel('runenreihen') },
  hoehlenkarte: { text: 'Fallen finden', start: () => zeigeModulSpiel('hoehlenkarte') },
  runenbrecher: { text: 'Mauern brechen', start: () => zeigeModulSpiel('runenbrecher') },
  jadeschlange: { text: 'Schlange lenken', start: () => zeigeModulSpiel('jadeschlange') },
  runengruft: { text: 'Abenteuer in der Gruft', start: () => zeigeModulSpiel('runengruft') }
};
// Runengruft: eigenes Abenteuer, freigeschaltet beim alten Kobold (Schalter „runengruft“ in den Einstellungen)
const RUNENGRUFT = { id: 'runengruft', name: 'Runengruft' };
// Vorerst nur auf Test-Geräten (Wunsch Vater 8.11.: wird noch verbessert). Später wieder: bed('runengruft')
const runengruftAn = () => !!S.upload.testgeraet;
const runengruftFrei = (sp = SP.splitterVon(S.splitter)) => runengruftAn() && (RGF.etageFrei(sp, 0) || !!S.upload.testgeraet);
const IMMER_OFFEN = [{ id: '2048', name: '2048' }, { id: 'runenfeld', name: 'Runenfeld' }, { id: 'kristallmine', name: 'Kristallmine' }];
const SPIEL_START = Object.fromEntries(Object.entries(SPIEL_INFO).filter(([, v]) => v.start).map(([k, v]) => [k, v.start]));

// Darf dieses Spiel gerade gespielt werden? (Test-Handys: alle fertigen Spiele)
function spielOffen(id, sp = SP.splitterVon(S.splitter)) {
  if (IMMER_OFFEN.some(g => g.id === id)) return true;
  if (id === 'runengruft') return runengruftFrei(sp);
  const g = SP.NEUE_SPIELE.find(x => x.id === id);
  return !!g && g.fertig && !!SPIEL_START[id] && (SP.istFrei(sp, id) || !!S.upload.testgeraet);
}
const spielName = (id) => (IMMER_OFFEN.find(g => g.id === id) || SP.NEUE_SPIELE.find(g => g.id === id) || (id === 'runengruft' ? RUNENGRUFT : null) || { name: id }).name;
const letztesOffenes = () => (S.letztesSpiel && spielOffen(S.letztesSpiel) ? S.letztesSpiel : '2048');
function spielStarten(id) { if (spielOffen(id) && SPIEL_START[id]) SPIEL_START[id](); }

// Kleine Bilder der Spiele (eigene Zeichnungen)
function spielBild(id, size = 44) {
  const j = '#5FE8B4', jh = '#B9FFE2', jt = '#1E7A5F', go = '#D8B05A', gh = '#F6DFA2', st = '#3a4644', st2 = '#56645f';
  const k = (x, y, w, h, f, r = 2) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}" fill="${f}"/>`;
  const raute = (cx, cy, r, f) => `<polygon points="${cx},${cy - r} ${cx + r * 0.8},${cy} ${cx},${cy + r} ${cx - r * 0.8},${cy}" fill="${f}"/>`;
  const bilder = {
    '2048': k(4, 4, 18, 18, st2) + k(26, 4, 18, 18, jt) + k(4, 26, 18, 18, go) + k(26, 26, 18, 18, j) + `<text x="35" y="39" font-size="9" font-weight="700" text-anchor="middle" fill="#0c1011">2048</text>`,
    runenfeld: k(6, 6, 11, 11, j) + k(18, 6, 11, 11, j) + k(18, 18, 11, 11, j) + k(6, 30, 11, 11, go) + k(30, 30, 11, 11, go) + k(18, 30, 11, 11, go),
    kristallmine: k(4, 30, 40, 14, '#3b2f21', 3) + `<circle cx="14" cy="22" r="8" fill="${st2}"/>` + raute(32, 18, 12, j) + raute(32, 18, 5, jh),
    steinschieber: k(6, 10, 22, 22, '#8c7b5e', 5) + `<path d="M17 15v12M17 21l-5-4M17 21l5-4" stroke="#2a2219" stroke-width="2.5" fill="none"/>` + `<circle cx="38" cy="34" r="7" fill="none" stroke="${j}" stroke-width="2.5"/>` + `<path d="M30 21h10l-3-3m3 3l-3 3" stroke="${gh}" stroke-width="2" fill="none"/>`,
    runenfall: k(16, 4, 10, 10, '#8569c9') + k(6, 14, 10, 10, '#8569c9') + k(16, 14, 10, 10, '#8569c9') + k(26, 14, 10, 10, '#8569c9') + k(4, 34, 10, 10, j) + k(14, 34, 10, 10, go) + k(24, 34, 10, 10, '#4a8fc0') + k(34, 34, 10, 10, j),
    runenreihen: raute(12, 24, 9, j) + raute(24, 24, 9, j) + raute(36, 24, 9, j) + raute(24, 8, 6, go) + raute(24, 40, 6, '#c96a45'),
    hoehlenkarte: [0, 1, 2].map(r => [0, 1, 2].map(c => k(5 + c * 13, 5 + r * 13, 11, 11, (r + c) % 2 ? st : st2))).flat().join('') + `<text x="23.5" y="27" font-size="10" font-weight="700" text-anchor="middle" fill="${jh}">2</text>` + raute(36, 36, 5, go),
    runenbrecher: [0, 1, 2, 3].map(c => k(3 + c * 11, 6, 9, 6, c % 2 ? go : j)).join('') + [0, 1, 2].map(c => k(8 + c * 11, 14, 9, 6, jt)).join('') + `<circle cx="28" cy="30" r="4" fill="${jh}"/>` + k(12, 40, 22, 4, gh),
    jadeschlange: `<path d="M8 38 C8 24, 22 30, 24 20 S38 8, 40 10" stroke="${j}" stroke-width="7" fill="none" stroke-linecap="round"/><circle cx="40" cy="10" r="5" fill="${jh}"/>` + raute(12, 12, 5, go)
  };
  return `<svg class="spiel-bild" width="${size}" height="${size}" viewBox="0 0 48 48" aria-hidden="true">${bilder[id] || ''}</svg>`;
}

// Startbildschirm: zuletzt gespieltes Spiel direkt, alle Spiele auf einer eigenen Seite
function spieleStartHtml() {
  const sp = SP.splitterVon(S.splitter);
  const id = letztesOffenes();
  const n = SP.naechstes(sp);
  const bereit = n && n.fehlt === 0 && n.spiel.fertig;
  const anteil = n ? Math.min(100, Math.round(sp.stand / Math.max(1, n.preis) * 100)) : 100;
  return `<div class="spiel-start">
      ${koboldKarteHtml(sp)}
      <button class="btn btn-amber-rand weiter-spiel" data-act="zumSpiel">${spielVorschau(id, 40)}<span><span class="klein">Weiter mit</span><b>${esc(spielName(id)).replace(/^(Kristall|Stein|Runen|Höhlen|Jade)(.{4,})$/, '$1&shy;$2')}</b></span></button>
      <button class="spiele-knopf${bereit ? ' bereit' : ''}" data-act="spielauswahl">
        <span class="spiele-knopf-kopf"><b>Alle Spiele</b><span class="splitter-mini">${splitterSymbol(16)}${sp.stand}</span></span>
        ${n ? `<span class="balken"><i style="width:${anteil}%"></i></span>
        <span class="klein">${bereit ? `Neues Spiel bereit: ${esc(n.spiel.name)}!` : `Nächstes: ${esc(n.spiel.name)} · noch ${n.fehlt}`}</span>` : '<span class="klein">Alle Spiele frei!</span>'}
      </button>
    </div>`;
}

// Der alte Kobold wartet am Schrein (ab 300 Runensplittern, solange die Runengruft zu ist)
function koboldKarteHtml(sp) {
  if (!runengruftAn() || !RGF.koboldDa(sp)) return '';
  setTimeout(koboldMinisMalen, 0);
  return `<button class="kobold-karte" data-act="kobold"><canvas class="kobold-mini" width="96" height="96" aria-hidden="true"></canvas><span><b>Ein alter Kobold wartet am Schrein</b><span class="klein">Er will dir etwas zeigen.</span></span></button>`;
}
function koboldMinisMalen() {
  document.querySelectorAll('canvas.kobold-mini').forEach(c => {
    const g = c.getContext('2d'); g.clearRect(0, 0, c.width, c.height);
    g.save(); g.translate(c.width * 0.42, c.height * 0.97); koboldMalen(g, 1200, c.width / 230, false, true); g.restore();
  });
}

function spielKarte(g, sp, n) {
  const offen = spielOffen(g.id, sp);
  const frei = IMMER_OFFEN.some(x => x.id === g.id) || SP.istFrei(sp, g.id) || (g.id === 'runengruft' && offen);
  const info = SPIEL_INFO[g.id] || {};
  const zuletzt = g.id === letztesOffenes();
  if (frei) {
    return `<button class="spiel-karte offen${zuletzt ? ' zuletzt' : ''}" data-act="neuspiel" data-id="${g.id}">
      ${spielVorschau(g.id, 64)}<b>${esc(g.name)}</b><span class="klein">${zuletzt ? 'Zuletzt gespielt' : esc(info.text || '')}</span></button>`;
  // (Anleitung offener Spiele über das Fragezeichen im Spiel)
  }
  const istNaechstes = n && n.spiel.id === g.id;
  const preis = SP.preise(sp)[SP.NEUE_SPIELE.findIndex(x => x.id === g.id)];
  const test = (ANLEITUNGEN[g.id] ? `<button class="spiel-test anl" data-act="anleitung" data-id="${g.id}">So geht's</button>` : '') + (offen ? `<button class="spiel-test" data-act="neuspiel" data-id="${g.id}">Test: jetzt spielen</button>` : '');
  if (istNaechstes) {
    const anteil = Math.min(100, Math.round(sp.stand / Math.max(1, preis) * 100));
    const bereit = n.fehlt === 0 && g.fertig;
    return `<div class="spiel-karte naechstes${bereit ? ' bereit' : ''}">
      <div class="naechstes-kopf">${spielVorschau(g.id, 56)}<div><span class="klein">Nächstes Spiel</span><b>${esc(g.name)}</b><span class="klein">${esc(info.text || '')}</span></div></div>
      <span class="balken" role="progressbar" aria-valuemin="0" aria-valuemax="${preis}" aria-valuenow="${Math.min(sp.stand, preis)}"><i style="width:${anteil}%"></i></span>
      <span class="klein">${bereit ? `Kostet ${preis} Runensplitter. Du hast genug!` : !g.fertig && n.fehlt === 0 ? 'Genug Splitter! Das Spiel ist noch in Arbeit.' : `Noch ${n.fehlt} Runensplitter · ${sp.stand} von ${preis}`}</span>
      ${bereit ? `<button class="btn btn-jade-hell" data-act="freischalten" data-id="${g.id}">Freischalten</button>` : ''}${test}
    </div>`;
  }
  return `<div class="spiel-karte zu">
    <span class="schloss-bild">${spielVorschau(g.id, 64)}</span><b>${esc(g.name)}</b>
    <span class="klein">${g.fertig ? `${splitterSymbol(13)} ${preis}` : 'kommt bald'}</span>${test}
  </div>`;
}

function zeigeSpieleSeite() {
  if (ansicht === 'spiel') spielBeenden();
  setzeAnsicht('spiele');
  const sp = SP.splitterVon(S.splitter);
  const n = SP.naechstes(sp);
  const offen = [...(runengruftFrei(sp) ? [RUNENGRUFT] : []), ...IMMER_OFFEN, ...SP.NEUE_SPIELE.filter(g => SP.istFrei(sp, g.id))];
  const gesperrt = SP.NEUE_SPIELE.filter(g => !SP.istFrei(sp, g.id));
  $app.innerHTML = `
  <div class="spiele-zauber" aria-hidden="true"><div class="sz-lichter"><i></i><i></i><i></i><i></i></div>
    <div class="sz-staub">${Array.from({ length: 30 }, (_, k) => `<span class="${k % 3 === 0 ? 'gold' : 'jade'}" style="left:${(k * 37 + 5) % 100}%;--dauer:${10 + (k * 13) % 10}s;--verz:-${(k * 1.9) % 18}s;--drift:${((k * 29) % 50) - 25}px;--gr:${2 + (k % 3)}px"></span>`).join('')}</div></div>
  <div class="screen spiele-seite">
    <header class="topbar"><button class="btn-text" data-act="start">← Zurück</button><b class="spiele-titel"><span class="sz-rune">✦</span>Spiele<span class="sz-rune">✦</span></b>
      <button class="splitter-chip dunkel" data-act="erfolge" aria-label="Runensplitter und Erfolge">${splitterSymbol(22)}<b>${sp.stand}</b></button></header>
    <div class="spiele-uhr">${zeitSymbol(22)} <b>${L.formatZeit(S.guthaben)}</b> Spielzeit</div>
    ${koboldKarteHtml(sp)}
    <h2 class="spiele-abschnitt"><span>Deine Spiele</span></h2>
    <div class="spiele-gitter">${offen.map(g => spielKarte(g, sp, n)).join('')}</div>
    ${gesperrt.length ? `<h2 class="spiele-abschnitt"><span>Noch zu entdecken</span></h2>
    <p class="spiele-hinweis">Mit Runensplittern aus deinen Aufgaben schaltest du sie nacheinander frei.</p>
    <div class="spiele-gitter">${gesperrt.map(g => spielKarte(g, sp, n)).join('')}</div>` : ''}
    ${S.guthaben <= 0 ? '<p class="spiele-hinweis">Keine Spielzeit mehr. Mach ein paar Aufgaben!</p>' : ''}
    <button class="btn btn-haupt btn-gross" data-act="aufgaben">Aufgaben machen</button>
  </div>`;
}

// ---------- Der alte Kobold: Runengruft für alle Runensplitter ----------
const KOBOLD_SAETZE = [
  'Hm. Ich rieche Runensplitter. Viele.',
  'Unter dem Schrein liegt eine alte Gruft. Ich kenne den Weg hinab.',
  'Gib mir alle deine Splitter. Dann öffne ich dir das Tor.'
];
let koboldSchleife = null;
function koboldBild() {
  cancelAnimationFrame(koboldSchleife);
  const male = (t) => {
    const c = document.querySelector('#kobold-bild');
    if (!c) return;
    const g = c.getContext('2d'); g.clearRect(0, 0, c.width, c.height);
    g.save(); g.translate(c.width * 0.42, c.height * 0.96); koboldMalen(g, t, c.height / 300, RGF.rgVon(SP.splitterVon(S.splitter)).kobold, ruhigeBewegung()); g.restore();
    koboldSchleife = requestAnimationFrame(male);
  };
  koboldSchleife = requestAnimationFrame(male);
}
const ruhigeBewegung = () => { try { return matchMedia('(prefers-reduced-motion: reduce)').matches; } catch (e) { return false; } };
function koboldZeigen(schritt = 0) {
  const sp = SP.splitterVon(S.splitter);
  if (!runengruftAn() || !RGF.koboldDa(sp)) return;
  if (schritt === 0) protokoll(S, 'kobold', { aktion: 'gezeigt', stand: sp.stand });
  const letzter = schritt === KOBOLD_SAETZE.length - 1;
  oeffneModal(`<div class="kobold-dialog"><canvas id="kobold-bild" width="260" height="240" aria-hidden="true"></canvas>
    <span class="kobold-wer">Der alte Kobold</span><p>${KOBOLD_SAETZE[schritt]}</p>
    ${letzter ? `<p class="klein gedaempft">Du hast ${sp.stand} Runensplitter.</p>` : ''}
    <div class="knopf-reihe">${letzter ? '<button class="btn" data-act="koboldSpaeter">Noch nicht</button><button class="btn btn-haupt" data-act="koboldJa">Ja, nimm sie</button>' : `<button class="btn btn-haupt" data-act="koboldWeiter" data-schritt="${schritt + 1}">Weiter</button>`}</div></div>`,
    () => { cancelAnimationFrame(koboldSchleife); if (ansicht === 'spiele') zeigeSpieleSeite(); else if (ansicht === 'start') zeigeStart(); });
  koboldBild();
}
function koboldSpaeter() {
  protokoll(S, 'kobold', { aktion: 'spaeter' }); sichern();
  oeffneModal(`<div class="kobold-dialog"><canvas id="kobold-bild" width="260" height="240" aria-hidden="true"></canvas>
    <span class="kobold-wer">Der alte Kobold</span><p>Gut. Ich warte hier am Schrein. Ich habe Zeit. Viel Zeit.</p>
    <div class="knopf-reihe"><button class="btn btn-haupt" data-act="modalZu">Bis bald</button></div></div>`,
    () => { cancelAnimationFrame(koboldSchleife); if (ansicht === 'spiele') zeigeSpieleSeite(); else if (ansicht === 'start') zeigeStart(); });
  koboldBild();
}
function koboldJa() {
  S.splitter = SP.splitterVon(S.splitter);
  let r;
  if (S.upload.testgeraet) {
    // Testmodus: Tor öffnen, aber keine Splitter abziehen
    if (!RGF.koboldDa(S.splitter)) { schliesseModal(); return; }
    const rg = RGF.rgVon(S.splitter);
    rg.kobold = true; rg.frei = [0]; rg.gegeben = 0;
    r = { gegeben: S.splitter.stand, test: true };
  } else r = RGF.koboldAnnehmen(S.splitter);
  if (!r) { schliesseModal(); return; }
  protokoll(S, 'kobold', { aktion: 'angenommen', gegeben: r.test ? 0 : r.gegeben, test: r.test || undefined });
  sichern();
  standHochladen(true);
  oeffneModal(`<div class="kobold-dialog"><canvas id="kobold-bild" width="260" height="240" aria-hidden="true"></canvas>
    <div class="kobold-zaehler">${splitterSymbol(28)}<b id="kobold-zahl">${r.gegeben}</b></div>
    <span class="kobold-wer">Der alte Kobold</span><p id="kobold-text">Eins, zwei, viele … Danke. Die Splitter brauche ich für die Runen am Tor.</p>
    <div class="knopf-reihe" id="kobold-knoepfe" style="display:none"><button class="btn" data-act="modalZu">Später</button><button class="btn btn-haupt" data-act="neuspiel" data-id="runengruft">Zur Runengruft</button></div></div>`,
    () => { cancelAnimationFrame(koboldSchleife); if (ansicht === 'spiele') zeigeSpieleSeite(); else if (ansicht === 'start') zeigeStart(); });
  koboldBild();
  const start = performance.now(), dauer = ruhigeBewegung() ? 10 : Math.min(3200, 900 + r.gegeben * 1.2);
  const zaehlen = (t) => {
    const el = document.getElementById('kobold-zahl');
    if (!el) return;
    const p = Math.min(1, (t - start) / dauer);
    el.textContent = Math.round(r.gegeben * (1 - (1 - (1 - p) * (1 - p))));
    if (p < 1) requestAnimationFrame(zaehlen);
    else {
      document.getElementById('kobold-text').textContent = r.test ? 'Testmodus: Das Tor ist offen. Die Splitter bleiben bei dir.' : 'Das Tor ist offen. Unten wartet die erste Etage. Für jede weitere Etage brauchen die Runen neue Splitter.';
      if (r.test) document.getElementById('kobold-zahl').textContent = S.splitter.stand;
      document.getElementById('kobold-knoepfe').style.display = '';
    }
  };
  requestAnimationFrame(zaehlen);
}
// Für die Runengruft: Etagen freischalten und Hilfen bezahlen
function runengruftOpt() {
  const sp = () => (S.splitter = SP.splitterVon(S.splitter));
  const HILFE = { tipp: 'Tipp', spur: 'Spur zu einem Geheimnis', trank: 'Heiltrank' };
  return {
    etagen: {
      frei: (nr) => RGF.etageFrei(sp(), nr) || !!S.upload.testgeraet,
      info: (nr) => { const n = RGF.naechsteEtage(sp()); return n && n.etage === nr && n.fertig ? n : null; },
      kaufen: (nr) => {
        const n = RGF.naechsteEtage(sp());
        if (!RGF.etageFreischalten(sp(), nr)) return false;
        protokoll(S, 'runengruft_etage', { etage: nr + 1, preis: n.preis, stand: S.splitter.stand });
        sichern(); standHochladen(true);
        return true;
      }
    },
    splitter: {
      test: !!S.upload.testgeraet,
      stand: () => sp().stand,
      bezahlen: (n, art) => {
        const s0 = sp();
        if (S.upload.testgeraet) { protokoll(S, 'runengruft_hilfe', { art, preis: 0, test: true }); return true; }   // Testmodus: kostet nichts
        if (s0.stand < n) return false;
        SP.gutschreiben(s0, -n, 'kobold_hilfe', `Kobold: ${HILFE[art] || art}`);
        protokoll(S, 'runengruft_hilfe', { art, preis: n, stand: s0.stand });
        sichern();
        return true;
      }
    }
  };
}

function freischaltenJetzt(id) {
  S.splitter = SP.splitterVon(S.splitter);
  const n = SP.naechstes(S.splitter);
  const e = SP.freischalten(S.splitter, id);
  if (!e) return ansicht === 'spiele' ? zeigeSpieleSeite() : zeigeStart();
  protokoll(S, 'freigeschaltet', { spiel: id, preis: n.preis, stand: S.splitter.stand });
  sichern();
  standHochladen(true);
  oeffneModal(`<div class="freischalt-feier"><div class="strahlen" aria-hidden="true"></div>${splitterSymbol(64)}
    <h2 class="modal-titel">${esc(n.spiel.name)} ist frei!</h2>
    <p>Das hast du dir mit deinen Aufgaben verdient.</p>
    <div class="knopf-reihe"><button class="btn btn-haupt" data-act="neuspiel" data-id="${id}">Jetzt spielen</button><button class="btn" data-act="modalZu">Später</button></div></div>`, () => (ansicht === 'spiele' ? zeigeSpieleSeite() : zeigeStart()));
}

let erfolgeZurueck = 'start';
function zeigeErfolge() {
  setzeAnsicht('erfolge');
  const sp = SP.splitterVon(S.splitter);
  const n = SP.naechstes(sp);
  const gestern = (() => { const d = new Date(); d.setDate(d.getDate() - 1); return L.tagKey(d); })();
  const tage = sp.tage && (sp.tage.letzter === S.tag.key || sp.tage.letzter === gestern) ? sp.tage.zahl : 0;
  const zeit = (iso) => new Date(iso).toLocaleDateString('de-DE', { day: 'numeric', month: 'numeric' }) + ' ' + new Date(iso).toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit' });
  // Einzelne Aufgaben-Punkte zusammenfassen, besondere Erfolge einzeln zeigen
  const liste = sp.verlauf.filter(e => !['aufgabe', 'erst'].includes(e.grund)).slice(0, 40);
  const regeln = [['Aufgabe gelöst', 1], ['Im 1. Versuch richtig', '+1'], ['5 am Stück richtig', 3], ['10 am Stück richtig', 6], ['Tagesziel: 10 Aufgaben', 5],
    ['3 Tage am Stück', 10], ['7 Tage am Stück', 25], ['Aufgabe von früher jetzt gelöst', 2], ['Wartende Aufgabe gelöst', 2], ['Eine Stufe aufgestiegen', 5], ['Thema auf höchster Stufe', 15]];
  $app.innerHTML = `
  <div class="screen erfolge">
    <header class="topbar"><button class="btn-text" data-act="${erfolgeZurueck}">← Zurück</button><b>Erfolge</b><span></span></header>
    <section class="splitter-gross">${splitterSymbol(52)}<div><div class="guthaben-zahl">${sp.stand}</div><div class="gedaempft">Runensplitter · insgesamt ${sp.gesamt} verdient</div></div></section>
    <section class="info-karte">
      <div class="info-zeile"><span>Tage am Stück mit Tagesziel</span><b>${tage}</b></div>
      <div class="info-zeile"><span>Heute</span><b>${Math.min(S.tag.aufgaben, SP.TAGESZIEL)} von ${SP.TAGESZIEL} Aufgaben</b></div>
      ${n ? `<div class="info-zeile"><span>Nächstes Spiel</span><b>${esc(n.spiel.name)} · ${n.fehlt ? `noch ${n.fehlt}` : 'bereit'}</b></div>` : '<div class="info-zeile"><span>Alle Spiele</span><b>freigeschaltet</b></div>'}
    </section>
    <h2 class="abschnitt-titel">Deine Erfolge</h2>
    <section class="karte erfolg-liste">${liste.length ? liste.map(e => `<div class="erfolg-zeile"><span class="erfolg-n${e.n < 0 ? ' minus' : ''}">${e.n > 0 ? '+' : ''}${e.n || ''}</span><span>${esc(e.text)}</span><span class="gedaempft klein">${zeit(e.t)}</span></div>`).join('') : '<p class="gedaempft">Noch keine besonderen Erfolge. Löse ein paar Aufgaben!</p>'}</section>
    <h2 class="abschnitt-titel">So bekommst du Runensplitter</h2>
    <section class="karte erfolg-liste">${regeln.map(([t, n]) => `<div class="erfolg-zeile"><span class="erfolg-n">${typeof n === 'number' ? '+' + n : n}</span><span>${t}</span><span></span></div>`).join('')}</section>
  </div>`;
}

function testLeisteHtml() {
  return `<button class="test-leiste" data-act="personaWahl">
      <span class="test-leiste-marke">Testgerät</span>
      <span class="test-leiste-text">Testen als <b>${testAls() ? esc(ordnerName(testAls())) : 'eigene Einstellungen'}</b>${testFokus() ? `<span class="fokus-an">Gezielt testen AN: ${esc(THEMA_NAMEN[testFokus().thema])} · Stufe ${testFokus().stufe}</span>` : paketKurz() ? `<span class="klein">${esc(paketKurz())}</span>` : ''}</span>
      <span class="test-leiste-pfeil">Ändern ›</span>
    </button>`;
}

function zeigeStart() {
  if (!eingerichtet()) return zeigeNichtEingerichtet();
  if (!S.einstellungen.name) return zeigeAnmeldung();
  if (schluesselKaputt()) einrichtungFehltMelden('abgelaufen');
  setzeAnsicht('start');
  if (neuLadenGeplant) { neuLadenWennRuhig(); return; }
  if (S.upload.standWartet) standAbgleich(true).catch(() => {});
  syncen();
  feedbackRueckmeldungHolen();
  setTimeout(feedbackRueckmeldungZeigen, 300);
  tagAktualisieren(S);
  const slot = R().basisMin > 0 ? L.basisSlotJetzt(new Date(), S.einstellungen, S.basisSlot) : null;
  const name = S.einstellungen.name ? `, ${esc(S.einstellungen.name)}` : '';
  const serieAktiv = S.serie.pos > 0 && Date.now() - S.serie.letzteAktivitaet < 20 * 60 * 1000;
  zweck = null;
  etappenAktualisieren();
  const bz = BZ().an ? bzKonto() : null;
  // „Du übst gerade: Zylinder · Etappe 2 von 4“ (nur wenn in der Eltern-App eingeschaltet)
  const einheit = S.etappeAnzeigen && pakete() ? S.pakete.find(p => p.rolle === 'einheit' && p.paket.etappen && p.etappe > 0) : null;
  logbuchAktualisieren();
  if (sternzeit()) return zeigeStartSternzeit({ bz, slot, serieAktiv });
  $app.innerHTML = `
  <div class="screen start">
    <header class="start-kopf">
      <div class="logo" id="logo" title="">${sechseck(56, '#DCEDED', '#1F6F75', '<text x="12" y="12.6" text-anchor="middle" dominant-baseline="central" font-family="Cinzel, serif" font-weight="700" font-size="6" fill="#0E4A4F">2048</text>')}</div>
      <div><h1>Schrein der Zahlen</h1><p class="gedaempft">Hallo${name}!</p></div>
    </header>

    ${S.upload.testgeraet ? testLeisteHtml() : ''}
    ${schluesselKarte()}
    ${bed('spielzeit_zeigen') ? `<section class="guthaben-karte">
      ${zeitSymbol(44)}
      <div><div class="guthaben-zahl">${L.formatZeit(S.guthaben)}</div><div class="gedaempft">Spielzeit</div></div>
      <button class="splitter-chip" data-act="erfolge" aria-label="Runensplitter und Erfolge">${splitterSymbol(26)}<b>${SP.splitterVon(S.splitter).stand}</b></button>
    </section>` : ''}

    ${bz && bz.stand > 0 ? `
    <section class="bz-karte">
      <span class="bz-icons">${videoSymbol(40)}</span>
      <div class="bz-text"><div class="bz-zahl">${BS.minText(bz.stand)}</div><div class="gedaempft">Bildschirmzeit gesammelt</div></div>
      ${BS.kannAbschicken(bz, BZ()) ? '<button class="btn btn-bz" data-act="bzSeite">Abschicken</button>' : ''}
      ${BS.kannAbschicken(bz, BZ()) ? '' : `<div class="bz-ab gedaempft">${abText(bz)}</div>`}
    </section>` : ''}

    ${slot && bed('spielzeit_zeigen') ? `
    <section class="basis-karte">
      <div><b>${minText(R().basisMin)} Spielzeit sind da!</b><div class="gedaempft">Jede Stunde gibt es ${minText(R().basisMin)} geschenkt.</div></div>
      <button class="btn btn-amber" data-act="basis">Abholen</button>
    </section>` : ''}

    ${einheit ? `<p class="etappe-zeile">Du übst gerade: <b>${esc(einheit.paket.name)}</b> · Etappe ${einheit.etappe} von ${einheit.paket.etappen.length}</p>` : ''}
    ${uzGesperrt() ? `<section class="info-karte"><b>Für heute hast du dein Pensum erreicht.</b><div class="gedaempft">Die Spiele sind weiter offen.</div></section>
    <button class="btn btn-haupt btn-gross" data-act="uebungszeit">Eltern fragen</button>`
      : `<button class="btn btn-haupt btn-gross" data-act="aufgaben">${S.wartet ? 'Weiter mit deiner Aufgabe' : 'Aufgaben machen'}</button>`}
    ${bed('spielzeit_zeigen') ? spieleStartHtml() : ''}

    <section class="info-karte">
      <div class="info-zeile"><span>Heute geschafft</span><b>${S.tag.aufgaben} ${S.tag.aufgaben === 1 ? 'Aufgabe' : 'Aufgaben'}</b></div>
      ${bed('spielzeit_zeigen') ? '' : '<!--'}<div class="info-zeile"><span>Heute verdient</span><b>${L.formatMinuten(S.tag.verdient)} von ${BS.minText(BS.szGrenzeSek(S.szRegeln, S.tag.key))}</b></div>${bed('spielzeit_zeigen') ? '' : '-->'}
      ${serieAktiv ? `<div class="info-zeile"><span>Deine Serie</span><b>${S.serie.pos} am Stück</b></div>` : ''}
    </section>

    ${bed('spielzeit_zeigen') ? '' : '<!--'}<section class="regel-karte">
      <div class="regel-titel">So bekommst du Spielzeit</div>
      <div class="stufen">
        ${R().staffel.map((m, k) => `<div><b>${String(m).replace('.', ',')}</b> Min.<span>${['Aufg. 1–3', 'Aufg. 4–6', 'Aufg. 7–9', 'ab Aufg. 10'][k]}</span></div>`).join('')}
      </div>
      <p class="gedaempft klein">Pro richtige Aufgabe. Je mehr am Stück, desto mehr Zeit. Die Serie endet, wenn du spielst oder 20 Minuten Pause machst.</p>
    </section>${bed('spielzeit_zeigen') ? '' : '-->'}
    <p class="version-zeile">Version ${APP_VERSION}</p>
    ${hatSpeicherFehler() ? '<p class="warnung">Der Speicher ist voll oder gesperrt. Bitte einem Erwachsenen Bescheid geben.</p>' : ''}
  </div>`;
  langDruecken(document.getElementById('logo'), elternZugang);
}


// ============ Logbuch Sternzeit: Logbuch, Wissensarchiv, Wissenspunkte (Auftrag 13) ============
const lbStand = () => (S.logbuch = SZ.logbuchVon(S.logbuch));
function logbuchAktualisieren() {
  if (!sternzeit() || !pakete()) return [];
  const st = lbStand();
  const neu = SZ.freischalten(st, S.pakete, LOGBUCH, L.tagKey(), PH.sternzeit(new Date()));
  for (const id of neu) protokoll(S, 'logbuch_frei', { id, ...st.frei[id] });
  if (neu.length) sichern();
  return neu;
}
const ungelesen = () => (sternzeit() && pakete() ? SZ.ungelesen(lbStand()) : []);
const lbSternzeit = (id) => { const f = lbStand().frei[id]; return f && typeof f.sternzeit === 'number' ? PH.sternzeitText(f.sternzeit) : sternzeitJetzt(); };
const paketName = (id) => { const p = (pakete() || []).find(x => x.id === id); return p ? p.paket.name : id; };

function eintragHtml(lb) {
  const f = lbStand().frei[lb.id] || {};
  const szt = lbSternzeit(lb.id);
  return `<div class="sz-panel sz-eintrag">
    <div class="sz-label">${esc(paketName(f.paket))} · Etappe ${f.etappe || lb.etappe} · Sternzeit ${szt}</div>
    <h3>${esc(lb.titel)}</h3>
    ${lb.absaetze.map(t => `<p>${mathe(SZ.mitSternzeit(t, szt))}</p>`).join('')}
    ${(lb.merke || []).length ? `<div class="sz-merke"><div class="sz-label">Merke</div>${lb.merke.map(m => `<div>${mathe(m)}</div>`).join('')}</div>` : ''}
  </div>`;
}

// Neu freigeschalteter Eintrag vor der ersten Aufgabe einer neuen Etappe
function zeigeLogbuchNeu() {
  const offen = ungelesen();
  const id = offen[0];
  const lb = LOGBUCH.find(x => x.id === id);
  if (!lb) return false;
  setzeAnsicht('logbuchNeu');
  $app.innerHTML = `
  <div class="screen sz-screen">
    ${szKopf()}
    <p class="sz-liste-kopf">✦ Neuer Logbuch-Eintrag</p>
    ${eintragHtml(lb)}
    <button class="sz-knopf" data-act="logbuchGelesen" data-id="${esc(id)}">${offen.length > 1 ? 'Weiter: nächster Eintrag' : 'Los geht’s: Aufgaben'} <small>▶</small></button>
    <button class="sz-knopf matt klein" data-act="start">Zum Start</button>
  </div>`;
  return true;
}

function zeigeLogbuch(oeffnen = null) {
  setzeAnsicht('logbuch');
  logbuchAktualisieren();
  const liste = SZ.logbuchListe(S.pakete, LOGBUCH, lbStand());
  const frei = Object.keys(lbStand().frei);
  const offen = oeffnen || frei[frei.length - 1] || null;
  // Aufgeklappter Eintrag gilt als gelesen
  if (offen && !lbStand().gelesen.includes(offen)) { S.logbuch.gelesen.push(offen); protokoll(S, 'logbuch_gelesen', { id: offen, im: 'logbuch' }); sichern(); }
  const bloecke = liste.map(p => `
    <div class="sz-liste-kopf">${esc(p.name)}</div>
    ${p.etappen.map(e => {
      if (e.eintrag && e.eintrag.id === offen) return eintragHtml(e.eintrag);
      if (e.eintrag) return `<button class="sz-zeile-knopf" data-act="logbuchEintrag" data-id="${esc(e.eintrag.id)}"><span>${esc(e.eintrag.titel)}</span><span class="sz-matt">Etappe ${e.nr}</span></button>`;
      return `<div class="sz-zeile-knopf zu"><span>${mathe(e.name)}</span><span class="sz-matt">${e.bald ? 'kommt bald' : `Etappe ${e.nr}`}</span></div>`;
    }).join('')}`).join('');
  $app.innerHTML = `
  <div class="screen sz-screen">
    ${szKopf()}
    <button class="sz-zurueck" data-act="start">‹ Zum Start</button>
    <div class="sz-reiter"><button class="an" data-act="logbuch">Logbuch</button><button data-act="archiv">Archiv</button></div>
    ${liste.length ? bloecke : '<p class="sz-matt">Noch keine Einträge.</p>'}
    <button class="sz-knopf" data-act="aufgaben">Aufgaben machen <small>▶</small></button>
    <button class="sz-knopf matt klein" data-act="start">Zum Start</button>
  </div>`;
}

const sprache = (s) => (s === 'en' ? 'Englisch' : 'Deutsch');
function zeigeArchiv(meldung = '') {
  setzeAnsicht('archiv');
  const w = SZ.wissenVon(S.wissen);
  const ar = SZ.archivVon(S.archiv);
  const sichtbar = ARCHIV.filter(e => SZ.archivSichtbar(e, S.pakete));
  const verborgen = ARCHIV.length - sichtbar.length;
  const karte = (e) => {
    const meta = `<div class="meta">${esc(e.art)} · ${sprache(e.sprache)} · ${esc(e.quelle)}</div>`;
    if (ar.gekauft.includes(e.id)) {
      return `<div class="sz-archiv">${meta}<b>${esc(e.titel)}</b><div class="sz-archiv-text">${mathe(e.text)}</div>
        <a class="sz-knopf blau klein" href="${esc(e.url)}" target="_blank" rel="noopener noreferrer" data-act="archivOeffnen" data-id="${esc(e.id)}">Öffnen ↗</a></div>`;
    }
    const genug = w.stand >= e.kosten;
    return `<div class="sz-archiv zu">${meta}<b>${esc(e.titel)}</b>
      <button class="sz-knopf klein${genug ? '' : ' matt'}" data-act="archivKaufen" data-id="${esc(e.id)}" ${genug ? '' : 'disabled'}>Freischalten · ${e.kosten} WP</button></div>`;
  };
  $app.innerHTML = `
  <div class="screen sz-screen">
    ${szKopf()}
    <button class="sz-zurueck" data-act="start">‹ Zum Start</button>
    <div class="sz-reiter"><button data-act="logbuch">Logbuch</button><button class="an" data-act="archiv">Archiv</button></div>
    <div class="sz-zeile-wp"><span class="sz-label">Deine Wissenspunkte</span><span class="sz-punkte">◆ ${w.stand} WP</span></div>
    ${meldung ? `<div class="sz-hinweisbox">${meldung}</div>` : ''}
    ${sichtbar.map(karte).join('') || '<p class="sz-matt">Noch keine Einträge.</p>'}
    ${verborgen > 0 ? `<div class="sz-archiv zu verborgen"><div class="meta">Noch verborgen</div><b>${verborgen} weitere ${verborgen === 1 ? 'Eintrag' : 'Einträge'}</b><span class="sz-matt">erscheinen mit den nächsten Etappen</span></div>` : ''}
    <p class="sz-matt klein">Wissenspunkte gibt es für gelöste Aufgaben. Beim Knobeln ohne Schritte gibt es mehr.</p>
    <button class="sz-knopf matt klein" data-act="start">Zum Start</button>
  </div>`;
}

function archivKaufen(id) {
  const e = ARCHIV.find(x => x.id === id);
  if (!e) return;
  oeffneModal(`<div class="hinweis-text"><h2 class="modal-titel">Freischalten?</h2>
    <p><b>${esc(e.titel)}</b></p><p>Das kostet ${e.kosten} Wissenspunkte.</p>
    <div class="knopf-reihe"><button class="btn btn-haupt" data-act="archivKaufenJa" data-id="${esc(id)}">Freischalten</button><button class="btn" data-act="modalZu">Später</button></div></div>`);
}
function archivKaufenJa(id) {
  const e = ARCHIV.find(x => x.id === id);
  schliesseModal();
  const w = SZ.wissenVon(S.wissen), ar = SZ.archivVon(S.archiv);
  if (!e || !SZ.kaufen(w, ar, e)) return zeigeArchiv();
  S.wissen = w; S.archiv = ar;
  protokoll(S, 'archiv_frei', { id, kosten: e.kosten, stand: w.stand });
  sichern(); standHochladen(true);
  zeigeArchiv(`<b>Freigeschaltet:</b> ${esc(e.titel)}`);
}

// ============ Übungszeit pro Tag ============
const UZ = () => BS.uzRegeln(S.uzRegeln);
const uzKonto = () => (S.uebung = BS.uzKontoVon(S.uebung, L.tagKey()));
const uzGesperrt = () => UZ().an && BS.uzStatus(uzKonto(), S.uzRegeln) !== 'frei';
let uzZuletzt = Date.now();
function uebungTick() {
  const jetzt = Date.now();
  const d = Math.max(0, Math.min(10, Math.round((jetzt - uzZuletzt) / 1000)));
  uzZuletzt = jetzt;
  if (!UZ().an || ansicht !== 'aufgabe' || document.hidden || !A || A.test) return;
  const k = uzKonto();
  const vorher = BS.uzStatus(k, S.uzRegeln);
  k.sek += d;
  const g = BS.uzGrenzen(S.uzRegeln, k.tag);
  const nachher = BS.uzStatus(k, S.uzRegeln);
  if (nachher !== 'frei' && !(k.hinweis >= g.hinweis)) {
    k.hinweis = g.hinweis;
    protokoll(S, 'uebungszeit_hinweis', { sek: k.sek, max: g.hinweis });
    sichern();
    if (!A.fertig) { A.uzHinweis = true; zeigeAufgabe(); }
    else zeigeAufgabe();
  }
  if (nachher === 'schluss' && vorher !== 'schluss') {
    protokoll(S, 'uebungszeit_schluss', { sek: k.sek });
    // Laufende Aufgabe wartet bis morgen (zählt nicht als Abbruch für die Serie)
    if (!A.fertig) {
      protokoll(S, 'aufgabe_abgebrochen', { id: A.aufgabe.id, teil: A.idx, ms: Date.now() - A.start, ohneEingabe: A.teile.every(t => !t.versuche.length), thema: A.aufgabe.thema, wartet: !A.aufgabe.bonus, grund: 'uebungszeit' });
      if (!A.test) { paketZeitBuchen(A.paket, Date.now() - A.start); wpBuchen(A.aufgabe, Date.now() - A.start); }
      if (!A.aufgabe.bonus) S.wartet = aufgabeSchnappschuss();
      S.laufend = null; A = null;
    }
    sichern();
    zeigeUebungszeit();
    return;
  }
  if (k.sek % 30 < d) sichern();
}

let uzBildDatei = null, uzGeschickt = false;
// ---------- Bogen-Zeit (Auftrag 51) ----------
// Läuft in der Eltern-App „Bogen beginnt“, gibt es keine neuen Aufgaben und keine Spiele (Schalter bogen_sperre).
// Geprüft beim Öffnen (Sync) und vor jeder neuen Aufgabe bzw. jedem Spiel. Ohne Netz gilt der letzte Stand bis zur Stunde.
const BOGEN_ACTS = ['aufgaben', 'zweck', 'zweckBild', 'naechste', 'spielen', 'zumSpiel', 'kristallmine', 'neuspiel', 'runenfeld', 'spielauswahl'];
let bogenZuletzt = 0, bogenLauf = null, bogenUhr = null;
function bogenFrei(grund) {
  const b = S.bogenSperre;
  if (!b) return;
  S.bogenSperre = null;
  protokoll(S, 'bogen_sperre', { aktion: 'aus', grund, bogen: b.bogen });
  sichern();
}
function bogenGesperrt() {
  const b = S.bogenSperre;
  if (!b) return false;
  if (!bed('bogen_sperre')) { bogenFrei('schalter_aus'); return false; }
  if (Date.now() >= b.bis) { bogenFrei('stunde_um'); return false; }
  return true;
}
function bogenPruefen(erzwingen = false) {
  const u = S.upload;
  if (!bed('bogen_sperre')) { if (S.bogenSperre) bogenFrei('schalter_aus'); return Promise.resolve(); }
  if (!S.einstellungen.name || !u.repo || !u.token) return Promise.resolve();
  if (bogenLauf) return bogenLauf;
  if (!erzwingen && Date.now() - bogenZuletzt < 30 * 1000) return Promise.resolve();
  bogenZuletzt = Date.now();
  bogenLauf = (async () => {
    try {
      const o = fernOrdner();
      const liste = (await U.ordnerLesen(u, `daten/${o}/bogen-feedback`)).filter(x => x.type === 'file' && x.name.endsWith('.zeit.json'));
      const messungen = {};
      for (const f of liste) messungen[f.name.slice(0, -10)] = await U.dateiLesen(u, f.path).catch(() => null);
      const aktiv = L.bogenLaufend(messungen), alt = S.bogenSperre;
      if (aktiv && (!alt || alt.bogen !== aktiv.bogen || alt.start !== aktiv.start)) {
        S.bogenSperre = aktiv;
        protokoll(S, 'bogen_sperre', { aktion: 'an', bogen: aktiv.bogen, start: aktiv.start });
        sichern();
      } else if (!aktiv && alt) bogenFrei(L.bogenFreiGrund(alt, messungen));
    } catch (e) { /* ohne Netz: letzter Stand gilt bis zur Stunde */ }
    finally { bogenLauf = null; }
    if (ansicht === 'bogenzeit' && !bogenGesperrt()) zeigeStart();
  })();
  return bogenLauf;
}
function zeigeBogenZeit() {
  if (ansicht === 'spiel') spielBeenden();
  setzeAnsicht('bogenzeit');
  $app.innerHTML = `
  <div class="screen bogenzeit-screen">
    <header class="topbar"><button class="btn-text" data-act="start">‹ Zum Start</button></header>
    <div class="bogenzeit-karte">
      <svg class="bogenzeit-bild" viewBox="0 0 120 96" aria-hidden="true">
        <rect x="26" y="10" width="62" height="78" rx="6" fill="#fffaf0" stroke="#c9a85a" stroke-width="2.5"/>
        <path d="M38 30h38M38 42h38M38 54h28M38 66h34" stroke="#a9b8b2" stroke-width="3" stroke-linecap="round"/>
        <path d="M84 70l18-34 7 4-18 34-9 5z" fill="#2f8f72"/><path d="M84 70l-2 9 9-5" fill="#d8b05a"/>
      </svg>
      <h1 class="bogenzeit-titel">Jetzt ist Bogen-Zeit.</h1>
      <p class="bogenzeit-text">Wenn der Bogen fertig ist, geht es hier weiter.</p>
    </div>
    <button class="btn" data-act="bogenNachsehen">Bogen fertig? Nachsehen</button>
  </div>`;
  clearInterval(bogenUhr);
  bogenUhr = setInterval(() => { if (ansicht !== 'bogenzeit') return clearInterval(bogenUhr); bogenGesperrt() ? bogenPruefen() : zeigeStart(); }, 60 * 1000);
}

function zeigeUebungszeit() {
  setzeAnsicht('uebungszeit');
  const k = uzKonto();
  if (!k.code) { k.code = BS.neuerCode(); sichern(); }
  uzBildDatei = null;
  if (sternzeit()) uebungszeitBild({ sekunden: k.sek, code: k.code, name: S.einstellungen.name || '', sternzeit: sternzeitJetzt(), titel: appName() }).then(f => { uzBildDatei = f; });
  const schluss = BS.uzStatus(k, S.uzRegeln) === 'schluss';
  const kopf = sternzeit() ? szKopf() : '<header class="topbar"><button class="btn-text" data-act="start">‹ Zum Start</button></header>';
  $app.innerHTML = `
  <div class="screen sz-screen uz-screen">
    ${kopf}
    <div class="uz-panel">
      <div class="uz-stern" aria-hidden="true">✦</div>
      <div class="uz-titel">${schluss ? 'Für heute ist Schluss mit Üben.' : 'Für heute hast du dein Pensum erreicht.'}</div>
      <p class="uz-text">Du hast heute ${Math.floor(k.sek / 60)} Min. geübt. Das ist stark.<br>${sternzeit() ? 'Logbuch, Archiv und Spiele sind weiter offen.' : 'Die Spiele sind weiter offen.'}</p>
      ${uzGeschickt || k.gefragt ? '<p class="uz-text"><b>Deine Eltern sind gefragt.</b><br>Wenn sie mehr Übungszeit geben, geht es hier weiter.</p>' : '<p class="uz-text">Möchtest du noch weiter? Frag deine Eltern.</p>'}
    </div>
    <button class="sz-knopf uz-knopf" data-act="uzTeilen">${k.gefragt ? 'Noch einmal fragen' : 'Eltern fragen'}</button>
    <p class="uz-code">Dein Code: <b>${esc(k.code.split('').join(' '))}</b></p>
    <p class="meldung-bz" id="uz-meldung" hidden></p>
    ${sternzeit() ? '<div class="sz-zeile"><button class="sz-knopf flieder klein" data-act="logbuch">Logbuch</button><button class="sz-knopf blau klein" data-act="archiv">Archiv</button></div>' : ''}
    <button class="sz-knopf matt klein" data-act="start">Zum Start</button>
  </div>`;
}

async function uzTeilen() {
  const k = uzKonto();
  const text = BS.uzNachricht(S.einstellungen.name, k, k.code);
  let geteilt = false, mitBild = false;
  if (navigator.share) {
    mitBild = !!(uzBildDatei && navigator.canShare && navigator.canShare({ files: [uzBildDatei], text }));
    try { await navigator.share(mitBild ? { files: [uzBildDatei], text } : { text }); geteilt = true; }
    catch (e) { if (e && e.name === 'AbortError') return; }
  }
  if (!geteilt) {
    try { await navigator.clipboard.writeText(text); } catch (e) { /* egal */ }
    const m = document.getElementById('uz-meldung');
    if (m && m.hidden) { m.hidden = false; m.textContent = 'Der Text ist kopiert. Füge ihn in deine Nachricht ein. Dann tippe noch einmal auf „Eltern fragen“.'; return; }
  }
  k.gefragt = new Date().toISOString();
  protokoll(S, 'uebungszeit_anfrage', { code: k.code, sek: k.sek, bild: !!mitBild });
  sichern();
  syncen(true);
  uzGeschickt = true;
  zeigeUebungszeit();
}

// Startbildschirm in der Gestaltung Sternzeit
function zeigeStartSternzeit({ bz, slot, serieAktiv }) {
  if (twAn() && TWD) return twStart({ bz });
  const nm = S.einstellungen.name ? esc(S.einstellungen.name) : '';
  const etappen = S.etappeAnzeigen && pakete() ? S.pakete.filter(p => p.paket.etappen && p.etappe > 0) : [];
  const w = SZ.wissenVon(S.wissen);
  const sp = SP.splitterVon(S.splitter);
  const gesperrt = uzGesperrt();
  const neu = ungelesen().length;
  const spz = bed('spielzeit_zeigen');
  $app.innerHTML = `
  <div class="screen sz-screen start">
    <div class="logo sz-logo-flaeche" id="logo">${szKopf()}</div>
    <p class="sz-gruss">Willkommen an Bord${nm ? `, <b>${nm}</b>` : ''}.</p>
    ${S.upload.testgeraet ? testLeisteHtml() : ''}
    ${schluesselKaputt() ? `<div class="sz-panel orange"><b class="sz-pfirsich">${esc(SCHLUESSEL_KIND)}</b><div class="sz-matt">Deine Zeit und deine Punkte bleiben auf dem Handy.</div>${qrKnopf('abgelaufen', 'btn klein')}</div>` : ''}
    ${gesperrt ? `<div class="sz-panel orange"><b class="sz-pfirsich">Für heute hast du dein Pensum erreicht.</b><div class="sz-matt">Logbuch, Archiv${spz ? ' und Spiele sind' : ' sind'} weiter offen.</div></div>
    <button class="sz-knopf" data-act="uebungszeit">Eltern fragen <small>▶</small></button>`
      : `<button class="sz-knopf sz-start-knopf" data-act="aufgaben">${S.wartet ? 'Weiter mit deiner Aufgabe' : 'Aufgaben machen'} <small>▶</small></button>`}
    <div class="sz-zeile"><button class="sz-knopf flieder klein" data-act="logbuch">Logbuch${neu ? ` · ${neu} neu` : ''}</button><button class="sz-knopf blau klein" data-act="archiv">Archiv</button></div>
    ${etappen.map(p => `<div class="sz-etappe">◆ ${esc(p.paket.name)} · <b>Etappe ${p.etappe} von ${p.paket.etappen.length}</b></div>`).join('')}
    <div class="sz-zeile">
      ${spz ? `<div class="sz-panel blau"><div class="sz-label">Spielzeit</div><div class="sz-wert">${L.formatZeit(S.guthaben)}</div></div>` : ''}
      <div class="sz-panel gelb"><div class="sz-label">Wissenspunkte</div><div class="sz-wert gelb">${w.stand}</div></div>
    </div>
    ${bz && bz.stand > 0 ? `<div class="sz-panel blau sz-bz"><div><div class="sz-label">Bildschirmzeit gesammelt</div><div class="sz-wert">${BS.minText(bz.stand)}</div></div>${BS.kannAbschicken(bz, BZ()) ? '<button class="sz-knopf blau klein" data-act="bzSeite">Abschicken</button>' : `<span class="sz-matt klein">${abText(bz)}</span>`}</div>` : ''}
    ${slot && spz ? `<div class="sz-panel orange sz-bz"><div><b>${minText(R().basisMin)} Spielzeit sind da!</b></div><button class="sz-knopf klein" data-act="basis">Abholen</button></div>` : ''}
    ${spz ? `<button class="sz-knopf matt klein" data-act="spielauswahl">Spiele <small>${sp.stand} Runensplitter</small></button>` : ''}
    <div class="sz-panel"><div class="sz-label">Heute</div>
      <div>${S.tag.aufgaben} ${S.tag.aufgaben === 1 ? 'Aufgabe' : 'Aufgaben'} · ${S.tag.ersterVersuch} im 1. Versuch${S.tag.teil ? ` · ${S.tag.teil} mit Tipp geschafft` : ''}${serieAktiv ? ` · Serie ${S.serie.pos}` : ''}</div>
      ${spz || UZ().an ? `<div class="sz-matt klein">${[spz ? `Spielzeit verdient: ${L.formatMinuten(S.tag.verdient)} von ${BS.minText(BS.szGrenzeSek(S.szRegeln, S.tag.key))}` : '', UZ().an ? `Übungszeit: ${Math.floor(uzKonto().sek / 60)} Min.` : ''].filter(Boolean).join(' · ')}</div>` : ''}</div>
    <p class="version-zeile">Version ${APP_VERSION}</p>
    ${hatSpeicherFehler() ? '<p class="warnung">Der Speicher ist voll oder gesperrt. Bitte einem Erwachsenen Bescheid geben.</p>' : ''}
  </div>`;
  langDruecken(document.getElementById('logo'), elternZugang);
}

// ---------- Wofür übst du jetzt? (vor der ersten Aufgabe einer Runde) ----------
function zeigeWahl() {
  setzeAnsicht('wahl');
  const k = bzKonto();
  const rest = BS.restSek(k, BZ());
  const grenze = BS.grenzeSek(BZ(), k.tag);
  tagAktualisieren(S);
  const szRest = BS.szRestSek(S.szRegeln, S.tag.key, S.tag.verdient);
  const szGrenze = BS.szGrenzeSek(S.szRegeln, S.tag.key);
  $app.innerHTML = `
  <div class="screen wahl-screen">
    <header class="topbar"><button class="btn-text" data-act="start">‹ Zurück</button></header>
    <h2 class="wahl-frage">Wofür übst du jetzt?</h2>
    <p class="gedaempft wahl-info">Du kannst es beim nächsten Mal wieder wählen.</p>
    <button class="wahl-karte wk-schrein${szRest <= 0 ? ' voll' : ''}" data-act="zweck" data-w="spiel"${szRest <= 0 ? ' disabled' : ''}>
      <span class="wk-titel">Spielzeit im Schrein</span>
      <span class="wk-icons">${schreinIcons()}</span>
      <span class="wk-text">Für 2048, Kristallmine, Runenfall und die anderen Spiele hier.</span>
      <span class="wk-staffel">${szRest > 0 ? `Heute noch ${BS.minText(szRest)} von ${BS.minText(szGrenze)} möglich` : `Für heute ist die Spielzeit voll: ${BS.minText(szGrenze)}`}</span>
    </button>
    <div class="oder">oder</div>
    <button class="wahl-karte wk-bild${rest <= 0 ? ' voll' : ''}" data-act="zweck" data-w="bild"${rest <= 0 ? ' disabled' : ''}>
      <span class="wk-titel">Bildschirmzeit</span>
      <span class="wk-icons">${bildIcons()}</span>
      <span class="wk-text">Für Konsole, Computer und Videos. Du schickst sie danach an deine Eltern.</span>
      <span class="wk-staffel">${rest > 0 ? `Heute noch ${BS.minText(rest)} von ${BS.minText(grenze)} möglich` : `Für heute ist die Bildschirmzeit voll: ${BS.minText(grenze)}`}</span>
    </button>
    ${szRest <= 0 && rest <= 0 ? `<p class="voll-hinweis"><b>Für heute ist alle Zeit voll.</b><br>Runensplitter gibt es weiter.</p>
    <button class="btn btn-haupt" data-act="zweck" data-w="spiel">Für Runensplitter üben</button>` : ''}
    <p class="gedaempft wahl-fuss">${splitterSymbol(18)} Runensplitter gibt es bei beiden.</p>
  </div>`;
}

// ---------- Bildschirmzeit abschicken ----------
let bzGeschickt = null; // gerade abgeschickt: { sekunden } (für die Bestätigung)
let bzBildDatei = null;  // Bild zur Nachricht (PNG), vorbereitet beim Öffnen der Seite
function zeigeBildschirmzeit() {
  setzeAnsicht('bildschirm');
  const k = bzKonto();
  if (bzGeschickt) {
    $app.innerHTML = `
    <div class="screen bz-screen">
      <header class="topbar"><button class="btn-text" data-act="start">‹ Zum Start</button></header>
      <div class="bz-gross-icon">${videoSymbol(64)}</div>
      <div class="erfolg-titel bz-titel">Abgeschickt!</div>
      <p class="bz-mitte">${BS.minText(bzGeschickt.sekunden)} Bildschirmzeit sind unterwegs zu deinen Eltern.</p>
      <button class="btn btn-haupt btn-gross" data-act="start">Zum Start</button>
    </div>`;
    return;
  }
  if (kasse()) { zeigeBildschirmzeitKasse(); return; }
  if (!k.code && k.stand > 0) { k.code = BS.neuerCode(); sichern(); }
  const jetzt = new Date();
  // Bild für die Nachricht schon jetzt zeichnen: Beim Tippen auf „Teilen“ muss das Teilen-Fenster sofort aufgehen (iPhone)
  bzBildDatei = null;
  if (BS.kannAbschicken(k, BZ())) bildschirmBild({ sekunden: k.stand, aufgaben: k.aufgaben, code: k.code, name: S.einstellungen.name || '', geuebt: BS.geuebtText(k) }, jetzt).then(f => { bzBildDatei = f; });
  $app.innerHTML = `
  <div class="screen bz-screen">
    <header class="topbar"><button class="btn-text" data-act="start">‹ Zurück</button></header>
    <div class="bz-gross-icon">${videoSymbol(64)}</div>
    <div class="bz-gross">${BS.minText(k.stand)}</div>
    <p class="bz-mitte bz-label">Bildschirmzeit</p>
    ${BS.kannAbschicken(k, BZ()) ? `
    <p class="gedaempft bz-mitte">${esc(BS.zeitpunktText(jetzt))} Uhr<br>${k.aufgaben} ${k.aufgaben === 1 ? 'Aufgabe' : 'Aufgaben'} geschafft${BS.geuebtText(k) ? '<br>' + esc(BS.geuebtText(k)) : ''}</p>
    <div><p class="gedaempft bz-mitte bz-code-label">Dein Code</p><div class="bz-code">${esc(k.code.split('').join(' '))}</div></div>
    <button class="btn btn-bz btn-gross" data-act="bzTeilen">Teilen</button>
    <p class="gedaempft bz-mitte">Schick die Nachricht an deine Eltern.<br>Danach steht hier wieder 0.</p>
    <p class="meldung-bz" id="bz-meldung" hidden></p>` : `<p class="bz-mitte">${k.stand > 0 ? abText(k) : 'Gerade ist nichts zum Abschicken da.'}</p>`}
  </div>`;
}

// Abschicken mit Kassenbuch (Auftrag 59): Beim Öffnen wird reserviert, danach kann geteilt werden.
// Gleiches Aussehen wie bisher. Neu nur: mit Lese-Zeit zwei Kästen „aus Mathe / aus Lesen“.
let bzResGeoeffnet = 0;
function bzResDaten() {
  const r = S.kasse && S.kasse.res;
  if (!r) return null;
  return { stand: r.sek, aufgaben: r.aufgaben || 0, ms: r.uebung_ms || 0, msVoll: true, code: r.code, teile: { mathe: r.mathe || 0, lesen: r.lesen || 0, karten: r.lesekarten || 0, folgen: r.folgen || 0 } };
}
function zeigeBildschirmzeitKasse() {
  const k = bzKonto(), r = BZ();
  // Beim Öffnen (höchstens alle 20 s neu) reservieren bzw. ergänzen
  if (BS.kannAbschicken(k, r) && !kasseRes.laeuft && Date.now() - bzResGeoeffnet > 20000) { bzResGeoeffnet = Date.now(); kasseReservieren(); }
  const res = bzResDaten();
  const jetzt = new Date();
  const bereit = res && res.stand >= BS.abSek(r);
  bzBildDatei = null;
  if (bereit) bildschirmBild({ sekunden: res.stand, aufgaben: res.aufgaben, code: res.code, name: S.einstellungen.name || '', geuebt: BS.geuebtText(res), teile: BS.teileText(res.teile), karten: res.teile.karten, folgen: res.teile.folgen }, jetzt).then(f => { bzBildDatei = f; });
  const zeig = bereit ? res : k;
  const teile = bereit && res.teile.lesen > 0
    ? `<div class="bz-teile"><div><b>${BS.minText(res.teile.mathe)}</b><span>aus Mathe</span></div><div><b>${BS.minText(res.teile.lesen)}</b><span>aus Lesen</span></div></div>` : '';
  const mehr = bereit && k.stand > res.stand + 30 ? `<p class="gedaempft bz-mitte">Dazu kommen gleich noch ${BS.minText(k.stand - res.stand)}.</p>` : '';
  let unten;
  if (bereit) unten = `
    <p class="gedaempft bz-mitte">${esc(BS.zeitpunktText(jetzt))} Uhr<br>${res.aufgaben} ${res.aufgaben === 1 ? 'Aufgabe' : 'Aufgaben'}${res.teile.karten ? ` · ${BS.leseText(res.teile.karten, res.teile.folgen)}` : ' geschafft'}${BS.geuebtText(res) ? '<br>' + esc(BS.geuebtText(res)) : ''}</p>
    <div><p class="gedaempft bz-mitte bz-code-label">Dein Code</p><div class="bz-code">${esc(res.code.split('').join(' '))}</div></div>
    <button class="btn btn-bz btn-gross" data-act="bzTeilen">Teilen</button>
    <p class="gedaempft bz-mitte">Schick die Nachricht an deine Eltern.<br>Danach steht hier wieder 0.</p>${mehr}
    <p class="meldung-bz" id="bz-meldung" hidden></p>`;
  else if (!BS.kannAbschicken(k, r)) unten = `<p class="bz-mitte">${k.stand > 0 ? abText(k) : 'Gerade ist nichts zum Abschicken da.'}</p>`;
  else if (kasseRes.fehler === 'offline') unten = `<p class="bz-mitte">Zum Abschicken braucht die App Internet.<br>Versuch es gleich noch einmal.</p><button class="btn btn-bz btn-gross" data-act="bzNeu">Noch einmal versuchen</button>`;
  else if (kasseRes.fehler) unten = `<p class="bz-mitte">Das hat gerade nicht geklappt.</p><button class="btn btn-bz btn-gross" data-act="bzNeu">Noch einmal versuchen</button>`;
  else unten = `<p class="gedaempft bz-mitte bz-code-label">Dein Code</p><div class="bz-code bz-code-warten">· · · ·</div><button class="btn btn-bz btn-gross" disabled>Einen Moment …</button>`;
  $app.innerHTML = `
  <div class="screen bz-screen">
    <header class="topbar"><button class="btn-text" data-act="start">‹ Zurück</button></header>
    <div class="bz-gross-icon">${videoSymbol(64)}</div>
    <div class="bz-gross">${BS.minText(zeig.stand)}</div>
    <p class="bz-mitte bz-label">Bildschirmzeit</p>
    ${teile}${unten}
  </div>`;
}

// Teilen läuft: Geht die App dabei in den Hintergrund, war eine andere App offen (z. B. WhatsApp).
let bzTeilenLaeuft = false, bzTeilenWeg = false;
async function bzTeilen() {
  const res = kasse() ? bzResDaten() : null;
  if (kasse() && !res) return;
  const k = res || bzKonto();
  if (!BS.kannAbschicken(k, BZ()) || !k.code) return;
  const text = BS.nachrichtText(k, new Date(), res && res.teile) + (schluesselKaputt() ? `\n⚠ Übertragung klappt nicht: ${S.upload.schluesselKaputt.status === 401 ? 'Schlüssel abgelaufen' : 'Schlüssel ohne Zugriff'} (seit ${new Date(S.upload.schluesselKaputt.seit).toLocaleDateString('de-DE')})` : '');
  let geteilt = false, mitBild = false;
  if (navigator.share) {
    mitBild = bzBildDatei && navigator.canShare && navigator.canShare({ files: [bzBildDatei], text });
    bzTeilenLaeuft = true; bzTeilenWeg = false;
    try { await navigator.share(mitBild ? { files: [bzBildDatei], text } : { text }); geteilt = true; }
    catch (e) {
      if (e && e.name === 'AbortError') {
        // Das iPhone meldet manchmal „abgebrochen“, obwohl die Nachricht rausging. War die App weg, nachfragen.
        const weg = bzTeilenWeg;
        bzTeilenLaeuft = false;
        protokoll(S, 'teilen_abbruch', { code: k.code, sekunden: k.stand, weg });
        if (weg) bzNachfragen(!!mitBild);
        return; // sonst abgebrochen: alles bleibt stehen
      }
    } finally { bzTeilenLaeuft = false; }
  }
  if (!geteilt) {
    // Kein Teilen-Fenster (z. B. Computer): Text kopieren
    try { await navigator.clipboard.writeText(text); } catch (e) { /* egal */ }
    const m = document.getElementById('bz-meldung');
    if (m && m.hidden) { m.hidden = false; m.textContent = 'Der Text ist kopiert. Füge ihn in deine Nachricht ein. Dann tippe noch einmal auf „Teilen“.'; return; }
  }
  bzAbgeschickt(k, !!mitBild);
}

function bzNachfragen(mitBild) {
  oeffneModal(`<div class="hinweis-text"><h2 class="modal-titel">Ist die Nachricht angekommen?</h2>
    <p>Hast du sie an deine Eltern geschickt?</p>
    <div class="knopf-reihe"><button class="btn btn-haupt" data-act="bzAngekommen" data-bild="${mitBild ? 1 : 0}">Ja, geschickt</button><button class="btn" data-act="bzNichtAngekommen">Nein</button></div></div>`);
}

function bzAbgeschickt(k, mitBild, bestaetigt = false) {
  if (kasse()) { bzAbgeschicktKasse(mitBild, bestaetigt); return; }
  const eintrag = BS.abschicken(k);
  protokoll(S, 'bildschirmzeit', { ...eintrag, faktor: BZ().faktor, bild: !!mitBild, ...(bestaetigt ? { bestaetigt: true } : {}) });
  sichern();
  standHochladen(true); // Konto mit 0 sicher auf den Server (läuft gerade ein Upload vom Teilen-Fenster: danach)
  syncen();
  bzGeschickt = { sekunden: eintrag.sekunden };
  zeigeBildschirmzeit();
  bzGeschickt = null;
}

// Kassenbuch: geteilt. Reservierung erledigt, Code als geteilt melden (auch später, falls gerade kein Netz).
function bzAbgeschicktKasse(mitBild, bestaetigt) {
  const kb = kasse(), res = kb && kb.res;
  if (!res) return;
  const konto = bzKonto();
  protokoll(S, 'bildschirmzeit', { sekunden: res.sek, aufgaben: res.aufgaben || 0, code: res.code, ...(res.uebung_ms ? { uebung_ms: res.uebung_ms } : {}),
    mathe: res.mathe || 0, lesen: res.lesen || 0, ...(res.lesekarten ? { lesekarten: res.lesekarten, folgen: res.folgen || 0 } : {}), kasse: true,
    faktor: BZ().faktor, bild: !!mitBild, ...(bestaetigt ? { bestaetigt: true } : {}) });
  kb.melden = [...kb.melden, res.code];
  konto.gesendet = [...(konto.gesendet || []), res.code].slice(-20);
  kb.res = null; konto.code = null;
  kasseStand();
  sichern();
  standHochladen(true);
  kasseMelden().catch(() => {});
  syncen();
  bzGeschickt = { sekunden: res.sek };
  zeigeBildschirmzeit();
  bzGeschickt = null;
}

function langDruecken(el, fn) {
  let t = null;
  const start = e => { e.preventDefault(); t = setTimeout(() => { t = null; fn(); }, 1500); };
  const stop = () => { if (t) clearTimeout(t); t = null; };
  el.addEventListener('pointerdown', start);
  ['pointerup', 'pointerleave', 'pointercancel'].forEach(ev => el.addEventListener(ev, stop));
  el.addEventListener('contextmenu', e => e.preventDefault());
}

// ============ Aufgaben ============

function merkTeile(a) {
  return (a.gegeben || []).map(g => ({ art: 'zahl', merk: true, label: `${g.name} =`, ziel: { wert: g.wert }, einheit: g.einheit || '' }));
}
function teileVon(a) {
  // Knobeln: zuerst nur ein Ergebnisfeld, „In Schritten rechnen“ blendet die Schritte ein
  if (a.modus === 'knobeln' && Array.isArray(a.ergebnis) && a.ergebnis.length) return schritteVon(a.ergebnis, a.thema).map(t => ({ ...t, knobel: true })); // 24.11.: mehrere Ergebnis-Felder (parabel, qgleichung)
  if (a.modus === 'knobeln') return [ergebnisTeil(a, true)];
  return [...merkTeile(a), ...hauptTeile(a)];
}
const physik = (a) => L.fachVon(a) === 'physik';
// Ergebnisfeld einer Aufgabe (Knobeln und letztes Feld nach den Schritten)
function ergebnisTeil(a, knobel = false) {
  const w = a.antwort || {};
  const letzte = (a.schritte || [])[a.schritte ? a.schritte.length - 1 : 0];
  if (a.typ === 'zehnerpotenz' || typeof w.mantisse === 'number') return { art: 'zp', antwort: w, einheit: w.einheit || '', knobel };
  const label = letzte && typeof letzte.wert === 'number' && L.gleich(letzte.wert, w.wert) ? letzte.text : null;
  return { art: 'zahl', label, ziel: { wert: w.wert, gueltige: w.gueltige_ziffern || undefined }, einheit: w.einheit || '', knobel, quelle: knobel ? null : letzte };
}
// Teile mit Schritten (nach „In Schritten rechnen“): Merkzettel, Schritte und, wenn nötig, das Ergebnisfeld
function schritteTeile(a) {
  const st = schritteVon(a.schritte || [], a.thema);
  if (Array.isArray(a.ergebnis)) return [...merkTeile(a), ...st]; // Baukästen mit Ergebnis-Feldern: der letzte Schritt ist das Ergebnis
  const w = a.antwort || {};
  const ziel = typeof w.mantisse === 'number' ? w.mantisse * 10 ** w.exponent : w.wert;
  const letzte = (a.schritte || [])[(a.schritte || []).length - 1];
  const fertig = a.typ !== 'zehnerpotenz' && !!(letzte && typeof letzte.wert === 'number' && typeof ziel === 'number' && Math.abs(letzte.wert - ziel) <= 1e-9 * Math.max(1, Math.abs(ziel)));
  return [...merkTeile(a), ...st, ...(fertig ? [] : [ergebnisTeil(a)])];
}
function schritteVon(liste, thema) {
  return liste.map(s => s.linien_waehlen
    ? { art: 'linien', label: s.text, richtig: s.linien_waehlen.richtig.slice(), linien: [], quelle: s }
    : s.prozentformel
    ? { art: 'bruch', pf: true, label: s.text, antwort: { zaehler: s.prozentformel.G, nenner: s.prozentformel.p }, quelle: s }
    : s.bruch
    ? { art: 'bruch', label: s.text, antwort: { zaehler: s.bruch.zaehler, nenner: s.bruch.nenner }, nennerFest: !!s.bruch.nenner_fest, quelle: s }
    : s.kos === 'wegzeile' || s.kos === 'wegfrei'
    ? { art: 'weg', label: s.text, quelle: s, wz: [] }
    : s.karten
    ? { art: 'legen', label: s.text, karten: s.karten, wahl: s.karten.map(() => null), quelle: s }
    : Number.isInteger(s.saeule_setzen)
    ? { art: 'saeule', label: s.text, ziel: { wert: s.wert }, quelle: s }
    : s.optionen
    ? { art: 'wahl', label: s.text, optionen: L.KOERPER_THEMEN.includes(thema) ? s.optionen.map(L.mitKuerzel) : s.optionen, richtig: s.richtig, quelle: s, formel: !s.fs_html && s.optionen.every(o => /=/.test(o) && !/\d\s*(?:cm|mm|m|°)(?![\wäöüß])/.test(o)), ...(s.fs_html ? { fsHtml: s.fs_html } : {}), ...(s.zwei_versuche ? { zweiVersuche: true } : {}), ...(s.spalte ? { spalte: true } : {}) }
    : { art: 'zahl', label: s.text, ziel: { wert: s.wert, toleranz: s.toleranz, runden: s.runden, gueltige: s.gueltige_ziffern || undefined, genau: s.genau, varianten: s.varianten, abgeschnitten: s.abgeschnitten, auch: s.auch, stellen: s.stellen, rundenAuf: s.rundenAuf }, einheit: s.einheit || '', quelle: s });
}

function hauptTeile(a) {
  switch (a.typ) {
    case 'zahl': return [{ art: 'zahl', ziel: { wert: a.antwort.wert, gueltige: a.antwort.gueltige_ziffern || undefined }, einheit: a.antwort.einheit || '' }];
    case 'bruch': return [{ art: 'bruch', antwort: a.antwort }];
    case 'auswahl': {
      const werte = a.optionen.map(L.potenzWert);
      const teile = [];
      // Gegen Raten: erst die Werte ausrechnen, dann wählen
      if (werte.every(Boolean)) a.optionen.forEach((o, i) => teile.push({ art: 'zahl', label: `${o} =`, ziel: { wert: werte[i].wert }, einheit: '', rechnung: o }));
      teile.push({ art: 'wahl', label: a.frage, optionen: a.optionen, richtig: a.antwort.richtig });
      return teile;
    }
    case 'schritte': return schritteVon(a.schritte, a.thema);
    case 'detektiv': {
      // Fehler-Detektiv (Auftrag 17): Stimmt / Stimmt nicht → Was ist falsch? → richtig rechnen
      const teile = [{ art: 'wahl', detektiv: true, label: a.frage, optionen: ['Stimmt', 'Stimmt nicht'], richtig: a.stimmt ? 0 : 1 }];
      if (!a.stimmt) {
        const reihe = a.fehler_optionen.map((o, k) => [Math.random(), o, k]).sort((x, y) => x[0] - y[0]);
        teile.push({ art: 'wahl', spalte: true, label: 'Was ist falsch?', optionen: reihe.map(x => x[1]), richtig: reihe.findIndex(x => x[2] === a.fehler_richtig) });
        const rr = a.richtig_rechnen;
        teile.push({ art: 'zahl', label: rr.text, ziel: { wert: rr.wert, runden: rr.runden }, einheit: rr.einheit || '', quelle: { text: rr.text, wert: rr.wert, runden: rr.runden, einheit: rr.einheit } });
      }
      return teile;
    }
    case 'zehnerpotenz': return [{ art: 'zp', antwort: a.antwort, einheit: a.antwort.einheit || '' }];
    case 'formel': {
      const w = a.antwort;
      if (a.eingabe === 'auswahl') return [{ art: 'wahl', label: a.frage, optionen: a.optionen, richtig: w.richtig, formel: true }];
      return [{ art: 'formel', fmodus: a.eingabe, antwort: w, karten: a.karten || null }];
    }
    case 'mehrfrage': return a.fragen.map(q => ({ art: 'zahl', label: q.frage, ziel: { wert: q.wert }, einheit: q.einheit || '', bonus: !!q.bonus, quelle: q, rechnung: /\s=$/.test(q.frage) ? q.frage.replace(/\s=$/, '') : undefined }));
    case 'zuordnung': return [{ art: 'zuordnung' }];
  }
  return [];
}

const MUSTER = ['leicht', 'thema', 'thema', 'text', 'mix', 'thema', 'struktur', 'mix', 'thema', 'abschluss'];
const wahl = arr => arr[Math.floor(Math.random() * arr.length)];
// Stufe eines Baukastens, höchstens bis zur Grenze der aktuellen Etappe
const stufeGrenze = g => LP.baukastenGrenze(g, grenzen()).stufeMax;
// Befristete Grenzen (Auftrag 36): einstellungen.json → werte.befristet, gilt bis einschließlich „bis“
const BEF = () => L.befristetAktiv(S, S.tag.key);
const befStufe = (g, st) => { const b = BEF(), m = b && b.stufe_max && b.stufe_max[g]; return m ? Math.min(st, m) : st; };
const befOpts = (g) => { const b = BEF(); return b && b.prozent && ['prozent', 'rabatt-geschichte'].includes(g) ? { saetze: b.prozent } : {}; };
const befGeteilt = () => { const b = BEF(); return b && b.einmaleins_geteilt != null ? { geteilt: b.einmaleins_geteilt } : {}; };
const genStufe = g => befStufe(g, Math.min((S.genStufen[g] || { stufe: 1 }).stufe, stufeGrenze(g)));

function fokusOptionen() {
  const n = S.log.slice(-300).filter(e => e.typ === 'versuch' && e.fehler === 'vorzeichen').length;
  return n >= 2 ? { fokus: 'vorzeichen' } : {};
}

// Doppeltes Minus und Minus vor Klammer (Auftrag 21): nur mit Freigabe ab ihrem Datum; die ersten 5 je Form mit Zwischenschritt
const formOpts0 = (g) => ((g === 'minus-plus' || g === 'reihenfolge') && L.freigegeben(S, 'minusminus', S.tag.key) ? { minusminus: true, formZaehler: S.verlauf.formZaehler || {} } : {});
// Nachtrag 47b: „Was ist G, p und W?“ zuerst etwa jede 2. Aufgabe, nach 5 richtigen hintereinander etwa jede 4.
// Auftrag 54: p gesucht ab freigaben.prozent_p, G gesucht ab freigaben.prozent_g (etwa jede 3. Aufgabe), Prozentsätze wie die befristete Grenze
const pgFormen = () => [L.freigegeben(S, 'prozent_p', L.tagKey()) ? 'p' : null, L.freigegeben(S, 'prozent_g', L.tagKey()) ? 'g' : null].filter(Boolean);
const formOpts = (g) => g === 'prozent-formel' ? { gpwAnteil: S.verlauf.gpwSelten ? 0.25 : 0.5, pg: pgFormen(), ...(BEF() && BEF().prozent ? { saetze: BEF().prozent } : {}) } : formOpts0(g);
function erzeuge(g, stufe, opts = {}) {
  const letzte = S.verlauf.letzteIds.slice(-15);
  // Etappe ohne „Was ist gesucht?“ (Zylinder, Etappe 3)
  const bgOhne = LP.baukastenGrenze(g, grenzen()).ohne;
  if (bgOhne.includes('auswahl')) opts = { ...opts, ohneAuswahl: true };
  // Varianten, die die Etappe nicht erlaubt (Dichte: vergleich, verhaeltnis, gewichtskraft)
  if (bgOhne.length) opts = { ...opts, ohne: bgOhne };
  opts = { ...opts, ...formOpts(g), ...befOpts(g), ...(g === 'kugel' && L.freigegeben(S, 'halbkugel', S.tag.key) ? { halbkugel: true } : {}) };
  stufe = befStufe(g, stufe);
  // Prozent mit Formel (Auftrag 47): bis zur Freigabe „prozent_formel_2“ nur Stufe 1 (G nur Hunderter)
  if (g === 'prozent-formel' && !L.freigegeben(S, 'prozent_formel_2', L.tagKey())) stufe = 1;
  // Auftrag 54: Daten und Säulendiagramm Stufe 2 erst ab freigaben.daten_2 / diagramm_2
  if (g === 'daten' && !L.freigegeben(S, 'daten_2', L.tagKey())) stufe = 1;
  if (g === 'saeulen' && !L.freigegeben(S, 'diagramm_2', L.tagKey())) stufe = 1;
  // Auftrag 80: Einheiten Stufe 2 ab einheiten_2, Stufe 3 ab einheiten_3; Zeit Stufe 3 (Zeitspanne) ab zeitspanne
  if (g === 'einheit') stufe = !L.freigegeben(S, 'einheiten_2', L.tagKey()) ? 1 : !L.freigegeben(S, 'einheiten_3', L.tagKey()) ? Math.min(stufe, 2) : stufe;
  if (g === 'zeit' && !L.freigegeben(S, 'zeitspanne', L.tagKey())) stufe = Math.min(stufe, 2);
  // Auftrag 83: Steigung Stufe 3 (Schräge, km) erst ab steigung_2
  if (g === 'steigung' && !L.freigegeben(S, 'steigung_2', L.tagKey())) stufe = Math.min(stufe, 2);
  // Auftrag 55: Kosinus Stufe 3 (drei Längen, Sachtexte) erst ab freigaben.kosinus_2
  if (['kosinus', 'sinus', 'tangens'].includes(g) && !L.freigegeben(S, 'kosinus_2', L.tagKey())) stufe = Math.min(stufe, 2);   // Auftrag 69: gilt für sin und tan mit
  // Auftrag 70: sin, cos, tan gemischt, nie 3-mal hintereinander dieselbe Funktion
  if (g === 'trig-mix') opts = { ...opts, letzteFn: (S.verlauf.trigMixFn || []).slice(-2) };
  let a;
  for (let i = 0; i < 8; i++) {
    a = G.GENERATOREN[g](stufe, Math.random, opts);
    if (a && !letzte.includes(a.id) && heuteOk(a)) break;
  }
  if (a && g === 'trig-mix') { S.verlauf.trigMixFn = [...(S.verlauf.trigMixFn || []), a.fn].slice(-2); }
  if (a && BEF() && (befOpts(g).saetze || (BEF().stufe_max || {})[g])) a = { ...a, grenze_bis: befOpts(g).saetze ? BEF().bis : (BEF().stufe_max_bis || BEF().bis) };
  // Kreisdiagramm (Auftrag 33): ab der Freigabe von Prozent mit Formel auch Hinweis 23
  if (a && g === 'kreisdiagramm' && L.themaFreigegeben(S, 'prozent-formel', L.tagKey()) && !a.hinweise.includes('formel')) a = { ...a, hinweise: [...a.hinweise, 'formel'] };
  return a;
}

// Gewichte der Themen: aus dem Paket der Eltern-App, sonst Übungsthema auf „viel“
const gewichte = () => twAn() ? twGewichte() : pakete() ? LP.gewichteAlle(S.pakete, S.abweichungen) : (S.paket && S.paket.gewichte) ? P.gewichteNorm(S.paket.gewichte) : P.gewichteOhnePaket(S.einstellungen.thema);

// ============ Themenwahl und Missionsplanung (Auftrag 74) ============
// Nur mit einstellungen.json → werte.themenwahl.an. Pakete, Wochenplan, Logbuch und Wissenspunkte ruhen dann (Stand bleibt gespeichert).
let TWD = null, KC = [], twLaedt = null;
const twAn = () => !!(S.twRegeln && S.twRegeln.an);
const twBereit = (t) => TW.bereit(t);
function twZ() { if (!S.tw || S.tw.format !== TW.FORMAT) S.tw = TW.norm(S.tw, (S.twRegeln || {}).vorbelegung || {}, TWD); return S.tw; }
function twLaden() {
  if (!twAn()) return Promise.resolve(false);
  if (TWD) return Promise.resolve(true);
  if (!twLaedt) twLaedt = Promise.all([fetch('data/themen.json').then(r => r.json()), fetch('data/kurzcheck.json').then(r => r.json()).catch(() => ({ aufgaben: [] }))])
    .then(([t, k]) => {
      TWD = TW.datenVon(t);
      KC = (k.aufgaben || []).filter(a => a.zweck === 'kurzpruefung' && a.teilschritt);
      S.tw = TW.norm(S.tw, (S.twRegeln || {}).vorbelegung || {}, TWD);
      // Auftrag 81 (einmalig): qfkt und potenz auf Etappe 2
      if (!S.tw.a81) { for (const x of TW.einmalig81(S.tw, L.tagKey())) protokoll(S, 'etappe_neu', x); TW.geaendert(S.tw); sichern(); }
      // 24.11.: Klassenarbeit mit dem Datum des Eintragens (iPhone setzt beim Antippen heute ein) war nie gemeint
      const kaAlt = S.tw.klassenarbeiten.filter(k => k.rueckmeldung == null && k.eingetragen && k.datum <= L.tagKey(new Date(k.eingetragen)));
      if (kaAlt.length) {
        S.tw.klassenarbeiten = S.tw.klassenarbeiten.filter(k => !kaAlt.includes(k));
        for (const k of kaAlt) protokoll(S, 'klassenarbeit', { aktion: 'entfernt', datum: k.datum, thema: k.thema, grund: 'datum_beim_eintragen' });
        TW.geaendert(S.tw); sichern();
      }
      TWU.init(twCtx());
      return true;
    }).catch(() => { twLaedt = null; return false; });
  return twLaedt;
}
// Gewichte nur als Filter (wartende Aufgaben, Wiederholungen): alle Themen, die die Themenwahl üben kann
function twGewichte() {
  const g = Object.fromEntries(L.THEMEN.map(t => [t, 0]));
  for (const u of Object.values(TW.UEBEN)) { for (const x of u.gens) if (LP.GEN_THEMA[x]) g[LP.GEN_THEMA[x]] = 2; for (const t of u.pool) g[t] = 2; }
  for (const t of Object.keys(TW.KC_THEMA)) g[t] = 2;
  return g;
}
// Baukästen für Voraussetzungen ohne Schnell-Check-Aufgabe (C3)
const TW_TS_GEN = { 'runden.stellen': 'runden', 'potenz.hoch': 'potenz', 'gl.einfach': 'gleichung', 'formeln.umstellen': 'formel-umstellen', 'kegel.volumen': 'kegel', 'kugel.volumen': 'kugel', 'mittel.spann': 'daten' };
function twWaehle() {
  const z = twZ();
  if (!TWD) return { aufgabe: einmaleinsBlock(1), wdh: 0, paket: null };
  // Schnell-Check läuft: dessen Aufgaben der Reihe nach
  if (z.kc && z.kc.idx < z.kc.ids.length) {
    const a = KC.find(x => x.id === z.kc.ids[z.kc.idx]);
    if (a) return { aufgabe: { ...TW.gemischt(a), tw: { thema: z.kc.thema, zweck: 'kc' } }, wdh: 0, paket: null };
    z.kc.idx++;
  }
  // C3: etwa jede 5. Aufgabe aus einer wackelnden oder offenen Voraussetzung („trotzdem starten“)
  const c3 = TW.c3Schritte(TWD, z);
  if (c3.length && S.verlauf.zaehler % 5 === 4) { const a = twAufgabeSchritt(c3); if (a) return { aufgabe: a, wdh: 0, paket: null }; }
  // Auftrag 81: neu aktives Thema, dessen Teilschritte der Etappe 1 alle sitzen → gleich Etappe 2
  for (const x of z.aktiv) { const r = TW.startEtappe(TWD, z, x.thema, L.tagKey()); if (r) { protokoll(S, 'etappe_neu', r); TW.geaendert(z); } }
  const an = TW.anteile(z, L.tagKey(), twBereit);
  const tg = heuteTag();
  const w = TW.themaWahl(an, tg.twMs || {}, tg.twN || {});
  let t = w.thema;
  if (w.grund === 'anzahl') protokoll(S, 'tw_ausgleich', { thema: t, grund: 'anzahl', n: w.n, soll: w.soll });
  if (!t) t = Object.keys(TW.UEBEN).find(x => ['neu', 'wiederholen', 'pruefen'].includes(z.wahl[x])) || 'umstellen';
  const a = twAufgabeThema(t) || twAufgabeThema('umstellen');
  if (a && a.tw && w.grund) a.tw = { ...a.tw, grund: w.grund };
  return { aufgabe: a, wdh: 0, paket: null };
}
// Aufgabe aus einem Thema: Baukasten (Stufe höchstens die Etappe) oder Pool-Aufgabe des Themas
function twAufgabeThema(t) {
  const u = TW.UEBEN[t]; if (!u) return null;
  const e = TW.etappeVon(twZ(), t);
  const pool = alleAufgaben().filter(a => u.pool.includes(a.thema) && !a.bonus && a.typ !== 'detektiv' && (a.stufe || 1) <= e && heuteOk(a));
  const gens = u.gens.filter(g => G.GENERATOREN[g]);
  const ausPool = () => (pool.length ? L.waehleAufgabe(pool, { kategorie: 'alle', statistik: S.statistik, verlauf: S.verlauf, heute: S.tag.key, gesperrt: loesungGesperrt() }) : null);
  const ausGen = () => { if (!gens.length) return null; const g = wahl(gens); return erzeuge(g, Math.max(1, Math.min(genStufe(g), e))); };
  const a = pool.length && Math.random() < (u.poolAnteil || 0.4) ? ausPool() || ausGen() : ausGen() || ausPool();
  return a ? { ...a, tw: { thema: t, zweck: 'thema' } } : null;
}
function twAufgabeSchritt(liste) {
  for (const id of L.mischen(liste.slice())) {
    const pool = KC.filter(a => TW.ohneStufe(a.teilschritt) === id && heuteOk(a));
    if (pool.length) { const a = wahl(pool); return { ...TW.gemischt(a), tw: { thema: TW.KC_THEMA[a.thema] || null, zweck: 'voraus', fuer: id } }; }
    const g = TW_TS_GEN[id];
    if (g && G.GENERATOREN[g]) { const a = erzeuge(g, 1); if (a) return { ...a, teilschritt: `${id}@1`, tw: { thema: null, zweck: 'voraus', fuer: id } }; }
  }
  return null;
}
// Kopfzeile der Aufgabe: Schnell-Check, Voraussetzung oder Thema mit Etappe
function twLabel(a) {
  const n = (t) => esc((TWD.T[t] || {}).name || t || '');
  if (a.tw.zweck === 'kc') { const z = twZ(); return `Schnell-Check · ${n(a.tw.thema)}${z.kc ? ` · ${z.kc.idx + 1} von ${z.kc.ids.length}` : ''}`; }
  if (a.tw.zweck === 'voraus') return `Grundlage · ${esc(TW.schrittName(TWD, a.tw.fuer))}`;
  return `Mathe · ${n(a.tw.thema)} · Etappe ${TW.etappeVon(twZ(), a.tw.thema)}`;
}
const twEtappeText = (t, nr) => { const x = ((S.twRegeln || {}).etappen_texte || {})[t]; return (x && x[nr]) || `Etappe ${nr}: Die Aufgaben werden schwerer.`; };
// Nach einer fertigen Aufgabe: Stand der Teilschritte, Schnell-Check, Etappe, Tagesringe. Gibt Etappen-Feiern zurück.
function twNachAufgabe(a, ergebnis, ms) {
  if (!twAn() || !TWD || A.test || !a.tw) return [];
  const z = twZ(), heute = L.tagKey(), erst = ergebnis === 'erst' && !A.gleich, ok = erst || ergebnis === 'zweit';
  const neuListe = [], feier = [];
  if (a.tw.zweck === 'kc') S.wiederholen = S.wiederholen.filter(w => w.aufgabe.id !== a.id);   // im Schnell-Check keine Wiederholung nach der Lösung
  if (a.tw.zweck === 'kc' && z.kc && z.kc.ids[z.kc.idx] === a.id) {
    const ts = TW.ohneStufe(a.teilschritt);
    (z.kc.erg[ts] = z.kc.erg[ts] || []).push(ok);
    z.kc.idx++;
    if (z.kc.idx >= z.kc.ids.length) {
      const r = TW.kurzcheckAuswerten(z, z.kc.erg, heute);
      for (const x of r.aenderungen) protokoll(S, 'teilschritt_stand', x);
      // Auftrag 81: Schnell-Check bestanden (alle Teilschritte sitzen) → das Thema startet in Etappe 2
      const vals = Object.values(r.ergebnis);
      if (z.kc.thema && vals.length && vals.every(v => v === 'sitzt')) { const se = TW.startEtappe(TWD, z, z.kc.thema, heute, { kcBestanden: true }); if (se) protokoll(S, 'etappe_neu', se); }
      z.kcGemacht = (z.kcGemacht || 0) + 1;
      z.kcErgebnis = { thema: z.kc.thema, art: z.kc.art, ergebnis: r.ergebnis, n: z.kc.ids.length, ms: Date.now() - z.kc.start, angenommen: null };
      z.kc = null;
    }
  } else {
    const liste = new Map();
    const tsA = L.teilschrittAufgabe(a) || TW.teilschrittFuer(a);
    if (tsA) liste.set(TW.ohneStufe(tsA), [tsA, erst]);
    for (const t of A.teile) { if (t.bonus || t.merk) continue; const ts = L.teilschrittVon(a, t); if (ts && !liste.has(TW.ohneStufe(ts))) liste.set(TW.ohneStufe(ts), [ts, t.status === 'erst']); }
    for (const [ts, e] of liste.values()) { const r = TW.uebenBuchen(z, ts, e, heute); if (r.aenderung) protokoll(S, 'teilschritt_stand', r.aenderung); if (r.neu) neuListe.push(TW.ohneStufe(ts)); }
    if (a.tw.zweck === 'thema' && a.tw.thema) {
      const reg = S.twRegeln || {};
      const et = TW.etappeBuchen(z, a.tw.thema, erst, heute, { min: reg.etappe_min_aufgaben || 0, tage: reg.etappe_min_tage || 1 }, ms);
      if (et) { protokoll(S, 'etappe_neu', { thema: et.thema, von: et.von, nach: et.nach, grund: et.grund || 'themenwahl' }); feier.push({ paket: et.thema, name: (TWD.T[et.thema] || {}).name || et.thema, nr: et.nach, von: et.von, anzahl: TW.ETAPPEN, etappeName: twEtappeText(et.thema, et.nach), zurueck: et.grund === 'zurueck' }); }
    }
  }
  const knobel = a.modus === 'knobeln';
  TW.tagBuchen(z, heute, { thema: a.tw.zweck === 'kc' ? null : a.tw.thema, ms, ergebnis, stufe: a.stufe, knobel, knobelOhne: knobel && !A.schritteAn, neu: neuListe });
  const tg = heuteTag(); tg.twMs = tg.twMs || {};
  // Auftrag 81: für den Ausgleich zählt eine Aufgabe höchstens 3 Minuten; dazu die Anzahl je Thema
  if (a.tw.thema && a.tw.zweck === 'thema') { tg.twMs[a.tw.thema] = (tg.twMs[a.tw.thema] || 0) + Math.min(ms, TW.AUSGLEICH_MS); tg.twN = tg.twN || {}; tg.twN[a.tw.thema] = (tg.twN[a.tw.thema] || 0) + 1; }
  TW.geaendert(z);
  return feier;
}
function szKopfMit(titel) { return `<div class="sz-kopf"><div class="sz-ellbogen"></div><div class="sz-titelzeile"><div class="sz-titel">${titel}</div><div class="sz-zeit">Sternzeit<b>${sternzeitJetzt()}</b></div></div><div class="sz-leiste"><i></i><i></i><i></i></div></div>`; }
function twAufgabenLos() {
  setzeAnsicht('start');
  if (!zweck && !bed('spielzeit_zeigen')) { zweck = BZ().an && BS.restSek(bzKonto(), BZ()) > 0 ? 'bild' : 'spiel'; protokoll(S, 'zweck', { zweck, grund: 'ohne_spielzeit' }); }
  if (BZ().an && !zweck) return zeigeWahl();
  if (!zweck) zweck = 'spiel';
  neueAufgabe();
}
function twCtx() {
  return {
    tw: twZ, D: () => TWD, kc: () => KC, regeln: () => S.twRegeln || {}, app: $app, esc, mathe,
    kopf: szKopfMit, startKopf: () => `<div class="logo sz-logo-flaeche" id="logo">${szKopf()}</div>`, name: () => S.einstellungen.name || '',
    ansicht: setzeAnsicht, protokoll: (typ, d) => protokoll(S, typ, d), sichern, heute: () => L.tagKey(), bereit: twBereit,
    zeigeStart, aufgabenStarten: twAufgabenLos, modal: oeffneModal, modalZu: schliesseModal
  };
}
function twStart({ bz }) {
  const z = twZ();
  if (z.planung.status === 'fertig' && TW.rueckblickFaellig(z, L.tagKey())) return TWU.rueckblickZeigen();
  // Beim ersten Öffnen nach dem Update einmal gleich die Missionsplanung (danach Knopf auf dem Start)
  if (z.planung.status === 'offen' && !z.planung.gezeigt && !S.upload.testgeraet) return TWU.planung(1);
  const extras = [
    S.upload.testgeraet ? testLeisteHtml() : '',
    schluesselKaputt() ? `<div class="sz-panel orange"><b class="sz-pfirsich">${esc(SCHLUESSEL_KIND)}</b><div class="sz-matt">Deine Zeit bleibt auf dem Handy.</div>${qrKnopf('abgelaufen', 'btn klein')}</div>` : '',
    bz && bz.stand > 0 ? `<div class="sz-panel blau sz-bz"><div><div class="sz-label">Bildschirmzeit gesammelt</div><div class="sz-wert">${BS.minText(bz.stand)}</div></div>${BS.kannAbschicken(bz, BZ()) ? '<button class="sz-knopf blau klein" data-act="bzSeite">Abschicken</button>' : `<span class="sz-matt klein">${abText(bz)}</span>`}</div>` : ''
  ].join('');
  $app.innerHTML = `<div class="screen sz-screen start tw-screen">${TWU.startHtml({ extras, gesperrt: uzGesperrt(), wartet: !!S.wartet, version: APP_VERSION })}
    ${hatSpeicherFehler() ? '<p class="warnung">Der Speicher ist voll oder gesperrt. Bitte einem Erwachsenen Bescheid geben.</p>' : ''}</div>`;
  langDruecken(document.getElementById('logo'), elternZugang);
  if (z.planung.status === 'fertig') TWU.kaRueckmeldungFrage();
}
// daten/<name>/themenwahl.json: nur schreiben, wenn sich etwas geändert hat und der Server keinen neueren Stand hat
let twHochLaeuft = false;
async function twHochladen() {
  const u = S.upload;
  if (!twAn() || !S.tw || twHochLaeuft || u.testgeraet || u.testAls || !u.repo || !u.token || !S.einstellungen.name) return;
  if ((u.twVersion || 0) === (S.tw.version || 0)) return;
  twHochLaeuft = true;
  try {
    const pfad = `daten/${nutzerOrdner()}/themenwahl.json`;
    const server = await U.dateiLesen(u, pfad);
    if (server && (server.version || 0) > (S.tw.version || 0)) { u.twVersion = S.tw.version; return; }
    await U.dateiSchreiben(u, pfad, JSON.stringify(TW.dateiVon(S.tw, nutzerOrdner(), L.tagKey(), TWD), null, 1), `Themenwahl ${S.tw.version}`);
    u.twVersion = S.tw.version;
    sichern();
  } catch (e) { /* später nochmal */ } finally { twHochLaeuft = false; }
}

// ---------- Mehrere Pakete und Etappen (js/lernplan.js) ----------
const pakete = () => (!twAn() && Array.isArray(S.pakete) && S.pakete.length ? S.pakete : null);   // Themenwahl (Auftrag 74): Pakete ruhen, ihr Stand bleibt
let grenzenCache = null;
function grenzen() {
  const pk = pakete();
  if (!pk) return { stufeMax: {}, ohne: {}, pool: {}, gesperrt: new Set(), genGesperrt: new Set() };
  const schluessel = JSON.stringify(pk.map(p => [p.id, p.etappe])) + alleAufgaben().length;
  if (grenzenCache && grenzenCache.k === schluessel) return grenzenCache.g;
  const themen = new Map(alleAufgaben().map(a => [a.id, a.thema]));
  const g = LP.grenzenVon(pk, id => themen.get(id), [...themen.keys()]);
  grenzenCache = { k: schluessel, g };
  return g;
}
// Auftrag 80: Mit der Freigabe „einheiten“ (Einheiten-Treppe) kommen die Physik-Aufgaben zum Thema „einheiten“ nicht
const physikEinheitenAus = (a) => !!(a && a.thema === 'einheiten' && L.fachVon(a) === 'physik' && S.freigaben && S.freigaben.einheiten);
const erlaubt = (a) => !physikEinheitenAus(a) && L.befristetErlaubt(a, BEF()) && LP.aufgabeErlaubt(a, grenzen()) && !(a && wpGesperrt().includes(a.thema)) && !(a && !L.themaFreigegeben(S, a.thema, L.tagKey()));
// Nächste Etappe wird ab ihrem Datum wirksam (Gerätezeit)
function etappenAktualisieren() {
  if (!pakete()) return;
  for (const w of LP.naechsteAnwenden(S.pakete, L.tagKey())) protokoll(S, 'etappe_neu', w);
  paketStarts();
}
// Paket mit „start“ (Auftrag 15): startet, sobald das auslösende Paket seine Etappe erreicht.
// Etappe 1, Rollen und Anteile aus start; danach steht der Wechsel auch in einstellungen.json (Version + 1).
// Gibt die neu begonnenen Pakete für die Feier „Neue Etappe freigeschaltet“ zurück.
function paketStarts() {
  const pk = pakete();
  if (!pk) return [];
  const neu = [];
  for (const p of LP.startFaellig(pk)) {
    const info = LP.startAusfuehren(pk, p.id);
    if (!info) continue;
    grenzenCache = null;
    protokoll(S, 'paket_start', { paket: info.paket, ausgeloest_durch: info.ausgeloest_durch, etappe: info.etappe });
    if (!S.upload.testgeraet) S.startOffen = [...new Set([...(S.startOffen || []), info.paket])];
    if (info.neu && p.paket.etappen) neu.push({ paket: p.id, name: p.paket.name, nr: p.etappe, von: 0, anzahl: p.paket.etappen.length, etappeName: p.paket.etappen[p.etappe - 1].name });
  }
  if (neu.length || (S.startOffen || []).length) { logbuchAktualisieren(); sichern(); startSenden(); }
  return neu;
}
// Gestartete Pakete in daten/<name>/einstellungen.json eintragen (nie auf Testgeräten)
let startLaeuft = false;
async function startSenden() {
  const u = S.upload;
  if (startLaeuft || u.testgeraet || !u.token || !u.repo || !S.einstellungen.name || !(S.startOffen || []).length) return;
  startLaeuft = true;
  const pfad = `daten/${fernOrdner()}/einstellungen.json`;
  try {
    for (const id of S.startOffen.slice()) {
      const alt = await U.dateiLesen(u, pfad);
      const neu = LP.startInDatei(alt, id);
      if (neu) {
        await U.dateiSchreiben(u, pfad, JSON.stringify(neu, null, 1), `Einstellungen für ${fernOrdner()} (Version ${neu.version}): Paket ${id} gestartet`);
        L.fernAnwenden(S, neu, APP_VERSION);
      }
      S.startOffen = S.startOffen.filter(x => x !== id);
      sichern();
    }
  } catch (e) {
    protokoll(S, 'paket_start_offen', { fehler: e.message || 'Senden hat nicht geklappt.' });
  } finally {
    startLaeuft = false;
  }
}
// Lerneinheit mit „weiter: automatisch“: Sitzt die Etappe (8 von 10 im 1. Versuch, ohne „Hilf mir“ und „Mehr Hilfe“),
// öffnet sich die nächste sofort (wenn sie schon offen ist, also nicht „kommt bald“). Gibt die neue Etappe zurück.
function etappeAutomatisch() {
  const p = (pakete() || []).find(x => x.id === A.paket);
  if (!p || !p.paket.etappen || p.paket.weiter !== 'automatisch' || A.test || A.etappe !== p.etappe || p.etappe >= p.paket.etappen.length) return null;
  const letzte = S.log.filter(e => e.typ === 'aufgabe_ende' && e.paket === p.id && e.etappe === p.etappe).slice(-10).map(e => ({ ende: e }));
  if (!LP.etappeSitzt(letzte).sitzt) return null;
  if (!LP.etappeOffen(p.paket, p.etappe + 1, LOGBUCH)) return null;
  const von = p.etappe;
  p.etappe = von + 1;
  delete p.naechste;
  grenzenCache = null;
  protokoll(S, 'etappe_neu', { paket: p.id, von, nach: p.etappe, grund: 'automatisch' });
  logbuchAktualisieren();
  return { paket: p.id, name: p.paket.name, nr: p.etappe, von, anzahl: p.paket.etappen.length, etappeName: p.paket.etappen[p.etappe - 1].name };
}
const paketInfo = (id) => { const p = (pakete() || []).find(x => x.id === id); return p ? { paket: p.id, ...(p.paket.etappen ? { etappe: p.etappe } : {}) } : {}; };
// Aus welchem Paket stammt eine Aufgabe (für Wiederholungen und wartende Aufgaben): erstes aktives Paket mit diesem Thema
function paketFuerThema(t) {
  const pk = pakete();
  if (!pk) return null;
  const p = LP.aktive(pk).find(p => (LP.gewichteVon(p, S.abweichungen)[t] || 0) > 0);
  return p ? p.id : null;
}

// ---------- Testgerät: gezielt testen (Bereich und Stufe wählbar) ----------
// Welche Baukästen zu einem Thema gehören; Themen ohne Baukasten kommen nur aus dem Pool.
const TEST_GEN = {
  'minus-zahlen': ['minus-plus', 'geld-geschichte'], 'reihenfolge': ['reihenfolge'], 'potenzen': ['potenz'], 'bruch-bild': ['bruch-bild'],
  'prozent': ['prozent'], 'prozent-baukasten': ['baukasten'], 'prozent-formel': ['prozent-formel'], 'kreisdiagramm': ['kreisdiagramm'], 'rabatt': ['rabatt-geschichte'], 'neuer-preis': ['rabatt-geschichte'],
  'runden': ['runden'], 'kugel': ['kugel'], 'einmaleins': ['einmaleins'], 'mal-10': ['mal10'], 'zylinder': ['zylinder'], 'kegel': ['kegel'], 'pyramide': ['pyramide'], 'quader': ['quader'], 'zusammengesetzt': ['zusammengesetzt'],
  'zehnerpotenzen': ['zehnerpotenz'], 'einheiten': ['einheit'], 'zeit': ['zeit'], 'gewichtskraft': ['gewichtskraft'], 'umstellen': ['gleichung', 'formel-umstellen'], 'dichte': ['dichte'], 'daten': ['daten'], 'diagramm': ['saeulen'], 'kosinus': ['kosinus'], 'sinus': ['sinus'], 'tangens': ['tangens'], 'trig-mix': ['trig-mix'], 'trig-weg': ['trig-weg'], 'steigung': ['steigung'],
  'quadr-funktionen': ['parabel'], 'quadr-gleichungen': ['qgleichung']
};
const testFokus = () => (S.upload.testgeraet && S.testFokus && (L.THEMEN.includes(S.testFokus.thema) || S.testFokus.thema === 'formelsammlung') ? S.testFokus : null);

function testAufgabe(thema, stufe) {
  if (thema === 'formelsammlung') return findeEsAufgabe();
  const letzte = S.verlauf.letzteIds.slice(-10);
  const pool = alleAufgaben().filter(a => a.thema === thema && a.stufe === stufe && !letzte.includes(a.id) && !(thema === 'einheiten' && physik(a))); // Auftrag 80: Einheiten-Treppe statt Physik
  const gens = TEST_GEN[thema] || [];
  const ausPool = () => pool.length ? wahl(pool) : null;
  const ausBaukasten = () => {
    if (!gens.length) return null;
    const g = wahl(gens);
    let a;
    for (let i = 0; i < 8; i++) {
      a = g === 'einmaleins' ? G.block('einmaleins', Math.random, stufe, befGeteilt()) : G.GENERATOREN[g](stufe, Math.random, { ...formOpts(g), ...befOpts(g), ...(g === 'kugel' && L.freigegeben(S, 'halbkugel', S.tag.key) ? { halbkugel: true } : {}) });
      if (a && !letzte.includes(a.id)) break;
    }
    return a;
  };
  // Halb Pool, halb Baukasten, wenn es beides gibt
  return (Math.random() < 0.5 ? ausPool() || ausBaukasten() : ausBaukasten() || ausPool()) || null;
}

function testAuswahl(thema) {
  const gens = TEST_GEN[thema] || [];
  return [1, 2, 3].map(st => ({ st, pool: alleAufgaben().filter(a => a.thema === thema && a.stufe === st).length, gen: gens.length > 0 || thema === 'formelsammlung' }));
}

function einmaleinsBlock(stufe, leicht = false) {
  const letzte = S.verlauf.letzteIds.slice(-15);
  const o = leicht ? {} : befGeteilt();
  let b;
  for (let i = 0; i < 8; i++) { b = G.block('einmaleins', Math.random, stufe, o); if (!letzte.includes(b.id)) break; }
  if (b && o.geteilt != null) b.grenze_bis = BEF().bis;
  return b;
}

// Physik und Umstellen: Thema nur, wenn die Etappe dafür gerade Pool-Aufgaben oder einen Baukasten hat
function themaVerfuegbar(t) {
  if (P.KOPF_GEN[t].some(g => !LP.baukastenGrenze(g, grenzen()).gesperrt)) return true;
  return alleAufgaben().some(a => a.thema === t && !a.bonus && erlaubt(a));
}
function kurzeAufgabe(g, fokus, { leicht = false } = {}) {
  if (P.HALB_POOL.some(t => g[t] > 0 && !themaVerfuegbar(t))) g = Object.fromEntries(Object.entries(g).map(([t, w]) => [t, P.HALB_POOL.includes(t) && w > 0 && !themaVerfuegbar(t) ? 0 : w]));
  const thema = P.kopfThema(g, Math.random, S.verlauf.kopfZuletzt);
  if (!thema) return null;
  S.verlauf.kopfZuletzt = thema;
  // Einmaleins immer als Dreierblock (Wunsch Vater), mit der Stufe des Baukastens
  if (thema === 'einmaleins') {
    const b = einmaleinsBlock(leicht ? 1 : genStufe('einmaleins'), leicht);
    if (!leicht) b.stufeZaehlt = true; // zählt für die Stufe des Baukastens (Einstieg nicht)
    return b;
  }
  // Physik und Umstellen: etwa halb Pool (mit Geschichten), halb Baukasten; nur, was die Etappe erlaubt
  if (P.HALB_POOL.includes(thema)) return halbPoolAufgabe(thema, fokus);
  if (leicht && P.BLOCK_GEN[thema] && Math.random() < 0.4) return G.block(P.BLOCK_GEN[thema], Math.random);
  if (!leicht && Math.random() < 0.15) {
    const p = L.waehleAufgabe(alleAufgaben().filter(erlaubt), { kategorie: 'thema', thema, statistik: S.statistik, verlauf: S.verlauf, heute: S.tag.key, gesperrt: loesungGesperrt() });
    if (p && p.thema === thema && !p.geschichte && !p.bonus) return p;
  }
  // Minus-Zahlen: manchmal eine ganz kurze Geldgeschichte (1–2 Sätze), damit Text normal wird
  if (thema === 'minus-zahlen' && !leicht && Math.random() < 0.25) {
    const letzte = S.verlauf.letzteIds.slice(-15);
    for (let i = 0; i < 8; i++) { const m = G.geldGeschichte(1, Math.random, { mini: true }); if (!letzte.includes(m.id)) return m; }
  }
  const gen = wahl(P.KOPF_GEN[thema]);
  return erzeuge(gen, leicht ? 1 : genStufe(gen), fokus);
}

function halbPoolAufgabe(thema, fokus) {
  const ausPool = () => {
    const p = L.waehleAufgabe(alleAufgaben().filter(a => a.thema === thema && !a.bonus && erlaubt(a)), { kategorie: 'thema', thema, statistik: S.statistik, verlauf: S.verlauf, heute: S.tag.key, gesperrt: loesungGesperrt() });
    return p && p.thema === thema ? p : null;
  };
  const ausBaukasten = () => {
    const gens = P.KOPF_GEN[thema].filter(g => !LP.baukastenGrenze(g, grenzen()).gesperrt);
    if (!gens.length) return null;
    const g = wahl(gens);
    return erzeuge(g, genStufe(g), fokus);
  };
  return Math.random() < 0.5 ? ausPool() || ausBaukasten() : ausBaukasten() || ausPool();
}

function waehleAufgabe(kategorie) {
  const gAlle = gewichte();
  const faellig = S.wiederholen.find(w => w.ab <= S.verlauf.zaehler && (gAlle[w.aufgabe.thema] || 0) > 0 && erlaubt(w.aufgabe) && (w.nachLoesung || heuteOk(w.aufgabe))
    && !(w.feste && w.aufgabe.typ === 'detektiv' && kategorie !== 'struktur'));
  if (faellig && kategorie !== 'abschluss') {
    S.wiederholen = S.wiederholen.filter(w => w !== faellig);
    // Nach „Zeig mir die Lösung“ (Auftrag 32)
    if (faellig.nachLoesung) {
      const auf = faellig.feste ? andereFeste(faellig.aufgabe, faellig.nachLoesungSchritt) : neueZahlen(faellig.aufgabe, faellig.nachLoesungSchritt);
      if (auf) {
        if (faellig.feste) { const st = S.statistik[faellig.aufgabe.id]; if (st) st.ersetzt = true; }
        return { aufgabe: auf, wdh: faellig.wdh, paket: paketFuerThema(auf.thema), nachLoesung: faellig.nachLoesung, ...(faellig.nachLoesungSchritt ? { nachLoesungSchritt: faellig.nachLoesungSchritt } : {}) };
      }
      // keine andere feste Aufgabe: dieselbe kommt frühestens nach 20 Minuten Übungszeit über die normale Auswahl
      return waehleAufgabe(kategorie);
    }
    // Nach dem Hinweis gegen Durchklicken: dieselbe oder eine ähnliche Aufgabe, mit Bonuszeit (Auftrag 18)
    const auf = faellig.bonus ? aehnlicheAufgabe(faellig.aufgabe) : faellig.aufgabe;
    return { aufgabe: auf, wdh: faellig.wdh, paket: paketFuerThema(auf.thema), bonus: !!faellig.bonus };
  }
  // Themenwahl (Auftrag 74): das Kind steuert selbst, Pakete und Wochenplan ruhen
  if (twAn()) return twWaehle();
  // Wochenplan (Auftrag 24): Art nach Übungszeit, Takt und Erinnerungen; ohne laufenden Plan wie bisher.
  // Einstieg und Takt (motivierende Aufgabe) gehen dem Mindestanteil der Etappe vor.
  const wpl = wpJetzt();
  if (wpl && wpMotivationDran(wpl)) { const r = wpAufgabe(wpl, kategorie); if (r) return r; }
  if (kategorie !== 'leicht') { const m = etappeMindestAufgabe(); if (m) return m; }
  if (wpl) { const r = wpAufgabe(wpl, kategorie); if (r) return r; }
  const pk = pakete();
  // Anteile nach Übungszeit (Auftrag 23): Paket mit deutlichem Rückstand bekommt den Platz, auch wenn es sonst nicht hineinpasst
  if (pk && kategorie !== 'leicht') {
    const au = LP.paketAusgleich(LP.aktive(pk), heuteTag().paketMs, heuteTag().gestartet);
    const r = au && paketAufgabe(au.paket, kategorie);
    if (r) { protokoll(S, 'paket_ausgleich', { paket: au.paket.id, plan: au.plan, ist: au.ist, platz: kategorie, id: r.aufgabe.id }); return { ...r, paket: au.paket.id, ausgleich: true }; }
  }
  if (!pk) return { ...waehleIn(kategorie, gAlle, true), paket: null };
  // Mehrere Pakete: pro Platz erst das Paket nach Anteil, dann das Thema nach Gewicht.
  // Pakete ohne passendes Thema für diesen Platz fallen heraus, ihre Anteile werden neu verteilt.
  // Der Einstieg kommt immer aus dem Grundpaket.
  const grund = LP.grundpaket(pk);
  let offen = kategorie === 'leicht' ? [grund] : LP.aktive(pk);
  if (!offen.length) offen = [grund];
  while (offen.length) {
    const p = LP.zieheNachAnteil(offen);
    const r = waehleIn(kategorie, LP.gewichteVon(p, S.abweichungen), false);
    if (r.aufgabe) return { ...r, paket: p.id };
    offen = offen.filter(x => x !== p);
  }
  return { ...waehleIn(kategorie, LP.gewichteVon(grund, S.abweichungen), true), paket: grund.id };
}

// Eine Aufgabe aus genau diesem Paket, zuerst für den Platz, sonst auf einem Platz, den das Paket füllen kann
function paketAufgabe(p, kategorie) {
  const g = LP.gewichteVon(p, S.abweichungen);
  for (const k of [kategorie, 'koerper', 'struktur', 'thema', 'text']) {
    const r = waehleIn(k, g, false);
    if (r.aufgabe && heuteOk(r.aufgabe)) return r;
  }
  return null;
}

// Heute (Auftrag 23): gestartete Aufgaben je id und Arbeitszeit je Paket. S.tag beginnt jeden Tag neu.
function heuteTag() {
  if (!S.tag.ids) S.tag.ids = {};
  if (!S.tag.paketMs) S.tag.paketMs = {};
  if (S.tag.gestartet == null) S.tag.gestartet = 0;
  return S.tag;
}
// Dieselbe Aufgabe (gleiche id, bei Baukästen also gleiche Zahlen) höchstens 2-mal am Tag
// Arten nur mit wenigen festen Aufgaben und ohne Baukasten (z. B. Neuer Preis, Kreisdiagramm, Zuordnung):
// jede Aufgabe höchstens 1-mal am Tag, lieber seltener als Wiederholungen (Auftrag 30, Ferien)
let knappCache = null;
function knappeThemen() {
  if (knappCache && knappCache.n === alleAufgaben().length) return knappCache.s;
  const n = {}; for (const a of alleAufgaben()) if (!a.bonus) n[a.thema] = (n[a.thema] || 0) + 1;
  const mitBaukasten = new Set(Object.values(LP.GEN_THEMA));
  const s = new Set(Object.keys(n).filter(t => n[t] <= 3 && !mitBaukasten.has(t)));
  knappCache = { n: alleAufgaben().length, s };
  return s;
}
const heuteOk = (a) => !a || (((S.tag.ids || {})[a.id] || 0) < (!a.generator && knappeThemen().has(a.thema) ? 1 : 2) && !loesungGesperrt().has(a.id));
// ---------- Nach „Zeig mir die Lösung“ (Auftrag 32) ----------
// Baukasten: dieselbe Art mit neuen Zahlen. Feste Aufgaben: lieber eine andere derselben Art und Stufe,
// dieselbe erst nach 20 Minuten Übungszeit (S.verlauf.loesung: id → Übungszeit beim Zeigen der Lösung).
const uebMs = () => S.verlauf.uebMs || 0;
function loesungGesperrt() { const m = S.verlauf.loesung || {}; return new Set(Object.keys(m).filter(id => uebMs() - m[id] < L.LOESUNG_SPERRE_MS)); }
// Auftrag 37: Zylinder, gescheitert bei „Was ist gesucht?“ → am liebsten die Form gesucht4 (der Schritt kommt dort zuerst)
function gesucht4Aufgabe() {
  const bg = LP.baukastenGrenze('zylinder', grenzen());
  if (bg.gesperrt || bg.stufeMax < 3 || bg.ohne.includes('auswahl')) return null;
  return erzeuge('zylinder', 3, { gesucht4: true });
}
function neueZahlen(a, schritt) {
  if (!a.generator || !G.GENERATOREN[a.generator]) return null;
  if (a.generator === 'zylinder' && L.schrittSchluessel(schritt) === 'gesucht' && bed('teil_loesung')) { const g4 = gesucht4Aufgabe(); if (g4) return g4; }
  const k = L.artSchluessel(a);
  let ersatz = null;
  for (let i = 0; i < 40; i++) {
    const b = erzeuge(a.generator, a.stufe || 1, { ...(a.variante ? { variante: a.variante } : {}), ...(a.generator === 'prozent-formel' && (a.form === 'p' || a.form === 'g') ? { form: a.form } : {}) });
    if (!b || b.id === a.id) continue;
    if (L.artSchluessel(b) === k) return b;
    ersatz = ersatz || b;
  }
  return ersatz;
}
function andereFeste(a, schritt) {
  const heute = S.tag.ids || {}, gesp = loesungGesperrt();
  const andere = alleAufgaben().filter(x => x.id !== a.id && !x.generator && x.thema === a.thema && (x.stufe || 1) === (a.stufe || 1) && (x.typ === 'detektiv') === (a.typ === 'detektiv')
    && !x.bonus && !heute[x.id] && !gesp.has(x.id) && erlaubt(x) && heuteOk(x) && (x.typ !== 'detektiv' || detektivHeute(x.id) < 2));
  // Auftrag 37: am liebsten eine Aufgabe, in der der gescheiterte Schritt früh vorkommt
  if (schritt && bed('teil_loesung')) {
    const k = L.schrittSchluessel(schritt);
    const pos = (x) => (x.schritte || []).findIndex(st => L.schrittSchluessel(st.text) === k);
    const mit = andere.filter(x => pos(x) >= 0);
    if (mit.length) { const min = Math.min(...mit.map(pos)); return wahl(mit.filter(x => pos(x) === min)); }
    if (a.thema === 'zylinder' && k === 'gesucht') { const g4 = gesucht4Aufgabe(); if (g4) return g4; }
  }
  return andere.length ? wahl(andere) : null;
}
function heuteZaehlen(a) { const t = heuteTag(); t.ids[a.id] = (t.ids[a.id] || 0) + 1; t.gestartet++; }
function paketZeitBuchen(paket, ms) { if (!paket || !(ms > 0)) return; const t = heuteTag(); t.paketMs[paket] = (t.paketMs[paket] || 0) + Math.min(ms, 10 * 60000); }
function simBuchen(a, paket, ms) { heuteZaehlen(a); paketZeitBuchen(paket, ms); }
// Auswahl mit Grenze „höchstens 2-mal am Tag“ (falls eine Auswahl doch eine schon zweimal gezeigte Aufgabe liefert)
function waehleBegrenzt(kategorie) {
  let r;
  for (let i = 0; i < 8; i++) { r = waehleAufgabe(kategorie); if (heuteOk(r.aufgabe)) return r; }
  return r;
}

// ---------- Wochenplan (Auftrag 24) ----------
// Nur mit gültigem, laufendem Plan in einstellungen.json. Sonst: alles wie bisher (Pakete, Gewichte, Muster).
let wpCache = null;
function wpJetzt() {
  if (!S.wochenplan) return null;
  const tag = L.tagKey();
  if (!wpCache || wpCache.roh !== S.wochenplan || wpCache.tag !== tag) { const wp = W.wpNorm(S.wochenplan); wpCache = { roh: S.wochenplan, tag, wp: W.wpLaeuft(wp, tag) ? wp : null }; }
  return wpCache.wp;
}
let wpGespCache = null;
function wpGesperrt() {
  const wp = wpJetzt(); if (!wp) return [];
  const k = JSON.stringify([S.wochenplan, S.eingriffe, L.tagKey(), (S.pakete || []).map(p => p.id), S.freigaben]);
  if (!wpGespCache || wpGespCache.k !== k) wpGespCache = { k, t: W.gesperrteThemen(wp, S.pakete || [], S.eingriffe, L.tagKey(), S.freigaben) };
  return wpGespCache.t;
}
// Wann wurde ein Thema zuletzt geübt? Beim Start eines Plans aus dem Protokoll, danach laufend gepflegt.
function zuletztAusLog(z = {}) {
  for (const e of S.log) if (e.typ === 'aufgabe_ende' && e.thema && e.t) { const d = L.tagKey(new Date(e.t)); if (!z[e.thema] || z[e.thema] < d) z[e.thema] = d; }
  return z;
}
// Stand zum laufenden Plan: Übungszeit je Thema seit ab (beim ersten Mal aus dem Protokoll), Takt, Erinnerungen
function wpZustand(wp) {
  if (!S.wp || S.wp.ab !== wp.ab) {
    const ms = {}, n = {};
    for (const e of S.log) if (e.typ === 'aufgabe_ende' && e.thema && e.t && L.tagKey(new Date(e.t)) >= wp.ab && e.ms > 0) { ms[e.thema] = (ms[e.thema] || 0) + Math.min(e.ms, 10 * 60000); n[e.thema] = (n[e.thema] || 0) + 1; }
    S.wp = { ab: wp.ab, ms, n, seitMotivation: 0, letzteErinnerung: -9, erinnert: [], planIstTag: null, planIstHash: null };
    S.zuletzt = zuletztAusLog(S.zuletzt || {});
  }
  if (!S.zuletzt) S.zuletzt = zuletztAusLog({});
  return S.wp;
}
const wpArtenJetzt = (wp) => W.wpArten(wp, S.pakete || [], S.eingriffe, L.tagKey(), S.freigaben);
// Mittlere Dauer einer Aufgabe je Thema: seit Beginn des Plans, sonst aus dem Protokoll, sonst 30 s
let dauerCache = null;
function dauerJe(st) {
  if (!dauerCache || dauerCache.n !== S.log.length) {
    const ms = {}, n = {};
    for (const e of S.log) if (e.typ === 'aufgabe_ende' && e.thema && e.ms > 0) { ms[e.thema] = (ms[e.thema] || 0) + Math.min(e.ms, 10 * 60000); n[e.thema] = (n[e.thema] || 0) + 1; }
    dauerCache = { n: S.log.length, d: Object.fromEntries(Object.keys(ms).map(t => [t, ms[t] / n[t]])) };
  }
  const d = { ...dauerCache.d };
  for (const t of Object.keys(st.ms)) if ((st.n[t] || 0) >= 2) d[t] = st.ms[t] / st.n[t];
  for (const t of L.THEMEN) if (!d[t]) d[t] = 30000;
  return d;
}
// Gewicht eines Themas aus den Paketen (für die Wahl innerhalb einer Art mit mehreren Themen), sonst normal
function themaGewicht(t) { let g = 0; for (const p of (S.pakete || [])) g = Math.max(g, LP.gewichteVon(p, S.abweichungen)[t] || 0); return g || 2; }
// Eine Aufgabe aus diesen Themen. Der Einstieg kommt als leichte Aufgabe, sonst Plätze in zufälliger Folge.
function aufgabeAusThemen(themen, kategorie, motiv = false) {
  const g = Object.fromEntries(themen.map(t => [t, themaGewicht(t)]));
  // Motivation: kurze Aufgaben (keine Detektive, keine Geschichten); sonst alle Plätze in zufälliger Folge
  const plaetze = motiv ? ['thema'] : L.mischen(['thema', 'text', 'struktur', 'koerper', 'abschluss']);
  for (const k of (kategorie === 'leicht' ? ['leicht', ...plaetze] : plaetze)) {
    for (let i = 0; i < (motiv ? 4 : 1); i++) {
      const r = waehleIn(k, g, false, motiv);
      if (r.aufgabe && themen.includes(r.aufgabe.thema) && heuteOk(r.aufgabe) && erlaubt(r.aufgabe) && !(motiv && (r.aufgabe.typ === 'detektiv' || r.aufgabe.geschichte))) return r;
    }
  }
  return null;
}
// Themen, die die App gerade anbieten kann (für Erinnerungen): mit Gewicht in einem Paket oder im Plan
function wpKandidaten(arten) {
  const s = new Set(arten.flatMap(a => a.themen));
  for (const [t, w] of Object.entries(gewichte())) if (w > 0) s.add(t);
  return [...s].filter(t => !wpGesperrt().includes(t));
}
function wpAufgabe(wp, kategorie) {
  const arten = wpArtenJetzt(wp);
  if (!arten.length) return null;
  const st = wpZustand(wp), heute = L.tagKey();
  const ist = W.wpIst(arten, st.ms, dauerJe(st));
  const motivThemen = (arten.find(a => a.motiv) || { themen: [] }).themen;
  const faellig = W.faellige(wp, S.zuletzt, heute, wpKandidaten(arten).filter(t => !motivThemen.includes(t)), S.pakete || [], wpGesperrt())
    .filter(f => !st.erinnert.some(e => e.thema === f.thema && e.tag === heute));
  const sitzungsStart = wpSitzungsStart();
  let ent = W.naechsteArt(arten, ist, { sitzungsStart, takt: wp.motivation.takt, seitMotivation: st.seitMotivation, faellig, letzteErinnerung: st.letzteErinnerung === S.verlauf.zaehler - 1 });
  let r = null;
  // Art mit laufender Etappe (z. B. Zylinder): etwa jede zweite Aufgabe aus der Etappe, damit der Mindestanteil im Plan steckt
  if (ent && ent.art && !ent.art.motiv && Math.random() < 0.5) r = etappeMindestAufgabe({ themen: ent.art.themen });
  // Formelsammlung (Auftrag 40): etwa jede 4. motivierende Aufgabe ist „Finde es“
  if (!r && ent && ent.art && ent.art.motiv && fsDa() && Math.random() < 0.25) { const fe = findeEsAufgabe(); if (fe) r = { aufgabe: fe }; }
  if (!r) r = ent && aufgabeAusThemen(ent.grund === 'erinnerung' ? [ent.thema] : ent.art.themen, ent.grund === 'einstieg' ? 'leicht' : kategorie, !!(ent.art && ent.art.motiv));
  if (!r && ent && ent.grund === 'erinnerung') { st.erinnert.push({ thema: ent.thema, tag: heute, ohne: true }); } // keine Aufgabe möglich: heute nicht mehr versuchen
  if (!r) { ent = W.naechsteArt(arten, ist, {}); r = ent && aufgabeAusThemen(ent.art.themen, kategorie, ent.art.motiv); }
  if (!r) return null;
  return { ...r, paket: paketFuerThema(r.aufgabe.thema), wp: { grund: ent.grund, art: ent.art ? ent.art.art : null, ...(ent.info ? { erinnerung: ent.info } : {}) } };
}
const wpSitzungsStart = () => !S.serie.pos || Date.now() - (S.serie.letzteAktivitaet || 0) > 20 * 60 * 1000;
function wpMotivationDran(wp) { const st = wpZustand(wp); return wpSitzungsStart() || (wp.motivation.takt > 0 && st.seitMotivation >= wp.motivation.takt); }
// Aufgabe aus dem Plan wurde gestartet: Takt und Erinnerung festhalten
function wpGestartet(info, a) {
  const wp = wpJetzt(); if (!wp) return;
  const st = wpZustand(wp), arten = wpArtenJetzt(wp);
  const motiv = (a.thema === 'formelsammlung' || !!(arten.find(x => x.motiv) || { themen: [] }).themen.includes(a.thema)) && a.typ !== 'detektiv' && !a.geschichte;
  st.seitMotivation = motiv ? 0 : st.seitMotivation + 1;
  if (info && info.grund === 'erinnerung') {
    st.letzteErinnerung = S.verlauf.zaehler;
    st.erinnert = [...st.erinnert.filter(e => e.tag >= L.tagKey(new Date(Date.now() - 14 * 864e5))), { thema: a.thema, tag: L.tagKey(), tage: info.erinnerung.tage, frist: info.erinnerung.frist }];
    protokoll(S, 'erinnerung', { thema: a.thema, id: a.id, tage: info.erinnerung.tage, frist: info.erinnerung.frist });
  }
}
// Übungszeit buchen (fertig oder verlassen)
function wpBuchen(a, ms) {
  const wp = wpJetzt(); if (!wp || !a || !a.thema || !(ms > 0)) return;
  const st = wpZustand(wp);
  st.ms[a.thema] = (st.ms[a.thema] || 0) + Math.min(ms, 10 * 60000);
  S.zuletzt[a.thema] = L.tagKey();
}
function wpZaehlen(a) { const wp = wpJetzt(); if (!wp || !a) return; const st = wpZustand(wp); st.n[a.thema] = (st.n[a.thema] || 0) + 1; }
// Protokoll plan_ist: einmal am Tag (erste Aufgabe) und beim Hochladen, wenn sich etwas geändert hat
function wpPlanIst(grund) {
  const wp = wpJetzt(); if (!wp) return;
  const st = wpZustand(wp), heute = L.tagKey(), arten = wpArtenJetzt(wp);
  const e = W.planIstEintrag(wp, W.wpIst(arten, st.ms), st.ms, st.erinnert.filter(x => x.tag === heute && !x.ohne).map(x => ({ thema: x.thema, tage: x.tage, frist: x.frist })));
  const hash = JSON.stringify(e);
  if (grund === 'tag' && st.planIstTag === heute) return;
  if (grund === 'sync' && st.planIstHash === hash) return;
  protokoll(S, 'plan_ist', { ...e, tag: heute, grund });
  st.planIstTag = heute; st.planIstHash = hash;
}
// Eingriffe der Eltern einmal melden (Protokoll eingriff)
function wpEingriffeMelden() {
  const ein = W.eingriffeNorm(S.eingriffe); if (!ein.length) return;
  const st = S.wpGemeldet || (S.wpGemeldet = []);
  for (const e of ein) { const k = JSON.stringify(e); if (!st.includes(k)) { st.push(k); protokoll(S, 'eingriff', e); } }
  S.wpGemeldet = st.slice(-30);
}

// „Ähnliche Aufgabe“ (Auftrag 18): gleicher Baukasten mit neuen Zahlen, im Pool dasselbe Thema und dieselbe Stufe
function aehnlicheAufgabe(a) {
  if (a.generator && G.GENERATOREN[a.generator]) return erzeuge(a.generator, a.stufe || 1, a.variante ? { variante: a.variante } : {}) || a;
  if (a.generator) return a;
  const letzte = S.verlauf.letzteIds.slice(-10);
  const andere = alleAufgaben().filter(x => x.id !== a.id && x.thema === a.thema && (x.stufe || 1) === (a.stufe || 1) && (x.typ === 'detektiv') === (a.typ === 'detektiv')
    && !x.bonus && erlaubt(x) && !letzte.includes(x.id) && (x.typ !== 'detektiv' || detektivHeute(x.id) < 2));
  return andere.length ? wahl(andere) : a;
}

// Fehler-Detektiv: dieselbe Aufgabe höchstens 2 Mal am Tag (Auftrag 18)
const detektivHeute = (id) => (S.detektivTag && S.detektivTag.tag === S.tag.key ? S.detektivTag.n[id] || 0 : 0);
function detektivZaehlen(id) {
  if (!S.detektivTag || S.detektivTag.tag !== S.tag.key) S.detektivTag = { tag: S.tag.key, n: {} };
  S.detektivTag.n[id] = (S.detektivTag.n[id] || 0) + 1;
}

// Mindestanteil der aktuellen Etappe jeder Lerneinheit (Auftrag 18): kam zu lange keine Aufgabe daraus, kommt jetzt eine.
// Zählt: Baukasten in der Stufe der Etappe und Pool-Aufgaben der Etappe, ohne Detektiv. Darf jeden Platz außer dem Einstieg nehmen.
const etappeSchluessel = (ne) => ne.paket + ':' + ne.etappe;
function etappeMindestAufgabe(nur = null) {
  const pk = pakete();
  if (!pk) return null;
  const z = S.verlauf.zaehler;
  const zul = S.verlauf.etappeZuletzt || (S.verlauf.etappeZuletzt = {});
  const wp = !nur && wpJetzt();
  for (const p of pk) {
    const ne = LP.neueEtappe(p);
    if (!ne) continue;
    const k = etappeSchluessel(ne);
    if (zul[k] == null) zul[k] = z;
    const g = LP.gewichteVon(p, S.abweichungen);
    if (nur) { if (!Object.keys(g).some(t => g[t] > 0 && nur.themen.includes(t))) continue; }
    else if (z - zul[k] < ne.abstand) continue;
    // Mit Wochenplan: Mindestanteil nur, solange die Art des Pakets nicht schon über ihrem Plan liegt
    if (wp) { const arten = wpArtenJetzt(wp), ist = W.wpIst(arten, wpZustand(wp).ms); const a = ist.find(x => x.themen.some(t => g[t] > 0)); if (a && a.ms > 0 && a.ist > a.soll) continue; }
    const pool = alleAufgaben().filter(a => ne.ids.includes(a.id) && a.typ !== 'detektiv' && !a.bonus && (g[a.thema] || 0) > 0 && erlaubt(a));
    const gens = ne.gens.filter(x => G.GENERATOREN[x.generator] && !LP.baukastenGrenze(x.generator, grenzen()).gesperrt);
    const ausPool = () => (pool.length ? L.waehleAufgabe(pool, { kategorie: 'alle', statistik: S.statistik, verlauf: S.verlauf, heute: S.tag.key, gesperrt: loesungGesperrt() }) : null);
    const ausGen = () => { if (!gens.length) return null; const x = wahl(gens); const b = erzeuge(x.generator, x.stufe); if (b) b.etappeMindest = true; return b; };
    const a = Math.random() < 0.5 ? ausPool() || ausGen() : ausGen() || ausPool();
    if (a && erlaubt(a) && heuteOk(a) && (!nur || nur.themen.includes(a.thema))) { if (!nur) protokoll(S, 'etappe_mindest', { paket: p.id, etappe: ne.etappe, id: a.id, seit: z - zul[k] }); return { aufgabe: a, wdh: 0, paket: p.id }; }
  }
  return null;
}
function etappeMerken(a) {
  const pk = pakete();
  if (!pk) return;
  const zul = S.verlauf.etappeZuletzt || (S.verlauf.etappeZuletzt = {});
  for (const p of pk) { const ne = LP.neueEtappe(p); if (ne && LP.zaehltFuerEtappe(a, ne)) zul[etappeSchluessel(ne)] = S.verlauf.zaehler; }
}

// Aufgabe für einen Platz aus Themen mit diesen Gewichten. ersatz = am Ende irgendeine Aufgabe nehmen.
function waehleIn(kategorie, g, ersatz, ohneDetektiv = false) {
  // Nur Aufgaben aus Themen, die im Paket an sind und deren Etappe erlaubt ist
  const pool = alleAufgaben().filter(a => (g[a.thema] || 0) > 0 && erlaubt(a) && heuteOk(a));
  const ausPool = (k, thema) => {
    const a = L.waehleAufgabe(pool, { kategorie: k, thema, statistik: S.statistik, verlauf: S.verlauf, heute: S.tag.key, gesperrt: loesungGesperrt() });
    return a && L.passtKategorie(a, k, thema) && (g[a.thema] || 0) > 0 ? a : null;
  };
  const poolGewicht = (k) => {
    const passend = pool.filter(a => L.passtKategorie(a, k));
    return passend.length ? Math.max(...passend.map(a => g[a.thema])) : 0;
  };
  const fokus = fokusOptionen();
  // Zylinder, Kegel, Pyramide: auf den Plätzen Schritte und Abschluss, je nach Gewicht im Paket.
  // Zylinder halb aus dem Pool, halb aus dem Baukasten; Kegel und Pyramide nur aus dem Pool.
  const koerperOptionen = (gw) => ['zylinder', 'kegel', 'pyramide', 'quader', 'zusammengesetzt'].map(t => ({ w: gw[t] || 0, koerper: t }));
  // Seit Auftrag 30 auch Kegel und Pyramide halb aus dem Baukasten (mehr Abwechslung bei viel Übungszeit)
  const koerperAufgabe = (t) => {
    if (Math.random() < 0.5) return erzeuge(t, genStufe(t));
    return ausPool('thema', t) || erzeuge(t, genStufe(t));
  };
  let a = null;
  // Fehler-Detektiv (Auftrag 17): höchstens 1 pro 10 Aufgaben, auf dem Platz „Schritte“ oder „Abschluss“
  if (!ohneDetektiv && ['struktur', 'abschluss'].includes(kategorie) && S.verlauf.zaehler - (S.verlauf.detektivZuletzt ?? -100) >= 10 && Math.random() < 0.5) {
    const d = pool.filter(x => x.typ === 'detektiv' && detektivHeute(x.id) < 2);
    if (d.length) a = L.waehleAufgabe(d, { kategorie: 'detektiv', statistik: S.statistik, verlauf: S.verlauf, heute: S.tag.key, gesperrt: loesungGesperrt() });
    if (a) return { aufgabe: a, wdh: 0 };
  }
  switch (kategorie) {
    // Nur Körper (Auftrag 23: Ausgleich der Paketanteile auf jedem Platz)
    case 'koerper': { const o = P.ziehe(koerperOptionen(g)); if (o) a = koerperAufgabe(o.koerper); break; }
    case 'leicht': a = kurzeAufgabe(g, fokus, { leicht: true }); break;
    case 'thema':
    case 'mix': a = kurzeAufgabe(g, fokus); break;
    case 'text': {
      const o = P.ziehe([
        { w: poolGewicht('text'), art: 'pool' },
        { w: g['minus-zahlen'], art: 'geld-geschichte' },
        { w: Math.max(g.rabatt, g['neuer-preis']), art: 'rabatt-geschichte' },
        { w: g['prozent-formel'] || 0, art: 'prozent-formel' }
      ]);
      if (o && o.art === 'pool') a = ausPool('text');
      else if (o) a = erzeuge(o.art, o.art === 'prozent-formel' ? Math.max(2, genStufe(o.art)) : genStufe(o.art), fokus);
      break;
    }
    case 'struktur': {
      const o = P.ziehe([
        { w: poolGewicht('struktur'), art: 'pool' },
        { w: g['prozent-baukasten'], art: 'baukasten' },
        { w: g['bruch-bild'], art: 'bruch-bild' },
        ...koerperOptionen(g)
      ]);
      if (o && o.koerper) { a = koerperAufgabe(o.koerper); break; }
      if (o && o.art === 'pool') a = ausPool('struktur');
      if (a && a.thema === 'kugel') a = null;
      if (!a && o && o.art !== 'pool') a = erzeuge(o.art, o.art === 'baukasten' ? 1 : genStufe(o.art));
      break;
    }
    case 'abschluss': {
      const runde = Math.floor(S.verlauf.musterIndex / MUSTER.length);
      if (runde % 2 === 1) {
        const o = P.ziehe([
          { w: poolGewicht('bonus'), art: 'pool' },
          { w: g.potenzen, art: 'potenz' },
          { w: g['prozent-baukasten'], art: 'baukasten' }
        ]);
        if (o && o.art === 'pool') a = ausPool('bonus');
        else if (o) a = G[o.art](3, Math.random, { bonus: true });
      } else {
        const o = P.ziehe([
          { w: poolGewicht('abschluss') / 2, art: 'pool' },
          { w: g.kugel, art: 'kugel' },
          { w: g.runden, art: 'runden' },
          ...koerperOptionen(g)
        ]);
        if (o && o.koerper) a = koerperAufgabe(o.koerper);
        else if (o && o.art === 'pool') a = ausPool('abschluss');
        else if (o) a = erzeuge(o.art, genStufe(o.art));
      }
      break;
    }
  }
  if (a && !erlaubt(a)) a = null;
  if (!a && !ersatz) return { aufgabe: null, wdh: 0 };
  if (!a) a = kurzeAufgabe(g, fokus);
  if (!a) { const rest = pool.filter(x => !x.bonus); a = rest.length ? L.waehleAufgabe(rest, { kategorie: 'alle', statistik: S.statistik, verlauf: S.verlauf, heute: S.tag.key, gesperrt: loesungGesperrt() }) : null; }
  if (!a) a = einmaleinsBlock(1);
  return { aufgabe: a, wdh: 0 };
}

function serieWeiter() {
  if (Date.now() - S.serie.letzteAktivitaet > 20 * 60 * 1000) S.serie.pos = 0;
  if (!S.serie.pos) { S.serie.erledigt = 0; S.serie.gefragt = false; } // neue Sitzung (Abschlussfrage)
  S.serie.pos++;
  S.serie.letzteAktivitaet = Date.now();
  return S.serie.pos;
}

function startInfoVon(A, extra = {}) {
  const aufgabe = A.aufgabe;
  const startInfo = { id: aufgabe.id, thema: aufgabe.thema, stufe: aufgabe.stufe, aufgabenTyp: aufgabe.typ, kategorie: A.kategorie, serienPos: A.serienPos, bonus: !!aufgabe.bonus, wiederholung: A.wdh || 0, ...(A.nachLoesung ? { nach_loesung: A.nachLoesung } : {}), ...(A.nachLoesungSchritt ? { nach_loesung_schritt: A.nachLoesungSchritt } : {}),
    ...(A.paket ? { paket: A.paket } : {}), ...(A.etappe != null ? { etappe: A.etappe } : {}), ...(A.anzahlModus ? { anzahl_modus: A.anzahlModus } : {}), ...(A.ausgleich ? { ausgleich: true } : {}), ...(A.wp ? { wochenplan: A.wp.grund, ...(A.wp.art ? { wp_art: A.wp.art } : {}) } : {}), ...(aufgabe.grenze_bis ? { grenze_bis: aufgabe.grenze_bis } : {}), ...extra };
  const sollJeFeld = () => A.teile.map(t => (t.art === 'zahl' || t.art === 'saeule') && t.ziel ? [t.label || null, t.ziel.wert] : t.art === 'bruch' && t.antwort ? [t.antwort.zaehler, t.antwort.nenner] : t.art === 'wahl' ? [t.label, t.richtig] : null);
  if (aufgabe.generator) Object.assign(startInfo, {
    generator: aufgabe.generator, parameter: aufgabe.parameter, rechnung: aufgabe.rechnung, geschichte: aufgabe.geschichte,
    teile: sollJeFeld()
  });
  // Feste Aufgaben (14.11.): Soll je Feld wie „teile“ beim Baukasten, aber eigenes Feld (die Eltern-App zählt Teilaufgaben aus „teile“)
  else startInfo.soll = sollJeFeld();
  // Erzeugte oder hinzugefügte Aufgaben vollständig mitschreiben, damit die Eltern-App sie zeigen kann
  if (!BASIS_IDS.has(aufgabe.id)) startInfo.aufgabe = aufgabe;
  // Auftrag 45: dieselbe Aufgabe mal in Schritten, mal gebündelt (Knobeln; doppeltes Minus mit/ohne Zwischenschritt)
  const dar = darstellungVon(A);
  if (dar) startInfo.darstellung = dar;
  // LK-095: oberster Teilschritt der Aufgabe schon beim Start (wie aufgabe_ende.teilschritt)
  const ts = L.teilschrittAufgabe(aufgabe) || (aufgabe.tw ? TW.teilschrittFuer(aufgabe) : null);
  if (ts) startInfo.teilschritt = ts;
  if (aufgabe.tw) { startInfo.tw_thema = aufgabe.tw.thema; startInfo.tw_zweck = aufgabe.tw.zweck; if (aufgabe.tw.grund) startInfo.tw_grund = aufgabe.tw.grund; if (aufgabe.niveau) startInfo.niveau = aufgabe.niveau; if (aufgabe.zweck) startInfo.zweck = aufgabe.zweck; }
  return startInfo;
}
function darstellungVon(A) {
  const a = A.aufgabe;
  if (a.modus === 'knobeln') return A.knobeln ? 'gebuendelt' : 'schritte';
  if (['minusminus', 'klammer_negativ'].includes(a.form)) return Array.isArray(a.parameter) && a.parameter[1] === 'z' ? 'schritte' : 'gebuendelt';
  return null;
}

// Zustand einer angefangenen Aufgabe zum Speichern (ohne Taschenrechner-Anzeige)
function aufgabeSchnappschuss() {
  if (!A || A.fertig) return null;
  const k = JSON.parse(JSON.stringify({ ...A, rechnerOffen: false, zuo: A.zuo ? { ...A.zuo, falsch: [...A.zuo.falsch] } : undefined }));
  return k;
}

// Mit „Fertig“ verlassene Aufgabe wieder aufnehmen (wenn ihr Thema noch an ist)
function wartendeAufgabe() {
  const w = S.wartet;
  if (!w || !w.aufgabe || !Array.isArray(w.teile)) { S.wartet = null; return null; }
  S.wartet = null;
  // Auftrag 79: Pflicht zum Wiederkommen gilt nur am selben Tag
  if (w.ueberZwingend && !(S.ueber && S.ueber.tag === L.tagKey())) { delete w.ueberZwingend; delete w.ueberMal; }
  // Fix 5.12.: Themen aus dem Wochenplan zählen auch (vorher kam eine wartende sin/cos/tan-Aufgabe nie wieder, weil die Pakete sie nicht kennen)
  const wp = wpJetzt();
  const aktiv = (gewichte()[w.aufgabe.thema] || 0) > 0 || (wp && wpArtenJetzt(wp).some(x => x.themen.includes(w.aufgabe.thema)));
  if (!w.ueberZwingend && (!aktiv || !erlaubt(w.aufgabe))) return null;
  // Nachtrag 43b: feste Aufgabe inzwischen geändert (z. B. app-pyramide-7, Auftrag 42) → alte Fassung nicht fortsetzen
  if (!w.aufgabe.generator) {
    const jetzt = alleAufgaben().find(x => x.id === w.aufgabe.id);
    const schritteText = (x) => JSON.stringify((x.schritte || []).map(st => [st.text, st.wert]));
    if (jetzt && schritteText(jetzt) !== schritteText(w.aufgabe)) { protokoll(S, 'wartet_veraltet', { id: w.aufgabe.id }); return null; }
  }
  const neu = { ...w, start: Date.now(), phase: w.phase === 'tipp' ? 'tipp' : w.phase, meldung: null, fertig: false, rechnerOffen: false };
  if (neu.zuo) neu.zuo = { ...neu.zuo, falsch: new Set(neu.zuo.falsch || []) };
  neu.teile.forEach(t => { t.seit = Date.now(); t.hilfeStart = Date.now(); });
  return neu;
}

function neueAufgabe() {
  tagAktualisieren(S);
  // Bogen-Zeit (Auftrag 51): keine neue Aufgabe, eine angefangene darf zu Ende gemacht werden
  if (bogenGesperrt()) return zeigeBogenZeit();
  // Übungszeit für heute erreicht: keine neue Aufgabe
  if (uzGesperrt()) return zeigeUebungszeit();
  // Neue Etappe: zuerst der Logbuch-Eintrag
  logbuchAktualisieren();
  if (ungelesen().length && zeigeLogbuchNeu()) return;
  // Auftrag 79: dieselbe Aufgabe 3-mal ohne Eingabe verlassen → dieselbe Art eine Stufe leichter
  let leichter = null;
  if (S.wartet && S.wartet.ueberZwingend && (S.wartet.ueberMal || 0) >= L.UEBER_LEICHTER_AB) {
    const w = S.wartet.aufgabe; S.wartet = null;
    if (w && w.generator && G.GENERATOREN[w.generator]) leichter = erzeuge(w.generator, Math.max(1, (w.stufe || 1) - 1));
    if (leichter) leichter = { aufgabe: leichter, von: w.id, mal: S.ueber && S.ueber.je ? S.ueber.je[w.id] || 0 : 0 };
  }
  const alt = leichter ? null : wartendeAufgabe();
  if (alt) {
    A = alt;
    A.serienPos = serieWeiter();
    A.wartete = true;
    A.satz = undefined; A.textHilfe = false; A.hilfeAngeboten = false;
    A.bzStart = bzStufe();
    const ueWieder = !!A.ueberZwingend;
    A.ueberWieder = ueWieder;
    protokoll(S, 'aufgabe_start', startInfoVon(A, { fortsetzung: true, teil: A.idx, ...(ueWieder ? { wieder_nach_ueberspringen: true, ueberspringen_mal: A.ueberMal || 0 } : {}) }));
    sichern();
    setzeAnsicht('aufgabe');
    zeigeAufgabe();
    return;
  }
  if (mehrGeraete()) standAbgleich().catch(() => {}); // anderes Gerät? (höchstens alle 20 s)
  const fokus = testFokus();
  let kategorie, aufgabe, wdh = 0, bonusWdh = false, ausgleich = false, wpInfo = null, nachLoesung = null, nachLoesungSchritt = null;
  if (!fokus) { wpEingriffeMelden(); wpPlanIst('tag'); }
  if (fokus) {
    kategorie = 'test';
    aufgabe = testAufgabe(fokus.thema, fokus.stufe);
  } else if (leichter) { kategorie = 'leicht'; aufgabe = leichter.aufgabe; }
  let paketId = null;
  if (!aufgabe) {
    etappenAktualisieren();
    kategorie = MUSTER[S.verlauf.musterIndex % MUSTER.length];
    ({ aufgabe, wdh, paket: paketId, bonus: bonusWdh = false, ausgleich = false, wp: wpInfo = null, nachLoesung = null, nachLoesungSchritt = null } = waehleBegrenzt(kategorie));
    S.verlauf.musterIndex++;
  }
  aufgabe = L.kuerzelAufgabe(aufgabe);
  const anzahlModus = anzahlAnpassen(aufgabe); if (anzahlModus) aufgabe = anzahlModus.aufgabe;
  A = {
    aufgabe, kategorie, serienPos: serieWeiter(), start: Date.now(),
    teile: teileVon(aufgabe), idx: 0, phase: 'eingabe', hinweise: [], verlassen: 0, strafe: 'keine',
    fertig: false, meldung: null, feld: 'z', wdh, test: !!fokus, ...paketInfo(paketId), ...(bonusWdh ? { bonusWdh: true } : {}), ...(ausgleich ? { ausgleich: true } : {}), ...(wpInfo ? { wp: wpInfo } : {})
  };
  // Nach „Zeig mir die Lösung“: neue Aufgabe derselben Art (nachLoesung) oder dieselbe Aufgabe wieder (gleich)
  if (!A.test && (S.verlauf.loesung || {})[aufgabe.id] != null) { A.gleich = true; A.nachLoesung = aufgabe.id; }
  else if (nachLoesung) A.nachLoesung = nachLoesung;
  if (A.nachLoesung && nachLoesungSchritt) A.nachLoesungSchritt = nachLoesungSchritt;
  // Geschichten Satz für Satz zeigen (weniger Text auf einmal)
  if (aufgabe.geschichte && L.saetzeVon(aufgabe.geschichte).length > 1 && bed('satzweise')) A.satz = 1;
  teileStarten(A.teile);
  if (A.serienPos === 1) { S.gesucht = { folge: 0 }; S.fsSitzung = false; S.malSitzung = false; } // neue Übungssitzung (wie beim Takt: Aufgabe 1 der Serie)
  gesuchtUmbauen();
  seitenUmbauen();
  if (fsAufgabe(aufgabe) && !S.fsSitzung) { A.fsEinladung = true; S.fsSitzung = true; }
  if (aufgabe.modus === 'knobeln') A.knobeln = true;
  if (anzahlModus) A.anzahlModus = anzahlModus.modus;
  if (aufgabe.typ === 'zuordnung') zuordnungVorbereiten();
  A.bzStart = bzStufe();
  protokoll(S, 'aufgabe_start', startInfoVon(A, { ...(bonusWdh ? { bonusWiederholung: true } : {}), ...(leichter ? { leichter_nach_ueberspringen: true, ueberspringen_von: leichter.von, ueberspringen_mal: leichter.mal } : {}) }));
  S.verlauf.letzteIds = [...S.verlauf.letzteIds, aufgabe.id].slice(-20);
  if (!A.test) { etappeMerken(aufgabe); heuteZaehlen(aufgabe); wpZaehlen(aufgabe); if (wpJetzt()) wpGestartet(wpInfo, aufgabe); }
  if (aufgabe.typ === 'detektiv') detektivZaehlen(aufgabe.id);
  sichern();
  setzeAnsicht('aufgabe');
  if (aufgabe.typ === 'detektiv') S.verlauf.detektivZuletzt = S.verlauf.zaehler;
  if (ufSofort()) return ufAn(true);
  zeigeAufgabe();
  malMerkzettel();
  bzErklaerungEinmal();
  kosMerkzettel();
  zeitMerkzettel();
  if (KOS_TASTEN_AN) kosTasten();
  trigMerkzettel();
  // Fehler-Detektiv: beim ersten Mal die Einführungskarte, danach nur über „?“
  if (aufgabe.typ === 'detektiv' && !S.detektivGesehen) { S.detektivGesehen = true; protokoll(S, 'detektiv_einfuehrung', { id: aufgabe.id }); sichern(); detektivEinfuehrung(); }
}

// Nur lokal (Entwicklung): Mischung simulieren, ohne Aufgaben zu lösen. msVon: Thema → Arbeitszeit in ms.
// Setzt den Zustand danach zurück. Auf der veröffentlichten Seite nicht aktiv.
if (typeof location !== 'undefined' && location.hostname === 'localhost') window.__sim = (n, msVon = {}, behalten = false) => {
  const sicher = JSON.stringify({ ...S, log: [] }), logLaenge = S.log.length;
  const out = [], ev2 = [];
  for (let i = 0; i < n; i++) {
    tagAktualisieren(S); etappenAktualisieren();
    const kategorie = MUSTER[S.verlauf.musterIndex % MUSTER.length];
    const r = waehleBegrenzt(kategorie);
    S.verlauf.musterIndex++;
    const a = r.aufgabe;
    const ms = msVon[a.thema] || 30000;
    S.verlauf.letzteIds = [...S.verlauf.letzteIds, a.id].slice(-20);
    etappeMerken(a);
    if (a.typ === 'detektiv') { detektivZaehlen(a.id); S.verlauf.detektivZuletzt = S.verlauf.zaehler; }
    if (typeof simBuchen === 'function') simBuchen(a, r.paket, ms);
    if (wpJetzt()) { wpZaehlen(a); wpGestartet(r.wp, a); wpBuchen(a, ms); S.serie.pos++; S.serie.letzteAktivitaet = Date.now(); }
    S.verlauf.zaehler++;
    if (r.wp && r.wp.grund === 'erinnerung') ev2.push({ i, thema: a.thema });
    out.push({ wp: r.wp ? r.wp.grund : null, id: a.id, thema: a.thema, stufe: a.stufe, typ: a.typ, generator: a.generator || null, paket: r.paket, kategorie, ms, mindest: !!a.etappeMindest || S.log.slice(-1)[0]?.typ === 'etappe_mindest' && S.log.slice(-1)[0]?.id === a.id, ausgleich: !!r.ausgleich });
  }
  const ev = S.log.slice(logLaenge).map(e => e.typ);
  if (behalten) return { aufgaben: out, ereignisse: ev, wp: S.wp };
  const logRef = S.log;
  Object.assign(S, JSON.parse(sicher)); S.log = logRef; S.log.length = logLaenge;
  return { aufgaben: out, ereignisse: ev };
};

function aktuellerTeil() { return A && A.teile[A.idx]; }
function teileStarten(teile) {
  teile.forEach(t => { t.versuche = []; t.status = 'offen'; t.eingabe = ''; t.z = ''; t.n = t.nennerFest ? String(t.antwort.nenner) : ''; t.e = ''; t.tokens = []; t.gelegt = []; t.seit = Date.now(); t.hilfeStart = Date.now(); if (t.art === 'linien') { t.linien = []; t.fest = null; } if (t.art === 'saeule') { t.h = 0; t.artEingabe = null; } });
}

// ---------- „In Schritten umformen“ (Auftrag 14, Teil 4) ----------
// Ablauf je Schritt: Umformung wählen → die App zeigt sie auf beiden Seiten → das Kind trägt die vereinfachte Gleichung ein.
// Stufe 3: beide Seiten selbst, Stufe 2: die App schreibt eine Seite, Stufe 1: die App vereinfacht. Start-Stufe aus der Eltern-App.
const ufStartStufe = () => ([1, 2, 3].includes(S.einstellungen.umformStufe) ? S.einstellungen.umformStufe : 3);
const ufAngebot = () => !!(A && !A.uf && !A.fertig && A.phase === 'eingabe' && !liestNoch() && UF.umformbar(A.aufgabe));
// Gleichungen gleich in Schritten umformen (Schalter pro Kind), ohne Abzug bei den Wissenspunkten
const ufSofort = () => bed('umformen_sofort') && ufAngebot() && !A.teile.some(t => t.versuche.length);
const OPZ = { '+': '+', '-': '−', '*': '·', '/': ':' };
function ufAn(sofort = false) {
  if (!ufAngebot()) return;
  if (sofort) A.ufSofort = true;
  const a = A.aufgabe;
  const vars = UF.groessenVon(a);
  if (A.teile.some(t => t.versuche.some(v => !v.richtig))) A.knobelFalsch = true;
  const auf = UF.mussAufstellen(a);
  A.uf = {
    gl: auf ? null : UF.seiten(a.rechnung), zielGl: auf ? UF.seiten(UF.gleichungVon(a)) : null, ziel: UF.zielVon(a), vars,
    pi: /π/.test(UF.gleichungVon(a) || '') || ((a.antwort && a.antwort.konstanten) || []).includes('π'),
    schritte: [], phase: auf ? 'aufstellen' : 'waehlen', op: null, term: UF.leer(), roh: null, ed: { l: UF.leer(), r: UF.leer() }, seite: 'l',
    stufe: ufStartStufe(), app: {}, status: {}, versuche: { l: 0, r: 0 }, noetig: UF.noetigeSchritte(a), vorschlag: null, falsch: false, hilfe: false
  };
  A.knobeln = false; A.schritteAn = true;
  A.teile = [{ art: 'umformen' }];
  teileStarten(A.teile);
  A.idx = 0; A.phase = 'eingabe'; A.meldung = null;
  protokoll(S, 'umformen_an', { id: a.id, stufe: A.uf.stufe, aufstellen: auf, ms: Date.now() - A.start, ...(sofort ? { sofort: true } : {}) });
  sichern();
  zeigeAufgabe();
}
const ufSeiteHtml = (text) => PH.gleichungHtml(text, A.uf.vars, esc, groesseHtml) || mathe(text);
function ufZeile(gl, op, kl) {
  return `<div class="uf-zeile ${kl}"><span class="l">${ufSeiteHtml(gl.l)}</span><span class="gl">=</span><span class="r">${ufSeiteHtml(gl.r)}</span><span class="op">${op ? esc(op) : ''}</span></div>`;
}
// Eingabe mit echten Brüchen anzeigen
function ufEdHtml(ed, mitCursor) {
  const z = (x) => (x === '·' ? ' · ' : x === '−' || x === '+' ? ` ${x} ` : x === ':' ? ' : ' : x === '²' ? '<sup>2</sup>' : x === '³' ? '<sup>3</sup>' : groesseHtml(x));
  // Antippen: ein Zeichen setzt den Cursor davor oder dahinter, ein Teil (Zähler, Nenner, Wurzel) an sein Ende
  const tipp = (p) => (mitCursor !== null ? ` data-act="ufCur" data-p="${p}"` : '');
  const seq = (liste) => liste.map(e => e.cursor ? '<span class="cur"></span>'
    : e.bruch ? `<span class="fr2"><span class="ed-teil"${tipp(e.bruch[0].ende)}>${teil(e.bruch[0])}</span><span class="ed-teil"${tipp(e.bruch[1].ende)}>${teil(e.bruch[1])}</span></span>`
    : e.wurzel ? `<span class="wurzel">√<span class="ed-teil"${tipp(e.wurzel.ende)}>${teil(e.wurzel)}</span></span>` : `<span class="ed-z"${tipp(e.p)} data-n="1">${z(e.z)}</span>`).join('');
  const teil = (liste) => (liste.some(e => !e.cursor) ? seq(liste) : `<span class="box${liste.some(e => e.cursor) ? ' aktiv' : ''}"${tipp(liste.start)}>${seq(liste)}</span>`);
  return seq(UF.struktur(ed, mitCursor));
}
function umformHtml(t, aktiv) {
  const u = A.uf;
  if (!u) return '';
  const stufeText = u.phase === 'aufstellen' ? 'Zuerst: Gleichung aufstellen' : { 3: 'Stufe 3: beide Seiten selbst', 2: 'Hilfe: Stufe 2', 1: 'Hilfe: Stufe 1' }[u.stufe];
  const weg = u.schritte.map(s => ufZeile(s.vorher, UF.umformungText(s.u), 'alt')).join('');
  const kopf = `<div class="uf-kopf"><span class="uf-titel">In Schritten umformen</span>${aktiv ? `<span class="uf-stufe">${stufeText}</span>` : ''}</div>`;
  if (!aktiv) {
    if (!u.gl) return kopf;
    const f = UF.fertig(u.gl, u.ziel, u.vars);
    return `${kopf}<div class="uf-weg">${weg}${ufZeile(u.gl, '✓', 'neu')}</div>
      ${f ? `<div class="uf-fertig"><div class="gedaempft">${groesseHtml(u.ziel)} steht allein. Fertig!</div><div class="gross">${groesseHtml(u.ziel)} = ${ufSeiteHtml(f.loesung)}</div></div>` : ''}`;
  }
  let inhalt;
  const seite = (k) => {
    if (u.app[k] != null) return `<div class="uf-seite app"><span class="mark">von der App</span><span>${ufSeiteHtml(u.app[k])}</span></div>`;
    const st = u.status[k];
    const kl = `uf-seite${st === 'ok' ? ' ok' : st === 'fehler' ? ' fehler' : ''}${u.seite === k && st !== 'ok' ? ' aktiv' : ''}`;
    const mark = st === 'ok' ? '<span class="mark">passt</span>' : st === 'fehler' ? '<span class="mark">noch nicht</span>' : '';
    return `<button class="${kl}" data-act="ufSeite" data-s="${k}" aria-label="${k === 'l' ? 'linke' : 'rechte'} Seite">${mark}<span>${ufEdHtml(u.ed[k], u.seite === k && st !== 'ok') || '&nbsp;'}</span></button>`;
  };
  const zurueck = u.phase === 'eintragen' || u.schritte.length || (u.phase === 'waehlen' && u.zielGl) ? `<button class="btn-text klein uf-zurueck" data-act="ufZurueck">↶ Schritt zurück</button>` : '';
  if (u.phase === 'aufstellen') {
    inhalt = `<p class="uf-frage">Stelle die Gleichung mit ${groesseHtml(u.ziel)} auf. Trag links und rechts vom „=“ ein.</p>
      <div class="uf-zwei">${seite('l')}<span class="uf-gleich">=</span>${seite('r')}</div>
      ${A.meldung && A.phase === 'eingabe' ? `<div class="meldung uf-meldung">${esc(A.meldung)}</div>` : ''}
      ${u.tipp ? `<div class="uf-tipp">${u.tipp}</div>` : ''}
      ${u.app.l != null ? '<div class="uf-knoepfe"><button class="btn btn-haupt" data-act="ufWeiter">Weiter</button></div>' : ''}`;
  } else if (u.phase === 'waehlen') {
    const ops = ['+', '-', '*', '/'].map(o => `<button class="uf-b op${u.op === o ? ' an' : ''}" data-act="ufOp" data-o="${o}" aria-label="Rechenzeichen ${OPZ[o]}">${OPZ[o]}</button>`).join('');
    const terme = UF.bausteine(u.gl, u.ziel, u.vars).map(x => `<button class="uf-b" data-act="ufTerm" data-t="${esc(x)}"><span>${ufSeiteHtml(x)}</span></button>`).join('');
    const fest = `<button class="uf-b lang" data-act="ufFest" data-f="tauschen">Seiten tauschen</button><button class="uf-b lang" data-act="ufFest" data-f="klammer">Klammer auflösen</button><button class="uf-b lang" data-act="ufFest" data-f="wurzel" aria-label="Wurzel ziehen">√</button>`;
    const auswahl = u.op ? `| ${OPZ[u.op]} ${UF.istLeer(u.term) ? '<span class="leer">Term wählen oder tippen</span>' : ufEdHtml(u.term, true)}` : '<span class="leer">Rechenzeichen und Term wählen</span>';
    inhalt = `<div class="uf-weg">${weg}${ufZeile(u.gl, '', 'neu')}</div>${zurueck}
      <p class="uf-frage">Was machst du auf beiden Seiten?</p>
      <div class="uf-bausteine">${ops}<span class="uf-trenner"></span>${terme}<span class="uf-trenner"></span>${fest}</div>
      <div class="uf-auswahl"><span>${auswahl}</span>${u.op || !UF.istLeer(u.term) ? '<button class="uf-leeren" data-act="ufLeeren" aria-label="Auswahl löschen">⌫</button>' : ''}<button class="btn btn-haupt btn-klein" data-act="ufAnwenden" ${u.op && !UF.istLeer(u.term) ? '' : 'disabled'}>Anwenden</button></div>
      ${A.meldung && A.phase === 'eingabe' ? `<div class="meldung uf-meldung">${esc(A.meldung)}</div>` : ''}
      ${u.tippen ? '' : `<button class="btn-text klein uf-tippen" data-act="ufTippen">⌨ Eigene Zahl oder Term tippen</button>`}
      ${u.vorschlag ? `<div class="uf-hilfe-box"><b>Vorschlag für den nächsten Schritt:</b> ${esc(u.vorschlag)}</div>` : ''}`;
  } else {
    const frage = u.stufe === 1 ? 'Die App hat vereinfacht. Lies den Schritt durch.' : u.stufe === 2 ? 'Vereinfache die Seite, die noch offen ist. Tippe sie an, schreib sie neu und tippe auf „Seite prüfen“.' : 'Vereinfache beide Seiten. Tippe eine Seite an, schreib sie neu und tippe auf „Seite prüfen“.';
    inhalt = `<div class="uf-weg">${weg}${ufZeile(u.gl, UF.umformungText(u.u), 'alt')}${ufZeile(u.roh, '', 'neu')}</div>${zurueck}
      <p class="uf-frage">${frage}</p>
      <div class="uf-zwei">${seite('l')}<span class="uf-gleich">=</span>${seite('r')}</div>
      ${A.meldung && A.phase === 'eingabe' ? `<div class="meldung uf-meldung">${esc(A.meldung)}</div>` : ''}
      ${u.tipp ? `<div class="uf-tipp">${u.tipp}</div>` : ''}
      ${u.stufe === 1 || (u.app.l != null || u.status.l === 'ok') && (u.app.r != null || u.status.r === 'ok') ? '<div class="uf-knoepfe"><button class="btn btn-haupt" data-act="ufWeiter">Weiter</button></div>' : ''}`;
  }
  const umweg = u.umweg ? `<div class="uf-tipp">Du bist auf einem Umweg. Das ist erlaubt. Schau dir den Hinweis „Gleichungen umstellen“ an.</div>` : '';
  return kopf + inhalt + umweg;
}
// Formel-Tastatur (kompakt, 6 Spalten): oben die Größen und der Knopf zum Weitergehen, darunter Ziffern und Zeichen.
// Beim Wählen der Umformung erscheint sie nur, wenn das Kind eine eigene Zahl oder einen Term tippen will.
function ufFuss() {
  const u = A.uf;
  if (!u) return '';
  if (u.phase === 'waehlen' && !u.tippen) return '';
  const offen = u.phase === 'waehlen' || (u.phase === 'aufstellen' ? u.app.l == null : u.app[u.seite] == null && u.status[u.seite] !== 'ok' && u.stufe > 1);
  if (!offen) return '';
  const k = (x, kl = '', label = x) => `<button class="${kl}" data-act="ufTaste" data-k="${esc(x)}" aria-label="${esc(label)}">${x === 'bruch' ? '<span class="bruch"><span>□</span><i></i><span>□</span></span>' : x === '²' ? 'x²' : groesseHtml(x)}</button>`;
  const vars = [...u.vars, ...(u.pi ? ['π'] : [])].slice(0, 6);
  const ok = u.phase === 'waehlen' ? `<button class="ok" data-act="ufAnwenden" ${u.op && !UF.istLeer(u.term) ? '' : 'disabled'}>Anwenden</button>`
    : u.phase === 'aufstellen' && !UF.istLeer(u.ed.l) && !UF.istLeer(u.ed.r) ? '<button class="ok" data-act="ufPruefen">Gleichung prüfen</button>'
    : `<button class="ok" data-act="ufPruefen">${u.seite === 'r' ? 'Rechte' : 'Linke'} Seite prüfen</button>`;
  return `<div class="ft2">
    <div class="ft-oben">${vars.map(v => k(v, 'var')).join('')}${ok}</div>
    <div class="ft-gitter">
      ${k('7')}${k('8')}${k('9')}${k('+', 'sp', 'plus')}${k('−', 'sp', 'minus')}${k('⌫', 'sp', 'Löschen')}
      ${k('4')}${k('5')}${k('6')}${k('·', 'sp', 'mal')}${k(':', 'sp', 'geteilt')}${k('←', 'sp nav', 'nach links')}
      ${k('1')}${k('2')}${k('3')}${k('(', 'sp')}${k(')', 'sp')}${k('→', 'sp nav', 'nach rechts')}
      ${k('0')}${k(',', 'sp', 'Komma')}${k('²', 'sp', 'hoch 2')}${k('√', 'sp', 'Wurzel')}${k('bruch', 'sp bruch', 'Bruch')}${u.phase === 'waehlen' ? '<button class="sp" data-act="ufTippenZu" aria-label="Tastatur schließen">▾</button>' : '<span></span>'}
    </div></div>`;
}
// Das gerade bearbeitete Feld über die Tastatur scrollen
function ufSichtbar() {
  if (!A || !A.uf || A.fertig) return;
  const el = document.querySelector('.uf-meldung') || document.querySelector(A.uf.phase === 'waehlen' ? '.uf-auswahl' : '.uf-zwei');
  const box = document.querySelector('.aufgabe-screen.mit-uf > .aufgabe-inhalt');
  if (!el || !box) return;
  if (getComputedStyle(box).overflowY !== 'auto') { el.scrollIntoView({ block: 'nearest' }); return; }
  const r = el.getBoundingClientRect(), b = box.getBoundingClientRect();
  if (r.bottom > b.bottom - 8) box.scrollTop += r.bottom - b.bottom + 16;
  else if (r.top < b.top) box.scrollTop += r.top - b.top - 12;
}
// Antippen in einer Eingabe: Seite wählen und Cursor setzen
function ufCur(el, e) {
  const u = A && A.uf;
  if (!u || A.fertig) return;
  let p = Number(el.dataset.p);
  if (el.dataset.n) { const r = el.getBoundingClientRect(); if (e.clientX > r.left + r.width / 2) p += 1; }
  const seiteEl = el.closest('[data-s]');
  let ed;
  if (u.phase === 'waehlen') ed = u.term;
  else if (seiteEl) {
    const k = seiteEl.dataset.s;
    if (u.app[k] != null || u.status[k] === 'ok') return;
    u.seite = k; ed = u.ed[k];
  }
  if (!ed) return;
  UF.cursorAuf(ed, p);
  zeigeAufgabe();
}
function ufTaste(k) {
  const u = A && A.uf;
  if (!u || A.fertig) return;
  const ed = u.phase === 'waehlen' ? u.term : (u.app[u.seite] == null && u.status[u.seite] !== 'ok' ? u.ed[u.seite] : null);
  if (!ed) return;
  UF.tippen(ed, k);
  if (u.phase === 'eintragen') u.status[u.seite] = null;
  if (u.phase === 'aufstellen' && u.status.l === 'fehler') u.status = {};
  A.meldung = null;
  zeigeAufgabe();
}
function ufAnwenden(art) {
  const u = A && A.uf;
  if (!u || u.phase !== 'waehlen') return;
  let um;
  if (art === 'op') {
    if (!u.op || UF.istLeer(u.term)) return;
    const term = UF.alsText(u.term);
    if (!UF.baum(term, u.vars)) { A.meldung = 'Der Term ist noch nicht fertig. Schau auf Klammern und Brüche.'; return zeigeAufgabe(); }
    if (u.op === '/' && UF.gleichwertig(term, '0', u.vars)) { A.meldung = 'Durch 0 kann man nicht teilen.'; return zeigeAufgabe(); }
    um = { art: 'op', op: u.op, term };
  } else um = { art };
  u.u = um; u.vorschlag = null; u.tipp = null; u.tippen = false; A.meldung = null;
  if (u.schritte.length + 1 > 2 * u.noetig && !u.umwegGezeigt) { u.umweg = true; u.umwegGezeigt = true; protokoll(S, 'umform_umweg', { id: A.aufgabe.id, schritte: u.schritte.length + 1, noetig: u.noetig }); }
  if (um.art === 'tauschen') {
    u.roh = { l: u.gl.r, r: u.gl.l };
    u.app = { l: u.roh.l, r: u.roh.r }; u.status = {};
    return ufSchrittFertig();
  }
  u.roh = { l: UF.anwenden(u.gl.l, um, u.vars), r: UF.anwenden(u.gl.r, um, u.vars) };
  u.phase = 'eintragen'; u.ed = { l: UF.leer(), r: UF.leer() }; u.app = {}; u.status = {}; u.versuche = { l: 0, r: 0 }; u.schrittHilfe = false;
  u.stufe = ufStartStufe();
  ufStufeAnwenden();
  sichern();
  zeigeAufgabe();
}
// Hilfe-Stufen: 2 = die App schreibt eine Seite, 1 = die App vereinfacht beide
function ufStufeAnwenden() {
  const u = A.uf;
  const fertigText = UF.ergebnisMitWeg(A.aufgabe, u.gl, u.u, u.roh, u.vars);
  if (u.stufe <= 2) { const s = UF.appSeite(u.roh, u.ziel, u.vars); if (u.status[s] !== 'ok') u.app[s] = u.stufe === 2 ? UF.vereinfachen(u.roh[s], u.vars) : fertigText[s]; }
  if (u.stufe <= 1) for (const s of ['l', 'r']) if (u.status[s] !== 'ok' && u.app[s] == null) u.app[s] = fertigText[s];
  u.seite = u.app.l == null && u.status.l !== 'ok' ? 'l' : 'r';
}
// Gleichung aus der Geschichte aufstellen (Textaufgaben ohne Gleichung)
function ufAufstellenPruefen() {
  const u = A.uf;
  const k = u.seite, andere = k === 'l' ? 'r' : 'l';
  if (UF.istLeer(u.ed[k])) { A.meldung = 'Trag zuerst die Seite ein.'; return zeigeAufgabe(); }
  if (UF.istLeer(u.ed[andere])) { u.seite = andere; A.meldung = null; return zeigeAufgabe(); }
  const gl = { l: UF.alsText(u.ed.l), r: UF.alsText(u.ed.r) };
  const ok = UF.gleichungPasst(gl, u.zielGl, u.vars);
  if (ok === null) { A.meldung = 'Die Gleichung ist noch nicht fertig. Schau auf Klammern und Brüche.'; return zeigeAufgabe(); }
  if (ok && UF.fertig(gl, u.ziel, u.vars)) { A.meldung = `Das ist schon die Lösung. Schreib zuerst die Gleichung aus der Geschichte auf, mit ${u.ziel} in einer Rechnung.`; return zeigeAufgabe(); }
  u.versuche.l++;
  protokoll(S, 'umform_aufstellen', { id: A.aufgabe.id, eingabe: `${UF.lesbar(gl.l, u.vars)} = ${UF.lesbar(gl.r, u.vars)}`, richtig: ok, versuch: u.versuche.l });
  A.meldung = null;
  if (ok) { u.status = { l: 'ok', r: 'ok' }; return ufAufgestellt(gl); }
  u.falsch = true; u.status = { l: 'fehler', r: 'fehler' };
  if (u.versuche.l >= 2) {
    u.app = { ...u.zielGl }; u.hilfe = true;
    u.tipp = 'Diese Gleichung schreibt jetzt die App. Vergleiche sie mit der Geschichte.';
  } else {
    u.tipp = `Die Gleichung passt noch nicht. Lies die Geschichte noch einmal. Was rechnest du mit ${esc(u.ziel)}? Was soll herauskommen?`;
  }
  sichern();
  zeigeAufgabe();
}
// Gleichung steht: weiter mit dem Umformen
function ufAufgestellt(gl) {
  const u = A.uf;
  u.aufEd = { l: { t: [...u.ed.l.t], c: u.ed.l.c }, r: { t: [...u.ed.r.t], c: u.ed.r.c } };
  u.gl = gl || { ...u.zielGl };
  u.phase = 'waehlen'; u.op = null; u.term = UF.leer(); u.app = {}; u.status = {}; u.ed = { l: UF.leer(), r: UF.leer() };
  u.versuche = { l: 0, r: 0 }; u.tipp = null; u.seite = 'l'; u.stufe = ufStartStufe();
  sichern();
  zeigeAufgabe();
}
function ufPruefen() {
  const u = A && A.uf;
  if (u && u.phase === 'aufstellen') return ufAufstellenPruefen();
  if (!u || u.phase !== 'eintragen') return;
  const k = u.seite;
  if (u.app[k] != null || u.status[k] === 'ok') return;
  const ed = u.ed[k];
  if (UF.istLeer(ed)) { A.meldung = 'Trag zuerst die Seite ein.'; return zeigeAufgabe(); }
  const text = UF.alsText(ed);
  const ok = UF.gleichwertig(text, u.roh[k], u.vars);
  if (ok === null) { A.meldung = 'Diese Seite ist noch nicht fertig. Schau auf Klammern und Brüche.'; return zeigeAufgabe(); }
  u.versuche[k]++;
  protokoll(S, 'umform_versuch', { id: A.aufgabe.id, schritt: u.schritte.length + 1, seite: k, umformung: UF.umformungText(u.u), eingabe: UF.lesbar(text, u.vars), richtig: ok, stufe: u.stufe, versuch: u.versuche[k] });
  const name = (s) => (s === 'l' ? 'Links' : 'Rechts');
  const andere = k === 'l' ? 'r' : 'l';
  if (ok) {
    u.status[k] = 'ok'; u.tipp = null;
    if (u.app[andere] == null && u.status[andere] !== 'ok') u.seite = andere;
  } else {
    u.status[k] = 'fehler'; u.falsch = true;
    if (u.versuche[k] >= 2) {
      // Nach zwei Versuchen schreibt die App diese Seite (keine Strafe, aber nicht mehr im 1. Versuch)
      u.app[k] = UF.ergebnisMitWeg(A.aufgabe, u.gl, u.u, u.roh, u.vars)[k]; u.status[k] = null; u.schrittHilfe = true;
      u.tipp = `${name(k)} schreibt jetzt die App. Schau dir genau an, wie sie vereinfacht.`;
      if (u.app[andere] == null && u.status[andere] !== 'ok') u.seite = andere;
    } else {
      u.tipp = `${u.status[andere] === 'ok' || u.app[andere] != null ? `${name(andere)} passt. ` : ''}${name(k)} noch nicht: Wende „${esc(UF.umformungText(u.u))}“ auf die ganze Seite an und fasse dann zusammen.`;
    }
  }
  sichern();
  if ((u.app.l != null || u.status.l === 'ok') && (u.app.r != null || u.status.r === 'ok')) return ufSchrittFertig();
  zeigeAufgabe();
}
function ufSchrittFertig() {
  const u = A && A.uf;
  if (!u || !u.roh) return;
  const seiteText = (s) => (u.app[s] != null ? u.app[s] : UF.alsText(u.ed[s]));
  const nachher = { l: seiteText('l'), r: seiteText('r') };
  u.schritte.push({ vorher: u.gl, u: u.u, roh: u.roh, nachher, stufe: u.stufe, hilfe: !!u.schrittHilfe });
  if (u.schrittHilfe || u.stufe < 3) u.hilfe = true;
  protokoll(S, 'umform_schritt', { id: A.aufgabe.id, nr: u.schritte.length, umformung: UF.umformungText(u.u), eingabe: { l: UF.lesbar(nachher.l, u.vars), r: UF.lesbar(nachher.r, u.vars) }, stufe: u.stufe, hilfe: !!u.schrittHilfe, versuche: u.versuche });
  u.gl = nachher; u.phase = 'waehlen'; u.op = null; u.term = UF.leer(); u.roh = null; u.app = {}; u.status = {}; u.tipp = null; u.stufe = ufStartStufe();
  const f = UF.fertig(u.gl, u.ziel, u.vars);
  if (f) {
    const t = aktuellerTeil();
    const stimmt = UF.endePruefen(A.aufgabe, f.loesung, u.vars);
    protokoll(S, 'umform_fertig', { id: A.aufgabe.id, schritte: u.schritte.length, noetig: u.noetig, loesung: UF.lesbar(f.loesung, u.vars), stimmt, hilfe: u.hilfe, falsch: u.falsch, zurueck: u.zurueck || 0 });
    t.versuche.push({ eingabe: `${u.ziel} = ${UF.lesbar(f.loesung, u.vars)}`, richtig: stimmt });
    t.status = !stimmt ? 'loesung' : u.falsch || u.hilfe || A.knobelFalsch ? 'zweit' : 'erst';
    return naechsterTeil();
  }
  sichern();
  zeigeAufgabe();
}
// Schritt zurück: beim Eintragen zurück zur Wahl der Umformung, beim Wählen den letzten Schritt aufheben
function ufZurueck() {
  const u = A && A.uf;
  if (!u || A.fertig) return;
  let umformung;
  if (u.phase === 'eintragen') {
    umformung = UF.umformungText(u.u);
  } else if (!u.schritte.length && u.zielGl) {
    // zurück zum Aufstellen der Gleichung
    protokoll(S, 'umform_zurueck', { id: A.aufgabe.id, schritt: 0, von: 'waehlen', umformung: 'Gleichung aufstellen' });
    u.zurueck = (u.zurueck || 0) + 1;
    u.phase = 'aufstellen'; u.gl = null; u.op = null; u.term = UF.leer(); u.app = {}; u.status = {}; u.tipp = null; u.vorschlag = null; u.tippen = false;
    u.ed = u.aufEd || { l: UF.leer(), r: UF.leer() }; u.versuche = { l: 0, r: 0 }; u.seite = 'l';
    A.meldung = null; sichern(); return zeigeAufgabe();
  } else {
    const s = u.schritte.pop();
    if (!s) return;
    u.gl = s.vorher; umformung = UF.umformungText(s.u);
  }
  u.zurueck = (u.zurueck || 0) + 1;
  protokoll(S, 'umform_zurueck', { id: A.aufgabe.id, schritt: u.schritte.length + 1, von: u.phase, umformung });
  u.phase = 'waehlen'; u.op = null; u.term = UF.leer(); u.u = null; u.roh = null; u.app = {}; u.status = {}; u.ed = { l: UF.leer(), r: UF.leer() };
  u.versuche = { l: 0, r: 0 }; u.tipp = null; u.vorschlag = null; u.tippen = false; u.schrittHilfe = false; u.stufe = ufStartStufe();
  A.meldung = null;
  sichern();
  zeigeAufgabe();
}
function ufHilfeKnopf() {
  const u = A.uf;
  if (!u) return '';
  const kosten = A.hilfeGenutzt || hilfeAnteil() >= 1 || !zeitZeigen() ? '' : hilfeAnteil() > 0 ? ' · ½ Zeit' : ' · keine Zeit';
  if (u.phase === 'aufstellen') return u.app.l != null ? '' : `<button class="btn btn-klein btn-hilfe" data-act="ufHilfe">${u.aufTipp ? 'Mehr Hilfe' : 'Hilf mir'}${kosten}</button>`;
  if (u.phase === 'waehlen') return `<button class="btn btn-klein btn-hilfe" data-act="ufHilfe">${u.vorschlag ? 'Vorschlag übernehmen' : 'Hilf mir'}${kosten}</button>`;
  if (u.stufe === 1) return '';
  return `<button class="btn btn-klein btn-hilfe" data-act="ufHilfe">${u.stufe === 3 ? 'Hilf mir' : 'Mehr Hilfe'}${kosten}</button>`;
}
function ufHilfe() {
  const u = A && A.uf;
  if (!u) return;
  A.hilfeGenutzt = true;
  if (u.phase === 'aufstellen') {
    u.hilfe = true;
    if (!u.aufTipp) {
      // Denkhilfe: die erste Frage aus den Schritten der Aufgabe
      const s1 = (A.aufgabe.schritte || []).find(x => x.text && !/^\s*x\s*=/.test(x.text));
      u.aufTipp = true;
      u.tipp = `${s1 ? `Denk zuerst an diese Frage: ${esc(s1.text)} ` : ''}Schreib das mit ${esc(u.ziel)}. Setz es gleich dem, was herauskommen soll.`;
      protokoll(S, 'umform_hilfe', { id: A.aufgabe.id, schritt: 0, art: 'aufstellen-tipp', ...hb('umformen.aufstellen-tipp') });
    } else {
      u.app = { ...u.zielGl }; u.status = {};
      u.tipp = 'So heißt die Gleichung. Vergleiche sie mit der Geschichte.';
      protokoll(S, 'umform_hilfe', { id: A.aufgabe.id, schritt: 0, art: 'aufstellen-gleichung', ...hb('umformen.aufstellen-gleichung') });
    }
    sichern();
    return zeigeAufgabe();
  }
  if (u.phase === 'waehlen') {
    const v = UF.vorschlag(A.aufgabe, u.gl, u.schritte.length, u.vars);
    if (!u.vorschlag) {
      u.vorschlag = v || `Was passiert mit ${u.ziel}? Mach es auf beiden Seiten rückgängig, in umgekehrter Reihenfolge.`;
      protokoll(S, 'umform_hilfe', { id: A.aufgabe.id, schritt: u.schritte.length + 1, art: 'vorschlag', vorschlag: v || null, ...hb('umformen.vorschlag') });
    } else {
      const um = UF.umformungAus(u.vorschlag);
      if (um && um.art === 'op') { u.op = um.op; u.term = UF.setzen(um.term); }
      else if (um) { protokoll(S, 'umform_hilfe', { id: A.aufgabe.id, schritt: u.schritte.length + 1, art: 'uebernommen', ...hb('umformen.uebernommen') }); return ufAnwenden(um.art); }
      protokoll(S, 'umform_hilfe', { id: A.aufgabe.id, schritt: u.schritte.length + 1, art: 'uebernommen', ...hb('umformen.uebernommen') });
    }
    u.hilfe = true;
  } else if (u.stufe > 1) {
    u.stufe -= 1; u.schrittHilfe = true; u.hilfe = true;
    ufStufeAnwenden();
    protokoll(S, 'umform_hilfe', { id: A.aufgabe.id, schritt: u.schritte.length + 1, art: 'stufe' + u.stufe, ...hb('umformen.stufe' + u.stufe) });
  }
  sichern();
  zeigeAufgabe();
}

// ---------- Knobeln: „In Schritten rechnen“ ----------
function schritteAn(auto = false) {
  if (!A || A.fertig || !A.knobeln) return;
  const alt = A.teile[0];
  A.knobeln = false;
  A.schritteAn = true;
  if (A.teile.some(t => t.versuche && t.versuche.some(v => !v.richtig))) A.knobelFalsch = true;
  A.teile = schritteTeile(A.aufgabe);
  teileStarten(A.teile);
  A.idx = 0; A.phase = 'eingabe'; A.feld = 'z';
  A.meldung = auto ? 'Jetzt rechnest du in Schritten.' : null;
  protokoll(S, 'schritte_an', { id: A.aufgabe.id, auto, versuche: alt ? alt.versuche.length : 0, ms: Date.now() - A.start, ...hb('knobeln.in-schritten') });
  sichern();
  zeigeAufgabe();
}

// Formeln und Gleichungen mit echten Brüchen anzeigen (F_G mit tiefgestelltem G)
const groesseHtml = (n) => (n === 'F_G' ? 'F<sub>G</sub>' : /^A_[GMO]$/.test(n) ? `A<sub>${n[2]}</sub>` : n === 'v₀' ? 'v<sub>0</sub>' : esc(n));
function formelText(text) {
  const h = PH.gleichungHtml(text, PH.variablenIn(text), esc, groesseHtml);
  return h == null ? mathe(text) : h;
}
const rechnungHtml = (a) => (a.thema === 'umstellen' || a.typ === 'formel' ? formelText(a.rechnung) : mathe(a.rechnung));

function zeigeAufgabe() {
  const a = A.aufgabe;
  const altBox = document.querySelector('.aufgabe-screen.mit-uf > .aufgabe-inhalt');
  const altScroll = altBox ? altBox.scrollTop : null;
  const min = Math.round(L.minutenFuerPosition(A.serienPos, R()) * L.muehFaktor(a, R(), { umformen: !!A.uf }) * 100) / 100;
  const tz = String(min).replace('.', ',');
  const fsHier = fsAufgabe(a);

  const wpMoeglich = sternzeit() && A.knobeln && !A.fertig && a.wissenspunkte ? a.wissenspunkte : null;
  // Ohne „Verstanden“: Tipp direkt unter der Eingabe, damit ihn die Tastatur nicht verdeckt
  const tippInKarte = !bed('verstanden') && !!A.meldung && A.phase === 'eingabe' && !(A.uf && !A.fertig);
  $app.innerHTML = `
  <div class="screen aufgabe-screen${A.uf && !A.fertig ? ' mit-uf' : ''}${bzLeisteStand() && bzLeisteStand().schnell ? ' bz-warm' : ''}">
    ${sternzeit() ? szKopf() : ''}
    <header class="topbar">
      <button class="btn-text" data-act="beenden">✕ Fertig</button>
      ${zeitZeigen() ? `<div class="serie-chip">Aufgabe ${A.serienPos} · <b>${istBild() ? String(Math.round(min * BZ().faktor * (bzStufenAn() && A.bzStart && A.bzStart.an ? A.bzStart.faktor : 1) * 100) / 100).replace('.', ',') : tz} Min.</b></div>
      ${istBild() ? `<div class="zeit-chip bz-chip">${videoSymbol(18)}${BS.minText(bzKonto().stand)}</div>` : `<div class="zeit-chip">${zeitSymbol(18)}${L.formatZeit(S.guthaben)}</div>`}` : `<div class="serie-chip">Aufgabe ${A.serienPos}</div>`}
    </header>
    ${bzLeisteStand() && zeitZeigen() ? BZS.leisteHtml(bzLeisteStand(), bzKonto(), BZ()) : ''}
    <main class="aufgabe-inhalt">
      ${A.wartete && !A.fertig && A.teile.every(t => !t.versuche.length) ? `<p class="wartet-hinweis">${A.ueberWieder ? esc(L.UEBER_HINWEIS) : 'Diese Aufgabe wartet noch auf dich.'}</p>` : ''}
      ${A.uzHinweis && !A.fertig ? '<div class="uz-hinweis"><b>Für heute hast du dein Pensum erreicht.</b><br>Die laufende Aufgabe kannst du noch fertig machen.</div>' : ''}
      <article class="karte aufgabe${a.bonus ? ' bonus' : ''}">
        ${a.bonus ? `<div class="bonus-kopf"><span class="bonus-label">Bonus · freiwillig</span>${!A.fertig && A.teile.every(t => !t.versuche.length) ? '<button class="btn-text klein" data-act="ueberspringen">Überspringen</button>' : ''}</div>` : ''}
        ${sternzeit() ? `<div class="sz-label">${a.tw && TWD ? twLabel(a) : `${physik(a) ? 'Physik' : 'Mathe'} · ${esc(THEMA_NAMEN[a.thema] || a.thema)}`}</div>` : ''}
        ${a.typ === 'detektiv' ? '<div class="detektiv-kopf"><span class="detektiv-marke">🔍 Fehler-Detektiv</span><button class="detektiv-hilfe" data-act="detektivHilfe" aria-label="Was ist der Fehler-Detektiv?">?</button></div>' : ''}
        ${a.geschichte ? geschichteHtml(a) : ''}
        ${a.rechnung ? `<div class="rechnung${a.rechnung.length > 22 ? ' lang' : ''}">${rechnungHtml(a)}</div>` : ''}
        ${a.bild ? `<div class="bild${a.bild.form === 'tabelle' ? ' bild-tabelle' : ''}">${a.bild.linien ? linienBild(a) : a.bild.form === 'tabelle' ? tabelleBild(a) : a.bild.form === 'saeulen' ? saeulenBild(a) : a.bild.form === 'parabel' ? parabelSvg(a.bild) : bildSvg(trigBild(a))}</div>` : ''}
        ${a.typ === 'detektiv' && !liestNoch() ? fremdeRechnungHtml(a) : ''}
        ${liestNoch() ? '' : `${!(a.typ === 'auswahl' || (a.typ === 'formel' && a.eingabe === 'auswahl')) || (A.uf && !A.fertig) ? `<p class="frage">${a.typ === 'detektiv' ? `<b>${mathe(a.frage)}</b>` : A.signal ? L.signalMarkieren(mathe(a.frage)) : mathe(a.frage)}</p>` : ''}
        ${A.knobeln && !A.fertig ? '<div class="knobel-zeile">✦ Knobel erst selbst.</div>' : ''}
        <div class="teile">${teileHtml()}</div>
        ${a.kontrolle && A.fertig ? pfKontrolleHtml(a.kontrolle) : ''}
        ${ufAngebot() ? `<button class="btn knobel-schritte" data-act="ufAn">In Schritten umformen${sternzeit() && !A.test ? ` <small>· dann ${wpMoeglich ? wpMoeglich.schritte : 1} WP</small>` : ''}</button>`
          : A.knobeln && !A.fertig && A.phase === 'eingabe' ? `<button class="btn knobel-schritte" data-act="schritteAn">In Schritten rechnen${wpMoeglich ? ` <small>· dann ${wpMoeglich.schritte} WP</small>` : ''}</button>` : ''}`}
        ${tippInKarte ? `<div class="meldung meldung-in-karte${A.meldung === SCHNELL_TIPP ? ' schnell' : ''}">${meldungHtml()}</div>` : ''}
        ${fsHier && !A.fertig && A.fsEinladung ? '<div class="fs-einladung">Die Formelsammlung darfst du immer benutzen. Auch in der Schule. Du findest sie unten.</div>' : ''}
        ${wpMoeglich || hilfeKnopf() ? `<div class="hw-leiste">
          ${wpMoeglich ? `<span class="sz-punkte wp-chip">◆ ${wpMoeglich.knobeln} WP</span>` : ''}
          ${hilfeKnopf()}
        </div>` : ''}
      </article>
      ${A.meldung && A.phase === 'eingabe' && !(A.uf && !A.fertig) && !tippInKarte ? `<div class="meldung${A.meldung === SCHNELL_TIPP ? ' schnell' : ''}">${meldungHtml()}</div>` : ''}
      ${A.fertig ? ergebnisHtml() : ''}
    </main>
    <footer class="eingabe-bereich">${werkzeugLeiste()}${fussInhalt()}</footer>
  </div>`;
  const aktiv = document.querySelector('.teil.aktiv');
  // Umformen: Tastatur fest am unteren Rand, darüber so viel Platz, dass sich jedes Feld über sie scrollen lässt
  if (A.uf && !A.fertig) {
    const box = document.querySelector('.aufgabe-screen.mit-uf > .aufgabe-inhalt');
    if (box && getComputedStyle(box).overflowY === 'auto') { window.scrollTo(0, 0); if (altScroll != null) box.scrollTop = altScroll; }
    ufSichtbar();
  }
  else if (aktiv && !A.fertig) {
    // Die Tastatur klebt unten: der aktive Schritt soll über ihr stehen, nicht dahinter
    aktiv.scrollIntoView({ block: 'nearest' });
    const fuss = document.querySelector('.aufgabe-screen > .eingabe-bereich');
    if (fuss && fuss.offsetHeight && getComputedStyle(fuss).position === 'sticky' && !breit()) {
      const r = aktiv.getBoundingClientRect(), oben = fuss.getBoundingClientRect().top;
      const mehr = Math.min(r.bottom + 12 - oben, r.top - 12);
      if (mehr > 0) window.scrollBy(0, mehr);
    }
  }
  hilfeTicken();
  if (fachOffen() && document.querySelector('.fach img[data-fs-bild]')) fsBilderLaden();
}

const meldungHtml = () => { if (A.meldung === SCHNELL_TIPP) return `<b>Zu schnell.</b> ${esc(SCHNELL_TIPP)} <span class="gedaempft">Das zählt nicht als Versuch.</span>`; const t = A.teile && A.teile[A.idx]; return esc(A.meldung) + (t && t.tafel && A.meldung === t.tipp ? stellentafelHtml(t.tafel) : ''); };

// ---------- Textaufgaben: Satz für Satz, Vorlesen, Zahlen markieren ----------
const liestNoch = () => !!(A && !A.fertig && A.aufgabe.geschichte && A.satz != null && A.satz < L.saetzeVon(A.aufgabe.geschichte).length);

function zahlenMarkieren(html) {
  // nur Text zwischen Tags, nicht in Attributen
  return html.replace(/>([^<]*)</g, (_, txt) => '>' + txt.replace(/(−?\d+(?:,\d+)?(?:\u00A0?(?:€|%|cm|m))?)/g, '<mark class="zahl-mark">$1</mark>') + '<');
}

// ---------- Gleich viel gefärbt und Fehler-Detektiv (Auftrag 17) ----------
// „4/8 = ?/2“: links der Bruch aus der Aufgabe, rechts Zähler eintippen, Nenner fest
function bruchGleichHtml(t, aktiv) {
  const m = /(\d+)\s*\/\s*(\d+)/.exec(t.label || '');
  const links = m ? `${bruchHtml(m[1], m[2], true)}<span class="gl">=</span>` : '';
  if (!aktiv && t.status !== 'offen') return `<div class="bruch-gleich">${links}${erledigtWert(t, bruchHtml(t.antwort.zaehler, t.antwort.nenner, true), true)}</div>`;
  return `<div class="bruch-gleich">${links}<div class="bruch-eingabe">
    ${aktiv ? `<button class="feld bruch-feld aktiv-feld" data-act="feld" data-feld="z">${esc(t.z) || '?'}</button>` : '<div class="feld bruch-feld leer">?</div>'}
    <div class="bruch-strich"></div><div class="feld bruch-feld fest">${t.antwort.nenner}</div></div></div>`;
}
// Prozentformel einsetzen (Auftrag 47): W/p = G/100, W und 100 fest, p (unten links) und G (oben rechts) eintippen
function pfFormelHtml(t, aktiv) {
  const fest = (x) => `<div class="feld bruch-feld fest">${esc(String(x))}</div>`;
  const feld = (f, w) => aktiv ? `<button class="feld bruch-feld${A.feld === f ? ' aktiv-feld' : ''}" data-act="feld" data-feld="${f}">${esc(w) || '?'}</button>` : `<div class="feld bruch-feld${w ? '' : ' leer'}">${esc(w) || '?'}</div>`;
  if (!aktiv && t.status !== 'offen') return `<div class="feld-zeile">${erledigtWert(t, `${bruchHtml('W', t.antwort.nenner)} = ${bruchHtml(t.antwort.zaehler, '100')}`, true)}</div>`;
  return `<div class="bruch-gleich pf-formel"><div class="bruch-eingabe">${fest('W')}<div class="bruch-strich"></div>${feld('n', t.n)}</div><span class="gl">=</span><div class="bruch-eingabe">${feld('z', t.z)}<div class="bruch-strich"></div>${fest(100)}</div></div>`;
}
function linienBild(a) {
  const t = aktuellerTeil();
  const dran = !A.fertig && t && t.art === 'linien' && !t.fest;
  const fest = A.teile.filter(x => x.art === 'linien' && x.fest).flatMap(x => x.fest);
  return linienSvg(a.bild, { gewaehlt: dran ? t.linien : [], fest, tippbar: dran && A.phase === 'eingabe', alle: dran });
}
function linieTippen(i) {
  const t = aktuellerTeil();
  if (!t || t.art !== 'linien' || A.phase !== 'eingabe') return;
  t.linien = t.linien.includes(i) ? t.linien.filter(x => x !== i) : [...t.linien, i].sort((x, y) => x - y);
  A.meldung = null;
  zeigeAufgabe();
}
function linienPruefen() {
  const t = aktuellerTeil();
  if (!t || t.art !== 'linien' || A.phase !== 'eingabe') return;
  if (!t.linien.length) { A.meldung = 'Tippe zuerst eine Linie an.'; return zeigeAufgabe(); }
  const eingabe = t.linien.join(',');
  if (t.versuche.some(v => v.eingabe === eingabe)) { A.meldung = 'Das hattest du schon. Schau noch einmal auf die Teile.'; return zeigeAufgabe(); }
  const r = GF.pruefeLinien(A.aufgabe.bild, t.linien, t.richtig);
  const schnell = !r.richtig && L.zuSchnell(A.aufgabe, t, Date.now() - t.seit);
  if (schnell) { t.linien = []; return zuSchnellMelden(t, eingabe, schnell); }
  if (r.richtig) t.fest = t.linien.slice();
  else if (t.versuche.length + 1 >= 2) t.fest = t.richtig.slice(); // nach dem 2. Versuch zeigt das Bild die richtigen Linien
  versuchMerken(t, eingabe, r.richtig, r.fehler);
}
// ---------- Daten und Säulendiagramm (Auftrag 54) ----------
// Tabelle: Werte, die schon richtig bestimmt sind (Minimum, Maximum, Schnellste), gelb markieren
function tabelleBild(a) {
  const mark = A.teile.filter(t => t.quelle && t.quelle.markiere != null && t.status && t.status !== 'offen').map(t => t.quelle.markiere);
  return tabelleHtml(a.bild, mark);
}
// Säulendiagramm: bei „Säule ergänzen“ zum Antippen; Achse links erst nach dem Beschriften
function saeulenBild(a) {
  const t = aktuellerTeil();
  const dran = !A.fertig && t && t.art === 'saeule';
  const st = A.teile.find(x => x.art === 'saeule');
  const h = !st ? null : st.status === 'loesung' ? st.ziel.wert : st.status && st.status !== 'offen' ? st.ziel.wert : st.h;
  const achse = A.teile.find(x => x.quelle && x.quelle.achse);
  const achseZeigen = !a.bild.achseVersteckt || (achse && achse.status && achse.status !== 'offen');
  return saeulenSvg(a.bild, { h, tippbar: dran && A.phase === 'eingabe', achseZeigen });
}
function saeuleSetzen(v, weg) {
  const t = aktuellerTeil();
  if (!t || t.art !== 'saeule' || A.phase !== 'eingabe' || !Number.isFinite(v)) return;
  const oben = (A.aufgabe.bild || {}).oben || 10;
  t.h = Math.max(0, Math.min(oben, Math.round(v))); t.artEingabe = weg; A.meldung = null;
  zeigeAufgabe();
}
function saeulePruefen() {
  const t = aktuellerTeil();
  if (!t || t.art !== 'saeule' || A.phase !== 'eingabe') return;
  if (!(t.h > 0)) { A.meldung = 'Setz zuerst die Höhe der Säule.'; return zeigeAufgabe(); }
  const eingabe = String(t.h);
  if (t.versuche.some(v => v.eingabe === eingabe)) { A.meldung = 'Das hattest du schon. Zähl die Linien noch einmal.'; return zeigeAufgabe(); }
  const richtig = t.h === t.ziel.wert;
  const schnell = !richtig && L.zuSchnell(A.aufgabe, t, Date.now() - t.seit);
  if (schnell) return zuSchnellMelden(t, eingabe, schnell);
  versuchMerken(t, eingabe, richtig, richtig ? null : { typ: 'saeule-hoehe', text: 'Lies die Zahl im Text. Zähl dann die Linien von 0 nach oben.' });
}
// Prozent rückwärts: Kontrolle mit der Formel (nur Anzeige, kein Schritt)
function pfKontrolleHtml(k) {
  const q = String(Math.round(k.G / 100 * 1000) / 1000).replace('.', ',');
  return `<div class="pf-kontrolle"><span class="gedaempft klein">Kontrolle mit der Formel</span><div>${mathe(`W/p = G/100 → ${k.W}/${k.p} = ${k.G}/100 → `)}<span class="nowrap">${q} = ${q} <span class="ok-haken">✓</span></span></div></div>`;
}
// Wort für die Teile in einer Gefärbt-Aufgabe (Hälften oder Viertel)
function gefaerbtWort(a) {
  const lt = A.teile.find(x => x.art === 'linien');
  return lt ? GF.teileWort(GF.zielTeile(a.bild, lt.richtig)) : 'Teile';
}
function fremdeRechnungHtml(a) {
  const g = L.fremderGenitiv(a);
  const wer = g ? `${esc(g)} Rechnung` : 'Die Rechnung';
  return `<div class="fremde-rechnung"><div class="fr-wer">${wer}</div><div class="fr-text">${mathe(a.fremde_rechnung)}</div></div>`;
}
function detektivEinfuehrung(beimSchliessen = null) {
  oeffneModal(`<div class="hinweis-text detektiv-einfuehrung"><div class="de-lupe" aria-hidden="true">🔍</div><h2 class="modal-titel">Fehler-Detektiv</h2>
    <p>Hier hat jemand gerechnet.</p><p><b>Prüfe: Stimmt das?</b></p><p>Wenn nicht: Finde den Fehler und rechne richtig.</p>
    <div class="de-schritte"><div><span>1</span>Stimmt oder stimmt nicht?</div><div><span>2</span>Was ist falsch?</div><div><span>3</span>Richtig rechnen</div></div>
    <p class="gedaempft klein">Nicht jede Rechnung ist falsch. Rechne selbst nach.</p>
    <button class="btn btn-haupt" data-act="modalZu">Los geht’s</button></div>`, beimSchliessen);
}

function geschichteHtml(a) {
  const saetze = L.saetzeVon(a.geschichte);
  const n = A.fertig || A.satz == null ? saetze.length : Math.min(A.satz, saetze.length);
  let html = `<span>${saetze.slice(0, n).map(s => mathe(s)).join(' ')}</span>`;
  if (A.textHilfe) html = zahlenMarkieren(html);
  if (A.signal) html = L.signalMarkieren(html);
  const vorlesen = 'speechSynthesis' in window ? `<button class="btn btn-klein btn-vorlesen" data-act="vorlesen" aria-label="Vorlesen">${lautsprecher()} Vorlesen</button>` : '';
  const weiter = liestNoch() ? `<p class="satz-info gedaempft klein">Satz ${n} von ${saetze.length}</p>` : '';
  return `<div class="geschichte-box"><p class="geschichte">${html}</p><div class="geschichte-leiste">${vorlesen}${weiter}</div></div>`;
}

function lautsprecher() {
  return '<svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9h4l5-4v14l-5-4H4z" fill="currentColor"/><path d="M16 8.5a5 5 0 0 1 0 7M18.5 6a8.5 8.5 0 0 1 0 12" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>';
}

function vorlesen() {
  if (!A || !('speechSynthesis' in window)) return;
  const a = A.aufgabe;
  const saetze = L.saetzeVon(a.geschichte);
  const n = A.fertig || A.satz == null ? saetze.length : Math.min(A.satz, saetze.length);
  let text = saetze.slice(0, n).join(' ');
  if (!liestNoch() && a.frage) text += ' ' + a.frage;
  text = text.replace(/−/g, 'minus ').replace(/€/g, ' Euro').replace(/%/g, ' Prozent');
  try {
    speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(text);
    u.lang = 'de-DE'; u.rate = 0.9;
    const stimme = speechSynthesis.getVoices().find(v => /^de/i.test(v.lang));
    if (stimme) u.voice = stimme;
    speechSynthesis.speak(u);
  } catch (e) { /* ohne Sprachausgabe */ }
  protokoll(S, 'vorlesen', { id: a.id, saetze: n });
  sichern();
}

function naechsterSatz() {
  if (!liestNoch()) return;
  A.satz++;
  if (!liestNoch()) {
    protokoll(S, 'gelesen', { id: A.aufgabe.id, ms: Date.now() - A.start });
    A.textSeit = Date.now();
    const t = aktuellerTeil(); if (t) t.seit = Date.now();
    if (ufSofort()) { sichern(); return ufAn(true); }
  }
  sichern();
  zeigeAufgabe();
}

// „Fertig“ bei einer Textaufgabe: erst Hilfe anbieten (einmal pro Aufgabe)
function textHilfeAnbieten() {
  A.hilfeAngeboten = true;
  oeffneModal(`<div class="hinweis-text"><h2 class="modal-titel">Soll ich dir helfen?</h2>
    <p>Ich lese dir die Geschichte vor. Und ich markiere die Zahlen.</p>
    <div class="knopf-reihe"><button class="btn btn-haupt" data-act="textHilfeJa">Ja, hilf mir</button><button class="btn" data-act="textHilfeNein">Nein, später</button></div></div>`);
}

function textHilfeJa() {
  schliesseModal();
  A.textHilfe = true;
  if (A.satz != null) { A.satz = L.saetzeVon(A.aufgabe.geschichte).length; A.textSeit = A.textSeit || Date.now(); }
  protokoll(S, 'text_hilfe', { id: A.aufgabe.id, angenommen: true, ...hb('text.vorlesen-markieren') });
  sichern();
  zeigeAufgabe();
  vorlesen();
}

function beendenJetzt() {
  if (A && !A.fertig) {
    const ohneEingabe = A.teile.every(t => !t.versuche.length);
    // Auftrag 79 (Schalter werte.ueberspringen_grenze): die ersten n Abbrüche ohne Eingabe am Tag sind frei, danach kommt die Aufgabe wieder
    const ue = ohneEingabe && !A.aufgabe.bonus && !A.test && Number.isInteger(S.ueberGrenze) ? L.ueberspringenZaehlen(S, A.aufgabe.id, S.ueberGrenze, L.tagKey()) : null;
    protokoll(S, 'aufgabe_abgebrochen', { id: A.aufgabe.id, teil: A.idx, ms: Date.now() - A.start, ohneEingabe, thema: A.aufgabe.thema, wartet: !A.aufgabe.bonus && !(ue && ue.frei), ...(ue ? { ueberspringen_nr: ue.nr } : {}) });
    if (ue && ue.grenzeJetzt) protokoll(S, 'ueberspringen_grenze', { id: A.aufgabe.id, nr: ue.nr, grenze: S.ueberGrenze });
    if (!A.test) { paketZeitBuchen(A.paket, Date.now() - A.start); wpBuchen(A.aufgabe, Date.now() - A.start); }
    // Freiwillige Bonus-Aufgaben dürfen weg. Alle anderen warten, bis sie gelöst sind.
    if (!A.aufgabe.bonus && !A.test) {
      S.wartet = ue && ue.frei ? null : aufgabeSchnappschuss();
      if (S.wartet) { delete S.wartet.ueberZwingend; delete S.wartet.ueberMal; delete S.wartet.ueberWieder; }
      if (S.wartet && ue) { S.wartet.ueberZwingend = true; S.wartet.ueberMal = ue.mal; }
    }
    // Die verlassene Aufgabe zählt nicht für die Serie
    S.serie.pos = Math.max(0, S.serie.pos - 1);
  }
  try { if ('speechSynthesis' in window) speechSynthesis.cancel(); } catch (e) { /* egal */ }
  S.laufend = null;
  A = null; sichern(); zeigeStart();
}

// Rechnung legen: Kärtchen wählen und prüfen
function karteWaehlen(p, k) {
  const t = aktuellerTeil();
  if (!t || t.art !== 'legen' || A.phase !== 'eingabe') return;
  t.wahl[p] = k; A.meldung = null;
  zeigeAufgabe();
}

// ---------- Lösungsweg Zeile für Zeile (trig-weg, Stufe 2–4) ----------
// Eine Zeile = Liste von Bausteinen (t.wz). Stufe 2: Anfang steht da, rechts Bausteine bzw. Zahl;
// Stufe 3: leere Zeile mit Namen; Stufe 4: ganz leer, neue Zeilen kommen dazu, bis das Ergebnis dasteht.
const WEG_MAX_ZEILEN = 8;
function wegZeileText(t) { const q = t.quelle; return WEG.zeileText([...(q.start ? [q.start] : []), ...t.wz]); }
function wegUnbekannt(a) { return a.weg.gesucht === 'seite' ? 'x' : a.weg.w; }
function wegHtml(t, aktiv) {
  const q = t.quelle, a = A.aufgabe;
  const name = q.name ? `<span class="weg-name">${esc(q.name)}</span>` : '';
  if (!aktiv) {
    const txt = t.wegText || q.loesung || '';
    return `<div class="weg-zeile${t.status === 'loesung' ? ' weg-loesung' : ''}"><span class="weg-nr">${q.zeile}</span><span class="weg-text">${name}${mathe(txt)}</span></div>`;
  }
  const start = q.start ? `<span class="weg-start">${mathe(q.start)}</span> ` : '';
  const zeile = `<div class="weg-zeile weg-aktiv"><span class="weg-nr">${q.zeile}</span><span class="weg-text">${name}${start}${mathe(WEG.zeileText(t.wz))}<i class="weg-cursor"></i>${q.einheit && t.wz.length ? ` <span class="weg-einheit">${esc(q.einheit)}</span>` : ''}</span></div>`;
  const k = (x, kl = '', label = x) => `<button class="wk${kl}" data-act="wegTaste" data-k="${esc(x)}" aria-label="${esc(label)}">${mathe(x)}</button>`;
  let tasten;
  if (q.bausteine) tasten = `<div class="weg-bau">${q.bausteine.map(b => k(b, ' wk-bau')).join('')}${k('⌫', ' wk-sonder', 'Löschen')}</div>`;
  else if (q.zahl) tasten = `<div class="weg-tast weg-zahlen">${['7', '8', '9', '4', '5', '6', '1', '2', '3', '0', ','].map(x => k(x)).join('')}${k('⌫', ' wk-sonder', 'Löschen')}</div>`;
  else {
    const u = wegUnbekannt(a), zw = t.zweit ? ' an' : '';
    tasten = `<div class="weg-tast weg-voll">
      ${k(u, ' wk-var')}${k('sin', ' wk-fn' + zw, t.zweit ? 'sin hoch minus 1' : 'sin')}${k('cos', ' wk-fn' + zw)}${k('tan', ' wk-fn' + zw)}<button class="wk wk-fn wk-2nd${zw}" data-act="wegTaste" data-k="2nd" aria-pressed="${t.zweit ? 'true' : 'false'}">2nd</button>${k('°', ' wk-sonder', 'Grad')}
      ${k('7')}${k('8')}${k('9')}${k('·', ' wk-sonder', 'mal')}${k(':', ' wk-sonder', 'geteilt')}${k('⌫', ' wk-sonder', 'Löschen')}
      ${k('4')}${k('5')}${k('6')}${k('(', ' wk-sonder')}${k(')', ' wk-sonder')}${k('=', ' wk-rel', 'ist gleich')}
      ${k('1')}${k('2')}${k('3')}${k('0')}${k(',', ' wk-sonder', 'Komma')}${k('≈', ' wk-rel', 'ungefähr')}
    </div>`;
  }
  const hilfe = q.frei && a.ende ? `<p class="gedaempft klein weg-ziel">Am Ende steht: ${mathe(a.ende)}</p>` : '';
  return `${zeile}${hilfe}${tasten}`;
}
function wegTaste(k) {
  const t = aktuellerTeil();
  if (!t || t.art !== 'weg' || A.phase !== 'eingabe') return;
  if (k === '⌫') { t.wz.pop(); t.zweit = false; }
  else if (k === '2nd') t.zweit = !t.zweit;
  else if (['sin', 'cos', 'tan'].includes(k) && t.zweit) { t.wz.push(k + '⁻¹', '('); t.zweit = false; }
  else if (t.wz.length < 30) t.wz.push(k);
  A.meldung = null;
  zeigeAufgabe();
}
function wegPruefen() {
  const t = aktuellerTeil();
  if (!t || t.art !== 'weg' || A.phase !== 'eingabe' || !t.wz.length) return;
  const a = A.aufgabe, q = t.quelle;
  const text = wegZeileText(t) + (q.einheit && q.einheit !== '°' ? ' ' + q.einheit : q.einheit === '°' ? '°' : '');
  const fruehere = A.teile.slice(0, A.idx).filter(x => x.art === 'weg' && x.wegText);
  const r = WEG.pruefen(a.weg, text, { erwartet: q.etappe || null, vorher: fruehere.map(x => x.wegEtappe), texte: fruehere.map(x => x.wegText) });
  if (r.fehlt) { A.meldung = r.fehlt === 'rel' ? 'In jede Zeile gehört genau ein = oder ≈.' : 'Die Zeile ist noch nicht fertig. Schau auf Zahlen, Klammern und Zeichen.'; return zeigeAufgabe(); }
  if (!r.ok && t.versuche.some(v => v.eingabe === text)) { A.meldung = 'Das hattest du schon. Schau noch einmal auf die Zeile.'; protokoll(S, 'versuch_wiederholt', { id: a.id, teil: A.idx, eingabe: text }); sichern(); return zeigeAufgabe(); }
  if (r.ok) { t.wegText = text; t.wegEtappe = r.etappe; }
  protokoll(S, 'weg_zeile', { id: a.id, zeile: q.zeile, stufe: a.stufe, modus: a.form, eingabe: text, etappe: r.etappe, erwartet: q.etappe || null, wahr: r.wahr, sinnvoll: r.ok, gerundet: r.gerundet || undefined, fehler: r.ok ? null : (r.fehler ? r.fehler.typ : 'weg-falsch'), versuch: t.versuche.length + 1 });
  const fehler = r.ok ? null : r.fehler || { typ: 'weg-falsch', text: r.wahr ? 'Die Zeile stimmt, passt hier aber nicht.' : 'Die Zeile stimmt noch nicht. Rechne sie nach.' };
  // Stufe 4: richtige Zeile ohne Ergebnis → nächste leere Zeile
  if (r.ok && q.frei && r.etappe !== 'ergebnis') wegNeueZeile(q.zeile + 1);
  versuchMerken(t, text, r.ok, fehler);
  // Lösung gezeigt: die passende nächste Zeile eintragen (Stufe 4 danach weiter mit einer neuen Zeile)
  if (t.status === 'loesung' && !t.wegText) {
    const et = q.etappe || wegNaechste(a, fruehere.map(x => x.wegEtappe));
    t.wegText = a.weg.zeilen[et]; t.wegEtappe = et;
    if (q.frei && et !== 'ergebnis') wegNeueZeile(q.zeile + 1);
    zeigeAufgabe();
  }
}
function wegNaechste(a, vorher) {
  const reihe = G.WEG_ETAPPEN[a.weg.gesucht], letzte = vorher.length ? reihe.indexOf(vorher[vorher.length - 1]) : -1;
  return reihe[Math.min(reihe.length - 1, letzte + 1)];
}
function wegNeueZeile(nr) {
  if (nr > WEG_MAX_ZEILEN || A.teile.some(x => x.art === 'weg' && x.quelle.zeile === nr)) return;
  const q = { ...A.teile[A.idx].quelle, text: `Zeile ${nr}`, zeile: nr };
  A.teile.splice(A.idx + 1, 0, { art: 'weg', label: q.text, quelle: q, wz: [], versuche: [], status: 'offen', seit: Date.now(), hilfeStart: Date.now() });
}
function kartenPruefen() {
  const t = aktuellerTeil();
  if (!t || t.art !== 'legen' || A.phase !== 'eingabe' || t.wahl.some(w => w == null)) return;
  const a = A.aufgabe;
  const eingabe = t.karten.map((k, i) => k.optionen[t.wahl[i]]).join(' ');
  const { richtig, falsch } = L.pruefeKarten(t.karten, t.wahl);
  const schnell = !richtig && L.zuSchnell(a, t, Date.now() - t.seit);
  if (schnell) return zuSchnellMelden(t, eingabe, schnell);
  if (!richtig && t.versuche.some(v => v.eingabe === eingabe)) {
    A.meldung = 'Das hattest du schon. Schau noch einmal auf jeden Teil.';
    protokoll(S, 'versuch_wiederholt', { id: a.id, teil: A.idx, eingabe });
    sichern(); return zeigeAufgabe();
  }
  const fehler = richtig ? null : {
    typ: 'karten',
    text: a.thema === 'rabatt' ? 'Vom Preis geht der Rabatt weg. Schau noch einmal.' : 'Schau auf jeden Teil: Geld oder Schulden? Kommt Geld dazu oder geht es weg?'
  };
  if (!richtig) t.wahl = t.wahl.map((w, i) => (falsch.includes(i) ? null : w));
  versuchMerken(t, eingabe, richtig, fehler);
}

// Zu schnelle Eingabe: zählt nicht als Versuch. art 'text' (1. Versuch einer Textaufgabe) oder 'tipp' (nach einem Fehler, Auftrag 18)
const SCHNELL_TIPP = 'Lies den Tipp und rechne in Ruhe.';
const LESE_TIPP = 'Lies den Satz noch einmal. Was passiert mit dem Ding?';
function eingabeLeeren(t) { t.eingabe = ''; t.z = ''; t.n = t.nennerFest ? String(t.antwort.nenner) : ''; t.e = ''; t.tokens = []; t.gelegt = []; }
function zuSchnellMelden(t, eingabe, art = 'text') {
  const ms = Date.now() - t.seit;
  A.meldung = art === 'tipp' ? SCHNELL_TIPP : art === 'auswahl' ? LESE_TIPP : 'Lies noch einmal. Welche Zahlen brauchst du?';
  // Auswahl zu schnell (Auftrag 37): Signalwörter markieren, keine Strafe, zählt nicht für den Hinweis gegen Durchklicken
  if (art === 'auswahl') {
    // Auftrag 72: bei sin, cos, tan ein Satz dazu
    A.meldung = null;
    t.leseSchnell = (t.leseSchnell || 0) + 1; A.signal = true; t.gewaehlt = null; t.seit = Date.now();
    t.lesenBis = Date.now() + L.LESEZEIT_MS;
    protokoll(S, 'zu_schnell', { id: A.aufgabe.id, teil: A.idx, eingabe, ms, art, ...hb('lesezeit.auswahl') }); sichern(); zeigeAufgabe();
    const teil = t;
    setTimeout(() => { if (A && !A.fertig && aktuellerTeil() === teil && ansicht === 'aufgabe') zeigeAufgabe(); }, L.LESEZEIT_MS + 50);
    return;
  }
  t.schnell = (t.schnell || 0) + 1;
  A.schnellFolge = (A.schnellFolge || 0) + 1;
  protokoll(S, 'zu_schnell', { id: A.aufgabe.id, teil: A.idx, eingabe, ms, art, folge: A.schnellFolge, ...hb(art === 'tipp' ? 'tipp.zu-schnell' : 'tipp.lies-noch-einmal') });
  if (t.art !== 'legen') eingabeLeeren(t);
  if (art === 'tipp') t.seit = Date.now();
  // Hinweis gegen Durchklicken: nach zwei zu schnellen Eingaben hintereinander, einmal pro Aufgabe (je Kind schaltbar)
  const hinweis = A.schnellFolge >= 2 && R().durchklick && !A.durchklick;
  if (hinweis) { A.durchklick = true; protokoll(S, 'durchklick_hinweis', { id: A.aufgabe.id, teil: A.idx }); }
  sichern();
  zeigeAufgabe();
  if (hinweis) durchklickHinweis();
}
// Ab wann der ganze Text der Aufgabe zu sehen ist (Geschichte Satz für Satz: nach dem letzten Satz)
const textSeit = () => A.textSeit || (A.satz == null ? A.start : Date.now());
// Tippen während der Lese-Sperre: Knöpfe kurz wackeln lassen, sonst nichts
function leseSperreZeigen() {
  const r = document.querySelector('.wahl-reihe.lesen');
  if (!r) return;
  r.classList.remove('wackeln'); void r.offsetWidth; r.classList.add('wackeln');
}

// ---------- „Was ist gesucht?“ in zwei Schritten (Auftrag 40, Teil 1) ----------
// Zu Beginn jeder Übungssitzung (Aufgabe 1 der Serie: nach einem Spiel oder 20 Min. Pause) zweistufig:
// A „hinein oder Hülle?“, B (nur Hülle) „Welche Teile?“. Steht das Fragewort im Text: ein Schritt „Welches Zeichen gehört zu …?“.
// Nach 3 richtigen hintereinander direkt mit vier Möglichkeiten (mit Lesezeit), nach einem Fehler wieder zweistufig.
const GZ_OPT = { V: 'V (Volumen)', O: 'A_O (Oberfläche)', M: 'A_M (Mantel)', G: 'A_G (Grundfläche)' };
const GZ_TEILE = { G: 'nur der Boden', M: 'nur rund herum', O: 'alles, auch Deckel und Boden' };
const GZ_WORT = { V: /(Volumen|Rauminhalt)/i, O: /(Oberflächeninhalt|Oberfläche)/i, M: /(Mantelfläche|Mantel)/i, G: /(Grundfläche)/i };
const gzZiel = (o) => /^V\b|Volumen/.test(o) ? 'V' : /A_O|Oberfläche/.test(o) ? 'O' : /A_M|Mantel/.test(o) ? 'M' : /A_G|Grundfläche/.test(o) ? 'G' : null;
function gesuchtUmbauen() {
  const a = A.aufgabe;
  if (!L.KOERPER_THEMEN.includes(a.thema)) return;
  const i = A.teile.findIndex(t => t.art === 'wahl' && !t.detektiv && L.schrittSchluessel(t.label) === 'gesucht');
  if (i < 0) return;
  const t = A.teile[i], ziel = gzZiel(t.optionen[t.richtig]);
  if (!ziel) return;
  const kugel = a.thema === 'kugel', vier = kugel ? ['V', 'O'] : ['V', 'O', 'M', 'G'];
  const neu = (label, anzeige, optionen, richtig, modus, extra = {}) => ({ art: 'wahl', label, anzeige, optionen, richtig, quelle: t.quelle, gesuchtModus: modus, gesuchtZiel: ziel,
    versuche: [], status: 'offen', seit: Date.now(), hilfeStart: Date.now(), ...extra });
  const st = S.gesucht || (S.gesucht = { folge: 0 });
  let ersatz;
  if (st.folge >= 3) ersatz = [neu(t.label, null, vier.map(k => GZ_OPT[k]), vier.indexOf(ziel), 'direkt')];
  else {
    const m = `${a.geschichte || ''} ${a.frage || ''}`.match(GZ_WORT[ziel]);
    // Nachtrag 43b: Schule schreibt „Oberflächeninhalt O“ → Merkzettel O = A_O
    const oZeichen = ziel === 'O' && /Oberflächeninhalt O\b|\bO\s*=/.test(`${a.geschichte || ''} ${a.frage || ''}`);
    if (m) ersatz = [neu(`Was ist gesucht? Zeichen zu „${m[1]}“`, `Welches Zeichen gehört zu „${m[1]}“?${oZeichen ? ' Merke: O ist dasselbe wie A_O.' : ''}`, vier.map(k => GZ_OPT[k]), vier.indexOf(ziel), 'wort', { zweiVersuche: true, wort: m[1] })];
    else {
      ersatz = [neu('Was ist gesucht? Hinein oder Hülle', 'Geht es um das, was hineinpasst, oder um die Hülle?', ['hinein', 'Hülle'], ziel === 'V' ? 0 : 1, 'zwei_a', { zweiVersuche: true })];
      if (ziel !== 'V' && !kugel) ersatz.push(neu('Was ist gesucht? Welche Teile', 'Welche Teile?', [GZ_TEILE.G, GZ_TEILE.M, GZ_TEILE.O], ['G', 'M', 'O'].indexOf(ziel), 'zwei_b', { zweiVersuche: true }));
    }
  }
  ersatz[ersatz.length - 1].gesuchtEnde = true;
  A.teile.splice(i, 1, ...ersatz);
  A.gesuchtModus = ersatz[0].gesuchtModus;
}
// Auftrag 72: „Welche zwei Seiten kommen vor?“ vor „sin, cos oder tan?“ (trig-mix, Stufe 3 der drei Baukästen) bzw. vor Zeile 1 (trig-weg Stufe 1).
// Entfällt nach 3 Aufgaben in Folge mit „sin, cos oder tan?“ im 1. Versuch (S.verlauf.trigSeitenFolge), nach einem Fehler dort wieder da.
const SEITEN_OPT = ['Gegenkathete und Hypotenuse', 'Ankathete und Hypotenuse', 'Gegenkathete und Ankathete'];
function seitenUmbauen() {
  const a = A.aufgabe;
  A.trigFn = null; A.seitenModus = null;
  if (!L.istTrig(a)) return;
  let i = A.teile.findIndex(t => t.art === 'wahl' && t.quelle && t.quelle.kos === 'fn');
  const fn = i >= 0 ? A.teile[i].quelle.fn : a.thema === 'trig-weg' && (a.stufe || 1) <= 1 ? a.fn : null;
  if (!fn) return;
  if (i < 0) i = A.teile.findIndex(t => !t.merk);
  if (i < 0) return;
  A.trigFn = fn;
  A.seitenModus = (S.verlauf.trigSeitenFolge || 0) >= 3 ? 'ohne' : 'mit';
  if (A.seitenModus === 'ohne') return;
  const w = (a.bild && a.bild.winkel) || 'α';
  const q = { text: 'Welche zwei Seiten?', optionen: SEITEN_OPT.slice(), richtig: ['sin', 'cos', 'tan'].indexOf(fn), kos: 'seiten', fn, rollen: ['sin', 'cos', 'tan'], zwei_versuche: true };
  A.teile.splice(i, 0, { art: 'wahl', label: 'Welche zwei Seiten?', anzeige: `Welche zwei Seiten kommen vor? Schau vom Winkel ${w} aus. Die gesuchte Seite zählt mit.`, optionen: SEITEN_OPT.slice(),
    richtig: ['sin', 'cos', 'tan'].indexOf(fn), quelle: q, zweiVersuche: true, seitenSchritt: true, versuche: [], status: 'offen', seit: Date.now(), hilfeStart: Date.now() });
}
// Bild farbig erst nach der richtigen Wahl der zwei Seiten (ohne den Schritt: nach „sin, cos oder tan?“)
function trigBild(a) {
  if (!A || !A.trigFn || !a.bild || a.bild.form !== 'dreieck') return a.bild;
  const t = A.teile.find(x => x.seitenSchritt) || A.teile.find(x => x.quelle && x.quelle.kos === 'fn');
  if (!t || !['erst', 'zweit', 'loesung'].includes(t.status)) return a.bild;
  return { ...a.bild, farbig: A.trigFn === 'cos' ? true : A.trigFn, farbeAlle: true };
}
// 74e (Aliatra): „Wie viele Lösungen?“ entfällt nach 3 Aufgaben in Folge mit richtiger Anzahl im 1. Versuch (S.verlauf.anzahlFolge),
// nach einem Fehler wieder da. Gibt es keine oder eine Lösung, bleibt die Frage (sonst gäbe es kein Feld für „keine Lösung“);
// damit ihr Erscheinen nichts verrät, bleibt sie auch bei etwa jeder 3. Aufgabe mit zwei Lösungen.
const ANZAHL_TEXT = 'Wie viele Lösungen?';
function anzahlAnpassen(a) {
  const hat = (l) => Array.isArray(l) && l.some(x => x && x.text === ANZAHL_TEXT);
  if (!a || a.generator !== 'qgleichung' && a.generator !== 'parabel' || !(hat(a.schritte) || hat(a.ergebnis))) return null;
  const t = (a.schritte || []).find(x => x.text === ANZAHL_TEXT) || a.ergebnis.find(x => x.text === ANZAHL_TEXT);
  if ((S.verlauf.anzahlFolge || 0) < 3 || t.richtig < 2 || Math.random() < 1 / 3) return { aufgabe: a, modus: 'mit' };
  const ohne = (l) => Array.isArray(l) ? l.filter(x => x.text !== ANZAHL_TEXT) : l;
  return { aufgabe: { ...a, schritte: ohne(a.schritte), ...(a.ergebnis ? { ergebnis: ohne(a.ergebnis) } : {}) }, modus: 'ohne' };
}
function anzahlGezaehlt(t, richtig) {
  if (!A.anzahlModus || !t.quelle || t.quelle.text !== ANZAHL_TEXT || t.versuche.length !== 1) return;
  S.verlauf.anzahlFolge = richtig ? (S.verlauf.anzahlFolge || 0) + 1 : 0;
}
function seitenGezaehlt(t, richtig) {
  if (!t.quelle || t.quelle.kos !== 'fn' || t.versuche.length !== 1 || !A.trigFn) return;
  S.verlauf.trigSeitenFolge = richtig ? (S.verlauf.trigSeitenFolge || 0) + 1 : 0;
}
// Tipp bei einem Fehler: mit dem Signalwort aus dem Text, ohne die volle Lösung
function gesuchtFehler(t) {
  A.signal = true;
  const a = A.aufgabe, w = L.signalWoerter(`${a.geschichte || ''} ${a.frage || ''}`).slice(0, 2), zitat = w.length ? `„${w.join(' … ')}“` : null;
  if (t.gesuchtModus === 'direkt') {
    const txt = '„passt hinein“ → V (Volumen). „rund herum“ → A_M (Mantel). „alles außen, mit Deckel und Boden“ → A_O (Oberfläche). „der Boden“ → A_G (Grundfläche).';
    return { typ: 'koerper-gesucht', text: txt, loesung: txt };
  }
  if (t.gesuchtModus === 'wort') return { typ: 'gesucht-wort', text: `„${t.wort}“: Schau in die Formelsammlung. In der Zeile ${FS_ZEILE[t.gesuchtZiel]} steht das Zeichen.` };
  if (t.gesuchtModus === 'zwei_a') return { typ: 'gesucht-hinein-huelle', text: zitat ? `${zitat} ist ${t.gesuchtZiel === 'V' ? 'das, was hineinpasst' : 'die Hülle'}.` : 'Lies den Satz noch einmal. Was passiert mit dem Ding?' };
  return { typ: 'gesucht-teile', text: zitat ? `${zitat} heißt: ${GZ_TEILE[t.gesuchtZiel]}.` : 'Lies den Satz noch einmal. Welche Teile bekommen etwas?' };
}
function gesuchtGezaehlt(t, richtig) {
  const st = S.gesucht || (S.gesucht = { folge: 0 });
  if (!richtig) { st.folge = 0; A.gesuchtFalsch = true; return; }
  if (t.gesuchtEnde && !A.gesuchtFalsch && t.gesuchtModus !== 'direkt') st.folge++;
}

// ---------- Formelsammlung der Schule (Auftrag 40, Teil 5) ----------
// Daten aus dem Daten-Repo (daten/<name>/formelblatt/schule-kaesten.json und bilder/schule-*.png), nicht in der öffentlichen App.
const fsDa = () => !!(S.fs && S.fs.kaesten && S.fs.kaesten.zylinder);
const fsAufgabe = (a = A && A.aufgabe) => !!a && fsDa() && (L.KOERPER_THEMEN.includes(a.thema) || a.thema === 'formelsammlung' || (a.thema === 'prozent-formel' && !!S.fs.kaesten.prozentrechnung));
let fsLaeuft = false;
async function fsLaden() {
  const u = S.upload;
  if (fsLaeuft || !u.repo || !u.token || (S.fs && S.fs.tag === L.tagKey())) return;
  fsLaeuft = true;
  try {
    const d = await U.dateiLesen(u, `daten/${fernOrdner()}/formelblatt/schule-kaesten.json`);
    S.fs = { tag: L.tagKey(), kaesten: d && d.format === 'formelsammlung-kaesten-1' && d.kaesten ? d.kaesten : null };
    sichern();
  } catch (e) { /* später nochmal */ } finally { fsLaeuft = false; }
}
// Nur einfache Auszeichnung aus der Datei zulassen (span, sub, sup mit class)
const fsHtml = (h) => String(h || '').replace(/<(?!\/?(?:span|sub|sup)(?:\s+class="[a-z ]*")?\s*>)[^>]*>/g, '');
const FS_ZEILE = { V: 'Volumen', O: 'Oberfläche', M: 'Mantelfläche', G: 'Grundfläche' };
// Welche Zeile der Formelsammlung braucht dieser Schritt?
function fsZiel(t, a = A.aufgabe) {
  if (t && !t.merk && t.art === 'zahl' && a.thema === 'prozent-formel' && /1 %|W =/.test(String(t.label || ''))) return { kasten: 'prozentrechnung', zeile: '' };
  if (!t || t.merk || t.art !== 'zahl' || !L.KOERPER_THEMEN.includes(a.thema)) return null;
  const l = String(t.label || '');
  if (/^Runde/.test(l)) return null;
  if (/^Radius r/.test(l)) return { kasten: 'kreis', zeile: 'Durchmesser' };
  if (/^s²|Mantellinie/.test(l)) return { kasten: 'kegel', zeile: 'Mantellinie' };
  // Quader mit ausgeschnittenem Kegel (Auftrag 43): Kasten des Teils
  if (/^V_Quader/.test(l)) return { kasten: 'quader', zeile: 'Volumen' };
  if (/^V_Würfel/.test(l)) return { kasten: 'wuerfel', zeile: 'Volumen' };
  if (/^V_Kegel/.test(l)) return { kasten: 'kegel', zeile: 'Volumen' };
  if (a.thema === 'zusammengesetzt') return null;
  const m = l.match(/^(A_[GMO])\b/);
  let k = m ? m[1].slice(2) : /^V\b|Volumen/.test(l) ? 'V' : null;
  if (!k) { const z = A.teile.map(x => String(x.label || '').match(/(V|A_[GMO]) ≈/)).find(Boolean); k = z ? (z[1] === 'V' ? 'V' : z[1].slice(2)) : null; }
  return k ? { kasten: a.thema, zeile: FS_ZEILE[k] } : null;
}
function fsZeile(z) {
  const k = z && fsDa() && S.fs.kaesten[z.kasten], r = k && k.zeilen.find(x => x.zeile === z.zeile);
  return r ? { kasten: z.kasten, titel: k.titel, zeile: r.zeile, html: r.html } : null;
}
const fsLoesungHtml = (z) => `<div class="fs-loesung">Formelsammlung · Kasten ${esc(z.titel)} · Zeile ${esc(z.zeile)}: <span class="fs-formel">${fsHtml(z.html)}</span></div>`;
function fsPinHtml() {
  const p = A && A.fsPin;
  if (!p || A.fertig) return '';
  return `<div class="fs-pin"><span class="fs-pin-kopf">Formelsammlung · ${esc(p.titel)}${p.zeile ? ` · ${esc(p.zeile)}` : ''}</span><span class="fs-pin-formel">${fsHtml(p.html)}</span>${p.mal ? `<span class="fs-pin-mal">mit Malzeichen: ${malHtml(p.mal)}</span>` : ''}
    <button class="fs-pin-x" data-act="fsLoesen" aria-label="Formel entfernen">✕</button></div>`;
}
function fsOeffnen() {
  if (!fsDa()) return;
  const a = A && A.aufgabe;
  const suchen = (a && a.thema === 'formelsammlung') || L.freigegeben(S, 'fs_suchen', L.tagKey());
  const z = a && a.thema === 'zusammengesetzt' ? fsZiel(aktuellerTeil()) : null;
  const k = !suchen && a && a.thema === 'prozent-formel' ? 'prozentrechnung' : !suchen && a && L.KOERPER_THEMEN.includes(a.thema) ? (a.thema === 'zusammengesetzt' ? (z ? z.kasten : a.form === 'wuerfel-kegel' ? 'wuerfel' : 'quader') : a.thema) : null;
  if (A) A.fsEinladung = false;
  protokoll(S, 'formelsammlung', { aktion: 'offen', kasten: k, aufgabe: a ? a.id : null, schritt: A ? A.idx : null, ...hb(k ? 'formelsammlung.' + k : 'formelsammlung.uebersicht') });
  sichern();
  fsZeigen(k);
}
function fsZeigen(k) {
  const K = S.fs.kaesten, x = k && K[k];
  const kopf = `<div class="fs-kopf"><h2 class="modal-titel">Formelsammlung</h2>${x ? '<button class="btn-text" data-act="fsUebersicht">Alle Kästen</button>' : ''}</div>`;
  const inhalt = !x
    ? `<p class="fs-tipp">Welcher Kasten passt? Tippe ihn an.</p><div class="fs-liste">${Object.entries(K).map(([id, q]) => `<button class="fs-kasten-knopf" data-act="fsKasten" data-k="${esc(id)}"><b>${esc(q.titel)}</b> <span>${esc(q.zusatz || '')}</span></button>`).join('')}</div>`
    : `<div class="fs-kasten"><div class="fs-titel"><b><u>${esc(x.titel)}</u></b> <span>${esc(x.zusatz || '')}</span></div>${x.zeilen.map((z, i) => {
        const an = A && A.fsPin && A.fsPin.kasten === k && A.fsPin.html === z.html;
        return `<button class="fs-zeile${an ? ' an' : ''}" data-act="fsAnheften" data-k="${esc(k)}" data-i="${i}"><span class="fs-z-name">${esc(z.zeile)}</span><span class="fs-z-formel">${fsHtml(z.html)}</span>${an ? '<em>angeheftet</em>' : ''}</button>`;
      }).join('')}</div><p class="fs-tipp">Tippe die Formel an, die du brauchst. Sie erscheint über deinem Feld. Einsetzen musst du selbst.</p>`;
  const seiten = `<div class="fs-seiten-kopf">Alle Seiten (antippen zum Vergrößern)</div><div class="fs-seiten">${[1, 2, 3, 4].map(n => `<button class="fs-seite" data-act="fsSeite" data-n="${n}"><img data-fs-bild="schule-${n}.png" alt=""><span>Seite ${n}</span></button>`).join('')}</div>`;
  const notfall = A && L.KOERPER_THEMEN.includes(A.aufgabe.thema) && (A.aufgabe.hinweise || []).some(id => HMAP[id])
    ? `<div class="fs-notfall">${(A.fehlerZahl || 0) >= 2 ? '<button class="btn-text" data-act="fsNotfall">Notfall-Hilfe (Hinweisblatt)</button>' : '<span>Notfall-Hilfe (Hinweisblatt) gibt es nach 2 Fehlern.</span>'}</div>` : '';
  zeigeHilfe(`<div class="fs-blatt">${kopf}${inhalt}${seiten}${notfall}</div>`, 'Formelsammlung');
  fsBilderLaden();
}
// Seitenbilder: einmal pro Sitzung aus dem Daten-Repo holen
const FS_BILDER = {};
async function fsBild(name) {
  if (FS_BILDER[name]) return FS_BILDER[name];
  const b = await U.dateiBlob(S.upload, `daten/${fernOrdner()}/formelblatt/bilder/${name}`);
  return (FS_BILDER[name] = b ? URL.createObjectURL(b) : null);
}
function fsBilderLaden() {
  const bilder = [...document.querySelectorAll('img[data-fs-bild]')];
  if (bilder.some(img => !FS_BILDER[img.dataset.fsBild])) M.lauf('formelsammlung');
  Promise.all(bilder.map(async img => { try { const u = await fsBild(img.dataset.fsBild); if (u) img.src = u; } catch (e) { /* ohne Bild */ } })).then(() => M.sichtbar());
}
let fsZoomStufe = 1;
function fsSeiteZeigen(n) {
  fsZoomStufe = 1;
  if (A) protokoll(S, 'formelsammlung', { aktion: 'seite', seite: n, aufgabe: A.aufgabe.id, schritt: A.idx });
  zeigeHilfe(`<div class="fs-blatt fs-gross"><div class="fs-kopf"><h2 class="modal-titel">Seite ${n}</h2><span class="fs-zoom"><button class="btn btn-klein" data-act="fsZoom" data-d="-1" aria-label="kleiner">−</button><button class="btn btn-klein" data-act="fsZoom" data-d="1" aria-label="größer">+</button></span></div>
    <div class="fs-seite-gross"><img data-fs-bild="schule-${n}.png" alt="Formelsammlung Seite ${n}" style="width:100%"></div><button class="btn-text" data-act="fsUebersicht">‹ Zurück</button></div>`, 'Formelsammlung');
  fsBilderLaden();
}
function fsZoom(d) {
  fsZoomStufe = Math.max(1, Math.min(3, fsZoomStufe + d * 0.5));
  const img = document.querySelector('.fs-seite-gross img'); if (img) img.style.width = `${fsZoomStufe * 100}%`;
}
function fsAnheften(k, i) {
  const x = S.fs.kaesten[k], z = x && x.zeilen[i];
  if (!z || !A) return;
  const ziel = fsZiel(aktuellerTeil());
  // Auftrag 41 (befristet): darunter dieselbe Formel mit allen Malzeichen, die ergänzten farbig
  const mal = L.hilfeAn(S, 'malzeichen_hilfe', L.tagKey()) ? L.malzeichenErgaenzen(z.text) : null;
  A.fsPin = { kasten: k, titel: x.titel, zeile: z.zeile, html: z.html, teil: A.idx, ...(mal ? { mal } : {}) };
  A.fsAnzahl = (A.fsAnzahl || 0) + 1;
  protokoll(S, 'formelsammlung', { aktion: 'anheften', kasten: k, zeile: z.zeile, aufgabe: A.aufgabe.id, schritt: A.idx, ...hb(`formelsammlung.${k}.${ZEILE_ID(z.zeile)}`), ...(ziel ? { richtige_zeile: ziel.kasten === k && ziel.zeile === z.zeile } : {}), ...(mal ? { mit_malzeichen: true } : {}) });
  schliesseModal(); fach = null; sichern(); zeigeAufgabe();
}
// Formel mit ergänzten Malzeichen: Text der Formelsammlung, die neuen Malzeichen farbig
function malHtml(teile) {
  return mathe(teile.map(p => (p.neu ? '\u0001' : p.t)).join('')).replace(/\b([a-z])_([a-z0-9])\b/g, '$1<sub>$2</sub>').replace(/\u0001/g, '<b class="mal-neu">·</b>');
}
// Merkzettel „Malzeichen lesen“ (Auftrag 41, befristet): einmal je Sitzung bei der ersten Körper-Aufgabe
function malMerkzettel() {
  const a = A && A.aufgabe;
  if (!a || !L.KOERPER_THEMEN.includes(a.thema) || S.malSitzung || !L.hilfeAn(S, 'malzeichen_merk', L.tagKey())) return;
  S.malSitzung = true;
  protokoll(S, 'merkzettel', { art: 'malzeichen', aktion: 'gezeigt', id: a.id, ...hb('merkzettel.malzeichen') });
  sichern();
  oeffneModal(`<div class="hinweis-text mal-merk"><div class="merk-titel">Merkzettel</div><h2 class="modal-titel">Malzeichen lesen</h2>
    <p>In der Formelsammlung fehlt oft das Malzeichen.</p>
    <p class="mal-regel"><b>Steht nichts zwischen Zahl, Buchstabe oder Klammer, heißt das: mal.</b></p>
    <ul class="mal-beispiele"><li>${mathe('4π')} heißt ${mathe('4 · π')}</li><li>${mathe('4/3 π')} heißt ${mathe('4/3 · π')}</li><li>r(r + s) heißt r · (r + s)</li></ul>
    <p class="mal-falle">Aber: 23 ist eine Zahl. Nicht 2 · 3.</p>
    <p class="mal-falle">Und: r² heißt r · r. Nicht r · 2.</p>
    <button class="btn btn-haupt" data-act="malVerstanden">Verstanden</button></div>`);
}
// Merkzettel Kosinus (Auftrag 55): einmal vor der ersten Kosinus-Aufgabe, danach über den Hinweis (Karte 25)
// Auftrag 69: Sinus und Tangens je einmal beim ersten Auftreten (Ankathete rot, Gegenkathete grün)
const TRIG_MERK = {
  sinus: { fn: 'sin', merk: 'sinMerk', tasten: 'sinTasten', z: 'Gegenkathete', n: 'Hypotenuse', bsp: ['Gegenkathete ÷ Hypotenuse =', '0,5736', 'α ≈ 35,0°'] },
  tangens: { fn: 'tan', merk: 'tanMerk', tasten: 'tanTasten', z: 'Gegenkathete', n: 'Ankathete', bsp: ['Gegenkathete ÷ Ankathete =', '0,4', 'α ≈ 21,8°'] }
};
function trigMerkzettel() {
  const a = A && A.aufgabe, m = a && TRIG_MERK[a.thema];
  if (!m || $modal.classList.contains('offen')) return;
  if (!S.verlauf[m.merk]) {
    S.verlauf[m.merk] = true;
    protokoll(S, 'merkzettel', { art: a.thema, aktion: 'gezeigt', id: a.id, ...hb('merkzettel.' + a.thema) });
    sichern();
    const bild = dreieckSvg({ lage: 4, an: 6, geg: 3.5, winkel: 'α', farbig: m.fn, namen: { hyp: 'Hypotenuse', an: 'Ankathete', geg: 'Gegenkathete' } });
    return oeffneModal(`<div class="hinweis-text kos-merk"><div class="merk-titel">Merkzettel</div><h2 class="modal-titel">${m.fn === 'sin' ? 'Sinus' : 'Tangens'}</h2>
      <div class="kos-bild">${bild}</div>
      ${m.fn === 'sin' ? '<p>Die <span class="kos-blau">Hypotenuse</span> liegt gegenüber vom rechten Winkel.</p>' : '<p>Die <span class="kos-rot">Ankathete</span> berührt den Winkel α.</p>'}
      <p>Die <span class="kos-gruen">Gegenkathete</span> liegt gegenüber vom Winkel α.</p>
      ${m.fn === 'tan' ? '<p>tan braucht keine Hypotenuse.</p>' : ''}
      <p class="kos-regel"><b>${m.fn} α = ${bruchHtml(m.z, m.n)}</b></p>
      <button class="btn btn-haupt" data-act="trigVerstanden" data-art="${a.thema}">Verstanden</button></div>`);
  }
  if ((a.stufe || 1) >= 2 && !S.verlauf[m.tasten]) {
    S.verlauf[m.tasten] = true;
    protokoll(S, 'merkzettel', { art: a.thema + '_tasten', aktion: 'gezeigt', id: a.id, ...hb('merkzettel.' + a.thema + '_tasten') });
    sichern();
    oeffneModal(`<div class="hinweis-text kos-merk"><div class="merk-titel">Merkzettel</div><h2 class="modal-titel">So tippst du den Winkel</h2>
      <p>„${m.fn} α =“ ist nur der Name der Zahl. Hier noch kein ${m.fn} drücken.</p>
      <ol class="kos-tasten"><li><b>${m.bsp[0]}</b> → ${m.bsp[1]}</li><li><b>2nd ${m.fn} ${m.bsp[1]} =</b> → ${m.bsp[2]}</li></ol>
      <p>Runden, nicht abschneiden: Schau auf die nächste Ziffer.</p>
      <button class="btn btn-haupt" data-act="trigVerstanden" data-art="${a.thema}_tasten">Verstanden</button></div>`);
  }
}
function kosMerkzettel() {
  const a = A && A.aufgabe;
  if (!a || a.thema !== 'kosinus' || S.verlauf.kosMerk || $modal.classList.contains('offen')) return;
  S.verlauf.kosMerk = true;
  protokoll(S, 'merkzettel', { art: 'kosinus', aktion: 'gezeigt', id: a.id, ...hb('merkzettel.kosinus') });
  sichern();
  const bild = dreieckSvg({ lage: 4, an: 6, geg: 3.5, winkel: 'α', farbig: true, namen: { hyp: 'Hypotenuse', an: 'Ankathete', geg: 'Gegenkathete' } });
  oeffneModal(`<div class="hinweis-text kos-merk"><div class="merk-titel">Merkzettel</div><h2 class="modal-titel">Seiten im rechtwinkligen Dreieck</h2>
    <div class="kos-bild">${bild}</div>
    <p>Die <span class="kos-blau">Hypotenuse</span> liegt gegenüber vom rechten Winkel. Sie ist die längste Seite.</p>
    <p>Die <span class="kos-rot">Ankathete</span> berührt den Winkel α.</p>
    <p>Die Gegenkathete liegt gegenüber vom Winkel α.</p>
    <p class="kos-regel"><b>cos α = ${bruchHtml('Ankathete', 'Hypotenuse')}</b></p>
    <button class="btn btn-haupt" data-act="kosVerstanden">Verstanden</button></div>`);
}
// Auftrag 80: einmal vor der ersten Zeit-Aufgabe: Treppe und „mit 60, nicht mit 100“
function zeitMerkzettel() {
  const a = A && A.aufgabe;
  if (!a || a.thema !== 'zeit' || S.verlauf.zeitMerk || $modal.classList.contains('offen')) return;
  S.verlauf.zeitMerk = true;
  protokoll(S, 'merkzettel', { art: 'zeit', aktion: 'gezeigt', id: a.id, ...hb('merkzettel.zeit') });
  sichern();
  oeffneModal(`<div class="hinweis-text kos-merk"><div class="merk-titel">Merkzettel</div><h2 class="modal-titel">Zeit umrechnen</h2>
    <div class="kos-bild">${bildSvg({ form: 'treppe', art: 'zeit' })}</div>
    <p>Nach rechts heißt mal, nach links heißt durch.</p>
    <p class="kos-regel"><b>Bei der Zeit rechnest du mit 60, nicht mit 100.</b></p>
    <p>1 h = 60 min. 1 h 30 min sind 90 min, nicht 130 min.</p>
    <button class="btn btn-haupt" data-act="trigVerstanden" data-art="zeit">Verstanden</button></div>`);
}
const KOS_TASTEN_AN = true; // Okay des Vaters 19.11.
// Tastenfolge einmal vor der ersten Kosinus-Aufgabe ab Stufe 2 (Nachtrag 56b): „cos α =“ ist nur der Name der Zahl
function kosTasten() {
  const a = A && A.aufgabe;
  if (!a || a.thema !== 'kosinus' || (a.stufe || 1) < 2 || S.verlauf.kosTasten || $modal.classList.contains('offen')) return;
  S.verlauf.kosTasten = true;
  protokoll(S, 'merkzettel', { art: 'kosinus_tasten', aktion: 'gezeigt', id: a.id, ...hb('merkzettel.kosinus_tasten') });
  sichern();
  oeffneModal(`<div class="hinweis-text kos-merk"><div class="merk-titel">Merkzettel</div><h2 class="modal-titel">So tippst du den Winkel</h2>
    <p>„cos α =“ ist nur der Name der Zahl. Hier noch kein cos drücken.</p>
    <ol class="kos-tasten"><li><b>Ankathete ÷ Hypotenuse =</b> → 0,6875</li><li><b>2nd cos 0,6875 =</b> → α ≈ 46,6°</li></ol>
    <button class="btn btn-haupt" data-act="kosTastenVerstanden">Verstanden</button></div>`);
}
function fsLoesen() {
  if (!A || !A.fsPin) return;
  protokoll(S, 'formelsammlung', { aktion: 'entfernen', kasten: A.fsPin.kasten, zeile: A.fsPin.zeile, aufgabe: A.aufgabe.id, schritt: A.idx });
  A.fsPin = null; sichern(); zeigeAufgabe();
}
// Hinweisblatt bei Körpern nur im Notfall (nach 2 Fehlern), zählt wie bisher als Hilfe
function fsNotfall() {
  const id = (A.aufgabe.hinweise || []).find(h => HMAP[h]);
  if (!id) return;
  A.notfall = true;
  protokoll(S, 'formelsammlung', { aktion: 'notfall', kasten: A.aufgabe.thema, aufgabe: A.aufgabe.id, schritt: A.idx, ...hb('formelsammlung.notfall') });
  schliesseModal();
  hinweisOeffnen(id);
}
// Motivierende Suchaufgabe „Finde es“: Kasten finden, dann die Formel
const FS_FINDE = ['zylinder', 'kegel', 'pyramide', 'kugel', 'kreis'];
const FS_IM = { zylinder: 'beim Zylinder', kegel: 'beim Kegel', pyramide: 'bei der Pyramide', kugel: 'bei der Kugel', kreis: 'beim Kreis' };
const FS_ART = { Volumen: 'das Volumen', Durchmesser: 'den Durchmesser', Umfang: 'den Umfang', Flächeninhalt: 'den Flächeninhalt' };
function findeEsAufgabe() {
  if (!fsDa()) return null;
  const K = S.fs.kaesten, da = FS_FINDE.filter(x => K[x] && K[x].zeilen && K[x].zeilen.length);
  // Auftrag 47: ab der Freigabe von Prozent mit Formel auch der Kasten Prozentrechnung
  const pz = K.prozentrechnung && K.zinsrechnung && K.dichte && K.geschwindigkeit && (L.freigegeben(S, 'prozent_formel', L.tagKey()) || (testFokus() && testFokus().thema === 'formelsammlung'));
  if (pz && Math.random() < 1 / (da.length + 1)) return findeEsProzent(K);
  if (da.length < 3) return null;
  const k = wahl(da), zs = K[k].zeilen.filter(z => z.zeile), z = wahl(zs);
  if (!z) return null;
  const kOpt = L.mischen([k, ...L.mischen(da.filter(x => x !== k)).slice(0, 2)]);
  const ablenk = [];
  for (const r of L.mischen([...da.filter(x => x !== k).map(x => K[x].zeilen.find(q => q.zeile === z.zeile)).filter(Boolean), ...zs.filter(q => q !== z)])) {
    if (r.text !== z.text && !ablenk.some(q => q.text === r.text)) ablenk.push(r);
    if (ablenk.length === 2) break;
  }
  if (ablenk.length < 2) return null;
  const fOpt = L.mischen([z, ...ablenk]);
  return { id: `fs-finde-${k}-${K[k].zeilen.indexOf(z)}`, quelle: 'Formelsammlung', generator: 'finde-es', parameter: [k, z.zeile], bonus: false,
    thema: 'formelsammlung', typ: 'schritte', stufe: 1,
    frage: `Wo steht die Formel für ${FS_ART[z.zeile] || `die ${z.zeile}`} ${FS_IM[k]}? Schau in die Formelsammlung.`,
    schritte: [{ text: L.KOERPER_THEMEN.includes(k) ? 'Welcher Körper? (Welcher Kasten in der Formelsammlung?)' : 'Welcher Kasten in der Formelsammlung?', optionen: kOpt.map(x => K[x].titel), richtig: kOpt.indexOf(k) },
      { text: 'Welche Formel steht dort?', optionen: fOpt.map(r => r.text), fs_html: fOpt.map(r => r.html), richtig: fOpt.indexOf(z) }],
    hinweise: [], loesungsweg: [`Kasten ${K[k].titel}`, `Zeile ${z.zeile}: ${z.text}`],
    erklaerung: 'Die Formelsammlung darfst du immer benutzen. Auch in der Schule.' };
}
function findeEsProzent(K) {
  const z = K.prozentrechnung.zeilen[0], kOpt = L.mischen(['prozentrechnung', 'zinsrechnung', 'dichte']);
  const fOpt = L.mischen([z, K.dichte.zeilen[0], K.geschwindigkeit.zeilen[0]]);
  return { id: 'fs-finde-prozentrechnung-0', quelle: 'Formelsammlung', generator: 'finde-es', parameter: ['prozentrechnung', ''], bonus: false,
    thema: 'formelsammlung', typ: 'schritte', stufe: 1,
    frage: 'Wo steht die Formel für die Prozentrechnung? Schau in die Formelsammlung.',
    schritte: [{ text: 'Welcher Kasten in der Formelsammlung?', optionen: kOpt.map(x => K[x].titel), richtig: kOpt.indexOf('prozentrechnung') },
      { text: 'Welche Formel steht dort?', optionen: fOpt.map(r => r.text), fs_html: fOpt.map(r => r.html), richtig: fOpt.indexOf(z) }],
    hinweise: [], loesungsweg: ['Kasten Prozentrechnung', `Formel: ${z.text}`],
    erklaerung: 'Die Formelsammlung darfst du immer benutzen. Auch in der Schule.' };
}
function durchklickHinweis() {
  oeffneModal(`<div class="hinweis-text durchklick"><div class="dk-symbol" aria-hidden="true">⏸</div><h2 class="modal-titel">Kurz anhalten</h2>
    <p><b>Durchklicken bringt dir keine Zeit.</b></p><p>Diese oder eine ähnliche Aufgabe kommt wieder.</p>
    <p>Wenn du sie dann richtig machst, bekommst du <b>Bonuszeit</b>.</p>
    <button class="btn btn-haupt" data-act="modalZu">Verstanden, ich rechne</button></div>`);
}
// Fehler-Detektiv: die Zahl aus der fremden Rechnung abgetippt. Zählt nicht als Versuch.
function fremdeZahlMelden(t, eingabe) {
  const wer = L.fremderGenitiv(A.aufgabe);
  A.meldung = `${wer ? `Das ist ${wer} Ergebnis.` : 'Das ist das Ergebnis aus der Rechnung.'} Rechne selbst neu.`;
  protokoll(S, 'fremde_zahl', { id: A.aufgabe.id, teil: A.idx, eingabe, fehler: 'fremde_zahl', ms: Date.now() - t.seit });
  eingabeLeeren(t);
  t.seit = Date.now();
  sichern();
  zeigeAufgabe();
}

function legenHtml(t, aktiv, nr) {
  const plaetze = t.karten.map((k, p) => {
    const gew = aktiv ? t.wahl[p] : k.richtig;
    const knoepfe = k.optionen.map((o, j) => `<button class="karte-btn${gew === j ? ' gewaehlt' : ''}" data-act="karte" data-p="${p}" data-k="${j}" ${aktiv && A.phase === 'eingabe' ? '' : 'disabled'}>${mathe(o)}</button>`).join('');
    return `<div class="legen-platz"><span class="legen-label">${esc(k.label)}</span><div class="legen-karten">${knoepfe}</div></div>`;
  }).join('');
  const reihe = t.karten.map((k, p) => { const w = aktiv ? t.wahl[p] : k.richtig; return `<span class="legen-feld${w == null ? ' leer' : ''}">${w == null ? '?' : mathe(k.optionen[w])}</span>`; }).join('');
  const fertig = !aktiv ? erledigtWert(t, t.karten.map(k => k.optionen[k.richtig]).join(' ')) : '';
  return `<div class="teil-label">${nr}<span><b>${mathe(t.label)}</b></span></div>${aktiv ? `<div class="legen-rechnung">${reihe}</div><div class="legen-plaetze">${plaetze}</div>` : `<div class="feld-zeile">${fertig}</div>`}`;
}

function teileHtml() {
  const a = A.aufgabe;
  const haupt = A.teile.filter(t => !t.merk);
  const mehrteilig = haupt.length > 1;
  const block = (a.generator || '').startsWith('block');
  const versatz = A.teile.length - haupt.length;
  const html = A.teile.map((t, i) => {
    if (i > A.idx && !A.fertig) {
      if (a.bild && a.bild.linien && !t.merk) return `<div class="teil zukunft">${t.art === 'bruch' && t.nennerFest ? bruchGleichHtml(t, false) : `<div class="teil-label"><span class="teil-nr">${i + 1 - versatz}</span><span>${mathe(t.label)}</span></div>${t.art === 'zahl' ? '<div class="feld-zeile"><div class="feld leer">?</div></div>' : ''}`}</div>`;
      if (block && !t.merk) return `<div class="teil block-teil zukunft"><div class="teil-label"><span>${mathe(t.label)}</span></div><button class="feld leer tippbar" data-act="springe" data-i="${i}" aria-label="Zu diesem Feld springen">?</button></div>`;
      if (!t.merk) return '';
    }
    const aktiv = i === A.idx && !A.fertig;
    const nr = mehrteilig && !t.merk && a.typ !== 'auswahl' && !block ? `<span class="teil-nr">${i + 1 - versatz}</span>` : '';
    const bonus = t.bonus ? '<span class="bonus-label klein">Bonus</span>' : '';
    let inhalt = '';
    if (t.art === 'zahl') {
      const label = t.label ? `<div class="teil-label">${nr}${bonus}<span>${mathe(t.label)}</span></div>` : '';
      if (aktiv && t.zp) {
        inhalt = `${label}${zpEingabeHtml(t)}`;
      } else if (aktiv) {
        inhalt = `${label}${fsPinHtml()}<div class="feld-zeile"><div class="feld aktiv-feld${t.eingabe ? '' : ' leer'}" aria-live="polite">${esc(t.eingabe.replace('-', '−')) || '?'}</div>${t.einheit ? `<span class="einheit">${esc(t.einheit)}</span>` : ''}${t.quelle && t.quelle.erinnerung ? `<span class="feld-erinnerung">${mathe(t.quelle.erinnerung)}</span>` : ''}</div>`
          + (t.rundenTipp && A.phase === 'eingabe' && !t.versuche.length ? '<div class="lese-tipp runden-tipp">Die Zahl hat schon 1 Stelle nach dem Komma. Sie ist fertig gerundet. Schreib sie noch einmal ab.</div>' : '');
      } else {
        const ok = t.versuche.find(v => v.richtig);
        const zeigen = ok ? `${eingabeText(ok.eingabe)}${t.einheit ? ' ' + t.einheit : ''}` : formatWert(t.ziel.wert, t.einheit, t.ziel.stellen);
        inhalt = `${label}<div class="feld-zeile">${erledigtWert(t, zeigen)}${t.fsLob ? '<span class="fs-lob">Gut nachgeschlagen!</span>' : ''}${t.geldHinweis ? `<span class="geld-tipp">${esc(t.geldHinweis)}</span>` : ''}</div>`;
      }
    } else if (t.art === 'zp') {
      if (aktiv) inhalt = zpEingabeHtml(t);
      else {
        const ok = t.versuche.find(v => v.richtig);
        const zeigen = ok ? eingabeText(ok.eingabe) : PH.potenzText(t.antwort.mantisse, t.antwort.exponent, t.antwort.gueltige_ziffern || null);
        inhalt = `<div class="feld-zeile">${erledigtWert(t, zeigen + (t.einheit ? ' ' + t.einheit : ''))}</div>`;
      }
    } else if (t.art === 'formel') {
      inhalt = formelTeilHtml(t, aktiv);
    } else if (t.art === 'umformen') {
      inhalt = umformHtml(t, aktiv);
    } else if (t.art === 'saeule') {
      inhalt = `<div class="teil-label">${nr}<span>${aktiv ? `<b>${mathe(t.label)}</b>` : mathe(t.label)}</span></div>${aktiv
        ? `<p class="gedaempft klein">Tippe auf eine Linie im Diagramm oder nimm + und −. Dann „Prüfen“.</p><div class="feld-zeile"><span class="saeule-stand">Höhe: <b>${t.h}</b></span></div>`
        : `<div class="feld-zeile">${erledigtWert(t, String(t.status === 'loesung' ? t.ziel.wert : (t.versuche.find(v => v.richtig) || {}).eingabe ?? t.ziel.wert))}</div>`}`;
    } else if (t.art === 'linien') {
      inhalt = `<div class="teil-label">${nr}<span>${aktiv ? `<b>${mathe(t.label)}</b>` : mathe(t.label.split('.')[0] + '.')}</span></div>${aktiv
        ? '<p class="gedaempft klein">Tippe eine Linie an. Noch mal tippen nimmt sie zurück.</p>'
        : `<div class="feld-zeile">${erledigtWert(t, 'Linien eingezeichnet')}</div>`}`;
    } else if (t.art === 'bruch' && t.pf) {
      inhalt = `<div class="teil-label">${nr}<span>${aktiv ? `<b>${mathe(t.label)}</b>` : mathe(t.label)}</span></div>${pfFormelHtml(t, aktiv)}${aktiv ? '<p class="gedaempft klein mitte">Tippe ein Feld an: unten links p, oben rechts G.</p>' : ''}`;
    } else if (t.art === 'bruch' && t.nennerFest) {
      inhalt = `<div class="teil-label">${nr}<span>Gleich viel gefärbt:</span></div>${bruchGleichHtml(t, aktiv)}${aktiv ? `<p class="gedaempft klein mitte">Wie viele ${esc(gefaerbtWort(a))} sind gefärbt? Tippe die Zahl oben ein.</p>` : ''}`;
    } else if (t.art === 'bruch') {
      if (aktiv) {
        inhalt = `<div class="bruch-eingabe">
          <button class="feld bruch-feld${A.feld === 'z' ? ' aktiv-feld' : ''}" data-act="feld" data-feld="z">${esc(t.z) || '?'}</button>
          <div class="bruch-strich"></div>
          <button class="feld bruch-feld${A.feld === 'n' ? ' aktiv-feld' : ''}" data-act="feld" data-feld="n">${esc(t.n) || '?'}</button>
        </div><p class="gedaempft klein mitte">Oben: gefärbte Teile. Unten: alle Teile. Tippe ein Feld an.</p>`;
      } else {
        inhalt = `<div class="feld-zeile">${erledigtWert(t, bruchHtml(t.antwort.zaehler, t.antwort.nenner), true)}</div>`;
      }
    } else if (t.art === 'weg') {
      inhalt = wegHtml(t, aktiv);
    } else if (t.art === 'wahl' && t.quelle && t.quelle.weg) {
      // Lösungsweg Zeile für Zeile (trig-weg): fertige Zeilen stehen wie im Heft untereinander
      const q = t.quelle;
      if (!aktiv) inhalt = `<div class="weg-zeile${t.status === 'loesung' ? ' weg-loesung' : ''}"><span class="weg-nr">${q.zeile}</span><span class="weg-text">${mathe(t.optionen[t.richtig])}</span></div>`;
      else {
        const knoepfe = t.optionen.map((o, k) => {
          const aus = A.phase !== 'eingabe' || t.versuche.some(v => v.eingabe === String(k) || v.eingabe === o);
          return `<button class="wahl-btn weg-wahl" data-act="wahl" data-k="${k}" ${aus ? 'disabled' : ''}>${mathe(o)}</button>`;
        }).join('');
        // Auftrag 75: Lesezeit auch hier (Hinweis und Sperre wie bei den anderen Auswahl-Schritten)
        const rest = A.phase === 'eingabe' && t.lesenBis ? t.lesenBis - Date.now() : 0;
        const leseTipp = t.leseSchnell && A.phase === 'eingabe' ? `<div class="lese-tipp">${esc(L.trigLeseTipp(t.label))}</div>` : '';
        inhalt = `<div class="weg-zeile weg-offen"><span class="weg-nr">${q.zeile}</span><span class="weg-text">…</span></div><div class="teil-label weg-frage"><span><b>${esc(q.anzeige || t.label)}</b></span></div>${leseTipp}<div class="wahl-reihe wahl-spalte${rest > 0 ? ' lesen' : ''}"${rest > 0 ? ` style="--lese-ms:${Math.round(rest)}ms"` : ''}>${knoepfe}</div>`;
      }
    } else if (t.art === 'wahl' && t.detektiv) {
      const dAus = (k) => (A.phase === 'eingabe' && !t.versuche.some(v => v.eingabe === k) ? '' : 'disabled');
      if (aktiv) inhalt = `<div class="detektiv-knoepfe"><button class="detektiv-btn ja" data-act="wahl" data-k="0" ${dAus('0')}><span class="dk-zeichen" aria-hidden="true">✓</span>Stimmt</button><button class="detektiv-btn nein" data-act="wahl" data-k="1" ${dAus('1')}><span class="dk-zeichen" aria-hidden="true">✗</span>Stimmt nicht</button></div>`;
      else inhalt = `<div class="feld-zeile">${erledigtWert(t, t.optionen[t.richtig])}</div>`;
    } else if (t.art === 'wahl') {
      const knoepfe = t.optionen.map((o, k) => {
        let kl = 'wahl-btn';
        // Wörter als Antwort: kleiner und mit Silbentrennung, damit lange Wörter („Federkraftmesser“) in den Knopf passen
        if (!t.formel && /[A-Za-zÄÖÜäöüß]{4}/.test(o)) kl += Math.max(...String(o).split(/\s+/).map(w => w.length)) >= 11 ? ' wahl-text lang' : ' wahl-text';
        if (!aktiv) { if (k === t.richtig) kl += ' wahl-richtig'; else if (t.gewaehlt === k) kl += ' wahl-falsch'; }
        const aus = !(aktiv && A.phase === 'eingabe') || (t.zweiVersuche && t.versuche.some(v => v.eingabe === String(k)));
        return `<button class="${kl}${t.formel ? ' formel-wahl' : ''}${t.fsHtml ? ' fs-wahl' : ''}" data-act="wahl" data-k="${k}" ${aus ? 'disabled' : ''}>${t.fsHtml ? fsHtml(t.fsHtml[k]) : t.formel ? formelText(o) : mathe(o)}</button>`;
      }).join('');
      const rest = aktiv && A.phase === 'eingabe' && t.lesenBis ? t.lesenBis - Date.now() : 0;
      const frageMarkiert = a.frage && L.signalMarkieren(mathe(a.frage));
      const leseTipp = aktiv && t.leseSchnell && A.phase === 'eingabe'
        ? L.istTrig(a) ? `<div class="lese-tipp">${esc(L.trigLeseTipp(t.label))}</div>`
        : `<div class="lese-tipp">${esc(LESE_TIPP)}${frageMarkiert && frageMarkiert.includes('<mark') ? `<div class="lese-frage">${frageMarkiert}</div>` : ' Die wichtigen Wörter sind oben markiert.'}</div>` : '';
      inhalt = `<div class="teil-label">${nr}<span><b>${mathe(t.anzeige || t.label)}</b></span></div>${leseTipp}${aktiv ? fsPinHtml() : ''}<div class="wahl-reihe${t.spalte || t.seitenSchritt || /wahl-text lang/.test(knoepfe) || L.KOERPER_THEMEN.includes(a.thema) || a.thema === 'formelsammlung' ? ' wahl-spalte' : ''}${rest > 0 ? ' lesen' : ''}"${rest > 0 ? ` style="--lese-ms:${Math.round(rest)}ms"` : ''}>${knoepfe}</div>`;
    } else if (t.art === 'zuordnung') {
      inhalt = zuordnungHtml(aktiv);
    } else if (t.art === 'legen') {
      inhalt = legenHtml(t, aktiv, nr);
    }
    let zusatz = '';
    if (aktiv && A.phase === 'tipp') zusatz = `<div class="tipp"><b>Noch nicht.</b> ${esc(t.tipp)}${t.tafel ? stellentafelHtml(t.tafel) : ''}</div>`;
    if (aktiv && t.hilfe && A.phase !== 'tipp') zusatz += hilfeBox(t);
    if (i === A.idx && A.phase === 'aufgeloest') zusatz = `<div class="aufloesung">So ist es richtig: <b>${loesungText(t)}</b>${t.loesungTipp ? `<br>${mathe(t.loesungTipp)}` : ''}${t.fsZeile ? fsLoesungHtml(t.fsZeile) : ''}${t.tafel ? stellentafelHtml(t.tafel, true) : ''}</div>`;
    if (t.merk && i > A.idx && !A.fertig) {
      inhalt = `<div class="teil-label"><span>${mathe(t.label)}</span></div><div class="feld-zeile"><button class="feld leer tippbar" data-act="springe" data-i="${i}" aria-label="Zu diesem Feld springen">?</button>${t.einheit ? `<span class="einheit">${esc(t.einheit)}</span>` : ''}</div>`;
    }
    const kl = `teil${aktiv ? ' aktiv' : ''}${t.merk ? ' merk' : ''}${block && !t.merk ? ' block-teil' : ''}${t.quelle && t.quelle.weg ? ' weg-teil' : ''}`;
    return { merk: !!t.merk, html: `<div class="${kl}">${inhalt}${zusatz}</div>` };
  });
  const merk = html.filter(h => h && h.merk).map(h => h.html).join('');
  const rest = html.filter(h => h && (typeof h === 'string' || !h.merk)).map(h => typeof h === 'string' ? h : h.html).join('');
  return (merk ? `<div class="merkzettel"><div class="merk-titel">Merkzettel</div><p class="merk-text">Schreib dir die Zahlen auf, die du brauchst.</p>${merk}</div>` : '') + rest;
}

// Eingabe „3.8e3“ (Zahl · 10ⁿ) als Text „3,8 · 10³“
function eingabeText(e) {
  const m = /^(-?[\d.]+)e(-?\d+)$/.exec(String(e));
  if (m) return `${m[1].replace('-', '−').replace('.', ',')} · 10${PH.hoch(Number(m[2]))}`;
  return String(e).replace('-', '−').replace('.', ',');
}
function zpEingabeHtml(t) {
  const f = A.feld === 'e' ? 'e' : 'z';
  return `<div class="zp-eingabe">
    <button class="feld zp-zahl${f === 'z' ? ' aktiv-feld' : ''}${t.eingabe ? '' : ' leer'}" data-act="feld" data-feld="z">${esc(t.eingabe.replace('-', '−')) || '?'}</button>
    <span class="zp-mal">· 10</span>
    <button class="feld zp-hoch${f === 'e' ? ' aktiv-feld' : ''}${t.e ? '' : ' leer'}" data-act="feld" data-feld="e">${esc(t.e.replace('-', '−')) || '?'}</button>
    ${t.einheit ? `<span class="einheit">${esc(t.einheit)}</span>` : ''}
  </div><p class="gedaempft klein">Tippe auf ein Feld: links die Zahl, oben die Hochzahl.</p>`;
}
// Formel legen (Kärtchen) oder frei tippen
function formelTeilHtml(t, aktiv) {
  const w = t.antwort;
  if (!aktiv) {
    const ok = t.versuche.find(v => v.richtig);
    return `<div class="feld-zeile">${erledigtWert(t, formelText(ok ? ok.eingabe : `${w.ziel} = ${w.formel}`), true)}</div>`;
  }
  const text = formelEingabe(t);
  const anzeige = text.trim() ? (PH.gleichungHtml(text, [...w.variablen, w.ziel], esc, groesseHtml) || esc(text)) : '';
  if (t.fmodus === 'karten') {
    const karten = t.karten.map((k, i) => `<button class="formel-karte${t.gelegt.includes(i) ? ' weg' : ''}" data-act="fKarte" data-i="${i}" ${t.gelegt.includes(i) || A.phase !== 'eingabe' ? 'disabled' : ''}>${groesseHtml(k)}</button>`).join('');
    return `<div class="formel-feld${anzeige ? '' : ' leer'}">${anzeige || 'Lege die Kärtchen der Reihe nach.'}</div>
      <div class="formel-karten">${karten}</div>`;
  }
  return `<div class="formel-feld">${groesseHtml(w.ziel)} = ${anzeige}<span class="formel-cursor">|</span></div>`;
}
// Text der Formel-Eingabe: Kärtchen „V = m : ρ“, frei nur die rechte Seite
function formelEingabe(t) {
  if (t.fmodus === 'karten') return t.gelegt.map(i => t.karten[i]).join(' ');
  return t.tokens.join(' ');
}

function loesungText(t) {
  if (t.art === 'zp') return esc(PH.potenzText(t.antwort.mantisse, t.antwort.exponent, t.antwort.gueltige_ziffern || null) + (t.einheit ? ' ' + t.einheit : ''));
  if (t.art === 'formel') return formelText(`${t.antwort.ziel} = ${t.antwort.formel}`);
  if (t.art === 'zahl' && t.ziel.gueltige) return esc(PH.potenzText(PH.zerlege(t.ziel.wert).m, PH.zerlege(t.ziel.wert).e, t.ziel.gueltige) + (t.einheit ? ' ' + t.einheit : '')) + ` <span class="klein">(≈ ${esc(formatWert(PH.aufZiffern(t.ziel.wert, t.ziel.gueltige), t.einheit))})</span>`;
  if (t.art === 'zahl') return esc(formatWert(t.ziel.wert, t.einheit, t.ziel.stellen));
  if (t.art === 'bruch' && t.pf) return `${bruchHtml('W', t.antwort.nenner)} = ${bruchHtml(t.antwort.zaehler, '100')}`;
  if (t.art === 'bruch') return bruchHtml(t.antwort.zaehler, t.antwort.nenner);
  if (t.art === 'linien') return 'Die Linien siehst du jetzt im Bild.';
  if (t.art === 'saeule') return `${esc(String(t.ziel.wert))}. Die Säule siehst du jetzt im Bild.`;
  if (t.art === 'wahl') return t.formel ? formelText(t.optionen[t.richtig]) : mathe(t.optionen[t.richtig]);
  if (t.art === 'legen') return mathe(t.karten.map(k => k.optionen[k.richtig]).join(' '));
  if (t.art === 'weg') return mathe(t.wegText || '');
  return 'siehe unten';
}

function erledigtWert(t, wertHtml, roh = false) {
  const w = roh ? wertHtml : esc(wertHtml);
  if (t.status === 'erst' || t.status === 'zweit') return `<span class="erledigt richtig">${w} <span class="haken">✓</span></span>`;
  if (t.status === 'uebersprungen') return `<span class="erledigt gedaempft">übersprungen</span>`;
  return `<span class="erledigt loesung">${w}</span>`;
}

function fussHtml() {
  if (A.fertig) {
    if (uzGesperrt()) {
      return `<div class="fuss-knoepfe"><p class="uz-fuss">Für heute hast du dein Pensum erreicht.</p><button class="btn btn-haupt btn-gross" data-act="uebungszeit">Für heute fertig</button></div>`;
    }
    return `<div class="fuss-knoepfe">
      ${A.sz && A.sz.voll && BZ().an && BS.restSek(bzKonto(), BZ()) > 0 ? '<button class="btn btn-bz btn-gross" data-act="zweckBild">Weiter für Bildschirmzeit üben</button>' : '<button class="btn btn-haupt btn-gross" data-act="naechste">Nächste Aufgabe</button>'}
      ${A.bild ? (BS.kannAbschicken(bzKonto(), BZ()) ? `<button class="btn btn-bz-rand" data-act="bzSeite">${BS.minText(bzKonto().stand)} abschicken</button>` : '')
        : bed('spielzeit_zeigen') ? `<button class="btn btn-amber-rand" data-act="zumSpiel">Zum Spiel · ${L.formatZeit(S.guthaben)}</button>` : ''}

    </div>`;
  }
  const t = aktuellerTeil();
  if (liestNoch()) return `<button class="btn btn-haupt btn-gross" data-act="naechsterSatz">Nächster Satz</button>`;
  if (A.phase === 'tipp') return `<button class="btn btn-haupt btn-gross" data-act="verstanden">Verstanden</button>`;
  if (A.phase === 'aufgeloest') return `<button class="btn btn-haupt btn-gross" data-act="weiter">Weiter</button>`;
  if (t.art === 'linien') return `<button class="btn btn-haupt btn-gross" data-act="linienPruefen" ${t.linien.length ? '' : 'disabled'}>Linien prüfen</button>`;
  if (t.art === 'saeule') {
    const oben = (A.aufgabe.bild || {}).oben || 10;
    return `<div class="saeule-knoepfe"><button class="btn saeule-pm" data-act="saeuleMinus" ${t.h <= 0 ? 'disabled' : ''} aria-label="Säule eins niedriger">−</button><span class="saeule-wert" aria-live="polite">${t.h}</span><button class="btn saeule-pm" data-act="saeulePlus" ${t.h >= oben ? 'disabled' : ''} aria-label="Säule eins höher">+</button></div>
    <button class="btn btn-haupt btn-gross" data-act="saeulePruefen" ${t.h > 0 ? '' : 'disabled'}>Prüfen</button>`;
  }
  if (t.art === 'wahl' && t.detektiv) return '';
  if (A.rechnerOffen && A.rechner && t.art !== 'zuordnung') return rechnerPanelHtml(t);
  const aufklappen = '';   // Rechner: Knopf in der Werkzeug-Leiste
  if (t.art === 'zahl' || t.art === 'bruch' || t.art === 'zp') {
    // Physik: Ergebnis auch als Zahl · 10ⁿ (Umschalter); Typ zehnerpotenz: Umschalter Zahl / Hochzahl
    const zpSchalter = t.art === 'zp' || t.zp;
    const zpKnopf = t.art === 'zahl' && !t.merk && physik(A.aufgabe);
    const komma = (k) => k === ',' && zpSchalter && A.feld === 'e';
    return `${aufklappen}${t.bonus ? '<button class="btn-text klein ueberspringen" data-act="teilUeberspringen">Bonus überspringen</button>' : ''}
    ${zpSchalter ? `<div class="zp-schalter"><button class="${A.feld !== 'e' ? 'an' : ''}" data-act="feld" data-feld="z">Zahl</button><button class="${A.feld === 'e' ? 'an' : ''}" data-act="feld" data-feld="e">Hochzahl</button></div>` : ''}
    <div class="tastatur">
      ${['7', '8', '9', '⌫', '4', '5', '6', '−', '1', '2', '3', ','].map(k => `<button class="taste${k === '⌫' || k === '−' || k === ',' ? ' taste-sonder' : ''}${k === '−' ? ' taste-vz' : ''}" data-act="taste" data-k="${k}" ${(t.art === 'bruch' && (k === '−' || k === ',')) || komma(k) ? 'disabled' : ''} aria-label="${k === '⌫' ? 'Löschen' : k === '−' ? 'Vorzeichen umschalten' : k}">${k === '−' ? '+/−' : k}</button>`).join('')}
      ${zpKnopf ? `<button class="taste" data-act="taste" data-k="0">0</button><button class="taste taste-sonder taste-zp${t.zp ? ' an' : ''}" data-act="zpUmschalten" aria-label="Zahl mal Zehnerpotenz">· 10ⁿ</button>` : '<button class="taste taste-null" data-act="taste" data-k="0">0</button>'}
      <button class="taste taste-ok" data-act="antwort">Antwort geben</button>
    </div>`;
  }
  if (t.art === 'umformen') return ufFuss();
  if (t.art === 'formel' && t.fmodus === 'karten') {
    return `<div class="knopf-reihe"><button class="btn" data-act="fZurueck" ${t.gelegt.length ? '' : 'disabled'}>↶ Zurück</button><button class="btn btn-haupt" data-act="antwort" ${t.gelegt.length ? '' : 'disabled'}>Prüfen</button></div>`;
  }
  if (t.art === 'formel') {
    // Buchstaben-Tastatur: Größen der Aufgabe, Ziffern, Rechenzeichen, Klammern, Hoch 2
    const w = t.antwort;
    const mitPi = /π/.test(A.aufgabe.rechnung || '') || (w.konstanten || []).includes('π');
    const groessen = w.variablen.map(v => `<button class="taste taste-var" data-act="fTaste" data-k="${esc(v)}">${groesseHtml(v)}</button>`).join('');
    const z = (k, kl = '') => `<button class="taste${kl}" data-act="fTaste" data-k="${k}">${k}</button>`;
    return `<div class="tastatur formel-tastatur">
      ${groessen}${mitPi ? z('π', ' taste-var') : ''}${z('(', ' taste-sonder')}${z(')', ' taste-sonder')}
      ${z('7')}${z('8')}${z('9')}<button class="taste taste-sonder" data-act="fTaste" data-k="⌫" aria-label="Löschen">⌫</button>
      ${z('4')}${z('5')}${z('6')}${z('·', ' taste-sonder')}
      ${z('1')}${z('2')}${z('3')}${z(':', ' taste-sonder')}
      ${z('0')}${z('+', ' taste-sonder')}${z('−', ' taste-sonder')}<button class="taste taste-sonder" data-act="fTaste" data-k="²">x²</button>
      <button class="taste taste-ok voll" data-act="antwort">Antwort geben</button>
    </div>`;
  }
  if (t.art === 'zuordnung') return `<button class="btn btn-haupt btn-gross" data-act="antwort">Antwort geben</button>`;
  if (t.art === 'weg') return `<button class="btn btn-haupt btn-gross" data-act="wegPruefen" ${t.wz.length ? '' : 'disabled'}>Zeile prüfen</button>`;
  if (t.art === 'legen') return `<button class="btn btn-haupt btn-gross" data-act="kartenPruefen" ${t.wahl.some(w => w == null) ? 'disabled' : ''}>Rechnung prüfen</button>`;
  return aufklappen;
}

const MUEHE_NAMEN = { kurz: 'Kurze Aufgabe', normal: 'Aufgabe', lang: 'Lange Aufgabe', schwer: 'Schwere Aufgabe' };
const EXTRA_TEXT = { 0.5: '½', 0.75: '¾', 1: 'voll' };
const faktorText = (x) => ({ 0.25: '¼', 0.5: '½', 0.75: '¾', 1.25: '1¼', 1.5: '1½' })[x] || String(x).replace('.', ',');
function ergebnisHtml() {
  const a = A.aufgabe;
  const sek = A.sekunden;
  let kopf;
  const nm = S.einstellungen.name ? `, ${esc(S.einstellungen.name)}` : '';
  if (A.ergebnis === 'erst') kopf = `<div class="erfolg-titel">${A.serienPos % 3 === 0 ? `Stark${nm}!` : `Richtig${nm}!`}</div>`;
  else if (A.ergebnis === 'zweit') kopf = `<div class="erfolg-titel">Geschafft – im 2. Versuch!</div>`;
  else if (A.ergebnis === 'teil') kopf = `<div class="erfolg-titel teil">Mit Tipp geschafft!</div><p>${A.rundenAmEnde ? 'Nur beim Runden kam die Lösung. Alles andere hast du selbst gerechnet.' : 'Ein Schritt kam mit Lösung. Den Rest hast du selbst gerechnet.'} Dafür gibt es ${Math.round((A.anteil || 0) * 100)} % der Zeit.</p>`;
  else kopf = `<div class="erfolg-titel neutral">Jetzt weißt du, wie es geht.</div><p>Die Aufgabe kommt später noch einmal.</p>`;
  if (A.bonusZeit && zeitZeigen()) kopf += `<div class="bonus-zeit">✦ <b>Bonuszeit:</b> Diesmal hast du es geschafft! <span>×${faktorText(A.bonusZeit)}</span></div>`;
  // Chips unter der verdienten Zeit: Mühe-Faktor (wenn nicht ×1) und Extra-Zeit
  const chips = `${A.muehe && A.muehe !== 1 && A.ergebnis !== 'loesung' ? ` · <span class="muehe-chip">${MUEHE_NAMEN[A.muehGruppe] || 'Aufgabe'} ×${faktorText(A.muehe)}</span>` : ''}${A.extra != null ? ` · <span class="extra-chip">Extra-Zeit (zählt ${EXTRA_TEXT[A.extra] || faktorText(A.extra)})</span>` : ''}`;
  // Verdiente Zeit im Stil des Auswahl-Bildschirms
  let zeit = '';
  const b = A.bild;
  if (b) {
    zeit += bzFeier();
    if (b.plus > 0) zeit += `<div class="mini-gewinn wk-bild"><span class="mini-icons">${bildIcons(0.62)}</span><div><b>+${BS.minText(b.plus)}</b><small>Bildschirmzeit${chips}</small></div></div>`;
    zeit += `<div class="konto-zeile"><span>Gesammelt</span><b>${BS.minText(b.stand)}</b></div>`;
    if (b.stand > 0 && b.stand < BS.abSek(BZ())) zeit += `<p class="bz-ab gedaempft">${abText({ stand: b.stand })}</p>`;
    zeit += b.voll ? `<p class="wechsel-hinweis">Die Bildschirmzeit ist für heute voll. Ab jetzt kommt alle Zeit zur Spielzeit im Schrein.</p>`
      : `<div class="konto-zeile"><span>Heute noch möglich</span><b>${BS.minText(b.rest)}</b></div>`;
  }
  if (A.sz && sek > 0 && bed('spielzeit_zeigen')) {
    zeit += `<div class="mini-gewinn wk-schrein"><span class="mini-icons">${schreinMini()}</span><div><b>+${L.formatMinuten(sek)}</b><small>Spielzeit im Schrein${A.kopf ? ` · mit Kopf-Bonus ×${String(R().kopf).replace('.', ',')}` : ''}${A.bild ? '' : chips}</small></div></div>
      <div class="konto-zeile"><span>Jetzt hast du</span><b>${L.formatZeit(S.guthaben)} Min.</b></div>`;
  }
  if (A.sz && A.sz.voll && A.ergebnis !== 'loesung' && bed('spielzeit_zeigen')) {
    const bzRest = BZ().an ? BS.restSek(bzKonto(), BZ()) : 0;
    zeit += `<p class="voll-hinweis"><b>Die Spielzeit im Schrein ist für heute voll.</b><br>${bzRest > 0 ? `Du kannst noch ${BS.minText(bzRest)} Bildschirmzeit verdienen.` : 'Runensplitter gibt es weiter.'}</p>`;
  }
  if (A.wp > 0) zeit = `<div class="wp-gewinn"><span class="sz-punkte">◆ +${A.wp} WP</span><small>Wissenspunkte · jetzt ${SZ.wissenVon(S.wissen).stand}</small></div>` + zeit;
  if ((A.neueEtappe || []).length) zeit = A.neueEtappe.map(n => n.zurueck ? `<div class="etappe-feier ruhig"><div><b>Wir festigen erst noch Etappe ${n.nr}.</b><small>${esc(n.name)}</small></div></div>` : `<div class="etappe-feier"><div class="ef-stern" aria-hidden="true">✦</div><div><b>Neue Etappe freigeschaltet!</b><small>${esc(n.name)} · Etappe ${n.nr} von ${n.anzahl}: ${mathe(n.etappeName)}</small></div></div>`).join('') + zeit;
  if (A.kopf) zeit = `<div class="kopf-bonus">${kopfSymbol(44)}<div><b>Im Kopf gerechnet!</b><small>Ohne Taschenrechner. Das ist stark.</small></div></div>` + zeit;
  let strafe = '';

  if (A.rechnerHalb && A.ergebnis !== 'loesung' && R().rechner < 1) strafe += `<p class="gedaempft">Mit Taschenrechner gibt es ${L.anteilText(R().rechner)}.</p>`;
  if (A.hilfeGenutzt && A.ergebnis !== 'loesung' && hilfeAnteil() < 1) strafe += `<p class="gedaempft">Mit „Hilf mir“ gibt es ${L.anteilText(hilfeAnteil())}.</p>`;
  if (A.langHalb && A.ergebnis !== 'loesung') strafe += `<p class="gedaempft">Mit „Mehr Hilfe“ gibt es die Hälfte.</p>`;
  if (A.strafe === 'halb' && A.ergebnis !== 'loesung') strafe = '<p class="gedaempft">Du warst kurz außerhalb der App. Darum gibt es diesmal nur die Hälfte.</p>';
  if (A.strafe === 'null' && A.ergebnis !== 'loesung') strafe = '<p class="gedaempft">Du warst außerhalb der App. Bei Aufgaben ohne Taschenrechner gibt es dafür heute keine Spielzeit.</p>';
  if (A.splitter && A.splitter.length) {
    const n = A.splitter.reduce((x, e) => x + e.n, 0);
    const besondere = A.splitter.filter(e => !['aufgabe', 'erst'].includes(e.grund));
    strafe += `<div class="splitter-gewinn">${splitterSymbol(22)} +${n} Runensplitter${besondere.length ? `<span>${besondere.map(e => esc(e.text)).join(' · ')}</span>` : ''}</div>`;
  }
  const weg = `<div class="loesungsweg"><div class="lw-titel">So geht's</div>${(a.loesungsweg || []).map(z => `<div class="lw-zeile">${mathe(z)}</div>`).join('')}<p class="lw-erkl">${mathe(a.erklaerung || '')}</p></div>`;
  const offen = A.ergebnis === 'loesung';
  if (b) strafe = strafe.replace(/Spielzeit/g, 'Bildschirmzeit');
  // Fehler-Detektiv: Rechnung stimmt → kurzer Satz dazu
  if (a.typ === 'detektiv' && a.stimmt && a.bestaetigung && !offen) kopf += `<p class="detektiv-ok">${mathe(a.bestaetigung)}</p>`;
  return `<section class="ergebnis-karte${b ? ' bz-ergebnis' : ''}">${kopf}${zeit}${strafe}
    ${offen ? weg : `<details class="weg-details"><summary>Lösungsweg ansehen</summary>${weg}</details>`}
  </section>`;
}

// ---------- „Hilf mir“ ----------
// Zeigt den nächsten Schritt aus dem Lösungsweg, das Ergebnis bleibt verdeckt („?“).
// Bringt dann einen Teil der Spielzeit (wie der freiwillige Taschenrechner, in der Eltern-App einstellbar).

const hilfeAnteil = () => R().hilfe ?? 0.5;
const normal = (x) => String(x || '').replace(/\s+/g, '').replace(/[=≈→?]+$/, '');

function hilfeDaten(t) {
  const a = A.aufgabe;
  if (!t || t.merk || t.art === 'wahl' || t.art === 'legen' || t.art === 'zuordnung') return null;
  if (umformWeg(a)) return { zeilen: [], tipp: true, mehr: false };
  const haupt = A.teile.filter(x => !x.merk);
  const nr = haupt.indexOf(t);
  const anz = L.hilfeAnzeige(a.loesungsweg || [], haupt.length, nr, Math.max(1, (t.hilfe || 0) + 1));
  if (!anz.zeilen.length) return null;
  // Zeigt die Hilfe nur die Rechnung, die schon dasteht? Dann hilft sie nicht.
  const rechnung = t.rechnung || (haupt.length === 1 ? a.rechnung : null);
  if (anz.zeilen.length === 1 && rechnung && normal(anz.zeilen[0]) === normal(rechnung)) return null;
  return anz;
}

// Lösungsweg mit Umform-Zeilen („Gleichung   | Umformung“): „Hilf mir“ zeigt die Zeilen nicht, sondern nur einen Tipp
const umformWeg = (a) => (a.loesungsweg || []).some(z => String(z).includes('|'));
const UMFORM_TIPP = 'Schreib eine Gleichung mit x auf. Dann mach rückgängig, was mit x passiert. Geh dabei in umgekehrter Reihenfolge vor.';
function hilfeKnopf() {
  if (!A || A.fertig || A.phase !== 'eingabe') return '';
  const t = aktuellerTeil();
  if (!t) return '';
  if (t.art === 'umformen') return ufHilfeKnopf();
  if (t.hilfe && umformWeg(A.aufgabe)) return '';
  if (t.hilfe) {
    // weiterer Schritt nur, wenn es noch einen gibt
    const haupt = A.teile.filter(x => !x.merk);
    if (!L.hilfeAnzeige(A.aufgabe.loesungsweg || [], haupt.length, haupt.indexOf(t), t.hilfe).mehr) return '';
  } else if (!hilfeDaten(t)) return '';
  const rest = hilfeRest(t);
  if (rest > 0) return `<button class="btn btn-klein btn-hilfe gesperrt" data-act="hilfeGesperrt" aria-disabled="true">${hilfeGesperrtInhalt(rest)}</button>`;
  const kosten = A.hilfeGenutzt || hilfeAnteil() >= 1 || !zeitZeigen() ? '' : hilfeAnteil() > 0 ? ' · ½ Zeit' : ' · keine Zeit';
  return `<button class="btn btn-klein btn-hilfe" data-act="hilfe">${t.hilfe ? 'Noch ein Schritt' : 'Hilf mir'}${kosten}</button>`;
}

// „Hilf mir“ mit Timer (Auftrag 18): am Anfang jedes Schritts gesperrt, nach einem falschen Versuch sofort frei
function hilfeRest(t) {
  const ab = R().hilfeAb || 0;
  if (!ab || !t || !t.hilfeStart || t.hilfe || t.versuche.some(v => !v.richtig)) return 0;
  return Math.max(0, Math.ceil((ab * 1000 - (Date.now() - t.hilfeStart)) / 1000));
}
const hilfeGesperrtInhalt = (rest) => `<span class="hm-ring" style="--p:${(rest / (R().hilfeAb || 1)).toFixed(2)}" aria-hidden="true"></span>Hilf mir in ${rest} s`;
let hilfeTimer = null;
function hilfeTicken() {
  if (hilfeTimer) { clearInterval(hilfeTimer); hilfeTimer = null; }
  if (!document.querySelector('.btn-hilfe.gesperrt')) return;
  hilfeTimer = setInterval(() => {
    const b = document.querySelector('.btn-hilfe.gesperrt');
    const rest = A && ansicht === 'aufgabe' ? hilfeRest(aktuellerTeil()) : 0;
    if (!b || rest <= 0) {
      clearInterval(hilfeTimer); hilfeTimer = null;
      if (b) { const neu = hilfeKnopf(); if (neu) b.outerHTML = neu; else b.remove(); }
      return;
    }
    b.innerHTML = hilfeGesperrtInhalt(rest);
  }, 1000);
}
function hilfeGesperrtGetippt() {
  const t = aktuellerTeil();
  if (!t) return;
  protokoll(S, 'hilf_mir_gesperrt', { id: A.aufgabe.id, teil: A.idx, rest: hilfeRest(t) });
  sichern();
  aufblinken();
}

function hilfeBox(t) {
  if (umformWeg(A.aufgabe)) return `<div class="hilfe-box"><div class="hilfe-titel">So fängst du an</div><p class="hilfe-text">${UMFORM_TIPP}</p></div>`;
  const haupt = A.teile.filter(x => !x.merk);
  const anz = L.hilfeAnzeige(A.aufgabe.loesungsweg || [], haupt.length, haupt.indexOf(t), t.hilfe);
  if (!anz.zeilen.length) return '';
  return `<div class="hilfe-box"><div class="hilfe-titel">So fängst du an</div>${anz.zeilen.map(z => `<div class="hilfe-zeile">${mathe(z)}</div>`).join('')}<p class="hilfe-text">Rechne das <b>?</b> aus.</p></div>`;
}

// Auftrag 45: feste Hinweis-IDs und Fehler-Bezug für Hilfe-Ereignisse (nur Protokoll, kein anderes Verhalten)
const ZEILE_ID = (z) => String(z || '').toLowerCase().replace(/ä/g, 'ae').replace(/ö/g, 'oe').replace(/ü/g, 'ue').replace(/ß/g, 'ss').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
function hb(hinweisId) {
  const f = A && !A.fertig ? A.letzterFehler : (A && A.letzterFehler) || null;
  return { hinweis_id: hinweisId, nach_fehler: f ? f.typ : null, ...(f ? { nach_fehler_teil: f.teil } : {}) };
}
function hilfeZeigen() {
  const t = aktuellerTeil();
  if (!t || A.phase !== 'eingabe' || !hilfeKnopf() || hilfeRest(t) > 0) return;
  t.hilfe = (t.hilfe || 0) + 1;
  A.hilfeGenutzt = true;
  const haupt = A.teile.filter(x => !x.merk);
  const anz = L.hilfeAnzeige(A.aufgabe.loesungsweg || [], haupt.length, haupt.indexOf(t), t.hilfe);
  protokoll(S, 'hilfe', { id: A.aufgabe.id, teil: A.idx, stufe: t.hilfe, zeilen: anz.zeilen, ...hb('hilfmir.loesungsweg') });
  sichern();
  zeigeAufgabe();
  const b = document.querySelector('.hilfe-box');
  if (b) b.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
}

// ---------- Eingabe ----------

function tastatur(k) {
  const t = aktuellerTeil();
  if (!t || A.phase !== 'eingabe') return;
  A.meldung = null;
  if (t.art === 'bruch') {
    const f = A.feld;
    if (k === '⌫') t[f] = t[f].slice(0, -1);
    else if (/\d/.test(k) && t[f].length < 3) t[f] += k;
    zeigeAufgabe();
    return;
  }
  // Zahl · 10ⁿ: Hochzahl-Feld (ganze Zahl, auch negativ)
  if ((t.art === 'zp' || t.zp) && A.feld === 'e') {
    let h = t.e;
    if (k === '⌫') h = h.slice(0, -1);
    else if (k === '−') h = h.startsWith('-') ? h.slice(1) : '-' + h;
    else if (/\d/.test(k) && h.replace('-', '').length < 3) h += k;
    t.e = h;
    zeigeAufgabe();
    return;
  }
  let e = t.eingabe;
  if (k === '⌫') e = e.slice(0, -1);
  else if (k === '−') e = e.startsWith('-') ? e.slice(1) : '-' + e;
  else if (k === ',') { if (!e.includes(',')) e = (e === '' || e === '-' ? e + '0' : e) + ','; }
  else if (e.replace(/[-,]/g, '').length < 15) e += k;
  t.eingabe = e;
  zeigeAufgabe();
}

function antwortGeben() {
  const t = aktuellerTeil();
  if (!t || A.phase !== 'eingabe') return;
  const a = A.aufgabe;
  if (t.art === 'zuordnung') return zuordnungAntwort();
  if (t.art === 'saeule') return saeulePruefen();
  let eingabe, richtig, fehler = null;
  if (t.art === 'zp' || (t.art === 'zahl' && t.zp)) {
    if (!L.parseZahl(t.eingabe).ok || !/^-?\d+$/.test(t.e)) { A.meldung = t.e ? 'Tippe zuerst die Zahl ein.' : 'Tippe noch die Hochzahl ein.'; A.feld = t.eingabe ? 'e' : 'z'; return zeigeAufgabe(); }
    eingabe = `${t.eingabe.replace(',', '.')}e${Number(t.e)}`;
    if (t.art === 'zp') {
      const r = PH.pruefeZehnerpotenz(t.eingabe, t.e, t.antwort);
      richtig = r.richtig; fehler = r.fehler;
    } else {
      richtig = L.pruefeWert(PH.wertAusPotenz(t.eingabe, t.e), t.ziel);
    }
  } else if (t.art === 'formel') {
    const text = t.fmodus === 'karten' ? formelEingabe(t) : `${t.antwort.ziel} = ${formelEingabe(t)}`;
    if (!formelEingabe(t).trim()) { A.meldung = t.fmodus === 'karten' ? 'Lege zuerst die Kärtchen.' : 'Tippe zuerst die Formel ein.'; return zeigeAufgabe(); }
    const r = PH.pruefeFormel(text, t.antwort);
    if (!r.gueltig) { A.meldung = 'Die Formel ist noch nicht fertig. Schau auf Klammern und Rechenzeichen.'; return zeigeAufgabe(); }
    eingabe = text; richtig = r.richtig; fehler = r.fehler;
  } else if (t.art === 'zahl') {
    const p = L.parseZahl(t.eingabe);
    if (!p.ok) { A.meldung = 'Tippe zuerst eine Zahl ein.'; return zeigeAufgabe(); }
    eingabe = t.eingabe.replace(',', '.');
    richtig = L.pruefeZahl(t.eingabe, t.ziel);
    if (!richtig && t.ziel.gueltige > 1 && PH.pruefeGueltig(p.wert, t.ziel.wert, t.ziel.gueltige - 1)) {
      fehler = { typ: 'gueltige', text: `Fast. Gib das Ergebnis mit ${t.ziel.gueltige} gültigen Ziffern an.` };
    }
    if (!richtig && L.fremdeZahl(a, p.wert)) return fremdeZahlMelden(t, eingabe);
    if (!richtig && !fehler) {
      if (t.merk) fehler = L.erkenneMerkFehler(a, t.label, t.eingabe) || { typ: 'merk', text: 'Lies noch einmal im Text nach. Welche Zahl gehört dazu?' };
      else if (a.bild && a.bild.linien && /Hälfte|Viertel/.test(t.label || '')) fehler = { typ: 'gefaerbt-zaehler', text: `Zähl die gefärbten ${gefaerbtWort(a)} im Bild.` };
      else if (t.knobel) fehler = { typ: 'knobel', text: 'Probier es noch einmal. Oder tippe auf „In Schritten rechnen“.' };
      else {
        const pseudo = t.rechnung ? { ...a, rechnung: t.rechnung } : a;
        const quelle = t.quelle || (t.rechnung ? { wert: t.ziel.wert } : null);
        fehler = L.erkenneFehler(pseudo, quelle, t.eingabe);
        // Fehler genauer einordnen (14.11.): nur fürs Protokoll, der Tipp bleibt der alte (außer drei Runden-Tipps)
        if (a.typ !== 'detektiv') {
          const fein = L.feinerFehler(pseudo, quelle, t.eingabe, fehler, feinKontext(t));
          if (fein) fehler = L.NEUE_TIPPS[fein] ? { typ: fein, text: L.NEUE_TIPPS[fein] } : { typ: fein, nurProtokoll: true, alt: fehler };
        }
      }
    }
  } else if (t.art === 'bruch' && t.pf) {
    if (!t.z || !t.n) { A.meldung = 'Tippe p unten links und G oben rechts ein.'; return zeigeAufgabe(); }
    eingabe = `W/${t.n}=${t.z}/100`;
    richtig = Number(t.z) === t.antwort.zaehler && Number(t.n) === t.antwort.nenner;
    if (!richtig) fehler = L.pfEinsetzenFehler(t.antwort.zaehler, t.antwort.nenner, Number(t.z), Number(t.n));
  } else if (t.art === 'bruch') {
    if (!t.z || !t.n) { A.meldung = 'Tippe Zähler und Nenner ein.'; return zeigeAufgabe(); }
    eingabe = `${t.z}/${t.n}`;
    richtig = L.pruefeBruch(t.z, t.n, t.antwort);
    if (!richtig && t.z === String(t.antwort.nenner) && t.n === String(t.antwort.zaehler)) {
      fehler = { typ: 'bruch-vertauscht', text: 'Oben stehen die gefärbten Teile, unten alle Teile.' };
    }
    if (!richtig && t.nennerFest) fehler = { typ: 'gefaerbt-zaehler', text: `Zähl die gefärbten ${gefaerbtWort(a)} im Bild.` };
  }
  if (!richtig && !fehler && t.knobel) fehler = { typ: 'knobel', text: 'Probier es noch einmal. Oder tippe auf „In Schritten rechnen“.' };
  // Auftrag 80: Euro mit nur 1 Stelle (3,5 statt 3,50) zählt als richtig, mit Tipp (kein Fehlversuch)
  if (richtig && t.art === 'zahl' && t.quelle && t.quelle.geld2 && /^-?\d+,\d$/.test(t.eingabe)) {
    const zwei = Number(t.ziel.wert).toFixed(2).replace('.', ',');
    t.geldHinweis = `Bei Euro 2 Stellen: ${zwei} €`;
    protokoll(S, 'geld_tipp', { id: a.id, teil: A.idx, eingabe, fehler: 'geld-zwei-stellen', ...hb('tipp.geld-zwei-stellen') });
  }
  // Auftrag 44: Runden-Schritt am Schluss, die Zahl davor hatte schon höchstens 1 Stelle → erst ein Tipp, dann Fehlertyp „nachgerundet“
  if (!richtig && t.art === 'zahl') {
    const vor = schonGerundet(t);
    if (vor != null) {
      const p = L.parseZahl(t.eingabe);
      if (p.ok && Math.abs(p.wert - vor) < 1e-9) richtig = true;
      // Auftrag 51: Tipp und „nachgerundet“ nur, wenn die Eingabe eine Rundung der Zahl davor ist (kein Tippfehler wie 100,6 statt 1004,6)
      else if (!p.ok || !L.istRundungVon(p.wert, vor)) { /* normaler Fehlversuch */ }
      else if (!t.rundenTipp) {
        t.rundenTipp = true;
        protokoll(S, 'runden_tipp', { id: a.id, teil: A.idx, eingabe, vorher: vor, ...hb('tipp.schon-gerundet') });
        eingabeLeeren(t); sichern(); return zeigeAufgabe();
      } else fehler = { typ: 'nachgerundet', text: 'Runde nur einmal, ganz am Ende.' };
    }
  }
  // Zu schnell (Textaufgabe im 1. Versuch oder nach einem Fehler): zählt nicht als Versuch
  const schnell = !richtig && L.zuSchnell(a, t, Date.now() - t.seit);
  if (schnell) return zuSchnellMelden(t, eingabe, schnell);
  // Fehler-Detektiv: Fehlertypen getrennt auswertbar
  if (fehler && a.typ === 'detektiv') fehler = { ...fehler, typ: 'detektiv_' + fehler.typ };
  if (!richtig && t.versuche.some(v => v.eingabe === eingabe)) {
    A.meldung = 'Das hattest du schon. Rechne noch einmal nach.';
    protokoll(S, 'versuch_wiederholt', { id: a.id, teil: A.idx, eingabe });
    sichern();
    return zeigeAufgabe();
  }
  versuchMerken(t, eingabe, richtig, fehler);
}

// Für feinerFehler: Soll der anderen Zahlenfelder und die eigene richtige Eingabe im Schritt davor (Zahl vor dem Runden)
function feinKontext(t) {
  const andere = A.teile.filter((x, i) => i !== A.idx && x.ziel && Number.isFinite(x.ziel.wert)).map(x => x.ziel.wert);
  const v = A.idx > 0 ? A.teile[A.idx - 1] : null;
  const ok = v && v.art === 'zahl' && v.versuche ? [...v.versuche].reverse().find(x => x.richtig) : null;
  return { andere, x: ok && /^\d+(\.\d+)?$/.test(String(ok.eingabe)) ? [String(ok.eingabe)] : [] };
}

// Auftrag 44: Ist das der Runden-Schritt am Schluss einer Körper-Aufgabe aus dem Baukasten, und hatte die richtige Eingabe
// im Schritt davor schon höchstens 1 Stelle nach dem Komma? Dann diese Zahl, sonst null.
function schonGerundet(t) {
  const a = A.aufgabe, q = t.quelle || {};
  if (!a.generator || !L.KOERPER_THEMEN.includes(a.thema) || q.runden == null || A.idx !== A.teile.length - 1) return null;
  const v = A.teile[A.idx - 1];
  if (!v || v.art !== 'zahl' || !v.versuche) return null;
  const ok = [...v.versuche].reverse().find(x => x.richtig);
  if (!ok) return null;
  const e = String(ok.eingabe), stellen = e.includes('.') ? e.split('.')[1].length : 0;
  return stellen <= q.runden ? Number(e) : null;
}

// Tippen auf ein späteres Feld: aktuelles Feld abgeben, wenn etwas drinsteht. Sonst das aktuelle Feld aufblinken lassen.
function springeZu(ziel) {
  if (!A || A.fertig || !(ziel > A.idx)) return;
  const t = aktuellerTeil();
  const hatDaten = t && A.phase === 'eingabe' && (t.art === 'zahl' ? !!t.eingabe : t.art === 'bruch' ? !!(t.z && t.n) : false);
  protokoll(S, 'sprung', { id: A.aufgabe.id, von: A.idx, nach: ziel, abgegeben: hatDaten });
  if (hatDaten) return antwortGeben();
  aufblinken();
}

function aufblinken() {
  let el;
  if (A.phase === 'eingabe') {
    const t = aktuellerTeil();
    el = t && t.art === 'bruch'
      ? [...document.querySelectorAll('.teil.aktiv .bruch-feld')].find(b => b.textContent.trim() === '?')
      : document.querySelector('.teil.aktiv .aktiv-feld');
    el = el || document.querySelector('.teil.aktiv');
  } else {
    el = document.querySelector('[data-act="verstanden"], [data-act="weiter"]');
  }
  if (!el) return;
  el.classList.remove('aufblinken');
  void el.offsetWidth; // Animation neu starten
  el.classList.add('aufblinken');
  el.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
  setTimeout(() => el.classList.remove('aufblinken'), 1300);
}

function versuchMerken(t, eingabe, richtig, fehler) {
  const a = A.aufgabe;
  const ms = Date.now() - t.seit;
  t.versuche.push({ eingabe, richtig });
  if (!richtig) A.letzterFehler = { typ: fehler ? fehler.typ : null, teil: A.idx };
  const ts = L.teilschrittVon(a, t) || (a.tw ? TW.teilschrittFuer(a) : null);
  protokoll(S, 'versuch', {
    ...(ts ? { teilschritt: ts } : {}),
    id: a.id, thema: a.thema, teil: A.idx, label: t.label || null, merk: !!t.merk, versuch: t.versuche.length, eingabe, richtig,
    fehler: fehler ? fehler.typ : null, ms, schnell: !!a.geschichte && ms < 4000,
    hinweiseOffen: A.hinweise.slice(), ...(a.typ === 'detektiv' ? { detektiv_schritt: A.idx + 1 } : {}),
    ...(t.gesuchtModus ? { gesucht_modus: t.gesuchtModus } : {}), ...(A.seitenModus && (t.seitenSchritt || (t.quelle && t.quelle.kos === 'fn')) ? { seiten_modus: A.seitenModus } : {}), ...(A.fsPin ? { fs_angeheftet: `${A.fsPin.kasten}|${A.fsPin.zeile}` } : {}),
    ...(t.art === 'saeule' ? { art_eingabe: t.artEingabe || null } : {})
  });
  if (t.gesuchtModus) gesuchtGezaehlt(t, richtig);
  seitenGezaehlt(t, richtig);
  anzahlGezaehlt(t, richtig);
  t.seit = Date.now();
  A.schnellFolge = 0;
  if (richtig) {
    t.status = t.versuche.length === 1 ? 'erst' : 'zweit';
    if (A.fsPin && A.fsPin.teil === A.idx) t.fsLob = true; // angeheftet und geschafft: „Gut nachgeschlagen!“
    return naechsterTeil();
  }
  A.fehlerZahl = (A.fehlerZahl || 0) + 1;
  // Knobeln: nach dem zweiten Fehlversuch geht es in Schritten weiter (keine Lösung, kein Abbruch)
  if (t.knobel && t.versuche.length >= 2) return schritteAn(true);
  const maxVersuche = t.art === 'wahl' && !t.detektiv && !t.zweiVersuche ? 1 : 2; // Detektiv Schritt 1 und „Was ist gesucht?“ in zwei Schritten: 2 Versuche
  const fz = fsAufgabe() && t.art === 'zahl' && !t.merk ? fsZiel(t) : null;
  // Genauer eingeordnete Fehler (14.11.) nur im Protokoll: gezeigt wird der Tipp des alten Werts (null bzw. runden)
  const sicht = fehler && fehler.nurProtokoll ? fehler.alt : fehler;
  if (t.versuche.length < maxVersuche) {
    t.tipp = sicht ? sicht.text : fz ? 'Rechne noch einmal.' : 'Schau dir den Hinweis an und rechne noch einmal.';
    t.tippId = sicht ? 'tipp.' + sicht.typ : fz ? 'tipp.formelsammlung' : 'tipp.allgemein';
    if (fz) t.tipp += ' Schau in die Formelsammlung.';
    t.tafel = sicht && sicht.tafel ? sicht.tafel : null; // Stellentafel bei Mal 10 (Auftrag 36)
    // Ohne „Verstanden“ (Schalter pro Kind): der Tipp bleibt stehen, bis weitergetippt wird
    A.phase = bed('verstanden') ? 'tipp' : 'eingabe';
    A.meldung = t.tipp;
    t.eingabe = ''; t.z = ''; t.n = t.nennerFest ? String(t.antwort.nenner) : ''; t.e = ''; t.tokens = []; t.gelegt = [];
  } else {
    t.status = 'loesung';
    t.loesungTipp = sicht ? sicht.loesung || sicht.text : null;
    if (fz) t.fsZeile = fsZeile(fz); // Formelsammlung: Kasten und Zeile mit der Lösung
    t.tafel = sicht && sicht.tafel ? sicht.tafel : t.tafel || null;
    A.phase = 'aufgeloest';
    protokoll(S, 'loesung_gezeigt', { id: a.id, teil: A.idx, loesung_schritt: A.idx, loesung_label: t.label || null, ...hb('loesung.schritt') });
  }
  sichern();
  zeigeAufgabe();
}

function naechsterTeil() {
  A.phase = 'eingabe';
  A.meldung = null;
  A.feld = 'z';
  A.idx++;
  if (A.idx >= A.teile.length) return abschliessen();
  A.teile[A.idx].seit = Date.now();
  A.teile[A.idx].hilfeStart = Date.now();
  sichern();
  zeigeAufgabe();
}

function abschliessen() {
  const a = A.aufgabe;
  const pflicht = A.teile.filter(t => !t.bonus && !t.merk);
  let ergebnis = 'erst';
  if (pflicht.some(t => t.status === 'loesung')) ergebnis = 'loesung';
  else if (pflicht.some(t => t.status === 'zweit')) ergebnis = 'zweit';
  // Knobeln: Fehlversuch im Ergebnisfeld, danach in Schritten gelöst → wie 2. Versuch
  if (ergebnis === 'erst' && A.knobelFalsch) ergebnis = 'zweit';
  // Teil-Lösung (Auftrag 37): Lösung bei einem Zwischenschritt, der Rest selbst richtig
  const tlErlaubt = ergebnis === 'loesung' && bed('teil_loesung') && ['schritte', 'detektiv'].includes(a.typ) && !A.uf && a.modus !== 'knobeln';
  // Auftrag 51: Lösung nur beim Runden am Schluss zählt bei Körper-Baukästen auch als Teil-Lösung
  const tl = tlErlaubt ? (L.teilLoesung(pflicht) || L.teilLoesungRunden(a, pflicht)) : null;
  A.rundenAmEnde = !!(tl && tl.rundenAmEnde);
  if (tl) ergebnis = 'teil';
  const lsgTeile = A.teile.map((t, i) => [t, i]).filter(([t]) => t.status === 'loesung');
  // Kopf-Bonus: Rechner wäre erlaubt, wurde aber nicht geöffnet, App nicht verlassen
  A.kopf = R().kopf > 1 && L.kopfBonus({ aufgabe: a, rechnerGenutzt: !!A.rechner || !!A.rechnerHalb, verlassen: (A.weg || 0) + (A.verlassen || 0), ergebnis });
  // Lohn nach Mühe (Auftrag 18): Faktor je Aufgabenart; überlegter 2. Versuch (ohne zu schnelle Eingaben) gibt die volle Zeit;
  // Wiederholung nach dem Durchklick-Hinweis im 1. Versuch ohne zu schnelle Eingaben: Bonuszeit
  const schnell = pflicht.some(t => t.schnell);
  A.muehe = L.muehFaktor(a, R(), { umformen: !!A.uf });
  A.muehGruppe = L.muehGruppe(a, { umformen: !!A.uf, gruppen: R().gruppen || null });
  A.bonusZeit = !!A.bonusWdh && ergebnis === 'erst' && !schnell && R().bonus > 1 ? R().bonus : 0;
  const lohnErg = tl ? (tl.zweit ? 'zweit' : 'erst') : ergebnis;
  let sek = L.sekundenFuerAufgabe({ ergebnis: lohnErg, serienPos: A.serienPos, strafe: A.strafe, rechnerHalb: !!A.rechnerHalb, hilfe: !!A.hilfeGenutzt, langHalb: !!A.langHalb, kopf: A.kopf, regeln: R(),
    muehe: A.muehe, zweitVoll: lohnErg === 'zweit' && !schnell, bonus: A.bonusZeit || 1 });
  // Teil-Lösung: Lohn anteilig nach den selbst geschafften Schritten
  if (tl) { sek = Math.round(sek * tl.anteil); A.anteil = tl.anteil; }
  S.laufend = null;
  let stufeHoch = null;
  A.ergebnis = ergebnis; A.fertig = true; A.idx = A.teile.length - 1; A.phase = 'eingabe';
  tagAktualisieren(S);
  // Bildschirmzeit: gleiche Regeln, mal Faktor, eigenes Konto (höchstens bis zur Tagesgrenze)
  A.bild = null; A.sz = null; A.wechsel = false; A.extra = null;
  let spielSek = sek;
  if (istBild()) {
    const kb = kasse(); // vor der Gutschrift anlegen: Ein Übertrag darf diese Aufgabe nicht schon enthalten
    const k = bzKonto();
    const st = A.bzStart && A.bzStart.an ? A.bzStart : null;
    const sf = st ? st.faktor : 1;
    A.bzSt = st;
    const g = BS.gutschreiben(k, sek, BZ(), sf, Date.now() - A.start);
    if (kb) { K.buchen(kb, { sek: g.plus, a: 1, ms: Date.now() - A.start }); kasseStand(); }
    A.bild = { plus: g.plus, voll: g.voll, stand: k.stand, rest: BS.restSek(k, BZ()) };
    if (g.extra != null && g.plus > 0) A.extra = g.extra;
    // Bildschirmzeit voll: Rest dieser Aufgabe und alle weiteren Aufgaben gehen zur Spielzeit im Schrein
    spielSek = g.voll ? Math.max(0, sek - Math.round(g.verbraucht / (BZ().faktor * sf))) : 0;
    if (g.voll) { zweck = 'spiel'; A.wechsel = true; protokoll(S, 'zweck', { zweck, grund: 'voll' }); }
  }
  A.sekunden = 0;
  if (!A.bild || A.wechsel) {
    // Spielzeit im Schrein: höchstens bis zur Tagesgrenze (nur verdiente Zeit zählt)
    // „Nur heute mehr“: über der normalen Grenze zählt der Lohn mal Extra-Faktor (Auftrag 18)
    const gs = BS.szGutschrift(S.szRegeln, S.tag.key, S.tag.verdient, spielSek);
    const plus = Math.min(gs.plus, BS.szRestSek(S.szRegeln, S.tag.key, S.tag.verdient));
    if (gs.extra != null && plus > 0 && !A.bild) A.extra = gs.extra;
    A.sekunden = plus;
    S.guthaben += plus;
    S.tag.verdient += plus;
    A.sz = { voll: BS.szRestSek(S.szRegeln, S.tag.key, S.tag.verdient) <= 0, gekappt: plus < spielSek };
  }
  S.tag.aufgaben++;
  if (ergebnis === 'erst' && !A.gleich) S.tag.ersterVersuch++;
  if (ergebnis === 'teil') S.tag.teil = (S.tag.teil || 0) + 1;
  const lsg = ergebnis === 'loesung' || ergebnis === 'teil';
  const lsgSchritt = lsgTeile.length && lsgTeile[0][0].label ? { nachLoesungSchritt: lsgTeile[0][0].label } : {};
  if (!a.generator) {
    const st = S.statistik[a.id] || (S.statistik[a.id] = { gesehen: 0 });
    st.gesehen++; st.zuletzt = S.verlauf.zaehler; st.letztesErgebnis = ergebnis; st.letzterTag = S.tag.key; delete st.ersetzt;
    if (lsg && !A.test && !A.durchklick && (A.wdh || 0) < 2) {
      S.verlauf.loesung = { ...(S.verlauf.loesung || {}), [a.id]: uebMs() };
      S.wiederholen = [...S.wiederholen, { ab: S.verlauf.zaehler + 3, aufgabe: a, wdh: (A.wdh || 0) + 1, nachLoesung: a.id, feste: true, ...lsgSchritt }].slice(-10);
    }
  } else {
    // Einmaleins-Dreierblöcke (außer auf dem Einstiegsplatz) zählen für die Stufe des Einmaleins
    const g = a.generator === 'block-einmaleins' && a.stufeZaehlt ? 'einmaleins' : a.generator;
    if (!a.bonus && !A.test && !a.etappeMindest && !['gpw', 'p', 'g'].includes(a.form) && g !== 'trig-mix' && !(g === 'trig-weg' && (S.genStufen[g] || {}).stufe >= G.WEG_STUFE_MAX && ergebnis === 'erst') && !g.startsWith('block') && G.GENERATOREN[g]) {
      const st = S.genStufen[g] || (S.genStufen[g] = { stufe: 1, folge: 0 });
      if (ergebnis === 'erst' && A.hilfeGenutzt) st.folge = 0; // mit „Hilf mir“: Stufe bleibt
      else if (ergebnis === 'erst') { st.folge++; if (st.folge >= (g === 'sinus' || g === 'tangens' || g === 'steigung' ? 2 : 3) && st.stufe < stufeGrenze(g)) { st.stufe++; st.folge = 0; stufeHoch = { generator: g, stufe: st.stufe }; protokoll(S, 'stufe', { generator: g, stufe: st.stufe }); } }
      else if (ergebnis === 'zweit' || ergebnis === 'teil') st.folge = 0;
      else { if (st.stufe > 1) { st.stufe--; protokoll(S, 'stufe', { generator: g, stufe: st.stufe }); } st.folge = 0; }
    }
    if (lsg && !A.test && !A.durchklick && (A.wdh || 0) < 2) S.wiederholen = [...S.wiederholen, { ab: S.verlauf.zaehler + 3, aufgabe: a, wdh: (A.wdh || 0) + 1, nachLoesung: a.id, ...lsgSchritt }].slice(-10);
  }
  // Nach dem Hinweis gegen Durchklicken kommt diese oder eine ähnliche Aufgabe wieder, mit Bonuszeit
  if (A.durchklick && !A.test) S.wiederholen = [...S.wiederholen, { ab: S.verlauf.zaehler + 3, aufgabe: a, wdh: (A.wdh || 0) + 1, bonus: true }].slice(-10);
  if (!A.test) { paketZeitBuchen(A.paket, Date.now() - A.start); wpBuchen(a, Date.now() - A.start); S.verlauf.uebMs = uebMs() + Math.min(Date.now() - A.start, 10 * 60 * 1000); }
  // Bildschirmzeit in Stufen: Übungsminuten heute buchen, Aufstieg und Beginn der Extra-Runde merken (Effekte erst nach der Aufgabe)
  A.bzAufstieg = null; A.bzExtraNeu = false;
  {   // auch beim gezielten Testen (Konto liegt nur auf dem Gerät, Testgeräte übertragen nichts)
    const vorher = A.bzStart;
    BS.uebungBuchen(bzKonto(), Date.now() - A.start, BZ());
    const nach = BS.stufeVon(bzKonto(), BZ());
    if (vorher && vorher.an && nach.an) {
      if (!vorher.extraRunde && nach.extraRunde) A.bzExtraNeu = true;
      else if (nach.extraRunde === vorher.extraRunde && nach.stufe > vorher.stufe) {
        A.bzAufstieg = { von: vorher.stufe, nach: nach.stufe, schnell: nach.schnell };
        protokoll(S, 'bildschirm_stufe', { stufe: nach.stufe, uebung_min: nach.uebMin, extra_runde: nach.extraRunde });
      }
    }
  }
  if (A.gleich && !lsg && S.verlauf.loesung) { const m = { ...S.verlauf.loesung }; delete m[a.id]; S.verlauf.loesung = m; }
  S.verlauf.zaehler++;
  if (a.form && !A.test) { const fz = S.verlauf.formZaehler || (S.verlauf.formZaehler = {}); fz[a.form] = (fz[a.form] || 0) + 1; }
  if (a.form === 'gpw' && !A.test) { const v = S.verlauf; v.gpwFolge = ergebnis === 'erst' ? (v.gpwFolge || 0) + 1 : 0; if (v.gpwFolge >= 5 && !v.gpwSelten) { v.gpwSelten = true; protokoll(S, 'gpw_seltener', { folge: v.gpwFolge }); } }
  S.verlauf.themaZuletzt[a.thema] = { ergebnis, stufe: a.stufe };
  // Wissenspunkte (nur Gestaltung Sternzeit)
  A.wp = sternzeit() && !A.test && !twAn() ? L.wissenspunkteFuer(a, { ergebnis, schritte: !!A.schritteAn && !A.ufSofort }) : 0;
  S.serie.letzteAktivitaet = Date.now();
  S.serie.erledigt = (S.serie.erledigt || 0) + 1; S.abschlussAufgabe = Date.now(); // für die Abschlussfrage
  // Lösungsweg (trig-weg): Zeilen mit Etappe, Versuchen und ob die Lösung kam; haengt_an = erste Etappe mit 2 Fehlversuchen oder Lösung
  const wegZ = a.thema === 'trig-weg' ? A.teile.filter(t => t.art === 'weg' || (t.quelle && t.quelle.weg)).map(t => ({ etappe: t.wegEtappe || (t.quelle && t.quelle.etappe) || null, versuche: t.versuche.length, status: t.status })) : null;
  protokoll(S, 'aufgabe_ende', {
    ...(wegZ ? { weg: { zeilen: wegZ.length, etappen: wegZ.map(z => z.etappe), versuche: wegZ.map(z => z.versuche), haengt_an: (wegZ.find(z => z.status === 'loesung' || z.versuche >= 2) || {}).etappe || null } } : {}),
    id: a.id, thema: a.thema, stufe: a.stufe, ergebnis, sekunden: A.sekunden, serienPos: A.serienPos,
    ...(L.teilschrittAufgabe(a) || (a.tw && TW.teilschrittFuer(a)) ? { teilschritt: L.teilschrittAufgabe(a) || TW.teilschrittFuer(a) } : {}),
    ...(a.tw ? { tw_thema: a.tw.thema, tw_zweck: a.tw.zweck } : {}),
    ...(A.bild ? { bildschirm: A.bild.plus, voll: A.bild.voll || undefined } : {}),
    ...(A.bild && A.bzSt ? { uebung_min: A.bzSt.uebMin, bz_stufe: A.bzSt.stufe, stufe_faktor: A.bzSt.faktor, ...(A.bzSt.extraRunde ? { extra_runde: true } : {}) } : {}),
    ...(A.kopf ? { kopf: true } : {}), ...(A.sz && A.sz.voll ? { spielzeitVoll: true } : {}),
    ...(A.paket ? { paket: A.paket } : {}), ...(A.etappe != null ? { etappe: A.etappe } : {}),
    strafe: A.strafe, rechnerOptional: !!A.rechnerHalb, hilfe: !!A.hilfeGenutzt, verlassen: A.verlassen, ms: Date.now() - A.start, hinweise: A.hinweise.slice(), hinweiseLang: (A.hinweiseLang || []).slice(), langHalb: !!A.langHalb,
    bonusTeile: A.teile.filter(t => t.bonus).map(t => t.status), merkTeile: A.teile.filter(t => t.merk).map(t => t.status),
    generator: a.generator || null, ...(A.gleich ? { gleiche_aufgabe: true } : {}),
    ...(lsgTeile.length ? { loesung_schritt: lsgTeile.length === 1 ? lsgTeile[0][1] : lsgTeile.map(x => x[1]), loesung_label: lsgTeile.length === 1 ? lsgTeile[0][0].label || null : lsgTeile.map(x => x[0].label || null) } : {}),
    ...(tl ? { anteil: tl.anteil } : {}), ...(tl && tl.rundenAmEnde ? { runden_am_ende: true } : {}),
    muehe: A.muehe, muehGruppe: A.muehGruppe, bonus_wiederholung: !!A.bonusZeit, ...(A.extra != null ? { extra: A.extra } : {}),
    ...(schnell ? { zuSchnell: pflicht.reduce((n, t) => n + (t.schnell || 0), 0) } : {}), ...(A.durchklick ? { durchklick: true } : {}),
    ...(a.modus === 'knobeln' ? { knobeln: true, schritte: !!A.schritteAn } : {}), ...(a.fach ? { fach: a.fach } : {}), ...(A.wp ? { wp: A.wp } : {}),
    ...(A.gesuchtModus ? { gesucht_modus: A.gesuchtModus } : {}), ...(fsAufgabe(a) ? { formelsammlung: A.fsAnzahl || 0, ...(A.notfall ? { notfall: true } : {}) } : {})
  });
  standBald();
  if (A.wp > 0) {
    const grund = a.modus === 'knobeln' ? (A.schritteAn ? 'schritte' : 'knobeln') : 'aufgabe';
    S.wissen = SZ.wissenPlus(SZ.wissenVon(S.wissen), A.wp, grund, a.id);
    protokoll(S, 'wissenspunkte', { id: a.id, n: A.wp, stand: S.wissen.stand, grund });
  }
  A.neueEtappe = [etappeAutomatisch(), ...paketStarts()].filter(Boolean);
  try { A.neueEtappe.push(...twNachAufgabe(a, ergebnis, Date.now() - A.start)); } catch (e) { protokoll(S, 'fehler_themenwahl', { text: String(e && e.message || e).slice(0, 200) }); }
  // Runensplitter für diese Aufgabe
  S.splitter = SP.splitterVon(S.splitter);
  A.splitter = SP.nachAufgabe(S.splitter, {
    ergebnis, wiederholung: (A.wdh || 0) > 0, wartete: !!A.wartete, tagAufgaben: S.tag.aufgaben, heute: S.tag.key,
    stufeHoch: !!stufeHoch, stufeNeu: stufeHoch ? stufeHoch.stufe : 0, generator: stufeHoch ? stufeHoch.generator : null,
    text: !!a.geschichte, kopf: !!A.kopf
  });
  if (A.splitter.length) protokoll(S, 'splitter', { id: a.id, n: A.splitter.reduce((x, e) => x + e.n, 0), gruende: A.splitter.map(e => e.grund), stand: S.splitter.stand });
  sichern();
  zeigeAufgabe();
  const k = document.querySelector('.ergebnis-karte');
  if (k) k.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
}

// ---------- Zuordnung ----------

function zuordnungVorbereiten() {
  const g = A.aufgabe.gruppen;
  const idx = g.map((_, i) => i);
  A.zuo = {
    spalten: A.aufgabe.spalten.filter(s => s !== 'worte'),
    reihenfolge: {},
    wahl: g.map(() => ({})),
    falsch: new Set(),
    versuch: 0
  };
  for (const s of A.zuo.spalten) A.zuo.reihenfolge[s] = L.mischen(idx);
}

function zuoInhalt(spalte, gi, klein = true) {
  const g = A.aufgabe.gruppen[gi];
  if (spalte === 'bild') return `<div class="zuo-bild">${bildSvg(g.bild, klein)}</div>`;
  if (spalte === 'bruch') { const [z, n] = String(g.bruch).split('/'); return bruchHtml(z, n); }
  if (spalte === 'prozent') return `<span class="zuo-prozent">${g.prozent} %</span>`;
  return esc(g[spalte]);
}

const SPALTEN_NAMEN = { bild: 'Bild', bruch: 'Bruch', prozent: 'Prozent' };

function zuordnungHtml(aktiv) {
  const z = A.zuo;
  const kopf = `<div class="zuo-reihe zuo-kopf"><div>Worte</div>${z.spalten.map(s => `<div>${SPALTEN_NAMEN[s]}</div>`).join('')}</div>`;
  const reihen = A.aufgabe.gruppen.map((g, gi) => {
    const slots = z.spalten.map(s => {
      const w = z.wahl[gi][s];
      const key = `${gi}-${s}`;
      let kl = 'zuo-slot';
      if (w == null) kl += ' leer';
      if (z.falsch.has(key)) kl += ' markiert';
      if (!aktiv && A.fertig && w === gi) kl += ' ok';
      return `<button class="${kl}" data-act="zuoSlot" data-g="${gi}" data-s="${s}" ${aktiv && A.phase === 'eingabe' ? '' : 'disabled'}>${w == null ? '?' : zuoInhalt(s, w)}</button>`;
    }).join('');
    return `<div class="zuo-reihe"><div class="zuo-worte">${esc(g.worte)}</div>${slots}</div>`;
  }).join('');
  return `${kopf}${reihen}${aktiv ? '<p class="gedaempft klein">Tippe auf ein Fragezeichen und wähle aus.</p>' : ''}`;
}

function zuoAuswahl(gi, spalte) {
  const g = A.aufgabe.gruppen[gi];
  const opts = A.zuo.reihenfolge[spalte].map(oi => {
    const benutzt = A.zuo.wahl.some((w, i) => i !== gi && w[spalte] === oi);
    return `<button class="zuo-option${benutzt ? ' benutzt' : ''}" data-act="zuoWahl" data-g="${gi}" data-s="${spalte}" data-o="${oi}">${zuoInhalt(spalte, oi, spalte !== 'bild')}${benutzt ? '<span class="benutzt-label">schon benutzt</span>' : ''}</button>`;
  }).join('');
  oeffneModal(`<h2 class="modal-titel">${SPALTEN_NAMEN[spalte]} für „${esc(g.worte)}“</h2><div class="zuo-optionen ${spalte}">${opts}</div>`);
}

function zuoWaehlen(gi, spalte, oi) {
  A.zuo.wahl.forEach((w, i) => { if (i !== gi && w[spalte] === oi) delete w[spalte]; });
  A.zuo.wahl[gi][spalte] = oi;
  A.zuo.falsch.delete(`${gi}-${spalte}`);
  schliesseModal();
  zeigeAufgabe();
}

function zuordnungAntwort() {
  const z = A.zuo, t = aktuellerTeil();
  const leer = A.aufgabe.gruppen.some((_, gi) => z.spalten.some(s => z.wahl[gi][s] == null));
  if (leer) { A.meldung = 'Fülle zuerst alle Kästchen aus.'; return zeigeAufgabe(); }
  const falsch = [];
  A.aufgabe.gruppen.forEach((_, gi) => z.spalten.forEach(s => { if (z.wahl[gi][s] !== gi) falsch.push(`${gi}-${s}`); }));
  z.versuch++;
  const ms = Date.now() - t.seit;
  t.versuche.push({ eingabe: JSON.stringify(z.wahl), richtig: !falsch.length });
  if (falsch.length) A.letzterFehler = { typ: null, teil: 0 };
  protokoll(S, 'versuch', { id: A.aufgabe.id, thema: A.aufgabe.thema, teil: 0, versuch: z.versuch, eingabe: z.wahl, falsch: falsch.length, richtig: !falsch.length, ms, hinweiseOffen: A.hinweise.slice() });
  t.seit = Date.now();
  if (!falsch.length) { t.status = z.versuch === 1 ? 'erst' : 'zweit'; return naechsterTeil(); }
  if (z.versuch === 1) {
    z.falsch = new Set(falsch);
    const n = falsch.length;
    t.tipp = `${n} ${n === 1 ? 'Kästchen stimmt' : 'Kästchen stimmen'} noch nicht. Sie sind markiert.`;
    A.phase = bed('verstanden') ? 'tipp' : 'eingabe'; A.meldung = t.tipp;
    sichern();
    return zeigeAufgabe();
  }
  // Lösung zeigen
  z.falsch = new Set(falsch);
  A.aufgabe.gruppen.forEach((_, gi) => z.spalten.forEach(s => { z.wahl[gi][s] = gi; }));
  t.status = 'loesung';
  protokoll(S, 'loesung_gezeigt', { id: A.aufgabe.id, teil: 0, ...hb('loesung.schritt') });
  A.phase = 'aufgeloest';
  sichern();
  zeigeAufgabe();
}

// ---------- Hinweise, Taschenrechner ----------

// ---------- Hinweise: zuerst die Kurzversion (Formelübersicht), „Mehr Hilfe“ öffnet den langen Hinweis ----------
const langStufe = () => FU.langStufe(S.einstellungen.langeHinweise);
const aufgabeId = () => (A && ansicht === 'aufgabe' ? A.aufgabe.id : null);

// Hilfe im Fach (Vorschau 22.11., Wunsch Vater): Hinweis, Formelübersicht und Formelsammlung klappen in der Aufgabe auf,
// statt als Fenster darüber zu liegen. Die Aufgabe bleibt zu sehen. Art: 'unten' (statt der Tastatur) oder 'inline' (unter den Knöpfen).
let fach = null;   // { html, titel, id (Aufgabe) }
function zeigeHilfe(html, titel) {
  if (ansicht === 'aufgabe' && A && !A.fertig) {
    fach = { html, titel: titel || 'Hilfe', id: A.aufgabe.id, klein: false };
    if (!breit()) A.rechnerOffen = false;
    schliesseModal();
    zeigeAufgabe();
    const box = document.querySelector('.fach-inhalt'); if (box) box.scrollTop = 0;
    return 'fach';
  }
  oeffneModal(html);
  return 'modal';
}
// Werkzeug-Leiste (22.11., Wunsch Vater): über der Tastatur immer am selben Platz Tippen · Rechner · Hinweise · Formelsammlung
const RECHNER_ICON = '<svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><rect x="5" y="2.5" width="14" height="19" rx="2.5" fill="none" stroke="currentColor" stroke-width="2"/><rect x="8" y="5.5" width="8" height="3.5" rx=".8" fill="currentColor"/><g fill="currentColor"><circle cx="9" cy="12.5" r="1.2"/><circle cx="12" cy="12.5" r="1.2"/><circle cx="15" cy="12.5" r="1.2"/><circle cx="9" cy="16" r="1.2"/><circle cx="12" cy="16" r="1.2"/><circle cx="15" cy="16" r="1.2"/></g></svg>';
function rechnerAct() {
  const a = A && A.aufgabe;
  if (!a || A.fertig || !(L.rechnerFrei(a) || rechnerAngeboten(a))) return null;
  if (A.rechner) return 'rAufklappen';
  return L.rechnerFrei(a) ? 'rechner' : 'rechnerOptional';
}
function rechnerKosten() {
  const a = A.aufgabe;
  if (L.rechnerFrei(a) || A.rechnerHalb || R().rechner >= 1 || !zeitZeigen()) return '';
  return R().rechner > 0 ? ' · ½ Zeit' : ' · keine Zeit';
}
function werkzeugLeiste() {
  if (!A || A.fertig) return '';
  const a = A.aufgabe;
  const r = rechnerAct();
  const fs = fsAufgabe(a) && fsDa();
  const hw = fs && a.thema !== 'prozent-formel' ? [] : (a.hinweise || []).filter(id => HMAP[id]);
  if (!r && !fs && !hw.length) return '';
  const b = breit();
  const fachAn = fachOffen() && !fach.klein && (b || !A.rechnerOffen);
  const offenTitel = fachOffen() ? fach.titel : null;
  const tipp = A.meldung && A.phase === 'tipp';
  const t = aktuellerTeil();
  const fsLeuchten = A.fsEinladung || (t && t.versuche && t.versuche.some(v => !v.richtig));
  const knopf = (an, act, inhalt, extra = '') => `<button class="wz${an ? ' an' : ''}${extra}" data-act="${act}">${inhalt}</button>`;
  return `<div class="werkzeug-leiste">
    ${knopf(!A.rechnerOffen && (b || !fachAn), 'wzTippen', '⌨ Tippen')}
    ${r ? knopf(A.rechnerOffen, A.rechnerOffen ? 'wzTippen' : r, `${RECHNER_ICON} Rechner${rechnerKosten()}`) : ''}
    ${hw.map(id => { const h = HMAP[id], auf = offenTitel === h.titel; return `<button class="wz wz-hw${fachAn && auf ? ' an' : ''}${auf && !fachAn ? ' merk' : ''}${tipp ? ' pulsieren' : ''}" data-act="${auf ? (b && fachAn ? 'fachWeg' : 'fachAuf') : 'hinweis'}" data-id="${id}" aria-label="Hinweis ${esc(h.titel)}">${hinweisIcon(h, 26)}</button>`; }).join('')}
    ${fs ? knopf(fachAn && offenTitel === 'Formelsammlung', offenTitel === 'Formelsammlung' ? (b && fachAn ? 'fachWeg' : 'fachAuf') : 'fsOeffnen', '▤ Formeln', `${fsLeuchten ? ' leuchten' : ''}${offenTitel === 'Formelsammlung' && !fachAn ? ' merk' : ''}`) : ''}
  </div>`;
}
const fachOffen = () => !!(fach && A && !A.fertig && fach.id === A.aufgabe.id);
// Breiter Bildschirm (Mac, Wunsch Vater 25.11.): Aufgabe links, rechts Hilfe und Tastatur bzw. Rechner gleichzeitig
const BREIT_MQ = typeof window !== 'undefined' && window.matchMedia ? window.matchMedia('(min-width: 1100px) and (orientation: landscape)') : null;
const breit = () => !!(BREIT_MQ && BREIT_MQ.matches);
function fussInhalt() {
  const auf = fachOffen() && !fach.klein;
  if (breit()) return (auf ? fachHtml() : '') + fussHtml();
  return auf && !A.rechnerOffen ? fachHtml() : fussHtml();
}
const fachHtml = () => `<section class="fach"><div class="fach-kopf"><span class="fach-titel">${esc(fach.titel)}</span><button class="fach-weg" data-act="fachWeg" aria-label="Hilfe schließen">✕</button></div><div class="fach-inhalt">${fach.html}</div></section>`;

function hinweisOeffnen(id) {
  const h = HMAP[id];
  if (!h) return;
  if (A && ansicht === 'aufgabe' && !A.hinweise.includes(id)) A.hinweise.push(id);
  if (!FORMELN) {
    protokoll(S, 'hinweis', { hinweis: id, id: aufgabeId(), ...hb(id) });
    sichern();
    return zeigeHilfe(`<div class="hinweis-blatt">${hinweisBlatt(h)}</div>`, h.titel);
  }
  // Stufe „Gleich lang“: sofort der lange Hinweis, ohne Kosten.
  // Hinweis 23 „Prozent mit Formel“ (Auftrag 47): immer gleich die Karte, denn die Formelübersicht zeigt W/G = p/100, die Formelsammlung W/p = G/100.
  if (langStufe() === 0 || id === 'formel' || id === 'daten' || id === 'kosinus' || id === 'sinus' || id === 'tangens' || id === 'trig' || id === 'parabel' || id === 'qgl' || id === 'einheiten' || id === 'zeit' || id === 'steigung') {
    protokoll(S, 'hinweis_lang', { hinweis: id, stufe: 0, kosten: 'keine', id: aufgabeId(), ...hb(id) });
    sichern();
    return zeigeHilfe(`<div class="hinweis-blatt">${hinweisBlatt(h)}</div>`, h.titel);
  }
  const abschnitte = FU.abschnitteFuer(FORMELN, id).map(a => a.id);
  protokoll(S, 'hinweis_kurz', { hinweis: id, abschnitte, id: aufgabeId(), ...hb(abschnitte.length ? abschnitte.map(x => 'formeluebersicht.' + x) : 'formeluebersicht.leer') });
  sichern();
  kurzZeigen(id);
}

function kurzZeigen(id) {
  const h = HMAP[id];
  const stufe = langStufe();
  const halb = stufe === 2 && !(A && A.langHalb);
  const mehr = stufe < 3 ? `<button class="btn btn-haupt" data-act="mehrHilfe" data-id="${id}">Mehr Hilfe${halb ? ' · ½ Zeit' : ''}</button>` : '';
  zeigeHilfe(`<div class="kurz-kopf">${hinweisIcon(h, 40)}<div><p class="kurz-titel">${esc(h.titel)}</p><p class="kurz-unter">So steht es in der Formelübersicht</p></div></div>
    ${FU.kurzHtml(FORMELN, id)}
    <div class="kurz-knoepfe">${mehr}<button class="btn" data-act="formelSeite" data-s="${(FU.abschnitteFuer(FORMELN, id)[0] || { seite: 1 }).seite}">Ganze Formelübersicht</button></div>`, h.titel);
}

function mehrHilfe(id) {
  const h = HMAP[id];
  const stufe = langStufe();
  if (!h || stufe >= 3) return;
  const kostet = stufe === 2 && A && ansicht === 'aufgabe' && !A.fertig;
  if (kostet) A.langHalb = true;
  if (A && ansicht === 'aufgabe') { A.hinweiseLang = A.hinweiseLang || []; if (!A.hinweiseLang.includes(id)) A.hinweiseLang.push(id); }
  protokoll(S, 'hinweis_lang', { hinweis: id, stufe, kosten: kostet ? 'halb' : 'keine', id: aufgabeId(), ...hb(id) });
  sichern();
  if (zeigeHilfe(`<div class="hinweis-blatt">${hinweisBlatt(h)}</div>`, h.titel) !== 'fach' && ansicht === 'aufgabe' && A) zeigeAufgabe();
}

function formelSeite(nr) {
  if (!FORMELN) return;
  const s = nr === 2 ? 2 : 1;
  protokoll(S, 'formeluebersicht', { seite: s, id: aufgabeId() });
  sichern();
  zeigeHilfe(`${FU.seiteHtml(FORMELN, s)}<div class="fue-blaettern"><button class="btn${s === 2 ? ' btn-haupt' : ''}" data-act="formelSeite" data-s="1" ${s === 1 ? 'disabled' : ''}>‹ Seite 1</button><button class="btn${s === 1 ? ' btn-haupt' : ''}" data-act="formelSeite" data-s="2" ${s === 2 ? 'disabled' : ''}>Seite 2 ›</button></div>`, 'Formelübersicht');
  const box = document.querySelector('.modal-box, .fach-inhalt'); if (box) box.scrollTop = 0;
}

function rechnerAngeboten(a) { return L.rechnerAnbieten(a) && S.einstellungen.rechnerAngebot !== false; }

function rechnerOeffnen() {
  if (!A.rechner) A.rechner = { ausdruck: '', ergebnis: null };
  A.rechnerOffen = true;
  if (fach && !breit()) fach.klein = true;
  protokoll(S, 'rechner_offen', { id: A.aufgabe.id, teil: A.idx });
  zeigeAufgabe();
}

const R_TASTEN = ['C', '(', ')', '÷', '7', '8', '9', '×', '4', '5', '6', '−', '1', '2', '3', '+', '0', ',', 'π', '=', 'x²', 'x³', 'xⁿ', '√', '⌫'];
// Kosinus (Auftrag 55): cos und cos⁻¹ (auf dem Schulrechner „2nd cos“) statt x³ und xⁿ, immer in Grad (DEG)
// Auftrag 69: Kosinus, Sinus, Tangens mit sin, cos, tan und 2nd (sin⁻¹, cos⁻¹, tan⁻¹) wie auf dem Schulrechner
const R_TASTEN_KOS = ['C', '(', ')', '÷', '7', '8', '9', '×', '4', '5', '6', '−', '1', '2', '3', '+', '0', ',', 'π', '=', '2nd', 'sin', 'cos', 'tan', '⌫'];
const rTasten = () => (L.istTrig(A && A.aufgabe) ? R_TASTEN_KOS : R_TASTEN);
const TRIG_K = ['sin', 'cos', 'tan'];
const rTasteText = (k) => (TRIG_K.includes(k) && A && A.rechner && A.rechner.zweit ? `${k}⁻¹<small>2nd ${k}</small>` : esc(k));
// xⁿ: danach getippte Ziffern (und ein Minus am Anfang) werden hochgestellt, bis ein anderes Zeichen kommt
const HOCH_Z = { '0': '⁰', '1': '¹', '2': '²', '3': '³', '4': '⁴', '5': '⁵', '6': '⁶', '7': '⁷', '8': '⁸', '9': '⁹' };

function rechnerPanelHtml(t) {
  const r = A.rechner;
  const anzeige = r.ergebnis != null ? L.formatRechnerZahl(r.ergebnis) : '';
  const schritt = t && t.art === 'zahl'
    ? `<div class="r-schritt"><span class="r-schritt-label">${mathe(t.label || A.aufgabe.rechnung || 'Antwort')}</span><span class="r-schritt-feld${t.eingabe ? '' : ' leer'}">${esc((t.eingabe || '?').replace('-', '−'))}</span>${t.einheit ? `<span class="r-schritt-einheit">${esc(t.einheit)}</span>` : ''}</div>`
    : `<div class="r-schritt"><span class="r-schritt-label">${mathe((t && t.label) || '')}</span></div>`;
  return `
  <div class="rechner-panel">
    <div class="r-kopf">${schritt}<button class="r-einklappen" data-act="rEinklappen" aria-label="Taschenrechner einklappen">▼</button></div>
    <div class="rechner-anzeige"><div class="rechner-ausdruck">${esc(r.ausdruck) || '&nbsp;'}</div><div class="rechner-ergebnis">${esc(anzeige) || '&nbsp;'}</div></div>
    <div class="rechner-tasten">${rTasten().map(k => `<button class="r-taste${'÷×−+'.includes(k) && k.length === 1 ? ' r-op' : ''}${k === '=' ? ' r-gleich' : ''}${TRIG_K.includes(k) ? ' r-cos' : ''}${k === '2nd' ? ' r-zweit' + (r.zweit ? ' hoch-an' : '') : ''}" data-act="rTaste" data-k="${k}">${rTasteText(k)}</button>`).join('')}
      <button class="r-taste r-uebernehmen" data-act="rUebernehmen" ${rechnerWert() == null || !t || t.art !== 'zahl' ? 'disabled' : ''}>Eintragen</button>
    </div>
    ${t && t.art === 'zahl' ? '<button class="btn btn-haupt r-antwort" data-act="antwort">Antwort geben</button>' : ''}
  </div>`;
}

function rechnerAnzeigeAktualisieren() {
  const p = document.querySelector('.rechner-panel');
  if (!p) return zeigeAufgabe();
  const r = A.rechner;
  p.querySelector('.rechner-ausdruck').innerHTML = esc(r.ausdruck) || '&nbsp;';
  p.querySelector('.rechner-ergebnis').innerHTML = r.ergebnis != null ? esc(L.formatRechnerZahl(r.ergebnis)) : '&nbsp;';
  const t = aktuellerTeil();
  const xn = p.querySelector('[data-k="xⁿ"]');
  if (xn) xn.classList.toggle('hoch-an', !!r.hoch);
  const zw = p.querySelector('[data-k="2nd"]');
  if (zw) { zw.classList.toggle('hoch-an', !!r.zweit); for (const k of TRIG_K) { const b = p.querySelector(`[data-k="${k}"]`); if (b) b.innerHTML = rTasteText(k); } }
  const u = p.querySelector('.r-uebernehmen');
  if (u) u.disabled = rechnerWert() == null || !t || t.art !== 'zahl';
}

// Ergebnis oder – ohne „=“ – der eingetippte Ausdruck
function rechnerWert() {
  const r = A && A.rechner;
  if (!r) return null;
  return r.ergebnis != null ? r.ergebnis : (r.ausdruck ? L.rechne(r.ausdruck) : null);
}

function rechnerTaste(k) {
  const r = A && A.rechner;
  if (!r) return;
  if (k !== 'xⁿ' && !(HOCH_Z[k] || k === '−') && k !== '⌫') r.hoch = false;
  if (k === '2nd') { r.zweit = !r.zweit; return rechnerAnzeigeAktualisieren(); }
  // sin, cos, tan: mit 2nd davor die Umkehrung (sin⁻¹, cos⁻¹, tan⁻¹), danach ist 2nd wieder aus
  if (TRIG_K.includes(k)) { if (r.zweit) k = k + '⁻¹'; r.zweit = false; }
  else if (k !== '⌫') r.zweit = false;
  if (k === 'C') { r.ausdruck = ''; r.ergebnis = null; r.hoch = false; }
  else if (k === '⌫') { r.ausdruck = /(sin|cos|tan)(⁻¹)?\($/.test(r.ausdruck) ? r.ausdruck.replace(/(sin|cos|tan)(⁻¹)?\($/, '') : r.ausdruck.slice(0, -1); }
  else if (k === '=') {
    r.ergebnis = L.rechne(r.ausdruck);
    protokoll(S, 'rechner', { id: A.aufgabe.id, teil: A.idx, ausdruck: r.ausdruck, ergebnis: r.ergebnis });
    sichern();
  } else {
    if (r.ergebnis != null && (/^[0-9,π(]$/.test(k) || /^(sin|cos|tan)/.test(k))) r.ausdruck = '';
    else if (r.ergebnis != null && (/^[÷×−+]$/.test(k) || ['x²', 'x³', 'xⁿ'].includes(k))) r.ausdruck = L.formatRechnerZahl(r.ergebnis);
    r.ergebnis = null;
    if (k === 'xⁿ') { r.hoch = true; r.hochLeer = true; }
    else if (r.hoch && HOCH_Z[k]) { r.ausdruck += HOCH_Z[k]; r.hochLeer = false; }
    else if (r.hoch && k === '−' && r.hochLeer) { r.ausdruck += '⁻'; r.hochLeer = false; }
    else { r.hoch = false; r.ausdruck += k === 'x²' ? '²' : k === 'x³' ? '³' : /^(sin|cos|tan)/.test(k) ? k + '(' : k; }
  }
  rechnerAnzeigeAktualisieren();
}

// Echte Tastatur im Rechner: Enter rechnet, noch einmal Enter trägt ein, dann gibt Enter die Antwort
function rechnerTastaturTaste(e) {
  const r = A.rechner, t = aktuellerTeil();
  if (!t || t.art === 'zuordnung') return false;
  const k = e.key;
  const m = { '+': '+', '-': '−', '*': '×', 'x': '×', '/': '÷', ':': '÷', '(': '(', ')': ')', ',': ',', '.': ',', '^': 'xⁿ', 'Backspace': '⌫', 'Delete': 'C', 'Escape': 'C', '=': '=' };
  if (/^[0-9]$/.test(k)) { rechnerTaste(k); return true; }
  if (m[k]) { rechnerTaste(m[k]); return true; }
  if (k === 'Enter') {
    if (r.ausdruck && r.ergebnis == null) rechnerTaste('=');
    else if (rechnerWert() != null && t.art === 'zahl') rechnerUebernehmen();
    else antwortGeben();
    return true;
  }
  return false;
}

function rechnerUebernehmen() {
  const t = aktuellerTeil();
  const r = A && A.rechner;
  const w = rechnerWert();
  if (r && w != null && t && t.art === 'zahl' && A.phase === 'eingabe') {
    t.eingabe = L.formatRechnerZahl(w).replace('−', '-');
    if (r.ergebnis == null) protokoll(S, 'rechner', { id: A.aufgabe.id, teil: A.idx, ausdruck: r.ausdruck, ergebnis: w, ohneGleich: true });
    r.ausdruck = ''; r.ergebnis = null;
  }
  zeigeAufgabe();
}

// ---------- App verlassen ----------

function sichtbarkeit() {
  if (document.hidden) {
    if (bzTeilenLaeuft) bzTeilenWeg = true;
    versteckt = Date.now();
    S.laufend = ansicht === 'aufgabe' && A && !A.fertig && !A.aufgabe.bonus ? aufgabeSchnappschuss() : null;
    sichern();
    standHochladen(); // falls die App jetzt geschlossen wird
    liveMelden('weg');
    return;
  }
  const dauer = versteckt ? Date.now() - versteckt : 0;
  versteckt = null;
  updatePruefen();
  syncen();
  tagAktualisieren(S);
  if (ansicht === 'aufgabe' && A && !A.fertig && dauer >= 3000) A.weg = (A.weg || 0) + 1; // auch bei Rechner-Aufgaben (Kopf-Bonus)
  if (ansicht === 'aufgabe' && A && !A.fertig && !L.rechnerFrei(A.aufgabe) && dauer >= 3000) {
    S.tag.verlassen++;
    A.verlassen++;
    const n = S.tag.verlassen;
    const neu = L.strafeFuerVerlassen(n);
    const rang = { keine: 0, halb: 1, null: 2 };
    if (rang[neu] > rang[A.strafe]) A.strafe = neu;
    protokoll(S, 'verlassen', { id: A.aufgabe.id, ms: dauer, n, strafe: A.strafe });
    sichern();
    if (n >= 2) {
      oeffneModal(`<div class="hinweis-text"><h2 class="modal-titel">Ohne Taschenrechner</h2>
        <p>Diese Aufgabe rechnest du ohne Taschenrechner.</p>
        <p>Wenn du die App während einer Aufgabe verlässt, gibt es weniger Spielzeit${n >= 3 ? ' – heute für diese Aufgabe gar keine' : ''}.</p>
        <button class="btn btn-haupt" data-act="modalZu">Verstanden</button></div>`);
    }
  }
  if (ansicht === 'start') zeigeStart();
}

// ============ 2048 ============

let KACHELN = [];
const KZ = { n: 1 };
const EL = new Map();
let kette = 0;
let syncTimer = null;
const ruhig = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const dauer = () => (ruhig() ? 0 : 100);
const $id = id => document.getElementById(id);

function zeigeSpiel() {
  setzeAnsicht('spiel');
  S.letztesSpiel = '2048'; // „Zum Spiel“ führt zurück ins zuletzt gespielte Spiel
  // Spielen beendet die Serie
  if (S.serie.pos) { protokoll(S, 'serie_ende', { laenge: S.serie.pos }); S.serie.pos = 0; }
  if (!S.spiel.feld) neuesSpielFeld();
  if (spielSitzung && spielSitzung.art !== '2048') spielBeenden();
  if (!spielSitzung) {
    spielSitzung = { start: Date.now(), sekunden: 0, art: '2048' };
    protokoll(S, 'spiel_start', { guthaben: S.guthaben, spiel: '2048' });
  }
  sichern();
  const zellen = Array.from({ length: 16 }, () => '<div class="zelle"></div>').join('');
  $app.innerHTML = `
  <div class="screen spiel-screen">
    <header class="topbar spiel-kopf">
      <button class="btn-text" data-act="spielZurueck">← Zurück</button>
      <div class="rune-uhr${S.guthaben < 60 ? ' knapp' : ''}" id="uhr"><span class="uhr-ring"></span><span id="spielzeit">${L.formatZeit(S.guthaben)}</span></div>
      <div class="punkte-box"><span>Punkte</span><b id="punkte">${S.spiel.punkte}</b><i id="punkte-plus"></i></div>
    </header>
    <div class="spiel-zeile">
      <span>Rekord <b id="rekord">${S.spiel.rekord}</b></span>
      <span>Höchster Stein <b id="maxk">${S.spiel.maxKachel || 0}</b></span>
      <span class="spiel-knoepfe"><button class="btn-text klein" data-act="neuesSpiel">Neu</button><button class="btn-text klein" data-act="spielauswahl">Spiele</button><button class="anl-knopf" data-act="anleitung" aria-label="So geht's">?</button></span>
    </div>
    <div class="brett-rahmen" id="rahmen">
      <span class="orn o1"></span><span class="orn o2"></span><span class="orn o3"></span><span class="orn o4"></span>
      <div class="brett" id="brett">${zellen}<div class="kachel-ebene" id="kacheln"></div><div class="effekt-ebene" id="effekte"></div></div>
      <div id="spiel-overlay"></div>
    </div>
    <button class="btn spiel-btn" data-act="aufgaben">Mehr Spielzeit: Aufgaben machen</button>
    <p class="spiel-tipp">Wische, um die Steine zu schieben. Verschmelze mehrere auf einmal für eine Kombo.</p>
  </div>`;
  kette = 0;
  brettZeichnen();
  wischen($id('rahmen'));
  overlayPruefen();
  anleitungErstmals('2048');
}

function neuesSpielFeld() {
  const f = L.leeresFeld();
  L.neueKachel(f); L.neueKachel(f);
  S.spiel.feld = f; S.spiel.punkte = 0; S.spiel.maxKachel = L.hoechsteKachel(f); S.spiel.gewonnenGezeigt = false;
}

function steinHtml(k, extra = '') {
  const kl = k.wert > 4096 ? 'kx' : `k${k.wert}`;
  return `<div class="stein ${kl}${k.wert >= 1000 ? ' vierstellig' : ''}${extra}"><span>${k.wert}</span></div>`;
}

function setzePos(d, k) { d.style.setProperty('--r', k.r); d.style.setProperty('--c', k.c); }

function kachelEl(k, extra = '') {
  const d = document.createElement('div');
  d.className = 'kachel';
  setzePos(d, k);
  d.innerHTML = steinHtml(k, extra);
  return d;
}

function brettZeichnen() {
  const ebene = $id('kacheln');
  if (!ebene) return;
  KACHELN = L.kachelnAusFeld(S.spiel.feld, KZ);
  ebene.innerHTML = '';
  EL.clear();
  for (const k of KACHELN) { const d = kachelEl(k); ebene.appendChild(d); EL.set(k.id, d); }
  glutSetzen();
  anzeigenAktualisieren();
}

function anzeigenAktualisieren() {
  const p = $id('punkte'); if (p) p.textContent = S.spiel.punkte;
  const re = $id('rekord'); if (re) re.textContent = S.spiel.rekord;
  const m = $id('maxk'); if (m) m.textContent = S.spiel.maxKachel || 0;
}

function abgleichen() {
  const ebene = $id('kacheln');
  if (!ebene) return;
  const ids = new Set(KACHELN.map(k => k.id));
  for (const [id, d] of EL) if (!ids.has(id)) { d.remove(); EL.delete(id); }
  for (const k of KACHELN) {
    const d = EL.get(k.id);
    if (!d) { const nd = kachelEl(k); ebene.appendChild(nd); EL.set(k.id, nd); }
    else setzePos(d, k);
  }
}

function zug(richtung) {
  if (ansicht !== 'spiel' || S.guthaben <= 0 || document.querySelector('#spiel-overlay .overlay')) return;
  const ebene = $id('kacheln');
  const r = L.bewegeKacheln(KACHELN, richtung, KZ);
  if (!r.bewegt) {
    const b = $id('brett');
    if (b && !ruhig()) { b.classList.remove(`stoss-${richtung}`); void b.offsetWidth; b.classList.add(`stoss-${richtung}`); }
    return;
  }
  const t = dauer();
  for (const w of r.wandernd) {
    const d = EL.get(w.id);
    if (d) { setzePos(d, w); d.classList.add('weg'); EL.delete(w.id); setTimeout(() => d.remove(), t); }
  }
  for (const k of r.kacheln) { if (k.neuVerschmolzen) continue; const d = EL.get(k.id); if (d) setzePos(d, k); }
  KACHELN = r.kacheln.map(k => ({ id: k.id, wert: k.wert, r: k.r, c: k.c }));
  const gesetzt = L.neueKachelObjekt(KACHELN, KZ);
  const vorherMax = S.spiel.maxKachel || 0;
  S.spiel.feld = L.feldAusKacheln(KACHELN);
  S.spiel.punkte += r.punkte;
  if (S.spiel.punkte > S.spiel.rekord) S.spiel.rekord = S.spiel.punkte;
  S.spiel.maxKachel = Math.max(vorherMax, L.hoechsteKachel(S.spiel.feld));
  const merges = r.merges;
  setTimeout(() => {
    for (const m of merges) {
      const cur = KACHELN.find(k => k.id === m.id);
      if (!cur || EL.has(m.id) || !ebene.isConnected) continue;
      const d = kachelEl(cur, ' verschmolzen' + (cur.wert >= 128 ? ' gold' : ''));
      ebene.appendChild(d); EL.set(m.id, d);
    }
    if (gesetzt && !EL.has(gesetzt.id) && ebene.isConnected) {
      const cur = KACHELN.find(k => k.id === gesetzt.id);
      if (cur) { const d = kachelEl(cur, ' neu'); ebene.appendChild(d); EL.set(cur.id, d); }
    }
    effekte(merges, r.punkte, vorherMax);
  }, t);
  clearTimeout(syncTimer);
  syncTimer = setTimeout(abgleichen, t + 40);
  anzeigenAktualisieren();
  sichern();
  if (!L.kannBewegen(S.spiel.feld)) {
    protokoll(S, 'spiel_vorbei', { punkte: S.spiel.punkte, maxKachel: S.spiel.maxKachel });
    sichern();
    setTimeout(() => overlay(`<div class="overlay-titel">Keine Züge mehr</div><p>${S.spiel.punkte} Punkte. Ein neues Spiel kostet nichts.</p><button class="btn btn-jade" data-act="neuesSpielJetzt">Neues Spiel</button>`), 500);
  } else if (S.spiel.maxKachel >= 2048 && !S.spiel.gewonnenGezeigt) {
    S.spiel.gewonnenGezeigt = true;
    protokoll(S, 'spiel_2048', { punkte: S.spiel.punkte });
    setTimeout(() => overlay(`<div class="overlay-titel">2048 geschafft!</div><p>Stark! Du kannst weiterspielen.</p><button class="btn btn-jade" data-act="overlayZu">Weiterspielen</button>`), 1300);
  }
}

// ---------- Effekte ----------

function effektZelle(k) {
  const d = document.createElement('div');
  d.className = 'effekt-zelle';
  setzePos(d, k);
  return d;
}

function funken(m) {
  const e = $id('effekte');
  if (!e) return;
  const gold = m.wert >= 128;
  const d = effektZelle(m);
  let html = `<span class="welle${gold ? ' gold' : ''}"></span>`;
  if (!ruhig()) {
    const n = m.wert >= 512 ? 12 : 8;
    for (let i = 0; i < n; i++) {
      const a = Math.round(i * 360 / n + Math.random() * 20 - 10);
      const weit = 34 + Math.round(Math.random() * 22) + (gold ? 12 : 0);
      html += `<span class="funke${gold ? ' gold' : ''}" style="--a:${a}deg;--w:${weit}px"></span>`;
    }
  }
  d.innerHTML = html;
  e.appendChild(d);
  setTimeout(() => d.remove(), 700);
}

function schwebeText(text, klasse, dauerMs = 1100) {
  const r = $id('rahmen');
  if (!r) return;
  const d = document.createElement('div');
  d.className = `schwebe ${klasse}`;
  d.textContent = text;
  r.appendChild(d);
  setTimeout(() => d.remove(), dauerMs);
}

function punktePop(p) {
  const el = $id('punkte-plus');
  if (!el) return;
  el.textContent = `+${p}`;
  el.classList.remove('an'); void el.offsetWidth; el.classList.add('an');
}

function glutSetzen() {
  const r = $id('rahmen');
  if (r) r.style.setProperty('--glut', Math.min(1, kette / 8).toFixed(2));
}

function effekte(merges, punkte, vorherMax) {
  if (!merges.length) { kette = Math.max(0, kette - 2); glutSetzen(); return; }
  kette++;
  merges.slice(0, 4).forEach(funken);
  punktePop(punkte);
  const n = merges.length;
  const rahmen = $id('rahmen');
  if (n >= 2) schwebeText(`Kombo ×${n}`, n >= 3 ? 'kombo gold' : 'kombo');
  if (n >= 3 && rahmen && !ruhig()) { rahmen.classList.remove('beben'); void rahmen.offsetWidth; rahmen.classList.add('beben'); }
  if ([4, 6, 10, 15, 20, 30].includes(kette)) schwebeText(`Kette ×${kette}`, 'kette');
  glutSetzen();
  const max = Math.max(...merges.map(m => m.wert));
  if (max >= 128 && max > vorherMax) {
    protokoll(S, 'spiel_meilenstein', { stein: max, punkte: S.spiel.punkte });
    const m = merges.find(x => x.wert === max);
    const e = $id('effekte');
    if (e && m) { const d = effektZelle(m); d.innerHTML = '<span class="strahlen"></span>'; e.appendChild(d); setTimeout(() => d.remove(), 1400); }
    schwebeText(`Neuer Stein: ${max}`, 'meilenstein', 1600);
    if (rahmen) { rahmen.classList.remove('entfacht'); void rahmen.offsetWidth; rahmen.classList.add('entfacht'); }
  }
}

function overlay(html) {
  const o = $id('spiel-overlay');
  if (o) o.innerHTML = `<div class="overlay">${html}</div>`;
}

function overlayPruefen() {
  if (S.guthaben <= 0) {
    overlay(`<div class="overlay-titel">Spielzeit ist um</div><p>Dein Spiel bleibt gespeichert.</p><button class="btn btn-jade" data-act="aufgaben">Aufgaben machen</button>`);
  } else if (spielSitzung && (['kristallmine', 'steinschieber', 'runenfall'].includes(spielSitzung.art) || MODUL_SPIELE[spielSitzung.art])) {
    // eigene Tafeln im Spiel
  } else if (spielSitzung && spielSitzung.art === 'runenfeld') {
    if (S.bloecke && B.spielVorbei(S.bloecke.feld, S.bloecke.teile)) overlay(`<div class="overlay-titel">Kein Platz mehr</div><p>${S.bloecke.punkte} Punkte. Ein neues Spiel kostet nichts.</p><button class="btn btn-jade" data-act="runenfeldNeuJetzt">Neues Spiel</button>`);
  } else if (!L.kannBewegen(S.spiel.feld)) {
    overlay(`<div class="overlay-titel">Keine Züge mehr</div><p>Ein neues Spiel kostet nichts.</p><button class="btn btn-jade" data-act="neuesSpielJetzt">Neues Spiel</button>`);
  }
}

function spielTick() {
  if (ansicht !== 'spiel' || document.hidden || S.guthaben <= 0) return;
  if (anleitungOffen()) return;
  if (document.querySelector('#spiel-overlay .overlay')) return;
  if (km && km.ruht()) return;
  if (ss && ss.ruht()) return;
  if (rn && rn.ruht()) return;
  if (ms && ms.spiel.ruht()) return;
  S.guthaben = Math.max(0, S.guthaben - 1);
  if (spielSitzung) spielSitzung.sekunden++;
  const el = $id('spielzeit');
  if (el) el.textContent = L.formatZeit(S.guthaben);
  const uhr = $id('uhr');
  if (uhr) uhr.classList.toggle('knapp', S.guthaben < 60);
  if (S.guthaben % 10 === 0) sichern();
  if (S.guthaben <= 0) { if (km) km.anhalten(); if (rn) rn.anhalten(); if (ms) ms.spiel.anhalten(); spielBeenden(); overlayPruefen(); }
}

function spielBeenden() {
  if (!spielSitzung) return;
  if (spielSitzung.art === 'runenfeld') protokoll(S, 'spiel_ende', { spiel: 'runenfeld', sekunden: spielSitzung.sekunden, punkte: S.bloecke ? S.bloecke.punkte : 0, rest: S.guthaben });
  else if (spielSitzung.art === 'kristallmine') {
    const k = (km && km.stand()) || S.kristallmine || {};
    protokoll(S, 'spiel_ende', { spiel: 'kristallmine', sekunden: spielSitzung.sekunden, punkte: k.punkte || 0, hoehle: (k.hoehle || 0) + 1, rest: S.guthaben });
  } else if (MODUL_SPIELE[spielSitzung.art]) {
    const m = MODUL_SPIELE[spielSitzung.art];
    const k = (ms && ms.id === spielSitzung.art && ms.spiel.stand()) || S[m.feld] || {};
    protokoll(S, 'spiel_ende', { spiel: spielSitzung.art, sekunden: spielSitzung.sekunden, ...m.ende(k || {}), rest: S.guthaben });
  } else if (spielSitzung.art === 'runenfall') {
    const k = (rn && rn.stand()) || S.runenfall || {};
    protokoll(S, 'spiel_ende', { spiel: 'runenfall', sekunden: spielSitzung.sekunden, punkte: k.punkte || 0, reihen: k.reihen || 0, rekord: k.rekord || 0, rest: S.guthaben });
  } else if (spielSitzung.art === 'steinschieber') {
    const k = (ss && ss.stand()) || S.steinschieber || {};
    protokoll(S, 'spiel_ende', { spiel: 'steinschieber', sekunden: spielSitzung.sekunden, level: (k.level || 0) + 1, geschafft: (k.geschafft || []).length, rest: S.guthaben });
  } else protokoll(S, 'spiel_ende', { spiel: '2048', sekunden: spielSitzung.sekunden, punkte: S.spiel.punkte, maxKachel: S.spiel.maxKachel, rest: S.guthaben });
  spielSitzung = null;
  sichern();
  standHochladen(true);
}

function wischen(el) {
  let x0 = null, y0 = null;
  el.addEventListener('touchstart', e => { const t = e.touches[0]; x0 = t.clientX; y0 = t.clientY; }, { passive: true });
  el.addEventListener('touchmove', e => { if (x0 != null) e.preventDefault(); }, { passive: false });
  el.addEventListener('touchend', e => {
    if (x0 == null) return;
    const t = e.changedTouches[0], dx = t.clientX - x0, dy = t.clientY - y0;
    x0 = null;
    if (Math.max(Math.abs(dx), Math.abs(dy)) < 24) return;
    zug(Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'rechts' : 'links') : (dy > 0 ? 'runter' : 'hoch'));
  });
}

function taste(e) {
  if (ansicht === 'spiel' && spielSitzung && spielSitzung.art === '2048') {
    const m = { ArrowLeft: 'links', ArrowRight: 'rechts', ArrowUp: 'hoch', ArrowDown: 'runter' }[e.key];
    if (m) { e.preventDefault(); zug(m); }
  } else if (ansicht === 'aufgabe' && A && !A.fertig && !$modal.classList.contains('offen')) {
    if (e.metaKey || e.ctrlKey || e.altKey || (e.target && /^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName))) return;
    // Mac (25.11.): R öffnet und schließt den Rechner; ist er offen, tippt die Tastatur in den Rechner
    if ((e.key === 'r' || e.key === 'R') && A.phase === 'eingabe') {
      const act = rechnerAct();
      if (A.rechnerOffen) { e.preventDefault(); A.rechnerOffen = false; zeigeAufgabe(); }
      else if (act === 'rAufklappen') { e.preventDefault(); A.rechnerOffen = true; if (fach && !breit()) fach.klein = true; zeigeAufgabe(); }
      else if (act === 'rechner') { e.preventDefault(); rechnerOeffnen(); }
      return;
    }
    if (A.rechnerOffen && A.rechner && A.phase === 'eingabe' && rechnerTastaturTaste(e)) { e.preventDefault(); return; }
    if (/^[0-9]$/.test(e.key)) tastatur(e.key);
    else if (e.key === 'Backspace') tastatur('⌫');
    else if (e.key === '-') tastatur('−');
    else if (e.key === ',' || e.key === '.') tastatur(',');
    else if (e.key === 'Enter') {
      if (A.phase === 'tipp') { A.phase = 'eingabe'; zeigeAufgabe(); }
      else if (A.phase === 'aufgeloest') naechsterTeil();
      else antwortGeben();
    }
  }
}

// ============ Runenfeld (Formen legen, Reihen und Spalten abräumen) ============

let RF = null; // gerade gezogene Form

function zeigeRunenfeld() {
  setzeAnsicht('spiel');
  S.letztesSpiel = 'runenfeld';
  if (S.serie.pos) { protokoll(S, 'serie_ende', { laenge: S.serie.pos }); S.serie.pos = 0; }
  if (!S.bloecke || !S.bloecke.feld) S.bloecke = { ...B.neuesSpiel(), rekord: (S.bloecke && S.bloecke.rekord) || 0 };
  if (spielSitzung && spielSitzung.art !== 'runenfeld') spielBeenden();
  if (!spielSitzung) {
    spielSitzung = { start: Date.now(), sekunden: 0, art: 'runenfeld' };
    protokoll(S, 'spiel_start', { guthaben: S.guthaben, spiel: 'runenfeld' });
  }
  sichern();
  const zellen = Array.from({ length: B.N * B.N }, (_, i) => `<div class="rf-zelle" data-i="${i}"></div>`).join('');
  $app.innerHTML = `
  <div class="screen spiel-screen runenfeld">
    <header class="topbar spiel-kopf">
      <button class="btn-text" data-act="spielZurueck">← Zurück</button>
      <div class="rune-uhr${S.guthaben < 60 ? ' knapp' : ''}" id="uhr"><span class="uhr-ring"></span><span id="spielzeit">${L.formatZeit(S.guthaben)}</span></div>
      <div class="punkte-box"><span>Punkte</span><b id="punkte">${S.bloecke.punkte}</b><i id="punkte-plus"></i></div>
    </header>
    <div class="spiel-zeile">
      <span>Rekord <b id="rekord">${S.bloecke.rekord || 0}</b></span>
      <span class="spiel-knoepfe"><button class="btn-text klein" data-act="runenfeldNeu">Neu</button><button class="btn-text klein" data-act="spielauswahl">Spiele</button><button class="anl-knopf" data-act="anleitung" aria-label="So geht's">?</button></span>
    </div>
    <div class="brett-rahmen" id="rahmen">
      <span class="orn o1"></span><span class="orn o2"></span><span class="orn o3"></span><span class="orn o4"></span>
      <div class="rf-brett" id="rf-brett">${zellen}</div>
      <div id="spiel-overlay"></div>
    </div>
    <div class="rf-ablage" id="rf-ablage"></div>
    <button class="btn spiel-btn" data-act="aufgaben">Mehr Spielzeit: Aufgaben machen</button>
    <p class="spiel-tipp">Ziehe die Steine aufs Feld. Volle Reihen und Spalten verschwinden.</p>
  </div>`;
  rfFeldZeichnen();
  rfAblageZeichnen();
  rfZiehenEinrichten();
  rfGlut();
  overlayPruefen();
  anleitungErstmals('runenfeld');
}

// ---------- Kristallmine (drittes Spiel, Logik und Anzeige in kristallmine.js / kristallmine-ui.js) ----------

function zeigeKristallmine() {
  setzeAnsicht('spiel');
  S.letztesSpiel = 'kristallmine';
  if (S.serie.pos) { protokoll(S, 'serie_ende', { laenge: S.serie.pos }); S.serie.pos = 0; }
  if (spielSitzung && spielSitzung.art !== 'kristallmine') spielBeenden();
  if (!spielSitzung) {
    spielSitzung = { start: Date.now(), sekunden: 0, art: 'kristallmine' };
    protokoll(S, 'spiel_start', { guthaben: S.guthaben, spiel: 'kristallmine' });
  }
  sichern();
  $app.innerHTML = `
  <div class="screen spiel-screen kristallmine-screen">
    <header class="topbar spiel-kopf">
      <button class="btn-text" data-act="spielZurueck">← Zurück</button>
      <div class="rune-uhr${S.guthaben < 60 ? ' knapp' : ''}" id="uhr"><span class="uhr-ring"></span><span id="spielzeit">${L.formatZeit(S.guthaben)}</span></div>
      <span class="spiel-knoepfe"><button class="btn-text klein" data-act="spielauswahl">Spiele</button><button class="anl-knopf" data-act="anleitung" aria-label="So geht's">?</button></span>
    </header>
    <div class="km-huelle" id="km-huelle"></div>
    <div class="km-overlay" id="spiel-overlay"></div>
  </div>`;
  km = kristallmineStarten($id('km-huelle'), {
    stand: S.kristallmine,
    sichern: (st) => { S.kristallmine = st; sichern(); },
    melden: (typ, daten) => { protokoll(S, typ, daten); sichern(); },
    darfLaufen: spielDarfLaufen
  });
  overlayPruefen();
  anleitungErstmals('kristallmine');
}

// ---------- Steinschieber (erstes freischaltbares Spiel, Logik in steinschieber.js / steinschieber-ui.js) ----------

function zeigeSteinschieber() {
  setzeAnsicht('spiel');
  S.letztesSpiel = 'steinschieber';
  if (S.serie.pos) { protokoll(S, 'serie_ende', { laenge: S.serie.pos }); S.serie.pos = 0; }
  if (spielSitzung && spielSitzung.art !== 'steinschieber') spielBeenden();
  if (!spielSitzung) {
    spielSitzung = { start: Date.now(), sekunden: 0, art: 'steinschieber' };
    protokoll(S, 'spiel_start', { guthaben: S.guthaben, spiel: 'steinschieber', test: !SP.istFrei(SP.splitterVon(S.splitter), 'steinschieber') || undefined });
  }
  sichern();
  $app.innerHTML = `
  <div class="screen spiel-screen kristallmine-screen">
    <header class="topbar spiel-kopf">
      <button class="btn-text" data-act="spielZurueck">← Zurück</button>
      <div class="rune-uhr${S.guthaben < 60 ? ' knapp' : ''}" id="uhr"><span class="uhr-ring"></span><span id="spielzeit">${L.formatZeit(S.guthaben)}</span></div>
      <span class="spiel-knoepfe"><button class="btn-text klein" data-act="spielauswahl">Spiele</button><button class="anl-knopf" data-act="anleitung" aria-label="So geht's">?</button></span>
    </header>
    <div class="km-huelle" id="ss-huelle"></div>
    <div class="km-overlay" id="spiel-overlay"></div>
  </div>`;
  ss = steinschieberStarten($id('ss-huelle'), {
    stand: S.steinschieber,
    sichern: (st) => { S.steinschieber = st; sichern(); },
    melden: (typ, daten) => { protokoll(S, typ, daten); sichern(); },
    darfLaufen: spielDarfLaufen
  });
  overlayPruefen();
  anleitungErstmals('steinschieber');
}

// ---------- Runenfall (zweites freischaltbares Spiel, Logik in runenfall.js / runenfall-ui.js) ----------

// ---------- Weitere freischaltbare Spiele als Bausteine (gleiche Schnittstelle: starten, beenden, anhalten, stand, ruht) ----------

const MODUL_SPIELE = {
  runengruft: { starten: runengruftStarten, feld: 'runengruft', extra: () => runengruftOpt(), ende: (k) => ({ etage: (k.etage || 0) + 1, stufe: k.helden && k.helden[0] ? k.helden[0].stufe : 1, geheimnisse: Object.values(k.gefunden || {}).reduce((n, a) => n + (Array.isArray(a) ? a.length : 0), 0), geschafft: (k.geschafftBis ?? -1) + 1 }) },
  runenreihen: { starten: runenreihenStarten, feld: 'runenreihen', ende: (k) => ({ punkte: k.punkte || 0, stufe: k.stufe || 1, zuege: k.zuege || 0, rekord: k.rekord || 0 }) },
  hoehlenkarte: { starten: hoehlenkarteStarten, feld: 'hoehlenkarte', ende: (k) => ({ groesse: k.groesse || null, offen: Array.isArray(k.offen) ? k.offen.filter(Boolean).length : (k.offen || 0), zurueck: k.zurueck || 0, tipps: k.tipps || 0 }) },
  runenbrecher: { starten: runenbrecherStarten, feld: 'runenbrecher', ende: (k) => ({ punkte: k.punkte || 0, level: (k.level || 0) + 1, hoechstes: (k.hoechstes || 0) + 1 }) },
  jadeschlange: { starten: jadeschlangeStarten, feld: 'jadeschlange', ende: (k) => ({ punkte: k.punkte || 0, laenge: Array.isArray(k.schlange) ? k.schlange.length : (k.laenge || 0), stufe: k.stufe || 1, kristalle: k.kristalle || 0, rekord: k.rekord || 0 }) }
};

// ---------- Anleitungen („So geht's“) ----------

const anleitungOffen = () => !!document.getElementById('anleitung');
const spielDarfLaufen = () => S.guthaben > 0 && ansicht === 'spiel' && !document.querySelector('#spiel-overlay .overlay') && !anleitungOffen();

function anleitungZeigen(id, seite = 0) {
  const a = ANLEITUNGEN[id];
  if (!a) return;
  let el = document.getElementById('anleitung');
  if (!el) { el = document.createElement('div'); el.id = 'anleitung'; el.className = 'anleitung'; document.body.appendChild(el); }
  const n = a.seiten.length, p = a.seiten[seite];
  el.dataset.id = id; el.dataset.seite = seite;
  el.innerHTML = `<div class="anl-box" role="dialog" aria-modal="true" aria-label="So geht ${esc(a.titel)}">
    <div class="anl-kopf"><span class="anl-titel">So geht ${esc(a.titel)}</span><button class="anl-zu" data-act="anleitungZu" aria-label="Schließen">✕</button></div>
    <div class="anl-seite">${p.bild}<div class="anl-text">${p.text.map(x => `<p>${esc(x)}</p>`).join('')}</div></div>
    <div class="anl-punkte">${a.seiten.map((_, i) => `<i class="${i === seite ? 'an' : ''}"></i>`).join('')}</div>
    <div class="anl-knoepfe">
      ${seite > 0 ? '<button class="anl-neben" data-act="anleitungZurueck">Zurück</button>' : '<span></span>'}
      ${seite < n - 1 ? '<button class="anl-haupt" data-act="anleitungWeiter">Weiter</button>' : '<button class="anl-haupt" data-act="anleitungZu">Los geht\'s!</button>'}
    </div></div>`;
  // Wischen blättert
  if (!el._wisch) {
    el._wisch = true;
    let x0 = null;
    el.addEventListener('pointerdown', (e) => { x0 = e.clientX; });
    el.addEventListener('pointerup', (e) => {
      if (x0 == null) return;
      const dx = e.clientX - x0; x0 = null;
      const s0 = Number(el.dataset.seite), m = ANLEITUNGEN[el.dataset.id].seiten.length;
      if (dx < -50 && s0 < m - 1) anleitungZeigen(el.dataset.id, s0 + 1);
      if (dx > 50 && s0 > 0) anleitungZeigen(el.dataset.id, s0 - 1);
    });
  }
}

function anleitungSchliessen() {
  const el = document.getElementById('anleitung');
  if (!el) return;
  const id = el.dataset.id;
  el.remove();
  S.anleitungen = { ...(S.anleitungen || {}), [id]: true };
  sichern();
}

// Beim ersten Öffnen eines Spiels die Anleitung zeigen
function anleitungErstmals(id) {
  if (!(S.anleitungen && S.anleitungen[id])) anleitungZeigen(id);
}

function zeigeModulSpiel(id) {
  const m = MODUL_SPIELE[id];
  setzeAnsicht('spiel');
  S.letztesSpiel = id;
  if (S.serie.pos) { protokoll(S, 'serie_ende', { laenge: S.serie.pos }); S.serie.pos = 0; }
  if (spielSitzung && spielSitzung.art !== id) spielBeenden();
  if (!spielSitzung) {
    spielSitzung = { start: Date.now(), sekunden: 0, art: id };
    protokoll(S, 'spiel_start', { guthaben: S.guthaben, spiel: id, test: (id === 'runengruft' ? !RGF.etageFrei(SP.splitterVon(S.splitter), 0) : !SP.istFrei(SP.splitterVon(S.splitter), id)) || undefined });
  }
  sichern();
  $app.innerHTML = `
  <div class="screen spiel-screen kristallmine-screen modul-${id}">
    <header class="topbar spiel-kopf">
      <button class="btn-text" data-act="spielZurueck">← Zurück</button>
      <div class="rune-uhr${S.guthaben < 60 ? ' knapp' : ''}" id="uhr"><span class="uhr-ring"></span><span id="spielzeit">${L.formatZeit(S.guthaben)}</span></div>
      <span class="spiel-knoepfe"><button class="btn-text klein" data-act="spielauswahl">Spiele</button><button class="anl-knopf" data-act="anleitung" aria-label="So geht's">?</button></span>
    </header>
    <div class="km-huelle" id="modul-huelle"></div>
    <div class="km-overlay" id="spiel-overlay"></div>
  </div>`;
  ms = { id, spiel: m.starten($id('modul-huelle'), {
    stand: S[m.feld],
    sichern: (st) => { S[m.feld] = st; sichern(); },
    melden: (typ, daten) => { protokoll(S, typ, daten); sichern(); },
    darfLaufen: spielDarfLaufen,
    ...(m.extra ? m.extra() : {})
  }) };
  overlayPruefen();
  anleitungErstmals(id);
}

function zeigeRunenfallSpiel() {
  setzeAnsicht('spiel');
  S.letztesSpiel = 'runenfall';
  if (S.serie.pos) { protokoll(S, 'serie_ende', { laenge: S.serie.pos }); S.serie.pos = 0; }
  if (spielSitzung && spielSitzung.art !== 'runenfall') spielBeenden();
  if (!spielSitzung) {
    spielSitzung = { start: Date.now(), sekunden: 0, art: 'runenfall' };
    protokoll(S, 'spiel_start', { guthaben: S.guthaben, spiel: 'runenfall', test: !SP.istFrei(SP.splitterVon(S.splitter), 'runenfall') || undefined });
  }
  sichern();
  $app.innerHTML = `
  <div class="screen spiel-screen kristallmine-screen">
    <header class="topbar spiel-kopf">
      <button class="btn-text" data-act="spielZurueck">← Zurück</button>
      <div class="rune-uhr${S.guthaben < 60 ? ' knapp' : ''}" id="uhr"><span class="uhr-ring"></span><span id="spielzeit">${L.formatZeit(S.guthaben)}</span></div>
      <span class="spiel-knoepfe"><button class="btn-text klein" data-act="spielauswahl">Spiele</button><button class="anl-knopf" data-act="anleitung" aria-label="So geht's">?</button></span>
    </header>
    <div class="km-huelle" id="rn-huelle"></div>
    <div class="km-overlay" id="spiel-overlay"></div>
  </div>`;
  rn = runenfallStarten($id('rn-huelle'), {
    stand: S.runenfall,
    sichern: (st) => { S.runenfall = st; sichern(); },
    melden: (typ, daten) => { protokoll(S, typ, daten); sichern(); },
    darfLaufen: spielDarfLaufen
  });
  overlayPruefen();
  anleitungErstmals('runenfall');
}

function runenfeldNeu() {
  if (S.bloecke) protokoll(S, 'spiel_neu', { spiel: 'runenfeld', altePunkte: S.bloecke.punkte });
  S.bloecke = { ...B.neuesSpiel(), rekord: (S.bloecke && S.bloecke.rekord) || 0 };
  sichern();
  const o = $id('spiel-overlay'); if (o) o.innerHTML = '';
  rfFeldZeichnen(); rfAblageZeichnen(); anzeigeRunenfeld(); overlayPruefen();
}

function anzeigeRunenfeld() {
  const p = $id('punkte'); if (p) p.textContent = S.bloecke.punkte;
  const r = $id('rekord'); if (r) r.textContent = S.bloecke.rekord || 0;
}

// farbenAlt: Farben gerade abgeräumter Felder, damit sie noch kurz aufleuchten
function rfFeldZeichnen(markieren = {}, farbenAlt = {}) {
  const brett = $id('rf-brett');
  if (!brett) return;
  const f = S.bloecke.feld;
  brett.querySelectorAll('.rf-zelle').forEach((z, i) => {
    const farbe = f[i] || farbenAlt[i] || 0;
    z.className = 'rf-zelle' + (farbe ? ` voll rf${farbe}` : '') + (markieren[i] ? ' ' + markieren[i] : '');
  });
}

function formHtml(t, gross = 0) {
  const f = B.FORMEN.find(x => x.name === t.form);
  const zellen = f.zellen.map(([r, c]) => `<span class="rf-stein rf${t.farbe}" style="grid-row:${r + 1};grid-column:${c + 1}"></span>`).join('');
  const groesse = gross ? `width:${f.breite * gross}px;height:${f.hoehe * gross}px;` : '';
  return `<span class="rf-form" style="grid-template-columns:repeat(${f.breite},1fr);grid-template-rows:repeat(${f.hoehe},1fr);--b:${f.breite};--h:${f.hoehe};${groesse}">${zellen}</span>`;
}

function rfAblageZeichnen() {
  const ab = $id('rf-ablage');
  if (!ab) return;
  ab.innerHTML = S.bloecke.teile.map((t, nr) => {
    if (!t) return '<div class="rf-platz leer"></div>';
    const passt = B.irgendwoPassend(S.bloecke.feld, t);
    return `<div class="rf-platz"><div class="rf-teil${passt ? '' : ' passt-nicht'}" data-nr="${nr}" role="button" aria-label="Form ${nr + 1}">${formHtml(t)}</div></div>`;
  }).join('');
}

function rfZiehenEinrichten() {
  const ab = $id('rf-ablage');
  if (!ab) return;
  ab.addEventListener('pointerdown', (e) => {
    // Ganzer Platz mit Umrandung zählt, nicht nur die Form selbst (kleine Formen sind schwer zu treffen)
    const platz = e.target.closest('.rf-platz');
    const el = platz && platz.querySelector('.rf-teil');
    if (!el || RF || document.querySelector('#spiel-overlay .overlay') || S.guthaben <= 0) return;
    const nr = Number(el.dataset.nr), t = S.bloecke.teile[nr];
    if (!t) return;
    e.preventDefault();
    const rect = $id('rf-brett').getBoundingClientRect();
    const zelle = rect.width / B.N;
    const f = B.FORMEN.find(x => x.name === t.form);
    const geist = document.createElement('div');
    geist.className = 'rf-geist';
    document.querySelector('.spiel-screen').appendChild(geist);
    // Maßstab messen: Bei vergrößerter Darstellung (Desktop-Modus, zoom) sind Bildschirm- und Seitenpixel verschieden
    geist.style.transform = 'translate(0px, 0px)';
    geist.innerHTML = '<span style="display:block;width:100px;height:100px"></span>';
    const r0 = geist.getBoundingClientRect();
    geist.style.transform = 'translate(100px, 100px)';
    const r1 = geist.getBoundingClientRect();
    const q = (r1.left - r0.left) / 100 || 1;   // Bildschirmpixel pro Seitenpixel bei Verschiebung
    const g = r0.width / 100 || 1;              // Bildschirmpixel pro Seitenpixel bei Größe
    geist.innerHTML = formHtml(t, zelle / g);
    // Die Form schwebt über dem Finger, damit man sie sieht
    RF = { nr, t, f, el, geist, zelle, q, x0: r0.left, y0: r0.top, abstand: Math.min(90 * g, zelle * 1.6), ziel: null, id: e.pointerId };
    el.classList.add('gezogen');
    try { platz.setPointerCapture(e.pointerId); } catch (err) { /* egal */ }
    rfBewegen(e);
  });
  ab.addEventListener('pointermove', (e) => { if (RF && e.pointerId === RF.id) { e.preventDefault(); rfBewegen(e); } });
  const ende = (e) => { if (RF && e.pointerId === RF.id) rfLoslassen(); };
  ab.addEventListener('pointerup', ende);
  ab.addEventListener('pointercancel', ende);
}

function rfBewegen(e) {
  const { f, geist, zelle } = RF;
  const x = e.clientX - f.breite * zelle / 2;
  const y = e.clientY - f.hoehe * zelle - RF.abstand;
  geist.style.transform = `translate(${(x - RF.x0) / RF.q}px, ${(y - RF.y0) / RF.q}px)`;
  const rect = $id('rf-brett').getBoundingClientRect();
  const c = Math.round((x - rect.left) / zelle), r = Math.round((y - rect.top) / zelle);
  const markieren = {};
  RF.ziel = null;
  if (B.passt(S.bloecke.feld, RF.t, r, c)) {
    RF.ziel = [r, c];
    const erg = B.legen(S.bloecke.feld, RF.t, r, c);
    for (const i of erg.gelegt) markieren[i] = `vorschau rf${RF.t.farbe}`;
    for (const i of erg.geloescht) markieren[i] = (markieren[i] ? markieren[i] + ' ' : '') + 'wird-frei';
  } else {
    // Passt hier nicht: Umriss trotzdem zeigen, nur anders (gestrichelt, belegte Felder glühen)
    for (const [dr, dc] of f.zellen) {
      const rr = r + dr, cc = c + dc;
      if (rr < 0 || cc < 0 || rr >= B.N || cc >= B.N) continue;
      const i = rr * B.N + cc;
      markieren[i] = S.bloecke.feld[i] ? 'stoesst' : 'geht-nicht';
    }
  }
  geist.classList.toggle('ungueltig', !RF.ziel && Object.keys(markieren).length > 0);
  rfFeldZeichnen(markieren);
}

// ---------- Runenfeld: Effekte ----------

function rfEffekte(z) {
  const brett = $id('rf-brett');
  if (!brett || ruhig()) return;
  const zelleEl = (i) => brett.querySelector(`.rf-zelle[data-i="${i}"]`);
  const weg = (el, ms) => setTimeout(() => el.remove(), ms);
  // Lichtstrahl über jede abgeräumte Reihe und Spalte
  z.reihen.forEach((r, k) => {
    const a = zelleEl(r * B.N);
    const d = document.createElement('div');
    d.className = 'rf-strahl waag' + (z.kombo >= 2 ? ' gold' : '');
    d.style.top = a.offsetTop + 'px'; d.style.height = a.offsetHeight + 'px';
    d.style.animationDelay = k * 60 + 'ms';
    brett.appendChild(d); weg(d, 900);
  });
  z.spalten.forEach((c, k) => {
    const a = zelleEl(c);
    const d = document.createElement('div');
    d.className = 'rf-strahl senk' + (z.kombo >= 2 ? ' gold' : '');
    d.style.left = a.offsetLeft + 'px'; d.style.width = a.offsetWidth + 'px';
    d.style.animationDelay = (z.reihen.length + k) * 60 + 'ms';
    brett.appendChild(d); weg(d, 900);
  });
  // Funken aus den abgeräumten Steinen
  const felder = z.geloescht.slice().sort(() => Math.random() - 0.5).slice(0, 28);
  for (const i of felder) {
    const a = zelleEl(i);
    for (let n = 0; n < 2; n++) {
      const d = document.createElement('div');
      d.className = `rf-funke rf${z.farben[i] || 1}`;
      d.style.left = a.offsetLeft + a.offsetWidth / 2 + 'px';
      d.style.top = a.offsetTop + a.offsetHeight / 2 + 'px';
      const winkel = Math.random() * Math.PI * 2, weite = 30 + Math.random() * 60;
      d.style.setProperty('--dx', Math.cos(winkel) * weite + 'px');
      d.style.setProperty('--dy', Math.sin(winkel) * weite - 20 + 'px');
      d.style.animationDelay = Math.random() * 120 + 'ms';
      brett.appendChild(d); weg(d, 900);
    }
  }
  // Viele Linien auf einmal: das Feld bebt
  const rahmen = $id('rahmen');
  if (rahmen && z.linien >= 2) { rahmen.classList.remove('beben'); void rahmen.offsetWidth; rahmen.classList.add('beben'); }
  // Leeres Feld: alles leuchtet golden auf
  if (z.feldLeer) {
    const d = document.createElement('div');
    d.className = 'rf-leer-blitz';
    brett.appendChild(d); weg(d, 1400);
  }
}

// Rahmen glüht stärker, je länger die Kombo läuft
function rfGlut() {
  const rahmen = $id('rahmen');
  if (rahmen) rahmen.style.setProperty('--glut', Math.min(1, (S.bloecke.kombo || 0) * 0.25));
}

// Landeplatz: kurzer Lichtring um die gelegte Form
function rfLandung(gelegt) {
  const brett = $id('rf-brett');
  if (!brett || ruhig()) return;
  for (const i of gelegt) {
    const a = brett.querySelector(`.rf-zelle[data-i="${i}"]`);
    const d = document.createElement('div');
    d.className = 'rf-ring';
    d.style.left = a.offsetLeft + 'px'; d.style.top = a.offsetTop + 'px';
    d.style.width = a.offsetWidth + 'px'; d.style.height = a.offsetHeight + 'px';
    brett.appendChild(d); setTimeout(() => d.remove(), 500);
  }
}

function rfLoslassen() {
  const { nr, el, geist, ziel } = RF;
  geist.remove();
  el.classList.remove('gezogen');
  RF = null;
  if (ziel) rfLegen(nr, ziel[0], ziel[1]);
  else rfFeldZeichnen();
}

function rfLegen(nr, r, c) {
  const z = B.zug(S.bloecke, nr, r, c);
  if (!z) return rfFeldZeichnen();
  const rekordVorher = S.bloecke.rekord || 0;
  S.bloecke = { ...z.stand, rekord: Math.max(rekordVorher, z.stand.punkte) };
  // Erst kurz die abgeräumten Felder aufleuchten lassen, dann leeren
  const markieren = {};
  for (const i of z.gelegt) markieren[i] = 'neu';
  if (z.geloescht.length && !ruhig()) {
    for (const i of z.geloescht) markieren[i] = 'blitz';
    rfFeldZeichnen(markieren, z.farben);
    setTimeout(() => rfFeldZeichnen(), 340);
  } else rfFeldZeichnen(markieren);
  rfAblageZeichnen();
  anzeigeRunenfeld();
  punktePop(z.plus);
  rfLandung(z.gelegt);
  if (z.linien) rfEffekte(z);
  rfGlut();
  if (z.linien) {
    const rahmen = $id('rahmen');
    if (rahmen && !ruhig()) { rahmen.classList.remove('entfacht'); void rahmen.offsetWidth; rahmen.classList.add('entfacht'); }
    if (z.feldLeer) schwebeText('Feld leer!', 'meilenstein', 1600);
    else if (z.kombo >= 2) schwebeText(`Kombo ×${z.kombo}`, 'gold');
    else if (z.linien >= 2) schwebeText(`${z.linien} Linien`, '');
  }
  if (S.bloecke.punkte > rekordVorher && rekordVorher > 0 && S.bloecke.punkte - z.plus <= rekordVorher) schwebeText('Neuer Rekord', 'kette', 1400);
  if (z.vorbei) protokoll(S, 'spiel_vorbei', { spiel: 'runenfeld', punkte: S.bloecke.punkte });
  sichern();
  overlayPruefen();
}

// ============ Elternbereich ============

function elternZugang() {
  if (!S.einstellungen.pin) {
    oeffneModal(`<div class="pin-form"><h2 class="modal-titel">Elternbereich einrichten</h2>
      <p>Lege einen PIN fest (4 bis 8 Ziffern). Damit kommst du später in den Elternbereich: Logo 2 Sekunden gedrückt halten.</p>
      <input id="pin1" type="password" inputmode="numeric" pattern="[0-9]*" autocomplete="off" placeholder="PIN">
      <input id="pin2" type="password" inputmode="numeric" pattern="[0-9]*" autocomplete="off" placeholder="PIN wiederholen">
      <p class="fehler-text" id="pin-fehler"></p>
      <button class="btn btn-haupt" data-act="pinSetzen">Speichern</button></div>`);
  } else {
    oeffneModal(`<div class="pin-form"><h2 class="modal-titel">Elternbereich</h2>
      <input id="pin" type="password" inputmode="numeric" pattern="[0-9]*" autocomplete="off" placeholder="PIN">
      <p class="fehler-text" id="pin-fehler"></p>
      <button class="btn btn-haupt" data-act="pinPruefen">Öffnen</button></div>`);
  }
  setTimeout(() => { const i = document.querySelector('#modal input'); if (i) i.focus(); }, 50);
}

function zusammenfassung(tage = 7) {
  const grenze = Date.now() - tage * 86400000;
  const proThema = {};
  let aufgaben = 0, erst = 0, loesung = 0, teil = 0, verlassen = 0, hinweise = 0, spielSek = 0, rechnerNutzung = 0, schnell = 0;
  const fehler = {};
  for (const e of S.log) {
    if (new Date(e.t).getTime() < grenze) continue;
    const th = e.thema && (proThema[e.thema] || (proThema[e.thema] = { aufgaben: 0, erst: 0, zweit: 0, teil: 0, loesung: 0, hinweise: 0 }));
    if (e.typ === 'aufgabe_ende') {
      aufgaben++; th.aufgaben++; th[e.ergebnis]++;
      if (L.erstZaehlt(e)) erst++;
      if (e.ergebnis === 'loesung') loesung++;
      if (e.ergebnis === 'teil') teil++;
      if (e.hinweise && e.hinweise.length) th.hinweise++;
    }
    if (e.typ === 'versuch' && e.fehler) fehler[e.fehler] = (fehler[e.fehler] || 0) + 1;
    if (e.typ === 'versuch' && e.schnell && !e.richtig) schnell++;
    if (e.typ === 'verlassen') verlassen++;
    if (e.typ === 'hinweis' || e.typ === 'hinweis_kurz') hinweise++;
    if (e.typ === 'spiel_ende') spielSek += e.sekunden || 0;
    if (e.typ === 'rechner') rechnerNutzung++;
  }
  return { tage, aufgaben, erst, loesung, teil, verlassen, hinweise, spielSek, rechnerNutzung, schnellFalsch: schnell, fehler, proThema };
}



function testFokusHtml() {
  const f = testFokus();
  // Aus: nur der Schalter. Die Aufgaben kommen wie beim Schüler (normale Mischung).
  if (!f) return `<div class="fokus-box">
    <label class="schalter-zeile"><input type="checkbox" data-act="testFokusAn"><span><b>Gezielt testen</b><br><span class="gedaempft klein">Aus: Du bekommst die Aufgaben so, wie ${testAls() ? esc(ordnerName(testAls())) : 'mit deinen eigenen Einstellungen'} sie bekommt.</span></span></label>
  </div>`;
  const thema = f.thema;
  const opt = [...L.THEMEN, ...(fsDa() ? ['formelsammlung'] : [])].map(t => `<option value="${t}"${t === thema ? ' selected' : ''}>${esc(THEMA_NAMEN[t] || t)}</option>`).join('');
  const quellen = testAuswahl(thema).map(q => `Stufe ${q.st}: ${q.gen ? 'Baukasten' : ''}${q.gen && q.pool ? ' + ' : ''}${q.pool ? `${q.pool} aus dem Pool` : ''}${!q.gen && !q.pool ? 'keine Aufgaben' : ''}`).join(' · ');
  return `<div class="fokus-box an">
    <label class="schalter-zeile"><input type="checkbox" checked data-act="testFokusAus"><span><b>Gezielt testen ist AN</b><br><span class="klein">Es kommen nur Aufgaben aus diesem Bereich und dieser Stufe. Ausschalten = wieder wie beim Schüler.</span></span></label>
    <label class="feld-label">Bereich<select id="t-thema">${opt}</select></label>
    <div class="test-als">${[1, 2, 3].map(st => `<button class="btn btn-klein${f.stufe === st ? ' btn-haupt' : ''}" data-act="testFokus" data-st="${st}">Stufe ${st}</button>`).join('')}</div>
    <p class="klein gedaempft">${esc(quellen)}</p>
    <p class="klein">Jetzt: <b>${esc(THEMA_NAMEN[f.thema])} · Stufe ${f.stufe}</b>. Stufen der Baukästen ändern sich dabei nicht.</p>
  </div>`;
}

function zeigeEltern(meldung = '') {
  setzeAnsicht('eltern');
  const fern = (S.fern && S.fern.version) > 0;
  const z = zusammenfassung(7);
  const quote = z.aufgaben ? Math.round(z.erst / z.aufgaben * 100) : 0;
  const themenZeilen = Object.entries(z.proThema).filter(([, v]) => v.aufgaben).map(([k, v]) =>
    `<tr><td>${esc(THEMA_NAMEN[k] || k)}</td><td>${v.aufgaben}</td><td>${Math.round(v.erst / v.aufgaben * 100)} %</td><td>${v.loesung}</td><td>${v.hinweise}</td></tr>`).join('');
  const fehlerZeilen = Object.entries(z.fehler).sort((a, b) => b[1] - a[1]).map(([k, v]) => `<li>${esc(FEHLER_NAMEN[k] || k)}: <b>${v}</b></li>`).join('');
  const letzte = S.log.filter(e => e.typ === 'aufgabe_ende').slice(-8).reverse().map(e =>
    `<li><span class="erg erg-${e.ergebnis}">${e.ergebnis === 'erst' ? '1. Versuch' : e.ergebnis === 'zweit' ? '2. Versuch' : e.ergebnis === 'teil' ? 'Teil-Lösung' : 'Lösungsweg'}</span> ${esc(THEMA_NAMEN[e.thema] || e.thema)} · ${esc(e.id)}${e.verlassen ? ' · App verlassen' : ''}</li>`).join('');
  const optThema = L.THEMEN.map(t => `<option value="${t}"${t === S.einstellungen.thema ? ' selected' : ''}>${esc(THEMA_NAMEN[t])}</option>`).join('');
  const stunden = (sel) => Array.from({ length: 25 }, (_, h) => `<option value="${h}"${h === sel ? ' selected' : ''}>${h}:00</option>`).join('');
  const standalone = window.matchMedia('(display-mode: standalone)').matches || window.navigator.standalone;
  $app.innerHTML = `
  <div class="screen eltern">
    <header class="topbar"><button class="btn-text" data-act="start">← Zurück</button><h2 class="eltern-titel">Elternbereich</h2><span></span></header>
    ${meldung ? `<div class="meldung ok">${meldung}</div>` : ''}
    <section class="karte">
      <h3>Letzte 7 Tage</h3>
      <div class="kennzahlen">
        <div><b>${z.aufgaben}</b><span>Aufgaben</span></div>
        <div><b>${quote} %</b><span>im 1. Versuch</span></div>
        ${z.teil ? `<div><b>${z.teil}</b><span>Teil-Lösung</span></div>` : ''}
        <div><b>${z.loesung}</b><span>Lösungsweg nötig</span></div>
        <div><b>${L.formatMinuten(z.spielSek).replace(' Min.', '')}</b><span>Min. gespielt</span></div>
        <div><b>${z.hinweise}</b><span>Hinweise geöffnet</span></div>
        <div><b>${z.verlassen}</b><span>App verlassen</span></div>
      </div>
      ${themenZeilen ? `<table class="tabelle"><thead><tr><th>Thema</th><th>Aufg.</th><th>1. Vers.</th><th>Lösung</th><th>mit Hinweis</th></tr></thead><tbody>${themenZeilen}</tbody></table>` : '<p class="gedaempft">Noch keine Aufgaben gemacht.</p>'}
      ${fehlerZeilen ? `<h4>Häufige Fehler</h4><ul class="liste">${fehlerZeilen}</ul>` : ''}
      ${z.schnellFalsch ? `<p class="gedaempft">Auffällig schnelle falsche Antworten bei Textaufgaben: <b>${z.schnellFalsch}</b></p>` : ''}
      ${letzte ? `<h4>Zuletzt</h4><ul class="liste klein">${letzte}</ul>` : ''}
    </section>

    <section class="karte">
      <h3>Schwierigkeit der Baukästen</h3>
      <p class="gedaempft klein">Steigt nach 3 richtigen Aufgaben im 1. Versuch, sinkt nach einem Lösungsweg. ${fern ? 'Ändern geht in der Eltern-App.' : 'Du kannst sie auch selbst ändern.'}</p>
      <div class="stufen-liste">${Object.keys(GEN_NAMEN).map(g => fern
        ? `<div class="stufen-zeile"><span>${esc(GEN_NAMEN[g])}</span><b>Stufe ${genStufe(g)}</b></div>`
        : `<div class="stufen-zeile"><span>${esc(GEN_NAMEN[g])}</span><span class="stufen-knoepfe"><button class="btn btn-klein" data-act="genStufe" data-g="${g}" data-d="-1" aria-label="leichter">−</button><b>Stufe ${genStufe(g)}</b><button class="btn btn-klein" data-act="genStufe" data-g="${g}" data-d="1" aria-label="schwerer">+</button></span></div>`).join('')}</div>
    </section>

    <section class="karte">
      <h3>Testgerät</h3>
      <label class="schalter-zeile"><input type="checkbox" id="u-test" data-act="testgeraet" ${S.upload.testgeraet ? 'checked' : ''}><span><b>Dieses Handy ist ein Testgerät</b><br><span class="gedaempft klein">Es werden keine Lerndaten übertragen. Exporte werden als Test markiert.</span></span></label>
      ${S.upload.testgeraet && S.upload.token ? `
      <h4>Testen als</h4>
      <p class="gedaempft klein">Übernimmt Aufgabenpaket und Einstellungen eines Schülers aus der Eltern-App. Bei ihm wird nichts verändert.</p>
      ${testSchueler ? `<div class="test-als">${[null, ...testSchueler].map(o => `<button class="btn btn-klein${(testAls() || null) === o ? ' btn-haupt' : ''}" data-act="testAls" data-o="${esc(o || '')}">${o ? esc(ordnerName(o)) : 'Eigene Einstellungen'}</button>`).join('')}</div>`
        : '<button class="btn btn-klein" data-act="testSchueler">Schüler laden</button>'}
      <p class="klein">Jetzt: <b>${testAls() ? esc(ordnerName(testAls())) : 'eigene Einstellungen'}</b>${paketKurz() ? ` · ${esc(paketKurz())}` : ''}</p>` : ''}
      ${S.upload.testgeraet ? testFokusHtml() : ''}
    </section>

    <section class="karte">
      <h3>Automatische Übertragung</h3>
      ${S.upload.testgeraet ? '<p class="meldung">Testgerät: Übertragung ist ausgeschaltet.</p>' : ''}
      ${S.upload.token ? `
        <p>Repo: <b>${esc(S.upload.repo)}</b> · Ordner: <b>daten/${esc(nutzerOrdner())}</b> · Schlüssel endet auf …${esc(S.upload.token.slice(-4))}</p>
        <p class="gedaempft klein">Letzte Übertragung: ${S.upload.letzter ? new Date(S.upload.letzter).toLocaleString('de-DE') : 'noch keine'}</p>
        ${S.upload.fehler ? `<p class="fehler-text">${esc(S.upload.fehler)}</p>` : ''}
        <div class="knopf-reihe"><button class="btn btn-haupt" data-act="syncJetzt">Jetzt übertragen</button><button class="btn" data-act="syncAus">Ausschalten</button></div>
        <button class="btn-text klein" data-act="qrScannen">Neu einrichten mit QR-Code</button>
      ` : `
        <p>Die Lerndaten werden automatisch in ein privates GitHub-Repo übertragen. Dafür einmal Repo und Zugangsschlüssel eintragen.</p>
        <label class="feld-label">Repo (Besitzer/Name)<input id="u-repo" type="text" value="${esc(S.upload.repo || '')}" placeholder="name/LearningToolsTracking" autocomplete="off" autocapitalize="off" spellcheck="false"></label>
        <label class="feld-label">Zugangsschlüssel<input id="u-token" type="password" placeholder="github_pat_…" autocomplete="off" autocapitalize="off" spellcheck="false"></label>
        <p class="fehler-text" id="u-fehler"></p>
        <button class="btn btn-haupt" data-act="syncSpeichern">Speichern und testen</button>
        <p class="gedaempft klein">Einfacher: In der Eltern-App unter Einstellungen einen QR-Code zeigen lassen und hier scannen.</p>
        <button class="btn" data-act="qrScannen">QR-Code scannen</button>
      `}
    </section>

    ${S.upload.token && !S.upload.testgeraet ? `<section class="karte">
      <h3>Spielstand online</h3>
      <p>Spielzeit, Spielstände und Fortschritt werden unter dem Namen <b>${esc(S.einstellungen.name)}</b> gesichert. Der Stand auf dem Server gilt immer: Ist dort ein neuerer Stand (z. B. von einem anderen Gerät), wird er übernommen. Nach dem Neu-Einrichten kommt alles mit dem gleichen Namen zurück.</p>
      <p class="gedaempft klein">Zuletzt gesichert: ${S.upload.standOnline && S.upload.standOnline.gespeichert ? new Date(S.upload.standOnline.gespeichert).toLocaleString('de-DE') + (S.upload.standOnline.geraetId && S.upload.standOnline.geraetId !== S.geraetId ? ' (von einem anderen Gerät)' : '') : 'noch nicht'}</p>
      ${S.upload.standFehler ? `<p class="fehler-text">${esc(S.upload.standFehler)}</p>` : ''}
      <div class="knopf-reihe"><button class="btn" data-act="standSichernJetzt">Jetzt sichern</button><button class="btn" data-act="standLaden">Online-Stand laden</button></div>
    </section>` : ''}

    <section class="karte">
      <h3>Alles neu laden</h3>
      <p class="gedaempft klein">Lädt die App frisch vom Server. Hilft, wenn etwas Altes hängen bleibt. Fortschritt und Einrichtung bleiben.</p>
      <button class="btn" data-act="allesNeu">Alles neu laden</button>
    </section>

    <section class="karte">
      <h3>Daten senden</h3>
      <p>Die Datei enthält jeden Versuch. Lade sie im Claude-Projekt hoch, dann werden die Aufgaben angepasst.</p>
      <button class="btn btn-haupt" data-act="export">Daten exportieren</button>
      <p class="gedaempft klein">Letzter Export: ${S.letzterExport ? new Date(S.letzterExport).toLocaleString('de-DE') : 'noch nie'} · ${S.log.length} Einträge</p>
    </section>

    <section class="karte">
      <h3>Einstellungen</h3>
      ${fern ? `
      <p class="meldung">Diese Einstellungen kommen aus der Eltern-App (Stand ${new Date(S.fern.angewendet).toLocaleString('de-DE')}).</p>
      ${pakete() ? `<div class="info-zeile"><span>Pakete</span><b>${esc(S.pakete.map(p => `${p.paket.name} ${p.anteil} %${p.paket.etappen ? ` (Etappe ${p.etappe})` : ''}`).join(', '))}</b></div>` : ''}
      ${S.paket ? `<div class="info-zeile"><span>Aufgabenpaket</span><b>${esc(S.paket.name)}</b></div>
      <div class="info-zeile"><span>Mehr üben</span><b>${esc(Object.entries(gewichte()).filter(([, v]) => v === 4).map(([t]) => THEMA_NAMEN[t]).join(', ') || '–')}</b></div>
      <div class="info-zeile"><span>Aus</span><b>${esc(Object.entries(gewichte()).filter(([, v]) => v === 0).map(([t]) => THEMA_NAMEN[t]).join(', ') || '–')}</b></div>`
      : `<div class="info-zeile"><span>Übungsthema</span><b>${esc(THEMA_NAMEN[S.einstellungen.thema] || S.einstellungen.thema)}</b></div>`}
      <div class="info-zeile"><span>Geschenkte Spielzeit</span><b>${S.einstellungen.basisVon} bis ${S.einstellungen.basisBis} Uhr · ${minText(R().basisMin)}</b></div>
      <div class="info-zeile"><span>Spielzeit pro Aufgabe</span><b>${R().staffel.map(m => String(m).replace('.', ',')).join(' / ')} Min.</b></div>
      <div class="info-zeile"><span>2. Versuch / mit Rechner</span><b>${L.anteilText(R().zweit).replace('die ', '')} / ${L.anteilText(R().rechner).replace('die ', '')}</b></div>
      <div class="info-zeile"><span>Mit „Hilf mir“</span><b>${L.anteilText(R().hilfe ?? 0.5).replace('die ', '')}</b></div>
      <div class="info-zeile"><span>Freiwilliger Taschenrechner</span><b>${S.einstellungen.rechnerAngebot !== false ? 'an' : 'aus'}</b></div>
      <div class="info-zeile"><span>Lange Hinweise</span><b>${FU.langStufeInfo(S.einstellungen.langeHinweise).name}</b></div>
      ` : `
      <label class="feld-label">Übungsthema<select id="e-thema">${optThema}</select></label>
      <div class="zwei-spalten">
        <label class="feld-label">Basiszeit ab<select id="e-von">${stunden(S.einstellungen.basisVon)}</select></label>
        <label class="feld-label">bis<select id="e-bis">${stunden(S.einstellungen.basisBis)}</select></label>
      </div>`}
      <label class="feld-label">Name (Begrüßung und Ordner in den Lerndaten)<input id="e-name" type="text" value="${esc(S.einstellungen.name)}" maxlength="20" autocomplete="off"></label>
      <button class="btn btn-haupt" data-act="einstellungenSpeichern">Speichern</button>
    </section>

    <section class="karte">
      <h3>Spielzeit</h3>
      <p>Aktuell: <b>${L.formatZeit(S.guthaben)}</b></p>
      <div class="knopf-reihe">
        <button class="btn" data-act="zeitPlus" data-min="5">+5 Min.</button>
        <button class="btn" data-act="zeitPlus" data-min="15">+15 Min.</button>
        <button class="btn" data-act="zeitPlus" data-min="30">+30 Min.</button>
      </div>
    </section>

    <section class="karte">
      <h3>Aufgaben hinzufügen</h3>
      <p>JSON im Format aus <i>03-aufgabenformat-und-erstellung.md</i> einfügen (Liste oder <code>{"aufgaben": [...]}</code>).</p>
      <textarea id="e-json" rows="6" placeholder='[{"id":"app-minus-zahlen-1", …}]'></textarea>
      <div id="import-fehler"></div>
      <button class="btn btn-haupt" data-act="import">Kontrollieren und hinzufügen</button>
      <p class="gedaempft klein">Eingebaute Aufgaben: ${BASIS_AUFGABEN.length} · Hinzugefügt: ${S.extraAufgaben.length} · dazu unbegrenzt viele aus den Baukästen</p>
      ${S.extraAufgaben.length ? '<button class="btn-text klein" data-act="extraLoeschen">Hinzugefügte Aufgaben entfernen</button>' : ''}
    </section>

    <section class="karte">
      <h3>Einrichtung</h3>
      ${standalone ? '<p>Die App ist auf dem Home-Bildschirm installiert.</p>' : '<p><b>Tipp:</b> In Safari auf „Teilen“ tippen und „Zum Home-Bildschirm“ wählen. Dann startet die App wie ein eigenes Programm und funktioniert auch ohne Internet.</p>'}
      <p class="gedaempft klein">${S.upload.token ? 'Die Lerndaten werden automatisch übertragen.' : 'Alle Daten liegen nur auf diesem Handy. Bitte regelmäßig exportieren.'} Version ${APP_VERSION}</p>
      <button class="btn-text klein" data-act="pinAendern">PIN ändern</button>
    </section>
  </div>`;
}

async function exportieren() {
  const { pin, ...einstellungen } = S.einstellungen;
  const daten = {
    app: 'lernapp-2048', version: APP_VERSION, exportiertAm: new Date().toISOString(), nutzer: S.einstellungen.name, geraetId: S.geraetId, testgeraet: !!S.upload.testgeraet,
    seitLetztemExport: S.letzterExport, einstellungen, guthaben: S.guthaben, spiel: { rekord: S.spiel.rekord, maxKachel: S.spiel.maxKachel },
    zusammenfassung7Tage: zusammenfassung(7), genStufen: S.genStufen, statistik: S.statistik, log: S.log
  };
  const json = JSON.stringify(daten, null, 1);
  const name = `lernapp-daten-${nutzerOrdner()}-${L.tagKey()}.json`;
  let geteilt = false;
  try {
    for (const type of ['application/json', 'text/plain']) {
      const file = new File([json], name, { type });
      if (navigator.canShare && navigator.canShare({ files: [file] })) {
        await navigator.share({ files: [file], title: 'Lernapp-Daten' });
        geteilt = true;
        break;
      }
    }
  } catch (e) {
    if (e && e.name === 'AbortError') return; // abgebrochen
  }
  if (!geteilt) {
    const url = URL.createObjectURL(new Blob([json], { type: 'application/json' }));
    const a = document.createElement('a');
    a.href = url; a.download = name; document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 5000);
  }
  S.letzterExport = new Date().toISOString();
  protokoll(S, 'export', { eintraege: S.log.length });
  sichern();
  zeigeEltern('Daten exportiert.');
}

function importieren() {
  const roh = document.getElementById('e-json').value.trim();
  const box = document.getElementById('import-fehler');
  let liste;
  try {
    const d = JSON.parse(roh);
    liste = Array.isArray(d) ? d : Array.isArray(d.aufgaben) ? d.aufgaben : [d];
  } catch (e) {
    box.innerHTML = `<p class="fehler-text">Das ist kein gültiges JSON: ${esc(e.message)}</p>`;
    return;
  }
  const ids = new Set(alleAufgaben().map(a => a.id));
  const hinweisIds = HINWEISE.map(h => h.id);
  const fehler = [];
  for (const a of liste) {
    fehler.push(...L.kontrolliereAufgabe(a, hinweisIds, ids));
    if (a && a.id) ids.add(a.id);
  }
  if (fehler.length) {
    box.innerHTML = `<p class="fehler-text">Nichts hinzugefügt. Bitte korrigieren:</p><ul class="liste fehler-text">${fehler.slice(0, 30).map(f => `<li>${esc(f)}</li>`).join('')}</ul>`;
    return;
  }
  S.extraAufgaben.push(...liste);
  protokoll(S, 'import', { anzahl: liste.length, ids: liste.map(a => a.id) });
  sichern();
  zeigeEltern(`${liste.length} ${liste.length === 1 ? 'Aufgabe' : 'Aufgaben'} hinzugefügt.`);
}

// ============ Modal ============

// ---------- Feedback ----------
// Knopf am rechten Rand: auf Testgeräten immer, sonst wenn in der Eltern-App für das Kind eingeschaltet.
// Senden geht auch vom Testgerät (einzige Ausnahme, nur nach „Senden“). Ablage: feedback/ im Daten-Repo.
const feedbackMoeglich = () => !!(S.upload && S.upload.repo && S.upload.token && (S.upload.testgeraet || S.feedbackAn));
let FBE = null; // Entwurf { bild, foto, kontext, sendet }
function feedbackKnopfZeigen() {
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
  const kopie = (x) => { try { return x == null ? null : JSON.parse(JSON.stringify(x)); } catch (e) { return null; } };
  const a = A && A.aufgabe;
  return {
    app: APP_VERSION, zeit: new Date().toISOString(), ansicht, gestaltung: S.gestaltung || 'schrein',
    nutzer: S.einstellungen.name || null, ordner: S.einstellungen.name ? nutzerOrdner() : null,
    testgeraet: !!S.upload.testgeraet, testAls: S.upload.testAls || null, testFokus: kopie(S.testFokus) || null,
    fernVersion: (S.fern && S.fern.version) || null,
    pakete: (pakete() || []).map(p => ({ id: p.id, rolle: p.rolle, anteil: p.anteil, etappe: p.etappe ?? null })),
    geraet: {
      ua: navigator.userAgent, breite: window.innerWidth, hoehe: window.innerHeight, dpr: window.devicePixelRatio || 1,
      zoom: getComputedStyle(document.documentElement).getPropertyValue('--zoom').trim() || '1',
      homeBildschirm: !!(window.navigator.standalone || (window.matchMedia && window.matchMedia('(display-mode: standalone)').matches))
    },
    aufgabe: a ? {
      id: a.id, thema: a.thema, typ: a.typ, aufgabe: kopie(a), phase: A.phase, idx: A.idx, fertig: !!A.fertig, meldung: A.meldung || null,
      knobeln: !!A.knobeln, schritteAn: !!A.schritteAn, serienPos: A.serienPos, paket: A.paket || null, etappe: A.etappe ?? null,
      teile: kopie(A.teile), uf: kopie(A.uf)
    } : null,
    log: kopie(S.log.slice(-40))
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
  oeffneModal(`<div class="hinweis-text fb-box"><h2 class="modal-titel">Feedback</h2>
    ${e.bild ? `<img class="fb-bild" src="data:image/jpeg;base64,${e.bild}" alt="Bild der App">` : '<p class="gedaempft klein">Das Bild der App hat nicht geklappt. Du kannst ein eigenes Foto anhängen.</p>'}
    <label class="fb-label" for="fb-text">Was ist dir aufgefallen?</label>
    <textarea id="fb-text" class="fb-text" rows="4" maxlength="4000" placeholder="Zum Beispiel: Die Taste ist verdeckt.">${esc(e.text || '')}</textarea>
    <label class="btn btn-klein fb-foto-knopf">${e.foto ? '✓ Foto angehängt · ändern' : '+ Eigenes Foto anhängen'}<input type="file" id="fb-foto" accept="image/*" hidden></label>
    ${fehler ? `<p class="meldung">${esc(fehler)}</p>` : ''}
    <p class="gedaempft klein">Mit dem Text gehen das Bild und der Stand der App mit (Aufgabe, Version, Gerät).</p>
    <div class="fb-knoepfe"><button class="btn" data-act="modalZu">Abbrechen</button><button class="btn btn-haupt" data-act="feedbackSenden"${e.sendet ? ' disabled' : ''}>${e.sendet ? 'Wird gesendet …' : 'Senden'}</button></div>
  </div>`, () => { if (FBE && !FBE.sendet) FBE = null; });
}
async function feedbackFoto(input) {
  if (!FBE || !input.files || !input.files[0]) return;
  FBE.text = (document.getElementById('fb-text') || {}).value || FBE.text;
  FBE.foto = await FB.fotoVerkleinern(input.files[0]);
  feedbackZeigen(FBE.foto ? '' : 'Das Foto konnte nicht gelesen werden.');
}
async function feedbackSenden() {
  if (!FBE || FBE.sendet) return;
  FBE.text = ((document.getElementById('fb-text') || {}).value || '').trim();
  if (!FBE.text) return feedbackZeigen('Schreib kurz, was dir aufgefallen ist.');
  FBE.sendet = true; feedbackZeigen();
  try {
    const von = S.einstellungen.name ? nutzerOrdner() : 'unbekannt';
    const id = await FB.senden({ repo: S.upload.repo, token: S.upload.token }, { text: FBE.text, bild: FBE.bild, foto: FBE.foto, kontext: FBE.kontext, von });
    protokoll(S, 'feedback', { id });
    S.feedbackOffen = [...(S.feedbackOffen || []), id];
    sichern();
    FBE = null;
    oeffneModal(`<div class="hinweis-text"><h2 class="modal-titel">Danke!</h2><p>Dein Feedback ist angekommen.</p><button class="btn btn-haupt" data-act="modalZu">Schließen</button></div>`);
  } catch (err) {
    FBE.sendet = false;
    feedbackZeigen(`Senden hat nicht geklappt: ${err.message || 'Fehler'}. Versuch es gleich noch einmal.`);
  }
}

// ---------- Rückmeldung zu eigenen Tickets: Was wurde geändert? ----------
// Ist ein eigenes Ticket erledigt, zeigt der Startbildschirm einmal, was sich geändert hat (Feld fuer_kind, sonst ein allgemeiner Satz).
let rueckZuletzt = 0, rueckLaeuft = false;
async function feedbackRueckmeldungHolen() {
  const u = S.upload;
  if (rueckLaeuft || !u.token || !u.repo || !S.einstellungen.name || Date.now() - rueckZuletzt < 10 * 60 * 1000) return;
  rueckLaeuft = true; rueckZuletzt = Date.now();
  const ich = nutzerOrdner();
  try {
    // Beim ersten Mal: eigene Tickets im Daten-Repo suchen (auch solche von vor dieser Version)
    if (!Array.isArray(S.feedbackOffen)) {
      const liste = (await U.ordnerLesen(u, 'feedback')).filter(f => f.type === 'file' && /\.json$/.test(f.name));
      const eigene = [];
      for (const f of liste) {
        const t = await U.dateiLesen(u, `feedback/${f.name}`).catch(() => null);
        // Tickets der Lese-App meldet die Lese-App selbst
        if (t && t.von === ich && !String((t.kontext && t.kontext.app) || '').startsWith('Archiv') && (t.status !== 'erledigt' || t.fuer_kind)) eigene.push(t.id);
      }
      S.feedbackOffen = eigene;
    }
    for (const id of S.feedbackOffen.slice()) {
      const t = await U.dateiLesen(u, `feedback/${id}.json`).catch(() => null);
      if (!t) continue;
      if (t.status === 'erledigt') {
        S.feedbackNeu = [...(S.feedbackNeu || []), { id, text: String(t.text || '').slice(0, 300), fuerKind: String(t.fuer_kind || '').slice(0, 500) }];
        S.feedbackOffen = S.feedbackOffen.filter(x => x !== id);
        protokoll(S, 'feedback_erledigt_gemeldet', { id });
      }
    }
    sichern();
  } catch (e) { /* später noch einmal */ } finally { rueckLaeuft = false; }
  if (ansicht === 'start') feedbackRueckmeldungZeigen();
}
function feedbackRueckmeldungZeigen() {
  const neu = S.feedbackNeu || [];
  if (!neu.length || $modal.classList.contains('offen')) return;
  oeffneModal(`<div class="hinweis-text"><h2 class="modal-titel">${neu.length > 1 ? 'Deine Meldungen sind erledigt' : 'Deine Meldung ist erledigt'}</h2>
    ${neu.map(m => `<p class="gedaempft">Du hattest geschrieben: „${esc(m.text)}“</p><p>${esc(m.fuerKind || 'Wir haben uns das angesehen und es in der App geändert.')}</p>`).join('')}
    <p>Danke fürs Melden!</p><button class="btn btn-haupt" data-act="modalZu">Super</button></div>`, () => { S.feedbackNeu = []; sichern(); });
}

function oeffneModal(html, beimSchliessen = null) {
  modalSchliessen = beimSchliessen;
  // Sternzeit: normale Fenster (Fragen, Meldungen, Feedback) im Konsolen-Stil, Hinweiskarten bleiben wie sie sind
  const sz = document.body.classList.contains('sz') && /^\s*<div class="hinweis-text/.test(html);
  $modal.innerHTML = `<div class="modal-hinter" data-act="modalZu"></div><div class="modal-box${sz ? ' sz-modal' : ''}" role="dialog" aria-modal="true"><button class="modal-x" data-act="modalZu" aria-label="Schließen">✕</button>${html}</div>`;
  $modal.classList.add('offen');
}

function schliesseModal() {
  $modal.classList.remove('offen');
  $modal.innerHTML = '';
  const cb = modalSchliessen; modalSchliessen = null;
  if (cb) cb();
}

// ============ Klicks ============

const ABSCHLUSS_ACTS = ['zumSpiel', 'bzSeite', 'uebungszeit', 'beenden', 'bzTeilen'];
const ABSCHLUSS_ANTWORTEN = [['zu_leicht', 'Zu leicht'], ['passte', 'Passte'], ['schwer', 'War schwer'], ['weiss_nicht', 'Weiß nicht']];
let abschlussWeiter = null;
// Fällig: Schalter an, in dieser Sitzung mindestens eine Aufgabe fertig, noch nicht gefragt
function abschlussFaellig(act) {
  // Bildschirmzeit teilen (Wunsch Vater 15.11.): fragen, wenn seit der letzten Antwort eine Aufgabe fertig wurde
  if (act === 'bzTeilen') return bed('abschlussfrage') && (S.abschlussAufgabe || 0) > (S.abschlussAntwort || 0);
  return bed('abschlussfrage') && ansicht === 'aufgabe' && S.serie && S.serie.pos > 0 && !S.serie.gefragt && (S.serie.erledigt || 0) > 0
    && Date.now() - (S.serie.letzteAktivitaet || 0) < 20 * 60 * 1000;
}

function klick(e) {
  const el = e.target.closest('[data-act]');
  if (!el || el.disabled) return;
  const act = el.dataset.act;
  // Bogen-Zeit (Auftrag 51): vor einer neuen Aufgabe oder einem Spiel nachsehen, ob der Bogen gerade läuft
  if (BOGEN_ACTS.includes(act) && bed('bogen_sperre') && !el.dataset.bogenOk) {
    Promise.race([bogenPruefen(), new Promise(r => setTimeout(r, 4000))]).finally(() => {
      if (bogenGesperrt()) return zeigeBogenZeit();
      if (!el.isConnected) return;
      el.dataset.bogenOk = '1'; el.click(); delete el.dataset.bogenOk;
    });
    return;
  }
  // Abschlussfrage (LK-094, Okay Eltern 15.11.): am Ende einer Übungssitzung einmal „Wie war es heute?“
  if (ABSCHLUSS_ACTS.includes(act) && !el.dataset.abschlussOk && abschlussFaellig(act) && !(act === 'beenden' && A && !A.fertig)) {
    S.serie.gefragt = true;
    protokoll(S, 'abschlussfrage_gezeigt', { anlass: act, aufgaben: S.serie.erledigt || 0 }); // gezeigt − beantwortet = übersprungen
    sichern();
    abschlussWeiter = () => { if (el.isConnected) { el.dataset.abschlussOk = '1'; el.click(); delete el.dataset.abschlussOk; } else zeigeStart(); };
    oeffneModal(`<div class="hinweis-text abschluss-frage"><h2 class="modal-titel">Wie war es heute?</h2>
      <div class="abschluss-knoepfe">${ABSCHLUSS_ANTWORTEN.map(([k, t]) => `<button class="btn" data-act="abschlussAntwort" data-a="${k}">${t}</button>`).join('')}</div>
      <button class="btn-text abschluss-weiter" data-act="abschlussAntwort" data-a="">Weiter</button></div>`);
    modalSchliessen = () => { const w = abschlussWeiter; abschlussWeiter = null; if (w) w(); }; // auch ✕ geht weiter
    return;
  }
  if (act === 'abschlussAntwort') {
    const antwort = el.dataset.a || null;
    if (antwort) S.abschlussAntwort = Date.now();
    if (antwort) protokoll(S, 'abschlussfrage', { antwort, tag_lokal: L.tagKey(), app_version: APP_VERSION, geraet: S.geraetId || null });
    sichern(); schliesseModal(); // geht über modalSchliessen weiter
    return;
  }
  if (act.startsWith('tw:')) { if (!TWD) return; TWU.aktion(act.slice(3), el); return; }
  if (act === 'bogenNachsehen') { bogenPruefen(true).finally(() => { if (!bogenGesperrt()) zeigeStart(); }); return; }
  switch (act) {
    case 'aufgaben':
      if (ansicht === 'spiel') spielBeenden();
      if (twAn() && TWD && twZ().planung.status !== 'fertig' && !twZ().kc) { TWU.planung(1); break; }
      // Vor der ersten Aufgabe einer Runde fragen: Spielzeit oder Bildschirmzeit?
      // Ohne Spielzeit (Schalter pro Kind): keine Frage, es zählt Bildschirmzeit, wenn sie an ist und noch etwas geht
      if (ansicht === 'start' && !zweck && !bed('spielzeit_zeigen')) { zweck = BZ().an && BS.restSek(bzKonto(), BZ()) > 0 ? 'bild' : 'spiel'; protokoll(S, 'zweck', { zweck, grund: 'ohne_spielzeit' }); }
      if (ansicht === 'start' && BZ().an && !zweck) { zeigeWahl(); break; }
      if (!zweck) zweck = 'spiel';
      neueAufgabe(); break;
    case 'zweck':
      zweck = el.dataset.w === 'bild' && BZ().an && BS.restSek(bzKonto(), BZ()) > 0 ? 'bild' : 'spiel';
      protokoll(S, 'zweck', { zweck });
      neueAufgabe(); break;
    case 'zweckBild': zweck = 'bild'; protokoll(S, 'zweck', { zweck, grund: 'spielzeit_voll' }); neueAufgabe(); break;
    case 'bzSeite': zeigeBildschirmzeit(); break;
    case 'bzTeilen': bzTeilen(); break;
    case 'bzNeu': bzResGeoeffnet = 0; kasseRes.fehler = null; zeigeBildschirmzeit(); break;
    case 'bzAngekommen': {
      schliesseModal();
      if (kasse()) { if (S.kasse.res) bzAbgeschicktKasse(el.dataset.bild === '1', true); break; }
      const k = bzKonto();
      if (BS.kannAbschicken(k, BZ()) && k.code) bzAbgeschickt(k, el.dataset.bild === '1', true);
      break;
    }
    case 'bzNichtAngekommen': schliesseModal(); protokoll(S, 'teilen_nicht_angekommen', {}); sichern(); break;
    case 'spielen':
      zeigeSpiel(); break;
    case 'zumSpiel':
      spielStarten(letztesOffenes());
      break;
    case 'kristallmine':
      zeigeKristallmine(); break;
    case 'erfolge': erfolgeZurueck = ansicht === 'spiele' ? 'spielauswahl' : 'start'; if (ansicht === 'spiel') spielBeenden(); zeigeErfolge(); break;
    case 'spielauswahl': zeigeSpieleSeite(); break;
    case 'anleitung': anleitungZeigen(el.dataset.id || S.letztesSpiel || '2048'); break;
    case 'anleitungWeiter': { const a = document.getElementById('anleitung'); anleitungZeigen(a.dataset.id, Number(a.dataset.seite) + 1); break; }
    case 'anleitungZurueck': { const a = document.getElementById('anleitung'); anleitungZeigen(a.dataset.id, Number(a.dataset.seite) - 1); break; }
    case 'anleitungZu': anleitungSchliessen(); break;
    case 'freischalten': freischaltenJetzt(el.dataset.id); break;
    case 'kobold': koboldZeigen(0); break;
    case 'koboldWeiter': koboldZeigen(Number(el.dataset.schritt)); break;
    case 'koboldSpaeter': koboldSpaeter(); break;
    case 'koboldJa': koboldJa(); break;
    case 'neuspiel': {
      const id = el.dataset.id, sp = SP.splitterVon(S.splitter);
      if ($modal.classList.contains('offen')) { modalSchliessen = null; schliesseModal(); }
      if (sp) spielStarten(id);
      break;
    }
    case 'runenfeld':
      zeigeRunenfeld(); break;
    case 'runenfeldNeu':
      if (S.bloecke && S.bloecke.punkte > 0 && !B.spielVorbei(S.bloecke.feld, S.bloecke.teile)) {
        oeffneModal(`<h2 class="modal-titel">Neues Spiel?</h2><p>Das aktuelle Spiel ist dann weg. Deine Spielzeit bleibt.</p><div class="knopf-reihe"><button class="btn btn-haupt" data-act="runenfeldNeuJetzt">Neues Spiel</button><button class="btn" data-act="modalZu">Abbrechen</button></div>`);
      } else runenfeldNeu();
      break;
    case 'runenfeldNeuJetzt': schliesseModal(); runenfeldNeu(); break;
    case 'basis': {
      const slot = L.basisSlotJetzt(new Date(), S.einstellungen, S.basisSlot);
      if (slot && R().basisMin > 0) { S.basisSlot = slot; S.guthaben += Math.round(R().basisMin * 60); protokoll(S, 'basis', { slot }); sichern(); }
      zeigeStart(); break;
    }
    case 'start': zeigeStart(); break;
    case 'beenden':
      if (A && !A.fertig && !A.test && A.aufgabe.geschichte && !A.hilfeAngeboten && !A.textHilfe) { textHilfeAnbieten(); break; }
      beendenJetzt(); break;
    case 'textHilfeJa': textHilfeJa(); break;
    case 'textHilfeNein':
      schliesseModal();
      if (A) protokoll(S, 'text_hilfe', { id: A.aufgabe.id, angenommen: false });
      beendenJetzt(); break;
    case 'vorlesen': vorlesen(); break;
    case 'naechsterSatz': naechsterSatz(); break;
    case 'karte': karteWaehlen(Number(el.dataset.p), Number(el.dataset.k)); break;
    case 'kartenPruefen': kartenPruefen(); break;
    case 'wegTaste': wegTaste(el.dataset.k); break;
    case 'wegPruefen': wegPruefen(); break;
    case 'naechste': if (twAn() && TWD && twZ().kcErgebnis) { TWU.kcErgebnis(); break; } neueAufgabe(); break;
    case 'ueberspringen':
      protokoll(S, 'uebersprungen', { id: A.aufgabe.id });
      S.serie.pos = Math.max(0, S.serie.pos - 1);
      neueAufgabe(); break;
    case 'teilUeberspringen': {
      const t = aktuellerTeil();
      if (t && t.bonus) { t.status = 'uebersprungen'; protokoll(S, 'bonus_teil_uebersprungen', { id: A.aufgabe.id, teil: A.idx }); naechsterTeil(); }
      break;
    }
    case 'taste': tastatur(el.dataset.k); break;
    case 'schritteAn': schritteAn(false); break;
    case 'logbuch': if (ansicht === 'spiel') spielBeenden(); zeigeLogbuch(); break;
    case 'logbuchEintrag': zeigeLogbuch(el.dataset.id); break;
    case 'logbuchGelesen': {
      const st = lbStand();
      if (!st.gelesen.includes(el.dataset.id)) { st.gelesen.push(el.dataset.id); protokoll(S, 'logbuch_gelesen', { id: el.dataset.id }); sichern(); }
      if (!zweck) zweck = 'spiel';
      neueAufgabe(); break;
    }
    case 'archiv': if (ansicht === 'spiel') spielBeenden(); zeigeArchiv(); break;
    case 'archivKaufen': archivKaufen(el.dataset.id); break;
    case 'archivKaufenJa': archivKaufenJa(el.dataset.id); break;
    case 'archivOeffnen': protokoll(S, 'archiv_geoeffnet', { id: el.dataset.id }); sichern(); return; // Link öffnet selbst
    case 'uebungszeit': A = null; S.laufend = null; zeigeUebungszeit(); break;
    case 'uzTeilen': uzTeilen(); break;
    case 'zpUmschalten': {
      const t = aktuellerTeil();
      if (!t || t.art !== 'zahl' || A.phase !== 'eingabe') break;
      t.zp = !t.zp; if (!t.zp) t.e = ''; A.feld = 'z'; A.meldung = null;
      zeigeAufgabe(); break;
    }
    case 'fTaste': {
      const t = aktuellerTeil();
      if (!t || t.art !== 'formel' || A.phase !== 'eingabe') break;
      const k = el.dataset.k;
      A.meldung = null;
      if (k === '⌫') t.tokens.pop();
      else if (t.tokens.length < 30) {
        // Ziffern und Komma hängen an der Zahl davor
        const letzte = t.tokens[t.tokens.length - 1];
        if (/^[\d]$/.test(k) && letzte && /^[\d,]+$/.test(letzte)) t.tokens[t.tokens.length - 1] = letzte + k;
        else t.tokens.push(k);
      }
      zeigeAufgabe(); break;
    }
    case 'fKarte': {
      const t = aktuellerTeil();
      const i = Number(el.dataset.i);
      if (!t || t.art !== 'formel' || A.phase !== 'eingabe' || t.gelegt.includes(i)) break;
      t.gelegt.push(i); A.meldung = null; zeigeAufgabe(); break;
    }
    case 'fZurueck': { const t = aktuellerTeil(); if (t && t.art === 'formel') { t.gelegt.pop(); zeigeAufgabe(); } break; }
    case 'feld': A.feld = el.dataset.feld; zeigeAufgabe(); break;
    case 'antwort': antwortGeben(); break;
    case 'springe': springeZu(Number(el.dataset.i)); break;
    case 'wahl': {
      const t = aktuellerTeil();
      if (!t || A.phase !== 'eingabe') break;
      const k = Number(el.dataset.k);
      // 3-Sekunden-Regel bei „Was ist gesucht?“ und ähnlichen Auswahl-Schritten (Auftrag 37).
      // Die Lesezeit zählt ab dem Moment, in dem der ganze Text zu sehen ist (auch während des Merkzettels).
      // Falsch und zu schnell: Knöpfe 3 s gesperrt, die Seite bleibt stehen; Tippen in der Sperre zählt nicht und verlängert sie nicht.
      // Eine richtige Wahl zählt immer (Wunsch Vater: „zu schnell“ gibt es bei einer richtigen Antwort nicht).
      if (k !== t.richtig && t.lesenBis && Date.now() < t.lesenBis) { leseSperreZeigen(); break; }
      if (k !== t.richtig && bed('teil_loesung') && L.leseAuswahl(A.aufgabe, t.label) && (!t.gesuchtModus || t.gesuchtModus === 'direkt') && !t.lesenBis && Date.now() - (L.istTrig(A.aufgabe) ? t.seit : Math.min(t.seit, textSeit())) < L.LESEZEIT_MS) { zuSchnellMelden(t, String(k), 'auswahl'); break; }
      t.gewaehlt = k;
      const dFehler = t.detektiv ? { typ: 'detektiv_urteil', text: A.aufgabe.stimmt ? 'Rechne selbst nach. Kommt dasselbe heraus?' : 'Schau genau hin. Rechne selbst nach.' } : null;
      let wf = k === t.richtig ? null : dFehler || L.erkenneWahlFehler(A.aufgabe, t.quelle, k);
      if (wf && !t.detektiv && A.aufgabe.typ === 'detektiv') wf = { ...wf, typ: 'detektiv_fehlerwahl' };
      if (k !== t.richtig && t.gesuchtModus) wf = gesuchtFehler(t);
      versuchMerken(t, t.spalte || (t.quelle && t.quelle.weg) ? t.optionen[k] : String(k), k === t.richtig, wf);
      break;
    }
    case 'linie': linieTippen(Number(el.dataset.i)); break;
    case 'linienPruefen': linienPruefen(); break;
    case 'saeuleTippen': saeuleSetzen(Number(el.dataset.v), 'tippen'); break;
    case 'saeulePlus': saeuleSetzen((aktuellerTeil() || {}).h + 1, 'knoepfe'); break;
    case 'saeuleMinus': saeuleSetzen((aktuellerTeil() || {}).h - 1, 'knoepfe'); break;
    case 'saeulePruefen': saeulePruefen(); break;
    case 'detektivHilfe': protokoll(S, 'detektiv_hilfe', { id: A && A.aufgabe.id }); detektivEinfuehrung(); break;
    case 'verstanden':
      protokoll(S, 'tipp_bestaetigt', { id: A.aufgabe.id, teil: A.idx, ...hb((aktuellerTeil() || {}).tippId || 'tipp.allgemein') });
      A.phase = 'eingabe'; A.meldung = null; zeigeAufgabe(); break;
    case 'weiter': naechsterTeil(); break;
    case 'hinweis': hinweisOeffnen(el.dataset.id); break;
    case 'fsOeffnen': fsOeffnen(); break;
    case 'fsKasten': fsZeigen(el.dataset.k); break;
    case 'fsUebersicht': fsZeigen(null); break;
    case 'fsAnheften': fsAnheften(el.dataset.k, Number(el.dataset.i)); break;
    case 'fsLoesen': fsLoesen(); break;
    case 'wzTippen': A.rechnerOffen = false; if (fach && !breit()) fach.klein = true; zeigeAufgabe(); break;
    case 'fachAuf': if (fach) fach.klein = false; if (!breit()) A.rechnerOffen = false; zeigeAufgabe(); break;
    case 'fachWeg': fach = null; zeigeAufgabe(); break;
    case 'fsSeite': fsSeiteZeigen(Number(el.dataset.n)); break;
    case 'fsZoom': fsZoom(Number(el.dataset.d)); break;
    case 'fsNotfall': fsNotfall(); break;
    case 'bzInfo': bzErklaerung(true); break;
    case 'bzVerstanden': protokoll(S, 'merkzettel', { art: 'bildschirm_stufen', aktion: 'verstanden' }); sichern(); schliesseModal(); break;
    case 'bzFeierFertig': { const f = el.closest('.bz-feier') || el; f.classList.add('ende'); break; }
    case 'kosTastenVerstanden': protokoll(S, 'merkzettel', { art: 'kosinus_tasten', aktion: 'verstanden', id: A && A.aufgabe ? A.aufgabe.id : null }); sichern(); schliesseModal(); break;
    case 'trigVerstanden': protokoll(S, 'merkzettel', { art: el.dataset.art, aktion: 'verstanden', id: A && A.aufgabe ? A.aufgabe.id : null }); sichern(); schliesseModal(); break;
    case 'kosVerstanden': protokoll(S, 'merkzettel', { art: 'kosinus', aktion: 'verstanden', id: A && A.aufgabe ? A.aufgabe.id : null }); sichern(); schliesseModal(); break;
    case 'malVerstanden': protokoll(S, 'merkzettel', { art: 'malzeichen', aktion: 'verstanden', id: A && A.aufgabe ? A.aufgabe.id : null }); sichern(); schliesseModal(); break;
    case 'mehrHilfe': mehrHilfe(el.dataset.id); break;
    case 'formelSeite': formelSeite(Number(el.dataset.s)); break;
    case 'rechner': rechnerOeffnen(); break;
    case 'rechnerOptional':
      if (A.rechnerHalb) { rechnerOeffnen(); break; }
      oeffneModal(`<div class="hinweis-text"><h2 class="modal-titel">Taschenrechner nutzen?</h2>
        <p>${L.rechnerOptional(A.aufgabe) ? 'Hier sind die Zahlen groß. Du darfst den Taschenrechner nehmen.' : 'Das schaffst du auch im Kopf. Du darfst den Taschenrechner trotzdem nehmen.'}</p>
        ${R().rechner >= 1 ? '<p>Die Spielzeit bleibt gleich.</p>' : `<p><b>Dann gibt es für diese Aufgabe ${L.anteilText(R().rechner)}.</b></p>
        <p>Selbst rechnen bringt die volle Zeit.</p>`}
        <div class="knopf-reihe"><button class="btn btn-haupt" data-act="rechnerJa">Ja, mit Rechner</button><button class="btn" data-act="modalZu">Ich rechne selbst</button></div></div>`);
      protokoll(S, 'rechner_angeboten', { id: A.aufgabe.id });
      break;
    case 'hilfe': hilfeZeigen(); break;
    case 'hilfeGesperrt': hilfeGesperrtGetippt(); break;
    case 'ufAn': ufAn(); break;
    case 'ufOp': if (A && A.uf) { A.uf.op = el.dataset.o; A.meldung = null; zeigeAufgabe(); } break;
    case 'ufTerm': if (A && A.uf) { if (!A.uf.tippen) A.uf.term = UF.leer(); const ed = A.uf.term; for (const z of UF.setzen(el.dataset.t).t) UF.tippen(ed, z); A.meldung = null; zeigeAufgabe(); } break;
    case 'ufFest': ufAnwenden(el.dataset.f); break;
    case 'ufAnwenden': ufAnwenden('op'); break;
    // Auswahl korrigieren: erst den Term löschen, dann das Rechenzeichen
    case 'ufLeeren': if (A && A.uf) { if (!UF.istLeer(A.uf.term)) A.uf.term = UF.leer(); else A.uf.op = null; A.meldung = null; zeigeAufgabe(); } break;
    case 'ufTaste': ufTaste(el.dataset.k); break;
    case 'ufTippen': if (A && A.uf) { A.uf.tippen = true; zeigeAufgabe(); } break;
    case 'ufTippenZu': if (A && A.uf) { A.uf.tippen = false; zeigeAufgabe(); } break;
    case 'ufCur': ufCur(el, e); break;
    case 'ufSeite': if (A && A.uf && (A.uf.phase === 'eintragen' || A.uf.phase === 'aufstellen') && !A.uf.app[el.dataset.s] && A.uf.status[el.dataset.s] !== 'ok') { A.uf.seite = el.dataset.s; zeigeAufgabe(); } break;
    case 'ufPruefen': ufPruefen(); break;
    case 'ufWeiter': if (A && A.uf && A.uf.phase === 'aufstellen') ufAufgestellt(null); else ufSchrittFertig(); break;
    case 'ufZurueck': ufZurueck(); break;
    case 'ufHilfe': ufHilfe(); break;
    case 'rechnerJa':
      A.rechnerHalb = true;
      protokoll(S, 'rechner_optional', { id: A.aufgabe.id, teil: A.idx });
      schliesseModal();
      rechnerOeffnen();
      break;
    case 'rTaste': rechnerTaste(el.dataset.k); break;
    case 'rUebernehmen': rechnerUebernehmen(); break;
    case 'rEinklappen': A.rechnerOffen = false; zeigeAufgabe(); break;
    case 'rAufklappen': A.rechnerOffen = true; if (fach && !breit()) fach.klein = true; zeigeAufgabe(); break;
    case 'zuoSlot': zuoAuswahl(Number(el.dataset.g), el.dataset.s); break;
    case 'zuoWahl': zuoWaehlen(Number(el.dataset.g), el.dataset.s, Number(el.dataset.o)); break;
    case 'modalZu': schliesseModal(); break;
    case 'feedback': feedbackStart(); break;
    case 'feedbackSenden': feedbackSenden(); break;
    case 'spielZurueck': spielBeenden(); zeigeStart(); break;
    case 'neuesSpiel':
      if (S.spiel.punkte > 0) {
        oeffneModal(`<h2 class="modal-titel">Neues Spiel?</h2><p>Das aktuelle Spiel ist dann weg. Deine Spielzeit bleibt.</p><div class="knopf-reihe"><button class="btn btn-haupt" data-act="neuesSpielJetzt">Neues Spiel</button><button class="btn" data-act="modalZu">Abbrechen</button></div>`);
      } else { neuesSpielFeld(); sichern(); brettZeichnen(); }
      break;
    case 'neuesSpielJetzt':
      schliesseModal();
      protokoll(S, 'spiel_neu', { altePunkte: S.spiel.punkte });
      neuesSpielFeld(); sichern();
      document.getElementById('spiel-overlay').innerHTML = '';
      brettZeichnen(); overlayPruefen(); break;
    case 'overlayZu': document.getElementById('spiel-overlay').innerHTML = ''; sichern(); break;
    case 'pinSetzen': {
      const p1 = document.getElementById('pin1').value, p2 = document.getElementById('pin2').value;
      const f = document.getElementById('pin-fehler');
      if (!/^\d{4,8}$/.test(p1)) { f.textContent = 'Bitte 4 bis 8 Ziffern.'; break; }
      if (p1 !== p2) { f.textContent = 'Die beiden PINs sind verschieden.'; break; }
      S.einstellungen.pin = p1; sichern(); schliesseModal(); zeigeEltern('PIN gespeichert.'); break;
    }
    case 'pinPruefen': {
      const p = document.getElementById('pin').value;
      if (p === S.einstellungen.pin) { schliesseModal(); protokoll(S, 'eltern_offen'); sichern(); zeigeEltern(); }
      else { document.getElementById('pin-fehler').textContent = 'Falscher PIN.'; protokoll(S, 'eltern_pin_falsch'); sichern(); }
      break;
    }
    case 'pinAendern': S.einstellungen.pin = null; sichern(); elternZugang(); break;
    case 'einstellungenSpeichern': {
      if (document.getElementById('e-thema')) {
        const von = Number(document.getElementById('e-von').value), bis = Number(document.getElementById('e-bis').value);
        S.einstellungen.thema = document.getElementById('e-thema').value;
        S.einstellungen.basisVon = Math.min(von, bis);
        S.einstellungen.basisBis = Math.max(von, bis);
      }
      const neuerName = document.getElementById('e-name').value.trim().replace(/\s+/g, ' ').slice(0, 20);
      if (neuerName.length >= 2 && neuerName !== S.einstellungen.name) {
        protokoll(S, 'name_geaendert', { von: S.einstellungen.name, nach: neuerName });
        S.einstellungen.name = neuerName;
        S.upload.tage = {};
        S.upload.standGeprueft = false; S.upload.standKern = null; S.upload.standRev = 0; S.upload.standWartet = false;
      }
      protokoll(S, 'einstellungen', { thema: S.einstellungen.thema, basisVon: S.einstellungen.basisVon, basisBis: S.einstellungen.basisBis });
      sichern(); zeigeEltern('Einstellungen gespeichert.'); break;
    }
    case 'zeitPlus': {
      const sek = Number(el.dataset.min) * 60;
      S.guthaben += sek; protokoll(S, 'zeit_eltern', { sekunden: sek }); sichern();
      zeigeEltern(`${el.dataset.min} Min. Spielzeit gutgeschrieben.`); break;
    }
    case 'export': exportieren(); break;
    case 'qrScannen': qrScannen(); break;
    case 'einrichtungQr': protokoll(S, 'einrichtung_qr_knopf', { grund: el.dataset.grund || null }); sichern(); qrScannen(); break;
    case 'scanText': {
      const d = einrichtungLesen(document.getElementById('scan-text').value);
      if (!d || d.art !== 'kind') { const i = document.getElementById('scan-info'); if (i) i.textContent = 'Der Link ist nicht richtig. Bitte den ganzen Link aus der Eltern-App einfügen.'; break; }
      scannerStoppen(); schliesseModal(); einrichten(d, 'text'); break;
    }
    case 'linkImBrowser': { const d = linkImBrowser; linkImBrowser = null; schliesseModal(); if (d) einrichten(d, 'link_browser'); break; }
    case 'einrichtenNameJa': { const d = einrichtenWartet; einrichtenWartet = null; schliesseModal(); if (d) einrichten(d, 'bestaetigt'); break; }
    case 'standSichernJetzt':
      el.textContent = 'Wird gesichert …';
      standHochladen(true).then(() => zeigeEltern(S.upload.standFehler ? S.upload.standFehler : 'Spielstand gesichert.'));
      break;
    case 'standLaden':
      oeffneModal(`<h2 class="modal-titel">Online-Stand laden?</h2><p>Spielzeit und Spielstände auf diesem Handy werden durch den gesicherten Stand ersetzt.</p><div class="knopf-reihe"><button class="btn btn-haupt" data-act="standLadenJa">Laden</button><button class="btn" data-act="modalZu">Abbrechen</button></div>`);
      break;
    case 'standLadenJa':
      schliesseModal();
      U.dateiLesen(S.upload, standPfad()).then(datei => {
        if (!datei || !standUebernehmen(datei, 'eltern')) return zeigeEltern('Online gibt es noch keinen Spielstand.');
        zeigeEltern(`Spielstand vom ${new Date(datei.gespeichert).toLocaleString('de-DE')} geladen.`);
      }).catch(e => zeigeEltern(e.message));
      break;
    case 'anmelden': anmelden(); break;
    case 'syncSpeichern': {
      const repo = document.getElementById('u-repo').value.trim().replace(/^https?:\/\/github\.com\//, '').replace(/\/$/, '');
      const token = document.getElementById('u-token').value.trim();
      const f = document.getElementById('u-fehler');
      if (!/^[\w.-]+\/[\w.-]+$/.test(repo)) { f.textContent = 'Bitte das Repo als Besitzer/Name angeben.'; break; }
      if (token.length < 20) { f.textContent = 'Bitte den ganzen Schlüssel einfügen.'; break; }
      f.textContent = 'Wird getestet …';
      U.verbindungTesten({ repo, token }).then(info => {
        if (!info.privat) { f.textContent = 'Das Repo ist öffentlich. Bitte nur ein privates Repo verwenden.'; return; }
        S.upload = { ...S.upload, repo, token, fehler: null, tage: {}, standGeprueft: false, standKern: null, standRev: 0, standWartet: false };
        protokoll(S, 'upload_eingerichtet', { repo });
        sichern();
        if (S.upload.testgeraet) { zeigeEltern('Verbindung klappt und ist gespeichert. Testgerät: Es wird nichts übertragen.'); return; }
        return syncen(true).then(() => zeigeEltern(S.upload.fehler ? `Gespeichert, aber: ${S.upload.fehler}` : 'Übertragung eingerichtet und Daten übertragen.'));
      }).catch(e => { f.textContent = e.message; });
      break;
    }
    case 'testFokus': {
      const thema = document.getElementById('t-thema').value, st = Number(el.dataset.st);
      const leer = testAuswahl(thema).find(q => q.st === st);
      S.testFokus = { thema, stufe: st };
      protokoll(S, 'test_fokus', { thema, stufe: st }); sichern();
      zeigeEltern(!leer.gen && !leer.pool ? `${esc(THEMA_NAMEN[thema])}, Stufe ${st}: Dafür gibt es keine Aufgaben. Es kommt die normale Mischung.` : `Gezielt: ${esc(THEMA_NAMEN[thema])}, Stufe ${st}.`);
      break;
    }
    case 'testFokusAn': {
      const thema = L.THEMEN.includes(S.testFokusEntwurf) ? S.testFokusEntwurf : L.THEMEN[0];
      S.testFokus = { thema, stufe: 1 };
      protokoll(S, 'test_fokus', S.testFokus); sichern();
      zeigeEltern(`Gezielt testen ist an: ${esc(THEMA_NAMEN[thema])}, Stufe 1. Wähle Bereich und Stufe.`);
      break;
    }
    case 'testFokusAus': S.testFokus = null; protokoll(S, 'test_fokus', { thema: null }); sichern(); zeigeEltern(`Gezielt testen ist aus. Die Aufgaben kommen wieder wie ${testAls() ? `bei ${esc(ordnerName(testAls()))}` : 'mit deinen eigenen Einstellungen'}.`); break;
    case 'testSchueler':
      el.textContent = 'Wird geladen …';
      testSchuelerLaden().then(() => zeigeEltern()).catch(e => zeigeEltern(esc(e.message || 'Laden hat nicht geklappt.')));
      break;
    case 'personaWahl': personaWahl(); break;
    case 'personaSetzen': {
      const o = el.dataset.o || null;
      el.textContent = 'Wird übernommen …';
      testAlsSetzen(o).then(() => { schliesseModal(); zeigeStart(); if (S.fern && S.fern.fehler) personaWahl(esc(S.fern.fehler)); });
      break;
    }
    case 'testAls': {
      const o = el.dataset.o || null;
      el.textContent = 'Wird übernommen …';
      testAlsSetzen(o).then(() => zeigeEltern(S.fern && S.fern.fehler ? esc(S.fern.fehler)
        : o ? `Testen als ${esc(ordnerName(o))}${S.paket ? `: Paket „${esc(S.paket.name)}“` : ''}.` : 'Wieder die eigenen Einstellungen.'));
      break;
    }
    case 'testgeraet':
      if (!el.checked && S.upload.testAls) { S.upload.testAls = null; S.fern = {}; S.paket = null; S.pakete = null; S.abweichungen = {}; personaZuruecksetzen(S); }
      if (!el.checked) S.testFokus = null;
      S.upload.testgeraet = el.checked;
      feedbackKnopfZeigen();
      protokoll(S, 'testgeraet', { an: el.checked });
      sichern();
      zeigeEltern(el.checked ? 'Testgerät: Es werden keine Daten übertragen.' : 'Testgerät aus: Daten werden wieder übertragen (wenn eingerichtet).');
      break;
    case 'allesNeu': sichern(); allesNeuLaden(); break;
    case 'syncJetzt':
      if (S.upload.testgeraet) { zeigeEltern('Testgerät: Übertragung ist ausgeschaltet.'); break; }
      el.textContent = 'Wird übertragen …';
      syncen(true).then(n => zeigeEltern(S.upload.fehler ? S.upload.fehler : `Übertragen${n ? ` (${n} ${n === 1 ? 'Tag' : 'Tage'})` : ''}.`));
      break;
    case 'syncAus':
      S.upload = { ...S.upload, token: '', fehler: null };
      protokoll(S, 'upload_aus');
      sichern(); zeigeEltern('Übertragung ausgeschaltet. Der Schlüssel ist vom Handy gelöscht.'); break;
    case 'genStufe': {
      if (S.fern && S.fern.version > 0) break;
      const g = el.dataset.g;
      const st = S.genStufen[g] || (S.genStufen[g] = { stufe: 1, folge: 0 });
      st.stufe = Math.max(1, Math.min(3, st.stufe + Number(el.dataset.d))); st.folge = 0;
      protokoll(S, 'stufe_eltern', { generator: g, stufe: st.stufe }); sichern();
      zeigeEltern(`${GEN_NAMEN[g]}: Stufe ${st.stufe}`); break;
    }
    case 'import': importieren(); break;
    case 'extraLoeschen':
      oeffneModal(`<h2 class="modal-titel">Hinzugefügte Aufgaben entfernen?</h2><p>Die ${S.extraAufgaben.length} hinzugefügten Aufgaben werden gelöscht. Die eingebauten bleiben.</p><div class="knopf-reihe"><button class="btn btn-haupt" data-act="extraLoeschenJa">Entfernen</button><button class="btn" data-act="modalZu">Abbrechen</button></div>`);
      break;
    case 'extraLoeschenJa':
      protokoll(S, 'extra_geloescht', { anzahl: S.extraAufgaben.length });
      S.extraAufgaben = []; sichern(); schliesseModal(); zeigeEltern('Hinzugefügte Aufgaben entfernt.'); break;
  }
}
