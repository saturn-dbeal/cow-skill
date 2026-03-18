import { Network } from "../constants.js";
export interface TokenInfo {
    address: string;
    symbol: string;
    name: string;
    decimals: number;
    chainId: number;
    logoURI?: string;
}
export declare function resolveToken(symbolOrAddress: string, network: Network): Promise<TokenInfo | null>;
export declare function searchTokens(query: string, network?: Network): Promise<TokenInfo[]>;
export declare function chainIdToNetwork(chainId: number): Network | undefined;
export declare function networkToChainId(network: Network): number;
//# sourceMappingURL=tokens.d.ts.map