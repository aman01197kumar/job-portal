import express from "express";
import {
  deleteNotification,
  getNotificationPreferences,
  getNotifications,
  getUnreadNotificationCount,
  markAllNotificationsRead,
  markNotificationRead,
  updateNotificationPreferences,
} from "../controllers/notification.controller.js";
import { auth } from "../middlewares/auth.middleware.js";

const notificationRouter = express.Router();
notificationRouter.use(auth);

notificationRouter.get("/", getNotifications);
notificationRouter.get("/unread-count", getUnreadNotificationCount);
notificationRouter.get("/preferences", getNotificationPreferences);
notificationRouter.put("/preferences", updateNotificationPreferences);
notificationRouter.patch("/read-all", markAllNotificationsRead);
notificationRouter.patch("/:notificationId/read", markNotificationRead);
notificationRouter.delete("/:notificationId", deleteNotification);

export { notificationRouter };
