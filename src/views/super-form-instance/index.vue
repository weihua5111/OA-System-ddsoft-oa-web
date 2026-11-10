<script setup lang="ts">
/**
 * 20261108-chenweihua：超级表单实例列表页
 * <p>
 * 按配置筛选实例，支持新建 / 查看 / 编辑 / 删除。
 * 新建与编辑都进「实例编辑弹框」，主表表单用 form-create 渲染，
 * 折叠字段收进「展开」区域（默认隐藏）。
 */
import { computed, h, onActivated, onMounted, ref } from 'vue';
import { useRoute, useRouter } from 'vue-router';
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
  NSelect,
  NSpace,
  useMessage
} from 'naive-ui';
import type { DataTableColumns } from 'naive-ui';
import {
  fetchAvueConfigOptions,
  fetchCreateSuperFormInstance,
  fetchDeleteSuperFormInstance,
  fetchSuperFormConfigPage,
  fetchSuperFormDetail,
  fetchSuperFormInstanceDetail,
  fetchSuperFormInstanceListMeta,
  fetchSuperFormInstancePage,
  fetchUpdateSuperFormInstance,
  refreshSuperFormInstanceColumns
} from '@/service/api/superForm';
import { formContentView } from '@/service/api/formDesign/formDesign';
import type {
  SuperFormConfig,
  SuperFormInstanceFieldDef,
  SuperFormInstanceListMeta,
  SuperFormInstanceRow
} from '@/types/api/super-form';
import SvgIcon from '@/components/custom/svg-icon.vue';
import SuperFormMainForm from './components/SuperFormMainForm.vue';
import SuperFormInstanceCreateTabs from './components/SuperFormInstanceCreateTabs.vue';
import { flushSuperFormDraftTables } from './components/superFormDraftTableDataSource';
import { type SuperFormPendingRecord, linkSuperFormPendingRecords } from './components/superFormPendingRecords';
import { PENDING_CREATE_KEY } from './constants';

defineOptions({ name: 'SuperFormInstance' });

/**
 * 20261108-chenweihua：主表表单规则的最小结构。
 * <p>
 * 列表页只关心「字段 ID」与「选项列表」，用于把多选值里的 key 翻成中文标签，
 * 其它规则属性一概不取，避免和表单设计器的完整结构耦合。
 */
interface FormRuleItem {
  field?: string;
  options?: { label?: string; value?: unknown }[];
  props?: { rule?: FormRuleItem[] };
}

const message = useMessage();
const route = useRoute();
const router = useRouter();

/** 从配置页跳转过来时带的 configId */
const routeConfigId = computed(() => (route.query.configId ? String(route.query.configId) : ''));

// ===================== 列表数据 =====================
const loading = ref(false);
const tableData = ref<SuperFormInstanceRow[]>([]);
const total = ref(0);
const hasError = ref(false);
const errorMsg = ref('');
const pageNum = ref(1);
const pageSize = ref(10);
const searchTitle = ref('');
/**
 * 20261108-chenweihua：列表范围。shared = 只看分享给当前用户的实例（被分享人可以阅读）。
 */
const listView = ref<'all' | 'shared'>('all');
/**
 * 20261108-chenweihua：列表范围下拉的选项（原先是单选按钮组，取值不变）。
 * 20261108-chenweihua：文案按用户要求由「分享给我的」改为「分享我」。
 */
const listViewOptions = [
  { label: '全部', value: 'all' },
  { label: '分享我', value: 'shared' }
];

/**
 * 20261108-chenweihua：列与筛选项由配置的【列表字段】【搜索字段】决定。
 * <p>
 * 这两个字段都取自主表表单，所以后端给回来的 prop 是主表表单物理表的列名（f_&lt;字段ID&gt;）；
 * 前端只认后端给的 prop，不自己拼列名，避免和后端白名单口径不一致。
 */
const listMeta = ref<SuperFormInstanceListMeta>({ columns: [], searchFields: [] });
/** 动态筛选项的值：key 为列名（prop） */
const searchValues = ref<Record<string, string>>({});

/**
 * 20261108-chenweihua：筛选条折叠态，默认收起。
 * <p>
 * 搜索条与标题、右侧操作同在卡片头部一行：标题按内容占位、搜索条吃剩余宽度。
 * 展开的【搜索字段】在本行内横向滚动，不会把标题或右侧按钮挤到下一行。
 * 规范见 docs/20261108-可折叠筛选条实现指南.md。
 */
const filtersOpen = ref(false);

/** 配置的搜索字段（可能为空：没配搜索字段就没有可展开的东西） */
const searchFields = computed(() => listMeta.value.searchFields ?? []);

/**
 * 收起态下是否仍有筛选项在生效（给展开按钮画提示点用）。
 * <p>
 * 只看折叠区里的【搜索字段】：标题搜索常驻在折叠区外，界面上一直看得见，不计入。
 */
const filtersActive = computed(() => Object.values(searchValues.value).some(value => Boolean(value)));

async function loadMeta() {
  if (!routeConfigId.value) {
    listMeta.value = { columns: [], searchFields: [] };
    return;
  }
  const { data, error } = await fetchSuperFormInstanceListMeta(routeConfigId.value);
  if (error || !data) {
    // 列定义拿不到就退化成只有固定列，不阻断列表本身
    listMeta.value = { columns: [], searchFields: [] };
    return;
  }
  listMeta.value = {
    configId: data.configId,
    configName: data.configName,
    columns: Array.isArray(data.columns) ? data.columns : [],
    searchFields: Array.isArray(data.searchFields) ? data.searchFields : []
  };
  // 列里多选类字段存的是选项 key：随元信息补齐 key → 中文标签的映射（失败不影响列表）
  loadFieldOptionMap(routeConfigId.value);
}

let isLoadingLocked = false;

async function loadData() {
  if (isLoadingLocked) return;
  isLoadingLocked = true;
  loading.value = true;
  hasError.value = false;
  errorMsg.value = '';

  try {
    const { data, error } = await fetchSuperFormInstancePage({
      pageNum: pageNum.value,
      pageSize: pageSize.value,
      configId: routeConfigId.value || undefined,
      title: searchTitle.value || undefined,
      search: searchValues.value,
      view: listView.value === 'shared' ? 'shared' : undefined
    });
    if (error) {
      hasError.value = true;
      errorMsg.value = error.message || '查询失败';
      message.error(errorMsg.value);
      return;
    }
    tableData.value = Array.isArray(data?.rows) ? (data.rows as SuperFormInstanceRow[]) : [];
    total.value = data?.total ?? 0;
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

/** 20261108-chenweihua：切换列表范围（全部 / 分享我） */
function onListViewChange(value: 'all' | 'shared') {
  listView.value = value;
  handleSearch();
}

/**
 * 20261110-chenweihua：刷新物理表列名缓存。
 * <p>
 * 列名来自 pg_catalog 并带 5 分钟缓存（省查询），
 * 在表单里新增字段后，物理表要等保存数据时才补列 ——
 * 用户不想干等缓存过期，点这个按钮立刻失效并重新拉列。
 */
const refreshing = ref(false);
async function handleRefreshColumns() {
  if (!routeConfigId.value) {
    message.warning('当前没有选中配置，无法刷新字段');
    return;
  }
  refreshing.value = true;
  try {
    const { error } = await refreshSuperFormInstanceColumns(routeConfigId.value);
    if (error) {
      message.error(error.message || '刷新字段失败');
      return;
    }
    await loadMeta();
    handleSearch();
    message.success('字段已刷新');
  } catch {
    // 请求封装会 re-throw 业务失败，这里兜底提示
    message.error('刷新字段失败');
  } finally {
    refreshing.value = false;
  }
}

/** NSelect 抛出的值类型比本页的 'all' | 'shared' 宽，收敛后再走原有逻辑（筛选含义不变） */
function onListViewSelectChange(value: string | number | null) {
  onListViewChange(value === 'shared' ? 'shared' : 'all');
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

// ===================== 配置下拉 =====================
/**
 * 20261109-chenweihua：删掉了 configOptions —— 配置选择器早就从弹框里去掉了，
 * 这份下拉数据留着没人用（死代码）。
 */
const configMap = ref<Record<string, string>>({});
/** 配置详情缓存：主表表单 / 标题字段 / 折叠字段只在详情里给全 */
const configDetailMap = ref<Record<string, SuperFormConfig>>({});
/**
 * 20261109-chenweihua：列表行单独存一份。
 * <p>
 * 列表行不能当详情用（bindBusiness 等字段是 null），
 * 但取 mainFormId 这种列表里本来就有的字段时，用列表行可以少发一次详情请求。
 */
const configRowMap = ref<Record<string, SuperFormConfig>>({});

async function loadSelectSources() {
  const configRes = await fetchSuperFormConfigPage({ pageNum: 1, pageSize: 999 });
  if (!configRes.error && Array.isArray(configRes.data?.rows)) {
    configMap.value = {};
    configRowMap.value = {};
    configRes.data.rows.forEach((item: SuperFormConfig) => {
      configMap.value[String(item.id)] = item.configName || String(item.id);
      configRowMap.value[String(item.id)] = item;
    });
    /**
     * 20261109-chenweihua：列表行**不能**写进 configDetailMap。
     * <p>
     * 列表接口的 VO 是「展示用」的：bindBusiness / showTitle / commentEnabled /
     * defaultOwner / defaultCollaborator / commentTags 这些字段都是 null，
     * 只有详情接口才给全。之前把列表行塞进详情缓存，导致打开新建弹框时
     * 取到的 selectedConfig 是残缺行 —— 绑定的业务域（任务/日程/目标/信息）丢失，
     * 新建弹框里那四个业务页签就时有时无（取决于列表请求与点【新建】谁先到）。
     * <p>
     * 现在详情缓存只存详情接口的结果：没缓存过时按需拉一次，拉到后缓存。
     */
  }
}

/** 页面标题：用配置名称；没有配置（跨配置浏览）时回落通用名 */
const pageTitle = computed(() => listMeta.value.configName || configMap.value[routeConfigId.value] || '超级表单实例');

// ===================== 多选值的中文标签 =====================
/**
 * 20261108-chenweihua：多选类字段（多选框等）在库里存的是选项 key 的数组文本，
 * 列表里直接显示就成了 ["1","2"]。这里按配置主表表单的规则建一张
 * 「列名 → { 选项 key: 中文 label }」的映射，只用于列表显示，不动存储与提交。
 * <p>
 * 映射的 key 用列表列的 prop（带 f_ 前缀，如 f_Frkmms4mgnauakc）；
 * 表单规则里的 field 不带前缀（Frkmms4mgnauakc），所以两种写法都登记。
 */
const fieldOptionMap = ref<Record<string, Record<string, string>>>({});
/** 按 configId 缓存构建结果：同一配置重复加载元信息时不重复请求表单规则 */
const fieldOptionCache = new Map<string, Record<string, Record<string, string>>>();
/** 进行中的请求：并发调用复用同一次加载，避免 onMounted / onActivated 连打两次 */
const fieldOptionTasks = new Map<string, Promise<Record<string, Record<string, string>>>>();

async function loadFieldOptionMap(configId: string) {
  if (!configId) {
    fieldOptionMap.value = {};
    return;
  }
  const cached = fieldOptionCache.get(configId);
  if (cached) {
    fieldOptionMap.value = cached;
    return;
  }
  const running = fieldOptionTasks.get(configId);
  if (running) {
    await running;
    return;
  }
  const task = buildFieldOptionMap(configId);
  fieldOptionTasks.set(configId, task);
  try {
    const map = await task;
    // 配置可能在加载期间被切走：只认当前配置，避免把旧配置的标签套到新列上
    if (routeConfigId.value === configId) {
      fieldOptionMap.value = map;
    }
  } finally {
    fieldOptionTasks.delete(configId);
  }
}

/**
 * 取配置的主表表单 → 拉表单规则 → 收集带选项字段的 key/label。
 * 任何一步拿不到就返回空映射，列表按原值显示，不会出现空白。
 */
async function buildFieldOptionMap(configId: string): Promise<Record<string, Record<string, string>>> {
  const map: Record<string, Record<string, string>> = {};
  const config =
    configRowMap.value[configId] ?? configDetailMap.value[configId] ?? (await fetchSuperFormDetail(configId)).data;
  const mainFormId = config?.mainFormId ? Number(config.mainFormId) : null;
  if (!mainFormId) return map;
  const { data, error } = await formContentView({ formId: mainFormId, version: -1 });
  if (error || !data) return map;
  try {
    const parsed = typeof data === 'string' ? JSON.parse(data) : data;
    collectOptionLabels(Array.isArray(parsed?.rule) ? parsed.rule : [], map);
  } catch {
    // 规则不是合法 JSON：保留空映射，列表回退原值
  }
  fieldOptionCache.set(configId, map);
  return map;
}

/** 递归展平规则树，把每个字段的 option（label/value）收进映射，嵌套子字段同样处理 */
function collectOptionLabels(rules: FormRuleItem[], map: Record<string, Record<string, string>>) {
  rules.forEach(rule => {
    if (!rule) return;
    const options = Array.isArray(rule.options) ? rule.options : [];
    if (rule.field && options.length > 0) {
      const labels: Record<string, string> = {};
      options.forEach(option => {
        if (option && option.value !== undefined && option.value !== null) {
          labels[String(option.value)] = String(option.label ?? option.value);
        }
      });
      map[rule.field] = labels;
      map[`f_${rule.field}`] = labels;
    }
    if (rule.props?.rule) {
      collectOptionLabels(rule.props.rule, map);
    }
  });
}

/**
 * 把多选值拆成选项 key 数组。
 * <p>
 * 库里存的是 JSON 数组文本（如 ["1","2"]），接口也可能直接给数组；
 * 其它形态（普通文本、数字等）返回空数组，保持原值显示。
 */
function toOptionKeys(value: unknown): string[] {
  if (Array.isArray(value)) return value.map(item => String(item));
  if (typeof value === 'string') {
    const text = value.trim();
    if (text.startsWith('[') && text.endsWith(']')) {
      try {
        const parsed = JSON.parse(text);
        if (Array.isArray(parsed)) return parsed.map(item => String(item));
      } catch {
        // 不是合法 JSON 数组：当普通文本处理
      }
    }
  }
  return [];
}

// ===================== 新建 / 编辑弹框 =====================
const modalVisible = ref(false);
const modalLoading = ref(false);
const isEdit = ref(false);
const editingId = ref('');
const selectedConfigId = ref<string>('');
const selectedConfig = ref<SuperFormConfig | null>(null);

/**
 * 20261108-chenweihua：新建 / 编辑弹框的卡片标题改为当前配置名（用户要求）。
 * <p>
 * 配置详情可能还没回来，先用列表接口缓存下来的配置名兜底；两者都没有时回退到原固定文案，
 * 避免标题出现空白。
 */
const modalTitle = computed(() => {
  const name = selectedConfig.value?.configName || configMap.value[selectedConfigId.value];
  if (name) return name;
  return isEdit.value ? '编辑超级表单实例' : '新建超级表单实例';
});

/** 主表表单当前值（由 SuperFormMainForm 通过 v-model 抛上来） */
const mainFormData = ref<Record<string, unknown>>({});
/** 主表表单组件实例：提交时用它取当前值 */
const mainFormRef = ref<InstanceType<typeof SuperFormMainForm> | null>(null);

/** 抽屉内的主表表单：按配置的主表表单渲染 */
const mainFormId = computed(() => (selectedConfig.value?.mainFormId ? Number(selectedConfig.value.mainFormId) : null));

/** 折叠字段集合（field 名） */
const collapseFields = computed(() => {
  const raw = selectedConfig.value?.collapseField;
  if (!raw) return [] as string[];
  return String(raw)
    .split(',')
    .map(item => item.trim())
    .filter(Boolean);
});

/* ===================== 新建弹框里的表格与业务页签 ===================== */

/**
 * 20261109-chenweihua：配置里绑定的超级表格（avue 配置 ID 列表）。
 * <p>
 * 配置的 table_id 是逗号分隔的字符串，可能挂多个表格 —— 新建弹框里每个都要显示出来。
 */
const configTableIds = computed(() => {
  const raw = selectedConfig.value?.tableId;
  if (!raw) return [] as string[];
  return String(raw)
    .split(',')
    .map(item => item.trim())
    .filter(Boolean);
});

/** 配置里绑定的业务域（task / schedule / goal / info） */
const configBizTypes = computed(() => {
  const raw = selectedConfig.value?.bindBusiness;
  if (!raw) return [] as string[];
  return String(raw)
    .split(',')
    .map(item => item.trim())
    .filter(Boolean);
});

/** 超级表格的展示名（avue 配置名），取不到就用 ID 兜底 */
const tableNameMap = ref<Record<string, string>>({});

async function loadTableNames() {
  try {
    const { data, error } = await fetchAvueConfigOptions();
    if (error || !data?.rows) return;
    const map: Record<string, string> = {};
    for (const item of data.rows) {
      map[String(item.id)] = item.configName || String(item.id);
    }
    tableNameMap.value = map;
  } catch {
    // 取不到名字不影响功能（页签标题回退成「表格 <ID>」）
  }
}

/** 新建弹框的页签组件：负责主表单 + 表格 + 业务页签 */
const createTabsRef = ref<InstanceType<typeof SuperFormInstanceCreateTabs> | null>(null);

/** 待关联的业务记录（任务 / 日程 / 目标 / 信息） */
const pendingRecords = ref<SuperFormPendingRecord[]>([]);

/**
 * 20261109-chenweihua：实例建好后，把弹框里填的表格行与业务记录回写上去。
 * <p>
 * 表格行与业务记录关联都带 instance_id，实例没建出来时写不了，
 * 所以弹框里先缓存（草稿数据源 / 待关联记录），实例建好再统一落库。
 * @returns 失败原因列表（为空表示全部成功）
 */
async function flushCreateContent(instanceId: string): Promise<string[]> {
  const drafts = createTabsRef.value?.getTableDrafts?.() ?? [];
  const failures: string[] = [];
  failures.push(...(await flushSuperFormDraftTables(drafts, instanceId)));
  failures.push(...(await linkSuperFormPendingRecords(instanceId, pendingRecords.value)));
  return failures;
}

function resetModal() {
  isEdit.value = false;
  editingId.value = '';
  selectedConfigId.value = routeConfigId.value;
  selectedConfig.value = null;
  mainFormData.value = {};
  // 20261109-chenweihua：新建弹框里的表格草稿与待关联记录也要清干净，
  // 否则上一次新建残留的内容会被带到下一次
  pendingRecords.value = [];
}

function handleAdd() {
  resetModal();
  modalVisible.value = true;
  // 从配置页跳进来时默认选中该配置，直接进下一步
  if (routeConfigId.value) {
    handleConfigChange(routeConfigId.value);
  }
}

/** 选中配置：换配置要重置表单值（主表表单与折叠字段都随配置变） */
async function handleConfigChange(configId: string) {
  selectedConfigId.value = configId;
  selectedConfig.value = null;
  mainFormData.value = {};
  if (!configId) return;
  // 配置详情单独查：列表接口给的行字段不全，主表表单与折叠字段拿不到
  const cached = configDetailMap.value[configId];
  if (cached) {
    selectedConfig.value = cached;
    return;
  }
  const { data, error } = await fetchSuperFormDetail(configId);
  if (error || !data) {
    message.error(error?.message || '加载配置详情失败');
    return;
  }
  configDetailMap.value[configId] = data;
  selectedConfig.value = data;
}

async function handleEdit(row: SuperFormInstanceRow) {
  resetModal();
  isEdit.value = true;
  editingId.value = row.id ?? '';
  selectedConfigId.value = String(row.configId ?? '');
  const { data, error } = await fetchSuperFormInstanceDetail(row.id as string);
  if (error || !data) {
    message.error(error?.message || '加载实例详情失败');
    return;
  }
  selectedConfig.value = data.config ?? null;
  mainFormData.value = { ...(data.mainFormData ?? {}) };
  modalVisible.value = true;
}

async function handleSubmit() {
  if (!selectedConfigId.value) {
    message.warning('请选择超级表单配置');
    return;
  }
  modalLoading.value = true;
  try {
    // 20261109-chenweihua：新建时主表单在页签组件里，编辑时还在原来的位置
    const mainFormValue = isEdit.value
      ? (mainFormRef.value?.getValue?.() ?? mainFormData.value)
      : (createTabsRef.value?.getMainFormValue?.() ?? mainFormData.value);
    const payload = {
      configId: selectedConfigId.value,
      // 表单值在提交这一刻现取：form-create 的值变化没有对外事件，
      // 靠 v-model 同步会漏掉最后输入的那一格
      mainFormData: mainFormValue
    };
    const { data, error } = isEdit.value
      ? await fetchUpdateSuperFormInstance({ ...payload, id: editingId.value })
      : await fetchCreateSuperFormInstance(payload);
    if (error) {
      message.error(error.message || (isEdit.value ? '保存失败' : '新增失败'));
      return;
    }

    /**
     * 20261109-chenweihua：实例建好后，把弹框里填的表格行与业务记录回写上去。
     * <p>
     * 表格行带 instance_id、业务记录关联也带 instance_id，实例没建出来时都写不了，
     * 所以弹框里先把它们缓存起来（草稿数据源 / 待关联记录），到这里统一落库。
     * <p>
     * 回写失败要把原因带出来：实例已经建出来了，但内容没存上，
     * 静默吞掉的话用户会以为都保存成功了。
     */
    const newInstanceId = isEdit.value ? '' : String(data ?? '');
    const failures = newInstanceId ? await flushCreateContent(newInstanceId) : [];

    message.success(isEdit.value ? '保存成功' : '新增成功');
    if (failures.length) {
      message.warning(`实例已创建，但部分内容保存失败：${failures.join('；')}`);
    }
    modalVisible.value = false;
    isLoadingLocked = false;
    await loadData();
    // 新建成功后直接进详情页：实例页刚建好时是空的，进去才看得到主表表单与 tab
    if (!isEdit.value && data) {
      router.push({ path: '/super-form-instance/detail', query: { id: String(data) } });
    }
  } finally {
    modalLoading.value = false;
  }
}

// ===================== 删除 =====================
const deletingIds = ref<Set<string>>(new Set());

async function handleDelete(row: SuperFormInstanceRow) {
  const id = row.id as string;
  if (deletingIds.value.has(id)) return;
  deletingIds.value.add(id);
  try {
    const { error } = await fetchDeleteSuperFormInstance([id]);
    if (error) {
      message.error(error.message || '删除失败');
      return;
    }
    message.success('删除成功');
    isLoadingLocked = false;
    await loadData();
  } finally {
    deletingIds.value.delete(id);
  }
}

/** 查看详情：跳到实例详情页 */
function handleView(row: SuperFormInstanceRow) {
  router.push({ path: '/super-form-instance/detail', query: { id: row.id as string } });
}

// ===================== 表格列 =====================
/**
 * 20261108-chenweihua：列不再是写死的一套。
 * <p>
 * 「标题」是实例自身的标识，永远有；中间的业务列由配置的【列表字段】决定；
 * 末尾保留实例的系统列（所属配置 / 创建者 / 创建时间 / 更新时间）与操作列。
 */
const columns = computed<DataTableColumns<SuperFormInstanceRow>>(() => {
  const dynamicColumns: DataTableColumns<SuperFormInstanceRow> = (listMeta.value.columns ?? []).map(
    (field: SuperFormInstanceFieldDef) => ({
      title: field.label || field.prop,
      key: field.prop,
      width: 180,
      ellipsis: { tooltip: true },
      render: (row: SuperFormInstanceRow) => {
        const value = row[field.prop];
        const labels = fieldOptionMap.value[field.prop];
        const keys = toOptionKeys(value);
        let text = '';
        if (value !== null && value !== undefined && value !== '') {
          /*
            20261108-chenweihua：多选类字段存的是选项 key（如 ["1","2"]），
            按配置翻成中文标签并用顿号连接；映射不到的单值保留原 key，避免出现空白。
          */
          text = labels && keys.length > 0 ? keys.map(key => labels[key] ?? key).join('、') : String(value);
        }
        // 空数组等形态格式化后仍是空串：统一显示占位符
        const display = text === '' ? '—' : text;
        return h(NEllipsis, { tooltip: { trigger: 'hover' }, style: 'max-width: 100%' }, { default: () => display });
      }
    })
  );

  return [
    {
      title: '标题',
      key: 'title',
      width: 240,
      ellipsis: { tooltip: true },
      render: row =>
        h(NEllipsis, { tooltip: { trigger: 'hover' }, style: 'max-width: 100%' }, { default: () => row.title || '—' })
    },
    ...dynamicColumns,
    {
      title: '所属配置',
      key: 'configName',
      width: 180,
      render: row => row.configName || configMap.value[String(row.configId ?? '')] || '—'
    },
    { title: '创建者', key: 'createBy', width: 120 },
    { title: '创建时间', key: 'createTime', width: 180 },
    { title: '更新时间', key: 'updateTime', width: 180 },
    {
      title: '操作',
      key: 'actions',
      /*
        20261108-chenweihua：按实际内容取最小可用宽度（查看/编辑/删除三个文字按钮，一行不换行）。
        按钮本体约 26px × 3 + 间距 16px = 94px，单元格左右内边距各 12px，128px 留 2px 余量；
        NSpace 显式 nowrap，窗口再窄也不会把按钮换到第二行。
      */
      width: 128,
      fixed: 'right',
      render: row =>
        h(NSpace, { size: 'small', wrap: false }, () => [
          h(NButton, { size: 'small', type: 'primary', text: true, onClick: () => handleView(row) }, () => '查看'),
          h(NButton, { size: 'small', type: 'info', text: true, onClick: () => handleEdit(row) }, () => '编辑'),
          h(
            NPopconfirm,
            { onPositiveClick: () => handleDelete(row) },
            {
              trigger: () => h(NButton, { size: 'small', type: 'error', text: true }, () => '删除'),
              default: () => '确定删除该实例吗？'
            }
          )
        ])
    }
  ];
});

// ===================== 生命周期 =====================

/**
 * 从实例详情页「新建实例」跳过来时，直接打开新建抽屉。
 * <p>
 * 20261108-chenweihua：详情页空态里给的是「新建实例」按钮，
 * 如果只是跳回列表还要用户再点一次「新建实例」，等于把一步活推回给用户。
 * <p>
 * ⚠️ 这里**不能**用 URL 参数（?action=create）传递意图：
 * 打开抽屉后再把该参数从地址栏去掉（router.replace）会让路由重新解析、
 * 页面组件被重建，弹框的 modalVisible 随之归零 —— 刚打开的弹框被立刻关掉
 * （实测：地址栏参数没了，弹框也没出现）。
 * 改用 sessionStorage 传一次性标记：不改 URL，页面不重建，弹框稳稳开着。
 */
function openCreateIfRequested() {
  let pending = '';
  try {
    pending = sessionStorage.getItem(PENDING_CREATE_KEY) ?? '';
    if (pending) sessionStorage.removeItem(PENDING_CREATE_KEY);
  } catch {
    // sessionStorage 不可用（隐私模式等）：退化为不自动打开，用户手动点「新建实例」
    return;
  }
  if (!pending) return;
  // 标记里存的是配置 ID（没有则用 '1' 只表示「要新建」）
  const pendingConfigId = pending !== '1' ? pending : routeConfigId.value;
  resetModal();
  if (pendingConfigId) {
    selectedConfigId.value = pendingConfigId;
    handleConfigChange(pendingConfigId);
  }
  modalVisible.value = true;
}
onMounted(() => {
  loadSelectSources();
  loadMeta();
  loadData();
  // 20261109-chenweihua：新建弹框的表格页签标题用 avue 配置名
  loadTableNames();
  openCreateIfRequested();
});

onActivated(() => {
  isLoadingLocked = false;
  loadMeta();
  loadData();
  openCreateIfRequested();
});
</script>

<template>
  <div class="super-form-instance">
    <NCard :title="pageTitle" :bordered="false" class="list-card">
      <template #header-extra>
        <!--
          20261108-chenweihua：搜索区与标题、右侧操作合并到卡片头部同一行（用户要求）。
          搜索区必须放在 header-extra 里才能和标题同排：n-card-header 是 flex 行，
          main（标题）在前、extra（本块）在后。搜索条在左侧自适应宽度，范围切换 + 新建固定在最右。
        -->
        <div class="inst-header-extra">
          <div class="inst-bar">
            <NInput
              :value="searchTitle"
              class="inst-title-input"
              placeholder="标题搜索"
              clearable
              @update:value="searchTitle = $event"
              @keyup.enter="handleSearch"
            />

            <!-- 没有配置搜索字段时无可展开，按钮不出现，避免点了没反应 -->
            <button
              v-if="searchFields.length"
              type="button"
              class="inst-toggle"
              :class="{ 'is-open': filtersOpen, 'is-active': !filtersOpen && filtersActive }"
              :aria-expanded="filtersOpen"
              :aria-label="filtersOpen ? '收起筛选' : '展开筛选'"
              :title="filtersOpen ? '收起筛选' : '展开筛选'"
              @click="filtersOpen = !filtersOpen"
            >
              <SvgIcon icon="mdi:filter-variant" class="inst-icon" />
              <SvgIcon icon="mdi:chevron-down" class="inst-icon inst-toggle-arrow" />
            </button>

            <!-- 折叠区：除标题外的筛选项由配置的【搜索字段】决定，默认不渲染 -->
            <template v-if="filtersOpen">
              <NInput
                v-for="field in searchFields"
                :key="field.prop"
                :value="searchValues[field.prop] ?? ''"
                :placeholder="`${field.label || field.prop}搜索`"
                class="inst-field-input"
                clearable
                @update:value="val => (searchValues[field.prop] = val ?? '')"
                @keyup.enter="handleSearch"
              />
            </template>

            <NButton type="info" @click="handleSearch">搜索</NButton>
          </div>

          <NSpace :wrap="false" align="center" class="inst-actions">
            <!--
              20261108-chenweihua：列表范围由单选按钮组改为下拉（用户要求），取值与筛选含义不变。
              size="small" 是 28px 档，和右侧「新建」按钮在同一条水平线上。
            -->
            <NSelect
              :value="listView"
              :options="listViewOptions"
              size="small"
              class="inst-view-select"
              @update:value="onListViewSelectChange"
            />
            <NButton size="small" :loading="refreshing" @click="handleRefreshColumns">刷新字段</NButton>
            <NButton type="primary" @click="handleAdd">新建</NButton>
          </NSpace>
        </div>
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
        :scroll-x="1200"
        remote
        max-height="calc(100vh - 324px)"
      />

      <div v-if="!loading && hasError" class="error-tip">
        <p style="color: #d03050">{{ errorMsg }}</p>
        <NButton size="small" style="margin-top: 8px" @click="handleSearch">重试</NButton>
      </div>
      <div v-if="!loading && !hasError && tableData.length === 0" class="empty-tip">
        <p>暂无实例数据</p>
        <NSpace justify="center" style="margin-top: 8px">
          <NButton size="small" @click="handleSearch">刷新</NButton>
          <NButton size="small" type="primary" @click="handleAdd">新建</NButton>
        </NSpace>
      </div>
    </NCard>

    <!-- 新建 / 编辑弹框：20261108-chenweihua 由抽屉改为弹框（用户要求） -->
    <NModal
      :show="modalVisible"
      preset="card"
      class="instance-modal"
      :title="modalTitle"
      :mask-closable="!modalLoading"
      :closable="!modalLoading"
      @update:show="val => (modalVisible = val)"
    >
      <NForm label-placement="top">
        <!--
          20261109-chenweihua：新建时内容区换成「页签」——
          主表单 + 每个超级表格 + 每个业务域页签（浏览器批注：
          「新建实例的表的时候这里所有的表格也要显示，现在只显示主表单，这样不对」）。
          表格与业务页签都复用详情页那套组件，只是数据源走草稿：
          实例还没建出来，行与记录先缓存，点确定后由 handleSubmit 统一回写。
          编辑时保持原样（只改主表表单）。
        -->
        <SuperFormInstanceCreateTabs
          v-if="!isEdit"
          ref="createTabsRef"
          :main-form-id="mainFormId"
          :collapse-fields="collapseFields"
          :model-value="mainFormData"
          :table-ids="configTableIds"
          :table-names="tableNameMap"
          :bind-business="configBizTypes"
          @pending-change="pendingRecords = $event"
        />
        <NFormItem v-else>
          <!--
          20261108-chenweihua：配置项与「主表表单」标题都不再显示（用户要求）。
          配置 ID 仍按上下文自动带入：新建时取路由上的 configId，编辑时取实例所属配置；
          主表表单的数据照旧由下方 SuperFormMainForm 渲染，提交时从组件取当前值，逻辑不变。
          这里只去掉表单项的 label，保留表单渲染区本身，否则用户无法填写实例数据。
        -->
          <SuperFormMainForm
            v-if="mainFormId"
            ref="mainFormRef"
            :model-value="mainFormData"
            :form-id="mainFormId"
            :collapse-fields="collapseFields"
            :read-only="false"
          />
          <span v-else style="color: #999">该配置未绑定主表表单</span>
        </NFormItem>
      </NForm>

      <template #footer>
        <NSpace justify="end">
          <NButton :disabled="modalLoading" @click="modalVisible = false">取消</NButton>
          <NButton type="primary" :loading="modalLoading" @click="handleSubmit">确定</NButton>
        </NSpace>
      </template>
    </NModal>
  </div>
</template>

<style scoped>
.super-form-instance {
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

/*
  20261108-chenweihua：卡片头部（标题 + 搜索区 + 右侧操作）必须恒为一行。
  为什么这么写：
  · n-card 自带 word-break: break-word，不锁 nowrap 的话标题会被挤成两行；
  · main 的 flex: 1 会让标题吃掉所有剩余宽度、把搜索条挤到看不见，改成 0 1 auto，
    标题按内容宽度先占位，空间不够时自己收缩（配合省略号截断，绝不折行）；
  · extra 改成 1 1 auto + min-width: 0，才能让搜索条在里面收窄而不是顶出一行。
*/
.list-card :deep(.n-card-header) {
  flex-wrap: nowrap;
  gap: 12px;
}

.list-card :deep(.n-card-header__main) {
  flex: 0 1 auto;
  min-width: 0;
  max-width: 320px;
  overflow: hidden;
  white-space: nowrap;
  text-overflow: ellipsis;
}

.list-card :deep(.n-card-header__extra) {
  flex: 1 1 auto;
  min-width: 0;
  gap: 12px;
}

/* 头部右侧整体：搜索条自适应占满，操作按钮组固定不缩 */
.inst-header-extra {
  display: flex;
  flex: 1 1 0;
  gap: 12px;
  align-items: center;
  min-width: 0;
}

.inst-actions {
  flex: 0 0 auto;
}

/*
  20261108-chenweihua：列表范围下拉。
  naive 的 .n-select 默认 width: 100%，会把头部右侧撑开；这里定宽（够放「分享我」+ 箭头），
  size="small" 已是 28px 档，不额外写高度，避免和右侧「新建」按钮错位。
*/
.inst-view-select {
  width: 104px;
  flex: 0 0 auto;
}

/* ===== 搜索条（卡片头部内单行，展开只在本行内横向滚动） ===== */
.inst-bar {
  display: flex;
  flex: 1 1 auto;
  align-items: center;
  flex-wrap: nowrap;
  gap: 8px;
  min-width: 0;
  overflow-x: auto;
}

/* 标题搜索框：可压缩但有下限，窄屏时先压它，保证整行不被顶断 */
.inst-title-input {
  flex: 0 1 200px;
  min-width: 120px;
  width: auto;
}

/* 折叠区的筛选项数量由配置决定，宽度固定、不参与收缩 */
.inst-field-input {
  flex: 0 0 180px;
}

/* 搜索按钮与展开按钮同属固定宽度控件，不参与收缩 */
.inst-bar :deep(.n-button) {
  flex: 0 0 auto;
}

/*
展开 / 收起按钮：与同排控件同高（本仓库 common 高度 32px、圆角 6px；
指南里的 34px 是 naive 默认 medium 的值，照抄会比输入框高出 2px、看着不成组）。
hover 只变图标色与描边、不给底色 —— 收起时右侧字段整体消失会让本按钮移位，
指针静止不重算 :hover，底色会残留成「常驻按下」（日历域 CalendarSearchBar 同款坑）。
*/
.inst-toggle {
  display: flex;
  flex-shrink: 0;
  gap: 2px;
  align-items: center;
  height: 32px;
  padding: 0 8px;
  color: inherit;
  cursor: pointer;
  background-color: rgb(var(--container-bg-color, 255 255 255));
  border: 1px solid var(--line-color, rgba(0, 0, 0, 0.08));
  border-radius: 6px;
  box-sizing: border-box;
}

.inst-toggle:hover {
  color: rgb(var(--primary-color, 0 122 255));
  border-color: rgb(var(--primary-color, 0 122 255) / 0.35);
}

/* 键盘导航才画焦点环，鼠标点击后不留常驻描边 */
.inst-toggle:focus-visible {
  outline: 1px solid rgb(var(--primary-color, 0 122 255));
  outline-offset: -1px;
}

/* 展开态：图标用主色 */
.inst-toggle.is-open {
  color: rgb(var(--primary-color, 0 122 255));
}

/* 箭头：展开后翻 180°（收起朝下＝可展开，展开朝上＝可收起） */
.inst-toggle :deep(.inst-toggle-arrow) {
  transition: transform 0.15s ease;
}

.inst-toggle.is-open :deep(.inst-toggle-arrow) {
  transform: rotate(180deg);
}

/* 收起后仍有搜索字段在生效的提示点 */
.inst-toggle.is-active::after {
  width: 5px;
  height: 5px;
  content: '';
  background-color: rgb(var(--primary-color, 0 122 255));
  border-radius: 50%;
}

/*
图标统一 16px。
必须走 :deep()：SvgIcon 自己带了一个空的 <style scoped>，
它渲染出的根 <svg> 只挂 svg-icon 那个组件的 scope 属性，不挂本组件的 ——
写成 .inst-icon 会被编译成 .inst-icon[data-v-xxx]，一条也匹配不上。
*/
:deep(.inst-icon) {
  font-size: 16px;
}
.error-tip,
.empty-tip {
  text-align: center;
  padding: 32px 0;
}
.empty-tip {
  color: #999;
}
</style>

<!--
  20261108-chenweihua：新建/编辑弹框的尺寸与滚动样式**不能**写进上面的 scoped 块：
  naive-ui 的 NModal 会把卡片 teleport 到 body，scoped 属性不落在被 teleport 的节点上
  ⇒ scoped 选择器（如 .instance-modal .n-card-content）压根匹配不到。
  同理 naive 的内容区类名是 .n-card-content（单下划线），不是 .n-card__content。
-->
<style>
/*
  20261108-chenweihua：新建/编辑实例弹框改为**全屏**（用户要求：全屏弹框，不要抽屉）。
  为什么这么写：
  · NModal preset="card" 的卡片被 teleport 到 body，卡片外面还包着
    .n-modal-container > .n-modal-body-wrapper > .n-scrollbar > .n-scrollbar-content，
    所以「铺满整屏」不能只给卡片写 width，还要把高度顶满视口（height:100vh）
    并去掉 naive 自带的 margin:auto 居中留白与圆角。
  · 卡片本身是 flex 列容器（.n-card），标题在上、内容区中间、底部按钮在下；
    内容区 flex:1 + min-height:0 + overflow-y:auto ⇒ 主表表单字段再多也只滚内容区，
    底部「取消/确定」始终可见，不会被顶出视口。
  · 宽度用 100% 而不是 100vw：100vw 会把滚动条宽度也算进去，横向多出一截。
*/
.instance-modal {
  width: 100%;
  height: 100vh;
  max-width: none;
  max-height: none;
  margin: 0;
  border-radius: 0;
  display: flex;
  flex-direction: column;
}
.instance-modal .n-card-content {
  flex: 1 1 auto;
  min-height: 0;
  overflow-y: auto;
}
</style>
