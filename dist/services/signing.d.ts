import { Network } from "../constants.js";
export declare const SETTLEMENT_CONTRACTS: Record<Network, string>;
export declare const CHAIN_IDS: Record<Network, number>;
export declare function getEIP712Domain(network: Network): {
    name: string;
    version: string;
    chainId: number;
    verifyingContract: string;
};
export declare const ORDER_TYPES: {
    Order: {
        name: string;
        type: string;
    }[];
};
export declare function stringToBytes32(str: string): string;
export declare function getOrderUid(orderDigest: string, owner: string, validTo: number): string;
export declare function buildTypedData(network: Network, order: {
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
}): {
    types: {
        EIP712Domain: {
            name: string;
            type: string;
        }[];
        Order: {
            name: string;
            type: string;
        }[];
    };
    domain: {
        name: string;
        version: string;
        chainId: number;
        verifyingContract: string;
    };
    primaryType: string;
    message: {
        sellToken: string;
        buyToken: string;
        receiver: string;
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
};
export declare function generateCastSignCommand(network: Network, typedData: ReturnType<typeof buildTypedData>, privateKeyEnvVar?: string): string;
export declare function generateCastSignTypedDataCommand(network: Network, order: {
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
}, privateKeyEnvVar?: string): string;
//# sourceMappingURL=signing.d.ts.map