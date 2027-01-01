# ONLINE_SCHOOL — ROADMAP v1.4

**التاريخ:** 2027-01-01
**الإصدار:** 1.4 (محدّث)
**المؤلف:** Architecture Lead (DeepSeek) + You
**الحالة:** معتمد

---

## 0. نظرة عامة (Overview)

**المشروع:** نظام إدارة مدارس أونلاين (Online School Management System).

- **Backend:** NestJS + TypeScript + Prisma 7 + PostgreSQL 18.7.
- **Web:** React + TypeScript + Vite (PWA).
- **Mobile:** Flutter (Android + iOS).
- **Desktop:** Electron (Windows .exe) — **مؤجل (بعد PWA)**.
- **Real-time:** LiveKit + WebRTC.
- **Storage:** S3-compatible.
- **Cache:** Redis + BullMQ.

**المراحل:** 9 مراحل (Phase 0 → Phase 8).

| المرحلة | الحالة |
|---|---|
| Phase 0: Foundation | ✅ مكتمل |
| Phase 1: Core Backend | 🟡 قيد التنفيذ (8/9 Issues مكتملة) |
| Phase 2: Academic Management | ⏳ |
| Phase 3: Learning System | ⏳ |
| Phase 4: Live Classroom | ⏳ |
| Phase 5: Exams & Integrity | ⏳ |
| Phase 6: Admin & Supervision | ⏳ |
| Phase 7: Frontend (Web + Mobile) | ⏳ |
| Phase 8: Packaging + Production | ⏳ |

---

## PHASE 0: التأسيس (Foundation) — ✅ مكتمل

**المدة:** أسبوع 1.

**المخرجات:**
- Architecture v1.0 (`DOCS/architecture.md`).
- Scenario v2.0 (`DOCS/scenario.md`).
- ADR v1.0 → ADR-028 (`DOCS/adr.md` — 28 قراراً).
- ERD Summary (`DOCS/erd.md`).
- Seed Data (`DOCS/seed.md`).
- قاعدة البيانات (203 جدولاً + 6 مركزية + Seed).
- GitHub Repository (Public).
- 9 Issues للمرحلة 1.

**معايير القبول:**
- [x] قاعدة البيانات جاهزة (203 جدولاً).
- [x] الوثائق في GitHub.
- [x] Issues مُنشأة.

---

## PHASE 1: Core Backend (الأساس) — 🟡 قيد التنفيذ

**المدة:** أسبوع 2-4.

**الهدف:** NestJS + Prisma + Auth + Users + RBAC + Tenants + RLS + Audit + Health.

### Issues (9 + Issue #16):

| # | Issue | الحالة | PR |
|---|---|---|---|
| 1 | setup-nestjs | ✅ مكتمل | PR #10 |
| 2 | setup-prisma | ✅ مكتمل | PR #11 |
| 3 | auth-module | ✅ مكتمل | PR #12 |
| 4 | users-module | ✅ مكتمل | PR #13 |
| 5 | rbac | ✅ مكتمل | PR #14 |
| 6 | tenants-module | ✅ مكتمل | PR #15 |
| 7 | database-module (RLS) | ✅ مكتمل | PR #17 |
| 16 | 2fa-enrollment-flow | ✅ مكتمل | PR #18 |
| 8 | audit-module | ⏳ | — |
| 9 | health-module | ⏳ | — |

**المخرجات:**
- NestJS Backend يعمل.
- Prisma + PostgreSQL متصل.
- Auth (JWT + 2FA + OAuth — Google/Apple).
- Users + Roles + Permissions (RBAC).
- Multi-Tenant (TenantMiddleware + Provisioning + ConnectionManager + CentralPrismaService).
- RLS (`app.current_branch` في Transaction — fail-closed).
- Audit Logs.
- Health Checks.

**الاختبارات:**
- Unit Tests (Jest) — ≥80% coverage.
- Integration Tests (Supertest) — محلياً (skip في CI).
- E2E Tests (Auth flow, RBAC, RLS).
- CI (GitHub Actions): format + lint + test + build.

**معايير القبول:**
- [x] Issues #1-#7 + #16 مكتملة + PRs مدموجة.
- [ ] Issues #8, #9 مكتملة.
- [x] CI ينجح (حتى Issue #16).
- [x] اختبار RLS: بدون `app.current_branch` → 0 صفوف (fail-closed).
- [x] تسجيل الدخول + 2FA + OAuth يعمل.
- [x] 2FA Enrollment Flow (School + Developer) — Issue #16.
- [x] إنشاء مدرسة جديدة + Provisioning يعمل (Issue #6).

**ملاحظات معمارية (من Issue #2-#7, #16):**
- ADR-026: Prisma 7 Driver Adapter (`@prisma/adapter-pg`) + `process.env` fallback + `moduleFormat = cjs`.
- ADR-027: AuthModule — Apple OAuth POST + 2FA Mandatory Roles + `@arendajaelu/nestjs-passport-apple`.
- ADR-028: Tenant-aware Refresh JWT + Central Developer Sessions + Provisioning.
- `PermissionsGuard` (Issue #4) + `@Permissions` — يُستخدم في RBAC (Issue #5).
- `prisma/seed.ts` (Issue #5) — أدوار + صلاحيات + ربط (idempotent).
- 8 صلاحيات جديدة (`roles.*`, `permissions.*`).
- 95 ربطاً في `role_permissions` (73 قديم + 22 جديد).
- `schema.central.prisma` (7 جداول — 6 + `developer_sessions`).
- `CentralPrismaService` + `ConnectionManager` (LRU cache 50).
- `TenantMiddleware` (subdomain production + `X-Tenant-Code` dev).
- `TenantProvisioningService` (idempotent + rollback + mid-failure).
- `DeveloperAuthService` (endpoint مستقل + `developer_sessions`).
- `src/generated/` في `.gitignore` (لا يُرفع).
- **RLSService (Issue #7):** `withRLS(branchId, callback, prisma?)` + `setCurrentBranch(tx, branchId)` + `TransactionService` + `DatabaseHealthCheck` + `DatabaseModule` (`@Global()`).
- **RLS Policies (Issue #7):** 14 سياسة (`current_setting('app.current_branch', true)::uuid` — fail-closed) + Migration SQL (`ALTER POLICY`).
- **ADR-008 محدّث:** `missing_ok=true` + fail-closed.
- **`prisma?` معامل ثالث** — فصل المسؤوليات (`RLSService` لا يعتمد على `ConnectionManager`).
- **Provisioning (Issue #6):** يجب تحديثه ليطبّق migrations (أو السياسات) — Issue لاحق.
- **2FA Enrollment Flow (Issue #16):**
  - `AuthService.login()` — 3 حالات (requires2faSetup + setupToken مع `school_id` / requires2fa / access+refresh).
  - `DeveloperAuthService.login()` — 2 حالات (requires2faSetup + setupToken بدون `school_id` / requires2fa).
  - `setupToken` (School) — `{ sub: user_id, scope: '2fa_setup', school_id, exp (10m) }`.
  - `setupToken` (Developer) — `{ sub: developer_id, scope: 'developer_2fa_setup', exp (10m) }`.
  - `SetupOrAccessGuard` + `DeveloperSetupOrAccessGuard` — guardين منفصلين.
  - `JwtStrategy` المشتركة — ترفض `scope: '2fa_setup'` و `'developer_2fa_setup'`.
  - لا `DeveloperJwtStrategy` (غير موجود).
  - `POST /auth/2fa/setup` + `verify` (School) + `POST /auth/developer/2fa/setup` + `verify` (Developer).
  - TOTP AES-256-GCM + منع إعادة استخدام setupToken.

---

## PHASE 2: Academic Management (الإدارة الأكاديمية)

**المدة:** أسبوع 5-7.

**الهدف:** Branches, Grades, Sections, Subjects, Students, Teachers, Guardians, Timetable, Curriculum, Assignments, Excel Import.

### Issues (11) — مقترحة (تُنشأ عند بداية المرحلة):

| # | Issue |
|---|---|
| 10 | branches-module |
| 11 | grades-module |
| 12 | sections-module |
| 13 | subjects-module |
| 14 | students-module |
| 15 | teachers-module |
| 16 | guardians-module |
| 17 | timetable-module |
| 18 | curriculum-module |
| 19 | assignments-module |
| 20 | excel-import-module |

**المخرجات:**
- CRUD للفروع، الصفوف، الشعب، المواد.
- CRUD للطلاب، المعلمين، أولياء الأمور.
- الجدول الأسبوعي (مع كشف التعارضات).
- الخطة الحكومية (مع تحقق التوافق).
- الإسناد الأكاديمي.
- استيراد Excel (4 قوالب: students, teachers, staff, guardians).

**الاختبارات:**
- Unit + Integration لكل Module.
- E2E: إنشاء صف + شعبة + طالب + معلم + إسناد.
- اختبار استيراد Excel (نجاح + أخطاء).
- اختبار التعارضات (الجدول).
- اختبار التوافق (الخطة الحكومية).

**معايير القبول:**
- [ ] CRUD يعمل لكل الجداول.
- [ ] استيراد Excel يعمل (4 قوالب).
- [ ] كشف التعارضات يعمل.
- [ ] CI ينجح.

---

## PHASE 3: Learning System (نظام التعلم)

**المدة:** أسبوع 8-10.

**الهدف:** Lessons, Slides, Homework, Submissions, Question Bank, Exams, Results.

### Issues (12) — مقترحة:

| # | Issue |
|---|---|
| 21 | lessons-module |
| 22 | slides-module |
| 23 | homework-module |
| 24 | submissions-module |
| 25 | question-bank-module |
| 26 | exams-module |
| 27 | exam-questions-module |
| 28 | exam-attempts-module |
| 29 | exam-answers-module |
| 30 | results-module |
| 31 | regrades-module |
| 32 | ai-pre-grading (اختياري — AI) |

**المخرجات:**
- CRUD للدروس + السلايدات (مع Hash Chain).
- CRUD للواجبات + التسليمات (صورة/نص/صوت).
- تصحيح الواجبات (أدوات + درجة).
- بنك الأسئلة (تصنيفات + تشابه + استخدام).
- إنشاء الاختبارات + الجدولة.
- محاولات الطلاب + الإجابات + المؤقت.
- النتائج + إعادة التصحيح.

**معايير القبول:**
- [ ] CRUD يعمل.
- [ ] اختبار كامل: درس → واجب → تصحيح → نتيجة.
- [ ] اختبار كامل: اختبار → محاولة → نتيجة.
- [ ] CI ينجح.

---

## PHASE 4: Live Classroom (الفصول المباشرة)

**المدة:** أسبوع 11-13.

**الهدف:** LiveKit + Live Sessions + Interactions + Attendance + Participation.

### Issues (8) — مقترحة:

| # | Issue |
|---|---|
| 33 | livekit-integration |
| 34 | live-sessions-module |
| 35 | live-participants-module |
| 36 | interactions-module |
| 37 | attendance-module |
| 38 | participation-module |
| 39 | notifications-module |
| 40 | recordings-module |

**المخرجات:**
- LiveKit (SFU) — غرف + صلاحيات + mute.
- جلسات اللايف (بدء/إنهاء/مشاركين).
- التفاعل (رفع يد، عندي سؤال، كويز، حوار).
- الحضور (زر التحضير + تسجيل تلقائي).
- المشاركة (9 عناصر + أوزان).
- الإشعارات الحية (WebSocket).
- التسجيل + التقطيع لكل سلايد.

**معايير القبول:**
- [ ] LiveKit يعمل (صوت + فيديو).
- [ ] التفاعل يعمل.
- [ ] الحضور يعمل.
- [ ] اختبار الحمل ينجح (200–500 متزامن).
- [ ] CI ينجح.

---

## PHASE 5: Exams & Integrity (الاختبارات والنزاهة)

**المدة:** أسبوع 14-16.

**الهدف:** Proctoring, Verification, Devices, Identity Documents, Exam Security.

### Issues (6) — مقترحة:

| # | Issue |
|---|---|
| 41 | proctoring-module |
| 42 | verification-module |
| 43 | devices-module |
| 44 | identity-documents-module |
| 45 | exam-security-module |
| 46 | integrity-reports-module |

**المخرجات:**
- Proctoring Engine (On-Device — نظرات، وجوه، أصوات).
- Verification (Face + Voice — Feature Vectors محلي).
- Devices (تسجيل، حد أقصى 3، استبدال).
- وثائق الهوية (أنواع + صيغ).
- أمان الاختبارات (Attempt Token، مؤقت السيرفر، حفظ تلقائي، منع تسليم مزدوج).
- تقارير النزاهة (ملخص/تفاصيل/خام).

**معايير القبول:**
- [ ] Verification يعمل.
- [ ] Proctoring يعمل (محلي).
- [ ] أمان الاختبارات يعمل.
- [ ] CI ينجح.

---

## PHASE 6: Admin & Supervision (الإدارة والإشراف)

**المدة:** أسبوع 17-19.

**الهدف:** Supervisors, Evaluations, Reports, Analytics, Announcements, Departments, Delegations.

### Issues (9) — مقترحة:

| # | Issue |
|---|---|
| 47 | supervisors-module |
| 48 | evaluations-module |
| 49 | review-samples-module |
| 50 | reports-module |
| 51 | analytics-module |
| 52 | announcements-module |
| 53 | departments-module |
| 54 | delegations-module |
| 55 | top-admin-module |

**المخرجات:**
- الموجهون (أنواع: مادة، مرحلة، عام، نزاهة).
- التقييمات (عناصر متعددة + سرية مرحلية + تظلم).
- العينات العشوائية.
- التقارير (حضور، درجات، نزاهة، أداء).
- التحليلات (رسوم بيانية).
- التعاميم (استهداف + تصنيفات + نص/صوت + شعار + قراءة).
- الأقسام + رؤساء.
- التفويض.
- الإدارة العليا (فروع + اعتماد).

**معايير القبول:**
- [ ] التقييمات تعمل (متعدد العناصر + تظلم).
- [ ] التعاميم تعمل.
- [ ] التقارير تعمل.
- [ ] CI ينجح.

---

## PHASE 7: Frontend (الواجهات) — Web + Mobile

**المدة:** أسبوع 20-26.

**الهدف:** React (Web — PWA) + Flutter (Mobile) — كل الواجهات.

### Issues (14) — مقترحة:

| # | Issue |
|---|---|
| 56 | web-design-system |
| 57 | web-auth |
| 58 | web-student |
| 59 | web-teacher |
| 60 | web-admin |
| 61 | web-top-admin |
| 62 | web-supervisor |
| 63 | web-guardian |
| 64 | web-developer |
| 65 | mobile-flutter-setup |
| 66 | mobile-student |
| 67 | mobile-teacher |
| 68 | mobile-guardian |
| 69 | web-e2e-tests |

**المخرجات:**
- Web (React): كل الواجهات + RTL/LTR + i18n + PWA.
- Mobile (Flutter): الطالب + المعلم + ولي الأمر + LiveKit + Offline.
- Design System.

**معايير القبول:**
- [ ] Web يعمل (كل الواجهات).
- [ ] Mobile يعمل (Android + iOS).
- [ ] RTL/LTR يعمل.
- [ ] LiveKit يعمل (Mobile).
- [ ] CI ينجح.

---

## PHASE 8: Packaging + Production (.exe + .apk)

**المدة:** أسبوع 27-30.

**الهدف:** Flutter APK (Android) + Electron .exe (Windows — **مؤجل بعد PWA**) + Production Launch.

### Issues (7) — مقترحة:

| # | Issue |
|---|---|
| 70 | apk-setup (Flutter — Android) |
| 71 | apk-build (APK موقّع) |
| 72 | apk-store (Google Play — اختياري) |
| 73 | electron-setup (Windows .exe — **مؤجل بعد PWA**) |
| 74 | production-server (Docker + Nginx + PgBouncer + Monitoring) |
| 75 | load-testing (k6 — 2,000–3,000 متزامن) |
| 76 | security-audit (OWASP ZAP) |

**المخرجات:**
- Android .apk (Flutter — موقّع).
- iOS .ipa (Flutter — App Store — لاحقاً).
- Windows .exe (Electron — **مؤجل بعد PWA**).
- Production Server (Docker Compose + Nginx + PgBouncer).
- Monitoring (Prometheus + Grafana + Wazuh).
- Backup (pgBackRest + WAL).
- Load Testing (k6).

**معايير القبول:**
- [ ] .apk يعمل (Android 8+).
- [ ] .exe يعمل (Windows 10/11) — بعد PWA.
- [ ] Production Server يعمل.
- [ ] اختبار الحمل ينجح (2,000–3,000).
- [ ] اختبار الأمان ينجح.
- [ ] اختبار الاستعادة ينجح.
- [ ] اختبار ميداني ينجح.

---

## الجدول الزمني (Timeline)

| المرحلة | المدة | المخرجات الرئيسية | الحالة |
|---|---|---|---|
| Phase 0 | أسبوع 1 | Foundation | ✅ |
| Phase 1 | أسبوع 2-4 | Core Backend (NestJS + Prisma + Auth + Users + RBAC + Tenants + RLS + 2FA Enrollment) | 🟡 (8/9) |
| Phase 2 | أسبوع 5-7 | Academic Management | ⏳ |
| Phase 3 | أسبوع 8-10 | Learning System | ⏳ |
| Phase 4 | أسبوع 11-13 | Live Classroom | ⏳ |
| Phase 5 | أسبوع 14-16 | Exams & Integrity | ⏳ |
| Phase 6 | أسبوع 17-19 | Admin & Supervision | ⏳ |
| Phase 7 | أسبوع 20-26 | Frontend (Web + Mobile) | ⏳ |
| Phase 8 | أسبوع 27-30 | Packaging + Production | ⏳ |
| **المجموع** | **~30 أسبوعاً (~7 أشهر)** | **.apk + .exe + Production** | — |

---

## الاختبارات (Testing Strategy) — في كل مرحلة

1. Unit Tests (Jest) — ≥80% coverage.
2. Integration Tests (Supertest) — API (محلياً، skip في CI).
3. E2E Tests (Playwright — Web; Flutter — Mobile).
4. Load Tests (k6) — 200–500 (Phase 4) → 2,000–3,000 (Phase 8).
5. Security Tests (OWASP ZAP) — Phase 8.
6. Backup/Restore Tests (pgBackRest) — Phase 8.
7. Field Tests (مدرسة واحدة — 20 طالباً) — Phase 8.
8. CI (GitHub Actions) — format + lint + test + build (في كل PR).

---

## التحقق (Verification) — في كل مرحلة

1. Code Review (Architecture Lead — DeepSeek).
2. CI (GitHub Actions) — يجب أن ينجح.
3. Acceptance Criteria (كل Issue).
4. Demo (عرض الميزة).
5. User Acceptance Testing (UAT) — Phase 8.

---

## المخرجات النهائية (Final Deliverables)

1. Android .apk (Flutter — موقّع).
2. iOS .ipa (Flutter — لاحقاً).
3. Windows .exe (Electron — **مؤجل بعد PWA**).
4. Web App (React) — PWA.
5. Production Server (Docker + Nginx + PgBouncer + Monitoring).
6. Documentation (Architecture + Scenario + ADR + ERD + Seed + ROADMAP + API Docs).
7. Tests (Unit + Integration + E2E + Load + Security).
8. Backup (pgBackRest + WAL).
9. Monitoring (Prometheus + Grafana + Wazuh).

---

## قرارات معمارية مؤثرة على الخارطة

| ADR | القرار | التأثير |
|---|---|---|
| ADR-002 | Prisma 7 + SQL Migrations | ✅ مطبق (Issue #2) |
| ADR-008 | RLS + FORCE RLS (7 جداول) + fail-closed | ✅ مطبق (Issue #7) |
| ADR-011 | JWT + 2FA + OAuth | ✅ مطبق (Issue #3) |
| ADR-017 | Web للجميع + Flutter للطالب/المعلم/ولي الأمر | Phase 7 |
| ADR-026 | Prisma 7 Driver Adapter + process.env fallback + moduleFormat=cjs | ✅ مطبق (Issue #2) |
| ADR-027 | AuthModule — Apple POST + 2FA roles + passport-apple replacement | ✅ مطبق (Issue #3) |
| ADR-028 | Tenant-aware Refresh JWT + Central Developer Sessions + Provisioning | ✅ مطبق (Issue #6) |

**ملاحظة Electron:** ADR-017 لا يذكر Desktop. Electron (Phase 8، Issue #73) **مؤجل بعد PWA**. عند تنفيذه، يحتاج ADR-029.

---

## ملاحظات عامة

- Issues 10-77 **مقترحة** — تُنشأ عند بداية كل مرحلة.
- كل Issue يجب أن يتبع معايير القبول + الاختبارات + CI.
- `.env` لا يُرفع.
- `package-lock.json` يُرفع.
- `src/generated/` لا يُرفع (في `.gitignore`).
- RLS + FORCE RLS على 7 جداول.
- Database-per-Tenant.
- 20,000 مسجل (2,000–3,000 متزامن).

---

**نهاية ROADMAP v1.4**
