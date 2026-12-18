import axios from "axios";

const API_BASE_URL = (import.meta.env.VITE_BASE_URL || "").replace(/\/+$/, "");

const request = (token, method, path, data, config = {}) =>
  axios({
    method,
    url: `${API_BASE_URL}${path}`,
    data,
    ...config,
    headers: {
      ...config.headers,
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
  });

const notificationsPath = "/api/notifications";
const messagesPath = "/api/messages";
const applicationsPath = "/job-applications";

export const getApplicationStatus = (token, userId) =>
  request(token, "get", `/status/status-cards/${encodeURIComponent(userId)}`);

export const getMyJobApplications = (token) =>
  request(token, "get", `${applicationsPath}/mine`);

export const getEmployerJobApplications = (token, jobId) =>
  request(
    token,
    "get",
    `${applicationsPath}/jobs/${encodeURIComponent(jobId)}`
  );

export const getEmployerJobs = (token) =>
  request(token, "get", "/admin/job/posted");

export const markApplicationViewed = (token, applicationId) =>
  request(
    token,
    "post",
    `${applicationsPath}/${encodeURIComponent(applicationId)}/view`
  );

export const getApplicantResume = (token, applicationId) =>
  request(
    token,
    "get",
    `${applicationsPath}/${encodeURIComponent(applicationId)}/resume`,
    undefined,
    { responseType: "blob" }
  );

export const updateJobApplicationStatus = (token, applicationId, status) =>
  request(
    token,
    "patch",
    `${applicationsPath}/${encodeURIComponent(applicationId)}/status`,
    { status }
  );

export const getNotifications = (token, params = {}) =>
  request(token, "get", notificationsPath, undefined, { params });

export const getUnreadNotificationCount = (token) =>
  request(token, "get", `${notificationsPath}/unread-count`);

export const markNotificationRead = async (token, notificationId) => {
  const response = await request(
    token,
    "patch",
    `${notificationsPath}/${notificationId}/read`
  );
  notifyUnreadCountsChanged();
  return response;
};

export const markAllNotificationsRead = async (token) => {
  const response = await request(token, "patch", `${notificationsPath}/read-all`);
  notifyUnreadCountsChanged();
  return response;
};

export const deleteNotification = async (token, notificationId) => {
  const response = await request(
    token,
    "delete",
    `${notificationsPath}/${notificationId}`
  );
  notifyUnreadCountsChanged();
  return response;
};

export const getNotificationPreferences = (token) =>
  request(token, "get", `${notificationsPath}/preferences`);

export const updateNotificationPreferences = (token, preferences) =>
  request(token, "put", `${notificationsPath}/preferences`, preferences);

export const getConversations = (token) =>
  request(token, "get", `${messagesPath}/conversations`);

export const createConversation = (token, recipientId, jobId) =>
  request(
    token,
    "post",
    `${messagesPath}/conversations/${encodeURIComponent(recipientId)}`,
    jobId ? { jobId } : undefined
  );

export const getConversationMessages = (token, conversationId, params = {}) =>
  request(
    token,
    "get",
    `${messagesPath}/conversations/${conversationId}/messages`,
    undefined,
    { params }
  );

export const sendConversationMessage = (token, conversationId, content) =>
  request(token, "post", `${messagesPath}/conversations/${conversationId}/messages`, {
    content,
  });

export const markConversationRead = async (token, conversationId) => {
  const response = await request(
    token,
    "patch",
    `${messagesPath}/conversations/${conversationId}/read`
  );
  notifyUnreadCountsChanged();
  return response;
};

export const markMessageDelivered = (token, messageId) =>
  request(
    token,
    "patch",
    `${messagesPath}/${encodeURIComponent(messageId)}/delivered`
  );

export const getUnreadMessageCount = (token) =>
  request(token, "get", `${messagesPath}/unread-count`);

export const applyToJob = async (token, job, applicationDetails) => {
  const formData = new FormData();
  formData.append("jobId", job?._id || "");
  formData.append("resume", applicationDetails.resume);
  formData.append("skills", applicationDetails.skills);
  formData.append("aboutApplicant", applicationDetails.aboutApplicant);
  formData.append("experienceLevel", applicationDetails.experienceLevel);
  formData.append("currentRole", applicationDetails.currentRole);
  formData.append("coverLetter", applicationDetails.coverLetter);

  const response = await request(token, "post", "/job-applications", formData);

  if (response.data?.success === false) {
    throw new Error(response.data.message || "Could not submit your application.");
  }
  return response;
};

export const deleteMessage = (token, messageId) =>
  request(token, "delete", `${messagesPath}/${messageId}`);

export const notifyUnreadCountsChanged = () => {
  window.dispatchEvent(new Event("oppmore:refresh-unread"));
};
