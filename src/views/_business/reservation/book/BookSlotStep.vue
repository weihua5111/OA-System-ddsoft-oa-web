<script setup lang="ts">
/**
 * 20261228-chenweihua
 * 预约向导·选时段步：日期切换 + SlotCalendar 余量 + 满员候补（加入候补/位次回显）。
 */
import { computed } from 'vue';
import { NAlert, NButton } from 'naive-ui';
import { usePortalText } from '@/hooks/reservation';
import RsvEmpty from '../components/RsvEmpty.vue';
import RsvIcon from '../components/RsvIcon.vue';
import SlotCalendar from '../components/SlotCalendar.vue';

interface DayItem {
  value: string;
  label: string;
}

const props = defineProps<{
  slots: Api.Reservation.Slot[];
  slotMode: Api.Reservation.SlotMode;
  modelValue: string | null;
  dateOptions: DayItem[];
  activeDate: string;
  loading: boolean;
  waiting: Api.Reservation.Waiting | null;
  waitingLoading: boolean;
}>();

const emit = defineEmits<{
  (e: 'update:modelValue', id: string): void;
  (e: 'selectDate', day: string): void;
  (e: 'joinWaiting', slot: Api.Reservation.Slot): void;
}>();

const { t } = usePortalText();

const selected = computed(() => props.slots.find(s => s.id === props.modelValue) ?? null);
const fullSlots = computed(() => props.slots.filter(s => s.remain <= 0));

function fmtSlot(s: Api.Reservation.Slot) {
  return `${s.slotTime.slice(11, 16)}-${s.endTime.slice(11, 16)}`;
}
</script>

<template>
  <section class="rsv-panel">
    <div class="rsv-panel__head">
      <span class="rsv-panel__title">
        <RsvIcon name="clock" :size="16" />
        选择时段
      </span>
      <span v-if="selected" class="rsv-chip rsv-chip--primary">
        已选 {{ selected.slotTime.slice(0, 16) }} ~ {{ selected.endTime.slice(11, 16) }}
      </span>
    </div>
    <div class="rsv-panel__body">
      <div class="slot-dates" role="tablist" aria-label="预约日期">
        <button
          v-for="d in dateOptions"
          :key="d.value"
          type="button"
          class="slot-date"
          :class="{ active: activeDate === d.value }"
          role="tab"
          :aria-selected="activeDate === d.value"
          @click="emit('selectDate', d.value)"
        >
          {{ d.label }}
        </button>
      </div>

      <div v-if="loading" class="slot-loading">正在加载当日时段…</div>
      <template v-else>
        <SlotCalendar
          :model-value="modelValue"
          :slots="slots"
          :slot-mode="slotMode"
          @update:model-value="(v: string) => emit('update:modelValue', v)"
        />
        <RsvEmpty v-if="!slots.length" icon="clock" title="当日暂无可约时段" description="可切换上方日期查看其他日期" />

        <!-- 候补：已满时段加入候补队列，成功后展示排队位次 -->
        <template v-if="fullSlots.length">
          <NAlert type="warning" :bordered="false" class="waiting-alert">
            {{ t('nav', 'waiting_full_tip') }}
          </NAlert>
          <div class="waiting-grid">
            <div v-for="s in fullSlots" :key="s.id" class="waiting-cell">
              <span class="waiting-time">{{ fmtSlot(s) }}</span>
              <NButton
                size="small"
                secondary
                :loading="waitingLoading"
                :disabled="waitingLoading"
                @click="emit('joinWaiting', s)"
              >
                {{ t('action', 'waiting_join') }}
              </NButton>
            </div>
          </div>
          <NAlert v-if="waiting" type="success" :bordered="false" class="waiting-result">
            {{ t('nav', 'waiting_seq_prefix') }}{{ waiting.aheadCount ?? 0 }}{{ t('nav', 'waiting_seq_suffix') }}
          </NAlert>
        </template>
      </template>
    </div>
  </section>
</template>

<style scoped>
.slot-dates {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  margin-bottom: 14px;
}
.slot-date {
  padding: 5px 12px;
  border: 1px solid var(--pv-border);
  border-radius: 999px;
  background: transparent;
  color: var(--pv-text-2);
  font-size: 12.5px;
  cursor: pointer;
  font-variant-numeric: tabular-nums;
  transition: all 0.15s ease;
}
.slot-date:hover {
  border-color: var(--pv-primary);
  color: var(--pv-primary);
}
.slot-date.active {
  border-color: transparent;
  color: rgb(255 255 255 / 0.96);
  background: var(--pv-primary);
}
.slot-loading {
  padding: 26px 0;
  text-align: center;
  font-size: 12.5px;
  color: var(--pv-muted);
}
.waiting-alert {
  margin-top: 14px;
}
.waiting-grid {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  margin-top: 8px;
}
.waiting-cell {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 6px 10px;
  border-radius: var(--pv-radius);
  background: var(--pv-fill);
}
.waiting-time {
  font-size: 12px;
  font-variant-numeric: tabular-nums;
  color: var(--pv-text-2);
}
.waiting-result {
  margin-top: 10px;
}
</style>
