// CoW Protocol API endpoints by network
export const API_BASE_URLS: Record<Network, string> = {
  mainnet: "https://api.cow.fi/mainnet",
  gnosis: "https://api.cow.fi/xdai",
  arbitrum: "https://api.cow.fi/arbitrum_one",
  base: "https://api.cow.fi/base",
  avalanche: "https://api.cow.fi/avalanche",
  polygon: "https://api.cow.fi/polygon",
  bnb: "https://api.cow.fi/bnb",
  sepolia: "https://api.cow.fi/sepolia",
};

// Staging/barn endpoints
export const BARN_API_BASE_URLS: Record<Network, string> = {
  mainnet: "https://barn.api.cow.fi/mainnet",
  gnosis: "https://barn.api.cow.fi/xdai",
  arbitrum: "https://barn.api.cow.fi/arbitrum_one",
  base: "https://barn.api.cow.fi/base",
  avalanche: "https://barn.api.cow.fi/avalanche",
  polygon: "https://barn.api.cow.fi/polygon",
  bnb: "https://barn.api.cow.fi/bnb",
  sepolia: "https://barn.api.cow.fi/sepolia",
};

export type Network = "mainnet" | "gnosis" | "arbitrum" | "base" | "avalanche" | "polygon" | "bnb" | "sepolia";

export const DEFAULT_NETWORK: Network = "mainnet";
export const DEFAULT_TIMEOUT = 30000;
export const CHARACTER_LIMIT = 25000;
