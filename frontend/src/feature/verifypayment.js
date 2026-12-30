import api from "../../utils/axios";

export const verifyPayment = async (payload) => {
    try {
        const { data } = await api.post("/api/billing/verify-payment", payload);
        return data;
    } catch (error) {
        console.error("Failed to verify payment:", error.message);
        throw error;
    }
};
