# MyBudgetAI

A personal budget planner for everyday rupee spending. Type “Spent ₹450 on Swiggy yesterday,” review the suggested category, amount and date, and save it. Track income, see what remains of each monthly category budget, and update a savings goal.

[Open MyBudgetAI](https://himesh94raj.github.io/MyBudgetAI/)

The entry parser uses local keyword and amount rules. Suggestions are editable. All records are stored in the current browser. Clearing browser data deletes them. Category limits also produce a daily spending allowance for the remaining days of the month. On browsers with the built-in LanguageModel API, an optional on-device AI can explain the monthly totals. The first use may download a model. The calculated briefing works in other browsers. There is no account or cloud sync.

## Run locally

From the project folder run `python -m http.server 8000` and open `http://localhost:8000`. The interface uses plain HTML, CSS and JavaScript. GitHub Pages serves the root of main.
