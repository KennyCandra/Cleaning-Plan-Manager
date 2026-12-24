import type { FastifyPluginAsyncZod } from 'fastify-type-provider-zod';
import { z } from 'zod';
import { ProfileDto } from './schemas';

export const profileAdminRoutes: FastifyPluginAsyncZod = async (app) => {
  const { profiles } = app.services;
  app.addHook('preHandler', app.requireAdmin);

  /** Staff list for the dashboard filters and for assigning schedules. */
  app.get('/staff', { schema: { response: { 200: z.array(ProfileDto) } } }, async () => profiles.listStaff());
};
