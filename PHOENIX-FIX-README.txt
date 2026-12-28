AY AI — Phoenix 1.0 prompt-adherence patch

Replace src/quota.ts in the AY-AI repository with the included file.

Change:
- Phoenix now receives guidance=7 instead of relying on the model default (2).
- A Phoenix-only negative_prompt discourages blur, low quality, artifacts, and unwanted text.
- num_steps remains 25, so the patch does not increase step-based inference consumption.
- FLUX request handling and all other quota logic remain unchanged.

This is a source patch only. It has not been deployed to Cloudflare and does not change GitHub.
A live Phoenix generation test was intentionally not run to avoid consuming the free allocation.
