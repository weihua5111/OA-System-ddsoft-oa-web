<script setup lang="ts">
/**
 * 项目列表页面
 * 展示项目列表，支持搜索、筛选和新建
 */
import { computed, onMounted, ref } from 'vue';
import type { Component } from 'vue';
import { h } from 'vue';
import {
  NButton,
  NCard,
  NDataTable,
  NDatePicker,
  NIcon,
  NInput,
  NProgress,
  NSelect,
  NSpace,
  NTag,
  useMessage
} from 'naive-ui';
import type { DataTableColumns } from 'naive-ui';
// 统计卡片图标（与 /oa/contract/list 统计卡同款图标风格）
import {
  AddCircleOutline,
  CheckmarkCircleOutline,
  CheckmarkDoneOutline,
  FolderOpenOutline,
  HourglassOutline,
  TimerOutline,
  WarningOutline
} from '@vicons/ionicons5';

// 导入h函数

// 项目类型选项
const typeOptions = [
  { label: '内部项目', value: '内部项目' },
  { label: '外部项目', value: '外部项目' },
  { label: '研发', value: '研发' },
  { label: '实施', value: '实施' }
];

// 统计数据
interface StatItem {
  label: string;
  value: number;
  /** 图标主色，同时用于数值文字颜色 */
  color: string;
  /** 图标底色（与主色同色相的浅色） */
  bgColor: string;
  /** 桌面端图标组件（@vicons/ionicons5） */
  icon: Component;
}

const allProjects = ref<any[]>([]);

const statsCards = computed<StatItem[]>(() => {
  const today = new Date().toISOString().split('T')[0];
  const total = allProjects.value.length;
  const completed = allProjects.value.filter(p => {
    const progress = Number(p.progress) || 0;
    return progress >= 100 || p.audit === '已通过';
  }).length;
  const uncompleted = total - completed;
  const delayed = allProjects.value.filter(p => p.delay === true || p.delay === '是').length;
  const completedDelayed = allProjects.value.filter(p => {
    const progress = Number(p.progress) || 0;
    return (progress >= 100 || p.audit === '已通过') && (p.delay === true || p.delay === '是');
  }).length;
  const todayNew = allProjects.value.filter(p => {
    const createTime = p.createTime || p.createdAt || p.create_time || '';
    if (!createTime) return false;
    return String(createTime).split(' ')[0].split('T')[0] === today;
  }).length;
  const todayDeadline = allProjects.value.filter(p => {
    if (!p.end) return false;
    return String(p.end).split(' ')[0] === today;
  }).length;
  const todayCompleted = allProjects.value.filter(p => {
    const completeTime = p.completeTime || p.completedAt || p.complete_time || '';
    if (!completeTime) return false;
    return String(completeTime).split(' ')[0].split('T')[0] === today;
  }).length;

  return [
    { label: '项目量', value: total, color: '#9c27b0', bgColor: '#f5eefc', icon: FolderOpenOutline },
    { label: '未完成', value: uncompleted, color: '#409eff', bgColor: '#ecf5ff', icon: HourglassOutline },
    { label: '已完成', value: completed, color: '#67c23a', bgColor: '#f0f9eb', icon: CheckmarkCircleOutline },
    { label: '已完成-延期', value: completedDelayed, color: '#67c23a', bgColor: '#f0f9eb', icon: CheckmarkDoneOutline },
    { label: '今日新增', value: todayNew, color: '#409eff', bgColor: '#ecf5ff', icon: AddCircleOutline },
    { label: '今日截止', value: todayDeadline, color: '#ec407a', bgColor: '#fdeaf1', icon: TimerOutline },
    { label: '今日完成', value: todayCompleted, color: '#409eff', bgColor: '#ecf5ff', icon: CheckmarkCircleOutline },
    { label: '延期中', value: delayed, color: '#e6a23c', bgColor: '#fdf6ec', icon: WarningOutline }
  ];
});

// 查询条件
const query = ref({
  name: '',
  type: '',
  manager: '',
  member: '',
  range: [] as [number, number] | []
});

// 分页
const page = ref({
  current: 1,
  size: 10,
  total: 0
});

// 列表数据
const list = ref<any[]>([]);

// 表格加载状态
const loading = ref(false);

// 消息
const message = useMessage();

// 表格列配置
interface ProjectRow {
  id: number;
  name: string;
  type: string;
  manager: string;
  members: string;
  priority: string;
  progress: number;
  start: string;
  end: string;
  delay: boolean;
  audit: string;
}

const columns: DataTableColumns<ProjectRow> = [
  {
    title: '项目名称',
    key: 'name',
    width: 180,
    ellipsis: { tooltip: true },
    render: row => {
      return h(NButton, { text: true, type: 'primary', onClick: () => view(row) }, { default: () => row.name });
    }
  },
  { title: '项目类型', key: 'type', width: 120 },
  { title: '项目经理', key: 'manager', width: 120 },
  { title: '参与人', key: 'members', width: 160, ellipsis: { tooltip: true } },
  {
    title: '紧急程度',
    key: 'priority',
    width: 100,
    render: row => {
      const typeMap: Record<string, 'default' | 'success' | 'warning' | 'error' | 'info'> = {
        高: 'error',
        中: 'warning',
        低: 'info'
      };
      return h(NTag, { type: typeMap[row.priority] || 'default', size: 'small' }, { default: () => row.priority });
    }
  },
  {
    title: '整体进度',
    key: 'progress',
    width: 140,
    render: row => {
      return h(NProgress, {
        type: 'line',
        percentage: row.progress,
        strokeWidth: 10,
        showText: false
      });
    }
  },
  { title: '开始时间', key: 'start', width: 140 },
  { title: '结束时间', key: 'end', width: 120 },
  {
    title: '是否延期',
    key: 'delay',
    width: 100,
    render: row => {
      return h(
        NTag,
        { type: row.delay ? 'error' : 'success', size: 'small' },
        { default: () => (row.delay ? '是' : '否') }
      );
    }
  },
  {
    title: '审核状态',
    key: 'audit',
    width: 110,
    render: row => {
      const typeMap: Record<string, 'default' | 'success' | 'warning' | 'error' | 'info'> = {
        已通过: 'success',
        待审核: 'warning',
        已拒绝: 'error'
      };
      return h(NTag, { type: typeMap[row.audit] || 'info', size: 'small' }, { default: () => row.audit });
    }
  },
  {
    title: '操作',
    key: 'actions',
    width: 150,
    fixed: 'right',
    render: row => {
      return h(
        NSpace,
        { size: 'small' },
        {
          default: () => [
            h(
              NButton,
              { text: true, type: 'primary', size: 'tiny', onClick: () => view(row) },
              { default: () => '查看' }
            ),
            h(
              NButton,
              { text: true, type: 'primary', size: 'tiny', onClick: () => edit(row) },
              { default: () => '编辑' }
            ),
            h(
              NButton,
              { text: true, type: 'error', size: 'tiny', onClick: () => remove(row) },
              { default: () => '删除' }
            )
          ]
        }
      );
    }
  }
];

// 加载数据
async function fetchData() {
  loading.value = true;
  try {
    // 模拟数据
    const mockData: ProjectRow[] = [
      {
        id: 1,
        name: '企业官网重构项目',
        type: '研发',
        manager: '张三',
        members: '李四、王五',
        priority: '高',
        progress: 85,
        start: '2026-03-01',
        end: '2026-05-01',
        delay: false,
        audit: '已通过'
      },
      {
        id: 2,
        name: '移动端APP开发',
        type: '研发',
        manager: '李四',
        members: '赵六、钱七',
        priority: '中',
        progress: 60,
        start: '2026-02-15',
        end: '2026-06-15',
        delay: false,
        audit: '已通过'
      },
      {
        id: 3,
        name: '数据中心建设项目',
        type: '实施',
        manager: '王五',
        members: '孙八',
        priority: '高',
        progress: 100,
        start: '2025-12-01',
        end: '2026-03-30',
        delay: true,
        audit: '已通过'
      },
      {
        id: 4,
        name: 'CRM系统升级',
        type: '内部项目',
        manager: '赵六',
        members: '周九、吴十',
        priority: '中',
        progress: 45,
        start: '2026-01-15',
        end: '2026-07-15',
        delay: false,
        audit: '待审核'
      },
      {
        id: 5,
        name: '供应链优化项目',
        type: '外部项目',
        manager: '钱七',
        members: '郑十一',
        priority: '低',
        progress: 30,
        start: '2026-03-01',
        end: '2026-09-01',
        delay: false,
        audit: '已通过'
      }
    ];

    allProjects.value = mockData;

    // 简单过滤
    let filtered = [...mockData];
    if (query.value.name) {
      filtered = filtered.filter(p => p.name.includes(query.value.name));
    }
    if (query.value.type) {
      filtered = filtered.filter(p => p.type === query.value.type);
    }
    if (query.value.manager) {
      filtered = filtered.filter(p => p.manager.includes(query.value.manager));
    }
    if (query.value.member) {
      filtered = filtered.filter(p => p.members.includes(query.value.member));
    }

    list.value = filtered;
    page.value.total = filtered.length;
  } catch (error) {
    message.error('获取项目列表失败');
  } finally {
    loading.value = false;
  }
}

// 搜索
function onSearch() {
  page.value.current = 1;
  fetchData();
}

// 新建项目
function onCreate() {
  message.info('打开新建项目对话框');
}

// 查看项目
function view(row: ProjectRow) {
  window.open(`/portal/project-detail/${row.id}`, '_blank');
}

// 编辑项目
function edit(row: ProjectRow) {
  message.info(`编辑项目: ${row.name}`);
}

// 删除项目
async function remove(row: ProjectRow) {
  message.success(`删除项目: ${row.name}`);
  fetchData();
}

// 刷新
function onRefresh() {
  fetchData();
  message.success('刷新成功');
}

onMounted(() => {
  fetchData();
});
</script>

<template>
  <div class="project-list-page">
    <!-- 统计卡片（/oa/contract/list 同款：图标块 + 数值 + 标签） -->
    <NCard class="mb-12">
      <NGrid cols="1 s:2 m:4" :x-gap="12" :y-gap="12" responsive="screen">
        <NGi v-for="(stat, idx) in statsCards" :key="idx">
          <NCard class="stat-card" hoverable>
            <div class="stat-content">
              <div class="stat-icon" :style="{ background: stat.bgColor }">
                <NIcon :component="stat.icon" size="24" :color="stat.color" />
              </div>
              <div class="stat-info">
                <div class="stat-value" :style="{ color: stat.color }">{{ stat.value }}</div>
                <div class="stat-label">{{ stat.label }}</div>
              </div>
            </div>
          </NCard>
        </NGi>
      </NGrid>
    </NCard>

    <!-- 搜索筛选 -->
    <NCard class="mb-12">
      <NGrid :cols="4" :x-gap="12" :y-gap="12" responsive="screen" :item-responsive="true">
        <NGi span="0:24,48:12,72:12,96:12">
          <NInput v-model:value="query.name" placeholder="请输入项目名称" clearable @keyup.enter="onSearch">
            <template #prefix>
              <span class="input-prefix">项目名称</span>
            </template>
          </NInput>
        </NGi>
        <NGi span="0:24,48:12,72:12,96:12">
          <NSelect v-model:value="query.type" :options="typeOptions" placeholder="项目类型" clearable />
        </NGi>
        <NGi span="0:24,48:12,72:12,96:12">
          <NInput v-model:value="query.manager" placeholder="项目经理" clearable />
        </NGi>
        <NGi span="0:24,48:12,72:12,96:12">
          <NSpace>
            <NButton type="primary" @click="onSearch">搜索</NButton>
            <NButton @click="onCreate">新建</NButton>
            <NButton @click="onRefresh">刷新</NButton>
          </NSpace>
        </NGi>
      </NGrid>
    </NCard>

    <!-- 数据表格 -->
    <NCard>
      <NDataTable
        :columns="columns"
        :data="list"
        :loading="loading"
        :bordered="false"
        :row-key="(row: ProjectRow) => row.id"
        :pagination="{
          pageSize: page.size,
          page: page.current,
          showSizePicker: true,
          pageSizes: [10, 15, 20, 30],
          'onUpdate:page': (p: number) => {
            page.current = p;
            fetchData();
          },
          'onUpdate:pageSize': (s: number) => {
            page.size = s;
            fetchData();
          }
        }"
        scroll-x="1400"
      />
    </NCard>
  </div>
</template>

<style scoped>
.project-list-page {
  padding: 16px;
  min-height: calc(100vh - 120px);
}

.mb-12 {
  margin-bottom: 12px;
}

.stat-card {
  border-radius: 8px;
  cursor: pointer;
  transition:
    transform 0.3s,
    box-shadow 0.3s;
}

.stat-card:hover {
  transform: translateY(-2px);
  box-shadow: 0 4px 12px rgba(0, 0, 0, 0.1);
}

.stat-content {
  display: flex;
  align-items: center;
  gap: 12px;
}

.stat-icon {
  width: 48px;
  height: 48px;
  border-radius: 12px;
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
}

.stat-info {
  flex: 1;
  min-width: 0;
}

.stat-value {
  font-size: 20px;
  font-weight: 600;
  line-height: 1.2;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.stat-label {
  font-size: 13px;
  color: var(--text-2);
  margin-top: 4px;
}

.input-prefix {
  color: var(--text-3);
  font-size: 13px;
  margin-right: 8px;
}
</style>
