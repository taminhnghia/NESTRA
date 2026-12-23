/**
 * Canonical NESTRA 20-Account-Role Master (V3.2)
 *
 * Reconciles:
 *  - src/services/authService.ts (RoleKey & ROLE_PERMISSIONS)
 *  - src/services/permissionMatrixService.ts (entity-level deny-by-default rules)
 *  - src/services/supabaseService.ts (SELF_REGISTRATION_ROLES)
 *  - supabase/migrations/001_core_identity.sql + 016_account_master_roles.sql
 *  - src/data/seed/nestraSeed.ts & v13Seed.ts (DEMO fixtures)
 *
 * Privilege safety:
 *  - Default signup role is ALWAYS 'seeker' (role_approved = false).
 *  - Privileged roles (org_admin, moderator, admin, super_admin) and internal/invite-only
 *    roles can NEVER be self-assigned via registration or client metadata.
 */

export type AccountRoleCategory =
  | 'PUBLIC_CONSUMER'
  | 'SUPPLY_OWNER'
  | 'BROKERAGE'
  | 'OPERATIONS'
  | 'LIVING_ECOSYSTEM'
  | 'GOVERNANCE';

export type RegistrationEligibility =
  | 'SELF_SERVICE_OPEN'
  | 'SELF_SERVICE_APPROVAL_REQUIRED'
  | 'INVITE_ONLY_ORG'
  | 'INTERNAL_ADMIN_ONLY';

export interface AccountMasterEntry {
  code: string;
  nameVi: string;
  nameEn: string;
  category: AccountRoleCategory;
  isPrivileged: boolean;
  registrationEligibility: RegistrationEligibility;
  verificationRequirements: string;
  approvalWorkflow: string;
  defaultDashboard: string;
  allowedModules: string[];
  crudPermissions: string;
  dataOwnership: string;
  orgWorkspaceScope: string;
  financialPermissions: string;
  lifecycle: string;
  inSql001: boolean;
  demoUserId?: string;
}

export const ACCOUNT_MASTER_ROLES: readonly AccountMasterEntry[] = [
  {
    code: 'seeker',
    nameVi: 'Người tìm nhà',
    nameEn: 'Rental Seeker',
    category: 'PUBLIC_CONSUMER',
    isPrivileged: false,
    registrationEligibility: 'SELF_SERVICE_OPEN',
    verificationRequirements: 'Xác thực email (hoặc Google OAuth)',
    approvalWorkflow: 'Tự động kích hoạt vai trò mặc định seeker',
    defaultDashboard: '/hanh-trinh-thue',
    allowedModules: ['Discovery', 'Smart Map', 'Saved', 'Compare', 'Rental Journey', 'Tour Planner', 'Offers', 'Rental Requests', 'Roommates', 'Living Services', 'Rental Passport'],
    crudPermissions: 'CRUD dữ liệu cá nhân (saved, compare, drafts, requests, passport); Read tin PUBLISHED',
    dataOwnership: 'Sở hữu cá nhân theo user_id',
    orgWorkspaceScope: 'Workspace cá nhân RENTER',
    financialPermissions: 'Chỉ xem ước tính chi phí; không thu/chi hộ hoặc duyệt hoa hồng',
    lifecycle: 'Tự đăng ký → Hoạt động → Tự yêu cầu tạm khóa / Admin khóa → Khôi phục qua email hoặc CSKH',
    inSql001: true,
    demoUserId: 'usr-seeker-1',
  },
  {
    code: 'tenant',
    nameVi: 'Khách thuê',
    nameEn: 'Tenant',
    category: 'PUBLIC_CONSUMER',
    isPrivileged: false,
    registrationEligibility: 'SELF_SERVICE_APPROVAL_REQUIRED',
    verificationRequirements: 'Xác thực email + mã mời hợp đồng hoặc xác nhận chủ nhà',
    approvalWorkflow: 'Bắt đầu bằng seeker; kích hoạt tenant sau khi gắn hợp đồng hợp lệ',
    defaultDashboard: '/tenant',
    allowedModules: ['Tenant Portal', 'Contracts (Read)', 'Invoices (Read)', 'Maintenance Tickets', 'Move-In Checklist', 'Living Services', 'Rental Passport', 'Messages'],
    crudPermissions: 'Read hợp đồng/hóa đơn của mình; Create/Update yêu cầu bảo trì; CRUD hồ sơ cá nhân',
    dataOwnership: 'Sở hữu hồ sơ cá nhân; Read-only hợp đồng/hóa đơn gắn với phòng thuê',
    orgWorkspaceScope: 'Workspace RENTER + liên kết phòng/tổ chức cho thuê',
    financialPermissions: 'Xem hóa đơn & lịch sử thanh toán cá nhân; không tự đánh dấu đã thanh toán',
    lifecycle: 'Gắn hợp đồng → Đang thuê → Kết thúc/bàn giao (vẫn giữ lịch sử cá nhân) → Tạm khóa/Khôi phục',
    inSql001: true,
    demoUserId: 'usr-tenant-1',
  },
  {
    code: 'roommate',
    nameVi: 'Bạn ở ghép',
    nameEn: 'Roommate',
    category: 'PUBLIC_CONSUMER',
    isPrivileged: false,
    registrationEligibility: 'INVITE_ONLY_ORG',
    verificationRequirements: 'Xác thực email + chấp nhận kết nối ở ghép / mời vào nhóm thuê',
    approvalWorkflow: 'Được mời bởi khách thuê chính hoặc nhóm thuê (không tự nâng quyền nội bộ)',
    defaultDashboard: '/o-ghep',
    allowedModules: ['Roommates', 'Group Rental', 'Bill Split', 'Tenant Portal (Limited)', 'Maintenance (Create)', 'Messages'],
    crudPermissions: 'CRUD hồ sơ ở ghép & nhóm được tham gia; Create ticket bảo trì',
    dataOwnership: 'Hồ sơ cá nhân & chia sẻ chi phí trong nhóm; không xem thông tin nhạy cảm chưa đồng ý',
    orgWorkspaceScope: 'Phạm vi nhóm thuê / phòng được mời',
    financialPermissions: 'Tính toán chia hóa đơn nội bộ nhóm; không ghi nhận thanh toán hệ thống',
    lifecycle: 'Được mời → Đang ở ghép → Rời nhóm/Thu hồi liên kết → Tạm khóa/Khôi phục',
    inSql001: false,
  },
  {
    code: 'property_owner',
    nameVi: 'Chủ sở hữu',
    nameEn: 'Property Owner',
    category: 'SUPPLY_OWNER',
    isPrivileged: false,
    registrationEligibility: 'SELF_SERVICE_APPROVAL_REQUIRED',
    verificationRequirements: 'Xác thực email + KYC/giấy tờ quyền sở hữu lưu ở private-documents',
    approvalWorkflow: 'Đăng ký requested_role=property_owner → Admin xét duyệt role_approved=true',
    defaultDashboard: '/owner/dashboard',
    allowedModules: ['Owner Portal', 'Owned Properties', 'Agreements/Master Lease', 'Settlements', 'Owner Documents', 'Reports (Read)'],
    crudPermissions: 'Read tài sản & đối soát của mình; Create/Approve đề xuất ủy quyền; không xem P&L nội bộ Operator',
    dataOwnership: 'Sở hữu tài sản (owner_user_id); cô lập tuyệt đối khỏi tài sản chủ khác',
    orgWorkspaceScope: 'Workspace OWNER theo từng tổ chức hợp tác',
    financialPermissions: 'Xem đối soát, doanh thu sở hữu & khoản chi trả; không tự sửa giao dịch đã chốt',
    lifecycle: 'Chờ duyệt → Đã xác minh → Quản lý ủy quyền → Tạm khóa/Tranh chấp → Khôi phục bởi Admin',
    inSql001: true,
    demoUserId: 'usr-owner-1',
  },
  {
    code: 'landlord',
    nameVi: 'Chủ nhà trực tiếp',
    nameEn: 'Direct Landlord',
    category: 'SUPPLY_OWNER',
    isPrivileged: false,
    registrationEligibility: 'SELF_SERVICE_APPROVAL_REQUIRED',
    verificationRequirements: 'Xác thực email + SĐT + xác minh địa chỉ/quyền khai thác',
    approvalWorkflow: 'Đăng ký requested_role=landlord → Admin xét duyệt role_approved=true',
    defaultDashboard: '/host',
    allowedModules: ['Host Portal', 'Owner Portal', 'Buildings & Rooms', 'Bookings', 'Contracts', 'Meters & Invoices', 'Maintenance', 'Broker Leads', 'Finance Reports'],
    crudPermissions: 'CRUD tòa nhà/phòng/tin đăng/lịch xem/hợp đồng thuộc tổ chức của mình',
    dataOwnership: 'Sở hữu toàn bộ dữ liệu vận hành theo organization_id của chủ nhà',
    orgWorkspaceScope: 'Workspace HOST & OWNER trong tổ chức trực tiếp',
    financialPermissions: 'Tạo hóa đơn, ghi nhận thu/chi thủ công, duyệt hoa hồng (cấm tự duyệt chính mình)',
    lifecycle: 'Chờ duyệt → Hoạt động → Mở rộng tòa nhà → Tạm khóa vi phạm → Kháng nghị & Khôi phục',
    inSql001: true,
    demoUserId: 'usr-landlord-1',
  },
  {
    code: 'rental_operator',
    nameVi: 'Đơn vị khai thác',
    nameEn: 'Rental Operator',
    category: 'SUPPLY_OWNER',
    isPrivileged: false,
    registrationEligibility: 'SELF_SERVICE_APPROVAL_REQUIRED',
    verificationRequirements: 'Xác thực email + pháp nhân/hồ sơ vận hành + ủy quyền chủ sở hữu',
    approvalWorkflow: 'Đăng ký requested_role=rental_operator → Admin duyệt hồ sơ doanh nghiệp',
    defaultDashboard: '/host',
    allowedModules: ['Host Portal', 'Operator ERP Workbench', 'Master Lease', 'Sublease', 'Multi-Owner Settlements', 'Brokers & CRM', 'Payables', 'Finance P&L', 'Reports'],
    crudPermissions: 'CRUD vận hành đa tòa nhà/tòa nhà được ủy quyền; tách biệt theo organization_id',
    dataOwnership: 'Dữ liệu khai thác của Operator; không xâm phạm tài sản ngoài hợp đồng ủy quyền',
    orgWorkspaceScope: 'Workspace OPERATOR / HOST theo organization_id',
    financialPermissions: 'Quản lý P&L, công nợ, Master Lease, duyệt hoa hồng & đối soát chủ nhà',
    lifecycle: 'Thẩm định → Kích hoạt → Gia hạn/thu hồi ủy quyền → Tạm khóa/Khôi phục',
    inSql001: true,
    demoUserId: 'usr-operator-1',
  },
  {
    code: 'property_manager',
    nameVi: 'Quản lý nhiều tòa nhà',
    nameEn: 'Property Manager',
    category: 'OPERATIONS',
    isPrivileged: false,
    registrationEligibility: 'INVITE_ONLY_ORG',
    verificationRequirements: 'Lời mời từ tổ chức Landlord/Operator + xác thực email',
    approvalWorkflow: 'Chủ tổ chức/org_admin gán vai trò theo danh sách tòa nhà',
    defaultDashboard: '/host',
    allowedModules: ['Host Portal', 'Multi-Building Inventory', 'Bookings', 'Contracts', 'Meters', 'Maintenance', 'CRM', 'Finance Reports (Read)'],
    crudPermissions: 'Read/Update/Approve lịch xem, hợp đồng, bảo trì trong phạm vi được giao; không xóa tổ chức',
    dataOwnership: 'Thuộc organization_id chủ quản; không sở hữu dữ liệu cá nhân của khách',
    orgWorkspaceScope: 'Workspace HOST giới hạn theo tổ chức/cụm tòa nhà',
    financialPermissions: 'Xem báo cáo & hoa hồng; không tự duyệt chi trả hoặc hoàn tiền',
    lifecycle: 'Mời → Kích hoạt → Điều chuyển tòa nhà → Thu hồi quyền/Khôi phục bởi org_admin',
    inSql001: false,
    demoUserId: 'usr-pm-1',
  },
  {
    code: 'building_manager',
    nameVi: 'Quản lý một tòa nhà',
    nameEn: 'Building Manager',
    category: 'OPERATIONS',
    isPrivileged: false,
    registrationEligibility: 'INVITE_ONLY_ORG',
    verificationRequirements: 'Lời mời từ Landlord/Operator + xác thực email',
    approvalWorkflow: 'org_admin gán building_id cụ thể',
    defaultDashboard: '/host',
    allowedModules: ['Host Portal (Scoped Building)', 'Rooms', 'Bookings', 'Meters', 'Maintenance', 'CRM'],
    crudPermissions: 'CRUD vận hành trong 1 tòa nhà; bị chặn khỏi tòa nhà/tổ chức khác',
    dataOwnership: 'Thuộc organization_id & building_id chủ quản',
    orgWorkspaceScope: 'Workspace HOST giới hạn 1 tòa nhà',
    financialPermissions: 'Chỉ ghi chỉ số điện nước; không truy cập P&L tổng hoặc duyệt chi',
    lifecycle: 'Mời → Vận hành tòa nhà → Bàn giao/Khóa quyền bởi org_admin',
    inSql001: false,
    demoUserId: 'usr-bm-1',
  },
  {
    code: 'broker',
    nameVi: 'Môi giới cá nhân',
    nameEn: 'Broker',
    category: 'BROKERAGE',
    isPrivileged: false,
    registrationEligibility: 'SELF_SERVICE_APPROVAL_REQUIRED',
    verificationRequirements: 'Xác thực email + SĐT + hồ sơ hành nghề môi giới',
    approvalWorkflow: 'Đăng ký requested_role=broker → Admin duyệt (hoặc liên kết Agency)',
    defaultDashboard: '/broker',
    allowedModules: ['Broker Portal', 'Authorized Room Inventory', 'Broker Leads', 'Referrals', 'Commission Statements (Read)'],
    crudPermissions: 'CRUD lead của mình; Read phòng được phân quyền; không sửa tin/hợp đồng/tự duyệt hoa hồng',
    dataOwnership: 'Lead & attribution theo broker_user_id',
    orgWorkspaceScope: 'Workspace BROKER theo agency/tổ chức phân phối',
    financialPermissions: 'Read/Export sao kê hoa hồng cá nhân; nghiêm cấm tự duyệt hoặc tự chi hoa hồng',
    lifecycle: 'Chờ duyệt → Hoạt động → Gán/Rời sàn → Tạm khóa gian lận lead → Khôi phục',
    inSql001: true,
    demoUserId: 'usr-broker-1',
  },
  {
    code: 'agency_owner',
    nameVi: 'Chủ công ty môi giới',
    nameEn: 'Broker Agency Owner',
    category: 'BROKERAGE',
    isPrivileged: false,
    registrationEligibility: 'SELF_SERVICE_APPROVAL_REQUIRED',
    verificationRequirements: 'Xác thực email + thông tin doanh nghiệp môi giới',
    approvalWorkflow: 'Đăng ký requested_role=agency_owner → Admin xét duyệt pháp nhân',
    defaultDashboard: '/broker',
    allowedModules: ['Broker Portal', 'Agency Profile', 'Broker Team Management', 'Leads & Attribution', 'Commission Reconciliation', 'Finance Reports (Agency)'],
    crudPermissions: 'CRUD đội nhóm & lead trong agency; Read/Export đối soát hoa hồng sàn',
    dataOwnership: 'Sở hữu dữ liệu agency_id; cô lập tuyệt đối khỏi agency khác',
    orgWorkspaceScope: 'Workspace BROKER của tổ chức môi giới',
    financialPermissions: 'Xem & đối soát hoa hồng đội nhóm; không tự duyệt hoa hồng từ chủ nhà',
    lifecycle: 'Thẩm định → Hoạt động → Quản lý đội ngũ → Tạm khóa/Khôi phục bởi Admin',
    inSql001: true,
    demoUserId: 'usr-agency-1',
  },
  {
    code: 'receptionist',
    nameVi: 'Lễ tân',
    nameEn: 'Receptionist',
    category: 'OPERATIONS',
    isPrivileged: false,
    registrationEligibility: 'INVITE_ONLY_ORG',
    verificationRequirements: 'Lời mời nội bộ + xác thực email',
    approvalWorkflow: 'org_admin / property_manager kích hoạt',
    defaultDashboard: '/host',
    allowedModules: ['Bookings', 'Viewing Schedule', 'Host Inbox (Scoped)'],
    crudPermissions: 'Read/Update lịch xem & check-in; không sửa giá, hợp đồng hoặc tài chính',
    dataOwnership: 'Dữ liệu tác nghiệp thuộc tổ chức',
    orgWorkspaceScope: 'Workspace HOST giới hạn lịch hẹn',
    financialPermissions: 'Không có quyền tài chính',
    lifecycle: 'Mời → Làm việc → Thu hồi quyền ngay khi nghỉ việc',
    inSql001: false,
  },
  {
    code: 'security_staff',
    nameVi: 'Bảo vệ',
    nameEn: 'Security Staff',
    category: 'OPERATIONS',
    isPrivileged: false,
    registrationEligibility: 'INVITE_ONLY_ORG',
    verificationRequirements: 'Lời mời nội bộ + xác thực email',
    approvalWorkflow: 'org_admin / building_manager kích hoạt',
    defaultDashboard: '/host',
    allowedModules: ['Viewing Entry Log (Read)', 'Host Schedule (Read)'],
    crudPermissions: 'Read lịch ra vào tòa nhà; tuyệt đối không truy cập sinh trắc học/khóa thông minh/camera riêng tư',
    dataOwnership: 'Không sở hữu dữ liệu cư dân',
    orgWorkspaceScope: 'Workspace HOST giới hạn 1 tòa nhà',
    financialPermissions: 'Không có quyền tài chính; tuyệt đối cấm tự động khóa cửa khi nợ phí',
    lifecycle: 'Mời → Trực ca → Thu hồi quyền ngay khi nghỉ việc',
    inSql001: false,
  },
  {
    code: 'accountant',
    nameVi: 'Kế toán',
    nameEn: 'Accountant',
    category: 'OPERATIONS',
    isPrivileged: false,
    registrationEligibility: 'INVITE_ONLY_ORG',
    verificationRequirements: 'Lời mời từ tổ chức + xác thực email + phân quyền kép',
    approvalWorkflow: 'org_admin / landlord kích hoạt',
    defaultDashboard: '/host',
    allowedModules: ['Invoices', 'Payments Record', 'Payables', 'Commissions (Read/Pay)', 'Finance Reports'],
    crudPermissions: 'CRUD hóa đơn/công nợ/đối soát trong tổ chức; không đọc tin nhắn riêng hay Rental Passport',
    dataOwnership: 'Sổ sách kế toán thuộc organization_id',
    orgWorkspaceScope: 'Workspace HOST / OPERATOR phân hệ tài chính',
    financialPermissions: 'Ghi nhận thanh toán, hoàn tiền theo quyền, lập bảng lương/hoa hồng (không tự duyệt chính mình)',
    lifecycle: 'Mời → Hoạt động → Kiểm toán định kỳ → Thu hồi quyền/Khôi phục',
    inSql001: false,
    demoUserId: 'usr-acct-1',
  },
  {
    code: 'maintenance_staff',
    nameVi: 'Nhân viên bảo trì',
    nameEn: 'Maintenance Staff',
    category: 'OPERATIONS',
    isPrivileged: false,
    registrationEligibility: 'INVITE_ONLY_ORG',
    verificationRequirements: 'Lời mời nội bộ + xác thực email',
    approvalWorkflow: 'org_admin / building_manager kích hoạt',
    defaultDashboard: '/host',
    allowedModules: ['Maintenance Tickets', 'Room Checklists (Scoped)'],
    crudPermissions: 'Read/Update ticket được giao; không truy cập hợp đồng/tài chính/hồ sơ thuê',
    dataOwnership: 'Thuộc organization_id chủ quản',
    orgWorkspaceScope: 'Workspace HOST phân hệ kỹ thuật',
    financialPermissions: 'Không có quyền tài chính',
    lifecycle: 'Mời → Xử lý ticket → Thu hồi quyền khi nghỉ việc',
    inSql001: false,
    demoUserId: 'usr-maint-1',
  },
  {
    code: 'housekeeping',
    nameVi: 'Vệ sinh / Buồng phòng',
    nameEn: 'Housekeeping',
    category: 'OPERATIONS',
    isPrivileged: false,
    registrationEligibility: 'INVITE_ONLY_ORG',
    verificationRequirements: 'Lời mời nội bộ + xác thực email',
    approvalWorkflow: 'org_admin / building_manager kích hoạt',
    defaultDashboard: '/host',
    allowedModules: ['Room Turnover Tasks', 'Maintenance Tickets (Cleaning)'],
    crudPermissions: 'Read/Update trạng thái dọn phòng được giao; không xem giá/hợp đồng/tài chính',
    dataOwnership: 'Thuộc organization_id chủ quản',
    orgWorkspaceScope: 'Workspace HOST phân hệ buồng phòng',
    financialPermissions: 'Không có quyền tài chính',
    lifecycle: 'Mời → Thực hiện ca → Thu hồi quyền khi nghỉ việc',
    inSql001: false,
  },
  {
    code: 'service_provider',
    nameVi: 'Đối tác dịch vụ đời sống',
    nameEn: 'Living Service Provider',
    category: 'LIVING_ECOSYSTEM',
    isPrivileged: false,
    registrationEligibility: 'SELF_SERVICE_APPROVAL_REQUIRED',
    verificationRequirements: 'Xác thực email + thông tin đơn vị cung cấp dịch vụ & bảng giá',
    approvalWorkflow: 'Đăng ký requested_role=service_provider → Admin duyệt hồ sơ đối tác',
    defaultDashboard: '/dich-vu',
    allowedModules: ['Living Services Marketplace', 'Service Catalog', 'Service Requests', 'Quotations', 'Service Bookings'],
    crudPermissions: 'CRUD dịch vụ/báo giá của mình; không truy cập Rental Passport, leads môi giới hay hoa hồng thuê nhà',
    dataOwnership: 'Sở hữu hồ sơ nhà cung cấp & báo giá theo organization_id',
    orgWorkspaceScope: 'Workspace SERVICE_PROVIDER riêng biệt',
    financialPermissions: 'Gửi báo giá & theo dõi đặt dịch vụ; thanh toán thật đang khóa (DISABLED)',
    lifecycle: 'Chờ duyệt → Hoạt động → Tạm ngưng khi bị khiếu nại → Khôi phục bởi Admin',
    inSql001: true,
  },
  {
    code: 'org_admin',
    nameVi: 'Quản trị tổ chức',
    nameEn: 'Organization Admin',
    category: 'GOVERNANCE',
    isPrivileged: true,
    registrationEligibility: 'INTERNAL_ADMIN_ONLY',
    verificationRequirements: 'Xác minh danh tính + quyết định bổ nhiệm của chủ tổ chức/Admin nền tảng',
    approvalWorkflow: 'Chỉ admin/super_admin hoặc owner hợp pháp cấp qua server/DB (cấm tự đăng ký)',
    defaultDashboard: '/host',
    allowedModules: ['Host Portal', 'Owner Portal', 'Organization Members', 'Workspace Management', 'Finance Reports', 'Audit Logs (Org)'],
    crudPermissions: 'Quản trị đầy đủ trong organization_id của mình; tuyệt đối không vượt sang tổ chức khác',
    dataOwnership: 'Quản trị thay mặt tổ chức',
    orgWorkspaceScope: 'Tất cả workspace trong 1 organization_id',
    financialPermissions: 'Duyệt công nợ/hoa hồng trong tổ chức (bị chặn tự duyệt chính mình)',
    lifecycle: 'Bổ nhiệm → Hoạt động → Bàn giao/Thu hồi quyền → Lưu vết audit bắt buộc',
    inSql001: true,
  },
  {
    code: 'moderator',
    nameVi: 'Kiểm duyệt viên',
    nameEn: 'Platform Moderator',
    category: 'GOVERNANCE',
    isPrivileged: true,
    registrationEligibility: 'INTERNAL_ADMIN_ONLY',
    verificationRequirements: 'Tài khoản nội bộ NESTRA + xác minh 2 lớp + NDA',
    approvalWorkflow: 'Chỉ super_admin cấp trực tiếp phía server/DB (cấm tự đăng ký)',
    defaultDashboard: '/admin',
    allowedModules: ['Moderation Queue', 'Listing Verification', 'Reports & Disputes', 'User Flags (Read)'],
    crudPermissions: 'Read/Revoke tin đăng & báo cáo vi phạm; KHÔNG đọc tin nhắn riêng, bản nháp hay Rental Passport',
    dataOwnership: 'Không sở hữu dữ liệu người dùng; mọi hành động ghi audit log',
    orgWorkspaceScope: 'Workspace ADMIN (chỉ phân hệ kiểm duyệt)',
    financialPermissions: 'Không có quyền thanh toán, hoàn tiền hoặc duyệt hoa hồng nền tảng',
    lifecycle: 'Cấp nội bộ → Hoạt động → Rà soát định kỳ → Thu hồi tức thời',
    inSql001: true,
  },
  {
    code: 'admin',
    nameVi: 'Admin nền tảng',
    nameEn: 'Platform Admin',
    category: 'GOVERNANCE',
    isPrivileged: true,
    registrationEligibility: 'INTERNAL_ADMIN_ONLY',
    verificationRequirements: 'Tài khoản nội bộ NESTRA + role_approved=true + 2FA',
    approvalWorkflow: 'Chỉ super_admin cấp qua Supabase SQL/server (tuyệt đối cấm tự đăng ký)',
    defaultDashboard: '/admin',
    allowedModules: ['Admin Portal', 'Readiness Center', 'Role Approvals', 'Moderation', 'Verification', 'Platform Reports', 'Audit Logs'],
    crudPermissions: 'Duyệt vai trò không đặc quyền, kiểm duyệt & quản trị nền tảng; vẫn chịu quy tắc cấm tự duyệt giao dịch',
    dataOwnership: 'Quản trị vận hành toàn nền tảng (không vượt cấm sinh trắc học/tự khóa cửa)',
    orgWorkspaceScope: 'Workspace ADMIN toàn nền tảng',
    financialPermissions: 'Xem/duyệt đối soát nền tảng (không tự duyệt chính mình; thanh toán live vẫn khóa)',
    lifecycle: 'Cấp nội bộ → Hoạt động → Audit liên tục → Thu hồi bởi super_admin',
    inSql001: true,
    demoUserId: 'usr-admin',
  },
  {
    code: 'super_admin',
    nameVi: 'Siêu quản trị',
    nameEn: 'Super Admin',
    category: 'GOVERNANCE',
    isPrivileged: true,
    registrationEligibility: 'INTERNAL_ADMIN_ONLY',
    verificationRequirements: 'Chủ sở hữu hệ thống NESTRA + 2FA phần cứng/bảo mật cao',
    approvalWorkflow: 'Khởi tạo trực tiếp bằng Supabase SQL/Server role (không có luồng đăng ký UI)',
    defaultDashboard: '/admin',
    allowedModules: ['Full Admin Portal', 'Brand & Policy Governance', 'System Readiness', 'Role & Admin Management', 'Security Audits'],
    crudPermissions: 'Quyền quản trị cao nhất; bị ràng buộc bởi quy tắc cấm tự duyệt hoa hồng, cấm lộ bí mật & cấm tự khóa cửa khi nợ',
    dataOwnership: 'Chịu trách nhiệm tuân thủ dữ liệu toàn hệ thống',
    orgWorkspaceScope: 'Toàn nền tảng (mọi tổ chức khi cần hỗ trợ/kiểm toán)',
    financialPermissions: 'Phê duyệt chính sách thương mại/thanh toán (phải có bằng chứng 6 bước trước khi bật LIVE)',
    lifecycle: 'Khởi tạo bảo mật → Kiểm toán định kỳ → Bàn giao/Thu hồi khẩn cấp',
    inSql001: true,
    demoUserId: 'usr-super',
  },
] as const;

export const ANONYMOUS_OR_DEFERRED_ROLE_KEYS = [
  'guest',
  'store_manager',
  'store_staff',
  'delivery_staff',
  'supplier',
  'iot_admin',
] as const;

export const ACCOUNT_MASTER_BY_CODE: Readonly<Record<string, AccountMasterEntry>> = Object.fromEntries(
  ACCOUNT_MASTER_ROLES.map((entry) => [entry.code, entry])
);

export const SELF_ASSIGNABLE_ROLES: readonly string[] = ACCOUNT_MASTER_ROLES.filter(
  (r) =>
    r.registrationEligibility === 'SELF_SERVICE_OPEN' ||
    r.registrationEligibility === 'SELF_SERVICE_APPROVAL_REQUIRED'
).map((r) => r.code);

export const PRIVILEGED_ACCOUNT_ROLES: readonly string[] = ACCOUNT_MASTER_ROLES.filter(
  (r) => r.isPrivileged
).map((r) => r.code);

export function canSelfRegisterRole(roleCode: string): boolean {
  const entry = ACCOUNT_MASTER_BY_CODE[roleCode.trim().toLowerCase()];
  if (!entry || entry.isPrivileged) return false;
  return (
    entry.registrationEligibility === 'SELF_SERVICE_OPEN' ||
    entry.registrationEligibility === 'SELF_SERVICE_APPROVAL_REQUIRED'
  );
}
