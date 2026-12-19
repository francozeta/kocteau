import assert from "node:assert/strict";
import { test } from "node:test";
import { unreadFallbackInterval, watchNotificationChannel } from "./notification-channel";

test("only a disconnected inbox schedules an unread check", () => {
  assert.equal(unreadFallbackInterval(true, false), 120_000);
  assert.equal(unreadFallbackInterval(true, true), false);
  assert.equal(unreadFallbackInterval(false, true), false);
  assert.equal(unreadFallbackInterval(false, false), false);
});

function fixture() {
  const channels: Array<{ status: (state: string) => void; send: (value: unknown) => void }> = [];
  const messages: unknown[] = [];
  const events: boolean[][] = [];
  const client = {
    realtime: { setAuth: async () => {} },
    channel(topic: string, options: unknown) {
      assert.equal(topic, "private-topic");
      assert.deepEqual(options, { config: { private: true } });
      return {
        on(_type: string, _filter: unknown, send: (value: unknown) => void) {
          return { subscribe(status: (state: string) => void) { channels.push({ status, send }); } };
        },
      };
    },
    removeChannel: async () => {},
  };
  const stop = watchNotificationChannel(
    client as unknown as Parameters<typeof watchNotificationChannel>[0],
    "private-topic",
    (value) => messages.push(value),
    (live, recovered) => events.push([live, recovered]),
  );
  return { stop, channels, messages, events };
}

test("one recovery per gap, ignoring deliveries after account cleanup", async () => {
  const { stop, channels, messages, events } = fixture();
  await Promise.resolve();
  const channel = channels[0]!;
  for (const state of ["SUBSCRIBED", "CHANNEL_ERROR", "TIMED_OUT", "SUBSCRIBED", "SUBSCRIBED"]) {
    channel.status(state);
  }
  assert.deepEqual(events.filter(([, recovered]) => recovered), [[true, true]]);
  assert.deepEqual(events[1], [false, false]);
  assert.equal(channels.length, 1);
  channel.send("current");
  stop();
  channel.send("late");
  channel.status("CLOSED");
  assert.deepEqual(messages, ["current"]);
  assert.equal(events.length, 5);
});

test("cleanup before realtime auth resolves prevents a stale subscription", async () => {
  const { stop, channels } = fixture();
  stop();
  await Promise.resolve();
  assert.equal(channels.length, 0);
});
