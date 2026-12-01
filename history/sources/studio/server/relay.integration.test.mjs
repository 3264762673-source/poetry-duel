import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { setTimeout as delay } from "node:timers/promises";
import { WebSocket } from "ws";

const port = 18000 + (process.pid % 1000);
const baseUrl = `http://127.0.0.1:${port}`;
const wsUrl = `ws://127.0.0.1:${port}`;
const relay = spawn(process.execPath, ["relay_server.mjs"], {
  cwd: new URL(".", import.meta.url),
  env: { ...process.env, PORT: String(port) },
  stdio: ["ignore", "pipe", "pipe"],
});

class Inbox {
  constructor(socket) {
    this.queue = [];
    this.waiters = [];
    socket.on("message", (raw) => this.push(JSON.parse(raw.toString("utf8"))));
  }

  push(message) {
    const index = this.waiters.findIndex((waiter) => waiter.predicate(message));
    if (index < 0) {
      this.queue.push(message);
      return;
    }
    const [waiter] = this.waiters.splice(index, 1);
    clearTimeout(waiter.timer);
    waiter.resolve(message);
  }

  next(predicate = () => true, timeoutMs = 1500) {
    const index = this.queue.findIndex(predicate);
    if (index >= 0) return Promise.resolve(this.queue.splice(index, 1)[0]);
    return new Promise((resolve, reject) => {
      const waiter = { predicate, resolve, reject, timer: null };
      waiter.timer = setTimeout(() => {
        const pendingIndex = this.waiters.indexOf(waiter);
        if (pendingIndex >= 0) this.waiters.splice(pendingIndex, 1);
        reject(new Error("Timed out waiting for relay message"));
      }, timeoutMs);
      this.waiters.push(waiter);
    });
  }
}

function openSocket() {
  return new Promise((resolve, reject) => {
    const socket = new WebSocket(wsUrl);
    const timer = setTimeout(() => reject(new Error("WebSocket open timeout")), 1500);
    socket.once("open", () => {
      clearTimeout(timer);
      resolve(socket);
    });
    socket.once("error", reject);
  });
}

async function waitForHealth(expectedRooms = null) {
  for (let attempt = 0; attempt < 50; attempt += 1) {
    try {
      const response = await fetch(`${baseUrl}/health`);
      const health = await response.json();
      if (health.ok && health.protocol === 2 && (expectedRooms === null || health.rooms === expectedRooms)) return health;
    } catch {}
    await delay(40);
  }
  throw new Error("Relay health check timed out");
}

let host;
let guest;
let invalid;
try {
  await waitForHealth(0);
  [host, guest] = await Promise.all([openSocket(), openSocket()]);
  const hostInbox = new Inbox(host);
  const guestInbox = new Inbox(guest);

  host.send(JSON.stringify({ type: "create", protocol: 2, room: "QA-Room" }));
  const created = await hostInbox.next((message) => message.type === "created");
  assert.equal(created.room, "qa-room");
  assert.ok(created.token);

  guest.send(JSON.stringify({ type: "join", protocol: 2, room: "qa-room" }));
  const joined = await guestInbox.next((message) => message.type === "joined");
  assert.equal(joined.room, "qa-room");
  await Promise.all([
    hostInbox.next((message) => message.type === "peer_joined"),
    guestInbox.next((message) => message.type === "peer_joined"),
  ]);

  host.send(JSON.stringify({ type: "relay", protocol: 2, room: "qa-room", seq: 1, payload: { type: "state", stateSeq: 9 } }));
  const hostPacket = await guestInbox.next((message) => message.type === "relay");
  assert.deepEqual(hostPacket.payload, { type: "state", stateSeq: 9 });

  host.send(JSON.stringify({ type: "relay", protocol: 2, room: "qa-room", seq: 1, payload: { type: "duplicate" } }));
  await delay(100);
  assert.equal(guestInbox.queue.some((message) => message.payload?.type === "duplicate"), false, "duplicate sequence must be suppressed");

  guest.send(JSON.stringify({ type: "relay", protocol: 2, room: "qa-room", seq: 1, payload: { type: "command", commandSeq: 1 } }));
  const guestPacket = await hostInbox.next((message) => message.payload?.type === "command");
  assert.equal(guestPacket.payload.commandSeq, 1);

  guest.send(JSON.stringify({ type: "ping", sent_at: 510 }));
  const pong = await guestInbox.next((message) => message.type === "pong");
  assert.equal(pong.sent_at, 510);

  invalid = await openSocket();
  const invalidInbox = new Inbox(invalid);
  invalid.send(JSON.stringify({ type: "create", protocol: 99, room: "bad-protocol" }));
  const protocolError = await invalidInbox.next((message) => message.type === "error");
  assert.match(protocolError.message, /协议版本/);
  invalid.close();

  guest.close();
  await hostInbox.next((message) => message.payload?.type === "peer_disconnected");
  host.close();
  await waitForHealth(0);
  console.log("RELAY 5.10 PASS: health, create/join, bidirectional relay, sequence guard, ping, protocol guard, disconnect");
} finally {
  for (const socket of [invalid, guest, host]) {
    if (socket && socket.readyState < WebSocket.CLOSING) socket.close();
  }
  relay.kill();
}
