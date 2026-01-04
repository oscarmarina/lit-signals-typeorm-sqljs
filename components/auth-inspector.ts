import {LitElement, html, css} from 'lit';
import {customElement} from 'lit/decorators.js';
import {SignalWatcher} from '@lit-labs/signals';
import {authStore} from '../store/AuthStore.js';
import {clinicalStore} from '../store/ClinicalStore.js';
import {User} from '../db/entities/User.js';
import {Organization} from '../db/entities/Organization.js';

@customElement('auth-inspector')
export class AuthInspector extends (SignalWatcher(LitElement) as unknown as typeof LitElement) {
  static override styles = css`
    :host {
      display: block;
      border: 1px dashed #bbb;
      padding: 1rem;
      border-radius: 6px;
      margin-top: 1rem;
      max-width: 720px;
    }
    pre {
      background: #f9f9f9;
      padding: 8px;
      border-radius: 4px;
      overflow: auto;
    }
    .row {
      display: flex;
      gap: 1rem;
      align-items: flex-start;
    }
    .col {
      flex: 1;
    }
  `;

  override render() {
    const user = authStore.userObject.get();
    const role = authStore.userRole.get();

    // We don't have ChangeSet anymore in TypeORM version, so we show basic info
    const snapshot = {
      isAuthenticated: authStore.isAuthenticated.get(),
      userId: user?.id,
      role: role,
      userObject: user,
    };

    return html`
      <div class="row">
        <div class="col">
          <h4>Auth State</h4>
          <pre>${JSON.stringify(snapshot, null, 2)}</pre>
        </div>
      </div>
      <div style="margin-top:8px">
        <button style="margin-left:8px" @click=${this._seedDemo}>Seed demo</button>
        <button style="margin-left:8px" @click=${this._clearDemo}>Clear demo</button>
      </div>
    `;
  }

  private async _seedDemo() {
    try {
      // only seed if no organizations exist to avoid overwriting
      if (clinicalStore.organizations.all.get().length === 0) {
        const org = new Organization();
        org.id = 'org-1';
        org.name = 'Princeton-Plainsboro';
        await clinicalStore.organizations.save(org);
      }
      if (!authStore.isAuthenticated.get()) {
        const u = new User();
        u.id = '1';
        u.email = 'user@demo.com';
        u.name = 'Demo User';
        u.role = 'client';
        await authStore.setUser(u);
      }
      // Link user to organization
      await authStore.updateProfile({organizationId: 'org-1'});
    } catch (e) {
      console.error('Seed demo failed', e);
    }
  }

  private async _clearDemo() {
    try {
      // remove all organizations
      const orgs = clinicalStore.organizations.all.get();
      for (const org of orgs) {
        await clinicalStore.organizations.delete(org.id);
      }
      authStore.clearUser();
    } catch (e) {
      console.error('Clear demo failed', e);
    }
  }
}
