import {clinicalStore} from '../store/ClinicalStore.js';
import {Patient} from '../db/entities/Patient.js';

export const MockAPI = {
  /**
   * Simulates a backend "ensure user exists" hook.
   * In a real app, this would happen on the server after login.
   */
  async seedClientData(name: string) {
    // Simulate network delay
    await new Promise((resolve) => setTimeout(resolve, 300));

    const existing = clinicalStore.patients.all.get().find((p: Patient) => p.name === name);
    if (!existing) {
      console.log(`[MockAPI] Seeding data for new client: ${name}`);
      const p = await clinicalStore.addPatient(name, 45, 'Checkup Pending');

      // Assign some default tasks
      await clinicalStore.addTask(p.id, 'Complete intake form');
      await clinicalStore.addTask(p.id, 'Upload insurance card');

      return p;
    }
    return existing;
  },

  async syncChangeSet(changes: any) {
    console.log('[MockAPI] Syncing changes to backend...', changes);
    await new Promise((resolve) => setTimeout(resolve, 500));
    return {success: true};
  },
};
