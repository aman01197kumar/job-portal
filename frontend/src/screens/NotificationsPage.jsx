import { useCallback, useEffect, useState } from "react";
import { Bell, Check, LoaderCircle, Trash2 } from "lucide-react";
import { useNavigate } from "react-router-dom";
import {
  deleteNotification,
  getNotificationPreferences,
  getNotifications,
  markAllNotificationsRead,
  markNotificationRead,
  updateNotificationPreferences,
} from "../services/api";
import { connectRealtime } from "../services/realtime";

const preferenceLabels = {
  job_application: "Job applications",
  interview: "Interviews",
  job_posting: "New job postings",
  message: "Messages",
};

const NotificationsPage = ({ token }) => {
  const [notifications, setNotifications] = useState([]);
  const [preferences, setPreferences] = useState({});
  const [loading, setLoading] = useState(true);
  const [loadingOlder, setLoadingOlder] = useState(false);
  const [error, setError] = useState("");
  const navigate = useNavigate();

  const loadNotifications = useCallback(async (before) => {
    const response = await getNotifications(token, {
      limit: 30,
      ...(before ? { before } : {}),
    });
    return response.data.data;
  }, [token]);

  useEffect(() => {
    if (!token) return undefined;
    let active = true;
    setLoading(true);
    setError("");

    Promise.all([loadNotifications(), getNotificationPreferences(token)])
      .then(([items, preferenceResponse]) => {
        if (!active) return;
        setNotifications(items);
        setPreferences(preferenceResponse.data.data);
      })
      .catch((requestError) => {
        if (active) {
          setError(
            requestError.response?.data?.message ||
              "Could not load notifications. Please try again."
          );
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    const socket = connectRealtime(token);
    const handleNotification = (notification) => {
      setNotifications((current) => [
        notification,
        ...current.filter((item) => item._id !== notification._id),
      ]);
    };
    socket.on("notification:new", handleNotification);

    return () => {
      active = false;
      socket.disconnect();
    };
  }, [loadNotifications, token]);

  const handleNotificationClick = async (notification) => {
    try {
      if (!notification.readAt) {
        await markNotificationRead(token, notification._id);
        setNotifications((current) =>
          current.map((item) =>
            item._id === notification._id
              ? { ...item, readAt: new Date().toISOString() }
              : item
          )
        );
      }
      if (notification.type === "job_application" && notification.metadata?.jobId) {
        navigate(
          `/admin/job-posted/${encodeURIComponent(notification.metadata.jobId)}/applicants`
        );
      }
    } catch (requestError) {
      setError(
        requestError.response?.data?.message ||
          "Could not open this notification."
      );
    }
  };

  const handleMarkAllRead = async () => {
    try {
      await markAllNotificationsRead(token);
      const readAt = new Date().toISOString();
      setNotifications((current) =>
        current.map((item) => ({ ...item, readAt: item.readAt || readAt }))
      );
    } catch (requestError) {
      setError(
        requestError.response?.data?.message || "Could not mark notifications as read."
      );
    }
  };

  const handleDelete = async (notificationId) => {
    try {
      await deleteNotification(token, notificationId);
      setNotifications((current) =>
        current.filter((item) => item._id !== notificationId)
      );
    } catch (requestError) {
      setError(
        requestError.response?.data?.message || "Could not delete notification."
      );
    }
  };

  const handlePreferenceChange = async (key, enabled) => {
    try {
      const response = await updateNotificationPreferences(token, {
        [key]: enabled,
      });
      setPreferences(response.data.data);
    } catch (requestError) {
      setError(
        requestError.response?.data?.message ||
          "Could not update notification preferences."
      );
    }
  };

  const handleLoadOlder = async () => {
    const oldest = notifications.at(-1);
    if (!oldest) return;
    setLoadingOlder(true);
    setError("");
    try {
      const older = await loadNotifications(oldest.createdAt);
      setNotifications((current) => [
        ...current,
        ...older.filter(
          (item) => !current.some((existing) => existing._id === item._id)
        ),
      ]);
    } catch (requestError) {
      setError(
        requestError.response?.data?.message ||
          "Could not load older notifications."
      );
    } finally {
      setLoadingOlder(false);
    }
  };

  const unreadCount = notifications.filter((item) => !item.readAt).length;

  return (
    <main className="min-h-screen bg-slate-50 px-4 py-8 sm:px-6 lg:px-8">
      <div className="mx-auto max-w-4xl">
        <button
          type="button"
          onClick={() => navigate("/dashboard")}
          className="mb-5 text-sm font-medium text-blue-700 hover:text-blue-900"
        >
          ← Back to dashboard
        </button>

        <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
          <header className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-200 p-6">
            <div className="flex items-center gap-3">
              <span className="rounded-xl bg-blue-50 p-3 text-blue-700">
                <Bell className="h-6 w-6" />
              </span>
              <div>
                <h1 className="text-2xl font-bold text-slate-900">Notifications</h1>
                <p className="text-sm text-slate-500">
                  {unreadCount} unread in this page
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={handleMarkAllRead}
              disabled={!unreadCount}
              className="inline-flex items-center gap-2 rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50"
            >
              <Check className="h-4 w-4" />
              Mark all read
            </button>
          </header>

          {error && (
            <p role="alert" className="border-b border-red-100 bg-red-50 px-6 py-3 text-sm text-red-700">
              {error}
            </p>
          )}

          {loading ? (
            <div className="flex items-center justify-center gap-2 p-12 text-slate-500">
              <LoaderCircle className="h-5 w-5 animate-spin" />
              Loading notifications…
            </div>
          ) : notifications.length ? (
            <>
              <ul className="divide-y divide-slate-100">
                {notifications.map((notification) => (
                  <li
                    key={notification._id}
                    className={`flex items-start gap-4 p-5 ${
                      notification.readAt ? "bg-white" : "bg-blue-50/60"
                    }`}
                  >
                    <span
                      className={`mt-1 h-2.5 w-2.5 shrink-0 rounded-full ${
                        notification.readAt ? "bg-slate-200" : "bg-blue-600"
                      }`}
                      aria-label={notification.readAt ? "Read" : "Unread"}
                    />
                    <button
                      type="button"
                      onClick={() => handleNotificationClick(notification)}
                      className="min-w-0 flex-1 text-left"
                    >
                      <p className="font-semibold text-slate-900">
                        {notification.title}
                      </p>
                      <p className="mt-1 text-sm text-slate-600">
                        {notification.body}
                      </p>
                      <p className="mt-2 text-xs text-slate-400">
                        {new Date(notification.createdAt).toLocaleString()}
                      </p>
                      {notification.type === "job_application" && notification.metadata?.jobId && (
                        <span className="mt-2 block text-xs font-semibold text-blue-700">
                          View applicants
                        </span>
                      )}
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDelete(notification._id)}
                      aria-label="Delete notification"
                      className="rounded-lg p-2 text-slate-400 hover:bg-red-50 hover:text-red-600"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </li>
                ))}
              </ul>
              {notifications.length >= 30 && (
                <div className="border-t border-slate-100 p-4 text-center">
                  <button
                    type="button"
                    onClick={handleLoadOlder}
                    disabled={loadingOlder}
                    className="inline-flex items-center gap-2 text-sm font-semibold text-blue-700 hover:text-blue-900 disabled:opacity-50"
                  >
                    {loadingOlder && <LoaderCircle className="h-4 w-4 animate-spin" />}
                    Load older notifications
                  </button>
                </div>
              )}
            </>
          ) : (
            <p className="p-12 text-center text-sm text-slate-500">
              You’re all caught up. New activity will appear here.
            </p>
          )}
        </section>

        <section className="mt-6 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
          <h2 className="text-lg font-semibold text-slate-900">
            Notification preferences
          </h2>
          <p className="mt-1 text-sm text-slate-500">
            Choose which in-app notifications you receive.
          </p>
          <div className="mt-4 divide-y divide-slate-100">
            {Object.entries(preferenceLabels).map(([key, label]) => (
              <label
                key={key}
                className="flex cursor-pointer items-center justify-between gap-4 py-3"
              >
                <span className="text-sm font-medium text-slate-700">{label}</span>
                <input
                  type="checkbox"
                  checked={preferences[key] ?? true}
                  onChange={(event) =>
                    handlePreferenceChange(key, event.target.checked)
                  }
                  className="h-4 w-4 accent-blue-600"
                />
              </label>
            ))}
          </div>
        </section>
      </div>
    </main>
  );
};

export default NotificationsPage;
