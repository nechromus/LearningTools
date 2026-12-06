// Automatische Übertragung der Lerndaten in ein privates GitHub-Repo (Contents-API).
// Der Zugangsschlüssel liegt nur auf dem Gerät (localStorage), nie im Code und nie im Export.

import * as M from './messung.js';
const API = 'https://api.github.com';

export function base64(text) {
  const bytes = new TextEncoder().encode(text);
  let bin = '';
  for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode.apply(null, bytes.subarray(i, i + 0x8000));
  return btoa(bin);
}

export class UploadFehler extends Error {
  constructor(status, text) { super(text); this.status = status; }
}

function fehlerText(status) {
  if (status === 401) return 'Der Schlüssel ist ungültig oder abgelaufen.';
  if (status === 403) return 'Der Schlüssel darf nicht in dieses Repo schreiben.';
  if (status === 404) return 'Repo nicht gefunden oder der Schlüssel hat keinen Zugriff darauf.';
  if (status === 0) return 'Keine Verbindung. Wird später nochmal versucht.';
  return `GitHub meldet Fehler ${status}.`;
}

// 6.12.: Gleich nach dem Öffnen scheitern auf Tobias' iPhones oft alle ersten Anfragen ohne Verbindung (nach etwa 0,8 s),
// kurz danach geht es. Lesen wird darum bei „keine Verbindung“ nach 0,7 s und 2 s noch einmal versucht (Schreiben nicht).
async function holen(url, method, opts) {
  const warten = method === 'GET' ? [700, 2000] : [];
  for (let i = 0; ; i++) {
    try { return await fetch(url, opts); } catch (e) {
      if (i >= warten.length) throw e;
      await new Promise(r => setTimeout(r, warten[i]));
    }
  }
}
async function anfrage(cfg, method, url, body, accept = 'application/vnd.github+json', art = null) {
  // Messpunkte Ladezeit: jede Anfrage mit Wartezeit, Dauer und Größe (ohne Schlüssel und Kopfzeilen)
  const tok = M.anfrageStart(url, art || (method === 'PUT' ? 'schreiben' : method === 'DELETE' ? 'loeschen' : accept.includes('raw') ? 'lesen' : 'sha'));
  let r;
  try {
    r = await holen(url, method, {
      method, cache: 'no-store',
      headers: {
        Authorization: `Bearer ${cfg.token}`,
        Accept: accept,
        'X-GitHub-Api-Version': '2022-11-28',
        ...(body ? { 'Content-Type': 'application/json' } : {})
      },
      body: body ? JSON.stringify(body) : undefined
    });
  } catch (e) {
    M.anfrageEnde(tok, 0, 'netz');
    throw new UploadFehler(0, fehlerText(0));
  }
  if (!tok) return r;
  M.anfrageKopf(tok, r.status);
  // Inhalt hier ganz lesen, damit Dauer und Größe stimmen; danach als neue Antwort weitergeben
  try {
    const leer = [101, 204, 205, 304].includes(r.status);
    const buf = leer ? null : await r.arrayBuffer();
    M.anfrageEnde(tok, buf ? buf.byteLength : 0);
    return new Response(buf, { status: r.status, statusText: r.statusText, headers: r.headers });
  } catch (e) {
    M.anfrageEnde(tok, 0, 'abbruch');
    throw new UploadFehler(0, fehlerText(0));
  }
}

export async function verbindungTesten(cfg) {
  const r = await anfrage(cfg, 'GET', `${API}/repos/${cfg.repo}`, undefined, undefined, 'repo');
  if (!r.ok) throw new UploadFehler(r.status, fehlerText(r.status));
  const info = await r.json();
  if (info.permissions && info.permissions.push === false) throw new UploadFehler(403, fehlerText(403));
  return { privat: !!info.private, name: info.full_name };
}

// Schreiben nacheinander (6.12., Ladezeit): Jedes Schreiben ist ein Commit auf main. Zwei gleichzeitige Commits
// lehnt GitHub mit 409 ab (auch bei verschiedenen Dateien), dann musste neu versucht werden. Darum schreibt
// jede App immer nur eine Datei auf einmal; Lesen läuft weiter parallel.
let schreibKette = Promise.resolve();
function nacheinander(fn) {
  const p = schreibKette.then(fn, fn);
  // Hängt ein Schreiben (Netz weg), warten die nächsten höchstens 20 s darauf
  schreibKette = Promise.race([p.catch(() => {}), new Promise(r => setTimeout(r, 20000))]);
  return p;
}
// Zuletzt bekannte Kennung (sha) je Datei: aus dem eigenen Schreiben bzw. aus dateiMitSha.
// Spart vor dem Schreiben das Holen der ganzen Datei; stimmt sie nicht mehr, meldet GitHub 409 und es wird neu geholt.
const shaBekannt = new Map();
const shaSchluessel = (cfg, pfad) => `${cfg.repo}|${pfad}`;
async function shaAusAntwort(cfg, pfad, p) {
  try { const j = await p.clone().json(); if (j && j.content && j.content.sha) shaBekannt.set(shaSchluessel(cfg, pfad), j.content.sha); } catch (e) { /* ohne sha */ }
}
export const __shaBekannt = shaBekannt; // nur für Tests

export function dateiSchreiben(cfg, pfad, inhalt, nachricht) {
  return nacheinander(async () => {
    const url = pfadUrl(cfg, pfad), key = shaSchluessel(cfg, pfad);
    for (let versuch = 0; versuch < 3; versuch++) {
      let sha = versuch === 0 ? shaBekannt.get(key) : undefined;
      if (!sha) {
        const g = await anfrage(cfg, 'GET', url, undefined, undefined, 'sha');
        if (g.status === 200) sha = (await g.json()).sha;
        else if (g.status !== 404) throw new UploadFehler(g.status, fehlerText(g.status));
      }
      const p = await anfrage(cfg, 'PUT', url, { message: nachricht, content: base64(inhalt), ...(sha ? { sha } : {}) });
      if (p.ok) { await shaAusAntwort(cfg, pfad, p); return true; }
      shaBekannt.delete(key);
      if ((p.status === 409 || p.status === 422) && versuch < 2) { if (versuch) await new Promise(r => setTimeout(r, 400)); continue; } // jemand war schneller: neu versuchen
      throw new UploadFehler(p.status, fehlerText(p.status));
    }
    return false;
  });
}

// Datei mit ihrer Kennung (sha) lesen. Für Dateien, die nur geschrieben werden dürfen, wenn sie sich nicht geändert haben.
// Gibt { inhalt (JSON oder null), sha (oder null) } zurück.
export async function dateiMitSha(cfg, pfad) {
  const r = await anfrage(cfg, 'GET', pfadUrl(cfg, pfad), undefined, undefined, 'mitsha');
  if (r.status === 404) { shaBekannt.delete(shaSchluessel(cfg, pfad)); return { inhalt: null, sha: null }; }
  if (!r.ok) throw new UploadFehler(r.status, fehlerText(r.status));
  const j = await r.json();
  const bin = atob(String(j.content || '').replace(/\s/g, ''));
  const bytes = Uint8Array.from(bin, c => c.charCodeAt(0));
  if (j.sha) shaBekannt.set(shaSchluessel(cfg, pfad), j.sha);
  return { inhalt: JSON.parse(new TextDecoder().decode(bytes)), sha: j.sha };
}
// Nur schreiben, wenn die Datei noch die Kennung sha hat (sha null = Datei darf es noch nicht geben).
// Gibt true zurück, wenn geschrieben; false, wenn jemand anderes schneller war.
export function dateiSchreibenWenn(cfg, pfad, inhalt, sha, nachricht) {
  return nacheinander(async () => {
    const p = await anfrage(cfg, 'PUT', pfadUrl(cfg, pfad), { message: nachricht, content: base64(inhalt), ...(sha ? { sha } : {}) });
    if (p.ok) { await shaAusAntwort(cfg, pfad, p); return true; }
    shaBekannt.delete(shaSchluessel(cfg, pfad));
    if (p.status === 409 || p.status === 422) return false;
    throw new UploadFehler(p.status, fehlerText(p.status));
  });
}

// Neue Datei mit fertigem Base64-Inhalt anlegen (Bilder fürs Feedback). Der Name ist neu, deshalb ohne sha.
export function dateiNeuBase64(cfg, pfad, b64, nachricht) {
  return nacheinander(async () => {
    const p = await anfrage(cfg, 'PUT', pfadUrl(cfg, pfad), { message: nachricht, content: b64 });
    if (!p.ok) throw new UploadFehler(p.status, fehlerText(p.status));
    return true;
  });
}
// Datei als Blob lesen (Bilder in der Eltern-App). Gibt null zurück, wenn es sie nicht gibt.
export async function dateiBlob(cfg, pfad) {
  const r = await anfrage(cfg, 'GET', pfadUrl(cfg, pfad), undefined, 'application/vnd.github.raw+json', 'bild');
  if (r.status === 404) return null;
  if (!r.ok) throw new UploadFehler(r.status, fehlerText(r.status));
  return r.blob();
}

const pfadUrl = (cfg, pfad) => `${API}/repos/${cfg.repo}/contents/${pfad.split('/').map(encodeURIComponent).join('/')}`;

// Liest eine JSON-Datei aus dem Repo. Gibt null zurück, wenn es sie nicht gibt.
export async function dateiLesen(cfg, pfad) {
  const r = await anfrage(cfg, 'GET', pfadUrl(cfg, pfad), undefined, 'application/vnd.github.raw+json');
  if (r.status === 404) return null;
  if (!r.ok) throw new UploadFehler(r.status, fehlerText(r.status));
  return JSON.parse(await r.text());
}

// Inhalt eines Ordners: [{ name, path, type: 'file'|'dir', sha, size }]. Fehlt der Ordner: [].
export async function ordnerLesen(cfg, pfad) {
  const r = await anfrage(cfg, 'GET', pfadUrl(cfg, pfad), undefined, undefined, 'liste');
  if (r.status === 404) return [];
  if (!r.ok) throw new UploadFehler(r.status, fehlerText(r.status));
  const liste = await r.json();
  return Array.isArray(liste) ? liste.map(({ name, path, type, sha, size }) => ({ name, path, type, sha, size })) : [];
}

// Löscht eine Datei im Repo (nur Eltern-App, für Pakete)
export function dateiLoeschen(cfg, pfad, nachricht) {
  return nacheinander(() => loeschenJetzt(cfg, pfad, nachricht));
}
async function loeschenJetzt(cfg, pfad, nachricht) {
  shaBekannt.delete(shaSchluessel(cfg, pfad));
  const url = pfadUrl(cfg, pfad);
  const g = await anfrage(cfg, 'GET', url, undefined, undefined, 'sha');
  if (g.status === 404) return false;
  if (!g.ok) throw new UploadFehler(g.status, fehlerText(g.status));
  const { sha } = await g.json();
  const r = await anfrage(cfg, 'DELETE', url, { message: nachricht, sha });
  if (!r.ok) throw new UploadFehler(r.status, fehlerText(r.status));
  return true;
}

// Einträge vom Server und vom Gerät zusammenführen: nichts geht verloren, nichts doppelt, nach Zeit sortiert.
export function eintraegeZusammen(server, lokal) {
  if (!Array.isArray(server) || !server.length) return lokal;
  const schluessel = (e) => JSON.stringify(e);
  const da = new Set(lokal.map(schluessel));
  const fehlt = server.filter(e => e && e.t && !da.has(schluessel(e)));
  if (!fehlt.length) return lokal;
  return [...fehlt, ...lokal].map((e, i) => [e, i]).sort((a, b) => a[0].t < b[0].t ? -1 : a[0].t > b[0].t ? 1 : a[1] - b[1]).map(x => x[0]);
}

// Teilt das Protokoll nach lokalen Tagen auf.
export function nachTagen(log, tagKey) {
  const tage = {};
  for (const e of log) {
    const k = tagKey(new Date(e.t));
    (tage[k] || (tage[k] = [])).push(e);
  }
  return tage;
}

// Einträge aus Zeiten, in denen das Gerät als Testgerät markiert war, nie übertragen.
export function ohneTestphasen(log) {
  let test = false;
  const out = [];
  for (const e of log) {
    if (e.typ === 'testgeraet') { test = !!e.an; continue; }
    if (!test) out.push(e);
  }
  return out;
}

// Abbild des Daten-Repos (23.11.): alle Dateien mit Fingerabdruck (sha) in einer Anfrage.
// Gibt eine Map pfad → { sha, size, type: 'blob'|'tree' } zurück. Ist die Liste abgeschnitten, gibt es einen Fehler.
export async function baumLesen(cfg) {
  const r = await anfrage(cfg, 'GET', `${API}/repos/${cfg.repo}/git/trees/HEAD?recursive=1`, undefined, undefined, 'baum');
  if (!r.ok) throw new UploadFehler(r.status, fehlerText(r.status));
  const j = await r.json();
  if (j.truncated || !Array.isArray(j.tree)) throw new UploadFehler(0, 'Liste zu lang');
  return new Map(j.tree.map(t => [t.path, { sha: t.sha, size: t.size || 0, type: t.type }]));
}
// Inhalt zu einem Fingerabdruck (unveränderlich: gleicher sha = gleicher Inhalt)
export async function blobLesen(cfg, sha) {
  const r = await anfrage(cfg, 'GET', `${API}/repos/${cfg.repo}/git/blobs/${sha}`, undefined, 'application/vnd.github.raw+json', 'lesen');
  if (!r.ok) throw new UploadFehler(r.status, fehlerText(r.status));
  return r.blob();
}
