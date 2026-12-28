AY AI Cloudflare build fix

Root cause: src/index.ts imports FORMATS, instruction and toDoc from "./files", but src/files.ts was missing from the GitHub main branch. Cloudflare build fails with UNRESOLVED_IMPORT.

Action required:
1. Upload the included src/files.ts to the AY-AI GitHub repository at exactly src/files.ts.
2. Commit to main.
3. Cloudflare Workers Builds should automatically run the configured build/deploy pipeline.
4. Check the newest build logs. Do not manually deploy the previous failed artifact.

This patch restores the missing server-side document formatting module and supports the existing API contract for PDF, DOCX, XLSX, CSV, TXT, MD and CODE. It does not change D1, secrets, other Workers, or project settings.

Build verification on Cloudflare is still required after upload.
