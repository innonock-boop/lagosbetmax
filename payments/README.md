# LagosBetMax payment integration layer

This is a provider-neutral integration scaffold, not a live payment gateway.
It is deliberately fail-closed: deposits and withdrawals remain disabled.

## Prepared
- Transaction table with unique client references and idempotency keys.
- Provider reference storage and transaction status lifecycle.
- Webhook event de-duplication (`provider + event_id` unique).
- Wallet account status table (new accounts default to `locked`).
- Authenticated payment status and transaction-history endpoints.
- Environment-variable placeholders for a future provider adapter.

## When a provider is selected
Implement a module under `payments/providers/` using
`provider-contract.example.js`. It must create deposits and payouts server-side,
verify webhook signatures using the provider's official method, validate amount
and currency, prevent replay/duplicate events, and update the immutable wallet
ledger exactly once inside a database transaction. Withdrawals need balance
holds, limits, identity checks, final provider confirmation and reconciliation.

## Configuration later
Set `PAYMENT_PROVIDER`, `PAYMENTS_ENABLED`, `PAYMENT_WEBHOOK_SECRET`,
`PAYMENT_API_KEY`, and `PAYMENT_API_BASE_URL` only in the hosting environment.
Do not enable payments by changing a flag alone. Implement and test the adapter,
ledger posting, webhook verification, payout controls, reconciliation, fraud
controls and required regulatory approvals/licensing first.

## Endpoints
- `GET /api/payments/status` (authenticated): reports integration state.
- `GET /api/payments/history` (authenticated): lists this user's transactions.
- Other `/api/payments/*` routes remain disabled until a provider is implemented.
