import { io } from "socket.io-client";

const SOCKET_URL = (import.meta.env.VITE_BASE_URL || "").replace(/\/+$/, "");

export const connectRealtime = (token) =>
  io(SOCKET_URL, {
    auth: { token },
    autoConnect: Boolean(token && SOCKET_URL),
  });
