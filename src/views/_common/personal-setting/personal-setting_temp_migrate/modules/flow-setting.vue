<script setup lang="ts">
import { computed, onMounted, reactive, ref } from 'vue';
import {
  NAlert,
  NButton,
  NCard,
  NCheckbox,
  NCheckboxGroup,
  NEmpty,
  NForm,
  NFormItem,
  NGi,
  NGrid,
  NInput,
  NInputNumber,
  NPopconfirm,
  NSelect,
  NSpace,
  NSpin,
  NSwitch,
  NTabPane,
  NTable,
  NTabs,
  NTag,
  NTooltip
} from 'naive-ui';
import {
  fetchGetProcessConfig,
  fetchGetSystemConfig,
  fetchSaveProcessConfig,
  fetchUpdateSystemConfig
} from '@/service/api/system/personal-setting';
import { $t } from '@/locales';

defineOptions({
  name: 'FlowSetting'
});

const loading = ref(false);
const saving = ref(false);
const activeTab = ref('preference');

// ========== 流程偏好设置 ==========
interface FlowPreference {
  defaultStartFlow: string;
  defaultStartFlowName: string;
  autoSaveInterval: number;
  showProcessDiagram: boolean;
  confirmBeforeSubmit: boolean;
  enableDraftSave: boolean;
  defaultViewMode: number;
  processSortField: string;
  processSortOrder: string;
}

/** 流程配置类型（用于API调用） */
type ProcessConfig = {
  defaultStartFlow?: string;
  defaultStartFlowName?: string;
  autoSaveInterval?: number;
  showProcessDiagram?: string;
  confirmBeforeSubmit?: string;
  enableDraftSave?: string;
  defaultViewMode?: number;
  processSortField?: string;
  processSortOrder?: string;
  quickComments?: string;
  [key: string]: unknown;
};

const flowPreference = reactive<FlowPreference>({
  defaultStartFlow: '',
  defaultStartFlowName: '',
  autoSaveInterval: 30,
  showProcessDiagram: true,
  confirmBeforeSubmit: true,
  enableDraftSave: true,
  defaultViewMode: 1,
  processSortField: 'createTime',
  processSortOrder: 'desc'
});

const viewModeOptions = [
  { label: '卡片视图', value: 1 },
  { label: '列表视图', value: 2 },
  { label: '缩略图视图', value: 3 }
];

const sortFieldOptions = [
  { label: '创建时间', value: 'createTime' },
  { label: '流程名称', value: 'processName' },
  { label: '更新时间', value: 'updateTime' },
  { label: '发起人', value: 'startUserName' }
];

const sortOrderOptions = [
  { label: '降序', value: 'desc' },
  { label: '升序', value: 'asc' }
];

// ========== 快捷意见管理 ==========
interface QuickComment {
  id: string | number | null;
  content: string;
  type: number;
  sortOrder: number;
}

const quickComments = reactive<QuickComment[]>([]);
const editingComment = ref<QuickComment | null>(null);
const isAddingComment = ref(false);
const newCommentContent = ref('');

function addComment() {
  isAddingComment.value = true;
  newCommentContent.value = '';
}

function confirmAddComment() {
  if (!newCommentContent.value.trim()) {
    window.$message?.warning('请输入快捷意见内容');
    return;
  }
  quickComments.push({
    id: null,
    content: newCommentContent.value.trim(),
    type: 1,
    sortOrder: quickComments.length + 1
  });
  isAddingComment.value = false;
  newCommentContent.value = '';
}

function cancelAddComment() {
  isAddingComment.value = false;
  newCommentContent.value = '';
}

function deleteComment(index: number) {
  quickComments.splice(index, 1);
}

function editComment(item: QuickComment) {
  editingComment.value = { ...item };
}

function confirmEditComment(index: number) {
  if (!editingComment.value?.content.trim()) {
    window.$message?.warning('快捷意见内容不能为空');
    return;
  }
  quickComments[index] = { ...editingComment.value };
  editingComment.value = null;
}

function cancelEditComment() {
  editingComment.value = null;
}

function moveComment(index: number, direction: 'up' | 'down') {
  const targetIndex = direction === 'up' ? index - 1 : index + 1;
  if (targetIndex < 0 || targetIndex >= quickComments.length) return;
  const temp = quickComments[index];
  quickComments[index] = quickComments[targetIndex];
  quickComments[targetIndex] = temp;
}

// ========== 流程通知设置 ==========
interface FlowNotifyConfig {
  enable站内信: boolean;
  enable邮件: boolean;
  enable短信: boolean;
  enableAPP推送: boolean;
  enable企业微信: boolean;
  enable钉钉: boolean;
  notifyOnStart: boolean;
  notifyOnApproval: boolean;
  notifyOnComplete: boolean;
  notifyOnReject: boolean;
  notifyOnCancel: boolean;
  notifyOnCC: boolean;
  emailNotifyAddress: string;
  smsNotifyPhones: string;
  notifyFilterKeywords: string;
  enableDndMode: boolean;
  dndStartTime: string;
  dndEndTime: string;
}

const flowNotifyConfig = reactive<FlowNotifyConfig>({
  enable站内信: true,
  enable邮件: false,
  enable短信: false,
  enableAPP推送: true,
  enable企业微信: false,
  enable钉钉: false,
  notifyOnStart: true,
  notifyOnApproval: true,
  notifyOnComplete: true,
  notifyOnReject: true,
  notifyOnCancel: false,
  notifyOnCC: true,
  emailNotifyAddress: '',
  smsNotifyPhones: '',
  notifyFilterKeywords: '',
  enableDndMode: false,
  dndStartTime: '22:00',
  dndEndTime: '08:00'
});

const notifyTypeOptions = [
  { label: '站内信', value: '站内信' },
  { label: '邮件', value: '邮件' },
  { label: '短信', value: '短信' },
  { label: 'APP推送', value: 'APP推送' },
  { label: '企业微信', value: '企业微信' },
  { label: '钉钉', value: '钉钉' }
];

const notifyEventOptions = [
  { label: '流程发起', value: 'notifyOnStart' },
  { label: '流程审批', value: 'notifyOnApproval' },
  { label: '流程完成', value: 'notifyOnComplete' },
  { label: '流程驳回', value: 'notifyOnReject' },
  { label: '流程撤销', value: 'notifyOnCancel' },
  { label: '抄送人', value: 'notifyOnCC' }
];

// ========== 加签/减签偏好 ==========
interface SignPreference {
  allowAddSign: boolean;
  allowRemoveSign: boolean;
  signNotifyType: number;
  signRequireReason: boolean;
  maxAddSignCount: number;
  autoCompleteAfterSign: boolean;
  keepOriginalApprovers: boolean;
}

const signPreference = reactive<SignPreference>({
  allowAddSign: true,
  allowRemoveSign: true,
  signNotifyType: 1,
  signRequireReason: true,
  maxAddSignCount: 5,
  autoCompleteAfterSign: false,
  keepOriginalApprovers: true
});

const signNotifyTypeOptions = [
  { label: '通知原审批人', value: 1 },
  { label: '通知新加签人', value: 2 },
  { label: '通知双方', value: 3 },
  { label: '不通知', value: 4 }
];

// ========== 数据加载与保存 ==========
async function loadData() {
  loading.value = true;
  try {
    // 加载流程配置
    const { data: configData, error: configError } = await fetchGetProcessConfig();
    if (!configError && configData) {
      // 流程偏好设置
      if (configData.defaultStartFlow) flowPreference.defaultStartFlow = configData.defaultStartFlow;
      if (configData.defaultStartFlowName) flowPreference.defaultStartFlowName = configData.defaultStartFlowName;
      if (configData.autoSaveInterval) flowPreference.autoSaveInterval = Number(configData.autoSaveInterval);
      if (configData.showProcessDiagram !== undefined)
        flowPreference.showProcessDiagram = configData.showProcessDiagram === '1';
      if (configData.confirmBeforeSubmit !== undefined)
        flowPreference.confirmBeforeSubmit = configData.confirmBeforeSubmit === '1';
      if (configData.enableDraftSave !== undefined) flowPreference.enableDraftSave = configData.enableDraftSave === '1';
      if (configData.defaultViewMode) flowPreference.defaultViewMode = Number(configData.defaultViewMode);
      if (configData.processSortField) flowPreference.processSortField = configData.processSortField;
      if (configData.processSortOrder) flowPreference.processSortOrder = configData.processSortOrder;

      // 快捷意见
      if (configData.quickComments) {
        try {
          const comments =
            typeof configData.quickComments === 'string'
              ? JSON.parse(configData.quickComments)
              : configData.quickComments;
          if (Array.isArray(comments)) {
            quickComments.splice(0, quickComments.length, ...comments);
          }
        } catch (e) {
          console.error('解析快捷意见失败', e);
        }
      }

      // 流程通知
      if (configData.enable站内信 !== undefined) flowNotifyConfig.enable站内信 = configData.enable站内信 === '1';
      if (configData.enable邮件 !== undefined) flowNotifyConfig.enable邮件 = configData.enable邮件 === '1';
      if (configData.enable短信 !== undefined) flowNotifyConfig.enable短信 = configData.enable短信 === '1';
      if (configData.enableAPP推送 !== undefined) flowNotifyConfig.enableAPP推送 = configData.enableAPP推送 === '1';
      if (configData.enable企业微信 !== undefined) flowNotifyConfig.enable企业微信 = configData.enable企业微信 === '1';
      if (configData.enable钉钉 !== undefined) flowNotifyConfig.enable钉钉 = configData.enable钉钉 === '1';
      if (configData.notifyOnStart !== undefined) flowNotifyConfig.notifyOnStart = configData.notifyOnStart === '1';
      if (configData.notifyOnApproval !== undefined)
        flowNotifyConfig.notifyOnApproval = configData.notifyOnApproval === '1';
      if (configData.notifyOnComplete !== undefined)
        flowNotifyConfig.notifyOnComplete = configData.notifyOnComplete === '1';
      if (configData.notifyOnReject !== undefined) flowNotifyConfig.notifyOnReject = configData.notifyOnReject === '1';
      if (configData.notifyOnCancel !== undefined) flowNotifyConfig.notifyOnCancel = configData.notifyOnCancel === '1';
      if (configData.notifyOnCC !== undefined) flowNotifyConfig.notifyOnCC = configData.notifyOnCC === '1';
      if (configData.emailNotifyAddress) flowNotifyConfig.emailNotifyAddress = configData.emailNotifyAddress;
      if (configData.smsNotifyPhones) flowNotifyConfig.smsNotifyPhones = configData.smsNotifyPhones;
      if (configData.notifyFilterKeywords) flowNotifyConfig.notifyFilterKeywords = configData.notifyFilterKeywords;
      if (configData.enableDndMode !== undefined) flowNotifyConfig.enableDndMode = configData.enableDndMode === '1';
      if (configData.dndStartTime) flowNotifyConfig.dndStartTime = configData.dndStartTime;
      if (configData.dndEndTime) flowNotifyConfig.dndEndTime = configData.dndEndTime;

      // 加签/减签偏好
      if (configData.allowAddSign !== undefined) signPreference.allowAddSign = configData.allowAddSign === '1';
      if (configData.allowRemoveSign !== undefined) signPreference.allowRemoveSign = configData.allowRemoveSign === '1';
      if (configData.signNotifyType) signPreference.signNotifyType = Number(configData.signNotifyType);
      if (configData.signRequireReason !== undefined)
        signPreference.signRequireReason = configData.signRequireReason === '1';
      if (configData.maxAddSignCount) signPreference.maxAddSignCount = Number(configData.maxAddSignCount);
      if (configData.autoCompleteAfterSign !== undefined)
        signPreference.autoCompleteAfterSign = configData.autoCompleteAfterSign === '1';
      if (configData.keepOriginalApprovers !== undefined)
        signPreference.keepOriginalApprovers = configData.keepOriginalApprovers === '1';
    }
  } finally {
    loading.value = false;
  }
}

async function handleSavePreference() {
  saving.value = true;
  try {
    const data: Record<string, unknown> = {
      defaultStartFlow: flowPreference.defaultStartFlow,
      defaultStartFlowName: flowPreference.defaultStartFlowName,
      autoSaveInterval: flowPreference.autoSaveInterval,
      showProcessDiagram: flowPreference.showProcessDiagram ? '1' : '0',
      confirmBeforeSubmit: flowPreference.confirmBeforeSubmit ? '1' : '0',
      enableDraftSave: flowPreference.enableDraftSave ? '1' : '0',
      defaultViewMode: flowPreference.defaultViewMode,
      processSortField: flowPreference.processSortField,
      processSortOrder: flowPreference.processSortOrder
    };
    const { error } = await fetchSaveProcessConfig(data as ProcessConfig);
    if (!error) {
      window.$message?.success($t('common.saveSuccess'));
    }
  } finally {
    saving.value = false;
  }
}

async function handleSaveQuickComments() {
  saving.value = true;
  try {
    const data = {
      quickComments: JSON.stringify(quickComments)
    };
    const { error } = await fetchSaveProcessConfig(data as ProcessConfig);
    if (!error) {
      window.$message?.success($t('common.saveSuccess'));
    }
  } finally {
    saving.value = false;
  }
}

async function handleSaveNotifyConfig() {
  saving.value = true;
  try {
    const data: Record<string, unknown> = {
      enable站内信: flowNotifyConfig.enable站内信 ? '1' : '0',
      enable邮件: flowNotifyConfig.enable邮件 ? '1' : '0',
      enable短信: flowNotifyConfig.enable短信 ? '1' : '0',
      enableAPP推送: flowNotifyConfig.enableAPP推送 ? '1' : '0',
      enable企业微信: flowNotifyConfig.enable企业微信 ? '1' : '0',
      enable钉钉: flowNotifyConfig.enable钉钉 ? '1' : '0',
      notifyOnStart: flowNotifyConfig.notifyOnStart ? '1' : '0',
      notifyOnApproval: flowNotifyConfig.notifyOnApproval ? '1' : '0',
      notifyOnComplete: flowNotifyConfig.notifyOnComplete ? '1' : '0',
      notifyOnReject: flowNotifyConfig.notifyOnReject ? '1' : '0',
      notifyOnCancel: flowNotifyConfig.notifyOnCancel ? '1' : '0',
      notifyOnCC: flowNotifyConfig.notifyOnCC ? '1' : '0',
      emailNotifyAddress: flowNotifyConfig.emailNotifyAddress,
      smsNotifyPhones: flowNotifyConfig.smsNotifyPhones,
      notifyFilterKeywords: flowNotifyConfig.notifyFilterKeywords,
      enableDndMode: flowNotifyConfig.enableDndMode ? '1' : '0',
      dndStartTime: flowNotifyConfig.dndStartTime,
      dndEndTime: flowNotifyConfig.dndEndTime
    };
    const { error } = await fetchSaveProcessConfig(data as ProcessConfig);
    if (!error) {
      window.$message?.success($t('common.saveSuccess'));
    }
  } finally {
    saving.value = false;
  }
}

async function handleSaveSignPreference() {
  saving.value = true;
  try {
    const data: Record<string, unknown> = {
      allowAddSign: signPreference.allowAddSign ? '1' : '0',
      allowRemoveSign: signPreference.allowRemoveSign ? '1' : '0',
      signNotifyType: signPreference.signNotifyType,
      signRequireReason: signPreference.signRequireReason ? '1' : '0',
      maxAddSignCount: signPreference.maxAddSignCount,
      autoCompleteAfterSign: signPreference.autoCompleteAfterSign ? '1' : '0',
      keepOriginalApprovers: signPreference.keepOriginalApprovers ? '1' : '0'
    };
    const { error } = await fetchSaveProcessConfig(data as ProcessConfig);
    if (!error) {
      window.$message?.success($t('common.saveSuccess'));
    }
  } finally {
    saving.value = false;
  }
}

onMounted(() => {
  loadData();
});
</script>

<template>
  <NSpin :show="loading">
    <NCard :bordered="false" size="small" class="mb-16px">
      <template #header>
        <span class="text-16px font-500">{{ $t('page.personalSetting.flowSetting.title') || '流程设置' }}</span>
      </template>
      <NTabs v-model:value="activeTab" type="line" animated>
        <!-- 流程偏好设置 -->
        <NTabPane name="preference" :tab="$t('page.personalSetting.flowSetting.preference') || '流程偏好'">
          <NCard :bordered="false" size="small" class="mt-16px">
            <template #header>
              <span class="text-14px font-500">
                {{ $t('page.personalSetting.flowSetting.preferenceConfig') || '偏好配置' }}
              </span>
            </template>
            <NGrid :cols="2" :x-gap="24" :y-gap="16">
              <NGi>
                <NFormItem :label="$t('page.personalSetting.flowSetting.defaultStartFlow') || '默认发起流程'">
                  <NInput
                    v-model:value="flowPreference.defaultStartFlowName"
                    :placeholder="$t('page.personalSetting.flowSetting.selectDefaultFlow') || '选择默认发起流程'"
                    readonly
                    class="w-200px"
                  />
                  <NButton size="small" type="primary" class="ml-8px">
                    {{ $t('common.select') || '选择' }}
                  </NButton>
                </NFormItem>
              </NGi>
              <NGi>
                <NFormItem :label="$t('page.personalSetting.flowSetting.autoSaveInterval') || '自动保存间隔'">
                  <NInputNumber v-model:value="flowPreference.autoSaveInterval" :min="10" :max="300" class="w-100px" />
                  <span class="ml-8px">{{ $t('page.personalSetting.flowSetting.seconds') || '秒' }}</span>
                </NFormItem>
              </NGi>
              <NGi>
                <NFormItem :label="$t('page.personalSetting.flowSetting.defaultViewMode') || '默认视图模式'">
                  <NSelect v-model:value="flowPreference.defaultViewMode" :options="viewModeOptions" class="w-150px" />
                </NFormItem>
              </NGi>
              <NGi>
                <NFormItem :label="$t('page.personalSetting.flowSetting.processSort') || '流程排序'">
                  <NSelect
                    v-model:value="flowPreference.processSortField"
                    :options="sortFieldOptions"
                    class="w-120px"
                  />
                  <NSelect
                    v-model:value="flowPreference.processSortOrder"
                    :options="sortOrderOptions"
                    class="ml-8px w-100px"
                  />
                </NFormItem>
              </NGi>
              <NGi>
                <NFormItem :label="$t('page.personalSetting.flowSetting.showProcessDiagram') || '显示流程图'">
                  <NSwitch v-model:value="flowPreference.showProcessDiagram" />
                </NFormItem>
              </NGi>
              <NGi>
                <NFormItem :label="$t('page.personalSetting.flowSetting.confirmBeforeSubmit') || '提交前确认'">
                  <NSwitch v-model:value="flowPreference.confirmBeforeSubmit" />
                </NFormItem>
              </NGi>
              <NGi>
                <NFormItem :label="$t('page.personalSetting.flowSetting.enableDraftSave') || '启用草稿保存'">
                  <NSwitch v-model:value="flowPreference.enableDraftSave" />
                </NFormItem>
              </NGi>
            </NGrid>
            <div class="mt-16px">
              <NButton type="primary" :loading="saving" @click="handleSavePreference">
                {{ $t('common.save') }}
              </NButton>
            </div>
          </NCard>
        </NTabPane>

        <!-- 快捷意见管理 -->
        <NTabPane name="quickComment" :tab="$t('page.personalSetting.flowSetting.quickComment') || '快捷意见'">
          <NCard :bordered="false" size="small" class="mt-16px">
            <template #header>
              <div class="flex items-center justify-between">
                <span class="text-14px font-500">
                  {{ $t('page.personalSetting.flowSetting.quickCommentManage') || '快捷意见管理' }}
                </span>
                <NButton size="small" type="primary" @click="addComment">
                  <template #icon>
                    <span class="i-ant-design-plus-outlined" />
                  </template>
                  {{ $t('common.add') || '添加' }}
                </NButton>
              </div>
            </template>
            <NAlert type="info" class="mb-16px">
              {{
                $t('page.personalSetting.flowSetting.quickCommentTip') ||
                '快捷意见可在流程审批时快速选择使用，支持增删改和排序。'
              }}
            </NAlert>

            <!-- 添加新意见 -->
            <div v-if="isAddingComment" class="border-radius-8px mb-16px border bg-gray-50 p-16px">
              <NInput
                v-model:value="newCommentContent"
                type="textarea"
                :placeholder="$t('page.personalSetting.flowSetting.quickCommentPlaceholder') || '请输入快捷意见内容'"
                :rows="2"
                class="mb-12px"
              />
              <NSpace>
                <NButton size="small" type="primary" @click="confirmAddComment">
                  {{ $t('common.confirm') || '确定' }}
                </NButton>
                <NButton size="small" @click="cancelAddComment">
                  {{ $t('common.cancel') || '取消' }}
                </NButton>
              </NSpace>
            </div>

            <!-- 意见列表 -->
            <div v-if="quickComments.length > 0">
              <NTable :bordered="false" :single-line="false" size="small">
                <thead>
                  <tr>
                    <th width="60">{{ $t('page.personalSetting.flowSetting.sortOrder') || '排序' }}</th>
                    <th>{{ $t('page.personalSetting.flowSetting.content') || '内容' }}</th>
                    <th width="180">{{ $t('page.personalSetting.flowSetting.actions') || '操作' }}</th>
                  </tr>
                </thead>
                <tbody>
                  <tr v-for="(item, index) in quickComments" :key="index">
                    <td class="text-center">
                      <NSpace vertical align="center" size="small">
                        <NTooltip v-if="index > 0">
                          <template #trigger>
                            <NButton size="tiny" quaternary @click="moveComment(index, 'up')">
                              <span class="i-ant-design-up-outlined" />
                            </NButton>
                          </template>
                          {{ $t('page.personalSetting.flowSetting.moveUp') || '上移' }}
                        </NTooltip>
                        <NTooltip v-if="index < quickComments.length - 1">
                          <template #trigger>
                            <NButton size="tiny" quaternary @click="moveComment(index, 'down')">
                              <span class="i-ant-design-down-outlined" />
                            </NButton>
                          </template>
                          {{ $t('page.personalSetting.flowSetting.moveDown') || '下移' }}
                        </NTooltip>
                      </NSpace>
                    </td>
                    <td>
                      <NInput
                        v-if="editingComment && editingComment.id === item.id"
                        v-model:value="editingComment.content"
                        type="textarea"
                        :rows="2"
                      />
                      <span v-else>{{ item.content }}</span>
                    </td>
                    <td>
                      <NSpace>
                        <template v-if="editingComment && editingComment.id === item.id">
                          <NButton size="tiny" type="primary" @click="confirmEditComment(index)">
                            {{ $t('common.confirm') || '确定' }}
                          </NButton>
                          <NButton size="tiny" @click="cancelEditComment">
                            {{ $t('common.cancel') || '取消' }}
                          </NButton>
                        </template>
                        <template v-else>
                          <NButton size="tiny" @click="editComment(item)">
                            {{ $t('common.edit') || '编辑' }}
                          </NButton>
                          <NPopconfirm @positive-click="deleteComment(index)">
                            <template #trigger>
                              <NButton size="tiny" type="error">
                                {{ $t('common.delete') || '删除' }}
                              </NButton>
                            </template>
                            {{ $t('page.personalSetting.flowSetting.confirmDeleteComment') || '确定删除此快捷意见？' }}
                          </NPopconfirm>
                        </template>
                      </NSpace>
                    </td>
                  </tr>
                </tbody>
              </NTable>
            </div>
            <NEmpty v-else :description="$t('page.personalSetting.flowSetting.noQuickComment') || '暂无快捷意见'" />

            <div v-if="quickComments.length > 0" class="mt-16px">
              <NButton type="primary" :loading="saving" @click="handleSaveQuickComments">
                {{ $t('common.save') }}
              </NButton>
            </div>
          </NCard>
        </NTabPane>

        <!-- 流程通知设置 -->
        <NTabPane name="notification" :tab="$t('page.personalSetting.flowSetting.notification') || '流程通知'">
          <NCard :bordered="false" size="small" class="mt-16px">
            <template #header>
              <span class="text-14px font-500">
                {{ $t('page.personalSetting.flowSetting.notifyType') || '通知方式' }}
              </span>
            </template>
            <NGrid :cols="3" :x-gap="24" :y-gap="16">
              <NGi>
                <NFormItem :label="$t('page.personalSetting.flowSetting.enableLetter') || '站内信'">
                  <NSwitch v-model:value="flowNotifyConfig.enable站内信" />
                </NFormItem>
              </NGi>
              <NGi>
                <NFormItem :label="$t('page.personalSetting.flowSetting.enableEmail') || '邮件'">
                  <NSwitch v-model:value="flowNotifyConfig.enable邮件" />
                </NFormItem>
              </NGi>
              <NGi>
                <NFormItem :label="$t('page.personalSetting.flowSetting.enableSms') || '短信'">
                  <NSwitch v-model:value="flowNotifyConfig.enable短信" />
                </NFormItem>
              </NGi>
              <NGi>
                <NFormItem :label="$t('page.personalSetting.flowSetting.enableAppPush') || 'APP推送'">
                  <NSwitch v-model:value="flowNotifyConfig.enableAPP推送" />
                </NFormItem>
              </NGi>
              <NGi>
                <NFormItem :label="$t('page.personalSetting.flowSetting.enableWxWork') || '企业微信'">
                  <NSwitch v-model:value="flowNotifyConfig.enable企业微信" />
                </NFormItem>
              </NGi>
              <NGi>
                <NFormItem :label="$t('page.personalSetting.flowSetting.enableDingtalk') || '钉钉'">
                  <NSwitch v-model:value="flowNotifyConfig.enable钉钉" />
                </NFormItem>
              </NGi>
            </NGrid>
          </NCard>

          <NCard :bordered="false" size="small" class="mt-16px">
            <template #header>
              <span class="text-14px font-500">
                {{ $t('page.personalSetting.flowSetting.notifyEvent') || '通知事件' }}
              </span>
            </template>
            <NGrid :cols="3" :x-gap="24" :y-gap="16">
              <NGi>
                <NFormItem :label="$t('page.personalSetting.flowSetting.notifyStart') || '流程发起'">
                  <NSwitch v-model:value="flowNotifyConfig.notifyOnStart" />
                </NFormItem>
              </NGi>
              <NGi>
                <NFormItem :label="$t('page.personalSetting.flowSetting.notifyApproval') || '流程审批'">
                  <NSwitch v-model:value="flowNotifyConfig.notifyOnApproval" />
                </NFormItem>
              </NGi>
              <NGi>
                <NFormItem :label="$t('page.personalSetting.flowSetting.notifyComplete') || '流程完成'">
                  <NSwitch v-model:value="flowNotifyConfig.notifyOnComplete" />
                </NFormItem>
              </NGi>
              <NGi>
                <NFormItem :label="$t('page.personalSetting.flowSetting.notifyReject') || '流程驳回'">
                  <NSwitch v-model:value="flowNotifyConfig.notifyOnReject" />
                </NFormItem>
              </NGi>
              <NGi>
                <NFormItem :label="$t('page.personalSetting.flowSetting.notifyCancel') || '流程撤销'">
                  <NSwitch v-model:value="flowNotifyConfig.notifyOnCancel" />
                </NFormItem>
              </NGi>
              <NGi>
                <NFormItem :label="$t('page.personalSetting.flowSetting.notifyCC') || '抄送人'">
                  <NSwitch v-model:value="flowNotifyConfig.notifyOnCC" />
                </NFormItem>
              </NGi>
            </NGrid>
          </NCard>

          <NCard :bordered="false" size="small" class="mt-16px">
            <template #header>
              <span class="text-14px font-500">
                {{ $t('page.personalSetting.flowSetting.notifyAdvanced') || '高级设置' }}
              </span>
            </template>
            <NGrid :cols="2" :x-gap="24" :y-gap="16">
              <NGi>
                <NFormItem :label="$t('page.personalSetting.flowSetting.emailAddress') || '邮件通知地址'">
                  <NInput
                    v-model:value="flowNotifyConfig.emailNotifyAddress"
                    :placeholder="$t('page.personalSetting.flowSetting.emailPlaceholder') || '请输入邮箱地址'"
                    class="w-300px"
                  />
                </NFormItem>
              </NGi>
              <NGi>
                <NFormItem :label="$t('page.personalSetting.flowSetting.smsPhones') || '短信通知手机'">
                  <NInput
                    v-model:value="flowNotifyConfig.smsNotifyPhones"
                    :placeholder="$t('page.personalSetting.flowSetting.smsPlaceholder') || '请输入手机号码'"
                    class="w-300px"
                  />
                </NFormItem>
              </NGi>
              <NGi :span="2">
                <NFormItem :label="$t('page.personalSetting.flowSetting.filterKeywords') || '过滤关键词'">
                  <NInput
                    v-model:value="flowNotifyConfig.notifyFilterKeywords"
                    :placeholder="
                      $t('page.personalSetting.flowSetting.filterKeywordsPlaceholder') || '多个关键词用逗号分隔'
                    "
                    class="w-400px"
                  />
                </NFormItem>
              </NGi>
              <NGi>
                <NFormItem :label="$t('page.personalSetting.flowSetting.enableDnd') || '免打扰模式'">
                  <NSwitch v-model:value="flowNotifyConfig.enableDndMode" />
                </NFormItem>
              </NGi>
              <NGi v-if="flowNotifyConfig.enableDndMode">
                <NFormItem :label="$t('page.personalSetting.flowSetting.dndTime') || '免打扰时间段'">
                  <NInput v-model:value="flowNotifyConfig.dndStartTime" class="w-80px" />
                  <span class="mx-8px">-</span>
                  <NInput v-model:value="flowNotifyConfig.dndEndTime" class="w-80px" />
                </NFormItem>
              </NGi>
            </NGrid>
            <div class="mt-16px">
              <NButton type="primary" :loading="saving" @click="handleSaveNotifyConfig">
                {{ $t('common.save') }}
              </NButton>
            </div>
          </NCard>
        </NTabPane>

        <!-- 加签/减签偏好 -->
        <NTabPane name="signPreference" :tab="$t('page.personalSetting.flowSetting.signPreference') || '加签/减签'">
          <NCard :bordered="false" size="small" class="mt-16px">
            <template #header>
              <span class="text-14px font-500">
                {{ $t('page.personalSetting.flowSetting.signConfig') || '加签/减签配置' }}
              </span>
            </template>
            <NAlert type="info" class="mb-16px">
              {{
                $t('page.personalSetting.flowSetting.signTip') ||
                '配置流程加签和减签的偏好设置，包括权限、通知方式和限制条件。'
              }}
            </NAlert>
            <NGrid :cols="2" :x-gap="24" :y-gap="16">
              <NGi>
                <NFormItem :label="$t('page.personalSetting.flowSetting.allowAddSign') || '允许加签'">
                  <NSwitch v-model:value="signPreference.allowAddSign" />
                </NFormItem>
              </NGi>
              <NGi>
                <NFormItem :label="$t('page.personalSetting.flowSetting.allowRemoveSign') || '允许减签'">
                  <NSwitch v-model:value="signPreference.allowRemoveSign" />
                </NFormItem>
              </NGi>
              <NGi>
                <NFormItem :label="$t('page.personalSetting.flowSetting.signNotifyType') || '加签通知方式'">
                  <NSelect
                    v-model:value="signPreference.signNotifyType"
                    :options="signNotifyTypeOptions"
                    class="w-150px"
                  />
                </NFormItem>
              </NGi>
              <NGi>
                <NFormItem :label="$t('page.personalSetting.flowSetting.maxAddSignCount') || '最大加签次数'">
                  <NInputNumber v-model:value="signPreference.maxAddSignCount" :min="1" :max="20" class="w-100px" />
                </NFormItem>
              </NGi>
              <NGi>
                <NFormItem :label="$t('page.personalSetting.flowSetting.signRequireReason') || '加签需填写原因'">
                  <NSwitch v-model:value="signPreference.signRequireReason" />
                </NFormItem>
              </NGi>
              <NGi>
                <NFormItem :label="$t('page.personalSetting.flowSetting.autoCompleteAfterSign') || '加签后自动完成'">
                  <NSwitch v-model:value="signPreference.autoCompleteAfterSign" />
                </NFormItem>
              </NGi>
              <NGi>
                <NFormItem :label="$t('page.personalSetting.flowSetting.keepOriginalApprovers') || '保留原审批人'">
                  <NSwitch v-model:value="signPreference.keepOriginalApprovers" />
                </NFormItem>
              </NGi>
            </NGrid>
            <div class="mt-16px">
              <NButton type="primary" :loading="saving" @click="handleSaveSignPreference">
                {{ $t('common.save') }}
              </NButton>
            </div>
          </NCard>
        </NTabPane>
      </NTabs>
    </NCard>
  </NSpin>
</template>

<style scoped>
.border-radius-8px {
  border-radius: 8px;
}
.bg-gray-50 {
  background-color: var(--hover-bg-color);
}
</style>
