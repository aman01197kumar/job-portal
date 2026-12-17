import jwt from "jsonwebtoken";
import mongoose from "mongoose";
import { Server } from "socket.io";
import { Conversation } from "../models/conversation.schema.js";
import { sendMessage } from "./messagingService.js";
import {
  addOnlineSocket,
  removeOnlineSocket,
  setSocketServer,
} from "./socketState.js";

const allowedOrigins = ["http://localhost:5173", "https://oppmore.vercel.app"];

export const initializeSocket = (httpServer) => {
  const io = new Server(httpServer, {
    cors: { origin: allowedOrigins, credentials: true },
  });
  setSocketServer(io);

  io.use((socket, next) => {
    try {
      const token =
        socket.handshake.auth?.token ??
        socket.handshake.headers.authorization?.replace(/^Bearer\s+/i, "");
      if (!token) return next(new Error("Authentication required"));
      const decoded = jwt.verify(token, process.env.SECRET_KEY);
      if (!mongoose.Types.ObjectId.isValid(decoded.userid)) {
        return next(new Error("Invalid authentication token"));
      }
      socket.userId = String(decoded.userid);
      return next();
    } catch {
      return next(new Error("Invalid authentication token"));
    }
  });

  io.on("connection", (socket) => {
    const userRoom = `user:${socket.userId}`;
    socket.join(userRoom);
    if (addOnlineSocket(socket.userId, socket.id)) {
      socket.broadcast.emit("presence:online", { userId: socket.userId });
    }

    socket.on("message:send", async (payload = {}, acknowledge = () => {}) => {
      try {
        const message = await sendMessage(
          socket.userId,
          payload.conversationId,
          payload.content
        );
        if (typeof acknowledge === "function") {
          acknowledge({ success: true, data: message });
        }
      } catch (error) {
        if (typeof acknowledge === "function") {
          acknowledge({ success: false, message: error.message });
        }
      }
    });

    const setTyping = async (conversationId, isTyping) => {
      try {
        if (!mongoose.Types.ObjectId.isValid(conversationId)) return;
        const conversation = await Conversation.findById(conversationId);
        if (!conversation?.participantIds.some((id) => id.equals(socket.userId))) {
          return;
        }
        for (const participantId of conversation.participantIds) {
          if (!participantId.equals(socket.userId)) {
            io.to(`user:${participantId}`).emit("typing", {
              conversationId,
              userId: socket.userId,
              isTyping,
            });
          }
        }
      } catch (error) {
        console.error("Failed to update typing status:", error);
      }
    };

    socket.on("typing:start", ({ conversationId } = {}) =>
      setTyping(conversationId, true)
    );
    socket.on("typing:stop", ({ conversationId } = {}) =>
      setTyping(conversationId, false)
    );

    socket.on("disconnect", () => {
      if (removeOnlineSocket(socket.userId, socket.id)) {
        socket.broadcast.emit("presence:offline", { userId: socket.userId });
      }
    });
  });

  return io;
};
