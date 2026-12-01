/* 诗牌5.10 WebSocket中继客户端。兼容 server/relay_server.mjs 协议2。 */
(function netcodeUmd(root, factory) {
  "use strict";
  root.POEM510_NET = factory();
}(typeof window !== "undefined" ? window : globalThis, function netcodeFactory() {
  "use strict";

  const GAME_VERSION = "5.10";
  const RELAY_PROTOCOL = 2;

  function cleanRoom(value) {
    return String(value || "").trim().toLowerCase().replace(/[^a-z0-9_-]/g, "").slice(0, 24);
  }

  class RelayClient {
    constructor(callbacks = {}) {
      this.callbacks = callbacks;
      this.socket = null;
      this.url = "";
      this.room = "";
      this.role = "";
      this.sequence = 0;
      this.lastIncomingSequence = 0;
      this.connected = false;
      this.peerReady = false;
      this.pingTimer = null;
      this.timeoutTimer = null;
      this.lastPongAt = 0;
      this.manualClose = false;
    }

    status(state, message, details = {}) {
      this.callbacks.onStatus?.({ state, message, role: this.role, room: this.room, ...details });
    }

    event(type, payload = {}) {
      this.callbacks.onEvent?.({ type, ...payload });
    }

    connect(url, role, room) {
      this.disconnect(true);
      const code = cleanRoom(room);
      if (!/^wss?:\/\//i.test(String(url || ""))) throw new Error("中继地址必须以 ws:// 或 wss:// 开头。");
      if (!code) throw new Error("房间号只能使用字母、数字、下划线或短横线。");
      if (!["host", "guest"].includes(role)) throw new Error("联机角色无效。");
      this.url = String(url).trim();
      this.role = role;
      this.room = code;
      this.sequence = 0;
      this.lastIncomingSequence = 0;
      this.manualClose = false;
      this.status("connecting", `正在连接 ${this.url}…`);
      const socket = new WebSocket(this.url);
      this.socket = socket;
      this.timeoutTimer = setTimeout(() => {
        if (!this.connected) {
          this.status("timeout", "连接超时，请检查中继服务与防火墙。");
          socket.close();
        }
      }, 10000);
      socket.addEventListener("open", () => {
        if (this.socket !== socket) return;
        clearTimeout(this.timeoutTimer);
        this.lastPongAt = Date.now();
        this.status("handshake", role === "host" ? "正在创建房间…" : "正在加入房间…");
        this.raw({ type: role === "host" ? "create" : "join", room: code, protocol: RELAY_PROTOCOL, gameVersion: GAME_VERSION });
        this.startHeartbeat();
      });
      socket.addEventListener("message", (message) => {
        if (this.socket === socket) this.handleMessage(message.data);
      });
      socket.addEventListener("close", () => {
        if (this.socket !== socket) return;
        this.connected = false;
        this.peerReady = false;
        this.stopHeartbeat();
        this.status(this.manualClose ? "closed" : "disconnected", this.manualClose ? "已断开联机。" : "连接已断开，当前对局已暂停。");
        this.event("disconnected", { manual: this.manualClose });
      });
      socket.addEventListener("error", () => {
        if (this.socket === socket) this.status("error", "WebSocket连接失败。");
      });
    }

    raw(message) {
      if (this.socket?.readyState === WebSocket.OPEN) this.socket.send(JSON.stringify(message));
    }

    send(payload) {
      if (!this.connected) return false;
      this.sequence += 1;
      this.raw({
        type: "relay",
        protocol: RELAY_PROTOCOL,
        room: this.room,
        seq: this.sequence,
        payload: { ...payload, gameVersion: GAME_VERSION, sentAt: Date.now() },
      });
      return true;
    }

    handleMessage(raw) {
      let message;
      try { message = JSON.parse(raw); }
      catch { return this.status("error", "收到无法解析的网络数据。"); }
      if (message.type === "pong") {
        this.lastPongAt = Date.now();
        const latency = Math.max(0, Date.now() - Number(message.sent_at || Date.now()));
        this.status("online", this.peerReady ? "双方在线" : "已连接，等待对手", { latency });
        return;
      }
      if (message.type === "error") {
        this.status("error", message.message || "中继返回错误。");
        this.event("error", { message: message.message || "中继返回错误。" });
        return;
      }
      if (message.type === "created" || message.type === "joined") {
        this.connected = true;
        this.status("waiting", message.type === "created" ? `房间 ${this.room} 已创建，等待对手。` : `已加入 ${this.room}，正在同步构筑。`);
        this.event(message.type, { token: message.token });
        return;
      }
      if (message.type === "peer_joined") {
        this.peerReady = true;
        this.status("online", "对手已连接，正在校验5.10构筑。", { latency: 0 });
        this.event("peer_joined");
        return;
      }
      if (message.type !== "relay") return;
      const sequence = Number(message.seq || 0);
      if (sequence && sequence <= this.lastIncomingSequence) return;
      if (sequence) this.lastIncomingSequence = sequence;
      const payload = message.payload || {};
      if (payload.type !== "peer_disconnected" && payload.gameVersion !== GAME_VERSION) {
        this.send({ type: "reject", reason: `版本不匹配：需要${GAME_VERSION}` });
        this.status("error", `对手版本${payload.gameVersion || "未知"}与5.10不兼容。`);
        return;
      }
      if (payload.type === "peer_disconnected") {
        this.peerReady = false;
        this.status("peer_disconnected", "对手已断开，权威对局暂停。 ");
        this.event("peer_disconnected");
        return;
      }
      this.event("payload", { payload, sequence });
    }

    startHeartbeat() {
      this.stopHeartbeat();
      this.pingTimer = setInterval(() => {
        if (!this.socket || this.socket.readyState !== WebSocket.OPEN) return;
        if (this.lastPongAt && Date.now() - this.lastPongAt > 25000) {
          this.status("timeout", "中继心跳超时，连接即将关闭。");
          this.socket.close();
          return;
        }
        this.raw({ type: "ping", sent_at: Date.now() });
      }, 8000);
    }

    stopHeartbeat() {
      if (this.pingTimer) clearInterval(this.pingTimer);
      if (this.timeoutTimer) clearTimeout(this.timeoutTimer);
      this.pingTimer = null;
      this.timeoutTimer = null;
    }

    disconnect(silent = false) {
      this.manualClose = true;
      this.stopHeartbeat();
      if (this.socket && this.socket.readyState < WebSocket.CLOSING) this.socket.close(1000, "client close");
      this.socket = null;
      this.connected = false;
      this.peerReady = false;
      if (!silent) this.status("closed", "已断开联机。");
    }
  }

  return Object.freeze({
    GAME_VERSION,
    RELAY_PROTOCOL,
    cleanRoom,
    createClient(callbacks) { return new RelayClient(callbacks); },
  });
}));
