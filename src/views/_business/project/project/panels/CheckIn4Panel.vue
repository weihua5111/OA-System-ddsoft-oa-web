<script setup lang="ts">
/**
 * 打卡面板组件4 - 日历视图带周纪实
 * j前端参考: Checkin4/Checkin.vue
 *
 * 功能说明：
 * 1. 日历展示
 * 2. 日期选择触发打卡
 * 3. 周纪实功能
 * 4. 已打卡日期高亮显示
 */
import { nextTick, onMounted, ref } from 'vue';
import {
  NButton,
  NCalendar,
  NCard,
  NDatePicker,
  NEmpty,
  NForm,
  NFormItem,
  NIcon,
  NInput,
  NModal,
  NSelect,
  useMessage
} from 'naive-ui';
import moment from 'dayjs';
import isSameOrBefore from 'dayjs/plugin/isSameOrBefore';
import { CalendarOutline } from '@vicons/ionicons5';
import { fetchCheckInRecord, fetchClockInList, fetchFindZhou, fetchUpdateZhou } from '@/service/api/checkin';

moment.extend(isSameOrBefore);

const message = useMessage();

/** 已打卡日期列表 */
const checkedDates = ref<string[]>([]);

/** 选中的日期 */
const selectedDate = ref<string>('');

/** 打卡详情弹窗 */
const showRecordModal = ref(false);

/** 周纪实弹窗 */
const showWeekModal = ref(false);

/** 当前选中日期的打卡详情 */
const currentCheckinDetail = ref<any>(null);

/** 周纪实数据 */
const weekContent = ref<string>('');
const weekId = ref<string | null>(null);
const selectedWeek = ref<number | null>(null);
const selectedMonth = ref<number>(Date.now());

/** 周数选项 */
const weekOptions = ref([
  { label: '第1周', value: 1 },
  { label: '第2周', value: 2 },
  { label: '第3周', value: 3 },
  { label: '第4周', value: 4 }
]);

/** 格式化月份 */
const monthFormat = 'YYYY-MM';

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

  if (moment(date).isSameOrBefore(moment(), 'day')) {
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
 * 打开周纪实弹窗
 */
function openWeekModal() {
  showWeekModal.value = true;
  selectedMonth.value = Date.now();
  selectedWeek.value = 1;
  loadWeekContent();
}

/**
 * 加载周纪实内容
 */
async function loadWeekContent() {
  if (!selectedMonth.value || !selectedWeek.value) return;

  const dateStr = moment(selectedMonth.value).format('YYYY-MM-DD');
  try {
    const data = await fetchFindZhou({ clockDate: dateStr, zhou: selectedWeek.value });
    if (data) {
      weekContent.value = data.content || '';
      weekId.value = data.id || null;
    } else {
      weekContent.value = '';
      weekId.value = null;
    }
  } catch (error) {
    console.error('加载周纪实失败:', error);
  }
}

/**
 * 保存周纪实
 */
async function saveWeekContent() {
  try {
    await fetchUpdateZhou({
      id: weekId.value,
      content: weekContent.value,
      zhou: selectedWeek.value,
      clockDate: moment(selectedMonth.value).format('YYYY-MM-DD')
    });
    message.success('保存成功');
    showWeekModal.value = false;
  } catch (error) {
    console.error('保存周纪实失败:', error);
    message.error('保存失败');
  }
}

/**
 * 月份变化
 */
function handleMonthChange(date: number) {
  selectedMonth.value = date;
  loadWeekContent();
}

/**
 * 周数变化
 */
function handleWeekChange(week: number) {
  selectedWeek.value = week;
  loadWeekContent();
}

onMounted(() => {
  loadCheckedDates();
});
</script>

<template>
  <div class="checkin4-panel">
    <NCard :bordered="false" :body-style="{ paddingTop: '1px' }" style="border-radius: 12px; min-height: 380px">
      <template #header>
        <div class="panel-header">
          <span class="panel-title">
            考勤签到
            <span
              class="week-link"
              role="button"
              tabindex="0"
              @click="openWeekModal"
              @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
              @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
            >
              周纪实
            </span>
          </span>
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

      <!-- 周纪实弹窗 -->
      <NModal
        v-model:show="showWeekModal"
        preset="card"
        title="公务员平时考核周纪实表"
        style="width: 600px"
        positive-text="保存"
        negative-text="取消"
        @positive-click="saveWeekContent"
      >
        <NForm label-placement="left" label-width="80">
          <NFormItem label="时间">
            <NDatePicker
              v-model:value="selectedMonth"
              type="month"
              :format="monthFormat"
              style="width: 150px; margin-right: 10px"
              @update:value="handleMonthChange"
            />
            第
            <NSelect
              v-model:value="selectedWeek"
              :options="weekOptions"
              style="width: 100px; margin: 0 10px"
              @update:value="handleWeekChange"
            />
            周
          </NFormItem>
          <NFormItem label="工作纪实">
            <NInput v-model:value="weekContent" type="textarea" :rows="8" placeholder="请输入本周工作纪实..." />
          </NFormItem>
        </NForm>
      </NModal>
    </NCard>
  </div>
</template>

<style scoped>
.checkin4-panel {
  width: 100%;
}

.panel-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 12px 0;
}

.panel-title {
  font-size: 16px;
  font-weight: 600;
  color: var(--text-1);
}

.week-link {
  float: right;
  color: rgb(var(--primary-color));
  font-size: 14px;
  font-weight: normal;
  cursor: pointer;
  margin-right: 0;
}

.week-link:hover {
  text-decoration: underline;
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
