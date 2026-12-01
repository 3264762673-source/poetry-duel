"use strict";

const assert = require("node:assert/strict");

class FakeWebSocket {
  static OPEN = 1;
  static CLOSING = 2;
  static instances = [];

  constructor(url) {
    this.url = url;
    this.readyState = 0;
    this.listeners = {};
    this.sent = [];
    FakeWebSocket.instances.push(this);
  }

  addEventListener(type, callback) {
    (this.listeners[type] ||= []).push(callback);
  }

  emit(type, detail = {}) {
    for (const callback of this.listeners[type] || []) callback(detail);
  }

  open() {
    this.readyState = FakeWebSocket.OPEN;
    this.emit("open");
  }

  server(message) {
    this.emit("message", { data: JSON.stringify(message) });
  }

  send(message) {
    this.sent.push(JSON.parse(message));
  }

  close() {
    this.readyState = 3;
    this.emit("close");
  }
}

global.WebSocket = FakeWebSocket;
require("../netcode.js");
const Net = global.POEM510_NET;

assert.equal(Net.cleanRoom(" Qushui 510!? "), "qushui510", "房间号应清洗为安全格式");
const statuses = [];
const events = [];
const client = Net.createClient({ onStatus: (status) => statuses.push(status), onEvent: (event) => events.push(event) });
client.connect("ws://127.0.0.1:8787", "host", "test-room");
const socket = FakeWebSocket.instances.at(-1);
socket.open();
assert.deepEqual(socket.sent[0], { type: "create", room: "test-room", protocol: 2, gameVersion: "5.10" }, "应使用协议2创建房间");

socket.server({ type: "created", room: "test-room", token: "token" });
assert.equal(client.connected, true, "创建成功后应进入连接态");
client.send({ type: "hello" });
assert.equal(socket.sent.at(-1).type, "relay");
assert.equal(socket.sent.at(-1).seq, 1, "发送序号应单调递增");
assert.equal(socket.sent.at(-1).payload.gameVersion, "5.10", "每个业务包必须携带游戏版本");

socket.server({ type: "relay", seq: 7, payload: { type: "state", gameVersion: "5.10" } });
socket.server({ type: "relay", seq: 7, payload: { type: "state", gameVersion: "5.10" } });
assert.equal(events.filter((event) => event.type === "payload").length, 1, "重复或乱序业务包应被丢弃");

socket.server({ type: "relay", seq: 8, payload: { type: "state", gameVersion: "5.9" } });
assert.equal(statuses.at(-1).state, "error", "版本不匹配应进入错误态");
assert.equal(socket.sent.at(-1).payload.type, "reject", "版本不匹配应通知对方");

client.disconnect();
assert.equal(client.connected, false, "主动断开后连接态应清除");
console.log("诗牌5.10联机协议测试：版本 / 序号 / 房间校验全部通过");
