import type {
  BrokerAgency,
  BrokerProfile,
  BrokerPropertyAssignment,
  BrokerTeam,
  CommissionPolicy,
  CommissionSnapshot,
  DemoUser,
  Lead,
  LeadDispute,
  LeadProtection,
  ManagementAgreement,
  MasterLease,
  OperatorDepositLedgerEntry,
  OwnerSettlement,
  OwnershipRecord,
  Payable,
  PayableCategoryCode,
  PropertyOwner,
  RecurringExpense,
  RenovationProject,
  RentalDeal,
  RevenueShareAgreement,
  SubleaseAuthorization,
  UnifiedDatabaseState,
} from '../../types/domain';
import { DEFAULT_SERVICE_CHARGE_CATALOG, V13_SCHEMA_VERSION } from '../../repositories/migrationV13';
import { generateMasterLeaseSchedule } from '../../services/masterLeaseService';
import { calculateCommissionForPolicy, calculateCommissionSplit } from '../../services/commissionService';

function addDays(baseIso: string, days: number): string {
  return new Date(new Date(baseIso).getTime() + days * 86_400_000).toISOString().slice(0, 10);
}

/**
 * Deterministic V1.3 ERP Demo Seed Hydrator.
 * - Preserves all existing V1.1/V1.2 users, buildings, rooms, listings, contracts, invoices, payments.
 * - Adds 8 owners, 10 master leases, 2 mgmt agreements, 2 rev-share agreements,
 *   3 agencies, 5 teams, 20 brokers, 100 leads, 25 deals, 10 commission policies,
 *   20 commissions, 50 payables, 20 recurring expenses, 5 renovation projects.
 * - Uses ONLY masked/demo identifiers (never real bank accounts or IDs).
 */
export function hydrateV13DemoData(
  base: UnifiedDatabaseState,
  nowIso: string = new Date().toISOString()
): UnifiedDatabaseState {
  // Never duplicate if already hydrated with V1.3 seed
  if ((base.propertyOwners?.length || 0) >= 8 && (base.brokerProfiles?.length || 0) >= 20) {
    return base;
  }

  const today = nowIso.slice(0, 10);
  const currentPeriod = today.slice(0, 7);
  const primaryOrg = base.organizations[0]?.id || 'org-nestra-saigon';
  const orgIds = base.organizations.map((o) => o.id);
  const bldIds = base.buildings.map((b) => b.id);

  // Additional Demo Users covering 15 roles (preserving all original V1.2 user IDs)
  const existingUserIds = new Set(base.users.map((u) => u.id));
  const extraUsers: DemoUser[] = [
    {
      id: 'usr-owner-1',
      fullName: 'Nguyễn An Demo',
      email: 'an.owner@nestra.demo',
      phone: '0909 100 001',
      role: 'property_owner',
      ownerId: 'own-seed-1',
      organizationIds: [primaryOrg],
      avatarInitials: 'NA',
      description: 'Chủ sở hữu trực tiếp nhiều tài sản (Owner Portal — không xem lợi nhuận nội bộ Operator).',
    },
    {
      id: 'usr-owner-2',
      fullName: 'Trần Bảo Ngọc Demo',
      email: 'ngoc.owner@nestra.demo',
      phone: '0909 100 002',
      role: 'property_owner',
      ownerId: 'own-seed-2',
      organizationIds: [primaryOrg],
      avatarInitials: 'BN',
      description: 'Chủ sở hữu ký hợp đồng Quản lý & Chia sẻ doanh thu.',
    },
    {
      id: 'usr-operator-1',
      fullName: 'Minh Home Demo (Operator)',
      email: 'operator@nestra.demo',
      phone: '0909 200 001',
      role: 'rental_operator',
      organizationIds: orgIds,
      avatarInitials: 'MH',
      description: 'Đơn vị khai thác cho thuê: đa chủ sở hữu, Master Lease, Sublease, P&L & dòng tiền.',
      roleAssignments: [
        { id: 'ra-op-1', userId: 'usr-operator-1', role: 'rental_operator', scopeType: 'PLATFORM', active: true, assignedAt: nowIso },
        { id: 'ra-op-2', userId: 'usr-operator-1', role: 'property_owner', scopeType: 'ORGANIZATION', organizationId: primaryOrg, active: true, assignedAt: nowIso },
      ],
    },
    {
      id: 'usr-broker-1',
      fullName: 'Lê Minh Tuấn (Broker)',
      email: 'tuan.broker@nestra.demo',
      phone: '0909 300 001',
      role: 'broker',
      brokerId: 'brk-seed-1',
      agencyId: 'agn-seed-1',
      organizationIds: [primaryOrg],
      avatarInitials: 'MT',
      description: 'Môi giới cá nhân BR00001 — quản lý kho phòng được phân quyền, Lead & Hoa hồng.',
    },
    {
      id: 'usr-broker-lead',
      fullName: 'Phạm Hoàng Nam (Trưởng nhóm)',
      email: 'nam.lead@nestra.demo',
      phone: '0909 300 002',
      role: 'broker',
      brokerId: 'brk-seed-2',
      agencyId: 'agn-seed-1',
      organizationIds: [primaryOrg],
      avatarInitials: 'HN',
      description: 'Trưởng nhóm môi giới (hưởng split 20% từ giao dịch nhóm).',
    },
    {
      id: 'usr-agency-1',
      fullName: 'Võ Thành Đạt (Chủ Agency)',
      email: 'dat.agency@nestra.demo',
      phone: '0909 300 003',
      role: 'agency_owner',
      agencyId: 'agn-seed-1',
      organizationIds: [primaryOrg],
      avatarInitials: 'TD',
      description: 'Chủ công ty môi giới quản lý đội nhóm & đối soát hoa hồng.',
    },
    {
      id: 'usr-pm-multi',
      fullName: 'Đặng Thu Hà (Quản lý chuỗi)',
      email: 'ha.pm@nestra.demo',
      phone: '0909 400 001',
      role: 'property_manager',
      organizationIds: orgIds,
      avatarInitials: 'TH',
      description: 'Quản lý nhiều tòa nhà trên nhiều chi nhánh.',
    },
    {
      id: 'usr-bm-1',
      fullName: 'Ngô Quốc Huy (QL tòa nhà)',
      email: 'huy.bm@nestra.demo',
      phone: '0909 400 002',
      role: 'building_manager',
      organizationIds: [primaryOrg],
      avatarInitials: 'QH',
      description: 'Quản lý vận hành 1 tòa nhà, lịch xem & chỉ số điện nước.',
    },
    {
      id: 'usr-roommate-1',
      fullName: 'Vũ Thị Khánh Linh (Ở ghép)',
      email: 'linh.roommate@nestra.demo',
      phone: '0909 500 001',
      role: 'roommate',
      organizationIds: [],
      avatarInitials: 'KL',
      description: 'Bạn ở ghép trong nhóm thuê — xem phòng ở ghép & chia hóa đơn nhóm.',
    },
    {
      id: 'usr-receptionist-1',
      fullName: 'Nguyễn Thảo Vy (Lễ tân)',
      email: 'vy.reception@nestra.demo',
      phone: '0909 500 002',
      role: 'receptionist',
      organizationIds: [primaryOrg],
      avatarInitials: 'TV',
      description: 'Lễ tân tòa nhà — hỗ trợ lịch xem phòng & đón khách thuộc tổ chức.',
    },
    {
      id: 'usr-security-1',
      fullName: 'Trần Văn Dũng (Bảo vệ)',
      email: 'dung.security@nestra.demo',
      phone: '0909 500 003',
      role: 'security_staff',
      organizationIds: [primaryOrg],
      avatarInitials: 'VD',
      description: 'Bảo vệ vận hành — quyền xem cơ bản khu vực tòa nhà được phân công.',
    },
    {
      id: 'usr-housekeeping-1',
      fullName: 'Lê Thị Hạnh (Vệ sinh)',
      email: 'hanh.housekeeping@nestra.demo',
      phone: '0909 500 004',
      role: 'housekeeping',
      organizationIds: [primaryOrg],
      avatarInitials: 'LH',
      description: 'Nhân viên vệ sinh / buồng phòng — xử lý yêu cầu dọn dẹp & bảo trì.',
    },
    {
      id: 'usr-service-1',
      fullName: 'Công ty Dịch vụ Sạch 24h Demo',
      email: 'service@nestra.demo',
      phone: '0909 500 005',
      role: 'service_provider',
      organizationIds: [],
      avatarInitials: 'SV',
      description: 'Đối tác dịch vụ đời sống (chuyển trọ, vệ sinh, lắp đặt) — không truy cập dữ liệu tài chính nền tảng.',
    },
    {
      id: 'usr-org-admin-1',
      fullName: 'Phạm Đức Anh (Org Admin)',
      email: 'orgadmin@nestra.demo',
      phone: '0909 500 006',
      role: 'org_admin',
      organizationIds: [primaryOrg],
      avatarInitials: 'DA',
      description: 'Quản trị viên tổ chức — phạm vi cô lập trong tổ chức được gán, không có quyền Super Admin.',
    },
    {
      id: 'usr-moderator-1',
      fullName: 'Hoàng Ngọc Trâm (Moderator)',
      email: 'moderator@nestra.demo',
      phone: '0909 500 007',
      role: 'moderator',
      organizationIds: [],
      avatarInitials: 'NT',
      description: 'Kiểm duyệt viên nền tảng — chỉ kiểm duyệt tin đăng & xác minh, không có quyền tài chính.',
    },
  ];
  const users = [...base.users, ...extraUsers.filter((u) => !existingUserIds.has(u.id))];

  // 8 Property Owners
  const ownerDefs: Array<{ name: string; type: 'INDIVIDUAL' | 'BUSINESS'; model: PropertyOwner['cooperationType']; userId?: string }> = [
    { name: 'Nguyễn An Demo', type: 'INDIVIDUAL', model: 'MASTER_LEASE', userId: 'usr-owner-1' },
    { name: 'Trần Bảo Ngọc Demo', type: 'INDIVIDUAL', model: 'REVENUE_SHARING', userId: 'usr-owner-2' },
    { name: 'Công ty TNHH Đầu tư Gia Phú Demo', type: 'BUSINESS', model: 'PROPERTY_MANAGEMENT' },
    { name: 'Phạm Văn Lâm Demo', type: 'INDIVIDUAL', model: 'MASTER_LEASE' },
    { name: 'Lê Thị Minh Châu Demo', type: 'INDIVIDUAL', model: 'DIRECT_RENTAL' },
    { name: 'Công ty CP Sài Gòn Living Demo', type: 'BUSINESS', model: 'REVENUE_SHARING' },
    { name: 'Huỳnh Đức Thịnh Demo', type: 'INDIVIDUAL', model: 'MASTER_LEASE' },
    { name: 'Đỗ Hoàng Yến Demo', type: 'INDIVIDUAL', model: 'PROPERTY_MANAGEMENT' },
  ];

  const propertyOwners: PropertyOwner[] = ownerDefs.map((d, idx) => ({
    id: `own-seed-${idx + 1}`,
    ownerCode: `OWN-${String(idx + 1).padStart(4, '0')}`,
    organizationId: orgIds[idx % orgIds.length] || primaryOrg,
    userId: d.userId,
    partyType: d.type,
    displayName: d.name,
    businessName: d.type === 'BUSINESS' ? d.name : undefined,
    taxCodeMasked: d.type === 'BUSINESS' ? `DEMO-031****${100 + idx}` : undefined,
    representativeName: d.type === 'BUSINESS' ? `Người đại diện Demo ${idx + 1}` : undefined,
    contactPhone: `0908 100 0${10 + idx}`,
    contactEmail: `owner${idx + 1}@nestra.demo`,
    address: `Địa chỉ mẫu số ${12 + idx * 5}, TP. Hồ Chí Minh`,
    bankRef: {
      bankName: idx % 2 === 0 ? 'VCB Demo' : 'MB Demo',
      maskedAccount: `DEMO-****-${2040 + idx}`,
      accountHolder: d.name,
    },
    cooperationType: d.model,
    status: 'ACTIVE',
    startedAt: addDays(nowIso, -(180 + idx * 30)),
    accountManagerUserId: 'usr-operator-1',
    createdAt: nowIso,
    updatedAt: nowIso,
  }));

  // Co-ownership records totaling 100% per building (building 0 has co-ownership 60% / 40%!)
  const ownershipRecords: OwnershipRecord[] = [];
  bldIds.forEach((bldId, idx) => {
    const bld = base.buildings[idx];
    if (idx === 0) {
      ownershipRecords.push(
        {
          id: `osr-seed-${bldId}-1`,
          organizationId: bld.organizationId,
          buildingId: bldId,
          ownerId: propertyOwners[0].id,
          sharePercentage: 60,
          effectiveFrom: addDays(nowIso, -300),
          status: 'ACTIVE',
          createdAt: nowIso,
          updatedAt: nowIso,
        },
        {
          id: `osr-seed-${bldId}-2`,
          organizationId: bld.organizationId,
          buildingId: bldId,
          ownerId: propertyOwners[1].id,
          sharePercentage: 40,
          effectiveFrom: addDays(nowIso, -300),
          status: 'ACTIVE',
          createdAt: nowIso,
          updatedAt: nowIso,
        }
      );
    } else {
      ownershipRecords.push({
        id: `osr-seed-${bldId}-1`,
        organizationId: bld.organizationId,
        buildingId: bldId,
        ownerId: propertyOwners[idx % propertyOwners.length].id,
        sharePercentage: 100,
        effectiveFrom: addDays(nowIso, -240),
        status: 'ACTIVE',
        createdAt: nowIso,
        updatedAt: nowIso,
      });
    }
  });

  // 10 Master Leases across non-overlapping scopes/windows
  const masterLeases: MasterLease[] = [];
  const subleaseAuthorizations: SubleaseAuthorization[] = [];
  const operatorDeposits: OperatorDepositLedgerEntry[] = [];
  const masterLeaseSchedules = [];

  for (let i = 0; i < 10; i++) {
    const bld = base.buildings[i % base.buildings.length];
    const owner = propertyOwners[i % propertyOwners.length];
    const isExpiring = i === 1;
    const isExpiredOld = i >= base.buildings.length; // past non-overlapping historical leases on same building
    const startDate = isExpiredOld
      ? addDays(nowIso, -1100 - i * 20)
      : isExpiring
        ? addDays(nowIso, -330)
        : addDays(nowIso, -180);
    const endDate = isExpiredOld
      ? addDays(nowIso, -400 - i * 10)
      : isExpiring
        ? addDays(nowIso, 28)
        : addDays(nowIso, 540 + i * 30);
    const monthlyRent = i === 0 ? 30_000_000 : 18_000_000 + (i % 5) * 4_000_000;
    const depositPaid = i === 0 ? 60_000_000 : monthlyRent * 2;
    const ml: MasterLease = {
      id: `ml-seed-${i + 1}`,
      contractCode: `ML-2026-${String(i + 1).padStart(3, '0')}`,
      organizationId: bld.organizationId,
      ownerId: owner.id,
      buildingId: bld.id,
      scopes: [{ buildingId: bld.id, scopeKind: 'WHOLE_BUILDING' }],
      signedDate: startDate,
      handoverDate: startDate,
      startDate,
      endDate,
      monthlyRent,
      paymentCycle: 'MONTHLY',
      dueDay: 5,
      prepaidMonths: i === 0 ? 1 : 0,
      depositPaidAmount: depositPaid,
      depositPaidHeld: isExpiredOld ? 0 : depositPaid,
      rentFreeDays: i === 2 ? 15 : 0,
      renovationGraceDays: i === 3 ? 30 : 0,
      escalationType: i % 2 === 0 ? 'PERCENTAGE' : 'NONE',
      escalationValue: i % 2 === 0 ? 5 : 0,
      renovationAllowed: true,
      subleaseAllowed: true,
      repairResponsibility: 'Cấu trúc: Chủ sở hữu; Vận hành: Operator.',
      utilityResponsibility: 'Operator thanh toán theo chỉ số.',
      renewalTerms: 'Ưu tiên gia hạn 60 ngày trước khi hết hạn.',
      terminationTerms: 'Báo trước 60 ngày.',
      depositRefundTerms: 'Hoàn cọc 15 ngày sau thanh lý.',
      status: isExpiredOld ? 'EXPIRED' : isExpiring ? 'EXPIRING_SOON' : 'ACTIVE',
      version: 1,
      versions: [
        { version: 1, changedAt: nowIso, changedBy: 'Minh Home Demo', reason: 'Seed V1.3', monthlyRent, endDate, subleaseAllowed: true },
      ],
      signedMode: 'DEMO_DRAFT',
      createdAt: nowIso,
      createdBy: 'usr-operator-1',
      updatedAt: nowIso,
    };
    masterLeases.push(ml);
    if (!isExpiredOld) {
      subleaseAuthorizations.push({
        id: `subauth-seed-${i + 1}`,
        organizationId: ml.organizationId,
        masterLeaseId: ml.id,
        buildingId: ml.buildingId,
        allowedRoomIds: [],
        maxEndDate: ml.endDate,
        status: 'ACTIVE',
        grantedAt: nowIso,
      });
      operatorDeposits.push({
        id: `odep-seed-${i + 1}`,
        organizationId: ml.organizationId,
        masterLeaseId: ml.id,
        ownerId: ml.ownerId,
        buildingId: ml.buildingId,
        direction: 'DEPOSIT_PAID',
        type: 'PAID',
        amount: ml.depositPaidHeld,
        note: `Tiền cọc thuê đầu vào ${ml.contractCode} (DEMO)`,
        createdAt: nowIso,
      });
    }
    masterLeaseSchedules.push(...generateMasterLeaseSchedule(ml).slice(0, 6));
  }

  // 2 Management Agreements & 2 Revenue Sharing Agreements
  const managementAgreements: ManagementAgreement[] = [
    {
      id: 'mgt-seed-1',
      agreementCode: 'MGT-2026-001',
      organizationId: primaryOrg,
      ownerId: propertyOwners[2].id,
      buildingId: base.buildings[0].id,
      startDate: addDays(nowIso, -120),
      endDate: addDays(nowIso, 245),
      feeType: 'PERCENT_COLLECTED',
      feeFixedMonthly: 0,
      feePercentage: 10,
      feePerRoom: 0,
      minimumFee: 2_000_000,
      occupancyBonusThreshold: 90,
      occupancyBonusAmount: 1_500_000,
      autoApproveExpenseLimit: 1_000_000,
      collectionResponsibility: 'OPERATOR',
      expenseResponsibility: 'OWNER',
      status: 'ACTIVE',
      version: 1,
      createdAt: nowIso,
      updatedAt: nowIso,
    },
    {
      id: 'mgt-seed-2',
      agreementCode: 'MGT-2026-002',
      organizationId: orgIds[1] || primaryOrg,
      ownerId: propertyOwners[7].id,
      buildingId: base.buildings[Math.min(1, base.buildings.length - 1)].id,
      startDate: addDays(nowIso, -90),
      endDate: addDays(nowIso, 275),
      feeType: 'FIXED_MONTHLY',
      feeFixedMonthly: 4_500_000,
      feePercentage: 0,
      feePerRoom: 0,
      minimumFee: 4_500_000,
      autoApproveExpenseLimit: 1_500_000,
      collectionResponsibility: 'OPERATOR',
      expenseResponsibility: 'SHARED',
      status: 'ACTIVE',
      version: 1,
      createdAt: nowIso,
      updatedAt: nowIso,
    },
  ];

  const revenueShareAgreements: RevenueShareAgreement[] = [
    {
      id: 'rvs-seed-1',
      agreementCode: 'RVS-2026-001',
      organizationId: primaryOrg,
      ownerId: propertyOwners[1].id,
      buildingId: base.buildings[0].id,
      startDate: addDays(nowIso, -120),
      endDate: addDays(nowIso, 245),
      revenueBasis: 'NET_OPERATING_RESULT',
      ownerSharePercent: 60,
      operatorSharePercent: 40,
      minimumGuaranteeMonthly: 0,
      eligibleExpenseCategories: ['AP002', 'AP003', 'AP004', 'AP006', 'AP015', 'AP016'],
      excludedExpenseCategories: ['AP022', 'AP023'],
      negativePeriodRule: 'OPERATOR_ABSORBS',
      status: 'ACTIVE',
      version: 1,
      createdAt: nowIso,
      updatedAt: nowIso,
    },
    {
      id: 'rvs-seed-2',
      agreementCode: 'RVS-2026-002',
      organizationId: orgIds[1] || primaryOrg,
      ownerId: propertyOwners[5].id,
      buildingId: base.buildings[Math.min(2, base.buildings.length - 1)].id,
      startDate: addDays(nowIso, -60),
      endDate: addDays(nowIso, 305),
      revenueBasis: 'ACTUAL_COLLECTION',
      ownerSharePercent: 55,
      operatorSharePercent: 45,
      minimumGuaranteeMonthly: 10_000_000,
      eligibleExpenseCategories: ['AP002', 'AP003', 'AP004'],
      excludedExpenseCategories: ['AP022', 'AP023'],
      negativePeriodRule: 'CARRY_FORWARD',
      status: 'ACTIVE',
      version: 1,
      createdAt: nowIso,
      updatedAt: nowIso,
    },
  ];

  const ownerSettlements: OwnerSettlement[] = [
    {
      id: 'oset-seed-1',
      settlementCode: 'SET-202611-001',
      organizationId: primaryOrg,
      ownerId: propertyOwners[1].id,
      buildingId: base.buildings[0].id,
      model: 'REVENUE_SHARING',
      agreementId: revenueShareAgreements[0].id,
      period: '2026-11',
      eligibleRevenue: 100_000_000,
      eligibleExpenses: 30_000_000,
      depositsExcluded: 12_000_000,
      distributableBase: 70_000_000,
      ownerAmount: 42_000_000,
      operatorAmount: 28_000_000,
      managementFeeAmount: 0,
      status: 'APPROVED',
      isFrozen: true,
      approvedBy: 'usr-operator-1',
      approvedAt: nowIso,
      createdAt: nowIso,
      updatedAt: nowIso,
    },
  ];

  // 3 Broker Agencies, 5 Broker Teams, 20 Brokers
  const brokerAgencies: BrokerAgency[] = [
    { id: 'agn-seed-1', agencyCode: 'AGN-001', organizationId: primaryOrg, name: 'Sài Gòn Home Partners (Demo)', ownerUserId: 'usr-agency-1', contactPhone: '0909 500 001', contactEmail: 'sghp@nestra.demo', territories: ['Bình Thạnh', 'Quận 10', 'Thủ Đức'], status: 'ACTIVE', createdAt: nowIso, updatedAt: nowIso },
    { id: 'agn-seed-2', agencyCode: 'AGN-002', organizationId: orgIds[1] || primaryOrg, name: 'Thủ Đô Rental Network (Demo)', contactPhone: '0909 500 002', contactEmail: 'tdrn@nestra.demo', territories: ['Cầu Giấy', 'Đống Đa'], status: 'ACTIVE', createdAt: nowIso, updatedAt: nowIso },
    { id: 'agn-seed-3', agencyCode: 'AGN-003', organizationId: orgIds[2] || primaryOrg, name: 'Miền Trung Leasing Co. (Demo)', contactPhone: '0909 500 003', contactEmail: 'mtlc@nestra.demo', territories: ['Sơn Trà', 'Hải Châu'], status: 'ACTIVE', createdAt: nowIso, updatedAt: nowIso },
  ];

  const brokerTeams: BrokerTeam[] = [
    { id: 'team-seed-1', agencyId: 'agn-seed-1', organizationId: primaryOrg, name: 'Team Đông Sài Gòn', leaderBrokerId: 'brk-seed-2', territories: ['Bình Thạnh', 'Thủ Đức'], createdAt: nowIso },
    { id: 'team-seed-2', agencyId: 'agn-seed-1', organizationId: primaryOrg, name: 'Team Trung Tâm', leaderBrokerId: 'brk-seed-3', territories: ['Quận 10', 'Quận 3'], createdAt: nowIso },
    { id: 'team-seed-3', agencyId: 'agn-seed-2', organizationId: orgIds[1] || primaryOrg, name: 'Team Cầu Giấy', leaderBrokerId: 'brk-seed-9', territories: ['Cầu Giấy'], createdAt: nowIso },
    { id: 'team-seed-4', agencyId: 'agn-seed-2', organizationId: orgIds[1] || primaryOrg, name: 'Team Đống Đa', leaderBrokerId: 'brk-seed-10', territories: ['Đống Đa'], createdAt: nowIso },
    { id: 'team-seed-5', agencyId: 'agn-seed-3', organizationId: orgIds[2] || primaryOrg, name: 'Team Đà Nẵng', leaderBrokerId: 'brk-seed-15', territories: ['Sơn Trà'], createdAt: nowIso },
  ];

  const brokerProfiles: BrokerProfile[] = Array.from({ length: 20 }, (_, i) => {
    const agency = brokerAgencies[i % brokerAgencies.length];
    const team = brokerTeams[i % brokerTeams.length];
    const displayName =
      i === 0 ? 'Lê Minh Tuấn (Broker)' : i === 1 ? 'Phạm Hoàng Nam (Trưởng nhóm)' : `Môi giới Demo ${i + 1}`;
    return {
      id: `brk-seed-${i + 1}`,
      brokerCode: `BR${String(i + 1).padStart(5, '0')}`,
      userId: i === 0 ? 'usr-broker-1' : i === 1 ? 'usr-broker-lead' : `usr-brk-demo-${i + 1}`,
      organizationId: agency.organizationId,
      agencyId: agency.id,
      teamId: team.id,
      displayName,
      phone: `0912 300 ${String(100 + i)}`,
      email: `broker${i + 1}@nestra.demo`,
      brokerType: i === 1 ? 'TEAM_LEADER' : i % 3 === 0 ? 'INDIVIDUAL_PARTNER' : 'AGENCY_AGENT',
      territories: team.territories,
      verifiedStatus: i < 16 ? 'VERIFIED' : 'PENDING',
      status: i < 18 ? 'ACTIVE' : 'PENDING_VERIFICATION',
      defaultSplitPercent: 70,
      teamLeaderSplitPercent: 20,
      platformFeePercent: 10,
      payoutRefMasked: `DEMO-BRK-${3000 + i}`,
      joinedAt: addDays(nowIso, -120 + i * 3),
      createdAt: nowIso,
      updatedAt: nowIso,
    };
  });

  // Broker property assignments (BR00001 gets first 2 buildings only — unauthorized buildings remain hidden!)
  const brokerAssignments: BrokerPropertyAssignment[] = [
    { id: 'ba-seed-1', organizationId: primaryOrg, brokerId: 'brk-seed-1', agencyId: 'agn-seed-1', buildingId: base.buildings[0].id, commissionPolicyId: 'cp-seed-2', active: true, assignedAt: nowIso },
    { id: 'ba-seed-2', organizationId: primaryOrg, agencyId: 'agn-seed-1', buildingId: base.buildings[Math.min(1, base.buildings.length - 1)].id, commissionPolicyId: 'cp-seed-5', active: true, assignedAt: nowIso },
  ];

  // 10 Commission Policies (including dynamic vacancy duration bonus!)
  const commissionPolicies: CommissionPolicy[] = [
    { id: 'cp-seed-1', policyCode: 'COM-FIX-500K', organizationId: primaryOrg, name: 'Cố định 500.000đ/giao dịch', version: 1, scopeType: 'ORGANIZATION', commissionType: 'COM01_FIXED', calculationBasis: 'FIXED', percentage: 0, fixedAmount: 500_000, campaignBonus: 0, minContractMonths: 6, requireSignedContract: true, requireMoveIn: false, requireFirstMonthPaid: true, holdingDays: 0, priority: 10, stackable: false, active: true, effectiveFrom: addDays(nowIso, -180), createdAt: nowIso, updatedAt: nowIso },
    { id: 'cp-seed-2', policyCode: 'COM-PCT-50', organizationId: primaryOrg, name: '50% tiền thuê tháng đầu', version: 1, scopeType: 'ORGANIZATION', commissionType: 'COM02_PERCENT_FIRST_MONTH', calculationBasis: 'FIRST_MONTH_RENT', percentage: 50, fixedAmount: 0, campaignBonus: 0, minContractMonths: 6, requireSignedContract: true, requireMoveIn: false, requireFirstMonthPaid: true, holdingDays: 0, priority: 20, stackable: false, active: true, effectiveFrom: addDays(nowIso, -180), createdAt: nowIso, updatedAt: nowIso },
    { id: 'cp-seed-3', policyCode: 'COM-PCT-100', organizationId: primaryOrg, name: '100% tiền thuê tháng đầu (phòng khó)', version: 1, scopeType: 'CAMPAIGN', commissionType: 'COM02_PERCENT_FIRST_MONTH', calculationBasis: 'FIRST_MONTH_RENT', percentage: 100, fixedAmount: 0, campaignBonus: 0, minContractMonths: 12, requireSignedContract: true, requireMoveIn: false, requireFirstMonthPaid: true, holdingDays: 7, priority: 30, stackable: false, active: true, effectiveFrom: addDays(nowIso, -90), createdAt: nowIso, updatedAt: nowIso },
    { id: 'cp-seed-4', policyCode: 'COM-CAMP-50PLUS', organizationId: primaryOrg, name: '50% tháng đầu + 500k thưởng chiến dịch', version: 1, scopeType: 'CAMPAIGN', commissionType: 'COM12_CAMPAIGN_BONUS', calculationBasis: 'FIRST_MONTH_RENT', percentage: 50, fixedAmount: 0, campaignBonus: 500_000, minContractMonths: 12, requireSignedContract: true, requireMoveIn: false, requireFirstMonthPaid: true, holdingDays: 0, priority: 25, stackable: false, active: true, effectiveFrom: addDays(nowIso, -60), createdAt: nowIso, updatedAt: nowIso },
    {
      id: 'cp-seed-5',
      policyCode: 'COM-VAC-DYN',
      organizationId: primaryOrg,
      name: 'Hoa hồng động theo số ngày phòng trống',
      version: 1,
      scopeType: 'BUILDING',
      scopeId: base.buildings[0].id,
      commissionType: 'COM08_VACANCY_DURATION_BONUS',
      calculationBasis: 'FIRST_MONTH_RENT',
      percentage: 0,
      fixedAmount: 0,
      campaignBonus: 0,
      minContractMonths: 6,
      requireSignedContract: true,
      requireMoveIn: false,
      requireFirstMonthPaid: true,
      holdingDays: 0,
      tiers: [
        { minValue: 1, maxValue: 7, percentage: 25 },
        { minValue: 8, maxValue: 15, percentage: 35 },
        { minValue: 16, maxValue: 30, percentage: 50 },
        { minValue: 31, maxValue: 45, percentage: 70 },
        { minValue: 46, percentage: 100 },
      ],
      priority: 40,
      stackable: false,
      active: true,
      effectiveFrom: addDays(nowIso, -90),
      createdAt: nowIso,
      updatedAt: nowIso,
    },
    { id: 'cp-seed-6', policyCode: 'COM-CV-5', organizationId: primaryOrg, name: '5% tổng giá trị hợp đồng', version: 1, scopeType: 'ORGANIZATION', commissionType: 'COM03_PERCENT_CONTRACT_VALUE', calculationBasis: 'CONTRACT_VALUE', percentage: 5, fixedAmount: 0, campaignBonus: 0, minContractMonths: 12, requireSignedContract: true, requireMoveIn: false, requireFirstMonthPaid: true, holdingDays: 0, priority: 15, stackable: false, active: true, effectiveFrom: addDays(nowIso, -90), createdAt: nowIso, updatedAt: nowIso },
    { id: 'cp-seed-7', policyCode: 'COM-COL-8', organizationId: primaryOrg, name: '8% tiền thực thu kỳ đầu', version: 1, scopeType: 'ORGANIZATION', commissionType: 'COM04_PERCENT_COLLECTION', calculationBasis: 'ACTUAL_COLLECTION', percentage: 8, fixedAmount: 0, campaignBonus: 0, minContractMonths: 6, requireSignedContract: true, requireMoveIn: false, requireFirstMonthPaid: true, holdingDays: 0, priority: 12, stackable: false, active: true, effectiveFrom: addDays(nowIso, -90), createdAt: nowIso, updatedAt: nowIso },
    { id: 'cp-seed-8', policyCode: 'COM-REN-20', organizationId: primaryOrg, name: '20% hoa hồng gia hạn hợp đồng', version: 1, scopeType: 'ORGANIZATION', commissionType: 'COM09_RENEWAL', calculationBasis: 'FIRST_MONTH_RENT', percentage: 20, fixedAmount: 0, campaignBonus: 0, minContractMonths: 6, requireSignedContract: true, requireMoveIn: false, requireFirstMonthPaid: true, holdingDays: 0, priority: 10, stackable: false, active: true, effectiveFrom: addDays(nowIso, -90), createdAt: nowIso, updatedAt: nowIso },
    { id: 'cp-seed-9', policyCode: 'COM-DUR-60', organizationId: primaryOrg, name: '60% (HĐ >=12 tháng) / 30% (HĐ ngắn)', version: 1, scopeType: 'ORGANIZATION', commissionType: 'COM06_DURATION_BASED', calculationBasis: 'FIRST_MONTH_RENT', percentage: 60, fixedAmount: 0, campaignBonus: 0, minContractMonths: 3, requireSignedContract: true, requireMoveIn: false, requireFirstMonthPaid: true, holdingDays: 0, priority: 18, stackable: false, active: true, effectiveFrom: addDays(nowIso, -90), createdAt: nowIso, updatedAt: nowIso },
    { id: 'cp-seed-10', policyCode: 'COM-OCC-BONUS', organizationId: primaryOrg, name: '40% + thưởng 300k lấp đầy nhanh', version: 1, scopeType: 'ORGANIZATION', commissionType: 'COM07_OCCUPANCY_BONUS', calculationBasis: 'FIRST_MONTH_RENT', percentage: 40, fixedAmount: 300_000, campaignBonus: 0, minContractMonths: 6, requireSignedContract: true, requireMoveIn: false, requireFirstMonthPaid: true, holdingDays: 0, priority: 14, stackable: false, active: true, effectiveFrom: addDays(nowIso, -90), createdAt: nowIso, updatedAt: nowIso },
  ];

  // 100 Leads across pipeline
  const leadStatuses: Lead['status'][] = [
    'NEW', 'CONTACTED', 'QUALIFIED', 'MATCHING', 'VIEWING_SCHEDULED',
    'VIEWED', 'NEGOTIATING', 'APPLICATION', 'CONTRACT_PENDING', 'WON', 'LOST',
  ];
  const leads: Lead[] = Array.from({ length: 100 }, (_, i) => {
    const broker = brokerProfiles[i % brokerProfiles.length];
    const st = leadStatuses[i % leadStatuses.length];
    return {
      id: `lead-seed-${i + 1}`,
      leadCode: `LD-${String(i + 1).padStart(4, '0')}`,
      organizationId: primaryOrg,
      fullName: `Khách thuê tiềm năng ${i + 1}`,
      phone: `0930 ${String(100 + i)} ${String(200 + (i % 80))}`,
      source: i % 3 === 0 ? 'REFERRAL_LINK' : i % 3 === 1 ? 'BROKER' : 'MARKETPLACE',
      brokerId: broker.id,
      referralCode: broker.brokerCode,
      preferredCity: i % 4 === 0 ? 'TP. Hồ Chí Minh' : i % 4 === 1 ? 'Hà Nội' : i % 4 === 2 ? 'Đà Nẵng' : 'TP. Hồ Chí Minh',
      maxRentBudget: 3_000_000 + (i % 6) * 500_000,
      occupants: (i % 2) + 1,
      status: st,
      protectionDays: 7,
      protectionEnd: addDays(nowIso, i % 5 === 0 ? -2 : 7),
      matchedListingIds: [],
      consentDemo: true,
      activities: [{ id: `la-seed-${i}`, at: nowIso, actorName: broker.displayName, summary: 'Khởi tạo hồ sơ demo.' }],
      createdAt: addDays(nowIso, -(i % 45)) + 'T08:00:00.000Z',
      updatedAt: nowIso,
    };
  });

  const leadProtections: LeadProtection[] = leads.slice(0, 40).map((l, i) => ({
    id: `lprot-seed-${i + 1}`,
    leadId: l.id,
    organizationId: l.organizationId,
    brokerId: l.brokerId!,
    attributionSource: l.source === 'REFERRAL_LINK' ? 'REFERRAL_LINK' : 'FIRST_VALID_REGISTRATION',
    protectionStart: addDays(nowIso, -3),
    protectionEnd: l.protectionEnd || addDays(nowIso, 7),
    status: i === 2 ? 'DISPUTED' : i % 5 === 0 ? 'EXPIRED' : 'PROTECTED',
    evidenceNote: 'Ghi nhận tự động từ seed V1.3.',
  }));

  const leadDisputes: LeadDispute[] = [
    {
      id: 'disp-seed-1',
      organizationId: primaryOrg,
      leadId: leads[2].id,
      maskedPhoneHint: '093****202',
      currentBrokerId: leads[2].brokerId!,
      claimingBrokerId: 'brk-seed-4',
      reason: 'Trùng khách đã nhắn trước đó',
      evidenceNote: 'Ảnh chụp tin nhắn hẹn xem (demo).',
      status: 'OPEN',
      createdAt: nowIso,
      updatedAt: nowIso,
    },
  ];

  // 25 Rental Deals
  const deals: RentalDeal[] = Array.from({ length: 25 }, (_, i) => {
    const room = base.rooms[i % base.rooms.length];
    const broker = brokerProfiles[i % brokerProfiles.length];
    const lead = leads[i];
    return {
      id: `deal-seed-${i + 1}`,
      dealCode: `DL-${String(i + 1).padStart(4, '0')}`,
      organizationId: primaryOrg,
      leadId: lead.id,
      brokerId: broker.id,
      agencyId: broker.agencyId,
      buildingId: room.buildingId,
      roomId: room.id,
      monthlyRent: 4_000_000,
      contractMonths: 12,
      firstMonthPaid: i < 18,
      depositPaid: i < 20,
      vacancyDaysAtDeal: 5 + (i % 45),
      status: i < 15 ? 'WON' : 'CONTRACT_SIGNED',
      createdAt: nowIso,
      updatedAt: nowIso,
    };
  });

  // 20 Commission Snapshots (including 70/20/10 split & PARTIALLY_PAID!)
  const commissionSnapshots: CommissionSnapshot[] = Array.from({ length: 20 }, (_, i) => {
    const deal = deals[i];
    const policy = commissionPolicies[i % 5];
    const calc = calculateCommissionForPolicy(policy, deal, deal.monthlyRent);
    const splitRes = calculateCommissionSplit(calc.totalCommission, [
      { recipientType: 'BROKER', recipientId: deal.brokerId!, recipientName: brokerProfiles[i % 20].displayName, percentage: 70 },
      { recipientType: 'TEAM_LEADER', recipientId: 'brk-seed-2', recipientName: 'Phạm Hoàng Nam', percentage: 20 },
      { recipientType: 'PLATFORM', recipientId: 'nestra-platform', recipientName: 'NESTRA Platform', percentage: 10 },
    ]);
    const allocations = splitRes.ok ? splitRes.allocations : [];
    const statuses: CommissionSnapshot['status'][] = [
      'PAID', 'PARTIALLY_PAID', 'PAYABLE', 'APPROVED', 'QUALIFIED', 'PENDING', 'DISPUTED',
    ];
    const status = statuses[i % statuses.length];
    const paidAmount =
      status === 'PAID'
        ? calc.totalCommission
        : status === 'PARTIALLY_PAID'
          ? Math.round(calc.totalCommission / 2)
          : 0;
    return {
      id: `com-seed-${i + 1}`,
      commissionCode: `COM-${String(i + 1).padStart(4, '0')}`,
      organizationId: primaryOrg,
      dealId: deal.id,
      leadId: deal.leadId,
      buildingId: deal.buildingId,
      roomId: deal.roomId,
      brokerId: deal.brokerId!,
      agencyId: deal.agencyId,
      policyId: policy.id,
      policyVersion: policy.version,
      policyName: policy.name,
      commissionType: policy.commissionType,
      eligibleBaseAmount: calc.eligibleBaseAmount,
      commissionRate: calc.commissionRate,
      fixedAmount: calc.fixedAmount,
      bonusAmount: calc.bonusAmount,
      totalCommission: calc.totalCommission,
      paidAmount,
      outstandingAmount: calc.totalCommission - paidAmount,
      allocations,
      status,
      idempotencyKey: `comm:${deal.id}:${policy.id}`,
      isFrozen: true,
      snapshotDate: nowIso,
      createdAt: nowIso,
      updatedAt: nowIso,
    };
  });

  // 50 Accounts Payable (including due today, AP001 owner rent, utilities, AP016 commission, AP022 CAPEX)
  const apCats: PayableCategoryCode[] = ['AP001', 'AP002', 'AP003', 'AP004', 'AP006', 'AP007', 'AP015', 'AP016', 'AP021', 'AP022'];
  const payables: Payable[] = Array.from({ length: 50 }, (_, i) => {
    const cat = apCats[i % apCats.length];
    const bld = base.buildings[i % base.buildings.length];
    const dueDate = i === 0 ? today : i % 7 === 0 ? addDays(nowIso, -4) : addDays(nowIso, (i % 20) + 1);
    const amount = cat === 'AP001' ? 30_000_000 : cat === 'AP022' ? 18_000_000 : 1_200_000 + (i % 6) * 650_000;
    const isPaid = i % 4 === 0 && i !== 0;
    const paidAmount = isPaid ? amount : i === 3 ? Math.round(amount / 2) : 0;
    const paymentStatus: Payable['paymentStatus'] =
      paidAmount === amount ? 'PAID' : paidAmount > 0 ? 'PARTIALLY_PAID' : dueDate < today ? 'OVERDUE' : dueDate === today ? 'DUE_TODAY' : 'NOT_DUE';
    return {
      id: `ap-seed-${i + 1}`,
      payableCode: `AP-${currentPeriod.replace('-', '')}-${String(i + 1).padStart(3, '0')}`,
      organizationId: bld.organizationId,
      ownerId: cat === 'AP001' ? propertyOwners[i % propertyOwners.length].id : undefined,
      buildingId: bld.id,
      supplierName: cat === 'AP001' ? propertyOwners[i % propertyOwners.length].displayName : `Nhà cung cấp Demo ${(i % 8) + 1}`,
      categoryCode: cat,
      referenceType: cat === 'AP001' ? 'MASTER_LEASE' : cat === 'AP016' ? 'COMMISSION' : 'MANUAL',
      servicePeriod: currentPeriod,
      issueDate: today,
      dueDate,
      originalAmount: amount,
      paidAmount,
      outstandingAmount: amount - paidAmount,
      items: [{ id: `api-seed-${i}`, label: `Hạng mục ${cat}`, amount }],
      assignedAccountantId: 'usr-accountant-1',
      approvalStatus: 'APPROVED',
      paymentStatus,
      idempotencyKey: `ap-seed-key-${i + 1}`,
      createdAt: nowIso,
      updatedAt: nowIso,
    };
  });

  // 20 Recurring Expenses
  const recurringExpenses: RecurringExpense[] = Array.from({ length: 20 }, (_, i) => {
    const bld = base.buildings[i % base.buildings.length];
    const cat: PayableCategoryCode = i % 3 === 0 ? 'AP002' : i % 3 === 1 ? 'AP004' : 'AP015';
    return {
      id: `rec-seed-${i + 1}`,
      organizationId: bld.organizationId,
      buildingId: bld.id,
      supplierName: `NCC định kỳ Demo ${i + 1}`,
      title: cat === 'AP002' ? `Tiền điện tổng ${bld.name}` : cat === 'AP004' ? `Internet ${bld.name}` : `Vệ sinh ${bld.name}`,
      categoryCode: cat,
      frequency: 'MONTHLY',
      dueDay: i === 0 ? 31 : (i % 25) + 1,
      amountMode: cat === 'AP002' ? 'VARIABLE_ESTIMATE' : 'FIXED',
      estimatedAmount: cat === 'AP002' ? 6_500_000 : cat === 'AP004' ? 1_200_000 : 1_800_000,
      assignedAccountantId: 'usr-accountant-1',
      reminderDaysBefore: [7, 3, 1],
      startDate: addDays(nowIso, -180),
      active: true,
      createdAt: nowIso,
      updatedAt: nowIso,
    };
  });

  // 5 Renovation / CAPEX Projects (strictly separated from operating expenses!)
  const renovationProjects: RenovationProject[] = Array.from({ length: 5 }, (_, i) => {
    const bld = base.buildings[i % base.buildings.length];
    const budget = 35_000_000 + i * 15_000_000;
    return {
      id: `ren-seed-${i + 1}`,
      projectCode: `CAPEX-2026-00${i + 1}`,
      organizationId: bld.organizationId,
      buildingId: bld.id,
      masterLeaseId: masterLeases[i]?.id,
      title: `Cải tạo & nâng cấp nội thất tầng ${(i % 3) + 1} — ${bld.name}`,
      contractorName: `Nhà thầu Demo ${i + 1}`,
      startDate: addDays(nowIso, -45),
      expectedCompletion: addDays(nowIso, 15 + i * 10),
      budgetAmount: budget,
      approvedBudget: budget,
      actualCost: Math.round(budget * (i === 4 ? 0.65 : 0.92)),
      expectedMonthlyUplift: 4_500_000 + i * 1_000_000,
      status: i < 2 ? 'COMPLETED' : 'IN_PROGRESS',
      items: [
        { id: `ri-${i}-1`, category: 'PAINT', label: 'Sơn chống thấm', budgetAmount: Math.round(budget * 0.3), actualAmount: Math.round(budget * 0.28) },
        { id: `ri-${i}-2`, category: 'FURNITURE', label: 'Giường, tủ, bàn', budgetAmount: Math.round(budget * 0.7), actualAmount: Math.round(budget * 0.64) },
      ],
      createdAt: nowIso,
      updatedAt: nowIso,
    };
  });

  return {
    ...base,
    schemaVersion: V13_SCHEMA_VERSION,
    users,
    propertyOwners,
    ownershipRecords,
    masterLeases,
    masterLeaseSchedules,
    subleaseAuthorizations,
    managementAgreements,
    revenueShareAgreements,
    ownerSettlements,
    brokerAgencies,
    brokerTeams,
    brokerProfiles,
    brokerAssignments,
    leads,
    leadProtections,
    leadDisputes,
    deals,
    commissionPolicies,
    commissionSnapshots,
    commissionPayments: [],
    payables,
    payablePayments: [],
    recurringExpenses,
    operatorDeposits,
    renovationProjects,
    serviceChargeCatalog: base.serviceChargeCatalog?.length
      ? base.serviceChargeCatalog
      : DEFAULT_SERVICE_CHARGE_CATALOG,
    openingCashBalance: base.openingCashBalance ?? 250_000_000,
  };
}
