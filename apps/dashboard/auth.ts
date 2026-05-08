import NextAuth from 'next-auth';
import Google from 'next-auth/providers/google';
import Resend from 'next-auth/providers/resend';
import { PrismaAdapter } from '@auth/prisma-adapter';
import { prisma } from '@lgt/shared/db';

export const { handlers, auth, signIn, signOut } = NextAuth({
  adapter: PrismaAdapter(prisma),
  trustHost: true,
  providers: [
    Google({
      clientId: process.env.GOOGLE_CLIENT_ID,
      clientSecret: process.env.GOOGLE_CLIENT_SECRET,
      authorization: {
        params: {
          // includiamo Calendar in modo che l'admin (Giuseppe) possa autorizzare
          // l'app a creare appuntamenti sul suo calendario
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
  session: { strategy: 'database' },
  pages: {
    signIn: '/signin',
  },
  callbacks: {
    async session({ session, user }) {
      // espone role + id all'app via session.user
      if (session.user) {
        session.user.id = user.id;
        // @ts-expect-error — `role` viene aggiunto via module augmentation in types/next-auth.d.ts
        session.user.role = (user as { role?: string }).role ?? 'VIEWER';
      }
      return session;
    },
    async signIn({ user }) {
      // Blocca login per utenti disattivati
      if (user && 'active' in user && (user as { active: boolean }).active === false) {
        return false;
      }
      return true;
    },
  },
});
