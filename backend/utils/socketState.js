let io;
const onlineSockets = new Map();

export const setSocketServer = (server) => {
  io = server;
};

export const getSocketServer = () => io;

export const addOnlineSocket = (userId, socketId) => {
  const sockets = onlineSockets.get(userId) ?? new Set();
  const wasOffline = sockets.size === 0;
  sockets.add(socketId);
  onlineSockets.set(userId, sockets);
  return wasOffline;
};

export const removeOnlineSocket = (userId, socketId) => {
  const sockets = onlineSockets.get(userId);
  if (!sockets) return false;
  sockets.delete(socketId);
  if (sockets.size > 0) return false;
  onlineSockets.delete(userId);
  return true;
};

export const isUserOnline = (userId) => onlineSockets.has(userId);
