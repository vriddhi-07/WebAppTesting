# E2E tests (Playwright, Chromium)

## One-time setup
1. Prerequisites: Node 18+ and MongoDB 7 running on `localhost:27017`
   (this machine uses portable copies in `D:\tools`).
2. Clone the repository:
   ```
   git clone https://github.com/vriddhi-07/WebAppTesting.git
   cd WebAppTesting
   ```
3. In `WebAppTesting/`: copy `.env.example` to `.env` and set
   `MONGO_URI=mongodb://127.0.0.1:27017/proshop`, `JWT_SECRET=...`, `PAGINATION_LIMIT=8`.
4. Install:
   ```
   npm install                      # repo root (backend)
   npm install --prefix frontend    # frontend
   cd e2e && npm install && npx playwright install chromium
   ```

## Every session (PowerShell)
```
cd D:\st_final_project\WebAppTesting
.\start-mongo.ps1        # window 1 - leave it open
. .\setenv.ps1           # window 2 - puts node/npm on PATH
cd e2e
npm test                 # runs all tests (auto-starts backend :5000 + frontend :3000, reseeds DB)
npm run test:ui          # visual runner for writing/debugging tests
npm run report           # opens the HTML report (pass/fail summary, failure evidence)
npm run codegen          # record clicks into test code
```

## Seed users (password `123456`)
admin@email.com (admin), john@email.com and jane@email.com (customers)

## Layout
```
WebAppTesting/
├── backend/              Express API, Mongoose models, seeder
├── frontend/             React client
├── .env.example          copy to .env (MONGO_URI, JWT_SECRET, PAGINATION_LIMIT)
└── e2e/                  Playwright test project
    ├── playwright.config.js   Chromium only, web servers, screenshots/video/trace on failure
    ├── global-setup.js        reseeds MongoDB before every run
    └── tests/
        ├── helpers/
        │   ├── auth.js        seed users, loginUI()
        │   ├── api.js         apiAs() for direct API calls, product lookups
        │   └── shop.js        seed product data, addToCart(), fillShippingAndPayment()
        ├── smoke.spec.js              setup check (products load, seed user can log in)
        ├── B1-browse-search.spec.js   search, product details, out of stock
        ├── B2-cart.spec.js            add/update/remove, cart persistence
        ├── B3-checkout.spec.js        full checkout, order saved in DB
        ├── B4-admin-products.spec.js  admin create/edit/delete products
        ├── B5-reviews.spec.js         writing reviews
        ├── B6-bypass.spec.js          bypass testing (DOM edits, direct API calls)
        ├── B7-network-failure.spec.js page.route(): abort, HTTP 500, delay
        └── B8-unauthorized.spec.js    role checks, session-data tampering
```
