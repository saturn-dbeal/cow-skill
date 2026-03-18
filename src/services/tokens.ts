import axios from "axios";
import { Network } from "../constants.js";

// Chain ID mapping
const NETWORK_TO_CHAIN_ID: Record<Network, number> = {
  mainnet: 1,
  gnosis: 100,
  arbitrum: 42161,
  base: 8453,
  avalanche: 43114,
  polygon: 137,
  bnb: 56,
  sepolia: 11155111,
};

// Chain ID to network mapping (reverse)
const CHAIN_ID_TO_NETWORK: Record<number, Network> = {
  1: "mainnet",
  100: "gnosis",
  42161: "arbitrum",
  8453: "base",
  43114: "avalanche",
  137: "polygon",
  56: "bnb",
  11155111: "sepolia",
};

export interface TokenInfo {
  address: string;
  symbol: string;
  name: string;
  decimals: number;
  chainId: number;
  logoURI?: string;
}

// Cache for token list
let tokenListCache: TokenInfo[] | null = null;
let tokenListCacheTime = 0;
const CACHE_TTL = 60 * 60 * 1000; // 1 hour

/**
 * Fetch the official CoW Protocol token list
 * https://github.com/cowprotocol/token-lists
 */
async function fetchTokenList(): Promise<TokenInfo[]> {
  const now = Date.now();
  if (tokenListCache && (now - tokenListCacheTime) < CACHE_TTL) {
    return tokenListCache;
  }

  try {
    // Use CoW Protocol's official token list
    const response = await axios.get(
      "https://raw.githubusercontent.com/cowprotocol/token-lists/main/src/public/CowSwap.json",
      { timeout: 15000 }
    );
    
    const tokens = response.data.tokens || [];
    tokenListCache = tokens;
    tokenListCacheTime = now;
    return tokenListCache ?? [];
  } catch (error) {
    console.error("Failed to fetch CoW token list:", error);
    return tokenListCache ?? [];
  }
}

export async function resolveToken(
  symbolOrAddress: string,
  network: Network
): Promise<TokenInfo | null> {
  const chainId = NETWORK_TO_CHAIN_ID[network];
  const tokens = await fetchTokenList();
  
  // Check if it's already an address
  if (symbolOrAddress.startsWith("0x") && symbolOrAddress.length === 42) {
    const token = tokens.find(t => 
      t.address.toLowerCase() === symbolOrAddress.toLowerCase() && 
      t.chainId === chainId
    );
    if (token) return token;
    
    // Return minimal info for unknown addresses
    return {
      address: symbolOrAddress,
      symbol: "UNKNOWN",
      name: "Unknown Token",
      decimals: 18,
      chainId,
    };
  }
  
  // Search by symbol (case-insensitive)
  const symbolUpper = symbolOrAddress.toUpperCase();
  const token = tokens.find(t => 
    t.symbol.toUpperCase() === symbolUpper && 
    t.chainId === chainId
  );
  
  return token ?? null;
}

export async function searchTokens(
  query: string,
  network?: Network
): Promise<TokenInfo[]> {
  const tokens = await fetchTokenList();
  const queryLower = query.toLowerCase();
  const chainId = network ? NETWORK_TO_CHAIN_ID[network] : undefined;
  
  const matches = tokens.filter(t => {
    if (chainId && t.chainId !== chainId) return false;
    return (
      t.symbol.toLowerCase().includes(queryLower) ||
      t.name.toLowerCase().includes(queryLower)
    );
  });
  
  // Sort by relevance (exact symbol match first, then shorter symbols)
  return matches
    .sort((a, b) => {
      const aSymbolMatch = a.symbol.toLowerCase() === queryLower;
      const bSymbolMatch = b.symbol.toLowerCase() === queryLower;
      if (aSymbolMatch && !bSymbolMatch) return -1;
      if (!aSymbolMatch && bSymbolMatch) return 1;
      return a.symbol.length - b.symbol.length;
    })
    .slice(0, 10); // Return top 10 matches
}

export function chainIdToNetwork(chainId: number): Network | undefined {
  return CHAIN_ID_TO_NETWORK[chainId];
}

export function networkToChainId(network: Network): number {
  return NETWORK_TO_CHAIN_ID[network];
}
