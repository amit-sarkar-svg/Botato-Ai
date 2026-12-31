import api from "../../utils/axios";

export const verifyPayment = async (payload) => {
    try {
        // Verification includes a Razorpay API lookup and auth-service fulfillment.
        // Give those service-to-service calls time to finish before exposing a
        // timeout that would leave a captured payment looking unsuccessful.
        const { data } = await api.post("/api/billing/verify-payment", payload, {
            timeout: 60000,
        });
        return data;
    } catch (error) {
        console.error("Failed to verify payment:", error.message);
        throw error;
    }
};
