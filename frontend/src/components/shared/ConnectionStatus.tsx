"use client";

import { useState, useEffect } from "react";
import { wsClient } from "@/lib/websocket/client";

export function ConnectionStatus({ isConnected: isConnectedProp }: { isConnected?: boolean }) {
  const [wsConnected, setWsConnected] = useState<boolean | null>(null);

  useEffect(() => {
    wsClient.connect();

    const checkConnection = () => {
      setWsConnected(wsClient.isConnectedStatus);
    };

    checkConnection();
    const interval = setInterval(checkConnection, 3000);

    return () => {
      clearInterval(interval);
      wsClient.disconnect();
    };
  }, []);

  const connected = isConnectedProp !== undefined ? isConnectedProp : wsConnected;

  return (
    <span className="chip">
      <span
        className={`dot ${connected === null ? "dot-off" : connected ? "dot-ok" : "dot-crit"}`}
        aria-hidden="true"
      />
      {connected === null ? "Connecting…" : connected ? "Connected" : "Offline"}
    </span>
  );
}
