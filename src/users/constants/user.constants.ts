export const SCHOOL_ROLES = [
  'branch_admin',
  'vice_principal',
  'secretary',
  'IT_supervisor',
  'teacher',
  'student',
  'guardian',
  'supervisor',
  'integrity_officer',
] as const;
export const USER_SORT_FIELDS = [
  'id',
  'created_at',
  'full_name',
  'email',
  'role',
] as const;
export const USER_SELECT = {
  id: true,
  role: true,
  full_name: true,
  email: true,
  phone: true,
  national_id: true,
  preferred_language: true,
  status: true,
  is_suspended: true,
  created_at: true,
  updated_at: true,
  deleted_at: true,
} as const;
