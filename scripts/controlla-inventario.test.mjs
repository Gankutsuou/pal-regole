// Prove di controlla-inventario.mjs: node --test scripts/controlla-inventario.test.mjs
// I CSV di prova stanno in una cartella temporanea: inventario.csv non viene toccato.
import { after, test } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

const SCRIPT = fileURLToPath(new URL("./controlla-inventario.mjs", import.meta.url));
const BOM = "﻿";
const TESTA = "hostname;ip;ruolo";
const WEB = "pal-web01;10.99.1.14;web";
const DB = "pal-db01;10.99.1.23;database";

const cartella = mkdtempSync(join(tmpdir(), "controlla-inventario-"));
after(() => rmSync(cartella, { recursive: true, force: true }));

function lancia(...argomenti) {
  const r = spawnSync(process.execPath, [SCRIPT, ...argomenti], { cwd: cartella, encoding: "utf8" });
  return { exit: r.status, righe: r.stdout.split("\n").filter(Boolean), stderr: r.stderr };
}

// Scrive il contenuto in prova.csv e controlla exit code e output completo.
function verifica(contenuto, exit, righe) {
  writeFileSync(join(cartella, "prova.csv"), contenuto);
  assert.deepEqual(lancia("prova.csv"), { exit, righe, stderr: "" });
}

const csv = (...righe) => BOM + [TESTA, ...righe].join("\r\n") + "\r\n";
const esito = (n, e, a = 0) => `${e ? "ERRORE" : "OK"} – ${n} righe controllate, ${e} errori, ${a} avvisi`;

test("file valido con CRLF", () => verifica(csv(WEB, DB), 0, [esito(2, 0)]));
test("file valido con LF", () => verifica(csv(WEB, DB).replaceAll("\r\n", "\n"), 0, [esito(2, 0)]));
test("ultima riga senza a capo", () => verifica(csv(WEB, DB).trimEnd(), 0, [esito(2, 0)]));

test("riga vuota in fondo, CRLF e LF", () => {
  const attese = ["prova.csv#3: riga vuota", esito(1, 1)];
  verifica(csv(WEB) + "\r\n", 1, attese);
  verifica(csv(WEB).replaceAll("\r\n", "\n") + "\n", 1, attese);
});
test("riga vuota in mezzo", () => verifica(csv(WEB, "", DB), 1, ["prova.csv#3: riga vuota", esito(2, 1)]));

test("BOM assente", () =>
  verifica(csv(WEB).slice(1), 1, ["prova.csv#1: manca il BOM UTF-8 a inizio file", esito(1, 1)]));
test("intestazione diversa", () =>
  verifica(csv(WEB).replace(TESTA, "host;ip;ruolo"), 1, [
    `prova.csv#1: intestazione "host;ip;ruolo", attesa "${TESTA}"`,
    esito(1, 1),
  ]));
test("file vuoto", () =>
  verifica("", 1, [
    "prova.csv#1: manca il BOM UTF-8 a inizio file",
    `prova.csv#1: intestazione "", attesa "${TESTA}"`,
    esito(0, 2),
  ]));

test("numero di campi sbagliato", () =>
  verifica(csv("pal-web01;10.99.1.14", `${DB};extra`), 1, [
    "prova.csv#2: 2 campi, attesi 3",
    "prova.csv#3: 4 campi, attesi 3",
    esito(2, 2),
  ]));
test("campi vuoti", () =>
  verifica(csv(";10.99.1.14;web", "pal-db01;;database", "pal-x;10.99.1.40; "), 1, [
    "prova.csv#2: campo hostname vuoto",
    "prova.csv#3: campo ip vuoto",
    "prova.csv#4: campo ruolo vuoto",
    esito(3, 3),
  ]));

for (const [ip, descrizione] of [
  ["10.99.1.256", 'IP "10.99.1.256" non valido'],
  ["10.99.1.014", 'IP "10.99.1.014" non valido'],
  ["10.99.1.14 ", 'IP "10.99.1.14 " non valido'],
  ["abc", 'IP "abc" non valido'],
  ["10.99.2.14", "IP 10.99.2.14 fuori da 10.99.1.0/24"],
  ["10.99.1.0", "IP 10.99.1.0 è l'indirizzo di rete"],
  ["10.99.1.255", "IP 10.99.1.255 è l'indirizzo di broadcast"],
]) {
  test(`IP rifiutato: "${ip}"`, () =>
    verifica(csv(`pal-x;${ip};web`), 1, [`prova.csv#2: ${descrizione}`, esito(1, 1)]));
}
test("IP agli estremi ammessi", () => verifica(csv("pal-a;10.99.1.1;web", "pal-b;10.99.1.254;web"), 0, [esito(2, 0)]));

test("hostname duplicato, anche con maiuscole diverse", () =>
  verifica(csv(WEB, "pal-web01;10.99.1.15;web", "PAL-WEB01;10.99.1.16;web"), 1, [
    "prova.csv#3: hostname pal-web01 duplicato, già alla riga 2",
    "prova.csv#4: hostname PAL-WEB01 duplicato, già alla riga 2",
    esito(3, 2),
  ]));
test("IP duplicato", () =>
  verifica(csv(WEB, "pal-web02;10.99.1.14;web"), 1, [
    "prova.csv#3: ip 10.99.1.14 duplicato, già alla riga 2",
    esito(2, 1),
  ]));

test("[DA CONFERMARE] nel ruolo è un avviso", () =>
  verifica(csv(WEB, "pal-x;10.99.1.40;[DA CONFERMARE]"), 0, [
    "prova.csv#3: avviso: ruolo [DA CONFERMARE] per pal-x",
    esito(2, 0, 1),
  ]));
test("[DA CONFERMARE] in hostname e IP è un errore", () =>
  verifica(csv("[DA CONFERMARE];10.99.1.40;web", "pal-x;[DA CONFERMARE];web"), 1, [
    "prova.csv#2: [DA CONFERMARE] nel campo hostname, ammesso solo nel ruolo",
    "prova.csv#3: [DA CONFERMARE] nel campo ip, ammesso solo nel ruolo",
    esito(2, 2),
  ]));

test("più problemi insieme", () =>
  verifica(csv(WEB, "pal-web01;10.99.2.14;[DA CONFERMARE]", "pal-y;10.99.1.14"), 1, [
    "prova.csv#3: hostname pal-web01 duplicato, già alla riga 2",
    "prova.csv#3: IP 10.99.2.14 fuori da 10.99.1.0/24",
    "prova.csv#3: avviso: ruolo [DA CONFERMARE] per pal-web01",
    "prova.csv#4: 2 campi, attesi 3",
    esito(3, 3, 1),
  ]));

test("file mancante, cartella e byte non UTF-8: exit 2", () => {
  writeFileSync(join(cartella, "ansi.csv"), Buffer.from(csv("pal-x;10.99.1.40;qualità"), "latin1"));
  for (const [file, motivo] of [
    ["manca.csv", /^manca\.csv: file mancante/],
    [".", /^\.: file illeggibile/],
    ["ansi.csv", /^ansi\.csv: file illeggibile/],
  ]) {
    const r = lancia(file);
    assert.equal(r.exit, 2, file);
    assert.deepEqual(r.righe, [], file);
    assert.match(r.stderr, motivo);
  }
});

// Non fissa esito e conteggi: l'inventario reale può cambiare.
test("senza argomento legge l'inventario del repo da un'altra cartella", () => {
  const r = lancia();
  assert.notEqual(r.exit, 2, r.stderr);
  assert.match(r.righe.at(-1), /^(OK|ERRORE) – \d+ righe controllate, \d+ errori, \d+ avvisi$/);
});
