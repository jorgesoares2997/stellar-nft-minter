# React + TypeScript + Vite

This template provides a minimal setup to get React working in Vite with HMR and some ESLint rules.

Currently, two official plugins are available:

- [@vitejs/plugin-react](https://github.com/vitejs/vite-plugin-react/blob/main/packages/plugin-react) uses [Oxc](https://oxc.rs)
- [@vitejs/plugin-react-swc](https://github.com/vitejs/vite-plugin-react/blob/main/packages/plugin-react-swc) uses [SWC](https://swc.rs/)

## React Compiler

The React Compiler is not enabled on this template because of its impact on dev & build performances. To add it, see [this documentation](https://react.dev/learn/react-compiler/installation).

## Expanding the ESLint configuration

If you are developing a production application, we recommend updating the configuration to enable type-aware lint rules:

```js
export default defineConfig([
  globalIgnores(['dist']),
  {
    files: ['**/*.{ts,tsx}'],
    extends: [
      // Other configs...

      // Remove tseslint.configs.recommended and replace with this
      tseslint.configs.recommendedTypeChecked,
      // Alternatively, use this for stricter rules
      tseslint.configs.strictTypeChecked,
      // Optionally, add this for stylistic rules
      tseslint.configs.stylisticTypeChecked,

      // Other configs...
    ],
    languageOptions: {
      parserOptions: {
        project: ['./tsconfig.node.json', './tsconfig.app.json'],
        tsconfigRootDir: import.meta.dirname,
      },
      // other options...
    },
  },
])
```

# Stellar NFT Minter (Soroban) · Portfolio Project

Mint a simple NFT with on-chain metadata and a live status UI on **Stellar Testnet**.

## Includes

- Multi-wallet integration via `@creit.tech/stellar-wallets-kit`
- Soroban contract read/write from the frontend (metadata + latest minted status)
- Transaction status UX (`pending / success / failed`)
- Real-time-ish state sync (polling contract + recent contract events)
- Handles wallet errors:
  - `WALLET_NOT_FOUND`
  - `WALLET_REJECTED`
  - `INSUFFICIENT_BALANCE`

## Setup

```bash
cd stellar-nft-minter
cp .env.example .env.local
npm install
npm run dev
```

Set env vars in `.env.local`:

```env
VITE_SOROBAN_RPC_URL=https://soroban-testnet.stellar.org
VITE_CONTRACT_ID=C...your_deployed_contract_id...
```

## Deploy Contract (Testnet)

### WASM targets + Stellar CLI

```bash
brew install stellar-cli
rustup target add wasm32v1-none
rustup target add wasm32-unknown-unknown
```

### Build WASM

```bash
cd contract
stellar contract build
```

### Deploy

```bash
stellar contract deploy \
  --wasm target/wasm32v1-none/release/nft_minter_contract.wasm \
  --source-account deployer \
  --network testnet
```

Copy the returned `C...` contract id into `VITE_CONTRACT_ID`.

### Initialize

```bash
stellar contract invoke \
  --id YOUR_CONTRACT_ID \
  --source-account deployer \
  --network testnet \
  -- \
  init \
  --admin YOUR_PUBLIC_KEY
```

## Test (end-to-end)

1. Connect wallet.
2. Enter `Name` and `URI`.
3. Click `Mint NFT`.
4. Confirm tx in wallet.
5. Verify:
   - Transaction status updates
   - Latest NFT card updates
   - Recent events list shows activity

You can also install [eslint-plugin-react-x](https://github.com/Rel1cx/eslint-react/tree/main/packages/plugins/eslint-plugin-react-x) and [eslint-plugin-react-dom](https://github.com/Rel1cx/eslint-react/tree/main/packages/plugins/eslint-plugin-react-dom) for React-specific lint rules:

```js
// eslint.config.js
import reactX from 'eslint-plugin-react-x'
import reactDom from 'eslint-plugin-react-dom'

export default defineConfig([
  globalIgnores(['dist']),
  {
    files: ['**/*.{ts,tsx}'],
    extends: [
      // Other configs...
      // Enable lint rules for React
      reactX.configs['recommended-typescript'],
      // Enable lint rules for React DOM
      reactDom.configs.recommended,
    ],
    languageOptions: {
      parserOptions: {
        project: ['./tsconfig.node.json', './tsconfig.app.json'],
        tsconfigRootDir: import.meta.dirname,
      },
      // other options...
    },
  },
])
```
