-- Make missing branch context fail closed: RLS predicates evaluate to NULL,
-- which PostgreSQL treats as not visible / not insertable.
-- Applied to each tenant school_db (not school_central_db).

ALTER POLICY branch_isolation_grades ON public.grades
  USING (branch_id = current_setting('app.current_branch', true)::uuid);

ALTER POLICY branch_isolation_lessons ON public.lessons
  USING (branch_id = current_setting('app.current_branch', true)::uuid);

ALTER POLICY branch_isolation_sections ON public.sections
  USING (branch_id = current_setting('app.current_branch', true)::uuid);

ALTER POLICY branch_isolation_students ON public.students
  USING (branch_id = current_setting('app.current_branch', true)::uuid);

ALTER POLICY branch_isolation_subjects ON public.subjects
  USING (branch_id = current_setting('app.current_branch', true)::uuid);

ALTER POLICY branch_isolation_teacher_assignments ON public.teacher_assignments
  USING (branch_id = current_setting('app.current_branch', true)::uuid);

ALTER POLICY branch_isolation_timetable ON public.timetable_slots
  USING (branch_id = current_setting('app.current_branch', true)::uuid);

ALTER POLICY branch_isolation_insert_grades ON public.grades
  WITH CHECK (branch_id = current_setting('app.current_branch', true)::uuid);

ALTER POLICY branch_isolation_insert_lessons ON public.lessons
  WITH CHECK (branch_id = current_setting('app.current_branch', true)::uuid);

ALTER POLICY branch_isolation_insert_sections ON public.sections
  WITH CHECK (branch_id = current_setting('app.current_branch', true)::uuid);

ALTER POLICY branch_isolation_insert_students ON public.students
  WITH CHECK (branch_id = current_setting('app.current_branch', true)::uuid);

ALTER POLICY branch_isolation_insert_subjects ON public.subjects
  WITH CHECK (branch_id = current_setting('app.current_branch', true)::uuid);

ALTER POLICY branch_isolation_insert_teacher_assignments ON public.teacher_assignments
  WITH CHECK (branch_id = current_setting('app.current_branch', true)::uuid);

ALTER POLICY branch_isolation_insert_timetable ON public.timetable_slots
  WITH CHECK (branch_id = current_setting('app.current_branch', true)::uuid);
