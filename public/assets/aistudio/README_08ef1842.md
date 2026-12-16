# DOT Suite

The central application hub for the DOT ecosystem — connecting users to DOT-owned applications, verified platform releases, shared DOT Identity architecture, and the DOT Connect integration layer.

## Scope (V1)

- **Central Application Hub:** Discover, search, inspect, open, and download official DOT applications with accurate availability states (`Available`, `Available on web`, `Android available`, `Coming soon`, `In development`, `Temporarily unavailable`).
- **Live Published Applications:**
  - **Ping by DOT** — Live Web App (PWA) at `https://www.justping.cv/app` + verified signed Android release APK (`v1.0.0-b1`, SHA-256 verified) preserving direct `justping.cv` distribution.
  - **Build by DOT** — Live Web Platform at `https://www.dotlive.cv`.
- **Ecosystem Catalogue:** Transparent roadmap visibility for Pay by DOT, Music by DOT, RYDE by DOT, Warehouse by DOT, Trade by DOT, Play by DOT, and FINDR without fabricating releases or availability.
- **DOT Connect v1:** Documented and schema-enforced internal API contracts (A–F) and cross-product boundaries (`Ping + Pay`, `Ping + Build`, `Ping + Music`) preserving strict backend, database, and security isolation between products.
- **Shared DOT Identity Architecture:** Unified account & consent architecture ready to connect to a canonical DOT Identity Provider without creating a competing auth store.
- **Scope Boundary:** DOT Suite distributes DOT-owned applications only. Third-party publishing belongs to the future **DOT Store** initiative and is intentionally excluded from V1.

## Documentation

- [Discovery & Infrastructure Inventory](./docs/DISCOVERY_INVENTORY.md)
- [DOT Connect v1 Integration Architecture](./docs/DOT_CONNECT_ARCHITECTURE.md)
- [Shared DOT Identity Architecture](./docs/DOT_IDENTITY_ARCHITECTURE.md)

## Development

```bash
npm install
npm run dev
npm run typecheck
npm run lint
npm test
npm run build
```
