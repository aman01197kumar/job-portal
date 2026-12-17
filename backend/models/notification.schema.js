import mongoose from "mongoose";

const notificationSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
    },
    actorId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      default: null,
    },
    type: {
      type: String,
      enum: ["job_application", "interview", "job_posting", "message"],
      required: true,
    },
    title: { type: String, required: true },
    body: { type: String, required: true },
    entityId: { type: mongoose.Schema.Types.ObjectId, default: null },
    metadata: {
      jobId: { type: mongoose.Schema.Types.ObjectId, ref: "JobPost", default: null },
      applicationId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: "APPLIEDJOBS",
        default: null,
      },
    },
    readAt: { type: Date, default: null },
  },
  { timestamps: true }
);

notificationSchema.index({ userId: 1, createdAt: -1 });
notificationSchema.index({ userId: 1, readAt: 1 });

export const Notification = mongoose.model("Notification", notificationSchema);
