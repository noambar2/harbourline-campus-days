import { watchEffect } from 'vue'
import { SCHOOL_ACTIVE, SCHOOL_NEW, state, type OfficeTab } from '@/store'

/**
 * Deep links, so anyone sharing a link can point at one screen:
 *   #students #dates #insts                 office tabs
 *   #placement #placement/inst #placement/date #placement/students
 *   #school #school-new                     the school view
 * The hash is kept in sync while the user clicks around.
 */

const TABS: OfficeTab[] = ['students', 'dates', 'insts', 'placement']
const PL_VIEWS = { inst: 'inst', date: 'date', students: 'students' } as const

function apply(hash: string) {
  const [head, sub] = hash.replace(/^#\/?/, '').split('/')
  if (!head) return
  if (head === 'school' || head === 'school-new') {
    state.role = 'school'
    state.schoolId = head === 'school-new' ? SCHOOL_NEW : SCHOOL_ACTIVE
    return
  }
  if (!(TABS as string[]).includes(head)) return
  state.role = 'office'
  state.tab = head as OfficeTab
  if (head === 'placement' && sub && sub in PL_VIEWS) state.plView = PL_VIEWS[sub as keyof typeof PL_VIEWS]
}

const current = () => {
  if (state.role === 'school') return state.schoolId === SCHOOL_NEW ? '#school-new' : '#school'
  return state.tab === 'placement' ? '#placement/' + state.plView : '#' + state.tab
}

export function initHashRoute() {
  apply(location.hash)
  addEventListener('hashchange', () => apply(location.hash))
  // replaceState, not the hash itself, so clicking around doesn't fill the back history
  watchEffect(() => {
    const h = current()
    if (location.hash !== h) history.replaceState(null, '', location.pathname + location.search + h)
  })
}
