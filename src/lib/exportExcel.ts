import * as XLSX from 'xlsx'
import type { Cls, Inst, Student } from '@/types'
import type { PlacementResult } from './placement'
import { REASON_LABEL, usePct } from './placement'
import { GROUP_LABEL, dayName, full } from './dates'
import { GENDER_LABEL, genderSplit } from './gender'

function exportSheet(rows: (string | number)[][], sheetName: string, fileName: string) {
  const wb = XLSX.utils.book_new()
  const ws = XLSX.utils.aoa_to_sheet(rows)
  ws['!autofilter'] = { ref: XLSX.utils.encode_range({ s: { r: 0, c: 0 }, e: { r: rows.length - 1, c: rows[0].length - 1 } }) }
  XLSX.utils.book_append_sheet(wb, ws, sheetName)
  XLSX.writeFile(wb, fileName)
}

export function exportStudents(students: Student[], insts: Inst[], cls?: Cls) {
  const instById = Object.fromEntries(insts.map(i => [i.id, i]))
  const rows: (string | number)[][] = [[
    'Student no.', 'First name', 'Last name', 'Gender', 'School', 'Year', 'Class', 'Phone', 'Notes', 'Status', 'Ineligibility reason',
  ]]

  students.filter(student => !cls || student.cls === cls).forEach(student => {
    rows.push([
      student.tz,
      student.fn,
      student.ln,
      student.gender ? GENDER_LABEL[student.gender] : '',
      instById[student.inst]?.name || '',
      student.cls,
      student.num,
      student.phone,
      student.note,
      student.dq ? 'Ineligible' : 'Active',
      student.dq?.reason || '',
    ])
  })

  const suffix = cls ? `_year_${cls}` : ''
  exportSheet(rows, cls ? `Year ${cls} students` : 'Students', `students${suffix}.xlsx`)
}

export function exportDates(insts: Inst[]) {
  const rows: (string | number)[][] = [['School', 'School code', 'Date', 'Day', 'Year group']]
  const groups = ['bog', 'tz'] as const
  const groupLabels = { bog: 'Year 12', tz: 'Year 11' } as const

  insts.forEach(inst => {
    groups
      .flatMap(group => inst.dates[group].map(date => ({ group, d: date.d })))
      .sort((a, b) => a.d.localeCompare(b.d) || groups.indexOf(a.group) - groups.indexOf(b.group))
      .forEach(x => rows.push([inst.name, inst.code, full(x.d), dayName(x.d), groupLabels[x.group]]))
  })

  exportSheet(rows, 'Dates', 'school_dates.xlsx')
}

export function exportInstitutions(insts: Inst[], students: Student[]) {
  const rows: (string | number)[][] = [['School', 'School code', 'Active students', 'Status', 'In Campus Days', 'School note']]
  const statuses = { done: 'Finished', progress: 'In progress', none: 'Not started' } as const

  insts.forEach(inst => {
    const activeCount = students.filter(student => student.inst === inst.id && !student.dq).length
    rows.push([
      inst.name,
      inst.code,
      activeCount,
      inst.part ? statuses[inst.status] : 'Not participating',
      inst.part ? 'Yes' : 'No',
      inst.note,
    ])
  })

  exportSheet(rows, 'Schools', 'partner_schools.xlsx')
}

/**
 * Three sheets (the current view's sheet first):
 *  1. "Chosen dates": one row per school × year group × chosen date (and a row
 *     for every school year group that got no date at all).
 *  2. "Student lists": every student with the date they were placed on, and the
 *     waitlisted students at the bottom with the reason.
 *  3. "Summary by date": one row per day: counts, quota, usage and schools.
 */
/** Narrows the placement export to what the current view shows. */
export interface PlacementExportScope {
  inst?: Set<string>
  day?: Set<string>
  stu?: Set<string>
  /** The sheet of this view comes first, so the file opens on it. */
  view?: 'inst' | 'date' | 'students'
}

export function exportPlacement(res: PlacementResult, insts: Inst[], scope: PlacementExportScope = {}, fileName = 'campus_days_placement.xlsx') {
  const instById = Object.fromEntries(insts.map(i => [i.id, i]))
  const keep = (s: Student, inst: string, day: string | null) =>
    (!scope.stu || scope.stu.has(s.key)) && (!scope.inst || scope.inst.has(inst)) && (!scope.day || (!!day && scope.day.has(day)))

  // sheet 1
  const datesRows: (string | number)[][] = [['School', 'School code', 'Year group', 'Date', 'Day', 'Students', 'Daily quota', 'Day total']]
  const dayTotal = Object.fromEntries(res.days.map(d => [d.d, d]))
  insts.filter(i => i.part).forEach(i => {
    ;(['bog', 'tz'] as const).forEach(g => {
      const picks = res.byInst[i.id]?.[g] || []
      picks.forEach(p => {
        const n = dayTotal[p.d].units.filter(u => u.inst === i.id && u.group === g).flatMap(u => u.students).filter(s => keep(s, i.id, p.d)).length
        if (n) datesRows.push([i.name, i.code, GROUP_LABEL[g], full(p.d), dayName(p.d), n, dayTotal[p.d].capacity, dayTotal[p.d].total])
      })
      const col = res.collected.filter(c => c.student.inst === i.id && c.group === g && keep(c.student, i.id, null))
      if (col.length) datesRows.push([i.name, i.code, GROUP_LABEL[g], picks.length ? 'Waitlist' : 'No date found', REASON_LABEL[col[0].reason], col.length, '', ''])
    })
  })

  // sheet 2
  const head = ['Date', 'Day', 'School', 'School code', 'Year group', 'Student no.', 'First name', 'Last name', 'Gender', 'Year', 'Class', 'Phone', 'Note']
  const g = (s: { gender?: 'm' | 'f' }) => (s.gender ? GENDER_LABEL[s.gender] : '')
  const stuRows: (string | number)[][] = [head]
  res.days.forEach(day => day.units.forEach(u => {
    const inst = instById[u.inst]
    u.students.filter(s => keep(s, u.inst, day.d)).forEach(s => stuRows.push([full(day.d), dayName(day.d), inst.name, inst.code, GROUP_LABEL[u.group], s.tz, s.fn, s.ln, g(s), s.cls, s.num, s.phone, s.note]))
  }))
  res.collected.filter(c => keep(c.student, c.student.inst, null)).forEach(c => {
    const inst = instById[c.student.inst]
    const s = c.student
    stuRows.push(['Waitlist', '', inst.name, inst.code, GROUP_LABEL[c.group], s.tz, s.fn, s.ln, g(s), s.cls, s.num, s.phone, REASON_LABEL[c.reason]])
  })

  // sheet 3
  const sumRows: (string | number)[][] = [['Date', 'Day', 'Year groups', 'Students', 'Boys', 'Girls', 'Daily quota', 'Quota used %', 'Over quota', 'Schools']]
  res.days.forEach(day => {
    const units = day.units.map(u => ({ ...u, students: u.students.filter(s => keep(s, u.inst, day.d)) })).filter(u => u.students.length)
    if (!units.length) return
    const all = units.flatMap(u => u.students)
    const { m, f } = genderSplit(all)
    const types = (['bog', 'tz'] as const).filter(g => units.some(u => u.group === g)).map(g => GROUP_LABEL[g]).join(', ')
    const over = day.total > day.capacity ? day.total - day.capacity : ''
    const names = units.map(u => instById[u.inst].name + ' · ' + GROUP_LABEL[u.group] + ' · ' + u.students.length).join(', ')
    sumRows.push([full(day.d), dayName(day.d), types, all.length, m, f, day.capacity, usePct(day), over, names])
  })

  const wb = XLSX.utils.book_new()
  const ws1 = XLSX.utils.aoa_to_sheet(datesRows)
  ws1['!cols'] = [28, 12, 12, 14, 26, 10, 12, 12].map(wch => ({ wch }))
  const ws2 = XLSX.utils.aoa_to_sheet(stuRows)
  ws2['!cols'] = [12, 7, 28, 11, 11, 13, 12, 12, 8, 6, 7, 14, 32].map(wch => ({ wch }))
  ws2['!autofilter'] = { ref: XLSX.utils.encode_range({ s: { r: 0, c: 0 }, e: { r: stuRows.length - 1, c: head.length - 1 } }) }
  const ws3 = XLSX.utils.aoa_to_sheet(sumRows)
  ws3['!cols'] = [12, 7, 18, 10, 8, 8, 12, 13, 11, 60].map(wch => ({ wch }))
  const sheets: Record<NonNullable<PlacementExportScope['view']>, [XLSX.WorkSheet, string]> = {
    inst: [ws1, 'Chosen dates'],
    date: [ws3, 'Summary by date'],
    students: [ws2, 'Student lists'],
  }
  const first = scope.view ?? 'inst'
  ;[first, ...(['inst', 'date', 'students'] as const).filter(v => v !== first)].forEach(v => XLSX.utils.book_append_sheet(wb, ...sheets[v]))
  XLSX.writeFile(wb, fileName)
}
