# CLAUDE.md – pal-regole

## Contesto
- Repo di esercizio del Corso Claude, dati fittizi del cliente PAL: inventario.csv fa fede, runbook.md ne dipende.

## Regole
- Ruolo di un host nuovo: se manca nella richiesta, scrivi [DA CONFERMARE] e citalo nel commit. Perché un ruolo dedotto sembra un dato certo, e chi rivede la PR non vede l'avviso.
- Se cambi un IP in inventario.csv, cerca l'host con git grep, allinea le righe ed elencale nel commit. Perché un commit o un merge pulito può lasciare il vecchio IP nel runbook senza avvisi.
- Commit: formato `tipo(ambito): descrizione` dei Conventional Commits, nel corpo la fonte del dato. Perché la storia del repo è mista, e senza regola Claude copia lo stile più frequente.
