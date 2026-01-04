import {LitElement, html, css} from 'lit';
import {customElement, state} from 'lit/decorators.js';
import {SignalWatcher} from '@lit-labs/signals';
import {clinicalStore} from '../store/ClinicalStore.js';
import {Patient} from '../db/entities/Patient.js';
import {Task} from '../db/entities/Task.js';

@customElement('clinical-dashboard')
export class ClinicalDashboard extends (SignalWatcher(LitElement) as unknown as typeof LitElement) {
  static override styles = css`
    :host {
      display: grid;
      grid-template-columns: 250px 1fr;
      gap: 1rem;
      height: 600px;
      border: 1px solid #ddd;
      border-top: none;
    }
    .sidebar {
      background: #f8f9fa;
      padding: 1rem;
      border-right: 1px solid #eee;
      overflow-y: auto;
    }
    .main {
      padding: 1rem;
      overflow-y: auto;
    }

    h3 {
      margin-top: 0;
    }
    ul {
      list-style: none;
      padding: 0;
    }
    li {
      padding: 0.5rem;
      border-bottom: 1px solid #eee;
      cursor: pointer;
    }
    li:hover {
      background: #eef;
    }
    li.selected {
      background: #dde;
      font-weight: bold;
    }

    .task-item {
      display: flex;
      align-items: center;
      justify-content: space-between;
      padding: 4px 0;
    }
    .completed {
      text-decoration: line-through;
      color: #888;
    }

    .btn-sm {
      font-size: 0.8rem;
      padding: 2px 6px;
    }
    input[type='text'] {
      width: 100%;
      box-sizing: border-box;
      margin-bottom: 0.5rem;
      padding: 4px;
    }
  `;

  @state() selectedPatientId: string | null = null;
  @state() newTaskTitle: string = '';

  override render() {
    // Reactive access to signals
    const patients = clinicalStore.activePatients.get();

    const selectedPatientSignal = this.selectedPatientId
      ? clinicalStore.patients.getById(this.selectedPatientId)
      : null;
    const selectedPatient = selectedPatientSignal
      ? (selectedPatientSignal.get() as Patient | undefined)
      : null;

    // Computed signal for tasks of the selected patient
    const tasksSignal = selectedPatient
      ? clinicalStore.getTasksForPatient(selectedPatient.id)
      : null;
    const tasks = tasksSignal ? tasksSignal.get() : [];

    return html`
      <div class="sidebar">
        <h3>Patients (${patients.length})</h3>
        <button @click=${this._addRandomPatient}>+ New Random Patient</button>
        <ul>
          ${patients.length === 0
            ? html`
                <li style="cursor:default; color:#888;">
                  No patients found. Create one or login as a new client to see demo data.
                </li>
              `
            : patients.map(
                (p: Patient) => html`
                  <li
                    class="${this.selectedPatientId === p.id ? 'selected' : ''}"
                    @click=${() => (this.selectedPatientId = p.id)}>
                    ${p.name}
                    <small>(${p.condition})</small>
                  </li>
                `
              )}
        </ul>
      </div>

      <div class="main">
        ${selectedPatient
          ? html`
              <h2>${selectedPatient.name}</h2>
              <p>
                <strong>Condition:</strong>
                ${selectedPatient.condition}
              </p>
              <p>
                <strong>Status:</strong>
                ${selectedPatient.status}
              </p>

              <hr />

              <h3>Care Plan Tasks (${tasks.length})</h3>
              <div>
                <input
                  type="text"
                  placeholder="New task..."
                  .value=${this.newTaskTitle}
                  @input=${(e: Event) => (this.newTaskTitle = (e.target as HTMLInputElement).value)}
                  @keydown=${(e: KeyboardEvent) =>
                    e.key === 'Enter' && this._addTask(selectedPatient.id)} />
                <button @click=${() => this._addTask(selectedPatient.id)}>Add Task</button>
              </div>

              <ul>
                ${tasks.map(
                  (t: Task) => html`
                    <li class="task-item">
                      <span class="${t.completed ? 'completed' : ''}">${t.title}</span>
                      <input
                        type="checkbox"
                        .checked=${t.completed}
                        @change=${() => clinicalStore.toggleTask(t.id)} />
                    </li>
                  `
                )}
              </ul>
            `
          : html`
              <p>Select a patient to view details.</p>
            `}
      </div>
    `;
  }

  private async _addRandomPatient() {
    const names = ['Alice Smith', 'Bob Jones', 'Carol Williams', 'David Brown'];
    const conditions = ['Hypertension', 'Diabetes', 'Asthma', 'Flu'];
    const name = names[Math.floor(Math.random() * names.length)];
    const cond = conditions[Math.floor(Math.random() * conditions.length)];

    const p = await clinicalStore.addPatient(name, 30 + Math.floor(Math.random() * 50), cond);
    this.selectedPatientId = p.id;
  }

  private async _addTask(patientId: string) {
    if (!this.newTaskTitle.trim()) return;
    await clinicalStore.addTask(patientId, this.newTaskTitle);
    this.newTaskTitle = '';
  }
}
