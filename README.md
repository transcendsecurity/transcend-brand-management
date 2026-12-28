# Transcend brand rules

The single source for the Transcend Security brand design checker.

- `transcend-brand-reference.md`: the guidelines and every rule the checker scores. **Edit this file to change a rule.** The ChatGPT checker reads it fresh at the start of every review.
- `gpt-instructions.md`: how the Custom GPT is set up, and the instructions to paste into it.
- `gpt-action-schema.yaml`: the GPT Action that fetches the reference from this repo.

Keep rule ids (`r-`, `d-`, `b-`, `c-`) stable so reports stay comparable. When a rule changes here, ask Claude to update the Claude checker to match.

## Pocket Brand Manager

A brand check app for coworkers outside Marketing who make their own pieces. It runs in the browser and in Microsoft Teams. Files are checked on the person's device and are never uploaded.

- `docs/`: the app (`index.html`, `app.js`, `app.css`, `assets/`), served by GitHub Pages.
- `docs/teams-config.html`: the setup page Teams shows when the app is added to a channel.
- `teams/`: the Teams app package (`manifest.json`, `color.png`, `outline.png`, and `pocket-brand-manager-teams-app.zip`).

### What it checks

1. Size and shape for where the piece runs (feed 1080 × 1350, square, Story or Reel, one-pager).
2. File name against the naming patterns (dates as yyyymmdd), with a suggested name.
3. Colors against the brand palette, including the G-Shock rules for Fire Watch.
4. The caption against the voice and word list (optional).
5. Logo and fonts as a guided self-check, since they can't be checked reliably from pixels.

The rules live in `docs/app.js` (`PALETTE`, `SHAPES`, `TOPICS`, `BANNED`, `NAME_PATTERNS`). When a rule changes in `transcend-brand-reference.md`, update `docs/app.js` to match.

### Turn on GitHub Pages

Settings > Pages > Build and deployment: Source "GitHub Actions". The workflow in `.github/workflows/pages.yml` then publishes the app and `transcend-brand-reference.md` (as `brand-reference.md`) every time `main` changes. The app is at https://transcendsecurity.github.io/transcend-brand-management/ and the live rules at https://transcendsecurity.github.io/transcend-brand-management/brand-reference.md, which the ChatGPT checker reads too.

### Live rules

The app reads `brand-reference.md` each time it opens. Its guidelines page shows the reference's Logo, Palette, Typography, Voice, Channel sizes and File naming sections, and the color and word checks use its palette and "Avoid" list. Size presets and file-name patterns are still in `docs/app.js`. "Open the full Brand Guidelines" links to the Brand Guidelines in Claude (`BRAND_GUIDELINES_URL`); share that with "Anyone with the link" so people without Claude can open it.

### Add it to Teams

1. Quick, no admin needed: in the channel, select + (Add a tab) > Website, name it "Pocket Brand Manager" and paste the Pages address.
2. As an app with its own icon: in Teams, Apps > Manage your apps > Upload an app > Upload a custom app, and choose `teams/pocket-brand-manager-teams-app.zip`. Custom app upload must be allowed by a Teams admin. After it is installed, add it to the channel from the channel's + (Add a tab).

### Settings

At the top of `docs/app.js`:

1. `WORKFLOW_URL`: the address of the Teams workflow "Post to a channel when a webhook request is received" for the Marketing channel. Reports post there as a card. Empty means "Copy report for Marketing" instead.
2. `BRAND_GUIDELINES_URL`: the living Brand Guidelines.
