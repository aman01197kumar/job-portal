import express from "express";
import {
  createConversation,
  deleteMessage,
  getConversationMessages,
  getConversations,
  getUnreadMessageCount,
  markMessageDelivered,
  markConversationMessagesRead,
  sendConversationMessage,
} from "../controllers/message.controller.js";
import { auth } from "../middlewares/auth.middleware.js";

const messageRouter = express.Router();
messageRouter.use(auth);

messageRouter.get("/conversations", getConversations);
messageRouter.post("/conversations/:recipientId", createConversation);
messageRouter.get("/conversations/:conversationId/messages", getConversationMessages);
messageRouter.post("/conversations/:conversationId/messages", sendConversationMessage);
messageRouter.patch("/conversations/:conversationId/read", markConversationMessagesRead);
messageRouter.patch("/:messageId/delivered", markMessageDelivered);
messageRouter.get("/unread-count", getUnreadMessageCount);
messageRouter.delete("/:messageId", deleteMessage);

export { messageRouter };
