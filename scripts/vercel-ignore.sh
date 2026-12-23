#!/bin/sh
# Vercel "Ignored Build Step" (vercel.json -> ignoreCommand). Exit 0 = skip this build, exit 1 = build it.
# Why: every build spends the shared Vercel build allowance. See docs/USAGE_RULES.md rule 5.
#  - a commit message containing [deploy] always builds
#  - AI work branches (claude/*, ccr-*) are never built; the CI checks in GitHub are enough
#  - a commit that only touches docs, tests or *.md files has nothing to ship
case "$VERCEL_GIT_COMMIT_MESSAGE" in *"[deploy]"*) echo "build: [deploy] in commit message"; exit 1 ;; esac
case "$VERCEL_GIT_COMMIT_REF" in claude/*|ccr-*) echo "skip: AI work branch $VERCEL_GIT_COMMIT_REF"; exit 0 ;; esac
if git diff --quiet HEAD^ HEAD -- . ':(exclude)docs' ':(exclude)tests' ':(exclude)*.md' 2>/dev/null; then
  echo "skip: only docs, tests or markdown changed"; exit 0
fi
echo "build: shipped files changed"; exit 1
