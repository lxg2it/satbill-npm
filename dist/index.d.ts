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
    available: number;
    pending: number;
    reserved: number;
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
export type TransactionType = 'Deposit' | 'Withdrawal' | 'SubscriptionCharge' | 'ManualCharge' | 'Refund';
export interface Transaction {
    id: string;
    accountId: AccountId;
    transactionType: TransactionType;
    amount: number;
    description: string;
    reference?: string;
    createdAt: string;
}
export type AccessGranted = {
    granted: true;
    features: string[];
};
export type AccessDenied = {
    granted: false;
    reason: 'NoActiveSubscription' | 'SubscriptionExpired' | 'FeatureNotIncluded' | 'InsufficientBalance' | 'AccountSuspended';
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
/** A minimal fetch-compatible function signature. */
export type FetchFunction = (input: string, init?: {
    method?: string;
    headers?: Record<string, string>;
    body?: string | undefined;
}) => Promise<{
    ok: boolean;
    status: number;
    json(): Promise<unknown>;
}>;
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
export interface SatbillClientOptions {
    /** Base URL of the satbill REST API. e.g. 'http://localhost:8080' */
    baseUrl: string;
    /** Optional API key for protected endpoints. */
    apiKey?: string;
    /** Fetch implementation to use (useful for testing or Node.js <18). */
    fetch?: FetchFunction;
}
export declare class SatbillError extends Error {
    readonly code: string;
    readonly status: number;
    constructor(message: string, code: string, status: number);
}
export declare class SatbillClient {
    private readonly baseUrl;
    private readonly headers;
    private readonly fetch;
    constructor(options: SatbillClientOptions);
    private request;
    private get;
    private post;
    private delete;
    health(): Promise<{
        status: string;
        version: string;
    }>;
    createAccount(req: CreateAccountRequest): Promise<Account>;
    getAccount(accountId: AccountId): Promise<Account>;
    getBalance(accountId: AccountId): Promise<Balance>;
    deposit(accountId: AccountId, req: DepositRequest): Promise<Transaction>;
    withdraw(accountId: AccountId, req: WithdrawRequest): Promise<Transaction>;
    /**
     * Deduct satoshis from an account balance.
     * Use this for metered billing: charge per-token, per-request, etc.
     *
     * @example
     * // Charge 1 sat per 1000 tokens used
     * await billing.charge(accountId, Math.ceil(tokensUsed / 1000), 'api.usage');
     */
    charge(accountId: AccountId, amountSats: number, description: string): Promise<Transaction>;
    getTransactions(accountId: AccountId, limit?: number): Promise<Transaction[]>;
    getDepositAddress(accountId: AccountId): Promise<DepositAddress>;
    createPlan(req: CreatePlanRequest): Promise<Plan>;
    listPlans(): Promise<Plan[]>;
    subscribe(req: SubscribeRequest): Promise<Subscription>;
    cancelSubscription(subscriptionId: SubscriptionId): Promise<void>;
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
    checkAccess(accountId: AccountId, feature: string): Promise<AccessResult>;
    getWalletStatus(): Promise<WalletStatus>;
    triggerWalletSync(): Promise<{
        synced: boolean;
    }>;
}
/**
 * Create a SatbillClient with the given options.
 *
 * @example
 * const billing = createBillingClient({
 *   baseUrl: process.env.SATBILL_URL!,
 *   apiKey: process.env.SATBILL_API_KEY,
 * });
 */
export declare function createBillingClient(options: SatbillClientOptions): SatbillClient;
//# sourceMappingURL=index.d.ts.map