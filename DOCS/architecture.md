================================================================================
ONLINE SCHOOL MANAGEMENT SYSTEM
System Architecture & Technology Specification v1.0
================================================================================
التاريخ: 2026-12-27
الإصدار: 1.0
المؤلف: Architecture Team (DeepSeek + You)
الحالة: Draft for Approval
================================================================================

0. كيف تُستخدم هذه الوثيقة
---------------------------
هذه الوثيقة هي "المصدر الوحيد للحقيقة" (Single Source of Truth) للمعمارية.
- أي كود جديد يجب أن يطابقها.
- أي انحراف عنها يحتاج موافقة (ADR).
- ChatGPT (المنفذ) يقرأها قبل كل Issue.
- أنت (القائد) تراجعها دورياً.
- DeepSeek (العقل المعماري) يحدّثها.

================================================================================
1. نظرة عامة (Overview)
================================================================================
نظام تعليمي متكامل (Online-First) لإدارة مجموعة مدارس (Multi-Tenant).
- 6 واجهات + لوحة المطور.
- 20 وحدة وظيفية.
- 210 جدولاً (203 في قاعدة المدرسة + 7 في القاعدة المركزية).
- 20,000 مستخدم مسجل لكل مجموعة (2,000–3,000 متزامن كحد أقصى).
- عربي/إنجليزي (RTL/LTR).
- خصوصية أولاً (On-Device Processing).
- أمان متعدد الطبقات.
- قابلية التوسع (من سيرفر واحد إلى Cluster).

================================================================================
2. المبادئ المعمارية (Architectural Principles)
================================================================================
2.1 Online-First, Hybrid-Ready
- التعليم الإلكتروني هو الوضع الأساسي.
- قابل للتحول إلى Hybrid/Offline لاحقاً (Feature Flags).

2.2 Multi-Tenant (Database-per-Tenant)
- قاعدة مركزية (school_central_db) — للمطور.
- قاعدة لكل مدرسة (school_<code>_db) — 203 جدولاً.
- عزل تام بين المدارس.

2.3 Privacy-First
- تحليل المراقبة محلياً (On-Device) — لا صور/فيديو/صوت تُرسل.
- Feature Vectors مشفرة محلياً.
- لا تسجيل دائم.

2.4 Configurable
- سياسات قابلة للضبط (مدرسة/فرع/مادة/اختبار).
- Feature Flags (المطور).
- قوالب قابلة للتخصيص.

2.5 Modular Monolith أولاً
- Backend واحد مقسم إلى Modules مستقلة.
- لا Microservices من البداية.
- قابل للفصل لاحقاً (إذا لزم).

2.6 Security by Default
- RLS + RBAC + ABAC.
- TLS 1.3.
- تشفير at-rest.
- Audit كامل.

2.7 Localization First
- عربي/إنجليزي من البداية.
- RTL/LTR على مستوى التصميم.

================================================================================
3. Technology Stack (المعتمد)
================================================================================
| المكون | التقنية | الإصدار | ملاحظة |
|---|---|---|---|
| Backend | NestJS + TypeScript | Latest LTS | Modular Monolith |
| Runtime | Node.js | 24 LTS | |
| Database | PostgreSQL | 18.7 | TIMESTAMPTZ, RLS, Triggers |
| ORM | Prisma | 7 | @prisma/adapter-pg + SQL Migrations |
| Web Frontend | React + TypeScript + Vite | Latest | Next.js (اختياري) |
| Mobile | Flutter + Dart | Latest | Android/iOS |
| Real-time | LiveKit + WebRTC | Latest | SFU |
| Cache | Redis | Latest | Cache + Queues |
| Background Jobs | BullMQ | Latest | مع Redis |
| File Storage | S3-compatible (S3 / Ceph RGW / SeaweedFS) | — | MinIO مؤرشف |
| API | REST + WebSocket | — | لا GraphQL الآن |
| Authentication | JWT + Refresh + 2FA | — | Google/Apple OAuth |
| Authorization | RBAC + ABAC + RLS | — | |
| Monitoring | Prometheus + Grafana | Latest | |
| Security Monitoring | Wazuh | Latest | |
| Tracing | OpenTelemetry | Latest | |
| Error Tracking | Sentry | Latest | |
| Containerization | Docker | Latest | Kubernetes لاحقاً |
| Reverse Proxy | Nginx | Latest | |
| Database Pooling | PgBouncer | Latest | |
| Backup | pgBackRest + WAL Archiving | Latest | |
| CI/CD | GitHub Actions | — | |
| Password Hashing | Argon2id | — | |
| 2FA | TOTP | — | |

================================================================================
4. Architecture Overview (المعمارية)
================================================================================
Client Layer:
- React Web (Admin, Teacher, Supervisor, Top Admin, Guardian, Student, Developer)
- Flutter Mobile (Student, Guardian, Teacher)

API Layer:
- Nginx (Reverse Proxy + TLS 1.3 + Rate Limiting)
- NestJS (REST API + WebSocket)
- JWT + 2FA

Data Layer:
- PostgreSQL 18.7 (Central DB + School DBs)
- Redis (Cache + Queues + Presence)
- S3-compatible (Files + Media + Backups)
- PgBouncer (Connection Pooling)

Real-time Layer:
- LiveKit (SFU) + WebRTC
- WebSocket Gateway (NestJS)

Worker Layer:
- BullMQ (Background Jobs)
- Workers (Notifications, Reports, AI, File Processing)

Ops Layer:
- Docker + Docker Compose
- Prometheus + Grafana + Wazuh + OpenTelemetry + Sentry
- pgBackRest + WAL Archiving
- GitHub Actions (CI/CD)

================================================================================
5. Backend Modules (تقسيم NestJS)
================================================================================
5.1 Core Modules:
- AuthModule (تسجيل الدخول، JWT، 2FA، OAuth)
- UsersModule (CRUD المستخدمين)
- RolesModule (RBAC)
- PermissionsModule (الصلاحيات)
- TenantsModule (إدارة المدارس)
- DatabaseModule (Prisma + RLS + PgBouncer)
- AuditModule (سجل التدقيق)
- HealthModule (Health Checks)

5.2 Academic Modules:
- BranchesModule (الفروع)
- GradesModule (الصفوف)
- SectionsModule (الشعب)
- SubjectsModule (المواد)
- StudentsModule (الطلاب)
- TeachersModule (المعلمون)
- GuardiansModule (أولياء الأمور)
- TimetableModule (الجدول الأسبوعي)
- CurriculumModule (الخطة الحكومية)
- AssignmentsModule (الإسناد)

5.3 Learning Modules:
- LessonsModule (الدروس)
- SlidesModule (السلايدات)
- HomeworkModule (الواجبات)
- SubmissionsModule (التسليمات)
- QuestionBankModule (بنك الأسئلة)
- ExamsModule (الاختبارات)
- ExamAttemptsModule (المحاولات)
- ResultsModule (النتائج)
- RegradesModule (إعادة التصحيح)

5.4 Live Modules:
- LiveSessionsModule (جلسات اللايف)
- LiveKitIntegrationModule (التكامل مع LiveKit)
- InteractionsModule (رفع اليد، الأسئلة، الكويز)
- AttendanceModule (الحضور)
- ParticipationModule (المشاركة)

5.5 Proctoring Modules:
- ProctoringModule (المراقبة)
- VerificationModule (التحقق)
- DevicesModule (الأجهزة)
- IdentityDocumentsModule (وثائق الهوية)

5.6 Communication Modules:
- NotificationsModule (الإشعارات)
- AnnouncementsModule (التعاميم)
- EmailModule (البريد)
- WhatsAppModule (واتساب)
- SMSModule (SMS)

5.7 Supervision Modules:
- SupervisorsModule (الموجهون)
- EvaluationsModule (التقييمات)
- ReviewSamplesModule (العينات)

5.8 Admin Modules:
- ReportsModule (التقارير)
- AnalyticsModule (التحليلات)
- SettingsModule (الإعدادات)
- DepartmentsModule (الأقسام)
- DelegationsModule (التفويض)

5.9 Developer Modules:
- SchoolsManagementModule (إدارة المدارس)
- ReleasesModule (الإصدارات)
- FeatureFlagsModule (الميزات)
- MonitoringModule (المراقبة)
- BackupsModule (النسخ الاحتياطي)
- ProvisioningModule (إنشاء قواعد المدارس)
- QuotasModule (الحدود)

5.10 File Modules:
- FilesModule (رفع/تنزيل الملفات)
- DigitalLibraryModule (المكتبة الرقمية)
- ExcelImportModule (استيراد Excel)
- TemplatesModule (القوالب)

================================================================================
6. Multi-Tenant Strategy (استراتيجية تعدد المدارس)
================================================================================
6.1 Database-per-Tenant:
- school_central_db: schools, school_admins, developers, developer_settings,
  school_quota_requests, audit_logs_central, developer_sessions (7 جداول).
- school_<code>_db: 203 جدولاً (لكل مدرسة).

6.2 Tenant Resolution:
- Production: subdomain من TENANT_BASE_DOMAIN يطابق schools.code.
- Development فقط: X-Tenant-Code header.
- Middleware يتحقق مركزياً من code وحالة المدرسة (active/pending)، ويضع
  request.tenant = { school_id, db_name } فقط؛ لا يمرر Connection String أو كلمة مرور.
- ConnectionManager يبني اتصال قاعدة المدرسة من بيانات مركزية موثوقة ويفك
  db_password_encrypted باستخدام AES-256-GCM.
- بعد تسجيل الدخول، school_id يثبت داخل Access/Refresh JWT؛ لا يُقبل من العميل بعد المصادقة.

6.3 Provisioning Service:
- إنشاء قاعدة المدرسة عند عدم وجودها فقط (CREATE DATABASE).
- تطبيق Prisma schema ثم RBAC seed (عمليات upsert).
- إنشاء/تحديث Top Admin في users + user_roles، وتسجيل school_admins مركزياً.
- العملية idempotent وقابلة لإعادة التشغيل.
- عند الفشل: status=failed + audit_logs_central.
- Rollback يحذف قاعدة البيانات فقط إذا أنشأتها المحاولة الحالية؛ لا يحذف قاعدة موجودة مسبقاً.
- Mid-failure test يتحقق من rollback وعدم حذف قاعدة سابقة.

6.4 Connection Management:
- PgBouncer (Connection Pooling).
- اتصال مستقل لكل قاعدة مدرسة.
- لا اتصال ثابت واحد لكل المدارس.
- إعادة الاتصال التلقائي.

6.5 Migrations:
- لكل مدرسة إصدار Schema خاص.
- Migrations تُطبق على جميع المدارس.
- سجل إصدارات (school_schema_versions).

================================================================================
7. Security & Isolation (الأمان والعزل)
================================================================================
7.1 Authentication:
- School Auth: JWT Access (15m) + Refresh JWT (7d) يحتوي sub, school_id, jti, exp.
- sessions.refresh_token_hash يخزن SHA-256 للـ Refresh JWT؛ rotation يبطل القديم قبل إصدار بديل.
- Developer Auth مستقل عبر school_central_db: developers + developer_sessions.
- Developer Refresh JWT يحتوي sub, jti, exp؛ تخزن الجلسات hash مع rotation/revocation.
- OAuth 2.0 (Google/Apple) مربوط بقاعدة المدرسة التي حددها subdomain.
- 2FA (TOTP) — إلزامي للمطور والإداريين.
- Argon2id لكلمات المرور.

7.2 Authorization:
- RBAC (Role-Based Access Control).
- ABAC (Attribute-Based) للسياقات المعقدة.
- Permissions دقيقة (26+).
- Administrative Duties (مهام إدارية منفصلة).
- Delegations (تفويض مؤقت).

7.3 Row-Level Security (RLS):
- 14 سياسة على 7 جداول (students, sections, grades, subjects, lessons,
  timetable_slots, teacher_assignments).
- FORCE ROW LEVEL SECURITY (مفعّل).
- app.current_branch يُضبط في Transaction (SET LOCAL).
- Top Admin: BYPASSRLS (مسار منفصل + Audit).

7.4 Data Isolation:
- Database-per-Tenant (عزل تام).
- RLS (عزل الفروع).
- Middleware (Tenant Context).
- Audit (كل عملية).

7.5 Data Security:
- TLS 1.3 (In Transit).
- LUKS (Disk Encryption).
- MinIO/S3 SSE (At Rest).
- GPG (Backups).
- AES-256 (Sensitive Fields).
- Object Lock (Files).
- Hash Chain (Lessons).

7.6 Exam Security:
- Attempt Token (JWT قصير).
- Server-side Timer.
- Auto-save (كل 30 ثانية).
- Submission Hash.
- Anti-Screenshot (حسب المنصة).
- Device Fingerprint.
- IP Change Detection.

7.7 Proctoring Privacy:
- On-Device Processing.
- Feature Vectors مشفرة محلياً.
- لا صور/فيديو/صوت تُرسل.
- موافقة مستنيرة.
- حذف نهاية العام.

7.8 Audit:
- audit_logs (append-only).
- كل عملية حساسة.
- IP + User Agent + Timestamp.
- 90 يوم احتفاظ (قابل للضبط).

================================================================================
8. Scalability & Performance (التوسع والأداء)
================================================================================
8.1 Capacity:
- 20,000 مستخدم مسجل لكل مجموعة.
- 2,000–3,000 متزامن (Peak).
- 200–500 طالب لكل لايف.
- 50–100 اختبار متزامن.

8.2 Horizontal Scaling:
- Backend: عدة نسخ (Docker + Nginx).
- Database: Read Replicas (لاحقاً).
- LiveKit: Cluster (لاحقاً).
- Redis: Cluster (لاحقاً).

8.3 Caching:
- Redis (Sessions, Permissions, Config).
- Materialized Views (Reports).
- CDN (Static Assets — لاحقاً).

8.4 Background Jobs:
- BullMQ (Notifications, Reports, AI, File Processing).
- Workers منفصلة.

8.5 Performance Targets:
- API Response: < 200ms (P95).
- Live Audio Latency: < 150ms.
- Video Latency: < 300ms.
- Page Load: < 2s.

================================================================================
9. Real-time (الوقت الحقيقي)
================================================================================
9.1 LiveKit (SFU):
- Audio/Video.
- Screen Share.
- Participants Management.
- Permissions (Mic/Camera).
- Recording (حسب السياسة).
- Self-hosted (أو LiveKit Cloud).

9.2 WebSocket Gateway (NestJS):
- Events (رفع يد، أسئلة، كويز).
- Presence.
- Notifications.
- Sync.

9.3 Separation:
- LiveKit: Media (Audio/Video).
- Backend: Business Logic (Attendance, Grades, Records).
- لا يعتمد LiveKit كمصدر حقيقة.

================================================================================
10. Deployment & Operations (النشر والتشغيل)
================================================================================
10.1 Environments:
- Development (Local).
- Staging (Test).
- Production (Live).

10.2 Docker:
- Docker Compose (Dev).
- Docker Swarm / Kubernetes (Prod — لاحقاً).

10.3 CI/CD (GitHub Actions):
- Lint → Test → Build → Deploy.
- PR Checks.
- Automated Migrations.

10.4 Monitoring:
- Prometheus (Metrics).
- Grafana (Dashboards).
- Wazuh (Security).
- OpenTelemetry (Tracing).
- Sentry (Errors).

10.5 Backup:
- pgBackRest (PostgreSQL).
- WAL Archiving.
- Daily Backups.
- Weekly Restore Test.
- Off-site Backup.

10.6 Security:
- Nginx (TLS 1.3, Rate Limiting).
- Fail2Ban.
- WAF (ModSecurity — لاحقاً).
- DDoS Protection (Cloudflare — لاحقاً).

================================================================================
11. API Design (تصميم API)
================================================================================
11.1 REST:
- Versioning (/api/v1).
- JSON.
- HTTP Status Codes.
- Pagination (Cursor-based).
- Filtering + Sorting.
- Error Format (RFC 7807).

11.2 WebSocket:
- Socket.IO (أو ws).
- Rooms (Per Live Session).
- Events (رفع يد، أسئلة، كويز).
- Auth (JWT).

11.3 Documentation:
- OpenAPI / Swagger.
- Postman Collection.
- Examples.

11.4 Security:
- Rate Limiting.
- Input Validation (DTO + Zod).
- CORS.
- CSRF (للويب).
- Sanitization.

================================================================================
12. Data Model (نموذج البيانات)
================================================================================
12.1 Central DB (7 جداول):
- schools, school_admins, developers, developer_settings,
  school_quota_requests, audit_logs_central, developer_sessions.

12.2 School DB (203 جدولاً):
- Identity & Access (11)
- Academic Structure (14)
- Government Curriculum (2)
- Timetable (3)
- Lessons (10)
- Homework (9)
- Question Bank (13)
- Exams (25+)
- Live (21)
- Attendance (8)
- Participation (4)
- Lesson Questions (7)
- Digital Textbooks (8)
- Verification & Biometrics (10)
- Notifications (4)
- Bulk Import (3)
- Audit & Configuration (25)
- Supervisor & Evaluation (8)
- Security & Devices (15)
- Features (4)

12.3 Key Relationships:
- users ↔ roles (M:N)
- users ↔ administrative_duties (M:N)
- users ↔ branches (M:1)
- groups → branches → grades → sections → students
- lessons → slides → slide_assets
- exams → exam_questions → exam_answers
- live_sessions → live_participants
- attendance_records ← live_sessions + students

12.4 Constraints:
- ~604 Check Constraints.
- 6 Composite Foreign Keys.
- 14 RLS Policies.
- 20 Triggers.
- 92 Indexes.
- 426 Foreign Keys.

================================================================================
13. Implementation Plan (خطة التنفيذ)
================================================================================
المرحلة 0: التحضير (أسبوع 1)
- مراجعة Architecture v1.0.
- إعداد GitHub Repository.
- إنشاء Issues.
- إعداد CI/CD.

المرحلة 1: Foundation (أسبوع 2-3)
- NestJS Setup.
- Prisma Setup.
- AuthModule (JWT + 2FA + OAuth).
- UsersModule.
- RolesModule + PermissionsModule.
- TenantsModule.
- DatabaseModule (Prisma + RLS).
- AuditModule.
- HealthModule.
- اختبار RLS.

المرحلة 2: Academic Management (أسبوع 4-5)
- BranchesModule.
- GradesModule.
- SectionsModule.
- SubjectsModule.
- StudentsModule.
- TeachersModule.
- GuardiansModule.
- TimetableModule.
- CurriculumModule.
- AssignmentsModule.
- ExcelImportModule.

المرحلة 3: Learning System (أسبوع 6-7)
- LessonsModule.
- SlidesModule.
- HomeworkModule.
- SubmissionsModule.
- QuestionBankModule.
- ExamsModule.
- ExamAttemptsModule.
- ResultsModule.
- RegradesModule.

المرحلة 4: Live Classroom (أسبوع 8-9)
- LiveKitIntegrationModule.
- LiveSessionsModule.
- InteractionsModule.
- AttendanceModule.
- ParticipationModule.
- NotificationsModule.

المرحلة 5: Proctoring & Integrity (أسبوع 10-11)
- ProctoringModule.
- VerificationModule.
- DevicesModule.
- IdentityDocumentsModule.
- AuditModule (Expand).

المرحلة 6: Admin & Supervision (أسبوع 12-13)
- SupervisorsModule.
- EvaluationsModule.
- ReviewSamplesModule.
- ReportsModule.
- AnalyticsModule.
- AnnouncementsModule.
- SettingsModule.
- DepartmentsModule.
- DelegationsModule.

المرحلة 7: Developer & Production (أسبوع 14-15)
- Developer Console (Frontend).
- SchoolsManagementModule.
- ReleasesModule.
- FeatureFlagsModule.
- MonitoringModule.
- BackupsModule.
- ProvisioningModule.
- QuotasModule.
- Load Testing.
- Security Audit.
- Production Launch.

================================================================================
14. Decisions Log (ADR — Architecture Decision Records) - محدث
================================================================================
ADR-001: Database-per-Tenant (معتمد).
ADR-002: Prisma 7 + SQL Migrations (معتمد).
ADR-003: LiveKit (معتمد).
ADR-004: S3-compatible Storage (MinIO مؤرشف).
ADR-005: Modular Monolith (لا Microservices الآن).
ADR-006: REST + WebSocket (لا GraphQL الآن).
ADR-007: On-Device Proctoring (خصوصية).
ADR-008: RLS + FORCE ROW LEVEL SECURITY (معتمد).
ADR-009: 20,000 مسجل (2,000–3,000 متزامن).
ADR-010: عربي/إنجليزي (RTL/LTR).
ADR-011: JWT + 2FA + OAuth.
ADR-012: BullMQ + Redis.
ADR-013: Docker أولاً (Kubernetes لاحقاً).
ADR-014: pgBackRest + WAL Archiving.
ADR-015: PgBouncer (Connection Pooling).
ADR-016: الاستضافة — VPS/Dedicated.
ADR-017: Web للجميع + Flutter للطالب/المعلم/ولي الأمر.
ADR-018: MVP (5-6 وحدات) + توسع تدريجي.
ADR-019: مجموعة واحدة (قابل للتوسع لاحقاً).
ADR-020: S3-compatible (نختار المزود لاحقاً).
ADR-021: Proctoring = Module.
ADR-022: Exam Engine = Module.
ADR-023: Read Replicas لاحقاً.
ADR-024: Kubernetes لاحقاً.
ADR-025: CDN لاحقاً.
ADR-026: Prisma 7 Driver Adapter + process.env Fallback + moduleFormat=cjs.
ADR-027: AuthModule — Apple OAuth POST, 2FA Mandatory Roles, @arendajaelu/nestjs-passport-apple.
ADR-028: Tenant-aware Refresh JWT + Central Developer Sessions + Idempotent Provisioning.

================================================================================
15. Open Questions (أسئلة مفتوحة — تحتاج قراراً)
================================================================================
Q1: طبيعة الاستضافة — VPS/Dedicated أم Cloud Managed؟
Q2: تطبيقات المستخدمين — Web للجميع + Mobile للطالب/المعلم/ولي الأمر؟
Q3: الأولوية — MVP أم نظام متكامل؟
Q4: النظام لمجموعة واحدة أم منصة تجارية SaaS؟
Q5: بديل MinIO — S3 أم Ceph RGW أم SeaweedFS؟
Q6: Do we need a separate Proctoring service or keep it as module?
Q7: Do we need a separate Exam Engine service or keep it as module?
Q8: Read Replicas — متى؟
Q9: Kubernetes — متى؟
Q10: CDN — متى؟

================================================================================
16. Acceptance Criteria (معايير القبول)
================================================================================
- كل Issue له Acceptance Criteria.
- كل PR له Reviewer (DeepSeek via You).
- كل PR له Tests (Unit + Integration).
- كل PR له Documentation.
- لا Merge بدون Tests.
- لا Merge بدون Review.
- لا Deploy بدون Staging Test.

================================================================================
17. How to Use This Document (كيف تستخدم هذه الوثيقة)
================================================================================
- ChatGPT: يقرأها قبل كل Issue. يطابق الكود بها. يسأل إذا كان هناك غموض.
- You (القائد): تنقلها إلى ChatGPT. تراجع PRs. تدمج بعد الموافقة.
- DeepSeek (العقل المعماري): يحدّثها. يراجع PRs. يعطي ملاحظات.
- GitHub: تحتفظ بها في /docs/architecture.md. مرتبطة بـ Issues.

================================================================================
نهاية الوثيقة (v1.0)
================================================================================
