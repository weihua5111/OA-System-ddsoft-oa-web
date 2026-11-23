<script setup lang="ts">
/**
 * 值班管理视图
 * j前端参考: dutyManagement.vue
 *
 * 功能说明：
 * 1. 值班表展示
 * 2. 值班人员管理
 * 3. 班次筛选
 * 4. 月份切换
 */
import { computed, onMounted, ref } from 'vue';
import {
  NAvatar,
  NBadge,
  NButton,
  NCalendar,
  NCard,
  NDataTable,
  NEmpty,
  NGi,
  NGrid,
  NIcon,
  NSelect,
  NSpin,
  NTag,
  useMessage
} from 'naive-ui';
import type { DataTableColumns } from 'naive-ui';
import { ChevronBackOutline, ChevronForwardOutline, RefreshOutline, TodayOutline } from '@vicons/ionicons5';
import { fetchDutyList, fetchOndutyList } from '@/service/api/project';
import type { DutyRecord, DutyUser } from '@/types/api/project';

const message = useMessage();
const loading = ref(false);
const dutyRecords = ref<DutyRecord[]>([]);
const currentYear = ref(new Date().getFullYear());
const currentMonth = ref(new Date().getMonth() + 1);

// 统计数据
const statsData = computed(() => ({
  total: dutyRecords.value.length,
  dayShift: dutyRecords.value.filter(r => r.type === 'day').length,
  nightShift: dutyRecords.value.filter(r => r.type === 'night').length,
  abnormal: dutyRecords.value.filter(r => r.status === 'abnormal').length
}));

const columns: DataTableColumns<DutyRecord> = [
  {
    title: '日期',
    key: 'date',
    width: 120,
    render(row) {
      return row.date?.substring(0, 10) || '-';
    }
  },
  {
    title: '班次',
    key: 'typeText',
    width: 100,
    render(row) {
      return h(
        NTag,
        {
          type: row.type === 'day' ? 'success' : 'warning',
          size: 'small',
          round: true
        },
        { default: () => row.typeText || (row.type === 'day' ? '白班' : '夜班') }
      );
    }
  },
  {
    title: '带班领导',
    key: 'leaderList',
    width: 200,
    render(row: DutyRecord) {
      const leaders = row.leaderList || [];
      return h(
        'div',
        { class: 'user-list' },
        leaders.map((u: DutyUser) => h('span', { class: 'user-tag' }, u.name))
      );
    }
  },
  {
    title: '值班人员',
    key: 'ontudyList',
    width: 250,
    render(row: DutyRecord) {
      const users = row.ontudyList || [];
      return h(
        'div',
        { class: 'user-list' },
        users.map((u: DutyUser) => h('span', { class: 'user-tag' }, u.name))
      );
    }
  },
  {
    title: '状态',
    key: 'status',
    width: 100,
    render(row) {
      return h(
        NTag,
        {
          type: row.status === 'normal' ? 'success' : 'warning',
          size: 'small',
          round: true
        },
        {
          default: () => (row.status === 'normal' ? '正常' : '异常')
        }
      );
    }
  },
  {
    title: '操作',
    key: 'actions',
    width: 100,
    render(row) {
      return h(
        NButton,
        {
          size: 'small',
          type: row.isEdit === 1 ? 'primary' : 'default',
          text: true,
          disabled: row.isEdit !== 1
        },
        { default: () => '编辑' }
      );
    }
  }
];

// 加载值班列表
async function loadDutyList() {
  loading.value = true;

  try {
    const res = await fetchOndutyList(currentYear.value, currentMonth.value);
    if (res?.data) {
      dutyRecords.value = res.data;
    }
  } catch (error) {
    console.error('加载值班列表失败:', error);
    message.error('加载值班列表失败');
  } finally {
    loading.value = false;
  }
}

// 上个月
function prevMonth() {
  if (currentMonth.value === 1) {
    currentMonth.value = 12;
    currentYear.value--;
  } else {
    currentMonth.value--;
  }
  loadDutyList();
}

// 下个月
function nextMonth() {
  if (currentMonth.value === 12) {
    currentMonth.value = 1;
    currentYear.value++;
  } else {
    currentMonth.value++;
  }
  loadDutyList();
}

// 回到今天
function goToToday() {
  currentYear.value = new Date().getFullYear();
  currentMonth.value = new Date().getMonth() + 1;
  loadDutyList();
}

// 刷新
function handleRefresh() {
  loadDutyList();
  message.success('刷新成功');
}

// 月份显示
const monthDisplay = computed(() => `${currentYear.value}年${currentMonth.value}月`);

onMounted(() => {
  loadDutyList();
});
</script>

<template>
  <div class="duty-management-view">
    <!-- 页面头部 -->
    <div class="page-header">
      <div class="header-left">
        <h2>值班管理</h2>
        <p>管理公司日常值班安排</p>
      </div>
    </div>

    <!-- 统计概览 -->
    <NGrid :cols="4" :x-gap="16" :y-gap="16" style="margin-bottom: 16px">
      <NGi>
        <NCard :bordered="false" style="border-radius: 8px">
          <div class="stat-item">
            <div class="stat-value">{{ statsData.total }}</div>
            <div class="stat-label">值班天数</div>
          </div>
        </NCard>
      </NGi>
      <NGi>
        <NCard :bordered="false" style="border-radius: 8px">
          <div class="stat-item">
            <div class="stat-value success">{{ statsData.dayShift }}</div>
            <div class="stat-label">白班</div>
          </div>
        </NCard>
      </NGi>
      <NGi>
        <NCard :bordered="false" style="border-radius: 8px">
          <div class="stat-item">
            <div class="stat-value warning">{{ statsData.nightShift }}</div>
            <div class="stat-label">夜班</div>
          </div>
        </NCard>
      </NGi>
      <NGi>
        <NCard :bordered="false" style="border-radius: 8px">
          <div class="stat-item">
            <div class="stat-value error">{{ statsData.abnormal }}</div>
            <div class="stat-label">异常</div>
          </div>
        </NCard>
      </NGi>
    </NGrid>

    <!-- 操作栏 -->
    <NCard :bordered="false" style="border-radius: 8px; margin-bottom: 16px">
      <div class="toolbar">
        <div class="toolbar-left">
          <NButton quaternary circle @click="prevMonth">
            <template #icon>
              <NIcon :component="ChevronBackOutline" aria-hidden="true" />
            </template>
          </NButton>
          <span class="month-display">{{ monthDisplay }}</span>
          <NButton quaternary circle @click="nextMonth">
            <template #icon>
              <NIcon :component="ChevronForwardOutline" aria-hidden="true" />
            </template>
          </NButton>
          <NButton @click="goToToday">
            <template #icon>
              <NIcon :component="TodayOutline" aria-hidden="true" />
            </template>
            本月
          </NButton>
        </div>
        <div class="toolbar-right">
          <NButton @click="handleRefresh">
            <template #icon>
              <NIcon :component="RefreshOutline" aria-hidden="true" />
            </template>
            刷新
          </NButton>
        </div>
      </div>
    </NCard>

    <!-- 值班列表 -->
    <NCard :bordered="false" style="border-radius: 8px">
      <NSpin :show="loading">
        <NEmpty v-if="!loading && dutyRecords.length === 0" description="暂无值班记录" />
        <NDataTable
          v-else
          :columns="columns"
          :data="dutyRecords"
          :row-key="(row: DutyRecord) => row.id"
          :pagination="true"
          :page-sizes="[10, 20, 50]"
          striped
        />
      </NSpin>
    </NCard>
  </div>
</template>

<style scoped>
.duty-management-view {
  padding: 16px;
  min-height: 100%;
}

.page-header {
  padding: 20px 24px;
  background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
  border-radius: 12px;
  color: #fff;
  margin-bottom: 16px;
}

.header-left h2 {
  margin: 0 0 4px 0;
  font-size: 20px;
  font-weight: 600;
}

.header-left p {
  margin: 0;
  font-size: 14px;
  opacity: 0.9;
}

.stat-item {
  text-align: center;
  padding: 8px;
}

.stat-value {
  font-size: 28px;
  font-weight: 600;
  color: var(--text-1);
}

.stat-value.success {
  color: #52c41a;
}
.stat-value.warning {
  color: #fa8c16;
}
.stat-value.error {
  color: #d03050;
}

.stat-label {
  font-size: 13px;
  color: var(--text-2);
  margin-top: 4px;
}

.toolbar {
  display: flex;
  justify-content: space-between;
  align-items: center;
}

.toolbar-left {
  display: flex;
  align-items: center;
  gap: 12px;
}

.month-display {
  font-size: 16px;
  font-weight: 500;
  color: var(--text-1);
  min-width: 100px;
  text-align: center;
}

.toolbar-right {
  display: flex;
  gap: 12px;
}

.user-list {
  display: flex;
  flex-wrap: wrap;
  gap: 4px;
}

.user-tag {
  display: inline-block;
  padding: 2px 8px;
  background: var(--fill-3);
  border-radius: 4px;
  font-size: 12px;
  color: var(--text-2);
}

:deep(.n-card) {
  border-radius: 8px;
}
</style>
