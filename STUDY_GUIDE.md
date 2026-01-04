# 📘 Codebase Study Guide: TypeORM + Lit Signals

This guide explains how this application combines **Relational Data** (TypeORM) with **Fine-Grained Reactivity** (Lit Signals) in a browser environment.

---

## 🏗️ High-Level Architecture

The application is built in layers, separating the **UI (View)** from the **Data (Model)**.

```mermaid
graph TD
    UI["Components (Lit)"] -->|Read Signals| Store["Stores (Auth/Clinical)"]
    UI -->|Call Methods| Store
    Store -->|Use| Repo[ReactiveRepository]
    Repo -->|Query/Save| DB[TypeORM DataSource]
    DB -->|Read/Write| SQL["sql.js (In-Memory DB)"]
    SQL -.->|Auto-Save| Local["LocalStorage (Persistence)"]

    Repo -.->|Notify| Store
    Store -.->|Signal Update| UI
```

### Key Technologies

1.  **Lit & @lit-labs/signals**: The UI framework and reactivity engine.
2.  **TypeORM**: The Object-Relational Mapper (ORM) usually used on servers, now running in the browser.
3.  **sql.js**: A port of SQLite to WebAssembly, allowing us to run a real SQL database in the browser memory.

---

## 🔬 Deep Dive: The Reactivity Loop

How exactly does the UI update when you save data?

```mermaid
sequenceDiagram
    participant DB as SQLite (sql.js)
    participant RP as ReactiveRepository
    participant S as Signal (_data)
    participant C as Computed (activePatients)
    participant UI as Lit Component

    Note over DB, UI: 1. Mutation Phase (Async)
    UI->>RP: save(entity)
    RP->>DB: INSERT / UPDATE
    RP->>RP: refresh()
    RP->>DB: SELECT * FROM ...

    Note over DB, UI: 2. Reactivity Phase (Sync)
    RP->>S: .set(newItems)
    S-->>C: notify change
    C-->>UI: notify change (SignalWatcher)
    UI->>UI: re-render()
```

### 1. How many Signals are there?

There is **One Root Signal** per Repository.

- `_data`: Holds the raw array of all entities in that table (e.g., all 50 patients).

Everything else is a **Computed Signal** derived from that root.

- `activePatients`: Computed (filters `_data`).
- `pendingTasksCount`: Computed (counts `_data`).
- `getById(id)`: Computed (finds one item in `_data`).

### 2. What about AuthStore? (Hybrid Signals)

`AuthStore` is special because it combines **Data** with **Session State**.

- **Data Signal**: `userRepo.all` (List of all 100 users).
- **State Signal**: `_currentUserId` (Holds string "123").

The `userObject` is a **Computed Signal** that joins them:

```typescript
computed(() => {
  const id = this._currentUserId.get(); // Read State
  const users = this.userRepo.all.get(); // Read Data
  return users.find((u) => u.id === id); // Join
});
```

This is powerful: The UI updates if the _User changes their name_ (Data update) OR if the _Session changes_ (State update).

### 2. How `ReactiveRepository` works

TypeORM is **not** reactive by default. We make it reactive by "brute-forcing" the sync:

- Whenever you call `save()`, `delete()`, or `clear()`, we automatically call `refresh()`.
- `refresh()` performs a `SELECT *` from the database.
- It puts the result into the `_data` signal.
- The Signal system takes over from there, updating only the parts of the UI that used that data.

### 3. The Role of Lit's `SignalWatcher`

Yes, `SignalWatcher` is the only "magic" needed in the component.

- It wraps the Lit `render()` method.
- It tracks which signals were accessed during render.
- If any of those signals change, it calls `requestUpdate()` to schedule a re-render.

---

## 🔑 Key Concepts

### 1. Browser Persistence

Since `sql.js` runs in memory, data is lost on reload.
We solved this in `db/datasource.ts`:

- **Auto-Save**: We hook into `autoSaveCallback`. Every time TypeORM writes to the DB, we export the binary data and save it to `localStorage` (base64 encoded).
- **Initialization**: On startup (`main.ts`), we read from `localStorage`, decode the binary, and feed it back into `sql.js`.

---

## 🧭 Code Walkthrough

### 1. The Database (`db/`)

- **`datasource.ts`**: The "brain" of the DB. It configures the connection, entities, and the crucial `localStorage` logic.
- **`entities/*.ts`**: The schema definitions.
  - Example: `Task.ts` has `@ManyToOne(() => Patient)`. This creates a real SQL foreign key.

### 2. The Stores (`store/`)

The stores are the public API for the UI.

- **`AuthStore.ts`**: Handles the `User` entity.
- **`ClinicalStore.ts`**: Handles `Patient`, `Task`, `Organization`.
  - It uses `this.tasks.all.get()` to expose data to the UI.
  - It uses `await this.tasks.save(task)` to mutate data.

### 3. The Components (`components/`)

- **`clinical-dashboard.ts`**:
  - It reads `clinicalStore.activePatients.get()`.
  - Because it uses Lit's `SignalWatcher`, any change to the underlying `activePatients` signal triggers a targeted re-render.

---

## 🚀 How Data Flows (Example: Adding a Task)

1.  **User Action**: User clicks "Add Task" in `clinical-dashboard`.
2.  **Store Call**: Component calls `clinicalStore.addTask(patientId)`.
3.  **Repository Save**: Store calls `this.tasks.save(newTask)`.
4.  **DB Write**: TypeORM generates `INSERT INTO task...` and executes it in `sql.js`.
5.  **Signal Trigger**: `ReactiveRepository` finishes refresh and updates `_data`.
6.  **Re-computation**:
    - The `tasks.all` signal re-runs its query (`SELECT * FROM task`).
    - The `activePatients` computed signal (if it depended on tasks) would re-run.
7.  **UI Update**: `clinical-dashboard` receives the new list and renders the new task.
8.  **Persistence**: Meanwhile, `datasource` saves the new DB binary to `localStorage`.

---

## 🛠️ Debugging Tips

1.  **Check the Database**: In the browser console, `localStorage.getItem('auth_store_sqlite_db')` should show a long base64 string.
2.  **AuthInspector**: The component at the top of the screen shows the raw state of the `AuthStore`.
3.  **Console Logs**: The `DataSource` is configured with `logging: ['query', 'error']`. Open DevTools to see every SQL query executed!

```sql
query: SELECT * FROM "organization"
query: INSERT INTO "user" ...
```
