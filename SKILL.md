---
name: cow-mcp
description: CoW Protocol integration - MCP server for API interaction (quotes, orders, trades, auctions) plus brand guidelines (colors, typography). Use for trading operations, order management, or CoW-related design work.
license: MIT
---

# CoW Protocol Skill

Resources and MCP server for CoW Protocol integration.

## MCP Server

Provides tools for interacting with CoW Protocol's order book API.

### Token Tools

**cow_resolve_token** - Look up a token's contract address by symbol.
- Parameters: symbolOrAddress, network
- Returns: Address, name, decimals, chain ID

**cow_search_tokens** - Search for tokens by symbol or name.
- Parameters: query, network (optional)
- Returns: Up to 10 matching tokens

Uses the official CoW Protocol token list (same as CoW Swap).

### Order Tools

**cow_get_quote** - Get a price and fee quote for a potential trade.
- Parameters: network, sellToken, buyToken, kind (sell/buy), amount, from
- Returns: Estimated amounts, fees, expiration, order structure

**cow_get_order_status** - Check the current status of an order.
- Parameters: network, orderUid
- Returns: Status (open/fulfilled/cancelled/expired), fill percentage

**cow_get_order** - Get full details of an order.
- Parameters: network, orderUid
- Returns: Complete order data including tokens, amounts, signature

**cow_get_trades** - Fetch trade history for an address or order.
- Parameters: network, owner OR orderUid, limit, offset
- Returns: List of executed trades with tx hashes, amounts, timestamps

**cow_get_auction** - View current auction batch information.
- Parameters: network
- Returns: Auction ID, block number, orders in batch, token prices

### Order Signing (V2)

**cow_prepare_order** - Prepare an order for signing with EIP-712.

```bash
mcporter call 'cow.cow_prepare_order(
  sellToken: "WETH", 
  buyToken: "COW", 
  sellAmount: "4999930402468878446", 
  buyAmount: "45176837771689833271250", 
  feeAmount: "69597531121554", 
  validTo: 1773505708, 
  from: "0xYourAddress", 
  kind: "sell"
)'
```

Returns EIP-712 typed data JSON, foundry sign command, and curl command to submit.

**Workflow:**
1. Get quote with `cow_get_quote`
2. Prepare order with `cow_prepare_order`
3. Sign typed data with wallet
4. Submit signed order to CoW API

### Supported Networks

- `mainnet` - Ethereum
- `gnosis` - Gnosis Chain
- `arbitrum` - Arbitrum One
- `base` - Base
- `avalanche` - Avalanche
- `polygon` - Polygon
- `bnb` - BNB Chain
- `sepolia` - Sepolia testnet

### Configuration

Config file: `~/.openclaw/workspace/config/mcporter.json`

```json
{
  "mcpServers": {
    "cow": {
      "command": "node",
      "args": ["/home/daniel/.openclaw/workspace/skills/cow/dist/index.js"]
    }
  }
}
```

---

## Contract Addresses

### Core Contracts (same on all networks)

| Contract | Address |
|----------|---------|
| **Settlement** | `0x9008D19f58AAbD9eD0D60971565AA8510560ab41` |
| **Vault Relayer** | `0xC92E8bdf79f0507f65a392b0ab4667716BFE0110` |
| **Authenticator** | `0x2c4c28DDBdAc9C5E7055b4C863b72eA0149D8aFE` |

*Source: [cowprotocol/contracts](https://github.com/cowprotocol/contracts/blob/main/networks.json)*

### CoW Shed (varies by network)

| Network | Address |
|---------|---------|
| Mainnet | `0xa2704cf562ad418bf0453f4b662ebf6a2489ed88` |
| Gnosis | `0x62d3a7ff48f9ae1c28a9552a055482f8c63787f8` |
| Arbitrum | `0xa2704cf562ad418bf0453f4b662ebf6a2489ed88` |
| Base | `0xa2704cf562ad418bf0453f4b662ebf6a2489ed88` |
| Avalanche | `0xa2704cf562ad418bf0453f4b662ebf6a2489ed88` |
| Polygon | `0xa2704cf562ad418bf0453f4b662ebf6a2489ed88` |
| BNB | `0xa2704cf562ad418bf0453f4b662ebf6a2489ed88` |
| Sepolia | `0xa2704cf562ad418bf0453f4b662ebf6a2489ed88` |

*Source: [cowdao-grants/cow-shed](https://github.com/cowdao-grants/cow-shed)*

### Flash Loan Router (same on all networks)

| Contract | Address |
|----------|---------|
| **FlashLoanRouter** | `0x9da8b48441583a2b93e2ef8213aad0ec0b392c69` |
| **AaveBorrower** | `0x7d9C4DeE56933151Bc5C909cfe09DEf0d315CB4A` |

*Source: [cowprotocol/flash-loan-router](https://github.com/cowprotocol/flash-loan-router)*

### ETHflow (Mainnet + Gnosis only)

| Network | Address |
|---------|---------|
| Mainnet | `0x40A50cb06C312717AA359ef27c77c3544E1b4E91` |
| Gnosis | `0x40A50cb06C312717AA359ef27c77c3544E1b4E91` |

*Source: [cowprotocol/ethflowcontract](https://github.com/cowprotocol/ethflowcontract)*

### Hooks Trampoline (same on all networks)

| Contract | Address |
|----------|---------|
| **HooksTrampoline** | `0xD5D11Ee47E291CEa7Fc19B45793F1f65344B7F94` |

*Source: [cowprotocol/hooks-trampoline](https://github.com/cowprotocol/hooks-trampoline)*

### Wrapped Native Tokens

| Network | Token | Address |
|---------|-------|---------|
| Mainnet | WETH | `0xC02aaA39b223FE8D0A0e5C4F27eAD9083C756Cc2` |
| Gnosis | WXDAI | `0xe91D153E0b41518A2Ce8Dd3D7944Fa863463a97d` |
| Arbitrum | WETH | `0x82aF49447D8a07e3bd95Bd0285617597bf2b09B9` |
| Base | WETH | `0x4200000000000000000000000000000000000006` |
| Avalanche | WAVAX | `0xB31f66AA3C1e785363F0875A1B74E27b85FD66c7` |
| Polygon | WMATIC | `0x0d500B1d8E8eF31E21C99d1Db9A6444d3ADf1270` |
| BNB | WBNB | `0xbb4CdB9CBd36B01bD1cBaEBF2De08d9173bc095c` |
| Sepolia | WETH | `0xfFf997ec78a67EE664b5f73a48654A5f9742B38d` |

### Contract Descriptions

- **Settlement** - Core contract that executes trades. Orders are settled through this contract.
- **Vault Relayer** - Pulls tokens from user vaults (Balancer/Aave) for settlement.
- **Authenticator** - GPv2AllowListAuthentication proxy - manages which solvers can submit solutions.
- **ETHflow** - Allows native ETH trades (auto-wraps ETH to WETH on settlement). Only on Mainnet and Gnosis.
- **CoW Shed** - Smart contract wallet for advanced order types (TWAP, discretionary, etc.). Creates "sheds" for managing complex order flows.
- **Hooks Trampoline** - Enables pre/post-trade hooks (callbacks before/after settlement). Ensures hook reverts don't prevent settlements.
- **Flash Loan Router** - Provides flash loans for solver operations, enabling single-block arbitrage and liquidations.
- **AaveBorrower** - Integration contract for Aave flash loans.

---

## Repositories

| Repo | Description |
|------|-------------|
| [cowprotocol/contracts](https://github.com/cowprotocol/contracts) | Core GPv2 contracts (Settlement, Vault Relayer, Authenticator) |
| [cowprotocol/ethflowcontract](https://github.com/cowprotocol/ethflowcontract) | ETHflow - native ETH trading support |
| [cowprotocol/hooks-trampoline](https://github.com/cowprotocol/hooks-trampoline) | Hooks system for pre/post-trade callbacks |
| [cowprotocol/flash-loan-router](https://github.com/cowprotocol/flash-loan-router) | Flash loan infrastructure for solvers |
| [cowdao-grants/cow-shed](https://github.com/cowdao-grants/cow-shed) | CoW Shed - smart contract wallet for advanced orders |
| [cowprotocol/services](https://github.com/cowprotocol/services) | Backend services including solvers, API, order book |
| [cowprotocol/cowswap](https://github.com/cowprotocol/cowswap) | Frontend application for CoW Swap |

### Local Development

The `cowprotocol/services` repo includes a **playground** - a Docker Compose setup for simulating the entire CoW Protocol infrastructure locally:

```bash
cd services
docker-compose -f docker-compose.playground.yml up
```

Useful for:
- Testing solver integrations
- Debugging order flows
- Local development without mainnet/testnet

---

## Brand Guidelines

Use these colors for any CoW-related diagrams, presentations, or visuals.

### Gray/Neutral
| Shade | Hex | Usage |
|-------|-----|-------|
| 900 | `#080606` | Darkest text, primary backgrounds |
| 800 | `#23191A` | Dark backgrounds |
| 700 | `#382E2E` | Secondary dark elements |
| 600 | `#504444` | Muted text |
| 500 | `#686B5B` | Neutral midtones |
| 400 | `#827474` | Subtle borders |
| 300 | `#9C8D8D` | Light separators |
| 200 | `#B8A7A7` | Light backgrounds |
| 100 | `#D4C3C2` | Very light fills |
| 50 | `#F0DEDE` | Subtle highlights |
| 25 | `#FFEDEC` | Near-white backgrounds |
| 0 | `#FFFFFF` | Pure white |

### Purple (Primary Brand)
| Shade | Hex | Usage |
|-------|-----|-------|
| 900 | `#34005F` | Darkest purple |
| 800 | `#490072` | Deep purple |
| 700 | `#68018E` | Strong purple |
| 600 | `#8702AA` | Medium-dark |
| 500 | `#AD02C6` | **Primary brand color** |
| 400 | `#D438DC` | Bright accents |
| 300 | `#ED00E9` | Vibrant highlights |
| 200 | `#F998EE` | Light purple |
| 100 | `#FCCAF2` | Soft pink-purple |

### Green (Success/Growth)
| Shade | Hex | Usage |
|-------|-----|-------|
| 900 | `#194D05` | Darkest green |
| 800 | `#1E5C06` | Dark green |
| 700 | `#2B6F0B` | Forest green |
| 600 | `#498A13` | Medium green |
| 500 | `#55A51A` | **Primary green** |
| 400 | `#6FC825` | Bright green |
| 300 | `#9BD955` | Light green |
| 200 | `#BCEC79` | Pale green |
| 100 | `#DCF8A7` | Very light green |

### Blue (Trust/Info)
| Shade | Hex | Usage |
|-------|-----|-------|
| 900 | `#012F7A` | Darkest blue |
| 800 | `#004293` | Dark blue |
| 700 | `#005EB7` | Strong blue |
| 600 | `#007CD8` | Medium blue |
| 500 | `#00A1FF` | **Primary blue** |
| 400 | `#3FC4FF` | Bright blue |
| 300 | `#65D9FF` | Light blue |
| 200 | `#99ECFF` | Pale blue |
| 100 | `#CCF8FF` | Very light blue |

### Red/Orange (Alerts/Action)
| Shade | Hex | Usage |
|-------|-----|-------|
| 900 | `#718408` | Darkest |
| 800 | `#889805` | Dark |
| 700 | `#A91808` | Strong red |
| 600 | `#CA2C0C` | Medium red |
| 500 | `#EC4612` | **Primary orange** |
| 400 | `#F37F4A` | Bright orange |
| 300 | `#F9A36F` | Light orange |
| 200 | `#FDC99F` | Pale orange |
| 100 | `#FEE7CF` | Very light orange |

### Yellow/Olive (Warning/Highlight)
| Shade | Hex | Usage |
|-------|-----|-------|
| 900 | `#544003` | Darkest |
| 800 | `#746500` | Dark olive |
| 700 | `#AE8D68` | Muted gold |
| 600 | `#D6AC19` | Medium gold |
| 500 | `#F7DD4E` | **Primary yellow** |
| 400 | `#FBE872` | Bright yellow |
| 300 | `#F2CD16` | Golden |
| 200 | `#FDF3A1` | Pale yellow |
| 100 | `#FEF9D0` | Very light yellow |

### Pink/Rose (Accent)
| Shade | Hex | Usage |
|-------|-----|-------|
| 900 | `#750543` | Darkest |
| 800 | `#8D0746` | Dark pink |
| 700 | `#AF0E49` | Strong pink |
| 600 | `#D11347` | Medium pink |
| 500 | `#F41C43` | **Primary pink** |
| 400 | `#F85266` | Bright pink |
| 300 | `#FB7675` | Light pink |
| 200 | `#FDADA3` | Pale pink |
| 100 | `#FEDAD2` | Very light pink |

### Typography

- **Primary font:** Poppins (Normal for body, Bold for headings)
- **Monospace:** For code/technical content

### Usage in Graphviz

```
fontname="Poppins"
```

Color scheme mapping:
- **System/Foundation:** Purple palette
- **Workspace/Config:** Green palette
- **Session/Runtime:** Blue palette
- **Memory/State:** Pink/Rose palette
- **Alerts/Actions:** Red/Orange palette
- **Backgrounds:** Gray neutral palette
