import type { NextAuthConfig } from 'next-auth';

/**
 * Config Edge-safe (niente Prisma, niente provider che fanno DB lookup) —
 * usata da middleware.ts che gira nell'Edge runtime.
 *
 * Il provider Credentials richiede Node runtime (fa lookup Prisma in `authorize`),
 * quindi è definito direttamente in `auth.ts` e NON qui.
 */
export default {
  trustHost: true,
  providers: [],
  pages: {
    signIn: '/signin',
  },
} satisfies NextAuthConfig;
