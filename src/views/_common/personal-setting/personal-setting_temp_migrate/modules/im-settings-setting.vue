<script setup lang="ts">
import { onMounted, reactive, ref } from 'vue';
import {
  NAlert,
  NButton,
  NCard,
  NDataTable,
  NForm,
  NFormItem,
  NGi,
  NGrid,
  NInput,
  NInputNumber,
  NModal,
  NPopconfirm,
  NSelect,
  NSpace,
  NSpin,
  NSwitch,
  NTabPane,
  NTabs,
  NTag
} from 'naive-ui';
import type { DataTableColumns } from 'naive-ui';
import { request } from '@/service/request';
import { $t } from '@/locales';

defineOptions({
  name: 'ImSettingsSetting'
});

const loading = ref(false);
const saving = ref(false);

// ======== 基础配置 ========
const basicConfigData = reactive({
  imMsgSetting: [] as any[],
  msgSaveTime: [] as any[],
  recallSet: [] as any[]
});

// ======== 小智助手配置 ========
interface HelperItem {
  id?: string | number;
  imAssistantSettingId?: string | number;
  name: string;
  isNoLogin?: string;
  isHistory?: string;
  originMarking?: string;
  help?: string;
  backgroundImageType: number;
  backgroundColour?: string;
  backgroundImage?: string;
  receptionList?: any[];
}
const helperList = ref<HelperItem[]>([]);
const helperModalVisible = ref(false);
const helperFormData = reactive<HelperItem>({
  name: '',
  isNoLogin: '0',
  isHistory: '0',
  originMarking: '',
  help: '',
  backgroundImageType: 0,
  backgroundColour: '#ffffff',
  receptionList: [{ type: '1', deptName: '', flowName: '', userName: '', user: {}, dept: {}, flowList: [] }]
});
const helperColumns: DataTableColumns<HelperItem> = [
  { title: 'ID', key: 'imAssistantSettingId', align: 'center', width: 80 },
  { title: $t('page.personalSetting.im.helperName'), key: 'name', align: 'center' },
  {
    title: $t('page.personalSetting.im.noLogin'),
    key: 'isNoLogin',
    align: 'center',
    render: row => (row.isNoLogin === '1' ? '是' : '否')
  },
  {
    title: $t('page.personalSetting.im.historyInput'),
    key: 'isHistory',
    align: 'center',
    render: row => (row.isHistory === '1' ? '是' : '否')
  },
  {
    title: $t('common.operate'),
    key: 'actions',
    align: 'center',
    width: 120,
    render: row =>
      h(NSpace, { size: 'small' }, () => [
        h(
          NPopconfirm,
          {
            onPositiveClick: () => deleteHelper(row)
          },
          {
            trigger: () => h(NButton, { size: 'small', type: 'error' }, { default: () => $t('common.delete') }),
            default: () => $t('common.confirmDelete')
          }
        )
      ])
  }
];

// ======== 开场白 ========
interface PrologueItem {
  id?: string | number;
  judgeType: number;
  selectedId: any[];
  helperNames?: string;
  userPositions?: any[];
  conditionType?: number;
  conditionDayMax?: string;
  conditionTalkMax?: string;
  sendMax?: string;
  content?: string;
}
const prologueList = ref<PrologueItem[]>([]);
const prologueColumns: DataTableColumns<PrologueItem> = [
  { title: $t('page.personalSetting.im.judgeType'), key: 'judgeTypeName', align: 'center' },
  { title: $t('page.personalSetting.im.effectiveHelper'), key: 'helperNames', align: 'center', ellipsis: true },
  { title: $t('page.personalSetting.im.condition'), key: 'conditionText', align: 'center' },
  {
    title: $t('common.operate'),
    key: 'actions',
    align: 'center',
    width: 120,
    render: row =>
      h(NSpace, { size: 'small' }, () => [
        h(
          NPopconfirm,
          {
            onPositiveClick: () => deletePrologue(row)
          },
          {
            trigger: () => h(NButton, { size: 'small', type: 'error' }, { default: () => $t('common.delete') }),
            default: () => $t('common.confirmDelete')
          }
        )
      ])
  }
];

// ======== 聊天回复 ========
interface ChatReplyItem {
  id?: string | number;
  helperNames?: string;
  pattern: number;
  patternType?: string;
  priorityLevel?: number;
  statisticsSwitch?: string;
}
const chatReplyList = ref<ChatReplyItem[]>([]);
const chatReplyColumns: DataTableColumns<ChatReplyItem> = [
  { title: $t('page.personalSetting.im.effectiveHelper'), key: 'helperNames', align: 'center' },
  {
    title: $t('page.personalSetting.im.matchType'),
    key: 'patternName',
    align: 'center',
    render: row => (row.pattern === 0 ? '完全匹配' : '部分匹配')
  },
  { title: $t('page.personalSetting.im.keywords'), key: 'patternType', align: 'center' },
  { title: $t('page.personalSetting.im.priority'), key: 'priorityLevel', align: 'center' },
  {
    title: $t('common.operate'),
    key: 'actions',
    align: 'center',
    width: 120,
    render: row =>
      h(NSpace, { size: 'small' }, () => [
        h(
          NPopconfirm,
          {
            onPositiveClick: () => deleteChatReply(row)
          },
          {
            trigger: () => h(NButton, { size: 'small', type: 'error' }, { default: () => $t('common.delete') }),
            default: () => $t('common.confirmDelete')
          }
        )
      ])
  }
];

// ======== 输入提示 ========
interface PromptItem {
  id?: string | number;
  pattern: number;
  patternType?: string;
  priorityLevel?: number;
  helperNames?: string;
  selectedName?: string;
}
const promptList = ref<PromptItem[]>([]);
const promptColumns: DataTableColumns<PromptItem> = [
  {
    title: $t('page.personalSetting.im.matchType'),
    key: 'patternName',
    align: 'center',
    render: row => (row.pattern === 0 ? '完全匹配' : '部分匹配')
  },
  { title: $t('page.personalSetting.im.keywords'), key: 'patternType', align: 'center' },
  { title: $t('page.personalSetting.im.priority'), key: 'priorityLevel', align: 'center' },
  { title: $t('page.personalSetting.im.effectiveHelper'), key: 'selectedName', align: 'center' },
  {
    title: $t('common.operate'),
    key: 'actions',
    align: 'center',
    width: 120,
    render: row =>
      h(NSpace, { size: 'small' }, () => [
        h(
          NPopconfirm,
          {
            onPositiveClick: () => deletePrompt(row)
          },
          {
            trigger: () => h(NButton, { size: 'small', type: 'error' }, { default: () => $t('common.delete') }),
            default: () => $t('common.confirmDelete')
          }
        )
      ])
  }
];

const judgeTypeOptions = [
  { label: '所选人', value: 0 },
  { label: '用户/角色/部门', value: 1 },
  { label: '岗位', value: 2 }
];

const conditionTypeOptions = [
  { label: '新建账号不超过N个', value: 0 },
  { label: '第N次对话', value: 1 },
  { label: '每次', value: 2 }
];

async function loadAllData() {
  loading.value = true;
  try {
    const [basicRes, helperRes, prologueRes, replyRes, promptRes] = await Promise.all([
      request<any>({ url: '/system/im/config/get', method: 'get' }),
      request<any>({ url: '/system/im/assistant/list', method: 'get' }),
      request<any>({ url: '/system/im/prologue/list', method: 'get' }),
      request<any>({ url: '/system/im/reply/list', method: 'get' }),
      request<any>({ url: '/system/im/prompt/list', method: 'get' })
    ]);
    if (basicRes.data) {
      if (basicRes.data.imMsgSetting) basicConfigData.imMsgSetting = basicRes.data.imMsgSetting;
      if (basicRes.data.msgSaveTime) basicConfigData.msgSaveTime = basicRes.data.msgSaveTime;
      if (basicRes.data.recallSet) basicConfigData.recallSet = basicRes.data.recallSet;
    }
    if (helperRes.data) helperList.value = helperRes.data;
    if (prologueRes.data)
      prologueList.value = prologueRes.data.map((p: any) => ({
        ...p,
        judgeTypeName: judgeTypeOptions.find(j => j.value === p.judgeType)?.label || '',
        conditionText:
          p.conditionType !== undefined ? conditionTypeOptions.find(c => c.value === p.conditionType)?.label || '' : ''
      }));
    if (replyRes.data) chatReplyList.value = replyRes.data;
    if (promptRes.data) promptList.value = promptRes.data;
  } catch {
  } finally {
    loading.value = false;
  }
}

async function deleteHelper(row: HelperItem) {
  if (!row.imAssistantSettingId) return;
  await request({ url: `/system/im/assistant/delete/${row.imAssistantSettingId}`, method: 'delete' });
  helperList.value = helperList.value.filter(item => item.imAssistantSettingId !== row.imAssistantSettingId);
  window.$message?.success($t('common.deleteSuccess'));
}

async function deletePrologue(row: PrologueItem) {
  if (!row.id) return;
  await request({ url: `/system/im/prologue/delete/${row.id}`, method: 'delete' });
  prologueList.value = prologueList.value.filter(item => item.id !== row.id);
  window.$message?.success($t('common.deleteSuccess'));
}

async function deleteChatReply(row: ChatReplyItem) {
  if (!row.id) return;
  await request({ url: `/system/im/reply/delete/${row.id}`, method: 'delete' });
  chatReplyList.value = chatReplyList.value.filter(item => item.id !== row.id);
  window.$message?.success($t('common.deleteSuccess'));
}

async function deletePrompt(row: PromptItem) {
  if (!row.id) return;
  await request({ url: `/system/im/prompt/delete/${row.id}`, method: 'delete' });
  promptList.value = promptList.value.filter(item => item.id !== row.id);
  window.$message?.success($t('common.deleteSuccess'));
}

onMounted(() => {
  loadAllData();
});
</script>

<template>
  <NSpin :show="loading">
    <NTabs type="line" animated>
      <!-- 基础配置 -->
      <NTabPane :tab="$t('page.personalSetting.im.basicConfig')" name="basic">
        <NCard :bordered="false" size="small">
          <NAlert type="info" class="mb-16px">
            {{ $t('page.personalSetting.im.basicConfigTip') }}
          </NAlert>
          <NForm :label-width="140" :y-gap="16">
            <NFormItem :label="$t('page.personalSetting.im.windowRightDisplay')">
              <div class="flex flex-col gap-8px">
                <div
                  v-for="(item, index) in basicConfigData.imMsgSetting"
                  :key="index"
                  class="flex items-center gap-8px"
                >
                  <NSelect
                    v-model:value="item.xianshi"
                    :options="[
                      { label: '个人信息', value: 'userInfo' },
                      { label: '应用信息', value: 'app' }
                    ]"
                    class="w-150px"
                  />
                  <NButton size="small" type="primary">{{ $t('common.save') }}</NButton>
                </div>
              </div>
            </NFormItem>
          </NForm>
        </NCard>
      </NTabPane>

      <!-- 小智助手配置 -->
      <NTabPane :tab="$t('page.personalSetting.im.helperConfig')" name="helper">
        <NCard :bordered="false" size="small">
          <template #header>
            <NSpace align="center">
              <span class="text-16px font-500">{{ $t('page.personalSetting.im.helperConfig') }}</span>
              <NButton size="small" type="primary" @click="helperList.push({ name: '', backgroundImageType: 0 })">
                <span class="i-ant-design-plus-outlined" />
                {{ $t('common.add') }}
              </NButton>
            </NSpace>
          </template>
          <NDataTable :columns="helperColumns" :data="helperList" :bordered="false" size="small" />
        </NCard>
      </NTabPane>

      <!-- 开场白 -->
      <NTabPane :tab="$t('page.personalSetting.im.prologue')" name="prologue">
        <NCard :bordered="false" size="small">
          <template #header>
            <NSpace align="center">
              <span class="text-16px font-500">{{ $t('page.personalSetting.im.prologue') }}</span>
              <NButton
                size="small"
                type="primary"
                @click="prologueList.push({ judgeType: 0, selectedId: [], conditionType: 2 })"
              >
                <span class="i-ant-design-plus-outlined" />
                {{ $t('common.add') }}
              </NButton>
            </NSpace>
          </template>
          <NDataTable :columns="prologueColumns" :data="prologueList" :bordered="false" size="small" />
        </NCard>
      </NTabPane>

      <!-- 聊天回复 -->
      <NTabPane :tab="$t('page.personalSetting.im.chatReply')" name="reply">
        <NCard :bordered="false" size="small">
          <template #header>
            <NSpace align="center">
              <span class="text-16px font-500">{{ $t('page.personalSetting.im.chatReply') }}</span>
              <NButton size="small" type="primary" @click="chatReplyList.push({ pattern: 0 })">
                <span class="i-ant-design-plus-outlined" />
                {{ $t('common.add') }}
              </NButton>
            </NSpace>
          </template>
          <NDataTable :columns="chatReplyColumns" :data="chatReplyList" :bordered="false" size="small" />
        </NCard>
      </NTabPane>

      <!-- 输入提示 -->
      <NTabPane :tab="$t('page.personalSetting.im.prompt')" name="prompt">
        <NCard :bordered="false" size="small">
          <template #header>
            <NSpace align="center">
              <span class="text-16px font-500">{{ $t('page.personalSetting.im.prompt') }}</span>
              <NButton size="small" type="primary" @click="promptList.push({ pattern: 0 })">
                <span class="i-ant-design-plus-outlined" />
                {{ $t('common.add') }}
              </NButton>
            </NSpace>
          </template>
          <NDataTable :columns="promptColumns" :data="promptList" :bordered="false" size="small" />
        </NCard>
      </NTabPane>
    </NTabs>
  </NSpin>
</template>
