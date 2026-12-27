# Wealthstep

## Development

From the workspace root, start the app with:

```powershell
npm run dev
```

Or run the commands from this `wealthstep` directory:

```powershell
npm run dev
npm run build
npm run lint
```

The root npm scripts forward to this Vite application.

## Performance and shared UI

Routes are loaded on demand. Firebase authentication is initialized asynchronously, and Firestore is kept with the customer-management route rather than the initial page bundle.

The shared `AuthPageLayout` is used by the sign-in, registration, password-reset, and email-verification pages. `MainNavigation` is shared by the customer list and customer profile pages. Authentication state stays in React Context; page-specific form and table state remains local to each page.

## Knowledge articles

The Knowledge page uses the public DEV Community API, so it does not require a WordPress site or API key. It loads articles tagged `personalfinance`, `investing`, `business`, and `insurance`, then categorizes them in the UI. The “Most Popular” list ranks by community reactions and comments, using publish date if engagement data is unavailable. Article text and images are hosted by DEV Community; external links open on DEV.to.

## Pricing and insurance planning

Pricing uses reference USD exchange rates from ExchangeRate-API and the currency selected in Global Settings. Plan suggestions and checkout remain locked until the signed-in profile has saved complete Personal Information, the risk questionnaire, Financial Information, Health Plan, Retirement Plan, Family Plan, and Education Plan sections. Checkout is a local simulation with a card-style form and a success popup. Never enter real card details: the form data stays on the page, is not sent to a payment provider or saved, and no money is charged. The simulation requires no paid SMS, payment, or cloud-functions service, does not restrict features, and does not send external email/SMS. Demo receipts and email/SMS previews are stored in the signed-in browser's local storage and shown in Inbox. Renewal reminders are previews and are not delivered automatically. Insurance content is educational guidance based on saved profile data; no insurer, quote, or policy-purchase integration is configured.
