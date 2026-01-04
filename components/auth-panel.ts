import {LitElement, html, css} from 'lit';
import {customElement} from 'lit/decorators.js';
import {SignalWatcher} from '@lit-labs/signals';
import {authStore} from '../store/AuthStore.js';
import {clinicalStore} from '../store/ClinicalStore.js';
import {User} from '../db/entities/User.js';
import {Organization} from '../db/entities/Organization.js';

@customElement('auth-panel')
export class AuthPanel extends (SignalWatcher(LitElement) as unknown as typeof LitElement) {
  static override styles = css`
    :host {
      display: block;
      border: 1px solid #ddd;
      padding: 1rem;
      border-radius: 6px;
      background: white;
    }
    .user-info {
      display: flex;
      align-items: center;
      justify-content: space-between;
    }
    h2 {
      margin: 0;
      font-size: 1.2rem;
    }
    .role-badge {
      background: #eee;
      padding: 2px 6px;
      border-radius: 4px;
      font-size: 0.8rem;
      margin-left: 8px;
    }
  `;

  override render() {
    const isAuth = authStore.isAuthenticated.get();
    const user = isAuth ? authStore.userObject.get() : undefined;

    // Resolve organization manually from signal
    const org = user?.organizationId
      ? (clinicalStore.organizations.getById(user.organizationId).get() as Organization | undefined)
      : null;

    return isAuth
      ? html`
          <div class="user-info">
            <div>
              <h2>Current User: ${user?.name}</h2>
              <span class="role-badge">${authStore.userRole.get()}</span>
              ${org
                ? html`
                    <span class="role-badge">Org: ${org.name}</span>
                  `
                : ''}
            </div>
            <button @click=${this._logout}>Logout</button>
          </div>
        `
      : html`
          <div class="user-info">
            <h2>Log in as:</h2>
            <div style="display:flex; gap:8px;">
              <button @click=${() => this._login('specialist')}>Specialist (Dr. House)</button>
              <button @click=${() => this._login('client')}>Client (Jane Doe)</button>
              <button @click=${() => this._login('admin')}>Admin</button>
            </div>
          </div>
        `;
  }

  private async _login(role: 'specialist' | 'client' | 'admin') {
    // Quick demo login
    const id = globalThis.crypto.randomUUID();
    const names = {specialist: 'Dr. Gregory House', client: 'Jane Doe', admin: 'Admin User'};

    // Ensure an organization exists for the demo
    const orgs = clinicalStore.organizations.all.get();
    if (orgs.length === 0) {
      const org = new Organization();
      org.id = 'org-1';
      org.name = 'Princeton-Plainsboro';
      await clinicalStore.organizations.save(org);
    }
    const orgId = 'org-1';

    const u = new User();
    u.id = id;
    u.name = names[role];
    u.email = `${role}@demo.com`;
    u.role = role;
    u.organizationId = orgId;

    await authStore.setUser(u);

    // Special seeding for "Jane Doe" client demo so she sees herself
    if (role === 'client') {
      import('../mock/api.js').then(({MockAPI}) => {
        MockAPI.seedClientData(names.client);
      });
    }
  }

  private _logout() {
    authStore.logout();
  }
}
