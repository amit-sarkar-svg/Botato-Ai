import mongoose from "mongoose";

const paymentSchema = new mongoose.Schema({
    userId: {
        type: String,
        required: true,
    },
    amount: {
        type: Number,
        required: true,
    },
    orderId: {
        type: String,
        required: true,
        unique: true,
    },
    currency: {
        type: String,
        required: true,
    },
    paymentId: {
        type: String,
        default: null,
    },
    credits: {
        type: Number,
        required: true,
    },
    plan: {
        type: String,
        required: true,
    },
    status: {
        type: String,
        enum: ["pending", "paid", "failed", "refunded"],
        default: "pending",
    },
    creditStatus: {
        type: String,
        enum: ["pending", "applied"],
        default: "pending",
    },
    creditsAppliedAt: {
        type: Date,
        default: null,
    },
    paymentMethod: {
        type: String,
        default: null,
    },
}, {
    timestamps: true,
});

const Payment = mongoose.models.Payment || mongoose.model("Payment", paymentSchema);
export default Payment;
