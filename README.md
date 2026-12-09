# Sprout Hollow (web version)

A cozy garden-growing game. This is the standalone website build of the Claude artifact version.

- Play: open the GitHub Pages link in any browser. On Android, use Chrome's menu > "Add to Home screen" to install it like an app.
- Saves, game accounts, shared rare-seed stock and friends' servers use a free Supabase project (see `dev/src/setup.sql`).
- `dev/src/shim.js` gives the game the same `window.claude.use('db'|'room')` API it has on claude.ai, backed by Supabase, so the game code is the same as the artifact.
- Rebuild: `python3 dev/tools/build.py <artifact index.html> dev/src . <supabase url> <anon key>`
