/**
 * @lxg2it/satbill — TypeScript client for the satbill REST API
 *
 * A lightweight, type-safe client for the satbill Bitcoin billing engine.
 * Designed to work with @lxg2it/ai for building AI services that accept
 * Bitcoin payments.
 *
 * @example
 * ```typescript
 * import { SatbillClient, createBillingClient } from '@lxg2it/satbill';
 *
 * const billing = createBillingClient({ baseUrl: 'http://localhost:8080' });
 *
 * // Check if a user has access to a feature
 * const { granted } = await billing.checkAccess(accountId, 'api.basic');
 * if (!granted) throw new Error('Payment required');
 *
 * // Deduct for metered usage (1 sat per 1000 tokens)
 * await billing.charge(accountId, Math.ceil(tokensUsed / 1000), 'api.usage');
 * ```
 */

// ---------------------------------------------------------------------------
// Types (mirror Rust types from satbill)
// ---------------------------------------------------------------------------

export type AccountId = string;
export type PlanId = string;
export type SubscriptionId = string;

export type AccountStatus = 'Active' | 'Suspended' | 'Closed';

export interface Account {
  id: AccountId;
  name: string;
  email?: string;
  status: AccountStatus;
  createdAt: string;
}

export interface Balance {
  accountId: AccountId;
  available: number;   // satoshis
  pending: number;     // satoshis (unconfirmed deposits)
  reserved: number;    // satoshis (for future use)
}

export type BillingInterval = 'Daily' | 'Weekly' | 'Monthly' | 'Yearly';

export interface Plan {
  id: PlanId;
  name: string;
  amountSats: number;
  interval: BillingInterval;
  features: string[];
}

export type SubscriptionStatus = 'Active' | 'PastDue' | 'Cancelled' | 'Expired';

export interface Subscription {
  id: SubscriptionId;
  accountId: AccountId;
  planId: PlanId;
  status: SubscriptionStatus;
  currentPeriodStart: string;
  currentPeriodEnd: string;
  nextChargeAt: string;
  failedChargeCount: number;
}

export type TransactionType =
  | 'Deposit'
  | 'Withdrawal'
  | 'SubscriptionCharge'
  | 'ManualCharge'
  | 'Refund';

export interface Transaction {
  id: string;
  accountId: AccountId;
  transactionType: TransactionType;
  amount: number;   // satoshis (positive = credit, negative = debit)
  description: string;
  reference?: string;
  createdAt: string;
}

export type AccessGranted = { granted: true; features: string[] };
export type AccessDenied = {
  granted: false;
  reason:
    | 'NoActiveSubscription'
    | 'SubscriptionExpired'
    | 'FeatureNotIncluded'
    | 'InsufficientBalance'
    | 'AccountSuspended';
};
export type AccessResult = AccessGranted | AccessDenied;

export interface DepositAddress {
  accountId: AccountId;
  address: string;
  derivationIndex: number;
  createdAt: string;
}

export interface WalletStatus {
  connected: boolean;
  network: string;
  lastSyncAt?: string;
  lastBlockHeight?: number;
}

// ---------------------------------------------------------------------------
// Fetch abstraction
// ---------------------------------------------------------------------------

/** A minimal fetch-compatible function signature. */
export type FetchFunction = (
  input: string,
  init?: {
    method?: string;
    headers?: Record<string, string>;
    body?: string | undefined;
  },
) => Promise<{
  ok: boolean;
  status: number;
  json(): Promise<unknown>;
}>;

// ---------------------------------------------------------------------------
// Request types
// ---------------------------------------------------------------------------

export interface CreateAccountRequest {
  name: string;
  email?: string;
}

export interface DepositRequest {
  amountSats: number;
  reference?: string;
}

export interface WithdrawRequest {
  amountSats: number;
  reference?: string;
}

export interface CreatePlanRequest {
  name: string;
  amountSats: number;
  interval: BillingInterval;
  features: string[];
}

export interface SubscribeRequest {
  accountId: AccountId;
  planId: PlanId;
}

// ---------------------------------------------------------------------------
// Client
// ---------------------------------------------------------------------------

export interface SatbillClientOptions {
  /** Base URL of the satbill REST API. e.g. 'http://localhost:8080' */
  baseUrl: string;
  /** Optional API key for protected endpoints. */
  apiKey?: string;
  /** Fetch implementation to use (useful for testing or Node.js <18). */
  fetch?: FetchFunction;
}

export class SatbillError extends Error {
  constructor(
    message: string,
    public readonly code: string,
    public readonly status: number,
  ) {
    super(message);
    this.name = 'SatbillError';
  }
}

export class SatbillClient {
  private readonly baseUrl: string;
  private readonly headers: Record<string, string>;
  private readonly fetch: FetchFunction;

  constructor(options: SatbillClientOptions) {
    this.baseUrl = options.baseUrl.replace(/\/$/, '');
    this.headers = {
      'Content-Type': 'application/json',
      ...(options.apiKey ? { Authorization: `Bearer ${options.apiKey}` } : {}),
    };
    this.fetch = options.fetch ?? (globalThis as unknown as { fetch: FetchFunction }).fetch;
  }

  // -------------------------------------------------------------------------
  // Internal helpers
  // -------------------------------------------------------------------------

  private async request<T>(
    method: string,
    path: string,
    body?: unknown,
  ): Promise<T> {
    const url = `${this.baseUrl}${path}`;
    const res = await this.fetch(url, {
      method,
      headers: this.headers,
      body: body !== undefined ? JSON.stringify(body) : undefined,
    });

    if (!res.ok) {
      const errorBody = await res.json().catch(() => ({ error: 'Unknown error', code: 'unknown' }));
      throw new SatbillError(
        (errorBody as { error?: string }).error ?? 'Request failed',
        (errorBody as { code?: string }).code ?? 'unknown',
        res.status,
      );
    }

    // 204 No Content
    if (res.status === 204) return undefined as T;

    return res.json() as Promise<T>;
  }

  private get<T>(path: string): Promise<T> {
    return this.request<T>('GET', path);
  }

  private post<T>(path: string, body?: unknown): Promise<T> {
    return this.request<T>('POST', path, body);
  }

  private delete<T>(path: string): Promise<T> {
    return this.request<T>('DELETE', path);
  }

  // -------------------------------------------------------------------------
  // Health
  // -------------------------------------------------------------------------

  async health(): Promise<{ status: string; version: string }> {
    return this.get('/health');
  }

  // -------------------------------------------------------------------------
  // Accounts
  // -------------------------------------------------------------------------

  async createAccount(req: CreateAccountRequest): Promise<Account> {
    return this.post<Account>('/accounts', req);
  }

  async getAccount(accountId: AccountId): Promise<Account> {
    return this.get<Account>(`/accounts/${accountId}`);
  }

  async getBalance(accountId: AccountId): Promise<Balance> {
    return this.get<Balance>(`/accounts/${accountId}/balance`);
  }

  async deposit(accountId: AccountId, req: DepositRequest): Promise<Transaction> {
    return this.post<Transaction>(`/accounts/${accountId}/deposit`, req);
  }

  async withdraw(accountId: AccountId, req: WithdrawRequest): Promise<Transaction> {
    return this.post<Transaction>(`/accounts/${accountId}/withdraw`, req);
  }

  /**
   * Deduct satoshis from an account balance.
   * Use this for metered billing: charge per-token, per-request, etc.
   *
   * @example
   * // Charge 1 sat per 1000 tokens used
   * await billing.charge(accountId, Math.ceil(tokensUsed / 1000), 'api.usage');
   */
  async charge(
    accountId: AccountId,
    amountSats: number,
    description: string,
  ): Promise<Transaction> {
    return this.post<Transaction>(`/accounts/${accountId}/deposit`, {
      amountSats: -amountSats,
      reference: description,
    });
  }

  async getTransactions(accountId: AccountId, limit?: number): Promise<Transaction[]> {
    const query = limit !== undefined ? `?limit=${limit}` : '';
    return this.get<Transaction[]>(`/accounts/${accountId}/transactions${query}`);
  }

  // -------------------------------------------------------------------------
  // Deposit addresses (on-chain Bitcoin)
  // -------------------------------------------------------------------------

  async getDepositAddress(accountId: AccountId): Promise<DepositAddress> {
    return this.post<DepositAddress>(`/accounts/${accountId}/deposit-address`);
  }

  // -------------------------------------------------------------------------
  // Plans
  // -------------------------------------------------------------------------

  async createPlan(req: CreatePlanRequest): Promise<Plan> {
    return this.post<Plan>('/plans', req);
  }

  async listPlans(): Promise<Plan[]> {
    return this.get<Plan[]>('/plans');
  }

  // -------------------------------------------------------------------------
  // Subscriptions
  // -------------------------------------------------------------------------

  async subscribe(req: SubscribeRequest): Promise<Subscription> {
    return this.post<Subscription>('/subscriptions', req);
  }

  async cancelSubscription(subscriptionId: SubscriptionId): Promise<void> {
    return this.delete<void>(`/subscriptions/${subscriptionId}`);
  }

  // -------------------------------------------------------------------------
  // Access gating
  // -------------------------------------------------------------------------

  /**
   * Check whether an account has access to a feature.
   * This is the primary billing check — call it before every AI request.
   *
   * @example
   * const access = await billing.checkAccess(accountId, 'api.basic');
   * if (!access.granted) {
   *   return Response.json({ error: 'Payment required' }, { status: 402 });
   * }
   */
  async checkAccess(accountId: AccountId, feature: string): Promise<AccessResult> {
    return this.get<AccessResult>(`/access/${accountId}/${feature}`);
  }

  // -------------------------------------------------------------------------
  // Wallet (on-chain sync status)
  // -------------------------------------------------------------------------

  async getWalletStatus(): Promise<WalletStatus> {
    return this.get<WalletStatus>('/wallet/status');
  }

  async triggerWalletSync(): Promise<{ synced: boolean }> {
    return this.post<{ synced: boolean }>('/wallet/sync');
  }
}

// ---------------------------------------------------------------------------
// Convenience factory
// ---------------------------------------------------------------------------

/**
 * Create a SatbillClient with the given options.
 *
 * @example
 * const billing = createBillingClient({
 *   baseUrl: process.env.SATBILL_URL!,
 *   apiKey: process.env.SATBILL_API_KEY,
 * });
 */
export function createBillingClient(options: SatbillClientOptions): SatbillClient {
  return new SatbillClient(options);
}
