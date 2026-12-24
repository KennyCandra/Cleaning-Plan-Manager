import 'reflect-metadata';
import { DataSource } from 'typeorm';
import { env } from './config/env';
import { CleaningSchedule, Profile, Room, Scan } from './entities';
import { Init1766200000000 } from './migrations/1766200000000-Init';

/**
 * Single DataSource used by the API, the seed script and the migration runner.
 * Schema is owned by migrations only — `synchronize` stays off.
 */
export const AppDataSource = new DataSource({
  type: 'postgres',
  url: env.DATABASE_URL,
  ssl: env.DATABASE_SSL ? { rejectUnauthorized: false } : false,
  entities: [Profile, Room, CleaningSchedule, Scan],
  migrations: [Init1766200000000],
  migrationsTableName: 'typeorm_migrations',
  synchronize: false,
  logging: ['error'],
});
