import mongoose from "mongoose";
import { Notification } from "../models/notification.schema.js";
import { NotificationPreference } from "../models/notificationPreference.schema.js";

const preferences = [
  "job_application",
  "interview",
  "job_posting",
  "message",
];

const parseLimit = (value) => {
  const limit = Number.parseInt(value, 10);
  return Number.isInteger(limit) && limit > 0 ? Math.min(limit, 100) : 20;
};

export const getNotifications = async (req, res) => {
  try {
    const query = { userId: req.user.userid };
    if (req.query.before) {
      const before = new Date(req.query.before);
      if (Number.isNaN(before.getTime())) {
        return res.status(400).json({ success: false, message: "Invalid before date" });
      }
      query.createdAt = { $lt: before };
    }
    const data = await Notification.find(query)
      .sort({ createdAt: -1 })
      .limit(parseLimit(req.query.limit))
      .populate("actorId", "full_name feature_selection")
      .lean();
    return res.status(200).json({ success: true, data });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
};

export const getUnreadNotificationCount = async (req, res) => {
  try {
    const count = await Notification.countDocuments({
      userId: req.user.userid,
      readAt: null,
    });
    return res.status(200).json({ success: true, count });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
};

export const markNotificationRead = async (req, res) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.notificationId)) {
      return res.status(400).json({ success: false, message: "Invalid notification ID" });
    }
    const notification = await Notification.findOneAndUpdate(
      { _id: req.params.notificationId, userId: req.user.userid },
      { $set: { readAt: new Date() } },
      { new: true }
    );
    if (!notification) {
      return res.status(404).json({ success: false, message: "Notification not found" });
    }
    return res.status(200).json({ success: true, data: notification });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
};

export const markAllNotificationsRead = async (req, res) => {
  try {
    const result = await Notification.updateMany(
      { userId: req.user.userid, readAt: null },
      { $set: { readAt: new Date() } }
    );
    return res.status(200).json({ success: true, modifiedCount: result.modifiedCount });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
};

export const deleteNotification = async (req, res) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.notificationId)) {
      return res.status(400).json({ success: false, message: "Invalid notification ID" });
    }
    const notification = await Notification.findOneAndDelete({
      _id: req.params.notificationId,
      userId: req.user.userid,
    });
    if (!notification) {
      return res.status(404).json({ success: false, message: "Notification not found" });
    }
    return res.status(200).json({ success: true, message: "Notification deleted" });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
};

export const getNotificationPreferences = async (req, res) => {
  try {
    const saved = await NotificationPreference.findOne({
      userId: req.user.userid,
    }).lean();
    const data = Object.fromEntries(
      preferences.map((key) => [key, saved?.[key] ?? true])
    );
    return res.status(200).json({ success: true, data });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
};

export const updateNotificationPreferences = async (req, res) => {
  try {
    const entries = Object.entries(req.body ?? {});
    if (
      !entries.length ||
      entries.some(([key, value]) => !preferences.includes(key) || typeof value !== "boolean")
    ) {
      return res.status(400).json({
        success: false,
        message: "Provide one or more valid boolean notification preferences",
      });
    }
    const updates = Object.fromEntries(entries);
    const saved = await NotificationPreference.findOneAndUpdate(
      { userId: req.user.userid },
      { $set: updates, $setOnInsert: { userId: req.user.userid } },
      { new: true, upsert: true, runValidators: true, setDefaultsOnInsert: true }
    ).lean();
    return res.status(200).json({
      success: true,
      data: Object.fromEntries(preferences.map((key) => [key, saved[key]])),
    });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
};
