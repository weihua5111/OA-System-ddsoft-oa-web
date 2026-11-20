<!--
  20261006-chenweihua
  MealPanelViewer — 订餐服务
  日期选择 + 午餐/晚餐套餐选择 + 备注 + 合计 + 确认订餐
-->
<script setup lang="ts">
import { computed, ref } from 'vue';
import PanelHeader from '../shared/PanelHeader.vue';
import type { MoreAction } from '../shared/PanelHeader.vue';

interface MealPanelConfig {
  title?: string;
  showBuiltinTitle?: boolean;
  builtinMore?: MoreAction;
  bgColor?: string;
}

/** 周历日期项 */
interface WeekDay {
  weekday: string;
  date: string;
  dateNum: number;
  isToday: boolean;
  hasMeal: boolean;
}

/** 套餐项 */
interface Package {
  id: number;
  name: string;
  price: number;
  desc: string;
}

const props = withDefaults(
  defineProps<{
    config: MealPanelConfig;
    width?: number;
    height?: number;
  }>(),
  { width: 640, height: 600 }
);

const emit = defineEmits<{
  (e: 'more', action: MoreAction): void;
}>();

const currentWeek = ref('this');
const selectedDate = ref('');
const lunchEnabled = ref(false);
const dinnerEnabled = ref(false);
const selectedLunchPkg = ref<number | null>(null);
const selectedDinnerPkg = ref<number | null>(null);
const remark = ref('');

const weekDays = ref<WeekDay[]>([
  { weekday: '周一', date: '2026-04-27', dateNum: 27, isToday: false, hasMeal: false },
  { weekday: '周二', date: '2026-04-28', dateNum: 28, isToday: true, hasMeal: true },
  { weekday: '周三', date: '2026-04-29', dateNum: 29, isToday: false, hasMeal: false },
  { weekday: '周四', date: '2026-04-30', dateNum: 30, isToday: false, hasMeal: true },
  { weekday: '周五', date: '2026-05-01', dateNum: 1, isToday: false, hasMeal: false }
]);

const lunchPackages = ref<Package[]>([
  { id: 1, name: '标准套餐', price: 25, desc: '两荤一素+米饭+汤' },
  { id: 2, name: '精品套餐', price: 35, desc: '两荤两素+米饭+汤+水果' },
  { id: 3, name: '商务套餐', price: 45, desc: '三荤一素+米饭+汤+水果+饮品' }
]);

const dinnerPackages = ref<Package[]>([
  { id: 1, name: '简餐', price: 20, desc: '一荤两素+米饭' },
  { id: 2, name: '标准套餐', price: 30, desc: '两荤一素+米饭+汤' },
  { id: 3, name: '豪华套餐', price: 40, desc: '三荤两素+米饭+汤+水果' }
]);

const title = computed(() => props.config?.title || '订餐服务');
const rootStyle = computed(() => ({
  width: `${props.width}px`,
  height: `${props.height}px`,
  background: props.config?.bgColor || '#f8f9fb'
}));

const totalPrice = computed(() => {
  let total = 0;
  if (lunchEnabled.value && selectedLunchPkg.value !== null) {
    const pkg = lunchPackages.value.find(p => p.id === selectedLunchPkg.value);
    if (pkg) total += pkg.price;
  }
  if (dinnerEnabled.value && selectedDinnerPkg.value !== null) {
    const pkg = dinnerPackages.value.find(p => p.id === selectedDinnerPkg.value);
    if (pkg) total += pkg.price;
  }
  return total;
});
const canSubmit = computed(() => {
  return (
    (lunchEnabled.value && selectedLunchPkg.value !== null) || (dinnerEnabled.value && selectedDinnerPkg.value !== null)
  );
});

function toggleMeal(_meal: string) {
  /* 预留：切换餐次 */
}
function showHistory() {
  /* 预留：跳转历史订餐记录 */
}
function submitOrder() {
  lunchEnabled.value = false;
  dinnerEnabled.value = false;
  selectedLunchPkg.value = null;
  selectedDinnerPkg.value = null;
  remark.value = '';
}
function handleMore(action: MoreAction) {
  emit('more', action);
  if (!action.enabled || !action.url) return;
  if (action.openMode === 'router') window.location.href = action.url;
  else window.open(action.url, '_blank', 'noopener,noreferrer');
}
</script>

<template>
  <div class="ml" :style="rootStyle">
    <div class="ml__header">
      <div class="ml__header-left">
        <span class="ml__header-badge">餐</span>
        <PanelHeader
          :title="title"
          :show-title="config.showBuiltinTitle"
          :more="config.builtinMore"
          @more="handleMore"
        />
      </div>
      <div class="ml__header-right">
        <select v-model="currentWeek" class="ml__week-select">
          <option value="this">本周</option>
          <option value="next">下周</option>
        </select>
        <button class="ml__history" type="button" @click="showHistory">历史记录</button>
      </div>
    </div>
    <div class="ml__body">
      <div class="ml__dates">
        <div
          v-for="day in weekDays"
          :key="day.date"
          class="ml__date"
          :class="{ 'ml__date--active': selectedDate === day.date, 'ml__date--today': day.isToday }"
          @click="selectedDate = day.date"
        >
          <span class="ml__weekday">{{ day.weekday }}</span>
          <span class="ml__date-num">{{ day.dateNum }}</span>
          <span v-if="day.hasMeal" class="ml__has-meal">✓</span>
        </div>
      </div>

      <div class="ml__section">
        <div class="ml__section-title">请选择餐次</div>
        <div class="ml__meal-card" :class="{ 'ml__meal-card--selected': lunchEnabled }">
          <div class="ml__meal-head">
            <span class="ml__meal-icon ml__meal-icon--lunch">午</span>
            <div class="ml__meal-info">
              <div class="ml__meal-name">午餐</div>
              <div class="ml__meal-time">11:30 - 13:00</div>
            </div>
            <label class="ml__switch">
              <input v-model="lunchEnabled" class="ml__switch-input" type="checkbox" @change="toggleMeal('lunch')" />
              <span class="ml__switch-track"></span>
            </label>
          </div>
          <div v-if="lunchEnabled" class="ml__packages">
            <div
              v-for="pkg in lunchPackages"
              :key="pkg.id"
              class="ml__package"
              :class="{ 'ml__package--selected': selectedLunchPkg === pkg.id }"
              @click="selectedLunchPkg = pkg.id"
            >
              <div class="ml__package-head">
                <span class="ml__package-name">{{ pkg.name }}</span>
                <span class="ml__package-price">¥{{ pkg.price }}</span>
              </div>
              <div class="ml__package-desc">{{ pkg.desc }}</div>
            </div>
          </div>
        </div>

        <div class="ml__meal-card" :class="{ 'ml__meal-card--selected': dinnerEnabled }">
          <div class="ml__meal-head">
            <span class="ml__meal-icon ml__meal-icon--dinner">晚</span>
            <div class="ml__meal-info">
              <div class="ml__meal-name">晚餐</div>
              <div class="ml__meal-time">17:30 - 19:30</div>
            </div>
            <label class="ml__switch">
              <input v-model="dinnerEnabled" class="ml__switch-input" type="checkbox" @change="toggleMeal('dinner')" />
              <span class="ml__switch-track"></span>
            </label>
          </div>
          <div v-if="dinnerEnabled" class="ml__packages">
            <div
              v-for="pkg in dinnerPackages"
              :key="pkg.id"
              class="ml__package"
              :class="{ 'ml__package--selected': selectedDinnerPkg === pkg.id }"
              @click="selectedDinnerPkg = pkg.id"
            >
              <div class="ml__package-head">
                <span class="ml__package-name">{{ pkg.name }}</span>
                <span class="ml__package-price">¥{{ pkg.price }}</span>
              </div>
              <div class="ml__package-desc">{{ pkg.desc }}</div>
            </div>
          </div>
        </div>
      </div>

      <div v-if="lunchEnabled || dinnerEnabled" class="ml__remark">
        <div class="ml__section-title">备注信息</div>
        <textarea
          v-model="remark"
          class="ml__textarea"
          rows="2"
          maxlength="100"
          placeholder="如有特殊需求请在此说明..."
        />
        <div class="ml__word-count">{{ remark.length }}/100</div>
      </div>
    </div>

    <div class="ml__footer">
      <div class="ml__summary">
        <div class="ml__summary-label">已选套餐</div>
        <div class="ml__summary-content">
          <span v-if="lunchEnabled && selectedLunchPkg !== null" class="ml__tag ml__tag--lunch">午餐 ×1</span>
          <span v-if="dinnerEnabled && selectedDinnerPkg !== null" class="ml__tag ml__tag--dinner">晚餐 ×1</span>
          <span v-if="!lunchEnabled && !dinnerEnabled" class="ml__summary-empty">未选择</span>
        </div>
      </div>
      <div class="ml__footer-right">
        <div class="ml__total">
          <span class="ml__total-label">合计</span>
          <span class="ml__total-value">¥{{ totalPrice }}</span>
        </div>
        <button class="ml__submit" type="button" :disabled="!canSubmit" @click="submitOrder">确认订餐</button>
      </div>
    </div>
  </div>
</template>

<style scoped>
.ml {
  display: flex;
  flex-direction: column;
  border-radius: 12px;
  overflow: hidden;
  font-size: 14px;
}
.ml__header {
  display: flex;
  align-items: center;
  background: rgb(var(--container-bg-color, 255 255 255));
  gap: 8px;
}
.ml__header-left {
  display: flex;
  align-items: center;
  gap: 8px;
  flex: 1;
  min-width: 0;
}
.ml__header-badge {
  display: inline-flex;
  width: 26px;
  height: 26px;
  align-items: center;
  justify-content: center;
  border-radius: 6px;
  background: linear-gradient(135deg, #ffb74d, #ff9800);
  color: #fff;
  font-size: 13px;
  font-weight: 600;
  margin-left: 16px;
  flex-shrink: 0;
}
.ml__header-left :deep(.panel-header) {
  flex: 1;
  min-width: 0;
  padding-left: 0;
}
.ml__header-right {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-right: 16px;
  flex-shrink: 0;
}
.ml__week-select {
  padding: 5px 8px;
  border: 1px solid var(--line-color, rgba(0, 0, 0, 0.08));
  border-radius: 4px;
  font-size: 12px;
  color: var(--text-1, rgb(26, 26, 26));
  background: rgb(var(--container-bg-color, 255 255 255));
  outline: none;
}
.ml__history {
  padding: 5px 12px;
  border: 1px solid var(--line-color, rgba(0, 0, 0, 0.08));
  border-radius: 4px;
  background: rgb(var(--container-bg-color, 255 255 255));
  font-size: 12px;
  color: var(--text-2, rgb(102, 102, 102));
  cursor: pointer;
}

.ml__body {
  flex: 1;
  overflow-y: auto;
}
.ml__dates {
  display: flex;
  justify-content: space-around;
  padding: 12px 16px;
  background: rgb(var(--container-bg-color, 255 255 255));
  border-bottom: 1px solid var(--line-color, rgba(0, 0, 0, 0.08));
}
.ml__date {
  position: relative;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 2px;
  padding: 8px 14px;
  border-radius: 8px;
  cursor: pointer;
  transition: background 0.2s;
}
.ml__date:hover {
  background: #f0f7ff;
}
.ml__date--active {
  background: linear-gradient(135deg, #667eea, #764ba2);
}
.ml__date--today {
  border: 2px solid #667eea;
}
.ml__weekday {
  font-size: 12px;
  color: #999;
}
.ml__date--active .ml__weekday {
  color: rgba(255, 255, 255, 0.8);
}
.ml__date-num {
  font-size: 17px;
  font-weight: 600;
  color: var(--text-1, rgb(26, 26, 26));
}
.ml__date--active .ml__date-num {
  color: #fff;
}
.ml__has-meal {
  position: absolute;
  top: 4px;
  right: 4px;
  font-size: 10px;
  color: #52c41a;
}
.ml__date--active .ml__has-meal {
  color: #90ff90;
}
.ml__section {
  padding: 12px 16px;
}
.ml__section-title {
  font-size: 15px;
  font-weight: 600;
  color: var(--text-1, rgb(26, 26, 26));
  margin-bottom: 12px;
}
.ml__meal-card {
  padding: 14px;
  background: rgb(var(--container-bg-color, 255 255 255));
  border: 2px solid transparent;
  border-radius: 8px;
  margin-bottom: 12px;
  transition: border-color 0.2s;
}
.ml__meal-card--selected {
  border-color: #667eea;
}
.ml__meal-head {
  display: flex;
  align-items: center;
  gap: 12px;
}
.ml__meal-icon {
  width: 48px;
  height: 48px;
  display: flex;
  align-items: center;
  justify-content: center;
  border-radius: 8px;
  font-size: 17px;
  font-weight: 600;
  flex-shrink: 0;
}
.ml__meal-icon--lunch {
  background: linear-gradient(135deg, #fff7e6, #ffe4b5);
  color: #ff9800;
}
.ml__meal-icon--dinner {
  background: linear-gradient(135deg, #e6f7ff, #b3e0ff);
  color: #2196f3;
}
.ml__meal-info {
  flex: 1;
}
.ml__meal-name {
  font-size: 15px;
  font-weight: 600;
  color: var(--text-1, rgb(26, 26, 26));
  margin-bottom: 2px;
}
.ml__meal-time {
  font-size: 12px;
  color: #999;
}
.ml__switch {
  position: relative;
  display: inline-block;
  width: 40px;
  height: 22px;
  flex-shrink: 0;
  cursor: pointer;
}
.ml__switch-input {
  opacity: 0;
  width: 0;
  height: 0;
}
.ml__switch-track {
  position: absolute;
  inset: 0;
  border-radius: 11px;
  background: #dcdfe6;
  transition: background 0.2s;
}
.ml__switch-track::after {
  content: '';
  position: absolute;
  top: 2px;
  left: 2px;
  width: 18px;
  height: 18px;
  border-radius: 50%;
  background: rgb(var(--container-bg-color, 255 255 255));
  transition: transform 0.2s;
  box-shadow: 0 1px 3px rgba(0, 0, 0, 0.2);
}
.ml__switch-input:checked + .ml__switch-track {
  background: #667eea;
}
.ml__switch-input:checked + .ml__switch-track::after {
  transform: translateX(18px);
}
.ml__packages {
  margin-top: 12px;
  padding-top: 12px;
  border-top: 1px dashed var(--line-color, rgba(0, 0, 0, 0.08));
  display: flex;
  flex-direction: column;
  gap: 8px;
}
.ml__package {
  padding: 10px 12px;
  border: 1px solid var(--line-color, rgba(0, 0, 0, 0.08));
  border-radius: 6px;
  cursor: pointer;
  transition: all 0.2s;
}
.ml__package:hover {
  border-color: #667eea;
  background: #f8f8ff;
}
.ml__package--selected {
  border-color: #667eea;
  background: #f0f0ff;
}
.ml__package-head {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 4px;
}
.ml__package-name {
  font-size: 13px;
  font-weight: 600;
  color: var(--text-1, rgb(26, 26, 26));
}
.ml__package-price {
  font-size: 15px;
  font-weight: 600;
  color: #ff6b6b;
}
.ml__package-desc {
  font-size: 12px;
  color: #999;
}
.ml__remark {
  padding: 12px 16px;
  background: rgb(var(--container-bg-color, 255 255 255));
  border-top: 1px solid var(--line-color, rgba(0, 0, 0, 0.08));
  position: relative;
}
.ml__remark .ml__section-title {
  margin-bottom: 8px;
}
.ml__textarea {
  width: 100%;
  padding: 8px 10px;
  border: 1px solid var(--line-color, rgba(0, 0, 0, 0.08));
  border-radius: 4px;
  font-size: 13px;
  color: var(--text-1, rgb(26, 26, 26));
  outline: none;
  resize: none;
  box-sizing: border-box;
  font-family: inherit;
  background: rgb(var(--container-bg-color, 255 255 255));
}
.ml__textarea:focus {
  border-color: #667eea;
}
.ml__word-count {
  position: absolute;
  right: 24px;
  bottom: 20px;
  font-size: 11px;
  color: #999;
}
.ml__footer {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding: 12px 16px;
  background: rgb(var(--container-bg-color, 255 255 255));
  border-top: 1px solid var(--line-color, rgba(0, 0, 0, 0.08));
  flex-shrink: 0;
}
.ml__summary {
  display: flex;
  flex-direction: column;
  gap: 4px;
}
.ml__summary-label {
  font-size: 12px;
  color: #999;
}
.ml__summary-content {
  display: flex;
  gap: 8px;
  min-height: 22px;
}
.ml__tag {
  padding: 3px 10px;
  border-radius: 4px;
  font-size: 12px;
  font-weight: 500;
}
.ml__tag--lunch {
  background: #fff7e6;
  color: #ff9800;
}
.ml__tag--dinner {
  background: #e6f7ff;
  color: #2196f3;
}
.ml__summary-empty {
  font-size: 12px;
  color: var(--text-4, rgb(187, 187, 187));
  line-height: 22px;
}
.ml__footer-right {
  display: flex;
  align-items: center;
  gap: 14px;
}
.ml__total {
  text-align: right;
}
.ml__total-label {
  font-size: 12px;
  color: #999;
  display: block;
}
.ml__total-value {
  font-size: 20px;
  font-weight: 600;
  color: #ff6b6b;
}
.ml__submit {
  padding: 8px 18px;
  border: none;
  border-radius: 6px;
  background: linear-gradient(135deg, #667eea, #764ba2);
  color: #fff;
  font-size: 13px;
  font-weight: 500;
  cursor: pointer;
}
.ml__submit:disabled {
  background: #c0c4cc;
  cursor: not-allowed;
}
</style>
