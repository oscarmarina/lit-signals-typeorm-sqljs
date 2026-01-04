import {signal, computed} from '@lit-labs/signals';
import {getItem, setItem} from './storage.js';
import {User} from '../db/entities/User.js';
import {ReactiveRepository} from './reactive-repository.js';

const USER_ID_KEY = 'USER_ID';

export class AuthStore {
  // ---- Repositories
  readonly userRepo = new ReactiveRepository(User);

  // ---- Internal State
  private _currentUserId = signal<string | null>(getItem(USER_ID_KEY) || null);

  // ---- Computed State
  readonly userObject = computed(() => {
    const uid = this._currentUserId.get();
    if (!uid) return undefined;
    const users = this.userRepo.all.get();
    return users.find((u: User) => u.id === uid);
  });

  readonly isAuthenticated = computed(() => !!this.userObject.get());

  readonly userRole = computed(() => this.userObject.get()?.role);
  readonly isSpecialist = computed(() => this.userRole.get() === 'specialist');
  readonly isClient = computed(() => this.userRole.get() === 'client');
  readonly isAdmin = computed(() => this.userRole.get() === 'admin');

  constructor() {
    // Sync userId to internal storage
  }

  async init() {
    await this.userRepo.init();
  }

  // ---- Actions

  async setUser(user: User) {
    // 1. Save user to DB
    await this.userRepo.save(user);
    // 2. Set as current
    this._setCurrentUser(user.id);
  }

  async login(userId: string) {
    // Verify user exists?
    await this.userRepo.refresh();
    const user = this.userRepo.all.get().find((u: User) => u.id === userId);
    if (user) {
      this._setCurrentUser(userId);
    } else {
      console.warn('User not found:', userId);
    }
  }

  logout() {
    this._setCurrentUser(null);
  }

  clearUser() {
    this.logout();
  }

  private _setCurrentUser(id: string | null) {
    this._currentUserId.set(id);
    setItem(USER_ID_KEY, id);
  }

  async updateProfile(updates: Partial<Omit<User, 'id'>>) {
    const user = this.userObject.get();
    if (!user) throw new Error('No user');
    const updated = {...user, ...updates} as User;
    await this.userRepo.save(updated);
  }

  // ---- Debug
  async debugCreateUser(user: User) {
    await this.userRepo.save(user);
  }
}

export const authStore = new AuthStore();
