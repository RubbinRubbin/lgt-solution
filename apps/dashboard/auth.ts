import NextAuth from 'next-auth';
import Resend from 'next-auth/providers/resend';
import { PrismaAdapter } from '@auth/prisma-adapter';
import { prisma } from '@lgt/shared/db';
import authConfig from './auth.config';

export const { handlers, auth, signIn, signOut } = NextAuth({
  ...authConfig,
  adapter: PrismaAdapter(prisma),
  session: { strategy: 'database' },
  providers: [
    ...authConfig.providers,
    // Resend qui (non in auth.config) perché richiede l'adapter per la
    // VerificationToken — l'adapter non è disponibile nell'Edge runtime.
    Resend({
      from: process.env.RESEND_FROM_EMAIL ?? 'noreply@lgt.example.com',
    }),
  ],
  callbacks: {
    async session({ session, user }) {
      if (session.user) {
        session.user.id = user.id;
        // @ts-expect-error — augmentation in types/next-auth.d.ts
        session.user.role = (user as { role?: string }).role ?? 'VIEWER';
      }
      return session;
    },
    async signIn({ user }) {
      if (user && 'active' in user && (user as { active: boolean }).active === false) {
        return false;
      }
      return true;
    },
  },
});
