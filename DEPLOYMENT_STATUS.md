# AY AI — Deployment status (2026-12-19)

## Cloudflare account actions completed

- Created D1 database `ay-ai-db` in the EU jurisdiction.
- Database ID: `59566236-21fe-46e3-95fd-da7e841da79b`.
- Applied the initial SQL schema through the D1 API.
- Queried the database afterward and confirmed the expected application tables.
- Queried the connected account's Workers AI model catalog. The current non-experimental account catalog returned 54 models; 48 are included in AY AI's free-allocation registry after excluding the account-flagged paid-only and approval-gated entries. The separate current pricing documentation identifies nine paid-only model IDs; all nine are excluded from AY AI's registry.

## Not done yet

- The Worker has not been deployed.
- No Workers AI inference has been run; this work has not consumed AI Neurons.
- The Cloudflare account's Workers Free/Paid subscription could not be verified with the connected account permissions. Do not deploy until the account owner confirms Workers Free in the dashboard.
- Google OAuth credentials have not been supplied. Email/password auth can be deployed independently.
- R2 is not used in this first release. Uploads are stored as D1 BLOBs, with 1 MB per-file, 20 MB per-user, and 350 MB application-wide storage caps. R2 can be added later if larger files are needed and the account owner explicitly enables it.

## Validation performed

- Worker TypeScript source passed `tsc --noEmit` using the available compiler.
- Frontend JavaScript bundle passed `node --check`.
- `boot.js` passed `node --check`.
- SQL migration passed SQLite validation.
- Daily AI budget SQL was tested for acceptance and rejection at the 7,000-Neuron app cap.
- Worker smoke tests passed for `/api/health`, `/api/models` (48 entries), and unauthenticated protection on `/api/knowledge`.
- The live D1 database schema was queried after migration.

## Validation still required

- Install dependencies and run the Cloudflare Vite build with Node.js 22.19+.
- Run a real `cf dev` session after confirming the Workers Free plan. Workers AI remote binding calls count against the account's real daily allocation.
- Deploy the Worker and test signup/login, chat, image generation, uploads, Knowledge CRUD, and RAG end-to-end.
- Configure Google OAuth only if Google sign-in is required.
