"use client";

import { useCallback, useEffect, useMemo } from "react";
import { unreadFallbackInterval, watchNotificationChannel } from "@/lib/notification-channel";
import { skipToken, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  notificationChannelTopic,
  type NotificationItem,
} from "@/lib/notifications";
import { supabaseBrowser } from "@/lib/supabase/client";

type UseNotificationsOptions = {
  userId: string | null;
  initialNotifications?: NotificationItem[];
  initialUnreadCount?: number;
  hasInitialNotificationsData?: boolean;
  limit?: number;
  inbox?: boolean;
  enableList?: boolean;
};

type NotificationRealtimeEnvelope = {
  notification?: NotificationItem;
};

type MarkAsReadResponse = {
  notificationId: string;
  readAt: string | null;
  unreadCount: number;
};

type MarkAllAsReadResponse = {
  readAt: string;
  unreadCount: number;
};

export function notificationsListKey(limit: number) {
  return ["notifications", "list", limit] as const;
}

export const notificationsUnreadCountKey = ["notifications", "unread-count"] as const;
const notificationsListPrefix = ["notifications", "list"] as const;
const NOTIFICATIONS_STALE_MS = 60_000;
const connectionKey = (userId: string | null) => ["notifications", "connected", userId] as const;

function upsertNotification(
  current: NotificationItem[],
  notification: NotificationItem,
  limit: number,
) {
  const withoutExisting = current.filter((item) => item.id !== notification.id);
  return [notification, ...withoutExisting].slice(0, limit);
}

function readRealtimeEnvelope(payload: unknown) {
  if (!payload || typeof payload !== "object") {
    return null;
  }

  const candidate =
    "payload" in payload &&
    payload.payload &&
    typeof payload.payload === "object"
      ? (payload.payload as Record<string, unknown>)
      : (payload as Record<string, unknown>);

  const notification = candidate.notification;

  if (!notification || typeof notification !== "object") {
    return null;
  }

  return {
    notification: notification as NotificationItem,
  } satisfies NotificationRealtimeEnvelope;
}

function useNotificationLists() {
  const queryClient = useQueryClient();
  const getCachedNotificationLists = useCallback(() => {
    return queryClient.getQueriesData<NotificationItem[]>({
      queryKey: notificationsListPrefix,
    });
  }, [queryClient]);

  const patchAllNotificationLists = useCallback((
    updater: (current: NotificationItem[], queryLimit: number) => NotificationItem[],
  ) => {
    const cachedLists = getCachedNotificationLists();

    cachedLists.forEach(([queryKey, data]) => {
      if (!data) return; // One broadcast cannot seed a complete list.
      const queryLimit =
        Array.isArray(queryKey) && typeof queryKey[2] === "number"
          ? queryKey[2]
          : 25;

      queryClient.setQueryData<NotificationItem[]>(
        queryKey,
        (current = []) => updater(current, queryLimit),
      );
    });
  }, [getCachedNotificationLists, queryClient]);

  return { getCachedNotificationLists, patchAllNotificationLists };
}

// One private subscription per signed-in shell, independent of drawer mounts.
export function NotificationSync({ userId }: { userId: string }) {
  const queryClient = useQueryClient();
  const { getCachedNotificationLists, patchAllNotificationLists } = useNotificationLists();

  useEffect(() => {
    const processed = new Set<string>();
    const key = connectionKey(userId);
    function reconcile() {
      for (const queryKey of [notificationsUnreadCountKey, notificationsListPrefix]) {
        void queryClient.invalidateQueries({ queryKey }, { cancelRefetch: false });
      }
    }

    function applyIncomingNotification(notification: NotificationItem) {
      if (processed.has(notification.id)) return;
      const cachedLists = getCachedNotificationLists();
      const alreadyInCache = cachedLists.some(([, data]) =>
        (data ?? []).some((item) => item.id === notification.id),
      );

      patchAllNotificationLists((current, queryLimit) =>
        upsertNotification(current, notification, queryLimit),
      );

      if (!alreadyInCache && !notification.read_at) {
        queryClient.setQueryData<number>(
          notificationsUnreadCountKey,
          (current = 0) => current + 1,
        );
      }

      processed.add(notification.id);
      if (processed.size > 256) processed.delete(processed.values().next().value!);
    }

    const stop = watchNotificationChannel(
      supabaseBrowser(),
      notificationChannelTopic(userId),
      (payload) => {
        const notification = readRealtimeEnvelope(payload)?.notification;
        if (!notification?.id || !notification.recipient_id) return reconcile();
        if (notification.recipient_id === userId) applyIncomingNotification(notification);
      },
      (connected, recovered) => {
        queryClient.setQueryData(key, connected);
        if (recovered) reconcile();
      },
    );
    return () => {
      stop();
      queryClient.setQueryData(key, false);
    };
  }, [getCachedNotificationLists, patchAllNotificationLists, queryClient, userId]);
  return null;
}

export function useNotifications({
  userId,
  initialNotifications = [],
  initialUnreadCount = 0,
  hasInitialNotificationsData = true,
  limit = 25,
  inbox = false,
  enableList = true,
}: UseNotificationsOptions) {
  const queryClient = useQueryClient();
  const listKey = useMemo(() => notificationsListKey(limit), [limit]);
  const { data: connected = false } = useQuery<boolean>({
    queryKey: connectionKey(userId),
    queryFn: skipToken,
    initialData: false,
    gcTime: Infinity,
  });
  const { getCachedNotificationLists, patchAllNotificationLists } = useNotificationLists();

  const unreadQuery = useQuery({
    queryKey: notificationsUnreadCountKey,
    queryFn: async () => {
      const response = await fetch("/api/notifications/unread-count", {
        cache: "no-store",
      });

      const payload = (await response.json().catch(() => null)) as
        | { error?: string; unreadCount?: number }
        | null;

      if (!response.ok) {
        throw new Error(
          payload?.error ?? "We couldn't load notifications right now.",
        );
      }

      return payload?.unreadCount ?? 0;
    },
    enabled: Boolean(userId) && enableList,
    initialData: inbox ? initialUnreadCount : undefined,
    staleTime: NOTIFICATIONS_STALE_MS,
    gcTime: 10 * 60_000,
    refetchInterval: unreadFallbackInterval(Boolean(userId && inbox), connected),
    refetchIntervalInBackground: false,
    refetchOnWindowFocus: false,
  });

  const notificationsQuery = useQuery({
    queryKey: listKey,
    queryFn: async () => {
      const response = await fetch(`/api/notifications?limit=${limit}`, {
        cache: "no-store",
      });

      const payload = (await response.json().catch(() => null)) as
        | { error?: string; notifications?: NotificationItem[] }
        | null;

      if (!response.ok) {
        throw new Error(
          payload?.error ?? "We couldn't load notifications right now.",
        );
      }

      return Array.isArray(payload?.notifications) ? payload.notifications : [];
    },
    enabled: Boolean(userId) && enableList,
    initialData: hasInitialNotificationsData ? initialNotifications : undefined,
    staleTime: NOTIFICATIONS_STALE_MS,
    gcTime: 10 * 60_000,
    refetchInterval: false,
    refetchIntervalInBackground: false,
    refetchOnWindowFocus: false,
  });

  const markAsRead = useMutation({
    mutationFn: async (notificationId: string) => {
      const response = await fetch(`/api/notifications/${notificationId}/read`, {
        method: "POST",
      });

      const payload = (await response.json().catch(() => null)) as
        | { error?: string; notificationId?: string; readAt?: string | null; unreadCount?: number }
        | null;

      if (!response.ok) {
        throw new Error(
          payload?.error ?? "We couldn't update that notification right now.",
        );
      }

      return {
        notificationId: payload?.notificationId ?? notificationId,
        readAt: payload?.readAt ?? new Date().toISOString(),
        unreadCount: payload?.unreadCount ?? 0,
      } satisfies MarkAsReadResponse;
    },
    onMutate: async (notificationId) => {
      await Promise.all([
        queryClient.cancelQueries({ queryKey: listKey }),
        queryClient.cancelQueries({ queryKey: notificationsUnreadCountKey }),
      ]);

      const previousNotifications =
        queryClient.getQueryData<NotificationItem[]>(listKey) ?? initialNotifications;
      const previousUnreadCount =
        queryClient.getQueryData<number>(notificationsUnreadCountKey) ?? initialUnreadCount;
      const previousLists = getCachedNotificationLists();
      const target = previousNotifications.find((item) => item.id === notificationId);

      patchAllNotificationLists((current) =>
        current.map((item) =>
          item.id === notificationId
            ? {
                ...item,
                read_at: item.read_at ?? new Date().toISOString(),
              }
            : item,
        ),
      );

      if (target && !target.read_at) {
        queryClient.setQueryData<number>(
          notificationsUnreadCountKey,
          Math.max(previousUnreadCount - 1, 0),
        );
      }

      return { previousNotifications, previousUnreadCount, previousLists };
    },
    onError: (_error, _notificationId, context) => {
      if (context?.previousLists) {
        context.previousLists.forEach(([queryKey, data]) => {
          queryClient.setQueryData(queryKey, data);
        });
      } else if (context?.previousNotifications) {
        queryClient.setQueryData(listKey, context.previousNotifications);
      }

      if (typeof context?.previousUnreadCount === "number") {
        queryClient.setQueryData(
          notificationsUnreadCountKey,
          context.previousUnreadCount,
        );
      }
    },
    onSuccess: (result) => {
      patchAllNotificationLists((current) =>
        current.map((item) =>
          item.id === result.notificationId
            ? {
                ...item,
                read_at: result.readAt,
              }
            : item,
        ),
      );
      queryClient.setQueryData<number>(
        notificationsUnreadCountKey,
        result.unreadCount,
      );
    },
  });

  const markAllAsRead = useMutation({
    mutationFn: async () => {
      const response = await fetch("/api/notifications/read-all", {
        method: "POST",
      });

      const payload = (await response.json().catch(() => null)) as
        | { error?: string; readAt?: string; unreadCount?: number }
        | null;

      if (!response.ok) {
        throw new Error(
          payload?.error ?? "We couldn't update notifications right now.",
        );
      }

      return {
        readAt: payload?.readAt ?? new Date().toISOString(),
        unreadCount: payload?.unreadCount ?? 0,
      } satisfies MarkAllAsReadResponse;
    },
    onMutate: async () => {
      await Promise.all([
        queryClient.cancelQueries({ queryKey: notificationsListPrefix }),
        queryClient.cancelQueries({ queryKey: notificationsUnreadCountKey }),
      ]);

      const previousLists = getCachedNotificationLists();
      const previousUnreadCount =
        queryClient.getQueryData<number>(notificationsUnreadCountKey) ?? initialUnreadCount;
      const optimisticReadAt = new Date().toISOString();

      patchAllNotificationLists((current) =>
        current.map((item) =>
          item.read_at
            ? item
            : {
                ...item,
                read_at: optimisticReadAt,
              },
        ),
      );
      queryClient.setQueryData<number>(notificationsUnreadCountKey, 0);

      return { previousLists, previousUnreadCount };
    },
    onError: (_error, _variables, context) => {
      if (context?.previousLists) {
        context.previousLists.forEach(([queryKey, data]) => {
          queryClient.setQueryData(queryKey, data);
        });
      }

      if (typeof context?.previousUnreadCount === "number") {
        queryClient.setQueryData(
          notificationsUnreadCountKey,
          context.previousUnreadCount,
        );
      }
    },
    onSuccess: (result) => {
      patchAllNotificationLists((current) =>
        current.map((item) =>
          item.read_at
            ? item
            : {
                ...item,
                read_at: result.readAt,
              },
        ),
      );
      queryClient.setQueryData<number>(
        notificationsUnreadCountKey,
        result.unreadCount,
      );
    },
  });

  return {
    notifications: notificationsQuery.data ?? initialNotifications,
    unreadCount: unreadQuery.data ?? initialUnreadCount,
    isLoadingNotifications: notificationsQuery.isLoading,
    isFetchingNotifications: notificationsQuery.isFetching,
    isNotificationsError: notificationsQuery.isError,
    notificationsError: notificationsQuery.error,
    isLoadingUnreadCount: unreadQuery.isLoading,
    markAsRead: markAsRead.mutateAsync,
    isMarkingAsRead: markAsRead.isPending,
    markAllAsRead: markAllAsRead.mutateAsync,
    isMarkingAllAsRead: markAllAsRead.isPending,
  };
}
