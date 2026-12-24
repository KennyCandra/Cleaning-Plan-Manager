import type { FastifyPluginAsyncZod } from 'fastify-type-provider-zod';
import { z } from 'zod';
import { ErrorResponse, IdParams } from '../../lib/schemas';
import { CreateRoomBody, MyRoomDto, RoomDto, UpdateRoomBody } from './schemas';

export const roomRoutes: FastifyPluginAsyncZod = async (app) => {
  const { rooms } = app.services;
  app.addHook('preHandler', app.authenticate);

  app.get('/my', { schema: { response: { 200: z.array(MyRoomDto) } } }, async (req) => rooms.listMine(req.user.id));
};

export const roomAdminRoutes: FastifyPluginAsyncZod = async (app) => {
  const { rooms } = app.services;
  app.addHook('preHandler', app.requireAdmin);

  app.get('/', { schema: { response: { 200: z.array(RoomDto) } } }, async () => rooms.listAll());

  app.post(
    '/',
    { schema: { body: CreateRoomBody, response: { 201: RoomDto, 400: ErrorResponse, 409: ErrorResponse } } },
    async (req, reply) => reply.status(201).send(await rooms.create(req.body)),
  );

  app.patch(
    '/:id',
    { schema: { params: IdParams, body: UpdateRoomBody, response: { 200: RoomDto, 404: ErrorResponse, 409: ErrorResponse } } },
    async (req) => rooms.update(req.params.id, req.body),
  );
};
