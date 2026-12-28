# ERD Summary — ONLINE_SCHOOL

> **ERD الكامل (203 جدولاً):** راجع `prisma/schema.prisma`.
> هذه الوثيقة **ملخص** للجداول الرئيسية والعلاقات.

## 1. قاعدة البيانات
- `school_central_db` (6 جداول) — للمطور.
- `school_db` (203 جدولاً) — لكل مدرسة.
- PostgreSQL 18.7 + TIMESTAMPTZ + RLS + Triggers.

## 2. الوحدة 1: الهوية والمصادقة (11 جدولاً)
- `users` (id, role, full_name, email, phone, national_id, auth_provider, password_hash, preferred_language, two_factor_enabled, totp_secret, backup_codes, status, is_suspended, suspension_id, onboarding_completed, limited_mode, last_login_at, created_at, updated_at, deleted_at).
- `roles`, `permissions`, `role_permissions`, `user_roles`.
- `sessions`, `oauth_links`, `password_resets`, `two_factor_backup_codes`.
- `account_suspensions`, `suspension_permissions`, `permission_denials`.
- `administrative_duties`, `user_duties`, `duty_permissions`.

## 3. الوحدة 2: الهيكل الأكاديمي (14 جدولاً)
- `groups`, `branches`, `academic_years`.
- `grades`, `sections`, `subjects`, `subject_grades`, `shared_subjects`.
- `students`, `teachers`, `guardians`, `guardian_students`.
- `teacher_assignments`.

## 4. الوحدة 3: الخطة الحكومية (2 جداول)
- `government_curriculum_plans`, `curriculum_compliance_checks`.

## 5. الوحدة 4: الجدول الأسبوعي (3 جداول)
- `timetable_slots`, `timetable_exceptions`, `exam_schedule_conflicts`.

## 6. الوحدة 5: الدروس (10 جداول)
- `lesson_titles`, `lessons`, `slides`, `slide_assets`.
- `lesson_objectives`, `teaching_methods`.
- `lesson_summaries`, `summary_submissions`.
- `lesson_views`, `lesson_review_requests`.

## 7. الوحدة 6: الواجبات (9 جداول)
- `homework`, `homework_questions`, `assignments`.
- `submissions`, `submission_files`, `submission_annotations`.
- `submission_quality_checks`, `ai_pre_grading`.

## 8. الوحدة 7: بنك الأسئلة (13 جدولاً)
- `question_bank`, `question_categories`, `question_category_links`.
- `question_change_requests`, `question_audit_log`, `question_usage`.
- `question_similarities`, `similarity_disputes`.
- `concept_tags`, `question_concept_links`.
- `question_reports`, `archive_reasons`, `question_bank_access_logs`, `question_bank_security_settings`.

## 9. الوحدة 8: الاختبارات (40+ جدولاً)
- `exams`, `exam_questions`, `exam_settings`, `exam_monitoring_settings`.
- `exam_instructions`, `exam_instruction_settings`.
- `exam_voice_warmup`, `exam_voice_warmup_attempts`.
- `exam_verification_events`, `exam_help_requests`, `exam_help_settings`.
- `exam_attempts`, `exam_answers`, `exam_events`.
- `exam_schedule`, `quiz_launches`, `exam_analytics`.
- `exam_results`, `exam_regrades`, `exam_monitoring_reports`.
- `exam_audio_recordings`, `exam_audio_events`, `exam_audio_access_logs`.
- `exam_results_access_logs`, `exam_view_logs`, `exam_preview_logs`, `exam_preview_settings`.
- `exam_access_permissions`, `exam_access_attempts`, `exam_retakes`, `exam_copies`.
- `exam_generation_settings`, `exam_notifications`, `exam_recurrence`.
- `exam_results_security_settings`, `exam_camera_policy`, `exam_camera_events`.
- `exam_proctoring_events`, `exam_proctoring_summary`, `exam_away_events`, `exam_away_policy`, `exam_verification_failures`.

## 10. الوحدة 9: اللايف (21 جدولاً)
- `live_sessions`, `live_participants`, `live_engagement_events`.
- `attention_checks`, `attention_check_responses`, `engagement_reports`.
- `camera_requests`, `live_recordings`, `live_textbook_refs`.
- `camera_recordings`, `lesson_camera_timeline`.
- `discussion_sessions`, `discussion_participants`.
- `oral_quizzes`, `oral_quiz_answers`.
- `hand_raise_events`, `oral_participation`, `oral_stars`, `applause_events`.
- `supervisor_live_visits`, `supervisor_live_settings`.

## 11. الوحدة 10: الحضور (8 جداول)
- `attendance_markers`, `attendance_records`, `attendance_settings`, `attendance_reports`.
- `attendance_policies`, `attendance_limits`, `absence_excuses`, `attendance_notifications`.

## 12. الوحدة 11: المشاركة (4 جداول)
- `participation_elements`, `participation_weights`, `participation_stats`, `participation_grades`.

## 13. الوحدة 12: الأسئلة (7 جداول)
- `lesson_questions`, `question_groups`, `auto_reply_templates`.
- `lesson_question_settings`, `question_slides`, `question_slide_recipients`.

## 14. الوحدة 13: المكتبة (8 جداول)
- `digital_textbooks`, `textbook_chapters`, `lesson_textbook_refs`.
- `textbook_lesson_titles`, `textbook_bookmarks`, `textbook_annotations`.
- `textbook_offline_downloads`, `content_licenses`.

## 15. الوحدة 14: التحقق والبصمات (10 جداول)
- `student_device_sessions`, `face_verification_events`, `device_enrollment_log`.
- `registered_devices`, `device_login_attempts`, `device_policies`.
- `device_replacements`, `device_increase_requests`.
- `student_baselines`, `adaptive_thresholds`.

## 16. الوحدة 15: الإشعارات (4 جداول + التعاميم)
- `notifications`, `announcements`, `announcement_categories`, `announcement_reads`, `announcement_targets`.
- `guardian_weekly_reports`, `guardian_notification_preferences`.

## 17. الوحدة 16: الاستيراد (3 جداول)
- `import_templates`, `import_jobs`, `custom_fields`.
- `import_template_fields`, `import_template_versions`.

## 18. الوحدة 17: التدقيق والتكوين (25 جدولاً)
- `audit_logs`, `system_settings`, `feature_flags`, `backup_jobs`.
- `school_networks`, `media_settings`, `media_profiles`, `media_profile_changes`.
- `spell_check_settings`, `duplicate_check_settings`, `review_schedule`.
- `setup_checks`, `setup_status`, `report_access_levels`, `report_access_logs`.
- `onboarding_tours`, `onboarding_steps`, `user_onboarding_progress`.
- `branding_settings`, `report_settings`, `notification_settings`, `email_templates`.
- `departments`, `announcement_categories`, `announcement_reads`.

## 19. الوحدة 18: التقييم والموجه (8 جداول)
- `supervisors`, `supervisor_permissions`, `supervisor_review_logs`.
- `evaluation_criteria`, `supervisor_evaluations`, `supervisor_evaluation_scores`.
- `supervisor_evaluation_appeals`, `supervisor_review_samples`.

## 20. الوحدة 19: الأمان والأجهزة (15 جدولاً)
- `security_events`, `security_policies`, `api_keys`, `login_attempts`.
- `rate_limit_configs`, `blocked_ips`.
- `exam_camera_policy`, `exam_camera_events`, `exam_proctoring_events`, `exam_proctoring_summary`.
- `exam_audio_events`, `exam_away_events`, `exam_away_policy`, `exam_verification_failures`.

## 21. الوحدة 20: الميزات (4 جداول)
- `onboarding_tours`, `onboarding_steps`, `user_onboarding_progress`, `branding_settings`, `report_settings`, `notification_settings`, `email_templates`.

## 22. القاعدة المركزية (6 جداول)
- `schools`, `school_admins`, `developers`, `developer_settings`, `school_quota_requests`, `audit_logs_central`.

## 23. العلاقات الرئيسية
- `users` ← `students` / `teachers` / `guardians` / `supervisors` (1:1).
- `users` ↔ `roles` (M:N via `user_roles`).
- `users` ↔ `administrative_duties` (M:N via `user_duties`).
- `roles` ↔ `permissions` (M:N via `role_permissions`).
- `groups` → `branches` → `grades` → `sections` → `students`.
- `lessons` → `slides` → `slide_assets`.
- `lessons` → `homework` → `submissions` → `submission_files`.
- `exams` → `exam_questions` → `exam_answers`.
- `exams` → `exam_attempts` → `exam_events`.
- `live_sessions` → `live_participants` / `live_engagement_events`.
- `attendance_records` ← `live_sessions` + `students`.
- `announcements` → `announcement_categories` / `announcement_reads` / `announcement_targets`.

## 24. القيود (Constraints)
- 604 CHECK Constraints.
- 6 Composite Foreign Keys.
- 426 Foreign Keys.
- 14 RLS Policies (7 جداول).
- 20 Triggers.
- 92 Indexes.
- 4 Junction Tables.

## 25. RLS (Row-Level Security)
- **7 جداول:** students, sections, grades, subjects, lessons, timetable_slots, teacher_assignments.
- **14 سياسة:** 7 ALL + 7 INSERT.
- **FORCE RLS:** مفعّل.
- **الشرط:** `branch_id = current_setting('app.current_branch')::uuid`.
- **RLS معطّل مؤقتاً:** exams, live_sessions, teachers (لأنها بدون `branch_id`).

## 26. Triggers (20)
- منع تعديل الدروس المحفوظة (`lessons`).
- منع تعديل السلايدات (`slides`).
- منع تعديل إجابات الاختبار (`exam_answers`).
- تحديث `usage_count` (`question_usage`).
- تحديث `updated_at` (`users`, `system_settings`, `feature_flags`, `media_settings`, `exams`, `lessons`, `homework`, `question_bank`, `submissions`, `live_sessions`, `attendance_records`).
- مزامنة `users.role` مع `user_roles` (`trg_sync_user_primary_role`).
- حماية حساب المطور (`trg_prevent_developer_delete`).

---

**نهاية ERD Summary.**
