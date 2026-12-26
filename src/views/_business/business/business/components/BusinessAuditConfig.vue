<script setup lang="ts">
/**
 * 业务审核配置组件
 * @author chenweihua
 * 功能：配置业务审核流程、自由审核模式
 */
import { computed, ref, watch } from 'vue';
import {
  NAlert,
  NButton,
  NCard,
  NDivider,
  NEmpty,
  NForm,
  NFormItem,
  NGi,
  NGrid,
  NIcon,
  NInput,
  NInputNumber,
  NModal,
  NRadio,
  NRadioButton,
  NRadioGroup,
  NSelect,
  NSpace,
  NSwitch,
  NTabPane,
  NTabs,
  NTag,
  NText,
  useMessage
} from 'naive-ui';
import type { SelectOption } from 'naive-ui';

interface Props {
  visible: boolean;
  /** 业务配置ID */
  businessId?: string;
  /** 是否启用业务审核 */
  enableBusinessAudit?: boolean;
  /** 审核类型: workflow-流程审核, free-自由审核 */
  auditType?: 'workflow' | 'free';
  /** 关联的工作流ID */
  workflowId?: string;
  /** 关联的工作流名称 */
  workflowName?: string;
  /** 自由审核配置 */
  freeAuditConfig?: FreeAuditConfig;
}

interface FreeAuditConfig {
  /** 是否允许多人审核 */
  allowMultiAuditor?: boolean;
  /** 最大审核人数 */
  maxAuditorCount?: number;
  /** 是否需要全部同意 */
  requireAllAgree?: boolean;
  /** 审核时限(小时) */
  auditTimeoutHours?: number;
  /** 超时处理方式 */
  timeoutAction?: 'pass' | 'reject' | 'suspend';
}

const props = withDefaults(defineProps<Props>(), {
  visible: false,
  businessId: '',
  enableBusinessAudit: false,
  auditType: 'free',
  workflowId: '',
  workflowName: '',
  freeAuditConfig: () => ({
    allowMultiAuditor: false,
    maxAuditorCount: 1,
    requireAllAgree: true,
    auditTimeoutHours: 0,
    timeoutAction: 'suspend'
  })
});

const emit = defineEmits<{
  (e: 'update:visible', value: boolean): void;
  (
    e: 'confirm',
    data: {
      enableBusinessAudit: boolean;
      auditType: 'workflow' | 'free';
      workflowId: string;
      workflowName: string;
      freeAuditConfig: FreeAuditConfig;
    }
  ): void;
  (e: 'cancel'): void;
  (e: 'selectWorkflow'): void;
}>();

const message = useMessage();
const loading = ref(false);

// 表单数据
const formData = ref({
  enableBusinessAudit: false,
  auditType: 'free' as 'workflow' | 'free',
  workflowId: '',
  workflowName: '',
  freeAuditConfig: {
    allowMultiAuditor: false,
    maxAuditorCount: 1,
    requireAllAgree: true,
    auditTimeoutHours: 0,
    timeoutAction: 'suspend' as 'pass' | 'reject' | 'suspend'
  }
});

// 工作流列表（模拟）
const workflowList = ref<SelectOption[]>([
  { label: '请选择工作流', value: '' },
  { label: '行政办公审批流程', value: 'wf_001' },
  { label: '财务报销审批流程', value: 'wf_002' },
  { label: '请假申请审批流程', value: 'wf_003' },
  { label: '采购申请审批流程', value: 'wf_004' },
  { label: '合同审批流程', value: 'wf_005' }
]);

// 超时处理选项
const timeoutActionOptions: SelectOption[] = [
  { label: '自动通过', value: 'pass' },
  { label: '自动驳回', value: 'reject' },
  { label: '挂起等待处理', value: 'suspend' }
];

// 是否显示流程配置
const showWorkflowConfig = computed(
  () => formData.value.enableBusinessAudit && formData.value.auditType === 'workflow'
);

// 是否显示自由审核配置
const showFreeAuditConfig = computed(() => formData.value.enableBusinessAudit && formData.value.auditType === 'free');

// 选择工作流
function handleSelectWorkflow() {
  // 触发父组件打开工作流选择器
  emit('selectWorkflow');
}

// 设置选中的工作流
function handleWorkflowChange(value: string) {
  const selected = workflowList.value.find(w => w.value === value);
  if (selected) {
    formData.value.workflowId = String(value);
    formData.value.workflowName = String(selected.label);
  }
}

// 确认保存
function handleConfirm() {
  // 验证
  if (formData.value.enableBusinessAudit) {
    if (formData.value.auditType === 'workflow' && !formData.value.workflowId) {
      message.warning('请选择工作流程');
      return;
    }
  }

  loading.value = true;
  try {
    emit('confirm', {
      enableBusinessAudit: formData.value.enableBusinessAudit,
      auditType: formData.value.auditType,
      workflowId: formData.value.workflowId,
      workflowName: formData.value.workflowName,
      freeAuditConfig: { ...formData.value.freeAuditConfig }
    });
    emit('update:visible', false);
    message.success('业务审核配置保存成功');
  } finally {
    loading.value = false;
  }
}

// 关闭
function handleClose() {
  emit('update:visible', false);
  emit('cancel');
}

// 监听visible变化，重置/加载数据
watch(
  () => props.visible,
  val => {
    if (val) {
      formData.value = {
        enableBusinessAudit: props.enableBusinessAudit,
        auditType: props.auditType,
        workflowId: props.workflowId,
        workflowName: props.workflowName,
        freeAuditConfig: {
          // props 类型为全可选，先用完整默认值补齐，再用传入配置覆盖
          allowMultiAuditor: false,
          maxAuditorCount: 1,
          requireAllAgree: true,
          auditTimeoutHours: 0,
          timeoutAction: 'suspend' as const,
          ...props.freeAuditConfig
        }
      };
    }
  }
);
</script>

<template>
  <NModal
    :show="visible"
    preset="card"
    title="业务审核配置"
    :style="{ width: '700px' }"
    :bordered="false"
    :segmented="{ content: true, footer: true }"
    @update:show="val => emit('update:visible', val)"
  >
    <template #header-extra>
      <NTag :type="formData.enableBusinessAudit ? 'success' : 'default'">
        {{ formData.enableBusinessAudit ? '已启用' : '未启用' }}
      </NTag>
    </template>

    <NGrid :cols="1" :y-gap="16">
      <!-- 是否启用业务审核 -->
      <NGi>
        <NCard size="small">
          <NForm label-placement="left" label-width="120">
            <NFormItem label="启用业务审核">
              <NSwitch v-model:value="formData.enableBusinessAudit" />
              <NText depth="3" style="margin-left: 12px">
                {{ formData.enableBusinessAudit ? '开启后，提交业务需要经过审核流程' : '关闭后，提交业务直接生效' }}
              </NText>
            </NFormItem>
          </NForm>
        </NCard>
      </NGi>

      <!-- 审核类型选择 -->
      <NGi v-if="formData.enableBusinessAudit">
        <NCard title="审核方式" size="small">
          <NRadioGroup v-model:value="formData.auditType" name="auditType">
            <NRadioButton value="free">
              <NSpace align="center" :size="6">
                <NIcon aria-hidden="true"><i class="i-ant-design-edit-outlined" /></NIcon>
                <span>自由审核</span>
              </NSpace>
            </NRadioButton>
            <NRadioButton value="workflow">
              <NSpace align="center" :size="6">
                <NIcon aria-hidden="true"><i class="i-ant-design-branches-outlined" /></NIcon>
                <span>流程审核</span>
              </NSpace>
            </NRadioButton>
          </NRadioGroup>
        </NCard>
      </NGi>

      <!-- 工作流选择 -->
      <NGi v-if="showWorkflowConfig">
        <NCard title="工作流程配置" size="small">
          <NForm label-placement="left" label-width="100">
            <NFormItem label="选择工作流">
              <NSelect
                v-model:value="formData.workflowId"
                :options="workflowList"
                placeholder="请选择工作流程"
                style="width: 100%"
                @update:value="handleWorkflowChange"
              />
            </NFormItem>

            <NFormItem v-if="formData.workflowName" label="当前选择">
              <NTag type="success">{{ formData.workflowName }}</NTag>
            </NFormItem>

            <NFormItem>
              <NButton type="primary" dashed @click="handleSelectWorkflow">
                <template #icon>
                  <NIcon aria-hidden="true"><i class="i-ant-design-search-outlined" /></NIcon>
                </template>
                打开工作流选择器
              </NButton>
            </NFormItem>
          </NForm>
        </NCard>
      </NGi>

      <!-- 自由审核配置 -->
      <NGi v-if="showFreeAuditConfig">
        <NCard title="自由审核配置" size="small">
          <NGrid :cols="2" :x-gap="16" :y-gap="12">
            <NGi>
              <NFormItem label="允许多人审核">
                <NSwitch v-model:value="formData.freeAuditConfig.allowMultiAuditor" />
              </NFormItem>
            </NGi>
            <NGi>
              <NFormItem label="最大审核人数">
                <NInputNumber
                  v-model:value="formData.freeAuditConfig.maxAuditorCount"
                  :min="1"
                  :max="10"
                  :disabled="!formData.freeAuditConfig.allowMultiAuditor"
                  style="width: 100%"
                />
              </NFormItem>
            </NGi>
            <NGi>
              <NFormItem label="需要全部同意">
                <NSwitch v-model:value="formData.freeAuditConfig.requireAllAgree" />
              </NFormItem>
            </NGi>
            <NGi>
              <NFormItem label="审核时限(小时)">
                <NInputNumber
                  v-model:value="formData.freeAuditConfig.auditTimeoutHours"
                  :min="0"
                  :max="720"
                  placeholder="0表示不限制"
                  style="width: 100%"
                />
              </NFormItem>
            </NGi>
            <NGi span="2">
              <NFormItem label="超时处理">
                <NSelect
                  v-model:value="formData.freeAuditConfig.timeoutAction"
                  :options="timeoutActionOptions"
                  placeholder="选择超时处理方式"
                  style="width: 100%"
                />
              </NFormItem>
            </NGi>
          </NGrid>
        </NCard>

        <NAlert type="info" style="margin-top: 12px">
          <template #header>自由审核说明</template>
          <div style="font-size: 12px">
            <NText depth="3">1. 自由审核允许用户自行选择审核人，无需预定义流程</NText>
            <br />
            <NText depth="3">2. 允许多人审核时，设置的审核人必须全部同意才能通过</NText>
            <br />
            <NText depth="3">3. 设置审核时限后，超时将按指定方式自动处理</NText>
          </div>
        </NAlert>
      </NGi>

      <!-- 不启用审核时的说明 -->
      <NGi v-if="!formData.enableBusinessAudit">
        <NAlert type="warning">
          <template #header>温馨提示</template>
          <div style="font-size: 12px">
            <NText depth="3">关闭业务审核后，提交的业务数据将直接生效，无需等待审核流程。</NText>
            <br />
            <NText depth="3">适用于内部管理类应用或测试环境。</NText>
          </div>
        </NAlert>
      </NGi>
    </NGrid>

    <template #footer>
      <NSpace justify="end">
        <NButton @click="handleClose">取消</NButton>
        <NButton type="primary" :loading="loading" @click="handleConfirm">保存配置</NButton>
      </NSpace>
    </template>
  </NModal>
</template>

<style scoped></style>
