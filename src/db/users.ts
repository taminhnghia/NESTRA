import { eq } from 'drizzle-orm';
import { db, users, organizations, organizationMembers } from './index.ts';

export interface UpsertUserInput {
  uid: string;
  email: string;
  displayName: string;
  photoUrl?: string;
}

const DEFAULT_ORG_ID = 'org-nestra-saigon';
const INITIAL_ADMIN_EMAIL = 'taminhnghia.com@gmail.com';

export async function upsertAuthenticatedUser(input: UpsertUserInput) {
  try {
    const isInitialAdmin = input.email.toLowerCase() === INITIAL_ADMIN_EMAIL.toLowerCase();
    const role = isInitialAdmin ? 'SUPER_ADMIN' : 'USER';

    const [user] = await db
      .insert(users)
      .values({
        id: input.uid,
        email: input.email,
        displayName: input.displayName,
        photoUrl: input.photoUrl || null,
        platformRole: role,
      })
      .onConflictDoUpdate({
        target: users.id,
        set: {
          email: input.email,
          displayName: input.displayName,
          photoUrl: input.photoUrl || null,
          updatedAt: new Date(),
        },
      })
      .returning();

    // Ensure default workspace organization exists so first sign-in has an RLS-scoped org.
    await db
      .insert(organizations)
      .values({
        id: DEFAULT_ORG_ID,
        name: 'NESTRA Sài Gòn Operations',
        slug: 'nestra-saigon',
        operatingModel: 'MASTER_LEASE',
        createdBy: user.id,
      })
      .onConflictDoNothing({ target: organizations.id });

    await db
      .insert(organizationMembers)
      .values({
        organizationId: DEFAULT_ORG_ID,
        userId: user.id,
        role: isInitialAdmin ? 'org_admin' : 'operations_manager',
        active: true,
      })
      .onConflictDoNothing({
        target: [organizationMembers.organizationId, organizationMembers.userId],
      });

    const memberships = await db
      .select({
        organizationId: organizationMembers.organizationId,
        role: organizationMembers.role,
        active: organizationMembers.active,
        orgName: organizations.name,
      })
      .from(organizationMembers)
      .innerJoin(organizations, eq(organizations.id, organizationMembers.organizationId))
      .where(eq(organizationMembers.userId, user.id));

    return { user, memberships };
  } catch (error) {
    console.error('[db/users] Failed to upsert authenticated user:', error);
    throw new Error('Failed to synchronize user account.', { cause: error });
  }
}

export async function getUserOrgMembership(userId: string, organizationId: string) {
  try {
    const rows = await db
      .select()
      .from(organizationMembers)
      .where(eq(organizationMembers.userId, userId));
    return rows.find((r) => r.organizationId === organizationId && r.active) || null;
  } catch (error) {
    console.error('[db/users] Failed to load membership:', error);
    throw new Error('Failed to verify organization access.', { cause: error });
  }
}
