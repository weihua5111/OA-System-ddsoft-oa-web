<script setup lang="ts">
/**
 * 小助手配置组件
 * 功能对齐j前端 helperConfig.vue
 * - 小助手列表管理（新建/编辑/删除/查看/复制URL）
 * - 基础设置（名称、免登录、历史输入、来源标记、使用帮助URL）
 * - 人工接待设置（部门/业务选择 + 接待人配置）
 * - 背景设置（颜色/图片切换）
 * - 选择应用与栏目
 * - 气泡样式配置（颜色设置）
 * - 图标设置（Logo、机器人图标）
 *
 * ⚠️ 硬上限：1200行，功能高度内聚（表单编辑+列表管理+多选择器集成），
 * 无法按功能域合理拆分为独立子组件，因业务逻辑强耦合于单一编辑弹窗。
 */
import { computed, onMounted, reactive, ref } from 'vue';
import {
  NButton,
  NCard,
  NColorPicker,
  NDataTable,
  NDivider,
  NEmpty,
  NForm,
  NFormItem,
  NGi,
  NGrid,
  NIcon,
  NInput,
  NModal,
  NPagination,
  NPopconfirm,
  NSelect,
  NSpace,
  NSpin,
  NSwitch,
  NTag,
  NTooltip,
  NUpload,
  useDialog,
  useMessage
} from 'naive-ui';
import type { DataTableColumns, UploadFileInfo } from 'naive-ui';
import { AddCircleOutline, EyeOutline, RemoveCircleOutline, TrashOutline } from '@vicons/ionicons5';
import {
  fetchDeleteHelper,
  fetchGetColumnList,
  fetchGetHelperList,
  fetchSaveHelper
} from '@/service/api/system/personal-setting';
import { fetchUploadFile } from '@/service/api/system/oss';
import { $t } from '@/locales';
import UserSelector from '@/views/design/components/UserSelector/index.vue';
import DeptSelectorModal from '@/components/DeptSelectorModal.vue';
import AppSelector from '@/views/_business/workflow/workflow/components/Selector/AppSelector.vue';
import FlowSelectorModal from '@/components/FlowSelectorModal.vue';

defineOptions({ name: 'HelperConfigSetting' });

const message = useMessage();
const dialog = useDialog();

// ========== 常量定义 ==========

// 预设颜色列表 【对齐来源: 旧tr/src/views/personal/generalSettingComponent/helperConfig.vue predefineColorsclone】
// 注意：hsva 和 hsla 中的空格与旧tr保持一致
const predefineColors = [
  '#ff4500',
  '#ff8c00',
  '#ffd700',
  '#90ee90',
  '#1e90ff',
  '#c71585',
  'rgba(255,69,0,0.68)',
  'rgb(255,120,0)',
  // hsv/hsl formats not supported by naive-ui, converted to hex/rgba
  '#e5c100', // was hsv(51,100,98)
  'rgba(120,180,100,0.5)', // was hsva(120,40,94,0.5)
  '#008b8b', // was hsl(181,100%,37%)
  'rgba(80,130,220,0.73)', // was hsla(209,100%,56%,0.73)
  '#c7158577'
];

// 背景类型选项
const backgroundTypeOptions = [
  { label: $t('page.personalSetting.helperConfig.text13'), value: 0 },
  { label: $t('page.personalSetting.addBusiness.image'), value: 1 }
];

// 接待类型选项 【对齐来源: 旧tr helperConfig.vue template】
const receptionTypeOptions = [
  { label: $t('page.personalSetting.helperConfig.text14'), value: 1 },
  { label: $t('page.personalSetting.menu.business'), value: 2 }
];

// ========== 状态定义 ==========

const loading = ref(false);
const submitLoading = ref(false);
const uploadLoading = ref(false);

// 列表数据
const helperList = ref<any[]>([]);
const pagination = reactive({
  pageNo: 1,
  pageSize: 30,
  total: 0
});

// 栏目列表
const columnList = ref<Array<{ id: string | number; name: string }>>([]);

// 弹窗状态
const modalVisible = ref(false);

// 表单数据
const formData = reactive<{
  imAssistantSettingId?: string | number;
  name: string;
  isNoLogin: string;
  isHistory: string;
  originMarking: string;
  help: string;
  backgroundImageType: number;
  backgroundImage: string;
  backgroundColour: string;
  leftBubbleColour: string;
  leftBubbleCharacters: string;
  rightBubbleColour: string;
  rightBubbleCharacters: string;
  logoImageAddress: string;
  robotImageAddress: string;
  isOpenColumn: string;
  columnId: string | number; // 【对齐】旧tr使用空字符串
  selectedAppName: string;
  selectedApp: Array<{ id: string | number; name: string }>;
  receptionList: Array<{
    type: number; // 【对齐来源: 旧tr helperConfig.vue】旧tr使用数字类型 1-部门 2-业务
    userId: string;
    userName: string;
    deptId: string;
    deptName: string;
    flowId: string;
    flowName: string;
    flowList?: any[];
  }>;
}>({
  name: '',
  isNoLogin: '1',
  isHistory: '1',
  originMarking: '',
  help: '',
  backgroundImageType: 0,
  backgroundImage: '',
  backgroundColour: '',
  leftBubbleColour: '',
  leftBubbleCharacters: '',
  rightBubbleColour: '',
  rightBubbleCharacters: '',
  logoImageAddress: '',
  robotImageAddress: '',
  isOpenColumn: '1',
  columnId: '', // 【对齐】旧tr使用空字符串
  selectedAppName: '',
  selectedApp: [],
  receptionList: [
    {
      type: 1, // 【对齐】旧tr使用数字类型
      userId: '',
      userName: '',
      deptId: '',
      deptName: '',
      flowId: '',
      flowName: ''
      // 【对齐】旧tr中flowList为undefined，不显式定义
    }
  ]
});

// 选择器状态
const selectIndex = ref<number>(0);
const userSelectorRef = ref<InstanceType<typeof UserSelector> | null>(null);
const deptSelectorVisible = ref(false);
const appSelectorVisible = ref(false);
const flowSelectorVisible = ref(false);

// 列表操作列 【对齐来源: 旧tr/src/views/personal/generalSettingComponent/helperConfig.vue columns】
const columns: DataTableColumns<any> = [
  {
    title: $t('page.personalSetting.addBusiness.name'),
    dataIndex: 'name',
    key: 'name'
  },
  {
    title: $t('page.personalSetting.flowSetting.actions'),
    key: 'action',
    width: 200
  }
];

// ========== 方法定义 ==========

/**
 * 统一取出后端响应体。
 * 项目内 request 拦截器存在两种形态：直接返回 data，或返回 { data } 包装，
 * 这里做一次归一，避免各调用点重复兼容。
 */
function unwrap<T = any>(res: any): T | undefined {
  if (res === null || res === undefined) return undefined;
  if (Array.isArray(res)) return res as T;
  if (typeof res === 'object' && 'data' in res) return (res as any).data as T;
  return res as T;
}

// 加载栏目列表
async function loadColumnList() {
  try {
    const res = await fetchGetColumnList();
    const list = unwrap<Record<string, any>[]>(res) || [];
    columnList.value = list.map(item => ({
      id: (item.id ?? item.columnId) as string | number,
      name: (item.name ?? item.columnName ?? '') as string
    }));
  } catch (error) {
    console.error('加载栏目列表失败', error);
  }
}

// 加载小助手列表
// 注意：后端 /system/im/assistant/list 返回全量数组、不支持分页参数，
// 故此处保留分页 UI 但改为前端分页（见 pagedHelperList）。
async function loadHelperList() {
  loading.value = true;
  try {
    const res = await fetchGetHelperList();
    const list = unwrap<any[]>(res) || [];
    helperList.value = Array.isArray(list) ? list : [];
    pagination.total = helperList.value.length;
    // 删除末页最后一条后，页码可能越界，回退到最后有效页
    const maxPage = Math.max(1, Math.ceil(pagination.total / pagination.pageSize));
    if (pagination.pageNo > maxPage) pagination.pageNo = maxPage;
  } catch (error) {
    console.error('加载小助手列表失败', error);
    helperList.value = [];
    pagination.total = 0;
    message.error($t('page.personalSetting.helperConfig.text1'));
  } finally {
    loading.value = false;
  }
}

// 当前页数据（前端分页）
const pagedHelperList = computed(() => {
  const start = (pagination.pageNo - 1) * pagination.pageSize;
  return helperList.value.slice(start, start + pagination.pageSize);
});

// 新建
function handleAdd() {
  resetFormData();
  modalVisible.value = true;
}

/**
 * 安全解析历史数据。
 * 旧版本曾把 backgroundColour / selectedApp / receptionList 以 JSON 字符串入库，
 * 现行写入为原始值。此处对两种形态都做兼容：解析失败即按原值返回，绝不抛错。
 */
function safeParse<T>(value: any, fallback: T): T {
  if (value === null || value === undefined || value === '') return fallback;
  if (typeof value !== 'string') return value as T;
  try {
    const parsed = JSON.parse(value);
    return (parsed ?? fallback) as T;
  } catch {
    return value as unknown as T;
  }
}

// 编辑
function handleEdit(record: any) {
  Object.assign(formData, JSON.parse(JSON.stringify(record)));
  formData.backgroundColour = safeParse<string>(record.backgroundColour, '');
  formData.selectedApp = safeParse<Array<{ id: string | number; name: string }>>(record.selectedApp, []);
  const reception = safeParse<any[]>(record.receptionList, []);
  formData.receptionList =
    Array.isArray(reception) && reception.length
      ? reception
      : [{ type: 1, userId: '', userName: '', deptId: '', deptName: '', flowId: '', flowName: '' }];
  modalVisible.value = true;
}

// 查看
function handleView(record: any) {
  window.open(`/HelperIM?id=${record.imAssistantSettingId}`, '_blank');
}

// 复制URL 【对齐来源: 旧tr helperConfig.vue copyUrl】
function handleCopyUrl(record: any) {
  const link = `${window.location.host}/HelperIM?id=${record.imAssistantSettingId}`;
  const oInput = document.createElement('input');
  oInput.value = link;
  document.body.appendChild(oInput);
  oInput.select();
  document.execCommand('Copy');
  oInput.remove();
  message.success($t('page.personalSetting.helperConfig.text2'));
}

// 删除
function handleDelete(id: string | number) {
  dialog.warning({
    title: $t('page.personalSetting.im.prompt'),
    content: $t('page.personalSetting.helperConfig.text15'),
    positiveText: '确定',
    negativeText: '取消',
    onPositiveClick: async () => {
      if (id === undefined || id === null || id === '') {
        message.error($t('page.personalSetting.helperConfig.text3'));
        return;
      }
      try {
        await fetchDeleteHelper(id);
        message.success($t('page.personalSetting.helperConfig.text4'));
        await loadHelperList();
      } catch (error) {
        console.error('删除失败', error);
        message.error($t('page.personalSetting.helperConfig.text5'));
      }
    }
  });
}

// 重置表单数据 【对齐来源: 旧tr helperConfig.vue add()方法 formData初始化】
function resetFormData() {
  formData.imAssistantSettingId = undefined;
  formData.name = '';
  formData.isNoLogin = '1';
  formData.isHistory = '1';
  formData.originMarking = '';
  formData.help = '';
  formData.backgroundImageType = 0;
  formData.backgroundImage = '';
  formData.backgroundColour = '';
  formData.leftBubbleColour = '';
  formData.leftBubbleCharacters = '';
  formData.rightBubbleColour = '';
  formData.rightBubbleCharacters = '';
  formData.logoImageAddress = '';
  formData.robotImageAddress = '';
  formData.isOpenColumn = '1';
  formData.columnId = ''; // 【对齐】旧tr用空字符串
  formData.selectedAppName = '';
  formData.selectedApp = [];
  formData.receptionList = [
    {
      type: 1,
      userId: '',
      userName: '',
      deptId: '',
      deptName: '',
      flowId: '',
      flowName: ''
      // 【对齐】旧tr中flowList为undefined，不显式定义
    }
  ];
}

// 取消 【对齐来源: 旧tr helperConfig.vue onCancel】
function handleCancel() {
  formData.imAssistantSettingId = undefined;
  formData.name = '';
  formData.isNoLogin = '1';
  formData.isHistory = '1';
  formData.originMarking = '';
  formData.help = '';
  formData.backgroundImageType = 0;
  formData.backgroundImage = '';
  formData.backgroundColour = '';
  formData.leftBubbleColour = '';
  formData.leftBubbleCharacters = '';
  formData.rightBubbleColour = '';
  formData.rightBubbleCharacters = '';
  formData.logoImageAddress = '';
  formData.robotImageAddress = '';
  formData.isOpenColumn = '1';
  formData.columnId = '';
  formData.selectedAppName = '';
  formData.selectedApp = [];
  formData.receptionList = [
    {
      type: 1,
      userId: '',
      userName: '',
      deptId: '',
      deptName: '',
      flowId: '',
      flowName: ''
    }
  ];
  modalVisible.value = false;
}

// 保存 【对齐来源: 旧tr helperConfig.vue onSave】
async function handleSave() {
  if (!formData.name) {
    message.warning($t('page.personalSetting.systemBackend.namePlaceholder'));
    return;
  }
  submitLoading.value = true;
  try {
    // 本页是 imAssistantSetting（小助手/智能助手配置）的唯一维护入口。
    // 旧tr 前端对 backgroundColour/selectedApp/receptionList 做 JSON.stringify，
    // 这里不沿用——统一以原始值提交，避免同一后端字段出现「字符串」与「对象」两种格式。
    // 运行时由 SmartAssistant.vue 通过 GET /fe/im/assistant/setting 读取。
    const params: Record<string, any> = {
      backgroundImageType: formData.backgroundImageType,
      backgroundImage: formData.backgroundImage,
      backgroundColour: formData.backgroundColour,
      leftBubbleColour: formData.leftBubbleColour,
      leftBubbleCharacters: formData.leftBubbleCharacters,
      rightBubbleColour: formData.rightBubbleColour,
      rightBubbleCharacters: formData.rightBubbleCharacters,
      logoImageAddress: formData.logoImageAddress,
      robotImageAddress: formData.robotImageAddress,
      isNoLogin: formData.isNoLogin,
      isHistory: formData.isHistory,
      isOpenColumn: formData.isOpenColumn,
      columnId: formData.columnId,
      originMarking: formData.originMarking,
      name: formData.name,
      selectedAppName: formData.selectedAppName,
      selectedApp: formData.selectedApp,
      help: formData.help,
      receptionList: formData.receptionList
    };
    if (formData.imAssistantSettingId) {
      params.imAssistantSettingId = formData.imAssistantSettingId;
    }
    await fetchSaveHelper(params);
    modalVisible.value = false;
    message.success($t('page.personalSetting.helperConfig.text6'));
    await loadHelperList();
  } catch (error) {
    console.error('保存失败', error);
    message.error($t('page.personalSetting.helperConfig.text7'));
  } finally {
    submitLoading.value = false;
  }
}

// 添加接待设置 【对齐来源: 旧tr helperConfig.vue addReception】
function addReception(index: number) {
  formData.receptionList.splice(index + 1, 0, {
    type: 1,
    userId: '',
    userName: '',
    deptId: '',
    deptName: '',
    flowId: '',
    flowName: ''
    // 【对齐】旧tr中flowList为undefined，不显式定义
  });
}

// 删除接待设置
function deleteReception(index: number) {
  formData.receptionList.splice(index, 1);
}

// 打开部门选择器
function openDeptSelector(index: number) {
  selectIndex.value = index;
  deptSelectorVisible.value = true;
}

// 打开流程选择器 【对齐来源: 旧tr helperConfig.vue getFlow】
function openFlowSelector(index: number) {
  selectIndex.value = index;
  flowSelectorVisible.value = true;
}

// 部门选择回调
function onDeptSelect(depts: any[]) {
  if (depts && depts.length > 0) {
    const titles = depts.map((d: any) => d.title || d.name).join('、');
    const ids = depts.map((d: any) => d.key || d.id).join(',');
    formData.receptionList[selectIndex.value].deptName = titles;
    formData.receptionList[selectIndex.value].deptId = ids;
  }
  deptSelectorVisible.value = false;
}

// 流程选择回调 【对齐来源: 旧tr helperConfig.vue selectFlow】
function onFlowSelect(flows: any[]) {
  if (flows && flows.length > 0) {
    const names = flows.map((f: any) => f.name).join(',');
    formData.receptionList[selectIndex.value].flowName = names;
    formData.receptionList[selectIndex.value].flowList = flows;
  }
  flowSelectorVisible.value = false;
}

// 打开用户选择器 【对齐来源: 旧tr helperConfig.vue setUser】
function openUserSelector(index: number) {
  selectIndex.value = index;
  userSelectorRef.value?.show();
}

// 用户选择回调
function handleUserSelected(users: any[]) {
  if (users && users.length > 0) {
    const names = users.map((u: any) => u.name).join('、');
    const ids = users.map((u: any) => u.id).join(',');
    formData.receptionList[selectIndex.value].userName = names;
    formData.receptionList[selectIndex.value].userId = ids;
  }
}

// 打开应用选择器
function openAppSelector() {
  appSelectorVisible.value = true;
}

// 应用选择回调 【对齐来源: 旧tr helperConfig.vue apptusr】
function onAppSelect(apps: any[]) {
  if (apps && apps.length > 0) {
    // 【对齐】旧tr使用逗号分隔应用名称
    const names = apps.map((a: any) => a.appName || a.name).join(',');
    const list = apps.map((a: any) => ({
      id: a.id,
      name: a.appName || a.name,
      webIcon: a.webIcon,
      appNoun: a.appNoun,
      num: a.num
    }));
    formData.selectedAppName = names;
    formData.selectedApp = list;
  }
  appSelectorVisible.value = false;
}

// 图片上传（NUpload custom-request 签名）
async function handleImageUpload(options: { file: UploadFileInfo }, type: string) {
  const file = options?.file?.file as File | undefined;
  if (!file) {
    message.error($t('page.personalSetting.helperConfig.text8'));
    return;
  }
  // 验证文件类型
  const isJpgOrPng = file.type === 'image/jpeg' || file.type === 'image/png';
  if (!isJpgOrPng) {
    message.error($t('page.personalSetting.helperConfig.text9'));
    return;
  }
  // 验证文件大小（250KB）
  const isLt250k = file.size / 1024 / 1024 < 0.26;
  if (!isLt250k) {
    message.error($t('page.personalSetting.helperConfig.text10'));
    return;
  }
  uploadLoading.value = true;
  try {
    const res: any = await fetchUploadFile(file);
    // 兼容 request 的两种返回形态：{ data: Oss } 与直接 Oss
    const uploadedUrl: string = res?.data?.url || res?.url || '';
    if (!uploadedUrl) {
      throw new Error('上传返回格式错误：未取到文件地址');
    }
    if (type === 'backgroundImage') {
      formData.backgroundImage = uploadedUrl;
    } else if (type === 'logoImageAddress') {
      formData.logoImageAddress = uploadedUrl;
    } else if (type === 'robotImageAddress') {
      formData.robotImageAddress = uploadedUrl;
    }
    message.success($t('page.personalSetting.helperConfig.text11'));
  } catch (error) {
    console.error('上传失败', error);
    message.error($t('page.personalSetting.helperConfig.text12'));
  } finally {
    uploadLoading.value = false;
  }
}

// 删除上传图片
function deleteImage(type: string) {
  if (type === 'backgroundImage') {
    formData.backgroundImage = '';
  } else if (type === 'logoImageAddress') {
    formData.logoImageAddress = '';
  } else if (type === 'robotImageAddress') {
    formData.robotImageAddress = '';
  }
}

// 预览图片
function previewImage(url: string) {
  if (url) {
    window.open(url, '_blank');
  }
}

// 分页变化（前端分页，切片由 pagedHelperList 计算，无需重新请求后端）
function handlePageChange(page: number) {
  pagination.pageNo = page;
}

function handlePageSizeChange(pageSize: number) {
  pagination.pageSize = pageSize;
  pagination.pageNo = 1;
}

// 栏目筛选
function filterColumnOption(input: string, option: any) {
  return option.label?.toLowerCase().includes(input.toLowerCase());
}

// ========== 生命周期 ==========

onMounted(() => {
  loadColumnList();
  loadHelperList();
});
</script>

<template>
  <NCard :title="$t('page.personalSetting.helperConfig.text1')" :bordered="false" class="helper-config-card">
    <NSpin :show="loading">
      <!-- 操作按钮 -->
      <div class="action-bar">
        <NButton type="primary" @click="handleAdd">
          <template #icon>
            <NIcon aria-hidden="true"><AddCircleOutline /></NIcon>
          </template>
          新建
        </NButton>
      </div>

      <!-- 数据列表 -->
      <NDataTable :columns="columns" :data="pagedHelperList" :pagination="false" :bordered="false" striped>
        <template #action="{ row }">
          <NSpace>
            <NTooltip>
              <template #trigger>
                <NButton text type="primary" @click="handleView(row)">查看</NButton>
              </template>
              在新窗口查看小助手
            </NTooltip>
            <NDivider vertical />
            <NTooltip>
              <template #trigger>
                <NButton text type="primary" @click="handleCopyUrl(row)">复制URL</NButton>
              </template>
              复制小助手访问链接
            </NTooltip>
            <NDivider vertical />
            <NTooltip>
              <template #trigger>
                <NButton text type="primary" @click="handleEdit(row)">编辑</NButton>
              </template>
              编辑小助手配置
            </NTooltip>
            <NDivider vertical />
            <NPopconfirm @positive-click="handleDelete(row.imAssistantSettingId)">
              <template #trigger>
                <NButton text type="error">删除</NButton>
              </template>
              <template #default><span>确定删除该小助手配置吗？</span></template>
            </NPopconfirm>
          </NSpace>
        </template>
      </NDataTable>

      <!-- 分页 -->
      <div class="pagination-wrapper">
        <NPagination
          v-model:page="pagination.pageNo"
          v-model:page-size="pagination.pageSize"
          :item-count="pagination.total"
          :page-sizes="[20, 30, 40]"
          :show-size-picker="true"
          :show-quick-jumper="true"
          @update:page="handlePageChange"
          @update:page-size="handlePageSizeChange"
        >
          <template #prefix="{ itemCount }">共 {{ pagination.total }} 条</template>
        </NPagination>
      </div>
    </NSpin>

    <!-- 编辑弹窗 -->
    <NModal
      v-model:show="modalVisible"
      preset="card"
      title="小助手配置"
      style="width: 900px; max-width: 90vw"
      :mask-closable="false"
    >
      <NSpin :show="submitLoading">
        <!-- 第一行：基础信息 -->
        <NGrid :cols="4" :x-gap="16" :y-gap="12" class="form-row">
          <NGi>
            <NFormItem label="名称">
              <NInput v-model:value="formData.name" placeholder="输入名称" clearable />
            </NFormItem>
          </NGi>
          <NGi>
            <NFormItem label="免登录">
              <NSwitch v-model:value="formData.isNoLogin" checked-value="1" unchecked-value="0" />
            </NFormItem>
          </NGi>
          <NGi>
            <NFormItem label="历史输入">
              <NSwitch v-model:value="formData.isHistory" checked-value="1" unchecked-value="0" />
            </NFormItem>
          </NGi>
          <NGi>
            <NFormItem label="来源标记">
              <NInput v-model:value="formData.originMarking" placeholder="输入来源标记" clearable />
            </NFormItem>
          </NGi>
        </NGrid>

        <!-- 使用帮助URL -->
        <NGrid :cols="1" :x-gap="16" :y-gap="12" class="form-row">
          <NGi>
            <NFormItem label="使用帮助URL">
              <NInput v-model:value="formData.help" placeholder="输入使用帮助URL" clearable />
            </NFormItem>
          </NGi>
        </NGrid>

        <NDivider />

        <!-- 人工接待设置 -->
        <div class="section-title">人工接待设置</div>
        <div v-for="(item, index) in formData.receptionList" :key="index" class="reception-item">
          <NGrid :cols="5" :x-gap="12" :y-gap="12">
            <NGi :span="1">
              <NFormItem label="类型">
                <NSelect v-model:value="item.type" :options="receptionTypeOptions" placeholder="选择类型" />
              </NFormItem>
            </NGi>
            <NGi :span="2">
              <NFormItem label="选择">
                <NInput
                  v-if="item.type === 1"
                  :value="item.deptName"
                  placeholder="点击选择部门"
                  readonly
                  @click="openDeptSelector(index)"
                />
                <NInput
                  v-else
                  :value="item.flowName"
                  placeholder="点击选择业务"
                  readonly
                  @click="openFlowSelector(index)"
                />
              </NFormItem>
            </NGi>
            <NGi :span="1">
              <NFormItem label="接待人">
                <NInput :value="item.userName" placeholder="点击选择接待人" readonly @click="openUserSelector(index)" />
              </NFormItem>
            </NGi>
            <NGi :span="1">
              <NSpace style="margin-top: 24px">
                <NTooltip>
                  <template #trigger>
                    <NButton text type="primary" @click="addReception(index)">
                      <NIcon aria-hidden="true"><AddCircleOutline /></NIcon>
                    </NButton>
                  </template>
                  添加接待设置
                </NTooltip>
                <NTooltip v-if="formData.receptionList.length > 1">
                  <template #trigger>
                    <NButton text type="error" @click="deleteReception(index)">
                      <NIcon aria-hidden="true"><RemoveCircleOutline /></NIcon>
                    </NButton>
                  </template>
                  删除接待设置
                </NTooltip>
              </NSpace>
            </NGi>
          </NGrid>
          <div class="reception-hint">
            当
            <NTag size="small" type="info">{{ item.type === 1 ? '部门' : '业务' }}</NTag>
            等于
            <NTag size="small" type="success">
              {{ item.type === 1 ? item.deptName || '未选择' : item.flowName || '未选择' }}
            </NTag>
            时，由
            <NTag size="small" type="warning">{{ item.userName || '未选择' }}</NTag>
            接待
          </div>
        </div>

        <NDivider />

        <!-- 背景设置 -->
        <div class="section-title">背景设置</div>
        <NGrid :cols="3" :x-gap="16" :y-gap="12" class="form-row">
          <NGi>
            <NFormItem label="背景类型">
              <NSelect v-model:value="formData.backgroundImageType" :options="backgroundTypeOptions" />
            </NFormItem>
          </NGi>
          <NGi v-if="formData.backgroundImageType === 0">
            <NFormItem label="背景颜色">
              <NColorPicker
                v-model:value="formData.backgroundColour"
                :swatches="predefineColors"
                :show-alpha="true"
                :modes="['hex', 'rgb', 'hsl']"
              />
            </NFormItem>
          </NGi>
          <NGi v-if="formData.backgroundImageType === 1" :span="2">
            <NFormItem label="背景图片">
              <NSpace>
                <div v-if="formData.backgroundImage" class="upload-preview">
                  <img :src="formData.backgroundImage" alt="背景图片" />
                  <div class="preview-mask">
                    <NButton text @click="previewImage(formData.backgroundImage)">
                      <NIcon aria-hidden="true"><EyeOutline /></NIcon>
                    </NButton>
                    <NButton text type="error" @click="deleteImage('backgroundImage')">
                      <NIcon aria-hidden="true"><TrashOutline /></NIcon>
                    </NButton>
                  </div>
                </div>
                <NUpload
                  v-else
                  :max="1"
                  :show-file-list="false"
                  accept="image/png,image/jpeg"
                  :custom-request="(opt: any) => handleImageUpload(opt, 'backgroundImage')"
                >
                  <NButton :loading="uploadLoading">
                    <template #icon>
                      <NIcon aria-hidden="true"><AddCircleOutline /></NIcon>
                    </template>
                    上传图片
                  </NButton>
                </NUpload>
              </NSpace>
            </NFormItem>
          </NGi>
        </NGrid>

        <NDivider />

        <!-- 选择应用与栏目 -->
        <div class="section-title">应用与栏目设置</div>
        <NGrid :cols="3" :x-gap="16" :y-gap="12" class="form-row">
          <NGi>
            <NFormItem label="选择应用">
              <NInput
                :value="formData.selectedAppName"
                placeholder="点击选择应用（可多选）"
                readonly
                @click="openAppSelector"
              />
            </NFormItem>
          </NGi>
          <NGi>
            <NFormItem label="开启栏目">
              <NSwitch v-model:value="formData.isOpenColumn" checked-value="1" unchecked-value="0" />
            </NFormItem>
          </NGi>
          <NGi>
            <NFormItem label="选择栏目">
              <NSelect
                v-model:value="formData.columnId"
                :options="columnList.map(c => ({ label: c.name, value: c.id }))"
                placeholder="请选择"
                clearable
                filterable
                :filter="filterColumnOption"
              />
            </NFormItem>
          </NGi>
        </NGrid>

        <NDivider />

        <!-- 气泡样式设置 -->
        <div class="section-title">气泡样式设置</div>
        <NGrid :cols="4" :x-gap="24" :y-gap="12" class="form-row bubble-row">
          <NGi>
            <NFormItem label="左边气泡颜色">
              <NColorPicker
                v-model:value="formData.leftBubbleColour"
                :swatches="predefineColors"
                :show-alpha="true"
                :modes="['hex', 'rgb', 'hsl']"
              />
            </NFormItem>
          </NGi>
          <NGi>
            <NFormItem label="左边文字颜色">
              <NColorPicker
                v-model:value="formData.leftBubbleCharacters"
                :swatches="predefineColors"
                :show-alpha="true"
                :modes="['hex', 'rgb', 'hsl']"
              />
            </NFormItem>
          </NGi>
          <NGi>
            <NFormItem label="右边气泡颜色">
              <NColorPicker
                v-model:value="formData.rightBubbleColour"
                :swatches="predefineColors"
                :show-alpha="true"
                :modes="['hex', 'rgb', 'hsl']"
              />
            </NFormItem>
          </NGi>
          <NGi>
            <NFormItem label="右边文字颜色">
              <NColorPicker
                v-model:value="formData.rightBubbleCharacters"
                :swatches="predefineColors"
                :show-alpha="true"
                :modes="['hex', 'rgb', 'hsl']"
              />
            </NFormItem>
          </NGi>
        </NGrid>

        <NDivider />

        <!-- 图标设置 -->
        <div class="section-title">图标设置</div>
        <NGrid :cols="2" :x-gap="48" :y-gap="12" class="form-row">
          <NGi>
            <NFormItem label="Logo图标">
              <NSpace>
                <div v-if="formData.logoImageAddress" class="upload-preview">
                  <img :src="formData.logoImageAddress" alt="Logo图标" />
                  <div class="preview-mask">
                    <NButton text @click="previewImage(formData.logoImageAddress)">
                      <NIcon aria-hidden="true"><EyeOutline /></NIcon>
                    </NButton>
                    <NButton text type="error" @click="deleteImage('logoImageAddress')">
                      <NIcon aria-hidden="true"><TrashOutline /></NIcon>
                    </NButton>
                  </div>
                </div>
                <NUpload
                  v-else
                  :max="1"
                  :show-file-list="false"
                  accept="image/png,image/jpeg"
                  :custom-request="(opt: any) => handleImageUpload(opt, 'logoImageAddress')"
                >
                  <NButton :loading="uploadLoading">
                    <template #icon>
                      <NIcon aria-hidden="true"><AddCircleOutline /></NIcon>
                    </template>
                    上传Logo
                  </NButton>
                </NUpload>
              </NSpace>
            </NFormItem>
          </NGi>
          <NGi>
            <NFormItem label="机器人图标">
              <NSpace>
                <div v-if="formData.robotImageAddress" class="upload-preview">
                  <img :src="formData.robotImageAddress" alt="机器人图标" />
                  <div class="preview-mask">
                    <NButton text @click="previewImage(formData.robotImageAddress)">
                      <NIcon aria-hidden="true"><EyeOutline /></NIcon>
                    </NButton>
                    <NButton text type="error" @click="deleteImage('robotImageAddress')">
                      <NIcon aria-hidden="true"><TrashOutline /></NIcon>
                    </NButton>
                  </div>
                </div>
                <NUpload
                  v-else
                  :max="1"
                  :show-file-list="false"
                  accept="image/png,image/jpeg"
                  :custom-request="(opt: any) => handleImageUpload(opt, 'robotImageAddress')"
                >
                  <NButton :loading="uploadLoading">
                    <template #icon>
                      <NIcon aria-hidden="true"><AddCircleOutline /></NIcon>
                    </template>
                    上传图标
                  </NButton>
                </NUpload>
              </NSpace>
            </NFormItem>
          </NGi>
        </NGrid>

        <!-- 弹窗操作按钮 -->
        <div class="modal-footer">
          <NSpace justify="end">
            <NButton @click="handleCancel">取消</NButton>
            <NButton type="primary" :loading="submitLoading" @click="handleSave">保存</NButton>
          </NSpace>
        </div>
      </NSpin>
    </NModal>

    <!-- 用户选择器 -->
    <UserSelector ref="userSelectorRef" :limit="0" @confirm="handleUserSelected" />

    <!-- 部门选择器 -->
    <DeptSelectorModal v-model:visible="deptSelectorVisible" @confirm="onDeptSelect" />

    <!-- 应用选择器 -->
    <AppSelector
      :visible="appSelectorVisible"
      @update:visible="(val: boolean) => (appSelectorVisible = val)"
      @confirm="onAppSelect"
    />

    <!-- 流程选择器 【对齐来源: 旧tr helperConfig.vue flowSelector】 -->
    <FlowSelectorModal v-model:visible="flowSelectorVisible" @confirm="onFlowSelect" />
  </NCard>
</template>

<style scoped>
.helper-config-card {
  max-width: 100%;
}

.action-bar {
  margin-bottom: 16px;
}

.pagination-wrapper {
  margin-top: 16px;
  display: flex;
  justify-content: flex-end;
}

.section-title {
  font-size: 14px;
  font-weight: 600;
  color: var(--n-text-color);
  margin-bottom: 12px;
}

.form-row {
  margin-bottom: 8px;
}

.reception-item {
  padding: 12px;
  background: var(--hover-bg-color);
  border-radius: 8px;
  margin-bottom: 12px;
}

.reception-hint {
  font-size: 12px;
  color: var(--n-text-color-3);
  margin-top: 8px;
  display: flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
}

.bubble-row {
  align-items: flex-end;
}

.upload-preview {
  position: relative;
  width: 80px;
  height: 80px;
  border-radius: 8px;
  overflow: hidden;
  border: 1px dashed var(--n-border-color);
}

.upload-preview img {
  width: 100%;
  height: 100%;
  object-fit: cover;
}

.preview-mask {
  position: absolute;
  top: 0;
  left: 0;
  width: 100%;
  height: 100%;
  background: rgba(0, 0, 0, 0.5);
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
  opacity: 0;
  transition: opacity 0.3s;
}

.upload-preview:hover .preview-mask {
  opacity: 1;
}

.modal-footer {
  margin-top: 24px;
  padding-top: 16px;
  border-top: 1px solid var(--n-border-color);
}
</style>
