import axios from "axios";

const authServiceUrl = () =>
    process.env.AUTH_SERVICE_URL || process.env.AUTH_SERVICE || process.env.Auth_SERVICE;

const callAuth = async (path, payload) => {
    const baseUrl = authServiceUrl();
    const secret = process.env.INTERNAL_SERVICE_SECRET;
    if (!baseUrl || !secret) {
        const error = new Error("Auth service URL and INTERNAL_SERVICE_SECRET are required for credit accounting");
        error.status = 503;
        throw error;
    }

    const url = `${baseUrl.replace(/\/+$/, "")}/internal/credits/${path}`;
    const config = {
        headers: { "x-internal-service-secret": secret },
        timeout: 10000,
    };

    for (let attempt = 0; attempt < 2; attempt += 1) {
        try {
            const { data } = await axios.post(url, payload, config);
            return data;
        } catch (requestError) {
            const retryable = ["ECONNABORTED", "ETIMEDOUT", "ECONNRESET", "ERR_NETWORK"]
                .includes(requestError.code);
            if (attempt === 0 && retryable) continue;

            const error = new Error(
                requestError.response?.data?.message || requestError.message || "Credit service request failed",
            );
            error.status = requestError.response?.status || 503;
            error.details = requestError.response?.data;
            throw error;
        }
    }
};

export const deductCredits = (userId, agentId, operationId) =>
    callAuth("deduct", { userId, agentId, operationId });

export const refundCredits = (userId, agentId, operationId) =>
    callAuth("refund", { userId, agentId, operationId });
