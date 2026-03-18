import { Network } from "../constants.js";

// CoW Protocol GPv2Settlement contract addresses by network
export const SETTLEMENT_CONTRACTS: Record<Network, string> = {
  mainnet: "0x9008D19f58AAbD9eD0D60971565AA8510560ab41",
  gnosis: "0x9008D19f58AAbD9eD0D60971565AA8510560ab41",
  arbitrum: "0x9008D19f58AAbD9eD0D60971565AA8510560ab41",
  base: "0x9008D19f58AAbD9eD0D60971565AA8510560ab41",
  avalanche: "0x9008D19f58AAbD9eD0D60971565AA8510560ab41",
  polygon: "0x9008D19f58AAbD9eD0D60971565AA8510560ab41",
  bnb: "0x9008D19f58AAbD9eD0D60971565AA8510560ab41",
  sepolia: "0x9008D19f58AAbD9eD0D60971565AA8510560ab41",
};

// Chain IDs
export const CHAIN_IDS: Record<Network, number> = {
  mainnet: 1,
  gnosis: 100,
  arbitrum: 42161,
  base: 8453,
  avalanche: 43114,
  polygon: 137,
  bnb: 56,
  sepolia: 11155111,
};

// EIP-712 Domain for CoW Protocol
export function getEIP712Domain(network: Network) {
  return {
    name: "Gnosis Protocol",
    version: "v2",
    chainId: CHAIN_IDS[network],
    verifyingContract: SETTLEMENT_CONTRACTS[network],
  };
}

// EIP-712 Types for CoW Protocol Order
export const ORDER_TYPES = {
  Order: [
    { name: "sellToken", type: "address" },
    { name: "buyToken", type: "address" },
    { name: "receiver", type: "address" },
    { name: "sellAmount", type: "uint256" },
    { name: "buyAmount", type: "uint256" },
    { name: "validTo", type: "uint32" },
    { name: "appData", type: "bytes32" },
    { name: "feeAmount", type: "uint256" },
    { name: "kind", type: "bytes32" },
    { name: "partiallyFillable", type: "bool" },
    { name: "sellTokenBalance", type: "bytes32" },
    { name: "buyTokenBalance", type: "bytes32" },
  ],
};

// Helper to convert string to bytes32
export function stringToBytes32(str: string): string {
  if (str.startsWith("0x") && str.length === 66) {
    return str;
  }
  const hex = Buffer.from(str, "utf8").toString("hex");
  return "0x" + hex.padEnd(64, "0");
}

// Helper to generate order UID
export function getOrderUid(
  orderDigest: string,
  owner: string,
  validTo: number
): string {
  // Order UID = keccak256(orderDigest || owner || validTo)
  // This is calculated after signing, so we'll return a placeholder for now
  return `Order UID will be calculated after signing`;
}

// Generate the typed data for signing
export function buildTypedData(
  network: Network,
  order: {
    sellToken: string;
    buyToken: string;
    receiver: string;
    sellAmount: string;
    buyAmount: string;
    validTo: number;
    appData: string;
    feeAmount: string;
    kind: "sell" | "buy";
    partiallyFillable: boolean;
    sellTokenBalance?: "erc20" | "external" | "internal";
    buyTokenBalance?: "erc20" | "internal";
  }
) {
  const domain = getEIP712Domain(network);
  
  const typedOrder = {
    sellToken: order.sellToken,
    buyToken: order.buyToken,
    receiver: order.receiver,
    sellAmount: order.sellAmount,
    buyAmount: order.buyAmount,
    validTo: order.validTo,
    appData: order.appData,
    feeAmount: order.feeAmount,
    kind: stringToBytes32(order.kind),
    partiallyFillable: order.partiallyFillable,
    sellTokenBalance: stringToBytes32(order.sellTokenBalance || "erc20"),
    buyTokenBalance: stringToBytes32(order.buyTokenBalance || "erc20"),
  };

  return {
    types: {
      EIP712Domain: [
        { name: "name", type: "string" },
        { name: "version", type: "string" },
        { name: "chainId", type: "uint256" },
        { name: "verifyingContract", type: "address" },
      ],
      Order: ORDER_TYPES.Order,
    },
    domain,
    primaryType: "Order",
    message: typedOrder,
  };
}

// Generate foundry cast command for signing
export function generateCastSignCommand(
  network: Network,
  typedData: ReturnType<typeof buildTypedData>,
  privateKeyEnvVar: string = "PRIVATE_KEY"
): string {
  const typedDataJson = JSON.stringify(typedData, null, 0);
  const domainJson = JSON.stringify(typedData.domain, null, 0);
  
  // Using cast wallet sign --typed-data
  return `cast wallet sign --from $${privateKeyEnvVar} --data '${typedDataJson}'`;
}

// Alternative: sign the order hash directly
export function generateCastSignTypedDataCommand(
  network: Network,
  order: {
    sellToken: string;
    buyToken: string;
    receiver: string;
    sellAmount: string;
    buyAmount: string;
    validTo: number;
    appData: string;
    feeAmount: string;
    kind: "sell" | "buy";
    partiallyFillable: boolean;
  },
  privateKeyEnvVar: string = "PRIVATE_KEY"
): string {
  const typedData = buildTypedData(network, order);
  const typedDataJson = JSON.stringify({
    types: typedData.types,
    domain: typedData.domain,
    primaryType: typedData.primaryType,
    message: typedData.message,
  }, null, 2);
  
  return `# Sign with foundry
# First, save the typed data to a file:
cat > /tmp/cow-order-typed-data.json << 'EOF'
${typedDataJson}
EOF

# Then sign with cast:
cast wallet sign --from $${privateKeyEnvVar} $(cat /tmp/cow-order-typed-data.json | cast --from-utf8)`;
}
