# MyBudgetAI 2.0

**How much can I spend today without forgetting the bills due this month?**

MyBudgetAI is a personal budget planner for rupee spending. It subtracts what you’ve already spent and sets aside what you still owe. Then it shows how much you can spend per day through the end of the month.

[**Open the live app**](https://mybudgetai-5lbn.onrender.com/) · [**Try the guest demo**](https://himesh94raj.github.io/MyBudgetAI/preview/) · [**Run it locally**](v2/README.md#run-it)

![MyBudgetAI dashboard showing the daily allowance, cash flow and category budgets with sample data](docs/overview.webp)

*The dashboard with sample data. No account needed.*

## See it in 60 seconds

1. Open the [guest demo](https://himesh94raj.github.io/MyBudgetAI/preview/) and choose **Try sample data**.
2. In **Overview**, check **Spendable per day** to see how planned spending, recorded expenses and unpaid bills affect the number.
3. Enter **₹500** under **What if I spend more?** to see how a purchase changes your allowance without saving a transaction.

**Example:** Plan ₹6,000 for the month, spend ₹1,200, and set aside ₹1,800 for unpaid bills. With 10 days left, that leaves **₹300 per day**. It’s a budget estimate, not your bank balance.

## What you can do

| Feature | How it works |
| --- | --- |
| **Record expenses in plain English** | Type “Spent ₹450 on Swiggy yesterday” or paste a compatible UPI notification. Review the suggested amount, date and category before saving. |
| **Import and review a CSV** | Map your statement to the included template. Preview the rows and choose what to import. Possible duplicates start unchecked. |
| **Plan bills and savings** | Set monthly category limits, reserve money for unpaid bills, and track progress toward savings goals. |
| **Use guest mode or sign in** | Guest records stay in the current browser. Create an account on the live app to see the same budget on another device. |
| **Back up and restore** | Download a private JSON backup and review it before replacing existing records. |

Transaction drafts use local rules. The optional **Explain with on-device AI** button summarizes monthly totals on supported browsers; the calculated summary works without it. There’s no live bank or UPI connection.

## How it’s built

| Layer | Stack |
| --- | --- |
| Frontend | React + Vite |
| API | Python + FastAPI |
| Storage | PostgreSQL on Neon for hosted accounts; SQLite for local development; browser storage for guests |
| Hosting | Render for the full app; GitHub Pages for the guest demo |

The first visit to the hosted app after inactivity may take a little longer. To explore without entering personal information, use the sample budget.

## Work on the project

The full app lives in [`v2/`](v2/). The [developer guide](v2/README.md) covers local setup, environment variables, deployment and tests. The [original browser-only demo](https://himesh94raj.github.io/MyBudgetAI/) is still available.
