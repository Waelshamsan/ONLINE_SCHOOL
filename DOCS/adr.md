# Architecture Decision Records (ADR)

هذه الوثيقة تسجّل القرارات المعمارية المعتمدة لمشروع ONLINE_SCHOOL.
كل قرار له: الرقم، التاريخ، الحالة، السياق، القرار، النتائج.

---

## ADR-001: Database-per-Tenant

- **التاريخ:** 2026-12-27
- **الحالة:** معتمد
- **السياق:** عزل بيانات كل مدرسة عن الأخرى.
- **القرار:** قاعدة بيانات مستقلة لكل مدرسة (`school_<code>_db`) + قاعدة مركزية (`school_central_db`) للمطور.
- **النتائج:** عزل تام، لكن يتطلب Provisioning Service + إدارة اتصالات + Migrations لكل مدرسة.

## ADR-002: Prisma 7 + SQL Migrations

- **التاريخ:** 2026-12-27
- **الحالة:** معتمد
- **السياق:** التعامل مع PostgreSQL 18.7 (203 جدولاً) في TypeScript.
- **القرار:** Prisma 7 (`@prisma/prisma7@7` + `@prisma/client@7`) للعمليات المعتادة + SQL Migrations مكتوبة يدوياً للـ RLS/Triggers/Composite FKs.
- **النتائج:** Type-safe queries + تحكم كامل في خصائص PostgreSQL المتقدمة.

## ADR-003: LiveKit + WebRTC

- **التاريخ:** 2026-12-27
- **الحالة:** معتمد
- **السياق:** الفصول المباشرة (صوت/فيديو/تفاعل).
- **القرار:** LiveKit (SFU) + WebRTC. لا بناء WebRTC من الصفر.
- **النتائج:** قابل للتوسع، SDKs للويب/الهاتف، لكن يحتاج استضافة ذاتية.

## ADR-004: S3-Compatible Storage (MinIO مؤرشف)

- **التاريخ:** 2026-12-27
- **الحالة:** معتمد
- **السياق:** تخزين الملفات (كتب، سلايدات، واجبات، تسجيلات).
- **القرار:** S3-compatible (S3 / Ceph RGW / SeaweedFS). MinIO Community تم أرشفته (25 أبريل 2026).
- **النتائج:** مرونة في اختيار المزود، Object Lock، Signed URLs.

## ADR-005: Modular Monolith أولاً

- **التاريخ:** 2026-12-27
- **الحالة:** معتمد
- **السياق:** حجم النظام (203 جدولاً، 20 وحدة).
- **القرار:** Backend واحد (NestJS) مقسم إلى Modules مستقلة. لا Microservices من البداية.
- **النتائج:** بساطة التشغيل، قابل للفصل لاحقاً عند الحاجة.

## ADR-006: REST + WebSocket (لا GraphQL)

- **التاريخ:** 2026-12-27
- **الحالة:** معتمد
- **السياق:** API للواجهات + التفاعل الحقيقي.
- **القرار:** REST للعمليات + WebSocket للأحداث الحية. لا GraphQL الآن.
- **النتائج:** بساطة، توثيق OpenAPI/Swagger.

## ADR-007: On-Device Proctoring (خصوصية)

- **التاريخ:** 2026-12-27
- **الحالة:** معتمد
- **السياق:** المراقبة الذكية (نظرات، وجوه، أصوات).
- **القرار:** تحليل محلي على جهاز الطالب (Feature Vectors مشفرة). لا رفع صور/فيديو/صوت.
- **النتائج:** خصوصية عالية، لكن يحتاج Native Modules (Kotlin/Swift).

## ADR-008: RLS + FORCE ROW LEVEL SECURITY

- **التاريخ:** 2026-12-27 (تحديث تنفيذي: 2027-01-01)
- **الحالة:** معتمد
- **السياق:** عزل الفروع داخل قاعدة المدرسة، وضمان أن غياب سياق الفرع لا يسمح بقراءة أي صف ولا يؤدي إلى خطأ PostgreSQL غير متوقع.
- **القرار:**
  - تفعيل RLS + FORCE ROW LEVEL SECURITY على الجداول السبعة: `students`, `sections`, `grades`, `subjects`, `lessons`, `timetable_slots`, `teacher_assignments`.
  - ضبط `app.current_branch` داخل Transaction باستخدام `SET LOCAL`.
  - جميع سياسات القراءة/التعديل العامة تستخدم `branch_id = current_setting('app.current_branch', true)::uuid` في `USING`.
  - سياسات INSERT تستخدم التعبير نفسه في `WITH CHECK`.
  - استخدام `missing_ok = true` يجعل القيمة NULL عندما لا يكون إعداد الفرع موجوداً؛ وبذلك يكون شرط السياسة غير محقق (fail-closed) وتُرجع SELECT صفر صفوف بدلاً من رمي خطأ.
  - تحديث السياسات القائمة عبر SQL Migration؛ لا تُنشأ سياسات بديلة ولا يُغيّر نطاق الجداول.
- **النتائج:** عزل الفروع يبقى فعالاً حتى عند غياب سياق الفرع. يجب تشغيل Integration Test بحساب قاعدة بيانات لا يملك SUPERUSER أو BYPASSRLS، للتحقق من صفر صفوف دون سياق ومن ظهور صفوف الفرع المحدد عند ضبط السياق.

## ADR-009: 20,000 مسجل (2,000–3,000 متزامن)

- **التاريخ:** 2026-12-27
- **الحالة:** معتمد
- **السياق:** حجم التشغيل المتوقع.
- **القرار:** 20,000 مستخدم مسجل لكل مجموعة + 2,000–3,000 متزامن (Peak).
- **النتائج:** سيرفر واحد قوي كافٍ (لا Cluster الآن).

## ADR-010: عربي/إنجليزي (RTL/LTR)

- **التاريخ:** 2026-12-27
- **الحالة:** معتمد
- **السياق:** تعدد اللغات.
- **القرار:** عربي + إنجليزي في كل الواجهات (RTL/LTR) من البداية.
- **النتائج:** i18n في Frontend، `name_ar`/`name_en` في الجداول.

## ADR-011: JWT + Refresh + 2FA + OAuth

- **التاريخ:** 2026-12-27
- **الحالة:** معتمد
- **السياق:** المصادقة.
- **القرار:** JWT (Access + Refresh) + 2FA (TOTP) + OAuth (Google/Apple) + Argon2id.
- **النتائج:** أمان عالٍ، إلزامي للإداريين والمطور.

## ADR-012: BullMQ + Redis

- **التاريخ:** 2026-12-27
- **الحالة:** معتمد
- **السياق:** المهام الخلفية (إشعارات، تقارير، معالجة ملفات).
- **القرار:** BullMQ (مع Redis) للمهام الخلفية.
- **النتائج:** معالجة غير متزامنة، قابل للتوسع.

## ADR-013: Docker أولاً (Kubernetes لاحقاً)

- **التاريخ:** 2026-12-27
- **الحالة:** معتمد
- **السياق:** النشر والتشغيل.
- **القرار:** Docker + Docker Compose الآن. Kubernetes لاحقاً (عند الحاجة).
- **النتائج:** بساطة التشغيل، قابل للتوسع لاحقاً.

## ADR-014: pgBackRest + WAL Archiving

- **التاريخ:** 2026-12-27
- **الحالة:** معتمد
- **السياق:** النسخ الاحتياطي.
- **القرار:** pgBackRest + WAL Archiving + اختبار استعادة دوري.
- **النتائج:** استعادة دقيقة (PITR)، أمان عالٍ.

## ADR-015: PgBouncer (Connection Pooling)

- **التاريخ:** 2026-12-27
- **الحالة:** معتمد
- **السياق:** إدارة الاتصالات (203 جدولاً + 2,000–3,000 متزامن).
- **القرار:** PgBouncer (Connection Pooling).
- **النتائج:** تقليل استهلاك الاتصالات، أداء أفضل.

## ADR-016: الاستضافة — VPS/Dedicated

- **التاريخ:** 2026-12-27
- **الحالة:** معتمد
- **السياق:** طبيعة الاستضافة.
- **القرار:** VPS/Dedicated (محلي أو VPS). ليس Cloud Managed.
- **النتائج:** تحكم كامل، تكلفة أقل، لكن صيانة.

## ADR-017: Web للجميع + Flutter للطالب/المعلم/ولي الأمر

- **التاريخ:** 2026-12-27
- **الحالة:** معتمد
- **السياق:** تطبيقات المستخدمين.
- **القرار:** React (Web) للجميع + Flutter (Mobile) للطالب/المعلم/ولي الأمر.
- **النتائج:** واجهات إدارية على الويب، تطبيقات هواتف للتفاعل.

## ADR-018: MVP (5-6 وحدات) + توسع تدريجي

- **التاريخ:** 2026-12-27
- **الحالة:** معتمد
- **السياق:** حجم المشروع (203 جدولاً، 20 وحدة).
- **القرار:** MVP (5-6 وحدات أساسية) + توسع تدريجي.
- **النتائج:** إطلاق أسرع، تركيز على الأساس.

## ADR-019: مجموعة واحدة (قابل للتوسع لاحقاً)

- **التاريخ:** 2026-12-27
- **الحالة:** معتمد
- **السياق:** طبيعة النظام (SaaS أم مجموعة واحدة).
- **القرار:** مجموعة واحدة الآن + تصميم قابل للتوسع (SaaS لاحقاً).
- **النتائج:** بساطة الآن، مرونة مستقبلية.

## ADR-020: S3-compatible (نختار المزود لاحقاً)

- **التاريخ:** 2026-12-27
- **الحالة:** معتمد
- **السياق:** مزود التخزين.
- **القرار:** S3-compatible (S3 / Ceph RGW / SeaweedFS) — نختار لاحقاً.
- **النتائج:** مرونة، لا ارتباط بمزود واحد.

## ADR-021: Proctoring = Module

- **التاريخ:** 2026-12-27
- **الحالة:** معتمد
- **السياق:** المراقبة الذكية (Module أم Microservice).
- **القرار:** Module داخل Backend (أبسط).
- **النتائج:** بساطة، قابل للفصل لاحقاً.

## ADR-022: Exam Engine = Module

- **التاريخ:** 2026-12-27
- **الحالة:** معتمد
- **السياق:** محرك الاختبارات (Module أم Microservice).
- **القرار:** Module داخل Backend (أبسط).
- **النتائج:** بساطة، قابل للفصل لاحقاً.

## ADR-023: Read Replicas لاحقاً

- **التاريخ:** 2026-12-27
- **الحالة:** معتمد
- **السياق:** توزيع القراءة.
- **القرار:** Read Replicas لاحقاً (بعد الإطلاق).
- **النتائج:** سيرفر واحد كافٍ الآن.

## ADR-024: Kubernetes لاحقاً

- **التاريخ:** 2026-12-27
- **الحالة:** معتمد
- **السياق:** توزيع الخدمات.
- **القرار:** Kubernetes لاحقاً (Docker الآن).
- **النتائج:** بساطة الآن، قابل للتوسع لاحقاً.

## ADR-025: CDN لاحقاً

- **التاريخ:** 2026-12-27
- **الحالة:** معتمد
- **السياق:** تسريع الملفات الثابتة.
- **القرار:** CDN لاحقاً (Nginx الآن).
- **النتائج:** Nginx كافٍ الآن، CDN لاحقاً.

## ADR-026: Prisma 7 Driver Adapter + process.env Fallback + moduleFormat=cjs

- **التاريخ:** 2026-12-29
- **الحالة:** معتمد
- **السياق:** أثناء تنفيذ Issue #2 (Setup Prisma) ظهرت متطلبات تنفيذية لـ Prisma 7 لم تكن موثّقة في ADR-002:
  - Prisma 7 يتطلب Driver Adapter للاتصال بـPostgreSQL.
  - `env('DATABASE_URL')` في `prisma.config.ts` يطرح خطأً في CI بدون `.env`.
  - مولّد `prisma-client` يفترض ESM افتراضياً، بينما المشروع يستخدم Jest/CommonJS.
  - Prisma CLI لا يمر عبر `@nestjs/config`، فيحتاج تحميل `.env` يدوياً.
- **القرار:**
  - اعتماد `@prisma/adapter-pg` + `pg` (مع `@types/pg` dev) للاتصال بـPostgreSQL.
  - `prisma.config.ts` يستخدم `process.env.DATABASE_URL ?? '<placeholder>'` بدلاً من `env('DATABASE_URL')` لضمان نجاح `prisma generate` في CI بدون `.env`.
  - `generator client` يحتوي `moduleFormat = "cjs"` لتوافق Jest/CommonJS.
  - `dotenv` (devDependency) يُستخدم في `prisma.config.ts` فقط؛ طبقة NestJS تستخدم `@nestjs/config` (لا تعارض).
  - `PrismaModule` مُعلَّم بـ`@Global()` لتفادي تكرار الاستيراد.
- **النتائج:** CI ينجح (format + lint + test + build) بدون قاعدة بيانات؛ التطبيق يستخدم `PrismaPg` adapter مع `ConfigService.getOrThrow('DATABASE_URL')`؛ التوافق مع Jest/CommonJS مضمون.

---

## ADR-027: AuthModule — Apple OAuth POST, 2FA Mandatory Roles, @arendajaelu/nestjs-passport-apple
- **التاريخ:** 2026-12-29
- **الحالة:** معتمد
- **السياق:** أثناء تنفيذ Issue #3 (AuthModule) ظهرت تفاصيل تنفيذية لم تكن موثّقة في ADR-011:
  - Apple Sign in with Apple يرسل callback بـPOST عند طلب email/name (وليس GET كما في Google).
  - passport-apple كانت تكسر PassportStrategy في Jest (Class extends value undefined).
  - users.role نصّي (VarChar 50) — سياسة 2FA الإلزامي تحتاج قائمة أدوار محددة.
  - users لا يحتوي branch_id — JWT payload لا يحتوي branch_id.
  - password_resets وtwo_factor_backup_codes مُتجاهلان (@@ignore) في Prisma.
- **القرار:**
  - Apple callback = POST (POST /auth/oauth/apple/callback). Google callback = GET.
  - استخدام @arendajaelu/nestjs-passport-apple بدلاً من passport-apple.
  - 2FA إلزامي للأدوار التالية (قائمة ثابتة MANDATORY_2FA_ROLES في الكود): developer, admin, branch_admin, vice_principal, IT_supervisor, integrity_officer. اختياري: supervisor, secretary, teacher, student, guardian.
  - JWT payload: sub (user_id), role, email. لا branch_id (يُجلب لاحقاً من students/teachers في Issue #7).
  - Refresh Token: SHA-256 hash في sessions.refresh_token_hash. التوكن الخام للعميل فقط. تدوير + إبطال القديم.
  - TOTP: totp_secret مشفر AES-256-GCM (مفتاح TOTP_ENCRYPTION_KEY). Backup codes hash في users.backup_codes (Json). لا two_factor_backup_codes (@@ignore).
  - password_resets: @@ignore — مؤجل إلى Issue منفصل.
  - OAuth: لا ربط تلقائي بالبريد (منع Account Takeover). البحث في oauth_links بـprovider + provider_user_id.
  - RolesGuard: يقرأ user_roles → roles.code → role_permissions → permissions.code. JWT يستخدم users.role (مُزامن عبر trigger).
  - RLS: users ليس عليه RLS. لا app.current_branch في AuthModule.
- **النتائج:** CI نجح (format + lint + test + build، ✓ 2/2). Coverage 99.05% statements. 18 suites، 80 tests. PR #12 مدمج (e2de306). Issue #3 مغلق.

## ADR-028: Tenant-aware Refresh JWT + Central Developer Sessions + Provisioning
- **التاريخ:** 2027-01-01
- **الحالة:** معتمد
- **السياق:** Database-per-Tenant يتطلب تحديد قاعدة المدرسة عند login وrefresh، كما أن حساب المطور يعيش في القاعدة المركزية وليس في قاعدة مدرسة. Refresh token opaque الحالي لا يحمل school_id، لذلك لا يمكن توجيه refresh/logout إلى قاعدة المدرسة الصحيحة دون lookup مركزي إضافي.
- **القرار:**
  - Production tenant resolution يتم عبر subdomain يطابق schools.code ضمن TENANT_BASE_DOMAIN؛ Development فقط يستخدم X-Tenant-Code.
  - TenantMiddleware يضع school_id وdb_name فقط في request.tenant؛ لا يمرر db_url أو بيانات سرية.
  - School Access JWT (15m) يحمل sub, role, email, school_id. School Refresh JWT (7d) يحمل sub, school_id, jti, exp.
  - sessions.refresh_token_hash يخزن SHA-256 للـ Refresh JWT. Refresh يتحقق من التوقيع والجلسة والصلاحية، ثم يبطل القديم ويصدر زوجاً جديداً. Logout يبطل الجلسة في school_db.
  - Developer Auth مستقل عن School Auth، ويستخدم CentralPrismaService لجدول developers.
  - إضافة developer_sessions كجدول سابع في school_central_db لتخزين hash ووقت الانتهاء والإبطال وIP وUser-Agent؛ Developer Refresh JWT يحمل sub, jti, exp ويدعم rotation/revocation.
  - Provisioning idempotent: CREATE DATABASE عند عدم وجود القاعدة، ثم schema push وRBAC seed وTop Admin upsert في users + user_roles، وتسجيل school_admins مركزياً.
  - Rollback يحذف قاعدة البيانات فقط إذا أنشأتها المحاولة الحالية؛ القاعدة الموجودة مسبقاً لا تُحذف. عند الفشل يتم ضبط status=failed وتسجيل audit_logs_central.
  - db_password يشفّر AES-256-GCM قبل التخزين في db_password_encrypted، ولا يظهر ciphertext في API responses.
- **النتائج:** يمكن توجيه school refresh/logout إلى قاعدة المدرسة الصحيحة، وإدارة جلسات المطور مركزياً، مع حماية قاعدة بيانات موجودة مسبقاً من rollback غير المقصود. CI والاختبارات المحلية مطلوبة قبل تحويل PR إلى Ready.

## ADR-029: Developer PermissionsGuard Bypass + Audit Logs School Context
- **التاريخ:** 2027-01-02
- **الحالة:** معتمد
- **السياق:** `developer` — هويته في `school_central_db` (وليس `school_db`). `PermissionsGuard` (Issue #4) يبحث عن الصلاحيات في `user_roles` داخل `school_db` — `developer` ليس في `user_roles` → لا يستطيع الوصول إلى `/audit-logs` (حتى مع `audit.view` في Seed). `developer` — JWT `school_id: null` (Issue #6).
- **القرار:**
  - `PermissionsGuard` — `if (user.role === 'developer') return true;` (تجاوز — `developer` مدير كل المدارس — قبل قراءة `user_roles`).
  - `GET /audit-logs` — `@Permissions('audit.view')` — `admin`/`IT_supervisor`/`integrity_officer` (في `school_db` — `user_roles`) — يمرون.
  - `developer` — `return true` (تجاوز) — **لكن** `developer` يجب أن يمرّر `school_id` (subdomain production / `X-Tenant-Code` dev — `TenantMiddleware` — Issue #6) — ليعرف أي `school_db` — ثم `audit_logs` (`school_db`).
  - `developer` — بدون `school_id` — `GET /audit-logs` — `audit_logs_central` (المركزي — Issue #6) — `GET /audit-logs/central` — **مؤجل** (Issue لاحق).
- **النتائج:** `developer` يصل إلى `/audit-logs` (مع `school_id` صحيح). `admin`/`IT_supervisor`/`integrity_officer` — عبر `@Permissions('audit.view')`. `audit_logs_central` — مؤجل.

---
**نهاية ADR — 29 قراراً معمارياً معتمداً.**
