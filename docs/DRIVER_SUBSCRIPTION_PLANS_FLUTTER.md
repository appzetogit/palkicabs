# Driver subscription: daily, weekly and monthly plans (Flutter)

Audience: Flutter developer, PALKI driver app.
Backend change: a plan now has a **validity** (`durationDays`). Before this, every pass lasted one day whatever the plan said.

## What changed for the app

`GET /api/v1/drivers/subscription` returns a list of plans. Each plan now has `durationDays`:

```json
{
  "enabled": true,
  "required": false,
  "status": "expired",
  "expiresAt": null,
  "plans": [
    { "id": "…", "name": "Daily Pass",   "amount": 99,   "durationDays": 1,  "vehicleClasses": ["bike","auto","car"], "howItWorks": "" },
    { "id": "…", "name": "Weekly Pass",  "amount": 499,  "durationDays": 7,  "vehicleClasses": ["bike","auto","car"], "howItWorks": "" },
    { "id": "…", "name": "Monthly Pass", "amount": 1499, "durationDays": 30, "vehicleClasses": ["bike","auto","car"], "howItWorks": "" }
  ]
}
```

- `amount` is the **total price for the whole validity** (₹499 for 7 days), not per day.
- The list is sorted shortest validity first, then cheapest.
- A driver can now see a daily, a weekly and a monthly option at the same time. Show every plan as a card, for example `Weekly Pass · ₹499 · 7 days`.
- If `durationDays` is missing (old backend), treat it as 1.

## Buying

Unchanged call, now send the `id` of the plan the driver picked:

```
POST /api/v1/drivers/subscription/purchase
{ "planId": "<plan id>", "paymentMethod": "wallet" | "razorpay" | "phonepe" }
```

The response carries `status`, so the new expiry can be shown at once.

| Plan | Pass ends |
|---|---|
| Daily | next cycle hour (default 6:00 AM IST) |
| Weekly | 7 cycles from today's cycle start, at the cycle hour |
| Monthly | 30 cycles from today's cycle start, at the cycle hour |

The cycle hour is an admin setting. Use `currentCycle` and `expiresAt` from the API to show dates, do not compute them in the app.

## Rules the app must show

- While a pass is active the driver **cannot buy another one** (API returns 409 `A subscription is already active until the end of this cycle`). Hide or disable the buy buttons when `status == "active"` and show `expiresAt`.
- A weekly or monthly pass is not refunded if the driver stops using it.
- If admin turns subscriptions off, `enabled` is `false`. Hide the whole subscription UI. Drivers who already hold a pass keep it until it ends, then go back to per-trip commission.
- Errors to show as a message: 400 `Not enough wallet balance for this subscription`, 400 `Choose a subscription plan`, 409 as above.

## History

`GET /api/v1/drivers/subscription/history` is unchanged. `startsAt` and `expiresAt` now span the full week or month for weekly and monthly passes.

## Admin side (for reference)

Admin sets the validity in **Settings > Driver Subscription > Plans**: price, validity (1 / 7 / 30 days) and the vehicle classes it covers.

## Checklist

- [ ] Plan card shows `durationDays` and total `amount`
- [ ] Plans listed shortest validity first
- [ ] Buy buttons disabled with an active pass
- [ ] Expiry date shown from `expiresAt`
- [ ] Hide the section when `enabled` is false
