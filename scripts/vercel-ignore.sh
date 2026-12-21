#!/bin/bash
# Ignored Build Step di Vercel (vercel.json → "ignoreCommand").
# Uscita 0 = Vercel salta il build; uscita 1 = Vercel builda.
# Serve a non consumare CPU e spazio del piano Hobby con anteprime che
# nessuno apre (vedi "Budget Vercel" in CLAUDE.md).

branch="${VERCEL_GIT_COMMIT_REF:-}"

# main si builda sempre: è la produzione.
if [ "$branch" = "main" ]; then
  echo "main: build"
  exit 1
fi

# Branch degli agenti, di Dependabot e di sola documentazione: niente anteprima.
case "$branch" in
  agente/*|agenti/*|dependabot/*|docs/*|feedback/*|issue/*|claude/*)
    echo "Branch $branch: anteprima saltata"
    exit 0
    ;;
esac

# Commit che toccano solo file che non cambiano il sito: niente build.
# Senza commit precedente (primo push del branch) si builda per sicurezza.
if git rev-parse --verify --quiet HEAD^ >/dev/null; then
  if git diff --quiet HEAD^ HEAD -- . \
    ':(exclude).github' ':(exclude).claude' ':(exclude)docs' \
    ':(exclude)tests' ':(exclude)*.md'; then
    echo "Solo file non del sito: build saltato"
    exit 0
  fi
fi

echo "Branch $branch: build"
exit 1
