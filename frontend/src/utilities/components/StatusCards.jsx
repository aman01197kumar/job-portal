import StatusCard from "./StatusCard";
import { useEffect, useState } from "react";
import {
  getApplicationStatus,
  getUnreadMessageCount,
  getUnreadNotificationCount,
} from "../../services/api";

const StatusCards = ({ userId, token }) => {
  const [counts, setCounts] = useState({
    applications: null,
    messages: null,
    notifications: null,
  });

  useEffect(() => {
    if (!userId || !token) return undefined;
    let active = true;

    const loadCounts = () => {
      Promise.allSettled([
        getApplicationStatus(token, userId),
        getUnreadMessageCount(token),
        getUnreadNotificationCount(token),
      ]).then(([applications, messages, notifications]) => {
        if (!active) return;
        setCounts({
          applications:
            applications.status === "fulfilled"
              ? applications.value.data.totalAppliedJobs
              : null,
          messages:
            messages.status === "fulfilled" ? messages.value.data.count : null,
          notifications:
            notifications.status === "fulfilled"
              ? notifications.value.data.count
              : null,
        });
        [applications, messages, notifications]
          .filter((result) => result.status === "rejected")
          .forEach((result) =>
            console.error("Could not load a dashboard status:", result.reason)
          );
      });
    };

    loadCounts();
    window.addEventListener("oppmore:refresh-unread", loadCounts);
    return () => {
      active = false;
      window.removeEventListener("oppmore:refresh-unread", loadCounts);
    };
  }, [token, userId]);

  return (
    <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
      <StatusCard
        title="Applications Sent"
        value={counts.applications ?? "—"}
        url="/application-sent"
      />
      <StatusCard
        title="Unread Messages"
        value={counts.messages ?? "—"}
        url="/messages"
      />
      <StatusCard
        title="Unread Notifications"
        value={counts.notifications ?? "—"}
        url="/notifications"
      />
    </div>
  );
};

export default StatusCards;
