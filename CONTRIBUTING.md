# Contributing

Thanks for helping. Bellwar is three projects in one repository:

| Folder | What | Check before a pull request |
|---|---|---|
| `contracts/` | Foundry, Solidity 0.8.28 | `forge build && forge test --no-match-path 'test/fork/*'` |
| `agent/` | Node + viem, the Bellringer | `pnpm typecheck && pnpm test` |
| `app/` | Next.js 16 on Cloudflare Workers | `pnpm lint && pnpm build` |

After changing a contract, run `node scripts/export-abi.mjs` so the app and agent ABIs stay in sync.

## Rules

- Never commit a private key, `.env` file or RPC key. Keys live in Foundry's keystore and Doppler.
- Every transaction the app or agent sends carries the Builder Code `bc_oke9n14n` (ERC-8021).
- A new launchpad is one `IArena` adapter plus a simulation script in `agent/scripts/` that proves a full launch.
- One change per pull request, with a clear description of what it does and how you tested it.

## Reporting security issues

Do not open a public issue. See [SECURITY.md](SECURITY.md).
