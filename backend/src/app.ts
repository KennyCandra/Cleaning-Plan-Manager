import 'reflect-metadata';
import Fastify, { type FastifyInstance } from 'fastify';
import cors from '@fastify/cors';
import multipart from '@fastify/multipart';
import swagger from '@fastify/swagger';
import swaggerUi from '@fastify/swagger-ui';
import {
  jsonSchemaTransform,
  serializerCompiler,
  validatorCompiler,
  type ZodTypeProvider,
} from 'fastify-type-provider-zod';
import type { DataSource } from 'typeorm';
import { z } from 'zod';
import { env } from './config/env';
import authPlugin from './plugins/auth';
import errorsPlugin from './plugins/errors';
import { AuthService } from './modules/auth/service';
import { authRoutes } from './modules/auth/routes';
import { ProfileService } from './modules/profile/service';
import { profileAdminRoutes } from './modules/profile/routes';
import { RoomService } from './modules/rooms/service';
import { roomAdminRoutes, roomRoutes } from './modules/rooms/routes';
import { ScheduleService } from './modules/schedules/service';
import { scheduleAdminRoutes } from './modules/schedules/routes';
import { ScanService } from './modules/scans/service';
import { scanAdminRoutes, scanRoutes } from './modules/scans/routes';
import { ReportService } from './modules/reports/service';
import { reportRoutes } from './modules/reports/routes';
import { NotificationService } from './modules/notifications/service';
import { notificationRoutes } from './modules/notifications/routes';
import { AuditService } from './modules/audit/service';
import { auditRoutes } from './modules/audit/routes';

export interface Services {
  auth: AuthService;
  profiles: ProfileService;
  rooms: RoomService;
  schedules: ScheduleService;
  scans: ScanService;
  reports: ReportService;
  audit: AuditService;
  notifications: NotificationService;
}

declare module 'fastify' {
  interface FastifyInstance {
    services: Services;
  }
}

/** Composition root: services are built once and shared by all routes. */
export function buildServices(db: DataSource): Services {
  const profiles = new ProfileService(db);
  const schedules = new ScheduleService(db);
  const audit = new AuditService(db);
  return {
    profiles,
    auth: new AuthService(profiles),
    schedules,
    rooms: new RoomService(db, schedules),
    scans: new ScanService(db),
    audit,
    reports: new ReportService(db, audit),
    notifications: new NotificationService(db),
  };
}

export async function buildApp(db: DataSource): Promise<FastifyInstance> {
  const app = Fastify({
    logger: {
      level: process.env.NODE_ENV === 'test' ? 'silent' : 'info',
      redact: ['req.headers.authorization', 'req.body.password', 'req.body.accessToken'],
    },
  }).withTypeProvider<ZodTypeProvider>();

  app.setValidatorCompiler(validatorCompiler);
  app.setSerializerCompiler(serializerCompiler);

  await app.register(errorsPlugin);
  await app.register(cors, {
    origin: env.CORS_ORIGINS,
    methods: ['GET', 'POST', 'PATCH', 'DELETE', 'OPTIONS'],
    exposedHeaders: ['Content-Disposition'], // the dashboard reads the file name of an export
  });
  await app.register(multipart);
  await app.register(authPlugin, { db });

  // OpenAPI generated from the Zod route schemas: browse at /docs; `npm run openapi`
  // writes openapi.json, which the mobile app and dashboard generate their types from.
  await app.register(swagger, {
    openapi: {
      info: { title: 'Cleaning Plan API', version: '1.0.0' },
      components: { securitySchemes: { bearer: { type: 'http', scheme: 'bearer', bearerFormat: 'JWT' } } },
      security: [{ bearer: [] }],
    },
    transform: jsonSchemaTransform,
  });
  await app.register(swaggerUi, { routePrefix: '/docs' });

  app.decorate('services', buildServices(db));

  app.get('/health', { schema: { response: { 200: z.object({ status: z.literal('ok') }) } } }, async () => ({ status: 'ok' as const }));

  // Each module exposes a staff plugin and (where needed) an admin plugin;
  // the auth hook is set once per plugin, not per route.
  await app.register(authRoutes, { prefix: '/auth' });
  await app.register(profileAdminRoutes);
  await app.register(notificationRoutes);
  await app.register(roomRoutes, { prefix: '/rooms' });
  await app.register(roomAdminRoutes, { prefix: '/rooms' });
  await app.register(scheduleAdminRoutes);
  await app.register(scanRoutes, { prefix: '/scans' });
  await app.register(scanAdminRoutes, { prefix: '/scans' });
  await app.register(reportRoutes, { prefix: '/reports' });
  await app.register(auditRoutes, { prefix: '/audit' });

  return app;
}
