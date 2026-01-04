import 'reflect-metadata';
import {DataSource} from 'typeorm';
import {User} from './entities/User.js';
import {Organization} from './entities/Organization.js';
import {Patient} from './entities/Patient.js';
import {Task} from './entities/Task.js';

import initSqlJs from 'sql.js';

const DB_STORAGE_KEY = 'auth_store_sqlite_db';

export const AppDataSource = new DataSource({
  type: 'sqljs',
  driver: initSqlJs,
  autoSave: true,
  autoSaveCallback(data: Uint8Array) {
    // console.log('Saving database to localStorage, size:', data.length);
    try {
      // We need to convert Uint8Array to string to save in localStorage
      // This is inefficient for large DBs but fine for this demo
      const str = u8ToString(data);
      globalThis.localStorage.setItem(DB_STORAGE_KEY, str);
    } catch (e) {
      console.error('Failed to save database:', e);
    }
  },
  synchronize: true,
  logging: ['query', 'error'],
  entities: [User, Organization, Patient, Task],
  sqlJsConfig: {
    locateFile: (file: string) => `/${file}`,
  },
});

/**
 * Converts a Uint8Array into a base64 encoded string for storage in localStorage.
 */
function u8ToString(u8: Uint8Array): string {
  let str = '';
  for (let i = 0; i < u8.length; i++) {
    str += String.fromCharCode(u8[i]);
  }
  return btoa(str);
}

/**
 * Decodes a base64 string back into a Uint8Array.
 */
function stringToU8(str: string): Uint8Array {
  const bin = atob(str);
  const len = bin.length;
  const u8 = new Uint8Array(len);
  for (let i = 0; i < len; i++) {
    u8[i] = bin.charCodeAt(i);
  }
  return u8;
}

export async function initializeDatabase() {
  // Load from localStorage if exists
  const existing = globalThis.localStorage.getItem(DB_STORAGE_KEY);

  if (existing) {
    const data = stringToU8(existing);
    // TypeORM sqljs driver allows passing the database as `database` option
    // BUT since we already constructed the DataSource, we might need to recreate it OR
    // rely on TypeORM's auto-load if 'location' matches?
    // Actually, creating a NEW options object is safer if we want to provide the initial data

    // WORKAROUND: Re-configure the source with the data before initialize
    Object.assign(AppDataSource.options, {
      database: data,
    });
  }

  await AppDataSource.initialize();

  // Quick check
  console.log(
    'Database initialized. Entities:',
    AppDataSource.entityMetadatas.map((e) => e.name)
  );
  return AppDataSource;
}
