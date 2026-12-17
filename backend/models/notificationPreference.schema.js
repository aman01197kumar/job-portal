import mongoose from "mongoose";

const notificationPreferenceSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      unique: true,
    },
    job_application: { type: Boolean, default: true },
    interview: { type: Boolean, default: true },
    job_posting: { type: Boolean, default: true },
    message: { type: Boolean, default: true },
  },
  { timestamps: true }
);

export const NotificationPreference = mongoose.model(
  "NotificationPreference",
  notificationPreferenceSchema
);
