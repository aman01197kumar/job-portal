import mongoose from "mongoose";
import { Conversation } from "../models/conversation.schema.js";
import { Message } from "../models/message.schema.js";
import { User } from "../models/user.schema.js";
import { UserProfile } from "../models/userProfile.schema.js";
import { JobPost } from "../models/jobPost.schema.js";
import { APPLIEDJOBS } from "../models/appliedJobs.schema.js";
import { createNotification } from "./notificationService.js";
import { getSocketServer } from "./socketState.js";

export const isConversationParticipant = (conversation, userId) =>
  conversation?.participantIds.some((participant) => {
    const participantId = participant?._id ?? participant;
    return participantId?.equals
      ? participantId.equals(userId)
      : String(participantId) === String(userId);
  }) ?? false;

const hasRejectedApplicationBetweenUsers = async (firstUserId, secondUserId) => {
  const [firstUserJobs, secondUserJobs] = await Promise.all([
    JobPost.distinct("_id", { userId: firstUserId }),
    JobPost.distinct("_id", { userId: secondUserId }),
  ]);
  if (!firstUserJobs.length && !secondUserJobs.length) return false;

  return Boolean(
    await APPLIEDJOBS.exists({
      applicationStatus: "Rejected",
      $or: [
        { userId: firstUserId, jobId: { $in: secondUserJobs } },
        { userId: secondUserId, jobId: { $in: firstUserJobs } },
      ],
    })
  );
};

export const addMessageSenders = async (messages) => {
  if (!messages.length) return [];
  const senderIds = [...new Set(messages.map((message) => String(message.senderId)))];
  const [users, profiles] = await Promise.all([
    User.find({ _id: { $in: senderIds } })
      .select("full_name feature_selection")
      .lean(),
    UserProfile.find({ userId: { $in: senderIds } })
      .select("userId username")
      .lean(),
  ]);
  const userById = new Map(users.map((user) => [String(user._id), user]));
  const profileByUserId = new Map(
    profiles.map((profile) => [String(profile.userId), profile])
  );
  return messages.map((message) => {
    const senderId = String(message.senderId);
    const user = userById.get(senderId);
    if (!user) return message;
    return {
      ...message,
      sender: {
        _id: user._id,
        username: profileByUserId.get(senderId)?.username || user.full_name,
        full_name: user.full_name,
        feature_selection: user.feature_selection,
      },
    };
  });
};

export const addMessageSender = async (message) => {
  const [enrichedMessage] = await addMessageSenders([
    typeof message.toObject === "function" ? message.toObject() : message,
  ]);
  return enrichedMessage;
};

export const getOrCreateConversation = async (
  userId,
  recipientId,
  context,
  allowRejected = false
) => {
  if (
    !mongoose.Types.ObjectId.isValid(userId) ||
    !mongoose.Types.ObjectId.isValid(recipientId)
  ) {
    throw new Error("Invalid user ID");
  }
  if (String(userId) === String(recipientId)) {
    throw new Error("You cannot start a conversation with yourself");
  }
  if (
    !allowRejected &&
    (await hasRejectedApplicationBetweenUsers(userId, recipientId))
  ) {
    throw new Error("This conversation is closed because the application was rejected");
  }
  const participantIds = [userId, recipientId].sort((a, b) =>
    String(a).localeCompare(String(b))
  );
  const users = await User.find({ _id: { $in: participantIds } })
    .select("full_name feature_selection")
    .lean();
  if (users.length !== participantIds.length) {
    throw new Error("Recipient not found");
  }
  const profiles = await UserProfile.find({
    userId: { $in: participantIds },
  })
    .select("userId username")
    .lean();
  const profileByUserId = new Map(
    profiles.map((profile) => [String(profile.userId), profile])
  );
  const userById = new Map(users.map((user) => [String(user._id), user]));
  const participants = participantIds.map((participantId) => {
    const user = userById.get(String(participantId));
    const username = profileByUserId.get(String(participantId))?.username?.trim();
    return {
      userId: participantId,
      username: username && username !== String(participantId)
        ? username
        : user.full_name,
      full_name: user.full_name,
    };
  });
  const participantKey = participantIds.map(String).join(":");
  const update = {
    $setOnInsert: { participantIds, participantKey },
    $set: {
      participants,
      ...(context && {
        contextJobId: context.jobId,
        contextJobTitle: context.jobTitle,
        contextCompanyName: context.companyName,
      }),
    },
  };
  try {
    return await Conversation.findOneAndUpdate(
      { participantKey },
      update,
      { new: true, upsert: true, setDefaultsOnInsert: true }
    );
  } catch (error) {
    if (error.code !== 11000) throw error;
    return Conversation.findOne({ participantKey });
  }
};

export const sendMessage = async (senderId, conversationId, content) => {
  const text = typeof content === "string" ? content.trim() : "";
  if (!text || text.length > 5000) {
    throw new Error("Message must contain 1 to 5000 characters");
  }
  if (!mongoose.Types.ObjectId.isValid(conversationId)) {
    throw new Error("Invalid conversation ID");
  }

  const conversation = await Conversation.findById(conversationId);
  if (!conversation || !isConversationParticipant(conversation, senderId)) {
    throw new Error("Conversation not found");
  }
  const recipientId = conversation.participantIds.find(
    (participantId) => !participantId.equals(senderId)
  );
  if (
    conversation.closedAt ||
    (await hasRejectedApplicationBetweenUsers(senderId, recipientId))
  ) {
    throw new Error("This conversation is closed because the application was rejected");
  }

  const message = await Message.create({
    conversationId,
    senderId,
    content: text,
    readBy: [{ userId: senderId, readAt: new Date() }],
  });
  await Conversation.updateOne(
    { _id: conversationId },
    {
      $set: {
        lastMessage: {
          messageId: message._id,
          senderId,
          text,
          sentAt: message.createdAt,
        },
        updatedAt: message.createdAt,
      },
    }
  );

  const messageWithSender = await addMessageSender(message);
  const io = getSocketServer();
  if (io) {
    for (const participantId of conversation.participantIds) {
      io.to(`user:${participantId}`).emit("message:new", messageWithSender);
    }
  }

  try {
    await createNotification({
      userId: recipientId,
      actorId: senderId,
      type: "message",
      title: "New message",
      body: text.slice(0, 160),
      entityId: conversation._id,
    });
  } catch (error) {
    console.error("Failed to create message notification:", error);
  }
  return messageWithSender;
};

export const closeRejectedApplicationConversation = async ({
  employerId,
  candidateId,
  jobId,
  applicationId,
  jobTitle,
  companyName,
}) => {
  const participantKey = [employerId, candidateId]
    .map(String)
    .sort((left, right) => left.localeCompare(right))
    .join(":");
  const existingConversation = await Conversation.findOne({ participantKey });
  if (!existingConversation) return null;

  const closedAt = new Date();
  const conversation =
    (await Conversation.findOneAndUpdate(
      { _id: existingConversation._id, closedAt: null },
      {
        $set: {
          closedAt,
          closedReason: "application_rejected",
          contextJobId: jobId,
          contextJobTitle: jobTitle,
          contextCompanyName: companyName,
        },
      },
      { new: true }
    )) || (await Conversation.findById(existingConversation._id));

  const systemMessageKey = `application-rejected:${applicationId}`;
  const content = `Thank you for your interest in the ${jobTitle} position at ${companyName}. We are not selecting your application this time, but we will notify you if this position resumes.`;
  let finalMessage = await Message.findOne({ systemMessageKey });
  let isNewMessage = false;
  if (!finalMessage) {
    try {
      finalMessage = await Message.create({
        conversationId: conversation._id,
        senderId: employerId,
        content,
        systemMessageKey,
        readBy: [{ userId: employerId, readAt: closedAt }],
      });
      isNewMessage = true;
    } catch (error) {
      if (error.code !== 11000) throw error;
      finalMessage = await Message.findOne({ systemMessageKey });
    }
  }

  await Conversation.updateOne(
    { _id: conversation._id },
    {
      $set: {
        lastMessage: {
          messageId: finalMessage._id,
          senderId: employerId,
          text: finalMessage.content,
          sentAt: finalMessage.createdAt,
        },
        updatedAt: finalMessage.createdAt,
      },
    }
  );

  const messageWithSender = await addMessageSender(finalMessage);
  const io = getSocketServer();
  if (io) {
    if (isNewMessage) {
      for (const participantId of conversation.participantIds) {
        io.to(`user:${participantId}`).emit("message:new", messageWithSender);
      }
    }
    for (const participantId of conversation.participantIds) {
      io.to(`user:${participantId}`).emit("conversation:closed", {
        conversationId: conversation._id,
        closedAt: conversation.closedAt,
        reason: conversation.closedReason,
      });
    }
  }

  try {
    await createNotification({
      userId: candidateId,
      actorId: employerId,
      type: "message",
      title: "Conversation closed",
      body: content,
      entityId: conversation._id,
    });
  } catch (error) {
    console.error("Failed to notify candidate about the final message:", error);
  }

  return { conversation, message: messageWithSender };
};

export const markConversationRead = async (userId, conversationId) => {
  const conversation = await Conversation.findById(conversationId);
  if (!conversation || !isConversationParticipant(conversation, userId)) {
    throw new Error("Conversation not found");
  }

  const readAt = new Date();
  const result = await Message.updateMany(
    {
      conversationId,
      senderId: { $ne: userId },
      "readBy.userId": { $ne: userId },
    },
    { $push: { readBy: { userId, readAt } } }
  );

  getSocketServer()?.to(`user:${conversation.participantIds.find(
    (participantId) => !participantId.equals(userId)
  )}`).emit("message:read", { conversationId, readerId: userId, readAt });
  return result.modifiedCount;
};

export const markMessageDelivered = async (userId, messageId) => {
  if (!mongoose.Types.ObjectId.isValid(messageId)) {
    throw new Error("Invalid message ID");
  }

  const message = await Message.findById(messageId);
  if (!message || message.senderId.equals(userId)) {
    throw new Error("Message not found");
  }

  const conversation = await Conversation.findById(message.conversationId);
  if (!isConversationParticipant(conversation, userId)) {
    throw new Error("Message not found");
  }

  const deliveredAt = new Date();
  const result = await Message.updateOne(
    { _id: messageId, "deliveredTo.userId": { $ne: userId } },
    { $push: { deliveredTo: { userId, deliveredAt } } }
  );

  if (result.modifiedCount) {
    getSocketServer()?.to(`user:${message.senderId}`).emit("message:delivered", {
      conversationId: message.conversationId,
      messageId: message._id,
      recipientId: userId,
      deliveredAt,
    });
  }

  return { delivered: true, deliveredAt };
};

export const deleteMessage = async (userId, messageId) => {
  if (!mongoose.Types.ObjectId.isValid(messageId)) {
    throw new Error("Invalid message ID");
  }
  const message = await Message.findOne({
    _id: messageId,
    senderId: userId,
    deletedAt: null,
  });
  if (!message) throw new Error("Message not found");

  message.deletedAt = new Date();
  message.content = "This message was deleted";
  await message.save();
  await Conversation.updateOne(
    { _id: message.conversationId, "lastMessage.messageId": message._id },
    { $set: { "lastMessage.text": message.content } }
  );

  const conversation = await Conversation.findById(message.conversationId);
  const io = getSocketServer();
  if (io && conversation) {
    for (const participantId of conversation.participantIds) {
      io.to(`user:${participantId}`).emit("message:deleted", {
        messageId: message._id,
        conversationId: message.conversationId,
        content: message.content,
        deletedAt: message.deletedAt,
      });
    }
  }
  return addMessageSender(message);
};
