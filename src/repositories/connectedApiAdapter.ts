import { getApiBaseUrl, isConnectedMode } from '../config/runtimeConfig';
import { ExternalServiceNotConfiguredError } from './productionRepository';

export interface ConnectedViewingRequestInput {
  listingId: string;
  roomId: string;
  bedId?: string;
  visitDate: string;
  timeSlot: string;
  note?: string;
  idempotencyKey: string;
}

export interface ConnectedApiResponse<T> {
  ok: true;
  data: T;
}

/**
 * Real backend API adapter used ONLY when DATA_MODE === 'CONNECTED'.
 * Strictly NEVER falls back silently to Demo users, local seed data, or in-memory state.
 */
export class ConnectedApiAdapter {
  private readonly baseUrl: string;

  constructor(baseUrl: string = getApiBaseUrl()) {
    this.baseUrl = baseUrl.replace(/\/+$/, '');
  }

  private assertConfigured(): void {
    if (!isConnectedMode()) {
      throw new ExternalServiceNotConfiguredError('NESTRA Connected Mode', 'VITE_DATA_MODE=CONNECTED');
    }
  }

  private async request<T>(
    path: string,
    options: RequestInit & { token?: string; idempotencyKey?: string } = {}
  ): Promise<T> {
    this.assertConfigured();
    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
      ...(options.headers as Record<string, string> | undefined),
    };
    if (options.token) {
      headers.Authorization = `Bearer ${options.token}`;
    }
    if (options.idempotencyKey) {
      headers['Idempotency-Key'] = options.idempotencyKey;
    }

    const res = await fetch(`${this.baseUrl}${path}`, {
      ...options,
      headers,
    });
    const contentType = res.headers.get('content-type') || '';
    if (!contentType.includes('application/json')) {
      throw new Error(`Backend trả về định dạng không phải JSON (${res.status}). Kiểm tra rewrite /api/* trên Vercel.`);
    }
    const payload = (await res.json()) as { error?: string } & T;
    if (!res.ok) {
      throw new Error(payload.error || `Yêu cầu backend thất bại (${res.status}).`);
    }
    return payload;
  }

  async fetchSystemStatus(): Promise<Record<string, unknown>> {
    const res = await fetch(`${this.baseUrl}/api/system/status`);
    if (!res.ok) throw new Error(`Unable to fetch system status (${res.status}).`);
    return (await res.json()) as Record<string, unknown>;
  }

  async requestViewing(input: ConnectedViewingRequestInput, token: string): Promise<{ appointmentId: string; status: string }> {
    return this.request<{ appointmentId: string; status: string }>('/api/viewings', {
      method: 'POST',
      token,
      idempotencyKey: input.idempotencyKey,
      body: JSON.stringify(input),
    });
  }

  async decideViewing(
    appointmentId: string,
    decision: 'CONFIRMED' | 'DECLINED' | 'CANCELLED',
    token: string,
    note?: string
  ): Promise<{ appointmentId: string; status: string }> {
    return this.request<{ appointmentId: string; status: string }>(
      `/api/viewings/${encodeURIComponent(appointmentId)}/decision`,
      {
        method: 'POST',
        token,
        body: JSON.stringify({ decision, note }),
      }
    );
  }
}

export const connectedApiAdapter = new ConnectedApiAdapter();
