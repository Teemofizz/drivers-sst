# Workflow for SST Drivers

- This directory is its own Git repository. Never use or modify the unrelated repository in a parent directory.
- Do project work in Git. Preserve a stable `main`; use branches prefixed `codex/` for changes. Commit verified work with clear messages and push to this project's configured origin as authorised by the user. Use draft pull requests for review by default.
- Open every development terminal session visibly on this Mac. Use `node scripts/visible-terminal.cjs LABEL SHELL_COMMAND` so the actual commands and output run in Terminal. Keep credentials out of commands and terminal output.
- Never commit `.local/`, service-account keys, OAuth caches, signing keys, passwords, build caches or generated installers. Distribute binaries through repository releases, not Git history.
- Keep Android, desktop, Firebase rules and Cloudflare behaviour compatible. Run checks related to a change; do not create attendance or modify real driver accounts during verification. Use dedicated test fixtures when a live acceptance test is necessary.
- Preserve Firebase Spark and Cloudflare free services. Do not add billing methods or enable paid services.
- English is the default product language; maintain Spanish translations. Drivers must not see today's accumulated work hours.
