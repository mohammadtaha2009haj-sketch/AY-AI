AY AI — targeted frontend patch
================================

This patch contains only the four files changed for the requested items.
It does not include unrelated backend, authentication, OAuth, or deployment changes.

Changes
-------
1. Image Studio history is persisted in browser IndexedDB (database: ay-ai-image-history).
   - Saved images remain available after refresh on the same browser and origin.
   - Clearing image history clears the IndexedDB store.
   - Images are stored per browser/device, not synchronized across devices.
2. File Studio now receives a dedicated file-capability model entry backed by the existing
   Gemma 4 chat model. No new AI model, API provider, or paid service is introduced.
   The existing /api/file endpoint already supports Markdown and CSV model output; the
   current client-side export flow remains in place for supported formats.
3. Home > Model status lists all actual chat and image models returned by the existing API.
   This includes Phoenix 1.0 and FLUX.2 Klein 4B.
4. The usage/credit indicator is moved from the bottom edge to a compact top-right position.
5. The full-app background overlay no longer applies blur or heavy dimming. Panel styling
   and its intentional glass treatment are otherwise preserved.

Validation
----------
- Node syntax checks passed for all three changed JavaScript files.
- Static checks confirmed that the image-history persistence, file-model alias, model
  status filter, usage indicator positioning, and background overlay changes are present.
- A full Cloudflare build, real browser interaction, and live AI inference were not run.
  No model quota was consumed by preparing this patch.

Apply
-----
Unzip this patch at the root of the AY-AI repository, preserving paths, and commit all
four replacement files together. Do not delete other files.
Do not deploy until the normal build succeeds and the app is smoke-tested.

No GitHub commit/push, Cloudflare Worker change, D1 migration, or deployment was performed.
