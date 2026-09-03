<template>
  <n-card title="台账配置" class="ledger-config">
    <!-- 台账URL -->
    <n-form-item label="台账URL" label-placement="left" :show-feedback="false">
      <n-space align="center">
        <n-input
          v-model:value="ledgerUrlDisplay"
          readonly
          placeholder="保存后自动生成"
          style="width: 500px"
        >
          <template #prefix>
            <n-icon aria-hidden="true"><Icon icon="ion:-link" aria-hidden="true" /></n-icon>
          </template>
        </n-input>
        <n-button type="primary" text @click="openUrl" :disabled="!ledgerUrl">打开</n-button>
        <n-button type="primary" text @click="copyUrl" :disabled="!ledgerUrl">复制</n-button>
        <n-button type="primary" text @click="refreshUrl" :disabled="!configId">刷新</n-button>
      </n-space>
    </n-form-item>

    <!-- 默认每页条数 -->
    <n-form-item label="默认每页条数" label-placement="left" :show-feedback="false">
      <n-space align="center">
        <n-input-number
          v-model:value="pageSize"
          :min="5"
          :max="100"
          style="width: 100px"
        />
        <n-text depth="3">（台账数据列表默认15条/页，最大100）</n-text>
      </n-space>
    </n-form-item>

    <!-- 可查看全部数据人员 -->
    <n-form-item label="可查看全部数据人员" label-placement="left" :show-feedback="false">
      <n-input
        v-model:value="viewAllUsersText"
        readonly
        placeholder="请选择"
        style="width: 500px; cursor: pointer"
        @click="selectUsers('viewAll')"
      >
        <template #prefix>
          <n-icon aria-hidden="true"><User /></n-icon>
        </template>
        <template #suffix>
          <n-icon @click.stop="selectUsers('viewAll')" style="cursor: pointer" aria-hidden="true">
            <PlusCircle />
          </n-icon>
        </template>
      </n-input>
    </n-form-item>

    <!-- 可导出全部数据人员 -->
    <n-form-item label="可导出全部数据人员" label-placement="left" :show-feedback="false">
      <n-space align="center" vertical>
        <n-input
          v-model:value="exportAllUsersText"
          readonly
          placeholder="请选择"
          style="width: 500px; cursor: pointer"
          @click="selectUsers('exportAll')"
        >
          <template #prefix>
            <n-icon aria-hidden="true"><User /></n-icon>
          </template>
          <template #suffix>
            <n-icon @click.stop="selectUsers('exportAll')" style="cursor: pointer" aria-hidden="true">
              <PlusCircle />
            </n-icon>
          </template>
        </n-input>
        <n-text depth="3">只能导出自己发起与经手的数据，授权后可导出全部</n-text>
      </n-space>
    </n-form-item>

    <!-- 设置台账表格列 -->
    <n-form-item label="设置台账表格列" label-placement="left" :show-feedback="false">
      <n-text depth="3">只能查看自己发起与经手的数据，授权后可查看全部</n-text>
    </n-form-item>

    <!-- 列配置区域 -->
    <div class="column-list">
      <column-config-item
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
      <n-button type="primary" attr-type="submit" :loading="saving" @click="saveConfig">
        保存台账配置
      </n-button>
    </div>

    <!-- 人员选择弹窗 -->
    <n-modal
      v-model:show="showUserSelector"
      preset="card"
      title="选择人员"
      style="width: 600px"
    >
      <n-transfer
        v-model:value="selectedUserIds"
        :options="userOptions"
        source-title="可选人员"
        target-title="已选人员"
      />
      <template #footer>
        <n-space justify="end">
          <n-button @click="showUserSelector = false">取消</n-button>
          <n-button type="primary" @click="confirmUserSelection">确定</n-button>
        </n-space>
      </template>
    </n-modal>
  </n-card>
</template>

<script setup lang="ts">
import { ref, computed, watch, h } from 'vue'
import {
  NCard,
  NFormItem,
  NInput,
  NInputNumber,
  NButton,
  NSpace,
  NText,
  NIcon,
  NModal,
  NTransfer,
  useMessage
} from 'naive-ui'
import { Icon } from '@iconify/vue';
import ColumnConfigItem from './components/ColumnConfigItem.vue'

/** 列配置接口 */
interface ColumnConfig {
  columnName?: string
  dataSource?: string
  propertyKey?: string
  sourceStepId?: string
  sourceFormKey?: string
  sourceFormId?: string
  sourceFormVersion?: number
  sourceFieldId?: string
  searchable?: boolean
  sortOrder?: number
  formList?: Array<{ label: string; key: string }>
  formFieldList?: Array<{ label: string; key: string }>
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

/** 台账配置数据 */
interface LedgerConfigData {
  columns: ColumnConfig[]
  ledgerUrl?: string
  pageSize?: number
  viewAllUsers?: Array<{ userId: string; userName: string }>
  exportAllUsers?: Array<{ userId: string; userName: string }>
}

// Props 定义
interface Props {
  procDefId: string
  stepId: string
  modelId: string
  stepList: Array<{ key: string; label: string }>
  allFlowNodeData: Record<string, FlowNodeData>
}

const props = defineProps<Props>()

const emit = defineEmits<{
  (e: 'save', config: LedgerConfigData): void
}>()

const message = useMessage()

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
]

// 状态
const configId = ref<string | null>(null)
const ledgerUrl = ref('')
const pageSize = ref(15)
const viewAllUsers = ref<Array<{ userId: string; userName: string }>>([])
const exportAllUsers = ref<Array<{ userId: string; userName: string }>>([])
const columns = ref<ColumnConfig[]>([createEmptyColumn()])
const saving = ref(false)
const showUserSelector = ref(false)
const userSelectType = ref('')
const selectedUserIds = ref<string[]>([])

// 2026-06-08 从j前端旧tr迁移：引入真实API获取用户列表（之前是mock数据）
import { fetchUserList } from '@/service/api/system/user';
// 2026-06-08 从j前端旧tr迁移：引入刷新URL API（之前是mock数据）
import { fetchRefreshLedgerUrl } from '@/service/api/workflow';

// Mock用户数据 - 实际项目中应从 API 获取
const mockUsers = [
  { userId: 'u001', userName: '张三' },
  { userId: 'u002', userName: '李四' },
  { userId: 'u003', userName: '王五' },
  { userId: 'u004', userName: '赵六' }
]

const userOptions = ref<Array<{ label: string; value: string }>>([])

// 2026-06-08 从j前端旧tr迁移：从API获取用户列表（之前是mock数据）
async function loadUserOptions() {
  try {
    const res = await fetchUserList({ pageNum: 1, pageSize: 9999 });
    if (res.rows && res.rows.length > 0) {
      userOptions.value = res.rows.map((u: any) => ({
        label: u.nickName || u.userName,
        value: u.userId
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
const ledgerUrlDisplay = computed(() => ledgerUrl.value || '')
const viewAllUsersText = computed(() =>
  viewAllUsers.value.map(u => u.userName).join(', ')
)
const exportAllUsersText = computed(() =>
  exportAllUsers.value.map(u => u.userName).join(', ')
)

// 创建空列配置
function createEmptyColumn() {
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
  }
}

// 加载配置
async function loadConfig() {
  if (!props.procDefId || !props.stepId) return

  loading.value = true
  try {
    // 2026-06-08 从j前端旧tr迁移：调用真实API获取配置（之前是mock数据）
    const res = await fetchLedgerConfig(props.procDefId)
    if (res.data) {
      configId.value = res.data.id || res.data.configId
      ledgerUrl.value = res.data.ledgerUrl || `ledger/${props.procDefId}/${props.stepId}`
      pageSize.value = res.data.pageSize || 15
      // 加载已配置的用户权限
      if (res.data.viewAllUsers) {
        viewAllUsers.value = res.data.viewAllUsers
      }
      if (res.data.exportAllUsers) {
        exportAllUsers.value = res.data.exportAllUsers
      }
      if (res.data.columns) {
        columns.value = res.data.columns
      }
    } else {
      // 新建配置
      configId.value = null
      ledgerUrl.value = `ledger/${props.procDefId}/${props.stepId}`
      pageSize.value = 15
    }
    message.success('配置加载成功')
  } catch (error) {
    console.error('加载配置失败:', error)
    // 新建配置
    configId.value = null
    ledgerUrl.value = `ledger/${props.procDefId}/${props.stepId}`
    pageSize.value = 15
  } finally {
    loading.value = false
  }
}

// 监听 props 变化
watch(
  () => props.procDefId,
  val => {
    if (val) loadConfig()
  },
  { immediate: true }
)

// 添加列
function addColumn(index: number) {
  const newColumn = createEmptyColumn()
  newColumn.sortOrder = index + 1
  columns.value.splice(index + 1, 0, newColumn)
  updateSortOrder()
}

// 删除列
function removeColumn(index: number) {
  if (columns.value.length > 1) {
    columns.value.splice(index, 1)
    updateSortOrder()
  }
}

// 更新排序号
function updateSortOrder() {
  columns.value.forEach((col, idx) => {
    col.sortOrder = idx
  })
}

// 处理列更新
function handleColumnUpdate(index: number, column: ColumnConfig) {
  columns.value[index] = column
}

// 选择人员
function selectUsers(type: string) {
  userSelectType.value = type
  const users = type === 'viewAll' ? viewAllUsers.value : exportAllUsers.value
  selectedUserIds.value = users.map(u => u.userId)
  showUserSelector.value = true
}

// 确认人员选择
function confirmUserSelection() {
  const selectedUsers = mockUsers.filter(u => selectedUserIds.value.includes(u.userId))
  const formattedUsers = selectedUsers.map(u => ({
    userId: u.userId,
    userName: u.userName
  }))

  if (userSelectType.value === 'viewAll') {
    viewAllUsers.value = formattedUsers
  } else {
    exportAllUsers.value = formattedUsers
  }

  showUserSelector.value = false
  message.success('人员选择成功')
}

// 打开URL
function openUrl() {
  if (!ledgerUrl.value) {
    message.warning('请先保存配置生成URL')
    return
  }
  const fullUrl = `${window.location.origin}/flow/ledger/${ledgerUrl.value}`
  window.open(fullUrl, '_blank')
}

// 复制URL
function copyUrl() {
  if (!ledgerUrl.value) {
    message.warning('请先保存配置生成URL')
    return
  }
  const fullUrl = `${window.location.origin}/flow/ledger/${ledgerUrl.value}`

  const textarea = document.createElement('textarea')
  textarea.value = fullUrl
  textarea.style.position = 'fixed'
  textarea.style.opacity = '0'
  document.body.appendChild(textarea)

  try {
    textarea.select()
    textarea.setSelectionRange(0, textarea.value.length)
    const successful = document.execCommand('copy')
    if (successful) {
      message.success('URL已复制到剪贴板')
    } else {
      message.error('复制失败，请手动复制')
    }
  } catch (err) {
    message.error('复制失败，请手动复制')
  } finally {
    document.body.removeChild(textarea)
  }
}

// 刷新URL
async function refreshUrl() {
  if (!configId.value) {
    message.warning('请先保存配置')
    return
  }

  try {
    // 2026-06-08 从j前端旧tr迁移：调用真实刷新API（之前是mock数据）
    await fetchRefreshLedgerUrl(props.procDefId)
    // 刷新URL
    ledgerUrl.value = `ledger/${props.procDefId}/${props.stepId}?t=${Date.now()}`
    message.success('URL刷新成功')
  } catch (error) {
    console.error('刷新URL失败:', error)
    message.error('刷新URL失败')
  }
}

// 保存配置
async function saveConfig() {
  // 验证
  for (let i = 0; i < columns.value.length; i++) {
    const col = columns.value[i]
    if (col.dataSource === 'flow_property' && !col.propertyKey) {
      message.warning(`第${i + 1}列请选择流程属性`)
      return
    }
    if (col.dataSource === 'form_field' && (!col.sourceStepId || !col.sourceFormKey || !col.sourceFieldId)) {
      message.warning(`第${i + 1}列请完整选择步骤、表单和字段`)
      return
    }
  }

  saving.value = true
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
    }

    // 2026-06-08 从j前端旧tr迁移：调用真实API保存配置（之前是mock数据）
    await fetchSaveLedgerConfig(config)
    configId.value = configId.value || 'config-' + Date.now()
    ledgerUrl.value = `ledger/${props.procDefId}/${props.stepId}`

    emit('save', config)
    message.success('保存成功')
  } catch (error) {
    console.error('保存配置失败:', error)
    message.error('保存失败')
  } finally {
    saving.value = false
  }
}
</script>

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
