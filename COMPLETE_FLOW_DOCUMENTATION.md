# Complete Application Flow: From User Click to UI Update

## 📌 Introduction

This document describes **step-by-step** what happens in the application from the moment a user interacts with the frontend interface. We analyze each layer: UI, Stores, Repositories, Database, and Persistence.

---

## 1️⃣ Application Initialization

### 1.1 HTML Loading ([`index.html`](index.html))

When the browser loads the page:

```html
<script type="module" src="./main.js"></script>
```

The browser executes [`main.ts`](main.ts), which is the entry point.

### 1.2 Startup Sequence in [`main.ts`](main.ts)

In [`main.ts`](main.ts):

```typescript
// 1. Initialize the database
await initializeDatabase();

// 2. Initialize the stores
await authStore.init();
await clinicalStore.init();

// 3. Register the components
import './components/auth-panel.js';
import './components/auth-inspector.js';
import './components/clinical-dashboard.js';
```

#### 🔹 Step 1: [`initializeDatabase()`](db/datasource.ts)

In [`db/datasource.ts`](db/datasource.ts):

1. **Reads from localStorage**: If a previous copy of the DB exists in localStorage under the key `'auth_store_sqlite_db'`, it decodes it from base64.
2. **Creates the DataSource**: Configures TypeORM with:
   - Driver: `sql.js` (SQLite in WebAssembly)
   - Entities: [`User`](db/entities/User.ts), [`Organization`](db/entities/Organization.ts), [`Patient`](db/entities/Patient.ts), [`Task`](db/entities/Task.ts)
   - Auto-save: Every change is automatically persisted to localStorage
3. **Initializes TypeORM**: [`await AppDataSource.initialize()`](db/datasource.ts)

```typescript
// Pseudo-code of the flow
if (localStorage has DB) {
  dataSource.database = decode(localStorage);
}
await dataSource.initialize();
```

#### 🔹 Step 2: [`authStore.init()`](store/AuthStore.ts) and [`clinicalStore.init()`](store/ClinicalStore.ts)

In [`store/AuthStore.ts`](store/AuthStore.ts):

```typescript
async init() {
  await this.userRepo.init(); // Load all users from DB
}
```

In [`store/reactive-repository.ts`](store/reactive-repository.ts):

```typescript
async init() {
  await this.refresh(); // SELECT * FROM user
}

async refresh() {
  const items = await this.repo.find(); // Query to TypeORM
  this._data.set(items); // Update the signal
}
```

**Result**: The signals [`authStore.userRepo.all`](store/AuthStore.ts) contain all users from the DB.

#### 🔹 Step 3: Component Registration

The three components are registered as custom elements:

- [`<auth-panel>`](components/auth-panel.ts): Login/logout panel
- [`<auth-inspector>`](components/auth-inspector.ts): Debug inspector
- [`<clinical-dashboard>`](components/clinical-dashboard.ts): Clinical dashboard

**Final State**: The application is ready. The user sees the login screen.

---

## 2️⃣ User Clicks "Specialist (Dr. House)"

### 2.1 Initial Rendering

In [`index.html`](index.html), the `<auth-panel>` component is rendered.

In [`components/auth-panel.ts`](components/auth-panel.ts), the [`render()`](components/auth-panel.ts) method:

```typescript
override render() {
  const isAuth = authStore.isAuthenticated.get();

  return isAuth
    ? html`<h2>Current User: ${user?.name}</h2>...`
    : html`
        <button @click=${() => this._login('specialist')}>
          Specialist (Dr. House)
        </button>
      `;
}
```

The button is bound to the [`@click=${() => this._login('specialist')}`](components/auth-panel.ts) event.

### 2.2 Execution of [`_login('specialist')`](components/auth-panel.ts)

The user clicks. [`_login('specialist')`](components/auth-panel.ts) executes:

```typescript
private async _login(role: 'specialist' | 'client' | 'admin') {
  // 1. Generate a unique ID
  const id = globalThis.crypto.randomUUID();

  // 2. Create User object
  const u = new User();
  u.id = id;
  u.name = 'Dr. Gregory House'; // For specialist
  u.email = 'specialist@demo.com';
  u.role = 'specialist';
  u.organizationId = 'org-1';

  // 3. Save the user to the DB
  await authStore.setUser(u);

  // 4. If client, load demo data
  if (role === 'client') {
    // Seed logic...
  }
}
```

### 2.3 [`authStore.setUser(u)`](store/AuthStore.ts)

In [`store/AuthStore.ts`](store/AuthStore.ts):

```typescript
async setUser(user: User) {
  // 1. Save to DB
  await this.userRepo.save(user);
  // 2. Set as current user
  this._setCurrentUser(user.id);
}
```

#### 🔹 Sub-step: [`this.userRepo.save(user)`](store/reactive-repository.ts)

In [`store/reactive-repository.ts`](store/reactive-repository.ts):

```typescript
async save(entity: Entity) {
  // 1. TypeORM writes to the DB
  const res = await this.repo.save(entity);

  // 2. Refresh all entities
  await this.refresh();

  // 3. Return the result
  return res;
}
```

**Detail**: [`this.repo.save()`](store/reactive-repository.ts) is a TypeORM method that generates:

```sql
INSERT INTO "user" ("id", "email", "name", "role", "organizationId")
VALUES ('uuid-123', 'specialist@demo.com', 'Dr. Gregory House', 'specialist', 'org-1')
```

Then, [`refresh()`](store/reactive-repository.ts) executes:

```sql
SELECT * FROM "user"
```

And updates the signal [`_data`](store/reactive-repository.ts):

```typescript
this._data.set(items); // All users, including the new one
```

#### 🔹 Sub-step: [`this._setCurrentUser(user.id)`](store/AuthStore.ts)

```typescript
private _setCurrentUser(id: string | null) {
  this._currentUserId.set(id); // Signal updated
  setItem(USER_ID_KEY, id);    // localStorage also updated
}
```

**Result**: Two things happen:

1. The signal [`_currentUserId`](store/AuthStore.ts) changes to `'uuid-123'`
2. It's saved to localStorage: [`localStorage.setItem('USER_ID', 'uuid-123')`](store/storage.ts)

---

## 3️⃣ Signals Update

### 3.1 Reactivity Chain

When [`_currentUserId.set(id)`](store/AuthStore.ts) is executed, all **computed signals** that depend on it automatically recalculate:

In [`store/AuthStore.ts`](store/AuthStore.ts):

```typescript
// This computed signal recalculates
readonly userObject = computed(() => {
  const uid = this._currentUserId.get(); // Read the signal that changed
  if (!uid) return undefined;
  const users = this.userRepo.all.get();
  return users.find((u: User) => u.id === uid); // Find the user
});

// These also recalculate
readonly isAuthenticated = computed(() => !!this.userObject.get());
readonly userRole = computed(() => this.userObject.get()?.role);
readonly isSpecialist = computed(() => this.userRole.get() === 'specialist');
```

**What happens?**

- [`userObject`](store/AuthStore.ts) now returns the [`User`](db/entities/User.ts) object with name "Dr. Gregory House"
- [`isAuthenticated`](store/AuthStore.ts) returns `true`
- [`userRole`](store/AuthStore.ts) returns `'specialist'`
- [`isSpecialist`](store/AuthStore.ts) returns `true`

### 3.2 localStorage Changes

In parallel, [`db/datasource.ts`](db/datasource.ts) detects that there was a write to the DB:

```typescript
autoSaveCallback(data: Uint8Array) {
  const str = u8ToString(data); // Convert byte array to base64
  globalThis.localStorage.setItem(DB_STORAGE_KEY, str);
}
```

**localStorage now contains**:

- `'USER_ID'`: `'uuid-123'`
- `'auth_store_sqlite_db'`: `'SGVsbG8gV29ybGQgQmFzZTY0RW5jb2RlZERhdGE...'` (serialized DB)

---

## 4️⃣ Component Re-renders

### 4.1 Change Detection with SignalWatcher

When a signal changes, the component must re-render. In [`components/auth-panel.ts`](components/auth-panel.ts):

```typescript
export class AuthPanel extends (SignalWatcher(
  LitElement
) as unknown as typeof LitElement) {
  override render() {
    const isAuth = authStore.isAuthenticated.get(); // ← This signal changed
    const user = isAuth ? authStore.userObject.get() : undefined;
    // ...
    return isAuth
      ? html`
          <h2>Current User: ${user?.name}</h2>
          ...
        `
      : html` ... `;
  }
}
```

**How does SignalWatcher work?**

1. When [`render()`](components/auth-panel.ts) executes, **SignalWatcher tracks all signals accessed**.
2. If any of those signals changes afterward, **SignalWatcher automatically calls `requestUpdate()`**.
3. Lit re-executes [`render()`](components/auth-panel.ts) and updates the DOM.

### 4.2 Re-render Tree

```
authStore.isAuthenticated changed from false to true
  ↓
SignalWatcher detects the change
  ↓
authPanel.requestUpdate()
  ↓
authPanel.render() executes
  ↓
Returns: html`<button @click=${this._logout}>Logout</button>`
  ↓
Lit updates the DOM
```

**Visual Result in Browser**:

Before:

```
Log in as:
[Specialist] [Client] [Admin]
```

After:

```
Current User: Dr. Gregory House  [specialist]
[Logout]
```

---

## 5️⃣ User Clicks "Add Patient" (In ClinicalDashboard)

### 5.1 Dashboard Rendering

Once authenticated, the [`<clinical-dashboard>`](components/clinical-dashboard.ts) component is visible.

```typescript
override render() {
  const patients = clinicalStore.activePatients.get(); // Signal

  return html`
    <div class="sidebar">
      <button @click=${this._addRandomPatient}>+ New Random Patient</button>
      <ul>
        ${patients.map((p: any) => html`<li>${p.name}</li>`)}
      </ul>
    </div>
    ...
  `;
}
```

Initially, there are no patients (the list is empty).

### 5.2 User Clicks "+ New Random Patient"

[`_addRandomPatient()`](components/clinical-dashboard.ts) executes:

```typescript
private async _addRandomPatient() {
  const names = ['Alice Smith', 'Bob Jones', 'Carol Williams', 'David Brown'];
  const conditions = ['Hypertension', 'Diabetes', 'Asthma', 'Flu'];

  const name = names[Math.floor(Math.random() * names.length)];
  const cond = conditions[Math.floor(Math.random() * conditions.length)];

  // Call the store
  const p = await clinicalStore.addPatient(name, 30 + Math.floor(Math.random() * 50), cond);

  // Automatically select the patient
  this.selectedPatientId = p.id;
}
```

### 5.3 [`clinicalStore.addPatient()`](store/ClinicalStore.ts)

In [`store/ClinicalStore.ts`](store/ClinicalStore.ts):

```typescript
async addPatient(name: string, age: number, condition: string) {
  // 1. Create new entity
  const p = new Patient();
  p.id = crypto.randomUUID();
  p.name = name;
  p.age = age;
  p.condition = condition;
  p.status = 'active';

  // 2. Save to DB
  await this.patients.save(p);

  // 3. Return the patient
  return p;
}
```

### 5.4 Flow in [`ReactiveRepository.save()`](store/reactive-repository.ts)

```typescript
async save(entity: Entity) {
  // 1. TypeORM executes INSERT
  const res = await this.repo.save(entity);
  // Generated SQL:
  // INSERT INTO "patient" ("id", "name", "age", "condition", "status")
  // VALUES ('uuid-456', 'Alice Smith', 34, 'Diabetes', 'active')

  // 2. Refresh all patients
  await this.refresh();
  // SQL: SELECT * FROM "patient"
  // Returns: [{ id: 'uuid-456', name: 'Alice Smith', ... }]

  // 3. Update the signal
  this._data.set(items);

  return res;
}
```

### 5.5 Computed Signals Recalculate

In [`store/ClinicalStore.ts`](store/ClinicalStore.ts):

```typescript
readonly activePatients = computed(() => {
  return this.patients.all.get() // ← This signal changed
    .filter((p: Patient) => p.status === 'active');
});
```

**Result**: [`activePatients`](store/ClinicalStore.ts) now contains `[{ id: 'uuid-456', name: 'Alice Smith', ... }]`

### 5.6 Dashboard Re-renders

```typescript
override render() {
  const patients = clinicalStore.activePatients.get(); // ← Changed
  // Now patients = [Alice Smith]

  return html`
    <ul>
      ${patients.map((p: any) => html`
        <li class="${this.selectedPatientId === p.id ? 'selected' : ''}"
            @click=${() => (this.selectedPatientId = p.id)}>
          ${p.name}
        </li>
      `)}
    </ul>
  `;
}
```

**Visual Result**: "Alice Smith" appears in the patient list.

---

## 6️⃣ User Clicks on a Patient

### 6.1 Click on "Alice Smith"

The user clicks the patient row. This executes:

```typescript
@click=${() => (this.selectedPatientId = p.id)}
```

This updates the component's local variable:

```typescript
@state() selectedPatientId: string | null = null;

// Changes to:
this.selectedPatientId = 'uuid-456';
```

### 6.2 Component Re-renders

When `@state()` updates, Lit automatically calls `requestUpdate()` → [`render()`](components/clinical-dashboard.ts).

```typescript
override render() {
  const patients = clinicalStore.activePatients.get();
  const selectedPatientSignal = this.selectedPatientId
    ? clinicalStore.patients.getById(this.selectedPatientId)
    : null;

  const selectedPatient = selectedPatientSignal ? selectedPatientSignal.get() : null;
  // selectedPatient = { id: 'uuid-456', name: 'Alice Smith', ... }

  const tasksSignal = selectedPatient
    ? clinicalStore.getTasksForPatient(selectedPatient.id)
    : null;

  const tasks = tasksSignal ? tasksSignal.get() : [];

  return html`
    ${selectedPatient ? html`
      <h2>${selectedPatient.name}</h2>
      <p><strong>Condition:</strong> ${selectedPatient.condition}</p>
      <ul>
        ${tasks.map(t => html`<li>${t.title}</li>`)}
      </ul>
    ` : ''}
  `;
}
```

**Visual Result**: Alice Smith's details are shown in the right panel.

---

## 7️⃣ User Adds a Task

### 7.1 User Types in the Input

In [`components/clinical-dashboard.ts`](components/clinical-dashboard.ts):

```typescript
<input
  type="text"
  placeholder="New task..."
  .value=${this.newTaskTitle}
  @input=${(e: any) => (this.newTaskTitle = e.target.value)}
/>
```

The user types "Complete intake form". This updates:

```typescript
this.newTaskTitle = 'Complete intake form';
```

(This doesn't trigger DB actions, only saves the local component state)

### 7.2 User Presses Enter or Clicks "Add Task"

```typescript
<button @click=${() => this._addTask(selectedPatient.id)}>Add Task</button>
```

[`_addTask('uuid-456')`](components/clinical-dashboard.ts) executes:

```typescript
private async _addTask(patientId: string) {
  if (!this.newTaskTitle.trim()) return;

  // 1. Call the store
  await clinicalStore.addTask(patientId, this.newTaskTitle);

  // 2. Clear the input
  this.newTaskTitle = '';
}
```

### 7.3 [`clinicalStore.addTask()`](store/ClinicalStore.ts)

In [`store/ClinicalStore.ts`](store/ClinicalStore.ts):

```typescript
async addTask(patientId: string, title: string) {
  // 1. Create new task
  const t = new Task();
  t.id = crypto.randomUUID();
  t.patientId = patientId;
  t.title = title;
  t.completed = false;
  t.createdAt = Date.now();

  // 2. Save to DB
  await this.tasks.save(t);

  return t;
}
```

### 7.4 Database Updates

TypeORM executes:

```sql
INSERT INTO "task" ("id", "patientId", "title", "completed", "createdAt")
VALUES ('uuid-789', 'uuid-456', 'Complete intake form', false, 1699123456000)
```

Then [`refresh()`](store/reactive-repository.ts) fetches all tasks:

```sql
SELECT * FROM "task"
```

And updates [`this._data.set(items)`](store/reactive-repository.ts).

### 7.5 Computed Signals Recalculate

```typescript
readonly allTasks = this.tasks.all; // ← Changed

getTasksForPatient(patientId: string) {
  return computed(() =>
    this.tasks.all.get()
      .filter((t: Task) => t.patientId === patientId)
  );
}
// For 'uuid-456', returns the new task

readonly pendingTasksCount = computed(() => {
  return this.tasks.all.get()
    .filter((t: Task) => !t.completed).length;
});
// Increases by 1
```

### 7.6 Dashboard Re-renders

The component detects that [`clinicalStore.getTasksForPatient('uuid-456')`](store/ClinicalStore.ts) changed:

```typescript
const tasks = tasksSignal ? tasksSignal.get() : [];
// tasks = [{ id: 'uuid-789', title: 'Complete intake form', completed: false }]

return html`
  <ul>
    ${tasks.map(
      (t: any) => html`
        <li class="task-item">
          <span class="${t.completed ? 'completed' : ''}">${t.title}</span>
          <input type="checkbox" .checked=${t.completed} />
        </li>
      `
    )}
  </ul>
`;
```

**Visual Result**: "Complete intake form" appears in Alice Smith's task list.

---

## 8️⃣ User Marks a Task as Completed

### 8.1 User Clicks Checkbox

```html
<input type="checkbox" .checked=${t.completed} @change=${() =>
clinicalStore.toggleTask(t.id)} />
```

[`clinicalStore.toggleTask('uuid-789')`](store/ClinicalStore.ts) executes:

### 8.2 [`clinicalStore.toggleTask()`](store/ClinicalStore.ts)

In [`store/ClinicalStore.ts`](store/ClinicalStore.ts):

```typescript
async toggleTask(taskId: string) {
  // 1. Find the task in memory
  const t = this.tasks.all.get().find((x: Task) => x.id === taskId);

  if (t) {
    // 2. Change the state
    t.completed = !t.completed; // false → true

    // 3. Save to DB
    await this.tasks.save(t);
  }
}
```

### 8.3 Database Updates

TypeORM executes:

```sql
UPDATE "task"
SET "completed" = true
WHERE "id" = 'uuid-789'
```

Then [`refresh()`](store/reactive-repository.ts) fetches all tasks again.

### 8.4 UI Updates

The component detects the change and re-renders:

```typescript
${tasks.map((t: any) => html`
  <li class="task-item">
    <span class="${t.completed ? 'completed' : ''}"> <!-- Now has 'completed' -->
      ${t.title}
    </span>
    <!-- The checkbox is now checked -->
  </li>
`)}
```

**Visual Result**: The text "Complete intake form" is struck through, and the checkbox is checked.

---

## 9️⃣ User Logs Out

### 9.1 Click "Logout"

In [`components/auth-panel.ts`](components/auth-panel.ts):

```html
<button @click="${this._logout}">Logout</button>
```

[`_logout()`](components/auth-panel.ts) executes:

```typescript
private _logout() {
  authStore.logout();
}
```

### 9.2 [`authStore.logout()`](store/AuthStore.ts)

In [`store/AuthStore.ts`](store/AuthStore.ts):

```typescript
logout() {
  this._setCurrentUser(null);
}

private _setCurrentUser(id: string | null) {
  this._currentUserId.set(null); // ← Signal changed
  setItem(USER_ID_KEY, null);    // localStorage updated
}
```

### 9.3 Computed Signals Recalculate

```typescript
readonly userObject = computed(() => {
  const uid = this._currentUserId.get(); // null
  if (!uid) return undefined;
  return users.find((u: User) => u.id === uid);
});
// userObject = undefined

readonly isAuthenticated = computed(() => !!this.userObject.get());
// isAuthenticated = false
```

### 9.4 Components Re-render

`<auth-panel>` detects that [`isAuthenticated`](store/AuthStore.ts) changed to `false`:

```typescript
override render() {
  const isAuth = authStore.isAuthenticated.get(); // false

  return isAuth ? ... : html`
    <button @click=${() => this._login('specialist')}>Specialist</button>
    <button @click=${() => this._login('client')}>Client</button>
    <button @click=${() => this._login('admin')}>Admin</button>
  `;
}
```

**Visual Result**: The login screen reappears.

---

## 🔟 localStorage and Persistence

### 10.1 When is Data Saved?

Every time a DB operation (INSERT, UPDATE, DELETE) is executed, TypeORM fires:

```typescript
autoSaveCallback(data: Uint8Array) {
  const str = u8ToString(data); // Convert to base64
  localStorage.setItem(DB_STORAGE_KEY, str);
}
```

### 10.2 What Happens on Reload?

The user refreshes the page (`F5`). In [`main.ts`](main.ts):

```typescript
await initializeDatabase();
```

In [`db/datasource.ts`](db/datasource.ts):

```typescript
export async function initializeDatabase() {
  // 1. Read from localStorage
  const existing = localStorage.getItem(DB_STORAGE_KEY);

  if (existing) {
    // 2. Decode
    const data = stringToU8(existing);

    // 3. Feed to TypeORM
    Object.assign(AppDataSource.options, {
      database: data,
    });
  }

  // 4. Initialize
  await AppDataSource.initialize();
}
```

**Result**: The DB is restored exactly as it was. Patient "Alice Smith" and task "Complete intake form" are still there.

Additionally:

```typescript
await authStore.init();
```

Reads the `USER_ID` from localStorage:

```typescript
private _currentUserId = signal<string | null>(
  getItem(USER_ID_KEY) || null
);
```

If the user had logged out, [`getItem('USER_ID')`](store/storage.ts) returns `null`, so the login screen appears.

---

## 📊 Complete Flow Diagram

```
┌─────────────────────────────────────────────────────────────┐
│                 USER CLICKS                                  │
└─────────────────────────────────────────────────────────────┘
                            │
                            ▼
        ┌───────────────────────────────────────┐
        │   Lit Component Detects Event         │
        │   (@click, @input, @change)          │
        └───────────────────────────────────────┘
                            │
                            ▼
        ┌───────────────────────────────────────┐
        │   Executes Component Method           │
        │   (e.g., _login, _addTask)           │
        └───────────────────────────────────────┘
                            │
                            ▼
        ┌───────────────────────────────────────┐
        │   Calls Store (ClinicalStore,         │
        │   AuthStore)                          │
        └───────────────────────────────────────┘
                            │
                            ▼
        ┌───────────────────────────────────────┐
        │   ReactiveRepository.save() /          │
        │   delete() / clear()                  │
        └───────────────────────────────────────┘
                            │
                            ▼
        ┌───────────────────────────────────────┐
        │   TypeORM executes INSERT/UPDATE/     │
        │   DELETE in sql.js                    │
        └───────────────────────────────────────┘
                            │
                            ▼
        ┌───────────────────────────────────────┐
        │   ReactiveRepository.refresh()        │
        │   executes SELECT * FROM ...          │
        └───────────────────────────────────────┘
                            │
                            ▼
        ┌───────────────────────────────────────┐
        │   Signal _data.set(newItems)         │
        │   is updated                          │
        └───────────────────────────────────────┘
                            │
                            ▼
        ┌───────────────────────────────────────┐
        │   Computed Signals recalculate        │
        │   automatically                       │
        └───────────────────────────────────────┘
                            │
                            ▼
        ┌───────────────────────────────────────┐
        │   SignalWatcher detects changes       │
        │   in signals used in render()        │
        └───────────────────────────────────────┘
                            │
                            ▼
        ┌───────────────────────────────────────┐
        │   Component.requestUpdate() called    │
        │   automatically                       │
        └───────────────────────────────────────┘
                            │
                            ▼
        ┌───────────────────────────────────────┐
        │   render() executes again             │
        │   with new data                       │
        └───────────────────────────────────────┘
                            │
                            ▼
        ┌───────────────────────────────────────┐
        │   Lit updates the DOM efficiently     │
        │   (only diffs)                        │
        └───────────────────────────────────────┘
                            │
                            ▼
        ┌───────────────────────────────────────┐
        │   localStorage is updated             │
        │   automatically (autoSaveCallback)    │
        └───────────────────────────────────────┘
                            │
                            ▼
        ┌─────────────────────────────────────┐
        │   USER SEES CHANGES ON SCREEN       │
        └─────────────────────────────────────┘
```

---

## 🎯 Layer Summary

| Layer                   | File                                                           | Responsibility                             |
| ----------------------- | -------------------------------------------------------------- | ------------------------------------------ |
| **Presentation**        | `components/*.ts`                                              | Render UI, capture events                  |
| **Reactive State**      | `store/*.ts`                                                   | Expose data via Signals, orchestrate logic |
| **Reactive Repository** | [`store/reactive-repository.ts`](store/reactive-repository.ts) | Sync TypeORM with Signals                  |
| **ORM**                 | TypeORM                                                        | Generate SQL, execute queries              |
| **Database**            | `sql.js` (SQLite in WASM)                                      | Store data in memory                       |
| **Persistence**         | `localStorage`                                                 | Save DB in browser                         |

---

## ⚡ Key Optimizations

### 1. **Surgical Updates**

When a patient changes, **only the component using it re-renders**. Other components are untouched.

### 2. **Computed Signals**

Computed signals like [`activePatients`](store/ClinicalStore.ts) are cached. They only recalculate if their dependencies changed.

### 3. **Async/Await**

DB operations (which are "slow" compared to memory) are `async`. The component doesn't block while a query runs.

### 4. **Auto-Save**

You don't need to manually call `localStorage.setItem()`. TypeORM does it automatically.

---

## 🐛 Debugging

### View SQL Queries

In [`db/datasource.ts`](db/datasource.ts):

```typescript
logging: ['query', 'error'];
```

Open DevTools → Console and you'll see all queries:

```
query: INSERT INTO "patient" ("id", "name", "age", "condition", "status") ...
query: SELECT * FROM "patient"
```

### Check localStorage

```javascript
localStorage.getItem('auth_store_sqlite_db'); // Serialized DB
localStorage.getItem('USER_ID'); // Current user
```

### View Current State

The [`<auth-inspector>`](components/auth-inspector.ts) component displays the current state:

```json
{
  "isAuthenticated": true,
  "userId": "uuid-123",
  "role": "specialist",
  "userObject": { "id": "...", "name": "Dr. House", ... }
}
```

---

## 🔗 Key Files Reference

- Entry Point: [`main.ts`](main.ts)
- Components: [`components/auth-panel.ts`](components/auth-panel.ts), [`components/clinical-dashboard.ts`](components/clinical-dashboard.ts), [`components/auth-inspector.ts`](components/auth-inspector.ts)
- State Management: [`store/AuthStore.ts`](store/AuthStore.ts), [`store/ClinicalStore.ts`](store/ClinicalStore.ts)
- Reactive Repository: [`store/reactive-repository.ts`](store/reactive-repository.ts)
- Database: [`db/datasource.ts`](db/datasource.ts)
- Entities: [`db/entities/`](db/entities/)
- Storage: [`store/storage.ts`](store/storage.ts)
