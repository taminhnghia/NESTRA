/**
 * Role-Based Onboarding Service (V3.3 — Ecosystem Ready)
 * Covers all 5 marketplace roles:
 *   TENANT, LANDLORD, MASTER_TENANT, BROKER, LIVING_SERVICE_PROVIDER
 * Every step is strictly optional and skippable, with zero sensitive documents collected in Demo.
 */

export type OnboardingRole =
  | 'TENANT'
  | 'LANDLORD'
  | 'MASTER_TENANT'
  | 'BROKER'
  | 'LIVING_SERVICE_PROVIDER';

export interface OnboardingStepConfig {
  id: string;
  titleVi: string;
  titleEn: string;
  route: string;
  optional: true;
  skippable: true;
  requiresSensitiveDocument: false;
}

export const ONBOARDING_ROLE_STEPS: Readonly<Record<OnboardingRole, readonly OnboardingStepConfig[]>> = Object.freeze({
  TENANT: [
    { id: 'tn-search', titleVi: 'Thiết lập khu vực & ngân sách ưu tiên', titleEn: 'Set preferred area & budget', route: '/tim-bang-ai', optional: true, skippable: true, requiresSensitiveDocument: false },
    { id: 'tn-save', titleVi: 'Lưu và so sánh 2–3 phòng ưng ý', titleEn: 'Save & compare 2–3 rooms', route: '/so-sanh', optional: true, skippable: true, requiresSensitiveDocument: false },
    { id: 'tn-tour', titleVi: 'Lên lịch xem phòng nhiều điểm', titleEn: 'Plan a multi-stop viewing tour', route: '/hanh-trinh-xem-phong', optional: true, skippable: true, requiresSensitiveDocument: false },
    { id: 'tn-passport', titleVi: 'Tạo Rental Passport (không yêu cầu CCCD ở Beta)', titleEn: 'Create Rental Passport (no ID docs in Beta)', route: '/ho-so-thue', optional: true, skippable: true, requiresSensitiveDocument: false },
  ],
  LANDLORD: [
    { id: 'll-building', titleVi: 'Tạo hồ sơ tòa nhà / dãy trọ', titleEn: 'Create building profile', route: '/host', optional: true, skippable: true, requiresSensitiveDocument: false },
    { id: 'll-rooms', titleVi: 'Cấu hình danh sách phòng & giá minh bạch', titleEn: 'Configure rooms & transparent pricing', route: '/owner/dashboard', optional: true, skippable: true, requiresSensitiveDocument: false },
    { id: 'll-listing', titleVi: 'Đăng tin phòng trống đầu tiên', titleEn: 'Publish first vacant room listing', route: '/host', optional: true, skippable: true, requiresSensitiveDocument: false },
  ],
  MASTER_TENANT: [
    { id: 'mt-sublease', titleVi: 'Khai báo tòa nhà thuê lại & quy tắc giường/phòng', titleEn: 'Add master-leased building & room rules', route: '/host', optional: true, skippable: true, requiresSensitiveDocument: false },
    { id: 'mt-occupancy', titleVi: 'Cập nhật sức chứa và lịch trống', titleEn: 'Update capacity and availability', route: '/owner/dashboard', optional: true, skippable: true, requiresSensitiveDocument: false },
    { id: 'mt-broker', titleVi: 'Chia sẻ giỏ hàng cho cộng tác viên môi giới', titleEn: 'Share inventory with brokers', route: '/owner/dashboard', optional: true, skippable: true, requiresSensitiveDocument: false },
  ],
  BROKER: [
    { id: 'br-profile', titleVi: 'Hoàn thiện hồ sơ môi giới & khu vực phụ trách', titleEn: 'Complete broker profile & areas', route: '/broker/dashboard', optional: true, skippable: true, requiresSensitiveDocument: false },
    { id: 'br-inventory', titleVi: 'Chọn giỏ hàng phân phối được ủy quyền', titleEn: 'Select authorized inventory', route: '/broker/dashboard', optional: true, skippable: true, requiresSensitiveDocument: false },
    { id: 'br-lead', titleVi: 'Quản lý khách hàng tiềm năng & hoa hồng mô phỏng', titleEn: 'Track leads & simulated commission', route: '/broker/dashboard', optional: true, skippable: true, requiresSensitiveDocument: false },
  ],
  LIVING_SERVICE_PROVIDER: [
    { id: 'sp-catalog', titleVi: 'Thiết lập danh mục dịch vụ (chuyển nhà, vệ sinh, lắp đặt)', titleEn: 'Set up living service catalog', route: '/dich-vu', optional: true, skippable: true, requiresSensitiveDocument: false },
    { id: 'sp-area', titleVi: 'Chọn quận/huyện phục vụ', titleEn: 'Select service coverage districts', route: '/dich-vu', optional: true, skippable: true, requiresSensitiveDocument: false },
    { id: 'sp-requests', titleVi: 'Xem các yêu cầu dịch vụ dọn vào mẫu', titleEn: 'Review sample move-in requests', route: '/hanh-trinh-thue', optional: true, skippable: true, requiresSensitiveDocument: false },
  ],
});

export const ONBOARDING_ROLES: readonly OnboardingRole[] = Object.freeze([
  'TENANT',
  'LANDLORD',
  'MASTER_TENANT',
  'BROKER',
  'LIVING_SERVICE_PROVIDER',
]);

export function getOnboardingStepsForRole(role: OnboardingRole): readonly OnboardingStepConfig[] {
  return ONBOARDING_ROLE_STEPS[role] || [];
}

export function computeOnboardingCompletion(role: OnboardingRole, completedStepIds: readonly string[]): number {
  const steps = getOnboardingStepsForRole(role);
  if (steps.length === 0) return 0;
  const doneSet = new Set(completedStepIds);
  const doneCount = steps.filter((s) => doneSet.has(s.id)).length;
  return Math.round((doneCount / steps.length) * 100);
}
