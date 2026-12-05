import { effectivePermissions, DEFAULT_ROLE_PERMISSIONS, roleLabel, PERMISSIONS } from './permissions'
import type { Role } from './permissions'
import { validateRegister, validateIncident, validateStatusChange, validateAction, validateAccess, validateProduction, validateInspection, validatePassword, validateLogin, isValid } from './validators'

export class ApiError extends Error {
  constructor(public status: number, message: string, public fieldErrors: Record<string, string> = {}) { super(message) }
}

const DB_KEY = 'minetrack_db_v2'
const FILES = ['sites', 'users', 'equipment', 'incidents', 'shift', 'personnel', 'production', 'inspections'] as const
type DB = Record<string, any>
let db: DB | null = null

// ---------- helpers ----------
const sha256 = async (text: string) => {
  const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text))
  return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, '0')).join('')
}
const nowIso = () => { const d = new Date(); d.setSeconds(0, 0); return toLocalIso(d) }
const toLocalIso = (d: Date) => new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 19)
const todayStr = () => toLocalIso(new Date()).slice(0, 10)
const wait = (ms: number) => new Promise((r) => setTimeout(r, ms))
const nextId = (list: any[]) => list.reduce((m, x) => Math.max(m, Number(x.id) || 0), 0) + 1

/** Moves every date in the seed forward so the demo data is always recent. */
function shiftDates(value: any, days: number): any {
  if (typeof value === 'string' && /^\d{4}-\d{2}-\d{2}/.test(value)) {
    const hasTime = value.length > 10
    const d = new Date(hasTime ? value : value + 'T00:00:00')
    d.setDate(d.getDate() + days)
    const iso = toLocalIso(d)
    return hasTime ? iso : iso.slice(0, 10)
  }
  if (Array.isArray(value)) return value.map((v) => shiftDates(v, days))
  if (value && typeof value === 'object') return Object.fromEntries(Object.entries(value).map(([k, v]) => [k, shiftDates(v, days)]))
  return value
}

async function load(): Promise<DB> {
  if (db) return db
  const saved = localStorage.getItem(DB_KEY)
  if (saved) { db = JSON.parse(saved); return db! }
  return seed()
}

export async function seed(): Promise<DB> {
  const fresh: DB = {}
  for (const f of FILES) {
    const res: any = await $fetch(`/mock/${f}.json`)
    const ref = new Date(res.reference_date + 'T00:00:00')
    const today = new Date(todayStr() + 'T00:00:00')
    const days = Math.round((today.getTime() - ref.getTime()) / 86400000)
    fresh[f] = shiftDates(res.data, days)
  }
  fresh.personnel_people = fresh.personnel.people
  fresh.attendance = fresh.personnel.attendance
  delete fresh.personnel
  fresh.role_permissions = structuredClone(DEFAULT_ROLE_PERMISSIONS)
  fresh.notifications = []
  fresh.audit = [{ id: 1, at: nowIso(), by: 'System', text: 'Demo data loaded' }]
  db = fresh
  save()
  return db
}
const save = () => localStorage.setItem(DB_KEY, JSON.stringify(db))

// ---------- users and access ----------
function publicUser(u: any) {
  const { password_hash, temp_password, ...rest } = u
  return { ...rest, role_label: roleLabel(u.role), permissions: effectivePermissions(u, db!.role_permissions) }
}
function currentUser(token?: string) {
  const id = Number(String(token || '').replace('mock-token-', ''))
  const u = db!.users.find((x: any) => x.id === id)
  if (!u) throw new ApiError(401, 'Please sign in again.')
  if (u.status !== 'active') throw new ApiError(401, 'Your account is not active.')
  u.last_active = nowIso()
  return u
}
const perms = (u: any) => effectivePermissions(u, db!.role_permissions)
function need(u: any, p: string) { if (!perms(u).includes(p)) throw new ApiError(403, 'You do not have access to this.') }
const scope = (u: any): number[] => (u.role === 'admin' ? db!.sites.map((s: any) => s.id) : u.site_ids)
const inScope = (u: any, siteId: number) => scope(u).includes(Number(siteId))
const siteName = (id: number) => db!.sites.find((s: any) => s.id === Number(id))?.name ?? ''
function audit(by: any, text: string) { db!.audit.unshift({ id: nextId(db!.audit), at: nowIso(), by: by.full_name ?? by, text }) }
function notify(userIds: number[], text: string, link: string) {
  for (const id of new Set(userIds)) db!.notifications.unshift({ id: nextId(db!.notifications), user_id: id, text, link, at: nowIso(), read: false })
}
const usersWhere = (fn: (u: any) => boolean) => db!.users.filter((u: any) => u.status === 'active' && fn(u)).map((u: any) => u.id)

// ---------- incidents ----------
function canSeeIncident(u: any, inc: any) {
  return inc.reporter_id === u.id || (perms(u).includes('incident.view_site') && inScope(u, inc.site_id))
}
function decorateIncident(inc: any) {
  const today = todayStr()
  const open = inc.actions.filter((a: any) => !a.done_at)
  return { ...inc, open_actions: open.length, overdue_actions: open.filter((a: any) => a.due < today).length,
    next_due: open.map((a: any) => a.due).sort()[0] ?? null,
    assignees: [...new Set(open.map((a: any) => a.assignee_name))] }
}
const STATUS_LABEL: Record<string, string> = { reported: 'Reported', under_review: 'Under review', in_progress: 'Action in progress', resolved: 'Resolved', closed: 'Closed', rejected: 'Rejected' }

// ---------- router ----------
interface Req { method: string; path: string; body?: any; query?: Record<string, any>; token?: string }

export async function mockRequest({ method, path, body = {}, query = {}, token }: Req): Promise<any> {
  await load()
  await wait(120)
  const M = method.toUpperCase()
  const seg = path.replace(/^\/(api\/)?/, '').split('?')[0]!.split('/')
  const route = seg[0] === 'roles' && seg.length === 2
    ? `${M} /roles/:id`
    : `${M} /${seg.map((s, i) => (i > 0 && /\d/.test(s) ? ':id' : s)).join('/')}`
  const id = seg[1]
  const result = await handle(route, { id, body, query, token, seg })
  save()
  return structuredClone(result)
}

async function handle(route: string, { id, body, query, token, seg }: any): Promise<any> {
  switch (route) {
    // ----- auth -----
    case 'POST /auth/login': {
      const errs = validateLogin(body)
      if (!isValid(errs)) throw new ApiError(422, 'Check the highlighted fields.', errs)
      const u = db!.users.find((x: any) => x.email.toLowerCase() === body.email.trim().toLowerCase())
      if (!u || u.password_hash !== (await sha256(body.password))) throw new ApiError(401, 'Email or password is incorrect.')
      if (u.status === 'pending') throw new ApiError(403, 'Your account is waiting for approval by an Admin.')
      if (u.status === 'rejected') throw new ApiError(403, `Your registration was not approved${u.status_reason ? ': ' + u.status_reason : ''}.`)
      if (u.status === 'suspended') throw new ApiError(403, 'Your account is suspended. Contact the Admin.')
      u.last_active = nowIso()
      return { token: `mock-token-${u.id}`, user: publicUser(u) }
    }
    case 'POST /auth/register': {
      const errs = validateRegister(body)
      if (db!.users.some((x: any) => x.email.toLowerCase() === String(body.email).trim().toLowerCase())) errs.email = 'This email is already registered.'
      if (db!.users.some((x: any) => x.employee_id === String(body.employee_id).trim())) errs.employee_id = 'This employee ID already has an account.'
      if (!isValid(errs)) throw new ApiError(422, 'Check the highlighted fields.', errs)
      const u = { id: nextId(db!.users), full_name: body.full_name.trim(), email: body.email.trim().toLowerCase(), employee_id: body.employee_id.trim(),
        role: null, site_ids: [Number(body.site_id)], status: 'pending', position: body.position, phone: body.phone.replace(/\s/g, ''),
        password_hash: await sha256(body.password), must_change_password: false, extra_permissions: [], removed_permissions: [],
        last_active: nowIso(), created_at: nowIso(), status_reason: null }
      db!.users.push(u)
      notify(usersWhere((x) => perms(x).includes('users.manage')), `New account request: ${u.full_name} (${u.employee_id})`, '/admin/users')
      audit(u, `Registered; waiting for approval (${siteName(u.site_ids[0]!)})`)
      return publicUser(u)
    }
    case 'GET /auth/me': return publicUser(currentUser(token))
    case 'POST /auth/password': {
      const u = currentUser(token)
      const errs = validatePassword(body)
      if (!errs.current && u.password_hash !== (await sha256(body.current))) errs.current = 'Your current password is incorrect.'
      if (!isValid(errs)) throw new ApiError(422, 'Check the highlighted fields.', errs)
      u.password_hash = await sha256(body.password); u.must_change_password = false
      audit(u, 'Changed their password')
      return publicUser(u)
    }
    case 'PATCH /auth/me': {
      const u = currentUser(token)
      const phone = String(body.phone ?? '').replace(/\s/g, '')
      if (phone && !/^09\d{9}$/.test(phone)) throw new ApiError(422, 'Check the highlighted fields.', { phone: 'Enter an 11-digit number starting with 09.' })
      u.phone = phone
      return publicUser(u)
    }

    // ----- users & roles (admin) -----
    case 'GET /users': { const u = currentUser(token); need(u, 'users.manage'); return db!.users.map(publicUser) }
    case 'POST /users': {
      const u = currentUser(token); need(u, 'users.manage')
      const temp = 'MT-' + Math.random().toString(36).slice(2, 8).toUpperCase() + '7'
      const errs = validateRegister({ ...body, password: temp, confirm: temp, consent: true })
      Object.assign(errs, validateAccess(body))
      if (body.email && db!.users.some((x: any) => x.email.toLowerCase() === String(body.email).trim().toLowerCase())) errs.email = 'This email is already registered.'
      if (db!.users.some((x: any) => x.employee_id === String(body.employee_id).trim())) errs.employee_id = 'This employee ID already has an account.'
      if (!isValid(errs)) throw new ApiError(422, 'Check the highlighted fields.', errs)
      const nu = { id: nextId(db!.users), full_name: body.full_name.trim(), email: body.email.trim().toLowerCase(), employee_id: body.employee_id.trim(),
        role: body.role, site_ids: body.site_ids.map(Number), status: 'active', position: body.position, phone: (body.phone || '').replace(/\s/g, ''),
        password_hash: await sha256(temp), must_change_password: true, extra_permissions: [], removed_permissions: [],
        last_active: null, created_at: nowIso(), status_reason: null }
      db!.users.push(nu)
      audit(u, `Created account for ${nu.full_name} as ${roleLabel(nu.role)} (${nu.site_ids.map(siteName).join(', ')})`)
      return { user: publicUser(nu), temporary_password: temp }
    }
    case 'PATCH /users/:id/access': {
      const u = currentUser(token); need(u, 'users.manage')
      const t = db!.users.find((x: any) => x.id === Number(id))
      if (!t) throw new ApiError(404, 'User not found.')
      if (body.status === 'rejected') {
        if (!String(body.reason || '').trim()) throw new ApiError(422, 'Check the highlighted fields.', { reason: 'Give a reason for rejecting.' })
        t.status = 'rejected'; t.status_reason = body.reason.trim()
        audit(u, `Rejected the account request of ${t.full_name}: ${t.status_reason}`)
        return publicUser(t)
      }
      const errs = validateAccess(body)
      if (!isValid(errs)) throw new ApiError(422, 'Check the highlighted fields.', errs)
      if (t.id === u.id && body.role !== 'admin') throw new ApiError(422, 'You cannot remove your own Admin role.', { role: 'You cannot remove your own Admin role.' })
      const activeAdmins = db!.users.filter((x: any) => x.role === 'admin' && x.status === 'active' && x.id !== t.id).length
      if (t.role === 'admin' && (body.role !== 'admin' || body.status === 'suspended') && activeAdmins === 0) throw new ApiError(422, 'At least one active Admin is required.')
      const before = { role: t.role, status: t.status, sites: t.site_ids.join(','), extra: t.extra_permissions.join(','), removed: t.removed_permissions.join(',') }
      const wasPending = t.status === 'pending'
      // store only differences from the role defaults
      const defaults = new Set(db!.role_permissions[body.role] as string[])
      const chosen = new Set<string>(body.permissions ?? [...defaults])
      t.role = body.role as Role
      t.site_ids = body.site_ids.map(Number)
      t.extra_permissions = [...chosen].filter((p) => !defaults.has(p))
      t.removed_permissions = [...defaults].filter((p) => !chosen.has(p))
      t.status = body.status === 'suspended' ? 'suspended' : 'active'
      t.status_reason = body.status === 'suspended' ? (body.reason || 'Suspended by Admin') : null
      const changes: string[] = []
      if (wasPending) changes.push('approved the account')
      if (before.role !== t.role) changes.push(`role → ${roleLabel(t.role)}`)
      if (before.sites !== t.site_ids.join(',')) changes.push(`sites → ${t.site_ids.map(siteName).join(', ')}`)
      if (before.extra !== t.extra_permissions.join(',') && t.extra_permissions.length) changes.push(`extra permissions: ${t.extra_permissions.join(', ')}`)
      if (before.removed !== t.removed_permissions.join(',') && t.removed_permissions.length) changes.push(`removed permissions: ${t.removed_permissions.join(', ')}`)
      if (before.status !== t.status && !wasPending) changes.push(`status → ${t.status}`)
      audit(u, `${t.full_name}: ${changes.join('; ') || 'no changes'}`)
      if (wasPending) notify([t.id], 'Your account was approved. Welcome to MineTrack!', '/')
      return publicUser(t)
    }
    case 'GET /roles': { const u = currentUser(token); need(u, 'users.manage'); return { roles: db!.role_permissions, permissions: PERMISSIONS } }
    case 'PATCH /roles/:id': {
      const u = currentUser(token); need(u, 'users.manage')
      const role = seg[1]
      if (!db!.role_permissions[role]) throw new ApiError(404, 'Role not found.')
      if (role === 'admin' && !body.permissions.includes('users.manage')) throw new ApiError(422, 'The Admin role must keep “Manage users and permissions”.')
      db!.role_permissions[role] = body.permissions
      audit(u, `Changed the default permissions of ${roleLabel(role)}`)
      return db!.role_permissions
    }
    case 'GET /audit': { const u = currentUser(token); need(u, 'users.manage'); return db!.audit }

    // ----- sites -----
    case 'GET /sites': {
      const u = currentUser(token)
      return db!.sites.filter((s: any) => inScope(u, s.id)).map((s: any) => ({
        ...s,
        equipment_count: db!.equipment.filter((e: any) => e.site_id === s.id).length,
        maintenance_count: db!.equipment.filter((e: any) => e.site_id === s.id && e.status === 'maintenance').length,
        open_incidents: db!.incidents.filter((i: any) => i.site_id === s.id && !['closed', 'rejected', 'resolved'].includes(i.status)).length,
        on_shift: db!.attendance.filter((a: any) => a.date === todayStr() && ['present', 'late'].includes(a.status) && db!.personnel_people.find((p: any) => p.id === a.person_id)?.site_id === s.id).length
      }))
    }
    case 'GET /sites/public': return db!.sites.map((s: any) => ({ id: s.id, name: s.name }))

    // ----- equipment -----
    case 'GET /equipment': {
      const u = currentUser(token)
      if (!perms(u).includes('equipment.view') && !perms(u).includes('incident.create')) throw new ApiError(403, 'You do not have access to this.')
      return db!.equipment.filter((e: any) => inScope(u, e.site_id))
    }
    case 'PATCH /equipment/:id': {
      const u = currentUser(token); need(u, 'equipment.manage')
      const e = db!.equipment.find((x: any) => x.id === Number(id))
      if (!e || !inScope(u, e.site_id)) throw new ApiError(404, 'Equipment not found.')
      if (!['active', 'maintenance', 'out_of_service'].includes(body.status)) throw new ApiError(422, 'Choose a valid status.')
      e.status = body.status
      audit(u, `${e.name} status → ${body.status}`)
      return e
    }

    // ----- incidents -----
    case 'GET /incidents': {
      const u = currentUser(token)
      need(u, 'incident.view_own')
      let list = db!.incidents.filter((i: any) => canSeeIncident(u, i))
      if (query.mine) list = list.filter((i: any) => i.reporter_id === u.id)
      return list.sort((a: any, b: any) => b.reported_at.localeCompare(a.reported_at)).map(decorateIncident)
    }
    case 'GET /incidents/:id': {
      const u = currentUser(token)
      const inc = db!.incidents.find((i: any) => i.id === id)
      if (!inc || !canSeeIncident(u, inc)) throw new ApiError(404, 'This incident does not exist or you do not have access to it.')
      return decorateIncident(inc)
    }
    case 'POST /incidents': {
      const u = currentUser(token); need(u, 'incident.create')
      const errs = validateIncident(body)
      if (body.site_id && !inScope(u, Number(body.site_id))) errs.site_id = 'You can only report for your assigned site.'
      if (!isValid(errs)) throw new ApiError(422, 'Check the highlighted fields.', errs)
      const num = db!.incidents.reduce((m: number, i: any) => Math.max(m, Number(i.id.slice(4))), 0) + 1
      const site = db!.sites.find((s: any) => s.id === Number(body.site_id))
      const gps = body.latitude !== null && body.longitude !== null
      const inc = { id: `INC-${String(num).padStart(4, '0')}`, title: body.title?.trim() || body.description.trim().split(/[.!?]/)[0].slice(0, 60),
        site_id: site.id, site_name: site.name, severity: body.severity, type: body.type, status: 'reported',
        reporter_id: u.id, reporter_name: u.full_name, occurred_at: body.when, reported_at: nowIso(),
        latitude: gps ? body.latitude : site.latitude, longitude: gps ? body.longitude : site.longitude, accuracy_m: gps ? Math.round(body.accuracy ?? 0) : null,
        location_source: gps ? (body.location_source || 'gps') : 'site', description: body.description.trim(), equipment_id: body.equipment_id ? Number(body.equipment_id) : null,
        actions: [], activity: [{ at: nowIso(), by: u.full_name, text: gps ? 'Reported with location' : 'Reported (approximate location: site center)', status: 'reported' }], reviewer_name: null }
      db!.incidents.push(inc)
      const urgent = ['high', 'critical'].includes(inc.severity)
      notify(usersWhere((x) => x.id !== u.id && inScope(x, inc.site_id) && (perms(x).includes('incident.update_status') || (urgent && (x.role === 'admin' || x.role === 'supervisor')))),
        `${urgent ? 'URGENT – ' : ''}New ${inc.severity} incident at ${inc.site_name}: ${inc.title} (${inc.id})`, `/incidents/${inc.id}`)
      return decorateIncident(inc)
    }
    case 'PATCH /incidents/:id/status': {
      const u = currentUser(token); need(u, 'incident.update_status')
      const inc = db!.incidents.find((i: any) => i.id === id)
      if (!inc || !canSeeIncident(u, inc)) throw new ApiError(404, 'Incident not found.')
      const openActions = inc.actions.filter((a: any) => !a.done_at).length
      const errs = validateStatusChange(body, { current: inc.status, openActions })
      if (body.status === 'closed') need(u, 'incident.close')
      if (body.status === 'in_progress' && inc.actions.length === 0) errs.status = 'Add at least one corrective action first.'
      if (body.status === inc.status) errs.status = 'The incident already has this status.'
      if (!isValid(errs)) throw new ApiError(422, 'Check the highlighted fields.', errs)
      inc.status = body.status
      if (body.status === 'under_review') inc.reviewer_name = u.full_name
      inc.activity.push({ at: nowIso(), by: u.full_name, text: `${STATUS_LABEL[body.status]}: ${body.note.trim()}`, status: body.status })
      notify([inc.reporter_id].filter((x) => x !== u.id), `${inc.id} is now “${STATUS_LABEL[body.status]}”`, `/incidents/${inc.id}`)
      return decorateIncident(inc)
    }
    case 'POST /incidents/:id/actions': {
      const u = currentUser(token); need(u, 'incident.assign_action')
      const inc = db!.incidents.find((i: any) => i.id === id)
      if (!inc || !canSeeIncident(u, inc)) throw new ApiError(404, 'Incident not found.')
      if (['closed', 'rejected'].includes(inc.status)) throw new ApiError(422, 'This incident is closed.')
      const errs = validateAction(body)
      if (!isValid(errs)) throw new ApiError(422, 'Check the highlighted fields.', errs)
      const allActions = db!.incidents.flatMap((i: any) => i.actions)
      const assignee = body.assignee_id ? db!.users.find((x: any) => x.id === Number(body.assignee_id)) : null
      const a = { id: nextId(allActions), task: body.task.trim(), assignee_id: assignee?.id ?? null, assignee_name: assignee?.full_name ?? body.assignee.trim(), due: body.due, done_at: null, done_note: null }
      inc.actions.push(a)
      const notes = [`Corrective action added: ${a.task} (${a.assignee_name}, due ${new Date(a.due + 'T00:00:00').toLocaleDateString('en-US', { month: 'short', day: 'numeric' })})`]
      if (['reported', 'under_review'].includes(inc.status)) {
        inc.status = 'in_progress'; inc.reviewer_name ??= u.full_name
        notes.push('Status → Action in progress')
        notify([inc.reporter_id].filter((x) => x !== u.id), `${inc.id} is now “Action in progress”`, `/incidents/${inc.id}`)
      }
      const eq = inc.equipment_id ? db!.equipment.find((e: any) => e.id === inc.equipment_id) : null
      if (eq && inc.type === 'Equipment failure' && eq.status === 'active') { eq.status = 'maintenance'; notes.push(`${eq.name} set to Maintenance`) }
      inc.activity.push({ at: nowIso(), by: u.full_name, text: notes.join('. '), status: inc.status })
      if (assignee && assignee.id !== u.id) notify([assignee.id], `Action assigned to you on ${inc.id}: ${a.task}`, `/incidents/${inc.id}`)
      return decorateIncident(inc)
    }
    case 'PATCH /incidents/:id/actions/:id': {
      // PATCH /incidents/:incidentId/actions/:actionId
      const u = currentUser(token)
      const inc = db!.incidents.find((i: any) => i.id === id)
      if (!inc || !canSeeIncident(u, inc)) throw new ApiError(404, 'Incident not found.')
      const a = inc.actions.find((x: any) => x.id === Number(seg[3]))
      if (!a) throw new ApiError(404, 'Action not found.')
      const mine = a.assignee_id === u.id && perms(u).includes('incident.complete_action')
      if (!mine && !perms(u).includes('incident.assign_action')) throw new ApiError(403, 'Only the person assigned or a Safety Officer can complete this action.')
      if (String(body.note || '').trim().length < 5) throw new ApiError(422, 'Check the highlighted fields.', { note: 'Add a short note about what was done.' })
      a.done_at = nowIso(); a.done_note = body.note.trim()
      inc.activity.push({ at: nowIso(), by: u.full_name, text: `Action done: ${a.task} – ${a.done_note}` })
      return decorateIncident(inc)
    }

    case 'GET /incidents/:id/assignees': {
      const u = currentUser(token); need(u, 'incident.assign_action')
      const inc = db!.incidents.find((i: any) => i.id === id)
      if (!inc || !canSeeIncident(u, inc)) throw new ApiError(404, 'Incident not found.')
      return db!.users.filter((x: any) => x.status === 'active' && inScope(x, inc.site_id) && perms(x).includes('incident.complete_action'))
        .map((x: any) => ({ id: x.id, full_name: x.full_name, role_label: roleLabel(x.role) }))
    }

    // ----- notifications -----
    case 'GET /notifications': { const u = currentUser(token); return db!.notifications.filter((n: any) => n.user_id === u.id).slice(0, 30) }
    case 'POST /notifications/read': {
      const u = currentUser(token)
      db!.notifications.forEach((n: any) => { if (n.user_id === u.id && (!body.id || n.id === body.id)) n.read = true })
      return true
    }

    // ----- shift, personnel, production, inspections -----
    case 'GET /shift': currentUser(token); return db!.shift
    case 'GET /personnel': {
      const u = currentUser(token); need(u, 'personnel.view')
      const date = query.date || todayStr()
      return db!.personnel_people.filter((p: any) => inScope(u, p.site_id)).map((p: any) => ({
        ...p, site_name: siteName(p.site_id), status: db!.attendance.find((a: any) => a.person_id === p.id && a.date === date)?.status ?? 'not_recorded' }))
    }
    case 'PATCH /attendance': {
      const u = currentUser(token); need(u, 'personnel.manage')
      const p = db!.personnel_people.find((x: any) => x.id === Number(body.person_id))
      if (!p || !inScope(u, p.site_id)) throw new ApiError(404, 'Person not found.')
      if (!['present', 'late', 'absent', 'off_shift'].includes(body.status)) throw new ApiError(422, 'Choose a valid status.')
      if (body.date > todayStr()) throw new ApiError(422, 'Attendance cannot be recorded for a future date.')
      const rec = db!.attendance.find((a: any) => a.person_id === p.id && a.date === body.date)
      if (rec) rec.status = body.status; else db!.attendance.push({ person_id: p.id, date: body.date, status: body.status })
      return true
    }
    case 'GET /production': {
      const u = currentUser(token); need(u, 'production.view')
      return db!.production.filter((r: any) => inScope(u, r.site_id)).map((r: any) => ({ ...r, site_name: siteName(r.site_id) })).sort((a: any, b: any) => b.date.localeCompare(a.date) || a.site_id - b.site_id)
    }
    case 'POST /production': {
      const u = currentUser(token); need(u, 'production.log')
      const errs = validateProduction(body)
      if (body.site_id && !inScope(u, Number(body.site_id))) errs.site_id = 'You can only log production for your sites.'
      if (isValid(errs) && db!.production.some((r: any) => r.date === body.date && r.site_id === Number(body.site_id) && r.shift === body.shift)) errs.shift = 'This shift is already logged for that site and date.'
      if (!isValid(errs)) throw new ApiError(422, 'Check the highlighted fields.', errs)
      const r = { id: nextId(db!.production), date: body.date, site_id: Number(body.site_id), shift: body.shift, ore_t: Number(body.ore_t), waste_t: Number(body.waste_t), notes: String(body.notes || '').trim(), logged_by: u.full_name }
      db!.production.push(r)
      return { ...r, site_name: siteName(r.site_id) }
    }
    case 'GET /inspections': {
      const u = currentUser(token); need(u, 'inspection.view')
      const eqIds = db!.equipment.filter((e: any) => inScope(u, e.site_id)).map((e: any) => e.id)
      return db!.inspections.filter((r: any) => eqIds.includes(r.equipment_id)).map((r: any) => ({ ...r, equipment_name: db!.equipment.find((e: any) => e.id === r.equipment_id)?.name }))
        .sort((a: any, b: any) => b.date.localeCompare(a.date) || b.id - a.id)
    }
    case 'POST /inspections': {
      const u = currentUser(token); need(u, 'inspection.record')
      const errs = validateInspection(body)
      const eq = db!.equipment.find((e: any) => e.id === Number(body.equipment_id))
      if (eq && !inScope(u, eq.site_id)) errs.equipment_id = 'You can only inspect equipment at your sites.'
      if (!isValid(errs)) throw new ApiError(422, 'Check the highlighted fields.', errs)
      const result = Object.values(body.checks).includes('fail') ? 'fail' : 'pass'
      const r = { id: nextId(db!.inspections), equipment_id: eq.id, date: body.date, inspector: u.full_name, checks: body.checks, result, notes: String(body.notes || '').trim() }
      db!.inspections.push(r)
      eq.last_inspection = body.date > eq.last_inspection ? body.date : eq.last_inspection
      if (result === 'fail' && eq.status !== 'maintenance') { eq.status = 'maintenance'; audit(u, `${eq.name} failed inspection; set to Maintenance`) }
      if (result === 'pass' && eq.status === 'maintenance') { eq.status = 'active'; audit(u, `${eq.name} passed inspection; back to Active`) }
      return { ...r, equipment_name: eq.name }
    }
  }
  throw new ApiError(404, `No mock endpoint for ${route}`)
}

export function resetMockData() { localStorage.removeItem(DB_KEY); db = null }