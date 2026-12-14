#!/bin/bash
# Hook PreToolUse dalla skill git-guardrails-claude-code (mattpocock/skills, commit 665a2d0).
# Unica modifica nostra: se manca jq blocca (exit 2) invece di lasciar passare tutto.
command -v jq >/dev/null || { echo "BLOCKED: jq mancante, l'hook git-guardrails non legge il comando." >&2; exit 2; }

INPUT=$(cat)
COMMAND=$(echo "$INPUT" | jq -r '.tool_input.command')

DANGEROUS_PATTERNS=(
  "git push"
  "git reset --hard"
  "git clean -fd"
  "git clean -f"
  "git branch -D"
  "git checkout \."
  "git restore \."
  "push --force"
  "reset --hard"
)

for pattern in "${DANGEROUS_PATTERNS[@]}"; do
  if echo "$COMMAND" | grep -qE "$pattern"; then
    echo "BLOCKED: '$COMMAND' matches dangerous pattern '$pattern'. The user has prevented you from doing this." >&2
    exit 2
  fi
done

exit 0
