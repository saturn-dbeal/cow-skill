import axios, { AxiosError } from "axios";
import { API_BASE_URLS, BARN_API_BASE_URLS, DEFAULT_TIMEOUT } from "../constants.js";
export async function makeApiRequest(network, endpoint, method = "GET", data, useBarn = false) {
    const baseUrls = useBarn ? BARN_API_BASE_URLS : API_BASE_URLS;
    const baseUrl = baseUrls[network];
    if (!baseUrl) {
        throw new Error(`Unknown network: ${network}`);
    }
    const response = await axios({
        method,
        url: `${baseUrl}${endpoint}`,
        data,
        timeout: DEFAULT_TIMEOUT,
        headers: {
            "Content-Type": "application/json",
            "Accept": "application/json",
        },
    });
    return response.data;
}
export function handleApiError(error) {
    if (error instanceof AxiosError) {
        if (error.response) {
            const data = error.response.data;
            if (data?.errorType && data?.description) {
                return `Error: ${data.errorType} - ${data.description}`;
            }
            if (data?.error || data?.message) {
                return `Error: ${data.error || data.message}`;
            }
            switch (error.response.status) {
                case 400:
                    return `Error: Bad request - ${JSON.stringify(error.response.data)}`;
                case 422:
                    return `Error: Validation failed - ${JSON.stringify(error.response.data)}`;
                case 404:
                    return "Error: Resource not found. Please check the ID/address is correct.";
                case 403:
                    return "Error: Permission denied or rate limited.";
                case 429:
                    return "Error: Rate limit exceeded. Please wait before making more requests.";
                default:
                    return `Error: API request failed with status ${error.response.status} - ${JSON.stringify(error.response.data)}`;
            }
        }
        else if (error.code === "ECONNABORTED") {
            return "Error: Request timed out. Please try again.";
        }
    }
    return `Error: Unexpected error occurred: ${error instanceof Error ? error.message : String(error)}`;
}
//# sourceMappingURL=api.js.map