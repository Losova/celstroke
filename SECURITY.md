# Celstroke deployment checklist

## Access and storage

* Use Node 24 and HTTPS for hosted installations. Set the exact public origin in `APP_BASE_URL`. Set `TRUSTED_PROXY_HOPS` only after verifying the number of trusted proxies in front of the API. With its default of zero a shared proxy may cause users to share a rate limit.
* Set `CELSTROKE_UPLOAD_PASSWORD` in the hosting service before updating. Use a unique, randomly generated ASCII password of at least 16 characters, distinct from all API credentials. Only trusted studio staff should receive it. A shared password does not identify individual staff. Local desktop mode binds to loopback by default.
* Apply the table setup in README and verify row level security and grants in the deployed database. Inspect storage policies separately. Confirm signed playback, then restrict any preexisting public video bucket. Check old links, cached copies and backups. Signing a new link cannot revoke copies already downloaded.
* Anyone with a review link can watch, write feedback and record a decision. The owner link also permits translation, annotation cleanup, report export and final delivery. Keep it in a password manager. New links put the token after the URL fragment marker. Legacy owner links can still appear in access logs. Exclude private paths, headers and signed URLs from logs and analytics. Earlier versions may have left owner tokens in browser storage. Preserve the owner links before clearing old site data.
* The database stores owner tokens. Restrict access to the database and backups. Review links have no expiry by default. Set a deadline through the database field `link_expires_at` when needed. The display field for a review due date has no access control effect. Signed playback URLs can remain valid for up to 15 minutes after a permission change.
* Monitor storage and AI costs. Set provider budgets and alerts, restrict provider credentials, and review access logs. Rotate any credentials with evidence of exposure. Never put service credentials into frontend variables, build artifacts or support reports.

## Before commercial release

* The preview includes privacy and terms pages with a studio contact link. Active reviews remain until deleted. Before commercial deployment set a retention schedule for the actual operator and providers. Address permissions for client work, confidential material and third party content. Keep only necessary contact data. The owner deletion control covers active review data. Verify deletion on the deployed database and separately handle logs, copies and backups. There is no automatic purge.
* Hosted storage uses Supabase. When a server OpenAI key is configured, translating a saved note sends its text to OpenAI. The request sets `store: false`. Verify provider retention and contract terms separately. Review these services with clients before using sensitive material.
* Stripe is restricted to test checkout. Verify existing subscriptions separately. Implement account entitlements, webhook processing, cancellation, renewal terms, price verification and consent records before taking payments.
* The repository uses a portfolio evaluation license. Review third party notices for the actual web bundle and packaged desktop releases, including Electron. Public source visibility alone does not grant a general open source license.
* Run `npm ci`, `npm test`, `npm run build`, `npm audit --omit=dev` and `npm audit`. Review outstanding packaging advisories and run all three platform builds. Test actual installed builds with disposable data before distribution.

Report sensitive issues privately to the operator. Never post client media, tokens, passwords or API keys in a public issue.
