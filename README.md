# LagosBetMax v4.0 — Business Platform Foundation

Node.js/Express + SQLite sports betting platform foundation with customer registration/login, PWA-ready responsive front end, admin control centre, event/market management APIs, user and transaction reporting, wallet ledger schema, and AnyPay Tanzania adapter foundation.

## Deploy
- Render Web Service: build `npm install`, start `npm start`.
- Set `JWT_SECRET` to a random secret of at least 32 characters.
- Set `ADMIN_EMAIL` and `ADMIN_PASSWORD` before first start to create the initial Admin Mkuu.
- Attach a persistent disk at `/opt/render/project/src/data`.
- Use Node 20+.

## Included
- Customer site: `/`
- Admin centre: `/admin.html`
- Admin APIs: `/api/admin/*`
- Payment adapter: `payments/providers/anypay.js`
- Payment setup: `payments/ANYPAY_SETUP.md`

## Important integration status
- The platform no longer seeds fictional fixtures. Admin/provider must supply real events and odds.
- No live sports feed is included until a licensed data provider's API details are configured.
- Wager placement and payouts remain unavailable until the applicable approvals and controls are in place. This is not represented as a live-money operator.
- AnyPay adapter requires merchant credentials and provider-side approval. Do not commit secrets to Git.
- Automatic settlement is not active. Admin result entry records results but does not calculate or pay winnings.
- The admin centre is an initial operational dashboard, not a fully audited production control system.

Before public launch, complete security review, backups, monitoring, KYC/age checks, AML/fraud controls, responsible-gambling controls, reconciliation, settlement testing, payment-provider certification, and licensing approvals.

## Winning ticket and sharing
- Ticket page: `/ticket.html?id=BET_ID` (customer must be signed in).
- Ticket API: `GET /api/bets/:id/ticket`, restricted to the owner.
- Ticket layout follows the supplied reference style, using LagosBetMax branding.
- `SHARE YOUR WIN` uses the phone's native share sheet (WhatsApp can be selected); falls back to WhatsApp Web share link.
- Sharing is enabled only when the stored bet state is `won`. No mock winning amount is fabricated.
- The current platform does not yet implement settlement, so genuine WON tickets will appear only after settlement is implemented and a bet is verified as won.


## v6 Winning ticket design
Updated the ticket page to match the user's supplied reference layout: LagosBetMax green header and sports navigation, trophy/congratulations banner, multibet count, odds/stake/potential winnings/payout panel, optional bonus/tax rows only when real stored values exist, individual selections, green win status, two share actions (native share and direct WhatsApp). No bookmaker brand assets or name are copied. Sharing is only enabled for verified WON state.

## v7 App installation
- Added a visible LagosBetMax App installation section on the home page.
- Android/desktop: uses the browser's native `beforeinstallprompt` when available.
- iPhone: shows Add to Home Screen instructions for Safari.
- Added 192px, 512px, and Apple touch PNG icons and updated the PWA manifest/service worker cache.
- This creates an installable PWA. It does not create an Android APK or an iOS App Store package; those require a separate native build and store review.
- PWA installation requires HTTPS (for example, after deploying to Render with TLS).
