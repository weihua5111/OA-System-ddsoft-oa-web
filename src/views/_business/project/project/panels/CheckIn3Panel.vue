<script setup lang="ts">
/**
 * 打卡面板组件3 - 日历视图
 * j前端参考: Checkin3/Checkin.vue
 *
 * 功能说明：
 * 1. 日历展示
 * 2. 日期选择触发打卡
 * 3. 已打卡日期高亮显示
 */
import { nextTick, onMounted, ref } from 'vue';
import { NButton, NCalendar, NCard, NEmpty, NIcon, NModal, useMessage } from 'naive-ui';
import moment from 'dayjs';
import isSameOrBefore from 'dayjs/plugin/isSameOrBefore';
import { CalendarOutline } from '@vicons/ionicons5';
import { fetchCheckInRecord, fetchClockInList } from '@/service/api/checkin';

moment.extend(isSameOrBefore);

const message = useMessage();

/** 已打卡日期列表 */
const checkedDates = ref<string[]>([]);

/** 选中的日期 */
const selectedDate = ref<string>('');

/** 打卡弹窗 */
const showCheckinModal = ref(false);

/** 打卡详情弹窗 */
const showRecordModal = ref(false);

/** 当前选中日期的打卡详情 */
const currentCheckinDetail = ref<any>(null);

/**
 * 加载已打卡日期列表
 */
async function loadCheckedDates() {
  try {
    const data = await fetchCheckInRecord();
    if (data && Array.isArray(data)) {
      checkedDates.value = data.map((item: any) => item.clockInDate);
    }
  } catch (error) {
    console.error('加载打卡日期失败:', error);
  }
}

/**
 * 加载指定日期的打卡详情
 */
async function loadCheckinDetail(date: string) {
  try {
    const data = await fetchClockInList({ clockInDate: date });
    if (data) {
      currentCheckinDetail.value = data;
      showRecordModal.value = true;
    }
  } catch (error) {
    console.error('加载打卡详情失败:', error);
  }
}

/**
 * 选择日期
 */
function handleSelect(date: Date) {
  selectedDate.value = moment(date).format('YYYY-MM-DD');

  // 如果是今天或之前的日期，打开打卡弹窗
  if (moment(date).isSameOrBefore(moment(), 'day')) {
    showCheckinModal.value = true;
    nextTick(() => {
      loadCheckinDetail(selectedDate.value);
    });
  }
}

/**
 * 判断日期是否已打卡
 */
function isCheckedDate(date: Date): boolean {
  const dateStr = moment(date).format('YYYY-MM-DD');
  return checkedDates.value.includes(dateStr);
}

/**
 * 打卡成功回调
 */
function handleCheckin() {
  loadCheckedDates();
}

/**
 * 自定义日期渲染
 */
function renderDate(date: Date) {
  if (isCheckedDate(date)) {
    return {
      text: date.getDate().toString(),
      style: { color: '#18a058' }
    };
  }
  return { text: date.getDate().toString() };
}

onMounted(() => {
  loadCheckedDates();
});
</script>

<template>
  <div class="checkin3-panel">
    <NCard :bordered="false" :body-style="{ padding: '12px' }" style="border-radius: 12px; min-height: 320px">
      <template #header>
        <div class="panel-header">
          <span class="panel-title">考勤打卡</span>
          <NIcon :component="CalendarOutline" :size="18" color="#878f9e" aria-hidden="true" />
        </div>
      </template>

      <NCalendar
        :is-date-disabled="(date: Date) => moment(date).isAfter(moment(), 'day')"
        @update:value="handleSelect"
      />

      <!-- 打卡详情弹窗 -->
      <NModal v-model:show="showRecordModal" preset="card" title="打卡记录" style="width: 400px">
        <div v-if="currentCheckinDetail" class="record-content">
          <div class="record-item">
            <span class="record-label">打卡日期：</span>
            <span class="record-value">{{ selectedDate }}</span>
          </div>
          <div v-if="currentCheckinDetail.startTime" class="record-item">
            <span class="record-label">上班时间：</span>
            <span class="record-value">{{ currentCheckinDetail.startTime }}</span>
          </div>
          <div v-if="currentCheckinDetail.endTime" class="record-item">
            <span class="record-label">下班时间：</span>
            <span class="record-value">{{ currentCheckinDetail.endTime }}</span>
          </div>
          <div v-if="currentCheckinDetail.address" class="record-item">
            <span class="record-label">打卡地点：</span>
            <span class="record-value">{{ currentCheckinDetail.address }}</span>
          </div>
        </div>
        <div v-else class="no-record">
          <NEmpty description="暂无打卡记录" />
        </div>
      </NModal>
    </NCard>
  </div>
</template>

<style scoped>
.checkin3-panel {
  width: 100%;
}

.panel-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding-bottom: 12px;
}

.panel-title {
  font-size: 16px;
  font-weight: 600;
  color: var(--text-1);
}

.record-content {
  padding: 10px 0;
}

.record-item {
  display: flex;
  padding: 8px 0;
  border-bottom: 1px solid var(--line-color);
}

.record-item:last-child {
  border-bottom: none;
}

.record-label {
  width: 100px;
  color: #878f9e;
  font-size: 14px;
}

.record-value {
  flex: 1;
  color: var(--text-1);
  font-size: 14px;
}

.no-record {
  padding: 30px 0;
  text-align: center;
}

:deep(.n-card) {
  border-radius: 12px;
}

:deep(.n-calendar) {
  width: 100%;
}

:deep(.n-calendar-header) {
  display: none;
}
</style>
