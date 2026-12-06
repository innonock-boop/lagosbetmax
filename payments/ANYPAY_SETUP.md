# AnyPay Tanzania setup for LagosBetMax

API base: `https://anypaytanzania.com/api/payments`

Required private Render environment variables:
- `ANYPAY_ACCESS_TOKEN`
- `ANYPAY_API_KEY`
- `ANYPAY_BASE_URL` (default shown above)

Implemented server-side API calls:
- `POST /wallet/pull/` to initiate a mobile-money deposit.
- `GET /check-order-status/?order_id=...` to verify the provider's final status.

LagosBetMax does not trust the browser redirect as proof of payment. It checks the order status from the server and credits the ledger once only if the provider reports `COMPLETED` and the amount matches the stored transaction.

The public AnyPay API reference does not specify a cryptographic webhook signature format in the material reviewed, so this build does not treat an unsigned callback as proof of payment. Status verification is used instead.

## Critical launch gates
Keep all three false until the necessary documents and merchant permissions are verified:
- `PAYMENTS_ENABLED=false`
- `TZ_GAMING_LICENSE_APPROVED=false`
- `ANYPAY_MERCHANT_APPROVED_FOR_BETTING=false`

Withdrawals remain disabled until the merchant payout terms, callback verification, KYC/AML, withdrawal limits, and reconciliation workflow have been validated. Never paste API secrets into GitHub or the frontend.
