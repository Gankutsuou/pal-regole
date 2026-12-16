// Controlla inventario.csv: node scripts/controlla-inventario.mjs [file]
// Senza argomento legge l'inventario.csv del repo, da qualunque cartella. Non modifica nulla.
// exit 0 = OK (anche con avvisi); 1 = almeno un errore; 2 = file mancante o illeggibile.
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

const INTESTAZIONE = "hostname;ip;ruolo";
const SEPARATORE = ";";
const SEGNAPOSTO = "[DA CONFERMARE]";
const RETE = "10.99.1.";
const OTTETTO = "(?:25[0-5]|2[0-4]\\d|1\\d\\d|[1-9]?\\d)";
const IPV4 = new RegExp(`^${OTTETTO}(?:\\.${OTTETTO}){3}$`);
const HOSTNAME = /^[a-z0-9]([a-z0-9-]*[a-z0-9])?$/i;

function controlla(testo) {
  const problemi = [];
  const errore = (riga, descrizione) => problemi.push({ riga, descrizione, avviso: false });
  const avviso = (riga, descrizione) => problemi.push({ riga, descrizione: `avviso: ${descrizione}`, avviso: true });

  if (testo.startsWith("\uFEFF")) testo = testo.slice(1);
  else errore(1, "manca il BOM UTF-8 a inizio file");

  const righe = testo.split(/\r?\n/);
  // L'a capo dopo l'ultima riga è normale: non è una riga vuota.
  if (righe.at(-1) === "") righe.pop();

  const intestazione = righe[0] ?? "";
  if (intestazione !== INTESTAZIONE) {
    errore(1, `intestazione "${intestazione}", attesa "${INTESTAZIONE}"`);
  }

  if (!righe.slice(1).some((r) => r.trim() !== "")) errore(1, "nessuna riga host dopo l'intestazione");

  const nomi = INTESTAZIONE.split(SEPARATORE);
  const visti = { hostname: new Map(), ip: new Map() };
  let controllate = 0;

  const controllaDuplicato = (campo, valore, riga) => {
    const chiave = valore.toLowerCase();
    const prima = visti[campo].get(chiave);
    if (prima === undefined) visti[campo].set(chiave, riga);
    else errore(riga, `${campo} ${valore} duplicato, già alla riga ${prima}`);
  };

  righe.slice(1).forEach((contenuto, i) => {
    const riga = i + 2;
    if (contenuto.trim() === "") {
      errore(riga, "riga vuota");
      return;
    }
    controllate++;

    const campi = contenuto.split(SEPARATORE);
    if (campi.length !== nomi.length) {
      // I campi potrebbero essere spostati: gli altri controlli darebbero errori fuorvianti.
      errore(riga, `${campi.length} campi, attesi ${nomi.length}`);
      return;
    }

    campi.forEach((valore, n) => {
      if (valore.trim() === "") errore(riga, `campo ${nomi[n]} vuoto`);
      else if (valore !== valore.trim()) errore(riga, `campo ${nomi[n]} con spazi all'inizio o alla fine`);
    });
    // Gli spazi sono già segnalati: il resto si controlla sul valore pulito.
    const [hostname, ip, ruolo] = campi.map((valore) => valore.trim());

    for (const [campo, valore] of [["hostname", hostname], ["ip", ip]]) {
      if (valore === "") continue;
      if (valore.includes(SEGNAPOSTO)) {
        errore(riga, `${SEGNAPOSTO} nel campo ${campo}, ammesso solo nel ruolo`);
        continue;
      }
      if (campo === "ip") controllaIp(valore, riga);
      else if (!HOSTNAME.test(valore)) errore(riga, `hostname "${valore}" non valido`);
      controllaDuplicato(campo, valore, riga);
    }

    if (ruolo.includes(SEGNAPOSTO)) avviso(riga, `ruolo ${SEGNAPOSTO} per ${hostname}`);
  });

  function controllaIp(ip, riga) {
    if (!IPV4.test(ip)) errore(riga, `IP "${ip}" non valido`);
    else if (!ip.startsWith(RETE)) errore(riga, `IP ${ip} fuori da ${RETE}0/24`);
    else if (ip === `${RETE}0`) errore(riga, `IP ${ip} è l'indirizzo di rete`);
    else if (ip === `${RETE}255`) errore(riga, `IP ${ip} è l'indirizzo di broadcast`);
  }

  return { problemi, controllate };
}

function leggi(percorso) {
  // fatal: byte non UTF-8 = file illeggibile; ignoreBOM: il BOM resta nel testo, così si può controllare.
  return new TextDecoder("utf-8", { fatal: true, ignoreBOM: true }).decode(readFileSync(percorso));
}

const argomento = process.argv[2];
const nomeFile = argomento ?? "inventario.csv";
const percorso = argomento ?? fileURLToPath(new URL("../inventario.csv", import.meta.url));

let testo;
try {
  testo = leggi(percorso);
} catch (e) {
  const motivo = e.code === "ENOENT" ? "file mancante" : `file illeggibile (${e.code ?? e.message})`;
  console.error(`${nomeFile}: ${motivo}`);
  process.exitCode = 2;
}

if (testo !== undefined) {
  const { problemi, controllate } = controlla(testo);
  for (const p of problemi) console.log(`${nomeFile}#${p.riga}: ${p.descrizione}`);

  const avvisi = problemi.filter((p) => p.avviso).length;
  const errori = problemi.length - avvisi;
  console.log(`${errori ? "ERRORE" : "OK"} – ${controllate} righe controllate, ${errori} errori, ${avvisi} avvisi`);
  process.exitCode = errori ? 1 : 0;
}
