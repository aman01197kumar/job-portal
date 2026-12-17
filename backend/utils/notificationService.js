import mongoose from "mongoose";
import { Notification } from "../models/notification.schema.js";
import { NotificationPreference } from "../models/notificationPreference.schema.js";
import { User } from "../models/user.schema.js";
import { getSocketServer } from "./socketState.js";

export const createNotification = async ({
  userId,
  actorId = null,
  type,
  title,
  body,
  entityId = null,
  metadata = {},
}) => {
  const preferences = await NotificationPreference.findOne({ userId }).lean();
  if (preferences && preferences[type] === false) return null;

  const notification = await Notification.create({
    userId,
    actorId,
    type,
    title,
    body,
    entityId,
    metadata,
  });

  getSocketServer()?.to(`user:${userId}`).emit("notification:new", notification);
  return notification;
};

export const notifyJobPosting = async (job) => {
  const recipients = await User.find({ _id: { $ne: job.userId } })
    .select("_id")
    .lean();
  if (!recipients.length) return;

  const recipientIds = recipients.map(({ _id }) => _id);
  const disabledPreferences = await NotificationPreference.find({
    userId: { $in: recipientIds },
    job_posting: false,
  }).distinct("userId");
  const disabledIds = new Set(disabledPreferences.map(String));
  const notifications = recipients
    .filter(({ _id }) => !disabledIds.has(String(_id)))
    .map(({ _id }) => ({
      userId: _id,
      actorId: job.userId,
      type: "job_posting",
      title: "New job posted",
      body: `${job.job_profile} at ${job.organisation_name}`,
      entityId: job._id,
    }));

  if (!notifications.length) return;
  const created = await Notification.insertMany(notifications);
  const io = getSocketServer();
  if (io) {
    for (const notification of created) {
      io.to(`user:${notification.userId}`).emit("notification:new", notification);
    }
  }
};

export const notifyInterviewScheduled = async ({
  candidateId,
  employerId,
  interviewId,
  jobTitle,
  interviewAt,
}) => {
  if (!mongoose.Types.ObjectId.isValid(candidateId)) {
    throw new Error("Invalid candidateId for interview notification");
  }
  const scheduledAt = new Date(interviewAt);
  if (Number.isNaN(scheduledAt.getTime()) || !jobTitle) {
    throw new Error("A valid interview date and job title are required");
  }
  const formattedDate = scheduledAt.toLocaleString();
  return createNotification({
    userId: candidateId,
    actorId: employerId,
    type: "interview",
    title: "Interview scheduled",
    body: `${jobTitle} interview scheduled for ${formattedDate}`,
    entityId: interviewId,
  });
};
