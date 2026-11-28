<script setup lang="ts">
import { computed, onBeforeUnmount, reactive } from 'vue'
import { flash, openSpecial, state } from '@/store'
import { dayName, full } from '@/lib/dates'
import ModalBox from '@/components/Modal.vue'
import Icon from '@/components/Icon.vue'
import HoverTip from '@/components/HoverTip.vue'

const rows = computed(() =>
  state.specials
    .slice()
    .sort((a, b) => (a.d < b.d ? -1 : 1))
    .map(s => ({ ...s, insts: state.insts.filter(i => i.part && [...i.dates.bog, ...i.dates.tz].some(x => x.d === s.d)).map(i => i.name) })),
)
const blockedN = computed(() => state.specials.filter(s => s.quota === 0).length)
// Deletions are applied only when the popup closes, so they can be restored until then.
const pending = reactive(new Set<string>())
onBeforeUnmount(() => {
  if (!pending.size) return
  state.specials = state.specials.filter(s => !pending.has(s.d))
  flash(pending.size === 1 ? 'Special date deleted' : pending.size + ' special dates deleted')
})
</script>

<template>
  <ModalBox title="Special dates" :sub="rows.length + ' dates · ' + blockedN + ' blocked · ' + (rows.length - blockedN) + ' with a reduced quota'" :width="860" style="padding-top: 0; padding-bottom: 24px">
    <div class="mini-tbl sp-tbl" role="table" aria-label="Special dates">
      <div class="tbl-head cols-spl" role="row"><span role="columnheader">Date</span><span role="columnheader">Description</span><span role="columnheader">Quota</span><span role="columnheader">Schools that chose the day</span><span role="columnheader" class="sr-only">Actions</span></div>
      <div class="sp-body">
      <div v-for="sp in rows" :key="sp.d" class="tbl-row cols-spl" :class="{ 'is-pending': pending.has(sp.d) }" role="row">
        <span role="cell" style="display: flex; flex-direction: column"><span class="num" style="font-weight: 600">{{ full(sp.d) }}</span><span style="font-size: 12px; color: #6D6E8D">{{ dayName(sp.d) }}</span></span>
        <span role="cell">{{ sp.desc }}</span>
        <span role="cell">
          <HoverTip v-if="sp.quota === 0" text="Blocked day">
            <span class="chip chip-none" tabindex="0" aria-label="Blocked day" style="padding: 0 8px"><Icon name="ban" :size="15" :sw="2.2" /></span>
          </HoverTip>
          <span v-else class="chip chip-yellow">{{ sp.quota }}</span>
        </span>
        <span role="cell" :style="{ fontSize: '13px', color: sp.insts.length && sp.quota === 0 ? '#FF1D47' : '#6D6E8D' }">{{ sp.insts.length ? sp.insts.join(', ') : '—' }}</span>
        <span role="cell" style="display: flex; justify-content: flex-end">
          <button v-if="pending.has(sp.d)" class="link-btn restore-btn" :aria-label="'Restore ' + full(sp.d)" @click="pending.delete(sp.d)"><Icon name="undo" :size="15" :sw="2.2" />Restore</button>
          <template v-else>
          <button class="icon-btn" :aria-label="'Edit ' + full(sp.d)" @click="openSpecial(sp.d, true)"><Icon name="edit" :size="17" /></button>
          <button class="icon-btn is-danger" :aria-label="'Delete ' + full(sp.d)" @click="pending.add(sp.d)"><Icon name="trash" :size="17" /></button>
          </template>
        </span>
      </div>
      <div v-if="!rows.length" class="empty">No special dates yet</div>
      </div>
    </div>
    <template #actions>
      <button class="btn btn-primary btn-sm" @click="openSpecial(null, true)"><Icon name="plus" :size="16" :sw="2.2" />Add special date</button>
    </template>
  </ModalBox>
</template>

<style scoped>
.sp-tbl { display: flex; flex-direction: column; min-height: 0; overflow: hidden }
.sp-body { flex: 1 1 auto; min-height: 0; overflow-y: auto }
.is-pending > :not(:last-child) { opacity: .45; text-decoration: line-through }
.restore-btn { display: inline-flex; align-items: center; gap: 4px; font-size: 13px }
</style>
