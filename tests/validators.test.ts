import { describe, it, expect } from 'vitest'
import { validateLogin, validateRegister, validateIncident, validateStatusChange, validateAction, validateAccess, validateProduction, validateInspection, validatePassword, isValid } from '../app/utils/validators'

const reg = { full_name: 'Mark A. Santos', employee_id: 'MT-2026-0153', email: 'mark@minetrack.ph', phone: '0917 555 0142', site_id: 1, position: 'Driller', password: 'safety2026', confirm: 'safety2026', consent: true }
const inc = { when: '2026-11-20T09:00', site_id: 1, severity: 'high', type: 'Equipment failure', description: 'Hydraulic hose leaking on the boom.', latitude: null, longitude: null, accuracy: null }
const NOW = new Date('2026-11-24T15:00:00')

describe('login', () => {
  it('needs an email and password', () => expect(validateLogin({ email: '', password: '' })).toEqual({ email: 'Please enter your email.', password: 'Please enter your password.' }))
  it('checks the email format', () => expect(validateLogin({ email: 'grace@', password: 'x' }).email).toBe('Enter a valid email.'))
  it('accepts a valid login', () => expect(isValid(validateLogin({ email: 'grace@minetrack.ph', password: 'x' }))).toBe(true))
})

describe('registration', () => {
  it('accepts a complete form', () => expect(validateRegister(reg)).toEqual({}))
  it('checks the employee ID format', () => expect(validateRegister({ ...reg, employee_id: '2026-153' }).employee_id).toBe('Use the format MT-2026-0001.'))
  it('checks the mobile number', () => expect(validateRegister({ ...reg, phone: '12345' }).phone).toBe('Enter an 11-digit number starting with 09.'))
  it('allows an empty mobile number', () => expect(validateRegister({ ...reg, phone: '' }).phone).toBeUndefined())
  it('needs a strong password', () => expect(validateRegister({ ...reg, password: 'password', confirm: 'password' }).password).toBe('Use 8+ characters with a letter and a number.'))
  it('needs matching passwords', () => expect(validateRegister({ ...reg, confirm: 'other2026' }).confirm).toBe('Passwords do not match.'))
  it('needs data-privacy consent', () => expect(validateRegister({ ...reg, consent: false }).consent).toBe('Please accept the data-privacy notice.'))
})

describe('incident report', () => {
  it('accepts a valid report', () => expect(validateIncident(inc, NOW)).toEqual({}))
  it('rejects a future date', () => expect(validateIncident({ ...inc, when: '2026-12-01T09:00' }, NOW).when).toBe('The date and time cannot be in the future.'))
  it('needs 20 characters after trimming', () => expect(validateIncident({ ...inc, description: '   short text   ' }, NOW).description).toBe('Please write at least 20 characters.'))
  it('rejects spaces only', () => expect(validateIncident({ ...inc, description: '        ' }, NOW).description).toBe('Please describe what happened.'))
  it('rejects impossible coordinates', () => expect(validateIncident({ ...inc, latitude: 95, longitude: 125, accuracy: 5 }, NOW).location).toMatch(/not valid/))
  it('warns about poor GPS accuracy', () => expect(validateIncident({ ...inc, latitude: 8.98, longitude: 125.61, accuracy: 150 }, NOW).location).toBe('Location is not accurate (±150 m). Try again or drop the pin.'))
})

describe('taking action', () => {
  it('blocks Resolved while actions are open', () => expect(validateStatusChange({ status: 'resolved', note: 'Hose replaced' }, { current: 'in_progress', openActions: 1 }).status).toBe('All corrective actions must be done before you mark this Resolved.'))
  it('allows Resolved when all actions are done', () => expect(validateStatusChange({ status: 'resolved', note: 'Hose replaced' }, { current: 'in_progress', openActions: 0 })).toEqual({}))
  it('allows Closed only after Resolved', () => expect(validateStatusChange({ status: 'closed', note: 'Checked on site' }, { current: 'in_progress', openActions: 0 }).status).toBe('Only a resolved incident can be closed.'))
  it('needs a note', () => expect(validateStatusChange({ status: 'under_review', note: '' }, { current: 'reported', openActions: 0 }).note).toBe('Add a short note for the record.'))
  it('rejects a due date in the past', () => expect(validateAction({ task: 'Replace hose', assignee: 'Maintenance team', due: '2026-11-20' }, NOW).due).toBe('The due date cannot be in the past.'))
  it('accepts a due date today', () => expect(validateAction({ task: 'Replace hose', assignee: 'Maintenance team', due: '2026-11-24' }, NOW)).toEqual({}))
})

describe('other forms', () => {
  it('access needs a role and a site', () => expect(validateAccess({ role: '', site_ids: [] })).toEqual({ role: 'Choose a role.', site_ids: 'Choose at least one site.' }))
  it('production rejects negative tonnage', () => expect(validateProduction({ date: '2026-11-24', site_id: 1, shift: 'Morning', ore_t: -5, waste_t: 10 }, NOW).ore_t).toBe('Enter a number from 0 to 20,000.'))
  it('inspection needs every checklist item', () => expect(validateInspection({ equipment_id: 1, date: '2026-11-24', checks: { brakes: 'pass', lights: '' } }, NOW).checks).toBe('Mark every checklist item as Pass or Fail.'))
  it('password change needs a match', () => expect(validatePassword({ current: 'a', password: 'newpass2026', confirm: 'newpass2027' }).confirm).toBe('Passwords do not match.'))
})