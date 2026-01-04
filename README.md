# Domain Store Pattern with Lit Signals & TypeORM

This repository demonstrates a robust frontend architecture combining **Relational Data** (TypeORM), **In-Memory Database** (sql.js), and **Fine-grained Reactivity** (Lit Signals).

It treats frontend state as a true **Domain Model** with SQL relationships, decoupled from the UI, and persisted transparently.

## 📚 **[Start Here: Codebase Study Guide](./STUDY_GUIDE.md)**

Read the **[Study Guide](./STUDY_GUIDE.md)** for a deep dive into the architecture, data flow, and code walkthrough.

---

## 🌟 Key Features

- **TypeORM in Browser**: Run a real SQL database (SQLite/sql.js) inside the client.
- **Relational Data**: Define Entities (`User`, `Patient`, `Task`) with proper Foreign Keys and relationships.
- **Reactive Repositories**: A custom "Glue Layer" bridging standard TypeORM repositories with Signals.
- **Persistence**: Automatic snapshotting of the database to `localStorage`.
- **Lit Signals**: "Surgical" DOM updates. Components re-render only when their specific data changes.

---

## 🏗️ Architecture

### 1. The Data Layer (TypeORM + sql.js)

Instead of managing raw JSON arrays, we operate on **Entities**.

- We use `sql.js` (WASM) for the driver.
- The entire database is saved/loaded from `localStorage` on init/change.

### 2. The Store Layer (Signals)

Stores (`AuthStore`, `ClinicalStore`) expose data via **Signals**.

- **Read**: `store.patients.all.get()` (Reactive)
- **Write**: `await store.patients.save(patient)` (Async, Transactional)

### 3. The View Layer (Lit)

Components are "dumb" consumers of Signals. They don't know about SQL or storage, they just render the current state.

---

## 🚀 Quick Start

1.  **Install**: `npm install`
2.  **Run**: `npm run dev`
3.  **Verify**: Open DevTools console to see SQL queries executing in real-time!

---

_Built with [Lit](https://lit.dev/), [@lit-labs/signals](https://www.npmjs.com/package/@lit-labs/signals), and [TypeORM](https://typeorm.io/)._
