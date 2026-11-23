<script setup lang="ts">
import { computed, ref } from 'vue';

// 20260429-支持动态标题配置
withDefaults(
  defineProps<{
    showBuiltinTitle?: boolean;
    builtinTitle?: string;
    builtinMore?: {
      enabled?: boolean;
      text?: string;
      url?: string;
      openMode?: 'modal' | 'newWindow';
      modalSize?: {
        sizeMode?: 'default' | 'custom';
        width?: number;
        height?: number;
      };
    };
  }>(),
  {
    showBuiltinTitle: true,
    builtinMore: () => ({ enabled: true })
  }
);

const currentWeek = ref('this');
const selectedDate = ref('');
const lunchEnabled = ref(false);
const dinnerEnabled = ref(false);
const selectedLunchPkg = ref<number | null>(null);
const selectedDinnerPkg = ref<number | null>(null);
const selectedMeals = computed(() => {
  const meals: string[] = [];
  if (lunchEnabled.value) meals.push('lunch');
  if (dinnerEnabled.value) meals.push('dinner');
  return meals;
});
const remark = ref('');

const weekDays = ref([
  { weekday: '周一', date: '2026-04-27', dateNum: 27, isToday: false, hasMeal: false },
  { weekday: '周二', date: '2026-04-28', dateNum: 28, isToday: true, hasMeal: true },
  { weekday: '周三', date: '2026-04-29', dateNum: 29, isToday: false, hasMeal: false },
  { weekday: '周四', date: '2026-04-30', dateNum: 30, isToday: false, hasMeal: true },
  { weekday: '周五', date: '2026-05-01', dateNum: 1, isToday: false, hasMeal: false }
]);

const lunchPackages = ref([
  { id: 1, name: '标准套餐', price: 25, desc: '两荤一素+米饭+汤' },
  { id: 2, name: '精品套餐', price: 35, desc: '两荤两素+米饭+汤+水果' },
  { id: 3, name: '商务套餐', price: 45, desc: '三荤一素+米饭+汤+水果+饮品' }
]);

const dinnerPackages = ref([
  { id: 1, name: '简餐', price: 20, desc: '一荤两素+米饭' },
  { id: 2, name: '标准套餐', price: 30, desc: '两荤一素+米饭+汤' },
  { id: 3, name: '豪华套餐', price: 40, desc: '三荤两素+米饭+汤+水果' }
]);

const selectDate = (date: string) => {
  selectedDate.value = date;
};

const toggleMeal = (meal: string) => {
  // 20261019-chenweihua-原 console.log 已随控制台降噪移除，保留空实现
};

const selectLunchPackage = (pkgId: number) => {
  selectedLunchPkg.value = pkgId;
};

const selectDinnerPackage = (pkgId: number) => {
  selectedDinnerPkg.value = pkgId;
};

const totalPrice = computed(() => {
  let total = 0;
  if (lunchEnabled.value && selectedLunchPkg.value) {
    const pkg = lunchPackages.value.find(p => p.id === selectedLunchPkg.value);
    if (pkg) total += pkg.price;
  }
  if (dinnerEnabled.value && selectedDinnerPkg.value) {
    const pkg = dinnerPackages.value.find(p => p.id === selectedDinnerPkg.value);
    if (pkg) total += pkg.price;
  }
  return total;
});

const canSubmit = computed(() => {
  return (lunchEnabled.value && selectedLunchPkg.value) || (dinnerEnabled.value && selectedDinnerPkg.value);
});

const showHistory = () => {
  // 20261019-chenweihua-原 console.log 已随控制台降噪移除，保留空实现
};
const submitOrder = () => {
  // 20261019-chenweihua-原 console.log 已随控制台降噪移除，保留空实现
};

// 20260429-更多按钮点击处理
const handleBuiltinMore = () => {
  if (builtinMore?.url) {
    if (builtinMore?.openMode === 'newWindow') {
      window.open(builtinMore.url, '_blank');
    }
  }
};
</script>

<template>
  <div class="meal-panel">
    <!-- 顶部标题 -->
    <!-- 20260429-显示内置标题：根据配置控制标题栏显示 -->
    <div v-if="showBuiltinTitle !== false" class="panel-header">
      <div class="header-left">
        <svg class="header-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
          <path d="M18 8h1a4 4 0 0 1 0 8h-1" />
          <path d="M2 8h16v9a4 4 0 0 1-4 4H6a4 4 0 0 1-4-4V8z" />
          <line x1="6" y1="1" x2="6" y2="4" />
          <line x1="10" y1="1" x2="10" y2="4" />
          <line x1="14" y1="1" x2="14" y2="4" />
        </svg>
        <span class="header-title">{{ builtinTitle || '订餐服务' }}</span>
      </div>
      <div class="header-right">
        <ElSelect v-model="currentWeek" size="small" class="week-select">
          <ElOption label="本周" value="this" />
          <ElOption label="下周" value="next" />
        </ElSelect>
        <ElButton size="small" @click="showHistory">历史记录</ElButton>
        <ElButton v-if="builtinMore?.enabled !== false" type="primary" link size="small" @click="handleBuiltinMore">
          {{ builtinMore?.text || '更多' }}
          <i class="el-icon-arrow-right"></i>
        </ElButton>
      </div>
    </div>

    <!-- 日期选择 -->
    <div class="date-selector">
      <div
        v-for="day in weekDays"
        :key="day.date"
        class="date-item"
        :class="{ active: selectedDate === day.date, today: day.isToday }"
        role="button"
        tabindex="0"
        @click="selectDate(day.date)"
        @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
        @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
      >
        <span class="weekday">{{ day.weekday }}</span>
        <span class="date-num">{{ day.dateNum }}</span>
        <span v-if="day.hasMeal" class="has-meal">
          <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3">
            <polyline points="20 6 9 17 4 12" />
          </svg>
        </span>
      </div>
    </div>

    <!-- 餐次选择 -->
    <div class="meal-section">
      <div class="section-title">
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
          <rect x="3" y="4" width="18" height="18" rx="2" ry="2" />
          <line x1="16" y1="2" x2="16" y2="6" />
          <line x1="8" y1="2" x2="8" y2="6" />
          <line x1="3" y1="10" x2="21" y2="10" />
        </svg>
        请选择餐次
      </div>

      <div class="meal-options">
        <!-- 午餐 -->
        <div class="meal-card lunch" :class="{ selected: selectedMeals.includes('lunch') }">
          <div class="meal-header">
            <div class="meal-icon">
              <svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                <path d="M18 8h1a4 4 0 0 1 0 8h-1" />
                <path d="M2 8h16v9a4 4 0 0 1-4 4H6a4 4 0 0 1-4-4V8z" />
              </svg>
            </div>
            <div class="meal-info">
              <div class="meal-name">午餐</div>
              <div class="meal-time">11:30 - 13:00</div>
            </div>
            <ElSwitch v-model="lunchEnabled" @change="toggleMeal('lunch')" />
          </div>

          <div v-if="lunchEnabled" class="meal-details">
            <div class="套餐列表">
              <div
                v-for="pkg in lunchPackages"
                :key="pkg.id"
                class="package-item"
                :class="{ selected: selectedLunchPkg === pkg.id }"
                role="button"
                tabindex="0"
                @click="selectLunchPackage(pkg.id)"
                @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
                @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
              >
                <div class="package-header">
                  <span class="package-name">{{ pkg.name }}</span>
                  <span class="package-price">¥{{ pkg.price }}</span>
                </div>
                <div class="package-desc">{{ pkg.desc }}</div>
              </div>
            </div>
          </div>
        </div>

        <!-- 晚餐 -->
        <div class="meal-card dinner" :class="{ selected: selectedMeals.includes('dinner') }">
          <div class="meal-header">
            <div class="meal-icon">
              <svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                <path d="M12 2a10 10 0 1 0 10 10 4 4 0 0 1-5-5 4 4 0 0 1-5-5" />
                <path d="M8.5 8.5v.01" />
                <path d="M16 15.5v.01" />
                <path d="M12 12v.01" />
                <path d="M11 17v.01" />
                <path d="M7 14v.01" />
              </svg>
            </div>
            <div class="meal-info">
              <div class="meal-name">晚餐</div>
              <div class="meal-time">17:30 - 19:30</div>
            </div>
            <ElSwitch v-model="dinnerEnabled" @change="toggleMeal('dinner')" />
          </div>

          <div v-if="dinnerEnabled" class="meal-details">
            <div class="套餐列表">
              <div
                v-for="pkg in dinnerPackages"
                :key="pkg.id"
                class="package-item"
                :class="{ selected: selectedDinnerPkg === pkg.id }"
                role="button"
                tabindex="0"
                @click="selectDinnerPackage(pkg.id)"
                @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
                @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
              >
                <div class="package-header">
                  <span class="package-name">{{ pkg.name }}</span>
                  <span class="package-price">¥{{ pkg.price }}</span>
                </div>
                <div class="package-desc">{{ pkg.desc }}</div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>

    <!-- 备注 -->
    <div v-if="lunchEnabled || dinnerEnabled" class="remark-section">
      <div class="section-title">
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
          <path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7" />
          <path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z" />
        </svg>
        备注信息
      </div>
      <ElInput
        v-model="remark"
        type="textarea"
        :rows="2"
        placeholder="如有特殊需求请在此说明..."
        maxlength="100"
        show-word-limit
      />
    </div>

    <!-- 底部确认 -->
    <div class="panel-footer">
      <div class="order-summary">
        <div class="summary-label">已选套餐</div>
        <div class="summary-content">
          <span v-if="lunchEnabled && selectedLunchPkg" class="meal-tag lunch">午餐 ×1</span>
          <span v-if="dinnerEnabled && selectedDinnerPkg" class="meal-tag dinner">晚餐 ×1</span>
        </div>
      </div>
      <div class="footer-right">
        <div class="total-price">
          <span class="price-label">合计</span>
          <span class="price-value">¥{{ totalPrice }}</span>
        </div>
        <ElButton type="primary" :disabled="!canSubmit" @click="submitOrder">确认订餐</ElButton>
      </div>
    </div>
  </div>
</template>

<style scoped>
.meal-panel {
  width: 100%;
  height: 100%;
  background: #f8f9fb;
  display: flex;
  flex-direction: column;
  font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif;
}

.panel-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 16px 20px;
  background: rgb(var(--container-bg-color, 255 255 255));
  border-bottom: 1px solid var(--line-color, rgba(0, 0, 0, 0.08));
}

.header-left {
  display: flex;
  align-items: center;
  gap: 10px;
}

.header-icon {
  width: 24px;
  height: 24px;
  color: #ff9800;
}

.header-title {
  font-size: 18px;
  font-weight: 600;
  color: var(--text-1, rgb(26, 26, 26));
}

.header-right {
  display: flex;
  align-items: center;
  gap: 12px;
}

.week-select {
  width: 100px;
}

.date-selector {
  display: flex;
  justify-content: space-around;
  padding: 16px 20px;
  background: rgb(var(--container-bg-color, 255 255 255));
  margin-bottom: 12px;
}

.date-item {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 4px;
  padding: 12px 16px;
  cursor: pointer;
  transition: all 0.2s;
  position: relative;
}

.date-item:hover {
  background: #f0f7ff;
}

.date-item.active {
  background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
  color: #fff;
}

.date-item.today {
  border: 2px solid #667eea;
}

.weekday {
  font-size: 12px;
  color: #999;
}

.date-item.active .weekday {
  color: rgba(255, 255, 255, 0.8);
}

.date-num {
  font-size: 18px;
  font-weight: 600;
  color: var(--text-1, rgb(26, 26, 26));
}

.date-item.active .date-num {
  color: #fff;
}

.has-meal {
  position: absolute;
  top: 6px;
  right: 6px;
  color: #52c41a;
}

.date-item.active .has-meal {
  color: #90ff90;
}

.meal-section {
  flex: 1;
  padding: 0 20px;
  overflow-y: auto;
}

.section-title {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 15px;
  font-weight: 600;
  color: var(--text-1, rgb(26, 26, 26));
  margin-bottom: 12px;
}

.section-title svg {
  color: #667eea;
}

.meal-options {
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.meal-card {
  background: rgb(var(--container-bg-color, 255 255 255));
  padding: 16px;
  border: 2px solid transparent;
  transition: all 0.2s;
}

.meal-card.selected {
  border-color: #667eea;
}

.meal-header {
  display: flex;
  align-items: center;
  gap: 12px;
}

.meal-icon {
  width: 56px;
  height: 56px;
  display: flex;
  align-items: center;
  justify-content: center;
}

.lunch .meal-icon {
  background: linear-gradient(135deg, #fff7e6 0%, #ffe4b5 100%);
  color: #ff9800;
}

.dinner .meal-icon {
  background: linear-gradient(135deg, #e6f7ff 0%, #b3e0ff 100%);
  color: #2196f3;
}

.meal-info {
  flex: 1;
}

.meal-name {
  font-size: 16px;
  font-weight: 600;
  color: var(--text-1, rgb(26, 26, 26));
  margin-bottom: 2px;
}

.meal-time {
  font-size: 12px;
  color: #999;
}

.meal-details {
  margin-top: 16px;
  padding-top: 16px;
  border-top: 1px dashed var(--line-color, rgba(0, 0, 0, 0.08));
}

.package-list {
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.package-item {
  padding: 12px;
  border: 1px solid var(--line-color, rgba(0, 0, 0, 0.08));
  cursor: pointer;
  transition: all 0.2s;
}

.package-item:hover {
  border-color: #667eea;
  background: #f8f8ff;
}

.package-item.selected {
  border-color: #667eea;
  background: #f0f0ff;
}

.package-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 4px;
}

.package-name {
  font-size: 14px;
  font-weight: 600;
  color: var(--text-1, rgb(26, 26, 26));
}

.package-price {
  font-size: 16px;
  font-weight: 600;
  color: #ff6b6b;
}

.package-desc {
  font-size: 12px;
  color: #999;
}

.remark-section {
  padding: 16px 20px;
  background: rgb(var(--container-bg-color, 255 255 255));
  margin-top: 12px;
}

.footer-right {
  display: flex;
  align-items: center;
  gap: 16px;
}

.total-price {
  text-align: right;
}

.price-label {
  font-size: 12px;
  color: #999;
}

.price-value {
  font-size: 20px;
  font-weight: 600;
  color: #ff6b6b;
}

.panel-footer {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 16px 20px;
  background: rgb(var(--container-bg-color, 255 255 255));
  border-top: 1px solid var(--line-color, rgba(0, 0, 0, 0.08));
}

.order-summary {
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.summary-label {
  font-size: 12px;
  color: #999;
}

.summary-content {
  display: flex;
  gap: 8px;
}

.meal-tag {
  padding: 4px 10px;
  font-size: 12px;
  font-weight: 500;
}

.meal-tag.lunch {
  background: #fff7e6;
  color: #ff9800;
}

.meal-tag.dinner {
  background: #e6f7ff;
  color: #2196f3;
}
</style>
