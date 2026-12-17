import { useEffect, useState } from "react";
import { Bell, LoaderCircle, MessageSquare, X } from "lucide-react";
import { useNavigate } from "react-router-dom";
import {
  getConversations,
  getNotifications,
  markNotificationRead,
} from "../../services/api";

const HeaderActivityPanel = ({ type, token, onClose }) => {
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const navigate = useNavigate();
  const isMessages = type === "messages";

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError("");

    const request = isMessages
      ? getConversations(token).then((response) =>
          response.data.data.slice(0, 5)
        )
      : getNotifications(token, { limit: 5 }).then(
          (response) => response.data.data
        );

    request
      .then((data) => {
        if (active) setItems(data);
      })
      .catch((requestError) => {
        if (active) {
          setError(
            requestError.response?.data?.message ||
              `Could not load ${isMessages ? "messages" : "notifications"}.`
          );
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [isMessages, token]);

  const openMessages = () => {
    onClose();
    navigate("/messages");
  };

  const openNotification = async (notification) => {
    if (!notification.readAt) {
      try {
        await markNotificationRead(token, notification._id);
      } catch (requestError) {
        setError(
          requestError.response?.data?.message ||
            "Could not mark notification as read."
        );
        return;
      }
    }
    onClose();
    const jobId = notification.metadata?.jobId;
    navigate(
      notification.type === "job_application" && jobId
        ? `/admin/job-posted/${encodeURIComponent(jobId)}/applicants`
        : "/notifications"
    );
  };

  return (
    <section
      aria-label={isMessages ? "Recent messages" : "Recent notifications"}
      className="absolute right-4 top-full z-50 mt-2 w-[min(24rem,calc(100vw-2rem))] overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xl"
    >
      <header className="flex items-center justify-between border-b border-slate-100 px-4 py-3">
        <h2 className="flex items-center gap-2 font-semibold text-slate-900">
          {isMessages ? (
            <MessageSquare className="h-4 w-4 text-blue-700" />
          ) : (
            <Bell className="h-4 w-4 text-blue-700" />
          )}
          {isMessages ? "Messages" : "Notifications"}
        </h2>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close panel"
          className="rounded-md p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
        >
          <X className="h-4 w-4" />
        </button>
      </header>

      {error && (
        <p role="alert" className="px-4 py-3 text-sm text-red-600">
          {error}
        </p>
      )}
      {loading ? (
        <div className="flex justify-center p-8 text-slate-500">
          <LoaderCircle className="h-5 w-5 animate-spin" />
        </div>
      ) : items.length ? (
        <ul className="max-h-80 divide-y divide-slate-100 overflow-y-auto">
          {items.map((item) => (
            <li key={item._id}>
              <button
                type="button"
                onClick={() =>
                  isMessages ? openMessages() : openNotification(item)
                }
                className="w-full px-4 py-3 text-left hover:bg-slate-50"
              >
                {isMessages ? (
                  <>
                    <span className="flex items-center justify-between gap-3">
                      <span className="truncate text-sm font-semibold text-slate-900">
                        {item.otherParticipant?.displayName ||
                          item.otherParticipant?.username ||
                          item.otherParticipant?.full_name ||
                          "Unknown participant"}
                      </span>
                      {item.unreadCount > 0 && (
                        <span className="shrink-0 rounded-full bg-blue-700 px-2 py-0.5 text-xs font-semibold text-white">
                          {item.unreadCount}
                        </span>
                      )}
                    </span>
                    <span className="mt-1 block truncate text-sm text-slate-600">
                      {item.lastMessage?.text || "Start the conversation"}
                    </span>
                  </>
                ) : (
                  <>
                    <span className="flex items-start gap-2">
                      {!item.readAt && (
                        <span className="mt-1.5 h-2 w-2 shrink-0 rounded-full bg-blue-600" />
                      )}
                      <span className="min-w-0">
                        <span className="block truncate text-sm font-semibold text-slate-900">
                          {item.title}
                        </span>
                        <span className="mt-1 block line-clamp-2 text-sm text-slate-600">
                          {item.body}
                        </span>
                      </span>
                    </span>
                  </>
                )}
              </button>
            </li>
          ))}
        </ul>
      ) : (
        <p className="px-4 py-8 text-center text-sm text-slate-500">
          {isMessages ? "No conversations yet." : "No recent notifications."}
        </p>
      )}

      <footer className="border-t border-slate-100 p-3 text-center">
        <button
          type="button"
          onClick={isMessages ? openMessages : () => {
            onClose();
            navigate("/notifications");
          }}
          className="text-sm font-semibold text-blue-700 hover:text-blue-900"
        >
          View all {isMessages ? "messages" : "notifications"}
        </button>
      </footer>
    </section>
  );
};

export default HeaderActivityPanel;
