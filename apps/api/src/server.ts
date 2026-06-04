import Fastify from 'fastify';
import cors from '@fastify/cors';
import formbody from '@fastify/formbody';
import helmet from '@fastify/helmet';
import rateLimit from '@fastify/rate-limit';
import sensible from '@fastify/sensible';

import { healthRoutes } from './routes/health.js';
import { twilioRoutes } from './routes/twilio.js';
import { elevenlabsRoutes } from './routes/elevenlabs.js';
import { internalCallsRoutes } from './routes/internal-calls.js';
import { config } from './config.js';

async function buildServer() {
  const app = Fastify({
    logger: {
      level: config.NODE_ENV === 'production' ? 'info' : 'debug',
      ...(config.NODE_ENV !== 'production' && {
        transport: { target: 'pino-pretty', options: { colorize: true } },
      }),
      // PII redaction nei log
      redact: {
        paths: [
          'req.headers.authorization',
          'req.headers["x-twilio-signature"]',
          'req.headers["xi-api-key"]',
          'req.body.password',
          'req.body.phone',
          'req.body.email',
          'req.body.taxCode',
          '*.password',
          '*.phoneEnc',
          '*.emailEnc',
          '*.taxCodeEnc',
        ],
        censor: '***',
      },
    },
    trustProxy: true,
    bodyLimit: 5 * 1024 * 1024, // 5MB (per CSV upload)
  });

  // Health routes PRIMA di qualsiasi altro plugin: niente helmet, niente CORS,
  // niente rate-limit. Una probe healthcheck Railway non deve mai poter andare
  // a 429 o essere bloccata durante boot.
  await app.register(healthRoutes);

  await app.register(sensible);
  await app.register(formbody);
  await app.register(helmet, { contentSecurityPolicy: false });
  await app.register(cors, {
    origin: (origin, cb) => {
      // Permetti chiamate server-to-server senza Origin (webhook, healthcheck interni).
      if (!origin) return cb(null, true);
      cb(null, origin === config.PUBLIC_DASHBOARD_URL.replace(/\/$/, ''));
    },
    credentials: true,
  });
  await app.register(rateLimit, {
    max: 200,
    timeWindow: '1 minute',
    allowList: (req) => req.url === '/healthz' || req.url === '/readyz',
  });

  await app.register(twilioRoutes, { prefix: '/webhooks/twilio' });
  await app.register(elevenlabsRoutes, { prefix: '/webhooks/elevenlabs' });
  await app.register(internalCallsRoutes, { prefix: '/internal/calls' });

  return app;
}

async function main() {
  const app = await buildServer();
  await app.listen({ port: config.PORT, host: '0.0.0.0' });
  app.log.info(`API listening on :${config.PORT}`);
  // Sentinel non-bufferizzato: se vedi questo log su Railway sei certo che boot è completo.
  console.log(`READY :${config.PORT}`);

  let shuttingDown = false;
  const shutdown = async (sig: string): Promise<void> => {
    if (shuttingDown) return;
    shuttingDown = true;
    app.log.info({ sig }, 'received signal, shutting down');
    const timer = setTimeout(() => {
      app.log.error('shutdown timeout, forcing exit');
      process.exit(1);
    }, 25_000);
    try {
      await app.close();
    } catch (err) {
      app.log.error({ err }, 'error during shutdown');
    } finally {
      clearTimeout(timer);
      process.exit(0);
    }
  };

  for (const sig of ['SIGTERM', 'SIGINT'] as const) {
    process.on(sig, () => void shutdown(sig));
  }

  process.on('unhandledRejection', (reason) => {
    app.log.error({ reason }, 'unhandledRejection');
  });
  process.on('uncaughtException', (err) => {
    app.log.fatal({ err }, 'uncaughtException');
    void shutdown('uncaughtException');
  });
}

main().catch((err) => {
  // Usa console.error per garantire flush anche se pino non è ancora pronto.
  console.error('FATAL during startup:', err);
  process.exit(1);
});
