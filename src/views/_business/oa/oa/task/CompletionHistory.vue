<script setup lang="ts">
/**
 * 完成历史页面组件
 * @author chenweihua
 * @description 任务完成历史记录，包含完工申请和审批记录
 */
import { computed, h, onMounted, ref } from 'vue';
import {
  NAvatar,
  NBackTop,
  NButton,
  NCard,
  NDataTable,
  NEmpty,
  NIcon,
  NSpace,
  NSpin,
  NTag,
  useDialog,
  useMessage
} from 'naive-ui';
import type { DataTableColumns } from 'naive-ui';
import { sanitizeRichTextHtml } from '@/utils/sanitizeHtml';
import { type TaskFile, type TaskFinishRecord, fetchTaskFinishList } from './api';

const props = withDefaults(
  defineProps<{
    taskId?: string;
  }>(),
  {
    taskId: ''
  }
);

const emit = defineEmits<{
  (e: 'refresh'): void;
}>();

const message = useMessage();
const dialog = useDialog();

// 状态
const loading = ref(false);
const finishList = ref<TaskFinishRecord[]>([]);

// 表格列定义
const columns = computed<DataTableColumns<TaskFinishRecord>>(() => [
  {
    title: '申请人',
    key: 'userName',
    width: 120,
    render: row => {
      return h('div', { class: 'user-cell' }, [
        h(NAvatar, {
          src: row.photo,
          size: 28,
          round: true,
          fallbackSrc: 'https://07akioni.oss-cn-beijing.aliyuncs.com/07akioni.jpeg'
        }),
        h('span', { class: 'user-name' }, row.userName)
      ]);
    }
  },
  {
    title: '申请时间',
    key: 'createDate',
    width: 160,
    render: row => {
      return h(
        NSpace,
        { align: 'center', size: 6 },
        {
          default: () => [h(NIcon, null, { default: () => h(TimeOutline) }), h('span', null, row.createDate || '-')]
        }
      );
    }
  },
  {
    title: '申请内容',
    key: 'content',
    ellipsis: { tooltip: true },
    render: row => {
      // 申请内容由填报人提交，innerHTML 直出等同把脚本执行权交给提交者
      return h('div', {
        class: 'content-cell',
        innerHTML: sanitizeRichTextHtml(row.content) || '-'
      });
    }
  },
  {
    title: '完成情况',
    key: 'isFinish',
    width: 100,
    render: row => {
      const isFinish = row.isFinish === '1';
      return h(
        NTag,
        {
          type: isFinish ? 'success' : 'warning',
          size: 'small'
        },
        { default: () => (isFinish ? '已完成' : '未完成') }
      );
    }
  },
  {
    title: '审批状态',
    key: 'status',
    width: 100,
    render: row => {
      const statusMap: Record<string, { type: 'success' | 'warning' | 'error' | 'info'; label: string }> = {
        '10': { type: 'info', label: '待审批' },
        '20': { type: 'success', label: '已通过' },
        '30': { type: 'error', label: '已驳回' }
      };
      const info = statusMap[row.status] || { type: 'default', label: row.status };
      return h(NTag, { type: info.type, size: 'small' }, { default: () => info.label });
    }
  },
  {
    title: '审批人',
    key: 'auditUser',
    width: 120,
    render: row => {
      if (!row.auditUser) return '-';
      return h('div', { class: 'user-cell' }, [
        h(NAvatar, {
          src: row.auditUser.photo,
          size: 28,
          round: true,
          fallbackSrc: 'https://07akioni.oss-cn-beijing.aliyuncs.com/07akioni.jpeg'
        }),
        h('span', { class: 'user-name' }, row.auditUser.name)
      ]);
    }
  },
  {
    title: '审批时间',
    key: 'auditDate',
    width: 160,
    render: row => row.auditDate || '-'
  },
  {
    title: '评分',
    key: 'totalPoint',
    width: 120,
    render: row => {
      if (!row.totalPoint) return '-';
      return h('div', { class: 'score-cell' }, [
        h(NTag, { type: 'success', size: 'small' }, { default: () => `效率 ${row.effPoint || 0}分` }),
        h(NTag, { type: 'info', size: 'small' }, { default: () => `质量 ${row.qltyPoint || 0}分` }),
        h(NTag, { type: 'warning', size: 'small' }, { default: () => `总分 ${row.totalPoint}分` })
      ]);
    }
  },
  {
    title: '附件',
    key: 'dataFileList',
    width: 80,
    render: row => {
      if (!row.dataFileList?.length) return '-';
      return h(NTag, { type: 'info', size: 'small' }, { default: () => `${row.dataFileList.length}个` });
    }
  }
]);

// 统计数据
const stats = computed(() => {
  const total = finishList.value.length;
  const passed = finishList.value.filter(r => r.status === '20').length;
  const rejected = finishList.value.filter(r => r.status === '30').length;
  const pending = finishList.value.filter(r => r.status === '10').length;

  return { total, passed, rejected, pending };
});

// 加载完成记录
async function loadFinishList() {
  if (!props.taskId) {
    finishList.value = [];
    return;
  }
  loading.value = true;
  try {
    const result = await fetchTaskFinishList(props.taskId);
    finishList.value = Array.isArray(result) ? result : [];
  } catch (error) {
    console.error('加载完成历史失败:', error);
    finishList.value = [];
  } finally {
    loading.value = false;
  }
}

// 查看详情
function handleViewDetail(record: TaskFinishRecord) {
  dialog.info({
    title: '完工申请详情',
    content: () => {
      const contentChildren: ReturnType<typeof h>[] = [
        h('div', { style: 'margin-bottom: 12px;' }, [h('strong', null, '申请人: '), h('span', null, record.userName)]),
        h('div', { style: 'margin-bottom: 12px;' }, [
          h('strong', null, '申请时间: '),
          h('span', null, record.createDate)
        ]),
        h('div', { style: 'margin-bottom: 12px;' }, [
          h('strong', null, '申请内容: '),
          h('div', {
            style: 'margin-top: 8px; padding: 12px; background: var(--hover-bg-color); border-radius: 4px;',
            innerHTML: sanitizeRichTextHtml(record.content)
          })
        ])
      ];

      if (record.auditUser) {
        contentChildren.push(
          h('div', { style: 'margin-bottom: 12px;' }, [
            h('strong', null, '审批人: '),
            h('span', null, record.auditUser.name)
          ])
        );
      }

      if (record.auditContent) {
        contentChildren.push(
          h('div', { style: 'margin-bottom: 12px;' }, [
            h('strong', null, '审批意见: '),
            h('span', null, record.auditContent)
          ])
        );
      }

      return h('div', { style: 'padding: 16px;' }, contentChildren);
    },
    positiveText: '关闭',
    style: 'width: 600px; max-width: 90vw;'
  });
}

// 下载附件
function handleDownload(file: TaskFile) {
  const link = document.createElement('a');
  link.href = file.filePath;
  link.download = file.fileName;
  link.click();
  message.success(`正在下载: ${file.fileName}`);
}

// 行展开
const expandedRowKeys = ref<string[]>([]);

// 初始化
onMounted(() => {
  loadFinishList();
});
</script>

<template>
  <div class="completion-history">
    <!-- 统计卡片 -->
    <div class="stats-cards">
      <NCard size="small" class="stat-card">
        <div class="stat-content">
          <NIcon :component="TimeOutline" :size="24" class="stat-icon total" aria-hidden="true" />
          <div class="stat-info">
            <div class="stat-value">{{ stats.total }}</div>
            <div class="stat-label">总申请</div>
          </div>
        </div>
      </NCard>
      <NCard size="small" class="stat-card">
        <div class="stat-content">
          <NIcon :component="CheckmarkCircleOutline" :size="24" class="stat-icon passed" aria-hidden="true" />
          <div class="stat-info">
            <div class="stat-value">{{ stats.passed }}</div>
            <div class="stat-label">已通过</div>
          </div>
        </div>
      </NCard>
      <NCard size="small" class="stat-card">
        <div class="stat-content">
          <NIcon :component="AlertCircleOutline" :size="24" class="stat-icon pending" aria-hidden="true" />
          <div class="stat-info">
            <div class="stat-value">{{ stats.pending }}</div>
            <div class="stat-label">待审批</div>
          </div>
        </div>
      </NCard>
    </div>

    <!-- 操作栏 -->
    <div class="action-bar">
      <NButton size="small" @click="loadFinishList">刷新</NButton>
    </div>

    <!-- 表格 -->
    <NSpin :show="loading">
      <NEmpty v-if="finishList.length === 0" description="暂无完工申请记录" />

      <NDataTable
        v-else
        :columns="columns"
        :data="finishList"
        :loading="loading"
        :row-key="(row: TaskFinishRecord) => row.id"
        :scroll-x="1200"
        striped
        :expanded-row-keys="expandedRowKeys"
        @update:expanded-row-keys="(keys: string[]) => (expandedRowKeys = keys)"
      >
        <template #empty>
          <NEmpty description="暂无完工申请记录" />
        </template>
      </NDataTable>
    </NSpin>

    <NBackTop :right="24" :bottom="24" />
  </div>
</template>

<style scoped>
.completion-history {
  padding: 16px 0;
}

.stats-cards {
  display: flex;
  gap: 16px;
  margin-bottom: 16px;
}

.stat-card {
  flex: 1;
  border-radius: 8px;
}

.stat-content {
  display: flex;
  align-items: center;
  gap: 12px;
}

.stat-icon {
  width: 48px;
  height: 48px;
  border-radius: 8px;
  display: flex;
  align-items: center;
  justify-content: center;
}

.stat-icon.total {
  background: #e6f7ff;
  color: #1890ff;
}

.stat-icon.passed {
  background: #f6ffed;
  color: #52c41a;
}

.stat-icon.pending {
  background: #fff7e6;
  color: #fa8c16;
}

.stat-info {
  flex: 1;
}

.stat-value {
  font-size: 24px;
  font-weight: 600;
  color: #333;
}

.stat-label {
  font-size: 13px;
  color: #999;
}

.action-bar {
  display: flex;
  justify-content: flex-end;
  margin-bottom: 12px;
}

:deep(.user-cell) {
  display: flex;
  align-items: center;
  gap: 8px;
}

:deep(.user-name) {
  font-size: 13px;
}

:deep(.content-cell) {
  max-height: 60px;
  overflow: hidden;
  text-overflow: ellipsis;
}

:deep(.score-cell) {
  display: flex;
  gap: 4px;
  flex-wrap: wrap;
}
</style>
