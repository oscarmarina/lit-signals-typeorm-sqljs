import {computed} from '@lit-labs/signals';
import {ReactiveRepository} from './reactive-repository.js';
import {Patient} from '../db/entities/Patient.js';
import {Task} from '../db/entities/Task.js';
import {Organization} from '../db/entities/Organization.js';

export class ClinicalStore {
  readonly patients = new ReactiveRepository(Patient);
  readonly tasks = new ReactiveRepository(Task);
  readonly organizations = new ReactiveRepository(Organization);

  // ---- Computed Views
  readonly activePatients = computed(() => {
    return this.patients.all.get().filter((p: Patient) => p.status === 'active');
  });

  readonly allTasks = this.tasks.all;
  readonly allOrganizations = this.organizations.all;

  getTasksForPatient(patientId: string) {
    return computed(() => this.tasks.all.get().filter((t: Task) => t.patientId === patientId));
  }

  readonly pendingTasksCount = computed(() => {
    return this.tasks.all.get().filter((t: Task) => !t.completed).length;
  });

  async init() {
    await Promise.all([this.patients.init(), this.tasks.init(), this.organizations.init()]);
  }

  // ---- Domain Actions
  async addPatient(name: string, age: number, condition: string) {
    const p = new Patient();
    p.id = crypto.randomUUID();
    p.name = name;
    p.age = age;
    p.condition = condition;
    p.status = 'active';
    await this.patients.save(p);
    return p;
  }

  async addTask(patientId: string, title: string) {
    const t = new Task();
    t.id = crypto.randomUUID();
    t.patientId = patientId;
    t.title = title;
    t.completed = false;
    t.createdAt = Date.now();
    await this.tasks.save(t);
    return t;
  }

  async toggleTask(taskId: string) {
    const t = this.tasks.all.get().find((x: Task) => x.id === taskId);
    if (t) {
      t.completed = !t.completed;
      await this.tasks.save(t);
    }
  }

  async deletePatient(id: string) {
    await this.patients.delete(id);
    // Cascade delete tasks manually (since we don't have cascade setup in Repo fully or DB trigger)
    const tasks = this.tasks.all.get().filter((t: Task) => t.patientId === id);
    for (const t of tasks) {
      await this.tasks.delete(t.id);
    }
  }
}

export const clinicalStore = new ClinicalStore();
