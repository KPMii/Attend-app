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
import { supabase } from "../../../lib/supabase";
import { useNavigationLock } from "../../../lib/useNavigationLock";

import BackButton from "@/components/backButton";
import { useThemeColors, useThemedStyles } from "../../../lib/theme";

type Student = {
  id: string;
  full_name: string;
  student_number: string | null;
};

const BLUE = "#305CDE";
const FADED_BLUE = "#F0F3FF";

export default function StudentList() {
  const styles = useThemedStyles(baseStyles);
  const themeColors = useThemeColors();
  const { push, isLocked } = useNavigationLock();

  const [students, setStudents] = useState<Student[]>([]);
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);

  const fetchStudents = async () => {
    setLoading(true);

    const { data } = await supabase
      .from("profiles")
      .select("id, full_name, student_number")
      .in("role", ["student", "student_council_officer"])
      .order("full_name");

    if (data) setStudents(data);

    setLoading(false);
  };

  useFocusEffect(
    useCallback(() => {
      fetchStudents();
    }, []),
  );

  const filtered = students.filter(
    (s) =>
      s.full_name?.toLowerCase().includes(search.toLowerCase()) ||
      s.student_number?.toLowerCase().includes(search.toLowerCase()),
  );

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.content}>
        <View style={styles.titleRow}>
          <BackButton style={styles.backbuttonBG} fallbackHref="/admin" />
          <Text style={styles.title}>Students</Text>

          <View style={styles.countBadge}>
            <Image />

            <Text style={styles.countText}>
              {students.length.toLocaleString()}
            </Text>
          </View>
        </View>

        <TouchableOpacity
          style={styles.addButton}
          onPress={() => push("/admin/students/add")}
          disabled={isLocked}
          activeOpacity={0.8}
        >
          <Image />

          <Text style={styles.addButtonText}>Add Student</Text>
        </TouchableOpacity>

        <View style={styles.searchContainer}>
          <Image />

          <TextInput
            style={styles.search}
            placeholder="Search by name or school ID"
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
          onRefresh={fetchStudents}
          renderItem={({ item }) => (
            <TouchableOpacity
              style={styles.studentCard}
              onPress={() => push(`/admin/students/${item.id}`)}
              disabled={isLocked}
              activeOpacity={0.75}
            >
              <View style={styles.studentInfo}>
                <Text style={styles.name}>{item.full_name || "(No name)"}</Text>

                <Text style={styles.idText}>
                  ID: {item.student_number || "—"}
                </Text>
              </View>

              <Image />
            </TouchableOpacity>
          )}
          ListEmptyComponent={
            !loading ? (
              <Text style={styles.empty}>No students found</Text>
            ) : undefined
          }
        />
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
    marginTop: 30,
    flex: 1,
    paddingHorizontal: 30,
  },

  backbuttonBG: {
    marginLeft: 16,
  },

  titleRow: {
    marginTop: 38,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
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
    paddingBottom: 35,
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
    fontWeight: "bold",
    color: "#111525",
    fontFamily: "Inter_400Regular",
  },

  idText: {
    fontSize: 11,
    color: "#737689",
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
