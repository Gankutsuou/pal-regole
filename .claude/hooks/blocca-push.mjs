// Hook PreToolUse del repo: blocca i git push lanciati da Claude Code.
// exit 2 = blocco (stderr torna a Claude); exit 0 = via libera.
let dati = "";
process.stdin.on("data", (c) => (dati += c));
process.stdin.on("end", () => {
  let comando = "";
  try {
    comando = JSON.parse(dati).tool_input?.command ?? "";
  } catch {
    process.stderr.write("Hook blocca-push: input non leggibile, blocco per prudenza.\n");
    process.exit(2);
  }
  if (/\bgit\b[\s\S]*\bpush\b/.test(comando)) {
    process.stderr.write("BLOCCATO dall'hook del repo (.claude/hooks/blocca-push.mjs): niente git push da Claude Code, il push lo fa Patrick a mano.\n");
    process.exit(2);
  }
  process.exit(0);
});