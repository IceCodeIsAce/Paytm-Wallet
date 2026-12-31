# Fold Wallet

A portfolio edition of the Paytm Wallet project, built with React, Tailwind CSS, Express and MongoDB. All balances are simulated and stored in integer paise.

Choose **Try Live Demo** to open a private wallet with ₹10,000 and five fictional recipients. Search by name, enter an amount, review the payment and confirm it. The receipt and both wallets’ transaction histories come from the same database transaction as the balance updates. Registered users can sign in, manage their profiles and transfer to other registered users.

## Run locally

Use Node.js 22.12 or later and npm. From the repository root:

```sh
npm run setup
npm run db
```

Leave the database running. In a second terminal:

```sh
npm start
```

Open [Fold Wallet](http://localhost:3000). Setup installs locked dependencies and creates a private `backend/.env` with a random JWT secret. The database launcher uses `mongod` on PATH or the existing `.wallet-local/mongod.exe` on Windows. Wallet data persists in `.wallet-local/data`. For a new machine, install MongoDB Community Server 8 or use an existing replica set.

To use Atlas, set `MONGO_URI` in `backend/.env` to a replica-set connection string including the database name, then run `npm start`. The older `mongo_string` setting is also supported. A standalone MongoDB server cannot execute multi-document transfers.

## Development

With MongoDB running, use two terminals for hot reload:

```sh
npm run dev --prefix backend
npm run dev --prefix frontend
```

Vite prints the frontend URL and proxies API calls to the backend port. To run checks:

```sh
npm run lint
npm test
npm run build
```

Tests create and remove their own database. Set `WALLET_TEST_MONGO_URI` to use a different test replica set.

## Demo lifecycle

Each session has its own user, wallets and receipts. The API limits discovery and transfers to the same session. Registered wallets use a separate directory. Exit deletes the demo data immediately. Sessions expire after one hour, and MongoDB TTL indexes clean up abandoned data. Reset restores the opening balances and clears that session’s history.

Creation is capped at 12 sessions per client address and 300 sessions overall per hourly window. A session can complete 100 transfers and resets combined. Transfer requests from the UI include a unique reference so a retry returns the original receipt.

## Separate frontend and API hosting

The local server serves the production frontend and API together. For separate hosting, use `frontend` as the Vite project root and `backend` as the Express API project root. The frontend includes a SPA fallback and the backend includes a serverless API entry point with a reusable database connection.

| Setting | Location | Purpose |
| --- | --- | --- |
| `MONGO_URI` | Backend | Replica-set URI with a database name |
| `JWT_SECRET` | Backend | Private token signing secret |
| `PORT` | Backend | Local port, default 3000 |
| `CORS_ORIGINS` | Backend | Comma-separated exact frontend origins for cross-origin browser access |
| `VITE_API_URL` | Frontend | API base URL including `/api/v1`, defaults to the same origin |

Only the public API URL belongs in the frontend environment. See each project’s `.env.example` for configuration. The app requires a database user with permission to manage its collections, transactions and indexes.

**Author** · Tarush Dixit
