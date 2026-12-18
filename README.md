# Celstroke

[Try the interactive demo](https://losova.github.io/celstroke/) · [Duat Realm Studio](https://www.duatrealmstudio.com/)

[![Celstroke review of a gondola shot with frame notes](docs/Celstroke.jpg)](https://losova.github.io/celstroke/)

Play *Last car home*, select a note to jump to a frame, or open an MP4 from your device. The sample keeps edits in the current tab. Export a PDF before leaving. Press Space to play or pause and use the arrow keys to step at the selected rate.

The Pages workflow runs `npm run build:portfolio` for a static demo under `/celstroke/`. It needs no server keys. Run the standard build for desktop and shared reviews.

Celstroke is a React + Express review app for animation teams. Animators can upload an MP4, get a shareable review link, collect timestamped notes and frame annotations, translate vague feedback into actionable creative direction, and export a clean PDF report.


## Reviewing a cut

Set **In** and **Out** on the player or use I and O while the player has focus outside inputs. Select **Loop** to repeat that range. Choose a step rate for the arrow keys. Stepping uses seconds divided by the selected frame rate, so variable frame rate media may land between source frames.

Use **Compare cuts** to load a second local MP4. Drag the split to compare the same moment. Both cuts start at zero. Audio and drawings belong to A, and B holds its last frame if it ends first. This is a playback aid, not timecode synchronization.

## Classroom walkthrough

1. In the browser demo or desktop sample, select **Classroom**. Open the same authorized MP4 on each device or use the included shot.
2. Enter a shared brief and an optional nickname. Avoid names, grades and confidential material. Try “Where does the cabin feel weightless?”
3. Pause at a frame. Write a strength, a question or a suggestion. Score staging, timing, motion and story under **Rubric**. Leave unrated items blank and propose one change.
4. Under **Exchange notes**, save a JSON file. Share it through an approved channel. On the same clip, import each review and look under **Rubric** for peer cards. Existing IDs are kept when a file is imported twice. The file contains all saved notes and rubrics, including previously imported ones. It does not verify who wrote them.
5. Search the notes, mark revisions resolved and export a PDF for the next pass. Save before reloading. Drawings are temporary and the PDF lists their timestamps. A notes file contains neither video nor drawings.

Classroom feedback and resolution are local to the sample player. The hosted shared-review API remains separate.

## Portfolio evaluation and classroom use

[License](LICENSE) · [Terms](client/public/terms.html) · [Privacy](client/public/privacy.html) · [Contact Duat Realm Studio](https://www.duatrealmstudio.com/contact)

Teachers and students may use the official demo and desktop builds for classroom critiques under the included license. Use authorized sample material. The app asks for confirmation before upload and before sending a note to OpenAI. Owners can permanently delete the active review below the player. A PDF export is a separate copy. The root build and development scripts generate the license and third party notices from the installed packages.

## Stack

- React + Vite in `client/`
- Express in `server/`
- Local desktop storage for zero-config downloads
- Optional Supabase Storage/Postgres for hosted cloud mode
- Fabric.js for the annotation overlay
- Tailwind CSS for the dark review UI
- OpenAI GPT-4o for AI note translation
- Optional local developer checkout with test keys only
- jsPDF for client-side report export

## Environment For Hosted Mode

The desktop download does not require environment variables. For the hosted
web app or production cloud mode, copy `.env.example` to `.env` and fill in:

- `SUPABASE_URL`
- `SUPABASE_PUBLISHABLE_KEY`
- `SUPABASE_SECRET_KEY`
- `OPENAI_API_KEY`
- `APP_BASE_URL`
- `CELSTROKE_UPLOAD_PASSWORD`
- `MONTHLY_PRICE_USD`
- `STRIPE_SECRET_KEY`
- `STRIPE_PRICE_ID`
- `STRIPE_WEBHOOK_SECRET`

OpenAI calls are server-side only. Do not expose an OpenAI key with a `VITE_` prefix.

Use Node 24. For hosted deployments, set `STORAGE_MODE=supabase`, set `APP_BASE_URL` to the exact HTTPS origin, and set `CELSTROKE_UPLOAD_PASSWORD` to an independent random ASCII password of at least 16 characters. Store it in the server secret manager and share it only with trusted uploaders. Never use a provider key as this password. Uploads remain closed without it. Local loopback mode needs no password.

New video buckets are private. Before deploying over an existing installation, confirm that playback works through the signing route, then make the existing `translate-videos` bucket private and review its access policies. The code does not change existing bucket permissions. Old direct public URLs may remain accessible until storage and cache settings are addressed. Review links are bearer links. A guest decision does not verify identity. Save owner links securely. They are no longer recovered from browser storage.

Checkout is disabled in the desktop app and in production. A local developer can opt into test checkout with `NODE_ENV=development`, `CELSTROKE_TEST_CHECKOUT=true` and Stripe test credentials. Use fictitious data only. Live subscriptions require account provisioning, verified payment fulfillment, clear recurring terms and a cancellation flow. See [deployment review](SECURITY.md).

## Database Setup For Hosted Mode

Run these SQL files in the Supabase SQL editor:

1. [supabase/translate_projects.sql](supabase/translate_projects.sql)
2. [supabase/video_annotations.sql](supabase/video_annotations.sql)
3. [supabase/timestamped_notes.sql](supabase/timestamped_notes.sql)
4. [supabase/saas_foundation.sql](supabase/saas_foundation.sql)

The SaaS foundation adds workspace, client, subscription, project version,
approval status, invite, task, and activity tables. Run it before using the new
client portal metadata fields in production.

## Development

Use Node 24 and install dependencies:

```bash
npm ci
```

For Vite development set `APP_BASE_URL=http://localhost:5173` so generated review links use the development frontend. For a standalone local build use `http://localhost:3001`.

Start the app:

```bash
npm run dev
```

- Client: `http://localhost:5173`
- API: `http://localhost:3001`

## Features

- Upload an MP4 and create a named project with a shareable review URL
- Generate a separate animator owner workspace URL for report export, AI translation, and annotation cleanup
- Preview Stripe Checkout in test mode
- Store optional client names, brand names, accent colors, review deadlines, approval statuses, and version labels
- Mark reviews as changes requested, approved, or final delivered
- Load a clean viewer page with Supabase-backed playback
- Draw pen, circle, and arrow annotations while the video is paused
- Save timestamped notes while paused or playing
- Translate each note through an owner-only server-side OpenAI route and store the JSON response in `ai_translation`
- Export a PDF report from the upload view with notes, AI summaries/actions, and annotation timestamps

## Testing

Run the full test suite:

```bash
npm test
```

Build the client:

```bash
npm run build
```

## Desktop App Builds

Celstroke can also run as an Electron desktop app. The desktop app starts the
local Express server, opens the React review UI in a native window, and stores
videos, projects, notes, annotations, and reports in the user's app data folder.
No Supabase URL, Supabase key, or OpenAI key is required for the downloadable
demo. If no OpenAI key is present, Celstroke uses a local creative-direction
fallback for the Translate button.

Run the desktop app locally:

```bash
npm run desktop
```

Build installers on your machine:

```bash
npm run dist:mac
npm run dist:win
npm run dist:linux
```

The packaged desktop app creates an optional `.env` file the first time it
opens, but it defaults to `STORAGE_MODE=local` and `AI_FALLBACK_ENABLED=true`.
Only edit that file if you want to connect a personal cloud Supabase/OpenAI
setup later. Do not hard-code production secret keys into the app source or
commit a real `.env` file to GitHub.

GitHub Actions will also build desktop artifacts whenever `main` is pushed. The
workflow is in `.github/workflows/desktop-build.yml`, and completed desktop
downloads appear under the workflow run's artifacts. For Windows, download
`celstroke-windows`, extract it, and run `Celstroke.exe`.

## Render Demo Deployment

This repo includes `render.yaml` for deploying the whole app as one Render Web
Service on the free plan. The build step creates the React app in `client/dist`,
then the Express server serves that frontend and the API from the same URL.

1. Push this repo to GitHub.
2. In Render, choose **New +** -> **Blueprint**.
3. Connect the GitHub repo and let Render detect `render.yaml`.
4. Fill in the required environment variables when Render asks:

- `SUPABASE_URL`
- `SUPABASE_PUBLISHABLE_KEY`
- `SUPABASE_SECRET_KEY`
- `OPENAI_API_KEY`
- `APP_BASE_URL`
- `CELSTROKE_UPLOAD_PASSWORD`

Set `APP_BASE_URL` to the final Render URL, for example:

```bash
https://your-service.onrender.com
```

Render settings if you create the service manually instead of using Blueprint:

```bash
Build Command: npm ci --include=dev && npm run build
Start Command: npm run start
Health Check Path: /api/config
```

Render free web services are good for demos, but they can have free-tier
limitations such as slower cold starts.

## School Macs

[Open Classroom](https://losova.github.io/celstroke/school/) · [Download the offline ZIP](https://losova.github.io/celstroke/Celstroke-School.zip)

Run `npm run build:school` after installing dependencies. Distribute the entire
`release/Celstroke School` folder as a ZIP. Extract and open index.html locally
in Chrome or Edge. See [lab instructions](docs/School%20Macs.txt) for the student
account check. This offline build opens in Classroom mode and uses the sample
player without a server. Keep the assets together.
