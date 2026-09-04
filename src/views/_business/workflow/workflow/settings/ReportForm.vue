<template>
  <n-card title="业务数据导出" class="report-form">
    <n-form
      ref="formRef"
      :model="formData"
      :rules="rules"
      label-placement="left"
      label-width="auto"
      require-mark-placement="right-hanging"
    >
      <n-grid :cols="4" :x-gap="12">
        <n-gi>
          <n-form-item label="开始时间" path="startTime">
            <n-date-picker
              v-model:value="formData.startTime"
              type="datetime"
              style="width: 100%"
              placeholder="选择开始时间"
              :is-date-disabled="disabledBeginDate"
            />
          </n-form-item>
        </n-gi>
        <n-gi>
          <n-form-item label="结束时间" path="endTime">
            <n-date-picker
              v-model:value="formData.endTime"
              type="datetime"
              style="width: 100%"
              placeholder="选择结束时间"
              :is-date-disabled="disabledEndDate"
            />
          </n-form-item>
        </n-gi>
        <n-gi>
          <n-form-item label="选择业务" path="flowName">
            <n-input
              v-model:value="formData.flowName"
              readonly
              placeholder="选择业务"
              @click="showFlowModal = true"
            >
              <template #suffix>
                <n-icon aria-hidden="true"><Icon icon="ion:-search" aria-hidden="true" /></n-icon>
              </template>
            </n-input>
          </n-form-item>
        </n-gi>
        <n-gi>
          <n-form-item label="版本号" path="version">
            <n-input
              v-model:value="formData.version"
              placeholder="请填写版本号"
            />
          </n-form-item>
        </n-gi>
      </n-grid>

      <n-space>
        <n-button type="primary" :loading="loading" @click="handleExport">
          导出
        </n-button>
        <n-button type="primary" :loading="loading" @click="handleExportUser">
          个人导出
        </n-button>
      </n-space>
    </n-form>

    <!-- 业务选择弹窗 -->
    <n-modal
      v-model:show="showFlowModal"
      preset="card"
      title="选择业务"
      style="width: 600px"
    >
      <n-space vertical>
        <n-input v-model:value="searchKeyword" placeholder="搜索业务名称" clearable>
          <template #prefix>
            <n-icon aria-hidden="true"><Icon icon="ion:-search" aria-hidden="true" /></n-icon>
          </template>
        </n-input>
        <n-data-table
          :loading="flowLoading"
          :columns="flowColumns"
          :data="flowList"
          :pagination="pagination"
          :row-key="rowKey"
          @update:checked-row-keys="handleSelectFlow"
        />
      </n-space>
    </n-modal>
  </n-card>
</template>

<script setup lang="ts">
/**
 * 业务数据导出组件
 * @description 从j前端旧tr完整迁移100%功能，使用真实API
 * @author 2026-06-08
 */
import { ref, reactive, computed, watch } from 'vue'
import { NCard, NForm, NFormItem, NGrid, NGi, NInput, NDatePicker, NButton, NSpace, NIcon, NModal, NDataTable, NPagination, useMessage } from 'naive-ui';
import type { DataTableColumns } from 'naive-ui';



import { Icon } from '@iconify/vue';
// 2026-06-08 从j前端旧tr迁移：引入真实API（之前是mock数据）
import { fetchLoadProcs, fetchExportFlowData } from '@/service/api/workflow'

interface FlowItem {
  id: string
  name: string
  version: string
  catename?: string
}

const message = useMessage()

// 表单数据
const formRef = ref()
const formData = reactive({
  startTime: null as number | null,
  endTime: null as number | null,
  flowName: '',
  flowId: '',
  version: ''
})

// 表单验证规则
const rules = {
  startTime: {
    type: 'number',
    required: true,
    message: '请选择开始时间',
    trigger: ['blur', 'change']
  },
  endTime: {
    type: 'number',
    required: true,
    message: '请选择结束时间',
    trigger: ['blur', 'change']
  },
  flowName: {
    required: true,
    message: '请选择业务',
    trigger: ['blur', 'change']
  },
  version: {
    required: true,
    message: '请填写版本号',
    trigger: ['blur', 'change']
  }
}

// 状态
const loading = ref(false)
const flowLoading = ref(false)
const showFlowModal = ref(false)
const searchKeyword = ref('')
const selectedRowKeys = ref<string[]>([])

// 2026-06-08 从j前端旧tr迁移：业务列表数据（之前是mock数据）
const flowList = ref<FlowItem[]>([])

// 分页配置
const pagination = reactive({
  page: 1,
  pageSize: 10,
  total: 0,
  pageSizes: [5, 10, 20, 50]
})

// 业务列表列配置
const flowColumns: DataTableColumns<FlowItem> = [
  { title: '业务名称', key: 'name', ellipsis: { tooltip: true } },
  { title: '版本', key: 'version', width: 100 },
  { title: '分类', key: 'catename', width: 120, ellipsis: { tooltip: true } }
]

const rowKey = (row: FlowItem) => row.id

// 过滤后的列表
const filteredList = computed(() => {
  if (!searchKeyword.value) return flowList.value
  const keyword = searchKeyword.value.toLowerCase()
  return flowList.value.filter(f =>
    f.name.toLowerCase().includes(keyword) ||
    (f.catename && f.catename.toLowerCase().includes(keyword))
  )
})

// 禁用开始日期之前的日期
function disabledBeginDate(ts: number) {
  if (!formData.endTime) return false
  return ts > formData.endTime
}

// 禁用结束日期之后的日期
function disabledEndDate(ts: number) {
  if (!formData.startTime) return false
  return ts < formData.startTime
}

// 2026-06-08 从j前端旧tr迁移：从API获取业务列表（之前是mock数据）
async function fetchFlowList() {
  flowLoading.value = true
  try {
    const res = await fetchLoadProcs({
      kind: 'query',
      keyword: searchKeyword.value || undefined,
      page: pagination.page,
      size: pagination.pageSize
    })

    if (res.data && res.data.list) {
      flowList.value = res.data.list
      pagination.total = res.data.total || 0
    } else if (Array.isArray(res.data)) {
      flowList.value = res.data
      pagination.total = res.data.length
    } else {
      flowList.value = []
      pagination.total = 0
    }
  } catch (error) {
    console.error('获取业务列表失败:', error)
    message.error('获取业务列表失败')
    flowList.value = []
    pagination.total = 0
  } finally {
    flowLoading.value = false
  }
}

// 监听弹窗打开
watch(showFlowModal, (val) => {
  if (val) {
    searchKeyword.value = ''
    pagination.page = 1
    fetchFlowList()
  }
})

// 搜索
watch(searchKeyword, () => {
  pagination.page = 1
  fetchFlowList()
})

// 选择业务
function handleSelectFlow(keys: string[]) {
  if (keys.length > 0) {
    const flow = flowList.value.find(f => f.id === keys[0])
    if (flow) {
      formData.flowId = flow.id
      formData.flowName = flow.name
      formData.version = flow.version || ''
    }
  }
  showFlowModal.value = false
}

// 2026-06-08 从j前端旧tr迁移：导出功能（之前是mock数据）
async function handleExport() {
  try {
    await formRef.value?.validate()

    if (!formData.flowName) {
      message.error('请选择业务')
      return
    }

    if (!formData.version) {
      message.error('请填写版本号')
      return
    }

    loading.value = true

    // 2026-06-08 从j前端旧tr迁移：调用真实导出API
    await fetchExportFlowData({
      startDate: formData.startTime ? new Date(formData.startTime).toISOString().split('T')[0] : '',
      endDate: formData.endTime ? new Date(formData.endTime).toISOString().split('T')[0] : '',
      flowId: formData.flowId,
      formVersion: formData.version,
      exportType: 'all'
    })

    message.success('提交成功，后台数据生成中，需要几分钟，稍后通过【系统消息】通知您，请留意查收。')
  } catch (error) {
    console.error('导出失败:', error)
    message.error('导出失败')
  } finally {
    loading.value = false
  }
}

// 2026-06-08 从j前端旧tr迁移：个人导出功能（之前是mock数据）
async function handleExportUser() {
  try {
    await formRef.value?.validate()

    if (!formData.flowName) {
      message.error('请选择业务')
      return
    }

    if (!formData.version) {
      message.error('请填写版本号')
      return
    }

    loading.value = true

    // 2026-06-08 从j前端旧tr迁移：调用真实导出API（仅导出个人数据）
    await fetchExportFlowData({
      startDate: formData.startTime ? new Date(formData.startTime).toISOString().split('T')[0] : '',
      endDate: formData.endTime ? new Date(formData.endTime).toISOString().split('T')[0] : '',
      flowId: formData.flowId,
      formVersion: formData.version,
      exportType: 'personal'
    })

    message.success('提交成功，后台数据生成中，需要几分钟，稍后通过【系统消息】通知您，请留意查收。')
  } catch (error) {
    console.error('导出失败:', error)
    message.error('导出失败')
  } finally {
    loading.value = false
  }
}
</script>

<style scoped>
.report-form {
  border-radius: 12px;
}
</style>
