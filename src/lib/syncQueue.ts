import NetInfo from "@react-native-community/netinfo";
import {
  getUnsyncedAttendance,
  getUnsyncedSessions,
  getUnsyncedTokenRotations,
  markSynced,
} from "./db";
import { supabase } from "./supabase";

export async function syncPendingQueue() {
  const net = await NetInfo.fetch();
  if (!net.isConnected) {
    console.log("[SyncQueue] Offline — skipping sync");
    return;
  }

  console.log("[SyncQueue] Online — syncing pending records...");

  await syncSessions();
  await syncAttendance();
  await syncTokenRotations();
}

async function syncSessions() {
  try {
    const unsynced = (await getUnsyncedSessions()) as any[];

    if (unsynced.length === 0) {
      console.log("[SyncQueue] No sessions to sync");
      return;
    }

    for (const session of unsynced) {
      try {
        const { error } = await supabase.from("sessions").upsert({
          id: session.id,
          subject: session.subject,
          room: session.room,
          faculty_id: session.faculty_id,
          token: session.token,
          created_at: session.created_at,
          expires_at: session.expires_at,
          role: session.role,
          late_threshold_minutes: session.late_threshold_minutes,
          session_type: session.session_type ?? null,
          event_name: session.event_name ?? null,
          section_id: session.section_id ?? null,
          subject_id: session.subject_id ?? null,
          school_id: session.school_id ?? null,
        });

        if (error) throw error;

        await markSynced("sessions", session.id);
        console.log("[SyncQueue] Synced session:", session.id);
      } catch (err) {
        console.log("[SyncQueue] Failed session:", session.id, err);
      }
    }
  } catch (err) {
    console.log("[SyncQueue] Session sync error:", err);
  }
}

async function syncAttendance() {
  try {
    const unsynced = (await getUnsyncedAttendance()) as any[];

    if (unsynced.length === 0) {
      console.log("[SyncQueue] No attendance to sync");
      return;
    }

    for (const record of unsynced) {
      try {
        let payload: any = null;
        if (record.payload) {
          try {
            payload = JSON.parse(record.payload);
          } catch {
            payload = null;
          }
        }

        // Legacy records (saved before server-side verification) have no
        // payload, so fall back to a direct upsert.
        if (!payload) {
          const { error } = await supabase.from("attendance").upsert({
            id: record.id,
            session_id: record.session_id,
            student_id: record.student_id,
            scanned_at: record.scanned_at,
            status: record.status,
            token_used: record.token_used,
          });
          if (error) throw error;
          await markSynced("attendance", record.id);
          console.log("[SyncQueue] Synced attendance (legacy):", record.id);
          continue;
        }

        // New teacher-scan flow: the payload is a signed student QR code.
        if (payload.studentId) {
          const { data: res, error: fnError } = await supabase.functions.invoke(
            "verify-student",
            {
              body: {
                student: payload,
                sessionId: record.session_id,
                attendance: {
                  id: record.id,
                  session_id: record.session_id,
                  scanned_at: record.scanned_at,
                },
              },
            },
          );

          if (fnError) throw fnError;

          const result = typeof res === "string" ? JSON.parse(res) : res;

          if (result && result.valid === false) {
            // Rejected by the server (forged/expired/not-enrolled). Dequeue it
            // so it isn't retried forever.
            await markSynced("attendance", record.id);
            console.log(
              "[SyncQueue] Rejected student attendance:",
              record.id,
              result.reason,
            );
            continue;
          }

          await markSynced("attendance", record.id);
          console.log("[SyncQueue] Synced student attendance:", record.id);
          continue;
        }

        // Legacy student-scan flow: the payload is a signed session QR code.
        const { data: res, error: fnError } = await supabase.functions.invoke(
          "verify-session",
          {
            body: {
              session: payload,
              attendance: {
                id: record.id,
                session_id: record.session_id,
                scanned_at: record.scanned_at,
              },
            },
          },
        );

        if (fnError) throw fnError;

        const result = typeof res === "string" ? JSON.parse(res) : res;

        if (result && result.valid === false) {
          // Rejected by the server (forged/expired/not-enrolled). Dequeue it
          // so it isn't retried forever.
          await markSynced("attendance", record.id);
          console.log("[SyncQueue] Rejected attendance:", record.id, result.reason);
          continue;
        }

        await markSynced("attendance", record.id);
        console.log("[SyncQueue] Synced attendance:", record.id);
      } catch (err) {
        console.log("[SyncQueue] Failed attendance:", record.id, err);
      }
    }
  } catch (err) {
    console.log("[SyncQueue] Attendance sync error:", err);
  }
}

async function syncTokenRotations() {
  try {
    const unsynced = (await getUnsyncedTokenRotations()) as any[];

    if (unsynced.length === 0) {
      console.log("[SyncQueue] No token rotations to sync");
      return;
    }

    for (const rotation of unsynced) {
      try {
        const { error } = await supabase.from("token_rotations").upsert({
          id: rotation.id,
          session_id: rotation.session_id,
          token: rotation.token,
          rotated_at: rotation.rotated_at,
        });

        if (error) throw error;

        await markSynced("token_rotations", rotation.id);
        console.log("[SyncQueue] Synced token rotation:", rotation.id);
      } catch (err) {
        console.log("[SyncQueue] Failed token rotation:", rotation.id, err);
      }
    }
  } catch (err) {
    console.log("[SyncQueue] Token rotation sync error:", err);
  }
}
