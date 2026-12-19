# Expense Management

A personal expense manager with multi-user login.

- **Frontend:** React 18 + Vite, React Router, Recharts, Axios
- **Backend:** Node.js + Express, Mongoose ODM (JWT auth)
- **Database:** MongoDB
- **Reports:** Monthly and yearly, downloadable as Excel (.xlsx) or PDF

## Features

| Module | What you can do |
|---|---|
| Auth | Register, log in, log out (JWT) |
| Profile | Update name and email, change password, delete account |
| Bank accounts | Add, view, edit, delete. Mark inactive instead of deleting if it has expenses |
| Categories | EMI, Bills, Investment, Purchases, Pocket Money, Medical Bills, Vehicle Maintenance are created for every new user. Add, rename and delete categories and sub-categories |
| Expenses | Add, view, edit, delete. Each expense is linked to a category, sub-category, bank account and payment mode. Filter by date, category, bank and notes |
| Dashboard | Monthly total, change vs last month, daily average, category pie chart, 6-month trend, spend per bank |
| Reports | Monthly and yearly reports with Excel and PDF download |

## Requirements

- Node.js 18 or newer (20+ recommended)
- npm
- MongoDB, either:
  - **Local:** MongoDB Community Server running on `mongodb://127.0.0.1:27017`, or
  - **Cloud:** a free MongoDB Atlas cluster (copy its connection string)

## Setup

Open two terminals.

### 1. Backend

```bash
cd backend
npm install
npm run dev        # starts the API on http://localhost:5000
```

A ready-to-use `backend/.env` is included:

```
PORT=5000
MONGODB_URI="mongodb://127.0.0.1:27017/expense_management"
JWT_SECRET="dev-secret-change-me-before-deploying"
JWT_EXPIRES_IN="7d"
CLIENT_URL="http://localhost:5173"
```

- Using Atlas? Replace `MONGODB_URI` with your Atlas connection string.
- Before deploying anywhere public, change `JWT_SECRET` to a long random string.
- Collections and indexes are created automatically on first use, so there is no migration step.

### 2. Frontend

```bash
cd frontend
npm install
npm run dev        # opens on http://localhost:5173
```

The Vite dev server proxies `/api` to `http://localhost:5000`, so no extra configuration is needed.

### 3. Use it

1. Open http://localhost:5173 and create an account.
2. Add a bank account (Bank Accounts page).
3. Add expenses (Expenses page). Categories are already set up for you.
4. See the Dashboard and download reports from the Reports page.

## Data model (MongoDB collections)

| Collection | Main fields |
|---|---|
| `users` | name, email (unique), passwordHash |
| `bankaccounts` | user, bankName, accountType, last4, openingBalance, isActive |
| `categories` | user, name, isDefault, `subCategories[]` (embedded: name) |
| `expenses` | user, category, subCategory, bankAccount, amount, expenseDate, paymentMode, notes |

Sub-categories are embedded inside their category document. Every document except users carries a `user`
reference, and every query filters by it, so users only ever see their own data.

## Project structure

```
expense-management/
├── backend/
│   └── src/
│       ├── app.js, server.js
│       ├── config/db.js       MongoDB connection
│       ├── models/index.js    Mongoose schemas
│       ├── middleware/        auth (JWT), error handling
│       ├── utils/             validation helpers, report builder, Excel/PDF exporters
│       └── modules/
│           ├── auth/  users/  banks/  categories/
│           └── expenses/  dashboard/  reports/
└── frontend/
    └── src/
        ├── api/               axios client (adds the JWT automatically)
        ├── context/           AuthContext
        ├── components/        Layout, Modal
        ├── pages/             Login, Register, Dashboard, Expenses, Banks,
        │                      Categories, Reports, Profile
        └── utils/format.js
```

## API overview

All routes except `/api/auth/*` need the header `Authorization: Bearer <token>`.
Ids are MongoDB ObjectId strings.

| Area | Endpoints |
|---|---|
| Auth | `POST /api/auth/register`, `POST /api/auth/login` |
| User | `GET /api/users/me`, `PUT /api/users/me`, `PUT /api/users/me/password`, `DELETE /api/users/me` |
| Banks | `GET/POST /api/banks`, `GET/PUT/DELETE /api/banks/:id` |
| Categories | `GET/POST /api/categories`, `PUT/DELETE /api/categories/:id` |
| Sub-categories | `POST /api/categories/:id/subcategories`, `PUT/DELETE /api/subcategories/:id` |
| Expenses | `GET/POST /api/expenses`, `GET/PUT/DELETE /api/expenses/:id` (filters: `from`, `to`, `categoryId`, `bankAccountId`, `search`, `page`, `limit`) |
| Dashboard | `GET /api/dashboard/monthly?month=YYYY-MM` |
| Reports | `GET /api/reports/monthly?month=YYYY-MM`, `GET /api/reports/yearly?year=YYYY` |
| Export | `GET /api/reports/monthly/export?month=YYYY-MM&format=xlsx\|pdf`, `GET /api/reports/yearly/export?year=YYYY&format=xlsx\|pdf` |

## Notes

- **Deleting:** a bank account or category that already has expenses cannot be deleted. Mark the bank inactive instead.
- **PDF currency:** PDFs show amounts as `Rs.` because the built-in PDF font has no rupee symbol. Excel uses ₹.
- **Backend won't start?** Check that MongoDB is running and `MONGODB_URI` in `backend/.env` is correct.
- **Production build:** run `npm run build` in `frontend`, serve the `dist` folder, and point `/api` at the backend
  (and set `CLIENT_URL` in `backend/.env` to the frontend URL).

## Ideas for next steps

Budgets per category, income tracking, recurring expenses, EMI/loan tracker, reminders, receipt uploads.
