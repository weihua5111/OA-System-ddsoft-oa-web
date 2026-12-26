<script setup lang="ts">
/**
 * 催办历史记录弹窗
 * 展示催办记录列表
 */
import { defineOptions, h } from 'vue';
import { ref, watch } from 'vue';
import { NButton, NCard, NDataTable, NEmpty, NIcon, NModal, NSpace, NSpin, NTag } from 'naive-ui';
import type { DataTableColumns } from 'naive-ui';
import { DocumentTextOutline, PersonOutline, TimeOutline } from '@vicons/ionicons5';
import { type UrgeRecord, fetchUrgeRecords } from '@/service/api/workflow/tableFlowData';

const props = defineProps<Props>();

const emit = defineEmits<Emits>();

defineOptions({ name: 'UrgeHistoryModal' });

// Props & Emits

interface Props {
  /** 是否显示 */
  show: boolean;
  /** 流程数据ID */
  dataId: string;
}

interface Emits {
  (e: 'update:show', value: boolean): void;
}

// 状态

/** 加载状态 */
const loading = ref(false);

/**
 * 视图行：服务层 UrgeRecord 为新口径（urgeUserName/urgeContent 等），
 * 旧后端/表格模板仍使用 operatorName/urgedUserName/urgeType/status/businessTitle/content 等字段，本地兼容。
 */
type UrgeHistoryRow = UrgeRecord & {
  createTime?: string;
  operatorName?: string;
  urgedUserName?: string;
  urgeType?: string;
  status?: string;
  businessTitle?: string;
  content?: string;
  operatorId?: string | number;
  urgedUserId?: string | number;
};

/** 催办记录列表 */
const recordList = ref<UrgeHistoryRow[]>([]);

// 表格列配置

const columns: DataTableColumns<UrgeHistoryRow> = [
  {
    title: '催办时间',
    key: 'urgeTime',
    width: 160,
    render: row => {
      return row.urgeTime || row.createTime || '-';
    }
  },
  {
    title: '催办人',
    key: 'operatorName',
    width: 100,
    render: row => {
      return row.operatorName || '-';
    }
  },
  {
    title: '被催办人',
    key: 'urgedUserName',
    width: 100,
    render: row => {
      return row.urgedUserName || '-';
    }
  },
  {
    title: '催办类型',
    key: 'urgeType',
    width: 100,
    render: row => {
      const typeMap: Record<string, { type: 'warning' | 'info' | 'default'; text: string }> = {
        single: { type: 'warning', text: '催办单人' },
        all: { type: 'info', text: '催办所有人' }
      };
      const config = typeMap[row.urgeType ?? ''] || { type: 'default', text: row.urgeType || '-' };
      return h(NTag, { type: config.type, size: 'small' }, { default: () => config.text });
    }
  },
  {
    title: '状态',
    key: 'status',
    width: 90,
    render: row => {
      const statusMap: Record<string, { type: 'warning' | 'success' | 'default'; text: string }> = {
        pending: { type: 'warning', text: '待处理' },
        processed: { type: 'success', text: '已处理' }
      };
      const config = statusMap[row.status ?? ''] || { type: 'default', text: row.status || '-' };
      return h(NTag, { type: config.type, size: 'small' }, { default: () => config.text });
    }
  },
  {
    title: '业务标题',
    key: 'businessTitle',
    ellipsis: { tooltip: true },
    render: row => {
      return row.businessTitle || '-';
    }
  },
  {
    title: '催办内容',
    key: 'content',
    ellipsis: { tooltip: true },
    render: row => {
      return row.content || '-';
    }
  }
];

// 方法

/** 加载催办记录 */
async function loadRecords() {
  if (!props.dataId) return;

  loading.value = true;
  try {
    const res = await fetchUrgeRecords(props.dataId);
    recordList.value = (res.data ?? []) as UrgeHistoryRow[];
  } catch {
    console.error('加载催办记录失败');
    recordList.value = [];
  } finally {
    loading.value = false;
  }
}

/** 关闭弹窗 */
function handleClose() {
  emit('update:show', false);
}

// 监听

watch(
  () => props.show,
  newVal => {
    if (newVal) {
      loadRecords();
    }
  }
);
</script>

<template>
  <NModal
    :show="show"
    preset="card"
    class="urge-history-modal"
    style="width: 900px; max-width: 90vw"
    title="催办记录"
    :mask-closable="true"
    @update:show="emit('update:show', $event)"
  >
    <template #header-extra>
      <NSpace>
        <NButton size="small" :loading="loading" @click="loadRecords">
          <template #icon>
            <NIcon aria-hidden="true"><TimeOutline /></NIcon>
          </template>
          刷新
        </NButton>
      </NSpace>
    </template>

    <NSpin :show="loading">
      <!-- 统计信息 -->
      <div class="stats-info">
        <NSpace>
          <div class="stat-item">
            <NIcon aria-hidden="true"><TimeOutline /></NIcon>
            <span>催办次数：{{ recordList.length }}</span>
          </div>
          <div class="stat-item">
            <NIcon aria-hidden="true"><PersonOutline /></NIcon>
            <span>催办人数：{{ new Set(recordList.map(r => r.operatorId)).size }}</span>
          </div>
          <div class="stat-item">
            <NIcon aria-hidden="true"><DocumentTextOutline /></NIcon>
            <span>被催办人数：{{ new Set(recordList.map(r => r.urgedUserId)).size }}</span>
          </div>
        </NSpace>
      </div>

      <!-- 催办记录表格 -->
      <NDataTable
        :columns="columns"
        :data="recordList"
        :bordered="false"
        :single-line="false"
        size="small"
        :row-key="(row: UrgeHistoryRow) => row.id"
        :pagination="{
          pageSize: 10,
          showSizePicker: true,
          pageSizes: [10, 20, 50]
        }"
      />

      <!-- 空状态 -->
      <NEmpty v-if="!loading && recordList.length === 0" description="暂无催办记录" style="margin-top: 40px" />
    </NSpin>

    <template #footer>
      <NSpace justify="end">
        <NButton @click="handleClose">关闭</NButton>
      </NSpace>
    </template>
  </NModal>
</template>

<style scoped>
.urge-history-modal :deep(.n-card__content) {
  padding-top: 12px;
}

.stats-info {
  margin-bottom: 16px;
  padding: 12px 16px;
  background: var(--surface-bg-color);
  border-radius: 6px;
}

.stat-item {
  display: flex;
  align-items: center;
  gap: 6px;
  font-size: 13px;
  color: var(--text-2);
}
</style>
