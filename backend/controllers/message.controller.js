import mongoose from "mongoose";
import { Conversation } from "../models/conversation.schema.js";
import { Message } from "../models/message.schema.js";
import { APPLIEDJOBS } from "../models/appliedJobs.schema.js";
import { JobPost } from "../models/jobPost.schema.js";
import { User } from "../models/user.schema.js";
import { UserProfile } from "../models/userProfile.schema.js";
import { isUserOnline } from "../utils/socketState.js";
import {
  deleteMessage as deleteMessageForUser,
  getOrCreateConversation,
  isConversationParticipant,
  addMessageSenders,
  markMessageDelivered as markMessageDeliveredForUser,
  markConversationRead,
  sendMessage,
} from "../utils/messagingService.js";

const parseLimit = (value) => {
  const limit = Number.parseInt(value, 10);
  return Number.isInteger(limit) && limit > 0 ? Math.min(limit, 100) : 30;
};

const errorResponse = (res, error) => {
  const status = error.message.includes("closed")
    ? 409
    : error.message.includes("Invalid") ||
    error.message.includes("cannot") ||
    error.message.includes("must contain")
    ? 400
    : error.message.includes("not found")
      ? 404
      : 500;
  return res.status(status).json({ success: false, message: error.message });
};

const addParticipantProfiles = async (participants, participantSnapshots = []) => {
  if (!participants.length) return [];
  const participantIds = participants.map(
    (participant) => participant?._id ?? participant?.userId ?? participant
  );
  const users = await User.find({ _id: { $in: participantIds } })
    .select("full_name fullName username feature_selection")
    .lean();
  const userById = new Map(users.map((user) => [String(user._id), user]));
  const snapshotByUserId = new Map(
    participantSnapshots.map((participant) => [
      String(participant.userId ?? participant._id),
      participant,
    ])
  );
  const employerIds = users
    .filter((user) => {
      const role = user.feature_selection?.toLowerCase() || "";
      return role.includes("employer") || role.includes("recruiter");
    })
    .map((user) => user._id);
  const [profiles, employerJobs] = await Promise.all([
    UserProfile.find({ userId: { $in: participantIds } })
      .select("userId username jobTitle company location profile_img")
      .lean(),
    JobPost.find({ userId: { $in: employerIds } })
      .sort({ createdAt: -1 })
      .select("userId organisation_name")
      .lean(),
  ]);
  const profileByUserId = new Map(
    profiles.map((profile) => [String(profile.userId), profile])
  );
  const organizationByUserId = new Map();
  for (const job of employerJobs) {
    const userId = String(job.userId);
    if (!organizationByUserId.has(userId)) {
      organizationByUserId.set(userId, job.organisation_name);
    }
  }
  return participantIds.flatMap((participantId) => {
    const userId = String(participantId);
    const user = userById.get(userId) || snapshotByUserId.get(userId);
    if (!user) return [];
    const resolvedUserId = user._id || user.userId || participantId;
    const profile = profileByUserId.get(String(resolvedUserId));
    const fullName =
      user.full_name ||
      user.fullName ||
      user.username ||
      profile?.username ||
      "";
    const storedUsername = profile?.username?.trim() || user.username?.trim();
    const username =
      storedUsername && storedUsername !== userId ? storedUsername : fullName;
    return {
      ...user,
      _id: resolvedUserId,
      userId: resolvedUserId,
      username,
      full_name: fullName,
      jobTitle: profile?.jobTitle || "",
      company: profile?.company || "",
      organizationName:
        profile?.company || organizationByUserId.get(userId) || "",
      location: profile?.location || "",
      profile_img: profile?.profile_img || "",
    };
  });
};

const toParticipantSnapshots = (participants) =>
  participants.map(({ _id, userId, username, full_name }) => ({
    userId: userId || _id,
    username,
    full_name,
  }));

const getParticipantRoles = (participants) => {
  const isRole = (participant, role) => {
    const selection = participant.feature_selection?.toLowerCase() || "";
    return role === "employer"
      ? selection.includes("employer") || selection.includes("recruiter")
      : selection.includes("job seeker") ||
          selection.includes("job-seeker") ||
          selection.includes("applicant");
  };
  return {
    jobSeeker: participants.find((participant) => isRole(participant, "jobSeeker")) || null,
    employer: participants.find((participant) => isRole(participant, "employer")) || null,
  };
};

const getOtherParticipant = (participants, currentUserId, contextCompanyName = "") => {
  const otherParticipant = participants.find(
    (participant) => String(participant._id) !== String(currentUserId)
  );
  if (!otherParticipant) return null;

  const currentUser = participants.find(
    (participant) => String(participant._id) === String(currentUserId)
  );
  const currentRole = currentUser?.feature_selection?.toLowerCase() || "";
  const otherRole = otherParticipant.feature_selection?.toLowerCase() || "";
  const isJobSeeker =
    currentRole.includes("job seeker") ||
    currentRole.includes("job-seeker") ||
    currentRole.includes("applicant");
  const isEmployer =
    otherRole.includes("employer") || otherRole.includes("recruiter");

  return {
    ...otherParticipant,
    displayName:
      isJobSeeker && isEmployer
        ? contextCompanyName ||
          otherParticipant.organizationName ||
          otherParticipant.company ||
          otherParticipant.full_name ||
          "Employer"
        : otherParticipant.username ||
          otherParticipant.full_name ||
          "Unknown participant",
  };
};

export const createConversation = async (req, res) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.recipientId)) {
      return res.status(400).json({ success: false, message: "Invalid user ID" });
    }

    let context;
    if (req.body?.jobId) {
      if (!mongoose.Types.ObjectId.isValid(req.body.jobId)) {
        return res.status(400).json({ success: false, message: "Invalid job ID" });
      }
      const [application, job] = await Promise.all([
        APPLIEDJOBS.findOne({
          jobId: req.body.jobId,
          userId: req.params.recipientId,
        }),
        JobPost.findOne({
          _id: req.body.jobId,
          userId: req.user.userid,
        }),
      ]);
      if (!application || !job) {
        return res.status(404).json({
          success: false,
          message: "Applicant not found for this job",
        });
      }
      context = {
        jobId: job._id,
        jobTitle: application.job_profile,
        companyName: job.organisation_name,
      };
    }

    const conversation = await getOrCreateConversation(
      req.user.userid,
      req.params.recipientId,
      context
    );
    const participantIds = await addParticipantProfiles(
      conversation.participantIds,
      conversation.participants
    );
    const otherParticipant = getOtherParticipant(
      participantIds,
      req.user.userid,
      conversation.contextCompanyName
    );
    return res.status(200).json({
      success: true,
      data: {
        ...conversation.toObject(),
        participantIds,
        participants: participantIds,
        otherParticipant,
        ...getParticipantRoles(participantIds),
      },
    });
  } catch (error) {
    return errorResponse(res, error);
  }
};

export const getConversations = async (req, res) => {
  try {
    const conversations = await Conversation.find({
      participantIds: req.user.userid,
    })
      .sort({ updatedAt: -1 })
      .lean();
    const allParticipants = conversations.flatMap(
      (conversation) => conversation.participantIds
    );
    const participantsWithProfiles = await addParticipantProfiles(
      allParticipants,
      conversations.flatMap((conversation) => conversation.participants || [])
    );
    const conversationsMissingParticipants = new Set(
      conversations
        .filter((conversation) => !conversation.participants?.length)
        .map((conversation) => String(conversation._id))
    );
    const participantById = new Map(
      participantsWithProfiles.map((participant) => [
        String(participant._id),
        participant,
      ])
    );
    const data = await Promise.all(
      conversations.map(async (conversation) => {
        const participantIds = conversation.participantIds
          .map((participant) =>
            participantById.get(String(participant?._id ?? participant))
          )
          .filter(Boolean);
        const otherParticipant = getOtherParticipant(
          participantIds,
          req.user.userid,
          conversation.contextCompanyName
        );
        const unreadCount = await Message.countDocuments({
          conversationId: conversation._id,
          senderId: { $ne: req.user.userid },
          "readBy.userId": { $ne: req.user.userid },
        });
        return {
          ...conversation,
          participantIds,
          participants: participantIds,
          otherParticipant,
          ...getParticipantRoles(participantIds),
          isOnline: isUserOnline(String(otherParticipant?._id)),
          unreadCount,
        };
      })
    );
    const participantUpdates = data
      .filter((conversation) =>
        conversationsMissingParticipants.has(String(conversation._id))
      )
      .map((conversation) => ({
        updateOne: {
          filter: {
            _id: conversation._id,
            $or: [
              { participants: { $exists: false } },
              { participants: { $size: 0 } },
            ],
          },
          update: {
            $set: { participants: toParticipantSnapshots(conversation.participants) },
          },
        },
      }));
    if (participantUpdates.length) {
      await Conversation.bulkWrite(participantUpdates, { ordered: false });
    }
    return res.status(200).json({ success: true, data });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
};

export const getConversationMessages = async (req, res) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.conversationId)) {
      return res.status(400).json({ success: false, message: "Invalid conversation ID" });
    }
    const conversation = await Conversation.findById(
      req.params.conversationId
    ).lean();

    console.log(conversation,'conversation');
    if (!isConversationParticipant(conversation, req.user.userid)) {
      return res.status(404).json({ success: false, message: "Conversation not found" });
    }
    const participants = await addParticipantProfiles(
      conversation.participantIds,
      conversation.participants
    );
    if (!conversation.participants?.length) {
      await Conversation.updateOne(
        {
          _id: conversation._id,
          $or: [
            { participants: { $exists: false } },
            { participants: { $size: 0 } },
          ],
        },
        { $set: { participants: toParticipantSnapshots(participants) } }
      );
    }
    const otherParticipant = getOtherParticipant(
      participants,
      req.user.userid,
      conversation.contextCompanyName
    );
    const query = { conversationId: conversation._id };
    if (req.query.before) {
      const before = new Date(req.query.before);
      if (Number.isNaN(before.getTime())) {
        return res.status(400).json({ success: false, message: "Invalid before date" });
      }
      query.createdAt = { $lt: before };
    }
    const messages = await Message.find(query)
      .sort({ createdAt: -1 })
      .limit(parseLimit(req.query.limit))
      .lean();
    const data = await addMessageSenders(messages.reverse());
    return res.status(200).json({
      success: true,
      data,
      participants,
      otherParticipant,
      ...getParticipantRoles(participants),
    });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
};

export const sendConversationMessage = async (req, res) => {
  try {
    const message = await sendMessage(
      req.user.userid,
      req.params.conversationId,
      req.body?.content
    );
    return res.status(201).json({ success: true, data: message });
  } catch (error) {
    return errorResponse(res, error);
  }
};

export const markConversationMessagesRead = async (req, res) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.conversationId)) {
      return res.status(400).json({ success: false, message: "Invalid conversation ID" });
    }
    const modifiedCount = await markConversationRead(
      req.user.userid,
      req.params.conversationId
    );
    return res.status(200).json({ success: true, modifiedCount });
  } catch (error) {
    return errorResponse(res, error);
  }
};

export const markMessageDelivered = async (req, res) => {
  try {
    const data = await markMessageDeliveredForUser(
      req.user.userid,
      req.params.messageId
    );
    return res.status(200).json({ success: true, data });
  } catch (error) {
    return errorResponse(res, error);
  }
};

export const getUnreadMessageCount = async (req, res) => {
  try {
    const count = await Message.countDocuments({
      conversationId: {
        $in: await Conversation.distinct("_id", {
          participantIds: req.user.userid,
        }),
      },
      senderId: { $ne: req.user.userid },
      "readBy.userId": { $ne: req.user.userid },
    });
    return res.status(200).json({ success: true, count });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
};

export const deleteMessage = async (req, res) => {
  try {
    const message = await deleteMessageForUser(
      req.user.userid,
      req.params.messageId
    );
    return res.status(200).json({ success: true, data: message });
  } catch (error) {
    return errorResponse(res, error);
  }
};
