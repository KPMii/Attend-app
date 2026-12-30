import { Ionicons } from "@expo/vector-icons";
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
import { getLocalSessions } from "../../../lib/db";
import {
  PAGE_SIZE,
  getPageRange,
  getPageWindow,
  getRange,
} from "../../../lib/pagination";
import { supabase } from "../../../lib/supabase";
import { useNavigationLock } from "../../../lib/useNavigationLock";

import BackButton from "@/components/backButton";
import { useThemeColors, useThemedStyles } from "../../../lib/theme";

type SessionRow = {
  id: string;
  subject: string;
  room: string;
  created_at: string;
  session_type: string | null;
  event_name: string | null;
};

type LocalRow = SessionRow & { synced: number };

const toSessionRow = (s: LocalRow): SessionRow => ({
  id: s.id,
  subject: s.subject,
  room: s.room,
  created_at: s.created_at,
  session_type: s.session_type,
  event_name: s.event_name,
});

const BLUE = "#305CDE";
const FADED_BLUE = "#F0F3FF";

export default function FacultySessionHistory() {
  const styles = useThemedStyles(baseStyles);
  const themeColors = useThemeColors();
  const { push, isLocked } = useNavigationLock();

  const [sessions, setSessions] = useState<SessionRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [page, setPage] = useState(0);
  const [totalCount, setTotalCount] = useState(0);
  const [hasNext, setHasNext] = useState(false);

  const fetchSessions = async () => {
    setLoading(true);

    const userId = useAuthStore.getState().userId;
    if (!userId) {
      setLoading(false);
      return;
    }

    const local: LocalRow[] = await getLocalSessions(userId).catch(() => []);
    const pinned = local.filter((s) => s.synced === 0).map(toSessionRow);
    const { from, to } = getRange(page);

    try {
      // Sessions that are still only on the device sit at the top of the list,
      // so they take page slots and push the remote window back. Otherwise the
      // pager would number every page from the same base and pinned rows would
      // show up again on page 2, 3, ...
      const pageWindow = getPageWindow(page, pinned.length);
      const pinnedOnPage = pinned.slice(
        pageWindow.pinnedFrom,
        pageWindow.pinnedFrom + pageWindow.pinnedCount,
      );

      // "planned" uses the planner's estimate instead of an exact count();
      // the extra row decides whether "Next" is available.
      const { data, count } = await supabase
        .from("sessions")
        .select("id, subject, room, created_at, session_type, event_name", {
          count: "planned",
        })
        .eq("faculty_id", userId)
        .order("created_at", { ascending: false })
        .range(
          pageWindow.remoteFrom,
          pageWindow.remoteFrom + pageWindow.remoteSlots,
        );

      const fetched = data ?? [];
      const rows = fetched.slice(0, pageWindow.remoteSlots);
      const remoteIds = new Set(rows.map((s) => s.id));

      setSessions([
        ...pinnedOnPage.filter((s) => !remoteIds.has(s.id)),
        ...rows,
      ]);
      setHasNext(
        fetched.length > pageWindow.remoteSlots ||
          pinned.length > (page + 1) * PAGE_SIZE,
      );
      setTotalCount((count ?? 0) + pinned.length);
    } catch (err) {
      console.log("[Sessions] Remote fetch failed, using local:", err);
      // Offline: page through the local cache so the numbers still line up.
      const rows = local.map(toSessionRow);
      setSessions(rows.slice(from, to + 1));
      setHasNext(to + 1 < rows.length);
      setTotalCount(rows.length);
    }

    setLoading(false);
  };

  useEffect(() => {
    fetchSessions();
  }, [page]);

  const pageRange = getPageRange(page, totalCount);

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.header}>
        <BackButton fallbackHref="/faculty" style={styles.backButton} />
        <View style={styles.headerTitleArea}>
          <Text style={styles.title}>Session History</Text>
          <Text style={styles.subtitle}>
            View your previous attendance sessions
          </Text>
        </View>
        <View style={styles.countBadge}>
          <Ionicons
            name="calendar-outline"
            size={18}
            color={themeColors.blueText}
          />
          <Text style={styles.countText}>{totalCount.toLocaleString()}</Text>
        </View>
      </View>

      <FlatList
        data={sessions}
        keyExtractor={(item) => item.id}
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.list}
        refreshing={loading}
        onRefresh={fetchSessions}
        renderItem={({ item }) => (
          <View style={styles.sessionCard}>
            <TouchableOpacity
              style={styles.rowLeft}
              onPress={() => push(`/faculty/sessions/${item.id}`)}
              disabled={isLocked}
              activeOpacity={0.75}
            >
              <View style={styles.rowHeader}>
                <Text style={styles.subject} numberOfLines={1}>
                  {item.session_type === "event"
                    ? item.event_name
                    : item.subject}
                </Text>
                {item.session_type === "event" && (
                  <View style={styles.eventBadge}>
                    <Text style={styles.eventBadgeText}>EVENT</Text>
                  </View>
                )}
              </View>

              <View style={styles.metaRow}>
                <Text style={styles.meta}>{item.room}</Text>
                <Text style={styles.meta}>-</Text>
                <Text style={styles.meta}>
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
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.resumeBtn}
              onPress={() =>
                push({
                  pathname: "/faculty/scanner",
                  params: { sessionId: item.id },
                })
              }
              disabled={isLocked}
              activeOpacity={0.75}
            >
              <Ionicons
                name="scan-outline"
                size={17}
                color={themeColors.blueText}
              />

              <Text style={styles.resumeBtnText}>Resume Scan</Text>
            </TouchableOpacity>
            <TouchableOpacity
              onPress={() => push(`/faculty/sessions/${item.id}`)}
              disabled={isLocked}
              style={styles.chevronButton}
            >
              <Ionicons
                name="chevron-forward"
                size={23}
                color={themeColors.mutedLight}
              />
            </TouchableOpacity>
          </View>
        )}

        ListEmptyComponent={
          !loading ? (
            <View style={styles.emptyContainer}>
              <View style={styles.emptyIcon}>
                <Ionicons
                  name="calendar-outline"
                  size={27}
                  color={themeColors.mutedLight}
                />
              </View>

              <Text style={styles.emptyTitle}>No sessions yet</Text>

              <Text style={styles.emptyText}>
                Your completed sessions will appear here.
              </Text>
            </View>
          ) : undefined
        }
      />

      <View style={styles.pagination}>
        <TouchableOpacity
          style={[styles.pagerButton, page === 0 && styles.pagerButtonDisabled]}
          onPress={() => setPage((p) => Math.max(0, p - 1))}
          disabled={page === 0}
          activeOpacity={0.75}
        >
          <Ionicons
            name="chevron-back"
            size={17}
            color={page === 0 ? themeColors.mutedLight : themeColors.blueText}
          />
          <Text
            style={[styles.pagerText, page === 0 && styles.pagerTextDisabled]}
          >
            Previous
          </Text>
        </TouchableOpacity>
        <View style={styles.pageInfo}>
          <Text style={styles.pageNumber}>{pageRange.label}</Text>

          <Text style={styles.pageOf}> of {totalCount}</Text>
        </View>

        <TouchableOpacity
          style={[styles.pagerButton, !hasNext && styles.pagerButtonDisabled]}
          onPress={() => setPage((p) => p + 1)}
          disabled={!hasNext}
          activeOpacity={0.75}
        >
          <Text
            style={[styles.pagerText, !hasNext && styles.pagerTextDisabled]}
          >
            Next
          </Text>

          <Ionicons
            name="chevron-forward"
            size={17}
            color={!hasNext ? themeColors.mutedLight : themeColors.blueText}
          />
        </TouchableOpacity>
      </View>
    </SafeAreaView>
  );
}

const baseStyles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#FBFBFF",
  },

  header: {
    paddingHorizontal: 30,
    paddingTop: 30,
    paddingBottom: 22,
    backgroundColor: "#FFFFFF",
    borderBottomWidth: 1,
    borderBottomColor: "#F0F1F6",
    marginTop: 35,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },

  backButton: {
    marginRight: 12,
    marginBottom: 45,
  },

  headerTitleArea: {
    flex: 1,
    paddingRight: 15,
  },

  title: {
    color: "#000",
    fontSize: 26,
    fontWeight: "700",
    fontFamily: "Inter_400Regular",
  },

  subtitle: {
    marginTop: 5,
    color: "#777B8C",
    fontSize: 14,
    lineHeight: 20,
    fontFamily: "Inter_400Regular",
  },

  countBadge: {
    minWidth: 76,
    height: 43,
    paddingHorizontal: 14,
    borderRadius: 24,
    backgroundColor: FADED_BLUE,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
  },

  countText: {
    color: BLUE,
    fontSize: 16,
    fontWeight: "700",
    fontFamily: "Inter_400Regular",
  },

  list: {
    paddingHorizontal: 30,
    paddingTop: 22,
    paddingBottom: 20,
    flexGrow: 1,
  },

  sessionCard: {
    minHeight: 16,
    marginBottom: 12,
    paddingHorizontal: 21,
    paddingVertical: 19,
    borderRadius: 18,
    backgroundColor: "#FFFFFF",
    borderWidth: 1,
    borderColor: "#F0F1F6",
    flexDirection: "row",
    alignItems: "center",
    shadowColor: "#000",
    shadowOffset: {
      width: 0,
      height: 2,
    },
    shadowOpacity: 0.035,
    shadowRadius: 5,
    elevation: 1,
  },

  rowLeft: {
    flex: 1,
    justifyContent: "center",
  },

  rowHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: 9,
    paddingRight: 5,
  },

  subject: {
    flexShrink: 1,
    color: "#111525",
    fontSize: 19,
    fontWeight: "700",
    fontFamily: "Inter_400Regular",
  },

  eventBadge: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 7,
    backgroundColor: FADED_BLUE,
  },

  eventBadgeText: {
    color: BLUE,
    fontSize: 9,
    fontWeight: "800",
    letterSpacing: 0.5,
  },

  metaRow: {
    marginTop: 2,
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    flexWrap: "wrap",
  },

  meta: {
    color: "#777B8C",
    fontSize: 13,
    fontFamily: "Inter_400Regular",
  },

  resumeBtn: {
    height: 38,
    marginLeft: 8,
    marginRight: 5,
    paddingHorizontal: 11,
    borderRadius: 10,
    backgroundColor: FADED_BLUE,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 5,
  },

  resumeBtnText: {
    color: BLUE,
    fontSize: 12,
    fontWeight: "700",
    fontFamily: "Inter_400Regular",
  },

  chevronButton: {
    width: 28,
    height: 45,
    alignItems: "center",
    justifyContent: "center",
  },

  emptyContainer: {
    flex: 1,
    alignItems: "center",
    paddingBottom: 70,
  },

  emptyIcon: {
    width: 58,
    height: 58,
    borderRadius: 29,
    backgroundColor: FADED_BLUE,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 12,
  },

  emptyTitle: {
    color: "#303447",
    fontSize: 17,
    fontWeight: "700",
    fontFamily: "Inter_400Regular",
  },

  emptyText: {
    marginTop: 5,
    color: "#969AAA",
    fontSize: 13,
    fontFamily: "Inter_400Regular",
    textAlign: "center",
  },

  pagination: {
    minHeight: 72,
    paddingHorizontal: 30,
    paddingVertical: 12,
    backgroundColor: "#fff",
    borderTopWidth: 1,
    borderTopColor: "#F0F1F6",
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },

  pagerButton: {
    height: 40,
    paddingHorizontal: 13,
    borderRadius: 11,
    backgroundColor: FADED_BLUE,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 3,
  },

  pagerButtonDisabled: {
    backgroundColor: "#F5F5F8",
  },

  pagerText: {
    color: BLUE,
    fontSize: 13,
    fontWeight: "700",
    fontFamily: "Inter_400Regular",
  },

  pagerTextDisabled: {
    color: "#AEB2C1",
  },

  pageInfo: {
    flexDirection: "row",
    alignItems: "baseline",
  },

  pageNumber: {
    color: "#000",
    fontSize: 13,
    fontWeight: "700",
    fontFamily: "Inter_400Regular",
  },

  pageOf: {
    color: "#8D91A1",
    fontSize: 13,
    fontFamily: "Inter_400Regular",
  },
});
