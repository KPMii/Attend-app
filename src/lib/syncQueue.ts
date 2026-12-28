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

// Rows per bulk upsert request. The queue used to send one request per row, so
// a 300-scan offline backlog meant 300 round trips.
const UPSERT_CHUNK_SIZE = 50;
// Parallel verify-* edge calls while draining scanned attendance.
const VERIFY_CONCURRENCY = 5;

function chunk<T>(items: T[], size: number): T[][] {
  const out: T[][] = [];
  for (let i = 0; i < items.length; i += size)
    out.push(items.slice(i, i + size));
  return out;
}

// Runs `worker` over `items` with at most `limit` in flight, so a large backlog
// drains faster without opening dozens of sockets at once.
async function runWithConcurrency<T>(
  items: T[],
  limit: number,
  worker: (item: T) => Promise<void>,
) {
  let next = 0;
  const runners = Array.from(
    { length: Math.min(limit, items.length) },
    async () => {
      while (next < items.length) {
        const item = items[next++];
        await worker(item);
      }
    },
  );
  await Promise.all(runners);
}

// Upserts `rows` in a single request and marks them synced. If the batch is
// rejected it retries row by row so one bad record can't block the rest.
async function bulkUpsert(
  table: string,
  rows: Record<string, unknown>[],
  label: string,
) {
  const { error } = await supabase.from(table).upsert(rows);
  if (!error) {
    for (const row of rows) await markSynced(table, String(row.id));
    console.log(`[SyncQueue] Synced ${rows.length} ${label}(s)`);
    return;
  }

  console.log(`[SyncQueue] ${label} batch failed, retrying row by row:`, error);
  for (const row of rows) {
    const { error: rowError } = await supabase.from(table).upsert(row);
    if (rowError) {
      console.log(`[SyncQueue] Failed ${label}:`, row.id, rowError);
      continue;
    }
    await markSynced(table, String(row.id));
  }
}

async function syncSessions() {
  try {
    const unsynced = (await getUnsyncedSessions()) as any[];

    if (unsynced.length === 0) {
      console.log("[SyncQueue] No sessions to sync");
      return;
    }

    for (const batch of chunk(unsynced, UPSERT_CHUNK_SIZE)) {
      await bulkUpsert(
        "sessions",
        batch.map((session) => ({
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
        })),
        "session",
      );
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

    await runWithConcurrency(unsynced, VERIFY_CONCURRENCY, async (record) => {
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
          return;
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
            return;
          }

          await markSynced("attendance", record.id);
          console.log("[SyncQueue] Synced student attendance:", record.id);
          return;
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
          return;
        }

        await markSynced("attendance", record.id);
        console.log("[SyncQueue] Synced attendance:", record.id);
      } catch (err) {
        console.log("[SyncQueue] Failed attendance:", record.id, err);
      }
    });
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

    for (const batch of chunk(unsynced, UPSERT_CHUNK_SIZE)) {
      await bulkUpsert(
        "token_rotations",
        batch.map((rotation) => ({
          id: rotation.id,
          session_id: rotation.session_id,
          token: rotation.token,
          rotated_at: rotation.rotated_at,
        })),
        "token rotation",
      );
    }
  } catch (err) {
    console.log("[SyncQueue] Token rotation sync error:", err);
  }
}
