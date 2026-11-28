<script setup lang="ts">
import { computed, ref } from 'vue'
import { instById, matches, partInsts, showPlacedStudents, showPlacementDates, showPlacementInsts, state } from '@/store'
import { GROUP_LABEL, dayLabel, full, dayName } from '@/lib/dates'
import { LOW_USE_PCT, REASON_LABEL, REASON_SHORT, isSplit, usePct, type CollectReason } from '@/lib/placement'
import { GENDER_LABEL, genderSplit, splitText } from '@/lib/gender'
import { exportPlacement, type PlacementExportScope } from '@/lib/exportExcel'
import Icon from '@/components/Icon.vue'
import HoverTip from '@/components/HoverTip.vue'
import MultiSelectDropdown from '@/components/MultiSelectDropdown.vue'
import SortableHeader from '@/components/SortableHeader.vue'
import type { Group, Student } from '@/types'

const props = defineProps<{ q: string; fOpen: boolean }>()
const emit = defineEmits<{ openFilters: [] }>()

const GROUPS: Group[] = ['bog', 'tz']
/** Opens the students list filtered, with the filter panel open so the user sees why. */
const go = (f: Parameters<typeof showPlacedStudents>[0]) => {
  showPlacedStudents(f)
  emit('openFilters')
}

const res = computed(() => state.placement)

const q = computed(() => props.q.trim())
const stuMatch = (s: Student) => !q.value || matches(s.tz + ' ' + s.fn + ' ' + s.ln, q.value)
const instMatch = (id: string) => !q.value || matches(instById.value[id].name + ' ' + instById.value[id].code, q.value)

const kpi = computed(() => ({ days: res.value?.days.length ?? 0, total: res.value?.totalCount ?? 0 }))

// --- by institution ---
const instRows = computed(() => {
  const r = res.value
  if (!r) return []
  return partInsts.value
    .map(i => {
      const groups = (['bog', 'tz'] as Group[]).map(g => {
        const picks = r.byInst[i.id]?.[g] || []
        const col = r.collected.filter(c => c.student.inst === i.id && c.group === g)
        const lists = picks.map(p => {
          const day = r.days.find(d => d.d === p.d)!
          const students = day.units.filter(u => u.inst === i.id && u.group === g).flatMap(u => u.students)
          return { d: p.d, count: p.count, students }
        })
        return { g, picks, col, lists }
      })
      const colN = groups.reduce((a, g) => a + g.col.length, 0)
      const hasStudents = groups.some(g => g.picks.length || g.col.length)
      const matchStu = q.value && groups.some(g => g.lists.some(l => l.students.some(stuMatch)) || g.col.some(c => stuMatch(c.student)))
      const placedN = groups.reduce((a, g) => a + g.picks.reduce((b, p) => b + p.count, 0), 0)
      // not in the placement at all, but listed so the office sees why
      const notDone = i.status !== 'done'
      const fi = state.plInstFilters
      const passF =
        (!fi.inst.length || fi.inst.includes(i.id)) &&
        (!fi.state.length || fi.state.includes(notDone ? 'notdone' : !placedN ? 'none' : colN ? 'partial' : 'full')) &&
        (!fi.split.length || fi.split.includes(isSplit(r, i.id) ? 'yes' : 'no'))
      return { i, groups, colN, notDone, hasStudents: hasStudents || notDone, show: (instMatch(i.id) || matchStu) && passF }
    })
    .filter(x => x.hasStudents && x.show)
    .sort((a, b) => Number(a.notDone) - Number(b.notDone))
})

// --- by date ---
const dateRows = computed(() => {
  const r = res.value
  if (!r) return []
  return r.days
    .map(d => {
      const insts = d.units.map(u => ({ ...u, name: instById.value[u.inst].name }))
      const show = !q.value || insts.some(u => instMatch(u.inst) || u.students.some(stuMatch)) || full(d.d).includes(q.value)
      const pct = usePct(d)
      const fd = state.plDateFilters
      const passF =
        (!fd.group.length || insts.some(u => fd.group.includes(u.group))) &&
        (!fd.use.length || fd.use.includes(useLevel(pct))) &&
        (!fd.limited.length || fd.limited.includes(d.limited ? 'yes' : 'no')) &&
        (!fd.inst.length || insts.some(u => fd.inst.includes(u.inst)))
      return { ...d, insts, pct, show: show && passF }
    })
    .filter(d => d.show)
})

// --- students (placed + waitlist) ---
interface StuRow { s: Student; group: Group; d: string | null; reason: CollectReason | null }
const f = computed(() => state.plFilters)
const instOrder = computed(() => Object.fromEntries(partInsts.value.map((i, k) => [i.id, k])) as Record<string, number>)
const allStudents = computed<StuRow[]>(() => {
  const r = res.value
  if (!r) return []
  return [
    ...r.days.flatMap(day => day.units.flatMap(u => u.students.map(s => ({ s, group: u.group, d: day.d, reason: null })))),
    ...r.collected.map(c => ({ s: c.student, group: c.group, d: null, reason: c.reason })),
  ]
})
const instFilterOptions = computed(() => partInsts.value.map(i => ({ value: i.id, label: i.name })))
const groupFilterOptions = [...GROUPS.map(g => ({ value: g, label: GROUP_LABEL[g] })), { value: 'collect', label: 'Waitlist' }]
const dayFilterOptions = computed(() => (res.value?.days || []).map(d => ({ value: d.d, label: dayName(d.d) + ' ' + full(d.d) })))
const reasonFilterOptions = computed(() => [...new Set(res.value?.collected.map(c => c.reason))].map(r => ({ value: r, label: REASON_LABEL[r] })))
const reasonOn = computed(() => f.value.group.includes('collect'))
const clearFilters = () => showPlacedStudents()
// Readable summary of the active filters, shown above the list so a leftover filter is never missed.
const filterSummary = computed(() => {
  const x = f.value
  const parts: string[] = []
  if (x.inst.length) parts.push('School: ' + x.inst.map(id => instById.value[id]?.name).join(', '))
  if (x.group.length) parts.push('Year group: ' + x.group.map(g => (g === 'collect' ? 'Waitlist' : GROUP_LABEL[g as Group])).join(', '))
  if (x.day.length) parts.push('Date: ' + x.day.map(full).join(', '))
  if (x.gender.length) parts.push('Gender: ' + x.gender.map(g => GENDER_LABEL[g as 'm' | 'f']).join(', '))
  if (reasonOn.value && x.reason.length) parts.push('Reason: ' + x.reason.map(r => REASON_SHORT[r as CollectReason]).join(', '))
  return parts
})

// --- filters of the institution and date views ---
type Opt = { value: string; label: string }
const instStateOptions: Opt[] = [{ value: 'full', label: 'Fully placed' }, { value: 'partial', label: 'Partly placed' }, { value: 'none', label: 'Not placed' }, { value: 'notdone', label: 'Registration not finished' }]
const NOT_DONE_TIP = 'The school hasn’t finished registering, so it isn’t included in the placement'
const splitOptions: Opt[] = [{ value: 'yes', label: 'Split' }, { value: 'no', label: 'Not split' }]
const useOptions: Opt[] = [{ value: 'low', label: 'Low (under ' + LOW_USE_PCT + '%)' }, { value: 'normal', label: 'Normal' }, { value: 'full', label: 'Full (100%)' }, { value: 'over', label: 'Over the quota' }]
const limitedOptions: Opt[] = [{ value: 'yes', label: 'Yes' }, { value: 'no', label: 'No' }]
const dateGroupOptions: Opt[] = GROUPS.map(g => ({ value: g, label: GROUP_LABEL[g] }))
const useLevel = (pct: number) => (pct < LOW_USE_PCT ? 'low' : pct > 100 ? 'over' : pct === 100 ? 'full' : 'normal')
const labels = (opts: Opt[], vs: string[]) => vs.map(v => opts.find(o => o.value === v)?.label ?? v).join(', ')
const instNames = (ids: string[]) => ids.map(id => instById.value[id]?.name).join(', ')
const viewSummary = computed(() => {
  const parts: string[] = []
  if (state.plView === 'inst') {
    const x = state.plInstFilters
    if (x.inst.length) parts.push('School: ' + instNames(x.inst))
    if (x.state.length) parts.push('Placement: ' + labels(instStateOptions, x.state))
    if (x.split.length) parts.push('Split: ' + labels(splitOptions, x.split))
    return parts
  }
  if (state.plView === 'date') {
    const x = state.plDateFilters
    if (x.group.length) parts.push('Year group: ' + labels(dateGroupOptions, x.group))
    if (x.use.length) parts.push('Quota used: ' + labels(useOptions, x.use))
    if (x.limited.length) parts.push('Reduced quota: ' + labels(limitedOptions, x.limited))
    if (x.inst.length) parts.push('School: ' + instNames(x.inst))
    return parts
  }
  return filterSummary.value
})
const instFiltered = computed(() => Object.values(state.plInstFilters).some(v => v.length))
const dateFiltered = computed(() => Object.values(state.plDateFilters).some(v => v.length))
const clearView = () => (state.plView === 'inst' ? showPlacementInsts() : state.plView === 'date' ? showPlacementDates() : clearFilters())
// Export what the current view shows; returns whether a search or filter narrowed it.
defineExpose({
  exportData: () => {
    const r = res.value
    if (!r) return false
    const v = state.plView
    const scope: PlacementExportScope =
      v === 'students' ? { stu: new Set(stuRows.value.map(x => x.s.key)) } : v === 'date' ? { day: new Set(dateRows.value.map(d => d.d)) } : { inst: new Set(instRows.value.map(x => x.i.id)) }
    exportPlacement(r, state.insts, { ...scope, view: v })
    return !!q.value || viewSummary.value.length > 0
  },
})
// Group number = order of the date among all the dates the institution was invited to (1st date = 1, 2nd = 2…).
const groupNo = computed(() => {
  const m: Record<string, number> = {}
  Object.entries(res.value?.byInst ?? {}).forEach(([inst, by]) =>
    [...new Set(GROUPS.flatMap(g => by[g].map(p => p.d)))].sort().forEach((d, k) => (m[inst + d] = k + 1)),
  )
  return m
})
const groupNum = (r: StuRow) => groupNo.value[r.s.inst + r.d]

type SortKey = 'd' | 'inst' | 'ln' | 'age'
const sortKey = ref<SortKey | null>(null)
const sortDir = ref<'asc' | 'desc'>('asc')
const dateKey = (d?: string) => (d ? d.split('/').reverse().join('') : '')
// The waitlist has no date, so it sorts after every date.
const byKey: Record<SortKey, (a: StuRow, b: StuRow) => number> = {
  d: (a, b) => (a.d ?? '9999').localeCompare(b.d ?? '9999'),
  inst: (a, b) => instOrder.value[a.s.inst] - instOrder.value[b.s.inst],
  ln: (a, b) => a.s.ln.localeCompare(b.s.ln, 'en-AU') || a.s.fn.localeCompare(b.s.fn, 'en-AU'),
  age: (a, b) => dateKey(a.s.age17Date).localeCompare(dateKey(b.s.age17Date)),
}
const byDefault = (a: StuRow, b: StuRow) => byKey.d(a, b) || byKey.inst(a, b) || byKey.ln(a, b)
const compare = (a: StuRow, b: StuRow) => {
  if (!sortKey.value) return byDefault(a, b)
  const c = byKey[sortKey.value](a, b)
  return (sortDir.value === 'asc' ? c : -c) || byDefault(a, b)
}
const toggleSort = (key: SortKey) => {
  if (sortKey.value !== key) {
    sortKey.value = key
    sortDir.value = 'asc'
  } else if (sortDir.value === 'asc') sortDir.value = 'desc'
  else sortKey.value = null
}
const ariaSort = (key: SortKey) => (sortKey.value !== key ? 'none' : sortDir.value === 'asc' ? 'ascending' : 'descending')

const stuRows = computed(() =>
  allStudents.value
    .filter(r =>
      (stuMatch(r.s) || instMatch(r.s.inst)) &&
      (!f.value.inst.length || f.value.inst.includes(r.s.inst)) &&
      (!f.value.group.length || f.value.group.includes(r.d ? r.group : 'collect')) &&
      (!f.value.gender.length || f.value.gender.includes(r.s.gender ?? '')) &&
      (!f.value.day.length || (!!r.d && f.value.day.includes(r.d))) &&
      (!reasonOn.value || !f.value.reason.length || !r.reason || f.value.reason.includes(r.reason)))
    .sort(compare),
)
// --- by institution, table layout: one row per arrival group, plus one waitlist row per institution ---
const instLayout = ref<'compact' | 'table'>('compact')
interface InstTblRow { key: string; inst: string; type: Group | 'collect' | 'notdone'; d: string | null; no?: number; count: number | null; m: number | null; f: number | null; reasons?: string }
const instTable = computed<InstTblRow[]>(() =>
  instRows.value
    .flatMap((row): InstTblRow[] => {
      if (row.notDone) return [{ key: row.i.id + '-notdone', inst: row.i.id, type: 'notdone' as const, d: null, count: null, m: null, f: null }]
      const placed = row.groups.flatMap(g => g.lists.map(l => ({ key: row.i.id + g.g + l.d, inst: row.i.id, type: g.g, d: l.d, no: groupNo.value[row.i.id + l.d], count: l.count, ...genderSplit(l.students) })))
      const col = row.groups.flatMap(g => g.col)
      const reasons = [...new Set(col.map(c => REASON_LABEL[c.reason]))].join(' · ')
      return col.length ? [...placed, { key: row.i.id + '-collect', inst: row.i.id, type: 'collect' as const, d: null, count: col.length, ...genderSplit(col.map(c => c.student)), reasons }] : placed
    })
    .sort(tCompare),
)
type TSortKey = 'inst' | 'd' | 'type'
const tSortKey = ref<TSortKey | null>(null)
const tSortDir = ref<'asc' | 'desc'>('asc')
const typeIdx = (t: InstTblRow['type']) => (t === 'collect' ? GROUPS.length : t === 'notdone' ? GROUPS.length + 1 : GROUPS.indexOf(t))
const tByKey: Record<TSortKey, (a: InstTblRow, b: InstTblRow) => number> = {
  inst: (a, b) => instOrder.value[a.inst] - instOrder.value[b.inst],
  d: (a, b) => (a.d ?? '9999').localeCompare(b.d ?? '9999'),
  type: (a, b) => typeIdx(a.type) - typeIdx(b.type),
}
const tByDefault = (a: InstTblRow, b: InstTblRow) => tByKey.inst(a, b) || tByKey.d(a, b) || tByKey.type(a, b)
function tCompare(a: InstTblRow, b: InstTblRow) {
  // institutions outside the placement always stay at the end
  const out = Number(a.type === 'notdone') - Number(b.type === 'notdone')
  if (out) return out
  if (!tSortKey.value) return tByDefault(a, b)
  const c = tByKey[tSortKey.value](a, b)
  return (tSortDir.value === 'asc' ? c : -c) || tByDefault(a, b)
}
const tToggleSort = (key: TSortKey) => {
  if (tSortKey.value !== key) {
    tSortKey.value = key
    tSortDir.value = 'asc'
  } else if (tSortDir.value === 'asc') tSortDir.value = 'desc'
  else tSortKey.value = null
}
const tAriaSort = (key: TSortKey) => (tSortKey.value !== key ? 'none' : tSortDir.value === 'asc' ? 'ascending' : 'descending')
</script>

<template>
  <!-- empty -->
  <section v-if="!res" class="card fill-card" style="align-items: center; justify-content: center; padding: 40px; text-align: center; gap: 12px">
    <strong style="font-size: 18px">The placement hasn't been run yet</strong>
    <p style="margin: 0; max-width: 560px; font-size: 14.5px; line-height: 1.7; color: #6D6E8D">
      The algorithm takes every student and the dates each school chose, and gives each school the date that means as few campus days as possible with as many students as possible on each day, without going over the daily quota.
      A school can get more than one date if there isn't room for everyone on one day. Students without a date go on the waitlist.
    </p>
  </section>

  <template v-else>
    <div v-if="fOpen && state.plView === 'students'" class="card" style="flex-shrink: 0; display: flex; flex-wrap: wrap; align-items: flex-end; gap: 12px; padding: 14px 20px">
      <MultiSelectDropdown v-model="state.plFilters.inst" label="School" :options="instFilterOptions" style="flex: 1.4 1 200px" />
      <MultiSelectDropdown v-model="state.plFilters.group" label="Year group" :options="groupFilterOptions" style="flex: 1 1 150px" />
      <MultiSelectDropdown v-model="state.plFilters.gender" label="Gender" :options="[{ value: 'm', label: 'Male' }, { value: 'f', label: 'Female' }]" style="flex: 1 1 140px" />
      <MultiSelectDropdown v-model="state.plFilters.day" label="Campus day" :options="dayFilterOptions" style="flex: 1.2 1 190px" />
      <MultiSelectDropdown v-if="reasonOn" v-model="state.plFilters.reason" label="Waitlist reason" :options="reasonFilterOptions" style="flex: 1.2 1 190px" />
      <button class="btn btn-ghost" @click="clearFilters">Clear filters</button>
    </div>
    <div v-if="fOpen && state.plView === 'inst'" class="card" style="flex-shrink: 0; display: flex; flex-wrap: wrap; align-items: flex-end; gap: 12px; padding: 14px 20px">
      <MultiSelectDropdown v-model="state.plInstFilters.inst" label="School" :options="instFilterOptions" style="flex: 1.4 1 200px" />
      <MultiSelectDropdown v-model="state.plInstFilters.state" label="Placement" :options="instStateOptions" style="flex: 1 1 180px" />
      <MultiSelectDropdown v-model="state.plInstFilters.split" label="Split" :options="splitOptions" style="flex: 1 1 150px" />
      <button class="btn btn-ghost" @click="showPlacementInsts()">Clear filters</button>
    </div>
    <div v-if="fOpen && state.plView === 'date'" class="card" style="flex-shrink: 0; display: flex; flex-wrap: wrap; align-items: flex-end; gap: 12px; padding: 14px 20px">
      <MultiSelectDropdown v-model="state.plDateFilters.group" label="Year group" :options="dateGroupOptions" style="flex: 1 1 150px" />
      <MultiSelectDropdown v-model="state.plDateFilters.use" label="Quota used" :options="useOptions" style="flex: 1 1 180px" />
      <MultiSelectDropdown v-model="state.plDateFilters.limited" label="Reduced quota" :options="limitedOptions" style="flex: 1 1 150px" />
      <MultiSelectDropdown v-model="state.plDateFilters.inst" label="School" :options="instFilterOptions" style="flex: 1.4 1 200px" />
      <button class="btn btn-ghost" @click="showPlacementDates()">Clear filters</button>
    </div>

    <div class="card fill-card">
      <div class="card-h" style="flex-shrink: 0">
        <div class="seg-tabs" role="tablist" aria-label="Results view" style="box-shadow: none; background: #F5F5F7">
          <button class="seg-tab" role="tab" :aria-pressed="state.plView === 'inst'" :aria-selected="state.plView === 'inst'" @click="state.plView = 'inst'">By school<span v-if="instFiltered" class="f-badge" title="This view is filtered">Filtered</span></button>
          <button class="seg-tab" role="tab" :aria-pressed="state.plView === 'date'" :aria-selected="state.plView === 'date'" @click="state.plView = 'date'">By date <span class="cnt">({{ kpi.days }})</span><span v-if="dateFiltered" class="f-badge" title="This view is filtered">Filtered</span></button>
          <button class="seg-tab" role="tab" :aria-pressed="state.plView === 'students'" :aria-selected="state.plView === 'students'" @click="state.plView = 'students'">Students <span class="cnt">({{ kpi.total }})</span><span v-if="filterSummary.length" class="f-badge" title="This list is filtered">Filtered</span></button>
        </div>
        <span v-if="state.plView === 'students'" class="num" style="font-size: 13.5px; color: #6D6E8D">{{ (stuRows.length === allStudents.length ? allStudents.length + ' students' : stuRows.length + ' of ' + allStudents.length + ' students') }}</span>
        <div v-else-if="state.plView === 'inst'" class="seg-tabs" role="tablist" aria-label="Schools view" style="box-shadow: none; background: #F5F5F7">
          <button class="seg-tab" role="tab" :aria-pressed="instLayout === 'compact'" :aria-selected="instLayout === 'compact'" @click="instLayout = 'compact'">Compact</button>
          <button class="seg-tab" role="tab" :aria-pressed="instLayout === 'table'" :aria-selected="instLayout === 'table'" @click="instLayout = 'table'">Table</button>
        </div>
      </div>

      <div v-if="viewSummary.length" class="filter-note" role="status">
        <Icon name="filter" :size="18" :sw="2" />
        <span style="flex: 1; min-width: 0"><strong>{{ state.plView === 'students' ? 'List filtered' : 'View filtered' }} · </strong>{{ viewSummary.join(' · ') }}</span>
        <button class="link-btn" style="flex-shrink: 0" @click="clearView">Clear filter</button>
      </div>

      <!-- by institution -->
      <div v-if="state.plView === 'inst' && instLayout === 'table'" class="fill-body scroll" role="table" aria-label="Results by school, table">
        <div class="tbl-head cols-pit" role="row">
          <span role="columnheader" :aria-sort="tAriaSort('inst')"><SortableHeader label="School" :active="tSortKey === 'inst'" :direction="tSortDir" @click="tToggleSort('inst')" /></span>
          <span role="columnheader" :aria-sort="tAriaSort('type')"><SortableHeader label="Year group" :active="tSortKey === 'type'" :direction="tSortDir" @click="tToggleSort('type')" /></span>
          <span role="columnheader">Group no.</span>
          <span role="columnheader" class="rec-head" :aria-sort="tAriaSort('d')"><Icon name="spark" :size="14" :sw="2" /><SortableHeader label="Algorithm suggestion" :active="tSortKey === 'd'" :direction="tSortDir" @click="tToggleSort('d')" /></span>
          <span role="columnheader">Students</span>
          <span role="columnheader">Boys</span>
          <span role="columnheader">Girls</span>
          <span role="columnheader" class="sr-only">Open</span>
        </div>
        <template v-for="r in instTable" :key="r.key">
        <div v-if="r.type === 'notdone'" class="tbl-row cols-pit is-out" role="row">
          <div role="cell" style="display: flex; align-items: baseline; gap: 8px; min-width: 0"><span class="ell" style="font-weight: 600">{{ instById[r.inst].name }}</span><span class="num" style="flex-shrink: 0; font-size: 12.5px; color: #6D6E8D">Code {{ instById[r.inst].code }}</span></div>
          <span role="cell" style="grid-column: span 7"><HoverTip :text="NOT_DONE_TIP"><span class="chip chip-gray" tabindex="0" :aria-label="NOT_DONE_TIP">Registration not finished</span></HoverTip></span>
        </div>
        <div v-else class="tbl-row cols-pit is-click" role="row" tabindex="0" :aria-label="'Show students for ' + instById[r.inst].name" @click="go(r.d ? { inst: [r.inst], group: [r.type], day: [r.d] } : { inst: [r.inst], group: ['collect'] })" @keydown.enter="go(r.d ? { inst: [r.inst], group: [r.type], day: [r.d] } : { inst: [r.inst], group: ['collect'] })">
          <div role="cell" style="display: flex; align-items: baseline; gap: 8px; min-width: 0"><button class="inst-link ell" @click.stop="go({ inst: [r.inst] })" @keydown.enter.stop>{{ instById[r.inst].name }}</button><span class="num" style="flex-shrink: 0; font-size: 12.5px; color: #6D6E8D">Code {{ instById[r.inst].code }}</span></div>
          <span role="cell">
            <span v-if="r.type !== 'collect'">{{ GROUP_LABEL[r.type] }}</span>
            <HoverTip v-else :text="r.reasons"><span class="chip chip-orange" tabindex="0" :aria-label="'Waitlist: ' + r.reasons">Waitlist</span></HoverTip>
          </span>
          <span role="cell" class="num"><template v-if="r.no">{{ r.no }}</template><span v-else style="color: #ACACBE">—</span></span>
          <div role="cell" style="display: flex; align-items: baseline; gap: 8px">
            <template v-if="r.d"><span class="num rec-val">{{ full(r.d) }}</span><span style="font-size: 12.5px; color: #6D6E8D">{{ dayName(r.d) }}</span></template>
            <span v-else style="color: #ACACBE">—</span>
          </div>
          <span role="cell" class="num" style="font-weight: 600">{{ r.count }}</span>
          <span role="cell" class="num">{{ r.m }}</span>
          <span role="cell" class="num">{{ r.f }}</span>
          <span role="cell" class="row-go" aria-hidden="true"><Icon name="right" :size="16" :sw="2.2" /></span>
        </div>
        </template>
        <div v-if="!instTable.length" class="empty">No schools match your search</div>
      </div>
      <div v-else-if="state.plView === 'inst'" class="fill-body scroll" role="table" aria-label="Results by school">
        <div class="tbl-head cols-pi" role="row"><span role="columnheader">School</span><span role="columnheader" class="rec-head"><Icon name="spark" :size="14" :sw="2" />Algorithm suggestion · Year 12</span><span role="columnheader" class="rec-head"><Icon name="spark" :size="14" :sw="2" />Algorithm suggestion · Year 11</span><span role="columnheader">Waitlist</span></div>
        <template v-for="row in instRows" :key="row.i.id">
        <div v-if="row.notDone" class="tbl-row cols-pi is-out" role="row" style="padding-top: 12px; padding-bottom: 12px; align-items: start">
          <div role="cell" style="display: flex; flex-direction: column; gap: 2px; padding-top: 3px; min-width: 0"><span style="font-weight: 600">{{ row.i.name }}</span><span class="num" style="font-size: 12.5px; color: #6D6E8D">Code {{ row.i.code }}</span></div>
          <div role="cell" style="grid-column: span 3; padding-top: 2px"><HoverTip :text="NOT_DONE_TIP"><span class="chip chip-gray" tabindex="0" :aria-label="NOT_DONE_TIP">Registration not finished</span></HoverTip></div>
        </div>
        <div v-else class="tbl-row cols-pi" role="row" style="padding-top: 12px; padding-bottom: 12px; align-items: start">
          <div role="cell" style="display: flex; flex-direction: column; align-items: flex-start; gap: 2px; padding-top: 3px; min-width: 0"><button class="inst-link" @click="go({ inst: [row.i.id] })">{{ row.i.name }}</button><span class="num" style="font-size: 12.5px; color: #6D6E8D">Code {{ row.i.code }}</span></div>
          <div v-for="g in row.groups" :key="g.g" role="cell" class="dates-wrap">
            <HoverTip v-for="l in g.lists" :key="l.d" :text="full(l.d) + ' · ' + l.count + ' students (' + splitText(l.students) + ')'">
              <button class="res-chip is-link" :aria-label="full(l.d) + ', ' + l.count + ' students · show students'" @click="go({ inst: [row.i.id], group: [g.g], day: [l.d] })">{{ dayLabel(l.d) }}<span class="n">{{ l.count }}</span></button>
            </HoverTip>
            <HoverTip v-for="rs in [...new Set(g.col.map(c => c.reason))]" :key="rs" :text="g.col.filter(c => c.reason === rs).length + ' students not placed · ' + REASON_LABEL[rs]">
              <button class="res-chip is-none is-link" :aria-label="REASON_LABEL[rs] + ' · show students'" @click="go({ inst: [row.i.id], group: ['collect'], reason: [rs] })">
                <!-- partly placed: the rest are shown as a count next to the date chips -->
                {{ g.picks.length ? g.col.filter(c => c.reason === rs).length + ' on waitlist' : REASON_SHORT[rs] }}
              </button>
            </HoverTip>
            <span v-if="!g.picks.length && !g.col.length" style="font-size: 13px; color: #ACACBE; padding-top: 4px">No students</span>
          </div>
          <div role="cell" style="padding-top: 3px"><button v-if="row.colN" class="chip chip-orange num chip-link" :aria-label="row.colN + ' students on the waitlist · show'" @click="go({ inst: [row.i.id], group: ['collect'] })">{{ row.colN }}</button><span v-else style="color: #ACACBE">—</span></div>
        </div>
        </template>
        <div v-if="!instRows.length" class="empty">No schools match your search</div>
      </div>

      <!-- by date -->
      <div v-else-if="state.plView === 'date'" class="fill-body scroll" role="table" aria-label="Results by date">
        <div class="tbl-head cols-pd" role="row"><span role="columnheader">Date</span><span role="columnheader">Year groups</span><span role="columnheader">Students</span><span role="columnheader">Boys</span><span role="columnheader">Girls</span><span role="columnheader">Quota used</span><span role="columnheader">Schools</span><span role="columnheader" class="sr-only">Open</span></div>
        <div v-for="d in dateRows" :key="d.d" class="tbl-row cols-pd is-click" role="row" tabindex="0" style="padding-top: 12px; padding-bottom: 12px" :aria-label="'Show students on ' + full(d.d)" @click="go({ day: [d.d] })" @keydown.enter.self="go({ day: [d.d] })">
          <div role="cell" style="display: flex; flex-direction: column; align-items: flex-start; gap: 4px; min-width: 0"><span class="num" style="font-weight: 600">{{ dayName(d.d) }} {{ full(d.d) }}</span><HoverTip v-if="d.limited" :text="'Reduced quota: ' + d.capacity + ' students · ' + state.specials.find(s => s.d === d.d)?.desc"><span class="chip chip-yellow" tabindex="0" style="height: 22px; font-size: 12px" @click.stop>Reduced quota</span></HoverTip></div>
          <span role="cell">{{ GROUPS.filter(g => d.insts.some(u => u.group === g)).map(g => GROUP_LABEL[g]).join(', ') }}</span>
          <span role="cell" class="num" style="font-size: 16px; font-weight: 700">{{ d.total }}</span>
          <span role="cell" class="num" style="font-size: 16px">{{ genderSplit(d.insts.flatMap(u => u.students)).m }}</span>
          <span role="cell" class="num" style="font-size: 16px">{{ genderSplit(d.insts.flatMap(u => u.students)).f }}</span>
          <div role="cell" style="display: flex; flex-direction: column; gap: 6px"><div class="bar"><span :class="d.total > d.capacity ? 'is-over' : d.pct >= 100 ? 'is-full' : ''" :style="{ width: Math.min(100, d.pct) + '%' }"></span></div><span style="display: flex; align-items: center; gap: 6px"><span class="num" style="font-size: 12px; color: #6D6E8D">{{ d.total }} / {{ d.capacity }}</span><HoverTip v-if="d.total > d.capacity" :text="(d.total - d.capacity) + ' students over the quota (' + (d.pct - 100) + '%)'"><span class="over-badge num" tabindex="0" @click.stop>+{{ d.total - d.capacity }}</span></HoverTip></span></div>
          <div role="cell" class="dates-wrap"><button v-for="u in d.insts" :key="u.inst + u.group" class="chip chip-blue chip-link" @click.stop="go({ inst: [u.inst], group: [u.group], day: [d.d] })">{{ u.name }} · {{ GROUP_LABEL[u.group] }} · {{ u.students.length }}</button></div>
          <span role="cell" class="row-go" aria-hidden="true"><Icon name="right" :size="16" :sw="2.2" /></span>
        </div>
        <div v-if="!dateRows.length" class="empty">No dates match your search</div>
      </div>

      <!-- students -->
      <div v-if="state.plView === 'students'" class="fill-body scroll" role="table" aria-label="Students and campus days">
        <div class="tbl-head cols-pls" role="row">
          <span role="columnheader">Student no.</span>
          <span role="columnheader">First name</span>
          <span role="columnheader" :aria-sort="ariaSort('ln')"><SortableHeader label="Last name" :active="sortKey === 'ln'" :direction="sortDir" @click="toggleSort('ln')" /></span>
          <span role="columnheader">Gender</span>
          <span role="columnheader" :aria-sort="ariaSort('inst')"><SortableHeader label="School" :active="sortKey === 'inst'" :direction="sortDir" @click="toggleSort('inst')" /></span>
          <span role="columnheader">Year</span>
          <span role="columnheader">Class</span>
          <span role="columnheader" class="student-age17-date" title="The date the student turns 17" :aria-sort="ariaSort('age')"><SortableHeader label="Turns 17" :active="sortKey === 'age'" :direction="sortDir" @click="toggleSort('age')" /></span>
          <span role="columnheader">Phone</span>
          <span role="columnheader">Year group</span>
          <span role="columnheader">Group no.</span>
          <span role="columnheader" class="rec-head" :aria-sort="ariaSort('d')"><Icon name="spark" :size="14" :sw="2" /><SortableHeader label="Algorithm suggestion" :active="sortKey === 'd'" :direction="sortDir" @click="toggleSort('d')" /></span>
        </div>
        <div v-for="r in stuRows" :key="r.s.key" class="tbl-row cols-pls" role="row">
          <span role="cell" class="num">{{ r.s.tz }}</span>
          <span role="cell" class="ell">{{ r.s.fn }}</span>
          <span role="cell" class="ell">{{ r.s.ln }}</span>
          <span role="cell">{{ r.s.gender ? GENDER_LABEL[r.s.gender] : '—' }}</span>
          <span role="cell" class="ell">{{ instById[r.s.inst].name }}</span>
          <span role="cell">{{ r.s.cls }}</span>
          <span role="cell" class="num">{{ r.s.num }}</span>
          <span role="cell" class="num student-age17-date">{{ r.s.age17Date || '—' }}</span>
          <span role="cell" class="num">{{ r.s.phone }}</span>
          <span role="cell">
            <span v-if="r.d">{{ GROUP_LABEL[r.group] }}</span>
            <HoverTip v-else :text="REASON_LABEL[r.reason!]"><span class="chip chip-orange" tabindex="0" :aria-label="'Waitlist: ' + REASON_LABEL[r.reason!]">Waitlist</span></HoverTip>
          </span>
          <span role="cell" class="num">
            <template v-if="r.d">{{ groupNum(r) }}</template>
            <span v-else style="color: #ACACBE">—</span>
          </span>
          <span role="cell">
            <span v-if="r.d" class="num rec-val">{{ dayName(r.d) }} {{ full(r.d) }}</span>
            <span v-else style="color: #ACACBE">—</span>
          </span>
        </div>
        <div v-if="!stuRows.length" class="empty">No students match your search or filters</div>
      </div>
    </div>
  </template>
</template>
