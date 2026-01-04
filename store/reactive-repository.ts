import {type EntityTarget, type ObjectLiteral, type Repository} from 'typeorm';
import {signal, computed} from '@lit-labs/signals';
import {AppDataSource} from '../db/datasource.js';

/**
 * A wrapper around TypeORM Repository that provides active signals.
 */
export class ReactiveRepository<Entity extends ObjectLiteral> {
  private _data = signal<Entity[]>([]);
  private target: EntityTarget<Entity>;

  constructor(target: EntityTarget<Entity>) {
    this.target = target;
  }

  get repo(): Repository<Entity> {
    if (!AppDataSource.isInitialized) {
      throw new Error('DataSource not initialized');
    }
    return AppDataSource.getRepository(this.target);
  }

  /**
   * Initializes the repository by fetching initial data.
   */
  async init() {
    await this.refresh();
  }

  /**
   * Refreshes the local data signal from the database.
   */
  async refresh() {
    if (!AppDataSource.isInitialized) return;
    const items = await this.repo.find();
    this._data.set(items);
  }

  /**
   * Signal containing all entities in the repository.
   */
  get all() {
    return this._data;
  }

  // ---- CRUD Wrappers ----

  async save(entity: Entity) {
    const res = await this.repo.save(entity);
    await this.refresh();
    return res;
  }

  async remove(entity: Entity) {
    const res = await this.repo.remove(entity);
    await this.refresh();
    return res;
  }

  async delete(id: string) {
    const res = await this.repo.delete(id);
    await this.refresh();
    return res;
  }

  async clear() {
    await this.repo.clear();
    await this.refresh();
  }

  private _idCache = new Map<string, ReturnType<typeof computed>>();

  // Convenience to get one by ID from memory (reactive)
  getById(id: string) {
    let comp = this._idCache.get(id);
    if (!comp) {
      comp = computed(() => this._data.get().find((item: any) => item.id === id));
      this._idCache.set(id, comp);
    }
    return comp;
  }
}
