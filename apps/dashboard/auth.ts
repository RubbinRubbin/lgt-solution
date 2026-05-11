import NextAuth from 'next-auth';
import Credentials from 'next-auth/providers/credentials';
import { prisma } from '@lgt/shared/db';
import authConfig from './auth.config';

// Credenziali statiche del singolo account admin LGT.
// Cambiate solo qui (e poi redeploy della dashboard) — non sono in DB.
const ADMIN_EMAIL = 'admin@lgt.it';
const ADMIN_PASSWORD = 'lgt2026';
const ADMIN_NAME = 'Amministratore LGT';

export const { handlers, auth, signIn, signOut } = NextAuth({
  ...authConfig,
  // Credentials provider non è compatibile con session strategy 'database'
  // (vedi authjs.dev/concepts/session-strategies). Usiamo JWT.
  session: { strategy: 'jwt' },
  providers: [
    ...authConfig.providers,
    Credentials({
      name: 'credentials',
      credentials: {
        email: { label: 'Email', type: 'email' },
        password: { label: 'Password', type: 'password' },
      },
      async authorize(creds) {
        const email = typeof creds?.email === 'string' ? creds.email.trim().toLowerCase() : '';
        const password = typeof creds?.password === 'string' ? creds.password : '';

        if (email !== ADMIN_EMAIL || password !== ADMIN_PASSWORD) {
          return null;
        }

        // Upsert dell'utente admin in DB così le FK (ContactList.uploaderId,
        // AuditLog.userId, ecc.) continuano a funzionare con un id reale.
        const user = await prisma.user.upsert({
          where: { email: ADMIN_EMAIL },
          update: { role: 'ADMIN', active: true },
          create: {
            email: ADMIN_EMAIL,
            name: ADMIN_NAME,
            role: 'ADMIN',
            active: true,
            emailVerified: new Date(),
          },
        });

        return {
          id: user.id,
          email: user.email,
          name: user.name,
          role: user.role,
        } as { id: string; email: string; name: string | null; role: 'ADMIN' };
      },
    }),
  ],
  callbacks: {
    async jwt({ token, user }) {
      if (user) {
        token.sub = (user as { id: string }).id;
        (token as { role?: string }).role = (user as { role?: string }).role ?? 'VIEWER';
      }
      return token;
    },
    async session({ session, token }) {
      if (session.user) {
        session.user.id = token.sub ?? '';
        // @ts-expect-error — augmentation in types/next-auth.d.ts
        session.user.role = (token.role as string | undefined) ?? 'VIEWER';
      }
      return session;
    },
  },
});
