import { io, Socket } from "socket.io-client";
import { SOCKET_URL } from "@/lib/config";

let socketInstance: Socket | null = null;

export function getSocket(): Socket {
  if (!socketInstance) {
    socketInstance = io(SOCKET_URL, {
      transports: ["websocket", "polling"],
      reconnection: true,
      reconnectionAttempts: 10,
      reconnectionDelay: 1000,
      autoConnect: true,
    });

    socketInstance.on("connect", () => {
      console.log("⚡ [Socket.io] Connected to server:", socketInstance?.id);
    });

    socketInstance.on("disconnect", (reason) => {
      console.log("⚡ [Socket.io] Disconnected:", reason);
    });

    socketInstance.on("connect_error", (error) => {
      console.warn("⚡ [Socket.io] Connection error:", error.message);
    });
  }

  return socketInstance;
}
