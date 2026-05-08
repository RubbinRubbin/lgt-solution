import type { FastifyPluginAsync } from 'fastify';
import { prisma } from '@lgt/shared/db';

export const healthRoutes: FastifyPluginAsync = async (app) => {
  app.get('/healthz', async () => ({ status: 'ok', ts: new Date().toISOString() }));

  app.get('/readyz', async (_, reply) => {
    try {
      await prisma.$queryRaw`SELECT 1`;
      return { status: 'ready', db: 'ok', ts: new Date().toISOString() };
    } catch (err) {
      app.log.error({ err }, 'DB readiness check failed');
      return reply.code(503).send({ status: 'not_ready', db: 'fail' });
    }
  });
};
