import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import type { Session, User } from '@supabase/supabase-js';
import { getSupabaseClient } from '../lib/supabase';
import { getOperatingMode, isDemoModeAllowed, isSupabaseClientConfigured } from '../config/runtimeConfig';
import {
  fetchAccountProfileRow,
  getCurrentSupabaseSession,
  listOrganizationRequestRows,
  listRoleApplicationsRows,
  listSecurityAuditRows,
  signOutSupabase,
} from '../services/supabaseService';
import {
  DEFAULT_NOTIFICATION_PREFS,
  DEFAULT_PRIVACY_PREFS,
  type AccountNotificationPrefs,
  type AccountPrivacyPrefs,
  type AccountProfile360,
  type AccountStatus,
  type ApplicationStatus,
  type OnboardingActivityId,
  type OrganizationRequestRecord,
  type RoleApplicationRecord,
  type SecurityAuditLogRecord,
} from '../services/accountCenterService';

interface AuthContextValue {
  authMode: 'DEMO' | 'SUPABASE' | 'FIREBASE';
  isSupabaseReady: boolean;
  isLoading: boolean;
  isAuthenticated: boolean;
  isEmailVerified: boolean;
  authUser: User | null;
  authSession: Session | null;
  profile: AccountProfile360 | null;
  roleApplications: RoleApplicationRecord[];
  orgRequests: OrganizationRequestRecord[];
  auditLogs: SecurityAuditLogRecord[];
  schemaPendingNotice: boolean;
  refreshAccountData: () => Promise<void>;
  signOut: (scope?: 'local' | 'global') => Promise<void>;
  setRoleApplications: React.Dispatch<React.SetStateAction<RoleApplicationRecord[]>>;
  setOrgRequests: React.Dispatch<React.SetStateAction<OrganizationRequestRecord[]>>;
  patchLocalProfile: (patch: Partial<AccountProfile360>) => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

function mapProfileRow(user: User, row: Record<string, unknown> | null): AccountProfile360 {
  const meta = (user.user_metadata || {}) as Record<string, unknown>;
  const rawNotif = (row?.notification_prefs || {}) as Partial<AccountNotificationPrefs>;
  const rawPrivacy = (row?.privacy_prefs || {}) as Partial<AccountPrivacyPrefs>;
  const rawActivities = Array.isArray(row?.intended_activities) ? row.intended_activities : [];
  return {
    id: user.id,
    email: String(row?.email || user.email || ''),
    fullName: String(row?.full_name || meta.full_name || (user.email ? user.email.split('@')[0] : 'Người dùng')),
    phone: String(row?.phone || meta.phone || ''),
    avatarUrl: String(row?.avatar_url || meta.avatar_url || ''),
    bio: String(row?.bio || ''),
    city: String(row?.city || ''),
    preferredLanguage: row?.preferred_language === 'en' ? 'en' : 'vi',
    platformRole: String(row?.platform_role || 'seeker'),
    requestedRole: String(row?.requested_role || 'seeker'),
    roleApproved: Boolean(row?.role_approved),
    isVerified: Boolean(row?.is_verified),
    emailVerified: Boolean(user.email_confirmed_at),
    accountStatus: (['ACTIVE', 'PENDING_VERIFICATION', 'SUSPENDED', 'DELETION_REQUESTED'].includes(
      String(row?.account_status || '')
    )
      ? String(row?.account_status)
      : user.email_confirmed_at
      ? 'ACTIVE'
      : 'PENDING_VERIFICATION') as AccountStatus,
    onboardingCompleted: Boolean(row?.onboarding_completed),
    intendedActivities: rawActivities.map(String) as OnboardingActivityId[],
    notificationPrefs: {
      emailBookings: rawNotif.emailBookings ?? DEFAULT_NOTIFICATION_PREFS.emailBookings,
      emailSecurity: rawNotif.emailSecurity ?? DEFAULT_NOTIFICATION_PREFS.emailSecurity,
      emailMarketing: rawNotif.emailMarketing ?? DEFAULT_NOTIFICATION_PREFS.emailMarketing,
      inAppAll: rawNotif.inAppAll ?? DEFAULT_NOTIFICATION_PREFS.inAppAll,
    },
    privacyPrefs: {
      shareAnalytics: rawPrivacy.shareAnalytics ?? DEFAULT_PRIVACY_PREFS.shareAnalytics,
      showProfilePublic: rawPrivacy.showProfilePublic ?? DEFAULT_PRIVACY_PREFS.showProfilePublic,
      marketingConsent: rawPrivacy.marketingConsent ?? DEFAULT_PRIVACY_PREFS.marketingConsent,
    },
    deletionRequestedAt: row?.deletion_requested_at ? String(row.deletion_requested_at) : null,
    deletionReason: row?.deletion_reason ? String(row.deletion_reason) : null,
    suspendedAt: row?.suspended_at ? String(row.suspended_at) : null,
    suspensionReason: row?.suspension_reason ? String(row.suspension_reason) : null,
    createdAt: row?.created_at ? String(row.created_at) : user.created_at,
    updatedAt: row?.updated_at ? String(row.updated_at) : user.updated_at,
  };
}

function mapRoleAppRow(row: Record<string, unknown>): RoleApplicationRecord {
  return {
    id: String(row.id || ''),
    userId: String(row.user_id || ''),
    requestedRole: String(row.requested_role || 'seeker'),
    status: (['PENDING', 'APPROVED', 'REJECTED', 'SUSPENDED'].includes(String(row.status))
      ? String(row.status)
      : 'PENDING') as ApplicationStatus,
    organizationName: row.organization_name ? String(row.organization_name) : undefined,
    summary: String(row.summary || ''),
    supportingDocuments: Array.isArray(row.supporting_documents)
      ? row.supporting_documents.map(String)
      : [],
    reviewerNote: row.reviewer_note ? String(row.reviewer_note) : undefined,
    reviewedAt: row.reviewed_at ? String(row.reviewed_at) : null,
    createdAt: String(row.created_at || new Date().toISOString()),
  };
}

function mapOrgReqRow(row: Record<string, unknown>): OrganizationRequestRecord {
  const allowedTypes = ['LANDLORD', 'OPERATOR', 'BROKER_AGENCY', 'SERVICE_PROVIDER', 'CORPORATE'] as const;
  const rawType = String(row.organization_type || 'LANDLORD');
  return {
    id: String(row.id || ''),
    requesterUserId: String(row.requester_user_id || ''),
    organizationName: String(row.organization_name || ''),
    organizationType: (allowedTypes as readonly string[]).includes(rawType)
      ? (rawType as OrganizationRequestRecord['organizationType'])
      : 'LANDLORD',
    taxCode: row.tax_code ? String(row.tax_code) : undefined,
    city: row.city ? String(row.city) : undefined,
    phone: row.phone ? String(row.phone) : undefined,
    note: row.note ? String(row.note) : undefined,
    status: (['PENDING', 'APPROVED', 'REJECTED', 'SUSPENDED'].includes(String(row.status))
      ? String(row.status)
      : 'PENDING') as ApplicationStatus,
    reviewerNote: row.reviewer_note ? String(row.reviewer_note) : undefined,
    reviewedAt: row.reviewed_at ? String(row.reviewed_at) : null,
    createdAt: String(row.created_at || new Date().toISOString()),
  };
}

function mapAuditRow(row: Record<string, unknown>): SecurityAuditLogRecord {
  return {
    id: String(row.id || ''),
    actorUserId: row.actor_user_id ? String(row.actor_user_id) : null,
    targetUserId: row.target_user_id ? String(row.target_user_id) : null,
    action: String(row.action || ''),
    entityType: String(row.entity_type || ''),
    entityId: row.entity_id ? String(row.entity_id) : null,
    summary: String(row.summary || ''),
    createdAt: String(row.created_at || new Date().toISOString()),
  };
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const op = getOperatingMode();
  const demoAllowed = isDemoModeAllowed();
  const authMode = demoAllowed ? 'DEMO' : op.AUTH_MODE;
  const isSupabaseReady = authMode === 'SUPABASE' && isSupabaseClientConfigured();

  const [isLoading, setIsLoading] = useState(isSupabaseReady);
  const [authSession, setAuthSession] = useState<Session | null>(null);
  const [authUser, setAuthUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<AccountProfile360 | null>(null);
  const [roleApplications, setRoleApplications] = useState<RoleApplicationRecord[]>([]);
  const [orgRequests, setOrgRequests] = useState<OrganizationRequestRecord[]>([]);
  const [auditLogs, setAuditLogs] = useState<SecurityAuditLogRecord[]>([]);
  const [schemaPendingNotice, setSchemaPendingNotice] = useState(false);

  const loadAccountDataForUser = useCallback(async (user: User) => {
    const [profRes, appRes, orgRes, auditRes] = await Promise.all([
      fetchAccountProfileRow(user.id),
      listRoleApplicationsRows(user.id),
      listOrganizationRequestRows(user.id),
      listSecurityAuditRows(user.id),
    ]);

    const anySchemaMissing =
      !appRes.ok && /does not exist|PGRST205|schema cache/i.test(appRes.error || '');
    setSchemaPendingNotice(anySchemaMissing);

    setProfile(mapProfileRow(user, profRes.ok ? profRes.data ?? null : null));
    if (appRes.ok && appRes.data) setRoleApplications(appRes.data.map(mapRoleAppRow));
    if (orgRes.ok && orgRes.data) setOrgRequests(orgRes.data.map(mapOrgReqRow));
    if (auditRes.ok && auditRes.data) setAuditLogs(auditRes.data.map(mapAuditRow));
  }, []);

  useEffect(() => {
    // STRICT ISOLATION: Never attach real Supabase Auth listeners in DEMO mode
    if (authMode !== 'SUPABASE' || !isSupabaseReady) {
      setIsLoading(false);
      return undefined;
    }

    const client = getSupabaseClient();
    if (!client) {
      setIsLoading(false);
      return undefined;
    }

    let active = true;
    getCurrentSupabaseSession()
      .then(async (session) => {
        if (!active) return;
        setAuthSession(session);
        setAuthUser(session?.user ?? null);
        if (session?.user) {
          await loadAccountDataForUser(session.user);
        } else {
          setProfile(null);
          setRoleApplications([]);
          setOrgRequests([]);
          setAuditLogs([]);
        }
      })
      .finally(() => {
        if (active) setIsLoading(false);
      });

    const { data: sub } = client.auth.onAuthStateChange((_event, session) => {
      if (!active) return;
      setAuthSession(session);
      setAuthUser(session?.user ?? null);
      if (session?.user) {
        void loadAccountDataForUser(session.user);
      } else {
        setProfile(null);
        setRoleApplications([]);
        setOrgRequests([]);
        setAuditLogs([]);
      }
    });

    return () => {
      active = false;
      sub.subscription.unsubscribe();
    };
  }, [authMode, isSupabaseReady, loadAccountDataForUser]);

  const refreshAccountData = useCallback(async () => {
    if (authMode !== 'SUPABASE' || !authUser) return;
    await loadAccountDataForUser(authUser);
  }, [authMode, authUser, loadAccountDataForUser]);

  const signOut = useCallback(
    async (scope: 'local' | 'global' = 'local') => {
      if (authMode === 'SUPABASE') {
        await signOutSupabase(scope);
      }
      setAuthSession(null);
      setAuthUser(null);
      setProfile(null);
      setRoleApplications([]);
      setOrgRequests([]);
      setAuditLogs([]);
    },
    [authMode]
  );

  const patchLocalProfile = useCallback((patch: Partial<AccountProfile360>) => {
    setProfile((prev) => (prev ? { ...prev, ...patch } : prev));
  }, []);

  const value = useMemo<AuthContextValue>(
    () => ({
      authMode,
      isSupabaseReady,
      isLoading,
      isAuthenticated: Boolean(authUser && authSession),
      isEmailVerified: Boolean(authUser?.email_confirmed_at),
      authUser,
      authSession,
      profile,
      roleApplications,
      orgRequests,
      auditLogs,
      schemaPendingNotice,
      refreshAccountData,
      signOut,
      setRoleApplications,
      setOrgRequests,
      patchLocalProfile,
    }),
    [
      authMode,
      isSupabaseReady,
      isLoading,
      authUser,
      authSession,
      profile,
      roleApplications,
      orgRequests,
      auditLogs,
      schemaPendingNotice,
      refreshAccountData,
      signOut,
      patchLocalProfile,
    ]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    return {
      authMode: isDemoModeAllowed() ? 'DEMO' : getOperatingMode().AUTH_MODE,
      isSupabaseReady: false,
      isLoading: false,
      isAuthenticated: false,
      isEmailVerified: false,
      authUser: null,
      authSession: null,
      profile: null,
      roleApplications: [],
      orgRequests: [],
      auditLogs: [],
      schemaPendingNotice: false,
      refreshAccountData: async () => undefined,
      signOut: async () => undefined,
      setRoleApplications: () => undefined,
      setOrgRequests: () => undefined,
      patchLocalProfile: () => undefined,
    };
  }
  return ctx;
}
