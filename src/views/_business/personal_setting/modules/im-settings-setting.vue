<script setup lang="ts">
import { computed, h, onMounted, reactive, ref } from 'vue';
import {
  NButton,
  NCard,
  NCollapse,
  NCollapseItem,
  NDataTable,
  NForm,
  NFormItem,
  NIcon,
  NInput,
  NInputNumber,
  NModal,
  NPopconfirm,
  NSelect,
  NSpace,
  NSpin,
  NSwitch,
  NTabPane,
  NTabs
} from 'naive-ui';
import type { DataTableColumns } from 'naive-ui';
import {
  fetchDeletePrologue,
  fetchDeletePrompt,
  fetchDeleteReply,
  fetchGetImMsgSettingAll,
  fetchGetPrologueList,
  fetchGetPromptList,
  fetchGetReplyList,
  fetchSaveImMsgSetting,
  fetchSaveMsgSaveTime,
  fetchSavePrologue,
  fetchSavePrompt,
  fetchSaveRecallSet,
  fetchSaveReply
} from '@/service/api/system/personal-setting';
import { $t } from '@/locales';
import UserSelector from '@/views/design/components/UserSelector/index.vue';
import DeptSelectorModal from '@/components/DeptSelectorModal.vue';
import RoleSelectorModal from '@/components/RoleSelectorModal.vue';

defineOptions({ name: 'ImSettingsSetting' });

const loading = ref(false);
const initLoading = ref(false);

// 选择器相关
const userSelectorRef = ref<InstanceType<typeof UserSelector> | null>(null);
const selectType = ref('');
const selectIndex = ref(0);

// 部门/角色选择器相关
const deptSelectorVisible = ref(false);
const roleSelectorVisible = ref(false);

// IM消息设置
const imConfig = ref({
  id: undefined as string | number | undefined,
  imMsgSetting: [
    {
      id: undefined as string | number | undefined,
      xianshi: 'userInfo',
      authorityManagement: {
        userList: [] as Array<{ name: string; id: string }>,
        deptList: [] as Array<{ name: string; id: string }>,
        roleList: [] as Array<{ name: string; id: string }>
      }
    }
  ],
  imSize: {
    width: '',
    height: ''
  }
});

// IM自定义列表
interface ImCustomItem {
  customListId?: string | number;
  listName: string;
  photo: string;
  customListUrl: string;
  urlType: number;
  urlName?: string;
  urlContent: string | string[];
  authorityManagement: {
    userList: Array<{ name: string; id: string }>;
    deptList: Array<{ name: string; id: string }>;
    roleList: Array<{ name: string; id: string }>;
  };
}

const imCustomList = ref<ImCustomItem[]>([
  {
    listName: '',
    photo: '',
    customListUrl: '',
    urlType: 1,
    urlContent: '',
    authorityManagement: { userList: [], deptList: [], roleList: [] }
  }
]);

// IM左上角自定义
interface ImTopLeftItem {
  leftCornerId?: string | number;
  photo: string;
  leftCornerUrl: string;
  urlType: number;
  urlName?: string;
  urlContent: string | string[];
  leftCornerLeftCorner: string;
  overallArrangement: string;
  authorityManagement: {
    userList: Array<{ name: string; id: string }>;
    deptList: Array<{ name: string; id: string }>;
    roleList: Array<{ name: string; id: string }>;
  };
}

const imTopLeftList = ref<ImTopLeftItem[]>([
  {
    photo: '',
    leftCornerUrl: '',
    urlType: 1,
    urlContent: '',
    leftCornerLeftCorner: '1',
    overallArrangement: '1',
    authorityManagement: { userList: [], deptList: [], roleList: [] }
  }
]);

// 链接类型选项
const urlTypeOptions = [
  { label: $t('page.personalSetting.im.text1'), value: 1 },
  { label: $t('page.personalSetting.basics.application'), value: 2 },
  { label: 'URL', value: 3 }
];

// 位置选项
const positionOptions = [
  { label: $t('page.personalSetting.im.text2'), value: '1' },
  { label: $t('page.personalSetting.im.text3'), value: '2' }
];

// 布局选项
const arrangementOptions = [
  { label: $t('page.personalSetting.im.text4'), value: '1' },
  { label: $t('page.personalSetting.im.text5'), value: '2' },
  { label: $t('page.personalSetting.im.text6'), value: '3' }
];

// 简单列表（徽标接口）
const simpleList = ref<Array<{ id: string | number; name: string }>>([]);

// 消息存储时长配置
const msgSaveTime = ref([
  {
    id: undefined as string | number | undefined,
    msgSaveType: 1,
    msgSaveLongTime: '',
    msgSaveUnit: 1,
    msgSaveTypeName: '',
    msgSaveTypeId: ''
  }
]);

// 可撤回设置
const recallSet = ref([
  {
    id: undefined as string | number | undefined,
    msgRecallType: 2,
    msgRecallTypeName: '',
    msgRecallTypeId: '',
    msgRecallLongTime: 5,
    msgRecallIfTrace: '1'
  }
]);

// 聊天监控设置
const monitoringSet = ref([
  {
    id: undefined as string | number | undefined,
    msgMonitoringType: 2,
    msgMonitoringTypeName: '',
    msgMonitoringTypeId: '',
    msgQuiltMonitoringType: 2,
    msgQuiltMonitoringTypeName: '',
    msgQuiltMonitoringTypeId: '',
    msgMonitoringIsDalete: '0'
  }
]);

// 禁言设置
const msgjinYanSet = ref([
  {
    id: undefined as string | number | undefined,
    msgJinyanType: 2,
    msgJinyanTypeName: '',
    msgJinyanTypeId: ''
  }
]);

// 禁用IM设置
const forbiddenSet = ref([
  {
    id: undefined as string | number | undefined,
    msgForbiddenType: 2,
    msgForbiddenTypeName: '',
    msgForbiddenTypeId: ''
  }
]);

// 人员类型选项
const userTypeOptions = [
  { label: $t('page.personalSetting.im.text7'), value: 1 },
  { label: $t('page.personalSetting.im.text8'), value: 2 },
  { label: $t('page.personalSetting.im.text9'), value: 3 },
  { label: $t('page.personalSetting.im.text10'), value: 4 }
];

// 显示类型选项
const showTypeOptions = [
  { label: $t('page.personalSetting.im.text11'), value: 'userInfo' },
  { label: $t('page.personalSetting.im.text12'), value: 'app' }
];

// 获取配置
async function loadConfig() {
  initLoading.value = true;
  try {
    const res = await fetchGetImMsgSettingAll();
    // 服务层泛型未声明顶层 id，运行时可能随聚合对象返回；imSize 为 JSON 字符串，需解析为对象
    const data = res.data as (typeof res.data & { id?: string | number }) | null;
    if (data) {
      const fallbackSetting = {
        xianshi: 'userInfo',
        authorityManagement: { userList: [], deptList: [], roleList: [] }
      };
      let parsedSize: { width?: string; height?: string } | undefined;
      if (typeof data.imSize === 'string' && data.imSize) {
        try {
          parsedSize = JSON.parse(data.imSize);
        } catch {
          parsedSize = undefined;
        }
      }
      imConfig.value = {
        id: data.id,
        imMsgSetting: (data.imMsgSetting || [fallbackSetting]) as typeof imConfig.value.imMsgSetting,
        imSize: (parsedSize || { width: '', height: '' }) as typeof imConfig.value.imSize
      };
    }
  } catch (error) {
    console.error('获取IM配置失败:', error);
  } finally {
    initLoading.value = false;
  }
}

// 添加配置项
function addConfig(type: string) {
  if (type === 'imMsgSetting') {
    imConfig.value.imMsgSetting.push({
      id: undefined,
      xianshi: 'userInfo',
      authorityManagement: { userList: [], deptList: [], roleList: [] }
    });
  } else if (type === 'msgSaveTime') {
    msgSaveTime.value.push({
      id: undefined,
      msgSaveType: 1,
      msgSaveLongTime: '',
      msgSaveUnit: 1,
      msgSaveTypeName: '',
      msgSaveTypeId: ''
    });
  } else if (type === 'recallSet') {
    recallSet.value.push({
      id: undefined,
      msgRecallType: 2,
      msgRecallTypeName: '',
      msgRecallTypeId: '',
      msgRecallLongTime: 5,
      msgRecallIfTrace: '1'
    });
  } else if (type === 'monitoringSet') {
    monitoringSet.value.push({
      id: undefined,
      msgMonitoringType: 2,
      msgMonitoringTypeName: '',
      msgMonitoringTypeId: '',
      msgQuiltMonitoringType: 2,
      msgQuiltMonitoringTypeName: '',
      msgQuiltMonitoringTypeId: '',
      msgMonitoringIsDalete: '0'
    });
  } else if (type === 'msgjinYanSet') {
    msgjinYanSet.value.push({
      id: undefined,
      msgJinyanType: 2,
      msgJinyanTypeName: '',
      msgJinyanTypeId: ''
    });
  } else if (type === 'forbiddenSet') {
    forbiddenSet.value.push({
      id: undefined,
      msgForbiddenType: 2,
      msgForbiddenTypeName: '',
      msgForbiddenTypeId: ''
    });
  }
}

// 删除配置项
function delConfig(type: string, index: number) {
  if (type === 'imMsgSetting') {
    imConfig.value.imMsgSetting.splice(index, 1);
  } else if (type === 'msgSaveTime') {
    msgSaveTime.value.splice(index, 1);
  } else if (type === 'recallSet') {
    recallSet.value.splice(index, 1);
  } else if (type === 'monitoringSet') {
    monitoringSet.value.splice(index, 1);
  } else if (type === 'msgjinYanSet') {
    msgjinYanSet.value.splice(index, 1);
  } else if (type === 'forbiddenSet') {
    forbiddenSet.value.splice(index, 1);
  }
}

// 打开用户选择器
function openUserSelector(type: string, index: number) {
  selectType.value = type;
  selectIndex.value = index;
  userSelectorRef.value?.show();
}

// 用户选择器确认回调
function handleUserSelected(users: any[]) {
  if (!users || users.length === 0) return;

  const names = users.map((u: any) => u.name || u.userName || u.nickName).join('、');
  const ids = users.map((u: any) => u.id || u.userId).join(',');

  switch (selectType.value) {
    case 'msgSaveTime':
      msgSaveTime.value[selectIndex.value].msgSaveTypeName = names;
      msgSaveTime.value[selectIndex.value].msgSaveTypeId = ids;
      break;
    case 'recallSet':
      recallSet.value[selectIndex.value].msgRecallTypeName = names;
      recallSet.value[selectIndex.value].msgRecallTypeId = ids;
      break;
    case 'monitoringSet':
      monitoringSet.value[selectIndex.value].msgMonitoringTypeName = names;
      monitoringSet.value[selectIndex.value].msgMonitoringTypeId = ids;
      break;
    case 'monitoringQuiltSet':
      monitoringSet.value[selectIndex.value].msgQuiltMonitoringTypeName = names;
      monitoringSet.value[selectIndex.value].msgQuiltMonitoringTypeId = ids;
      break;
    case 'msgjinYanSet':
      msgjinYanSet.value[selectIndex.value].msgJinyanTypeName = names;
      msgjinYanSet.value[selectIndex.value].msgJinyanTypeId = ids;
      break;
    case 'forbiddenSet':
      forbiddenSet.value[selectIndex.value].msgForbiddenTypeName = names;
      forbiddenSet.value[selectIndex.value].msgForbiddenTypeId = ids;
      break;
  }
}

// 部门选择回调
function onDeptSelected(depts: any[]) {
  if (!depts || depts.length === 0) return;

  const names = depts.map((d: any) => d.deptName || d.name).join('、');
  const ids = depts.map((d: any) => d.deptId || d.id).join(',');

  switch (selectType.value) {
    case 'imCustom':
      if (imCustomList.value[selectIndex.value]) {
        imCustomList.value[selectIndex.value].authorityManagement.deptList = depts.map((d: any) => ({
          name: d.deptName || d.name,
          id: d.deptId || d.id
        }));
      }
      break;
    case 'imTopLeft':
      if (imTopLeftList.value[selectIndex.value]) {
        imTopLeftList.value[selectIndex.value].authorityManagement.deptList = depts.map((d: any) => ({
          name: d.deptName || d.name,
          id: d.deptId || d.id
        }));
      }
      break;
  }
  deptSelectorVisible.value = false;
}

// 角色选择回调
function onRoleSelected(roles: any[]) {
  if (!roles || roles.length === 0) return;

  const names = roles.map((r: any) => r.roleName || r.name).join('、');
  const ids = roles.map((r: any) => r.roleId || r.id).join(',');

  switch (selectType.value) {
    case 'imCustom':
      if (imCustomList.value[selectIndex.value]) {
        imCustomList.value[selectIndex.value].authorityManagement.roleList = roles.map((r: any) => ({
          name: r.roleName || r.name,
          id: r.roleId || r.id
        }));
      }
      break;
    case 'imTopLeft':
      if (imTopLeftList.value[selectIndex.value]) {
        imTopLeftList.value[selectIndex.value].authorityManagement.roleList = roles.map((r: any) => ({
          name: r.roleName || r.name,
          id: r.roleId || r.id
        }));
      }
      break;
  }
  roleSelectorVisible.value = false;
}

// 保存配置
async function onSave(type: string, index: number) {
  loading.value = true;
  try {
    if (type === 'imMsgSetting') {
      const item = imConfig.value.imMsgSetting[index];
      await fetchSaveImMsgSetting(item);
    } else if (type === 'msgSaveTime') {
      const item = msgSaveTime.value[index];
      await fetchSaveMsgSaveTime(item);
    } else if (type === 'recallSet') {
      const item = recallSet.value[index];
      await fetchSaveRecallSet(item);
    } else if (type === 'imSize') {
      await fetchSaveImMsgSetting(imConfig.value.imSize);
    }
    window.$message?.success('保存成功');
    await loadConfig();
  } catch {
    window.$message?.error('保存失败');
  } finally {
    loading.value = false;
  }
}

// 开场白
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
const prologueModalVisible = ref(false);
const prologueFormData = reactive<PrologueItem>({
  judgeType: 0,
  selectedId: [],
  conditionType: 2
});

const judgeTypeOptions = [
  { label: $t('page.personalSetting.im.text13'), value: 0 },
  { label: $t('page.personalSetting.im.text14'), value: 1 },
  { label: $t('page.personalSetting.im.text15'), value: 2 }
];

const conditionTypeOptions = [
  { label: $t('page.personalSetting.im.text16'), value: 0 },
  { label: $t('page.personalSetting.im.text17'), value: 1 },
  { label: $t('page.personalSetting.im.text18'), value: 2 }
];

const prologueColumns: DataTableColumns<PrologueItem> = [
  { title: $t('page.personalSetting.im.text19'), key: 'judgeTypeName', align: 'center' },
  { title: $t('page.personalSetting.im.text20'), key: 'helperNames', align: 'center', ellipsis: true },
  { title: $t('page.personalSetting.im.text21'), key: 'conditionText', align: 'center' },
  {
    title: $t('page.personalSetting.flowSetting.actions'),
    key: 'actions',
    align: 'center',
    width: 200,
    render: row =>
      h(NSpace, { size: 'small' }, () => [
        h(NButton, { size: 'small', type: 'info', onClick: () => editPrologue(row) }, { default: () => '编辑' }),
        h(
          NPopconfirm,
          { onPositiveClick: () => deletePrologue(row) },
          {
            trigger: () => h(NButton, { size: 'small', type: 'error' }, { default: () => '删除' }),
            default: () => '确认删除？'
          }
        )
      ])
  }
];

// 自动回复
interface ChatReplyItem {
  id?: string | number;
  helperNames?: string;
  pattern: number;
  patternType?: string;
  priorityLevel?: number;
  statisticsSwitch?: string;
}

const chatReplyList = ref<ChatReplyItem[]>([]);
const replyModalVisible = ref(false);
const replyFormData = reactive<ChatReplyItem>({
  pattern: 0
});

const chatReplyColumns: DataTableColumns<ChatReplyItem> = [
  { title: $t('page.personalSetting.im.text22'), key: 'helperNames', align: 'center' },
  {
    title: $t('page.personalSetting.im.text23'),
    key: 'patternName',
    align: 'center',
    render: row => (row.pattern === 0 ? '完全匹配' : '部分匹配')
  },
  { title: $t('page.personalSetting.im.text24'), key: 'patternType', align: 'center' },
  { title: $t('page.personalSetting.im.text25'), key: 'priorityLevel', align: 'center' },
  {
    title: $t('page.personalSetting.flowSetting.actions'),
    key: 'actions',
    align: 'center',
    width: 200,
    render: row =>
      h(NSpace, { size: 'small' }, () => [
        h(NButton, { size: 'small', type: 'info', onClick: () => editReply(row) }, { default: () => '编辑' }),
        h(
          NPopconfirm,
          { onPositiveClick: () => deleteReply(row) },
          {
            trigger: () => h(NButton, { size: 'small', type: 'error' }, { default: () => '删除' }),
            default: () => '确认删除？'
          }
        )
      ])
  }
];

// 输入提示
interface PromptItem {
  id?: string | number;
  pattern: number;
  patternType?: string;
  priorityLevel?: number;
  helperNames?: string;
  selectedName?: string;
}

const promptList = ref<PromptItem[]>([]);
const promptModalVisible = ref(false);
const promptFormData = reactive<PromptItem>({
  pattern: 0
});

const promptColumns: DataTableColumns<PromptItem> = [
  {
    title: $t('page.personalSetting.im.text26'),
    key: 'patternName',
    align: 'center',
    render: row => (row.pattern === 0 ? '完全匹配' : '部分匹配')
  },
  { title: $t('page.personalSetting.im.text27'), key: 'patternType', align: 'center' },
  { title: $t('page.personalSetting.im.text28'), key: 'priorityLevel', align: 'center' },
  { title: $t('page.personalSetting.im.text29'), key: 'selectedName', align: 'center' },
  {
    title: $t('page.personalSetting.flowSetting.actions'),
    key: 'actions',
    align: 'center',
    width: 200,
    render: row =>
      h(NSpace, { size: 'small' }, () => [
        h(NButton, { size: 'small', type: 'info', onClick: () => editPrompt(row) }, { default: () => '编辑' }),
        h(
          NPopconfirm,
          { onPositiveClick: () => deletePrompt(row) },
          {
            trigger: () => h(NButton, { size: 'small', type: 'error' }, { default: () => '删除' }),
            default: () => '确认删除？'
          }
        )
      ])
  }
];

// 开场白函数
async function loadPrologueList() {
  try {
    const res = await fetchGetPrologueList();
    if (res.data) {
      prologueList.value = res.data.map((p: any) => ({
        ...p,
        judgeTypeName: judgeTypeOptions.find(j => j.value === p.judgeType)?.label || '',
        conditionText:
          p.conditionType !== undefined ? conditionTypeOptions.find(c => c.value === p.conditionType)?.label || '' : ''
      }));
    }
  } catch (error) {
    // 失败保留空列表；全局错误提示由请求层统一弹出，这里只留痕
    console.warn('[im-settings] 加载开场白话术失败', error);
  }
}

function editPrologue(row: PrologueItem) {
  Object.assign(prologueFormData, { ...row });
  prologueModalVisible.value = true;
}

function openAddPrologue() {
  Object.assign(prologueFormData, {
    id: undefined,
    judgeType: 0,
    selectedId: [],
    conditionType: 2
  });
  prologueModalVisible.value = true;
}

async function savePrologue() {
  try {
    await fetchSavePrologue(prologueFormData);
    window.$message?.success('保存成功');
    prologueModalVisible.value = false;
    await loadPrologueList();
  } catch {
    window.$message?.error('保存失败');
  }
}

async function deletePrologue(row: PrologueItem) {
  if (!row.id) return;
  try {
    await fetchDeletePrologue(row.id);
    prologueList.value = prologueList.value.filter(item => item.id !== row.id);
    window.$message?.success('删除成功');
  } catch {
    window.$message?.error('删除失败');
  }
}

// 自动回复函数
async function loadReplyList() {
  try {
    const res = await fetchGetReplyList();
    if (res.data) chatReplyList.value = res.data.list as ChatReplyItem[];
  } catch (error) {
    // 失败保留空列表；全局错误提示由请求层统一弹出，这里只留痕
    console.warn('[im-settings] 加载自动回复失败', error);
  }
}

function editReply(row: ChatReplyItem) {
  Object.assign(replyFormData, { ...row });
  replyModalVisible.value = true;
}

function openAddReply() {
  Object.assign(replyFormData, {
    id: undefined,
    pattern: 0
  });
  replyModalVisible.value = true;
}

async function saveReply() {
  try {
    // 视图表单为部分字段模型，服务层要求完整提交体；运行时仍按原对象整体提交，仅在边界做精确断言
    await fetchSaveReply(replyFormData as unknown as Parameters<typeof fetchSaveReply>[0]);
    window.$message?.success('保存成功');
    replyModalVisible.value = false;
    await loadReplyList();
  } catch {
    window.$message?.error('保存失败');
  }
}

async function deleteReply(row: ChatReplyItem) {
  if (!row.id) return;
  try {
    await fetchDeleteReply(row.id);
    chatReplyList.value = chatReplyList.value.filter(item => item.id !== row.id);
    window.$message?.success('删除成功');
  } catch {
    window.$message?.error('删除失败');
  }
}

// 输入提示函数
async function loadPromptList() {
  try {
    const res = await fetchGetPromptList();
    if (res.data) promptList.value = res.data.list as PromptItem[];
  } catch (error) {
    // 失败保留空列表；全局错误提示由请求层统一弹出，这里只留痕
    console.warn('[im-settings] 加载输入提示失败', error);
  }
}

function editPrompt(row: PromptItem) {
  Object.assign(promptFormData, { ...row });
  promptModalVisible.value = true;
}

function openAddPrompt() {
  Object.assign(promptFormData, {
    id: undefined,
    pattern: 0
  });
  promptModalVisible.value = true;
}

async function savePrompt() {
  try {
    await fetchSavePrompt(promptFormData);
    window.$message?.success('保存成功');
    promptModalVisible.value = false;
    await loadPromptList();
  } catch {
    window.$message?.error('保存失败');
  }
}

async function deletePrompt(row: PromptItem) {
  if (!row.id) return;
  try {
    await fetchDeletePrompt(row.id);
    promptList.value = promptList.value.filter(item => item.id !== row.id);
    window.$message?.success('删除成功');
  } catch {
    window.$message?.error('删除失败');
  }
}

// 初始化
onMounted(async () => {
  loadConfig();
  await Promise.all([loadPrologueList(), loadReplyList(), loadPromptList()]);
});
</script>

<template>
  <NSpin :show="loading">
    <NTabs type="line" animated>
      <!-- IM基础配置 -->
      <NTabPane :tab="$t('page.personalSetting.im.text1')" name="basic">
        <NCard :title="$t('page.personalSetting.im.text2')" :bordered="false">
          <NCollapse default-expanded-names="['msg', 'recall', 'monitor', 'jin']">
            <!-- 窗体右边显示 -->
            <NCollapseItem :title="$t('page.personalSetting.im.text3')" name="msg">
              <div v-for="(item, index) in imConfig.imMsgSetting" :key="index" class="config-row">
                <NSelect v-model:value="item.xianshi" :options="showTypeOptions" style="width: 180px" />
                <NButton text>{{ $t('page.personalSetting.im.text39') }}</NButton>
                <NButton text @click="addConfig('imMsgSetting')">
                  <NIcon aria-hidden="true"><i class="ant-design:plus-outlined" /></NIcon>
                </NButton>
                <NButton
                  v-if="imConfig.imMsgSetting.length > 1"
                  text
                  type="error"
                  @click="delConfig('imMsgSetting', index)"
                >
                  <NIcon aria-hidden="true"><i class="ant-design:minus-outlined" /></NIcon>
                </NButton>
                <NButton type="primary" size="small" @click="onSave('imMsgSetting', index)">
                  {{ $t('page.personalSetting.im.text40') }}
                </NButton>
              </div>
            </NCollapseItem>

            <!-- 消息存储时长 -->
            <NCollapseItem :title="$t('page.personalSetting.im.text4')" name="save">
              <div v-for="(item, index) in msgSaveTime" :key="index" class="config-row">
                <NSelect
                  v-model:value="item.msgSaveType"
                  :options="userTypeOptions"
                  :placeholder="$t('page.personalSetting.im.text5')"
                  style="width: 140px"
                />
                <NInput
                  v-if="item.msgSaveType === 2"
                  v-model:value="item.msgSaveTypeName"
                  :placeholder="$t('page.personalSetting.im.text6')"
                  readonly
                  style="width: 300px"
                  @click="openUserSelector('msgSaveTime', index)"
                />
                <NInput
                  v-if="item.msgSaveType === 3"
                  v-model:value="item.msgSaveTypeName"
                  :placeholder="$t('page.personalSetting.im.text7')"
                  readonly
                  style="width: 300px"
                />
                <NInput
                  v-if="item.msgSaveType === 4"
                  v-model:value="item.msgSaveTypeName"
                  :placeholder="$t('page.personalSetting.im.text8')"
                  readonly
                  style="width: 300px"
                />
                <NInput
                  v-model:value="item.msgSaveLongTime"
                  :placeholder="$t('page.personalSetting.im.text9')"
                  style="width: 100px"
                />
                <NSelect
                  v-model:value="item.msgSaveUnit"
                  :options="[
                    { label: '月', value: 1 },
                    { label: '年', value: 2 }
                  ]"
                  style="width: 80px"
                />
                <NButton text @click="addConfig('msgSaveTime')">
                  <NIcon aria-hidden="true"><i class="ant-design-plus-outlined" /></NIcon>
                </NButton>
                <NButton v-if="msgSaveTime.length > 1" text type="error" @click="delConfig('msgSaveTime', index)">
                  <NIcon aria-hidden="true"><i class="ant-design-minus-outlined" /></NIcon>
                </NButton>
                <NButton type="primary" size="small" @click="onSave('msgSaveTime', index)">
                  {{ $t('page.personalSetting.im.text41') }}
                </NButton>
              </div>
            </NCollapseItem>

            <!-- 可撤回设置 -->
            <NCollapseItem :title="$t('page.personalSetting.im.text10')" name="recall">
              <div v-for="(item, index) in recallSet" :key="index" class="config-row">
                <NSelect
                  v-model:value="item.msgRecallType"
                  :options="[
                    { label: '指定人', value: 2 },
                    { label: '指定角色', value: 3 },
                    { label: '指定部门', value: 4 }
                  ]"
                  :placeholder="$t('page.personalSetting.im.text11')"
                  style="width: 140px"
                />
                <NInput
                  v-if="item.msgRecallType === 2"
                  v-model:value="item.msgRecallTypeName"
                  :placeholder="$t('page.personalSetting.im.text12')"
                  readonly
                  style="width: 200px"
                  @click="openUserSelector('recallSet', index)"
                />
                <NInput
                  v-if="item.msgRecallType === 3"
                  v-model:value="item.msgRecallTypeName"
                  :placeholder="$t('page.personalSetting.im.text13')"
                  readonly
                  style="width: 200px"
                />
                <NInput
                  v-if="item.msgRecallType === 4"
                  v-model:value="item.msgRecallTypeName"
                  :placeholder="$t('page.personalSetting.im.text14')"
                  readonly
                  style="width: 200px"
                />
                <NInputNumber
                  v-model:value="item.msgRecallLongTime"
                  :placeholder="$t('page.personalSetting.im.text15')"
                  style="width: 120px"
                  :min="1"
                />
                <NSwitch v-model:value="item.msgRecallIfTrace" checked-value="1" unchecked-value="0" />
                <span style="margin-left: 8px">{{ $t('page.personalSetting.im.text42') }}</span>
                <NButton text @click="addConfig('recallSet')">
                  <NIcon aria-hidden="true"><i class="ant-design-plus-outlined" /></NIcon>
                </NButton>
                <NButton v-if="recallSet.length > 1" text type="error" @click="delConfig('recallSet', index)">
                  <NIcon aria-hidden="true"><i class="ant-design-minus-outlined" /></NIcon>
                </NButton>
                <NButton type="primary" size="small" @click="onSave('recallSet', index)">
                  {{ $t('page.personalSetting.im.text43') }}
                </NButton>
              </div>
            </NCollapseItem>

            <!-- 聊天监控用户 -->
            <NCollapseItem :title="$t('page.personalSetting.im.text16')" name="monitor">
              <div v-for="(item, index) in monitoringSet" :key="index" class="config-row">
                <NSelect
                  v-model:value="item.msgMonitoringType"
                  :options="[
                    { label: '指定人', value: 2 },
                    { label: '指定角色', value: 3 },
                    { label: '指定部门', value: 4 }
                  ]"
                  :placeholder="$t('page.personalSetting.im.text17')"
                  style="width: 140px"
                />
                <NInput
                  v-if="item.msgMonitoringType === 2"
                  v-model:value="item.msgMonitoringTypeName"
                  :placeholder="$t('page.personalSetting.im.text18')"
                  readonly
                  style="width: 200px"
                  @click="openUserSelector('monitoringSet', index)"
                />
                <NInput
                  v-if="item.msgMonitoringType === 3"
                  v-model:value="item.msgMonitoringTypeName"
                  :placeholder="$t('page.personalSetting.im.text19')"
                  readonly
                  style="width: 200px"
                />
                <NInput
                  v-if="item.msgMonitoringType === 4"
                  v-model:value="item.msgMonitoringTypeName"
                  :placeholder="$t('page.personalSetting.im.text20')"
                  readonly
                  style="width: 200px"
                />
                <span style="margin: 0 8px">{{ $t('page.personalSetting.im.text44') }}</span>
                <NSelect
                  v-model:value="item.msgQuiltMonitoringType"
                  :options="[
                    { label: '指定人', value: 2 },
                    { label: '指定角色', value: 3 },
                    { label: '指定部门', value: 4 }
                  ]"
                  :placeholder="$t('page.personalSetting.im.text21')"
                  style="width: 140px"
                />
                <NInput
                  v-if="item.msgQuiltMonitoringType === 2"
                  v-model:value="item.msgQuiltMonitoringTypeName"
                  :placeholder="$t('page.personalSetting.im.text22')"
                  readonly
                  style="width: 200px"
                  @click="openUserSelector('monitoringQuiltSet', index)"
                />
                <NInput
                  v-if="item.msgQuiltMonitoringType === 3"
                  v-model:value="item.msgQuiltMonitoringTypeName"
                  :placeholder="$t('page.personalSetting.im.text23')"
                  readonly
                  style="width: 200px"
                />
                <NInput
                  v-if="item.msgQuiltMonitoringType === 4"
                  v-model:value="item.msgQuiltMonitoringTypeName"
                  :placeholder="$t('page.personalSetting.im.text24')"
                  readonly
                  style="width: 200px"
                />
                <NSwitch v-model:value="item.msgMonitoringIsDalete" checked-value="1" unchecked-value="0" />
                <span style="margin-left: 8px">{{ $t('page.personalSetting.im.text45') }}</span>
              </div>
            </NCollapseItem>

            <!-- 全局禁言 -->
            <NCollapseItem :title="$t('page.personalSetting.im.text25')" name="jin">
              <div v-for="(item, index) in msgjinYanSet" :key="index" class="config-row">
                <NSelect
                  v-model:value="item.msgJinyanType"
                  :options="[
                    { label: '指定人', value: 2 },
                    { label: '指定角色', value: 3 },
                    { label: '指定部门', value: 4 }
                  ]"
                  :placeholder="$t('page.personalSetting.im.text26')"
                  style="width: 140px"
                />
                <NInput
                  v-if="item.msgJinyanType === 2"
                  v-model:value="item.msgJinyanTypeName"
                  :placeholder="$t('page.personalSetting.im.text27')"
                  readonly
                  style="width: 300px"
                  @click="openUserSelector('msgjinYanSet', index)"
                />
                <NInput
                  v-if="item.msgJinyanType === 3"
                  v-model:value="item.msgJinyanTypeName"
                  :placeholder="$t('page.personalSetting.im.text28')"
                  readonly
                  style="width: 300px"
                />
                <NInput
                  v-if="item.msgJinyanType === 4"
                  v-model:value="item.msgJinyanTypeName"
                  :placeholder="$t('page.personalSetting.im.text29')"
                  readonly
                  style="width: 300px"
                />
                <NButton text @click="addConfig('msgjinYanSet')">
                  <NIcon aria-hidden="true"><i class="ant-design-plus-outlined" /></NIcon>
                </NButton>
                <NButton v-if="msgjinYanSet.length > 1" text type="error" @click="delConfig('msgjinYanSet', index)">
                  <NIcon aria-hidden="true"><i class="ant-design-minus-outlined" /></NIcon>
                </NButton>
              </div>
            </NCollapseItem>

            <!-- 禁用IM -->
            <NCollapseItem :title="$t('page.personalSetting.im.text30')" name="forbid">
              <div v-for="(item, index) in forbiddenSet" :key="index" class="config-row">
                <NSelect
                  v-model:value="item.msgForbiddenType"
                  :options="[
                    { label: '指定人', value: 2 },
                    { label: '指定角色', value: 3 },
                    { label: '指定部门', value: 4 }
                  ]"
                  :placeholder="$t('page.personalSetting.im.text31')"
                  style="width: 140px"
                />
                <NInput
                  v-if="item.msgForbiddenType === 2"
                  v-model:value="item.msgForbiddenTypeName"
                  :placeholder="$t('page.personalSetting.im.text32')"
                  readonly
                  style="width: 300px"
                  @click="openUserSelector('forbiddenSet', index)"
                />
                <NInput
                  v-if="item.msgForbiddenType === 3"
                  v-model:value="item.msgForbiddenTypeName"
                  :placeholder="$t('page.personalSetting.im.text33')"
                  readonly
                  style="width: 300px"
                />
                <NInput
                  v-if="item.msgForbiddenType === 4"
                  v-model:value="item.msgForbiddenTypeName"
                  :placeholder="$t('page.personalSetting.im.text34')"
                  readonly
                  style="width: 300px"
                />
                <NButton text @click="addConfig('forbiddenSet')">
                  <NIcon aria-hidden="true"><i class="ant-design-plus-outlined" /></NIcon>
                </NButton>
                <NButton v-if="forbiddenSet.length > 1" text type="error" @click="delConfig('forbiddenSet', index)">
                  <NIcon aria-hidden="true"><i class="ant-design-minus-outlined" /></NIcon>
                </NButton>
              </div>
            </NCollapseItem>

            <!-- IM默认尺寸 -->
            <NCollapseItem :title="$t('page.personalSetting.im.text35')" name="size">
              <NSpace>
                <NInput
                  v-model:value="imConfig.imSize.height"
                  :placeholder="$t('page.personalSetting.im.text36')"
                  style="width: 120px"
                />
                <NInput
                  v-model:value="imConfig.imSize.width"
                  :placeholder="$t('page.personalSetting.im.text37')"
                  style="width: 120px"
                />
                <NButton type="primary" size="small" @click="onSave('imSize', 0)">
                  {{ $t('page.personalSetting.im.text46') }}
                </NButton>
              </NSpace>
            </NCollapseItem>
          </NCollapse>
        </NCard>
      </NTabPane>

      <!-- 开场白 -->
      <NTabPane :tab="$t('page.personalSetting.im.text38')" name="prologue">
        <NCard :bordered="false" size="small">
          <template #header>
            <NSpace align="center" justify="space-between" style="width: 100%">
              <span class="text-16px font-500">{{ $t('page.personalSetting.im.text47') }}</span>
              <NButton size="small" type="primary" @click="openAddPrologue">
                <span class="i-ant-design-plus-outlined" />
                {{ $t('page.personalSetting.im.text48') }}
              </NButton>
            </NSpace>
          </template>
          <NDataTable :columns="prologueColumns" :data="prologueList" :bordered="false" size="small" />
        </NCard>
      </NTabPane>

      <!-- 自动回复 -->
      <NTabPane tab="自动回复" name="reply">
        <NCard :bordered="false" size="small">
          <template #header>
            <NSpace align="center" justify="space-between" style="width: 100%">
              <span class="text-16px font-500">自动回复</span>
              <NButton size="small" type="primary" @click="openAddReply">
                <span class="i-ant-design-plus-outlined" />
                新增
              </NButton>
            </NSpace>
          </template>
          <NDataTable :columns="chatReplyColumns" :data="chatReplyList" :bordered="false" size="small" />
        </NCard>
      </NTabPane>

      <!-- 输入提示 -->
      <NTabPane tab="输入提示" name="prompt">
        <NCard :bordered="false" size="small">
          <template #header>
            <NSpace align="center" justify="space-between" style="width: 100%">
              <span class="text-16px font-500">输入提示</span>
              <NButton size="small" type="primary" @click="openAddPrompt">
                <span class="i-ant-design-plus-outlined" />
                新增
              </NButton>
            </NSpace>
          </template>
          <NDataTable :columns="promptColumns" :data="promptList" :bordered="false" size="small" />
        </NCard>
      </NTabPane>
    </NTabs>
  </NSpin>

  <!-- 开场白对话框 -->
  <NModal v-model:show="prologueModalVisible" preset="card" title="开场白配置" style="width: 600px">
    <NForm :label-width="100" :y-gap="16">
      <NFormItem label="判断类型">
        <NSelect v-model:value="prologueFormData.judgeType" :options="judgeTypeOptions" />
      </NFormItem>
      <NFormItem label="触发条件">
        <NSelect v-model:value="prologueFormData.conditionType" :options="conditionTypeOptions" />
      </NFormItem>
    </NForm>
    <template #footer>
      <NSpace justify="end">
        <NButton @click="prologueModalVisible = false">取消</NButton>
        <NButton type="primary" @click="savePrologue">保存</NButton>
      </NSpace>
    </template>
  </NModal>

  <!-- 自动回复对话框 -->
  <NModal v-model:show="replyModalVisible" preset="card" title="自动回复配置" style="width: 600px">
    <NForm :label-width="100" :y-gap="16">
      <NFormItem label="匹配类型">
        <NSelect
          v-model:value="replyFormData.pattern"
          :options="[
            { label: '完全匹配', value: 0 },
            { label: '部分匹配', value: 1 }
          ]"
        />
      </NFormItem>
      <NFormItem label="关键词">
        <NInput v-model:value="replyFormData.patternType" placeholder="请输入关键词" />
      </NFormItem>
      <NFormItem label="优先级">
        <NInputNumber v-model:value="replyFormData.priorityLevel" :min="0" />
      </NFormItem>
    </NForm>
    <template #footer>
      <NSpace justify="end">
        <NButton @click="replyModalVisible = false">取消</NButton>
        <NButton type="primary" @click="saveReply">保存</NButton>
      </NSpace>
    </template>
  </NModal>

  <!-- 输入提示对话框 -->
  <NModal v-model:show="promptModalVisible" preset="card" title="输入提示配置" style="width: 600px">
    <NForm :label-width="100" :y-gap="16">
      <NFormItem label="匹配类型">
        <NSelect
          v-model:value="promptFormData.pattern"
          :options="[
            { label: '完全匹配', value: 0 },
            { label: '部分匹配', value: 1 }
          ]"
        />
      </NFormItem>
      <NFormItem label="关键词">
        <NInput v-model:value="promptFormData.patternType" placeholder="请输入关键词" />
      </NFormItem>
      <NFormItem label="优先级">
        <NInputNumber v-model:value="promptFormData.priorityLevel" :min="0" />
      </NFormItem>
    </NForm>
    <template #footer>
      <NSpace justify="end">
        <NButton @click="promptModalVisible = false">取消</NButton>
        <NButton type="primary" @click="savePrompt">保存</NButton>
      </NSpace>
    </template>
  </NModal>

  <!-- 用户选择器弹窗 -->
  <UserSelector ref="userSelectorRef" @confirm="handleUserSelected" />

  <!-- 部门选择器弹窗 -->
  <DeptSelectorModal :visible="deptSelectorVisible" @confirm="onDeptSelected" />

  <!-- 角色选择器弹窗 -->
  <RoleSelectorModal :visible="roleSelectorVisible" @confirm="onRoleSelected" />
</template>

<style scoped>
.config-row {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-bottom: 12px;
  padding: 12px;
  background: var(--n-color);
  border: 1px solid var(--n-border-color);
  border-radius: 8px;
}
</style>
