/**
 * 流程定义列表的「分类树 + 列表数据」加载逻辑。
 *
 * 依赖：workflow 侧三个只读接口（classification allTree / definition published / definition drafts）。
 * 被依赖：definition/index.vue（唯一调用方）。
 * 约束：本文件只管「取数与分页」，不碰任何弹窗与按钮动作；
 *   写操作后要刷新列表时由页面调用这里返回的 loadData。
 */
import { computed, reactive, ref } from 'vue';
import { useMessage } from 'naive-ui';
import type { TreeOption } from 'naive-ui';
import {
  fetchCategoryAllFlowTree,
  fetchDraftDefinitionList,
  fetchPublishedDefinitionList
} from '@/service/api/workflow';
import type { FlowCategory, FlowDefinition } from '@/service/api/workflow/types';
import { $t } from '@/locales';

/**
 * 20261107-chenweihua-分页口径修正：单次合并最多取回的行数。
 *
 * 【原问题】published 与 drafts 是两个独立分页源，各自按 pageNum/pageSize 取一页再拼接：
 *   第 1 页实际是「已部署第 1 页 + 草稿第 1 页」，最多 2×pageSize 行；分页器显示的总条数
 *   却是两源 total 之和，翻页时行内容与页号并不连续（像跳页），末页行数也不可预期。
 *
 * 【为什么不改成「把页码换算给两源」】两源各自在自己后端排序+过滤，前端没有任何信息
 *   能算出「合并后的第 N 条落在哪一源的第几页」。真正连续的分页必须由一个源统一输出；
 *   在两源接口维持现状的前提下，只能先取回合并后的完整集合再本地切页。
 *
 * 【代价与边界】最多取 500 行（与后端 listDrafts 的 safeSize 上限对齐）；超过时只展示
 *   前 500 行，itemCount 如实反映截断后的行数。彻底方案是后端提供统一分页接口，
 *   届时应把这里换回真实分页参数。
 */
const MERGE_SCAN_LIMIT = 500;

/** 将后端分类树数据转换为 NTree 需要的格式 */
function transformTreeData(data: FlowCategory[]): TreeOption[] {
  if (!data || !Array.isArray(data) || data.length === 0) return [];
  return data
    .filter(item => item && item.id)
    .map(item => {
      const hasChildren = item.children && Array.isArray(item.children) && item.children.length > 0;
      return {
        key: String(item.id),
        label: item.name || (item as any).categoryName || '未命名',
        isLeaf: !hasChildren,
        // children 只在 hasChildren 时取，但类型上是可选字段；补 [] 让递归调用类型闭合，
        // 空数组会直接返回 []，与「无子节点」语义一致。
        ...(hasChildren && { children: transformTreeData(item.children || []) })
      };
    });
}

export function useDefinitionList() {
  const message = useMessage();

  const loading = ref(false);
  const treeLoading = ref(false);
  const tableData = ref<FlowDefinition[]>([]);
  /** 两源合并去重后的完整集合（≤ MERGE_SCAN_LIMIT）；翻页只在这里切片，不再请求 */
  const mergedRows = ref<FlowDefinition[]>([]);

  const categoryTree = ref<FlowCategory[]>([]);
  const expandedKeys = ref<string[]>([]);
  const selectedCategoryId = ref<string | null>(null);
  const searchKeyword = ref('');

  /** 转换后的分类树数据 */
  const treeData = computed(() => transformTreeData(categoryTree.value));
  /** 是否有分类数据 */
  const hasCategoryData = computed(() => treeData.value.length > 0);

  const pagination = reactive({
    page: 1,
    pageSize: 20,
    itemCount: 0,
    showSizePicker: true,
    pageSizes: [10, 20, 50, 100],
    onChange: (page: number) => {
      pagination.page = page;
      slicePage();
    },
    onUpdatePageSize: (size: number) => {
      pagination.pageSize = size;
      pagination.page = 1;
      slicePage();
    }
  });

  /**
   * 按当前页码切出本页数据。
   *
   * 数据已在 entered 时整份取回（见 loadData），所以翻页是纯客户端切片，不再打接口；
   * 数据变更靠「操作后自动刷新」与右上角刷新按钮回到最新。
   * 分页器总条数必须绑 itemCount，否则 NDataTable 会拿 tableData.length 当总数，
   * 永远只有一页 —— 这也是原先「翻页像跳页」的另一半原因。
   */
  function slicePage() {
    const rows = mergedRows.value;
    let start = (pagination.page - 1) * pagination.pageSize;
    // 行数变少时（删除/筛选后回到本页）当前页可能越界，回退到最后一页，避免空白页
    if (rows.length > 0 && start >= rows.length) {
      pagination.page = Math.max(1, Math.ceil(rows.length / pagination.pageSize));
      start = (pagination.page - 1) * pagination.pageSize;
    }
    pagination.itemCount = rows.length;
    tableData.value = rows.slice(start, start + pagination.pageSize);
  }

  async function loadCategoryTree() {
    treeLoading.value = true;
    try {
      const res = await fetchCategoryAllFlowTree({ isDeleted: 0 });
      categoryTree.value = res.data || [];
    } catch {
      message.error($t('workflow.fail'));
    } finally {
      treeLoading.value = false;
    }
  }

  /**
   * 加载流程定义列表（已部署 + 草稿两个单源接口并行，前端合并去重后本地切页）。
   *
   * <p>字段映射说明（后端 ProcessDefinitionDTO -> 前端展示）:
   * - categoryName -> 业务分类（旧字段名 catename 由列渲染兜底）
   * - createTime   -> 创建日期
   * - creatorName  -> 创建人
   * - deptName     -> 管理部门
   * - status       -> 流程状态
   * - version      -> 版本号
   *
   * <p>合并规则（按 modelKey）：
   * - 已部署行优先（published / suspended / deleted）
   * - 草稿行仅当 modelKey 未在已部署列表时展示（draft / publish_pending）
   * - 同一 modelKey 只出现一次
   */
  async function loadData() {
    loading.value = true;
    try {
      // 显式声明可选字段，避免把 keyword/categoryId 挂到字面量推断出的窄类型上
      const listParams: { pageNum: number; pageSize: number; keyword?: string; categoryId?: string } = {
        pageNum: 1,
        pageSize: MERGE_SCAN_LIMIT
      };
      if (searchKeyword.value) listParams.keyword = searchKeyword.value;
      if (selectedCategoryId.value) listParams.categoryId = selectedCategoryId.value;

      // 并行调两个单源接口
      //   - /published: Flowable 权威源（已部署）
      //   - /drafts:    fe_wf_model 单源（草稿/未发布）
      const [publishedRes, draftRes] = await Promise.allSettled([
        fetchPublishedDefinitionList(listParams),
        fetchDraftDefinitionList(listParams)
      ]);

      const deployed: any[] = publishedRes.status === 'fulfilled' ? publishedRes.value.data?.list || [] : [];
      const drafts: any[] = draftRes.status === 'fulfilled' ? draftRes.value.data?.list || [] : [];

      // 已部署行的 modelKey 集合，用于过滤草稿（避免重复）
      const deployedKeys = new Set<string>();
      for (const item of deployed) {
        const k = item.key || item.modelKey;
        if (k) deployedKeys.add(k);
      }

      const mappedDeployed = deployed.map((item: any) => ({
        ...item,
        modelKey: item.key || item.modelKey,
        categoryName: item.categoryName || '',
        createTime: item.createTime || '',
        status: item.status || (item.version > 0 ? 'published' : 'draft'),
        creatorName: item.creatorName || '',
        deptName: item.deptName || '',
        isDeleted: Boolean(item.isDeleted)
      }));
      const mappedDrafts = drafts
        .filter((item: any) => !deployedKeys.has(item.key || item.modelKey))
        .map((item: any) => ({
          ...item,
          modelKey: item.key || item.modelKey,
          categoryName: item.categoryName || '',
          createTime: item.createTime || '',
          status: item.status || 'draft',
          creatorName: item.creatorName || '',
          deptName: item.deptName || '',
          isDeleted: Boolean(item.isDeleted)
        }));

      // 合并：已部署优先（同 modelKey 只出现一次）
      mergedRows.value = [...mappedDeployed, ...mappedDrafts];
      slicePage();
    } catch {
      message.error($t('workflow.fail'));
    } finally {
      loading.value = false;
    }
  }

  function handleTreeSelect(keys: string[]) {
    selectedCategoryId.value = keys[0] || null;
    pagination.page = 1;
    loadData();
  }

  function handleSearch() {
    pagination.page = 1;
    loadData();
  }

  function handleReset() {
    searchKeyword.value = '';
    selectedCategoryId.value = null;
    pagination.page = 1;
    loadData();
  }

  return {
    loading,
    treeLoading,
    tableData,
    pagination,
    categoryTree,
    expandedKeys,
    selectedCategoryId,
    searchKeyword,
    treeData,
    hasCategoryData,
    loadCategoryTree,
    loadData,
    handleTreeSelect,
    handleSearch,
    handleReset
  };
}
