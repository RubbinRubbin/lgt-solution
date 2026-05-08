import type { NextAuthConfig } from 'next-auth';
import Google from 'next-auth/providers/google';

/**
 * Config Edge-safe (niente Prisma, niente provider DB-dependent come Resend) —
 * usata da middleware.ts che gira nell'Edge runtime.
 *
 * `auth.ts` estende questa config aggiungendo:
 *   - PrismaAdapter (richiede Node runtime)
 *   - Resend provider (richiede adapter per token verification)
 */
export default {
  trustHost: true,
  providers: [
    Google({
      clientId: process.env.GOOGLE_CLIENT_ID,
      clientSecret: process.env.GOOGLE_CLIENT_SECRET,
      authorization: {
        params: {
          scope:
            'openid email profile https://www.googleapis.com/auth/calendar.events',
          access_type: 'offline',
          prompt: 'consent',
        },
      },
    }),
  ],
  pages: {
    signIn: '/signin',
  },
} satisfies NextAuthConfig;
