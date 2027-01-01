import 'dotenv/config';
import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from '../src/generated/prisma/client';

const connectionString = process.env.DATABASE_URL;
if (!connectionString)
  throw new Error('DATABASE_URL is required to run the seed');

const prisma = new PrismaClient({
  adapter: new PrismaPg({ connectionString }),
});

const roles = [
  { code: 'developer', name_ar: 'مطور', name_en: 'Developer' },
  { code: 'admin', name_ar: 'مدير عام', name_en: 'General Admin' },
  { code: 'branch_admin', name_ar: 'مدير فرع', name_en: 'Branch Admin' },
  {
    code: 'vice_principal',
    name_ar: 'وكيل أكاديمي',
    name_en: 'Vice Principal',
  },
  { code: 'secretary', name_ar: 'سكرتير', name_en: 'Secretary' },
  { code: 'IT_supervisor', name_ar: 'مشرف تقني', name_en: 'IT Supervisor' },
  { code: 'teacher', name_ar: 'معلم', name_en: 'Teacher' },
  { code: 'student', name_ar: 'طالب', name_en: 'Student' },
  { code: 'guardian', name_ar: 'ولي أمر', name_en: 'Guardian' },
  { code: 'supervisor', name_ar: 'موجه', name_en: 'Supervisor' },
  {
    code: 'integrity_officer',
    name_ar: 'مسؤول النزاهة',
    name_en: 'Integrity Officer',
  },
];

const permissions = [
  { code: 'users.view', module: 'users', description: 'عرض المستخدمين' },
  { code: 'users.create', module: 'users', description: 'إنشاء مستخدمين' },
  { code: 'users.edit', module: 'users', description: 'تعديل المستخدمين' },
  { code: 'users.delete', module: 'users', description: 'حذف المستخدمين' },
  { code: 'users.suspend', module: 'users', description: 'تعليق الحسابات' },
  { code: 'audit.view', module: 'audit', description: 'عرض سجل التدقيق' },
  { code: 'health.view', module: 'health', description: 'عرض حالة النظام التفصيلية' },
  {
    code: 'academic.manage',
    module: 'academic',
    description: 'إدارة الهيكل الأكاديمي',
  },
  {
    code: 'timetable.manage',
    module: 'timetable',
    description: 'إدارة الجدول الأسبوعي',
  },
  { code: 'exams.create', module: 'exams', description: 'إنشاء الاختبارات' },
  { code: 'exams.grade', module: 'exams', description: 'تصحيح الاختبارات' },
  {
    code: 'exams.approve',
    module: 'exams',
    description: 'اعتماد نتائج الاختبارات',
  },
  {
    code: 'questions.view',
    module: 'questions',
    description: 'عرض بنك الأسئلة',
  },
  {
    code: 'questions.review',
    module: 'questions',
    description: 'مراجعة الأسئلة',
  },
  {
    code: 'questions.archive',
    module: 'questions',
    description: 'أرشفة الأسئلة',
  },
  {
    code: 'monitoring.view',
    module: 'monitoring',
    description: 'عرض تقارير المراقبة',
  },
  {
    code: 'monitoring.details',
    module: 'monitoring',
    description: 'عرض تفاصيل المراقبة الكاملة',
  },
  {
    code: 'reports.view',
    module: 'reports',
    description: 'عرض التقارير العامة',
  },
  {
    code: 'settings.manage',
    module: 'settings',
    description: 'إدارة إعدادات المدرسة',
  },
  {
    code: 'system.manage',
    module: 'system',
    description: 'إدارة تكوين النظام والتحديثات',
  },
  {
    code: 'backup.manage',
    module: 'backup',
    description: 'إدارة النسخ الاحتياطي',
  },
  {
    code: 'purchasing.view',
    module: 'purchasing',
    description: 'عرض طلبات الشراء',
  },
  {
    code: 'purchasing.create',
    module: 'purchasing',
    description: 'إنشاء طلب شراء',
  },
  {
    code: 'purchasing.approve',
    module: 'purchasing',
    description: 'اعتماد طلب شراء',
  },
  { code: 'archive.view', module: 'archive', description: 'عرض الأرشيف' },
  { code: 'archive.manage', module: 'archive', description: 'إدارة الأرشيف' },
  { code: 'hr.view', module: 'hr', description: 'عرض بيانات الموارد البشرية' },
  { code: 'hr.manage', module: 'hr', description: 'إدارة الموارد البشرية' },
  { code: 'roles.view', module: 'roles', description: 'عرض الأدوار' },
  { code: 'roles.create', module: 'roles', description: 'إنشاء الأدوار' },
  {
    code: 'roles.edit',
    module: 'roles',
    description: 'تعديل الأدوار وصلاحياتها',
  },
  { code: 'roles.delete', module: 'roles', description: 'حذف الأدوار المخصصة' },
  {
    code: 'permissions.view',
    module: 'permissions',
    description: 'عرض الصلاحيات',
  },
  {
    code: 'permissions.create',
    module: 'permissions',
    description: 'إنشاء الصلاحيات',
  },
  {
    code: 'permissions.edit',
    module: 'permissions',
    description: 'تعديل الصلاحيات',
  },
  {
    code: 'permissions.delete',
    module: 'permissions',
    description: 'حذف الصلاحيات غير المرتبطة',
  },
];

const rolePermissionCodes: Record<string, string[]> = {
  developer: [
    'users.view',
    'users.create',
    'users.edit',
    'users.delete',
    'users.suspend',
    'academic.manage',
    'timetable.manage',
    'exams.create',
    'exams.grade',
    'exams.approve',
    'questions.view',
    'questions.review',
    'questions.archive',
    'monitoring.view',
    'monitoring.details',
    'reports.view',
    'settings.manage',
    'system.manage',
    'backup.manage',
    'purchasing.view',
    'purchasing.create',
    'purchasing.approve',
    'archive.view',
    'archive.manage',
    'hr.view',
    'hr.manage',
    'roles.view',
    'roles.create',
    'roles.edit',
    'roles.delete',
    'permissions.view',
    'permissions.create',
    'permissions.edit',
    'permissions.delete',
    'health.view',
  ],
  admin: [
    'users.view',
    'users.create',
    'users.edit',
    'users.delete',
    'users.suspend',
    'academic.manage',
    'timetable.manage',
    'exams.create',
    'exams.grade',
    'exams.approve',
    'questions.view',
    'questions.review',
    'questions.archive',
    'monitoring.view',
    'monitoring.details',
    'reports.view',
    'settings.manage',
    'backup.manage',
    'purchasing.view',
    'purchasing.create',
    'purchasing.approve',
    'archive.view',
    'archive.manage',
    'hr.view',
    'hr.manage',
    'roles.view',
    'roles.create',
    'roles.edit',
    'roles.delete',
    'permissions.view',
    'permissions.create',
    'permissions.edit',
    'permissions.delete',
    'audit.view',
    'health.view',
  ],
  branch_admin: [
    'users.view',
    'users.create',
    'users.edit',
    'users.suspend',
    'academic.manage',
    'timetable.manage',
    'exams.approve',
    'monitoring.view',
    'reports.view',
    'settings.manage',
    'roles.view',
    'permissions.view',
  ],
  vice_principal: ['roles.view', 'permissions.view'],
  secretary: [],
  IT_supervisor: ['roles.view', 'permissions.view', 'audit.view', 'health.view'],
  teacher: [
    'exams.create',
    'exams.grade',
    'questions.view',
    'questions.review',
    'reports.view',
  ],
  student: [],
  guardian: [],
  supervisor: [
    'questions.view',
    'questions.review',
    'monitoring.view',
    'reports.view',
  ],
  integrity_officer: [
    'monitoring.view',
    'monitoring.details',
    'reports.view',
    'audit.view',
  ],
};

async function main() {
  const roleIds = new Map<string, string>();
  for (const role of roles) {
    const saved = await prisma.roles.upsert({
      where: { code: role.code },
      create: { ...role, is_system: true },
      update: { name_ar: role.name_ar, name_en: role.name_en, is_system: true },
      select: { id: true },
    });
    roleIds.set(role.code, saved.id);
  }

  const permissionIds = new Map<string, string>();
  for (const permission of permissions) {
    const saved = await prisma.permissions.upsert({
      where: { code: permission.code },
      create: permission,
      update: {
        module: permission.module,
        description: permission.description,
      },
      select: { id: true },
    });
    permissionIds.set(permission.code, saved.id);
  }

  let links = 0;
  for (const [roleCode, codes] of Object.entries(rolePermissionCodes)) {
    const roleId = roleIds.get(roleCode);
    if (!roleId) throw new Error(`Seed role missing: ${roleCode}`);
    for (const code of codes) {
      const permissionId = permissionIds.get(code);
      if (!permissionId) throw new Error(`Seed permission missing: ${code}`);
      await prisma.role_permissions.upsert({
        where: {
          role_id_permission_id: {
            role_id: roleId,
            permission_id: permissionId,
          },
        },
        create: { role_id: roleId, permission_id: permissionId },
        update: {},
      });
      links += 1;
    }
  }
  console.log(
    `RBAC seed complete: ${roles.length} roles, ${permissions.length} permissions, ${links} role-permission links processed.`,
  );
}

main()
  .catch((error: unknown) => {
    console.error('RBAC seed failed:', error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
