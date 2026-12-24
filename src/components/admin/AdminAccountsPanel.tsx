import { useCallback, useEffect, useMemo, useState } from 'react';
import { RefreshCw, Search, ShieldCheck, UserX, UserCheck } from 'lucide-react';
import { useLanguage } from '../../contexts/LanguageContext';
import { useAppStore } from '../../contexts/AppStoreContext';
import { isDemoModeAllowed } from '../../config/runtimeConfig';
import { ACCOUNT_MASTER_BY_CODE } from '../../config/accountMaster';
import { getApplicationStatusLabel, type ApplicationStatus } from '../../services/accountCenterService';
import {
  adminListAllProfilesRows,
  adminReviewOrganizationRequestRpc,
  adminReviewRoleApplicationRpc,
  adminRevokeUserRoleRpc,
  adminUpdateUserAccountStatus,
  listOrganizationRequestRows,
  listRoleApplicationsRows,
  listSecurityAuditRows,
  localizeAuthError,
} from '../../services/supabaseService';
import { PRIMARY_SUPER_ADMIN_EMAIL } from '../../data/emptyOfficialDatabase';

interface DirectoryRow {
  id: string;
  email: string;
  fullName: string;
  role: string;
  verified: boolean;
  status: string;
  createdAt?: string;
}

interface PendingAppRow {
  id: string;
  userId: string;
  requestedRole: string;
  status: ApplicationStatus;
  summary: string;
  createdAt: string;
}

interface OrgReqRow {
  id: string;
  organizationName: string;
  organizationType: string;
  status: ApplicationStatus;
  createdAt: string;
}

export function AdminAccountsPanel() {
  const { lang, tr } = useLanguage();
  const { db, showToast } = useAppStore();
  const demoMode = isDemoModeAllowed();

  const [query, setQuery] = useState('');
  const [roleFilter, setRoleFilter] = useState('ALL');
  const [loading, setLoading] = useState(false);
  const [profiles, setProfiles] = useState<DirectoryRow[]>([]);
  const [roleApps, setRoleApps] = useState<PendingAppRow[]>([]);
  const [orgReqs, setOrgReqs] = useState<OrgReqRow[]>([]);
  const [audits, setAudits] = useState<{ id: string; action: string; summary: string; createdAt: string }[]>([]);
  const [actionNote, setActionNote] = useState('');
  const [errorNote, setErrorNote] = useState('');

  const loadData = useCallback(async () => {
    setErrorNote('');
    if (demoMode) {
      setProfiles(
        db.users.map((u) => ({
          id: u.id,
          email: u.email,
          fullName: u.fullName,
          role: u.role,
          verified: true,
          status: 'ACTIVE',
        }))
      );
      setRoleApps([]);
      setOrgReqs([]);
      setAudits(
        db.auditLogs.slice(0, 20).map((a) => ({
          id: a.id,
          action: a.action,
          summary: a.summary,
          createdAt: a.createdAt,
        }))
      );
      return;
    }

    setLoading(true);
    try {
      const [pRes, aRes, oRes, lRes] = await Promise.all([
        adminListAllProfilesRows(),
        listRoleApplicationsRows(),
        listOrganizationRequestRows(),
        listSecurityAuditRows(),
      ]);
      if (!pRes.ok) {
        setErrorNote(localizeAuthError(pRes.error, lang));
      } else {
        setProfiles(
          (pRes.data || []).map((r) => ({
            id: String(r.id),
            email: String(r.email || ''),
            fullName: String(r.full_name || ''),
            role: String(r.platform_role || 'seeker'),
            verified: Boolean(r.is_verified),
            status: String(r.account_status || 'ACTIVE'),
            createdAt: r.created_at ? String(r.created_at) : undefined,
          }))
        );
      }
      if (aRes.ok && aRes.data) {
        setRoleApps(
          aRes.data.map((r) => ({
            id: String(r.id),
            userId: String(r.user_id || ''),
            requestedRole: String(r.requested_role || ''),
            status: (['PENDING', 'APPROVED', 'REJECTED', 'SUSPENDED'].includes(String(r.status))
              ? String(r.status)
              : 'PENDING') as ApplicationStatus,
            summary: String(r.summary || ''),
            createdAt: String(r.created_at || new Date().toISOString()),
          }))
        );
      }
      if (oRes.ok && oRes.data) {
        setOrgReqs(
          oRes.data.map((r) => ({
            id: String(r.id),
            organizationName: String(r.organization_name || ''),
            organizationType: String(r.organization_type || ''),
            status: (['PENDING', 'APPROVED', 'REJECTED', 'SUSPENDED'].includes(String(r.status))
              ? String(r.status)
              : 'PENDING') as ApplicationStatus,
            createdAt: String(r.created_at || new Date().toISOString()),
          }))
        );
      }
      if (lRes.ok && lRes.data) {
        setAudits(
          lRes.data.map((r) => ({
            id: String(r.id),
            action: String(r.action || ''),
            summary: String(r.summary || ''),
            createdAt: String(r.created_at || new Date().toISOString()),
          }))
        );
      }
    } finally {
      setLoading(false);
    }
  }, [demoMode, db.users, db.auditLogs, lang]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return profiles.filter((p) => {
      const matchRole = roleFilter === 'ALL' || p.role === roleFilter;
      const matchQuery =
        !q ||
        p.email.toLowerCase().includes(q) ||
        p.fullName.toLowerCase().includes(q) ||
        p.role.toLowerCase().includes(q);
      return matchRole && matchQuery;
    });
  }, [profiles, query, roleFilter]);

  async function handleReviewRole(appId: string, decision: 'APPROVED' | 'REJECTED' | 'SUSPENDED') {
    if (demoMode) {
      showToast(tr('DEMO không thay đổi quyền trên Supabase.', 'DEMO does not mutate real roles.'), 'info');
      return;
    }
    const res = await adminReviewRoleApplicationRpc(
      appId,
      decision,
      actionNote.trim() || `Reviewed via Admin Portal (${decision})`
    );
    if (!res.ok) {
      showToast(localizeAuthError(res.error, lang), 'info');
      return;
    }
    setActionNote('');
    showToast(tr('Đã cập nhật quyết định vai trò.', 'Role decision saved.'), 'success');
    void loadData();
  }

  async function handleToggleSuspend(userId: string, currentStatus: string) {
    if (demoMode) {
      showToast(tr('DEMO không tạm khóa tài khoản thật.', 'DEMO does not suspend real accounts.'), 'info');
      return;
    }
    const nextStatus = currentStatus === 'SUSPENDED' ? 'ACTIVE' : 'SUSPENDED';
    const note = actionNote.trim() || (nextStatus === 'SUSPENDED' ? 'Suspended by admin review' : 'Restored by admin review');
    const res = await adminUpdateUserAccountStatus(userId, nextStatus, note);
    if (!res.ok) {
      showToast(localizeAuthError(res.error, lang), 'info');
      return;
    }
    setActionNote('');
    showToast(
      nextStatus === 'SUSPENDED'
        ? tr('Đã tạm khóa tài khoản.', 'Account suspended.')
        : tr('Đã khôi phục tài khoản.', 'Account restored.'),
      'success'
    );
    void loadData();
  }

  async function handleRevokeRole(userId: string) {
    if (demoMode) {
      showToast(tr('DEMO không thu hồi vai trò thật.', 'DEMO does not revoke real roles.'), 'info');
      return;
    }
    const res = await adminRevokeUserRoleRpc(userId, actionNote.trim() || 'Revoked to seeker by admin review');
    if (!res.ok) {
      showToast(localizeAuthError(res.error, lang), 'info');
      return;
    }
    setActionNote('');
    showToast(tr('Đã thu hồi vai trò về mức seeker.', 'Role revoked back to seeker.'), 'success');
    void loadData();
  }

  async function handleReviewOrg(requestId: string, decision: 'APPROVED' | 'REJECTED' | 'SUSPENDED') {
    if (demoMode) {
      showToast(tr('DEMO không thay đổi tổ chức trên Supabase.', 'DEMO does not mutate real organizations.'), 'info');
      return;
    }
    const res = await adminReviewOrganizationRequestRpc(
      requestId,
      decision,
      actionNote.trim() || `Reviewed via Admin Portal (${decision})`
    );
    if (!res.ok) {
      showToast(localizeAuthError(res.error, lang), 'info');
      return;
    }
    setActionNote('');
    showToast(tr('Đã cập nhật trạng thái hồ sơ tổ chức.', 'Organization request decision saved.'), 'success');
    void loadData();
  }

  return (
    <div className="space-y-6" data-testid="admin-accounts-panel">
      <div className="rounded-xl border border-[#C9DBD2] bg-[#E4EEE9]/50 p-4 text-xs text-[#123D35] flex flex-wrap items-start justify-between gap-3">
        <div className="flex items-start gap-2.5">
          <ShieldCheck className="w-4 h-4 text-[#187E5B] shrink-0 mt-0.5" />
          <p>
            {tr(
              `Khởi tạo Super Admin chính thức (${PRIMARY_SUPER_ADMIN_EMAIL}) thực hiện qua migration SQL 017 sau khi xác thực email trên Supabase — tuyệt đối không bỏ qua kiểm tra phía trình duyệt.`,
              `Primary Super Admin bootstrap (${PRIMARY_SUPER_ADMIN_EMAIL}) runs strictly via SQL migration 017 after verified Supabase Auth sign-in — zero frontend email bypass.`
            )}
          </p>
        </div>
        <button
          type="button"
          onClick={() => void loadData()}
          className="px-3 py-1.5 rounded-lg border border-[#C9DBD2] bg-white text-[#123D35] font-semibold inline-flex items-center gap-1.5 cursor-pointer"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
          {tr('Làm mới', 'Refresh')}
        </button>
      </div>

      {errorNote && (
        <div className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs text-amber-950">
          {errorNote}
        </div>
      )}

      {/* Search & Filter */}
      <div className="flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-[#58666E] absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={tr('Tìm theo email, tên hoặc vai trò...', 'Search email, name, or role...')}
            className="w-full h-10 rounded-xl border border-[#E2E8F0] bg-white pl-9 pr-3 text-sm focus:border-[#0057C2] focus:outline-none"
          />
        </div>
        <select
          value={roleFilter}
          onChange={(e) => setRoleFilter(e.target.value)}
          className="h-10 rounded-xl border border-[#E2E8F0] bg-white px-3 text-sm"
        >
          <option value="ALL">{tr('Tất cả vai trò', 'All roles')}</option>
          {Object.values(ACCOUNT_MASTER_BY_CODE).map((r) => (
            <option key={r.code} value={r.code}>
              {lang === 'en' ? r.nameEn : r.nameVi}
            </option>
          ))}
        </select>
      </div>

      {/* Shared Admin Audit Reason Input */}
      <input
        type="text"
        value={actionNote}
        onChange={(e) => setActionNote(e.target.value)}
        placeholder={tr(
          'Ghi chú / lý do kiểm duyệt (ghi vào nhật ký bảo mật khi duyệt, khóa hoặc thu hồi)...',
          'Audit note / reason (recorded in security audit log on approve, suspend, or revoke)...'
        )}
        className="w-full h-10 rounded-xl border border-[#E2E0D8] bg-white px-3.5 text-xs sm:text-sm focus:border-[#20A47B] focus:outline-none"
      />

      {/* Account Directory Table */}
      <div className="bg-white border border-[#E2E8F0] rounded-xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-[#F8FAFC] border-b border-[#E2E8F0] text-[#475569]">
              <tr>
                <th className="py-2.5 px-3 font-semibold">{tr('Người dùng', 'User')}</th>
                <th className="py-2.5 px-3 font-semibold">{tr('Vai trò', 'Role')}</th>
                <th className="py-2.5 px-3 font-semibold">{tr('Xác thực', 'Verified')}</th>
                <th className="py-2.5 px-3 font-semibold">{tr('Trạng thái', 'Status')}</th>
                <th className="py-2.5 px-3 font-semibold text-right">{tr('Thao tác', 'Actions')}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E2E8F0]">
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={5} className="py-6 px-3 text-center text-[#64748B]">
                    {tr('Chưa có tài khoản phù hợp.', 'No matching accounts found.')}
                  </td>
                </tr>
              ) : (
                filtered.map((p) => (
                  <tr key={p.id} className="hover:bg-[#F8FAFC]">
                    <td className="py-2.5 px-3">
                      <p className="font-semibold text-[#0F172A]">{p.fullName || '—'}</p>
                      <p className="text-[#64748B]">{p.email}</p>
                    </td>
                    <td className="py-2.5 px-3 text-[#334155]">
                      {ACCOUNT_MASTER_BY_CODE[p.role]
                        ? lang === 'en'
                          ? ACCOUNT_MASTER_BY_CODE[p.role].nameEn
                          : ACCOUNT_MASTER_BY_CODE[p.role].nameVi
                        : p.role}
                    </td>
                    <td className="py-2.5 px-3">
                      {p.verified ? tr('Đã xác minh', 'Verified') : tr('Chưa xác minh', 'Unverified')}
                    </td>
                    <td className="py-2.5 px-3">{p.status}</td>
                    <td className="py-2.5 px-3 text-right">
                      <div className="inline-flex items-center gap-1.5 justify-end">
                        {p.role !== 'seeker' && p.role !== 'super_admin' && (
                          <button
                            type="button"
                            onClick={() => void handleRevokeRole(p.id)}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-amber-200 hover:bg-amber-50 text-amber-800 font-medium cursor-pointer"
                          >
                            {tr('Thu hồi', 'Revoke')}
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => void handleToggleSuspend(p.id, p.status)}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-[#E2E8F0] hover:bg-[#F1F5F9] text-[#334155] font-medium cursor-pointer"
                        >
                          {p.status === 'SUSPENDED' ? (
                            <>
                              <UserCheck className="w-3.5 h-3.5" /> {tr('Khôi phục', 'Restore')}
                            </>
                          ) : (
                            <>
                              <UserX className="w-3.5 h-3.5" /> {tr('Tạm khóa', 'Suspend')}
                            </>
                          )}
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Role Applications Queue */}
      <div className="bg-white border border-[#E2E8F0] rounded-xl p-4 space-y-3">
        <h3 className="text-sm font-bold text-[#0F172A]">
          {tr('Yêu cầu duyệt vai trò', 'Role approval requests')} ({roleApps.length})
        </h3>
        {roleApps.length === 0 ? (
          <p className="text-xs text-[#64748B]">
            {tr('Không có yêu cầu chờ duyệt.', 'No role requests in queue.')}
          </p>
        ) : (
          <div className="divide-y divide-[#E2E8F0] text-xs">
            {roleApps.map((app) => (
              <div key={app.id} className="py-3 flex flex-wrap items-center justify-between gap-3">
                <div className="space-y-0.5 max-w-xl">
                  <p className="font-semibold text-[#0F172A]">
                    {app.requestedRole} · {getApplicationStatusLabel(app.status, lang)}
                  </p>
                  <p className="text-[#475569]">{app.summary}</p>
                </div>
                {app.status === 'PENDING' && (
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => void handleReviewRole(app.id, 'APPROVED')}
                      className="px-3 py-1.5 rounded-lg bg-[#123D35] text-white font-semibold cursor-pointer"
                    >
                      {tr('Duyệt', 'Approve')}
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleReviewRole(app.id, 'REJECTED')}
                      className="px-3 py-1.5 rounded-lg border border-rose-200 text-rose-700 font-semibold cursor-pointer"
                    >
                      {tr('Từ chối', 'Reject')}
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleReviewRole(app.id, 'SUSPENDED')}
                      className="px-3 py-1.5 rounded-lg border border-[#E2E8F0] text-[#475569] font-semibold cursor-pointer"
                    >
                      {tr('Thu hồi / Khóa', 'Suspend')}
                    </button>
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Organization Requests & Security Audit */}
      <div className="grid md:grid-cols-2 gap-4">
        <div className="bg-white border border-[#E2E8F0] rounded-xl p-4 space-y-2.5 text-xs">
          <h3 className="text-sm font-bold text-[#0F172A]">
            {tr('Yêu cầu mở tổ chức', 'Organization requests')} ({orgReqs.length})
          </h3>
          {orgReqs.length === 0 ? (
            <p className="text-[#64748B]">{tr('Chưa có hồ sơ tổ chức mới.', 'No pending organization requests.')}</p>
          ) : (
            orgReqs.map((o) => (
              <div key={o.id} className="border-t border-[#E2E8F0] pt-2.5 flex flex-wrap items-center justify-between gap-2">
                <div>
                  <p className="font-semibold text-[#0F172A]">{o.organizationName}</p>
                  <p className="text-[#64748B]">{o.organizationType} · {getApplicationStatusLabel(o.status, lang)}</p>
                </div>
                {o.status === 'PENDING' && (
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => void handleReviewOrg(o.id, 'APPROVED')}
                      className="px-2.5 py-1 rounded-lg bg-[#123D35] text-white font-semibold cursor-pointer"
                    >
                      {tr('Duyệt', 'Approve')}
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleReviewOrg(o.id, 'REJECTED')}
                      className="px-2.5 py-1 rounded-lg border border-rose-200 text-rose-700 font-semibold cursor-pointer"
                    >
                      {tr('Từ chối', 'Reject')}
                    </button>
                  </div>
                )}
              </div>
            ))
          )}
        </div>

        <div className="bg-white border border-[#E2E8F0] rounded-xl p-4 space-y-2.5 text-xs">
          <h3 className="text-sm font-bold text-[#0F172A]">
            {tr('Nhật ký bảo mật gần đây', 'Recent security audit logs')} ({audits.length})
          </h3>
          {audits.length === 0 ? (
            <p className="text-[#64748B]">{tr('Chưa có nhật ký bảo mật.', 'No audit entries yet.')}</p>
          ) : (
            audits.slice(0, 8).map((l) => (
              <div key={l.id} className="border-t border-[#E2E8F0] pt-2 flex justify-between gap-2">
                <div className="min-w-0">
                  <p className="font-semibold text-[#0F172A] truncate">{l.action}</p>
                  <p className="text-[#64748B] truncate">{l.summary}</p>
                </div>
                <span className="text-[#64748B] shrink-0 tabular-nums">
                  {new Date(l.createdAt).toLocaleDateString(lang === 'en' ? 'en-US' : 'vi-VN')}
                </span>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
