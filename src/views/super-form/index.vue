<script setup lang="ts">
import { computed, h, onActivated, onMounted, ref } from 'vue';
import { useRouter } from 'vue-router';
import {
  NButton,
  NCard,
  NDataTable,
  NEllipsis,
  NForm,
  NFormItem,
  NInput,
  NModal,
  NPopconfirm,
  NRadioButton,
  NRadioGroup,
  NSelect,
  NSpace,
  NSwitch,
  useMessage
} from 'naive-ui';
import type { DataTableColumns } from 'naive-ui';
import {
  fetchAvueConfigOptions,
  fetchCreateSuperForm,
  fetchDeleteSuperForm,
  fetchFormDesignOptions,
  fetchFormFields,
  fetchSuperFormDetail,
  fetchSuperFormPage,
  fetchUpdateSuperForm
} from '@/service/api/superForm';
import { fetchGetUserListByIds } from '@/service/api/system/user';
import type { AvueConfigOption, FormDesignOption, FormFieldOption, SuperFormConfig } from '@/types/api/super-form';
import UserSelector from '@/views/design/components/UserSelector/index.vue';
import { useAiPageBridge } from '@/views/_business/ai/embed/pageBridge';

defineOptions({ name: 'SuperFormConfig' });

const message = useMessage();
const router = useRouter();

// 列表数据
const loading = ref(false);
const tableData = ref<SuperFormConfig[]>([]);
const total = ref(0);
const hasError = ref(false);
const errorMsg = ref('');
const pageNum = ref(1);
const pageSize = ref(10);
const searchName = ref('');

let isLoadingLocked = false;

async function loadData() {
  if (isLoadingLocked) return;
  isLoadingLocked = true;
  loading.value = true;
  hasError.value = false;
  errorMsg.value = '';

  const safetyTimer = window.setTimeout(() => {
    if (loading.value) {
      loading.value = false;
      hasError.value = true;
      errorMsg.value = '请求超时，请点击刷新重试';
    }
  }, 10000);

  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), 8000);

  try {
    const result = await fetchSuperFormPage({
      pageNum: pageNum.value,
      pageSize: pageSize.value,
      configName: searchName.value || undefined
    });

    clearTimeout(timeoutId);
    clearTimeout(safetyTimer);

    if (result.error) {
      hasError.value = true;
      errorMsg.value = result.error.message || '查询失败';
      message.error(errorMsg.value);
      return;
    }

    const payload = result.data;
    tableData.value = Array.isArray(payload?.rows) ? payload.rows : [];
    total.value = payload?.total ?? 0;
  } catch (e: any) {
    clearTimeout(timeoutId);
    clearTimeout(safetyTimer);
    if (e?.name === 'AbortError') {
      hasError.value = true;
      errorMsg.value = '请求超时，请点击刷新重试';
    } else {
      hasError.value = true;
      errorMsg.value = e?.message || '请求异常';
    }
  } finally {
    loading.value = false;
    isLoadingLocked = false;
  }
}

function handleSearch() {
  pageNum.value = 1;
  isLoadingLocked = false;
  loadData();
}
function handlePageChange(page: number) {
  pageNum.value = page;
  isLoadingLocked = false;
  loadData();
}
function handlePageSizeChange(size: number) {
  pageSize.value = size;
  pageNum.value = 1;
  isLoadingLocked = false;
  loadData();
}

// 下拉数据源
const formOptions = ref<{ label: string; value: number }[]>([]);
const formMap = ref<Record<string, string>>({});
const tableOptions = ref<{ label: string; value: string }[]>([]);
const tableMap = ref<Record<string, string>>({});
const fieldOptions = ref<{ label: string; value: string }[]>([]);
const fieldMap = ref<Record<string, string>>({});

// 绑定业务：固定枚举（前端静态下拉，落库业务类型编码）
const businessOptions = [
  { label: '任务', value: 'task' },
  { label: '日程', value: 'schedule' },
  { label: '目标', value: 'goal' },
  { label: '信息文章', value: 'info' }
];
const businessMap: Record<string, string> = {
  task: '任务',
  schedule: '日程',
  goal: '目标',
  info: '信息文章'
};

async function loadSelectSources() {
  const [formRes, tableRes] = await Promise.all([fetchFormDesignOptions(), fetchAvueConfigOptions()]);
  if (!formRes.error && Array.isArray(formRes.data)) {
    formOptions.value = formRes.data.map((item: FormDesignOption) => ({
      label: item.formName || String(item.formId),
      value: Number(item.formId)
    }));
    formMap.value = {};
    formRes.data.forEach((item: FormDesignOption) => {
      formMap.value[String(item.formId)] = item.formName || String(item.formId);
    });
  }
  if (!tableRes.error && Array.isArray(tableRes.data?.rows)) {
    tableOptions.value = tableRes.data.rows.map((item: AvueConfigOption) => ({
      label: item.configName || String(item.id),
      value: String(item.id)
    }));
    tableMap.value = {};
    tableRes.data.rows.forEach((item: AvueConfigOption) => {
      tableMap.value[String(item.id)] = item.configName || String(item.id);
    });
  }
}

/** 20261114-chenweihua：字段请求序号，快速切换主表表单时只认最后一次请求的结果 */
let fieldRequestId = 0;

async function loadFields(formId: number | null) {
  fieldRequestId += 1;
  const requestId = fieldRequestId;
  fieldOptions.value = [];
  fieldMap.value = {};
  if (formId === null || formId === undefined) return;
  const res = await fetchFormFields(formId);
  // 旧请求晚于新请求返回时丢弃，避免把上一个表单的字段覆盖回来
  if (requestId !== fieldRequestId) return;
  if (!res.error && Array.isArray(res.data)) {
    fieldOptions.value = res.data.map((item: FormFieldOption) => ({
      label: item.fieldName || item.fieldId || String(item.fieldId),
      value: item.fieldName || item.fieldId || ''
    }));
    fieldMap.value = {};
    res.data.forEach((item: FormFieldOption) => {
      const key = item.fieldName || item.fieldId || '';
      fieldMap.value[key] = item.fieldName || item.fieldId || key;
    });
  }
}

// 抽屉：新增 / 编辑
const drawerVisible = ref(false);
const drawerLoading = ref(false);
const isEdit = ref(false);
const formModel = ref({
  id: '',
  configName: '',
  mainFormId: null as number | null,
  titleField: null as string | null,
  collapseField: [] as string[],
  // 20261108-chenweihua：搜索字段 / 列表字段与折叠字段同源（都取自主表表单的控件标题），
  // 但作用面不同：折叠字段决定详情页主表表单哪些字段默认收起，
  // 搜索字段决定实例列表页除「标题」外还有哪些筛选项，列表字段决定实例列表页除「标题」外还有哪些列。
  searchField: [] as string[],
  listField: [] as string[],
  tableId: [] as string[],
  bindBusiness: [] as string[],
  // 20261108-chenweihua：协作相关的四项（浏览器批注）
  // showTitle    详情页顶部标题栏是否显示（默认开）
  // commentEnabled 是否开启评论（默认开）
  // commentTags  评论标签：发表评论时的下拉选项
  // defaultOwner / defaultCollaborator  默认负责人与协作人（新建实例时带入）
  showTitle: '1',
  commentEnabled: '1',
  commentTags: [] as string[],
  defaultOwner: '',
  defaultCollaborator: [] as string[],
  status: '0'
});

/** 人员选择器返回的条目 */
interface SelectedUser {
  id: string | number;
  name: string;
  photo?: string;
}

/** 已选负责人 / 协作人（显示名与 ID 都要留：只存 ID 的话页面没法显示姓名） */
const selectedOwner = ref<SelectedUser[]>([]);
const selectedCollaborators = ref<SelectedUser[]>([]);
const ownerSelectorRef = ref<InstanceType<typeof UserSelector> | null>(null);
const collaboratorSelectorRef = ref<InstanceType<typeof UserSelector> | null>(null);

function onOwnerConfirm(users: SelectedUser[]) {
  selectedOwner.value = users;
  formModel.value.defaultOwner = users.length ? String(users[0].id) : '';
}

function onCollaboratorConfirm(users: SelectedUser[]) {
  selectedCollaborators.value = users;
  formModel.value.defaultCollaborator = users.map(user => String(user.id));
}

/** 开关值与后端字段的映射：后端存 '1'/'0'，开关用 boolean */
const showTitleOn = computed(() => formModel.value.showTitle !== '0');
const commentEnabledOn = computed(() => formModel.value.commentEnabled !== '0');

function onShowTitleChange(value: boolean) {
  formModel.value.showTitle = value ? '1' : '0';
}

function onCommentEnabledChange(value: boolean) {
  formModel.value.commentEnabled = value ? '1' : '0';
}

function onCommentTagsChange(tags: string[]) {
  formModel.value.commentTags = tags;
}

/** 负责人显示名（没选时提示「默认是新建人」） */
const ownerText = computed(() => selectedOwner.value.map(user => user.name).join('、'));

/** 协作人显示名 */
const collaboratorText = computed(() => selectedCollaborators.value.map(user => user.name).join('、'));

function openOwnerSelector() {
  ownerSelectorRef.value?.show(selectedOwner.value);
}

function openCollaboratorSelector() {
  collaboratorSelectorRef.value?.show(selectedCollaborators.value);
}

/** 取消选择：保留原值（取消等同于没改） */
function onOwnerCancel() {
  // 取消不改动已选值
}

function onCollaboratorCancel() {
  // 取消不改动已选值
}

function resetForm() {
  formModel.value = {
    id: '',
    configName: '',
    mainFormId: null,
    titleField: null,
    collapseField: [],
    searchField: [],
    listField: [],
    tableId: [],
    bindBusiness: [],
    showTitle: '1',
    commentEnabled: '1',
    commentTags: [],
    defaultOwner: '',
    defaultCollaborator: [],
    status: '0'
  };
  fieldOptions.value = [];
  fieldMap.value = {};
  selectedOwner.value = [];
  selectedCollaborators.value = [];
}

/**
 * 20261114-chenweihua：新建配置时默认选中表单列表的第一项，并加载它的字段下拉。
 * <p>
 * 主表表单已恢复为可见可选的表单项，这里只提供一个顺手可用的默认值，
 * 用户可以在弹框里切换；编辑不走这段，仍用配置自身绑定的主表表单。
 */
async function fillDefaultMainForm() {
  if (formOptions.value.length === 0) {
    await loadSelectSources();
  }
  const first = formOptions.value[0];
  if (!first) return;
  formModel.value.mainFormId = first.value;
  await loadFields(first.value);
}

/**
 * 20261114-chenweihua：切换主表表单后重新加载字段下拉。
 * 标题字段、折叠字段、搜索字段、列表字段的候选项全部来自主表表单，
 * 换表单后旧选项已经失效，必须清空，否则会把别的表单的字段名提交上去。
 */
async function onMainFormChange(formId: number | null) {
  formModel.value.mainFormId = formId;
  formModel.value.titleField = null;
  formModel.value.collapseField = [];
  formModel.value.searchField = [];
  formModel.value.listField = [];
  await loadFields(formId);
}

async function handleAdd() {
  isEdit.value = false;
  resetForm();
  await fillDefaultMainForm();
  drawerVisible.value = true;
}

async function handleEdit(row: SuperFormConfig) {
  isEdit.value = true;
  resetForm();
  const detailRes = await fetchSuperFormDetail(row.id as string);
  const data = detailRes.error ? row : detailRes.data;
  formModel.value = {
    id: data.id ?? '',
    configName: data.configName ?? '',
    mainFormId: data.mainFormId !== null && data.mainFormId !== undefined ? Number(data.mainFormId) : null,
    titleField: data.titleField ?? null,
    collapseField: String(data.collapseField ?? '')
      .split(',')
      .filter(Boolean),
    searchField: String(data.searchField ?? '')
      .split(',')
      .filter(Boolean),
    listField: String(data.listField ?? '')
      .split(',')
      .filter(Boolean),
    tableId: String(data.tableId ?? '')
      .split(',')
      .filter(Boolean),
    bindBusiness: String(data.bindBusiness ?? '')
      .split(',')
      .filter(Boolean),
    showTitle: data.showTitle ?? '1',
    commentEnabled: data.commentEnabled ?? '1',
    commentTags: String(data.commentTags ?? '')
      .split(',')
      .filter(Boolean),
    defaultOwner: data.defaultOwner ?? '',
    defaultCollaborator: String(data.defaultCollaborator ?? '')
      .split(',')
      .filter(Boolean),
    status: data.status ?? '0'
  };
  // 20261217-chenweihua：配置里只存人员 ID（default_owner / default_collaborator 都是 varchar），
  // 原来直接拿 ID 当显示名，编辑时这两栏就成了一串雪花 ID。这里按 ID 批量回查姓名再回填，
  // 与加载表单字段并行发请求，不给弹框增加等待。
  const ownerIds = data.defaultOwner ? [String(data.defaultOwner)] : [];
  const collaboratorIds = formModel.value.defaultCollaborator.map(String);
  const [nameMap] = await Promise.all([
    loadUserNames([...ownerIds, ...collaboratorIds]),
    loadFields(data.mainFormId ?? null)
  ]);
  selectedOwner.value = ownerIds.map(id => ({ id, name: nameMap.get(id) || id }));
  selectedCollaborators.value = collaboratorIds.map(id => ({ id, name: nameMap.get(id) || id }));
  drawerVisible.value = true;
}

/**
 * 按用户 ID 批量取显示名（编辑回显用）。
 * <p>
 * 负责人 + 协作人合成一份 ID 去重后一次查完，比逐个查少发请求。
 * ID 一律以字符串传：接口按重复参数 userIds=1&userIds=2 收，雪花 ID 转 number 会丢末位精度；
 * 回包同理（全局 Number→String 序列化），两边都是字符串，比对才对得上。
 * 查不到（用户已注销、接口异常）就退回用 ID 当显示名 —— 姓名只是回显，
 * 用户在选人组件里重选一次就被覆盖，不能因为取名失败而挡住弹框打开。
 */
async function loadUserNames(ids: string[]): Promise<Map<string, string>> {
  const map = new Map<string, string>();
  const uniq = [...new Set(ids.filter(Boolean))];
  if (uniq.length === 0) return map;
  try {
    const { data, error } = await fetchGetUserListByIds(uniq);
    if (error || !data) return map;
    for (const user of data) {
      const id = String(user.userId ?? '');
      if (id) map.set(id, user.nickName || user.userName || id);
    }
  } catch {
    // 取不到姓名不影响功能，保持按 ID 显示
  }
  return map;
}

async function handleSubmit() {
  if (!formModel.value.configName.trim()) {
    message.warning('请输入配置名称');
    return;
  }
  if (formModel.value.mainFormId === null) {
    message.warning('请选择主表表单');
    return;
  }
  if (formModel.value.tableId.length === 0) {
    message.warning('请选择表格');
    return;
  }
  drawerLoading.value = true;
  try {
    const payload = {
      configName: formModel.value.configName.trim(),
      mainFormId: formModel.value.mainFormId,
      titleField: formModel.value.titleField,
      collapseField: formModel.value.collapseField.join(','),
      searchField: formModel.value.searchField.join(','),
      listField: formModel.value.listField.join(','),
      tableId: formModel.value.tableId.join(','),
      bindBusiness: formModel.value.bindBusiness.join(','),
      showTitle: formModel.value.showTitle,
      commentEnabled: formModel.value.commentEnabled,
      commentTags: formModel.value.commentTags.join(','),
      defaultOwner: formModel.value.defaultOwner,
      defaultCollaborator: formModel.value.defaultCollaborator.join(','),
      status: formModel.value.status
    };
    const res = isEdit.value
      ? await fetchUpdateSuperForm({ ...payload, id: formModel.value.id })
      : await fetchCreateSuperForm(payload);
    if (res.error) {
      message.error(res.error.message || (isEdit.value ? '保存失败' : '新增失败'));
      return;
    }
    message.success(isEdit.value ? '保存成功' : '新增成功');
    drawerVisible.value = false;
    isLoadingLocked = false;
    await loadData();
  } finally {
    drawerLoading.value = false;
  }
}

// 删除
const deletingIds = ref<Set<string>>(new Set());
async function handleDelete(row: SuperFormConfig) {
  if (deletingIds.value.has(row.id as string)) return;
  deletingIds.value.add(row.id as string);
  try {
    const res = await fetchDeleteSuperForm([row.id as string]);
    if (res.error) {
      message.error(res.error.message || '删除失败');
      return;
    }
    message.success('删除成功');
    tableData.value = [];
    total.value = 0;
    isLoadingLocked = false;
    await loadData();
  } finally {
    deletingIds.value.delete(row.id as string);
  }
}

// 表格列
/** 跳到该配置下的实例列表（带 configId 过滤） */
function handleInstances(row: SuperFormConfig) {
  router.push({ path: '/super-form-instance/list', query: { configId: String(row.id) } });
}

const columns: DataTableColumns<SuperFormConfig> = [
  { title: '配置名称', key: 'configName', width: 180, ellipsis: { tooltip: true } },
  {
    title: '主表表单',
    key: 'mainFormId',
    width: 180,
    render: row => formMap.value[String(row.mainFormId)] || String(row.mainFormId ?? '')
  },
  {
    title: '标题字段',
    key: 'titleField',
    width: 140,
    render: row => fieldMap.value[row.titleField ?? ''] || row.titleField || ''
  },
  {
    title: '折叠字段',
    key: 'collapseField',
    width: 180,
    render: row => {
      const vals = String(row.collapseField ?? '')
        .split(',')
        .filter(Boolean);
      const text = vals.map(v => fieldMap.value[v] || v).join('、') || '—';
      return h(NEllipsis, { tooltip: { trigger: 'hover' }, style: 'max-width: 100%' }, { default: () => text });
    }
  },
  {
    title: '选择表格',
    key: 'tableId',
    width: 220,
    render: row => {
      const vals = String(row.tableId ?? '')
        .split(',')
        .filter(Boolean);
      return vals.map(v => tableMap.value[v] || v).join('、') || '—';
    }
  },
  {
    title: '绑定业务',
    key: 'bindBusiness',
    width: 160,
    render: row => {
      const vals = (row.bindBusiness || '').split(',').filter(Boolean);
      return vals.map(v => businessMap[v] || v).join('、') || '—';
    }
  },
  {
    title: '状态',
    key: 'status',
    width: 80,
    render: row => (row.status === '1' ? '停用' : '正常')
  },
  { title: '创建时间', key: 'createTime', width: 170 },
  {
    title: '操作',
    key: 'actions',
    /*
      20261108-chenweihua：按实际内容取最小可用宽度（编辑/实例/删除三个文字按钮，一行不换行）。
      按钮本体约 26px × 3 + 间距 16px = 94px，单元格左右内边距各 12px，128px 留 2px 余量；
      NSpace 显式 nowrap，窗口再窄也不会把按钮换到第二行。
    */
    width: 128,
    fixed: 'right',
    render: row =>
      h(NSpace, { size: 'small', wrap: false }, () => [
        h(NButton, { size: 'small', type: 'primary', text: true, onClick: () => handleEdit(row) }, () => '编辑'),
        h(NButton, { size: 'small', type: 'info', text: true, onClick: () => handleInstances(row) }, () => '实例'),
        h(
          NPopconfirm,
          { onPositiveClick: () => handleDelete(row) },
          {
            trigger: () => h(NButton, { size: 'small', type: 'error', text: true }, () => '删除'),
            default: () => '确定删除该配置吗？'
          }
        )
      ])
  }
];

// 生命周期
onMounted(() => {
  loadSelectSources();
  loadData();
});

onActivated(() => {
  isLoadingLocked = false;
  loadData();
});

/** 页面动作桥（W0-09）：按 id/configName 在当前页配置行中定位配置 */
function findConfigRow(args: Record<string, unknown>): SuperFormConfig {
  const id = typeof args.id === 'string' ? args.id.trim() : '';
  const name = typeof args.configName === 'string' ? args.configName.trim() : '';
  const target = tableData.value.find(
    row => (id && String(row.id ?? '') === id) || (name && (row.configName || '') === name)
  );
  if (!target) throw new Error('当前页未找到该配置，请先搜索或刷新');
  return target;
}

function configLabel(row: SuperFormConfig): string {
  return row.configName || String(row.id ?? '未命名配置');
}

useAiPageBridge({
  context: () => ({
    page: '超级表单配置',
    keyword: searchName.value,
    pageNum: pageNum.value,
    pageSize: pageSize.value,
    total: total.value,
    rowCount: tableData.value.length
  }),
  actions: [
    {
      code: 'super_form.search',
      name: '查询超级表单配置',
      description: '按配置名称查询超级表单配置列表，参数：{"configName":"配置名称"}，留空表示清除',
      confirmText: '确认按该配置名称查询？',
      run: async args => {
        if (typeof args.configName === 'string') searchName.value = args.configName.trim();
        pageNum.value = 1;
        isLoadingLocked = false;
        await loadData();
        return `已查询，共 ${total.value} 条配置`;
      }
    },
    {
      code: 'super_form.refresh',
      name: '刷新超级表单配置',
      description: '按当前条件重新加载超级表单配置列表，参数：{}',
      confirmText: '确认刷新配置列表？',
      run: async () => {
        isLoadingLocked = false;
        await loadData();
        return `已刷新，共 ${total.value} 条配置`;
      }
    },
    {
      code: 'super_form.create',
      name: '打开新增配置',
      description: '打开新增超级表单配置弹窗（会加载表单/表格下拉与默认主表表单字段），参数：{}',
      confirmText: '确认打开新增配置弹窗？',
      run: async () => {
        await handleAdd();
        return '已打开新增配置弹窗';
      }
    },
    {
      code: 'super_form.open_edit',
      name: '编辑超级表单配置',
      description: '按配置 ID 或配置名称打开编辑弹窗，参数：{"id":"配置ID"} 或 {"configName":"配置名称"}',
      confirmText: '确认打开该配置的编辑弹窗？',
      run: async args => {
        const target = findConfigRow(args);
        await handleEdit(target);
        return `已打开「${configLabel(target)}」编辑弹窗`;
      }
    },
    {
      code: 'super_form.open_instances',
      name: '查看配置实例列表',
      description: '跳转到该配置下的实例列表页，参数：{"id":"配置ID"} 或 {"configName":"配置名称"}',
      confirmText: '确认跳转到该配置的实例列表？',
      run: args => {
        const target = findConfigRow(args);
        handleInstances(target);
        return `已跳转到「${configLabel(target)}」实例列表`;
      }
    }
  ]
});
</script>

<template>
  <div class="super-form-config">
    <NCard title="超级表单配置" :bordered="false" class="list-card">
      <template #header-extra>
        <NSpace>
          <NInput
            :value="searchName"
            placeholder="配置名称搜索"
            clearable
            style="width: 200px"
            @update:value="searchName = $event"
            @keyup.enter="handleSearch"
          />
          <NButton type="info" @click="handleSearch">搜索</NButton>
          <NButton type="primary" @click="handleAdd">新增配置</NButton>
        </NSpace>
      </template>

      <NDataTable
        :columns="columns"
        :data="tableData"
        :loading="loading"
        :pagination="{
          page: pageNum,
          pageSize,
          itemCount: total,
          showSizePicker: true,
          pageSizes: [10, 20, 50],
          onChange: handlePageChange,
          onUpdatePageSize: handlePageSizeChange
        }"
        :scroll-x="1500"
        remote
        max-height="calc(100vh - 280px)"
      />

      <div v-if="!loading && hasError" class="error-tip">
        <p style="color: #d03050">{{ errorMsg }}</p>
        <NButton size="small" style="margin-top: 8px" @click="handleSearch">重试</NButton>
      </div>
      <div v-if="!loading && !hasError && tableData.length === 0" class="empty-tip">
        <p>暂无配置数据</p>
        <NButton size="small" style="margin-top: 8px" @click="handleSearch">刷新</NButton>
      </div>
    </NCard>

    <!--
      20261108-chenweihua：新增 / 编辑由抽屉改为弹框（用户要求），表单改一行三列；
      标签改左右结构（label 在左、控件在右），label-width 固定，保证各列标签对齐且长标签不挤压控件。
    -->
    <NModal
      :show="drawerVisible"
      preset="card"
      class="config-modal"
      :title="isEdit ? '编辑超级表单配置' : '新增超级表单配置'"
      :mask-closable="!drawerLoading"
      :closable="!drawerLoading"
      @update:show="value => (drawerVisible = value)"
    >
      <NForm label-placement="left" :label-width="100">
        <div class="config-form__grid">
          <NFormItem label="配置名称" required>
            <NInput v-model:value="formModel.configName" placeholder="请输入配置名称" />
          </NFormItem>

          <!-- 20261114-chenweihua：主表表单恢复显示，切换后重新加载字段下拉并清空已选字段 -->
          <NFormItem label="主表表单" required>
            <NSelect
              :value="formModel.mainFormId"
              :options="formOptions"
              placeholder="请选择主表表单"
              @update:value="onMainFormChange"
            />
          </NFormItem>

          <NFormItem label="标题字段">
            <NSelect
              v-model:value="formModel.titleField"
              :options="fieldOptions"
              placeholder="请选择标题字段（取自主表表单）"
              clearable
              :disabled="!formModel.mainFormId"
            />
          </NFormItem>

          <!-- 20261114-chenweihua：折叠字段 / 搜索字段 / 列表字段同处一行，各占一列 -->
          <NFormItem label="折叠字段">
            <NSelect
              v-model:value="formModel.collapseField"
              :options="fieldOptions"
              placeholder="请选择折叠字段（取自主表表单，可多选）"
              clearable
              multiple
              :disabled="!formModel.mainFormId"
            />
          </NFormItem>

          <NFormItem label="搜索字段">
            <NSelect
              v-model:value="formModel.searchField"
              :options="fieldOptions"
              placeholder="请选择搜索字段（取自主表表单，可多选）"
              clearable
              multiple
              :disabled="!formModel.mainFormId"
            />
          </NFormItem>

          <NFormItem label="列表字段">
            <NSelect
              v-model:value="formModel.listField"
              :options="fieldOptions"
              placeholder="请选择列表字段（取自主表表单，可多选）"
              clearable
              multiple
              :disabled="!formModel.mainFormId"
            />
          </NFormItem>

          <!-- 20261114-chenweihua：选择表格与绑定业务同处一行，左右各占一半 -->
          <div class="config-form__row--split">
            <NFormItem label="选择表格" required>
              <NSelect
                v-model:value="formModel.tableId"
                :options="tableOptions"
                placeholder="请选择表格（avue-config 列表，可多选）"
                clearable
                multiple
              />
            </NFormItem>

            <NFormItem label="绑定业务">
              <NSelect
                v-model:value="formModel.bindBusiness"
                :options="businessOptions"
                placeholder="请选择绑定业务（任务 / 日程 / 目标 / 信息文章，可多选）"
                clearable
                multiple
              />
            </NFormItem>
          </div>

          <NFormItem label="状态">
            <NRadioGroup v-model:value="formModel.status">
              <NRadioButton value="0">正常</NRadioButton>
              <NRadioButton value="1">停用</NRadioButton>
            </NRadioGroup>
          </NFormItem>

          <!--
            20261108-chenweihua：协作相关的四项（浏览器批注）
            开关类用 NSwitch，人员类用仓库统一的人员选择器。
          -->
          <NFormItem label="显示标题栏">
            <NSwitch :value="showTitleOn" @update:value="onShowTitleChange" />
            <span class="field-hint">关闭后实例详情页不显示顶部标题那一行</span>
          </NFormItem>

          <NFormItem label="开启评论">
            <NSwitch :value="commentEnabledOn" @update:value="onCommentEnabledChange" />
            <span class="field-hint">关闭后实例详情页不显示评论区</span>
          </NFormItem>

          <!--
            20261114-chenweihua：这里不传 options。tag 模式下 NSelect 会用输入值自动生成选项，
            再把已选值作为 options 传进来就会重复一份，下拉里同一个标签出现两次。
          -->
          <NFormItem label="评论标签" class="config-form__item--full">
            <NSelect
              :value="formModel.commentTags"
              multiple
              filterable
              tag
              placeholder="发表评论时的下拉选项（可直接输入新标签）"
              @update:value="onCommentTagsChange"
            />
          </NFormItem>

          <!--
            20261114-chenweihua：负责人与协作人改到同一行（用户要求），
            外层横向跨满整行，内部再一分为二，两人各占半行。
          -->
          <div class="config-form__row--split">
            <NFormItem label="负责人">
              <div class="person-picker">
                <NInput
                  :value="ownerText"
                  readonly
                  placeholder="请选择负责人（默认是新建人）"
                  @click="openOwnerSelector"
                />
              </div>
            </NFormItem>

            <NFormItem label="协作人">
              <div class="person-picker">
                <NInput
                  :value="collaboratorText"
                  readonly
                  placeholder="请选择协作人（可多选）"
                  @click="openCollaboratorSelector"
                />
              </div>
            </NFormItem>
          </div>
        </div>
      </NForm>

      <template #footer>
        <NSpace justify="end">
          <NButton @click="drawerVisible = false">取消</NButton>
          <NButton type="primary" :loading="drawerLoading" @click="handleSubmit">确定</NButton>
        </NSpace>
      </template>
    </NModal>

    <!--
      20261108-chenweihua：人员选择器（仓库统一的设计器版 UserSelector，ref + show() 接入）。
      嵌在弹框里，需要显式给更高的 zIndex，否则会被外层弹框盖住。
    -->
    <UserSelector ref="ownerSelectorRef" :limit="1" :z-index="4200" @confirm="onOwnerConfirm" @cancel="onOwnerCancel" />
    <UserSelector
      ref="collaboratorSelectorRef"
      :limit="0"
      :z-index="4200"
      @confirm="onCollaboratorConfirm"
      @cancel="onCollaboratorCancel"
    />
  </div>
</template>

<style scoped>
.super-form-config {
  /* 20261108-chenweihua:页面根容器四周内边距归零，内容区直接贴到布局边缘 */
  padding: 0;
  height: 100%;
  box-sizing: border-box;
}
.list-card {
  height: 100%;
}
.list-card :deep(.n-card__content) {
  overflow: hidden;
}
.error-tip {
  text-align: center;
  padding: 32px 0;
}
.empty-tip {
  text-align: center;
  padding: 32px 0;
  color: #999;
}
/* 20261114-chenweihua：人员选择行只保留只读输入框（点击打开选择器），输入框吃满整行宽度 */
.person-picker {
  display: flex;
  width: 100%;
}
.person-picker :deep(.n-input) {
  flex: 1 1 auto;
  min-width: 0;
}
.field-hint {
  margin-left: 12px;
  font-size: 12px;
  color: #999;
}
</style>

<style>
/*
  20261108-chenweihua：新增 / 编辑配置弹框与表单栅格（用户要求，由抽屉改弹框 + 一行三列）。
  为什么写在这里：NModal preset="card" 的卡片被 teleport 到 body，scoped 选择器匹配不到弹框内部；
  宽度直接给卡片根元素 .config-modal，栅格类挂在插槽内的 div 上，不受影响。
*/
.config-modal {
  width: 960px;
  max-width: calc(100vw - 64px);
  /* 单列窄屏时表单会很高：限高 + 内容区滚动，保证标题和底部按钮始终可见 */
  max-height: calc(100vh - 48px);
  display: flex;
  flex-direction: column;
}

/* 20261114-chenweihua：标题栏收紧内边距（上下 8px、左右 12px），只作用于本弹框，不影响其他卡片 */
.config-modal .n-card-header {
  padding: 8px 12px;
}

.config-modal .n-card-content {
  flex: 1 1 auto;
  min-height: 0;
  overflow-y: auto;
}

/* 每行三个表单项，列间距 16px；行间距沿用 naive 表单项自带的外边距 */
.config-modal .config-form__grid {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  column-gap: 16px;
}

/*
  20261108-chenweihua：折叠字段 / 搜索字段 / 列表字段 / 选择表格 / 绑定业务 / 评论标签
  这类控件较长的项单独占一整行（横跨该行所有列），其余表单项仍按一行三列排布。
*/
.config-modal .config-form__item--full {
  grid-column: 1 / -1;
}

/* 20261114-chenweihua：负责人 / 协作人同处一行，外层横跨整行，内部左右各占一半 */
.config-modal .config-form__row--split {
  grid-column: 1 / -1;
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  column-gap: 16px;
}

/* 窄屏自然降列：两列，再到单列；整行项在单列时自然只跨那唯一一列 */
@media (max-width: 820px) {
  .config-modal {
    width: calc(100vw - 64px);
  }
  .config-modal .config-form__grid {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}

@media (max-width: 560px) {
  .config-modal .config-form__grid {
    grid-template-columns: minmax(0, 1fr);
  }
  /* 20261114-chenweihua：极窄屏下负责人 / 协作人挤不下，回落成上下两行 */
  .config-modal .config-form__row--split {
    grid-template-columns: minmax(0, 1fr);
  }
}
</style>
