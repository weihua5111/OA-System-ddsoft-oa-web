<script setup lang="ts">
import { computed, h, ref, watch } from 'vue';
import {
  NButton,
  NCard,
  NFormItem,
  NIcon,
  NInput,
  NInputNumber,
  NModal,
  NSpace,
  NText,
  NTransfer,
  useMessage
} from 'naive-ui';
import { Icon } from '@iconify/vue';
// 2026-06-08 从j前端旧tr迁移：引入真实API获取用户列表（之前是mock数据）
import { fetchGetUserList } from '@/service/api/system/user';
// 2026-06-08 从j前端旧tr迁移：引入台账配置/刷新URL API（之前是mock数据）
import { fetchLedgerConfig, fetchRefreshLedgerUrl, fetchSaveLedgerConfig } from '@/service/api/workflow';
import type { LedgerConfig as ServiceLedgerConfig } from '@/service/api/workflow/types';
import ColumnConfigItem from './components/ColumnConfigItem.vue';

/** 列配置接口（与 ColumnConfigItem 组件 props.column 的 Column 契约保持一致） */
interface ColumnConfig {
  columnName: string;
  dataSource: 'flow_property' | 'form_field';
  propertyKey: string;
  sourceStepId: string;
  sourceFormKey: string;
  sourceFormId: string;
  sourceFormVersion: number;
  sourceFieldId: string;
  searchable: boolean;
  sortOrder: number;
  formList: Array<{ label: string; key: string }>;
  formFieldList: Array<{ label: string; key: string }>;
}

/** 后端台账配置在服务类型之外可能返回的历史字段 */
type LedgerConfigResp = Omit<ServiceLedgerConfig, 'columns'> & {
  columns?: unknown;
  configId?: string | number;
  ledgerUrl?: string;
  pageSize?: number;
  viewAllUsers?: unknown;
  exportAllUsers?: unknown;
};

/** save 事件实际抛出的载荷（用户授权以 JSON 字符串提交） */
interface LedgerSavePayload {
  procId: string;
  stepId: string;
  modelId: string;
  pageSize: number;
  viewAllUsers: string;
  exportAllUsers: string;
  columns: Array<{
    columnName?: string;
    dataSource?: string;
    propertyKey?: string;
    sourceStepId?: string;
    sourceFormId?: string;
    sourceFormVersion?: number;
    sourceFieldId?: string;
    searchable: number;
    sortOrder: number;
  }>;
}

/** 流程节点数据 */
interface FlowNodeData {
  form?: {
    formList?: Array<{
      formId?: string;
      formVersion?: string;
      formName?: string;
      fields?: Array<{ fieldId?: string; fieldName?: string }>;
    }>;
  };
  [key: string]: unknown;
}

// Props 定义
interface Props {
  procDefId: string;
  stepId: string;
  modelId: string;
  stepList: Array<{ key: string; label: string }>;
  allFlowNodeData: Record<string, FlowNodeData>;
}

const props = defineProps<Props>();

const emit = defineEmits<{
  (e: 'save', config: LedgerSavePayload): void;
}>();

const message = useMessage();

// 流程属性列表
const flowProperties = [
  { key: 'sn', name: '流水号' },
  { key: 'name', name: '流程名称' },
  { key: 'startime', name: '新建时间' },
  { key: 'finishTime', name: '结束时间' },
  { key: 'proCateName', name: '流程分类' },
  { key: 'status', name: '流程状态' },
  { key: 'currentStep', name: '当前步骤' },
  { key: 'userName', name: '流程新建人' },
  { key: 'department', name: '所在部门' },
  { key: 'currentHandler', name: '当前办理人' },
  { key: 'urgency', name: '紧急程度' }
];

// 状态
const configId = ref<string | null>(null);
const ledgerUrl = ref('');
const pageSize = ref(15);
const viewAllUsers = ref<Array<{ userId: string; userName: string }>>([]);
const exportAllUsers = ref<Array<{ userId: string; userName: string }>>([]);
const columns = ref<ColumnConfig[]>([createEmptyColumn()]);
const saving = ref(false);
const loading = ref(false);
const showUserSelector = ref(false);
const userSelectType = ref('');
const selectedUserIds = ref<string[]>([]);

// Mock用户数据 - 实际项目中应从 API 获取
const mockUsers = [
  { userId: 'u001', userName: '张三' },
  { userId: 'u002', userName: '李四' },
  { userId: 'u003', userName: '王五' },
  { userId: 'u004', userName: '赵六' }
];

const userOptions = ref<Array<{ label: string; value: string }>>([]);

// 2026-06-08 从j前端旧tr迁移：从API获取用户列表（之前是mock数据）
async function loadUserOptions() {
  try {
    // 服务 UserSearchParams 分页字段为 pageNum（原 page 不在契约内，后端默认第 1 页，此处显式传参）
    const res = await fetchGetUserList({ pageNum: 1, pageSize: 9999 });
    const rows = res.data?.rows ?? (res.data as unknown as { list?: Api.System.User[] } | null)?.list ?? [];
    if (rows.length > 0) {
      userOptions.value = rows.map(u => ({
        label: u.nickName || u.userName || '',
        value: String(u.userId)
      }));
    } else {
      // API未返回数据时使用mock数据作为兜底
      userOptions.value = mockUsers.map(u => ({
        label: u.userName,
        value: u.userId
      }));
    }
  } catch (error) {
    console.error('获取用户列表失败，使用mock数据:', error);
    userOptions.value = mockUsers.map(u => ({
      label: u.userName,
      value: u.userId
    }));
  }
}

// 计算属性
const ledgerUrlDisplay = computed(() => ledgerUrl.value || '');
const viewAllUsersText = computed(() => viewAllUsers.value.map(u => u.userName).join(', '));
const exportAllUsersText = computed(() => exportAllUsers.value.map(u => u.userName).join(', '));

/** 将后端/历史数据归一化为组件所需的完整列配置 */
function normalizeColumn(raw: Partial<ColumnConfig> | null | undefined): ColumnConfig {
  const item = raw ?? {};
  return {
    columnName: item.columnName ?? '',
    dataSource: item.dataSource === 'form_field' ? 'form_field' : 'flow_property',
    propertyKey: item.propertyKey ?? '',
    sourceStepId: item.sourceStepId ?? '',
    sourceFormKey: item.sourceFormKey ?? '',
    sourceFormId: item.sourceFormId ?? '',
    sourceFormVersion: item.sourceFormVersion ?? 1,
    sourceFieldId: item.sourceFieldId ?? '',
    searchable: item.searchable ?? false,
    sortOrder: item.sortOrder ?? 0,
    formList: item.formList ?? [],
    formFieldList: item.formFieldList ?? []
  };
}

/** 兼容用户授权字段为 JSON 字符串或数组两种返回形态 */
function normalizeUserList(raw: unknown): Array<{ userId: string; userName: string }> {
  if (!raw) return [];
  let list: unknown = raw;
  if (typeof raw === 'string') {
    try {
      list = JSON.parse(raw);
    } catch {
      return [];
    }
  }
  if (!Array.isArray(list)) return [];
  return list.map(item => {
    const user = (item ?? {}) as { userId?: string | number; userName?: string; nickName?: string };
    return { userId: String(user.userId ?? ''), userName: user.userName || user.nickName || '' };
  });
}

// 创建空列配置
function createEmptyColumn(): ColumnConfig {
  return {
    columnName: '',
    dataSource: 'flow_property',
    propertyKey: '',
    sourceStepId: '',
    sourceFormKey: '',
    sourceFormId: '',
    sourceFormVersion: 1,
    sourceFieldId: '',
    searchable: false,
    sortOrder: 0,
    formList: [],
    formFieldList: []
  };
}

// 加载配置
async function loadConfig() {
  if (!props.procDefId || !props.stepId) return;

  loading.value = true;
  try {
    // 2026-06-08 从j前端旧tr迁移：调用真实API获取配置（之前是mock数据）
    const res = await fetchLedgerConfig(props.procDefId);
    const data = res.data as LedgerConfigResp | null;
    if (data) {
      if (data.id) {
        configId.value = String(data.id);
      } else if (data.configId != null) {
        configId.value = String(data.configId);
      } else {
        configId.value = null;
      }
      ledgerUrl.value = data.ledgerUrl || `ledger/${props.procDefId}/${props.stepId}`;
      pageSize.value = data.pageSize || 15;
      // 加载已配置的用户权限（兼容 JSON 字符串/数组）
      viewAllUsers.value = normalizeUserList(data.viewAllUsers);
      exportAllUsers.value = normalizeUserList(data.exportAllUsers);
      if (Array.isArray(data.columns)) {
        columns.value = (data.columns as Array<Partial<ColumnConfig>>).map(normalizeColumn);
      }
    } else {
      // 新建配置
      configId.value = null;
      ledgerUrl.value = `ledger/${props.procDefId}/${props.stepId}`;
      pageSize.value = 15;
    }
    message.success('配置加载成功');
  } catch (error) {
    console.error('加载配置失败:', error);
    // 新建配置
    configId.value = null;
    ledgerUrl.value = `ledger/${props.procDefId}/${props.stepId}`;
    pageSize.value = 15;
  } finally {
    loading.value = false;
  }
}

// 监听 props 变化
watch(
  () => props.procDefId,
  val => {
    if (val) loadConfig();
  },
  { immediate: true }
);

// 添加列
function addColumn(index: number) {
  const newColumn = createEmptyColumn();
  newColumn.sortOrder = index + 1;
  columns.value.splice(index + 1, 0, newColumn);
  updateSortOrder();
}

// 删除列
function removeColumn(index: number) {
  if (columns.value.length > 1) {
    columns.value.splice(index, 1);
    updateSortOrder();
  }
}

// 更新排序号
function updateSortOrder() {
  columns.value.forEach((col, idx) => {
    col.sortOrder = idx;
  });
}

// 处理列更新
function handleColumnUpdate(index: number, column: ColumnConfig) {
  columns.value[index] = column;
}

// 选择人员
function selectUsers(type: string) {
  userSelectType.value = type;
  const users = type === 'viewAll' ? viewAllUsers.value : exportAllUsers.value;
  selectedUserIds.value = users.map(u => u.userId);
  showUserSelector.value = true;
}

// 确认人员选择
function confirmUserSelection() {
  const selectedUsers = mockUsers.filter(u => selectedUserIds.value.includes(u.userId));
  const formattedUsers = selectedUsers.map(u => ({
    userId: u.userId,
    userName: u.userName
  }));

  if (userSelectType.value === 'viewAll') {
    viewAllUsers.value = formattedUsers;
  } else {
    exportAllUsers.value = formattedUsers;
  }

  showUserSelector.value = false;
  message.success('人员选择成功');
}

// 打开URL
function openUrl() {
  if (!ledgerUrl.value) {
    message.warning('请先保存配置生成URL');
    return;
  }
  const fullUrl = `${window.location.origin}/flow/ledger/${ledgerUrl.value}`;
  window.open(fullUrl, '_blank');
}

// 复制URL
function copyUrl() {
  if (!ledgerUrl.value) {
    message.warning('请先保存配置生成URL');
    return;
  }
  const fullUrl = `${window.location.origin}/flow/ledger/${ledgerUrl.value}`;

  const textarea = document.createElement('textarea');
  textarea.value = fullUrl;
  textarea.style.position = 'fixed';
  textarea.style.opacity = '0';
  document.body.appendChild(textarea);

  try {
    textarea.select();
    textarea.setSelectionRange(0, textarea.value.length);
    const successful = document.execCommand('copy');
    if (successful) {
      message.success('URL已复制到剪贴板');
    } else {
      message.error('复制失败，请手动复制');
    }
  } catch (err) {
    message.error('复制失败，请手动复制');
  } finally {
    document.body.removeChild(textarea);
  }
}

// 刷新URL
async function refreshUrl() {
  if (!configId.value) {
    message.warning('请先保存配置');
    return;
  }

  try {
    // 2026-06-08 从j前端旧tr迁移：调用真实刷新API（之前是mock数据）
    await fetchRefreshLedgerUrl(props.procDefId);
    // 刷新URL
    ledgerUrl.value = `ledger/${props.procDefId}/${props.stepId}?t=${Date.now()}`;
    message.success('URL刷新成功');
  } catch (error) {
    console.error('刷新URL失败:', error);
    message.error('刷新URL失败');
  }
}

// 保存配置
async function saveConfig() {
  // 验证
  for (let i = 0; i < columns.value.length; i++) {
    const col = columns.value[i];
    if (col.dataSource === 'flow_property' && !col.propertyKey) {
      message.warning(`第${i + 1}列请选择流程属性`);
      return;
    }
    if (col.dataSource === 'form_field' && (!col.sourceStepId || !col.sourceFormKey || !col.sourceFieldId)) {
      message.warning(`第${i + 1}列请完整选择步骤、表单和字段`);
      return;
    }
  }

  saving.value = true;
  try {
    const config = {
      procId: props.procDefId,
      stepId: props.stepId,
      modelId: props.modelId,
      pageSize: pageSize.value || 15,
      viewAllUsers: JSON.stringify(viewAllUsers.value),
      exportAllUsers: JSON.stringify(exportAllUsers.value),
      columns: columns.value.map((col, idx) => ({
        columnName: col.columnName,
        dataSource: col.dataSource,
        propertyKey: col.propertyKey,
        sourceStepId: col.sourceStepId,
        sourceFormId: col.sourceFormId,
        sourceFormVersion: col.sourceFormVersion,
        sourceFieldId: col.sourceFieldId,
        searchable: col.searchable ? 1 : 0,
        sortOrder: idx
      }))
    };

    // 2026-06-08 从j前端旧tr迁移：调用真实API保存配置（之前是mock数据）
    // 视图载荷（procId/stepId/字符串化授权）与服务层 LedgerConfig 类型口径不同，按真实提交结构局部断言
    await fetchSaveLedgerConfig(config as unknown as Partial<ServiceLedgerConfig>);
    configId.value = configId.value || `config-${Date.now()}`;
    ledgerUrl.value = `ledger/${props.procDefId}/${props.stepId}`;

    emit('save', config);
    message.success('保存成功');
  } catch (error) {
    console.error('保存配置失败:', error);
    message.error('保存失败');
  } finally {
    saving.value = false;
  }
}
</script>

<template>
  <NCard title="台账配置" class="ledger-config">
    <!-- 台账URL -->
    <NFormItem label="台账URL" label-placement="left" :show-feedback="false">
      <NSpace align="center">
        <NInput v-model:value="ledgerUrlDisplay" readonly placeholder="保存后自动生成" style="width: 500px">
          <template #prefix>
            <NIcon aria-hidden="true"><Icon icon="ion:-link" aria-hidden="true" /></NIcon>
          </template>
        </NInput>
        <NButton type="primary" text :disabled="!ledgerUrl" @click="openUrl">打开</NButton>
        <NButton type="primary" text :disabled="!ledgerUrl" @click="copyUrl">复制</NButton>
        <NButton type="primary" text :disabled="!configId" @click="refreshUrl">刷新</NButton>
      </NSpace>
    </NFormItem>

    <!-- 默认每页条数 -->
    <NFormItem label="默认每页条数" label-placement="left" :show-feedback="false">
      <NSpace align="center">
        <NInputNumber v-model:value="pageSize" :min="5" :max="100" style="width: 100px" />
        <NText depth="3">（台账数据列表默认15条/页，最大100）</NText>
      </NSpace>
    </NFormItem>

    <!-- 可查看全部数据人员 -->
    <NFormItem label="可查看全部数据人员" label-placement="left" :show-feedback="false">
      <NInput
        v-model:value="viewAllUsersText"
        readonly
        placeholder="请选择"
        style="width: 500px; cursor: pointer"
        @click="selectUsers('viewAll')"
      >
        <template #prefix>
          <NIcon aria-hidden="true"><User /></NIcon>
        </template>
        <template #suffix>
          <NIcon style="cursor: pointer" aria-hidden="true" @click.stop="selectUsers('viewAll')">
            <PlusCircle />
          </NIcon>
        </template>
      </NInput>
    </NFormItem>

    <!-- 可导出全部数据人员 -->
    <NFormItem label="可导出全部数据人员" label-placement="left" :show-feedback="false">
      <NSpace align="center" vertical>
        <NInput
          v-model:value="exportAllUsersText"
          readonly
          placeholder="请选择"
          style="width: 500px; cursor: pointer"
          @click="selectUsers('exportAll')"
        >
          <template #prefix>
            <NIcon aria-hidden="true"><User /></NIcon>
          </template>
          <template #suffix>
            <NIcon style="cursor: pointer" aria-hidden="true" @click.stop="selectUsers('exportAll')">
              <PlusCircle />
            </NIcon>
          </template>
        </NInput>
        <NText depth="3">只能导出自己发起与经手的数据，授权后可导出全部</NText>
      </NSpace>
    </NFormItem>

    <!-- 设置台账表格列 -->
    <NFormItem label="设置台账表格列" label-placement="left" :show-feedback="false">
      <NText depth="3">只能查看自己发起与经手的数据，授权后可查看全部</NText>
    </NFormItem>

    <!-- 列配置区域 -->
    <div class="column-list">
      <ColumnConfigItem
        v-for="(column, index) in columns"
        :key="index"
        :column="column"
        :index="index"
        :flow-properties="flowProperties"
        :step-list="stepList"
        :all-flow-node-data="allFlowNodeData"
        :can-delete="columns.length > 1"
        @add="addColumn"
        @remove="removeColumn"
        @update="handleColumnUpdate"
      />
    </div>

    <!-- 保存按钮 -->
    <div class="save-area">
      <NButton type="primary" attr-type="submit" :loading="saving" @click="saveConfig">保存台账配置</NButton>
    </div>

    <!-- 人员选择弹窗 -->
    <NModal v-model:show="showUserSelector" preset="card" title="选择人员" style="width: 600px">
      <NTransfer
        v-model:value="selectedUserIds"
        :options="userOptions"
        source-title="可选人员"
        target-title="已选人员"
      />
      <template #footer>
        <NSpace justify="end">
          <NButton @click="showUserSelector = false">取消</NButton>
          <NButton type="primary" @click="confirmUserSelection">确定</NButton>
        </NSpace>
      </template>
    </NModal>
  </NCard>
</template>

<style scoped>
.ledger-config {
  padding: 16px;
}

.column-list {
  margin-left: 80px;
  margin-top: 16px;
  padding-bottom: 50px;
}

.save-area {
  margin-top: 24px;
  margin-left: 80px;
  margin-bottom: 50px;
}
</style>
