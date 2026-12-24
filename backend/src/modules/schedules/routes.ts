import type { FastifyPluginAsyncZod } from 'fastify-type-provider-zod';
import { ErrorResponse, IdParams } from '../../lib/schemas';
import { CreateScheduleBody, ScheduleDto, UpdateScheduleBody } from './schemas';

export const scheduleAdminRoutes: FastifyPluginAsyncZod = async (app) => {
  const { schedules } = app.services;
  app.addHook('preHandler', app.requireAdmin);

  app.post(
    '/rooms/:id/schedules',
    {
      schema: {
        params: IdParams,
        body: CreateScheduleBody,
        response: { 201: ScheduleDto, 400: ErrorResponse, 404: ErrorResponse, 409: ErrorResponse },
      },
    },
    async (req, reply) => reply.status(201).send(await schedules.create(req.params.id, req.body)),
  );

  app.patch(
    '/schedules/:id',
    {
      schema: {
        params: IdParams,
        body: UpdateScheduleBody,
        response: { 200: ScheduleDto, 400: ErrorResponse, 404: ErrorResponse, 409: ErrorResponse },
      },
    },
    async (req) => schedules.update(req.params.id, req.body),
  );
};
