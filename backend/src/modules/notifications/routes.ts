import type { FastifyPluginAsyncZod } from 'fastify-type-provider-zod';
import { ErrorResponse } from '../../lib/schemas';
import { PushTokenBody, PushTokenParams, PushTokenResponse } from './schemas';

export const notificationRoutes: FastifyPluginAsyncZod = async (app) => {
  const { notifications } = app.services;
  app.addHook('preHandler', app.authenticate);

  app.post(
    '/me/push-tokens',
    { schema: { body: PushTokenBody, response: { 200: PushTokenResponse, 400: ErrorResponse } } },
    async (req) => {
      await notifications.register(req.user.id, req.body.token);
      return { registered: true };
    },
  );

  app.delete(
    '/me/push-tokens/:token',
    { schema: { params: PushTokenParams, response: { 200: PushTokenResponse, 400: ErrorResponse } } },
    async (req) => {
      await notifications.unregister(req.params.token);
      return { registered: false };
    },
  );
};
