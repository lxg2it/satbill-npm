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
export class SatbillError extends Error {
    code;
    status;
    constructor(message, code, status) {
        super(message);
        this.code = code;
        this.status = status;
        this.name = 'SatbillError';
    }
}
export class SatbillClient {
    baseUrl;
    headers;
    fetch;
    constructor(options) {
        this.baseUrl = options.baseUrl.replace(/\/$/, '');
        this.headers = {
            'Content-Type': 'application/json',
            ...(options.apiKey ? { Authorization: `Bearer ${options.apiKey}` } : {}),
        };
        this.fetch = options.fetch ?? globalThis.fetch;
    }
    // -------------------------------------------------------------------------
    // Internal helpers
    // -------------------------------------------------------------------------
    async request(method, path, body) {
        const url = `${this.baseUrl}${path}`;
        const res = await this.fetch(url, {
            method,
            headers: this.headers,
            body: body !== undefined ? JSON.stringify(body) : undefined,
        });
        if (!res.ok) {
            const errorBody = await res.json().catch(() => ({ error: 'Unknown error', code: 'unknown' }));
            throw new SatbillError(errorBody.error ?? 'Request failed', errorBody.code ?? 'unknown', res.status);
        }
        // 204 No Content
        if (res.status === 204)
            return undefined;
        return res.json();
    }
    get(path) {
        return this.request('GET', path);
    }
    post(path, body) {
        return this.request('POST', path, body);
    }
    delete(path) {
        return this.request('DELETE', path);
    }
    // -------------------------------------------------------------------------
    // Health
    // -------------------------------------------------------------------------
    async health() {
        return this.get('/health');
    }
    // -------------------------------------------------------------------------
    // Accounts
    // -------------------------------------------------------------------------
    async createAccount(req) {
        return this.post('/accounts', req);
    }
    async getAccount(accountId) {
        return this.get(`/accounts/${accountId}`);
    }
    async getBalance(accountId) {
        return this.get(`/accounts/${accountId}/balance`);
    }
    async deposit(accountId, req) {
        return this.post(`/accounts/${accountId}/deposit`, req);
    }
    async withdraw(accountId, req) {
        return this.post(`/accounts/${accountId}/withdraw`, req);
    }
    /**
     * Deduct satoshis from an account balance.
     * Use this for metered billing: charge per-token, per-request, etc.
     *
     * @example
     * // Charge 1 sat per 1000 tokens used
     * await billing.charge(accountId, Math.ceil(tokensUsed / 1000), 'api.usage');
     */
    async charge(accountId, amountSats, description) {
        return this.post(`/accounts/${accountId}/deposit`, {
            amountSats: -amountSats,
            reference: description,
        });
    }
    async getTransactions(accountId, limit) {
        const query = limit !== undefined ? `?limit=${limit}` : '';
        return this.get(`/accounts/${accountId}/transactions${query}`);
    }
    // -------------------------------------------------------------------------
    // Deposit addresses (on-chain Bitcoin)
    // -------------------------------------------------------------------------
    async getDepositAddress(accountId) {
        return this.post(`/accounts/${accountId}/deposit-address`);
    }
    // -------------------------------------------------------------------------
    // Plans
    // -------------------------------------------------------------------------
    async createPlan(req) {
        return this.post('/plans', req);
    }
    async listPlans() {
        return this.get('/plans');
    }
    // -------------------------------------------------------------------------
    // Subscriptions
    // -------------------------------------------------------------------------
    async subscribe(req) {
        return this.post('/subscriptions', req);
    }
    async cancelSubscription(subscriptionId) {
        return this.delete(`/subscriptions/${subscriptionId}`);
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
    async checkAccess(accountId, feature) {
        return this.get(`/access/${accountId}/${feature}`);
    }
    // -------------------------------------------------------------------------
    // Wallet (on-chain sync status)
    // -------------------------------------------------------------------------
    async getWalletStatus() {
        return this.get('/wallet/status');
    }
    async triggerWalletSync() {
        return this.post('/wallet/sync');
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
export function createBillingClient(options) {
    return new SatbillClient(options);
}
//# sourceMappingURL=index.js.map