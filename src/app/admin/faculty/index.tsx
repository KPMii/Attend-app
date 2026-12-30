import { useFocusEffect } from "expo-router";
import { useCallback, useState } from "react";
import {
  FlatList,
  Image,
  SafeAreaView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import { PAGE_SIZE, getRange } from "../../../lib/pagination";
import { supabase } from "../../../lib/supabase";
import { useNavigationLock } from "../../../lib/useNavigationLock";

import BackButton from "@/components/backButton";
import { useThemeColors, useThemedStyles } from "../../../lib/theme";

type Faculty = { id: string; full_name: string | null };

const BLUE = "#305CDE";
const FADED_BLUE = "#F0F3FF";

export default function FacultyList() {
  const styles = useThemedStyles(baseStyles);
  const themeColors = useThemeColors();
  const { push, isLocked } = useNavigationLock();
  const [faculty, setFaculty] = useState<Faculty[]>([]);
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [page, setPage] = useState(0);
  const [totalCount, setTotalCount] = useState(0);

  const fetchFaculty = useCallback(async () => {
    setLoading(true);
    const { from, to } = getRange(page);

    const { data, count, error } = await supabase
      .from("profiles")
      .select("id, full_name", { count: "exact" })
      .eq("role", "faculty")
      .order("full_name")
      .range(from, to);

    if (error) {
      console.error("[Faculty] fetch error:", error.message);
    } else if (data) {
      setFaculty(data);
      const total = count ?? 0;
      setTotalCount(total);

      if (page > 0 && from >= total) {
        setPage(Math.max(0, Math.ceil(total / PAGE_SIZE) - 1));
      }
    }

    setLoading(false);
  }, [page]);

  useFocusEffect(
    useCallback(() => {
      fetchFaculty();
    }, [fetchFaculty]),
  );

  const filtered = faculty.filter((f) =>
    (f.full_name ?? "").toLowerCase().includes(search.toLowerCase()),
  );

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.content}>
        <View style={styles.titleRow}>
          <BackButton style={styles.backbuttonBG} fallbackHref="/admin" />
          <Text style={styles.title}>Faculty</Text>

          <View style={styles.countBadge}>
            <Image />

            <Text style={styles.countText}>{totalCount.toLocaleString()}</Text>
          </View>
        </View>

        <TouchableOpacity
          style={styles.addButton}
          onPress={() => push("/admin/faculty/add")}
          disabled={isLocked}
          activeOpacity={0.8}
        >
          <Image />

          <Text style={styles.addButtonText}>Add faculty</Text>
        </TouchableOpacity>

        <View style={styles.searchContainer}>
          <Image />

          <TextInput
            style={styles.search}
            placeholder="Search this page by name..."
            placeholderTextColor={themeColors.placeholder}
            value={search}
            onChangeText={setSearch}
            autoCapitalize="none"
            autoCorrect={false}
          />
        </View>

        <FlatList
          data={filtered}
          keyExtractor={(item) => item.id}
          showsVerticalScrollIndicator={false}
          contentContainerStyle={styles.list}
          refreshing={loading}
          onRefresh={fetchFaculty}
          renderItem={({ item }) => (
            <TouchableOpacity
              style={styles.studentCard}
              onPress={() => push(`/admin/faculty/${item.id}`)}
              disabled={isLocked}
              activeOpacity={0.75}
            >
              <View style={styles.studentInfo}>
                <Text style={styles.name}>{item.full_name || "(No name)"}</Text>
              </View>

              <Image />
            </TouchableOpacity>
          )}
          ListEmptyComponent={
            !loading ? (
              <Text style={styles.empty}>No faculty found</Text>
            ) : undefined
          }
        />

        <View style={styles.pagerRow}>
          <TouchableOpacity
            style={[styles.pagerBtn, page === 0 && styles.pagerBtnDisabled]}
            onPress={() => setPage((p) => Math.max(0, p - 1))}
            disabled={page === 0}
          >
            <Text style={styles.pagerBtnText}>← Previous</Text>
          </TouchableOpacity>

          <Text style={styles.pagerLabel}>
            {totalCount === 0
              ? "0"
              : `${page * PAGE_SIZE + 1}–${Math.min((page + 1) * PAGE_SIZE, totalCount)}`}{" "}
            of {totalCount}
          </Text>

          <TouchableOpacity
            style={[
              styles.pagerBtn,
              (page + 1) * PAGE_SIZE >= totalCount && styles.pagerBtnDisabled,
            ]}
            onPress={() => setPage((p) => p + 1)}
            disabled={(page + 1) * PAGE_SIZE >= totalCount}
          >
            <Text style={styles.pagerBtnText}>Next →</Text>
          </TouchableOpacity>
        </View>
      </View>
    </SafeAreaView>
  );
}

const baseStyles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#FBFBFF",
  },

  content: {
    flex: 1,
    paddingHorizontal: 30,
    marginTop: 36,
  },

  titleRow: {
    marginTop: 38,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },

  backbuttonBG: {
    marginLeft: 16,
  },

  title: {
    fontSize: 32,
    fontWeight: "700",
    color: "#111525",
    fontFamily: "Inter_400Regular",
  },

  countBadge: {
    height: 43,
    paddingHorizontal: 17,
    borderRadius: 23,
    backgroundColor: "#E8EBFF",
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },

  countText: {
    fontSize: 16,
    fontWeight: "600",
    color: BLUE,
    fontFamily: "Inter_400Regular",
  },

  addButton: {
    height: 73,
    marginTop: 32,
    borderRadius: 17,
    backgroundColor: BLUE,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 12,
    shadowColor: BLUE,
    shadowOffset: {
      width: 0,
      height: 5,
    },
    shadowOpacity: 0.25,
    shadowRadius: 8,
    elevation: 5,
  },

  addButtonText: {
    fontSize: 19,
    fontWeight: "700",
    color: "#FFFFFF",
    fontFamily: "Inter_400Regular",
  },

  searchContainer: {
    height: 73,
    marginTop: 24,
    paddingHorizontal: 20,
    borderRadius: 17,
    backgroundColor: "#E8EBFF",
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },

  search: {
    flex: 1,
    height: "100%",
    paddingHorizontal: 0,
    color: "#171C2E",
    fontSize: 17,
    fontFamily: "Inter_400Regular",
  },

  list: {
    paddingTop: 24,
    paddingBottom: 8,
  },

  studentCard: {
    minHeight: 16,
    marginBottom: 12,
    paddingHorizontal: 24,
    paddingVertical: 18,
    borderRadius: 18,
    backgroundColor: "#FFFFFF",
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    borderWidth: 1,
    borderColor: "#F1F1F6",
    shadowColor: "#000",
    shadowOffset: {
      width: 0,
      height: 2,
    },
    shadowOpacity: 0.04,
    shadowRadius: 5,
    elevation: 1,
  },

  studentInfo: {
    flex: 1,
  },

  name: {
    fontSize: 14,
    fontWeight: "700",
    color: "#111525",
    fontFamily: "Inter_400Regular",
  },

  pagerRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingVertical: 12,
  },

  pagerBtn: {
    backgroundColor: "#E8EBFF",
    borderRadius: 10,
    paddingHorizontal: 14,
    paddingVertical: 10,
  },

  pagerBtnDisabled: {
    opacity: 0.35,
  },

  pagerBtnText: {
    color: BLUE,
    fontSize: 13,
    fontWeight: "700",
    fontFamily: "Inter_400Regular",
  },

  pagerLabel: {
    color: "#85899B",
    fontSize: 12,
    fontFamily: "Inter_400Regular",
  },

  empty: {
    marginTop: 40,
    textAlign: "center",
    color: "#A5A8B7",
    fontSize: 15,
    fontFamily: "Inter_400Regular",
  },

  bottomNav: {
    height: 88,
    paddingHorizontal: 15,
    backgroundColor: "#FFFFFF",
    borderTopWidth: 1,
    borderTopColor: "#F0F1F6",
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-around",
    shadowColor: "#000",
    shadowOffset: {
      width: 0,
      height: -2,
    },
    shadowOpacity: 0.03,
    shadowRadius: 5,
    elevation: 5,
  },

  navItem: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    gap: 3,
  },

  navText: {
    fontSize: 14,
    color: "#303143",
    fontFamily: "Inter_400Regular",
  },

  activeNavText: {
    color: BLUE,
  },
});
