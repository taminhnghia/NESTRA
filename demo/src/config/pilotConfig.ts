/**
 * Pilot Cohorts & Readiness Guard (V3.4 — Pilot Ready)
 * Clearly separates DEMO_USER, INTERNAL_TESTER, INVITED_PILOT_USER, and CONNECTED_USER.
 * Enforces safety rule: DEMO_LOCAL strictly blocks real pilot PII ingestion!
 */

import type { RuntimeArchitectureMode } from '../services/connectedBetaConfig';

export type PilotCohort =
  | 'DEMO_USER'
  | 'INTERNAL_TESTER'
  | 'INVITED_PILOT_USER'
  | 'CONNECTED_USER';

export const PILOT_COHORTS: readonly PilotCohort[] = Object.freeze([
  'DEMO_USER',
  'INTERNAL_TESTER',
  'INVITED_PILOT_USER',
  'CONNECTED_USER',
]);

export interface PilotPolicy {
  cohort: PilotCohort;
  allowsRealPii: boolean;
  allowsDemoLocal: boolean;
  allowsRealPayments: false;
  requiresConnectedBackend: boolean;
  descriptionVi: string;
}

export const PILOT_COHORT_POLICIES: Readonly<Record<PilotCohort, PilotPolicy>> = Object.freeze({
  DEMO_USER: {
    cohort: 'DEMO_USER',
    allowsRealPii: false,
    allowsDemoLocal: true,
    allowsRealPayments: false,
    requiresConnectedBackend: false,
    descriptionVi: 'Người dùng trải nghiệm bản Beta bằng dữ liệu mẫu cục bộ.',
  },
  INTERNAL_TESTER: {
    cohort: 'INTERNAL_TESTER',
    allowsRealPii: false,
    allowsDemoLocal: true,
    allowsRealPayments: false,
    requiresConnectedBackend: false,
    descriptionVi: 'Nhóm kiểm thử nội bộ xác minh luồng nghiệp vụ và giao diện.',
  },
  INVITED_PILOT_USER: {
    cohort: 'INVITED_PILOT_USER',
    allowsRealPii: true,
    allowsDemoLocal: false,
    allowsRealPayments: false,
    requiresConnectedBackend: true,
    descriptionVi: 'Khách hàng/chủ nhà được mời thử nghiệm có kiểm soát (chỉ khi backend CONNECTED_BETA đã xác minh).',
  },
  CONNECTED_USER: {
    cohort: 'CONNECTED_USER',
    allowsRealPii: true,
    allowsDemoLocal: false,
    allowsRealPayments: false,
    requiresConnectedBackend: true,
    descriptionVi: 'Người dùng trên backend PostgreSQL + Firebase Auth (chưa bật thanh toán thương mại).',
  },
});

export interface PilotReadinessEvaluation {
  allowed: boolean;
  cohort: PilotCohort;
  mode: RuntimeArchitectureMode;
  reasonCode: 'OK' | 'REAL_PII_BLOCKED_IN_DEMO' | 'BACKEND_NOT_VERIFIED' | 'INVALID_MODE';
  messageVi: string;
}

export function evaluatePilotReadiness(input: {
  cohort: PilotCohort;
  mode: RuntimeArchitectureMode;
  containsRealPii: boolean;
  backendVerified: boolean;
}): PilotReadinessEvaluation {
  const policy = PILOT_COHORT_POLICIES[input.cohort];
  if (input.mode === 'UNKNOWN') {
    return {
      allowed: false,
      cohort: input.cohort,
      mode: input.mode,
      reasonCode: 'INVALID_MODE',
      messageVi: 'Chế độ vận hành không hợp lệ.',
    };
  }
  if (input.mode === 'DEMO_LOCAL' && input.containsRealPii) {
    return {
      allowed: false,
      cohort: input.cohort,
      mode: input.mode,
      reasonCode: 'REAL_PII_BLOCKED_IN_DEMO',
      messageVi: 'Chế độ DEMO_LOCAL tuyệt đối không cho phép thu thập dữ liệu cá nhân thật (PII) của người dùng pilot.',
    };
  }
  if (policy.requiresConnectedBackend && (input.mode !== 'CONNECTED_BETA' || !input.backendVerified)) {
    return {
      allowed: false,
      cohort: input.cohort,
      mode: input.mode,
      reasonCode: 'BACKEND_NOT_VERIFIED',
      messageVi: `Nhóm ${input.cohort} yêu cầu backend CONNECTED_BETA đã được xác minh trước khi kích hoạt.`,
    };
  }
  return {
    allowed: true,
    cohort: input.cohort,
    mode: input.mode,
    reasonCode: 'OK',
    messageVi: `Nhóm ${input.cohort} đủ điều kiện hoạt động ở chế độ ${input.mode}.`,
  };
}
