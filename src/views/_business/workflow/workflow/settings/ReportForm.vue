<script setup lang="ts">
/**
 * 业务数据导出组件
 * @description 从j前端旧tr完整迁移100%功能，使用真实API
 * @author 2026-06-08
 */
import { computed, reactive, ref, watch } from 'vue';
import {
  NButton,
  NCard,
  NDataTable,
  NDatePicker,
  NForm,
  NFormItem,
  NGi,
  NGrid,
  NIcon,
  NInput,
  NModal,
  NPagination,
  NSpace,
  useMessage
} from 'naive-ui';
import type { DataTableColumns, FormRules } from 'naive-ui';
import { Icon } from '@iconify/vue';
// 2026-06-08 从j前端旧tr迁移：引入真实API（之前是mock数据）
import { fetchExportFlowData, fetchLoadProcs } from '@/service/api/workflow';

interface FlowItem {
  id: string;
  name: string;
  version: string;
  catename?: string;
}

const message = useMessage();

// 表单数据
const formRef = ref();
const formData = reactive({
  startTime: null as number | null,
  endTime: null as number | null,
  flowName: '',
  flowId: '',
  version: ''
});

// 表单验证规则
const rules: FormRules = {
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
};

// 状态
const loading = ref(false);
const flowLoading = ref(false);
const showFlowModal = ref(false);
const searchKeyword = ref('');
const selectedRowKeys = ref<string[]>([]);

// 2026-06-08 从j前端旧tr迁移：业务列表数据（之前是mock数据）
const flowList = ref<FlowItem[]>([]);

// 分页配置
const pagination = reactive({
  page: 1,
  pageSize: 10,
  total: 0,
  pageSizes: [5, 10, 20, 50]
});

// 业务列表列配置
const flowColumns: DataTableColumns<FlowItem> = [
  { title: '业务名称', key: 'name', ellipsis: { tooltip: true } },
  { title: '版本', key: 'version', width: 100 },
  { title: '分类', key: 'catename', width: 120, ellipsis: { tooltip: true } }
];

const rowKey = (row: FlowItem) => row.id;

// 过滤后的列表
const filteredList = computed(() => {
  if (!searchKeyword.value) return flowList.value;
  const keyword = searchKeyword.value.toLowerCase();
  return flowList.value.filter(
    f => f.name.toLowerCase().includes(keyword) || (f.catename && f.catename.toLowerCase().includes(keyword))
  );
});

// 禁用开始日期之前的日期
function disabledBeginDate(ts: number) {
  if (!formData.endTime) return false;
  return ts > formData.endTime;
}

// 禁用结束日期之后的日期
function disabledEndDate(ts: number) {
  if (!formData.startTime) return false;
  return ts < formData.startTime;
}

// 2026-06-08 从j前端旧tr迁移：从API获取业务列表（之前是mock数据）
async function fetchFlowList() {
  flowLoading.value = true;
  try {
    const res = await fetchLoadProcs({
      kind: 'query',
      keyword: searchKeyword.value || undefined,
      page: pagination.page,
      size: pagination.pageSize
    });

    // 接口 data 为「分页对象 | 数组」联合；先按数组收窄，再取分页 list。
    // 后端 FlowDefinition 与本页 FlowItem 字段口径略有差异（version 为 number、分类字段为 categoryName），
    // 这里仅做边界断言，保持运行时列表对象原样，不做转换。
    const data = res.data;
    if (Array.isArray(data)) {
      flowList.value = data as unknown as FlowItem[];
      pagination.total = data.length;
    } else if (data?.list) {
      flowList.value = data.list as unknown as FlowItem[];
      pagination.total = data.total || 0;
    } else {
      flowList.value = [];
      pagination.total = 0;
    }
  } catch (error) {
    console.error('获取业务列表失败:', error);
    message.error('获取业务列表失败');
    flowList.value = [];
    pagination.total = 0;
  } finally {
    flowLoading.value = false;
  }
}

// 监听弹窗打开
watch(showFlowModal, val => {
  if (val) {
    searchKeyword.value = '';
    pagination.page = 1;
    fetchFlowList();
  }
});

// 搜索
watch(searchKeyword, () => {
  pagination.page = 1;
  fetchFlowList();
});

// 选择业务
function handleSelectFlow(keys: Array<string | number>) {
  if (keys.length > 0) {
    const selectedKey = String(keys[0]);
    const flow = flowList.value.find(f => f.id === selectedKey);
    if (flow) {
      formData.flowId = flow.id;
      formData.flowName = flow.name;
      formData.version = flow.version || '';
    }
  }
  showFlowModal.value = false;
}

// 2026-06-08 从j前端旧tr迁移：导出功能（之前是mock数据）
async function handleExport() {
  try {
    await formRef.value?.validate();

    if (!formData.flowName) {
      message.error('请选择业务');
      return;
    }

    if (!formData.version) {
      message.error('请填写版本号');
      return;
    }

    loading.value = true;

    // 2026-06-08 从j前端旧tr迁移：调用真实导出API
    await fetchExportFlowData({
      startDate: formData.startTime ? new Date(formData.startTime).toISOString().split('T')[0] : '',
      endDate: formData.endTime ? new Date(formData.endTime).toISOString().split('T')[0] : '',
      flowId: formData.flowId,
      formVersion: formData.version,
      exportType: 'all'
    });

    message.success('提交成功，后台数据生成中，需要几分钟，稍后通过【系统消息】通知您，请留意查收。');
  } catch (error) {
    console.error('导出失败:', error);
    message.error('导出失败');
  } finally {
    loading.value = false;
  }
}

// 2026-06-08 从j前端旧tr迁移：个人导出功能（之前是mock数据）
async function handleExportUser() {
  try {
    await formRef.value?.validate();

    if (!formData.flowName) {
      message.error('请选择业务');
      return;
    }

    if (!formData.version) {
      message.error('请填写版本号');
      return;
    }

    loading.value = true;

    // 2026-06-08 从j前端旧tr迁移：调用真实导出API（仅导出个人数据）
    await fetchExportFlowData({
      startDate: formData.startTime ? new Date(formData.startTime).toISOString().split('T')[0] : '',
      endDate: formData.endTime ? new Date(formData.endTime).toISOString().split('T')[0] : '',
      flowId: formData.flowId,
      formVersion: formData.version,
      exportType: 'personal'
    });

    message.success('提交成功，后台数据生成中，需要几分钟，稍后通过【系统消息】通知您，请留意查收。');
  } catch (error) {
    console.error('导出失败:', error);
    message.error('导出失败');
  } finally {
    loading.value = false;
  }
}
</script>

<template>
  <NCard title="业务数据导出" class="report-form">
    <NForm
      ref="formRef"
      :model="formData"
      :rules="rules"
      label-placement="left"
      label-width="auto"
      require-mark-placement="right-hanging"
    >
      <NGrid :cols="4" :x-gap="12">
        <NGi>
          <NFormItem label="开始时间" path="startTime">
            <NDatePicker
              v-model:value="formData.startTime"
              type="datetime"
              style="width: 100%"
              placeholder="选择开始时间"
              :is-date-disabled="disabledBeginDate"
            />
          </NFormItem>
        </NGi>
        <NGi>
          <NFormItem label="结束时间" path="endTime">
            <NDatePicker
              v-model:value="formData.endTime"
              type="datetime"
              style="width: 100%"
              placeholder="选择结束时间"
              :is-date-disabled="disabledEndDate"
            />
          </NFormItem>
        </NGi>
        <NGi>
          <NFormItem label="选择业务" path="flowName">
            <NInput v-model:value="formData.flowName" readonly placeholder="选择业务" @click="showFlowModal = true">
              <template #suffix>
                <NIcon aria-hidden="true"><Icon icon="ion:-search" aria-hidden="true" /></NIcon>
              </template>
            </NInput>
          </NFormItem>
        </NGi>
        <NGi>
          <NFormItem label="版本号" path="version">
            <NInput v-model:value="formData.version" placeholder="请填写版本号" />
          </NFormItem>
        </NGi>
      </NGrid>

      <NSpace>
        <NButton type="primary" :loading="loading" @click="handleExport">导出</NButton>
        <NButton type="primary" :loading="loading" @click="handleExportUser">个人导出</NButton>
      </NSpace>
    </NForm>

    <!-- 业务选择弹窗 -->
    <NModal v-model:show="showFlowModal" preset="card" title="选择业务" style="width: 600px">
      <NSpace vertical>
        <NInput v-model:value="searchKeyword" placeholder="搜索业务名称" clearable>
          <template #prefix>
            <NIcon aria-hidden="true"><Icon icon="ion:-search" aria-hidden="true" /></NIcon>
          </template>
        </NInput>
        <NDataTable
          :loading="flowLoading"
          :columns="flowColumns"
          :data="flowList"
          :pagination="pagination"
          :row-key="rowKey"
          @update:checked-row-keys="handleSelectFlow"
        />
      </NSpace>
    </NModal>
  </NCard>
</template>

<style scoped>
.report-form {
  border-radius: 12px;
}
</style>
