<script setup lang="ts">
/**
 * 20261228-chenweihua
 * 服务详情可约时段区：多日切换 + SlotCalendar 余量展示 + 名额池提示 + 带选择去下单。
 */
import { computed } from 'vue';
import { NButton } from 'naive-ui';
import RsvEmpty from '../components/RsvEmpty.vue';
import RsvIcon from '../components/RsvIcon.vue';
import SlotCalendar from '../components/SlotCalendar.vue';

interface DayOption {
  value: string;
  label: string;
  weekday: string;
}

const props = defineProps<{
  slots: Api.Reservation.Slot[];
  slotMode: Api.Reservation.SlotMode;
  quotaMode: boolean;
  configReady: boolean;
  selectedSlot: string | null;
  activeDay: string;
  dayOptions: DayOption[];
}>();

const emit = defineEmits<{
  (e: 'update:selectedSlot', id: string): void;
  (e: 'update:activeDay', day: string): void;
  (e: 'book'): void;
}>();

const dayCounts = computed(() => {
  const map: Record<string, number> = {};
  for (const s of props.slots) {
    const day = s.slotTime.slice(0, 10);
    map[day] = (map[day] ?? 0) + 1;
  }
  return map;
});
const daySlots = computed(() => props.slots.filter(s => s.slotTime.slice(0, 10) === props.activeDay));
const selectedInfo = computed(() => props.slots.find(s => s.id === props.selectedSlot) ?? null);

function fmtRange(s: Api.Reservation.Slot) {
  return `${s.slotTime.slice(11, 16)}-${s.endTime.slice(11, 16)}`;
}
</script>

<template>
  <section class="rsv-panel">
    <div class="rsv-panel__head">
      <span class="rsv-panel__title">
        <RsvIcon name="clock" :size="16" />
        可约时段
      </span>
      <span v-if="selectedInfo" class="rsv-chip rsv-chip--primary">已选 {{ fmtRange(selectedInfo) }}</span>
    </div>
    <div class="rsv-panel__body">
      <div v-if="quotaMode" class="slots-quota">
        <RsvIcon name="layers" :size="18" />
        <div>
          <strong>名额预约</strong>
          <p>该服务在有效期内占用名额，无需选择具体时段，进入下单页提交即可。</p>
        </div>
      </div>
      <template v-else-if="configReady">
        <div class="slots-days" role="tablist" aria-label="可约日期">
          <button
            v-for="d in dayOptions"
            :key="d.value"
            type="button"
            class="slots-day"
            :class="{ active: activeDay === d.value }"
            role="tab"
            :aria-selected="activeDay === d.value"
            @click="emit('update:activeDay', d.value)"
          >
            <span class="slots-day__label">{{ d.label }}</span>
            <span class="slots-day__week">{{ d.weekday }}</span>
            <em>{{ dayCounts[d.value] ?? 0 }}</em>
          </button>
        </div>
        <div v-if="daySlots.length" class="slots-body">
          <SlotCalendar
            :model-value="selectedSlot"
            :slots="daySlots"
            :slot-mode="slotMode"
            @update:model-value="(v: string) => emit('update:selectedSlot', v)"
          />
          <div class="slots-foot">
            <span class="slots-foot__tip">
              {{
                selectedInfo
                  ? `已选 ${selectedInfo.slotTime} ~ ${selectedInfo.endTime}`
                  : '点击时段选择，数字为剩余名额'
              }}
            </span>
            <NButton type="primary" :disabled="!selectedInfo" @click="emit('book')">带所选时段去预约</NButton>
          </div>
        </div>
        <RsvEmpty v-else icon="clock" title="当日暂无可约时段" description="可切换上方日期查看其他日期的可约时段" />
      </template>
      <RsvEmpty v-else icon="clock" title="可约时段暂未加载" description="服务规则加载完成后展示可约时段" />
    </div>
  </section>
</template>

<style scoped>
.slots-quota {
  display: flex;
  align-items: flex-start;
  gap: 10px;
  padding: 12px 14px;
  border-radius: var(--pv-radius);
  color: var(--pv-info);
  background: var(--pv-info-soft);
}
.slots-quota strong {
  display: block;
  font-size: 13px;
}
.slots-quota p {
  margin: 3px 0 0;
  font-size: 12px;
  line-height: 1.55;
  color: var(--pv-text-2);
}
.slots-days {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  margin-bottom: 14px;
}
.slots-day {
  display: inline-flex;
  flex-direction: column;
  align-items: center;
  gap: 1px;
  min-width: 58px;
  padding: 6px 10px;
  border: 1px solid var(--pv-border);
  border-radius: var(--pv-radius);
  background: transparent;
  color: var(--pv-text-2);
  cursor: pointer;
  transition: all 0.15s ease;
}
.slots-day:hover {
  border-color: var(--pv-primary);
  color: var(--pv-primary);
}
.slots-day.active {
  border-color: transparent;
  color: rgb(255 255 255 / 0.96);
  background: var(--pv-primary);
}
.slots-day__label {
  font-size: 12.5px;
  font-weight: 600;
  font-variant-numeric: tabular-nums;
}
.slots-day__week {
  font-size: 11px;
  opacity: 0.78;
}
.slots-day em {
  font-style: normal;
  font-size: 11px;
  opacity: 0.85;
  font-variant-numeric: tabular-nums;
}
.slots-foot {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  margin-top: 12px;
  padding-top: 12px;
  border-top: 1px solid var(--pv-border-soft);
}
.slots-foot__tip {
  font-size: 12px;
  color: var(--pv-muted);
  font-variant-numeric: tabular-nums;
}
</style>
