<script setup lang="ts">
import { computed, reactive, ref, watch } from 'vue'
import { closeModal, flash, partInsts, state, type Modal } from '@/store'
import ModalBox from '@/components/Modal.vue'
import SearchableSelect from '@/components/SearchableSelect.vue'
import type { Cls, Gender } from '@/types'

type Field = 'tz' | 'fn' | 'ln' | 'gender' | 'inst' | 'cls' | 'num' | 'phone'
const REQUIRED: Field[] = ['tz', 'fn', 'ln', 'gender', 'inst', 'cls', 'num', 'phone']

const m = computed(() => state.modal as Extract<Modal, { type: 'student' }>)
const isEdit = computed(() => !!m.value.key)
const tzTouched = ref(false)
const institutionOptions = computed(() => partInsts.value.map(inst => ({ value: inst.id, label: inst.name })))
const selectedInstitution = computed({
  get: () => m.value.draft.inst,
  set: (value: string) => { m.value.draft.inst = value },
})
const classOptions = [{ value: '11', label: 'Year 11' }, { value: '12', label: 'Year 12' }]
const selectedClass = computed({
  get: () => m.value.draft.cls,
  set: (value: string) => { m.value.draft.cls = value as Cls },
})
const genderOptions = [{ value: 'm', label: 'Male' }, { value: 'f', label: 'Female' }]
const selectedGender = computed({
  get: () => m.value.draft.gender ?? '',
  set: (value: string) => { m.value.draft.gender = value as Gender },
})

const isEmpty = (f: Field) => !String(m.value.draft[f] ?? '').trim()
const tzFormatOk = computed(() => isEdit.value || /^\d{9}$/.test(m.value.draft.tz))
const canSave = computed(() => !REQUIRED.some(isEmpty) && tzFormatOk.value)

// A field is marked only after the user changed it, so a fresh form opens clean.
const dirty = reactive(new Set<Field>())
REQUIRED.forEach(f => watch(() => m.value.draft[f], () => dirty.add(f)))

// The ID format note waits for blur so it doesn't flash while typing.
const tzFormatShown = computed(() => !isEmpty('tz') && !tzFormatOk.value && tzTouched.value)
const invalid = computed(() => {
  const e: Partial<Record<Field, boolean>> = {}
  REQUIRED.forEach(f => { if (isEmpty(f) && dirty.has(f)) e[f] = true })
  if (tzFormatShown.value) e.tz = true
  return e
})

const save = () => {
  if (!canSave.value) return
  const d = m.value.draft
  const key = m.value.key
  if (key) state.students = state.students.map(s => (s.key === key ? { ...d } : s))
  else state.students = [{ ...d, key: 'n' + Date.now(), dq: null }, ...state.students]
  closeModal()
  flash(key ? 'Student details updated' : 'Student added')
}
</script>
<template>
  <ModalBox :title="isEdit ? 'Edit student' : 'Add student'" :width="640">
    <div style="display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 16px 20px">
      <div class="field">
        <div class="lbl-row">
          <label class="lbl" for="m-tz">Student number *</label>
          <span v-if="tzFormatShown" class="field-err">9 digits required</span>
        </div>
        <input id="m-tz" v-model="m.draft.tz" :class="['input num', { 'is-err': invalid.tz }]" inputmode="numeric" maxlength="9" :disabled="isEdit" :aria-invalid="!!invalid.tz" @blur="tzTouched = true" />
        <span v-if="isEdit" class="field-hint">An existing student’s number can’t be changed</span>
      </div>
      <div class="field">
        <label class="lbl" for="m-inst">School *</label>
        <SearchableSelect id="m-inst" v-model="selectedInstitution" label="School" :options="institutionOptions" placeholder="Choose a school" :invalid="!!invalid.inst" />
      </div>
      <div class="field">
        <label class="lbl" for="m-fn">First name *</label>
        <input id="m-fn" v-model="m.draft.fn" :class="['input', { 'is-err': invalid.fn }]" :aria-invalid="!!invalid.fn" />
      </div>
      <div class="field">
        <label class="lbl" for="m-ln">Last name *</label>
        <input id="m-ln" v-model="m.draft.ln" :class="['input', { 'is-err': invalid.ln }]" :aria-invalid="!!invalid.ln" />
      </div>
      <div class="field">
        <label class="lbl" for="m-gender">Gender *</label>
        <SearchableSelect id="m-gender" v-model="selectedGender" label="Gender" :options="genderOptions" placeholder="Choose gender" :searchable="false" :invalid="!!invalid.gender" />
      </div>
      <div class="field">
        <label class="lbl" for="m-cls">Year *</label>
        <SearchableSelect id="m-cls" v-model="selectedClass" label="Year" :options="classOptions" placeholder="Choose year" :searchable="false" :invalid="!!invalid.cls" />
      </div>
      <div class="field">
        <label class="lbl" for="m-num">Class *</label>
        <input id="m-num" v-model="m.draft.num" :class="['input num', { 'is-err': invalid.num }]" inputmode="numeric" :aria-invalid="!!invalid.num" />
      </div>
      <div class="field">
        <label class="lbl" for="m-ph">Phone *</label>
        <input id="m-ph" v-model="m.draft.phone" :class="['input num', { 'is-err': invalid.phone }]" :aria-invalid="!!invalid.phone" />
      </div>
      <div class="field" style="grid-column: 1 / -1">
        <label class="lbl" for="m-note">Notes</label>
        <input id="m-note" v-model="m.draft.note" class="input" />
      </div>
    </div>
    <template #footer>
      <button class="btn btn-primary" :disabled="!canSave" @click="save">Save</button>
      <button class="btn btn-ghost" @click="closeModal">Cancel</button>
      <span v-if="!canSave" class="field-hint" style="margin-inline-start: auto">Fill in all required fields to save</span>
    </template>
  </ModalBox>
</template>
