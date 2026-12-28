<script setup lang="ts">
/**
 * 20261007-chenweihua
 * 时段选择器：按 slotMode 三种形态渲染——interval 滚动间隔 / session 固定场次 / quota 名额池。
 * 数据来自 GET /reservation/slot/query（含 capacity/bookedCount/remain）。
 *
 * 依赖：NaiveUI（NButton/NAlert/NTag，自动按需导入）
 * 被依赖：服务详情 / 预约向导
 */
import { computed } from 'vue';
import { usePortalText } from '@/hooks/reservation';

interface Props {
  slots: Api.Reservation.Slot[];
  slotMode: Api.Reservation.SlotMode;
  modelValue?: string | null;
}

const props = withDefaults(defineProps<Props>(), { modelValue: null });
const emit = defineEmits<{ (e: 'update:modelValue', v: string): void }>();
const { t } = usePortalText();

function pick(slot: Api.Reservation.Slot) {
  if (slot.remain <= 0) return;
  emit('update:modelValue', slot.id);
}

const grouped = computed(() => {
  // interval 模式按上午/下午分组展示；session/quota 平铺
  const groups: Array<{ key: string; label: string; items: Api.Reservation.Slot[] }> = [
    { key: 'am', label: '上午', items: [] },
    { key: 'pm', label: '下午', items: [] }
  ];
  for (const s of props.slots) {
    const hour = Number(s.slotTime.slice(11, 13));
    (hour < 12 ? groups[0] : groups[1]).items.push(s);
  }
  return groups.filter(g => g.items.length > 0);
});

function fmt(s: Api.Reservation.Slot) {
  return `${s.slotTime.slice(11, 16)}-${s.endTime.slice(11, 16)}`;
}
</script>

<template>
  <div class="rsv-slotcal">
    <!-- 名额池：只展示总量与余量，不选具体时刻 -->
    <NAlert v-if="slotMode === 'quota'" type="info" :bordered="false" class="rsv-slotcal__quota">
      <span class="rsv-slotcal__quota-num">{{ slots.reduce((a, s) => a + s.remain, 0) }}</span>
      <span class="rsv-slotcal__quota-label">{{ t('action', 'book') }}</span>
    </NAlert>

    <template v-else>
      <div v-for="g in grouped" :key="g.key" class="rsv-slotcal__group">
        <NTag size="small" :bordered="false" class="rsv-slotcal__grouplabel">{{ g.label }}</NTag>
        <div class="rsv-slotcal__grid">
          <NButton
            v-for="s in g.items"
            :key="s.id"
            size="small"
            :secondary="s.id !== modelValue"
            :type="s.id === modelValue ? 'primary' : 'default'"
            :disabled="s.remain <= 0"
            class="rsv-slotcal__cell"
            @click="pick(s)"
          >
            <span class="rsv-slotcal__cell-inner">
              <span class="rsv-slotcal__time">{{ slotMode === 'session' ? s.resourceName || fmt(s) : fmt(s) }}</span>
              <span class="rsv-slotcal__remain">{{ s.remain > 0 ? `${s.remain}` : '0' }}</span>
            </span>
          </NButton>
        </div>
      </div>
    </template>
  </div>
</template>

<style scoped>
.rsv-slotcal__group {
  display: flex;
  gap: 12px;
  align-items: flex-start;
  margin-bottom: 12px;
}
.rsv-slotcal__grouplabel {
  flex-shrink: 0;
  width: 36px;
  justify-content: center;
  font-variant-numeric: tabular-nums;
}
.rsv-slotcal__grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(108px, 1fr));
  gap: 8px;
  flex: 1;
}
.rsv-slotcal__cell {
  width: 100%;
  padding: 0;
  height: auto;
}
.rsv-slotcal__cell-inner {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 2px;
  padding: 6px 4px;
}
.rsv-slotcal__time {
  font-size: 13px;
  font-variant-numeric: tabular-nums;
  /* 20261228-chenweihua：时段文本不换行，保证卡片内一行显示完整时间 */
  white-space: nowrap;
}
.rsv-slotcal__remain {
  font-size: 11px;
  opacity: 0.75;
  font-variant-numeric: tabular-nums;
}
.rsv-slotcal__quota {
  display: inline-flex;
  align-items: baseline;
  gap: 8px;
}
.rsv-slotcal__quota-num {
  font-size: 22px;
  font-weight: 600;
  font-variant-numeric: tabular-nums;
}
.rsv-slotcal__quota-label {
  font-size: 13px;
}
</style>
