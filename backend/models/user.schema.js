import mongoose from "mongoose";

const userSchema = mongoose.Schema({
  email: {
    type: String,
    required: true,
    unique: true,
    index: true,
    lowercase: true,
    trim: true,
  },
  full_name: {
    type: String,
    required: true,
  },
  phone_number: { type: String, required: true, unique: true, index: true },
  password: { type: String, required: true },
  feature_selection: { type: String, required: true },
  email_verified: { type: Boolean, default: false },
}, { timestamps: true });

export const User = mongoose.model("User", userSchema);
