export type Errors = Record<string, string>

export const isValid = (errors: Errors) => Object.keys(errors).length === 0

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/
const NAME = /^[A-Za-zÀ-ÿñÑ.\- ]{2,80}$/
const EMPLOYEE_ID = /^MT-\d{4}-\d{4}$/
const MOBILE = /^09\d{9}$/
const PASSWORD = /^(?=.*[A-Za-z])(?=.*\d).{8,}$/

export function validateLogin(f: { email: string; password: string }): Errors {
  const e: Errors = {}
  if (!f.email.trim()) e.email = 'Please enter your email.'
  else if (!EMAIL.test(f.email.trim())) e.email = 'Enter a valid email.'
  if (!f.password) e.password = 'Please enter your password.'
  return e
}

export interface RegisterForm {
  full_name: string; employee_id: string; email: string; phone: string
  site_id: string | number | ''; position: string; password: string; confirm: string; consent: boolean
}

export function validateRegister(f: RegisterForm): Errors {
  const e: Errors = {}
  const name = f.full_name.trim()
  if (!name) e.full_name = 'Please enter your full name.'
  else if (!NAME.test(name)) e.full_name = 'Use 2–80 letters, spaces, periods or hyphens.'
  if (!f.employee_id.trim()) e.employee_id = 'Please enter your employee ID.'
  else if (!EMPLOYEE_ID.test(f.employee_id.trim())) e.employee_id = 'Use the format MT-2026-0001.'
  if (!f.email.trim()) e.email = 'Please enter your work email.'
  else if (!EMAIL.test(f.email.trim())) e.email = 'Enter a valid email.'
  const phone = f.phone.replace(/\s/g, '')
  if (phone && !MOBILE.test(phone)) e.phone = 'Enter an 11-digit number starting with 09.'
  if (!f.site_id) e.site_id = 'Please choose your site.'
  if (!f.position) e.position = 'Please choose your position.'
  if (!f.password) e.password = 'Please enter a password.'
  else if (!PASSWORD.test(f.password)) e.password = 'Use 8+ characters with a letter and a number.'
  if (!f.confirm) e.confirm = 'Please confirm your password.'
  else if (f.confirm !== f.password) e.confirm = 'Passwords do not match.'
  if (!f.consent) e.consent = 'Please accept the data-privacy notice.'
  return e
}

export interface IncidentForm {
  when: string; site_id: string | number | ''; severity: string; type: string; description: string
  latitude: number | null; longitude: number | null; accuracy: number | null
}

export function validateIncident(f: IncidentForm, now = new Date()): Errors {
  const e: Errors = {}
  if (!f.when) e.when = 'Please enter the date and time.'
  else if (new Date(f.when) > now) e.when = 'The date and time cannot be in the future.'
  if (!f.site_id) e.site_id = 'Please select a site.'
  if (!f.severity) e.severity = 'Please select a severity.'
  if (!f.type) e.type = 'Please select an incident type.'
  const d = f.description.trim()
  if (!d) e.description = 'Please describe what happened.'
  else if (d.length < 20) e.description = 'Please write at least 20 characters.'
  if (f.latitude !== null || f.longitude !== null) {
    if (f.latitude === null || f.latitude < -90 || f.latitude > 90 || f.longitude === null || f.longitude < -180 || f.longitude > 180) {
      e.location = 'The location is not valid. Try again or drop the pin.'
    } else if (f.accuracy !== null && f.accuracy > 100) {
      e.location = `Location is not accurate (±${Math.round(f.accuracy)} m). Try again or drop the pin.`
    }
  }
  return e
}

export function validateStatusChange(f: { status: string; note: string }, ctx: { current: string; openActions: number }): Errors {
  const e: Errors = {}
  if (!f.status) e.status = 'Choose a status.'
  else if (f.status === 'resolved' && ctx.openActions > 0) e.status = 'All corrective actions must be done before you mark this Resolved.'
  else if (f.status === 'closed' && ctx.current !== 'resolved') e.status = 'Only a resolved incident can be closed.'
  if (f.note.trim().length < 5) e.note = 'Add a short note for the record.'
  return e
}

export function validateAction(f: { task: string; assignee: string; due: string }, today = new Date()): Errors {
  const e: Errors = {}
  if (!f.task.trim()) e.task = 'Add what needs to be done.'
  if (!f.assignee.trim()) e.assignee = 'Choose who is responsible.'
  if (!f.due) e.due = 'Choose a due date.'
  else {
    const start = new Date(today); start.setHours(0, 0, 0, 0)
    if (new Date(f.due + 'T23:59:59') < start) e.due = 'The due date cannot be in the past.'
  }
  return e
}

export function validateAccess(f: { role: string; site_ids: (string | number)[] }): Errors {
  const e: Errors = {}
  if (!f.role) e.role = 'Choose a role.'
  if (!f.site_ids.length) e.site_ids = 'Choose at least one site.'
  return e
}

export function validateProduction(f: { date: string; site_id: string | number | ''; shift: string; ore_t: string | number; waste_t: string | number }, today = new Date()): Errors {
  const e: Errors = {}
  if (!f.date) e.date = 'Please choose the date.'
  else if (new Date(f.date + 'T00:00:00') > today) e.date = 'The date cannot be in the future.'
  if (!f.site_id) e.site_id = 'Please select a site.'
  if (!f.shift) e.shift = 'Please select a shift.'
  const ore = Number(f.ore_t), waste = Number(f.waste_t)
  if (f.ore_t === '' || Number.isNaN(ore)) e.ore_t = 'Enter the ore tonnage.'
  else if (ore < 0 || ore > 20000) e.ore_t = 'Enter a number from 0 to 20,000.'
  if (f.waste_t === '' || Number.isNaN(waste)) e.waste_t = 'Enter the waste tonnage.'
  else if (waste < 0 || waste > 50000) e.waste_t = 'Enter a number from 0 to 50,000.'
  return e
}

export function validateInspection(f: { equipment_id: string | number | ''; date: string; checks: Record<string, string> }, today = new Date()): Errors {
  const e: Errors = {}
  if (!f.equipment_id) e.equipment_id = 'Please select the equipment.'
  if (!f.date) e.date = 'Please choose the date.'
  else if (new Date(f.date + 'T00:00:00') > today) e.date = 'The date cannot be in the future.'
  if (Object.values(f.checks).some((v) => !v)) e.checks = 'Mark every checklist item as Pass or Fail.'
  return e
}

export function validatePassword(f: { current: string; password: string; confirm: string }): Errors {
  const e: Errors = {}
  if (!f.current) e.current = 'Enter your current password.'
  if (!PASSWORD.test(f.password)) e.password = 'Use 8+ characters with a letter and a number.'
  if (f.confirm !== f.password) e.confirm = 'Passwords do not match.'
  return e
}