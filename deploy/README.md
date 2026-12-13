# perfelyniX's Dual-VPS & Hermes Agent Deployment Guide

This bundle deploys **perfelyniX's** (port `3000`) together with **NousResearch Hermes Agent** and the **Hermes Bridge** (port `3100`) across your two InstaBox VPS nodes so Hermes stays online, installs skills (`~/.hermes/skills/`), manages the website repo, and stores per-user 512 MB vaults on disk.

## Target Nodes
- **VPS Node 1 (Primary AI & Vault)**:
  ```bash
  ssh -p 2222 ibssh_hzzjmiywyj7rljemyfslk36e3m@ssh.instabox.sh
  ```
- **VPS Node 2 (Hermes Standby & Workers)**:
  ```bash
  ssh -p 2222 ibssh_y4nxopfjfpyurzfxdezwmjpaqm@ssh.instabox.sh
  ```

## Quick Deployment Steps (Run on Each VPS Node)

1. Upload or clone this project into `~/perfelynix`:
   ```bash
   git clone <your-repo-url> ~/perfelynix
   cd ~/perfelynix
   ```
2. Run the automated setup script (prompts securely for `DAHL_API_KEY` without saving keys into git):
   ```bash
   chmod +x deploy/vps-hermes-setup.sh
   VPS_NODE_NAME="InstaBox-Node-1" ./deploy/vps-hermes-setup.sh
   ```
   *(Repeat on Node 2 with `VPS_NODE_NAME="InstaBox-Node-2"` and reuse the same `HERMES_BRIDGE_SECRET` so both nodes share trust.)*
3. Publish ports `3000` (Website) and `3100` (Hermes Bridge) via InstaBox CLI on your local terminal:
   ```bash
   npx instabox@latest port publish <node-1-id> 3000
   npx instabox@latest port publish <node-1-id> 3100
   npx instabox@latest port publish <node-2-id> 3100
   ```
4. Configure AI Studio **Settings > Secrets**:
   - `DAHL_API_KEY` — your Dahl inference bearer token (`zai-org/GLM-5.3-Flash`, 95s think timeout + automatic fallback to `DeepSeek-V4-Flash-0731`, `MiniMax-M2.7`, and Gemini)
   - `VPS1_HERMES_URL` — published HTTPS URL for Node 1 port `3100`
   - `VPS2_HERMES_URL` — published HTTPS URL for Node 2 port `3100`
   - `HERMES_BRIDGE_SECRET` — secret generated in Step 2

## Security Highlights
- `hermes-bridge.mjs` requires timing-safe `Bearer HERMES_BRIDGE_SECRET` auth for skill installs and website management tasks.
- Skill IDs are strictly validated (`^[a-zA-Z0-9_/@.-]{2,80}$`) and executed via `execFile` with argument arrays (zero shell interpolation).
- Per-user artifacts and workspaces in `VPS_DATA_DIR` are confined per authenticated user ID (`path.resolve` boundary checks) with server-enforced 512 MB quotas on the Free plan.
