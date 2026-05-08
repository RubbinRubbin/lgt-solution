import { auth } from '@/auth';

export type Role = 'ADMIN' | 'OPERATORE' | 'VIEWER';

const ORDER: Record<Role, number> = { VIEWER: 0, OPERATORE: 1, ADMIN: 2 };

export function hasRole(userRole: Role | undefined, required: Role): boolean {
  if (!userRole) return false;
  return ORDER[userRole] >= ORDER[required];
}

/** Server-side guard: redirect/throw se l'utente non ha il ruolo richiesto. */
export async function requireRole(required: Role) {
  const session = await auth();
  if (!session?.user) throw new Error('UNAUTHENTICATED');
  if (!hasRole(session.user.role, required)) throw new Error('FORBIDDEN');
  return session;
}
