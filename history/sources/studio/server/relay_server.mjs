import { createServer } from "node:http";
import { randomBytes } from "node:crypto";
import { WebSocketServer, WebSocket } from "ws";

const port = Number(process.env.PORT || 8787);
const rooms = new Map();
const clients = new WeakMap();

const server = createServer((request, response) => {
  if (request.url === "/health") {
    response.writeHead(200, { "content-type": "application/json; charset=utf-8" });
    response.end(JSON.stringify({ ok: true, rooms: rooms.size, protocol: 2 }));
    return;
  }
  response.writeHead(200, { "content-type": "text/plain; charset=utf-8" });
  response.end("PoemFight 5.10 relay / protocol 2");
});

const wss = new WebSocketServer({
  server,
  maxPayload: 2 * 1024 * 1024,
  perMessageDeflate: { threshold: 1024 },
});

function send(ws, message) {
  if (ws.readyState === WebSocket.OPEN) ws.send(JSON.stringify(message));
}

function safeRoom(value) {
  return String(value || "").trim().toLowerCase().replace(/[^a-z0-9_-]/g, "").slice(0, 24);
}

function token() {
  return randomBytes(18).toString("base64url");
}

function leave(ws) {
  const info = clients.get(ws);
  if (!info) return;
  const room = rooms.get(info.room);
  if (!room) return;
  if (room.host === ws) room.host = null;
  if (room.guest === ws) room.guest = null;
  const peer = info.role === "host" ? room.guest : room.host;
  if (peer) send(peer, { type: "relay", payload: { type: "peer_disconnected" } });
  if (!room.host && !room.guest) rooms.delete(info.room);
  clients.delete(ws);
}

wss.on("connection", (ws) => {
  ws.isAlive = true;
  ws.on("pong", () => { ws.isAlive = true; });
  ws.on("message", (raw) => {
    let message;
    try {
      message = JSON.parse(raw.toString("utf8"));
    } catch {
      send(ws, { type: "error", message: "JSON 无效" });
      return;
    }
    if (message.type === "ping") {
      send(ws, { type: "pong", sent_at: message.sent_at });
      return;
    }
    if (message.protocol && Number(message.protocol) !== 2) {
      send(ws, { type: "error", message: "协议版本不匹配" });
      return;
    }
    const code = safeRoom(message.room);
    if (message.type === "create") {
      if (!code || (rooms.has(code) && rooms.get(code).host)) {
        send(ws, { type: "error", message: "房间号无效或已占用" });
        return;
      }
      const room = rooms.get(code) || { host: null, guest: null };
      room.host = ws;
      rooms.set(code, room);
      const reconnectToken = token();
      clients.set(ws, { room: code, role: "host", token: reconnectToken, lastSeq: 0 });
      send(ws, { type: "created", room: code, token: reconnectToken });
      return;
    }
    if (message.type === "join") {
      const room = rooms.get(code);
      if (!room?.host || room.guest) {
        send(ws, { type: "error", message: "房间不存在或已满" });
        return;
      }
      room.guest = ws;
      const reconnectToken = token();
      clients.set(ws, { room: code, role: "guest", token: reconnectToken, lastSeq: 0 });
      send(ws, { type: "joined", room: code, token: reconnectToken });
      send(ws, { type: "peer_joined" });
      send(room.host, { type: "peer_joined" });
      return;
    }
    if (message.type !== "relay") return;
    const info = clients.get(ws);
    if (!info || info.room !== code) {
      send(ws, { type: "error", message: "未加入该房间" });
      return;
    }
    const seq = Number(message.seq || 0);
    if (seq <= info.lastSeq) return;
    info.lastSeq = seq;
    const room = rooms.get(info.room);
    const peer = info.role === "host" ? room?.guest : room?.host;
    if (!peer) {
      send(ws, { type: "error", message: "对方尚未连接" });
      return;
    }
    send(peer, { type: "relay", seq, payload: message.payload });
  });
  ws.on("close", () => leave(ws));
  ws.on("error", () => leave(ws));
});

const heartbeat = setInterval(() => {
  for (const ws of wss.clients) {
    if (ws.isAlive === false) {
      ws.terminate();
      continue;
    }
    ws.isAlive = false;
    ws.ping();
  }
}, 15000);

wss.on("close", () => clearInterval(heartbeat));
server.listen(port, "0.0.0.0", () => {
  console.log(`PoemFight relay listening on :${port}`);
});
