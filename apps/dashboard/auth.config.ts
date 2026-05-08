import type { NextAuthConfig } from 'next-auth';
import Google from 'next-auth/providers/google';
import Resend from 'next-auth/providers/resend';

/**
 * Config Edge-safe (niente Prisma) — usata da middleware.ts.
 * `auth.ts` estende questa config aggiungendo PrismaAdapter (Node runtime).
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
    Resend({
      from: process.env.RESEND_FROM_EMAIL ?? 'noreply@lgt.example.com',
    }),
  ],
  pages: {
    signIn: '/signin',
  },
} satisfies NextAuthConfig;
