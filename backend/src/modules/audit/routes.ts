import type { FastifyPluginAsyncZod } from 'fastify-type-provider-zod';
import { AuditVerifyDto, ReviewBody, VerifyQuery } from './schemas';

export const auditRoutes: FastifyPluginAsyncZod = async (app) => {
  const { audit } = app.services;
  app.addHook('preHandler', app.requireAdmin);

  app.get('/verify', { schema: { querystring: VerifyQuery, response: { 200: AuditVerifyDto } } }, async (req) => audit.verify(req.query));

  const review = { schema: { body: ReviewBody, response: { 200: AuditVerifyDto } } };
  app.post('/distrust', review, async (req) => audit.distrust(req.user.id, req.body));
  app.post('/trust', review, async (req) => audit.trust(req.user.id, req.body));
};
