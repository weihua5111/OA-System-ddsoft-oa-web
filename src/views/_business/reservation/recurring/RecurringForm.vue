<script setup lang="ts">
/**
 * 20261228-chenweihua
 * 周期预约规划表单：服务锁定/选择、周期规则、星期多选、开始/结束日期与期数。
 * 结束日期只用于折算期数，不向后端下发未知字段。
 */
import { NButton, NDatePicker, NInputNumber, NSelect } from 'naive-ui';
import RsvIcon from '../components/RsvIcon.vue';

type Mode = 'daily' | 'weekly' | 'spec_week';

defineProps<{
  locked: boolean;
  serviceId: string;
  lockedName: string;
  serviceOptions: Array<{ label: string; value: string }>;
  loadingServices: boolean;
  servicesFailed: boolean;
  mode: Mode;
  weekDays: number[];
  startDate: string;
  endDate: string;
  repeatCount: number;
  maxCount: number;
}>();

const emit = defineEmits<{
  (e: 'update:serviceId', id: string): void;
  (e: 'selectMode', mode: Mode): void;
  (e: 'toggleDay', day: number): void;
  (e: 'update:startDate', value: string | null): void;
  (e: 'update:endDate', value: string | null): void;
  (e: 'update:repeatCount', value: number | null): void;
}>();

const MODE_OPTIONS: Array<{ value: Mode; label: string; hint: string }> = [
  { value: 'daily', label: '每天', hint: '从开始日期起按天连续排期' },
  { value: 'weekly', label: '每周', hint: '按所选星期每周循环排期' },
  { value: 'spec_week', label: '指定星期', hint: '按指定星期逐周排期' }
];
const DAY_OPTIONS = [
  { value: 1, label: '周一' },
  { value: 2, label: '周二' },
  { value: 3, label: '周三' },
  { value: 4, label: '周四' },
  { value: 5, label: '周五' },
  { value: 6, label: '周六' },
  { value: 0, label: '周日' }
];
</script>

<template>
  <section class="rsv-panel">
    <div class="rsv-panel__head">
      <span class="rsv-panel__title">
        <RsvIcon name="repeat" :size="16" />
        周期规划
      </span>
    </div>
    <div class="rsv-panel__body form">
      <!-- 服务 -->
      <div class="field">
        <span class="field__label">服务</span>
        <div class="field__ctrl">
          <div v-if="locked" class="locked">
            <span class="locked__tile" aria-hidden="true">
              <RsvIcon name="layers" :size="18" />
            </span>
            <div class="locked__text">
              <strong>{{ lockedName || '已锁定服务' }}</strong>
              <span>服务编号 {{ serviceId }}</span>
            </div>
            <span class="rsv-chip rsv-chip--primary">已锁定</span>
          </div>
          <template v-else>
            <NSelect
              :value="serviceId || null"
              :options="serviceOptions"
              :loading="loadingServices"
              filterable
              placeholder="请选择周期预约的服务"
              @update:value="(v: string | null) => emit('update:serviceId', v ?? '')"
            />
            <p v-if="servicesFailed" class="hint hint--err">服务列表加载失败，可稍后重试或返回服务广场选择</p>
            <p v-else class="hint">未带服务参数时可在此选择服务</p>
          </template>
        </div>
      </div>

      <!-- 周期规则 -->
      <div class="field">
        <span class="field__label">周期规则</span>
        <div class="field__ctrl modes">
          <button
            v-for="m in MODE_OPTIONS"
            :key="m.value"
            type="button"
            class="mode"
            :class="{ active: mode === m.value }"
            @click="emit('selectMode', m.value)"
          >
            <strong>{{ m.label }}</strong>
            <span>{{ m.hint }}</span>
          </button>
        </div>
      </div>

      <!-- 星期多选（值域 1~6/0，与后端 weekDays 一致） -->
      <div v-if="mode !== 'daily'" class="field">
        <span class="field__label">星期</span>
        <div class="field__ctrl days">
          <NButton
            v-for="d in DAY_OPTIONS"
            :key="d.value"
            size="small"
            round
            class="rec-day"
            :type="weekDays.includes(d.value) ? 'primary' : 'default'"
            :secondary="!weekDays.includes(d.value)"
            @click="emit('toggleDay', d.value)"
          >
            {{ d.label }}
          </NButton>
        </div>
      </div>

      <!-- 开始日期 -->
      <div class="field">
        <span class="field__label">开始日期</span>
        <div class="field__ctrl dates">
          <NDatePicker
            :formatted-value="startDate"
            value-format="yyyy-MM-dd"
            type="date"
            clearable
            class="date"
            placeholder="选择开始日期"
            @update:formatted-value="(v: string | null) => emit('update:startDate', v)"
          />
          <span class="hint">周期从该日期开始推算</span>
        </div>
      </div>

      <!-- 结束日期：仅折算期数，不提交给后端 -->
      <div class="field">
        <span class="field__label">结束日期</span>
        <div class="field__ctrl dates">
          <NDatePicker
            :formatted-value="endDate"
            value-format="yyyy-MM-dd"
            type="date"
            clearable
            class="date"
            placeholder="可选，按结束日期折算期数"
            @update:formatted-value="(v: string | null) => emit('update:endDate', v)"
          />
          <span class="hint">可选：按已选周期折算期数，不额外下发字段</span>
        </div>
      </div>

      <!-- 期数 -->
      <div class="field">
        <span class="field__label">期数</span>
        <div class="field__ctrl count">
          <NInputNumber
            :value="repeatCount"
            :min="1"
            :max="maxCount"
            class="count__input"
            @update:value="(v: number | null) => emit('update:repeatCount', v)"
          />
          <span class="hint">1 ~ {{ maxCount }} 期，预览与提交期数一致</span>
        </div>
      </div>
    </div>
  </section>
</template>

<style scoped>
.form {
  display: flex;
  flex-direction: column;
  gap: 14px;
}
.field {
  display: flex;
  align-items: flex-start;
  gap: 14px;
}
.field__label {
  flex: none;
  width: 76px;
  padding-top: 7px;
  font-size: 12.5px;
  color: var(--pv-muted);
}
.field__ctrl {
  display: flex;
  flex-direction: column;
  gap: 6px;
  flex: 1;
  min-width: 0;
}
.hint {
  margin: 0;
  font-size: 11.5px;
  color: var(--pv-muted);
}
.hint--err {
  color: var(--pv-error);
}
.locked {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 10px 12px;
  border: 1px solid var(--pv-border-soft);
  border-radius: var(--pv-radius);
  background: var(--pv-fill);
}
.locked__tile {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 34px;
  height: 34px;
  flex: none;
  border-radius: var(--pv-radius);
  color: var(--pv-primary);
  background: var(--pv-primary-soft);
}
.locked__text {
  display: flex;
  flex-direction: column;
  gap: 2px;
  flex: 1;
  min-width: 0;
}
.locked__text strong {
  font-size: 13.5px;
  color: var(--pv-text);
}
.locked__text span {
  font-size: 11.5px;
  color: var(--pv-muted);
}
.modes {
  flex-direction: row;
  flex-wrap: wrap;
  gap: 8px;
}
.mode {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 2px;
  padding: 8px 14px;
  border: 1px solid var(--pv-border);
  border-radius: var(--pv-radius);
  background: transparent;
  color: var(--pv-text-2);
  text-align: left;
  cursor: pointer;
  font: inherit;
  transition: all 0.15s ease;
}
.mode strong {
  font-size: 13px;
}
.mode span {
  font-size: 11px;
  color: var(--pv-muted);
}
.mode:hover {
  border-color: var(--pv-primary);
}
.mode.active {
  border-color: var(--pv-primary);
  background: var(--pv-primary-soft);
  color: var(--pv-primary);
}
.mode.active span {
  color: var(--pv-primary);
  opacity: 0.82;
}
.days {
  flex-direction: row;
  flex-wrap: wrap;
  gap: 6px;
}
.dates {
  flex-direction: row;
  flex-wrap: wrap;
  align-items: center;
  gap: 10px;
}
.date {
  width: 190px;
}
.count {
  flex-direction: row;
  flex-wrap: wrap;
  align-items: center;
  gap: 10px;
}
.count__input {
  width: 150px;
}
</style>
