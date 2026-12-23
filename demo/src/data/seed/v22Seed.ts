import type {
  AffiliatePartner,
  AffiliateReferralEvent,
  CommercialOrder,
  CreditLedgerEntry,
  ListingDistributionGrant,
  ListingPromotion,
  MasterDataEntry,
  ModerationCase,
  NestraProConflict,
  NestraProExternalMapping,
  NestraProReferralLead,
  NestraProRetryItem,
  NestraProSyncLog,
  PartnerApplication,
  PartnerServiceOffering,
  PaymentAttempt,
  PaymentTransaction,
  RefundRequest,
  RentalJourneyInstance,
  RentalOperatorProfile,
  SmartAlertRule,
  SubscriptionPlan,
  UserProfileRecord,
  UserSubscription,
  WorkspaceInvitation,
} from '../../types/v22';

export interface SeedV22Bundle {
  userProfiles: UserProfileRecord[];
  workspaceInvitations: WorkspaceInvitation[];
  operatorProfiles: RentalOperatorProfile[];
  distributionGrants: ListingDistributionGrant[];
  partnerApplications: PartnerApplication[];
  subscriptionPlans: SubscriptionPlan[];
  userSubscriptions: UserSubscription[];
  listingPromotions: ListingPromotion[];
  commercialOrders: CommercialOrder[];
  paymentAttempts: PaymentAttempt[];
  paymentTransactions: PaymentTransaction[];
  refundRequests: RefundRequest[];
  creditLedger: CreditLedgerEntry[];
  affiliatePartners: AffiliatePartner[];
  affiliateReferrals: AffiliateReferralEvent[];
  rentalJourneys: RentalJourneyInstance[];
  smartAlertRules: SmartAlertRule[];
  partnerServiceOfferings: PartnerServiceOffering[];
  nestraProMappings: NestraProExternalMapping[];
  nestraProSyncLogs: NestraProSyncLog[];
  nestraProRetryQueue: NestraProRetryItem[];
  nestraProConflicts: NestraProConflict[];
  nestraProReferralLeads: NestraProReferralLead[];
  moderationCases: ModerationCase[];
  masterDataEntries: MasterDataEntry[];
}

export function buildSeedV22Data(nowIso: string = '2026-12-21T00:00:00.000Z'): SeedV22Bundle {
  const userProfiles: UserProfileRecord[] = [
    {
      userId: 'user-guest-1',
      displayName: 'Nguyễn Minh Quân',
      email: 'quan.renter@demo.nestra.vn',
      phone: '0901234567',
      preferredLanguage: 'vi',
      city: 'TP. Hồ Chí Minh',
      privacyConsentMarketing: false,
      privacyConsentAnalytics: true,
      updatedAt: nowIso,
    },
    {
      userId: 'user-landlord-1',
      displayName: 'Trần Gia Bảo',
      email: 'host.baogia@demo.nestra.vn',
      phone: '0908889999',
      preferredLanguage: 'vi',
      city: 'TP. Hồ Chí Minh',
      privacyConsentMarketing: true,
      privacyConsentAnalytics: true,
      updatedAt: nowIso,
    },
  ];

  const workspaceInvitations: WorkspaceInvitation[] = [
    {
      id: 'wsi-demo-01',
      organizationId: 'org-nestra-saigon',
      organizationName: 'NESTRA Sài Gòn Living',
      inviteeEmail: 'staff.binhthanh@demo.nestra.vn',
      role: 'leasing_staff',
      invitedByUserId: 'user-landlord-1',
      status: 'PENDING',
      expiresAt: '2027-01-20T00:00:00.000Z',
      createdAt: nowIso,
    },
  ];

  const operatorProfiles: RentalOperatorProfile[] = [
    {
      id: 'op-saigon-living',
      slug: 'nestra-saigon-living',
      organizationId: 'org-nestra-saigon',
      name: 'Saigon Urban Living Co. (Demo)',
      taglineVi: 'Đơn vị vận hành căn hộ dịch vụ & studio minh bạch chi phí',
      taglineEn: 'Transparent serviced apartment & studio operator',
      descriptionVi:
        'Vận hành các tòa nhà studio và phòng trọ chất lượng cao tại TP.HCM. Lưu ý: Đơn vị vận hành được chủ sở hữu ủy quyền và tách biệt rõ với chủ sở hữu pháp lý trên từng trang tòa nhà.',
      descriptionEn:
        'Operates curated studio and rental buildings across HCMC. Note: Operator authority is clearly distinguished from legal property ownership on every building page.',
      city: 'TP. Hồ Chí Minh',
      operatingModels: ['MASTER_LEASE', 'MANAGEMENT_AGENT', 'OWNER_DIRECT'],
      buildingIds: ['bld-1', 'bld-2'],
      legalOwnerNames: ['Lê Hoàng Phúc (Chủ sở hữu pháp lý mẫu)', 'Phạm Thu Hà (Chủ sở hữu pháp lý mẫu)'],
      contactEmail: 'ops@saigon-living.demo.nestra.vn',
      contactPhone: '0908 111 222',
      responseRateLabel: 'Phản hồi ~15 phút (Demo)',
      verifiedBadge: true,
      verificationNote: 'Xác thực quy trình vận hành demo — không thay thế thẩm định pháp lý.',
      isDemo: true,
      createdAt: nowIso,
    },
    {
      id: 'op-greenhome-hn',
      slug: 'greenhome-hanoi-ops',
      organizationId: 'org-nestra-hanoi',
      name: 'GreenHome Hanoi Operations (Demo)',
      taglineVi: 'Vận hành phòng ở & căn hộ sinh viên, người đi làm tại Cầu Giấy',
      taglineEn: 'Residential & studio operations in Cau Giay, Hanoi',
      descriptionVi:
        'Chuyên quản lý các tòa nhà có đầy đủ thang máy, PCCC cơ bản và biểu phí điện nước rõ ràng.',
      descriptionEn: 'Manages modern residential buildings with transparent utility pricing.',
      city: 'Hà Nội',
      operatingModels: ['MANAGEMENT_AGENT', 'REVENUE_SHARE'],
      buildingIds: ['bld-3'],
      legalOwnerNames: ['Nguyễn Văn Hải (Chủ sở hữu pháp lý mẫu)'],
      contactEmail: 'ops@greenhome-hn.demo.nestra.vn',
      contactPhone: '0912 333 444',
      responseRateLabel: 'Phản hồi ~30 phút (Demo)',
      verifiedBadge: false,
      verificationNote: 'Chờ bổ sung tài liệu xác minh thực địa.',
      isDemo: true,
      createdAt: nowIso,
    },
  ];

  const distributionGrants: ListingDistributionGrant[] = [
    {
      id: 'dg-active-01',
      organizationId: 'org-nestra-saigon',
      buildingId: 'bld-1',
      grantorOwnerName: 'Lê Hoàng Phúc',
      granteeType: 'OPERATOR',
      granteeId: 'op-saigon-living',
      granteeName: 'Saigon Urban Living Co. (Demo)',
      scope: ['PUBLISH_LISTING', 'RECEIVE_LEAD', 'SCHEDULE_VIEWING', 'SUBMIT_PROPOSAL'],
      status: 'ACTIVE',
      effectiveFrom: '2026-01-01',
      expiresAt: '2027-12-31',
      evidenceRef: 'DOC-ML-2026-001 (Demo)',
      notes: 'Quyền phân phối và tiếp nhận khách thuê còn hiệu lực.',
      createdAt: nowIso,
      updatedAt: nowIso,
    },
    {
      id: 'dg-expired-01',
      organizationId: 'org-nestra-saigon',
      buildingId: 'bld-2',
      roomIds: ['rm-201'],
      grantorOwnerName: 'Phạm Thu Hà',
      granteeType: 'BROKER',
      granteeId: 'brk-demo-legacy',
      granteeName: 'Võ Đức Anh (Môi giới mẫu - Đã hết hạn)',
      scope: ['RECEIVE_LEAD', 'SCHEDULE_VIEWING'],
      status: 'EXPIRED',
      effectiveFrom: '2025-01-01',
      expiresAt: '2026-06-30',
      evidenceRef: 'DOC-AG-2025-014 (Demo)',
      notes: 'Ủy quyền đã hết hạn — hệ thống chặn tạo tin/đề nghị mới nhưng giữ nguyên lịch sử cũ.',
      createdAt: nowIso,
      updatedAt: nowIso,
    },
  ];

  const partnerApplications: PartnerApplication[] = [
    {
      id: 'pa-demo-01',
      applicantUserId: 'user-broker-1',
      applicantName: 'Hoàng Gia Khánh',
      businessName: 'Khánh Home Leasing Agency (Demo)',
      category: 'AGENCY',
      city: 'TP. Hồ Chí Minh',
      phone: '0933 222 111',
      email: 'khanh.agency@demo.nestra.vn',
      taxCodeOrIdMasked: '031****892',
      description: 'Đội ngũ 6 môi giới chuyên khu vực Bình Thạnh, Phú Nhuận và Quận 10.',
      checklist: [
        {
          id: 'ck-1',
          labelVi: 'Thông tin pháp lý / người đại diện',
          labelEn: 'Legal entity / representative info',
          required: true,
          completed: true,
        },
        {
          id: 'ck-2',
          labelVi: 'Danh mục tối thiểu 3 tòa nhà / phòng có ủy quyền',
          labelEn: 'At least 3 authorized buildings / rooms',
          required: true,
          completed: true,
        },
        {
          id: 'ck-3',
          labelVi: 'Cam kết minh bạch giá thuê & biểu phí',
          labelEn: 'Transparent rent & fee commitment',
          required: true,
          completed: true,
        },
      ],
      status: 'UNDER_REVIEW',
      reviewNote: 'Đang kiểm tra hồ sơ ủy quyền demo. Lưu ý: Duyệt đối tác KHÔNG tự động cấp huy hiệu xác minh danh tính.',
      submittedAt: nowIso,
      createdAt: nowIso,
      updatedAt: nowIso,
    },
    {
      id: 'pa-demo-02',
      applicantUserId: 'user-service-1',
      applicantName: 'Đặng Tuấn Kiệt',
      businessName: 'Chuyển Nhà Nhanh 24h (Demo)',
      category: 'MOVING_PROVIDER',
      city: 'TP. Hồ Chí Minh',
      phone: '0977 555 888',
      email: 'moving24h@demo.nestra.vn',
      description: 'Dịch vụ xe tải nhỏ, đóng gói và bốc xếp trọn gói cho sinh viên và căn hộ.',
      checklist: [
        {
          id: 'ck-s1',
          labelVi: 'Bảng giá tham khảo công khai',
          labelEn: 'Public reference rate card',
          required: true,
          completed: true,
        },
        {
          id: 'ck-s2',
          labelVi: 'Khu vực phục vụ & cam kết phản hồi',
          labelEn: 'Service area & SLA commitment',
          required: true,
          completed: true,
        },
      ],
      status: 'APPROVED',
      reviewNote: 'Đã duyệt đối tác demo.',
      submittedAt: nowIso,
      reviewedAt: nowIso,
      createdAt: nowIso,
      updatedAt: nowIso,
    },
  ];

  const subscriptionPlans: SubscriptionPlan[] = [
    {
      id: 'plan-free',
      code: 'NESTRA_FREE',
      tier: 'FREE',
      audience: 'LANDLORD',
      nameVi: 'Miễn phí (Free)',
      nameEn: 'Free',
      descriptionVi: 'Bắt đầu đăng tin và nhận lịch xem phòng cơ bản.',
      descriptionEn: 'Start listing rooms and receiving basic viewing requests.',
      monthlyPriceVnd: 0,
      annualPriceVnd: 0,
      trialDays: 0,
      limits: {
        maxActiveListings: 3,
        maxFeaturedSlots: 0,
        maxMonthlyBoosts: 0,
        maxTeamSeats: 1,
        analyticsLevel: 'BASIC',
        prioritySupport: false,
      },
      isDemoPricing: true,
      active: true,
    },
    {
      id: 'plan-starter',
      code: 'NESTRA_STARTER',
      tier: 'STARTER',
      audience: 'LANDLORD',
      nameVi: 'Khởi đầu (Starter - Demo)',
      nameEn: 'Starter (Demo)',
      descriptionVi: 'Phù hợp chủ nhà 1–2 tòa hoặc môi giới cá nhân.',
      descriptionEn: 'Ideal for small landlords or independent brokers.',
      monthlyPriceVnd: 199000,
      annualPriceVnd: 1990000,
      trialDays: 14,
      limits: {
        maxActiveListings: 15,
        maxFeaturedSlots: 2,
        maxMonthlyBoosts: 5,
        maxTeamSeats: 2,
        analyticsLevel: 'BASIC',
        prioritySupport: false,
      },
      isDemoPricing: true,
      active: true,
    },
    {
      id: 'plan-pro',
      code: 'NESTRA_PRO_MARKET',
      tier: 'PRO',
      audience: 'OPERATOR',
      nameVi: 'Chuyên nghiệp (Pro - Demo)',
      nameEn: 'Pro (Demo)',
      descriptionVi: 'Dành cho đơn vị vận hành và đội nhóm môi giới chuyên nghiệp.',
      descriptionEn: 'Built for rental operators and active brokerage teams.',
      monthlyPriceVnd: 499000,
      annualPriceVnd: 4990000,
      trialDays: 14,
      limits: {
        maxActiveListings: 60,
        maxFeaturedSlots: 8,
        maxMonthlyBoosts: 20,
        maxTeamSeats: 8,
        analyticsLevel: 'ADVANCED',
        prioritySupport: true,
      },
      isDemoPricing: true,
      active: true,
    },
    {
      id: 'plan-business',
      code: 'NESTRA_BUSINESS',
      tier: 'BUSINESS',
      audience: 'AGENCY',
      nameVi: 'Doanh nghiệp (Business - Demo)',
      nameEn: 'Business (Demo)',
      descriptionVi: 'Quản trị đa chi nhánh, nhiều suất nổi bật và báo cáo nâng cao.',
      descriptionEn: 'Multi-branch agency capacity with advanced analytics.',
      monthlyPriceVnd: 1290000,
      annualPriceVnd: 12900000,
      trialDays: 14,
      limits: {
        maxActiveListings: 250,
        maxFeaturedSlots: 25,
        maxMonthlyBoosts: 60,
        maxTeamSeats: 25,
        analyticsLevel: 'EXECUTIVE',
        prioritySupport: true,
      },
      isDemoPricing: true,
      active: true,
    },
    {
      id: 'plan-enterprise',
      code: 'NESTRA_ENTERPRISE',
      tier: 'ENTERPRISE',
      audience: 'OPERATOR',
      nameVi: 'Tổ chức lớn (Enterprise - Demo)',
      nameEn: 'Enterprise (Demo)',
      descriptionVi: 'Hạn mức tùy chỉnh và tích hợp NESTRA Pro theo hợp đồng riêng.',
      descriptionEn: 'Custom limits and contract-based NESTRA Pro integration.',
      monthlyPriceVnd: 2990000,
      annualPriceVnd: 29900000,
      trialDays: 30,
      limits: {
        maxActiveListings: 1000,
        maxFeaturedSlots: 100,
        maxMonthlyBoosts: 200,
        maxTeamSeats: 100,
        analyticsLevel: 'EXECUTIVE',
        prioritySupport: true,
      },
      isDemoPricing: true,
      active: true,
    },
  ];

  const userSubscriptions: UserSubscription[] = [
    {
      id: 'sub-demo-landlord',
      subscriberUserId: 'user-landlord-1',
      organizationId: 'org-nestra-saigon',
      planId: 'plan-pro',
      planTier: 'PRO',
      billingCycle: 'MONTHLY',
      status: 'ACTIVE',
      startedAt: '2026-12-01T00:00:00.000Z',
      currentPeriodEnd: '2027-01-01T00:00:00.000Z',
      cancelAtPeriodEnd: false,
      boostCreditsRemaining: 17,
      isDemo: true,
      updatedAt: nowIso,
    },
  ];

  const listingPromotions: ListingPromotion[] = [
    {
      id: 'promo-demo-01',
      listingId: 'lst-1',
      organizationId: 'org-nestra-saigon',
      ownerUserId: 'user-landlord-1',
      type: 'FEATURED_CARD',
      status: 'ACTIVE',
      sponsoredLabelVi: 'Được tài trợ',
      sponsoredLabelEn: 'Sponsored',
      startsAt: '2026-12-15T00:00:00.000Z',
      endsAt: '2027-01-15T00:00:00.000Z',
      budgetVnd: 150000,
      isDemo: true,
      createdAt: nowIso,
    },
    {
      id: 'promo-demo-expired',
      listingId: 'lst-2',
      organizationId: 'org-nestra-saigon',
      ownerUserId: 'user-landlord-1',
      type: 'SEARCH_BOOST',
      status: 'EXPIRED',
      sponsoredLabelVi: 'Được tài trợ',
      sponsoredLabelEn: 'Sponsored',
      startsAt: '2026-10-01T00:00:00.000Z',
      endsAt: '2026-10-15T00:00:00.000Z',
      budgetVnd: 80000,
      isDemo: true,
      createdAt: nowIso,
    },
  ];

  const commercialOrders: CommercialOrder[] = [
    {
      id: 'ord-demo-01',
      orderCode: 'NST-DEMO-2601',
      buyerUserId: 'user-landlord-1',
      organizationId: 'org-nestra-saigon',
      items: [
        {
          id: 'oi-1',
          skuType: 'SUBSCRIPTION',
          referenceId: 'plan-pro',
          label: 'Gói Chuyên nghiệp (Pro - Demo) · 1 tháng',
          quantity: 1,
          unitPriceVnd: 499000,
          amountVnd: 499000,
        },
      ],
      subtotalVnd: 499000,
      discountVnd: 0,
      totalVnd: 499000,
      currency: 'VND',
      status: 'PAID_DEMO_SANDBOX',
      mode: 'DEMO_LOCAL',
      createdAt: '2026-12-01T00:00:00.000Z',
      updatedAt: '2026-12-01T00:01:00.000Z',
      paidAt: '2026-12-01T00:01:00.000Z',
    },
  ];

  const paymentAttempts: PaymentAttempt[] = [
    {
      id: 'pa-ord-01',
      orderId: 'ord-demo-01',
      provider: 'DEMO_SANDBOX',
      idempotencyKey: 'idem-ord-demo-01',
      amountVnd: 499000,
      status: 'SUCCEEDED_DEMO',
      createdAt: '2026-12-01T00:01:00.000Z',
    },
  ];

  const paymentTransactions: PaymentTransaction[] = [
    {
      id: 'tx-ord-01',
      orderId: 'ord-demo-01',
      amountVnd: 499000,
      direction: 'CHARGE',
      mode: 'DEMO_LOCAL',
      verifiedByWebhook: false,
      createdAt: '2026-12-01T00:01:00.000Z',
    },
  ];

  const refundRequests: RefundRequest[] = [];

  const creditLedger: CreditLedgerEntry[] = [
    {
      id: 'cl-demo-01',
      userId: 'user-landlord-1',
      organizationId: 'org-nestra-saigon',
      delta: 20,
      reason: 'Cấp lượt đẩy tin hàng tháng theo gói Pro (Demo)',
      referenceId: 'sub-demo-landlord',
      isDemo: true,
      createdAt: '2026-12-01T00:01:00.000Z',
    },
    {
      id: 'cl-demo-02',
      userId: 'user-landlord-1',
      organizationId: 'org-nestra-saigon',
      delta: -3,
      reason: 'Sử dụng lượt quảng bá nổi bật demo',
      referenceId: 'promo-demo-01',
      isDemo: true,
      createdAt: '2026-12-15T00:00:00.000Z',
    },
  ];

  const affiliatePartners: AffiliatePartner[] = [
    {
      id: 'aff-demo-01',
      userId: 'user-landlord-1',
      displayName: 'Trần Gia Bảo (Affiliate Demo)',
      referralCode: 'NESTRABAOGIA',
      commissionRatePercent: 10,
      status: 'ACTIVE',
      isDemo: true,
      createdAt: nowIso,
    },
  ];

  const affiliateReferrals: AffiliateReferralEvent[] = [
    {
      id: 'affref-01',
      affiliatePartnerId: 'aff-demo-01',
      referralCode: 'NESTRABAOGIA',
      eventType: 'CLICK',
      commissionAmountVnd: 0,
      commissionStatus: 'PENDING',
      dedupeKey: 'aff-click-demo-01',
      isDemo: true,
      createdAt: nowIso,
      updatedAt: nowIso,
    },
    {
      id: 'affref-02',
      affiliatePartnerId: 'aff-demo-01',
      referralCode: 'NESTRABAOGIA',
      referredUserId: 'user-partner-new',
      eventType: 'PAID_ORDER',
      orderId: 'ord-demo-01',
      orderAmountVnd: 499000,
      commissionAmountVnd: 49900,
      commissionStatus: 'QUALIFIED',
      dedupeKey: 'aff-order-ord-demo-01',
      isDemo: true,
      createdAt: nowIso,
      updatedAt: nowIso,
    },
  ];

  const defaultSteps = (activeStep: number) => [
    { stepNumber: 1, key: 'discover', titleVi: 'Khám phá & lọc nhu cầu', titleEn: 'Discover & filter needs', status: activeStep > 1 ? ('DONE' as const) : ('ACTIVE' as const) },
    { stepNumber: 2, key: 'compare', titleVi: 'So sánh True Cost V2', titleEn: 'Compare True Cost V2', status: activeStep > 2 ? ('DONE' as const) : activeStep === 2 ? ('ACTIVE' as const) : ('PENDING' as const) },
    { stepNumber: 3, key: 'shortlist', titleVi: 'Lưu danh sách ngắn', titleEn: 'Save shortlist', status: activeStep > 3 ? ('DONE' as const) : activeStep === 3 ? ('ACTIVE' as const) : ('PENDING' as const) },
    { stepNumber: 4, key: 'contact', titleVi: 'Chat & hỏi phí ẩn', titleEn: 'Chat & confirm fees', status: activeStep > 4 ? ('DONE' as const) : activeStep === 4 ? ('ACTIVE' as const) : ('PENDING' as const) },
    { stepNumber: 5, key: 'passport', titleVi: 'Hoàn thiện hồ sơ thuê', titleEn: 'Prepare rental passport', status: activeStep > 5 ? ('DONE' as const) : activeStep === 5 ? ('ACTIVE' as const) : ('PENDING' as const) },
    { stepNumber: 6, key: 'tour', titleVi: 'Lập hành trình xem phòng', titleEn: 'Plan viewing itinerary', status: activeStep > 6 ? ('DONE' as const) : activeStep === 6 ? ('ACTIVE' as const) : ('PENDING' as const) },
    { stepNumber: 7, key: 'viewing', titleVi: 'Xem phòng & ghi chú', titleEn: 'Tour & take notes', status: activeStep > 7 ? ('DONE' as const) : activeStep === 7 ? ('ACTIVE' as const) : ('PENDING' as const) },
    { stepNumber: 8, key: 'offer', titleVi: 'Gửi đề nghị thuê / thương lượng', titleEn: 'Send rental offer', status: activeStep > 8 ? ('DONE' as const) : activeStep === 8 ? ('ACTIVE' as const) : ('PENDING' as const) },
    { stepNumber: 9, key: 'moving', titleVi: 'Dự toán chuyển nhà & dịch vụ', titleEn: 'Estimate moving & services', status: activeStep > 9 ? ('DONE' as const) : activeStep === 9 ? ('ACTIVE' as const) : ('PENDING' as const) },
    { stepNumber: 10, key: 'move_in', titleVi: 'Checklist nhận phòng', titleEn: 'Move-in checklist', status: activeStep >= 10 ? ('DONE' as const) : ('PENDING' as const) },
  ];

  const rentalJourneys: RentalJourneyInstance[] = [
    {
      id: 'jrn-demo-01',
      userId: 'user-guest-1',
      title: 'Tìm studio gần nơi làm việc Q.1',
      purpose: 'SELF',
      city: 'TP. Hồ Chí Minh',
      targetBudgetVnd: 5500000,
      moveInTargetDate: '2027-01-15',
      occupants: 1,
      selectedListingIds: ['lst-1'],
      steps: defaultSteps(4),
      isDemo: true,
      createdAt: nowIso,
      updatedAt: nowIso,
    },
    {
      id: 'jrn-demo-02',
      userId: 'user-guest-1',
      title: 'Nhóm 2 sinh viên gần UEH',
      purpose: 'STUDENT_GROUP',
      city: 'TP. Hồ Chí Minh',
      targetBudgetVnd: 4000000,
      moveInTargetDate: '2027-02-01',
      occupants: 2,
      selectedListingIds: [],
      steps: defaultSteps(2),
      isDemo: true,
      createdAt: nowIso,
      updatedAt: nowIso,
    },
  ];

  const smartAlertRules: SmartAlertRule[] = [
    {
      id: 'sal-demo-01',
      userId: 'user-guest-1',
      name: 'Studio Bình Thạnh dưới 6tr (bao gồm phí)',
      triggerType: 'NEW_MATCHING_LISTING',
      frequency: 'INSTANT',
      city: 'TP. Hồ Chí Minh',
      maxTotalMonthlyVnd: 6000000,
      keyword: 'studio',
      enabled: true,
      matchedCount: 1,
      lastEvaluatedAt: nowIso,
      lastMatchSummary: 'Đánh giá cục bộ trên dữ liệu hiện tại.',
      createdAt: nowIso,
    },
    {
      id: 'sal-demo-02',
      userId: 'user-guest-1',
      name: 'Nhắc khi phòng đã lưu giảm giá',
      triggerType: 'PRICE_DROP',
      frequency: 'DAILY',
      enabled: true,
      matchedCount: 0,
      createdAt: nowIso,
    },
  ];

  const partnerServiceOfferings: PartnerServiceOffering[] = [
    {
      id: 'pso-moving-01',
      providerId: 'svc-moving-1',
      providerName: 'Chuyển Nhà Nhanh 24h (Demo)',
      category: 'MOVING',
      titleVi: 'Xe tải nhỏ + 2 nhân sự bốc xếp nội thành',
      titleEn: 'Mini truck + 2 movers (city transfer)',
      pricingModel: 'PER_DISTANCE_KM',
      basePriceVnd: 450000,
      unitLabelVi: 'chuyến (dưới 5km)',
      unitLabelEn: 'trip (under 5km)',
      serviceAreas: ['TP. Hồ Chí Minh'],
      responseTimeLabel: '~30 phút (Demo)',
      isDemo: true,
      active: true,
    },
    {
      id: 'pso-clean-01',
      providerId: 'svc-clean-1',
      providerName: 'EcoClean Home (Demo)',
      category: 'CLEANING',
      titleVi: 'Tổng vệ sinh trước khi nhận phòng (25–40m²)',
      titleEn: 'Move-in deep cleaning (25–40m²)',
      pricingModel: 'PER_AREA_M2',
      basePriceVnd: 320000,
      unitLabelVi: 'gói tiêu chuẩn',
      unitLabelEn: 'standard package',
      serviceAreas: ['TP. Hồ Chí Minh', 'Hà Nội'],
      responseTimeLabel: '~1 giờ (Demo)',
      isDemo: true,
      active: true,
    },
    {
      id: 'pso-net-01',
      providerId: 'svc-net-1',
      providerName: 'FiberConnect Partner (Demo)',
      category: 'INTERNET',
      titleVi: 'Lắp đặt Wi-Fi cáp quang 150Mbps',
      titleEn: '150Mbps Fiber Wi-Fi setup',
      pricingModel: 'PACKAGE',
      basePriceVnd: 220000,
      unitLabelVi: 'tháng (giá tham khảo)',
      unitLabelEn: 'month (reference)',
      serviceAreas: ['TP. Hồ Chí Minh', 'Hà Nội', 'Đà Nẵng'],
      responseTimeLabel: 'Trong ngày (Demo)',
      isDemo: true,
      active: true,
    },
    {
      id: 'pso-furn-01',
      providerId: 'svc-furn-1',
      providerName: 'RentFurnish Studio (Demo)',
      category: 'FURNITURE',
      titleVi: 'Thuê bàn làm việc & ghế công thái học',
      titleEn: 'Work desk & ergonomic chair rental',
      pricingModel: 'PACKAGE',
      basePriceVnd: 280000,
      unitLabelVi: 'tháng',
      unitLabelEn: 'month',
      serviceAreas: ['TP. Hồ Chí Minh'],
      responseTimeLabel: '24 giờ (Demo)',
      isDemo: true,
      active: true,
    },
  ];

  const nestraProMappings: NestraProExternalMapping[] = [
    {
      id: 'npm-01',
      localEntityType: 'BUILDING',
      localEntityId: 'bld-1',
      externalEntityId: 'PRO-BLD-SGN-001',
      externalSystem: 'NESTRA_PRO_MOCK',
      lastSyncedAt: nowIso,
      syncChecksum: 'chk-bld-1-v1',
    },
  ];

  const nestraProSyncLogs: NestraProSyncLog[] = [
    {
      id: 'npsl-01',
      direction: 'PULL',
      mode: 'INITIAL',
      idempotencyKey: 'pro-init-20261221',
      status: 'SUCCESS_MOCK',
      summary: 'Đồng bộ mô phỏng thành công (Mock Demo — NESTRA Pro CHƯA kết nối thật).',
      recordsProcessed: 1,
      createdAt: nowIso,
    },
  ];

  const nestraProRetryQueue: NestraProRetryItem[] = [];

  const nestraProConflicts: NestraProConflict[] = [
    {
      id: 'npc-01',
      entityType: 'ROOM',
      localEntityId: 'rm-102',
      externalEntityId: 'PRO-RM-102',
      field: 'baseRent',
      localValue: '4500000',
      externalValue: '4700000',
      detectedAt: nowIso,
    },
  ];

  const nestraProReferralLeads: NestraProReferralLead[] = [];

  const moderationCases: ModerationCase[] = [
    {
      id: 'mod-demo-01',
      caseCode: 'MOD-2612-001',
      entityType: 'LISTING',
      entityId: 'lst-2',
      entityLabel: 'Tin đăng phòng mẫu #lst-2',
      reasonCode: 'FEE_UNCLEAR',
      summary: 'Người xem phản ánh đơn giá điện/nước cần xác nhận lại trước khi đặt lịch.',
      evidenceRef: 'chat-msg-ref-demo',
      reporterUserId: 'user-guest-1',
      reportCount: 1,
      status: 'IN_REVIEW',
      assignedToName: 'Admin Moderation Demo',
      outcomeConfirmed: false,
      history: [
        {
          at: nowIso,
          actorName: 'System',
          toStatus: 'OPEN',
          note: 'Tạo hồ sơ kiểm duyệt từ báo cáo người dùng (chưa tự động kết luận vi phạm).',
        },
        {
          at: nowIso,
          actorName: 'Admin Moderation Demo',
          fromStatus: 'OPEN',
          toStatus: 'IN_REVIEW',
          note: 'Đang đối chiếu biểu phí với chủ nhà.',
        },
      ],
      createdAt: nowIso,
      updatedAt: nowIso,
    },
  ];

  const masterDataEntries: MasterDataEntry[] = [
    { id: 'md-reg-hcm', domain: 'REGION', code: 'VN-HCM', labelVi: 'TP. Hồ Chí Minh', labelEn: 'Ho Chi Minh City', aliases: ['Saigon', 'Sài Gòn', 'HCM'], version: 1, active: true, effectiveFrom: '2026-01-01', updatedAt: nowIso },
    { id: 'md-reg-hn', domain: 'REGION', code: 'VN-HN', labelVi: 'Hà Nội', labelEn: 'Hanoi', aliases: ['HN'], version: 1, active: true, effectiveFrom: '2026-01-01', updatedAt: nowIso },
    { id: 'md-reg-dn', domain: 'REGION', code: 'VN-DN', labelVi: 'Đà Nẵng', labelEn: 'Da Nang', aliases: ['DN'], version: 1, active: true, effectiveFrom: '2026-01-01', updatedAt: nowIso },
    { id: 'md-pt-studio', domain: 'PROPERTY_TYPE', code: 'STUDIO', labelVi: 'Studio', labelEn: 'Studio', version: 1, active: true, effectiveFrom: '2026-01-01', updatedAt: nowIso },
    { id: 'md-pt-boarding', domain: 'PROPERTY_TYPE', code: 'BOARDING_ROOM', labelVi: 'Phòng trọ', labelEn: 'Boarding room', version: 1, active: true, effectiveFrom: '2026-01-01', updatedAt: nowIso },
    { id: 'md-fee-kwh', domain: 'FEE_METHOD', code: 'PER_KWH', labelVi: 'Theo công tơ kWh', labelEn: 'Metered per kWh', version: 1, active: true, effectiveFrom: '2026-01-01', updatedAt: nowIso },
    { id: 'md-fee-incl', domain: 'FEE_METHOD', code: 'INCLUDED', labelVi: 'Đã bao gồm trong giá', labelEn: 'Included in rent', version: 1, active: true, effectiveFrom: '2026-01-01', updatedAt: nowIso },
    { id: 'md-svc-moving', domain: 'SERVICE_CATEGORY', code: 'MOVING', labelVi: 'Chuyển nhà', labelEn: 'Moving', version: 1, active: true, effectiveFrom: '2026-01-01', updatedAt: nowIso },
    { id: 'md-svc-clean', domain: 'SERVICE_CATEGORY', code: 'CLEANING', labelVi: 'Vệ sinh phòng', labelEn: 'Cleaning', version: 1, active: true, effectiveFrom: '2026-01-01', updatedAt: nowIso },
    { id: 'md-rep-fake', domain: 'REPORT_REASON', code: 'FEE_UNCLEAR', labelVi: 'Phí chưa minh bạch', labelEn: 'Unclear fees', version: 1, active: true, effectiveFrom: '2026-01-01', updatedAt: nowIso },
    { id: 'md-rep-taken', domain: 'REPORT_REASON', code: 'ROOM_TAKEN', labelVi: 'Phòng đã hết nhưng còn đăng', labelEn: 'Already rented listing', version: 1, active: true, effectiveFrom: '2026-01-01', updatedAt: nowIso },
  ];

  return {
    userProfiles,
    workspaceInvitations,
    operatorProfiles,
    distributionGrants,
    partnerApplications,
    subscriptionPlans,
    userSubscriptions,
    listingPromotions,
    commercialOrders,
    paymentAttempts,
    paymentTransactions,
    refundRequests,
    creditLedger,
    affiliatePartners,
    affiliateReferrals,
    rentalJourneys,
    smartAlertRules,
    partnerServiceOfferings,
    nestraProMappings,
    nestraProSyncLogs,
    nestraProRetryQueue,
    nestraProConflicts,
    nestraProReferralLeads,
    moderationCases,
    masterDataEntries,
  };
}
