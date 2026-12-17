import mongoose from "mongoose";

const employerEmailVerificationSchema = new mongoose.Schema(
  {
    email: {
      type: String,
      required: true,
      lowercase: true,
      trim: true,
      unique: true,
    },
    domain: {
      type: String,
      required: true,
      lowercase: true,
      trim: true,
    },
    tokenHash: String,
    requestIp: String,
    status: {
      type: String,
      enum: ["pending", "verified"],
      default: "pending",
      required: true,
    },
    lastSentAt: {
      type: Date,
      required: true,
    },
    verifiedAt: Date,
    expiresAt: {
      type: Date,
      required: true,
      index: { expires: 0 },
    },
  },
  { timestamps: true }
);

export const EmployerEmailVerification = mongoose.model(
  "EmployerEmailVerification",
  employerEmailVerificationSchema
);
