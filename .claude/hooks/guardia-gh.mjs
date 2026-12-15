// Hook PreToolUse del repo: blocca il merge delle PR e chiede conferma per aprirle.
// exit 2 = blocco (stderr torna a Claude); exit 0 = via libera, o "ask" se c'e' il JSON su stdout.
// Si usa process.exitCode, non process.exit(): su Windows l'uscita immediata puo' troncare l'output.
let dati = "";
process.stdin.on("data", (c) => (dati += c));
process.stdin.on("end", () => {
  let comando = "";
  try {
    comando = JSON.parse(dati).tool_input?.command ?? "";
  } catch {
    process.stderr.write("Hook guardia-gh: input non leggibile, blocco per prudenza.\n");
    process.exitCode = 2;
    return;
  }
  // Le regex prendono anche la forma riscritta da RTK (rtk gh pr ...).
  // Il merge va controllato prima del create: un comando che li contiene entrambi va bloccato.
  if (/\bgh\b[\s\S]*\bpr\s+merge\b/.test(comando)) {
    process.stderr.write("BLOCCATO: il merge delle PR lo fa Patrick.\n");
    process.exitCode = 2;
    return;
  }
  if (/\bgh\b[\s\S]*\bpr\s+create\b/.test(comando)) {
    process.stdout.write(
      JSON.stringify({
        hookSpecificOutput: {
          hookEventName: "PreToolUse",
          permissionDecision: "ask",
          permissionDecisionReason: "Apertura di una PR: conferma di Patrick.",
        },
      })
    );
  }
});
