import type { Request, Response, NextFunction } from 'express';
import { eq, count } from 'drizzle-orm';
import { db } from '../../db/index.ts';
import { users, landlords, tenants, contractors } from '../../db/schema.ts';
import { adminAuth } from '../../lib/firebase-admin.ts';
import { verifySessionToken } from '../../lib/auth-crypto.ts';
import type { UserRole } from '../../lib/nigerianData.ts';

export interface AuthenticatedUser {
  id: number;
  uid: string;
  email: string;
  fullName: string;
  phone: string | null;
  role: UserRole;
  isDemo: boolean;
}

export interface AuthRequest extends Request {
  authUser?: AuthenticatedUser;
}

async function upsertFirebaseUser(uid: string, email: string, name?: string) {
  const normalizedEmail = email.toLowerCase().trim();
  const existingByEmail = await db
    .select()
    .from(users)
    .where(eq(users.email, normalizedEmail))
    .limit(1);

  if (existingByEmail.length > 0) {
    const current = existingByEmail[0];
    if (current.uid !== uid) {
      const [updated] = await db
        .update(users)
        .set({ uid, updatedAt: new Date() })
        .where(eq(users.id, current.id))
        .returning();
      return updated;
    }
    return current;
  }

  // First real Google user or workspace owner becomes Administrator if no non-demo admin exists
  const [{ value: totalUsers }] = await db.select({ value: count() }).from(users);
  const defaultRole: UserRole =
    normalizedEmail === 'oladaniel19@gmail.com' || totalUsers === 0
      ? 'Administrator'
      : 'Tenant';

  const [created] = await db
    .insert(users)
    .values({
      uid,
      email: normalizedEmail,
      fullName: name || normalizedEmail.split('@')[0],
      role: defaultRole,
      isDemo: false,
    })
    .onConflictDoUpdate({
      target: users.uid,
      set: { email: normalizedEmail, updatedAt: new Date() },
    })
    .returning();

  return created;
}

export const requireAuth = async (req: AuthRequest, res: Response, next: NextFunction) => {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return res.status(401).json({ error: 'Authentication required. Please sign in.' });
  }

  const token = authHeader.slice(7).trim();
  if (!token) {
    return res.status(401).json({ error: 'Authentication token is missing.' });
  }

  try {
    // 1. Check PropertyFlow signed session token first
    if (token.startsWith('pf.')) {
      const payload = verifySessionToken(token);
      if (!payload) {
        return res.status(401).json({ error: 'Session expired or invalid. Please sign in again.' });
      }
      const [user] = await db
        .select()
        .from(users)
        .where(eq(users.id, payload.userId))
        .limit(1);

      if (!user || !user.isActive) {
        return res.status(401).json({ error: 'User account is inactive or not found.' });
      }

      req.authUser = {
        id: user.id,
        uid: user.uid,
        email: user.email,
        fullName: user.fullName,
        phone: user.phone,
        role: user.role as UserRole,
        isDemo: user.isDemo,
      };
      return next();
    }

    // 2. Otherwise verify Firebase ID Token
    const decoded = await adminAuth.verifyIdToken(token);
    if (!decoded.email) {
      return res.status(401).json({ error: 'Verified account email is required.' });
    }
    const dbUser = await upsertFirebaseUser(decoded.uid, decoded.email, decoded.name);
    if (!dbUser.isActive) {
      return res.status(403).json({ error: 'Your account has been deactivated.' });
    }

    req.authUser = {
      id: dbUser.id,
      uid: dbUser.uid,
      email: dbUser.email,
      fullName: dbUser.fullName,
      phone: dbUser.phone,
      role: dbUser.role as UserRole,
      isDemo: dbUser.isDemo,
    };
    return next();
  } catch (error) {
    console.error('Authentication verification failed:', error);
    return res.status(401).json({ error: 'Invalid or expired authentication token.' });
  }
};

export const requireRole = (...allowedRoles: UserRole[]) => {
  return (req: AuthRequest, res: Response, next: NextFunction) => {
    if (!req.authUser) {
      return res.status(401).json({ error: 'Authentication required.' });
    }
    if (!allowedRoles.includes(req.authUser.role)) {
      return res.status(403).json({
        error: `Access restricted. Required role: ${allowedRoles.join(' or ')}.`,
      });
    }
    return next();
  };
};

export interface UserEntityScope {
  landlordIds: number[];
  tenantIds: number[];
  contractorIds: number[];
}

export async function getUserEntityScope(user: AuthenticatedUser): Promise<UserEntityScope> {
  try {
    const [landlordRows, tenantRows, contractorRows] = await Promise.all([
      db.select({ id: landlords.id }).from(landlords).where(eq(landlords.userId, user.id)),
      db.select({ id: tenants.id }).from(tenants).where(eq(tenants.userId, user.id)),
      db.select({ id: contractors.id }).from(contractors).where(eq(contractors.userId, user.id)),
    ]);

    return {
      landlordIds: landlordRows.map((r) => r.id),
      tenantIds: tenantRows.map((r) => r.id),
      contractorIds: contractorRows.map((r) => r.id),
    };
  } catch (error) {
    throw new Error('Unable to resolve user access scope.', { cause: error });
  }
}
