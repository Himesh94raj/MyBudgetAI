# MyBudgetAI

**Know what you can spend today after setting aside this month’s bills.**

MyBudgetAI is a personal budget planner for rupee spending. Track income and expenses, plan bills and savings goals, and see what a new purchase would do to your daily spending allowance before you commit.

[**Open the live app**](https://mybudgetai-5lbn.onrender.com/) · [**Try with sample data**](https://himesh94raj.github.io/MyBudgetAI/preview/) · [**Features**](#features) · [**Architecture**](#architecture)

![MyBudgetAI dashboard with a daily spending allowance, cash flow and category budgets](docs/overview.webp)

*The Overview dashboard, shown with sample data.*

## Table of contents

- [About](#about)
- [Features](#features)
- [Getting started](#getting-started)
- [Tech stack](#tech-stack)
- [Architecture](#architecture)
- [Project structure](#project-structure)
- [Configuration](#configuration)
- [Testing](#testing)
- [Security and privacy](#security-and-privacy)

## About

A bank balance tells you what you have today. It doesn’t show how much of it you’ve already set aside for rent, subscriptions or other bills. MyBudgetAI starts with your monthly category limits, subtracts recorded expenses and unpaid bills due that month, then spreads what’s left across the remaining days.

**Example:** A ₹6,000 budget, ₹1,200 already spent and ₹1,800 in upcoming bills leave ₹3,000. With 10 days left, that’s **₹300 per day**. A ₹500 purchase would bring it down to **₹250 per day**. This is a budget estimate, not your bank balance.

## Features

| Feature | What you can do |
| --- | --- |
| **Daily allowance** | See your spendable amount after unpaid bills. Use the purchase simulator to try a price without saving a transaction. |
| **Quick entry** | Type “Spent ₹450 on Swiggy yesterday” or paste a compatible UPI notification. Check the draft’s amount, category and date before saving. |
| **Transactions and CSV import** | Search or edit past entries. Preview CSV rows before importing; possible duplicates are unchecked by default. |
| **Bills and savings** | Set category limits, keep track of upcoming bills and record progress toward savings goals. |
| **Guest mode and accounts** | Work in one browser as a guest, or sign in on the live app to make your budget available across devices. |
| **Backup and restore** | Download a JSON backup. Preview its contents before restoring it over an existing budget. |
| **Monthly briefing** | Read a summary calculated by the app. On supported browsers, optionally ask the on-device model to explain it in plain language. |

Quick entry uses rules and needs no AI API key. There’s no live connection to your bank or UPI account.

## Getting started

### Try it online

1. Open the [guest demo](https://himesh94raj.github.io/MyBudgetAI/preview/) and choose **Try sample data**. No sign-in or installation needed.
2. Under **Overview**, find **Spendable per day** and check what was set aside for bills.
3. Enter **₹500** in the purchase simulator and watch the daily amount change. Nothing is saved.

Use the [live app](https://mybudgetai-5lbn.onrender.com/) when you want to create an account and sync across devices. It may take a moment to open after inactivity. The [original browser-only version](https://himesh94raj.github.io/MyBudgetAI/) is also available.

### Run on your computer (optional)

This is for developers who want to inspect or change the code. It starts a separate copy on your computer; it does not change the public app. You’ll need Git, Node.js 22.12+ or 24, and Python 3.11+.

**Windows PowerShell:**

```powershell
git clone https://github.com/Himesh94raj/MyBudgetAI.git
cd MyBudgetAI/v2
npm ci
python -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r requirements.txt
npm run build
.\.venv\Scripts\python.exe -m uvicorn server:app
```

Open [http://127.0.0.1:8000](http://127.0.0.1:8000). Local accounts use SQLite by default; no PostgreSQL server or API key is needed. See the [developer guide](v2/README.md#run-it) for macOS/Linux and live reload.

## Tech stack

| Layer | Technology |
| --- | --- |
| Frontend | React, Vite and CSS |
| API | Python, FastAPI and Uvicorn |
| Storage | Browser storage for guests, SQLite for local accounts, and Neon PostgreSQL for hosted accounts |
| Hosting | Render serves the full app; GitHub Pages serves the guest demo |
| Tests | Node’s test runner, Python unittest, FastAPI TestClient and Playwright |

## Architecture

```mermaid
flowchart LR
    subgraph Browser["Browser"]
        UI["React dashboard"]
        Logic["Budget calculations and draft parsing"]
        Guest[("Guest storage")]
        AI["Optional on-device briefing"]
        UI --> Logic
        UI -->|"Guest mode"| Guest
        Logic -.->|"Calculated totals"| AI
    end
    UI -->|"Signed in: HTTPS and session cookie"| API["FastAPI"]
    API -->|"Hosted accounts"| PG[("Neon PostgreSQL")]
    API -->|"Local accounts"| SQLite[("SQLite")]
```

- The browser calculates allowance, prepares transaction drafts and previews imports. Optional AI only explains calculated totals; the core app works without it.
- In the full app, FastAPI serves the frontend and account API from the same origin. Account saves include a revision so an older tab can’t silently overwrite newer data.
- The GitHub Pages build runs without the account API. Budgets made in guest mode stay in that browser.

## Project structure

```text
MyBudgetAI/
├── v2/
│   ├── main.jsx            React dashboard and user interactions
│   ├── domain.mjs          Budget math, parsing, import and backup logic
│   ├── server.py           Account API and database access
│   ├── domain.test.mjs     Budget and data tests
│   ├── test_server.py      Account API tests
│   ├── test_postgres.py    Optional PostgreSQL integration test
│   ├── smoke_browser.py    Optional browser test
│   └── README.md           Developer guide
├── docs/overview.webp      Dashboard screenshot
├── preview/               Built guest demo
└── render.yaml             Hosting configuration
```

## Configuration

| Setting | Purpose |
| --- | --- |
| `DATABASE_URL` | PostgreSQL connection for hosted accounts. Leave unset to use SQLite locally. |
| `BUDGET_DB` | Optional path to the local SQLite file. |
| `BUDGET_ORIGIN` | Public app origin for a custom deployment, or the frontend origin when using live reload. |
| `BUDGET_HTTPS` | Set to `1` for secure cookies on an HTTPS deployment. |

See the [deployment instructions](v2/README.md#host-accounts-on-free-plans) for running the full app. Store database credentials in the host’s private environment settings, never in GitHub.

## Testing

From `v2/`, run `npm test` for budget and import logic. In your Python virtual environment, install `httpx` and run `python -m unittest test_server` for account API tests. The [developer guide](v2/README.md#tests) also covers optional Chromium and PostgreSQL checks.

## Security and privacy

- Guest records are stored in the browser and aren’t sent to the API. Use the sample dataset if you just want to explore.
- Account passwords are salted and hashed with scrypt. Sessions use expiring HttpOnly cookies, and the API keeps each account’s records separate.
- JSON backups can contain financial details. Store them privately. Email verification and password recovery are not implemented.
