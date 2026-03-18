import { Network } from "../constants.js";
export declare function makeApiRequest<T>(network: Network, endpoint: string, method?: "GET" | "POST", data?: unknown, useBarn?: boolean): Promise<T>;
export declare function handleApiError(error: unknown): string;
//# sourceMappingURL=api.d.ts.map