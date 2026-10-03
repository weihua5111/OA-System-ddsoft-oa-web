<script setup lang="ts">
/**
 * 考勤记录页面
 * 支持日/周/月/季度考勤汇总
 * @author chenweihua
 */
import { computed, reactive, ref, watch } from 'vue';
import {
  NButton,
  NCard,
  NDataTable,
  NDatePicker,
  NDescriptions,
  NDescriptionsItem,
  NGi,
  NGrid,
  NInput,
  NSelect,
  NSpace,
  NSpin,
  NStatistic,
  NTabPane,
  NTabs,
  NTag,
  useMessage
} from 'naive-ui';
import type { DataTableColumns } from 'naive-ui';
import { fetchMonthRecords, fetchOutsideRecords, fetchUserLocation } from '@/service/api/modules/attendance';

defineOptions({ name: 'AttendanceRecords' });

const message = useMessage();

// 日/周/月/季度 tab
const activeTab = ref('day');

// 筛选条件
const searchForm = reactive({
  keyword: '',
  startDate: null as number | null,
  endDate: null as number | null,
  type: null as string | null
});

// 加载状态
const loading = ref(false);
const records = ref<any[]>([]);

// 当天统计
const todayStats = reactive({
  total: 0,
  normal: 0,
  late: 0,
  earlyLeave: 0,
  absent: 0
});

// 日志记录表格列
const dayColumns: DataTableColumns<any> = [
  { title: '公司', key: 'companyName', width: 150 },
  { title: '部门', key: 'detName', width: 120 },
  { title: '姓名', key: 'userName', width: 100 },
  { title: '日期', key: 'clockInDate', width: 120, render: row => row.clockInDate?.substring(0, 10) || '-' },
  { title: '上班打卡', key: 'workStartTime', width: 100 },
  {
    title: '上班状态',
    key: 'workStartStatus',
    width: 100,
    render: row => {
      const status = row.workStartStatus || row.status;
      return h(NTag, { type: getStatusType(status), size: 'small' }, { default: () => status || '正常' });
    }
  },
  { title: '下班打卡', key: 'workEndTime', width: 100 },
  {
    title: '下班状态',
    key: 'workEndStatus',
    width: 100,
    render: row => {
      const status = row.workEndStatus || row.status;
      return h(NTag, { type: getStatusType(status), size: 'small' }, { default: () => status || '正常' });
    }
  },
  {
    title: '考勤结果',
    key: 'result',
    width: 100,
    render: row => {
      if (row.absent === '1') return h(NTag, { type: 'error', size: 'small' }, { default: () => '旷工' });
      if (row.lateMinutes > 0)
        return h(NTag, { type: 'warning', size: 'small' }, { default: () => `迟到${row.lateMinutes}分钟` });
      if (row.earlyLeaveMinutes > 0)
        return h(NTag, { type: 'warning', size: 'small' }, { default: () => `早退${row.earlyLeaveMinutes}分钟` });
      return h(NTag, { type: 'success', size: 'small' }, { default: () => '正常' });
    }
  }
];

// 周/月/季度表格列
const otherColumns: DataTableColumns<any> = [
  { title: '姓名', key: 'userName', width: 100 },
  { title: '部门', key: 'deptName', width: 150 },
  { title: '日期', key: 'checkInDate', width: 120, render: row => row.checkInDate?.substring(0, 10) || '-' },
  { title: '上班打卡', key: 'workStartTime', width: 100 },
  { title: '下班打卡', key: 'workEndTime', width: 100 },
  {
    title: '上班状态',
    key: 'workStartStatus',
    width: 100,
    render: row =>
      h(
        NTag,
        { type: getStatusType(row.workStartStatus), size: 'small' },
        { default: () => row.workStartStatus || '正常' }
      )
  },
  {
    title: '下班状态',
    key: 'workEndStatus',
    width: 100,
    render: row =>
      h(NTag, { type: getStatusType(row.workEndStatus), size: 'small' }, { default: () => row.workEndStatus || '正常' })
  },
  { title: '迟到(分钟)', key: 'lateMinutes', width: 100 },
  { title: '早退(分钟)', key: 'earlyLeaveMinutes', width: 100 }
];

// 状态颜色
function getStatusType(status: string) {
  if (!status) return 'success';
  if (status.includes('正常')) return 'success';
  if (status.includes('迟到')) return 'warning';
  if (status.includes('早退')) return 'warning';
  if (status.includes('旷工') || status.includes('缺勤')) return 'error';
  return 'default';
}

// 加载数据
async function loadRecords() {
  loading.value = true;
  try {
    const startDate = searchForm.startDate ? new Date(searchForm.startDate).toISOString().substring(0, 10) : '';
    const endDate = searchForm.endDate ? new Date(searchForm.endDate).toISOString().substring(0, 10) : '';
    const res = await fetchMonthRecords(startDate, endDate);
    records.value = res || [];
    // 统计
    todayStats.total = records.value.length;
    todayStats.normal = records.value.filter(r => !r.lateMinutes && !r.earlyLeaveMinutes && r.absent !== '1').length;
    todayStats.late = records.value.filter(r => r.lateMinutes > 0).length;
    todayStats.earlyLeave = records.value.filter(r => r.earlyLeaveMinutes > 0).length;
    todayStats.absent = records.value.filter(r => r.absent === '1').length;
  } catch (e) {
    message.error('加载考勤记录失败');
  } finally {
    loading.value = false;
  }
}

// 搜索
function handleSearch() {
  loadRecords();
}

// 重置
function handleReset() {
  searchForm.keyword = '';
  searchForm.startDate = null;
  searchForm.endDate = null;
  searchForm.type = null;
  loadRecords();
}

// 导出
function handleExport() {
  message.info('导出功能开发中');
}

// tab切换
watch(activeTab, () => {
  loadRecords();
});

loadRecords();
</script>

<template>
  <div class="attendance-records p-16px">
    <NCard>
      <!-- 顶部统计 -->
      <NGrid :cols="5" :x-gap="16" class="mb-16px">
        <NGi>
          <NStatistic label="应到天数">{{ todayStats.total }}</NStatistic>
        </NGi>
        <NGi>
          <NStatistic label="正常天数">
            <template #suffix>
              <NTag type="success" size="small">{{ todayStats.normal }}</NTag>
            </template>
          </NStatistic>
        </NGi>
        <NGi>
          <NStatistic label="迟到天数">
            <template #suffix>
              <NTag type="warning" size="small">{{ todayStats.late }}</NTag>
            </template>
          </NStatistic>
        </NGi>
        <NGi>
          <NStatistic label="早退天数">
            <template #suffix>
              <NTag type="warning" size="small">{{ todayStats.earlyLeave }}</NTag>
            </template>
          </NStatistic>
        </NGi>
        <NGi>
          <NStatistic label="旷工天数">
            <template #suffix>
              <NTag type="error" size="small">{{ todayStats.absent }}</NTag>
            </template>
          </NStatistic>
        </NGi>
      </NGrid>

      <!-- 日/周/月/季度切换 -->
      <NTabs v-model:value="activeTab" type="line">
        <NTabPane name="day" tab="日考勤" />
        <NTabPane name="week" tab="周考勤" />
        <NTabPane name="month" tab="月考勤" />
        <NTabPane name="quarter" tab="季度考勤" />
      </NTabs>

      <!-- 筛选栏 -->
      <div class="mb-16px flex items-center gap-12px">
        <NInput v-model:value="searchForm.keyword" placeholder="搜索姓名/部门" clearable style="width: 200px" />
        <NDatePicker
          v-model:value="searchForm.startDate"
          type="date"
          placeholder="开始日期"
          clearable
          style="width: 150px"
        />
        <span>-</span>
        <NDatePicker
          v-model:value="searchForm.endDate"
          type="date"
          placeholder="结束日期"
          clearable
          style="width: 150px"
        />
        <NButton type="primary" @click="handleSearch">查询</NButton>
        <NButton @click="handleReset">重置</NButton>
        <NButton type="info" ghost @click="handleExport">导出</NButton>
      </div>

      <!-- 表格 -->
      <NSpin :show="loading">
        <NDataTable
          :columns="activeTab === 'day' ? dayColumns : otherColumns"
          :data="records"
          :pagination="{ pageSize: 20 }"
          :bordered="false"
          :row-key="(row: any) => row.id"
        />
      </NSpin>
    </NCard>
  </div>
</template>

<style scoped lang="scss">
.attendance-records {
  background: var(--n-color);
  min-height: calc(100vh - 120px);
}
</style>
