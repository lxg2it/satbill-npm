# Changelog

## [0.1.0] — 2026-03-15

Initial release.

- `SatbillClient` class with full satbill REST API coverage
- `createBillingClient()` factory function
- Complete type definitions mirroring satbill Rust types:
  - Account, Balance, Plan, Subscription, Transaction, DepositAddress, WalletStatus
  - AccessResult (granted/denied with typed reason)
- `charge()` convenience method for metered billing
- `checkAccess()` for feature-gated access control
- `SatbillError` typed error class
- Zero runtime dependencies
- ESM-only, requires Node.js >=18
