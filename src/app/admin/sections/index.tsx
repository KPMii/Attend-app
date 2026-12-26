import { useFocusEffect } from "expo-router";
import { useCallback, useEffect, useState } from "react";
import {
  FlatList,
  SafeAreaView,
  StatusBar,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import { useAuthStore } from "../../../../stores/authStore";
import { cacheSections, getCachedSections } from "../../../lib/db";
import { PAGE_SIZE, getRange } from "../../../lib/pagination";
import { supabase } from "../../../lib/supabase";
import { useNavigationLock } from "../../../lib/useNavigationLock";

import BackButton from "@/components/backButton";

type Section = { id: string; name: string; room: string | null };

export default function AdminSections() {
  const { push, isLocked } = useNavigationLock();
  const [sections, setSections] = useState<Section[]>([]);
  const [newName, setNewName] = useState("");
  const [newRoom, setNewRoom] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [page, setPage] = useState(0);
  const [totalCount, setTotalCount] = useState(0);

  const fetchSections = async () => {
    setLoading(true);
    const schoolId = useAuthStore.getState().schoolId;
    if (!schoolId) {
      setError("No school assigned to this account.");
      setLoading(false);
      return;
    }
    const { from, to } = getRange(page);

    try {
      const { data, count } = await supabase
        .from("sections")
        .select("id, name, room", { count: "exact" })
        .eq("school_id", schoolId)
        .order("name")
        .range(from, to);

      if (data) {
        setSections(data);
        cacheSections(data).catch(() => {});
      }
      setTotalCount(count ?? 0);
    } catch (err) {
      console.log("[Sections] Remote fetch failed, using cache:", err);
      const cached = await getCachedSections().catch(() => []);
      setSections(cached);
      setTotalCount(cached.length);
    }

    setLoading(false);
  };

  useEffect(() => {
    fetchSections();
  }, [page]);

  const addSection = async () => {
    if (!newName.trim() || !newRoom.trim()) return;
    setError(null);

    const userId = useAuthStore.getState().userId;
    if (!userId) return;

    const schoolId = useAuthStore.getState().schoolId;
    if (!schoolId) {
      setError("No school assigned to this account.");
      return;
    }

    const { error: insertError } = await supabase.from("sections").insert({
      name: newName.trim(),
      room: newRoom.trim(),
      faculty_id: userId,
      school_id: schoolId,
    });

    if (!insertError) {
      setNewName("");
      setNewRoom("");
      setPage(0);
      fetchSections();
    } else {
      setError(
        insertError.message.includes("duplicate")
          ? "A section with this name already exists."
          : insertError.message,
      );
    }
  };

  const loadSections = async () => {
    try {
      const { data, error } = await supabase
        .from("sections")
        .select("id, name, room");

      if (error) {
        console.error("[Sections] loadSections error:", error);
      }

      if (data?.length) {
        setSections(data);
        cacheSections(data).catch(() => {});
      }
    } catch (err) {
      console.log("[Sections] loadSections failed, using cache:", err);
      const cached = await getCachedSections().catch(() => []);
      if (cached.length) setSections(cached);
    }
  }

  useFocusEffect(
    useCallback(() => {
      loadSections()
    }, [])
  )

  return (
    <SafeAreaView style={styles.container}>
      <StatusBar barStyle="dark-content" />
      <View style={styles.header}>
        <BackButton fallbackHref="/admin" />
        <Text style={styles.title}>Sections</Text>
      </View>

      {error && <Text style={styles.errorText}>{error}</Text>}

      <View style={styles.form}>
        <TextInput
          style={styles.input}
          placeholder="Grade 10-A"
          placeholderTextColor="rgba(107, 85, 85, 0.25)"
          value={newName}
          onChangeText={setNewName}
        />
        <TextInput
          style={styles.input}
          placeholder="Room 204"
          placeholderTextColor="rgba(107, 85, 85, 0.25)"
          value={newRoom}
          onChangeText={setNewRoom}
        />
        <TouchableOpacity style={styles.addBtn} onPress={addSection}>
          <Text style={styles.addBtnText}>Create Section</Text>
        </TouchableOpacity>
      </View>

      <FlatList
        data={sections}
        keyExtractor={(item) => item.id}
        contentContainerStyle={styles.list}
        refreshing={loading}
        onRefresh={fetchSections}
        renderItem={({ item }) => (
          <TouchableOpacity
            style={styles.row}
            onPress={() => push(`/admin/sections/${item.id}`)}
            disabled={isLocked}
          >
            <View>
              <Text style={styles.sectionName}>{item.name}</Text>
              <Text style={styles.roomText}>Room: {item.room ?? "—"}</Text>
            </View>
            <Text style={styles.chevron}>›</Text>
          </TouchableOpacity>
        )}
        ListEmptyComponent={
          !loading ? <Text style={styles.empty}>No sections yet</Text> : undefined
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
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: "#FBFBFF" },
  header: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingHorizontal: 24,
    paddingTop: 24,
    paddingBottom: 12,
    marginTop: 36,
  },
  title: {
    color: "#17181C",
    fontSize: 26,
    fontWeight: "800",
    fontFamily: "Inter_400Regular",
  },
  errorText: {
    color: "#C85D4D",
    fontSize: 13,
    paddingHorizontal: 24,
    marginBottom: 8,
    fontFamily: "Inter_400Regular",
  },
  form: { paddingHorizontal: 24, gap: 8, marginBottom: 16 },
  input: {
    backgroundColor: "#FFFFFF",
    borderWidth: 1,
    borderColor: "#ECECE7",
    borderRadius: 14,
    paddingHorizontal: 16,
    paddingVertical: 12,
    color: "#17181C",
    fontSize: 14,
    fontFamily: "Inter_400Regular",
  },
  addBtn: {
    backgroundColor: "#305CDE",
    borderRadius: 14,
    paddingVertical: 12,
    alignItems: "center",
  },
  addBtnText: {
    color: "#FFFFFF",
    fontWeight: "800",
    fontFamily: "Inter_400Regular",
  },
  list: { paddingHorizontal: 24, paddingBottom: 8 },
  row: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    backgroundColor: "#FFFFFF",
    borderRadius: 14,
    padding: 16,
    marginBottom: 8,
    borderWidth: 1,
    borderColor: "#ECECE7",
  },
  sectionName: {
    color: "#17181C",
    fontSize: 15,
    fontWeight: "600",
    fontFamily: "Inter_400Regular",
  },
  roomText: {
    color: "#85899B",
    fontSize: 12,
    marginTop: 2,
    fontFamily: "Inter_400Regular",
  },
  chevron: { color: "#B7B9C0", fontSize: 22 },
  empty: {
    color: "#9A9DA6",
    textAlign: "center",
    marginTop: 40,
    fontFamily: "Inter_400Regular",
  },
  pagerRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingHorizontal: 24,
    paddingVertical: 12,
  },
  pagerBtn: {
    backgroundColor: "#F0F3FF",
    borderRadius: 10,
    paddingHorizontal: 14,
    paddingVertical: 10,
  },
  pagerBtnDisabled: { opacity: 0.35 },
  pagerBtnText: {
    color: "#305CDE",
    fontSize: 13,
    fontWeight: "700",
    fontFamily: "Inter_400Regular",
  },
  pagerLabel: {
    color: "#85899B",
    fontSize: 12,
    fontFamily: "Inter_400Regular",
  },
});
