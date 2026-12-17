import { useEffect, useState } from "react";
import { Bell, MessageSquare } from "lucide-react";
import { useNavigate } from "react-router-dom";
import { getNotifications, markNotificationRead } from "../../services/api";
import { connectRealtime } from "../../services/realtime";

const Notifications = ({ token }) => {
  const [notifications, setNotifications] = useState([]);
  const [error, setError] = useState("");
  const navigate = useNavigate();

  useEffect(() => {
    if (!token) return undefined;
    let active = true;
    getNotifications(token, { limit: 5 })
      .then((response) => {
        if (active) setNotifications(response.data.data);
      })
      .catch((requestError) => {
        if (active) {
          setError(
            requestError.response?.data?.message ||
              "Could not load recent notifications."
          );
        }
      });

    const socket = connectRealtime(token);
    const handleNotification = (notification) => {
      setNotifications((current) => [
        notification,
        ...current.filter((item) => item._id !== notification._id),
      ].slice(0, 5));
    };
    socket.on("notification:new", handleNotification);

    return () => {
      active = false;
      socket.disconnect();
    };
  }, [token]);

  const handleNotificationClick = async (notification) => {
    if (notification.readAt) return;
    try {
      await markNotificationRead(token, notification._id);
      setNotifications((current) =>
        current.map((item) =>
          item._id === notification._id
            ? { ...item, readAt: new Date().toISOString() }
            : item
        )
      );
    } catch (requestError) {
      setError(
        requestError.response?.data?.message ||
          "Could not mark notification as read."
      );
    }
  };

  return (
    <section className="rounded-xl border border-gray-100 bg-white shadow-lg">
      <header className="flex items-center justify-between border-b border-gray-200 p-6">
        <h2 className="flex items-center text-xl font-semibold text-gray-900">
          <Bell className="mr-2 h-5 w-5 text-blue-600" />
          Recent Activity
        </h2>
        <button
          type="button"
          onClick={() => navigate("/notifications")}
          className="text-sm font-medium text-blue-700 hover:text-blue-900"
        >
          View all
        </button>
      </header>
      {error && (
        <p role="alert" className="px-6 pt-4 text-sm text-red-600">
          {error}
        </p>
      )}
      {notifications.length ? (
        <ul className="divide-y divide-gray-100 px-6">
          {notifications.map((notification) => (
            <li key={notification._id}>
              <button
                type="button"
                onClick={() => handleNotificationClick(notification)}
                className="flex w-full items-start gap-3 py-4 text-left hover:bg-gray-50"
              >
                <span
                  className={`mt-1 h-2.5 w-2.5 shrink-0 rounded-full ${
                    notification.readAt ? "bg-gray-200" : "bg-blue-600"
                  }`}
                />
                <span className="min-w-0 flex-1">
                  <span className="flex items-center gap-2 text-sm font-medium text-gray-900">
                    <MessageSquare className="h-4 w-4 shrink-0 text-gray-500" />
                    {notification.title}
                  </span>
                  <span className="mt-1 block text-sm text-gray-600">
                    {notification.body}
                  </span>
                  <span className="mt-1 block text-xs text-gray-400">
                    {new Date(notification.createdAt).toLocaleString()}
                  </span>
                </span>
              </button>
            </li>
          ))}
        </ul>
      ) : (
        <p className="p-6 text-sm text-gray-500">No recent notifications.</p>
      )}
    </section>
  );
};

export default Notifications;
