<script setup lang="ts">
import { computed } from 'vue'
import { countOf, flash, matches, partInsts, state } from '@/store'
import Icon from '@/components/Icon.vue'
import HoverTip from '@/components/HoverTip.vue'
import MultiSelectDropdown from '@/components/MultiSelectDropdown.vue'
import { exportInstitutions } from '@/lib/exportExcel'
import type { Inst } from '@/types'

const props = defineProps<{ q: string; fOpen: boolean; filters: { st: string[]; note: string[] } }>()
defineEmits<{ clear: [] }>()

const ST = { done: ['Finished', 'chip chip-ok'], progress: ['In progress', 'chip chip-prog'], none: ['Not started', 'chip chip-none'] } as const
const MAX_DATES = 10
const statusFilterOptions = [
  { value: 'done', label: 'Finished' },
  { value: 'progress', label: 'In progress' },
  { value: 'none', label: 'Not started' },
  { value: 'out', label: 'Not participating' },
]
const noteFilterOptions = [
  { value: 'yes', label: 'Has a note' },
  { value: 'no', label: 'No note' },
]

const statusOf = (i: Inst) => (i.part ? i.status : 'out')
const rows = computed(() => {
  const q = props.q.trim()
  const f = props.filters
  return state.insts.filter(i =>
    (!q || matches(i.name + ' ' + i.code, q)) &&
    (!f.st.length || f.st.includes(statusOf(i))) &&
    (!f.note.length || f.note.includes(i.note ? 'yes' : 'no')))
})
const toggle = (i: Inst) => { i.part = !i.part; flash(i.part ? i.name + ' marked as participating' : i.name + ' marked as not participating') }
// One limit for the institution, applied to both groups.
const setMax = (i: Inst, n: number) => (i.maxDates = { bog: n, tz: n })
defineExpose({
  exportData: () => {
    exportInstitutions(rows.value, state.students)
    return !!props.q.trim() || Object.values(props.filters).some(v => v.length)
  },
})
</script>

<template>
  <div v-if="fOpen" class="card" style="flex-shrink: 0; display: flex; flex-wrap: wrap; align-items: flex-end; gap: 12px; padding: 14px 20px">
    <MultiSelectDropdown v-model="filters.st" label="Status" :options="statusFilterOptions" style="flex: 1 1 200px" />
    <MultiSelectDropdown v-model="filters.note" label="School note" :options="noteFilterOptions" style="flex: 1 1 180px" />
    <button class="btn btn-ghost" @click="$emit('clear')">Clear filters</button>
  </div>
  <div class="card fill-card">
    <div class="card-h" style="flex-shrink: 0">
      <h3 class="card-t">Partner schools <span class="num" style="font-weight: 400; color: #6D6E8D">· {{ partInsts.length }} of {{ state.insts.length }} participating</span></h3>
      <div style="display: flex; align-items: center; gap: 8px">
        <button class="btn btn-ghost btn-sm" @click="state.modal = { type: 'copyYear' }"><Icon name="copy" :size="16" />Copy from last year</button>
        <button class="btn btn-primary btn-sm" @click="state.modal = { type: 'addInsts', sel: [], q: '' }"><Icon name="plus" :size="16" :sw="2.2" />Add schools</button>
      </div>
    </div>
    <div class="fill-body scroll" role="table" aria-label="Partner schools">
      <div class="tbl-head cols-in" role="row"><span role="columnheader">School</span><span role="columnheader">School code</span><span role="columnheader">Students</span><span role="columnheader">Status</span><span role="columnheader">Date limit</span><span role="columnheader">In Campus Days</span><span role="columnheader" style="text-align: center">School note</span></div>
      <div v-for="i in rows" :key="i.id" class="tbl-row cols-in" role="row">
        <span role="cell" class="ell" style="font-weight: 600">{{ i.name }}</span>
        <span role="cell" class="num">{{ i.code }}</span>
        <span role="cell" class="num">{{ countOf(i.id) }}</span>
        <span role="cell"><span :class="i.part ? ST[i.status][1] : 'chip chip-gray'">{{ i.part ? ST[i.status][0] : 'Not participating' }}</span></span>
        <span role="cell" class="stepper">
          <button class="icon-btn" :disabled="i.maxDates.bog <= 1" :aria-label="'Lower the date limit for ' + i.name" @click="setMax(i, i.maxDates.bog - 1)"><Icon name="minus" :size="15" :sw="2.2" /></button>
          <span class="num" aria-live="polite">{{ i.maxDates.bog }}</span>
          <button class="icon-btn" :disabled="i.maxDates.bog >= MAX_DATES" :aria-label="'Raise the date limit for ' + i.name" @click="setMax(i, i.maxDates.bog + 1)"><Icon name="plus" :size="15" :sw="2.2" /></button>
        </span>
        <span role="cell"><button class="switch" :aria-pressed="i.part" :aria-label="'In Campus Days: ' + i.name" @click="toggle(i)"><span class="knob"></span></button></span>
        <span role="cell" style="text-align: center">
          <HoverTip :text="i.note">
            <span class="student-note-icon" :class="{ 'has-note': !!i.note }" :aria-label="i.note ? 'School note: ' + i.note : 'No note'" :tabindex="i.note ? 0 : undefined"><Icon name="chat" :size="17" :sw="2" /></span>
          </HoverTip>
        </span>
      </div>
      <div v-if="!rows.length" class="empty">No schools match your search or filters</div>
    </div>
  </div>
</template>
