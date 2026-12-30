import api from "../../utils/axios";

export const createOrder = async (payload) => {
    try {
        const { data } = await api.post("/api/billing/orders", payload);
        return data;
    } catch (error) {
        console.error("Failed to create order:", error.message);
        throw error;
    }
};
