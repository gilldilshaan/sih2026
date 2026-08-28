export interface WebSocketEvent {
  type: "telemetry" | "prediction" | "alert" | "node_status" | "system_status";
  timestamp: string;
  data: Record<string, unknown>;
}

export interface WebSocketClientOptions {
  onTelemetry?: (data: Record<string, unknown>) => void;
  onPrediction?: (data: Record<string, unknown>) => void;
  onAlert?: (data: Record<string, unknown>) => void;
  onNodeStatus?: (data: Record<string, unknown>) => void;
  onSystemStatus?: (data: Record<string, unknown>) => void;
}

export class WebSocketClient {
  private ws: WebSocket | null = null;
  private reconnectTimeout: NodeJS.Timeout | null = null;
  private readonly reconnectDelays = [1000, 2000, 5000, 15000, 30000];
  private readonly maxReconnectDelay = 30000;
  private readonly url: string;
  private handlers: Record<string, ((data: Record<string, unknown>) => void)[]> = {
    telemetry: [],
    prediction: [],
    alert: [],
    node_status: [],
    system_status: [],
  };
  private isConnected = false;
  private reconnectAttempts = 0;
  private readonly onTelemetry?: (data: Record<string, unknown>) => void;
  private readonly onPrediction?: (data: Record<string, unknown>) => void;
  private readonly onAlert?: (data: Record<string, unknown>) => void;
  private readonly onNodeStatus?: (data: Record<string, unknown>) => void;
  private readonly onSystemStatus?: (data: Record<string, unknown>) => void;

  constructor(url: string, options: WebSocketClientOptions = {}) {
    this.url = url;
    this.onTelemetry = options.onTelemetry;
    this.onPrediction = options.onPrediction;
    this.onAlert = options.onAlert;
    this.onNodeStatus = options.onNodeStatus;
    this.onSystemStatus = options.onSystemStatus;
  }

  connect() {
    if (this.ws?.readyState === WebSocket.OPEN) return;

    this.ws = new WebSocket(this.url);

    this.ws.onopen = () => {
      this.isConnected = true;
      this.reconnectAttempts = 0;
    };

    this.ws.onmessage = (event) => {
      try {
        const message = JSON.parse(event.data);
        this.handleMessage(message);
      } catch (e) {
        console.error("Failed to parse WS message:", e);
      }
    };

    this.ws.onclose = () => {
      this.isConnected = false;
      this.scheduleReconnect();
    };

    this.ws.onerror = () => {
      // Connection failures are expected when the backend is offline —
      // stay quiet so the dev console and overlay stay clean.
    };
  }

  private handleMessage(event: MessageEvent) {
    try {
      const message = JSON.parse(event.data);
      const { type, data } = message;

      if (type && this.handlers[type]) {
        this.handlers[type].forEach((handler) => handler(data));
      }

      // Also dispatch to specific handlers
      switch (type) {
        case "telemetry":
          this.onTelemetry?.(data);
          break;
        case "prediction":
          this.onPrediction?.(data);
          break;
        case "alert":
          this.onAlert?.(data);
          break;
        case "node_status":
          this.onNodeStatus?.(data);
          break;
        case "system_status":
          this.onSystemStatus?.(data);
          break;
      }
    } catch (e) {
      console.error("Failed to handle WS message:", e);
    }
  }

  private scheduleReconnect() {
    // Give up quietly after a few failed rounds — the backend may simply
    // not be running. The next successful reconnect resets the counter.
    if (this.reconnectAttempts >= 5) return;
    this.reconnectAttempts += 1;

    const delay =
      this.reconnectDelays.find((d) => d <= this.maxReconnectDelay) ?? this.maxReconnectDelay;

    if (this.reconnectTimeout) {
      clearTimeout(this.reconnectTimeout);
    }

    this.reconnectTimeout = setTimeout(() => {
      this.connect();
    }, delay);
  }

  disconnect() {
    if (this.ws) {
      this.ws.close();
      this.ws = null;
    }
    if (this.reconnectTimeout) {
      clearTimeout(this.reconnectTimeout);
      this.reconnectTimeout = null;
    }
  }

  on<T extends WebSocketEvent["type"]>(
    type: T,
    handler: (data: Record<string, unknown>) => void
  ): () => void {
    if (!this.handlers[type]) return () => {};

    this.handlers[type].push(handler as any);

    return () => {
      this.handlers[type] = this.handlers[type].filter(
        (h) => h !== handler
      );
    };
  }

  get isConnectedStatus(): boolean {
    return this.isConnected;
  }
}

export const wsClient = new WebSocketClient(
  "ws://localhost:8000/ws/live"
);
