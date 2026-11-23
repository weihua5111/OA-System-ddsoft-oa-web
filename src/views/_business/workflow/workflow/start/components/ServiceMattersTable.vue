<script setup lang="ts">
/**
 * 办事服务台 - 统一表格视图（ServiceMattersTable）
 * @description 供以下路由复用：
 *   - /workflow/workflow/one-start
 *   - /workflow/workflow/one-start1
 *   - /workflow/workflow/one-start2
 *   - /workflow/workflow/one-start3
 *   - /workflow/workflow/one-start5
 *
 * 表格列、数据、操作 100% 与 workflow/start/index.vue 一致：
 *   列：序号 / 业务名称 / 版本 / 分类 / 管理部门 / 描述 / 操作
 *   操作：在线办理 / 流程图 / 咨询（可选）/ 收藏切换 / 自定义按钮(scene==2)
 *
 * Props：
 *   - title: 顶部 Banner 上的标题（默认"办事服务台"）
 *   - bannerImg: 顶部 Banner 图片（默认 /image/matters.jpg）
 */
import { computed, h, onMounted, reactive, ref } from 'vue';
import { useRouter } from 'vue-router';
import {
  NButton,
  NDataTable,
  NEmpty,
  NIcon,
  NInput,
  NModal,
  NSpace,
  NSpin,
  NTag,
  useDialog,
  useMessage
} from 'naive-ui';
import type { DataTableColumns } from 'naive-ui';
import {
  fetchCancelFavoriteByProcKey,
  fetchCategoryDeployTree,
  fetchFavoriteByProcKey,
  fetchLoadProcs,
  fetchModelList,
  fetchStartProcess
} from '@/service/api/workflow';
import { fetchGetDeptList } from '@/service/api/system/dept';
import type { FlowCategory, FlowDefinition } from '@/service/api/workflow/types';
import { safeOpenUrl } from '@/utils/safeUrl';
import { $t } from '@/locales';
import Icon from '@/components/common/Icon.vue';
import { useProcessImage } from '../../../composables/use-process-image';

interface Props {
  title?: string;
  bannerImg?: string;
  /** 视图模式：
   *  - table    默认：完整顶部 Banner + tab 筛选 + 表格（办事服务台 / one-start / 3 / 5）
   *  - timeline 时间轴样式：按主题分组的时间轴 + 事项卡片（one-start1）
   *  - circle   圆形分类样式：顶部圆形分类宫格 + 下方表格（one-start2）
   */
  mode?: 'table' | 'timeline' | 'circle';
}
type ViewMode = NonNullable<Props['mode']>;
const props = withDefaults(defineProps<Props>(), {
  title: '办事服务台',
  bannerImg: '/image/matters.jpg',
  mode: 'table'
});

const router = useRouter();
const message = useMessage();
const dialog = useDialog();

// ==================== 类型定义 ====================

interface FlowDefinitionExtra {
  traditionCreateStatus?: number;
  traditionCreateValue?: string;
  bootCreateStatus?: number;
  bootCreateValue?: string;
  receiverUserId?: string;
  receiverUserName?: string;
  collection?: boolean;
  customButton?: string | CustomButtonItem[];
  instNum?: number;
}

interface CustomButtonItem {
  scene?: number;
  value?: string;
  label?: string;
  type?: number;
  appId?: string;
  appName?: string;
  url?: string;
}

interface DeptOption {
  label: string;
  value: number | string;
}

// ==================== 状态 ====================
const loading = ref(false);
const treeLoading = ref(false);

const selectKey = ref<number>(1);
const searchName = ref('');

const categoryTree = ref<FlowCategory[]>([]);
const selectActiveId = ref<number | string>(0);

const deptOptions = ref<DeptOption[]>([]);
const selectedDeptId = ref<string | null>(null);

const tableData = ref<FlowDefinition[]>([]);
const total = ref(0);
const pagination = reactive({
  page: 1,
  pageSize: 30,
  showSizePicker: true,
  pageSizes: [10, 20, 30, 50],
  itemCount: 0,
  onChange: (page: number) => {
    pagination.page = page;
    loadData();
  },
  onUpdatePageSize: (size: number) => {
    pagination.pageSize = size;
    pagination.page = 1;
    loadData();
  }
});

// ==================== 分类 tag 辅助 ====================
function getItemInstNum(item: FlowCategory) {
  return (item as FlowCategory & { instNum?: number }).instNum;
}
function hasInstNum(item: FlowCategory) {
  const num = getItemInstNum(item);
  return Boolean(num) && Number(num) > 0;
}

// ==================== 与 workflow/start/index.vue 一致的渲染依赖 ====================
const favoritingIds = ref<Set<string>>(new Set());
const directStartLoading = ref(false);
const directStartId = ref<string | undefined>(undefined);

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

const deptNameMap = ref<Record<string, string>>({});
const flowCategoryFallback = ref<Record<string, string>>({});
const flowDeptFallback = ref<Record<string, string>>({});

/** 取分类名的首字（用于圆形分类视图） */
function circleChar(name?: string): string {
  if (!name) return '·';
  const trimmed = String(name).trim();
  return trimmed.charAt(0) || '·';
}

/** 时间轴视图：按主题（categoryName）分组的事项列表 */
interface TimelineGroup {
  key: string;
  title: string;
  items: FlowDefinition[];
}
const timelineGroups = computed<TimelineGroup[]>(() => {
  const rows = tableData.value || [];
  const groupMap = new Map<string, TimelineGroup>();
  for (const row of rows) {
    const title = (row as any).categoryName || categoryNameMap.value[String((row as any).categoryId ?? '')] || '其他';
    const key = String((row as any).categoryId ?? 'other');
    if (!groupMap.has(key)) {
      groupMap.set(key, { key, title, items: [] });
    }
    groupMap.get(key)!.items.push(row);
  }
  // 如果只有一个分组且没分类信息，不显示时间轴（保持空态）
  return Array.from(groupMap.values());
});

function lookupFallback(map: Record<string, string>, row: any): string {
  const keys = [row?.modelKey, row?.key, row?.procDefKey, row?.id, row?.modelId];
  for (const k of keys) {
    if (k == null || k === '') continue;
    const v = map[String(k)];
    if (v) return v;
  }
  return '';
}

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
    // 失败不影响主流程
  }
}

function resolveDeptNames(rawDeptId: string | number | undefined, rawDeptName: string | undefined): string {
  if (rawDeptName) return rawDeptName;
  if (rawDeptId == null || rawDeptId === '') return '';
  return String(rawDeptId)
    .split(/[,,]/)
    .map(id => deptNameMap.value[String(id).trim()] || id)
    .filter(Boolean)
    .join(', ');
}

async function loadFlowFallbackMap() {
  try {
    const res = await fetchModelList({ pageNum: 1, pageSize: 1000 });
    const payload = (res as any)?.data;
    const list: any[] = Array.isArray(payload) ? payload : payload?.list || payload?.rows || [];
    const cat: Record<string, string> = {};
    const dep: Record<string, string> = {};
    for (const item of list) {
      if (!item) continue;
      const keys: string[] = [];
      if (item.modelKey) keys.push(String(item.modelKey));
      if (item.key) keys.push(String(item.key));
      if (item.procDefKey) keys.push(String(item.procDefKey));
      if (item.id) keys.push(String(item.id));
      if (item.modelId) keys.push(String(item.modelId));
      if (!keys.length) continue;

      const catName =
        item.catename || item.categoryName || (item.categoryId && categoryNameMap.value[String(item.categoryId)]) || '';
      const depName = item.deptName || (item.deptId ? resolveDeptNames(item.deptId, undefined) : '') || '';

      for (const k of keys) {
        if (catName) cat[k] = catName;
        if (depName) dep[k] = depName;
      }
    }
    flowCategoryFallback.value = cat;
    flowDeptFallback.value = dep;
  } catch {
    // 兜底失败不影响主流程
  }
}

// ==================== 序号 ====================
function getSerialNumber(index: number): number {
  return (pagination.page - 1) * pagination.pageSize + index + 1;
}

// ==================== 流程图 ====================
const {
  visible: processImageVisible,
  loading: processImageLoading,
  objectUrl: processImageObjectUrl,
  open: openProcessImage,
  close: closeProcessImage
} = useProcessImage();

function handleViewImage(flow: FlowDefinition, event: Event) {
  event.stopPropagation();
  openProcessImage(flow.id, () => {
    message.warning('该流程暂无业务图，请先发布流程');
  });
}

// ==================== 收藏切换 ====================
async function handleToggleFavorite(flow: FlowDefinition, event: Event) {
  event.stopPropagation();
  const flowId = flow.id;
  if (favoritingIds.value.has(flowId)) return;
  favoritingIds.value.add(flowId);
  const isCancel = Boolean((flow as FlowDefinition & FlowDefinitionExtra).collection);
  const procKey = flow.key || flow.id;
  try {
    if (isCancel) {
      await fetchCancelFavoriteByProcKey(procKey);
    } else {
      await fetchFavoriteByProcKey(procKey);
    }
    message.success(isCancel ? '取消收藏成功' : '收藏成功');
    loadData();
  } catch {
    message.error($t('workflow.fail'));
  } finally {
    favoritingIds.value.delete(flowId);
  }
}

// ==================== 在线办理 ====================
function handleStartFlow(flow: FlowDefinition) {
  const bootCreateStatus = (flow as any).bootCreateStatus;
  if (Number(bootCreateStatus) === 1) {
    router.push({ path: `/workflow/guide/${flow.id}` });
    return;
  }
  handleDirectStart(flow);
}

async function handleDirectStart(flow: FlowDefinition) {
  directStartLoading.value = true;
  directStartId.value = flow.id;
  try {
    const res = await fetchStartProcess({
      procId: flow.id ?? '',
      procKey: flow.key ?? undefined,
      title: flow.name,
      urgency: ((flow as any).defaultUrgency as 'general' | 'urgent' | 'very_urgent') || 'general'
    });
    message.success($t('workflow.form.submitSuccess'));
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
    loadData();
  } catch {
    message.error($t('workflow.fail'));
  } finally {
    directStartLoading.value = false;
    directStartId.value = undefined;
  }
}

/** 时间轴模式用：直接发起并打开新页 */
function handleStartProcess(flow: FlowDefinition) {
  handleStartFlow(flow);
}

// ==================== 办事咨询 ====================
function handleConsult(flow: FlowDefinition) {
  const extra = flow as FlowDefinition & FlowDefinitionExtra;
  if (!extra.receiverUserId) return;
  dialog.warning({
    title: '办事咨询',
    content: `是否向【${extra.receiverUserName || ''}】咨询该业务？`,
    positiveText: '确认',
    negativeText: '取消',
    onPositiveClick: () => {
      message.info(`正在向【${extra.receiverUserName || ''}】发起咨询...`);
      window.dispatchEvent(new CustomEvent('open-im-chat', { detail: { userId: extra.receiverUserId } }));
    }
  });
}

// ==================== 自定义按钮 ====================
function handleCustomButtonClick(button: CustomButtonItem, _flow: FlowDefinition) {
  if (button.type === 0) {
    message.info(`打开应用: ${button.label}`);
  } else if (button.type === 1 && button.url) {
    const parts = button.url.split('=');
    if (parts[0] === 'showIm') {
      window.dispatchEvent(new CustomEvent('open-im-chat', { detail: { userId: parts[1] } }));
    } else {
      safeOpenUrl(button.url, '_blank');
    }
  }
}

// ==================== 表格列定义（与 workflow/start/index.vue 完全一致） ====================
const columns = computed<DataTableColumns<FlowDefinition>>(() => [
  {
    title: '序号',
    key: 'index',
    width: 64,
    render: (_row, index) => getSerialNumber(index)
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
      const fb = lookupFallback(flowCategoryFallback.value, row);
      if (fb) return fb;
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
      const fb = lookupFallback(flowDeptFallback.value, row);
      if (fb) return fb;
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
    fixed: 'right',
    render: (row: FlowDefinition) => {
      const buttons: any[] = [];

      buttons.push(
        h(
          NButton,
          {
            size: 'small',
            type: 'primary',
            loading: directStartLoading.value,
            disabled: (row as any).status === 'deleted',
            onClick: () => handleStartFlow(row)
          },
          () => '在线办理'
        )
      );

      buttons.push(h(NButton, { size: 'small', onClick: (e: MouseEvent) => handleViewImage(row, e) }, () => '流程图'));

      const extra = row as FlowDefinition & FlowDefinitionExtra;
      if (extra.receiverUserId) {
        buttons.push(h(NButton, { size: 'small', type: 'info', onClick: () => handleConsult(row) }, () => '咨询'));
      }

      buttons.push(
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
                  icon: (row as any).collection ? 'material-symbols:star' : 'material-symbols:star-outline',
                  class: (row as any).collection ? 'text-yellow-500' : 'text-gray-400'
                })
              )
          }
        )
      );

      const customButtons = (row as FlowDefinition & FlowDefinitionExtra).customButton;
      if (customButtons) {
        try {
          const btns = typeof customButtons === 'string' ? JSON.parse(customButtons) : customButtons;
          if (Array.isArray(btns)) {
            btns.forEach((item: CustomButtonItem) => {
              if (item.scene == 2 && (item.value || item.label)) {
                buttons.push(
                  h(
                    NButton,
                    {
                      size: 'small',
                      type: 'default',
                      onClick: () => handleCustomButtonClick(item, row)
                    },
                    () => item.label || item.value || '自定义'
                  )
                );
              }
            });
          }
        } catch {
          /* ignore */
        }
      }

      return h(NSpace, { size: 'small' }, () => buttons);
    }
  }
]);

// ==================== 顶部 tab / 搜索 ====================
function handleTabChange(key: number) {
  selectKey.value = key;
  pagination.page = 1;
  if (key !== 2) selectActiveId.value = 0;
  if (key !== 4) selectedDeptId.value = null;
  // 切到按部门时若还没聚合过，触发一次聚合
  if (key === 4 && deptOptions.value.length === 0) {
    loadDeptOptions();
  }
  loadData();
}

function handleCategorySelect(id: number | string) {
  selectActiveId.value = id;
  pagination.page = 1;
  loadData();
}

function handleDeptChange(deptId: string | null) {
  selectedDeptId.value = deptId;
  pagination.page = 1;
  loadData();
}

function handleSearch() {
  pagination.page = 1;
  loadData();
}

// ==================== 加载分类树 ====================
async function loadCategoryTree() {
  treeLoading.value = true;
  try {
    const res = await fetchCategoryDeployTree();
    const tree = Array.isArray(res)
      ? res
      : Array.isArray(res?.rows)
        ? res.rows
        : Array.isArray(res?.data)
          ? res.data
          : [];
    categoryTree.value = tree;
  } catch {
    message.error($t('workflow.fail'));
  } finally {
    treeLoading.value = false;
  }
}

// 按部门：聚合流程数据中实际出现过的管理部门
async function loadDeptOptions() {
  try {
    // 分页拉取所有 kind=query 的流程定义，聚合其中的管理部门
    const allRows: FlowDefinition[] = [];
    const pageSize = 200;
    let page = 1;
    let totalCount = Infinity;
    while (allRows.length < totalCount && page <= 20) {
      const res = await fetchLoadProcs({
        kind: 'query',
        page,
        size: pageSize
      } as unknown as Record<string, string>);
      const payload = (res as any)?.data ?? res;
      const rows: FlowDefinition[] = Array.isArray(payload)
        ? payload
        : Array.isArray(payload?.list)
          ? payload.list
          : Array.isArray(payload?.rows)
            ? payload.rows
            : [];
      const total = Number(payload?.total ?? payload?.totalCount ?? 0);
      if (Number.isFinite(total) && total > 0) totalCount = total;
      allRows.push(...rows);
      if (rows.length === 0) break;
      if (rows.length < pageSize) break;
      page += 1;
    }
    const map = new Map<string, { label: string }>();
    const pushByDept = (row: any) => {
      // 聚合管理部门 tag：复用表格列渲染的兜底链（row.deptName → resolveDeptNames → flowDeptFallback）。
      // 后端 /workflow/definition/list 多数情况下只下发 deptId（部门 ID 串），不下发 deptName；
      // 不走 resolveDeptNames 翻译的话 tag 会全部丢失。
      const rawName = row?.deptName;
      const resolved =
        (rawName && String(rawName).trim()) ||
        resolveDeptNames(row?.deptId, undefined) ||
        lookupFallback(flowDeptFallback.value, row);
      if (!resolved) return;
      // 管理部门字段可能是逗号/分号/顿号/空格分隔的多部门串
      String(resolved)
        .split(/[,，、;；\s]+/)
        .map(s => s.trim())
        .filter(Boolean)
        .forEach(name => {
          if (!map.has(name)) map.set(name, { label: name });
        });
    };
    allRows.forEach(pushByDept);

    deptOptions.value = Array.from(map.entries()).map(([label]) => ({
      label,
      value: label
    }));
  } catch {
    deptOptions.value = [];
  }
}

// ==================== 加载流程列表 ====================
async function loadData() {
  loading.value = true;
  try {
    let kind: string;
    if (selectKey.value === 1) kind = 'recent';
    else if (selectKey.value === 3) kind = 'favorite';
    else kind = 'query';

    const params: Record<string, unknown> = {
      page: pagination.page,
      size: pagination.pageSize,
      kind
    };
    if (searchName.value) params.keyword = searchName.value;
    if (selectKey.value === 2 && selectActiveId.value !== 0) {
      params.cateId = selectActiveId.value;
    }
    if (selectKey.value === 4 && selectedDeptId.value) {
      // 选中具体部门时传部门名，让后端 SQL 用 LIKE 过滤
      const selected = deptOptions.value.find(d => String(d.value) === String(selectedDeptId.value));
      params.deptId = selected?.label ?? selectedDeptId.value;
    }

    const res = await fetchLoadProcs(params as Record<string, string>);
    const payload = (res as any).data ?? res;
    let rows: FlowDefinition[] = [];
    let totalCount = 0;
    if (Array.isArray(payload)) {
      rows = payload;
      totalCount = payload.length;
    } else if (Array.isArray(payload?.list)) {
      rows = payload.list;
      totalCount = payload.total || 0;
    } else if (Array.isArray(payload?.rows)) {
      rows = payload.rows;
      totalCount = payload.total || 0;
    }
    tableData.value = rows;
    total.value = totalCount;
    pagination.itemCount = totalCount;
  } catch {
    message.error($t('workflow.fail'));
  } finally {
    loading.value = false;
  }
}

onMounted(async () => {
  // 关键：loadDeptMap / loadFlowFallbackMap 必须先于 loadDeptOptions 跑完，
  // 因为 loadDeptOptions 里的 pushByDept 会用 deptNameMap + flowDeptFallback 翻译 deptId → deptName。
  await loadCategoryTree();
  await loadDeptMap();
  await loadFlowFallbackMap();
  await loadDeptOptions();
  loadData();
});
</script>

<template>
  <div class="service-matters-table" :class="`is-mode-${props.mode}`">
    <!-- ===================== table 模式 ===================== -->
    <template v-if="props.mode === 'table'">
      <!-- 顶部整块：图片 + 筛选 + 分类 + 表格 -->
      <div class="service-card">
        <div class="service-img-wrap">
          <img :src="props.bannerImg" alt="" class="service-img" />
          <div class="service-title">{{ props.title }}</div>

          <!-- 筛选行：tab 居左、搜索居右（浮在图片底部） -->
          <div class="filter-row">
            <div class="service-tabs">
              <div class="tab-container">
                <div
                  class="tab-item"
                  :class="{ active: selectKey === 1 }"
                  role="button"
                  tabindex="0"
                  @click="handleTabChange(1)"
                  @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
                  @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
                >
                  按热度
                </div>
                <div
                  class="tab-item"
                  :class="{ active: selectKey === 2 }"
                  role="button"
                  tabindex="0"
                  @click="handleTabChange(2)"
                  @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
                  @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
                >
                  按主题
                </div>
                <div
                  class="tab-item"
                  :class="{ active: selectKey === 4 }"
                  role="button"
                  tabindex="0"
                  @click="handleTabChange(4)"
                  @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
                  @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
                >
                  按部门
                </div>
                <div
                  class="tab-item"
                  :class="{ active: selectKey === 3 }"
                  role="button"
                  tabindex="0"
                  @click="handleTabChange(3)"
                  @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
                  @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
                >
                  按收藏
                </div>
              </div>
            </div>
            <div class="service-search">
              <NInput
                v-model:value="searchName"
                placeholder="请输入搜索词"
                clearable
                class="search-input"
                @keyup.enter="handleSearch"
                @search="handleSearch"
              />
            </div>
          </div>
        </div>

        <!-- 按主题：分类标签 -->
        <div v-if="selectKey === 2" class="category-tags">
          <NSpin :show="treeLoading">
            <div
              class="classify-tag"
              :class="{ active: selectActiveId === 0 }"
              role="button"
              tabindex="0"
              @click="handleCategorySelect(0)"
              @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
              @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
            >
              <span class="classify-tag__name">全部</span>
              <NTag v-if="total > 0" type="warning" size="small" round>{{ total }}</NTag>
            </div>
            <div
              v-for="item in categoryTree"
              :key="item.id"
              class="classify-tag"
              :class="{ active: selectActiveId === item.id }"
              role="button"
              tabindex="0"
              @click="handleCategorySelect(item.id)"
              @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
              @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
            >
              <span class="classify-tag__name">{{ item.name }}</span>
              <NTag v-if="hasInstNum(item)" type="warning" size="small" round>{{ getItemInstNum(item) }}</NTag>
            </div>
          </NSpin>
        </div>

        <!-- 按部门：部门标签 -->
        <div v-if="selectKey === 4" class="category-tags">
          <NSpin :show="treeLoading">
            <div
              class="classify-tag"
              :class="{ active: selectedDeptId === null }"
              role="button"
              tabindex="0"
              @click="handleDeptChange(null)"
              @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
              @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
            >
              <span class="classify-tag__name">全部</span>
              <NTag v-if="total > 0" type="warning" size="small" round>{{ total }}</NTag>
            </div>
            <div
              v-for="item in deptOptions"
              :key="item.value"
              class="classify-tag"
              :class="{ active: selectedDeptId === item.value }"
              role="button"
              tabindex="0"
              @click="handleDeptChange(item.value)"
              @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
              @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
            >
              <span class="classify-tag__name">{{ item.label }}</span>
            </div>
          </NSpin>
        </div>

        <!-- 流程表格 -->
        <div class="table-wrap">
          <NDataTable
            v-model:loading="loading"
            :columns="columns"
            :data="tableData"
            :pagination="pagination"
            :row-key="(row: FlowDefinition) => row.id"
            :scroll-x="1200"
            :bottom-bordered="true"
            :single-line="false"
            striped
          />

          <NEmpty v-if="!loading && tableData.length === 0" description="暂无数据" class="mt-8" />
        </div>
      </div>
    </template>

    <!-- ===================== timeline 模式 ===================== -->
    <template v-else-if="props.mode === 'timeline'">
      <div class="timeline-card">
        <!-- 顶部条：标题 + 搜索 -->
        <div class="timeline-header">
          <div class="timeline-header__title">{{ props.title }}</div>
          <div class="timeline-header__search">
            <NInput
              v-model:value="searchName"
              placeholder="请输入搜索词"
              clearable
              class="search-input"
              @keyup.enter="handleSearch"
              @search="handleSearch"
            />
          </div>
        </div>

        <!-- 时间轴视图：按主题分组的时间节点 + 事项卡片 -->
        <div class="timeline-wrap">
          <NSpin :show="loading || treeLoading">
            <NEmpty v-if="!loading && timelineGroups.length === 0" description="暂无数据" />
            <div v-for="group in timelineGroups" :key="group.key" class="timeline-node">
              <div class="timeline-node__line">
                <div class="timeline-node__dot" />
              </div>
              <div class="timeline-node__content">
                <div class="timeline-node__header">
                  <span class="timeline-node__title">{{ group.title }}</span>
                  <NTag size="small" round type="info">{{ group.items.length }}</NTag>
                </div>
                <div class="timeline-node__items">
                  <div v-for="row in group.items" :key="row.id" class="timeline-item-card">
                    <div class="timeline-item-card__main">
                      <div class="timeline-item-card__name">{{ row.name || row.processDefinitionName }}</div>
                      <div class="timeline-item-card__desc">
                        {{ row.description || row.categoryName || '—' }}
                      </div>
                      <div class="timeline-item-card__meta">
                        <span v-if="row.version">版本 v{{ row.version }}</span>
                        <span v-if="row.categoryName">· {{ row.categoryName }}</span>
                      </div>
                    </div>
                    <div class="timeline-item-card__actions">
                      <NButton
                        type="primary"
                        size="small"
                        :loading="directStartLoading && directStartId === row.id"
                        @click="handleStartProcess(row)"
                      >
                        在线办理
                      </NButton>
                      <NButton size="small" quaternary @click="openProcessImage(row)">流程图</NButton>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </NSpin>
        </div>
      </div>
    </template>

    <!-- ===================== circle 模式 ===================== -->
    <template v-else>
      <div class="circle-card">
        <!-- 顶部条：标题 + 搜索 -->
        <div class="circle-header">
          <div class="circle-header__title">{{ props.title }}</div>
          <div class="circle-header__search">
            <NInput
              v-model:value="searchName"
              placeholder="请输入搜索词"
              clearable
              class="search-input"
              @keyup.enter="handleSearch"
              @search="handleSearch"
            />
          </div>
        </div>

        <!-- 顶部圆形分类宫格 -->
        <div class="circle-grid">
          <NSpin :show="treeLoading">
            <div
              class="circle-item"
              :class="{ active: selectActiveId === 0 }"
              role="button"
              tabindex="0"
              @click="handleCategorySelect(0)"
              @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
              @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
            >
              <div class="circle-item__bg">
                <span class="circle-item__char">全</span>
              </div>
              <div class="circle-item__name">全部</div>
              <NTag v-if="total > 0" size="small" round type="error" class="circle-item__badge">{{ total }}</NTag>
            </div>
            <div
              v-for="item in categoryTree"
              :key="item.id"
              class="circle-item"
              :class="{ active: selectActiveId === item.id }"
              role="button"
              tabindex="0"
              @click="handleCategorySelect(item.id)"
              @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
              @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
            >
              <div class="circle-item__bg">
                <span class="circle-item__char">{{ circleChar(item.name) }}</span>
              </div>
              <div class="circle-item__name">{{ item.name }}</div>
              <NTag v-if="hasInstNum(item)" size="small" round type="error" class="circle-item__badge">
                {{ getItemInstNum(item) }}
              </NTag>
            </div>
          </NSpin>
        </div>

        <!-- 下方表格 -->
        <div class="circle-table-wrap">
          <NDataTable
            v-model:loading="loading"
            :columns="columns"
            :data="tableData"
            :pagination="pagination"
            :row-key="(row: FlowDefinition) => row.id"
            :scroll-x="1200"
            :bottom-bordered="true"
            :single-line="false"
            striped
          />
          <NEmpty v-if="!loading && tableData.length === 0" description="暂无数据" class="mt-8" />
        </div>
      </div>
    </template>

    <!-- 业务图查看弹窗 -->
    <NModal
      :show="processImageVisible"
      preset="card"
      title="业务图"
      style="width: 1100px; max-width: 95vw"
      :bordered="false"
      content-style="padding: 12px;"
      @update:show="
        (s: boolean) => {
          if (!s) closeProcessImage();
          else processImageVisible = true;
        }
      "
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
  </div>
</template>

<style scoped>
.service-matters-table {
  padding: 16px;
}

.service-card {
  position: relative;
  background: rgb(var(--container-bg-color));
  border-radius: 12px;
  box-shadow: 0 2px 8px rgba(0, 0, 0, 0.06);
  overflow: hidden;
  border: 1px solid #eef0f3;
}

.service-img-wrap {
  position: relative;
  display: block;
  width: 100%;
  height: 165px;
  overflow: hidden;
}

.service-img {
  display: block;
  width: 100%;
  height: 100%;
  object-fit: cover;
}

.service-title {
  position: absolute;
  left: 32px;
  top: 28px;
  font-size: 28px;
  font-weight: 700;
  color: #fff;
  z-index: 3;
  text-shadow: 0 2px 8px rgba(0, 0, 0, 0.45);
}

.filter-row {
  position: absolute;
  left: 0;
  right: 0;
  bottom: 0;
  z-index: 4;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  padding: 14px 24px;
}

.service-tabs {
  display: flex;
  justify-content: flex-start;
}

.tab-container {
  display: flex;
  background: rgba(255, 255, 255, 0.88);
  backdrop-filter: blur(6px);
  -webkit-backdrop-filter: blur(6px);
  border-radius: 8px;
  overflow: hidden;
  border: none;
  height: 38px;
  align-items: stretch;
  gap: 4px;
  padding: 2px;
}

.tab-item {
  padding: 0 22px;
  height: 34px;
  line-height: 34px;
  cursor: pointer;
  color: #4a5568;
  font-size: 14px;
  transition:
    transform 0.3s,
    opacity 0.3s,
    background-color 0.3s,
    border-color 0.3s,
    color 0.3s,
    box-shadow 0.3s;
  background: transparent;
  white-space: nowrap;
  border-radius: 6px;
  display: inline-flex;
  align-items: center;
}

.tab-item:hover {
  color: rgb(var(--primary-color));
  background: rgba(var(--primary-color), 0.08);
}

.tab-item.active {
  background: rgb(var(--primary-color));
  color: #fff;
  font-weight: 500;
}

.service-search {
  display: flex;
  align-items: center;
}

.search-input {
  width: 220px;
  border-radius: 8px;
  background: rgba(255, 255, 255, 0.92);
  backdrop-filter: blur(4px);
}

.table-wrap {
  padding: 16px 20px 20px;
}

.category-tags {
  display: flex;
  flex-wrap: wrap;
  padding: 16px 20px 12px;
}

.classify-tag {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  margin-right: 8px;
  margin-bottom: 8px;
  background: rgb(var(--container-bg-color));
  border: 1px solid #e6e8eb;
  padding: 6px 16px;
  border-radius: 6px;
  cursor: pointer;
  transition:
    transform 0.3s,
    opacity 0.3s,
    background-color 0.3s,
    border-color 0.3s,
    color 0.3s,
    box-shadow 0.3s;
  color: #4a5568;
  font-size: 14px;
  height: 36px;
  box-shadow: 0 1px 2px rgba(0, 0, 0, 0.03);
}

.classify-tag:hover {
  border-color: rgb(var(--primary-color));
  color: rgb(var(--primary-color));
  box-shadow: 0 2px 8px rgba(var(--primary-color), 0.15);
  transform: translateY(-1px);
}

.classify-tag.active {
  background: rgb(var(--primary-color));
  color: #fff;
  border-color: rgb(var(--primary-color));
  box-shadow: 0 2px 8px rgba(var(--primary-color), 0.25);
}

.classify-tag.active .classify-tag__name {
  color: #fff;
}

/* active 态下 NTag 反色：白底 + 主题色字 + 无边框，数字清晰可见 */
.classify-tag.active :deep(.n-tag) {
  background: rgb(var(--container-bg-color)) !important;
  border: none !important;
  color: rgb(var(--primary-color)) !important;
}

.classify-tag__name {
  line-height: 1;
}

.mt-8 {
  margin-top: 32px;
}

/* ==================================================
 * Timeline 模式
 * ================================================== */
.timeline-card,
.circle-card {
  background: rgb(var(--container-bg-color));
  border-radius: 12px;
  box-shadow: 0 2px 8px rgba(0, 0, 0, 0.06);
  border: 1px solid #eef0f3;
  overflow: hidden;
}

.timeline-header,
.circle-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  padding: 20px 24px;
  border-bottom: 1px solid #f0f2f5;
  background: linear-gradient(135deg, rgba(var(--primary-color), 0.04), rgba(var(--primary-color), 0.01));
}

.timeline-header__title,
.circle-header__title {
  font-size: 22px;
  font-weight: 700;
  color: rgb(var(--primary-color));
  letter-spacing: 0.5px;
}

.timeline-header__search,
.circle-header__search {
  width: 320px;
  max-width: 50%;
}

.timeline-wrap {
  padding: 8px 24px 24px;
}

.timeline-node {
  position: relative;
  display: flex;
  gap: 16px;
  padding: 8px 0;
}

.timeline-node__line {
  position: relative;
  flex-shrink: 0;
  width: 16px;
  display: flex;
  flex-direction: column;
  align-items: center;
}

.timeline-node__line::before {
  content: '';
  position: absolute;
  top: 0;
  bottom: 0;
  left: 50%;
  width: 2px;
  background: #eef0f3;
  transform: translateX(-50%);
}

.timeline-node:first-child .timeline-node__line::before {
  top: 12px;
}

.timeline-node:last-child .timeline-node__line::before {
  bottom: calc(100% - 12px);
}

.timeline-node:only-child .timeline-node__line::before {
  display: none;
}

.timeline-node__dot {
  position: relative;
  z-index: 1;
  margin-top: 18px;
  width: 12px;
  height: 12px;
  border-radius: 50%;
  background: rgb(var(--primary-color));
  box-shadow: 0 0 0 4px rgba(var(--primary-color), 0.15);
  flex-shrink: 0;
}

.timeline-node__content {
  flex: 1;
  min-width: 0;
}

.timeline-node__header {
  display: flex;
  align-items: center;
  gap: 8px;
  margin: 12px 0 8px;
}

.timeline-node__title {
  font-size: 16px;
  font-weight: 600;
  color: var(--text-1);
}

.timeline-node__items {
  display: flex;
  flex-direction: column;
  gap: 8px;
  padding-bottom: 8px;
}

.timeline-item-card {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  padding: 14px 16px;
  background: #fafbfc;
  border: 1px solid #eef0f3;
  border-radius: 8px;
  transition:
    transform 0.2s,
    opacity 0.2s,
    background-color 0.2s,
    border-color 0.2s,
    color 0.2s,
    box-shadow 0.2s;
}

.timeline-item-card:hover {
  border-color: rgb(var(--primary-color));
  background: rgb(var(--container-bg-color));
  box-shadow: 0 4px 12px rgba(var(--primary-color), 0.12);
}

.timeline-item-card__main {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.timeline-item-card__name {
  font-size: 15px;
  font-weight: 600;
  color: var(--text-1);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.timeline-item-card__desc {
  font-size: 13px;
  color: #4a5568;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.timeline-item-card__meta {
  font-size: 12px;
  color: var(--text-3);
  display: flex;
  gap: 4px;
}

.timeline-item-card__actions {
  display: flex;
  gap: 8px;
  flex-shrink: 0;
}

/* ==================================================
 * Circle 模式
 * ================================================== */
.circle-grid {
  display: flex;
  flex-wrap: wrap;
  gap: 12px;
  padding: 20px 24px;
  border-bottom: 1px solid #f0f2f5;
}

.circle-item {
  position: relative;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: flex-start;
  gap: 8px;
  width: 96px;
  padding: 8px 4px 12px;
  cursor: pointer;
  border-radius: 10px;
  transition:
    transform 0.2s,
    opacity 0.2s,
    background-color 0.2s,
    border-color 0.2s,
    color 0.2s,
    box-shadow 0.2s;
  background: transparent;
}

.circle-item:hover {
  background: rgba(var(--primary-color), 0.04);
  transform: translateY(-2px);
}

.circle-item.active {
  background: rgba(var(--primary-color), 0.08);
}

.circle-item__bg {
  width: 56px;
  height: 56px;
  border-radius: 50%;
  display: flex;
  align-items: center;
  justify-content: center;
  background: linear-gradient(135deg, rgba(var(--primary-color), 0.18), rgba(var(--primary-color), 0.05));
  color: rgb(var(--primary-color));
  font-size: 22px;
  font-weight: 600;
  border: 2px solid rgba(var(--primary-color), 0.2);
  transition:
    transform 0.2s,
    opacity 0.2s,
    background-color 0.2s,
    border-color 0.2s,
    color 0.2s,
    box-shadow 0.2s;
}

.circle-item:hover .circle-item__bg,
.circle-item.active .circle-item__bg {
  background: rgb(var(--primary-color));
  color: #fff;
  border-color: rgb(var(--primary-color));
  box-shadow: 0 6px 16px rgba(var(--primary-color), 0.3);
}

.circle-item__name {
  font-size: 13px;
  color: var(--text-1);
  text-align: center;
  max-width: 100%;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.circle-item.active .circle-item__name {
  color: rgb(var(--primary-color));
  font-weight: 600;
}

.circle-item__badge {
  position: absolute;
  top: 4px;
  right: 12px;
}

.circle-table-wrap {
  padding: 8px 16px 16px;
}
</style>
