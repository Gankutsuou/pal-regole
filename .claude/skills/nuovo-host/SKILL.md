---
description: Aggiunge un host a inventario.csv su un ramo dedicato, fa il commit e lancia la revisione. Da usare quando c'è una nuova macchina PAL da inserire in inventario.
argument-hint: "[hostname] [ip] [ruolo]"
disable-model-invocation: true
---

# Nuovo host in inventario

Stato di partenza del repo:

!`git status --short --branch`

Dati ricevuti:
- hostname: $0
- IP: $1
- ruolo: $2

Un dato è mancante se sopra è vuoto o è rimasto il segnaposto con il simbolo del dollaro.

## Passi

1. Controlla prima di modificare. Fermati e chiedi all'utente se manca l'hostname o l'IP, se ci sono modifiche non committate, o se l'hostname o l'IP è già in inventario.csv.
2. Crea il ramo da main, prima di ogni modifica: `git switch -c feat/inventario-$0 main`. Se il ramo esiste già, fermati e segnalalo.
3. Aggiungi in fondo a inventario.csv una riga con l'host $0, nell'ordine hostname, IP, ruolo. Segui il formato delle righe esistenti: BOM UTF-8 solo a inizio file, separatore `;`, a capo CRLF anche dopo l'ultima riga.
4. Se il ruolo manca, scrivi `[DA CONFERMARE]` nel campo ruolo. Non dedurlo dall'hostname.
5. Controlla con `git diff` che sia cambiata solo la riga aggiunta e che BOM e a capo siano intatti.
6. Fai il commit del solo inventario.csv, nel formato `tipo(ambito): descrizione`, per esempio `feat(inventario): aggiunto $0`. Nel corpo scrivi la fonte del dato: quella indicata dall'utente, altrimenti la richiesta fatta con /nuovo-host e la data. Se il ruolo è `[DA CONFERMARE]`, citalo nel corpo.
7. Non fare push e non aprire PR.
8. Usa il subagent `revisore-inventario` e aspetta il suo ritorno. Nella richiesta indica che l'host nuovo è $0.

## Risposta finale

Riporta ramo, commit e riga aggiunta. Poi incolla per intero il ritorno del revisore, senza riassumerlo: esito, file letti, numero di host, differenze e note. Se l'esito è ERRORE, non correggere: lascia la decisione all'utente.
