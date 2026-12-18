# Celstroke

[Reviewing a cut](#reviewing-a-cut) · [Troubleshooting](#troubleshooting) · [Development](#development) · [Deployment](#deployment)

[Try the interactive demo](https://celstroke.onrender.com/) · [Duat Realm Studio](https://www.duatrealmstudio.com/)

[![Celstroke review of a gondola shot with frame notes](docs/Celstroke.jpg)](https://celstroke.onrender.com/)

Play *Last car home*, select a note to jump to a frame, or open an MP4 from your device. The sample keeps edits in the current tab. Export a PDF before leaving. Press Space to play or pause and use the arrow keys to step at the selected rate.

For offline use, [download the school player](#school-macs). For feedback from other people, open a studio hosted instance, enter the studio upload password and upload an MP4 you have permission to share. Save the owner link privately before closing the tab. Send reviewers only the guest link. Anyone with that link can access the review.

## Troubleshooting

- **No upload option**. The public demo and offline player work locally. A shared review needs a configured server.
- **Upload refused**. Check the studio password, MP4 format and 500 MiB limit. If a clip loads but will not play, try an H.264 MP4.
- **Review will not play**. Reopen the review link to request fresh playback access. Send the owner the error message without forwarding private URLs.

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

Desktop and Pages builds need no service credentials. For shared reviews, configure these values in the server secret manager.

- Set `STORAGE_MODE=supabase` and `APP_BASE_URL` to the exact public HTTPS origin.
- Supply `SUPABASE_URL`, `SUPABASE_PUBLISHABLE_KEY` and `SUPABASE_SECRET_KEY` from the same project.
- Generate a separate random ASCII `CELSTROKE_UPLOAD_PASSWORD` of at least 16 characters. Give it only to trusted uploaders. Without it hosted uploads stay closed.

Leave `OPENAI_API_KEY` unset for local fallback. Only enable remote translation with permission to send review text to the provider. Keep secrets out of Git, logs, screenshots and `VITE_` variables. Stripe settings are optional for local test checkout only.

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

Use Git, Node 24 and npm. Run these commands in a terminal.

```bash
git clone https://github.com/Losova/celstroke.git
cd celstroke
npm ci --include=dev
```

For local reviews, put the following in a private `.env` at the repository root before starting the development server. Restart after changes.

```dotenv
STORAGE_MODE=local
APP_BASE_URL=http://localhost:5173
```

Run `npm run dev`. Open http://localhost:5173 with the API running on port 3001. Stop both with Ctrl+C. To test the standalone server, change `APP_BASE_URL` to `http://localhost:3001`, run `npm run build` then `npm start` and open that address. Keep local storage mode on loopback.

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

## Deployment

**Public demo.** Render publishes the sample player from `client/dist` using `CELSTROKE_ROOT_DEMO=true npm run build:portfolio`. It needs no server keys. Keep the separate review service running for existing private review links.

**Classroom and offline downloads.** The [Pages workflow](.github/workflows/portfolio.yml) runs `npm ci --ignore-scripts`, `npm run build:portfolio` and `npm run build:school` in order. It zips `release/Celstroke School` as `client/dist/Celstroke-School.zip` and moves the folder to `client/dist/school` before publishing `client/dist`. Test both links below and open the extracted ZIP offline.

**Shared reviews.** Complete the hosted environment and SQL steps above. Use [Railway](railway.json) or the [Render blueprint](render.yaml) with Node 24, `NODE_ENV=production` and `HOST=0.0.0.0`. Install with `npm ci --include=dev`, build with `npm run build` and launch with `npm run start`. On Render, select **New + → Blueprint**, connect the repository and review the environment prompts before deploying. On Railway, connect the repository and configure service variables before deployment. README changes alone are outside the Railway watch paths. Use `/healthz` for automated liveness probes. It returns `200 ok` without contacting external services or consuming the API quota. Check `/api/config` manually for the expected storage mode and translation settings.

Before inviting reviewers, upload a disposable clip. Open the guest link in a separate browser profile, play the private video and add a note. Confirm the owner can see it, check that the direct public storage URL cannot play it, then remove the test project. Follow the [security checklist](SECURITY.md).

## School Macs

[Open Classroom](https://losova.github.io/celstroke/school/) · [Download the offline ZIP](https://losova.github.io/celstroke/Celstroke-School.zip)

Run `npm run build:school` after installing dependencies. Distribute the entire
`release/Celstroke School` folder as a ZIP. Extract and open index.html locally
in Chrome or Edge. See [lab instructions](docs/School%20Macs.txt) for the student
account check. This offline build opens in Classroom mode and uses the sample
player without a server. Keep the assets together.
