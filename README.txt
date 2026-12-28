AY AI — targeted repair patch

This patch fixes only the two reported UI issues.

1) Knowledge Storage on Home
- Edits the dashboard bundle that is actually imported by the currently deployed entry bundle:
  public/assets/DashboardPage-29YIm_Oz.js
- Fetches authenticated GET /api/knowledge/storage.
- Displays real per-user logical D1 payload bytes, document count, and chunk count.
- Shows “Storage data unavailable” if the endpoint fails. It does not show fabricated data.
- The backend endpoint already exists in src/index.ts and uses knowledge_documents + knowledge_chunks.
- This is logical payload size, not Cloudflare's physical D1 allocation.

2) Show Credits button
- Edits public/ay-adapter.js.
- Removes fixed top-right positioning and mounts the control inside .app-topbar-right, after the theme/language controls and before the divider.
- Uses a MutationObserver because React renders the header after the adapter script.
- Anchors the popover to the button instead of the viewport.

Important findings:
- index.html currently loads /assets/index-BAypUKfo.js.
- That entry bundle imports /assets/DashboardPage-29YIm_Oz.js (not the orphaned *-r2 dashboard bundle).
- Therefore patching DashboardPage-29YIm_Oz-r2.js would not affect the live Home page.
- Current Cloudflare Worker deployment is via cf_cli. Cloudflare API reports no Workers Builds configuration associated with ay-ai-platform, so do not assume a GitHub push auto-deploys it.

How to apply:
1. Extract this ZIP into a local clone of AY-AI.
2. Run: python apply-ay-ai-repair.py
3. Verify exactly the two files above changed.
4. Run: npm install && npm run build
5. Commit/push the two changed files to GitHub.
6. Deploy only Worker ay-ai-platform using the project's established deployment procedure.
7. Test with an authenticated account: Home shows Knowledge Storage values; the credits button sits in the topbar without covering theme/language controls.

The script validates every expected source anchor before writing. If the repository version differs, it stops without writing any files.
