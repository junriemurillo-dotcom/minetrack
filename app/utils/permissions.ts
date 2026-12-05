export type Role = 'admin' | 'supervisor' | 'safety_officer' | 'worker'

export const ROLES: { value: Role; label: string }[] = [
  { value: 'admin', label: 'Admin' },
  { value: 'supervisor', label: 'Site Supervisor' },
  { value: 'safety_officer', label: 'Safety Officer' },
  { value: 'worker', label: 'Worker' }
]

export const roleLabel = (role?: string) => ROLES.find((r) => r.value === role)?.label ?? 'No role'

export const PERMISSIONS = [
  { key: 'incident.create', label: 'Report incidents' },
  { key: 'incident.view_own', label: 'See own reports' },
  { key: 'incident.view_site', label: 'See all incidents at assigned sites' },
  { key: 'incident.update_status', label: 'Update incident status' },
  { key: 'incident.assign_action', label: 'Assign corrective actions' },
  { key: 'incident.complete_action', label: 'Complete actions assigned to them' },
  { key: 'incident.close', label: 'Close incidents' },
  { key: 'sites.view', label: 'See the sites map' },
  { key: 'sites.manage', label: 'Add and edit sites' },
  { key: 'equipment.view', label: 'See equipment' },
  { key: 'equipment.manage', label: 'Change equipment status' },
  { key: 'personnel.view', label: 'See personnel and attendance' },
  { key: 'personnel.manage', label: 'Record attendance' },
  { key: 'production.view', label: 'See production' },
  { key: 'production.log', label: 'Log production' },
  { key: 'inspection.view', label: 'See inspections' },
  { key: 'inspection.record', label: 'Record inspections' },
  { key: 'users.manage', label: 'Manage users and permissions' },
  { key: 'reports.export', label: 'Export reports' }
] as const

export type Permission = (typeof PERMISSIONS)[number]['key']

export const DEFAULT_ROLE_PERMISSIONS: Record<Role, string[]> = {
  admin: PERMISSIONS.map((p) => p.key),
  supervisor: [
    'incident.create', 'incident.view_own', 'incident.view_site', 'incident.complete_action',
    'sites.view', 'equipment.view', 'equipment.manage', 'personnel.view', 'personnel.manage',
    'production.view', 'production.log', 'reports.export'
  ],
  safety_officer: [
    'incident.create', 'incident.view_own', 'incident.view_site', 'incident.update_status',
    'incident.assign_action', 'incident.complete_action', 'incident.close',
    'sites.view', 'equipment.view', 'inspection.view', 'inspection.record'
  ],
  worker: ['incident.create', 'incident.view_own']
}

export interface AccessFields {
  role: Role | null
  extra_permissions?: string[]
  removed_permissions?: string[]
}

/** Role defaults, plus permissions the Admin added, minus the ones the Admin removed. */
export function effectivePermissions(user: AccessFields, roleTable: Record<string, string[]> = DEFAULT_ROLE_PERMISSIONS): string[] {
  if (!user.role) return []
  const set = new Set(roleTable[user.role] ?? [])
  for (const p of user.extra_permissions ?? []) set.add(p)
  for (const p of user.removed_permissions ?? []) set.delete(p)
  return [...set]
}