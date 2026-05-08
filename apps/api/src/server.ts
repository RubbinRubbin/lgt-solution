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

  await app.register(sensible);
  await app.register(formbody); // Twilio webhooks usano application/x-www-form-urlencoded
  await app.register(helmet, { contentSecurityPolicy: false });
  await app.register(cors, {
    origin: [config.PUBLIC_DASHBOARD_URL],
    credentials: true,
  });
  await app.register(rateLimit, {
    max: 200,
    timeWindow: '1 minute',
  });

  await app.register(healthRoutes);
  await app.register(twilioRoutes, { prefix: '/webhooks/twilio' });
  await app.register(elevenlabsRoutes, { prefix: '/webhooks/elevenlabs' });
  await app.register(internalCallsRoutes, { prefix: '/internal/calls' });

  return app;
}

async function main() {
  const app = await buildServer();
  try {
    await app.listen({ port: config.PORT, host: '0.0.0.0' });
    app.log.info(`API listening on :${config.PORT}`);
  } catch (err) {
    app.log.error(err);
    process.exit(1);
  }
}

main();
