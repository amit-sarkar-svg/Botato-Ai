import mongoose from "mongoose";

const userSchema = new mongoose.Schema({
    firebaseId : {
        type: String,
        required: true,
        unique: true
    },
    name : {
        type: String,
        required: true
    },
    email : {
        type: String,
        required: true,
        unique: true
    },
    avatar : {
        type: String,
        required: true
    },

    credits : {
        type: Number,
        default: 100
    },
    totalCredits : {
        type: Number,
        default: 100
    },
    plan: {
        type: String,
        enum: ["free", "standard", "premium"],
        default: "free"
    },
    planExpireDate : {
        type: Date,
        default: null
    },
    processedPaymentIds: {
        type: [String],
        default: [],
        select: false,
    },
    processedCreditCharges: {
        type: [String],
        default: [],
        select: false,
    },
    refundedCreditCharges: {
        type: [String],
        default: [],
        select: false,
    }
    
}, {
    timestamps: true
});

const User = mongoose.model("User", userSchema);

export default User;
