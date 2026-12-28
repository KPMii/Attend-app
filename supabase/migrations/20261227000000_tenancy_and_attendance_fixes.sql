-- Multi-tenant hardening + attendance write-path fix.
--
-- Context: the app runs one shared Postgres with per-tenant rows keyed by
-- school_id and RLS helpers my_role() / my_school_id(). This migration closes
-- the policies that were world-writable, scopes the council attendance read,
-- gives admins a school-scoped read of attendance/sessions (admin reports
-- returned 0 rows before), removes the trigger that rejected every attendance
-- insert, and (re)creates the composite indexes backing the paged screens.
--
-- Every statement is idempotent so it can be re-run safely.

begin;

-- ---------------------------------------------------------------------------
-- 0. Data backfill: 4 legacy class sessions have school_id = null even though
--    their owner has a school. Without this they are invisible to admins and
--    to the school-scoped attendance policies below.
-- ---------------------------------------------------------------------------
update public.sessions s
set school_id = p.school_id
from public.profiles p
where s.school_id is null
  and s.faculty_id = p.id::text
  and p.school_id is not null;

-- ---------------------------------------------------------------------------
-- 1. sessions
-- ---------------------------------------------------------------------------
-- was: ALL / using true / with check true -> any authenticated user could
-- insert or overwrite any session in any school.
drop policy if exists "Allow insert/update on sessions" on public.sessions;

drop policy if exists "Admins can view sessions in own school" on public.sessions;
create policy "Admins can view sessions in own school" on public.sessions
  for select
  to authenticated
  using (my_role() = 'admin' and school_id = my_school_id());

-- Recreate the faculty policy so that:
--   * event sessions (section_id is null) stay visible to their owner,
--   * a session can't be attached to another school's section,
--   * school_id can't be pointed at another school.
drop policy if exists "Faculty can manage own sessions in own school" on public.sessions;
create policy "Faculty can manage own sessions in own school" on public.sessions
  for all
  to authenticated
  using (
    faculty_id = (auth.uid())::text
    and (school_id is null or school_id = my_school_id())
    and (
      section_id is null
      or exists (
        select 1
        from public.sections s
        where s.id = sessions.section_id
          and s.school_id = my_school_id()
      )
    )
  )
  with check (
    faculty_id = (auth.uid())::text
    and (school_id is null or school_id = my_school_id())
    and (
      section_id is null
      or exists (
        select 1
        from public.sections s
        where s.id = sessions.section_id
          and s.school_id = my_school_id()
      )
    )
  );

-- ---------------------------------------------------------------------------
-- 2. attendance
-- ---------------------------------------------------------------------------
-- was: INSERT / with check true -> any authenticated user could fabricate
-- attendance for any session.
drop policy if exists "Allow insert on attendance" on public.attendance;

-- was: INSERT / with check (auth.uid()::text = student_id) -> a student could
-- self-mark attendance for any session id they knew.
drop policy if exists "Students can insert own attendance" on public.attendance;

-- was: relied on a non-existent JWT "token" claim, so it never matched, and the
-- unconditional policy above already allowed the same insert.
drop policy if exists "Students can insert own attendance with valid token" on public.attendance;

-- was: SELECT / using (my_role() = 'student_council_officer') -> council
-- officers could read attendance from every school.
drop policy if exists "Student council can view all attendance" on public.attendance;

drop policy if exists "Admins can view attendance in own school" on public.attendance;
create policy "Admins can view attendance in own school" on public.attendance
  for select
  to authenticated
  using (
    my_role() = 'admin'
    and exists (
      select 1
      from public.sessions s
      where s.id = attendance.session_id
        and s.school_id = my_school_id()
    )
  );

drop policy if exists "Student council can view attendance in own school" on public.attendance;
create policy "Student council can view attendance in own school" on public.attendance
  for select
  to authenticated
  using (
    my_role() = 'student_council_officer'
    and exists (
      select 1
      from public.sessions s
      where s.id = attendance.session_id
        and s.school_id = my_school_id()
    )
  );

-- Keeps the legacy offline queue (src/lib/syncQueue.ts, records saved before
-- server-side verification) able to upsert into the faculty's own sessions.
drop policy if exists "Faculty can record attendance for own sessions" on public.attendance;
create policy "Faculty can record attendance for own sessions" on public.attendance
  for insert
  to authenticated
  with check (
    exists (
      select 1
      from public.sessions s
      where s.id = attendance.session_id
        and s.faculty_id = (auth.uid())::text
    )
  );

-- Replaces the two student INSERT policies above: a student may only record
-- their own attendance when token_used is the live token of that session.
-- The signed-QR flows (verify-student / verify-session) write with the
-- service role and are unaffected by RLS.
drop policy if exists "Students can record own attendance with valid session token" on public.attendance;
create policy "Students can record own attendance with valid session token" on public.attendance
  for insert
  to authenticated
  with check (
    (auth.uid())::text = student_id
    and is_token_valid(session_id, token_used)
  );

-- ---------------------------------------------------------------------------
-- 3. token_rotations
-- ---------------------------------------------------------------------------
-- was: SELECT / INSERT / with check true -> every rotation (i.e. every live
-- session token) was readable by any authenticated user.
drop policy if exists "Allow authenticated select on token_rotations" on public.token_rotations;
drop policy if exists "Allow authenticated insert on token_rotations" on public.token_rotations;


-- ---------------------------------------------------------------------------
-- 4. faculty_assignments
-- ---------------------------------------------------------------------------
-- was: admins could manage assignments in any school (no school predicate).
-- section_id is NOT NULL, so scoping through sections.school_id is safe.
drop policy if exists "Admins can manage faculty assignments" on public.faculty_assignments;
create policy "Admins can manage faculty assignments" on public.faculty_assignments
  for all
  to authenticated
  using (
    my_role() = 'admin'
    and exists (
      select 1
      from public.sections s
      where s.id = faculty_assignments.section_id
        and s.school_id = my_school_id()
    )
  )
  with check (
    my_role() = 'admin'
    and exists (
      select 1
      from public.sections s
      where s.id = faculty_assignments.section_id
        and s.school_id = my_school_id()
    )
  );

-- ---------------------------------------------------------------------------
-- 5. get_section_roster
-- ---------------------------------------------------------------------------
-- SECURITY DEFINER with no org check -> any caller could enumerate the roster
-- (names + student numbers) of any section in any school.
create or replace function public.get_section_roster(p_section_id uuid)
returns table (student_id uuid, full_name text, student_number text)
language sql
security definer
set search_path to 'public'
as $function$
  select
    p.id as student_id,
    p.full_name,
    p.student_number
  from public.section_enrollments se
  join public.profiles p on p.id = se.student_id
  join public.sections s on s.id = se.section_id
  where se.section_id = p_section_id
    and s.school_id = public.my_school_id()
  order by p.full_name;
$function$;

-- ---------------------------------------------------------------------------
-- 6. Attendance trigger
-- ---------------------------------------------------------------------------
-- check_attendance_token compared NEW.token_used to sessions.token, but the
-- app writes the QR issue timestamp (verify-student sets token_used =
-- student.issuedAt), so every server-verified insert raised
-- "Token is no longer valid - QR may have rotated or been reused".
-- verify-student / verify-session already enforce signature, expiry,
-- revocation, ownership, enrollment and de-duplication server-side, so the
-- trigger is both redundant and blocking. (attendance currently has 0 rows.)
drop trigger if exists check_attendance_token on public.attendance;
drop function if exists public.validate_attendance_token();

-- ---------------------------------------------------------------------------
-- 7. Indexes backing the paged / filtered screens
--    (already present on the live project - kept for fresh environments)
-- ---------------------------------------------------------------------------
create index if not exists sessions_school_created_idx on public.sessions (school_id, created_at desc);
create index if not exists sessions_faculty_created_idx on public.sessions (faculty_id, created_at desc);
create index if not exists sessions_type_created_idx on public.sessions (session_type, created_at desc);
create index if not exists sessions_section_idx on public.sessions (section_id);
create index if not exists attendance_student_scanned_idx on public.attendance (student_id, scanned_at desc);
create index if not exists audit_logs_school_created_idx on public.audit_logs (school_id, created_at desc);
create index if not exists profiles_school_role_idx on public.profiles (school_id, role);
create index if not exists section_enrollments_student_idx on public.section_enrollments (student_id);

-- Extra indexes for the retention deletes in 20261227000100_retention_jobs.sql.
create index if not exists attendance_scanned_at_idx on public.attendance (scanned_at);
create index if not exists token_rotations_rotated_at_idx on public.token_rotations (rotated_at);

commit;

