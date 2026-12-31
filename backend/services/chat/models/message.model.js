import mongoose from "mongoose";

const fileSchema = new mongoose.Schema({
    name: String,
    content: String,
    language: String,
    createdAt: Date,
    updatedAt: Date
},{
    _id: false
})

const artifactSchema = new mongoose.Schema({
    id: Number,
    name: String,
    type: String,
    url: String,
    language: String,
    content: String,
    files: [fileSchema],
    createdAt: Date,
    updatedAt: Date
})

const messageSchema = new mongoose.Schema({
    conversationId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: "Conversation",
        required: true
    },
    role: {
        type: String,
        enum: ["user", "assistant"],
        required: true
    },
    content: {
        type: String,
        required: true
    },
    agent: {
        type: String,
        enum: ["chat", "search", "coding", "pdf", "pdfrag", "ppt", "image", "imageAnalysis"],
        required: false
    },
    images: {
        type: Array,
        default: []
    },
    artifacts: [artifactSchema]

},{
    timestamps: true
})

const Message = mongoose.model("Message", messageSchema);

export default Message;
