import type { FastifyPluginAsyncZod } from 'fastify-type-provider-zod';
import { KpiDto, OverdueDto, OverdueQuery, ProofQuery } from './schemas';

export const reportRoutes: FastifyPluginAsyncZod = async (app) => {
  const { reports } = app.services;
  app.addHook('preHandler', app.requireAdmin);

  app.get('/kpis', { schema: { response: { 200: KpiDto } } }, async () => reports.kpis());

  app.get('/overdue', { schema: { querystring: OverdueQuery, response: { 200: OverdueDto } } }, async (req) =>
    reports.overdue(req.query),
  );

  app.get('/proof', { schema: { querystring: ProofQuery } }, async (req, reply) => {
    const { filename, contentType, file } = await reports.exportProof(req.query);
    return reply
      .header('Content-Type', contentType)
      .header('Content-Disposition', `attachment; filename="${filename}"`)
      .header('Access-Control-Expose-Headers', 'Content-Disposition')
      .send(file);
  });
};
