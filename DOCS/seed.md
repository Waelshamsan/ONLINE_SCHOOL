# Seed Data — ONLINE_SCHOOL

البيانات الأولية التي تُزرع في قاعدة البيانات عند أول تشغيل.

> **ملاحظة:** هذه الوثيقة **للتوثيق** (مرجع). البيانات **نُفّذت بالفعل** في قاعدة البيانات.
> عند إعادة إنشاء قاعدة البيانات، يمكن استخدام هذه الأكواد (أو `prisma/seed.ts` لاحقاً).

---

## 1. القاعدة المركزية (`school_central_db`)

### 1.1 إعدادات المطور

~~~~sql
INSERT INTO developer_settings (key, value_json, description) VALUES
('max_branches_per_school', '5', 'الحد الأقصى للفروع لكل مدرسة'),
('max_students_per_section', '30', 'الحد الأقصى للطلاب في الشعبة'),
('default_curriculum_visibility', '"teachers_only"', 'رؤية المنهج الافتراضية'),
('allow_school_self_provision', 'false', 'هل يمكن للمدرسة إنشاء نفسها؟')
ON CONFLICT (key) DO NOTHING;

### 1.2 حساب المطور

INSERT INTO developers (full_name, email, password_hash, status, two_factor_enabled)
VALUES (
    'مطور النظام',
    'dev@school.com',
    '$2b$10$TempHashedPasswordPlaceholder',
    'active',
    false
)
ON CONFLICT (email) DO NOTHING;

## 2. قاعدة المدرسة (school_db)

### 2.1 الأدوار (11)

INSERT INTO roles (id, code, name_ar, name_en, is_system) VALUES
(gen_random_uuid(), 'developer', 'مطور', 'Developer', true),
(gen_random_uuid(), 'admin', 'مدير عام', 'General Admin', true),
(gen_random_uuid(), 'branch_admin', 'مدير فرع', 'Branch Admin', true),
(gen_random_uuid(), 'vice_principal', 'وكيل أكاديمي', 'Vice Principal', true),
(gen_random_uuid(), 'secretary', 'سكرتير', 'Secretary', true),
(gen_random_uuid(), 'IT_supervisor', 'مشرف تقني', 'IT Supervisor', true),
(gen_random_uuid(), 'teacher', 'معلم', 'Teacher', true),
(gen_random_uuid(), 'student', 'طالب', 'Student', true),
(gen_random_uuid(), 'guardian', 'ولي أمر', 'Guardian', true),
(gen_random_uuid(), 'supervisor', 'موجه', 'Supervisor', true),
(gen_random_uuid(), 'integrity_officer', 'مسؤول النزاهة', 'Integrity Officer', true)
ON CONFLICT (code) DO NOTHING;

### 2.2 الصلاحيات (26)

INSERT INTO permissions (id, code, module, description) VALUES
(gen_random_uuid(), 'users.view', 'users', 'عرض المستخدمين'),
(gen_random_uuid(), 'users.create', 'users', 'إنشاء مستخدمين'),
(gen_random_uuid(), 'users.edit', 'users', 'تعديل المستخدمين'),
(gen_random_uuid(), 'users.delete', 'users', 'حذف المستخدمين'),
(gen_random_uuid(), 'users.suspend', 'users', 'تعليق الحسابات'),
(gen_random_uuid(), 'academic.manage', 'academic', 'إدارة الهيكل الأكاديمي'),
(gen_random_uuid(), 'timetable.manage', 'timetable', 'إدارة الجدول الأسبوعي'),
(gen_random_uuid(), 'exams.create', 'exams', 'إنشاء الاختبارات'),
(gen_random_uuid(), 'exams.grade', 'exams', 'تصحيح الاختبارات'),
(gen_random_uuid(), 'exams.approve', 'exams', 'اعتماد نتائج الاختبارات'),
(gen_random_uuid(), 'questions.view', 'questions', 'عرض بنك الأسئلة'),
(gen_random_uuid(), 'questions.review', 'questions', 'مراجعة الأسئلة'),
(gen_random_uuid(), 'questions.archive', 'questions', 'أرشفة الأسئلة'),
(gen_random_uuid(), 'monitoring.view', 'monitoring', 'عرض تقارير المراقبة'),
(gen_random_uuid(), 'monitoring.details', 'monitoring', 'عرض تفاصيل المراقبة الكاملة'),
(gen_random_uuid(), 'reports.view', 'reports', 'عرض التقارير العامة'),
(gen_random_uuid(), 'settings.manage', 'settings', 'إدارة إعدادات المدرسة'),
(gen_random_uuid(), 'system.manage', 'system', 'إدارة تكوين النظام والتحديثات'),
(gen_random_uuid(), 'backup.manage', 'backup', 'إدارة النسخ الاحتياطي'),
(gen_random_uuid(), 'purchasing.view', 'purchasing', 'عرض طلبات الشراء'),
(gen_random_uuid(), 'purchasing.create', 'purchasing', 'إنشاء طلب شراء'),
(gen_random_uuid(), 'purchasing.approve', 'purchasing', 'اعتماد طلب شراء'),
(gen_random_uuid(), 'archive.view', 'archive', 'عرض الأرشيف'),
(gen_random_uuid(), 'archive.manage', 'archive', 'إدارة الأرشيف'),
(gen_random_uuid(), 'hr.view', 'hr', 'عرض بيانات الموارد البشرية'),
(gen_random_uuid(), 'hr.manage', 'hr', 'إدارة الموارد البشرية')
ON CONFLICT (code) DO NOTHING;

### 2.3 ربط الأدوار بالصلاحيات

-- المطور (كل الصلاحيات)
INSERT INTO role_permissions (role_id, permission_id)
SELECT r.id, p.id FROM roles r, permissions p WHERE r.code = 'developer'
ON CONFLICT DO NOTHING;

-- مدير عام (كل الصلاحيات ما عدا system.manage)
INSERT INTO role_permissions (role_id, permission_id)
SELECT r.id, p.id FROM roles r, permissions p
WHERE r.code = 'admin' AND p.code != 'system.manage'
ON CONFLICT DO NOTHING;

-- مدير فرع
INSERT INTO role_permissions (role_id, permission_id)
SELECT r.id, p.id FROM roles r, permissions p
WHERE r.code = 'branch_admin' AND p.code IN (
    'users.view','users.create','users.edit','users.suspend',
    'academic.manage','timetable.manage','reports.view','settings.manage',
    'exams.approve','monitoring.view'
)
ON CONFLICT DO NOTHING;

-- معلم
INSERT INTO role_permissions (role_id, permission_id)
SELECT r.id, p.id FROM roles r, permissions p
WHERE r.code = 'teacher' AND p.code IN (
    'exams.create','exams.grade','questions.view','questions.review','reports.view'
)
ON CONFLICT DO NOTHING;

-- موجه
INSERT INTO role_permissions (role_id, permission_id)
SELECT r.id, p.id FROM roles r, permissions p
WHERE r.code = 'supervisor' AND p.code IN (
    'questions.view','questions.review','monitoring.view','reports.view'
)
ON CONFLICT DO NOTHING;

-- مسؤول النزاهة
INSERT INTO role_permissions (role_id, permission_id)
SELECT r.id, p.id FROM roles r, permissions p
WHERE r.code = 'integrity_officer' AND p.code IN (
    'monitoring.view','monitoring.details','reports.view'
)
ON CONFLICT DO NOTHING;

### 2.4 تصنيفات الأسئلة (7)

INSERT INTO question_categories (id, code, name_ar, name_en, is_system) VALUES
(gen_random_uuid(), 'general', 'عام', 'General', true),
(gen_random_uuid(), 'quiz', 'كويز', 'Quiz', true),
(gen_random_uuid(), 'monthly', 'اختبار شهري', 'Monthly Exam', true),
(gen_random_uuid(), 'midterm', 'اختبار نصفي', 'Midterm Exam', true),
(gen_random_uuid(), 'final', 'اختبار نهائي', 'Final Exam', true),
(gen_random_uuid(), 'diagnostic', 'تشخيصي', 'Diagnostic', true),
(gen_random_uuid(), 'practice', 'تدريبي', 'Practice', true)
ON CONFLICT (code) DO NOTHING;

### 2.5 أسباب الأرشفة (6)

INSERT INTO archive_reasons (id, code, label_ar, label_en, is_active) VALUES
(gen_random_uuid(), 'outside_curriculum', 'خارج المنهج', 'Outside Curriculum', true),
(gen_random_uuid(), 'inappropriate_level', 'غير مناسب لمستوى الصف', 'Inappropriate Level', true),
(gen_random_uuid(), 'needs_revision', 'يحتاج مراجعة', 'Needs Revision', true),
(gen_random_uuid(), 'duplicate', 'مكرر', 'Duplicate', true),
(gen_random_uuid(), 'inappropriate_content', 'محتوى غير لائق', 'Inappropriate Content', true),
(gen_random_uuid(), 'curriculum_removed', 'منهج محذوف', 'Curriculum Removed', true)
ON CONFLICT (code) DO NOTHING;

### 2.6 قوالب الرد الآلي (4)

INSERT INTO auto_reply_templates (id, key, text_ar, text_en, is_active) VALUES
(gen_random_uuid(), 'received', 'تم استلام سؤالك وسيتم الرد عليه قريباً.', 'Your question has been received.', true),
(gen_random_uuid(), 'scheduled', 'سيتم الإجابة على سؤالك في الدرس القادم.', 'Your question will be answered in the next lesson.', true),
(gen_random_uuid(), 'answered', 'تمت الإجابة على سؤالك.', 'Your question has been answered.', true),
(gen_random_uuid(), 'merged', 'تم دمج سؤالك مع سؤال آخر مشابه.', 'Your question has been merged with a similar question.', true)
ON CONFLICT (key) DO NOTHING;

### 2.7 عناصر المشاركة (9)

INSERT INTO participation_elements (id, code, name_ar, name_en, icon, default_weight, is_core, is_active) VALUES
(gen_random_uuid(), 'hand_raise', 'رفع اليد', 'Hand Raise', '✋', 1, true, true),
(gen_random_uuid(), 'question', 'عندي سؤال', 'Question', '❓', 1, true, true),
(gen_random_uuid(), 'star', 'نجمة', 'Star', '⭐', 2, true, true),
(gen_random_uuid(), 'applause', 'تصفيق', 'Applause', '👏', 1.5, true, true),
(gen_random_uuid(), 'quiz', 'كويز', 'Quiz', '🧪', 1, true, true),
(gen_random_uuid(), 'oral', 'سؤال شفهي', 'Oral Question', '🗣', 1.5, true, true),
(gen_random_uuid(), 'discussion', 'حوار', 'Discussion', '💬', 1.5, true, true),
(gen_random_uuid(), 'attention_check', 'سؤال تحقق', 'Attention Check', '🎯', 0.5, true, true),
(gen_random_uuid(), 'edit', 'تعديل', 'Edit', '✏️', 0.5, true, true)
ON CONFLICT (code) DO NOTHING;

### 2.8 إعدادات النظام (7)

INSERT INTO system_settings (id, key, value_json, category, is_secret) VALUES
(gen_random_uuid(), 'school_name', '"مدرستي"', 'general', false),
(gen_random_uuid(), 'default_language', '"ar"', 'general', false),
(gen_random_uuid(), 'max_devices_per_student', '3', 'security', false),
(gen_random_uuid(), 'verification_interval_sec', '5', 'verification', false),
(gen_random_uuid(), 'analysis_interval_sec', '1', 'verification', false),
(gen_random_uuid(), 'session_timeout_minutes', '60', 'security', false),
(gen_random_uuid(), 'password_min_length', '8', 'security', false)
ON CONFLICT (key) DO NOTHING;

### 2.9 Feature Flags (5)

INSERT INTO feature_flags (id, key, description, enabled, rollout_scope) VALUES
(gen_random_uuid(), 'integrity_officer_role_enabled', 'تفعيل دور مسؤول النزاهة', true, 'all'),
(gen_random_uuid(), 'curriculum_content_enabled', 'تفعيل النسخة الإلكترونية للمنهج', true, 'all'),
(gen_random_uuid(), 'teacher_camera_enabled', 'تفعيل كاميرا المعلم', true, 'all'),
(gen_random_uuid(), 'ai_pre_grading_enabled', 'تفعيل التصحيح الآلي المبدئي', true, 'all'),
(gen_random_uuid(), 'limited_mode_enabled', 'تفعيل الوضع المحدود للطلاب', true, 'all')
ON CONFLICT (key) DO NOTHING;

### 2.10 تصنيفات التعاميم (5)

INSERT INTO announcement_categories (id, code, name_ar, name_en, color_hex, icon, is_system, is_active) VALUES
(gen_random_uuid(), 'announcement', 'إعلان', 'Announcement', '#1E4E8C', '📢', true, true),
(gen_random_uuid(), 'notice', 'تنويه', 'Notice', '#F5A623', 'ℹ️', true, true),
(gen_random_uuid(), 'warning', 'تحذير', 'Warning', '#D0021B', '⚠️', true, true),
(gen_random_uuid(), 'urgent', 'عاجل', 'Urgent', '#FF0000', '🚨', true, true),
(gen_random_uuid(), 'info', 'معلومة', 'Information', '#2E7D32', '💬', true, true)
ON CONFLICT (code) DO NOTHING;

## 3. قوالب Excel (4 قوالب + 35 حقلاً + 4 إصدارات)

القوالب: students (11 حقل)، teachers (10)، staff (7)، guardians (7).

الإصدارات: 4 إصدارات (v1 لكل قالب).

الحقول: في import_template_fields + import_template_versions.

## 4. ملخص العدد

الجدول	العدد
roles	11
permissions	26
role_permissions	73
question_categories	7
archive_reasons	6
auto_reply_templates	4
participation_elements	9
system_settings	7
feature_flags	5
announcement_categories	5
import_templates	4
import_template_fields	35
import_template_versions	4
developers	1
developer_settings	4

نهاية Seed Data.
