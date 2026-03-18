#!/usr/bin/env node
/**
 * MCP Server for CoW Protocol.
 *
 * Provides tools to interact with CoW Protocol's order book API:
 * - Get quotes for trades
 * - Check order status
 * - Fetch trade history
 * - View auction information
 * - Resolve token symbols to addresses
 */

import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { z } from "zod";
import { makeApiRequest, handleApiError } from "./services/api.js";
import { resolveToken, searchTokens } from "./services/tokens.js";
import { Network, DEFAULT_NETWORK, CHARACTER_LIMIT } from "./constants.js";

// Create MCP server instance
const server = new McpServer({
  name: "cow-mcp-server",
  version: "1.0.0"
});

// ─────────────────────────────────────────────────────────────────────────────
// Tool: cow_resolve_token
// ─────────────────────────────────────────────────────────────────────────────

const ResolveTokenSchema = z.object({
  symbolOrAddress: z.string()
    .describe("Token symbol (e.g., 'USDC', 'COW', 'WETH') or contract address"),
  network: z.enum(["mainnet", "gnosis", "arbitrum", "base", "avalanche", "polygon", "bnb", "sepolia"])
    .default("mainnet")
    .describe("The network to search on"),
}).strict();

server.registerTool(
  "cow_resolve_token",
  {
    title: "Resolve Token Symbol to Address",
    description: `Look up a token's contract address by its symbol on a specific network.

This is useful when you know the token symbol but not the address.

Args:
  - symbolOrAddress: Token symbol (e.g., 'USDC', 'WETH', 'COW') or an address (returns info if found)
  - network: The blockchain network

Returns:
  - Token address
  - Symbol and name
  - Decimals
  - Chain ID`,
    inputSchema: ResolveTokenSchema,
    annotations: {
      readOnlyHint: true,
      destructiveHint: false,
      idempotentHint: true,
      openWorldHint: true,
    },
  },
  async (params) => {
    try {
      const { symbolOrAddress, network } = params;
      
      const token = await resolveToken(symbolOrAddress, network as Network);
      
      if (!token) {
        return {
          content: [{
            type: "text",
            text: `Token "${symbolOrAddress}" not found on ${network}.\n\nTry searching with cow_search_tokens to find the correct symbol.`,
          }],
        };
      }
      
      const output = {
        network,
        address: token.address,
        symbol: token.symbol,
        name: token.name,
        decimals: token.decimals,
        chainId: token.chainId,
      };
      
      const textContent = [
        `# Token: ${token.symbol}`,
        ``,
        `- **Address**: ${token.address}`,
        `- **Name**: ${token.name}`,
        `- **Network**: ${network} (Chain ID: ${token.chainId})`,
        `- **Decimals**: ${token.decimals}`,
      ].join("\n");
      
      return {
        content: [{ type: "text", text: textContent }],
        structuredContent: output,
      };
    } catch (error) {
      return {
        content: [{ type: "text", text: handleApiError(error) }],
      };
    }
  }
);

// ─────────────────────────────────────────────────────────────────────────────
// Tool: cow_search_tokens
// ─────────────────────────────────────────────────────────────────────────────

const SearchTokensSchema = z.object({
  query: z.string()
    .min(1)
    .describe("Search query (symbol or name)"),
  network: z.enum(["mainnet", "gnosis", "arbitrum", "base", "avalanche", "polygon", "bnb", "sepolia"])
    .optional()
    .describe("Optional network filter"),
}).strict();

server.registerTool(
  "cow_search_tokens",
  {
    title: "Search for Tokens",
    description: `Search for tokens by symbol or name across networks.

Args:
  - query: Search string (e.g., 'USDC', 'cow', 'wrapped')
  - network: Optional network filter

Returns up to 10 matching tokens with addresses and metadata.`,
    inputSchema: SearchTokensSchema,
    annotations: {
      readOnlyHint: true,
      destructiveHint: false,
      idempotentHint: true,
      openWorldHint: true,
    },
  },
  async (params) => {
    try {
      const { query, network } = params;
      
      const tokens = await searchTokens(query, network as Network | undefined);
      
      if (tokens.length === 0) {
        return {
          content: [{
            type: "text",
            text: `No tokens found matching "${query}".`,
          }],
        };
      }
      
      const output = {
        query,
        network: network || "all",
        count: tokens.length,
        tokens: tokens.map(t => ({
          address: t.address,
          symbol: t.symbol,
          name: t.name,
          decimals: t.decimals,
          chainId: t.chainId,
        })),
      };
      
      const textContent = [
        `# Token Search: "${query}"`,
        ``,
        `Found ${tokens.length} tokens${network ? ` on ${network}` : ""}`,
        ``,
        ...tokens.map((t, i) => [
          `## ${i + 1}. ${t.symbol}`,
          `- **Address**: ${t.address}`,
          `- **Name**: ${t.name}`,
          `- **Chain ID**: ${t.chainId}`,
          `- **Decimals**: ${t.decimals}`,
          ``,
        ].join("\n")),
      ].join("\n");
      
      return {
        content: [{ type: "text", text: textContent }],
        structuredContent: output,
      };
    } catch (error) {
      return {
        content: [{ type: "text", text: handleApiError(error) }],
      };
    }
  }
);

// ─────────────────────────────────────────────────────────────────────────────
// Tool: cow_get_quote
// ─────────────────────────────────────────────────────────────────────────────

const GetQuoteSchema = z.object({
  network: z.enum(["mainnet", "gnosis", "arbitrum", "base", "avalanche", "polygon", "bnb", "sepolia"])
    .default("mainnet")
    .describe("The network to get a quote on"),
  sellToken: z.string()
    .describe("The token to sell (address or symbol like 'WETH', 'USDC')"),
  buyToken: z.string()
    .describe("The token to buy (address or symbol like 'USDC', 'COW')"),
  kind: z.enum(["sell", "buy"])
    .describe("Order kind: 'sell' for exact sell amount, 'buy' for exact buy amount"),
  amount: z.string()
    .describe("The amount in wei (as string). For 'sell' this is sellAmount, for 'buy' this is buyAmount"),
  from: z.string()
    .regex(/^0x[a-fA-F0-9]{40}$/, "Must be a valid Ethereum address")
    .describe("The address that would create the order (used for simulation)"),
  receiver: z.string()
    .regex(/^0x[a-fA-F0-9]{40}$/, "Must be a valid Ethereum address")
    .optional()
    .describe("Optional receiver address for the bought tokens"),
  partiallyFillable: z.boolean()
    .default(false)
    .describe("Whether the order can be partially filled"),
  slippageBps: z.number()
    .int()
    .min(0)
    .max(10000)
    .optional()
    .describe("Slippage tolerance in basis points (e.g., 50 = 0.5%)"),
}).strict();

server.registerTool(
  "cow_get_quote",
  {
    title: "Get CoW Protocol Quote",
    description: `Get a price and fee quote for a potential trade on CoW Protocol.

This returns the estimated amounts, fees, and a prepared order structure that can be signed and submitted.

Args:
  - network: The blockchain network (mainnet, gnosis, arbitrum, base, avalanche, polygon, bnb, sepolia)
  - sellToken: Token to sell (address or symbol like 'WETH')
  - buyToken: Token to buy (address or symbol like 'USDC')
  - kind: 'sell' for market sell (exact sell amount), 'buy' for market buy (exact buy amount)
  - amount: The amount in wei as a string
  - from: The trader's address (used for balance/allowance simulation)
  - receiver: Optional address to receive bought tokens (defaults to 'from')
  - partiallyFillable: Whether the order can be partially filled (default: false)
  - slippageBps: Optional slippage tolerance in basis points

Returns the quoted order with:
  - sellAmount, buyAmount, feeAmount
  - expiration timestamp
  - quote ID for tracking
  - Whether the quote was verified via simulation`,
    inputSchema: GetQuoteSchema,
    annotations: {
      readOnlyHint: true,
      destructiveHint: false,
      idempotentHint: false,
      openWorldHint: true,
    },
  },
  async (params) => {
    try {
      const { network, sellToken, buyToken, kind, amount, from, receiver, partiallyFillable, slippageBps } = params;
      
      // Resolve token symbols to addresses
      const sellTokenInfo = await resolveToken(sellToken, network as Network);
      const buyTokenInfo = await resolveToken(buyToken, network as Network);
      
      if (!sellTokenInfo) {
        return {
          content: [{ type: "text", text: `Unknown sell token: ${sellToken}. Use cow_search_tokens to find the correct symbol or provide the address directly.` }],
        };
      }
      
      if (!buyTokenInfo) {
        return {
          content: [{ type: "text", text: `Unknown buy token: ${buyToken}. Use cow_search_tokens to find the correct symbol or provide the address directly.` }],
        };
      }
      
      const requestBody: Record<string, unknown> = {
        sellToken: sellTokenInfo.address,
        buyToken: buyTokenInfo.address,
        from,
        kind,
        partiallyFillable,
        priceQuality: "verified",
      };
      
      if (receiver) {
        requestBody.receiver = receiver;
      }
      
      // Set amount based on kind
      if (kind === "sell") {
        requestBody.sellAmountBeforeFee = amount;
      } else {
        requestBody.buyAmountAfterFee = amount;
      }
      
      if (slippageBps !== undefined) {
        requestBody.slippageBps = slippageBps;
      }
      
      const data = await makeApiRequest<{
        quote: {
          sellToken: string;
          buyToken: string;
          receiver?: string;
          sellAmount: string;
          buyAmount: string;
          validTo: number;
          appData: string;
          feeAmount: string;
          kind: string;
          partiallyFillable: boolean;
          sellTokenBalance: string;
          buyTokenBalance: string;
        };
        from: string;
        expiration: string;
        id: number;
        verified: boolean;
        protocolFeeBps?: string;
      }>(network as Network, "/api/v1/quote", "POST", requestBody);
      
      const output = {
        network,
        sellToken: { symbol: sellTokenInfo.symbol, address: sellTokenInfo.address },
        buyToken: { symbol: buyTokenInfo.symbol, address: buyTokenInfo.address },
        quote: {
          sellAmount: data.quote.sellAmount,
          buyAmount: data.quote.buyAmount,
          feeAmount: data.quote.feeAmount,
          validTo: data.quote.validTo,
          kind: data.quote.kind,
          partiallyFillable: data.quote.partiallyFillable,
        },
        from: data.from,
        expiration: data.expiration,
        quoteId: data.id,
        verified: data.verified,
        protocolFeeBps: data.protocolFeeBps,
      };
      
      const textContent = [
        `# CoW Protocol Quote`,
        ``,
        `**Network**: ${network}`,
        `**Pair**: ${sellTokenInfo.symbol} → ${buyTokenInfo.symbol}`,
        `**Kind**: ${kind}`,
        ``,
        `## Amounts`,
        `- **Sell**: ${data.quote.sellAmount} wei (${sellTokenInfo.symbol})`,
        `- **Buy**: ${data.quote.buyAmount} wei (${buyTokenInfo.symbol})`,
        `- **Fee**: ${data.quote.feeAmount} wei`,
        `- **Protocol Fee**: ${data.protocolFeeBps || "0"} bps`,
        ``,
        `## Details`,
        `- **Verified**: ${data.verified ? "✅" : "❌"}`,
        `- **Expires**: ${data.expiration}`,
        `- **Quote ID**: ${data.id}`,
      ].join("\n");
      
      return {
        content: [{ type: "text", text: textContent }],
        structuredContent: output,
      };
    } catch (error) {
      return {
        content: [{ type: "text", text: handleApiError(error) }],
      };
    }
  }
);

// ─────────────────────────────────────────────────────────────────────────────
// Tool: cow_get_order_status
// ─────────────────────────────────────────────────────────────────────────────

const GetOrderStatusSchema = z.object({
  network: z.enum(["mainnet", "gnosis", "arbitrum", "base", "avalanche", "polygon", "bnb", "sepolia"])
    .default("mainnet")
    .describe("The network the order is on"),
  orderUid: z.string()
    .describe("The order UID (unique identifier)"),
}).strict();

server.registerTool(
  "cow_get_order_status",
  {
    title: "Get CoW Order Status",
    description: `Get the current status of an order on CoW Protocol.

Args:
  - network: The blockchain network
  - orderUid: The unique order identifier

Returns the order status which can be:
  - presignaturePending: Order is waiting for on-chain signature
  - open: Order is active and waiting to be matched
  - fulfilled: Order has been completely filled
  - cancelled: Order has been cancelled
  - expired: Order has expired`,
    inputSchema: GetOrderStatusSchema,
    annotations: {
      readOnlyHint: true,
      destructiveHint: false,
      idempotentHint: true,
      openWorldHint: true,
    },
  },
  async (params) => {
    try {
      const { network, orderUid } = params;
      
      const data = await makeApiRequest<{
        status: string;
        sellAmount: string;
        buyAmount: string;
        feeAmount: string;
        executedSellAmount: string;
        executedBuyAmount: string;
        executedFeeAmount: string;
        invalidated: boolean;
        creationDate: string;
        owner: string;
      }>(network as Network, `/api/v1/orders/${orderUid}/status`, "GET");
      
      const output = {
        network,
        orderUid,
        status: data.status,
        sellAmount: data.sellAmount,
        buyAmount: data.buyAmount,
        feeAmount: data.feeAmount,
        executedSellAmount: data.executedSellAmount,
        executedBuyAmount: data.executedBuyAmount,
        executedFeeAmount: data.executedFeeAmount,
        invalidated: data.invalidated,
        creationDate: data.creationDate,
        owner: data.owner,
      };
      
      const filledPercent = BigInt(data.sellAmount) > 0n
        ? (BigInt(data.executedSellAmount) * 100n) / BigInt(data.sellAmount)
        : 0n;
      
      const textContent = [
        `# Order Status`,
        ``,
        `**Order UID**: ${orderUid}`,
        `**Network**: ${network}`,
        `**Status**: ${data.status}`,
        `**Invalidated**: ${data.invalidated ? "Yes" : "No"}`,
        ``,
        `## Fill Progress`,
        `- **Filled**: ${filledPercent}%`,
        `- **Executed Sell**: ${data.executedSellAmount} wei`,
        `- **Executed Buy**: ${data.executedBuyAmount} wei`,
        ``,
        `## Order Details`,
        `- **Owner**: ${data.owner}`,
        `- **Created**: ${data.creationDate}`,
      ].join("\n");
      
      return {
        content: [{ type: "text", text: textContent }],
        structuredContent: output,
      };
    } catch (error) {
      return {
        content: [{ type: "text", text: handleApiError(error) }],
      };
    }
  }
);

// ─────────────────────────────────────────────────────────────────────────────
// Tool: cow_get_trades
// ─────────────────────────────────────────────────────────────────────────────

const GetTradesSchema = z.object({
  network: z.enum(["mainnet", "gnosis", "arbitrum", "base", "avalanche", "polygon", "bnb", "sepolia"])
    .default("mainnet")
    .describe("The network to query trades on"),
  owner: z.string()
    .regex(/^0x[a-fA-F0-9]{40}$/, "Must be a valid Ethereum address")
    .optional()
    .describe("The address that created the trades"),
  orderUid: z.string()
    .optional()
    .describe("Filter by specific order UID"),
  limit: z.number()
    .int()
    .min(1)
    .max(100)
    .default(20)
    .describe("Maximum number of trades to return"),
  offset: z.number()
    .int()
    .min(0)
    .default(0)
    .describe("Number of trades to skip for pagination"),
}).strict().refine(
  data => data.owner || data.orderUid,
  { message: "Either 'owner' or 'orderUid' must be provided" }
);

server.registerTool(
  "cow_get_trades",
  {
    title: "Get CoW Trade History",
    description: `Get trade history for an address or order on CoW Protocol.

Args:
  - network: The blockchain network
  - owner: The address to fetch trades for (optional if orderUid provided)
  - orderUid: Filter trades by specific order (optional if owner provided)
  - limit: Maximum number of trades to return (1-100, default 20)
  - offset: Pagination offset (default 0)

Note: Either owner or orderUid must be provided, but not both.

Returns a list of executed trades with:
  - Transaction hash
  - Sell/buy amounts and tokens
  - Block number and timestamp`,
    inputSchema: GetTradesSchema,
    annotations: {
      readOnlyHint: true,
      destructiveHint: false,
      idempotentHint: true,
      openWorldHint: true,
    },
  },
  async (params) => {
    try {
      const { network, owner, orderUid, limit, offset } = params;
      
      const queryParams = new URLSearchParams();
      if (owner) queryParams.set("owner", owner);
      if (orderUid) queryParams.set("orderUid", orderUid);
      queryParams.set("limit", String(limit));
      queryParams.set("offset", String(offset));
      
      const data = await makeApiRequest<Array<{
        txHash: string;
        owner: string;
        sellToken: string;
        buyToken: string;
        sellAmount: string;
        buyAmount: string;
        feeAmount: string;
        orderUid: string;
        blockNumber: number;
        logIndex: number;
        executionTime: string;
      }>>(network as Network, `/api/v1/trades?${queryParams}`, "GET");
      
      const trades = data || [];
      
      const output = {
        network,
        count: trades.length,
        offset,
        trades: trades.map(trade => ({
          txHash: trade.txHash,
          owner: trade.owner,
          sellToken: trade.sellToken,
          buyToken: trade.buyToken,
          sellAmount: trade.sellAmount,
          buyAmount: trade.buyAmount,
          feeAmount: trade.feeAmount,
          orderUid: trade.orderUid,
          blockNumber: trade.blockNumber,
          executionTime: trade.executionTime,
        })),
      };
      
      const textContent = [
        `# Trade History`,
        ``,
        `**Network**: ${network}`,
        `**Total**: ${trades.length} trades`,
        ``,
        ...trades.map((trade, i) => [
          `## Trade ${offset + i + 1}`,
          `- **Tx**: ${trade.txHash}`,
          `- **Pair**: ${trade.sellToken.slice(0, 8)}... → ${trade.buyToken.slice(0, 8)}...`,
          `- **Sell**: ${trade.sellAmount} wei`,
          `- **Buy**: ${trade.buyAmount} wei`,
          `- **Fee**: ${trade.feeAmount} wei`,
          `- **Block**: ${trade.blockNumber}`,
          `- **Time**: ${trade.executionTime}`,
          ``,
        ].join("\n")),
      ].join("\n");
      
      return {
        content: [{ type: "text", text: textContent.slice(0, CHARACTER_LIMIT) }],
        structuredContent: output,
      };
    } catch (error) {
      return {
        content: [{ type: "text", text: handleApiError(error) }],
      };
    }
  }
);

// ─────────────────────────────────────────────────────────────────────────────
// Tool: cow_get_auction
// ─────────────────────────────────────────────────────────────────────────────

const GetAuctionSchema = z.object({
  network: z.enum(["mainnet", "gnosis", "arbitrum", "base", "avalanche", "polygon", "bnb", "sepolia"])
    .default("mainnet")
    .describe("The network to get auction info for"),
}).strict();

server.registerTool(
  "cow_get_auction",
  {
    title: "Get Current CoW Auction",
    description: `Get information about the current auction batch on CoW Protocol.

CoW Protocol batches orders into auctions that solvers compete to settle.
This returns the current auction state.

Args:
  - network: The blockchain network

Returns:
  - Current auction ID
  - Block number
  - Orders in the batch
  - Prices for tokens in the batch`,
    inputSchema: GetAuctionSchema,
    annotations: {
      readOnlyHint: true,
      destructiveHint: false,
      idempotentHint: false,
      openWorldHint: true,
    },
  },
  async (params) => {
    try {
      const { network } = params;
      
      const data = await makeApiRequest<{
        auctionId: number;
        block: number;
        orders: string[];
        prices: Record<string, string>;
      }>(network as Network, "/api/v1/auction", "GET");
      
      const output = {
        network,
        auctionId: data.auctionId,
        block: data.block,
        orderCount: data.orders?.length || 0,
        tokenCount: Object.keys(data.prices || {}).length,
        prices: data.prices,
      };
      
      const textContent = [
        `# Current Auction`,
        ``,
        `**Network**: ${network}`,
        `**Auction ID**: ${data.auctionId}`,
        `**Block**: ${data.block}`,
        `**Orders in Batch**: ${data.orders?.length || 0}`,
        `**Tokens Priced**: ${Object.keys(data.prices || {}).length}`,
        ``,
        `## Token Prices`,
        ...Object.entries(data.prices || {}).slice(0, 10).map(([token, price]) => 
          `- ${token.slice(0, 10)}...: ${price}`
        ),
        Object.keys(data.prices || {}).length > 10 ? `\n... and ${Object.keys(data.prices).length - 10} more` : "",
      ].join("\n");
      
      return {
        content: [{ type: "text", text: textContent }],
        structuredContent: output,
      };
    } catch (error) {
      return {
        content: [{ type: "text", text: handleApiError(error) }],
      };
    }
  }
);

// ─────────────────────────────────────────────────────────────────────────────
// Tool: cow_get_order
// ─────────────────────────────────────────────────────────────────────────────

const GetOrderSchema = z.object({
  network: z.enum(["mainnet", "gnosis", "arbitrum", "base", "avalanche", "polygon", "bnb", "sepolia"])
    .default("mainnet")
    .describe("The network the order is on"),
  orderUid: z.string()
    .describe("The order UID to fetch"),
}).strict();

server.registerTool(
  "cow_get_order",
  {
    title: "Get CoW Order Details",
    description: `Get full details of an order on CoW Protocol.

Args:
  - network: The blockchain network
  - orderUid: The unique order identifier

Returns the complete order data including:
  - Sell/buy tokens and amounts
  - Fee amount
  - Validity period
  - Signature and signing scheme
  - App data
  - Creation timestamp`,
    inputSchema: GetOrderSchema,
    annotations: {
      readOnlyHint: true,
      destructiveHint: false,
      idempotentHint: true,
      openWorldHint: true,
    },
  },
  async (params) => {
    try {
      const { network, orderUid } = params;
      
      const data = await makeApiRequest<{
        uid: string;
        owner: string;
        sellToken: string;
        buyToken: string;
        sellAmount: string;
        buyAmount: string;
        feeAmount: string;
        validTo: number;
        appData: string;
        kind: string;
        partiallyFillable: boolean;
        sellTokenBalance: string;
        buyTokenBalance: string;
        signature: string;
        signingScheme: string;
        creationDate: string;
      }>(network as Network, `/api/v1/orders/${orderUid}`, "GET");
      
      const output = {
        network,
        ...data,
      };
      
      const validToDate = new Date(data.validTo * 1000).toISOString();
      
      const textContent = [
        `# Order Details`,
        ``,
        `**Order UID**: ${data.uid}`,
        `**Network**: ${network}`,
        `**Owner**: ${data.owner}`,
        `**Created**: ${data.creationDate}`,
        ``,
        `## Order Parameters`,
        `- **Kind**: ${data.kind}`,
        `- **Sell Token**: ${data.sellToken}`,
        `- **Buy Token**: ${data.buyToken}`,
        `- **Sell Amount**: ${data.sellAmount} wei`,
        `- **Buy Amount**: ${data.buyAmount} wei`,
        `- **Fee Amount**: ${data.feeAmount} wei`,
        `- **Valid To**: ${validToDate} (block ${data.validTo})`,
        `- **Partially Fillable**: ${data.partiallyFillable}`,
        ``,
        `## Technical`,
        `- **Signing Scheme**: ${data.signingScheme}`,
        `- **Sell Token Balance**: ${data.sellTokenBalance}`,
        `- **Buy Token Balance**: ${data.buyTokenBalance}`,
      ].join("\n");
      
      return {
        content: [{ type: "text", text: textContent }],
        structuredContent: output,
      };
    } catch (error) {
      return {
        content: [{ type: "text", text: handleApiError(error) }],
      };
    }
  }
);

// ─────────────────────────────────────────────────────────────────────────────
// Tool: cow_prepare_order (v2)
// ─────────────────────────────────────────────────────────────────────────────

const PrepareOrderSchema = z.object({
  network: z.enum(["mainnet", "gnosis", "arbitrum", "base", "avalanche", "polygon", "bnb", "sepolia"])
    .default("mainnet")
    .describe("The network to prepare the order for"),
  sellToken: z.string()
    .describe("The token to sell (address or symbol)"),
  buyToken: z.string()
    .describe("The token to buy (address or symbol)"),
  sellAmount: z.string()
    .describe("The exact amount to sell in wei"),
  buyAmount: z.string()
    .describe("The minimum amount to buy in wei"),
  feeAmount: z.string()
    .describe("The fee amount in wei (from quote)"),
  validTo: z.number()
    .int()
    .describe("Unix timestamp when order expires (from quote.validTo)"),
  from: z.string()
    .regex(/^0x[a-fA-F0-9]{40}$/)
    .describe("The address that will sign and own the order"),
  kind: z.enum(["sell", "buy"])
    .default("sell")
    .describe("Order kind"),
  partiallyFillable: z.boolean()
    .default(false)
    .describe("Whether the order can be partially filled"),
  receiver: z.string()
    .regex(/^0x[a-fA-F0-9]{40}$/)
    .optional()
    .describe("Optional receiver address (defaults to from)"),
  appData: z.string()
    .optional()
    .describe("Optional app data hash (defaults to empty)"),
}).strict();

server.registerTool(
  "cow_prepare_order",
  {
    title: "Prepare CoW Order for Signing",
    description: `Prepare an order for signing with EIP-712.

This generates the typed data structure needed to sign a CoW Protocol order.
Use this after getting a quote from cow_get_quote.

Args:
  - network: The blockchain network
  - sellToken, buyToken: Token addresses or symbols
  - sellAmount, buyAmount, feeAmount: Amounts from the quote
  - validTo: Expiration timestamp from the quote
  - from: The address that will sign the order
  - kind: Order kind (sell/buy)
  - partiallyFillable: Whether partial fills are allowed
  - receiver: Optional receiver (defaults to from)
  - appData: Optional app data hash

Returns:
  - EIP-712 typed data JSON
  - Foundry cast command to sign the order
  - curl command to submit the signed order`,
    inputSchema: PrepareOrderSchema,
    annotations: {
      readOnlyHint: true,
      destructiveHint: false,
      idempotentHint: true,
      openWorldHint: true,
    },
  },
  async (params) => {
    try {
      const { 
        network, sellToken, buyToken, sellAmount, buyAmount, feeAmount,
        validTo, from, kind, partiallyFillable, receiver, appData 
      } = params;
      
      // Resolve token symbols to addresses
      const { resolveToken } = await import("./services/tokens.js");
      const { buildTypedData, SETTLEMENT_CONTRACTS, CHAIN_IDS } = await import("./services/signing.js");
      
      const sellTokenInfo = await resolveToken(sellToken, network as Network);
      const buyTokenInfo = await resolveToken(buyToken, network as Network);
      
      if (!sellTokenInfo) {
        return {
          content: [{ type: "text", text: `Unknown sell token: ${sellToken}` }],
        };
      }
      
      if (!buyTokenInfo) {
        return {
          content: [{ type: "text", text: `Unknown buy token: ${buyToken}` }],
        };
      }
      
      const orderReceiver = receiver || from;
      const orderAppData = appData || "0x0000000000000000000000000000000000000000000000000000000000000000";
      
      // Build the typed data
      const typedData = buildTypedData(network as Network, {
        sellToken: sellTokenInfo.address,
        buyToken: buyTokenInfo.address,
        receiver: orderReceiver,
        sellAmount,
        buyAmount,
        validTo,
        appData: orderAppData,
        feeAmount,
        kind,
        partiallyFillable,
      });
      
      // Generate the cast command
      const typedDataJson = JSON.stringify({
        types: typedData.types,
        domain: typedData.domain,
        primaryType: typedData.primaryType,
        message: typedData.message,
      }, null, 2);
      
      // Base64 encode the typed data for cast
      const typedDataBase64 = Buffer.from(JSON.stringify({
        types: typedData.types,
        domain: typedData.domain,
        primaryType: typedData.primaryType,
        message: typedData.message,
      })).toString('base64');
      
      const privateKeyEnvVar = "PRIVATE_KEY";
      
      const castCommand = `# Sign the order with foundry
# Save the typed data to a file first:
cat > /tmp/cow-order-typed-data.json << 'EOF'
${typedDataJson}
EOF

# Sign using cast (requires foundry):
cast wallet sign-typed-data --from $${privateKeyEnvVar} --file /tmp/cow-order-typed-data.json

# Alternative: sign directly with the JSON
# cast wallet sign-typed-data --from $${privateKeyEnvVar} '${typedDataJson.replace(/'/g, "'\\''")}'

# The output will be a 65-byte signature (hex encoded)`;

      const submitCommand = `# After signing, submit the order
curl -X POST "https://api.cow.fi/${network}/api/v1/orders" \\
  -H "Content-Type: application/json" \\
  -d '{
    "sellToken": "${sellTokenInfo.address}",
    "buyToken": "${buyTokenInfo.address}",
    "receiver": "${orderReceiver}",
    "sellAmount": "${sellAmount}",
    "buyAmount": "${buyAmount}",
    "validTo": ${validTo},
    "appData": "${orderAppData}",
    "feeAmount": "${feeAmount}",
    "kind": "${kind}",
    "partiallyFillable": ${partiallyFillable},
    "sellTokenBalance": "erc20",
    "buyTokenBalance": "erc20",
    "signingScheme": "eip712",
    "signature": "<YOUR_SIGNATURE_HERE>",
    "from": "${from}"
  }'`;

      const output = {
        network,
        chainId: CHAIN_IDS[network as Network],
        settlementContract: SETTLEMENT_CONTRACTS[network as Network],
        order: {
          sellToken: { symbol: sellTokenInfo.symbol, address: sellTokenInfo.address },
          buyToken: { symbol: buyTokenInfo.symbol, address: buyTokenInfo.address },
          receiver: orderReceiver,
          sellAmount,
          buyAmount,
          feeAmount,
          validTo,
          appData: orderAppData,
          kind,
          partiallyFillable,
        },
        typedData,
        commands: {
          sign: castCommand,
          submit: submitCommand,
        },
      };
      
      const textContent = [
        `# Prepared Order for Signing`,
        ``,
        `**Network**: ${network} (Chain ID: ${CHAIN_IDS[network as Network]})`,
        `**Settlement Contract**: ${SETTLEMENT_CONTRACTS[network as Network]}`,
        ``,
        `## Order Details`,
        `- **Sell**: ${sellAmount} wei (${sellTokenInfo.symbol})`,
        `- **Buy**: ${buyAmount} wei (${buyTokenInfo.symbol})`,
        `- **Fee**: ${feeAmount} wei`,
        `- **Valid To**: ${validTo} (Unix timestamp)`,
        `- **Kind**: ${kind}`,
        `- **Partially Fillable**: ${partiallyFillable}`,
        `- **Owner**: ${from}`,
        `- **Receiver**: ${orderReceiver}`,
        ``,
        `## EIP-712 Typed Data`,
        ``,
        "```json",
        typedDataJson,
        "```",
        ``,
        `## Sign with Foundry`,
        ``,
        "```bash",
        castCommand,
        "```",
        ``,
        `## Submit Order`,
        ``,
        "```bash",
        submitCommand,
        "```",
      ].join("\n");
      
      return {
        content: [{ type: "text", text: textContent }],
        structuredContent: output,
      };
    } catch (error) {
      return {
        content: [{ type: "text", text: handleApiError(error) }],
      };
    }
  }
);

// ─────────────────────────────────────────────────────────────────────────────
// Main
// ─────────────────────────────────────────────────────────────────────────────

async function main() {
  const transport = new StdioServerTransport();
  await server.connect(transport);
  console.error("CoW Protocol MCP server running via stdio");
}

main().catch(error => {
  console.error("Server error:", error);
  process.exit(1);
});
