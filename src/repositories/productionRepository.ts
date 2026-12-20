/**
 * Production Service Adapters (Stub Interfaces)
 *
 * These adapters define the contracts required when migrating NESTRA from
 * Demo Mode (IndexedDB / localStorage) to real production infrastructure.
 * They intentionally throw explicit configuration errors instead of silently
 * falling back to demo data.
 */

export class ExternalServiceNotConfiguredError extends Error {
  public readonly serviceName: string;
  public readonly requiredEnvVar: string;

  constructor(serviceName: string, requiredEnvVar: string) {
    super(
      `Dịch vụ production "${serviceName}" chưa được cấu hình (${requiredEnvVar}). Vui lòng bật Demo Mode hoặc cấu hình biến môi trường.`
    );
    this.name = 'ExternalServiceNotConfiguredError';
    this.serviceName = serviceName;
    this.requiredEnvVar = requiredEnvVar;
  }
}

export interface AuthenticationAdapter {
  signIn(email: string, password: string): Promise<{ userId: string; token: string }>;
  signOut(): Promise<void>;
  getCurrentSession(): Promise<{ userId: string; role: string } | null>;
}

export interface DatabaseAdapter {
  loadState(): Promise<unknown>;
  saveState(state: unknown): Promise<void>;
}

export interface StorageAdapter {
  uploadFile(bucket: string, path: string, file: Blob): Promise<string>;
}

export interface PaymentGatewayAdapter {
  createPaymentIntent(params: { invoiceId: string; amount: number; idempotencyKey: string }): Promise<{
    paymentUrl: string;
    referenceCode: string;
  }>;
}

export interface AIProviderAdapter {
  parseSearchIntent(query: string): Promise<Record<string, unknown>>;
}

export interface NotificationAdapter {
  sendEmail(to: string, subject: string, body: string): Promise<void>;
  sendSMS(phone: string, message: string): Promise<void>;
}

export interface MapProviderAdapter {
  geocode(address: string): Promise<{ lat: number; lng: number }>;
  estimateCommuteMinutes(origin: string, destination: string): Promise<number>;
}

export interface ESignatureAdapter {
  createEnvelope(contractId: string, pdfBytes: Uint8Array): Promise<{ envelopeId: string }>;
}

export interface ERPIntegrationAdapter {
  syncInvoice(invoiceId: string): Promise<{ externalId: string }>;
}

export function createProductionAdapterGuards() {
  return {
    auth: {
      async signIn(): Promise<never> {
        throw new ExternalServiceNotConfiguredError('Supabase Auth', 'VITE_SUPABASE_URL');
      },
      async signOut(): Promise<never> {
        throw new ExternalServiceNotConfiguredError('Supabase Auth', 'VITE_SUPABASE_URL');
      },
      async getCurrentSession(): Promise<never> {
        throw new ExternalServiceNotConfiguredError('Supabase Auth', 'VITE_SUPABASE_URL');
      },
    } satisfies AuthenticationAdapter,
    database: {
      async loadState(): Promise<never> {
        throw new ExternalServiceNotConfiguredError('Supabase / PostgreSQL', 'SUPABASE_URL');
      },
      async saveState(): Promise<never> {
        throw new ExternalServiceNotConfiguredError('Supabase / PostgreSQL', 'SUPABASE_URL');
      },
    } satisfies DatabaseAdapter,
    storage: {
      async uploadFile(): Promise<never> {
        throw new ExternalServiceNotConfiguredError('Object Storage', 'STORAGE_BUCKET_URL');
      },
    } satisfies StorageAdapter,
    payment: {
      async createPaymentIntent(): Promise<never> {
        throw new ExternalServiceNotConfiguredError('Payment Gateway', 'PAYMENT_SECRET_KEY');
      },
    } satisfies PaymentGatewayAdapter,
    ai: {
      async parseSearchIntent(): Promise<never> {
        throw new ExternalServiceNotConfiguredError('Gemini AI', 'GEMINI_API_KEY');
      },
    } satisfies AIProviderAdapter,
    notifications: {
      async sendEmail(): Promise<never> {
        throw new ExternalServiceNotConfiguredError('Email Provider (SMTP/Resend)', 'SMTP_URL');
      },
      async sendSMS(): Promise<never> {
        throw new ExternalServiceNotConfiguredError('SMS Provider', 'SMS_API_KEY');
      },
    } satisfies NotificationAdapter,
    maps: {
      async geocode(): Promise<never> {
        throw new ExternalServiceNotConfiguredError('Map / Routing Provider', 'MAPS_API_KEY');
      },
      async estimateCommuteMinutes(): Promise<never> {
        throw new ExternalServiceNotConfiguredError('Map / Routing Provider', 'MAPS_API_KEY');
      },
    } satisfies MapProviderAdapter,
    esign: {
      async createEnvelope(): Promise<never> {
        throw new ExternalServiceNotConfiguredError('E-signature Provider', 'ESIGN_API_KEY');
      },
    } satisfies ESignatureAdapter,
    erp: {
      async syncInvoice(): Promise<never> {
        throw new ExternalServiceNotConfiguredError('NEXO ERP', 'NEXO_ERP_URL');
      },
    } satisfies ERPIntegrationAdapter,
  };
}
