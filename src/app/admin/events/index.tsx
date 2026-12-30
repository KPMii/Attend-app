import { useEffect, useState } from "react";
import {
  FlatList,
  SafeAreaView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { useAuthStore } from "../../../../stores/authStore";
import { PAGE_SIZE, getRange } from "../../../lib/pagination";
import { supabase } from "../../../lib/supabase";
import { useNavigationLock } from "../../../lib/useNavigationLock";

import BackButton from "@/components/backButton";
import { useThemedStyles } from "../../../lib/theme";

type EventRow = {
  id: string;
  event_name: string;
  room: string;
  created_at: string;
  expires_at: string;
};

export default function EventsList() {
  const styles = useThemedStyles(baseStyles);
  const { push, isLocked } = useNavigationLock();
  const [events, setEvents] = useState<EventRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [hasNext, setHasNext] = useState(false);

  // Paged + school-scoped: this list used to pull every event session of every
  // school in a single unbounded request.
  const fetchEventPage = async (page: number) => {
    const schoolId = useAuthStore.getState().schoolId;
    const { from, to } = getRange(page);

    const base = supabase
      .from("sessions")
      .select("id, event_name, room, created_at, expires_at");
    const scoped = schoolId ? base.eq("school_id", schoolId) : base;

    const { data } = await scoped
      .eq("session_type", "event")
      .order("created_at", { ascending: false })
      .range(from, to + 1);

    const rows = ((data ?? []) as EventRow[]).slice(0, PAGE_SIZE);
    setHasNext((data ?? []).length > PAGE_SIZE);
    return rows;
  };

  const fetchEvents = async () => {
    setLoading(true);
    setEvents(await fetchEventPage(0));
    setLoading(false);
  };

  const loadMore = async () => {
    if (loadingMore || !hasNext) return;
    setLoadingMore(true);
    const rows = await fetchEventPage(Math.floor(events.length / PAGE_SIZE));
    setEvents((prev) => [...prev, ...rows]);
    setLoadingMore(false);
  };

  useEffect(() => {
    fetchEvents();
  }, []);

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.header}>
        <View style={styles.headerLeft}>
          <BackButton fallbackHref="/admin" />
          <Text style={styles.title}>Events</Text>
        </View>
        <TouchableOpacity
          onPress={() => push("/faculty/qrgenerator?type=event")}
          disabled={isLocked}
        >
          <Text style={styles.newLink}>+ New Event</Text>
        </TouchableOpacity>
      </View>

      <FlatList
        data={events}
        keyExtractor={(item) => item.id}
        contentContainerStyle={styles.list}
        refreshing={loading}
        onRefresh={fetchEvents}
        renderItem={({ item }) => (
          <View style={styles.row}>
            <View>
              <Text style={styles.eventName}>{item.event_name}</Text>
              <Text style={styles.eventMeta}>
                {new Date(item.created_at).toLocaleDateString([], {
                  month: "short",
                  day: "numeric",
                  year: "numeric",
                })}{" "}
                ·{" "}
                {new Date(item.created_at).toLocaleTimeString([], {
                  hour: "2-digit",
                  minute: "2-digit",
                })}
              </Text>
            </View>
          </View>
        )}
        ListEmptyComponent={
          !loading ? <Text style={styles.empty}>No events yet</Text> : undefined
        }
        ListFooterComponent={
          hasNext ? (
            <TouchableOpacity
              style={styles.loadMore}
              onPress={loadMore}
              disabled={loadingMore}
            >
              <Text style={styles.loadMoreText}>
                {loadingMore ? "Loading…" : "Load more"}
              </Text>
            </TouchableOpacity>
          ) : undefined
        }
      />
    </SafeAreaView>
  );
}

const baseStyles = StyleSheet.create({
  container: { flex: 1, backgroundColor: "#FBFBFF" },
  header: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingHorizontal: 24,
    paddingTop: 24,
    paddingBottom: 12,
    marginTop: 36,
  },
  headerLeft: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },
  title: {
    color: "#17181C",
    fontSize: 26,
    fontWeight: "800",
    fontFamily: "Inter_400Regular",
  },
  newLink: {
    color: "#305CDE",
    fontSize: 13,
    fontWeight: "700",
    fontFamily: "Inter_400Regular",
  },
  list: { paddingHorizontal: 24, paddingBottom: 40 },
  row: {
    backgroundColor: "#FFFFFF",
    borderRadius: 14,
    padding: 16,
    marginBottom: 8,
    borderWidth: 1,
    borderColor: "#ECECE7",
  },
  eventName: {
    color: "#17181C",
    fontSize: 15,
    fontWeight: "600",
    fontFamily: "Inter_400Regular",
  },
  eventMeta: {
    color: "#85899B",
    fontSize: 12,
    marginTop: 2,
    fontFamily: "Inter_400Regular",
  },
  empty: {
    color: "#9A9DA6",
    textAlign: "center",
    marginTop: 40,
    fontFamily: "Inter_400Regular",
  },
  loadMore: {
    paddingVertical: 14,
    alignItems: "center",
  },
  loadMoreText: {
    color: "#305CDE",
    fontSize: 13,
    fontWeight: "700",
    fontFamily: "Inter_400Regular",
  },
});
