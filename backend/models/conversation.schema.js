import mongoose from "mongoose";

const participantSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
    username: { type: String, required: true },
    full_name: { type: String, required: true },
  },
  { _id: false }
);

const conversationSchema = new mongoose.Schema(
  {
    participantIds: [{
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    }],
    participants: { type: [participantSchema], default: [] },
    participantKey: { type: String, required: true, unique: true },
    contextJobId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "JobPost",
      default: null,
    },
    contextJobTitle: { type: String, default: "" },
    contextCompanyName: { type: String, default: "" },
    closedAt: { type: Date, default: null },
    closedReason: { type: String, default: "" },
    lastMessage: {
      messageId: { type: mongoose.Schema.Types.ObjectId, default: null },
      senderId: { type: mongoose.Schema.Types.ObjectId, default: null },
      text: { type: String, default: "" },
      sentAt: { type: Date, default: null },
    },
  },
  { timestamps: true }
);

conversationSchema.index({ participantIds: 1, updatedAt: -1 });

export const Conversation = mongoose.model("Conversation", conversationSchema);
