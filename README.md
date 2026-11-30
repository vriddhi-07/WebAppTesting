# WebAppTesting

End-to-end functional testing of a full-stack MERN web application with
[Playwright](https://playwright.dev), for the CSE731 Software Testing course project.

The application under test is **ProShop v2**, an open-source e-commerce store
by Brad Traversy ([bradtraversy/proshop-v2](https://github.com/bradtraversy/proshop-v2),
MIT licence). Its original README, including the licence, is in
[PROSHOP_README.md](PROSHOP_README.md).

## Repository layout
- `backend/` - Express API, Mongoose models, database seeder
- `frontend/` - React client
- `e2e/` - Playwright test suite (Chromium)

## Running the tests
Setup and run instructions are in [e2e/README.md](e2e/README.md).
