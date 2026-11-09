<script setup lang="ts">
/**
 * 流程发起 - 发起流程页面
 * 对应j前端 ProcessStart.vue
 * 增强版：支持多种发起方式
 *
 * 【功能对齐记录】
 * 20260527: 新增序号列展示
 * 20260527: 新增查看流程图功能(ProcessImage组件)
 * 20260527: 新增自定义按钮(scene==2)支持
 */
import { defineOptions } from 'vue';
import { type Component, computed, h, onBeforeUnmount, onMounted, reactive, ref } from 'vue';
import { useRouter } from 'vue-router';
import {
  NAlert,
  NButton,
  NCard,
  NDataTable,
  NEmpty,
  NForm,
  NFormItem,
  NGi,
  NGrid,
  NIcon,
  NImage,
  NImageGroup,
  NImagePreview,
  NInput,
  NModal,
  NPagination,
  NSelect,
  NSpace,
  NSpin,
  NStatistic,
  NTabPane,
  NTabs,
  NTooltip,
  NTree,
  useDialog,
  useMessage
} from 'naive-ui';
import type { TreeOption } from 'naive-ui';
import { GridOutline, ListOutline } from '@vicons/ionicons5';
import {
  fetchCancelFavoriteByProcKey,
  fetchCancelFavoriteProcess,
  fetchCategoryDeployTree,
  fetchFavoriteByProcKey,
  fetchFavoriteProcess,
  fetchFlowSubscribe,
  fetchGetListNum,
  fetchLoadProcs,
  fetchStartProcess
} from '@/service/api/workflow';
import { request } from '@/service/request';
import { fetchGetDeptList } from '@/service/api/system/dept';
import type { FlowCategory, FlowDefinition } from '@/service/api/workflow/types';
import { getSessionToken } from '@/utils/auth/tokenStore';
import { safeOpenUrl } from '@/utils/safeUrl';
import { getServiceBaseURL } from '@/utils/service';
import { isHelpEnabled } from '@/views/_business/workflow/workflow/hall-config/config';
import Icon from '@/components/common/Icon.vue';
import { $t } from '@/locales';
import TableSiderLayout from '@/components/advanced/table-sider-layout.vue';
// FlowEngine 流程模块样式 - 与j前端 100% 对齐
import '../styles/flow-module.scss';

defineOptions({ name: 'WorkflowStartIndex' });

const router = useRouter();
const message = useMessage();
const dialog = useDialog();

// ==================== 类型定义 ====================

/**
 * 自定义按钮项
 * @description 对应j前端 customButton 配置项
 */
interface CustomButtonItem {
  /** 场景类型：1=发起页面场景, 2=发起列表场景 */
  scene?: number;
  /** 按钮文案 */
  label?: string;
  /** 按钮类型：0=打开应用, 1=跳转链接 */
  type?: number;
  /** 应用ID(当type=0时有效) */
  appId?: string;
  /** 跳转URL(当type=1时有效) */
  url?: string;
}

/**
 * 流程定义扩展属性
 * @description 包含发起流程相关扩展字段
 */
interface FlowDefinitionExtra {
  /** 传统发起状态：1=启用 */
  traditionCreateStatus?: number;
  /** 传统发起按钮文案 */
  traditionCreateValue?: string;
  /** 引导发起状态：1=启用 */
  bootCreateStatus?: number;
  /** 引导发起按钮文案 */
  bootCreateValue?: string;
  /** 是否显示自定义按钮：1=显示 */
  startFlowAppButton?: number;
  /** 自定义按钮JSON配置 */
  customButton?: string | CustomButtonItem[];
}

// ==================== 状态 ====================
const activeTab = ref<string>('recent');
const loading = ref(false);
const treeLoading = ref(false);
/**
 * 视图模式：grid=宫格卡片，list=原表格
 * @description 默认宫格，与「业务申办(external)」页保持一致
 */
type ViewMode = 'grid' | 'list';
const viewMode = ref<ViewMode>('grid');
// 20260719-正在收藏中的流程ID集合，用于防止快速重复点击触发防重提交误拦
const favoritingIds = ref<Set<string>>(new Set());

// 流程列表
const flowList = ref<FlowDefinition[]>([]);
const pagination = reactive({
  page: 1,
  pageSize: 24,
  showSizePicker: true,
  pageSizes: [12, 24, 48],
  onChange: (page: number) => {
    pagination.page = page;
    loadFlowList();
  },
  onUpdatePageSize: (size: number) => {
    pagination.pageSize = size;
    pagination.page = 1;
    loadFlowList();
  }
});
const total = ref(0);

// 收藏列表
const favoriteList = ref<FlowDefinition[]>([]);

// 统计数量
const counts = reactive({
  recent: 0,
  query: 0,
  favorite: 0
});

// 分类树
const categoryTree = ref<FlowCategory[]>([]);
const expandedKeys = ref<string[]>([]);
const selectedCategoryId = ref<string | null>(null);

/** 将后端分类树数据转换为 NTree 需要的格式 */
function transformTreeData(data: FlowCategory[]): TreeOption[] {
  if (!data || !Array.isArray(data) || data.length === 0) return [];
  return data
    .filter(item => item && item.id)
    .map(item => {
      const raw = item as any;
      const hasChildren = item.children && Array.isArray(item.children) && item.children.length > 0;
      const baseName = item.name || raw.categoryName || '未命名';
      // 20260719-后端 deployTree 在每个节点下放了 count(本分类+子分类合计的可发起流程数),
      //          拼到 label 后面显示「财务审批(1)」格式
      const countVal = raw.count;
      const hasCount = countVal !== undefined && countVal !== null && Number(countVal) > 0;
      const labelText = hasCount ? `${baseName}(${Number(countVal)})` : baseName;
      return {
        key: String(item.id),
        label: labelText,
        isLeaf: !hasChildren,
        ...(hasChildren && { children: transformTreeData(item.children) })
      };
    });
}

/** 转换后的分类树数据 */
const treeData = computed(() => transformTreeData(categoryTree.value));

/** 是否有分类数据 */
const hasCategoryData = computed(() => treeData.value.length > 0);

/**
 * categoryId -> categoryName 的扁平映射表
 * @description 后端 definition/list 接口只返回 categoryId，不带分类名；
 *              前端根据已加载的分类树补全 categoryName，保证"分类"列有值。
 */
const categoryNameMap = computed<Record<string, string>>(() => {
  const map: Record<string, string> = {};
  const walk = (nodes: FlowCategory[] | undefined) => {
    if (!nodes) return;
    for (const node of nodes) {
      if (node && node.id) {
        map[String(node.id)] = node.name || (node as any).categoryName || '';
      }
      if (node?.children?.length) walk(node.children);
    }
  };
  walk(categoryTree.value);
  return map;
});

// 部门扁平映射表（deptId -> deptName）
// 20260728-仅作为发起页表格「管理部门」列的兜底：后端 ProcessDefinitionApplicationService.list()
//          已在 fillDeptFields() 里下发了 deptId/deptName，正常情况不会再走到这里。
//          保留 loadDeptMap() 只为应对历史数据 / 反查失败 / 字段缺失的极端情况。
const deptNameMap = ref<Record<string, string>>({});

/**
 * 加载部门列表，构建 deptId → deptName 映射
 * @description 新建流程定义时选择的"管理部门"保存到后端的 deptId 字段，
 *              但 definition/list 接口未必会带 deptName；前端从系统部门接口补全。
 *              注意：本接口是兜底补齐，发起页主表格首屏并不依赖此映射。
 */
async function loadDeptMap() {
  try {
    const res = await fetchGetDeptList();
    const list = (res as any)?.data || res || [];
    if (Array.isArray(list)) {
      const map: Record<string, string> = {};
      for (const dept of list) {
        if (!dept) continue;
        const id = dept.id ?? dept.deptId;
        const name = dept.deptName ?? dept.name ?? dept.label ?? '';
        if (id != null && name) map[String(id)] = name;
      }
      deptNameMap.value = map;
    }
  } catch {
    // 失败也不影响主流程，管理部门列展示为 "-"
  }
}

/**
 * 按逗号分隔的 deptId 字符串解析成多个部门名
 */
function resolveDeptNames(rawDeptId: string | number | undefined, rawDeptName: string | undefined): string {
  if (rawDeptName) return rawDeptName;
  if (rawDeptId == null || rawDeptId === '') return '';
  return String(rawDeptId)
    .split(/[,,]/)
    .map(id => deptNameMap.value[String(id).trim()] || id)
    .filter(Boolean)
    .join(', ');
}

// 搜索关键词
const searchKeyword = ref('');

// 发起弹窗
const startModalVisible = ref(false);
const startForm = reactive({
  definitionId: '',
  procKey: '',
  title: '',
  urgency: 'general' as 'general' | 'urgent' | 'very_urgent',
  subscribe: true
});
const startLoading = ref(false);
/**
 * 正在发起中的流程 id 集合
 * @description 防重按流程隔离：只有被点击的那张卡片/那一行按钮进入 loading，
 *              其他流程的「在线办理」仍可正常点击，不会被拖住。
 */
const startingIds = ref<Set<string>>(new Set());

// 发起弹窗流程详情
const selectedFlowDetail = ref<FlowDefinition | null>(null);

// 紧急程度选项
const urgencyOptions = [
  { label: '一般', value: 'general' },
  { label: '紧急', value: 'urgent' },
  { label: '非常紧急', value: 'very_urgent' }
];

/**
 * 表格列定义（替换原宫格卡）
 * 每行必有以下三按钮：
 *   - 新建/发起：点击打开发起弹窗
 *   - 查看：点击查看流程图
 *   - 收藏/取消收藏：列表尾部
 */
const flowTableColumns = computed(() => [
  {
    title: '序号',
    key: 'index',
    width: 64,
    render: (_row: FlowDefinition, index: number) => getSerialNumber(index)
  },
  {
    title: '业务名称',
    key: 'name',
    minWidth: 200,
    ellipsis: { tooltip: true },
    render: (row: FlowDefinition) => h('span', { class: 'font-medium' }, row.name || '-')
  },
  {
    title: '版本',
    key: 'version',
    width: 80,
    render: (row: FlowDefinition) => `v${row.version ?? 0}`
  },
  {
    title: '分类',
    key: 'categoryName',
    width: 140,
    ellipsis: { tooltip: true },
    render: (row: any) => {
      const direct = row.categoryName;
      if (direct) return direct;
      const cid = row.categoryId;
      if (cid && categoryNameMap.value[String(cid)]) {
        return categoryNameMap.value[String(cid)];
      }
      return '-';
    }
  },
  {
    title: '管理部门',
    key: 'deptName',
    width: 180,
    ellipsis: { tooltip: true },
    render: (row: any) => {
      const direct = row.deptName;
      if (direct) return direct;
      const names = resolveDeptNames(row.deptId, undefined);
      if (names) return names;
      return '-';
    }
  },
  {
    title: '描述',
    key: 'description',
    minWidth: 200,
    ellipsis: { tooltip: true }
  },
  {
    title: '操作',
    key: 'actions',
    width: 240,
    fixed: 'right' as const,
    render: (row: FlowDefinition) =>
      h(NSpace, { size: 'small' }, () => [
        // 新建/发起：核心按钮
        h(
          NButton,
          {
            size: 'small',
            type: 'primary',
            loading: startingIds.value.has(row.id),
            disabled: (row as any).status === 'deleted',
            onClick: () => handleStartFlow(row)
          },
          () => '在线办理'
        ),
        // 查看流程图
        h(NButton, { size: 'small', onClick: () => handleViewImage(row, new MouseEvent('click')) }, () => '流程图'),
        // 收藏/取消收藏
        h(
          NButton,
          {
            size: 'small',
            circle: true,
            quaternary: true,
            loading: favoritingIds.value.has(row.id),
            disabled: favoritingIds.value.has(row.id),
            onClick: (e: MouseEvent) => handleToggleFavorite(row, e)
          },
          {
            icon: () =>
              h(NIcon, {}, () =>
                h(Icon, {
                  icon: row.collection ? 'material-symbols:star' : 'material-symbols:star-outline',
                  class: row.collection ? 'text-yellow-500' : 'text-gray-400'
                })
              )
          }
        )
      ])
  }
]);

/** 表格分页 */
const paginationReactive = reactive({
  page: 1,
  pageSize: 24,
  showSizePicker: true,
  pageSizes: [12, 24, 48],
  itemCount: 0,
  onChange: (page: number) => {
    pagination.page = page;
    loadFlowList();
  },
  onUpdatePageSize: (size: number) => {
    pagination.pageSize = size;
    pagination.page = 1;
    loadFlowList();
  }
});

// ==================== 流程图查看状态 ====================
/**
 * 流程图弹窗状态
 * @description 对应j前端 ProcessImage 组件功能
 */
const processImageVisible = ref(false);
const processImageObjectUrl = ref(''); // blob 转成的 object URL（用于 <img>）
const processImageLoading = ref(false);

/**
 * 安全释放 object URL，兼容极个别环境下 window.URL 尚未就绪的情况
 */
function safeRevokeObjectUrl(url: string) {
  if (!url) return;
  const u = typeof window !== 'undefined' ? window.URL : (globalThis as any)?.URL;
  if (u && typeof u.revokeObjectURL === 'function') {
    u.revokeObjectURL(url);
  }
}

/**
 * 办事咨询弹窗状态
 * @description 对应j前端的IM咨询功能
 */
const consultModalVisible = ref(false);
const consultUserId = ref('');
const consultUserName = ref('');

// ==================== 计算属性 ====================
/**
 * 计算序号
 * @description 根据当前页码和索引计算流程在列表中的序号，对应j前端表格的序号列
 */
function getSerialNumber(index: number): number {
  return (pagination.page - 1) * pagination.pageSize + index + 1;
}

/**
 * 获取自定义按钮列表
 * @description 解析 customButton 字段，返回 scene==2 的按钮列表
 * @param flow 流程定义对象
 * @returns 自定义按钮数组
 */
function getCustomButtons(flow: FlowDefinition): CustomButtonItem[] {
  const extra = flow as FlowDefinition & FlowDefinitionExtra;
  if (!extra.customButton) return [];
  try {
    const buttons = typeof extra.customButton === 'string' ? JSON.parse(extra.customButton) : extra.customButton;
    // 只返回 scene==2 的按钮（发起列表场景）
    return Array.isArray(buttons) ? buttons.filter((btn: CustomButtonItem) => btn.scene === 2) : [];
  } catch {
    return [];
  }
}

const filteredFlowList = computed(() => {
  if (!searchKeyword.value) return flowList.value;
  const keyword = searchKeyword.value.toLowerCase();
  return flowList.value.filter(
    flow => flow.name.toLowerCase().includes(keyword) || flow.description?.toLowerCase().includes(keyword)
  );
});

// ==================== 宫格卡片辅助 ====================
/** 流程未配置图标底色时的默认调色板，按序号取色避免整屏同色 */
const ICON_PALETTE = ['#3b82f6', '#8b5cf6', '#0ea5e9', '#10b981', '#f59e0b', '#f43f5e', '#14b8a6'];

/**
 * 计算宫格卡片图标底色
 * @param flow 流程定义
 * @param index 列表序号
 */
function iconStyle(flow: FlowDefinition, index: number) {
  const color = flow.color || ICON_PALETTE[index % ICON_PALETTE.length];
  return {
    backgroundColor: `color-mix(in srgb, ${color} 14%, transparent)`,
    borderColor: `color-mix(in srgb, ${color} 22%, transparent)`,
    color
  };
}

/**
 * 宫格卡片分类名
 * @description 后端 list 优先下发 categoryName，缺失时用分类树映射兜底（与表格「分类」列口径一致）
 */
function flowCategoryName(flow: FlowDefinition): string {
  if (flow.categoryName) return flow.categoryName;
  const cid = flow.categoryId;
  return (cid && categoryNameMap.value[String(cid)]) || '未分类';
}

/**
 * 宫格卡片管理部门名
 * @description deptName 优先，缺失时按 deptId 反查部门映射（与表格「管理部门」列口径一致）
 */
function flowDeptName(flow: FlowDefinition): string {
  return flow.deptName || resolveDeptNames(flow.deptId, undefined) || '未分配';
}

// ==================== 方法 ====================

/** 加载分类树 */
async function loadCategoryTree() {
  treeLoading.value = true;
  try {
    const res = await fetchCategoryDeployTree();
    categoryTree.value = res.data || [];
  } catch {
    message.error($t('workflow.fail'));
  } finally {
    treeLoading.value = false;
  }
}

/** 加载流程列表 */
async function loadFlowList() {
  loading.value = true;
  try {
    const params: Record<string, any> = {
      page: pagination.page,
      size: pagination.pageSize
    };

    if (searchKeyword.value) {
      // 发起列表按 keyword 过滤，后端 definition/list 也按 keyword 入参收口。
      params.keyword = searchKeyword.value;
    }
    if (selectedCategoryId.value) {
      params.cateId = selectedCategoryId.value;
    }
    if (activeTab.value === 'recent') {
      params.kind = 'recent';
    } else if (activeTab.value === 'favorite') {
      params.kind = 'favorite';
    } else {
      params.kind = 'query';
    }

    const res = await fetchLoadProcs(params);
    const payload = res.data;
    let rows: FlowDefinition[] = [];
    if (Array.isArray(payload)) {
      rows = payload;
      total.value = payload.length;
      paginationReactive.itemCount = payload.length;
    } else {
      rows = payload?.list || [];
      total.value = payload?.total || 0;
      paginationReactive.itemCount = payload?.total || 0;
    }

    flowList.value = rows;
  } catch {
    message.error($t('workflow.fail'));
  } finally {
    loading.value = false;
  }
}

/** 加载统计数据 */
async function loadCounts() {
  try {
    const res = await fetchGetListNum();
    counts.recent = res.data?.recent || 0;
    counts.query = res.data?.query || 0;
    counts.favorite = res.data?.favorite || 0;
  } catch {
    // ignore
  }
}

/** Tab切换 */
function handleTabChange(key: string) {
  activeTab.value = key;
  pagination.page = 1;
  selectedCategoryId.value = null;
  searchKeyword.value = '';
  loadFlowList();
}

/** 分类树选择 */
function handleTreeSelect(keys: string[], option: TreeOption[]) {
  selectedCategoryId.value = keys[0] || null;
  pagination.page = 1;
  loadFlowList();
}

/** 搜索 */
function handleSearch() {
  pagination.page = 1;
  loadFlowList();
}

/**
 * 点击「在线办理」：
 * 流程开启了「使用帮助」时先进入帮助详情页，真正新建流程交给详情页的「立即在线办理」；
 * 未开启（含配置服务不可用）保持原逻辑：启用引导走引导页，否则直接调用发起接口。
 * 防重按流程隔离：只锁当前流程 id，其他流程的按钮不受影响。
 */
async function handleStartFlow(flow: FlowDefinition) {
  const flowId = String(flow.id);
  if (startingIds.value.has(flowId)) return;
  startingIds.value.add(flowId);
  try {
    let helpEnabled = false;
    // 查开关期间按钮已有 loading，天然挡住本流程的连点
    try {
      helpEnabled = await isHelpEnabled(flowId);
    } catch {
      helpEnabled = false;
    }
    if (helpEnabled) {
      router.push({
        path: '/workflow/workflow/hall-config/preview',
        // 站内跳转也要显式全屏，否则会被当成应用内导航套上后台框架、内容区无法铺满。
        // procKey 必须随链接带过去：帮助页的「立即在线办理」发起流程时后端 Flowable 强依赖它，
        // 只带 definitionId 的旧链接虽然能回查，但多一次请求且链接失效时会发起失败。
        query: {
          definitionId: String(flow.id ?? ''),
          name: flow.name ?? '',
          procKey: String(flow.key ?? ''),
          _full: '1'
        }
      });
      return;
    }
    // 引导发起状态：1=启用引导，跳转到引导页；0=不启用直接发起
    const bootCreateStatus = (flow as any).bootCreateStatus;
    if (Number(bootCreateStatus) === 1) {
      router.push({ path: `/workflow/guide/${flow.id}` });
      return;
    }
    // 传统模式：跳过弹窗，直接调用发起接口新建流程
    await handleDirectStart(flow);
  } finally {
    startingIds.value.delete(flowId);
  }
}

/**
 * 直接发起流程（不弹框）
 * @description 在途判重由 handleStartFlow 的 startingIds 统一负责，这里只做请求与结果处理
 */
async function handleDirectStart(flow: FlowDefinition) {
  try {
    const res = await fetchStartProcess({
      procId: flow.id ?? '',
      procKey: flow.key ?? undefined,
      title: flow.name,
      urgency: (flow.defaultUrgency as 'general' | 'urgent' | 'very_urgent') || 'general'
    });

    message.success($t('workflow.form.submitSuccess'));

    // 发起后新开页进入办理详情，保留当前发起列表上下文。
    // definitionId 使用 res.data.procId（即 model_xxx:2:yyy 格式），不是 flow.id。
    if (res.data?.instId) {
      const instanceId = res.data.instId;
      const definitionId = res.data.procId || flow.id;
      window.open(
        `/workflow/form-detail/${encodeURIComponent(instanceId)}/${encodeURIComponent(definitionId)}` +
          `?instanceId=${encodeURIComponent(instanceId)}` +
          `&procId=${encodeURIComponent(definitionId)}` +
          `&stepId=&taskId=&view=true`,
        '_blank'
      );
    }

    loadFlowList();
    loadCounts();
  } catch {
    message.error($t('workflow.fail'));
  }
}

/** 发起流程 */
async function handleConfirmStart() {
  // 20261104-chenweihua：发起弹窗「确定」连点会创建两条重复工单，请求层已不再判重，
  // 这里用既有的 startLoading 做在途互斥（finally 复位，失败也不会卡住按钮）。
  if (startLoading.value) return;
  if (!startForm.title.trim()) {
    message.warning('请输入业务标题');
    return;
  }

  startLoading.value = true;
  try {
    const res = await fetchStartProcess({
      procId: startForm.definitionId || undefined,
      procKey: startForm.procKey || undefined,
      title: startForm.title,
      urgency: startForm.urgency
    });

    message.success($t('workflow.form.submitSuccess'));

    const recentIds = JSON.parse(localStorage.getItem('recent_flows') || '[]');
    const newIds = [startForm.definitionId, ...recentIds.filter((id: string) => id !== startForm.definitionId)].slice(
      0,
      20
    );
    localStorage.setItem('recent_flows', JSON.stringify(newIds));

    if (startForm.subscribe && res.data) {
      try {
        await fetchFlowSubscribe({ instId: res.data, type: 'all' });
        message.success('已成功订阅该业务');
      } catch {
        console.warn('订阅业务失败');
      }
    }

    startModalVisible.value = false;

    // 发起后新开页进入办理详情，保留当前发起列表上下文。
    // definitionId 使用 res.data.procId（即 model_xxx:2:yyy 格式），不是 startForm.definitionId。
    if (res.data?.instId) {
      const instanceId = res.data.instId;
      const definitionId = res.data.procId || startForm.definitionId;
      window.open(
        `/workflow/form-detail/${encodeURIComponent(instanceId)}/${encodeURIComponent(definitionId)}` +
          `?instanceId=${encodeURIComponent(instanceId)}` +
          `&procId=${encodeURIComponent(definitionId)}` +
          `&stepId=&taskId=&view=true`,
        '_blank'
      );
    }

    loadFlowList();
    loadCounts();
  } catch {
    message.error($t('workflow.fail'));
  } finally {
    startLoading.value = false;
  }
}

/** 收藏/取消收藏 */
async function handleToggleFavorite(flow: FlowDefinition, event: Event) {
  event.stopPropagation();
  const flowId = flow.id;
  // 20260719-防止快速重复点击：已在请求中则直接返回
  if (favoritingIds.value.has(flowId)) {
    return;
  }
  favoritingIds.value.add(flowId);

  const isCancel = Boolean(flow.collection);
  const procKey = flow.key || flow.id;
  try {
    if (isCancel) {
      await fetchCancelFavoriteByProcKey(procKey);
    } else {
      await fetchFavoriteByProcKey(procKey);
    }

    message.success(isCancel ? '取消收藏成功' : '收藏成功');
    loadFlowList();
    loadCounts();
  } catch {
    // 失败时静默，由全局拦截器统一提示（XML 未加载时会显示「发生未知异常」，等后端重启后即可恢复）
  } finally {
    favoritingIds.value.delete(flowId);
  }
}

/** 引导创建 */
function handleGuideCreate(flow: FlowDefinition, event: Event) {
  event.stopPropagation();
  router.push(`/workflow/guide/${flow.id}`);
}

/**
 * 查看流程图
 * @description 对应j前端 ProcessImage 组件的 showImage 方法
 * @param flow 流程定义对象
 * @param event 鼠标事件
 */
function handleViewImage(flow: FlowDefinition, event: Event) {
  event.stopPropagation();
  processImageLoading.value = true;
  processImageVisible.value = true;

  // 先清理旧 object URL，避免内存泄漏
  if (processImageObjectUrl.value) {
    safeRevokeObjectUrl(processImageObjectUrl.value);
    processImageObjectUrl.value = '';
  }

  // 【20260719 终极方案】用 XMLHttpRequest + onprogress + arraybuffer，
  // 完全绕开 axios 拦截器链。拿到 arraybuffer 后转 base64 → Blob → 显示。
  loadModelImageViaXhr(flow.id);
}

/**
 * 让当前焦点元素立刻失焦，避免后续 aria-hidden 包裹时触发 a11y 警告
 * （Blocked aria-hidden on an element because its descendant retained focus）
 */
function blurActiveElement() {
  if (typeof document === 'undefined') return;
  const active = document.activeElement as HTMLElement | null;
  if (active && typeof active.blur === 'function') {
    active.blur();
  }
}

/**
 * 业务图弹窗关闭前回调
 * @description 在 naive-ui 把 aria-hidden 打到祖先之前主动 blur 焦点元素
 */
function handleProcessImageBeforeLeave() {
  blurActiveElement();
}

/**
 * 业务图弹窗关闭后回调
 * @description NModal 的 after-leave 钩子，把尚存的 object URL 安全释放并清空 ref
 */
function handleProcessImageLeave() {
  if (processImageObjectUrl.value) {
    safeRevokeObjectUrl(processImageObjectUrl.value);
  }
  processImageObjectUrl.value = '';
}

/**
 * 用户关闭弹窗的瞬间（点 mask / Esc / 取消按钮），第一时间 blur
 */
function handleProcessImageUpdateShow(show: boolean) {
  if (!show) {
    blurActiveElement();
  }
}

/**
 * 用原生 XMLHttpRequest 直接请求 PNG 二进制。完全绕开 axios 所有拦截器。
 */
async function loadModelImageViaXhr(id: string | number) {
  try {
    // 走前端 vite proxy（/dev-api），由 vite 转发到 8083
    const apiPrefix = (import.meta.env.VITE_APP_BASE_API as string) || '/dev-api';
    const url = `${window.location.origin}${apiPrefix}/workflow/model/image/modelImage?id=${encodeURIComponent(String(id))}`;

    const arrayBuffer = await new Promise<ArrayBuffer>((resolve, reject) => {
      const xhr = new XMLHttpRequest();
      xhr.open('GET', url, true);
      xhr.responseType = 'arraybuffer';
      const token = getSessionToken() || '';
      const clientId = import.meta.env.VITE_APP_CLIENT_ID || '';
      if (token) xhr.setRequestHeader('Authorization', `Bearer ${token}`);
      if (clientId) xhr.setRequestHeader('clientid', clientId);
      xhr.setRequestHeader('Content-Language', 'zh_CN');

      xhr.onload = () => {
        if (xhr.status >= 200 && xhr.status < 300) {
          resolve(xhr.response);
        } else {
          reject(new Error(`HTTP ${xhr.status}`));
        }
      };
      xhr.onerror = () => reject(new Error('网络异常'));
      xhr.send();
    });

    if (!arrayBuffer || arrayBuffer.byteLength === 0) {
      processImageLoading.value = false;
      message.warning('该流程暂无业务图，请先发布流程');
      return;
    }

    const u8 = new Uint8Array(arrayBuffer);
    const isPngMagic = u8.length >= 4 && u8[0] === 0x89 && u8[1] === 0x50 && u8[2] === 0x4e && u8[3] === 0x47;

    if (!isPngMagic) {
      const text = new TextDecoder().decode(arrayBuffer);
      processImageLoading.value = false;
      try {
        const json = JSON.parse(text);
        message.warning(json.msg || '该流程暂无业务图，请先发布流程');
      } catch {
        message.warning('该流程暂无业务图，请先发布流程');
      }
      return;
    }

    const blob = new Blob([arrayBuffer], { type: 'image/png' });
    processImageObjectUrl.value = URL.createObjectURL(blob);
    processImageLoading.value = false;
  } catch (e: any) {
    processImageLoading.value = false;
    message.warning('该流程暂无业务图，请先发布流程');
  }
}

/**
 * 办事咨询
 * @description 对应j前端的 showConsultDialog 方法，点击后打开IM聊天窗口
 * @param flow 流程定义对象
 */
function handleConsult(flow: FlowDefinition) {
  const extra = flow as FlowDefinition & FlowDefinitionExtra;
  if (!extra.receiverUserId) return;
  consultUserId.value = extra.receiverUserId;
  consultUserName.value = extra.receiverUserName || '';
  dialog.warning({
    title: '办事咨询',
    content: `是否向【${consultUserName.value}】咨询该业务？`,
    positiveText: '确认',
    negativeText: '取消',
    onPositiveClick: () => {
      // 打开IM聊天窗口，对应j前端的 openImChat 方法
      message.info(`正在向【${consultUserName.value}】发起咨询...`);
      // 触发全局事件打开IM聊天
      window.dispatchEvent(
        new CustomEvent('open-im-chat', {
          detail: { userId: consultUserId.value }
        })
      );
    }
  });
}

/**
 * 处理自定义按钮点击
 * @description 对应j前端的 changeCustomBtn 方法
 * @param button 自定义按钮配置
 * @param flow 流程定义对象
 */
function handleCustomButtonClick(button: CustomButtonItem, flow: FlowDefinition) {
  if (button.type === 0) {
    // 打开应用 - 需要根据 appId 打开应用
    message.info(`打开应用: ${button.label}`);
  } else if (button.type === 1 && button.url) {
    // 跳转链接
    const parts = button.url.split('=');
    if (parts[0] === 'showIm') {
      // 打开IM聊天，与办事咨询类似
      const userId = parts[1];
      window.dispatchEvent(
        new CustomEvent('open-im-chat', {
          detail: { userId }
        })
      );
    } else {
      safeOpenUrl(button.url, '_blank');
    }
  }
}

/** 查看订阅流程 */
function handleSubscribedFlows() {
  message.info('订阅动态功能正在开发中，将在业务发起后显示订阅选项');
}

/** 刷新 */
function handleRefresh() {
  loadCategoryTree();
  loadCounts();
  loadFlowList();
}

// ==================== 生命周期 ====================
// 20260728-发起页首屏加载优化：
//   - 之前用 await 串行调 5 个接口（loadCategoryTree → loadDeptMap → loadFlowFallbackMap →
//     loadCounts → loadFlowList），其中 loadFlowFallbackMap 还会拉 1000 条 model 全量数据，
//     直接阻塞主列表的渲染（首屏体感"卡"）。
//   - 现在调整为：5 个请求并行启动，互不阻塞；loadFlowFallbackMap 直接删掉（已由后端
//     ProcessDefinitionApplicationService.list() 的 fillDeptFields() 替代）。
//   - 表格「分类」列：依赖后端 list() 直接下发的 categoryName。
//   - 表格「管理部门」列：依赖后端 list() 直接下发的 deptName。
//   - loadDeptMap() 仍保留作为最后兜底（应对历史数据 / 字段缺失），但不阻塞首屏。
onMounted(() => {
  // 首屏三件套：并行启动，主体请求互不阻塞
  loadCategoryTree();
  loadCounts();
  loadFlowList();

  // 兜底补齐：非首屏必需，发起即可
  loadDeptMap();

  // a11y 兜底：立刻安装
  installAriaHiddenFocusGuard();
});

onBeforeUnmount(() => {
  removeAriaHiddenFocusGuard();
});

/**
 * 全局 a11y 兜底：监听 focusin，若焦点元素位于 aria-hidden=true 的祖先链下，立刻 blur。
 * 解决第三方组件（naive-ui NModal/NDrawer 等）关闭时给祖先打 aria-hidden，但内部仍残留焦点
 * 引发的 DevTools 警告 "Blocked aria-hidden on an element because its descendant retained focus"。
 */
// 用 var 声明避免 ESM 模块顶层 let 在 setup 调用时仍处于 TDZ
// eslint-disable-next-line no-var
var focusinHandler: ((e: FocusEvent) => void) | null = null;

function installAriaHiddenFocusGuard() {
  if (typeof document === 'undefined' || focusinHandler) return;
  focusinHandler = (event: FocusEvent) => {
    const target = event.target as HTMLElement | null;
    if (!target) return;
    let node: HTMLElement | null = target;
    while (node && node !== document.body) {
      if (node.getAttribute && node.getAttribute('aria-hidden') === 'true') {
        if (typeof target.blur === 'function') {
          target.blur();
        }
        return;
      }
      node = node.parentElement;
    }
  };
  document.addEventListener('focusin', focusinHandler, true);
}

function removeAriaHiddenFocusGuard() {
  if (typeof document === 'undefined' || !focusinHandler) return;
  document.removeEventListener('focusin', focusinHandler, true);
  focusinHandler = null;
}
</script>

<template>
  <TableSiderLayout sider-title="业务分类" :sider-width="200">
    <!-- 左侧分类树 -->
    <template #sider>
      <NSpin :show="treeLoading">
        <NTree
          v-if="hasCategoryData"
          v-model:expanded-keys="expandedKeys"
          :data="treeData"
          :selected-keys="selectedCategoryId ? [selectedCategoryId] : []"
          block-line
          selectable
          @update:selected-keys="handleTreeSelect"
        />
        <NEmpty v-else-if="!treeLoading" :description="$t('workflow.noCategoryData')" class="py-8" />
      </NSpin>
    </template>

    <!-- 标题栏右侧操作按钮 -->
    <template #header-extra>
      <NButton size="tiny" quaternary :aria-label="$t('common.ariaLabel.refresh')" @click="loadCategoryTree">
        <template #icon>
          <Icon icon="material-symbols:refresh" aria-hidden="true" />
        </template>
      </NButton>
    </template>

    <!-- 右侧主内容 -->
    <template #default>
      <NCard :bordered="false" class="h-full">
        <!-- 统计卡片区域 -->
        <!-- 20260728-临时隐藏顶部统计卡片（最近使用 / 全部业务 / 我的收藏 / 订阅动态 四张卡片） -->
        <NGrid v-if="false" :cols="4" :x-gap="16" :y-gap="16" class="mb-4">
          <NGi>
            <NCard
              size="small"
              hoverable
              class="stat-card stat-card-recent"
              @click="
                activeTab = 'recent';
                loadFlowList();
              "
            >
              <div class="flex items-center justify-between">
                <div>
                  <div class="mb-1 text-xs text-gray-500">最近使用</div>
                  <div class="text-2xl text-primary font-bold">{{ counts.recent }}</div>
                </div>
                <div class="text-3xl opacity-20">
                  <Icon icon="material-symbols:history" aria-hidden="true" />
                </div>
              </div>
            </NCard>
          </NGi>
          <NGi>
            <NCard
              size="small"
              hoverable
              class="stat-card stat-card-all"
              @click="
                activeTab = 'all';
                loadFlowList();
              "
            >
              <div class="flex items-center justify-between">
                <div>
                  <div class="mb-1 text-xs text-gray-500">全部业务</div>
                  <div class="text-2xl text-info font-bold">{{ counts.query }}</div>
                </div>
                <div class="text-3xl opacity-20">
                  <Icon icon="material-symbols:apps" aria-hidden="true" />
                </div>
              </div>
            </NCard>
          </NGi>
          <NGi>
            <NCard
              size="small"
              hoverable
              class="stat-card stat-card-favorite"
              @click="
                activeTab = 'favorite';
                loadFlowList();
              "
            >
              <div class="flex items-center justify-between">
                <div>
                  <div class="mb-1 text-xs text-gray-500">我的收藏</div>
                  <div class="text-2xl text-warning font-bold">{{ counts.favorite }}</div>
                </div>
                <div class="text-3xl opacity-20">
                  <Icon icon="material-symbols:star" aria-hidden="true" />
                </div>
              </div>
            </NCard>
          </NGi>
          <NGi>
            <NCard size="small" hoverable class="stat-card stat-card-subscribe" @click="handleSubscribedFlows">
              <div class="flex items-center justify-between">
                <div>
                  <div class="mb-1 text-xs text-gray-500">订阅动态</div>
                  <div class="text-2xl text-success font-bold">订阅</div>
                </div>
                <div class="text-3xl opacity-20">
                  <Icon icon="material-symbols:notifications-outline" aria-hidden="true" />
                </div>
              </div>
            </NCard>
          </NGi>
        </NGrid>

        <!-- 顶部Tab + 搜索操作栏（强制同一行、垂直居中） -->
        <div class="start-toolbar no-tabs-underline mt-0">
          <NTabs v-model:value="activeTab" type="line" animated class="min-w-0 flex-1" @update:value="handleTabChange">
            <NTabPane name="recent">
              <template #tab>
                <!-- 计数直接拼在标题后（最近(3)），与左侧分类树「财务审批(2)」的展示口径一致 -->
                <span>
                  最近
                  <span v-if="counts.recent > 0">({{ counts.recent }})</span>
                </span>
              </template>
            </NTabPane>
            <NTabPane name="all">
              <template #tab>
                <span>
                  所有
                  <span v-if="counts.query > 0">({{ counts.query }})</span>
                </span>
              </template>
            </NTabPane>
            <NTabPane name="favorite">
              <template #tab>
                <span>
                  收藏
                  <span v-if="counts.favorite > 0">({{ counts.favorite }})</span>
                </span>
              </template>
            </NTabPane>
          </NTabs>

          <!-- 搜索和操作栏 -->
          <div class="start-toolbar-actions">
            <NInput
              v-model:value="searchKeyword"
              :placeholder="$t('workflow.searchPlaceholder')"
              clearable
              style="width: 240px"
              @keyup.enter="handleSearch"
            >
              <template #prefix>
                <Icon icon="material-symbols:search" aria-hidden="true" />
              </template>
            </NInput>

            <NSpace>
              <NButton type="primary" @click="handleSearch">
                {{ $t('common.search') }}
              </NButton>
              <NButton @click="handleRefresh">
                <template #icon>
                  <Icon icon="material-symbols:refresh" aria-hidden="true" />
                </template>
                {{ $t('common.refresh') }}
              </NButton>

              <!-- 视图切换：默认宫格，与业务申办(external)页一致 -->
              <div class="view-switch" role="group" aria-label="视图模式">
                <NTooltip>
                  <template #trigger>
                    <button
                      type="button"
                      class="view-btn"
                      :class="{ active: viewMode === 'grid' }"
                      aria-label="宫格视图"
                      @click="viewMode = 'grid'"
                    >
                      <NIcon aria-hidden="true"><GridOutline /></NIcon>
                    </button>
                  </template>
                  宫格视图
                </NTooltip>
                <NTooltip>
                  <template #trigger>
                    <button
                      type="button"
                      class="view-btn"
                      :class="{ active: viewMode === 'list' }"
                      aria-label="列表视图"
                      @click="viewMode = 'list'"
                    >
                      <NIcon aria-hidden="true"><ListOutline /></NIcon>
                    </button>
                  </template>
                  列表视图
                </NTooltip>
              </div>
            </NSpace>
          </div>
        </div>

        <!-- 业务列表：宫格 / 表格两种视图 -->
        <div class="mt-4">
          <!-- 宫格视图 -->
          <div v-if="viewMode === 'grid' && filteredFlowList.length > 0" class="start-grid">
            <article v-for="(flow, index) in filteredFlowList" :key="flow.id" class="start-card">
              <div class="card-top">
                <div class="flow-icon" :style="iconStyle(flow, index)">
                  <NImage
                    v-if="flow.icon"
                    :src="flow.icon"
                    :preview-disabled="true"
                    width="28"
                    height="28"
                    object-fit="contain"
                  />
                  <span v-else>{{ flow.name?.charAt(0) || 'W' }}</span>
                </div>
                <div class="card-heading">
                  <div class="flow-name" :title="flow.name">{{ flow.name }}</div>
                </div>
                <!-- 收藏 / 取消收藏：与表格操作列同一逻辑 -->
                <NTooltip>
                  <template #trigger>
                    <NButton
                      size="tiny"
                      quaternary
                      circle
                      :loading="favoritingIds.has(flow.id)"
                      :disabled="favoritingIds.has(flow.id)"
                      @click="handleToggleFavorite(flow, $event)"
                    >
                      <template #icon>
                        <NIcon aria-hidden="true">
                          <Icon
                            :icon="flow.collection ? 'material-symbols:star' : 'material-symbols:star-outline'"
                            :class="flow.collection ? 'text-yellow-500' : 'text-gray-400'"
                          />
                        </NIcon>
                      </template>
                    </NButton>
                  </template>
                  {{ flow.collection ? '取消收藏' : '收藏' }}
                </NTooltip>
              </div>
              <p class="flow-desc" :title="flow.description">{{ flow.description || '暂无流程说明' }}</p>
              <div class="card-footer">
                <div class="footer-left">
                  <span class="footer-hint" :title="flowCategoryName(flow)">{{ flowCategoryName(flow) }}</span>
                  <span class="footer-hint" :title="flowDeptName(flow)">{{ flowDeptName(flow) }}</span>
                </div>
                <NSpace class="footer-actions" :size="6" :wrap="false">
                  <NButton size="small" @click="handleViewImage(flow, $event)">流程图</NButton>
                  <NButton
                    size="small"
                    type="primary"
                    :loading="startingIds.has(flow.id)"
                    :disabled="flow.status === 'deleted'"
                    @click="handleStartFlow(flow)"
                  >
                    在线办理
                  </NButton>
                </NSpace>
              </div>
            </article>
          </div>

          <!-- 列表视图（表格） -->
          <NDataTable
            v-else-if="viewMode === 'list' && filteredFlowList.length > 0"
            :columns="flowTableColumns"
            :data="filteredFlowList"
            :loading="loading"
            :pagination="paginationReactive"
            :row-key="(row: FlowDefinition) => row.id"
            :bordered="false"
            :striped="true"
            size="medium"
          />

          <NEmpty v-else :description="$t('workflow.noProcesses')" class="mt-8" />

          <!-- 宫格分页：表格自带分页，宫格需单独渲染 -->
          <div v-if="viewMode === 'grid' && filteredFlowList.length > 0" class="grid-pagination">
            <NPagination
              :page="pagination.page"
              :page-size="pagination.pageSize"
              :page-sizes="pagination.pageSizes"
              :item-count="paginationReactive.itemCount"
              show-size-picker
              @update:page="pagination.onChange"
              @update:page-size="pagination.onUpdatePageSize"
            />
          </div>
        </div>
      </NCard>

      <!-- 发起业务弹窗 -->
      <NModal
        v-model:show="startModalVisible"
        preset="dialog"
        :title="$t('workflow.startProcess')"
        positive-text="确认发起"
        negative-text="取消"
        :loading="startLoading"
        style="width: 500px"
        @positive-click="handleConfirmStart"
      >
        <NForm :model="startForm" label-placement="top">
          <NFormItem :label="$t('workflow.processName')">
            <div class="text-base font-medium">{{ selectedFlowDetail?.name }}</div>
          </NFormItem>
          <NFormItem :label="$t('workflow.form.title')" required>
            <NInput v-model:value="startForm.title" placeholder="请输入业务标题" />
          </NFormItem>
          <NFormItem :label="$t('workflow.urgency.general')">
            <NSelect v-model:value="startForm.urgency" :options="urgencyOptions" style="width: 100%" />
          </NFormItem>
          <NFormItem label="发起后订阅">
            <NSwitch v-model="startForm.subscribe" />
            <span class="ml-2 text-xs text-gray-500">订阅后可接收该业务的后续动态通知</span>
          </NFormItem>
        </NForm>
      </NModal>

      <!-- 业务图查看弹窗 -->
      <NModal
        v-model:show="processImageVisible"
        preset="card"
        title="业务图"
        style="width: 1100px; max-width: 95vw"
        :bordered="false"
        content-style="padding: 12px;"
        @update:show="handleProcessImageUpdateShow"
        @before-leave="handleProcessImageBeforeLeave"
        @after-leave="handleProcessImageLeave"
      >
        <NSpin :show="processImageLoading">
          <div style="margin: 0; padding: 0; text-align: center">
            <img
              v-if="processImageObjectUrl"
              :src="processImageObjectUrl"
              alt="业务图"
              style="display: block; max-width: 100%; width: auto; height: auto; margin: 0 auto; padding: 0"
            />
            <NEmpty v-else-if="!processImageLoading" description="暂无流程图，请确认流程已部署" />
          </div>
        </NSpin>
      </NModal>
    </template>
  </TableSiderLayout>
</template>

<style scoped>
.flow-card {
  transition:
    transform 0.3s ease,
    opacity 0.3s ease,
    background-color 0.3s ease,
    border-color 0.3s ease,
    color 0.3s ease,
    box-shadow 0.3s ease;
}

.flow-card:hover {
  transform: translateY(-2px);
  box-shadow: 0 4px 12px rgba(0, 0, 0, 0.1);
}

:deep(.line-clamp-2) {
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
  overflow: hidden;
}

/* 统计卡片样式 */
.stat-card {
  cursor: pointer;
  transition:
    transform 0.3s ease,
    opacity 0.3s ease,
    background-color 0.3s ease,
    border-color 0.3s ease,
    color 0.3s ease,
    box-shadow 0.3s ease;
}

/* 统计卡片 hover 效果（与其他卡片一致） */
.stat-card {
  transition:
    transform 0.2s ease,
    box-shadow 0.2s ease;
}

.stat-card:hover {
  transform: translateY(-2px);
  box-shadow: 0 4px 12px rgba(0, 0, 0, 0.1);
}

.ml-2 {
  margin-left: 8px;
}

/* 仅本区域内的 Tabs 去掉底部灰线，不影响其他页面 */
.no-tabs-underline :deep(.n-tabs .n-tabs-nav--line-type.n-tabs-nav--top .n-tabs-nav-scroll-content) {
  border-bottom: none !important;
}

/* ========== 顶部 Tab + 搜索操作栏：同一行、垂直居中 ========== */
.start-toolbar {
  display: flex;
  flex-wrap: nowrap;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
}

/* Tab 区域可压缩，避免把右侧搜索栏挤出可视区 */
.start-toolbar :deep(.n-tabs) {
  min-width: 0;
}

.start-toolbar :deep(.n-tabs-nav) {
  margin-bottom: 0;
}

.start-toolbar-actions {
  display: flex;
  flex-wrap: nowrap;
  align-items: center;
  gap: 12px;
  flex-shrink: 0;
}

/* 本页卡片去掉内容区上下内边距，首屏更紧凑 */
:deep(.n-card > .n-card-content) {
  padding-top: 0;
  padding-bottom: 0;
}

/* ========== 视图切换（与业务申办 external 页一致） ========== */
.view-switch {
  display: flex;
  align-items: center;
  gap: 2px;
  padding: 3px;
  margin-left: 4px;
  border: 1px solid var(--line-color, rgba(0, 0, 0, 0.08));
  border-radius: 9px;
  background: var(--fill-2, #f7f8fa);
}

.view-btn {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 28px;
  height: 26px;
  padding: 0;
  border: 0;
  border-radius: 6px;
  background: transparent;
  color: var(--text-3, #888);
  font-size: 16px;
  cursor: pointer;
  transition:
    background-color 0.18s,
    color 0.18s;
}

.view-btn:hover {
  color: rgb(var(--primary-color, 22 93 255));
}

.view-btn.active {
  background: var(--surface-bg-color, #fff);
  color: rgb(var(--primary-color, 22 93 255));
  box-shadow: var(--shadow-1, 0 2px 8px rgba(0, 0, 0, 0.06));
}

/* ========== 宫格视图 ========== */
.start-grid {
  display: grid;
  /* auto-fill 保证卡片等宽，不足一行时不会被拉成通栏 */
  grid-template-columns: repeat(auto-fill, minmax(232px, 1fr));
  gap: 16px;
}

.start-card {
  display: flex;
  flex-direction: column;
  min-height: 196px;
  padding: 16px;
  border: 1px solid var(--line-color, rgba(0, 0, 0, 0.08));
  border-radius: 12px;
  background: var(--surface-bg-color, #fff);
  transition:
    transform 0.2s ease,
    box-shadow 0.2s ease,
    border-color 0.2s ease;
}

.start-card:hover {
  transform: translateY(-3px);
  border-color: rgb(var(--primary-color, 22 93 255) / 45%);
  box-shadow: var(--shadow-2, 0 10px 24px -8px rgba(0, 0, 0, 0.12));
}

.card-top {
  display: flex;
  align-items: center;
  gap: 12px;
  min-width: 0;
}

.flow-icon {
  width: 44px;
  height: 44px;
  flex-shrink: 0;
  display: flex;
  align-items: center;
  justify-content: center;
  border: 1px solid transparent;
  border-radius: 12px;
  font-size: 20px;
  font-weight: 600;
  overflow: hidden;
}

.card-heading {
  flex: 1;
  min-width: 0;
}

.flow-name {
  font-size: 15px;
  font-weight: 600;
  color: var(--text-1, #1a1a1a);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.flow-desc {
  flex: 1;
  margin: 14px 0 12px;
  font-size: 13px;
  line-height: 1.55;
  color: var(--text-2, #666);
  overflow: hidden;
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
}

.card-footer {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  margin-top: 14px;
  padding-top: 12px;
  border-top: 1px solid var(--line-color, rgba(0, 0, 0, 0.08));
}

/* 左侧「分类 / 部门」纵向两行，部门单独一行 */
.footer-left {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 2px;
  flex: 1;
  min-width: 0;
  overflow: hidden;
}

.footer-hint {
  max-width: 100%;
  font-size: 12px;
  color: var(--text-3, #888);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  min-width: 0;
}

/* 操作按钮固定在右侧，与左侧两行文字保持同一行并垂直居中 */
.footer-actions {
  flex-shrink: 0;
}

.grid-pagination {
  display: flex;
  justify-content: flex-end;
  margin-top: 16px;
}

@media (max-width: 720px) {
  .start-grid {
    grid-template-columns: 1fr;
  }
}
</style>
