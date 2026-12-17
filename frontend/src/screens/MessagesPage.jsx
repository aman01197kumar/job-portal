import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { jwtDecode } from "jwt-decode";
import {
  ArrowDown,
  ArrowLeft,
  Check,
  CheckCheck,
  LoaderCircle,
  MessageCircle,
  Send,
  Trash2,
} from "lucide-react";
import { useNavigate, useSearchParams } from "react-router-dom";
import {
  createConversation,
  deleteMessage,
  getConversationMessages,
  getConversations,
  markConversationRead,
  markMessageDelivered,
  notifyUnreadCountsChanged,
  sendConversationMessage,
} from "../services/api";
import { connectRealtime } from "../services/realtime";

const sameId = (left, right) => String(left) === String(right);

const addMessageOnce = (messages, message) =>
  messages.some((item) => sameId(item._id, message._id))
    ? messages
    : [...messages, message];

const MessagesPage = ({ token }) => {
  const [conversations, setConversations] = useState([]);
  const [activeConversationId, setActiveConversationId] = useState("");
  const [messages, setMessages] = useState([]);
  const [draft, setDraft] = useState("");
  const [recipientId, setRecipientId] = useState("");
  const [loadingConversations, setLoadingConversations] = useState(true);
  const [loadingMessages, setLoadingMessages] = useState(false);
  const [loadingOlder, setLoadingOlder] = useState(false);
  const [sending, setSending] = useState(false);
  const [connected, setConnected] = useState(false);
  const [typingUser, setTypingUser] = useState(false);
  const [error, setError] = useState("");
  const socketRef = useRef(null);
  const activeConversationRef = useRef("");
  const activeOtherParticipantRef = useRef("");
  const autoStartedRecipientRef = useRef("");
  const currentUserId = useMemo(() => {
    try {
      return jwtDecode(token).userid;
    } catch (decodeError) {
      console.error("Could not read the current user from the session:", decodeError);
      return "";
    }
  }, [token]);
  const messageListRef = useRef(null);
  const typingTimeoutRef = useRef(null);
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const recipientFromUrl = searchParams.get("recipientId");
  const jobIdFromUrl = searchParams.get("jobId");

  const refreshConversations = useCallback(async () => {
    const response = await getConversations(token);
    setConversations(response.data.data);
  }, [token]);

  useEffect(() => {
    let active = true;
    setLoadingConversations(true);
    getConversations(token)
      .then((response) => {
        if (active) setConversations(response.data.data);
      })
      .catch((requestError) => {
        if (active) {
          setError(
            requestError.response?.data?.message ||
              "Could not load your conversations."
          );
        }
      })
      .finally(() => {
        if (active) setLoadingConversations(false);
      });

    return () => {
      active = false;
    };
  }, [token]);

  useEffect(() => {
    if (!recipientFromUrl || loadingConversations || !token) return undefined;
    const requestKey = `${recipientFromUrl}:${jobIdFromUrl || ""}`;
    if (autoStartedRecipientRef.current === requestKey) return undefined;

    autoStartedRecipientRef.current = requestKey;
    createConversation(token, recipientFromUrl, jobIdFromUrl)
      .then((response) => {
        const conversation = response.data.data;
        const otherParticipant = conversation.participantIds.find(
          (participant) => !sameId(participant._id, currentUserId)
        );
        setConversations((current) => {
          if (current.some((item) => sameId(item._id, conversation._id))) {
            return current;
          }
          return [
            {
              ...conversation,
              otherParticipant,
              isOnline: false,
              unreadCount: 0,
            },
            ...current,
          ];
        });
        setActiveConversationId(conversation._id);
        activeConversationRef.current = conversation._id;
        setSearchParams((current) => {
          const next = new URLSearchParams(current);
          next.delete("recipientId");
          next.delete("jobId");
          return next;
        }, { replace: true });
      })
      .catch((requestError) => {
        setError(
          requestError.response?.data?.message ||
            "Could not start a conversation with this applicant."
        );
      });
  }, [
    currentUserId,
    loadingConversations,
    jobIdFromUrl,
    recipientFromUrl,
    setSearchParams,
    token,
  ]);

  useEffect(() => {
    activeConversationRef.current = activeConversationId;
  }, [activeConversationId]);

  useEffect(() => {
    const activeConversation = conversations.find((conversation) =>
      sameId(conversation._id, activeConversationId)
    );
    activeOtherParticipantRef.current = activeConversation?.otherParticipant?._id || "";
  }, [activeConversationId, conversations]);

  useEffect(() => {
    const socket = connectRealtime(token);
    socketRef.current = socket;
    socket.on("connect", () => setConnected(true));
    socket.on("disconnect", () => setConnected(false));

    const handleNewMessage = (message) => {
      const conversationId = String(message.conversationId);
      const isActive = conversationId === activeConversationRef.current;
      if (!sameId(message.senderId, currentUserId)) {
        markMessageDelivered(token, message._id).catch((requestError) =>
          setError(
            requestError.response?.data?.message ||
              "Could not confirm message delivery."
          )
        );
      }
      setConversations((current) =>
        current
          .map((conversation) =>
            sameId(conversation._id, conversationId)
              ? {
                  ...conversation,
                  lastMessage: {
                    messageId: message._id,
                    senderId: message.senderId,
                    text: message.content,
                    sentAt: message.createdAt,
                  },
                  updatedAt: message.createdAt,
                  unreadCount:
                    !sameId(message.senderId, currentUserId) && !isActive
                      ? (conversation.unreadCount || 0) + 1
                      : conversation.unreadCount,
                }
              : conversation
          )
          .sort((left, right) => new Date(right.updatedAt) - new Date(left.updatedAt))
      );

      if (isActive) {
        setMessages((current) => addMessageOnce(current, message));
        if (!sameId(message.senderId, currentUserId)) {
          markConversationRead(token, conversationId)
            .then(() => refreshConversations())
            .catch((requestError) =>
              setError(
                requestError.response?.data?.message ||
                  "Could not mark messages as read."
              )
            );
        }
      }
    };

    const handleReadReceipt = ({ conversationId, readerId, readAt }) => {
      if (
        String(conversationId) !== activeConversationRef.current ||
        sameId(readerId, currentUserId) ||
        !sameId(readerId, activeOtherParticipantRef.current)
      ) {
        return;
      }
      setMessages((current) =>
        current.map((message) =>
          sameId(message.senderId, currentUserId) &&
          !message.readBy?.some((receipt) => sameId(receipt.userId, readerId))
            ? {
                ...message,
                readBy: [...(message.readBy || []), { userId: readerId, readAt }],
              }
            : message
        )
      );
      notifyUnreadCountsChanged();
    };

    const handleDeliveryReceipt = ({
      conversationId,
      messageId,
      recipientId,
      deliveredAt,
    }) => {
      if (
        String(conversationId) !== activeConversationRef.current ||
        !sameId(recipientId, activeOtherParticipantRef.current)
      ) {
        return;
      }
      setMessages((current) =>
        current.map((message) =>
          sameId(message._id, messageId) &&
          !message.deliveredTo?.some((receipt) =>
            sameId(receipt.userId, recipientId)
          )
            ? {
                ...message,
                deliveredTo: [
                  ...(message.deliveredTo || []),
                  { userId: recipientId, deliveredAt },
                ],
              }
            : message
        )
      );
    };

    const handleDeleteMessage = ({ messageId, content, deletedAt }) => {
      setMessages((current) =>
        current.map((message) =>
          sameId(message._id, messageId)
            ? { ...message, content, deletedAt }
            : message
        )
      );
    };

    const handleTyping = ({ conversationId, userId, isTyping }) => {
      if (
        String(conversationId) === activeConversationRef.current &&
        !sameId(userId, currentUserId)
      ) {
        setTypingUser(isTyping);
      }
    };

    const handlePresence = ({ userId, isOnline }) => {
      setConversations((current) =>
        current.map((conversation) =>
          sameId(conversation.otherParticipant?._id, userId)
            ? { ...conversation, isOnline }
            : conversation
        )
      );
    };

    const handleConversationClosed = ({ conversationId, closedAt, reason }) => {
      setConversations((current) =>
        current.map((conversation) =>
          sameId(conversation._id, conversationId)
            ? {
                ...conversation,
                closedAt,
                closedReason: reason,
              }
            : conversation
        )
      );
    };

    socket.on("message:new", handleNewMessage);
    socket.on("message:read", handleReadReceipt);
    socket.on("message:delivered", handleDeliveryReceipt);
    socket.on("message:deleted", handleDeleteMessage);
    socket.on("conversation:closed", handleConversationClosed);
    socket.on("typing", handleTyping);
    socket.on("presence:online", (payload) =>
      handlePresence({ ...payload, isOnline: true })
    );
    socket.on("presence:offline", (payload) =>
      handlePresence({ ...payload, isOnline: false })
    );

    return () => {
      if (typingTimeoutRef.current) clearTimeout(typingTimeoutRef.current);
      socket.disconnect();
      socketRef.current = null;
    };
  }, [currentUserId, refreshConversations, token]);

  useEffect(() => {
    if (!activeConversationId) return undefined;
    let active = true;
    setLoadingMessages(true);
    setMessages([]);
    setTypingUser(false);

    getConversationMessages(token, activeConversationId, { limit: 30 })
      .then((response) => {
        if (active) setMessages(response.data.data);
      })
      .catch((requestError) => {
        if (active) {
          setError(
            requestError.response?.data?.message || "Could not load messages."
          );
        }
      })
      .finally(() => {
        if (active) setLoadingMessages(false);
      });

    markConversationRead(token, activeConversationId)
      .then(() => refreshConversations())
      .catch((requestError) =>
        setError(
          requestError.response?.data?.message ||
            "Could not mark messages as read."
        )
      );

    return () => {
      active = false;
    };
  }, [activeConversationId, refreshConversations, token]);

  useEffect(() => {
    if (messageListRef.current) {
      messageListRef.current.scrollTop = messageListRef.current.scrollHeight;
    }
  }, [messages.length, activeConversationId]);

  const activeConversation = conversations.find((conversation) =>
    sameId(conversation._id, activeConversationId)
  );

  const selectConversation = (conversationId) => {
    activeConversationRef.current = conversationId;
    setActiveConversationId(conversationId);
    setError("");
  };

  const handleStartConversation = async (event) => {
    event.preventDefault();
    const id = recipientId.trim();
    if (!id) return;
    setError("");
    try {
      const response = await createConversation(token, id);
      const conversation = response.data.data;
      const otherParticipant =
        conversation.otherParticipant ||
        conversation.participantIds.find(
          (participant) => !sameId(participant._id, currentUserId)
        );
      setConversations((current) => {
        const existing = current.find((item) => sameId(item._id, conversation._id));
        if (existing) return current;
        return [
          {
            ...conversation,
            otherParticipant,
            isOnline: false,
            unreadCount: 0,
          },
          ...current,
        ];
      });
      setRecipientId("");
      selectConversation(conversation._id);
    } catch (requestError) {
      setError(
        requestError.response?.data?.message ||
          "Could not start a conversation. Check the recipient ID."
      );
    }
  };

  const handleLoadOlder = async () => {
    const oldestMessage = messages[0];
    if (!oldestMessage) return;
    setLoadingOlder(true);
    setError("");
    try {
      const response = await getConversationMessages(
        token,
        activeConversationId,
        { limit: 30, before: oldestMessage.createdAt }
      );
      const older = response.data.data;
      setMessages((current) => [
        ...older.filter(
          (message) =>
            !current.some((existing) => sameId(existing._id, message._id))
        ),
        ...current,
      ]);
    } catch (requestError) {
      setError(
        requestError.response?.data?.message || "Could not load older messages."
      );
    } finally {
      setLoadingOlder(false);
    }
  };

  const handleDraftChange = (event) => {
    setDraft(event.target.value);
    if (activeConversationId && socketRef.current?.connected) {
      socketRef.current.emit("typing:start", {
        conversationId: activeConversationId,
      });
      if (typingTimeoutRef.current) clearTimeout(typingTimeoutRef.current);
      typingTimeoutRef.current = setTimeout(() => {
        socketRef.current?.emit("typing:stop", {
          conversationId: activeConversationId,
        });
      }, 900);
    }
  };

  const handleSend = async (event) => {
    event.preventDefault();
    const content = draft.trim();
    if (!content || !activeConversationId || sending || activeConversation?.closedAt) return;
    setSending(true);
    setError("");
    if (typingTimeoutRef.current) clearTimeout(typingTimeoutRef.current);
    socketRef.current?.emit("typing:stop", {
      conversationId: activeConversationId,
    });

    try {
      if (socketRef.current?.connected) {
        await new Promise((resolve, reject) => {
          socketRef.current.emit(
            "message:send",
            { conversationId: activeConversationId, content },
            (result) => {
              if (!result?.success) {
                reject(new Error(result?.message || "Could not send message."));
                return;
              }
              setMessages((current) => addMessageOnce(current, result.data));
              resolve();
            }
          );
        });
      } else {
        const response = await sendConversationMessage(
          token,
          activeConversationId,
          content
        );
        setMessages((current) => addMessageOnce(current, response.data.data));
      }
      setDraft("");
      refreshConversations().catch((requestError) =>
        setError(
          requestError.response?.data?.message ||
            "Message sent, but conversations could not refresh."
        )
      );
    } catch (requestError) {
      setError(
        requestError.response?.data?.message ||
          requestError.message ||
          "Could not send message."
      );
    } finally {
      setSending(false);
    }
  };

  const handleDeleteMessage = async (messageId) => {
    try {
      await deleteMessage(token, messageId);
    } catch (requestError) {
      setError(
        requestError.response?.data?.message || "Could not delete message."
      );
    }
  };

  const displayName = (conversation) =>
    conversation.otherParticipant?.displayName ||
    conversation.otherParticipant?.username ||
    conversation.otherParticipant?.full_name ||
    "Unknown participant";

  const participantPersonName = (conversation) =>
    conversation.otherParticipant?.username ||
    conversation.otherParticipant?.full_name ||
    "Unknown participant";

  const isEmployerParticipant = (conversation) => {
    const role = conversation.otherParticipant?.feature_selection?.toLowerCase() || "";
    return role.includes("employer") || role.includes("recruiter");
  };

  const conversationTitle = (conversation) =>
    isEmployerParticipant(conversation)
      ? conversation.contextCompanyName ||
        conversation.otherParticipant?.company ||
        displayName(conversation)
      : displayName(conversation);

  const participantPosition = (conversation) =>
    conversation.contextJobTitle ||
    conversation.otherParticipant?.jobTitle ||
    "Position not provided";

  const participantRole = (conversation) =>
    conversation.otherParticipant?.feature_selection || "Applicant";

console.log(conversations,'conversation');

  return (
    <main className="min-h-screen bg-slate-50 px-3 py-6 sm:px-6 lg:px-8">
      <div className="mx-auto max-w-7xl">
        <button
          type="button"
          onClick={() => navigate("/dashboard")}
          className="mb-4 text-sm font-medium text-blue-700 hover:text-blue-900"
        >
          ← Back to dashboard
        </button>
        <section className="grid min-h-[75vh] overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm md:grid-cols-[320px_1fr]">
          <aside className={`${activeConversationId ? "hidden md:flex" : "flex"} min-h-0 flex-col border-r border-slate-200`}>
            <header className="border-b border-slate-200 p-5">
              <h1 className="flex items-center gap-2 text-xl font-bold text-slate-900">
                <MessageCircle className="h-5 w-5 text-blue-700" />
                Messages
              </h1>
              <form onSubmit={handleStartConversation} className="mt-4 flex gap-2">
                <input
                  value={recipientId}
                  onChange={(event) => setRecipientId(event.target.value)}
                  placeholder="Recipient user ID"
                  aria-label="Recipient user ID"
                  className="min-w-0 flex-1 rounded-lg border border-slate-300 px-3 py-2 text-sm outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
                />
                <button
                  type="submit"
                  className="rounded-lg bg-blue-700 px-3 py-2 text-sm font-semibold text-white hover:bg-blue-800"
                >
                  Start
                </button>
              </form>
            </header>
            <div className="min-h-0 flex-1 overflow-y-auto">
              {loadingConversations ? (
                <div className="flex justify-center p-8 text-slate-500">
                  <LoaderCircle className="h-5 w-5 animate-spin" />
                </div>
              ) : conversations.length ? (
                conversations.map((conversation) => (
                  <button
                    key={conversation._id}
                    type="button"
                    onClick={() => selectConversation(conversation._id)}
                    className={`w-full border-b border-slate-100 p-4 text-left hover:bg-slate-50 ${
                      sameId(conversation._id, activeConversationId)
                        ? "bg-blue-50"
                        : ""
                    }`}
                  >
                    <span className="flex items-center justify-between gap-3">
                      <span className="flex min-w-0 items-center gap-2">
                        <span
                          className={`h-2.5 w-2.5 shrink-0 rounded-full ${
                            conversation.isOnline ? "bg-green-500" : "bg-slate-300"
                          }`}
                        />
                        <span className="truncate font-semibold text-slate-900">
                          {conversationTitle(conversation)}
                        </span>
                      </span>
                      {conversation.unreadCount > 0 && (
                        <span className="rounded-full bg-blue-700 px-2 py-0.5 text-xs font-semibold text-white">
                          {conversation.unreadCount}
                        </span>
                      )}
                    </span>
                    <span className="mt-1 block truncate pl-5 text-xs text-slate-500">
                      {isEmployerParticipant(conversation)
                        ? `Employer contact: ${participantPersonName(conversation)}`
                        : conversation.contextJobTitle ||
                          conversation.otherParticipant?.jobTitle ||
                          participantRole(conversation)}
                    </span>
                    <span className="mt-2 block truncate pl-5 text-sm text-slate-500">
                      {conversation.closedAt
                        ? "Conversation closed"
                        : conversation.lastMessage?.text || "Start the conversation"}
                    </span>
                  </button>
                ))
              ) : (
                <p className="p-6 text-sm text-slate-500">
                  No conversations yet. Start one with a recipient user ID.
                </p>
              )}
            </div>
          </aside>

          <section className={`${activeConversationId ? "flex" : "hidden md:flex"} min-h-0 flex-col`}>
            {activeConversation ? (
              <>
                <header className="flex items-center gap-3 border-b border-slate-200 p-4 sm:p-5">
                  <button
                    type="button"
                    onClick={() => selectConversation("")}
                    aria-label="Back to conversations"
                    className="rounded-lg p-2 text-slate-600 hover:bg-slate-100 md:hidden"
                  >
                    <ArrowLeft className="h-5 w-5" />
                  </button>
                  <span
                    className={`h-2.5 w-2.5 rounded-full ${
                      activeConversation.isOnline ? "bg-green-500" : "bg-slate-300"
                    }`}
                  />
                  <div className="min-w-0 flex-1">
                    <h2 className="truncate font-semibold text-slate-900">
                      {conversationTitle(activeConversation)}
                    </h2>
                    {isEmployerParticipant(activeConversation) && (
                      <p className="truncate text-xs text-slate-600">
                        Employer contact: {participantPersonName(activeConversation)}
                      </p>
                    )}
                    <p className="truncate text-xs text-slate-600">
                      {isEmployerParticipant(activeConversation)
                        ? `Position applied for: ${participantPosition(activeConversation)}`
                        : activeConversation.contextJobTitle
                        ? `Position applied for: ${participantPosition(activeConversation)}`
                        : `Role: ${participantPosition(activeConversation)}`}
                    </p>
                    <p className="truncate text-xs text-slate-500">
                      Account type: {participantRole(activeConversation)}
                    </p>
                    {activeConversation.otherParticipant?.location && (
                      <p className="truncate text-xs text-slate-500">
                        {activeConversation.otherParticipant.location}
                      </p>
                    )}
                    <p className="text-xs text-slate-500">
                      {activeConversation.isOnline ? "Online" : "Offline"}
                      {" · "}
                      {connected ? "Connected" : "Reconnecting…"}
                    </p>
                  </div>
                </header>

                <div
                  ref={messageListRef}
                  className="min-h-0 flex-1 space-y-4 overflow-y-auto bg-slate-50 p-4 sm:p-6"
                >
                  {messages.length >= 30 && (
                    <div className="text-center">
                      <button
                        type="button"
                        onClick={handleLoadOlder}
                        disabled={loadingOlder}
                        className="inline-flex items-center gap-2 rounded-full bg-white px-3 py-1.5 text-xs font-medium text-slate-600 shadow-sm disabled:opacity-50"
                      >
                        {loadingOlder ? (
                          <LoaderCircle className="h-3.5 w-3.5 animate-spin" />
                        ) : (
                          <ArrowDown className="h-3.5 w-3.5 rotate-180" />
                        )}
                        Load older messages
                      </button>
                    </div>
                  )}
                  {loadingMessages ? (
                    <div className="flex justify-center p-8 text-slate-500">
                      <LoaderCircle className="h-5 w-5 animate-spin" />
                    </div>
                  ) : messages.length ? (
                    messages.map((message) => {
                      const ownMessage = sameId(message.senderId, currentUserId);
                      const recipientId = activeConversation.otherParticipant?._id;
                      const readReceipt = message.readBy?.find((receipt) =>
                        sameId(receipt.userId, recipientId)
                      );
                      const deliveredReceipt = message.deliveredTo?.find(
                        (receipt) => sameId(receipt.userId, recipientId)
                      );
                      const receivedAt =
                        deliveredReceipt?.deliveredAt || readReceipt?.readAt;
                      const receiptTime = receivedAt
                        ? new Date(receivedAt).toLocaleTimeString([], {
                            hour: "numeric",
                            minute: "2-digit",
                          })
                        : "";
                      return (
                        <div
                          key={message._id}
                          className={`flex ${ownMessage ? "justify-end" : "justify-start"}`}
                        >
                          <article
                            className={`max-w-[85%] rounded-2xl px-4 py-3 shadow-sm sm:max-w-[70%] ${
                              ownMessage
                                ? "rounded-br-md bg-blue-700 text-white"
                                : "rounded-bl-md border border-slate-200 bg-white text-slate-900"
                            }`}
                          >
                            <p className="whitespace-pre-wrap break-words text-sm">
                              {message.content}
                            </p>
                            <div
                              className={`mt-2 flex items-center justify-end gap-3 text-[11px] ${
                                ownMessage ? "text-blue-100" : "text-slate-400"
                              }`}
                            >
                              <time dateTime={message.createdAt}>
                                {new Date(message.createdAt).toLocaleTimeString([], {
                                  hour: "numeric",
                                  minute: "2-digit",
                                })}
                              </time>
                              {ownMessage && (
                                <span
                                  className="inline-flex items-center gap-1"
                                  title={
                                    readReceipt
                                      ? `Seen at ${new Date(readReceipt.readAt).toLocaleString()}`
                                      : deliveredReceipt
                                        ? `Received at ${new Date(deliveredReceipt.deliveredAt).toLocaleString()}`
                                        : "Sent"
                                  }
                                >
                                  {readReceipt ? (
                                    <>
                                      <CheckCheck
                                        className="h-4 w-4 text-sky-300"
                                        aria-label="Seen"
                                      />
                                      <span>Seen {receiptTime}</span>
                                    </>
                                  ) : deliveredReceipt ? (
                                    <>
                                      <CheckCheck
                                        className="h-4 w-4 text-slate-300"
                                        aria-label="Received"
                                      />
                                      <span>Received {receiptTime}</span>
                                    </>
                                  ) : (
                                    <>
                                      <Check
                                        className="h-4 w-4 text-slate-300"
                                        aria-label="Sent"
                                      />
                                      <span>Sent</span>
                                    </>
                                  )}
                                </span>
                              )}
                              {ownMessage && !message.deletedAt && (
                                <button
                                  type="button"
                                  onClick={() => handleDeleteMessage(message._id)}
                                  aria-label="Delete message"
                                  className="hover:text-white"
                                >
                                  <Trash2 className="h-3.5 w-3.5" />
                                </button>
                              )}
                            </div>
                          </article>
                        </div>
                      );
                    })
                  ) : (
                    <p className="pt-12 text-center text-sm text-slate-500">
                      No messages yet. Send the first message.
                    </p>
                  )}
                  {typingUser && (
                    <p className="text-xs italic text-slate-500">
                      {displayName(activeConversation)} is typing…
                    </p>
                  )}
                </div>

                {activeConversation.closedAt ? (
                  <div
                    role="status"
                    className="border-t border-slate-200 bg-slate-100 px-4 py-4 text-sm text-slate-600"
                  >
                    <p className="font-semibold text-slate-800">
                      This conversation is closed because the application was rejected.
                    </p>
                    <p className="mt-1">
                      You can no longer send messages in this conversation.
                    </p>
                    <time className="mt-2 block text-xs text-slate-500">
                      Closed {new Date(activeConversation.closedAt).toLocaleString()}
                    </time>
                  </div>
                ) : (
                <form
                  onSubmit={handleSend}
                  className="flex items-end gap-3 border-t border-slate-200 bg-white p-4"
                >
                  <textarea
                    value={draft}
                    onChange={handleDraftChange}
                    onKeyDown={(event) => {
                      if (event.key === "Enter" && !event.shiftKey) {
                        event.preventDefault();
                        event.currentTarget.form?.requestSubmit();
                      }
                    }}
                    rows={1}
                    maxLength={5000}
                    placeholder="Write a message…"
                    aria-label="Message"
                    className="max-h-32 min-h-11 flex-1 resize-y rounded-xl border border-slate-300 px-4 py-3 text-sm outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
                  />
                  <button
                    type="submit"
                    disabled={!draft.trim() || sending}
                    className="inline-flex h-11 items-center gap-2 rounded-xl bg-blue-700 px-4 font-semibold text-white hover:bg-blue-800 disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    {sending ? (
                      <LoaderCircle className="h-4 w-4 animate-spin" />
                    ) : (
                      <Send className="h-4 w-4" />
                    )}
                    <span className="hidden sm:inline">Send</span>
                  </button>
                </form>
                )}
              </>
            ) : (
              <div className="flex flex-1 flex-col items-center justify-center p-8 text-center">
                <MessageCircle className="h-12 w-12 text-slate-300" />
                <h2 className="mt-4 text-lg font-semibold text-slate-800">
                  Your messages
                </h2>
                <p className="mt-1 max-w-sm text-sm text-slate-500">
                  Choose a conversation or enter a user ID to start a new one.
                </p>
              </div>
            )}
          </section>
        </section>
        {error && (
          <p role="alert" className="mt-4 rounded-lg bg-red-50 px-4 py-3 text-sm text-red-700">
            {error}
          </p>
        )}
      </div>
    </main>
  );
};

export default MessagesPage;
