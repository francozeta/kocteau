# Notifications

## Entry Points

- Route: `app/(main)/notifications`; surface: `notifications-inbox.tsx`.
- Indicator/list: `notifications-button.tsx`, `notification-list.tsx`.
- State: `hooks/use-notifications.ts`; APIs: `app/api/notifications`.

## Preserve

Inbox and unread counts belong to the viewer. Authorize read/read-all actions on
the server and keep counts consistent with the list. See [data boundaries](../../../../docs/core-architecture.md).

## Check

Run tests, lint, and the web build. Check empty/unread/read states, read-all,
destination links, optimistic rollback, keyboard use, and the mobile inbox.

## Delivery

The signed-in shell mounts one `NotificationSync` for a resolved profile. The
bell and Activity share that account's QueryClient. Consumers read connection
state locally and never open another channel. Keep the bell's placeholder count
out of the cache so it cannot override the inbox's server count.

- A confirmed subscription stops the Activity counter timer. Only a visible,
  disconnected inbox polls every two minutes. Opening the bell may fetch stale
  data on demand. The closed bell schedules no requests.
- The SDK owns token refresh and rejoin. A terminal close or setup failure backs
  off from 2 to 60 seconds. After a gap, invalidate the count and all list sizes
  once, reuse in-flight requests and refresh only active observers.
- Ignore late events on cleanup, other recipients and recent duplicate IDs.
  Never populate an unloaded list from a single broadcast. The channel carries
  creation events. Read actions on another device may need a refresh.

Check both views together with one channel, a disconnect, recovery, a duplicate
event and a sign-out. Use simulated time for the polling interval. Keep tests in
`lib/notification-channel.test.ts` independent of live services.
