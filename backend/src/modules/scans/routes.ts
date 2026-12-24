import type { FastifyPluginAsyncZod } from 'fastify-type-provider-zod';
import { readImage } from '../../lib/images';
import { ErrorResponse, IdParams, paginated, PaginationQuery } from '../../lib/schemas';
import { AllScansQuery, CreateScanBody, ScanDto, SyncScansBody, SyncScansResponse } from './schemas';
import { MAX_PHOTO_BYTES } from './service';

export const scanRoutes: FastifyPluginAsyncZod = async (app) => {
  const { scans } = app.services;
  app.addHook('preHandler', app.authenticate);

  app.post(
    '/',
    {
      schema: {
        body: CreateScanBody,
        response: {
          200: ScanDto.describe('Already stored: the existing scan'),
          201: ScanDto,
          400: ErrorResponse,
          403: ErrorResponse,
          404: ErrorResponse,
          409: ErrorResponse,
        },
      },
    },
    async (req, reply) => {
      const { created, scan } = await scans.confirm(req.user.id, req.body);
      return reply.status(created ? 201 : 200).send(scan);
    },
  );

  app.post(
    '/sync',
    { schema: { body: SyncScansBody, response: { 200: SyncScansResponse, 400: ErrorResponse } } },
    async (req) => scans.sync(req.user.id, req.body.scans),
  );

  app.post(
    '/:id/photo',
    { schema: { params: IdParams, response: { 200: ScanDto, 400: ErrorResponse, 404: ErrorResponse } } },
    async (req) => scans.addPhoto(req.user.id, req.params.id, await readImage(req, MAX_PHOTO_BYTES)),
  );

  app.get('/my', { schema: { querystring: PaginationQuery, response: { 200: paginated(ScanDto) } } }, async (req) =>
    scans.listMine(req.user.id, req.query),
  );
};

export const scanAdminRoutes: FastifyPluginAsyncZod = async (app) => {
  const { scans } = app.services;
  app.addHook('preHandler', app.requireAdmin);

  app.get('/', { schema: { querystring: AllScansQuery, response: { 200: paginated(ScanDto) } } }, async (req) =>
    scans.listAll(req.query),
  );

  app.get('/:id', { schema: { params: IdParams, response: { 200: ScanDto, 404: ErrorResponse } } }, async (req) =>
    scans.get(req.params.id),
  );
};
