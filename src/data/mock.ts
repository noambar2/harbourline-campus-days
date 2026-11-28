import type { Inst, PickedDate, Special, Student } from '@/types'

const FN = ['Olivia', 'Jack', 'Charlotte', 'Noah', 'Mia', 'William', 'Isla', 'Oliver', 'Ava', 'Thomas', 'Grace', 'Lucas', 'Chloe', 'Henry', 'Zoe', 'Liam', 'Ruby', 'Ethan', 'Sophie', 'Leo']
const LN = ['Smith', 'Nguyen', 'Williams', 'Brown', 'Wilson', 'Taylor', 'Kelly', 'Chen', 'Martin', 'Anderson', 'Patel', 'Walker', 'Murphy', 'Thompson', 'Ryan', 'Singh', "O'Brien", 'Campbell']
const PRE = ['0412', '0423', '0438', '0401', '0455']
const MOCK_AGE_17_DATES = ['16/04/2027', '04/05/2027', '20/05/2027', '06/06/2027', '21/06/2027', '09/07/2027', '26/07/2027', '11/08/2027']

/** Fake but stable students: `bog` in Year 12 and `tz` in Year 11. FN alternates female/male names. */
function gen(inst: string, bog: number, tz: number, k: number): Student[] {
  const out: Student[] = []
  const n = bog + tz
  for (let i = 0; i < n; i++) {
    const sid = String(300000000 + (((k * 1000 + i + 1) * 48271) % 600000000))
    const ph = String(100000 + (((i + 3) * (k + 11) * 7331) % 900000))
    // St Clare's College is a girls' school
    const fi = inst === 'i3' ? ((i * 7 + k) % 10) * 2 : (i * 7 + k) % 20
    out.push({
      key: inst + '-' + i,
      tz: sid,
      fn: FN[fi],
      ln: LN[(i * 5 + k * 3) % 18],
      gender: fi % 2 ? 'm' : 'f',
      inst,
      cls: i < bog ? '12' : '11',
      num: String(1 + ((i + k) % 4)),
      age17Date: MOCK_AGE_17_DATES[(i + k) % MOCK_AGE_17_DATES.length],
      phone: PRE[(i + k) % 5] + ' ' + ph.slice(0, 3) + ' ' + ph.slice(3),
      note: '',
      dq: null,
    })
  }
  return out
}

export function mockStudents(): Student[] {
  const s = ([] as Student[]).concat(
    gen('i1', 60, 60, 1),
    gen('i2', 45, 45, 2),
    gen('i3', 35, 35, 3),
    gen('i4', 70, 40, 4),
    gen('i5', 26, 24, 5),
    gen('i6', 18, 22, 6),
    // big schools that can't fit a group in one day even with the tolerance, so they get split
    gen('i9', 150, 50, 7),
    gen('i10', 40, 160, 8),
  )
  s[0].note = 'Check travel details with the year-level coordinator'
  s[1].note = 'The school asked to update the phone number'
  s[2].note = 'Phone number needs updating with the school'
  s[4].note = 'Check the consent form is attached to the registration'
  s[6].note = 'Student asked to come with their class'
  s[8].note = 'Accessibility arrangements needed in advance'
  s[11].dq = { reason: 'Registered by another school (duplicate)', note: 'Also on the Hillcrest High School list', by: 'office', byName: 'Harbourline Future Students', at: '21/01/2027' }
  s[14].note = 'The school sent updated contact details'
  s[21].note = 'Confirm attendance before the placement'
  s[35].note = 'Sample note for checking the display'
  s[47].note = 'Arrange to arrive together with the class'
  s[83].note = 'The school asked for a back-up date if needed'
  s[128].note = 'The school asked to confirm parental consent was received'
  return s
}

export function mockSchoolStudents(seed = 9): Student[] {
  const s = gen('s' + seed, 6, 6, seed)
  s.forEach((x, i) => (x.cls = i % 2 ? '11' : '12'))
  s[3].tz = '31245678'
  s[7].phone = ''
  s[5].dq = { reason: 'Not in Year 11 or 12', note: '', by: 'office', byName: 'Harbourline Future Students', at: '02/02/2027' }
  s[2].note = 'Needs wheelchair access'
  s[9].note = 'Recently arrived, may need a Mandarin interpreter'
  return s
}

const S = (d: string): PickedDate => ({ d, by: 'school' })
const O = (d: string): PickedDate => ({ d, by: 'office', at: '21/01/2027' })

export function mockInsts(): Inst[] {
  return [
    { id: 'i1', name: 'Hillcrest High School', code: '440123', part: true, maxDates: { bog: 3, tz: 3 }, status: 'done', note: "We'd like students to visit in the morning only, as they have trial exams in the afternoons.", noteAt: '13/01/2027', upd: { by: 'office', at: '21/01/2027' }, dates: { bog: [S('2027-02-16'), S('2027-02-23'), O('2027-03-02')], tz: [S('2027-04-05'), S('2027-04-12'), S('2027-04-19')] } },
    { id: 'i2', name: 'Bayview Secondary College', code: '441087', part: true, maxDates: { bog: 3, tz: 3 }, status: 'done', note: '', upd: { by: 'school', at: '17/01/2027' }, dates: { bog: [S('2027-02-23'), S('2027-03-09'), S('2027-03-16')], tz: [S('2027-04-05'), S('2027-04-21'), S('2027-04-28')] } },
    { id: 'i3', name: "St Clare's College", code: '442310', part: true, maxDates: { bog: 3, tz: 3 }, status: 'done', note: 'Both year groups will travel together on one bus, so we would prefer the Year 11 and Year 12 dates to be in the same week.', noteAt: '19/01/2027', upd: { by: 'school', at: '19/01/2027' }, dates: { bog: [S('2027-02-18'), S('2027-02-23'), S('2027-03-11')], tz: [S('2027-04-12'), S('2027-04-21'), S('2027-05-05')] } },
    { id: 'i4', name: 'Seacliff High School', code: '443502', part: true, maxDates: { bog: 3, tz: 3 }, status: 'done', note: '', upd: { by: 'school', at: '20/01/2027' }, dates: { bog: [S('2027-03-25'), S('2027-03-09')], tz: [S('2027-04-07'), S('2027-04-28'), S('2027-05-10')] } },
    { id: 'i5', name: 'Ridgeway Secondary College', code: '444218', part: true, maxDates: { bog: 3, tz: 3 }, status: 'progress', note: '', upd: null, dates: { bog: [], tz: [] } },
    { id: 'i6', name: 'Kurrajong High School', code: '445731', part: true, maxDates: { bog: 3, tz: 3 }, status: 'progress', note: '', upd: null, dates: { bog: [], tz: [] } },
    { id: 'i7', name: "St Michael's College", code: '446095', part: false, maxDates: { bog: 3, tz: 3 }, status: 'none', note: '', upd: null, dates: { bog: [], tz: [] } },
    { id: 'i8', name: 'Greenvale High School', code: '447640', part: true, maxDates: { bog: 3, tz: 3 }, status: 'none', note: '', upd: null, dates: { bog: [], tz: [] } },
    { id: 'i9', name: 'Gilbert Park Secondary College', code: '447815', part: true, maxDates: { bog: 3, tz: 3 }, status: 'done', note: '', upd: { by: 'school', at: '22/01/2027' }, dates: { bog: [S('2027-03-01'), S('2027-03-03'), S('2027-03-17')], tz: [S('2027-04-26'), S('2027-05-03')] } },
    { id: 'i10', name: 'Heron Valley High School', code: '447932', part: true, maxDates: { bog: 3, tz: 3 }, status: 'done', note: '', upd: { by: 'school', at: '23/01/2027' }, dates: { bog: [S('2027-03-03')], tz: [S('2027-04-19'), S('2027-04-26'), S('2027-05-17')] } },
  ]
}

/** District institutions the office can add to its list. */
export function mockCatalog(): { name: string; code: string }[] {
  return [
    { name: 'Reedy Creek High School', code: '448112' },
    { name: 'Hadley Secondary College', code: '448239' },
    { name: "St Agnes' College", code: '448357' },
    { name: 'Glenhaven High School', code: '448461' },
    { name: "St Bede's College", code: '448578' },
    { name: 'Ashmore Secondary College', code: '448690' },
  ]
}

export const PREV_YEAR = '2026'
/** Codes of the institutions that took part in the previous year. */
export const PREV_YEAR_CODES = ['440123', '441087', '442310', '443502', '446095', '448239']

export function mockSpecials(): Special[] {
  return [
    { d: '2027-02-18', desc: 'Staff training day', quota: 0 },
    { d: '2027-03-09', desc: 'Open Day set-up — reduced activities', quota: 60 },
    { d: '2027-03-25', desc: 'Graduation ceremonies', quota: 0 },
    { d: '2027-04-13', desc: "Vice-Chancellor's campus visit", quota: 80 },
    { d: '2027-02-03', desc: "Faculty heads' conference", quota: 0 },
    { d: '2027-02-10', desc: 'Orientation Week — shortened program', quota: 90 },
    { d: '2027-02-25', desc: 'Systems maintenance', quota: 0 },
    { d: '2027-03-04', desc: 'Visiting delegation', quota: 70 },
    { d: '2027-03-08', desc: 'Careers expo — reduced activities', quota: 100 },
    { d: '2027-03-15', desc: 'Staff training', quota: 0 },
    { d: '2027-03-18', desc: 'Staff sports day', quota: 50 },
    { d: '2027-03-23', desc: 'Internal audit', quota: 80 },
    { d: '2027-04-01', desc: 'End of school term', quota: 0 },
    { d: '2027-04-06', desc: 'Academic staff seminar', quota: 60 },
    { d: '2027-04-15', desc: 'Visitor centre refurbishment', quota: 0 },
    { d: '2027-04-20', desc: 'Campus emergency drill', quota: 0 },
    { d: '2027-04-27', desc: 'Mid-semester exams', quota: 90 },
    { d: '2027-05-04', desc: 'Library open day — reduced activities', quota: 100 },
    { d: '2027-05-12', desc: 'University Council visit', quota: 70 },
    { d: '2027-05-19', desc: 'Team planning day', quota: 0 },
    { d: '2027-05-25', desc: 'Training on the new system', quota: 80 },
  ]
}
