import type { RealtimeChannel } from "@supabase/supabase-js";
import type { supabaseBrowser } from "@/lib/supabase/client";

export const unreadFallbackInterval = (inbox: boolean, connected: boolean) =>
  inbox && !connected ? 120_000 : false;

// Supabase handles token refresh and rejoining a failed channel. Only a terminal
// close or failed initial setup needs a replacement channel.
export function watchNotificationChannel(
  client: ReturnType<typeof supabaseBrowser>,
  topic: string,
  onMessage: (payload: unknown) => void,
  onStatus: (connected: boolean, recovered: boolean) => void,
) {
  let disposed = false;
  let channel: RealtimeChannel | undefined;
  let timer: ReturnType<typeof setTimeout> | undefined;
  let delay = 2_000;
  let interrupted = false;

  function retry() {
    if (disposed || timer) return;
    timer = setTimeout(() => {
      timer = undefined;
      void connect();
    }, delay);
    delay = Math.min(delay * 2, 60_000);
  }

  async function connect() {
    try {
      await client.realtime.setAuth();
      if (disposed) return;
      const current = client.channel(topic, { config: { private: true } });
      channel = current;
      current.on("broadcast", { event: "notification.created" }, (payload) => {
        if (!disposed && current === channel) onMessage(payload);
      }).subscribe((status) => {
        if (disposed || current !== channel) return;
        if (status === "SUBSCRIBED") {
          delay = 2_000;
          onStatus(true, interrupted);
          interrupted = false;
          return;
        }
        interrupted = true;
        onStatus(false, false);
        if (status === "CLOSED") {
          channel = undefined;
          retry();
        }
      });
    } catch {
      if (disposed) return;
      interrupted = true;
      const failed = channel;
      channel = undefined;
      if (failed) void client.removeChannel(failed);
      retry();
    }
  }

  void connect();
  return () => {
    disposed = true;
    clearTimeout(timer);
    if (channel) void client.removeChannel(channel);
  };
}
