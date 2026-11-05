<script setup lang="ts">
/**
 * 流程定义 - 流程定义列表页面
 * 对应j前端 ProcessDefine.vue
 *
 * 功能:
 * 1. 左侧分类树（带实例数量）
 * 2. 流程列表（名称、版本、状态、分类、创建人）
 * 3. 新建/编辑/删除
 * 4. 步骤设置、权限设置、BPMN编辑器入口
 * 5. 外部使用开关
 * 6. 恢复已删除流程
 * 7. 属性、引导、编辑器、业务图、权限、名称、删除/恢复操作按钮
 */
import { defineOptions } from 'vue';
import { computed, onMounted, reactive, ref } from 'vue';
import { h } from 'vue';
import { useRouter } from 'vue-router';
import {
  NButton,
  NCard,
  NCheckbox,
  NDataTable,
  NDrawer,
  NDropdown,
  NIcon,
  NInput,
  NModal,
  NPopconfirm,
  NSpace,
  NSpin,
  NSwitch,
  NTag,
  NTooltip,
  NTree,
  useDialog,
  useMessage
} from 'naive-ui';
import type { DataTableColumns, TreeOption } from 'naive-ui';
import {
  fetchCategoryAllFlowTree,
  fetchDeleteModel,
  fetchDeployModel,
  fetchDraftDefinitionList,
  fetchExternalLink,
  fetchLatestDeployedVersion,
  fetchPublishedDefinitionList,
  fetchPurgeModel,
  fetchRestoreModel,
  fetchUndeployModel,
  fetchUpdateExternalUse,
  fetchUpdateModelStatus
} from '@/service/api/workflow';
import { fetchModelDetail, fetchRecordModelOpLog } from '@/service/api/workflow/model';
import type { FlowCategory, FlowDefinition } from '@/service/api/workflow/types';
import type { DeployResult } from '@/service/api/workflow/model';
import { useSubmitGuard } from '@/composables/useSubmitGuard';
import { useAuth } from '@/hooks/business/auth';
import Icon from '@/components/common/Icon.vue';
import TableSiderLayout from '@/components/advanced/table-sider-layout.vue';
import { $t } from '@/locales';
// 20261102-性能修复：原写法是 `import { DepartmentSelector, ... } from '@/views/design/components/selectors'`
// （桶文件），改成**逐个直连**组件文件。
// 【为什么要改】桶文件 src/views/design/components/selectors/index.ts 用的是
// `export { default as X } from '../X/index.vue'` 再导出形式，dev（原生 ESM）下
// 只要引入这个桶，它就**全部** 6 个组件都会被真实请求并转译 —— 与本页只用到 4 个无关，
// 白拉 FormSelector + SelectorDemo（后者还是演示页）。
// 【为什么不能只删这两行 import】类型 DeptItem/PositionItem/RoleItem/UserItem 只定义在桶里，
// 所以类型仍从桶导入，但用 `import type` 显式标注：显式 type 导入被 esbuild **整条删除**，
// 不会留下任何运行时模块请求（本页 tsconfig 只有 isolatedModules，没开 verbatimModuleSyntax，
// 用 `import type` 而不是行内 `type` 修饰符，是为了不把「是否擦除」寄托在编译器推断上）。
import DepartmentSelector from '@/views/design/components/DepartmentSelector/index.vue';
import PositionSelector from '@/views/design/components/PositionSelector/index.vue';
import RoleSelector from '@/views/design/components/RoleSelector/index.vue';
import UserSelector from '@/views/design/components/UserSelector/index.vue';
import type { DeptItem, PositionItem, RoleItem, UserItem } from '@/views/design/components/selectors';
import ProcessDefAddModal from '../settings/ProcessDefAddModal.vue';
// 2026-11-03：「引导」功能与「使用帮助」（独立配置页 /workflow/workflow/hall-config）功能重复，
// 暂时注释掉 GuideConfigView 引用，待后续决定是否合并或彻底移除。
// import GuideConfigView from '../guide-config/index.vue';
import AuthoritySettingsDrawer from '../settings/permission/index.vue';
import SetNumberModal from './components/SetNumberModal.vue';
import WorkNameExpressionModal from './components/WorkNameExpressionModal.vue';
import ModelOpLogPanel from './components/ModelOpLogPanel.vue';
// FlowEngine 流程模块样式 - 与j前端 100% 对齐
import '../styles/flow-module.scss';

defineOptions({ name: 'WorkflowDefinitionIndex' });

const router = useRouter();
const message = useMessage();
const dialog = useDialog();
const { hasRole } = useAuth();

// ==================== 状态 ====================
const loading = ref(false);
const treeLoading = ref(false);

/**
 * 20261104-chenweihua-写操作防重提交：
 * 请求层的全局判重已经删掉（它只比对 url + 请求体，参数放在 query 上的写接口请求体恒空，
 * 于是把「5 秒内先恢复 A 再恢复 B」这种正常连续操作也拦成一条莫名其妙的报错，
 * 反过来又拦不住间隔超过 5 秒的真实双击），防重下沉到用户点击的这一层：
 * 同类写操作在途时第二次直接忽略，同时把 submitting 绑到对应确认按钮的 loading 上。
 * 一个入口一份，并且必须**解构**出 ref 再绑定（模板/渲染函数只对 setup 顶层绑定自动解包，
 * 写成 obj.submitting 会把 Ref 对象当布尔值，按钮会永久转圈）。
 */
const { submitting: restoreSubmitting, guard: guardRestore } = useSubmitGuard();
const { submitting: purgeSubmitting, guard: guardPurge } = useSubmitGuard();
// guardDeploy 的按钮态直接写在自己的弹窗实例 loading 上（见 handlePublish），这里不再取 submitting
const { guard: guardDeploy } = useSubmitGuard();
const { submitting: undeploySubmitting, guard: guardUndeploy } = useSubmitGuard();
const { submitting: externalUseSubmitting, guard: guardExternalUse } = useSubmitGuard();

const tableData = ref<FlowDefinition[]>([]);
const pagination = reactive({
  page: 1,
  pageSize: 20,
  showSizePicker: true,
  pageSizes: [10, 20, 50, 100],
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
const total = ref(0);
const latestDeployedHash = ref<Record<string, string>>({});

const categoryTree = ref<FlowCategory[]>([]);
const expandedKeys = ref<string[]>([]);
const selectedCategoryId = ref<string | null>(null);
const searchKeyword = ref('');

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
        ...(hasChildren && { children: transformTreeData(item.children) })
      };
    });
}

/** 转换后的分类树数据 */
const treeData = computed(() => transformTreeData(categoryTree.value));

/** 是否有分类数据 */
const hasCategoryData = computed(() => treeData.value.length > 0);

/**
 * 从 axios 错误对象中提取后端返回的业务错误信息。
 * 优先级: error.response.data.msg > error.message > fallback
 */
function getErrorMessage(err: any, fallback: string): string {
  const fromBackend = err?.response?.data?.msg;
  if (typeof fromBackend === 'string' && fromBackend.trim()) {
    return fromBackend;
  }
  const fromMsg = err?.message;
  if (typeof fromMsg === 'string' && fromMsg.trim()) {
    return fromMsg;
  }
  return fallback;
}

// ==================== 新建/编辑流程弹窗状态 ====================
const defAddModalVisible = ref(false);
const defAddModalMode = ref<'create' | 'edit'>('create');
const defAddModalData = ref<any>(null);

// ==================== 编号设置弹窗状态 ====================
// 对应j前端 setNumber 组件
const setNumberModalVisible = ref(false);
const setNumberDefinitionId = ref<string>('');

// ==================== 引导配置弹窗状态（已注释：与「使用帮助」功能重复） ====================
// 使用完整的 guide-config/index.vue 组件
// const guideConfigModalVisible = ref(false);
// const guideConfigDefinitionId = ref<string>('');

// ==================== 工作名称表达式弹窗状态 ====================
// 对应j前端 workNameExpression 组件
const workNameExpressionModalVisible = ref(false);
const workNameExpressionDefinitionId = ref<string>('');
/**
 * 20261102-修复（审计项⑥）：步骤设置是 (procId, procVersion, stepId) 三元组隔离的，
 * WorkNameExpressionModal 内部用 `props.procVersion || 1` 取步骤设置，但本页原先
 * **没有传 proc-version**，导致弹窗永远按版本 1 去查——非 1 版的流程会取不到表单字段。
 * 这里记录当前行的流程版本号，随弹窗一起下发。
 */
const workNameExpressionProcVersion = ref<number>(1);

// ==================== 权限设置抽屉状态 ====================
// 对应j前端权限设置抽屉（ProcessAuthoritySet.vue）
const authorityDrawerVisible = ref(false);
const authorityDefinitionId = ref<string>('');
const authorityDrawerRef = ref<InstanceType<typeof AuthoritySettingsDrawer> | null>(null);

// ==================== 选择器 refs（放在权限设置弹框外部） ====================
const userSelectorRef = ref<InstanceType<typeof UserSelector> | null>(null);
const deptSelectorRef = ref<InstanceType<typeof DepartmentSelector> | null>(null);
const postSelectorRef = ref<InstanceType<typeof PositionSelector> | null>(null);
const roleSelectorRef = ref<InstanceType<typeof RoleSelector> | null>(null);

function openAuthorityDrawer(id: string) {
  authorityDefinitionId.value = id;
  authorityDrawerVisible.value = true;
}

// ==================== 选择器回调处理 ====================
function handleUserSelectorConfirm(users: UserItem[]) {
  authorityDrawerRef.value?.handleUserSelectorResult(users);
}

function handleDeptSelectorConfirm(depts: DeptItem[]) {
  authorityDrawerRef.value?.handleDeptSelectorResult(depts);
}

function handlePostSelectorConfirm(positions: PositionItem[]) {
  authorityDrawerRef.value?.handlePostSelectorResult(positions);
}

function handleRoleSelectorConfirm(roles: RoleItem[]) {
  authorityDrawerRef.value?.handleRoleSelectorResult(roles);
}

function openUserSelector(users: UserItem[]) {
  userSelectorRef.value?.show(users);
}

function openDeptSelector(dept: DeptItem | null) {
  deptSelectorRef.value?.show(dept);
}

function openPostSelector() {
  const posts = authorityDrawerRef.value?.getPostList?.() || [];
  postSelectorRef.value?.show(null);
}

function openRoleSelector() {
  roleSelectorRef.value?.show(null);
}

// 更多下拉菜单状态
const moreDropdownVisible = ref(false);
const moreDropdownLoading = ref(false);
const moreDropdownRecord = ref<FlowDefinition | null>(null);

// 正常流程的下拉菜单选项
// 2026-11-02：「新业务图」从本菜单移出，改名「画流程图」直接放在操作列「引导」右侧，
// 这里不再列该选项（对应的 handleMoreSelect case 也已同步删除）。
const normalMenuOptions = [
  { key: 'authority', label: '权限' },
  { key: 'workName', label: '名称' },
  { key: 'property', label: '属性' },
  { key: 'number', label: '编号' },
  { key: 'delete', label: '删除', type: 'error' },
  { key: 'purge', label: '彻底删除', type: 'error' }
];

// 已删除流程的下拉菜单选项
const deletedMenuOptions = [
  { key: 'restore', label: '恢复', type: 'success' },
  { key: 'purge', label: '彻底删除', type: 'error' }
];

// 根据流程状态获取下拉菜单选项
function getMenuOptions(row: FlowDefinition) {
  return row.isDeleted ? deletedMenuOptions : normalMenuOptions;
}

// ==================== 外部使用地址弹窗状态 ====================
// 对应j前端 ProcessDefine.vue 中的外部使用地址弹窗
const externalUseModalVisible = ref(false);
/** 完整的「外部申请地址」（origin + 后端 /workflow/external/link 返回的站内路径），可直接发给外部系统 */
const externalUseAddress = ref('');
/** 完整的「外部查询接口」地址（后端 GET /workflow/external/query，需 apiKey + instId） */
const externalUseQueryApi = ref('');
const currentExternalUseRecord = ref<FlowDefinition | null>(null);

// ==================== 表格列定义 ====================
const columns = ref<DataTableColumns<FlowDefinition>>([]);

function initColumns() {
  columns.value = [
    {
      title: '序号',
      key: 'index',
      width: 60,
      render: (_row, index) => (pagination.page - 1) * pagination.pageSize + index + 1
    },
    {
      title: '业务名称',
      key: 'name',
      minWidth: 180,
      ellipsis: { tooltip: true },
      render: row =>
        h(
          'span',
          {
            style: {
              color: row.isDeleted ? '#ff4d4f' : 'inherit',
              textDecoration: row.isDeleted ? 'line-through' : 'none',
              fontWeight: row.isDeleted ? 'bold' : 'normal'
            }
          },
          row.name
        )
    },
    {
      title: '版本号',
      key: 'version',
      width: 80,
      render: row => h('span', { style: { color: row.isDeleted ? 'red' : 'inherit' } }, `v${row.version}`)
    },
    {
      title: '业务状态',
      key: 'status',
      width: 100,
      render: row => {
        if (row.isDeleted) return h(NTag, { type: 'default', size: 'small' }, () => '已删除');
        // 兼容 Integer (0/1) 和 String ('draft'/'published') 两种后端状态值
        const rawStatus = row.status;
        const statusMap: Record<string, { type: 'success' | 'warning' | 'error'; label: string }> = {
          published: { type: 'success', label: '已发布' },
          draft: { type: 'warning', label: '草稿' },
          suspended: { type: 'error', label: '已挂起' }
        };
        // 兼容旧 Integer 值：0 -> draft, 1 -> published
        const normalizedStatus =
          rawStatus === 'published' || rawStatus === 1
            ? 'published'
            : rawStatus === 'draft' || rawStatus === 0
              ? 'draft'
              : rawStatus;
        const statusConfig = statusMap[normalizedStatus as string] || { type: 'warning', label: '草稿' };
        return h(NTag, { type: statusConfig.type, size: 'small' }, () => statusConfig.label);
      }
    },
    {
      title: '业务分类',
      key: 'catename',
      width: 120,
      ellipsis: { tooltip: true },
      render: row => row.catename || row.categoryName || '-'
    },
    {
      title: '创建人',
      key: 'creatorName',
      width: 120,
      ellipsis: { tooltip: true }
    },
    {
      title: '创建日期',
      key: 'createTime',
      width: 170,
      ellipsis: { tooltip: true }
    },
    {
      title: '管理部门',
      key: 'deptName',
      width: 140,
      ellipsis: { tooltip: true }
    },
    {
      title: '外部使用',
      key: 'externalUse',
      // 20261102-120 → 160：勾选后开关下方要多显示一行「新建流程 URL」，
      // 120px 里一条 URL 只能剩两三个字符，等于没显示；加宽到能看清主体路径。
      width: 160,
      align: 'center',
      render: row => {
        if (row.isDeleted) return h('span', { style: { color: 'red' } }, '-');
        // 与j前端完全一致：使用 checkbox 形式
        // 20261102-改成上下两行：第一行是开关 + 「获取地址」（原有能力不动），
        // 第二行在勾选后才出现，是外部用户**免登录**直接发起本流程的地址。
        const enabled = row.externalUse === 1;
        const url = enabled ? buildExternalStartUrl(row) : '';
        // 外层用内联样式（不用 scoped class）：表格列的 render 是在 NDataTable 内部
        // 执行的，本组件 <style scoped> 的 data-v 选择器打不到这些节点，只有内联
        // 样式和全局工具类可靠生效。
        return h('div', { style: { display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '4px' } }, [
          h('div', { class: 'flex items-center justify-center' }, [
            h(NCheckbox, {
              modelValue: enabled,
              // 20261104-chenweihua：NCheckbox 没有 loading，切换在途时置灰，避免看起来能连点
              disabled: row.version === 0 || externalUseSubmitting.value,
              // eslint-disable-next-line @typescript-eslint/no-use-before-define -- const 定义在列渲染之后，点击时才执行
              'onUpdate:modelValue': () => handleToggleExternalUse(row)
            }),
            enabled
              ? h(
                  'span',
                  {
                    class: 'text-primary cursor-pointer ml-2',
                    style: { color: 'var(--wfd-primary)' },
                    onClick: (e: Event) => {
                      e.stopPropagation();
                      handleGetExternalUseAddress(row);
                    }
                  },
                  '获取地址'
                )
              : null
          ]),
          // 新建流程 URL：href 就是完整地址，外部用户新标签打开即可匿名提交。
          // rel="noopener" 防止外部页拿到 window.opener 反向操控内部系统页面；
          // 显示文本去掉协议前缀，配合 ellipsis 在窄列里仍能读出主体路径，
          // title 给完整 URL（hover 见全文，需要复制走「获取地址」弹窗）。
          enabled
            ? h(
                'a',
                {
                  href: url,
                  target: '_blank',
                  rel: 'noopener',
                  title: url,
                  style: {
                    display: 'block',
                    maxWidth: '150px',
                    fontSize: '11px',
                    lineHeight: '14px',
                    color: 'var(--wfd-primary)',
                    textDecoration: 'none',
                    overflow: 'hidden',
                    textOverflow: 'ellipsis',
                    whiteSpace: 'nowrap'
                  },
                  onClick: (e: Event) => e.stopPropagation()
                },
                url.replace(/^https?:\/\//, '')
              )
            : null
        ]);
      }
    },
    {
      title: '操作',
      key: 'actions',
      // 2026-11-02 360 → 440：操作列新增「画流程图」一级按钮（约 78px + 间距），
      // 列宽不够会把「更多」挤到第二行，破坏 fixed-right 列的单行对齐。
      width: 440,
      fixed: 'right',
      align: 'center',
      render: row => {
        // 判断是否为草稿状态（兼容 Integer 0 / String 'draft' / version === 0）
        const isDraft = row.status === 'draft' || row.status === 0 || row.version === 0;

        // 已删除行：显示【恢复】和【彻底删除】按钮
        if (row.isDeleted) {
          return h(NSpace, { size: 'small' }, () => [
            h(
              NPopconfirm,
              {
                // 20261104-chenweihua：恢复在途时确认按钮转圈（NButton 的 loading 同时会吞掉点击）
                positiveButtonProps: { loading: restoreSubmitting.value },
                // eslint-disable-next-line @typescript-eslint/no-use-before-define -- const 定义在列渲染之后，点击时才执行
                onPositiveClick: () => handleRestore(row)
              },
              {
                trigger: () => h(NButton, { size: 'small', type: 'success' }, () => '恢复'),
                default: () => `确认恢复「${row.name}」？`
              }
            ),
            hasRole('superadmin') || hasRole('admin')
              ? h(
                  NPopconfirm,
                  {
                    // 20261104-chenweihua：彻底删除在途时确认按钮转圈
                    positiveButtonProps: { loading: purgeSubmitting.value },
                    // eslint-disable-next-line @typescript-eslint/no-use-before-define -- const 定义在列渲染之后，点击时才执行
                    onPositiveClick: () => handlePurge(row)
                  },
                  {
                    trigger: () => h(NButton, { size: 'small', type: 'error' }, () => '彻底删除'),
                    default: () =>
                      `⚠️ 彻底删除后，流程定义、所有实例、审批记录、附件等所有关联数据将 100% 从数据库中永久清除且不可恢复！\n\n确认彻底删除「${row.name}」吗？`
                  }
                )
              : null
          ]);
        }

        // 正常行：按钮顺序：发布/草稿、编辑、步骤、引导、更多
        return h(NSpace, { size: 'small' }, () => [
          isDraft
            ? h(
                NPopconfirm,
                {
                  onPositiveClick: () => handlePublish(row)
                },
                {
                  trigger: () => h(NButton, { size: 'small', type: 'success', disabled: row.isDeleted }, () => '发布'),
                  default: () => `确认将「${row.name}」发布为流程？`
                }
              )
            : h(
                NPopconfirm,
                {
                  // 20261104-chenweihua：取消发布在途时确认按钮转圈
                  positiveButtonProps: { loading: undeploySubmitting.value },
                  // eslint-disable-next-line @typescript-eslint/no-use-before-define -- const 定义在列渲染之后，点击时才执行
                  onPositiveClick: () => handleUnpublish(row)
                },
                {
                  trigger: () =>
                    h(NButton, { size: 'small', type: 'warning', disabled: row.isDeleted }, () => '取消发布'),
                  default: () => `确认将「${row.name}」取消发布并回退为草稿？`
                }
              ),
          h(NButton, { size: 'small', type: 'primary', onClick: () => handleEdit(row) }, () => '编辑'),
          h(
            NButton,
            { size: 'small', type: 'info', disabled: isDraft, onClick: () => handleStepSetting(row) },
            () => '步骤'
          ),
          // 2026-11-03：「引导」按钮暂时注释，与「使用帮助」（独立配置页 /workflow/workflow/hall-config）功能重复。
          // h(NButton, { size: 'small', type: 'warning', onClick: () => handleGuideConfig(row) }, () => '引导'),
          // 2026-11-03：「使用帮助」按钮（配置页面入口），替代原「引导」功能。
          h(
            NButton,
            { size: 'small', type: 'success', ghost: true, onClick: () => handleHallConfig(row) },
            () => '使用帮助'
          ),
          // 2026-11-02：原「更多 → 新业务图」提升为一级按钮并改名「画流程图」。
          // 放在「引导」之后、「更多」之前；新标签页打开 BPMN 设计器（见 handleNewBpmnEditor）。
          // ghost：与同为 info 的「步骤」区分开，避免两个按钮看起来一样。
          h(
            NButton,
            { size: 'small', type: 'info', ghost: true, onClick: () => handleNewBpmnEditor(row) },
            () => '画流程图'
          ),
          // 更多下拉菜单（根据状态显示不同选项）
          h(
            NDropdown,
            {
              trigger: 'click',
              options: getMenuOptions(row),
              onSelect: (key: string) => handleMoreSelect(key, row)
            },
            {
              default: () =>
                h(
                  NButton,
                  {
                    size: 'small',
                    type: 'default',
                    // 20261104-chenweihua：删除/恢复/彻底删除走这个下拉，在途时本行按钮转圈并吃掉点击
                    loading: moreDropdownLoading.value && moreDropdownRecord.value === row
                  },
                  () => ['更多', h(Icon, { icon: 'material-symbols:keyboard-arrow-down', class: 'ml-1' })]
                )
            }
          )
        ]);
      }
    }
  ];
}

// ==================== 方法 ====================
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
 * 加载流程定义列表数据
 *
 * 调用接口: GET /workflow/model/list (flowsvc后端)
 *
 * 字段映射说明（flowsvc后端 -> 前端展示）:
 * - catename    -> categoryName  (业务分类)
 * - creatime    -> createTime   (创建日期)
 * - creatorName -> creatorName   (创建人)
 * - deptName    -> deptName     (管理部门)
 * - status      -> status       (流程状态)
 * - version     -> version      (版本号)
 *
 * 注意: flowsvc后端和RuoYi后端返回的字段名不同
 */
/**
 * 20260801-bug-fix：单源合并
 *
 * <p>背景：原 loadData 调 /workflow/model/list 走 FlowModelApplicationService（fe_wf_model 单源），
 *    然后用 correctVersionFromFlowable 并发校正版本。
 *
 * <p>问题：
 *    1. /workflow/model/list 是"模型"接口，字段语义跟列表页期望不完全一致；
 *    2. correctVersionFromFlowable 在同 modelKey 多行时会重复校正，触发"两个 v8"问题。
 *
 * <p>改造：直接调两个单源接口并行获取，前端做合并 + dedup：
 *    - 已部署：GET /workflow/definition/list → ProcessDefinitionController.getDefinitionList → 双源+dedup 兜底
 *    - 草稿：  GET /workflow/definition/drafts → ProcessDefinitionController.getDefinitionDrafts → 单源 fe_wf_model
 *
 *    合并规则（按 modelKey）：
 *    - 已部署行优先（状态 published/suspended/deleted）
 *    - 草稿行仅当 modelKey 未在已部署列表时展示（状态 draft/publish_pending）
 *    - 同一 modelKey 只出现一次
 *
 *    同步去除 correctVersionFromFlowable，因为：
 *    - 已部署行的 version 来自 Flowable.act_re_procdef（权威源），无需校正
 *    - 草稿行的 version=0，也无需校正
 */
async function loadData() {
  loading.value = true;
  try {
    const baseParams = {
      pageNum: pagination.page,
      pageSize: pagination.pageSize
    };
    if (searchKeyword.value) baseParams.keyword = searchKeyword.value;
    if (selectedCategoryId.value) baseParams.categoryId = selectedCategoryId.value;
    // 双源接口在 keyword 缺失时不分页，与原行为一致；
    // 这里显式给 page/size，让两条调用都按当前分页走，避免主源分页、草稿全量导致 total 错乱
    const listParams = { ...baseParams };
    const draftParams = { ...baseParams };

    // 并行调两个单源接口
    //   - /published:  Flowable 权威源（已部署）
    //   - /drafts:     fe_wf_model 单源（草稿/未发布）
    const [publishedRes, draftRes] = await Promise.allSettled([
      fetchPublishedDefinitionList(listParams),
      fetchDraftDefinitionList(draftParams)
    ]);

    // 解析已部署（来自 Flowable 单源）
    const deployed: any[] = publishedRes.status === 'fulfilled' ? publishedRes.value.data?.list || [] : [];
    const deployedTotal: number = publishedRes.status === 'fulfilled' ? publishedRes.value.data?.total || 0 : 0;

    // 解析草稿（来自 fe_wf_model 单源）
    const drafts: any[] = draftRes.status === 'fulfilled' ? draftRes.value.data?.list || [] : [];
    const draftTotal: number = draftRes.status === 'fulfilled' ? draftRes.value.data?.total || 0 : 0;

    // 已部署行的 modelKey 集合，用于过滤草稿（避免重复）
    const deployedKeys = new Set<string>();
    for (const item of deployed) {
      const k = item.key || item.modelKey;
      if (k) deployedKeys.add(k);
    }

    // 字段映射：后端 ProcessDefinitionDTO -> 前端统一字段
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
    tableData.value = [...mappedDeployed, ...mappedDrafts];

    // total = 已部署 + 未部署草稿
    total.value = deployedTotal + draftTotal;

    // 20260801-bug-fix：列表已单源化，correctVersionFromFlowable 已不需要（已部署行 version=Flowable 权威源，草稿行 version=0）。
    //   保留原函数声明以防其它地方引用，但不在 loadData 中再调用。
  } catch {
    message.error($t('workflow.fail'));
  } finally {
    loading.value = false;
  }
}

/**
 * 20260801-bug-fix（已停用）：版本校正
 *
 * <p>列表已切换到单源（已部署来自 Flowable，草稿来自 fe_wf_model），无需并发校正。
 *
 * <p>保留本函数仅作为外部调用方的兼容入口，不再被 loadData 调用。
 */
async function correctVersionFromFlowable() {
  const rows = tableData.value || [];
  if (rows.length === 0) return;
  const tasks = rows.map(async (row: any) => {
    const modelKey = row.modelKey || row.key;
    if (!modelKey) return;
    try {
      const res: any = await fetchLatestDeployedVersion(modelKey);
      const realNum = Number(res?.data?.version ?? res?.version ?? 0) || 0;
      if (realNum > 0 && realNum > (row.version || 0)) {
        row.version = realNum;
        row.procVersion = realNum;
      }
    } catch {
      // 单条失败不影响其他
    }
  });
  await Promise.allSettled(tasks);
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

/**
 * 防重时间窗：与系统既有防重规则保持一致。
 *
 * 系统层现存两处防重：
 * 1) `src/plugins/axios.ts` 的幂等拦截器（`utils/idempotent.ts`），POST/PUT/PATCH 同一
 *    url + 同一 body 在 5 秒内第二次直接复用上次结果，不再真的发出去；
 * 2) `src/composables/useSubmitGuard.ts` 的按钮级防重提交（20261104 起，请求层的全局
 *    判重已删除，防重下沉到点击这一层）。
 *
 * 这里刻意复用同一个 5 秒阈值：既不比系统更严（避免同一操作被吞两次），
 * 也不比系统更松（避免连点绕过全局防重后留下重复日志）。
 */
const OP_LOG_DEDUPE_MS = 5000;

/** 最近一次上报时间：key = 模型 id + 操作码，value = 时间戳（毫秒） */
const opLogRecentMap = new Map<string, number>();

/**
 * 记录本页按钮的操作日志（2026-11-02 全量审计埋点）
 * <p>
 * <b>为什么由前端上报</b>：引导 / 画流程图 / 属性 / 权限 / 名称 / 编号 这些按钮
 * 要么是纯前端交互（只改弹窗可见性），要么只发一次 GET 详情，后端没有任何业务方法
 * 能被埋点——只有前端知道自己被点了。
 * <p>
 * <b>为什么 fire-and-forget（不 await、不提示）</b>：埋点是旁路能力，接口慢或失败
 * 都不该让按钮转圈、更不该弹错误框打扰用户；请求层返回的 Promise 统一 catch 掉。
 * 操作人 / IP / 时间全部由服务端取值，前端伪造不了。
 * <p>
 * <b>去重说明</b>：删除 / 恢复 / 彻底删除 三个操作后端
 * {@code FlowModelApplicationService} 已各自 recordOpLog，前端不再重复上报，
 * 否则日志页会出现同一次操作两条记录。
 * <p>
 * <b>防重提交</b>：同一条记录的同一个操作，若在 {@link OP_LOG_DEDUPE_MS} 内被重复触发
 * （按钮连点 / 手抖双击），只上报第一次，避免日志页出现「同一次点击两条记录」。
 *
 * @param row       当前行（取 id / key / name 作为业务标识）
 * @param operation 操作码，需与后端 getOperationLabel 的分支一致
 * @param remark    备注（可选）
 */
function recordModelOpLog(row: FlowDefinition, operation: string, remark?: string) {
  const dedupeKey = `${row.id}:${operation}`;
  const now = Date.now();
  const lastAt = opLogRecentMap.get(dedupeKey);
  // 时间窗内视为重复提交，直接丢弃
  if (lastAt !== undefined && now - lastAt < OP_LOG_DEDUPE_MS) {
    return;
  }
  opLogRecentMap.set(dedupeKey, now);
  // 顺手清理过期项，避免长时间使用后 Map 无限增长
  if (opLogRecentMap.size > 100) {
    opLogRecentMap.forEach((ts, k) => {
      if (now - ts >= OP_LOG_DEDUPE_MS) opLogRecentMap.delete(k);
    });
  }

  fetchRecordModelOpLog({
    modelId: row.id,
    modelKey: row.key ?? null,
    modelName: row.name ?? null,
    operation,
    remark: remark ?? null
  }).catch(() => {
    // 埋点失败静默忽略：不影响业务操作结果
  });
}

function handleCreate() {
  defAddModalMode.value = 'create';
  defAddModalData.value = null;
  defAddModalVisible.value = true;
}

async function handleEdit(row: FlowDefinition) {
  defAddModalMode.value = 'edit';
  defAddModalData.value = null; // 先清空

  try {
    // 获取模型详情用于编辑表单回显
    // console.log('[DEBUG 编辑] 开始获取模型详情, row.id=', row.id);
    const res = await fetchModelDetail(row.id);
    // console.log('[DEBUG 编辑] fetchModelDetail 返回原始值:', JSON.stringify(res));
    // request 基于 @sa/axios createFlatRequest，返回 { data, error, response }
    // transform 已解包 R 响应，res.data 应该是 FlowModelDTO 对象
    const detail = (res as any)?.data;
    // console.log('[DEBUG 编辑] detail (res.data):', JSON.stringify(detail));
    if (detail && typeof detail === 'object') {
      defAddModalData.value = { ...detail };
    } else if (res && typeof res === 'object' && 'id' in res) {
      // 兜底：如果 res 本身就是数据对象（transform 直接返回 T）
      // console.log('[DEBUG 编辑] 使用 res 作为数据对象');
      defAddModalData.value = { ...(res as any) };
    } else {
      // console.log('[DEBUG 编辑] 兜底：只有 row.id 和 row.name');
      defAddModalData.value = { id: row.id, name: row.name };
    }
    // console.log('[DEBUG 编辑] 最终设置 defAddModalData:', JSON.stringify(defAddModalData.value));
  } catch (e: any) {
    // console.error('[DEBUG 编辑] 异常:', e);
    defAddModalData.value = { id: row.id, name: row.name };
  }

  // 数据加载完成后再显示弹窗
  defAddModalVisible.value = true;
  // 审计：点击「编辑」即视为一次「查看」流程定义的行为（真正的保存埋点在弹窗内上报 update）
  recordModelOpLog(row, 'view');
}

function handleDefAddSuccess() {
  defAddModalVisible.value = false;
  loadData();
}

async function handleStepSetting(row: FlowDefinition) {
  recordModelOpLog(row, 'steps');
  // 先获取模型详情以获取 modelKey
  try {
    const res: any = await fetchModelDetail(row.id);
    const model = res?.data ?? res;
    const modelKey = model?.key ?? model?.modelKey ?? '';

    router.push({
      path: '/workflow/workflow/step-settings',
      query: {
        definitionId: row.id,
        procVersion: row.procVersion ?? row.version ?? '',
        modelKey
      }
    });
  } catch (e) {
    console.error('[handleStepSetting] 获取模型详情失败', e);
    // 即使失败也跳转，让步骤设置页面自己去获取
    router.push({
      path: '/workflow/workflow/step-settings',
      query: {
        definitionId: row.id,
        procVersion: row.procVersion ?? row.version ?? ''
      }
    });
  }
}

async function handlePropertySettings(row: FlowDefinition) {
  recordModelOpLog(row, 'property');
  // 先获取模型详情以获取 modelKey
  try {
    const res: any = await fetchModelDetail(row.id);
    const model = res?.data ?? res;
    const modelKey = model?.key ?? model?.modelKey ?? '';

    router.push({
      path: '/workflow/property-settings',
      query: { definitionId: row.id, name: row.name, modelKey }
    });
  } catch (e) {
    console.error('[handlePropertySettings] 获取模型详情失败', e);
    router.push({
      path: '/workflow/property-settings',
      query: { definitionId: row.id, name: row.name }
    });
  }
}

// 2026-11-03：handleGuideConfig 暂时注释，与 handleHallConfig（使用帮助配置页）功能重复。
// function handleGuideConfig(row: FlowDefinition) {
//   // 打开完整的引导配置弹窗（与j前端/service/service一致）
//   guideConfigDefinitionId.value = row.id;
//   guideConfigModalVisible.value = true;
//   recordModelOpLog(row, 'guide');
// }

function handleBpmnEditor(row: FlowDefinition) {
  router.push({ path: '/workflow/bpmn-editor', query: { definitionId: row.id, name: row.name } });
  recordModelOpLog(row, 'bpmnEditor');
}

/**
 * 打开「使用帮助」配置页（独立页面 /workflow/workflow/hall-config）
 * 2026-11-03 新增：流程定义与政务大厅办件详情页的配置入口。
 * 新标签页打开，definitionId 和 name 通过 query 传入配置页。
 */
function handleHallConfig(row: FlowDefinition) {
  const url = router.resolve({
    path: '/workflow/workflow/hall-config',
    query: { definitionId: row.id, name: row.name }
  });
  window.open(url.href, '_blank');
  recordModelOpLog(row, 'hallConfig');
}

/**
 * 名称表达式设置
 * 对应j前端 setWorkNameExp 方法
 * 跳转至名称表达式配置页面，设置自动编号计数器、编号长度、工作名称表达式等
 */
function handleWorkNameExpression(row: FlowDefinition) {
  workNameExpressionDefinitionId.value = row.id;
  // 20261102-修复（审计项⑥）：一并下发流程版本号，弹窗内 fetchGetStepSetting 需要
  // (procId, procVersion, stepId) 三元组才能取到对应版本的步骤设置。
  workNameExpressionProcVersion.value = Number((row as any).procVersion ?? row.version ?? 1) || 1;
  workNameExpressionModalVisible.value = true;
  recordModelOpLog(row, 'workName');
}

function handleAuthority(row: FlowDefinition) {
  authorityDefinitionId.value = row.id;
  authorityDrawerVisible.value = true;
  recordModelOpLog(row, 'authority');
}

/**
 * 编号设置
 * 对应j前端 setNumber 方法
 * 改为弹窗选择 - 与j前端一致
 */
function handleSetNumber(row: FlowDefinition) {
  setNumberDefinitionId.value = row.id;
  setNumberModalVisible.value = true;
  recordModelOpLog(row, 'number');
}

async function handleDelete(row: FlowDefinition) {
  try {
    await fetchDeleteModel(row.id);
    message.success('删除成功');
    loadData();
  } catch (err) {
    message.error(getErrorMessage(err, $t('workflow.fail')));
  }
}

// 20261104-chenweihua：guardRestore 包一层做在途互斥（复位在 guard 内部的 finally），
// 恢复请求还没回来时再点确认直接被忽略，确认按钮同时显示 loading。
const handleRestore = guardRestore(async (row: FlowDefinition) => {
  try {
    await fetchRestoreModel(row.id);
    message.success('恢复成功');
    loadData();
  } catch (err) {
    message.error(getErrorMessage(err, $t('workflow.fail')));
  }
});

/**
 * 彻底删除模型（物理删除，列表立即消失）
 * 与列表走同源后端（flowsvc/oa_modelinfo），无需先软删除
 */
// 20261104-chenweihua：彻底删除是不可逆写操作，用 guardPurge 保证同一时刻只有一个在途。
const handlePurge = guardPurge(async (row: FlowDefinition) => {
  if (!hasRole('superadmin') && !hasRole('admin')) {
    message.error('只有管理员才能执行彻底删除');
    return;
  }
  try {
    await fetchPurgeModel(row.id);
    message.success('彻底删除成功');
    loadData();
  } catch (err) {
    message.error(getErrorMessage(err, $t('workflow.fail')));
  }
});

/**
 * 发布流程模型（草稿 -> 已发布）
 *
 * 功能说明:
 * - 将草稿状态的流程模型改为已发布状态
 * - 注意：这里只修改状态，不会创建新版本
 * - 发布后才能配置步骤、发起流程等操作
 *
 * 调用接口: PUT /flow/model/{id}/status?status=published
 * 后端处理: 更新 fe_wf_model 表的 status 字段
 *
 * @param row 流程定义行数据
 */
async function handlePublish(row: FlowDefinition) {
  const currentVersion: number = (row as any).procVersion ?? row.version ?? 0;
  const newVersion = currentVersion + 1;

  // 查当前模型的 BPMN XML 哈希，判断内容是否变化
  try {
    const modelDetail: any = await fetchModelDetail(row.id);
    const model = modelDetail?.data ?? modelDetail;
    const editHash: string | undefined = model?.bpmnXmlHash;

    // editHash 为空说明从未部署过，可以发布
    // latestDeployedHash 和 editHash 相等说明内容无变化，禁用
    if (editHash && latestDeployedHash.value[row.id] && editHash === latestDeployedHash.value[row.id]) {
      message.warning('流程内容无变化，无需发布');
      return;
    }
  } catch {
    // 查 hash 失败不阻塞发布
  }

  // 20261104-chenweihua：发布（部署）会创建新版本，连点两次会并发部署出两个版本，
  // 所以 onPositiveClick 用 guardDeploy 做在途互斥；naive-ui 的 dialog 在 onPositiveClick
  // 返回 Promise 时会等 Promise 结束才关窗，实例上的 loading 又是正文字按钮唯一的
  // loading 来源（positiveButtonProps 只在创建时求值、不响应），所以这里手动把
  // publishDialog.loading 置真，让按钮转圈并吃掉重复点击。
  const publishDialog = dialog.warning({
    title: '确认发布',
    content: () =>
      h('div', {}, [
        h('p', { style: { marginBottom: '8px' } }, `即将为流程「${row.name}」创建新版本：`),
        h('p', { style: { marginLeft: '16px', color: '#999' } }, `v${currentVersion} → v${newVersion}`),
        h('p', { style: { marginTop: '12px', color: '#e6a23c' } }, '发布后，旧版本流程实例不受影响。')
      ]),
    positiveText: '确认发布',
    negativeText: '取消',
    onPositiveClick: () =>
      guardDeploy(async () => {
        publishDialog.loading = true;
        try {
          const res: any = await fetchDeployModel(row.id);
          const result: DeployResult = res?.data ?? res;

          if (result?.skipped) {
            message.warning(result.message || '流程内容无变化，已跳过部署');
          } else {
            message.success(`发布成功（v${result?.newVersion}）`);
            recordModelOpLog(row, 'deploy', `发布为 v${result?.newVersion}`);
            // 记录最新部署版本的 hash，下次判断是否需要发布
            const modelDetail: any = await fetchModelDetail(row.id);
            const model = modelDetail?.data ?? modelDetail;
            if (model?.bpmnXmlHash) {
              latestDeployedHash.value[row.id] = model.bpmnXmlHash;
            }
            loadData();
          }
        } catch (e: any) {
          message.error(e?.msg || e?.message || '发布失败');
        }
      })
  });
}

/**
 * 取消发布（已发布 -> 草稿）
 *
 * 功能说明:
 * - 将已发布状态的流程模型回退为草稿状态
 * - 如果流程存在运行中的实例，取消发布会失败
 * - 回退后需要重新发布才能使用
 *
 * 调用接口: PUT /flow/model/{id}/status?status=draft
 * 后端处理: 更新 fe_wf_model 表的 status 字段
 *
 * @param row 流程定义行数据
 */
// 20261104-chenweihua：guardUndeploy 做在途互斥（复位在 guard 内部的 finally），
// 取消发布的请求还没回来时再点确认直接被忽略，确认按钮同时显示 loading。
const handleUnpublish = guardUndeploy(async (row: FlowDefinition) => {
  try {
    // 调用状态更新接口，将流程从已发布变为草稿
    await fetchUpdateModelStatus(row.id, 'draft');
    // 20261102-修复（审计项⑤）：必须清掉该模型的「最新已部署 hash」缓存。
    // handlePublish 用 `editHash === latestDeployedHash[row.id]` 判断「内容无变化，无需发布」，
    // 而这个 hash 只在**部署成功**时写入。取消发布并不修改 BPMN 内容，hash 仍然相等，
    // 于是「取消发布 → 想原样再发布」会被误判成无变化而直接 return，用户只能改内容才能发布。
    // 取消发布后该版本已经不是「最新已部署版本」，缓存语义失效，必须重置。
    // 这里写空串而不是 delete 掉 key：读取处（handlePublish）已经有
    // `latestDeployedHash.value[row.id] &&` 的真值判断，空串等价于「无已部署记录」，
    // 且避免逐键 delete（O(1)、也不会触发 no-dynamic-delete 规则）。
    latestDeployedHash.value[row.id] = '';
    message.success('已取消发布并回退为草稿');
    recordModelOpLog(row, 'undeploy');
    // 刷新列表以显示最新状态
    loadData();
  } catch (e: any) {
    message.error(e?.msg || e?.message || '取消发布失败');
  }
});

/**
 * 20261102-外部「新建流程」地址（开关下方那一行 URL / 「获取地址」弹窗同源）。
 *
 * 路径规则与后端 ExternalUseService.generateExternalLink 完全一致：
 *   `/workflow/workflow/external/start?procId=xxx`
 * 这条 path 在前端已注册为免登录常量路由（router/routes/builtin.ts），
 * 外部用户新标签打开即可匿名发起，不需要登录、不需要 apiKey。
 *
 * procId 传列表行的 `row.id`（fe_wf_model.id）：后端 resolveProcInfo 先按
 * Flowable procdef id 精确命中，未命中再按 modelid 取最新版本，两种 id 都认。
 */
function buildExternalStartUrl(row: FlowDefinition): string {
  return `${window.location.origin}/workflow/workflow/external/start?procId=${encodeURIComponent(row.id)}`;
}

// 20261104-chenweihua：切换「外部使用」是写操作，用 guardExternalUse 保证同一时刻只有一个在途。
// NCheckbox 没有 loading 属性，开关状态又靠 loadData 回填，所以这里只做入口互斥、不做按钮态。
const handleToggleExternalUse = guardExternalUse(async (row: FlowDefinition) => {
  if (row.version === 0) {
    message.error('业务未发布，不能设置外部使用');
    return;
  }
  try {
    await fetchUpdateExternalUse(row.id, row.externalUse ? 0 : 1);
    message.success('更新成功');
    recordModelOpLog(row, 'externalUse', row.externalUse ? '关闭外部使用' : '开启外部使用');
    loadData();
  } catch {
    message.error($t('workflow.fail'));
  }
});

/**
 * 获取「外部使用地址」
 *
 * 20261102-修复（审计项③）：原实现有两个确定性错误
 *   1) 调 `fetchExternalApply`（url `/workflow/external/use/apply`）——该路径后端不存在，必定 404；
 *   2) 读 `res.data.applyUrl`——后端 ExternalApplyDTO 没有 applyUrl 字段，取到的一直是空串，
 *      于是弹窗里显示的是 `/flow/external/task?procId=xxx` 这种没有域名的半截地址，
 *      而模板又在此基础上拼了一次路径，复制出去的外链根本不可用。
 * 现在改调后端专门的链接生成接口 `GET /workflow/external/link?procId=`，
 * 它返回的 url 是站内路径，前端用 `window.location.origin` 补成完整可访问地址；
 * 模板不再自行拼接任何路径，展示什么就复制什么。
 *
 * ✅ 20261102-遗留缺口已闭环：后端给出的 `/workflow/workflow/external/start`
 * 现在有了真实落地页 —— router/routes/builtin.ts 的 WORKFLOW_EXTERNAL_ANON_START_ROUTE
 * （视图 external/anon-start.vue），并在路由守卫里按这一条精确 path 免登录放行；
 * 提交走 ExternalUseController 的 `@SaIgnore` 端点 POST /workflow/external/anon/start，
 * 准入条件是 fe_wf_model.external_use = 1（与本页开关同源），不需要 apiKey/签名。
 * 因此本弹窗里展示的地址、以及开关下方那一行 URL，都可以直接对外发布。
 */
async function handleGetExternalUseAddress(row: FlowDefinition) {
  if (row.version === 0) {
    message.error('业务未发布，不能获取外部使用地址');
    return;
  }
  try {
    const res = await fetchExternalLink(row.id);
    // 后端字段冗余（url / linkUrl / openUrl 同值），按优先级取第一个非空的
    const path = res.data?.url || res.data?.linkUrl || res.data?.openUrl || '';
    if (!path) {
      message.error('后端未返回外部使用地址');
      return;
    }
    currentExternalUseRecord.value = row;
    externalUseAddress.value = `${window.location.origin}${path}`;
    externalUseQueryApi.value = `${window.location.origin}/workflow/external/query?apiKey={apiKey}&instId={instId}`;
    externalUseModalVisible.value = true;
    recordModelOpLog(row, 'externalUse', '获取外部使用地址');
  } catch {
    message.error('获取外部使用地址失败');
  }
}

function copyToClipboard(text: string) {
  navigator.clipboard
    .writeText(text)
    .then(() => {
      message.success('已复制到剪贴板');
    })
    .catch(() => {
      message.error('复制失败');
    });
}

/**
 * 更多下拉菜单选择处理
 * 对应j前端下拉菜单项的处理
 */
async function handleMoreSelect(key: string, row: FlowDefinition) {
  // 20261104-chenweihua：删除/恢复/彻底删除都从这里进，上一单还没跑完就忽略本次点击
  // （moreDropdownLoading 已在下方 finally 复位，不会把下拉永久卡住）。
  if (moreDropdownLoading.value) return;
  moreDropdownRecord.value = row;
  moreDropdownLoading.value = true;

  try {
    switch (key) {
      case 'authority':
        handleAuthority(row);
        break;
      case 'workName':
        handleWorkNameExpression(row);
        break;
      case 'property':
        handlePropertySettings(row);
        break;
      case 'number':
        handleSetNumber(row);
        break;
      case 'delete':
        if (window.confirm('确认删除该流程？')) {
          await handleDelete(row);
        }
        break;
      case 'restore':
        if (window.confirm(`确认恢复「${row.name}」？`)) {
          await handleRestore(row);
        }
        break;
      case 'purge':
        if (!hasRole('superadmin') && !hasRole('admin')) {
          message.error('只有管理员才能执行彻底删除');
          return;
        }
        if (
          window.confirm(
            `⚠️ 彻底删除后，流程定义、所有实例、审批记录、附件等所有关联数据将 100% 从数据库中永久清除且不可恢复！\n\n确认彻底删除「${row.name}」吗？`
          )
        ) {
          await handlePurge(row);
        }
        break;
    }
  } finally {
    moreDropdownLoading.value = false;
    moreDropdownRecord.value = null;
  }
}

/**
 * 新业务图 - 打开新的 BPMN.js 设计器（新窗口）
 * <p>
 * 修复历史：j 前端原本会先调 POST /auth/subjectLogin 走"主题登录"再开窗，
 * 但 RuoYi-Vue-Plus 后端没有该接口，调用会 404 + NoResourceFoundException。
 * 当前后端已通过 Sa-Token 走统一鉴权（请求 axios 自动带 token），不需要额外认证。
 */
function handleNewBpmnEditor(row: FlowDefinition) {
  const url = router.resolve({
    path: '/workflow/workflow/bpmn-editor',
    query: { definitionId: row.id, name: row.name }
  });
  window.open(url.href, '_blank');
  recordModelOpLog(row, 'bpmnEditor');
}

function handleRefresh() {
  loadCategoryTree();
  loadData();
}

// ==================== 操作日志弹窗状态 ====================
const opLogModalVisible = ref(false);

function openOpLogModal() {
  opLogModalVisible.value = true;
}

// ==================== 生命周期 ====================
onMounted(() => {
  initColumns();
  loadCategoryTree();
  loadData();
});
</script>

<template>
  <!--
 2026-11-03-chenweihua：左侧分类树的分类名都是 4~5 字短词，组件默认的 260px 明显偏宽、
       挤占了右侧流程表格的横向空间，这里收窄到 200px（仅影响本页，其它页面沿用默认值）。 
-->
  <TableSiderLayout :sider-title="$t('workflow.processCategory')" :sider-width="200">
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
    <template #header-extra>
      <NButton size="tiny" quaternary :aria-label="$t('common.ariaLabel.refresh')" @click="loadCategoryTree">
        <template #icon>
          <Icon icon="material-symbols:refresh" aria-hidden="true" />
        </template>
      </NButton>
    </template>

    <!-- 右侧主内容 -->
    <NCard :bordered="false" class="h-full">
      <template #header>
        <div class="min-w-0 flex flex-1 flex-wrap items-center gap-3">
          <span class="shrink-0 text-base font-medium">{{ $t('workflow.definition') }}</span>
          <NInput
            v-model:value="searchKeyword"
            :placeholder="$t('workflow.searchPlaceholder')"
            clearable
            style="width: 240px"
            @keyup.enter="handleSearch"
          >
            <template #prefix><Icon icon="material-symbols:search" aria-hidden="true" /></template>
          </NInput>
          <NButton @click="handleSearch">{{ $t('common.search') }}</NButton>
          <NButton @click="handleReset">{{ $t('common.reset') }}</NButton>
        </div>
      </template>
      <template #header-extra>
        <NSpace>
          <!-- 2026-11-03-chenweihua：「新建业务」去掉加号图标，只保留文字（主操作靠文案识别即可）。 -->
          <NButton type="primary" @click="handleCreate">新建业务</NButton>
          <!--
 2026-11-03-chenweihua：「刷新」「日志」改为纯图标按钮。
               circle：Naive UI 会把按钮收成正方形（高度 32px），否则去掉文字后 0 14px 的内边距会留下两侧空白；
               文字提示改由 title（鼠标悬停）+ aria-label（读屏/键盘）承担，功能与可达性与原来等价。 
-->
          <NButton
            type="info"
            circle
            :title="$t('common.refresh')"
            :aria-label="$t('common.ariaLabel.refresh')"
            @click="handleRefresh"
          >
            <template #icon><Icon icon="material-symbols:refresh" aria-hidden="true" /></template>
          </NButton>
          <NButton type="info" circle title="日志" aria-label="日志" @click="openOpLogModal">
            <template #icon><Icon icon="material-symbols:history" aria-hidden="true" /></template>
          </NButton>
        </NSpace>
      </template>

      <NDataTable
        v-model:loading="loading"
        :columns="columns"
        :data="tableData"
        :pagination="pagination"
        :row-key="row => row.id"
        :scroll-x="1600"
        striped
      />
    </NCard>

    <!-- 新建/编辑流程弹窗（完整版：封面图/预览图/图标 + 富文本 + 上架配置 + 定价/试用） -->
    <ProcessDefAddModal
      v-model:visible="defAddModalVisible"
      :mode="defAddModalMode"
      :data="defAddModalData"
      @success="handleDefAddSuccess"
    />

    <!--
      外部使用地址弹窗
      20261102-修复（审计项③）：externalUseAddress / externalUseQueryApi 已经是
      「origin + 路径」的完整地址，模板不再拼接 `/flow/external/task?procId=`、
      `/flow/external/inquire` 这类后端/路由都不存在的路径（展示什么就复制什么）。
    -->
    <NModal
      v-model:show="externalUseModalVisible"
      preset="dialog"
      title="外部使用地址"
      style="width: 500px"
      positive-text="复制申请地址"
      @positive-click="copyToClipboard('申请地址：' + externalUseAddress)"
    >
      <div class="external-use-info">
        <p class="mb-3">
          <strong>流程名称：</strong>
          {{ currentExternalUseRecord?.name }}
        </p>
        <p class="mb-3">
          <strong>申请地址：</strong>
          <span class="text-primary">{{ externalUseAddress }}</span>
        </p>
        <p class="mb-3">
          <strong>查询接口：</strong>
          <span class="text-primary">{{ externalUseQueryApi }}</span>
        </p>
      </div>
    </NModal>

    <!-- 编号设置弹窗 - 对应j前端 setNumber.vue -->
    <SetNumberModal
      v-model:visible="setNumberModalVisible"
      :definition-id="setNumberDefinitionId"
      @success="loadData"
    />

    <!-- 2026-11-03：引导配置弹窗暂时注释，与「使用帮助」（独立配置页 /workflow/workflow/hall-config）功能重复。 -->
    <!--
    <GuideConfigView
      v-model:visible="guideConfigModalVisible"
      :definition-id="guideConfigDefinitionId"
      @saved="loadData"
    />
    -->

    <!-- 工作名称表达式弹窗 - 对应j前端 workNameExpression.vue -->
    <WorkNameExpressionModal
      v-model:visible="workNameExpressionModalVisible"
      :definition-id="workNameExpressionDefinitionId"
      :proc-version="workNameExpressionProcVersion"
      @success="loadData"
    />

    <!-- 权限设置弹框 - 对应j前端 ProcessAuthoritySet.vue -->
    <NModal
      v-model:show="authorityDrawerVisible"
      :mask-closable="false"
      :z-index="1000"
      :style="{ width: '100%', height: '100%' }"
      :bordered="false"
      class="authority-fullscreen-modal"
    >
      <AuthoritySettingsDrawer
        ref="authorityDrawerRef"
        :definition-id="authorityDefinitionId"
        @close="authorityDrawerVisible = false"
        @open-user-selector="users => openUserSelector(users)"
        @open-dept-selector="dept => openDeptSelector(dept)"
        @open-post-selector="openPostSelector"
        @open-role-selector="openRoleSelector"
      />
    </NModal>

    <!-- 选择器组件（放在权限设置弹框外部，确保层级最高） -->
    <UserSelector ref="userSelectorRef" @confirm="handleUserSelectorConfirm" />
    <DepartmentSelector ref="deptSelectorRef" @confirm="handleDeptSelectorConfirm" />
    <PositionSelector ref="postSelectorRef" @confirm="handlePostSelectorConfirm" />
    <RoleSelector ref="roleSelectorRef" @confirm="handleRoleSelectorConfirm" />

    <!--
 操作日志弹窗：display-directive="if" 保证每次打开都重新挂载，
         从而触发面板 onMounted 里的 loadData()，不会残留上次打开时的空表 
-->
    <NModal
      v-model:show="opLogModalVisible"
      preset="dialog"
      title="流程模型操作日志"
      style="width: 90%; max-width: 1200px"
      display-directive="if"
      :mask-closable="false"
    >
      <ModelOpLogPanel />
    </NModal>
  </TableSiderLayout>
</template>

<style scoped>
/*
 * 20261022-chenweihua-暗色主题：色值全部改读 --wfd-* 令牌（见 styles/theme.css）。
 * 令牌定义在全局入口引入的 theme.css 里：写在本文件的 <style scoped> 里，
 * `html.dark` 会被编译成 `html.dark[data-v-xxx]` 而永不生效。
 * 亮色取值与改造前的硬编码字面量逐字一致，浅色主题零回归。
 */

/* 流程定义页 - 右侧主内容卡片：仅显示右侧边框作为分隔线 */
:deep(.h-full.n-card) {
  border-width: 3px;
  border-color: var(--wfd-card-border);
  border-top-width: 0px;
  border-top-color: rgba(0, 0, 0, 0);
  border-top-style: none;
  border-right-width: 2px;
  border-right-color: var(--wfd-card-border-mask);
  border-bottom-width: 0px;
  border-bottom-color: rgba(0, 0, 0, 0);
  border-bottom-style: none;
  border-left-width: 0px;
  border-left-color: rgba(0, 0, 0, 0);
  border-left-style: none;
}

.external-use-info {
  padding: 8px 0;
}
.mb-3 {
  margin-bottom: 12px;
}
.text-primary {
  color: var(--wfd-primary);
}
.cursor-pointer {
  cursor: pointer;
}
.cursor-pointer:hover {
  color: var(--n-primary-color);
}

/* 用户信息卡片样式 */
.user-info-card {
  padding: 8px 0;
  min-width: 180px;
}
.user-info-title {
  font-weight: bold;
  font-size: 14px;
  margin-bottom: 8px;
  padding-bottom: 8px;
  border-bottom: 1px solid var(--wfd-line);
}
.user-info-item {
  display: flex;
  justify-content: space-between;
  padding: 4px 0;
  font-size: 13px;
}
.user-info-item .label {
  color: var(--wfd-text-label);
}
.user-info-item .value {
  color: var(--wfd-text-value);
  font-weight: 500;
}

/* 更多下拉菜单按钮 */
.ml-1 {
  margin-left: 4px;
}

/* 权限设置全屏弹框 */
:deep(.authority-fullscreen-modal) {
  max-width: 100% !important;
  width: 100vw !important;
  height: 100vh !important;
}
:deep(.authority-fullscreen-modal .n-modal) {
  width: 100% !important;
  height: 100% !important;
  max-width: 100% !important;
  border-radius: 0 !important;
}
:deep(.authority-fullscreen-modal .n-modal-body-wrapper) {
  height: 100% !important;
  max-height: 100vh !important;
}
:deep(.authority-fullscreen-modal .n-modal-body) {
  height: 100% !important;
  max-height: 100vh !important;
}
:deep(.authority-fullscreen-modal .n-base-wave-surfing) {
  max-height: 100vh !important;
}
</style>
