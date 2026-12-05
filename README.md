# Metal Rates PWA

A Progressive Web App version of the supplied Metal Rates page.

## Included
- Gold (24K), silver and platinum indicative spot estimates in INR
- 1 gram, 10 grams and 1 kilogram views
- Live refresh plus a 15-minute refresh interval while visible
- Last successful rates saved locally and displayed when offline
- Installable PWA manifest, service worker and app icons

## Run locally
Service workers require HTTPS or localhost. Do not open `index.html` directly as a `file://` URL.

For example, with Python installed:
    python -m http.server 8000

Then open:
    http://localhost:8000

## Deploy
Upload the contents of this folder to any static host that serves HTTPS (for example GitHub Pages, Netlify or Vercel). Open the HTTPS URL in Chrome on Android and use the browser's Install app / Add to Home screen option.

## Data notes
Prices are fetched from Gold-API (XAU, XAG, XPT) and open.er-api (USD/INR). Values are indicative spot estimates, not jewellery retail prices or trading quotes. They exclude GST, making charges, local premiums and dealer margins. API availability, response formats, rate limits and CORS policy are controlled by the providers and may change.

## Important limitation
The service worker caches the application shell, not third-party API responses. The app stores the last successful calculated rates in localStorage and uses those as its offline display.
