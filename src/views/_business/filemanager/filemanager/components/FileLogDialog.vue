<!-- 20260604-100%对齐：文件日志查看弹窗组件 -->
<script setup lang="ts">
import { computed, h, ref, watch } from 'vue';
import { NDataTable, NGi, NGrid, NModal, NPagination, NRadioButton, NRadioGroup, NSpin, NTag, useMessage } from 'naive-ui';
import {
  // 20260604-100%对齐：使用旧系统API
  getFileLog,
  getFolderLog,  // 20260604-100%对齐：目录日志API
  getLogStatistics,
  checkLogPermission
} from '@/service/api/filemanager';
// 20261215-chenweihua：后端返回 ISO 时间串，统一走 formatCellTime 转本地时区展示
import { formatCellTime } from '@/utils/format';
import { $t } from '@/locales';

const props = defineProps<{
  modelValue: boolean;
  fileId?: number | null;
  isFolder?: boolean;  // 20260604-100%对齐：区分文件日志和目录日志
  title?: string;
}>();

const emit = defineEmits<{
  (e: 'update:modelValue', value: boolean): void;
}>();

const message = useMessage();

/**
 * 历史实现按 R 信封（code/msg/data）读取日志接口；request 为 flat 信封，
 * 仅在 await 边界做类型收敛，原样返回同一 Promise，运行时访问路径不变。
 */
type LegacyEnvelope<T = any> = { code: number; msg?: string; data?: T };
function asLegacyEnvelope<T = any>(p: Promise<unknown>): Promise<LegacyEnvelope<T>> {
  return p as unknown as Promise<LegacyEnvelope<T>>;
}

/**
 *  20260604-100%对齐：文件日志查看弹窗组件
 * 支持：
 * - 文件日志查看（使用旧系统API: /admin/file_manager_log/getFileLog）
 * - 目录日志查看（使用旧系统API: /admin/file_manager_log/getFolderLog）
 * - 根目录日志查询
 * - 日志类型筛选
 * - 日志统计
 *
 *  20260604-100%对齐：旧系统标签对照表
 * | type | 旧标签 | 新标签 |
 * | 1 | 访问 | view |
 * | 2 | 下载 | download |
 * | 3 | 创建 | upload |
 * | 4 | 编辑 | edit |
 * | 5 | 权限更新 | permission |
 * | 6 | 粘贴 | move |
 * | 7 | 删除 | delete |
 */

// 20260604-100%对齐：日志类型映射（与旧系统完全一致）
// 用函数而非常量表：$t 在调用时求值，语言切换后标签同步更新
const getLogTypeName = (type: string | number): string => {
  const typeNames: Record<string, string> = {
    '1': $t('filemanager.logType.read'),
    '2': $t('filemanager.logType.download'),
    '3': $t('filemanager.logType.create'),
    '4': $t('filemanager.logType.edit'),
    '5': $t('filemanager.logType.permissionUpdate'),
    '6': $t('filemanager.logType.paste'),
    '7': $t('filemanager.logType.delete')
  };
  return typeNames[String(type)] || $t('filemanager.log.unknownOperation');
};

// 日志类型对应的Tag颜色
// 20260604-100%对齐：与旧系统标签一致
const LOG_TYPE_TAG_MAP: Record<string, string> = {
  '1': 'info',      // 访问 - 蓝色
  '2': 'success',   // 下载 - 绿色
  '3': 'primary',   // 创建 - 原始蓝
  '4': 'warning',   // 编辑 - 橙色
  '5': 'danger',    // 权限更新 - 红色
  '6': 'warning',   // 粘贴 - 橙色
  '7': 'danger'     // 删除 - 红色
};

// 弹窗可见性
const visible = computed({
  get: () => props.modelValue,
  set: (val) => emit('update:modelValue', val)
});

// 20260604-100%对齐：判断是否为目录日志
const isFolderLog = computed(() => props.isFolder === true);

// 20260604-替换为Naive UI：表格列定义
const tableColumns = computed(() => [
  { title: $t('filemanager.log.operator'), key: 'operationUserName', width: 120 },
  {
    title: $t('filemanager.log.operationType'),
    key: 'recordType',
    width: 100,
    render(row: any) {
      const typeMap: Record<string, 'default' | 'success' | 'info' | 'warning' | 'error'> = {
        '1': 'info',
        '2': 'success',
        '3': 'info',
        '4': 'warning',
        '5': 'error',
        '6': 'warning',
        '7': 'error'
      };
      return h(NTag, { type: typeMap[String(row.recordType)] || 'info', size: 'small' }, { default: () => getLogTypeName(row.recordType) });
    }
  },
  { title: $t('filemanager.log.fileName'), key: 'fileName', minWidth: 150, ellipsis: { tooltip: true } },
  // 20260604-100%对齐：目标文件列（用于目录日志显示 #目标文件名称#）
  {
    title: $t('filemanager.log.targetFile'),
    key: 'fileShowName',
    width: 150,
    render(row: any) {
      return row.fileShowName ? `#${row.fileShowName}#` : '-';
    }
  },
  { title: $t('filemanager.log.description'), key: 'recordInfo', minWidth: 200, ellipsis: { tooltip: true } },
  { title: $t('filemanager.log.ipAddress'), key: 'ip', width: 130 },
  {
    title: $t('filemanager.log.operationTime'),
    key: 'createTime',
    width: 160,
    // 20261215-chenweihua：后端返回 ISO，统一走 formatCellTime
    render: (row: any) => formatCellTime(row.createTime)
  }
]);

// 监听弹窗打开，加载数据
watch(visible, (newVal) => {
  if (newVal) {
    loadLogs();
    loadStatistics();
  }
});

// 日志相关状态
const logs = ref<any[]>([]);
const loading = ref(false);
const pageNo = ref(1);
const pageSize = ref(20);
const total = ref(0);
const currentLogType = ref(0);

// 日志统计
const statistics = ref<{
  accessCount: number;
  downloadCount: number;
  editCount: number;
  totalCount: number;
} | null>(null);

/**
 *  20260604-100%对齐：加载日志列表
 * 使用旧系统API:
 * - 文件日志: /admin/file_manager_log/getFileLog
 * - 目录日志: /admin/file_manager_log/getFolderLog
 */
const loadLogs = async () => {
  // 20260604-100%对齐：目录日志可以没有fileId（查询根目录）
  if (props.isFolder !== true && (props.fileId === undefined || props.fileId === null)) {
    // 文件日志必须有fileId
    return;
  }

  loading.value = true;
  try {
    // 20260604-100%对齐：根据isFolder选择不同的API
    if (props.isFolder) {
      // 20260604-100%对齐：目录日志使用getFolderLog（支持根目录查询）
      const res = await asLegacyEnvelope(getFolderLog({
        fileId: props.fileId || undefined,
        type: currentLogType.value || undefined
      }));

      if (res.code === 200 || res.code === 0) {
        // 20260604-100%对齐：直接使用数组（与旧系统返回结构一致）
        logs.value = res.data || [];
      } else {
        message.error(res.msg || $t('filemanager.log.loadFailed'));
      }
    } else {
      // 20260604-100%对齐：文件日志使用getFileLog
      // 旧系统参数: { fileId, type, pageSize: 100, pageNo: 1 }
      // 注意：旧系统getFileLog需要有type参数
      const res = await asLegacyEnvelope(getFileLog({
        fileId: props.fileId!,
        // API 形参声明为 number（必填），历史运行时会传 undefined；边界断言保持原取值
        type: (currentLogType.value || undefined) as number,
        pageSize: 100,  // 20260604-100%对齐：默认pageSize为100
        pageNo: pageNo.value
      }));

      if (res.code === 200 || res.code === 0) {
        // 20260604-100%对齐：直接使用数组（与旧系统返回结构一致）
        logs.value = res.data || [];
      } else {
        message.error(res.msg || $t('filemanager.log.loadFailed'));
      }
    }
  } catch (error: any) {
    message.error(error.message || $t('filemanager.log.loadFailed'));
  } finally {
    loading.value = false;
  }
};

/**
 *  20260604-100%对齐：加载日志统计信息
 */
const loadStatistics = async () => {
  // 20260604-100%对齐：目录日志可以没有fileId（查询根目录统计）
  if (props.isFolder !== true && (props.fileId === undefined || props.fileId === null)) {
    return;
  }

  try {
    const res = await asLegacyEnvelope(getLogStatistics({
      // props 允许 null（目录日志根目录），API 形参仅声明 number；断言保留 null 运行时传参
      fileId: props.fileId as number | undefined
    }));

    if (res.code === 200 || res.code === 0) {
      statistics.value = res.data;
    }
  } catch (error) {
    console.error('加载统计信息失败', error);
  }
};

/**
 *  20260604-已对齐：获取日志类型Tag颜色
 */
const getLogTypeTagType = (type: string | number): string => {
  return LOG_TYPE_TAG_MAP[String(type)] || 'info';
};

/**
 *  20260604-已对齐：处理类型切换
 */
const handleTypeChange = () => {
  pageNo.value = 1;
  loadLogs();
};

/**
 *  20260604-已对齐：处理分页大小变化
 */
const handleSizeChange = () => {
  pageNo.value = 1;
  loadLogs();
};

/**
 *  20260604-已对齐：处理页码变化
 */
const handlePageChange = () => {
  loadLogs();
};
</script>

<template>
  <!-- 20260604-100%对齐：根据类型显示不同标题 -->
  <NModal
    v-model:show="visible"
    preset="card"
    :title="isFolderLog ? $t('filemanager.log.folderLogTitle') : $t('filemanager.log.fileLogTitle')"
    style="width: 950px"
    :mask-closable="false"
  >
    <!-- 操作类型筛选 -->
    <div class="log-filter">
      <NRadioGroup v-model:value="currentLogType" @update:value="handleTypeChange">
        <NRadioButton :value="0">{{ $t('common.all') }}</NRadioButton>
        <NRadioButton :value="1">{{ $t('filemanager.logType.read') }}</NRadioButton>
        <NRadioButton :value="2">{{ $t('filemanager.logType.download') }}</NRadioButton>
        <NRadioButton :value="3">{{ $t('filemanager.logType.create') }}</NRadioButton>
        <NRadioButton :value="4">{{ $t('filemanager.logType.edit') }}</NRadioButton>
        <NRadioButton :value="5">{{ $t('filemanager.logType.permissionUpdate') }}</NRadioButton>
        <!-- 20260604-100%对齐：改为"粘贴"（旧系统标签） -->
        <NRadioButton :value="6">{{ $t('filemanager.logType.paste') }}</NRadioButton>
        <NRadioButton :value="7">{{ $t('filemanager.logType.delete') }}</NRadioButton>
      </NRadioGroup>
    </div>

    <!-- 日志统计信息 -->
    <NGrid v-if="statistics" :cols="4" :x-gap="20" :y-gap="12" class="log-stats">
      <NGi>
        <div class="stat-item">
          <span class="stat-label">{{ $t('filemanager.log.accessCount') }}</span>
          <span class="stat-value">{{ statistics.accessCount || 0 }}</span>
        </div>
      </NGi>
      <NGi>
        <div class="stat-item">
          <span class="stat-label">{{ $t('filemanager.log.downloadCount') }}</span>
          <span class="stat-value">{{ statistics.downloadCount || 0 }}</span>
        </div>
      </NGi>
      <NGi>
        <div class="stat-item">
          <span class="stat-label">{{ $t('filemanager.log.editCount') }}</span>
          <span class="stat-value">{{ statistics.editCount || 0 }}</span>
        </div>
      </NGi>
      <NGi>
        <div class="stat-item">
          <span class="stat-label">{{ $t('filemanager.log.totalCount') }}</span>
          <span class="stat-value">{{ statistics.totalCount || 0 }}</span>
        </div>
      </NGi>
    </NGrid>

    <!-- 日志列表 -->
    <!-- 20260604-100%对齐：添加目标文件列（#目标文件名称#） -->
    <NSpin :show="loading">
      <NDataTable
        :columns="tableColumns"
        :data="logs"
        :max-height="400"
        :pagination="false"
        :bordered="true"
        size="small"
      />
    </NSpin>

    <!-- 分页 -->
    <div class="log-pagination">
      <NPagination
        v-model:page="pageNo"
        v-model:page-size="pageSize"
        :page-count="Math.ceil(total / pageSize)"
        :page-sizes="[10, 20, 50, 100]"
        show-size-picker
        @update:page="handlePageChange"
        @update:page-size="handleSizeChange"
      />
    </div>
  </NModal>
</template>

<style scoped lang="scss">
.log-filter {
  margin-bottom: 16px;

  :deep(.n-radio-group) {
    display: flex;
    flex-wrap: wrap;
    gap: 8px;
  }
}

.log-stats {
  margin-bottom: 16px;
  padding: 12px;
  background: var(--surface-bg-color);
  border-radius: 4px;

  .stat-item {
    display: flex;
    flex-direction: column;
    align-items: center;

    .stat-label {
      font-size: 12px;
      color: var(--text-3);
      margin-bottom: 4px;
    }

    .stat-value {
      font-size: 18px;
      font-weight: 600;
      color: var(--fm-text-1);
    }
  }
}

.log-pagination {
  display: flex;
  justify-content: flex-end;
  margin-top: 16px;
}
</style>
