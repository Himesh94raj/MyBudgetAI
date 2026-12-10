# MyBudgetAI 2.0

A personal budget planner for rupee spending. It answers a simple question: **How much can I spend per day after setting aside the bills I still owe this month?**

- **Overview:** see income, spending, category limits and the daily allowance. Enter a hypothetical purchase to see its effect without recording it.
- **Transactions:** write an expense in plain English or paste a compatible UPI notification. Check the editable draft before saving. You can also import a CSV with a row preview and possible duplicates unchecked.
- **Plan:** set category limits, reserve unpaid bills and track savings goals. Marking a bill paid logs a Bills expense dated today. If you already imported the payment, remove the unpaid reminder instead of logging it twice.
- **Settings:** try guest mode or create an account, download a versioned JSON backup, and review a restore before replacing existing records.

## Try it online

[Open the full app](https://mybudgetai-5lbn.onrender.com/) for accounts and cross-device sync, or [try the GitHub Pages guest demo](https://himesh94raj.github.io/MyBudgetAI/preview/). The guest demo does not send financial records to the server. The free app server may take a moment to wake after inactivity.

## Run it

**Requirements:** Node 22.12+ or 24, and Python 3.11+. Run these from the repository's `v2` directory:

```sh
npm ci
python -m venv .venv
# macOS/Linux:
source .venv/bin/activate
# Windows PowerShell instead: .\.venv\Scripts\Activate.ps1
python -m pip install -r requirements.txt
npm run build
python -m uvicorn server:app
```

Open **http://127.0.0.1:8000**, then choose **Try sample data**. The sample is read-only and separate from your records. To change data in guest mode, exit the sample first. For development with hot reload, set `BUDGET_ORIGIN=http://localhost:5173` for the API, keep it running on port 8000 and run `npm run dev` in a second terminal. Python flags and environment variables apply to the terminal running the API.

## Try it with a blank guest budget

1. In **Plan**, set a Food limit of ₹3,000.
2. In **Transactions**, enter “Spent ₹450 on Swiggy” and confirm the draft.
3. In **Plan**, add an unpaid ₹1,000 bill due this month.
4. Open **Overview**. It divides ₹1,550 by the number of days left this month, including today, and rounds down to the nearest paise. Try another ₹500 expense in the purchase simulator.

The allowance is `(total category limits − all recorded expenses − unpaid bills due in the selected month) ÷ remaining days`, with a floor of ₹0. It’s a budget estimate, not a bank balance or financial advice.

## Data, AI, and deployment

- The React frontend and FastAPI API are served from one origin. Account records are stored in SQLite locally, or in Postgres when `DATABASE_URL` is set; guest records stay in this browser and are **not** sent to the server. Sign in to the same hosted instance from another device to see account records. When deploying with SQLite, back up the database and keep it on a persistent disk. Run SQLite on one API instance only.
- Passwords are salted and hashed with scrypt. Sessions use expiring, HttpOnly cookies. Account reads and writes are scoped to the signed-in user. The API rejects conflicting saves from two tabs rather than silently overwriting the newer state.
- Plain-English entry uses local rules. The optional **Explain with on-device AI** button passes calculated totals to the browser model on supported browsers. A computed summary works without that model or an API key.
- Import format: `date,description,amount,type,category`. Use `YYYY-MM-DD`, positive amounts, `Income` or `Expense`, and an optional category. Map bank exports into the template first. There is no live bank or UPI connection.
- The original app and this app use different browser storage keys. **Find original app records** works on the same origin. To move records across domains, import a v1 JSON export from the original app’s browser. Use **Download records (JSON)** on the original page, then **Settings → Choose JSON backup** in v2. Backups contain private financial records; keep them off public repositories.
- The Dockerfile builds the UI and serves the app on port 8000. Mount persistent storage at `/data`. On a public host, put it behind HTTPS and set `BUDGET_HTTPS=1` and `BUDGET_ORIGIN` to the exact public origin, without a trailing slash. GitHub Pages serves only the guest demo; the API runs on Render. Before using it for real public accounts, add email verification, password recovery and a privacy policy.

## Host accounts on free plans

Use a free Render Docker web service and a separate free Neon Postgres database. Render's free web service does not persist SQLite files and can go to sleep between visits. Neon stores account records independently.

1. Create a Neon Free database for MyBudgetAI. Use a pooled connection URL and keep it private.
2. Deploy this repository as a Render Blueprint using the root `render.yaml`. Confirm the web service is **Free**. Set `DATABASE_URL` in the host's secret environment settings, not in GitHub.
3. When the deploy is healthy, open the HTTPS service URL and test with synthetic account data. The database tables initialize the first time the server needs them.

The app keeps SQLite for local use and refuses to start in the Render configuration if the Postgres URL is missing. To carry existing budget records across installations, export a JSON backup and restore it into a new account. No account passwords or session tokens are included.

## Rebuild the GitHub Pages demo

From `v2`, run `npm ci` and `npm run build:pages`. This replaces the generated `preview/` directory in the repository root. The original demo stays in the root; no changes to the Pages publishing settings are required.

## Tests

```sh
npm test
python -m pip install httpx
python -m unittest test_server
```

For the optional browser smoke test, start the built server on port 8123 with a disposable SQLite database, install Playwright and Chromium (`python -m pip install playwright`, then `python -m playwright install chromium`), and run `python smoke_browser.py`. It writes only synthetic records.

To run the optional PostgreSQL integration test, set `DATABASE_URL` to a disposable test database and run `python -m unittest -v test_postgres`. The test writes only synthetic accounts and records. Unset `DATABASE_URL` for the SQLite test suite.
