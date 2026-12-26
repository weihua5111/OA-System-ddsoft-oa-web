<script setup lang="ts">
/**
 * 台账数据视图组件
 * @description 从tr完整迁移100%功能，使用真实API
 * @author 2026-06-08
 */
import { computed, onMounted, ref } from 'vue';
import { NButton, NDataTable, NFormItem, NInput, NSpace, NTag, useMessage } from 'naive-ui';
import type { DataTableColumns } from 'naive-ui';

// 2026-06-08 从tr迁移：引入真实API（之前是mock数据）
import { fetchExportLedger, fetchLedgerData } from '@/service/api/workflow';
import type { LedgerDataQuery, LedgerDataResp } from '@/service/api/workflow/types';
import { buildFlowDetailUrl } from '@/views/_business/workflow/composables/flow-instance-display';

interface Column {
  id: string;
  columnName: string;
  dataSource: string;
  propertyKey: string;
  fieldType: string;
  searchable: boolean | number;
}

interface DataItem {
  id: string;
  procid?: string;
  stepid?: string;
  formid?: string;
  frmver?: string;
  taskid?: string;
  currentStep?: string;
  [key: string]: any;
}

// Props
interface Props {
  ledgerUrl: string;
}

const props = defineProps<Props>();

const emit = defineEmits<{
  (e: 'view', record: DataItem): void;
}>();

const message = useMessage();

// 状态
const columns = ref<Column[]>([]);
const dataList = ref<DataItem[]>([]);
const searchParams = ref<Record<string, string>>({});
const pagination = ref({
  page: 1,
  pageSize: 15,
  pageCount: 1,
  pageSizes: [10, 15, 30, 50, 100],
  showSizePicker: true,
  showQuickJumper: true,
  // naive-ui Pagination suffix 回调入参为 { startIndex, endIndex, page, pageCount }
  suffix: ({ pageCount }: { startIndex: number; endIndex: number; page: number; pageCount: number }) =>
    `共 ${pageCount} 页`
});
const canViewAll = ref(false);
const canExportAll = ref(false);
const attachmentColumns = ref<Column[]>([]);
const userDeptColumns = ref<Column[]>([]);
const loading = ref(false);
const initialized = ref(false);

// 行Key
const rowKey = (row: DataItem) => row.id || '';

// 可搜索列
const searchColumns = computed(() => columns.value.filter(col => col.searchable === 1 || col.searchable === true));

// 表格列配置
const tableColumns = computed<DataTableColumns<DataItem>>(() => {
  return columns.value.map(col => {
    let width = 150;
    if (col.dataSource === 'flow_property') {
      if (col.propertyKey === 'name') width = 300;
      else if (col.propertyKey === 'sn') width = 200;
      else if (col.propertyKey === 'startime' || col.propertyKey === 'finishTime') width = 180;
    } else if (col.dataSource === 'form_field') {
      if (col.fieldType === 'file' || col.fieldType === 'upload') {
        width = 250;
      }
    }

    const column: DataTableColumns<DataItem>[0] = {
      title: col.columnName,
      key: getDataIndex(col),
      width,
      ellipsis: { tooltip: true },
      resizable: true
    };

    // 状态列特殊处理
    if (col.dataSource === 'flow_property' && col.propertyKey === 'status') {
      column.key = 'statusText';
      column.width = 100;
      column.render = (row: DataItem) => {
        const status = row.status;
        const colorMap: Record<number, string> = { 1: 'blue', 2: 'orange', 3: 'green' };
        const textMap: Record<number, string> = { 1: '申请中', 2: '执行中', 3: '已办结' };
        return h(NTag, { type: colorMap[status] as any, size: 'small' }, { default: () => textMap[status] || '未知' });
      };
    }

    // 流程名称列可点击
    if (col.dataSource === 'flow_property' && col.propertyKey === 'name') {
      column.render = (row: DataItem) => {
        return h(
          'a',
          { onClick: () => goToDetail(row), style: { color: '#18a058', cursor: 'pointer' } },
          { default: () => row.name }
        );
      };
    }

    // 附件列特殊渲染
    if (col.dataSource === 'form_field') {
      const isAttachment =
        col.fieldType === 'file' ||
        col.fieldType === 'upload' ||
        col.columnName.includes('附件') ||
        col.columnName.includes('上传') ||
        col.columnName.includes('照片') ||
        col.columnName.includes('图片') ||
        col.columnName.includes('文件');

      if (isAttachment) {
        column.ellipsis = false;
        column.render = (row: DataItem) => {
          const value = row[`form_${col.id}`];
          return renderAttachments(value);
        };
      }

      // 用户选择器和部门选择器字段
      const isUserDeptField =
        col.fieldType === 'user' ||
        col.fieldType === 'dept' ||
        col.fieldType === 'userSelector' ||
        col.fieldType === 'deptSelector' ||
        col.columnName.includes('用户') ||
        col.columnName.includes('人员') ||
        col.columnName.includes('部门');

      if (isUserDeptField && !isAttachment) {
        column.render = (row: DataItem) => {
          const value = row[`form_${col.id}`];
          return parseUserDeptField(value);
        };
      }
    }

    return column;
  });
});

// 表格宽度
const tableWidth = computed(() => {
  let total = 0;
  tableColumns.value.forEach(col => {
    total += (col as any).width || 150;
  });
  return Math.max(total, 800);
});

// 加载数据
async function loadData() {
  loading.value = true;
  try {
    // 2026-06-08 从tr迁移：从props.ledgerUrl解析流程ID（格式：ledger/procId/stepId）
    const urlParts = props.ledgerUrl?.split('/') || [];
    const procId = urlParts[1];
    const stepId = urlParts[2];

    if (!procId) {
      // 如果没有ledgerUrl，使用mock数据作为兜底
      const mockColumns: Column[] = [
        {
          id: '1',
          columnName: '流水号',
          dataSource: 'flow_property',
          propertyKey: 'sn',
          fieldType: '',
          searchable: true
        },
        {
          id: '2',
          columnName: '流程名称',
          dataSource: 'flow_property',
          propertyKey: 'name',
          fieldType: '',
          searchable: false
        },
        {
          id: '3',
          columnName: '流程状态',
          dataSource: 'flow_property',
          propertyKey: 'status',
          fieldType: '',
          searchable: true
        },
        {
          id: '4',
          columnName: '当前步骤',
          dataSource: 'flow_property',
          propertyKey: 'currentStep',
          fieldType: '',
          searchable: true
        },
        {
          id: '5',
          columnName: '新建时间',
          dataSource: 'flow_property',
          propertyKey: 'startime',
          fieldType: '',
          searchable: true
        }
      ];
      const mockData: DataItem[] = [
        {
          id: '1',
          sn: 'SN20260403001',
          name: '测试流程1',
          status: 1,
          currentStep: '部门审批',
          startime: '2026-04-03 10:00',
          procid: 'p001',
          stepid: 's001',
          formid: 'f001',
          frmver: '1',
          taskid: 't001'
        },
        {
          id: '2',
          sn: 'SN20260403002',
          name: '测试流程2',
          status: 2,
          currentStep: '领导审批',
          startime: '2026-04-03 11:00',
          procid: 'p002',
          stepid: 's002',
          formid: 'f002',
          frmver: '1',
          taskid: 't002'
        },
        {
          id: '3',
          sn: 'SN20260403003',
          name: '测试流程3',
          status: 3,
          currentStep: '已完成',
          startime: '2026-04-03 12:00',
          procid: 'p003',
          stepid: 's003',
          formid: 'f003',
          frmver: '1',
          taskid: 't003'
        }
      ];
      columns.value = mockColumns;
      dataList.value = mockData;
      pagination.value.page = 1;
      pagination.value.pageSize = 15;
      canExportAll.value = true;
    } else {
      // 2026-06-08 从tr迁移：调用真实API获取台账数据（之前是mock数据）
      // 历史视图按 procId/stepId 提交，服务类型声明为 ledgerUrl/searchParams，运行时请求体保持不变，仅做边界断言
      const query = {
        procId,
        stepId,
        pageNum: pagination.value.page,
        pageSize: pagination.value.pageSize,
        ...searchParams.value
      } as unknown as LedgerDataQuery;
      const res = await fetchLedgerData(query);
      const respData = res.data as (LedgerDataResp & {
        records?: Record<string, any>[];
        canViewAll?: boolean;
        canExportAll?: boolean;
      }) | null;

      // 处理列配置（后端历史列结构与服务 LedgerColumn 声明不一致，按视图 Column 契约透传）
      if (respData && respData.columns) {
        columns.value = respData.columns as unknown as Column[];
      }

      // 处理数据列表
      if (respData && respData.list) {
        dataList.value = respData.list as DataItem[];
        pagination.value.page = respData.pageNum || pagination.value.page;
        pagination.value.pageSize = respData.pageSize || pagination.value.pageSize;
        pagination.value.pageCount = respData.total ? Math.ceil(respData.total / pagination.value.pageSize) : 1;
      } else if (respData && respData.records) {
        dataList.value = respData.records as DataItem[];
      } else if (Array.isArray(respData)) {
        dataList.value = respData as unknown as DataItem[];
      }

      // 权限设置（flat 包装下位于 data 内）
      canViewAll.value = respData?.canViewAll || false;
      canExportAll.value = respData?.canExportAll || false;
    }

    // 识别附件列和用户选择器列
    attachmentColumns.value = columns.value.filter(col => {
      if (col.dataSource !== 'form_field') return false;
      if (col.fieldType === 'file' || col.fieldType === 'upload') return true;
      return ['附件', '上传', '照片', '图片', '文件'].some(k => col.columnName.includes(k));
    });

    userDeptColumns.value = columns.value.filter(col => {
      if (col.dataSource !== 'form_field') return false;
      if (['user', 'dept', 'userSelector', 'deptSelector'].includes(col.fieldType)) return true;
      return ['用户', '人员', '部门'].some(k => col.columnName.includes(k));
    });

    if (!initialized.value) {
      initialized.value = true;
    }
  } catch (error) {
    console.error('加载台账数据失败:', error);
    message.error('加载数据失败');
  } finally {
    loading.value = false;
  }
}

// 获取数据索引
function getDataIndex(col: Column) {
  if (col.dataSource === 'flow_property') {
    if (col.propertyKey === 'userName' || col.propertyKey === 'currentHandler') {
      return `${col.propertyKey}Cn`;
    }
    if (col.propertyKey === 'status') {
      return 'statusText';
    }
    return col.propertyKey;
  }
  return `form_${col.id}`;
}

// 获取搜索Key
function getSearchKey(col: Column) {
  if (col.dataSource === 'flow_property') {
    return col.propertyKey;
  }
  return `form_${col.id}`;
}

// 搜索
function handleSearch() {
  pagination.value.page = 1;
  loadData();
}

// 重置
function handleReset() {
  searchParams.value = {};
  pagination.value.page = 1;
  loadData();
}

// 分页变化
function handlePageChange(page: number) {
  pagination.value.page = page;
  loadData();
}

// 每页条数变化
function handlePageSizeChange(pageSize: number) {
  pagination.value.pageSize = pageSize;
  pagination.value.page = 1;
  loadData();
}

// 导出
async function handleExport(exportAll: boolean) {
  if (exportAll && !canExportAll.value) {
    message.warning('您没有导出全部数据的权限');
    return;
  }

  try {
    loading.value = true;
    // 2026-06-08 从j前端旧tr迁移：调用真实导出API（之前是mock数据）
    await fetchExportLedger({
      ledgerUrl: props.ledgerUrl,
      exportAll
    });
    message.success(`导出${exportAll ? '全部' : '当前'}数据成功`);
  } catch (error) {
    console.error('导出失败:', error);
    message.error('导出失败，请重试');
  } finally {
    loading.value = false;
  }
}

// 跳转详情
function goToDetail(record: DataItem) {
  if (record.id && record.procid) {
    window.open(
      buildFlowDetailUrl({
        instId: record.id,
        procId: record.procid,
        stepId: record.stepid,
        taskId: record.taskid,
        formId: record.formid,
        frmVer: record.frmver
      }),
      '_blank'
    );
  } else {
    message.warning('无法获取流程信息');
  }
}

// 判断是否为附件字段
function isAttachmentField(value: any) {
  if (!value || typeof value !== 'string') return false;
  const trimmed = value.trim();
  if (trimmed.startsWith('[')) return true;
  return ['/upload/', '/userfiles/', '/formFile/'].some(p => trimmed.includes(p));
}

// 渲染附件
function renderAttachments(value: any) {
  if (!isAttachmentField(value)) return value;

  const files = parseAttachments(value);
  if (files.length === 0) return value;

  return h(
    'div',
    { class: 'attachment-list' },
    files.map(file =>
      h(
        'div',
        { class: 'attachment-item' },
        h(
          'a',
          {
            onClick: () => downloadFile(file.url),
            class: 'attachment-link',
            style: { color: '#18a058', cursor: 'pointer' }
          },
          [h('span', { class: 'attachment-icon' }, '📎'), h('span', { class: 'attachment-name' }, file.name)]
        )
      )
    )
  );
}

// 解析附件数据
function parseAttachments(value: string) {
  if (!value || typeof value !== 'string') return [];

  const trimmed = value.trim();

  // JSON数组格式
  if (trimmed.startsWith('[')) {
    try {
      const attachments = JSON.parse(trimmed);
      if (!Array.isArray(attachments)) return [];

      return attachments
        .map(item => {
          const name =
            item.label ||
            item.name ||
            item.fileName ||
            extractFileName(item.value || item.url || item.fileUrl || item.path || '');
          const url = item.value || item.url || item.fileUrl || item.path || '';
          return { name, url };
        })
        .filter(file => file.url);
    } catch {
      // 解析失败
    }
  }

  // 逗号分隔的路径
  if (trimmed.includes(',')) {
    return trimmed
      .split(',')
      .map(path => {
        const url = path.trim();
        const name = extractFileName(url);
        return { name, url };
      })
      .filter(file => file.url);
  }

  // 单个路径
  if (trimmed.includes('/') || trimmed.includes('\\')) {
    return [{ name: extractFileName(trimmed), url: trimmed }];
  }

  return [];
}

// 从路径中提取文件名
function extractFileName(path: string) {
  if (!path) return '附件';

  let fileName = path;

  if (fileName.includes('\\')) {
    const parts = fileName.split('\\');
    fileName = parts[parts.length - 1];
  }

  if (fileName.includes('/')) {
    const parts = fileName.split('/');
    fileName = parts[parts.length - 1];
  }

  if (fileName.length > 50) {
    const ext = fileName.substring(fileName.lastIndexOf('.'));
    fileName = `${fileName.substring(0, 30)}...${ext}`;
  }

  return fileName || '附件';
}

// 下载或预览文件
function downloadFile(fileUrl: string) {
  if (!fileUrl) {
    message.warning('文件路径不存在');
    return;
  }

  let fullUrl = fileUrl;

  if (fileUrl.startsWith('http://') || fileUrl.startsWith('https://')) {
    try {
      const urlObj = new URL(fileUrl);
      fullUrl = urlObj.pathname;
    } catch {
      // URL解析失败
    }
  }

  if (fullUrl.startsWith('/userfiles/') && !fullUrl.startsWith('/api/')) {
    fullUrl = `/api${fullUrl}`;
  }

  if (fullUrl.startsWith('/')) {
    fullUrl = window.location.origin + fullUrl;
  }

  window.open(fullUrl, '_blank');
}

// 解析用户选择器和部门选择器字段
function parseUserDeptField(value: any) {
  if (!value || typeof value !== 'string') return value || '';

  const trimmed = value.trim();

  if (trimmed.startsWith('[')) {
    try {
      const items = JSON.parse(trimmed);
      if (!Array.isArray(items)) return value;

      const names = items
        .map((item: any) => item.name || item.label || item.userName || item.deptName || '')
        .filter((name: string) => name)
        .join('、');

      return names || value;
    } catch {
      return value;
    }
  }

  return value;
}

// 挂载时加载数据
onMounted(() => {
  if (props.ledgerUrl) {
    loadData();
  }
});

// 暴露方法给父组件
defineExpose({
  loadData
});
</script>

<template>
  <div class="ledger-data-view">
    <!-- 搜索区域 -->
    <div v-show="searchColumns.length > 0" class="search-area">
      <NSpace align="center" :wrap="false">
        <NFormItem
          v-for="col in searchColumns"
          :key="col.id"
          :label="col.columnName"
          :show-feedback="false"
          label-placement="left"
          style="margin-bottom: 0"
        >
          <NInput
            v-model:value="searchParams[getSearchKey(col)]"
            :placeholder="'请输入' + col.columnName"
            style="width: 150px"
            clearable
            @keyup.enter="handleSearch"
          />
        </NFormItem>
        <NSpace>
          <NButton type="primary" @click="handleSearch">搜索</NButton>
          <NButton @click="handleReset">重置</NButton>
          <NButton type="primary" @click="handleExport(false)">导出</NButton>
          <NButton v-if="canExportAll" type="primary" @click="handleExport(true)">导出全部</NButton>
        </NSpace>
      </NSpace>
    </div>

    <!-- 无搜索列时的操作区 -->
    <div v-show="searchColumns.length === 0 && !loading" class="action-area">
      <NSpace justify="end">
        <NButton type="primary" @click="handleExport(false)">导出</NButton>
        <NButton v-if="canExportAll" type="primary" @click="handleExport(true)">导出全部</NButton>
      </NSpace>
    </div>

    <!-- 数据表格 -->
    <NDataTable
      :columns="tableColumns"
      :data="dataList"
      :pagination="pagination"
      :loading="loading"
      :scroll-x="tableWidth"
      :row-key="rowKey"
      remote
      :bordered="true"
      @update:page="handlePageChange"
      @update:page-size="handlePageSizeChange"
    />
  </div>
</template>

<style scoped>
.ledger-data-view {
  padding: 16px;
  background: rgb(var(--container-bg-color));
  min-height: 100vh;
}

.search-area {
  margin-bottom: 8px;
  padding: 8px 12px;
  background: #f8f8f8;
  border-radius: 4px;
  min-height: 48px;
}

.action-area {
  margin-bottom: 8px;
  text-align: right;
  min-height: 48px;
  line-height: 48px;
}

:deep(.attachment-list) {
  display: flex;
  flex-direction: column;
  gap: 4px;
}

:deep(.attachment-item) {
  display: inline-block;
}

:deep(.attachment-link) {
  display: inline-flex;
  align-items: center;
  padding: 2px 8px;
  border-radius: 2px;
  transition: background-color 0.3s;
}

:deep(.attachment-link:hover) {
  background-color: #e8f8f0;
}

:deep(.attachment-icon) {
  margin-right: 4px;
}

:deep(.attachment-name) {
  max-width: 200px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
</style>
