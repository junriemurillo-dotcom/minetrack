import { describe, it, expect } from 'vitest'
import { effectivePermissions, DEFAULT_ROLE_PERMISSIONS, PERMISSIONS } from '../app/utils/permissions'

describe('permissions', () => {
  it('admin has every permission', () => expect(effectivePermissions({ role: 'admin' }).length).toBe(PERMISSIONS.length))
  it('worker can only report and see own reports', () => expect(effectivePermissions({ role: 'worker' }).sort()).toEqual(['incident.create', 'incident.view_own']))
  it('supervisor cannot change incident status', () => expect(effectivePermissions({ role: 'supervisor' })).not.toContain('incident.update_status'))
  it('safety officer can assign and close', () => expect(effectivePermissions({ role: 'safety_officer' })).toEqual(expect.arrayContaining(['incident.assign_action', 'incident.close'])))
  it('adds an extra permission granted by the Admin', () => expect(effectivePermissions({ role: 'worker', extra_permissions: ['inspection.record'] })).toContain('inspection.record'))
  it('removes a permission taken away by the Admin', () => expect(effectivePermissions({ role: 'supervisor', removed_permissions: ['production.log'] })).not.toContain('production.log'))
  it('a pending account (no role) has no permissions', () => expect(effectivePermissions({ role: null })).toEqual([]))
  it('uses the role table the Admin edited', () => expect(effectivePermissions({ role: 'worker' }, { ...DEFAULT_ROLE_PERMISSIONS, worker: ['incident.create'] })).toEqual(['incident.create']))
})