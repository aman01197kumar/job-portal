import { useEffect, useState } from "react";
import { jwtDecode } from "jwt-decode";
import {
  getUnreadMessageCount,
  getUnreadNotificationCount,
} from "../services/api";
import { connectRealtime } from "../services/realtime";

const readCounts = async (token, setCounts) => {
  try {
    const [messages, notifications] = await Promise.all([
      getUnreadMessageCount(token),
      getUnreadNotificationCount(token),
    ]);
    setCounts({
      messages: messages.data.count,
      notifications: notifications.data.count,
    });
  } catch (error) {
    console.error("Could not load unread counts:", error);
  }
};

const useRealtimeCounts = (token) => {
  const [counts, setCounts] = useState({ messages: 0, notifications: 0 });

  useEffect(() => {
    if (!token) {
      setCounts({ messages: 0, notifications: 0 });
      return undefined;
    }

    let userId;
    try {
      userId = jwtDecode(token).userid;
    } catch (error) {
      console.error("Could not read the current user from the session:", error);
    }

    readCounts(token, setCounts);
    const socket = connectRealtime(token);
    const refresh = () => readCounts(token, setCounts);
    const handleNotification = () =>
      setCounts((current) => ({
        ...current,
        notifications: current.notifications + 1,
      }));
    const handleMessage = (message) => {
      if (String(message.senderId) !== String(userId)) {
        setCounts((current) => ({
          ...current,
          messages: current.messages + 1,
        }));
      }
    };

    socket.on("notification:new", handleNotification);
    socket.on("message:new", handleMessage);
    socket.on("message:read", refresh);
    window.addEventListener("oppmore:refresh-unread", refresh);

    return () => {
      window.removeEventListener("oppmore:refresh-unread", refresh);
      socket.disconnect();
    };
  }, [token]);

  return counts;
};

export default useRealtimeCounts;
