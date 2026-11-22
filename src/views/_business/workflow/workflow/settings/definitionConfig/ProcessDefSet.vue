/** * ProcessDefSet - 流程定义设置主组件 * * 【对齐tr 旧tr\src\views\flow\ProcessDefSet.vue 100%】 * * 功能： * 1.
流程步骤的基本属性配置（意见框配置、样式设置、可见性设置、限时设置、公共附件权限、效率评价、图标设置） * 2.
按钮配置（主办人、经办人、临时经办人、被抄送人、指定人员按钮） * 3. 用户设置（主办人设置、经办人设置、抄送人设置） * 4.
表单设置 * 5. 自动化配置 * 6. 附加操作配置 * 7. 支持批量设置多步骤 */
<script setup lang="ts">
import { computed, defineOptions, h, nextTick, onBeforeUnmount, onMounted, reactive, ref, watch } from 'vue';
// ============ 诊断日志结束 ============
// Naive UI 组件
import type { Ref } from 'vue';
import {
  NAlert,
  NButton,
  NCard,
  NCheckbox,
  NCheckboxGroup,
  NColorPicker,
  NDropdown,
  NFormItem,
  NGi,
  NGrid,
  NInput,
  NInputNumber,
  NModal,
  NRadio,
  NRadioGroup,
  NRate,
  NSelect,
  NSpace,
  NSpin,
  NSwitch,
  NTab,
  NTabPane,
  NTabs,
  useMessage
} from 'naive-ui';

// 图标 - 使用Naive UI内置图标
import {
  fetchBatchGetStepSettings,
  fetchGetModelSteps,
  fetchGetStepSetting,
  fetchOaSteps,
  fetchProcessVersions,
  fetchProcessVersionsByModelId,
  fetchSaveStepSettingBatch,
  fetchStepSettingLastUpdated
} from '@/service/api/workflow';
import { fetchModelDetail, fetchModelSteps, fetchModelXml } from '@/service/api/workflow/model';
import { fetchGetFormDesignPage, getFormDesignList } from '@/service/api/formDesign';
import { fetchGetAppClassifyTreeByBusinessType } from '@/service/api/app-classify';
import { getAuthorization } from '@/service/request/shared';
import { useAppStore } from '@/store/modules/app';
import Icon from '@/components/common/Icon.vue';
// 子面板组件 - 【对齐tr ProcessDefSet.vue: 各Tab对应的配置组件】
import UserSelector from '@/views/design/components/UserSelector/index.vue';
import ButtonConfigPanel from './components/ButtonConfigPanel.vue';
// 20261110-chenweihua：按钮默认配置的唯一来源（与 ButtonConfigPanel 共用，避免默认规则两处漂移）
import {
  createDefaultButtonConfig,
  fillDefaultButtonConfig,
  isUnconfiguredButtonConfig
} from './components/buttonConfigDefaults';
import BasicOptionsPanel from './components/BasicOptionsPanel.vue';
import StartEventBasicPanel from './components/StartEventBasicPanel.vue';
import UserConfigPanel from './components/UserConfigPanel.vue';
import FormManagementPanel from './components/FormManagementPanel.vue'; // 【新增】表单管理（完整版）
import ProcessRouterPanel from './components/ProcessRouterPanel.vue';
import StepAppendFunPanel from './components/StepAppendFunPanel.vue';
import CollaborationPanel from './components/CollaborationPanel.vue'; // 【新增】协同工作
import StorageConfigPanel from './components/StorageConfigPanel.vue'; // 【新增】存储配置
import AttachStorageConfig from './components/AttachStorageConfig.vue'; // 【新增】附件存储名称配置
import LedgerConfig from './components/LedgerConfig.vue';
// 子组件
// 2026-10-12-chenweihua：绑定名必须与模板里的 <DataOperation> 大小写一致。
// script setup 按标识符名解析组件，小写 dataOperation 绑不上的结果是
// "Failed to resolve component: DataOperation"（Vue warn）且整个 Tab 空白。
import DataOperation from './dataOperation/index.vue';
import OperationConfig from './operationConfig/index.vue'; // 【新增】联动操作
import Splicing from './operationConfig/splicing.vue'; // 【新增】拼接设置
// 20261013-chenweihua：SSE 实时推送已抽为 composable（本组件 8849 行，需减重）。
// 原内联实现连同注释与三条约定（服务基址 / 连接票据 / 重连换票）一并迁入该文件。
import { useStepSettingSse } from './composables/useStepSettingSse';
// 20261013-chenweihua：诊断日志簇同样已抽出
import { useStepSyncDebug } from './composables/useStepSyncDebug';
// 类型定义
import type {
  BasicOptions,
  ButtonFunctionConfig,
  CustomLabelConfig,
  OpinionConfig,
  PcStepConfig,
  ProcessDefConfig,
  PublicAttAuthority,
  StepInfo,
  TimeLimitConfig,
  VisibilityConfig
} from './types';
// API
// app store - 用于保存成功后整体刷新页面
// 模型API - 用于获取BPMN XML 和步骤缓存
// 表单API - 用于加载表单选项列表
// 应用分类API - 用于按 formGroup 名称分组展示表单

// 20260729-对齐 doc/FILE_UPLOAD_GUIDE.md：统一鉴权 + 统一上传接口

const props = withDefaults(defineProps<Props>(), {
  visible: false,
  flowId: '',
  modelId: '',
  procVersion: 0,
  modelKey: ''
});
const emit = defineEmits<{
  (e: 'update:visible', value: boolean): void;
  (e: 'success'): void;
}>();
// 20261013-chenweihua：步骤配置同步诊断日志已抽为 composable（本组件需减重）。
// 原内联实现连同 __STEP_SYNC_DEBUG__ 开关与 stack trace 逻辑一并迁入：
// ./composables/useStepSyncDebug.ts
// 用户选择器组件 - 【接入选择器组件】

// ==================== 常量定义 ====================

/** 图片路径前缀 - 【对齐tr: formhost变量，用于图片显示路径拼接】 */
const formhost = import.meta.env.VITE_APP_API_BASEPATH || '/api';

defineOptions({ name: 'ProcessDefSet' });

// ==================== 接口定义 ====================

interface Props {
  visible: boolean;
  flowId: string;
  modelId: string;
  procId?: string;
  procVersion?: number;
  modelKey?: string; // 20260805-新增：用于获取版本列表
}

const message = useMessage();
const appStore = useAppStore();

// ==================== 版本选择器状态 ====================

/** 版本列表 */
const versionList = ref<Array<{ version: number; procId: string; status: number; procName: string }>>([]);

/** 当前选中的版本（默认最新版本） */
const selectedVersion = ref<number>(0);

/**
 * 版本下拉选项 —— 【修复右上角版本框显示成裸数字】
 *
 * 原本写在模板里：`:options="versionList.map(v => ({ label: \`V${v.version}\`, value: v.version }))"`。
 * 两个问题：
 *  1. 每次 ProcessDefSet 重渲染都会新建一个数组和 N 个对象，naive-ui 的
 *     `valOptMap = createValOptMap(localOptions, 'value', 'children')` 是依赖
 *     options 引用的 computed，引用一变就整表重建。本组件 8800+ 行、渲染非常频繁，
 *     这个开销完全没必要 ⇒ 抽成 computed，只在 versionList 真正变化时重建。
 *  2. value 直接用后端字段原值。这里统一 `Number(v.version)` 归一化，
 *     与 `selectedVersion`（始终是 number）同类型 —— naive-ui 用 Map 的严格相等
 *     做 value→option 匹配，number 与 string 的 9 匹配不上。
 */
const versionOptions = computed(() =>
  versionList.value.map(v => ({ label: `V${Number(v.version)}`, value: Number(v.version) }))
);

/**
 * 版本下拉的兜底选项 —— 保证「选中框显示」与「下拉列表显示」格式一致。
 *
 * 根因：`selectedVersion` 初始值取自 URL 的 `procVersion`（来源是业务表
 * fe_wf_proc_info / fe_wf_model 的版本字段），而下拉列表来自 Flowable 的
 * act_re_procdef.version_，两边历史上并不同步（见后端
 * ProcessDefinitionApplicationService 的注释）。一旦 URL 版本号在列表里不存在，
 * naive-ui 找不到匹配 option，就会走默认 fallback ——
 * 默认实现是 `{ label: String(value), value }`，于是框里显示裸数字 "8"，
 * 而下拉里全是 "V9" 这种带前缀的形式，两边对不上。
 *
 * 传自定义 fallback 后，未匹配值同样按 `V<版本号>` 渲染，显示格式与下拉列表统一。
 * 纯显示层修正：不改 selectedVersion 的取值、不改任何按版本加载/保存配置的逻辑。
 * （naive-ui 内部会对返回值强制 `Object.assign(fn(value), { value })`，
 * 所以这里只需给出 label。）
 */
function versionFallbackOption(value: number | string) {
  return { label: `V${Number(value)}` };
}

/** 提取 modelKey（从props获取，用于获取版本列表） */
const modelKey = computed(() => props.modelKey || '');

// ==================== 状态 ====================

/** 加载状态 */
const loading = ref(false);

/** 加载配置中（用于防止 watch 和 loadConfig 同时初始化 allFlowNodeData） */
const isLoadingConfig = ref(false);

/** 配置数据加载完成（用于控制模板渲染，防止数据未就绪时报错） */
const configReady = ref(false);

/** 上次加载到的服务器最新更新时间（毫秒时间戳）—— 用于跨设备缓存失效检测 */
const lastLoadedUpdateTime = ref(0);

// 20261013-chenweihua：SSE 实时推送已抽为 composable（本组件 8849 行，需减重）。
// 原实现内联在此，注释与三条实现约定（服务基址 / 连接票据 / 重连换票）一并迁入：
// ./composables/useStepSettingSse.ts
// ⚠️ 必须放在 watch(selectedVersion) 之前：composable 返回的是 const，
//    而版本切换的 watch 里会调用 isSseDesired/startSseSubscription。
const stepSse = useStepSettingSse({
  modelId: () => props.modelId,
  selectedVersion: () => selectedVersion.value,
  fallbackProcVersion: () => props.procVersion,
  lastLoadedUpdateTime,
  checkRemoteUpdate
});
const startSseSubscription = stepSse.start;
const stopSseSubscription = stepSse.stop;
const isSseDesired = stepSse.isDesired;

/** 保存乐观锁 etag（后端 model 维度，算法 = MAX(update_time)-行数-全部字段内容摘要，
 *  2026-11-02 起摘要段覆盖每行所有列而非仅 stepId，故「只改配置值」也会让 etag 变化）。
 * 2026-10-05-chenweihua：
 *  - 初始 '*' 表示无条件写 —— 首次保存、或刚重载完尚无服务端 etag 时使用；
 *  - 每次保存成功后更新为后端返回的 newEtag，供下次保存回传，使 If-Match 真正生效；
 *  - 每次 loadConfig 重置为 '*' —— 重载后前端配置已与当前 (modelId, procVersion) 服务端状态对齐，
 *    旧 etag 必然过期（版本切换场景尤甚），沿用只会把正常保存误判为 412 冲突。
 */
const currentEtag = ref('*');

/** 跨设备轮询定时器句柄 */
let pollTimer: ReturnType<typeof setInterval> | null = null;

/** 加载版本列表 */
async function loadVersionList() {
  // 优先使用 modelId 接口（20260805修复：modelKey 可能与 proc_info.key 不一致）
  let res: any = null;
  let data: any[] = [];

  if (props.modelId) {
    try {
      res = await fetchProcessVersionsByModelId(props.modelId);

      // 提取数据
      if (Array.isArray(res)) {
        data = res;
      } else if (res?.data) {
        data = Array.isArray(res.data) ? res.data : [];
      } else if (res?.result) {
        data = Array.isArray(res.result) ? res.result : [];
      }

      if (data.length > 0) {
        versionList.value = data;
        const latestVersion = Math.max(...data.map((v: any) => v.version));
        selectedVersion.value = props.procVersion || latestVersion;
        return;
      }
    } catch (e) {
      console.warn('[loadVersionList] modelId接口失败，尝试modelKey接口:', e);
    }
  }

  // 降级：使用 modelKey 接口
  if (modelKey.value) {
    try {
      res = await fetchProcessVersions(modelKey.value);

      if (Array.isArray(res)) {
        data = res;
      } else if (res?.data) {
        data = Array.isArray(res.data) ? res.data : [];
      } else if (res?.result) {
        data = Array.isArray(res.result) ? res.result : [];
      }
    } catch (e) {
      console.error('[loadVersionList] modelKey接口也失败:', e);
    }
  }

  if (data.length > 0) {
    versionList.value = data;
    const latestVersion = Math.max(...data.map((v: any) => v.version));
    selectedVersion.value = props.procVersion || latestVersion;
  } else {
    versionList.value = [];
    // 20261122-chenweihua：草稿（从未部署）在 Flowable 里没有任何版本记录，版本接口必然返回空。
    // 旧实现在这里把 selectedVersion 置 0，导致「保存配置」带着 procVersion=0 提交，
    // 后端直接报 "proc_version=0 不存在"，用户表现就是极简流程图建好的流程怎么配都不生效。
    // fe_wf_model 行自身始终有 procVersion（新建即为 1），部署时
    // copyStepSettingsToNewVersion 也是按「源行 + 源版本」把配置复制到新版本，
    // 因此草稿阶段按模型自身版本号落库，部署后配置就能被正确带上。
    selectedVersion.value = await resolveDraftVersion();
    if (selectedVersion.value <= 0) {
      console.warn('[loadVersionList] 版本数据为空且模型版本号无法解析，步骤配置将无法保存');
    }
  }
}

/**
 * 解析「尚未部署」模型的可用版本号。
 *
 * <p>优先用路由带入的 procVersion（已发布行一定是真实版本）；草稿行的列表 DTO
 * version 恒为 0，只能回查模型详情拿 fe_wf_model.procVersion。
 *
 * @returns 可保存配置的版本号；解析失败返回 0
 */
async function resolveDraftVersion(): Promise<number> {
  const fromRoute = Number(props.procVersion) || 0;
  if (fromRoute > 0) return fromRoute;
  try {
    const res: any = await fetchModelDetail(props.modelId);
    // flat request 已解包时直接是对象，未解包时在 .data 里，两种形态都兼容
    const detail = res?.data ?? res;
    return Number(detail?.procVersion ?? detail?.version ?? 0) || 0;
  } catch {
    return 0;
  }
}

/** 版本切换时重新加载配置 */
watch(selectedVersion, () => {
  if (props.modelId) {
    loadConfig();
    // 2026-10-05-chenweihua：SSE 订阅也按版本隔离，切换版本后必须重建订阅，
    // 否则仍会收到旧版本的变更通知。
    if (isSseDesired()) {
      // 2026-10-12-chenweihua：异步（内部要先换连接票据），无需 await
      startSseSubscription();
    }
  }
});

/**
 * 跨设备缓存失效检测：
 * 1. 调用 GET /workflow/step/setting/last-updated?modelId=xxx 获取服务器最新 update_time
 * 2. 若返回值 > lastLoadedUpdateTime，说明数据被更新（包括其他端）→ 重新加载
 * 3. 静默刷新，不打断用户当前编辑
 */
async function checkRemoteUpdate() {
  if (!props.modelId || isLoadingConfig.value) return;
  try {
    // 2026-10-05-chenweihua：传当前版本号，变更检测按版本隔离（与 batch-get / 懒加载同口径）。
    // selectedVersion 为 0（版本列表未就绪）时回退 props.procVersion，保证 procVersion>=1。
    const res = await fetchStepSettingLastUpdated(props.modelId, selectedVersion.value || props.procVersion);
    const ts = (res as any)?.data?.lastUpdated ?? 0;
    if (ts > lastLoadedUpdateTime.value) {
      // 【关键】仅当 lastLoadedUpdateTime > 0（说明本地曾经加载过）才触发静默刷新
      // 否则说明本次会话还未完成首次加载，让首次加载自然完成
      if (lastLoadedUpdateTime.value > 0) {
        await loadConfig();
      }
    }
  } catch (e) {
    // 20261019-chenweihua-原 console.log 已随控制台降噪移除，保留空实现
    // 静默失败，不打扰用户
  }
}

/**
 * 启动跨设备轮询（每 30s 一次）
 * 仅在弹窗 visible=true 时启动，避免无意义请求
 */
function startCrossTabSyncPoll() {
  stopCrossTabSyncPoll();
  // 立即查一次
  checkRemoteUpdate();
  pollTimer = setInterval(checkRemoteUpdate, 30000);
}

/** 停止跨设备轮询 */
function stopCrossTabSyncPoll() {
  if (pollTimer) {
    clearInterval(pollTimer);
    pollTimer = null;
  }
}

// 20261013-chenweihua：SSE 实时推送已抽为 composable（初始化见上方 lastLoadedUpdateTime 之后）。

/** 保存状态 */
const saveLoading = ref(false);

/** 批量设置模式（仅用于UI展示，配置始终同步） */
const showBatchSet = ref(false);

/** 批量选择的步骤 */
const selectStep = ref<string[]>([]);

/** 发布确认弹窗可见性 - 20260805新增 */
const saveVisible = ref(false);

/** 批量设置弹窗可见性 - 20260805新增 */
const batchSetModalVisible = ref(false);

/** 批量设置弹窗Tab - 20260805新增 */
const batchSetTab = ref('opinion');

/** 批量设置弹窗内的表单数据 - 20260805新增 */
const batchSetFormData = reactive({
  // 意见框配置
  showQuick: true,
  showAgree: true,
  showEvaluate: false,
  requiredOpinion: false,
  agreeRequired: false,
  // 样式配置
  pcStepShowPosition: 'up',
  opinionStyle: '1',
  // 操作权限
  allowBack: true,
  allowReject: true,
  allowWithdraw: true,
  allowTransfer: true,
  // 草稿设置
  enableDraft: false,
  autoSaveInterval: 30,
  saveMode: 'local'
});

/** 当前选中的步骤key */
const activeStepKey = ref('');

/** 当前步骤索引 - 用于 NSteps 组件 */
const currentStepIndex = ref(0);

/** 当前Tab - 【对齐tr: basic | buttonConfiguration | participant | form | processRouters | stepAppendFun】 */
const currentTab = ref('basic');

/** 数据加载完成标识 */
const dataLoadComplete = ref(false);

// ==================== 懒加载缓存（按 Tab 分列优化）====================
/**
 * 已加载的 Tab 缓存
 * key: `${stepId}:${tabName}` → value: true
 * 用于跟踪哪些 Tab 数据已经加载过，避免重复请求
 *
 * 优化策略：
 * - 首次打开步骤：只加载 basic tab（常用 Tab）
 * - 切换 Tab 时：按需加载对应 Tab 的配置数据
 * - 已在缓存中的 Tab：直接从缓存读取，不发请求
 */
const tabLoadedCache = ref<Record<string, boolean>>({});

/**
 * 20261105-chenweihua：Tab 标记清单收在一处，避免「已配置」与「未配置」两条路径口径漂移。
 * 新增 Tab 时只需补这里，否则该 Tab 在空态步骤上会退回单条懒加载并触发 404。
 */
const STEP_TAB_KEYS = [
  'basic',
  'opinion',
  'visibility',
  'timelimit',
  'efficiency',
  'publicAtt',
  'icon',
  'buttonConfiguration',
  'participant',
  'form',
  'processRouters',
  'stepAppendFun',
  'sign',
  'fileSave',
  'dataOperation',
  'ledgerConfig',
  'operationConfig',
  'kanbanConfig',
  'splicingSet'
] as const;

function markStepTabsLoaded(stepId: string) {
  for (const tab of STEP_TAB_KEYS) {
    tabLoadedCache.value[`${stepId}:${tab}`] = true;
  }
}

/** 当前正在加载的 Tab（防止并发重复请求） */
const loadingTab = ref<string | null>(null);

/** 懒加载 Tab 数据映射（后端按 Tab 返回的分列数据） */
const tabDataCache = ref<Record<string, any>>({});

/**
 * 批量预加载是否已完成。
 *
 * 用途：解决 steps watch 和批量加载的时序问题。
 *
 * 时序说明（未加 batchDataReady 时的 Bug）：
 *   steps watch 触发 → 为每个步骤创建空白 allFlowNodeData
 *   → set activeStepKey → 触发 loadBasicOptions → curFlowNodeData = 空白默认值
 *   → 批量数据返回 → 只写配置缓存，不更新 curFlowNodeData
 *   → 第一批步骤显示为空白（用户看到空白表单）
 *
 * 使用 batchDataReady 后：
 *   批量加载完成 → batchDataReady = true → reloadCurFlowNodeData()
 *   → 从缓存重新加载 curFlowNodeData → 显示真实数据
 */
const batchDataReady = ref(false);

// ==================== 步骤数据（从BPMN XML动态加载） ====================

/** 步骤列表（从新业务图BPMN XML解析） */
const steps = ref<StepInfo[]>([]);

/** 公共属性步骤列表（用于批量设置，从steps复制） */
const publicAttStepList = ref<StepInfo[]>([]);

/** 附加操作按钮列表 - 【对齐tr: stepAppendFunDefineList，从instFunDefineList加载】 */
const stepAppendFunDefineList = ref<Array<{ value: string; label: string }>>([]);

/** 菜单列表（自定义标签） */
const menuList = ref<Array<{ id: string; name: string }>>([
  { id: '1', name: '紧急' },
  { id: '2', name: '重要' },
  { id: '3', name: '普通' }
]);

// ==================== 基本属性配置数据 ====================

/** 基本选项 - 【对齐tr: curFlowNodeData.basic.options】 */
const basicOptions = ref<BasicOptions>({
  showQuick: true,
  showAgree: true,
  showEvaluate: false,
  showFeedbackTime: false,
  enableNotice: false,
  showCustomLabel: false,
  showProcessStepChart: true,
  showPublicAtt: true,
  showOpinionEdit: true,
  backUpOpinionAbled: false,
  showRelatedData: true,
  showAutographPhoto: true,
  showStartTime: false,
  showConsumeTime: false,
  showEditDelOption: true,
  opinionPosition: false,
  userSelectInDetail: false,
  requiredOption: false,
  requiredOpinion: false,
  agreeRequired: false,
  disagreeRequired: false
});

/** 带 fallback 的基本选项（防止 basicOptions.value 为 undefined） */
const safeBasicOptions = computed(
  () =>
    basicOptions.value || {
      showQuick: true,
      showAgree: true,
      showEvaluate: false,
      showFeedbackTime: false,
      enableNotice: false,
      showCustomLabel: false,
      showProcessStepChart: true,
      showPublicAtt: true,
      showOpinionEdit: true,
      backUpOpinionAbled: false,
      showRelatedData: true,
      showAutographPhoto: true,
      showStartTime: false,
      showConsumeTime: false,
      showEditDelOption: true,
      opinionPosition: false,
      userSelectInDetail: false,
      requiredOption: false,
      requiredOpinion: false,
      agreeRequired: false,
      disagreeRequired: false
    }
);

// ==================== 开始事件配置数据 ====================

/** 开始事件配置 - 【新增：用于开始事件的特殊Tab】 */
interface TimingRule {
  id: string;
  timingType: 'daily' | 'weekly' | 'monthly' | 'yearly' | 'monthlyWeek';
  hour: number;
  minute: number;
  weekDays?: number[];
  monthDays?: number[];
  months?: number[];
  yearlyDays?: number[];
  weekNumbers?: number[];
  monthlyWeekDays?: number[];
}

interface StepDefault {
  stepKey: string;
  stepName: string;
  fields: Record<string, any>;
}

interface StartEventTimingSubmit {
  enabled: boolean;
  rules: TimingRule[];
  stepDefaults: StepDefault[];
}

interface StartEventCondition {
  id: string;
  field: string;
  operator: string;
  value: string;
}

interface StartEventConditionSubmit {
  enabled: boolean;
  conditions: StartEventCondition[];
  logicType: 'and' | 'or';
}

interface StartEventEventSubmit {
  enabled: boolean;
  eventType: string;
  eventExpression: string;
}

interface StartEventApiSubmit {
  enabled: boolean;
  apiUrl: string;
  apiMethod: string;
  apiHeaders: Record<string, string>;
  apiBody: string;
}

interface StartEventConfig {
  timingSubmit: StartEventTimingSubmit;
  conditionSubmit: StartEventConditionSubmit;
  eventSubmit: StartEventEventSubmit;
  apiSubmit: StartEventApiSubmit;
}

/** 开始事件配置 - 按步骤key缓存 */
const startEventConfigs = ref<Record<string, StartEventConfig>>({});

/** 开始事件配置映射（用于快速访问） */
const startEventConfigMap = computed(() => startEventConfigs.value);

/**
 * 开始事件配置的出厂默认值
 * 2026-10-16 审计 N9：原先这段字面量在 startEventConfig / safeStartEventConfig /
 * loadStartEventConfig 三处各写一遍，新增回读时容易漏改导致默认值不一致，收敛成一个工厂函数。
 */
function createDefaultStartEventConfig(): StartEventConfig {
  return {
    timingSubmit: { enabled: false, rules: [], stepDefaults: [] },
    conditionSubmit: { enabled: false, conditions: [], logicType: 'and' },
    eventSubmit: { enabled: false, eventType: '', eventExpression: '' },
    apiSubmit: { enabled: false, apiUrl: '', apiMethod: 'POST', apiHeaders: {}, apiBody: '' }
  };
}

/** 当前开始事件配置（用于绑定到子组件） */
const startEventConfig = ref<StartEventConfig>(createDefaultStartEventConfig());

/** 带 fallback 的开始事件配置 */
const safeStartEventConfig = computed(() => startEventConfig.value || createDefaultStartEventConfig());

/** 意见框配置 - 【对齐tr: opinionConfig相关字段】 */
const opinionConfig = ref<OpinionConfig>({
  customOpinionName: '',
  opinionTip: '请输入审批意见',
  feedbackCopywriting: '',
  evaluateName: '',
  noticeTime: '',
  noticeExpression: '',
  timeOutNoticeExpression: '',
  autoUserList: '',
  timeOutFeedbackUserList: ''
});

/** 带 fallback 的意见框配置（防止 opinionConfig.value 为 undefined） */
const safeOpinionConfig = computed(
  () =>
    opinionConfig.value || {
      customOpinionName: '',
      opinionTip: '请输入审批意见',
      feedbackCopywriting: '',
      evaluateName: '',
      noticeTime: '',
      noticeExpression: '',
      timeOutNoticeExpression: '',
      autoUserList: '',
      timeOutFeedbackUserList: ''
    }
);

/** 自定义标签ID - 【对齐tr: menuTypeId】 */
const menuTypeId = ref<string>('');

/** PC步骤条位置 - 【对齐tr: pcStepShowPosition】 */
const pcStepShowPosition = ref('up');

/** PC步骤条样式 - 【对齐tr: pcStepShowStyle】 */
const pcStepShowStyle = ref('1');

/** PC步骤条选项 - 【对齐tr: pcStepShowPositionList】 */
const pcStepShowPositionList = [
  { label: '上', value: 'up' },
  { label: '下', value: 'down' },
  { label: '左', value: 'left' },
  { label: '右', value: 'right' }
];

const pcStepShowStyleList = [
  { label: '默认', value: '1' },
  { label: '步骤1', value: '2' },
  { label: 'tab', value: '3' }
];

/** 意见样式 - 【对齐tr: opinionStyle】 */
const opinionStyle = ref('1');

const opinionStyleList = [
  { label: '默认', value: '1' },
  { label: '表格', value: '2' }
];

// ==================== 可见性配置数据 ====================

/** 可见性配置 - 【对齐tr: stepShow/stepAttShow/opinionShow】 */
const visibilityConfig = ref<VisibilityConfig>({
  stepShow: 'allStep',
  showStepList: [],
  stepAttShow: 'allStep',
  showAttStepList: [],
  opinionShow: 'allStep',
  showOpinionStepList: []
});

/** 步骤可见性 - 【对齐tr: stepShow - 直接使用方便模板绑定】 */
const stepShow = ref('allStep');

/** 附件可见性 - 【对齐tr: stepAttShow - 直接使用方便模板绑定】 */
const stepAttShow = ref('allStep');

/** 意见可见性 - 【对齐tr: opinionShow - 直接使用方便模板绑定】 */
const opinionShow = ref('allStep');

/** 显示步骤列表 - 【对齐tr: showStepList】 */
const showStepList = ref<any[]>([]);

/** 显示附件步骤列表 - 【对齐tr: showAttStepList】 */
const showAttStepList = ref<any[]>([]);

/** 显示意见步骤列表 - 【对齐tr: showOpinionStepList】 */
const showOpinionStepList = ref<any[]>([]);

/**
 * 【关键】把字符串 stepId 数组转换为 NSelect label-in-value 模式期望的 {label, value} 数组。
 * 数据库 / 后端拿到的是字符串数组（如 ["Activity_0kf4b9a"]），
 * 但 BasicOptionsPanel 里的 <NSelect label-in-value :options="stepOptions">
 * 期望 [{label: '审批节点', value: 'Activity_0kf4b9a'}, ...]，否则下拉里选中项不显示。
 */
function toLabeledStepList(ids: any[]): any[] {
  if (!Array.isArray(ids)) return [];
  const stepMap: Record<string, string> = {};
  for (const s of steps.value || []) {
    stepMap[s.key] = s.label || s.key;
  }
  return ids
    .filter((x: any) => x !== undefined && x !== null)
    .map((x: any) => {
      const id = typeof x === 'object' ? (x.value ?? x.key) : x;
      return { label: stepMap[id] || id, value: id };
    });
}

// ==================== 表单管理数据 ====================

/** 共享表单步骤列表 - 【对齐tr: shareFormStepList】 */
const shareFormStepList = ref<any[]>([]);

/** 表单选项树数据 - 【对齐tr: formopts】 */
const formopts = ref<any[]>([]);

// ==================== 限时配置数据 ====================

/** 限办时间（小时）- 【对齐tr: limitTime】 */
const limitTime = ref(0);

/** 限时起算方式 - 【对齐tr: limitTimeCalMode】 */
const limitTimeCalMode = ref('submitTime');

/** 超时提醒时间（分钟）- 【对齐tr: reminderTime】 */
const reminderTime = ref(0);

/** 超时提醒次数 - 【对齐tr: reminderNumber】 */
const reminderNumber = ref(0);

/** 超时提醒间隔（分钟）- 【对齐tr: reminderInterval】 */
const reminderInterval = ref(0);

/** 超时提醒人员 - 【对齐tr: nextStepUser/allStepUser/flowSponsor/assignStepUser/assignUser】 */
const nextStepUser = ref(false);
const allStepUser = ref(false);
const flowSponsor = ref(false);
const assignStepUser = ref(false);
const assignUser = ref(false);

/** 指定步骤办理人 - 【对齐tr: assignStepUserModel】 */
const assignStepUserModel = ref<any[]>([]);

/** 指定人 - 【对齐tr: assignUserModel】 */
const assignUserModel = ref<any>(null);

/** 周排除日期 - 【对齐tr: weekDayExclude】 */
const weekDayExclude = ref<number[]>([]);

/** 获取周排除日期 - 【对齐tr: getWeekDayExclude 方法】 */
const getWeekDayExclude = computed(() => weekDayExclude.value);

// ==================== 公共附件权限数据 ====================

/** 公共附件权限 - 【对齐tr: publicAtt】 */
const publicAtt = ref({
  userCrossAuthority: { value: true, attFun: { edit: false, read: false, download: false } },
  tempSignUser: [
    { type: 'do', value: false, attFun: { edit: false, read: false, download: false } },
    { type: 'done', value: false, attFun: { edit: false, read: false, download: false } }
  ],
  ccUser: { value: true, attFun: { edit: false, read: false, download: false } },
  otherStep: [{ stepIds: [], value: true, attFun: { edit: false, read: false, download: false } }] // value=true
});

/**
 * 公共附件权限 - 安全包装器，提供默认值并支持 v-model:checked
 * 防止后端返回不完整数据时模板崩溃
 * 注意：基本属性Tab已迁移到BasicOptionsPanel.vue，此computed保留供其他Tab使用
 */
const safePublicAtt = computed({
  get() {
    const val = publicAtt.value;
    return {
      userCrossAuthority: val?.userCrossAuthority ?? {
        value: false,
        attFun: { edit: false, read: false, download: false }
      },
      ccUser: val?.ccUser ?? { value: false, attFun: { edit: false, read: false, download: false } },
      tempSignUser: Array.isArray(val?.tempSignUser)
        ? val.tempSignUser
        : [
            { type: 'do', value: false, attFun: { edit: false, read: false, download: false } },
            { type: 'done', value: false, attFun: { edit: false, read: false, download: false } }
          ],
      otherStep: Array.isArray(val?.otherStep)
        ? val.otherStep
        : [{ stepIds: [], value: false, attFun: { edit: false, read: false, download: false } }]
    };
  },
  set(val) {
    publicAtt.value = val;
  }
});

/** 公共附件状态列表 - 【对齐tr: stepPublicAttStatusList】 */
const stepPublicAttStatusList = [
  { label: '待办', value: 'do' },
  { label: '已办', value: 'done' }
];

// ==================== 效率评价数据 ====================

/** 效率评价配置 - 【对齐tr: stepOpinionEfficiency】 */
const stepOpinionEfficiency = ref([
  { operator: 'GT', min: 120, minTwo: 0, starNum: 3, starAlias: '拖延', starAliasColor: '#F41E11' },
  { operator: 'GT', min: 60, minTwo: 0, starNum: 4, starAlias: '正常', starAliasColor: '#0376F6' },
  { operator: 'LT', min: 60, minTwo: 0, starNum: 5, starAlias: '很好', starAliasColor: '#1AD295' }
]);

/** 效率评价操作符 - 【对齐tr: stepOpinionEfficiencyOperators】 */
const stepOpinionEfficiencyOperators = [
  { label: '大于', value: 'GT' },
  { label: '大于等于', value: 'GTE' },
  { label: '小于', value: 'LT' },
  { label: '小于等于', value: 'LTE' },
  { label: '介于', value: 'BETWEEN' }
];

// ==================== 通知相关数据 ====================

/** 自动@人员 - 【对齐tr: autoUser】 */
const autoUser = ref<any>(null);

/** 超时反馈抄送人 - 【对齐tr: timeOutFeedbackUser】 */
const timeOutFeedbackUser = ref<any>(null);

// ==================== 用户选择器状态 ====================

/** 用户选择器引用 - 【接入选择器组件】 */
const userSelectorRef = ref<InstanceType<typeof UserSelector> | null>(null);

/** 当前选择器类型（用于区分自动@人员/超时反馈抄送人/指定人） */
const currentSelectorType = ref<'autoUser' | 'timeOutFeedbackUser' | 'assignUser'>('autoUser');

/** 自动@人员列表 - UserItem[] */
interface UserItem {
  id: string | number;
  name: string;
  account?: string;
  organize?: string;
  organizeId?: string;
  headIcon?: string;
  gender?: number;
  enabledMark?: number;
}
const autoUserList = ref<UserItem[]>([]);

/** 超时反馈抄送人列表 - UserItem[] */
const timeOutFeedbackUserList = ref<UserItem[]>([]);

/** 指定人员列表 - UserItem[] */
const assignUserList = ref<UserItem[]>([]);

/** 通知表达式 - 【对齐tr: noticeExpression】 */
const noticeExpression = ref({
  autoBeginNumber: 1,
  autoNumberLength: 0,
  workNameExpression: ''
});

/** 超时通知表达式 - 【对齐tr: timeOutNoticeExpression】 */
const timeOutNoticeExpression = ref({
  autoBeginNumber: 1,
  autoNumberLength: 0,
  workNameExpression: ''
});

// ==================== 图标配置数据 ====================

/** 图标类型 - 【对齐tr: iconType】 */
const iconType = ref(1);

/** 图标上传地址 - 【20260729-对齐 doc/FILE_UPLOAD_GUIDE.md 统一接口；页面无 NUpload 实际引用，保留供后续扩展使用】 */
const fileAction = ref('/flowengine/file/upload?module=workflow');

/** 文档目录 - 【对齐tr: document，但页面内未实际使用】 */
const document = ref({ direName: 'project' });

/** 自定义图标配置 - 【对齐tr: stepIconList】 */
const stepIconList = ref({
  iconType: 1,
  imgurl: '',
  imgurl2: '',
  imgurl3: ''
});

// ==================== curFlowNodeData - 【对齐tr完整数据结构】 ====================

/** curFlowNodeData.basic 的默认值常量（用于 fallback） */
const DEFAULT_BASIC = {
  isOpinionEfficiency: false,
  options: {
    showQuick: true,
    showAgree: true,
    showEvaluate: false,
    showFeedbackTime: false,
    enableNotice: false,
    showCustomLabel: false,
    showProcessStepChart: true,
    showPublicAtt: true,
    showOpinionEdit: true,
    backUpOpinionAbled: false,
    showRelatedData: true,
    showAutographPhoto: true,
    showStartTime: false,
    showConsumeTime: false,
    showEditDelOption: true,
    opinionPosition: false,
    userSelectInDetail: false,
    requiredOption: false,
    requiredOpinion: false,
    agreeRequired: false,
    disagreeRequired: false
  },
  menuTypeId: '',
  customOpinionName: '',
  opinionTip: '',
  evaluateName: '',
  feedbackCopywriting: '',
  noticeTime: '',
  autoUser: null,
  timeOutFeedbackUser: null,
  noticeExpression: { autoBeginNumber: 1, autoNumberLength: 0, workNameExpression: '' },
  timeOutNoticeExpression: { autoBeginNumber: 1, autoNumberLength: 0, workNameExpression: '' },
  pcStepShowPosition: 'up',
  pcStepShowStyle: '1',
  opinionStyle: '1',
  stepShow: { display: 'allStep', stepList: [] },
  stepAttShow: { display: 'allStep', stepList: [] },
  opinionShow: { display: 'allStep', stepList: [] },
  limitTime: { hour: 0, calMode: 'submitTime' },
  aboutToTime: { min: 0 },
  reminder: { min: 0, number: 0, interval: 0 },
  reminderUser: {
    nextStepUser: false,
    allStepUser: false,
    flowSponsor: false,
    assignStepUser: false,
    assignUser: false,
    assignStepUserList: [],
    assignUserList: []
  },
  weekDayExclude: [],
  funChoose: { copyTo: false, comment: false, entrust: false },
  publicAtt: {
    userCrossAuthority: { value: true, attFun: { edit: false, read: false, download: false } },
    tempSignUser: [
      { type: 'do', value: false, attFun: { edit: false, read: false, download: false } },
      { type: 'done', value: false, attFun: { edit: false, read: false, download: false } }
    ],
    ccUser: { value: true, attFun: { edit: false, read: false, download: false } },
    otherStep: [{ stepIds: [], value: true, attFun: { edit: false, read: false, download: false } }]
  },
  funConfig: {
    sponsor: { do: [], done: [] },
    signUser: { do: [], done: [] },
    tempSignUser: { do: [], done: [] },
    ccSignUser: { do: [], done: [] },
    assignUser: { userList: [], userName: '', do: [], done: [] },
    sponsorBtnList: [],
    signBtnList: [],
    tempSignBtnList: [],
    ccSignBtnList: [],
    assignBtnList: [],
    sponsorActionList: [],
    signActionList: [],
    tempSignActionList: [],
    ccSignActionList: [],
    assignActionList: []
  },
  stepOpinionEfficiency: [
    { operator: 'GT', min: 120, minTwo: 0, starNum: 3, starAlias: '拖延', starAliasColor: '#F41E11' },
    { operator: 'GT', min: 60, minTwo: 0, starNum: 4, starAlias: '正常', starAliasColor: '#0376F6' },
    { operator: 'LT', min: 60, minTwo: 0, starNum: 5, starAlias: '很好', starAliasColor: '#1AD295' }
  ],
  stepIconList: { iconType: 1, imgurl: '', imgurl2: '', imgurl3: '' }
};

/** 当前步骤节点数据 - 【对齐tr: curFlowNodeData】 */
const curFlowNodeData = ref({
  id: '',
  firstStep: 0,
  basic: { ...DEFAULT_BASIC },
  stepUser: {
    showSponsor: false,
    checkSponsor: false,
    checkParticipantUser: false,
    checkCopyUser: false,
    sponsorList: [],
    participantList: [],
    copyList: [],
    allowSelectUser: true,
    noPopModel: false,
    skip: '',
    handleType: '',
    handleTypeUserName: '',
    handleTypeUser: []
  },
  sign: {
    signOrder: 'free',
    signNoticeRule: 'all',
    sponsorSubmitRule: { type: 'num', value: 1, forceSubmit: false },
    notSponsorSubmitRule: { type: 'lastUser', value: '' },
    signOpinionOption: true,
    signOpinionMaskFlag: false
  },
  form: {
    formDisplay: 'splice',
    formTitleDisplay: ['PC', 'APP'],
    tabPosition: 'bottom',
    publicMode: ['attachment', 'opinion', 'relatedData'],
    moreFormPosition: 'formRight',
    spliceStepList: [],
    formList: [],
    tableConfig: ['showToolbar', 'showActionBar', 'addSheet', 'editSheet'],
    showRange: '',
    editRange: '',
    sheet: '',
    documentMode: []
  },
  flowkbSet: {
    option: true,
    tabStep: {
      tabFlag: false,
      stepFlag: false,
      showTabFlag: false,
      tabStepStyle: '1',
      tabStepIdList: []
    },
    listStep: {
      listFlag: false,
      listStepStyle: '1',
      badgeStyle: '1',
      listPosition: 'top',
      listStepIdList: []
    },
    statisticsFlag: false,
    statistics: []
  },
  splicingSet: [], // 拼接设置 - 【对齐tr splicingSet】
  flowSet: [] // 数据操作配置 - 【对齐tr flowSet】
});

/** 带 fallback 的 curFlowNodeData（防止访问 undefined 属性时报错） */
const safeCurFlowNodeData = computed(
  () =>
    curFlowNodeData.value || {
      id: '',
      firstStep: 0,
      basic: { ...DEFAULT_BASIC },
      stepUser: {},
      sign: {},
      form: {},
      flowkbSet: {},
      splicingSet: [], // 【对齐tr splicingSet】
      flowSet: [] // 【对齐tr flowSet】
    }
);

// ==================== 步骤配置缓存 ====================

/** 每步骤配置缓存（按旧stepSet结构读写） - 【对齐tr: opinionConfigs/basicOptionsMap/visibilityConfigs等】 */
const opinionConfigs = ref<Record<string, OpinionConfig>>({});
const basicOptionsMap = ref<Record<string, BasicOptions>>({});
const visibilityConfigs = ref<Record<string, VisibilityConfig>>({});
const timeLimitConfigs = ref<Record<string, Record<string, any>>>({});
const publicAttAuthorities = ref<Record<string, Record<string, any>>>({});
const stepIconConfigs = ref<Record<string, Record<string, any>>>({});
const efficiencyConfigs = ref<Record<string, Record<string, any>>>({});
const buttonConfigs = ref<Record<string, Record<string, any>>>({});
const stepUserConfigs = ref<Record<string, Record<string, any>>>({});
const routerConfigs = ref<Record<string, Record<string, any>>>({});
const appendFunConfigs = ref<Record<string, Record<string, any>>>({});

/** 协同工作配置 - 【新增：会签相关配置】 */
const collaborationConfigs = ref<Record<string, Record<string, any>>>({});

/** 存储配置 - 【新增：文件存储相关配置】 */
const storageConfigs = ref<Record<string, Record<string, any>>>({});

/** 表单管理配置 - 【新增：完整表单管理配置】 */
const formManagementConfigs = ref<Record<string, Record<string, any>>>({});

/** 联动操作配置 - 【新增：对齐tr operationConfig Tab】 */
const operationConfigs = ref<Record<string, Record<string, any>>>({});

/** 拼接设置配置 - 【新增：对齐tr splicingSet Tab】 */
const splicingConfigs = ref<Record<string, Record<string, any>>>({});

/**
 * 应用看板配置 - 按步骤缓存。
 *
 * 【20261109 修复】提交 5cf11500 把「应用看板」Tab 从步骤设置页移到流程定义级的
 * 「应用配置」弹窗时，连带删掉了本 ref 的声明，但按步骤读写它的代码并没有删净：
 * 保存链路（hasCache 字典、buildStepSet 的 kanbanConfig 字段）和加载链路
 * （loadConfig 清缓存、mergeServerStepData）仍在引用它。于是 handleSave 执行到
 * hasCache 时直接抛 `ReferenceError: kanbanConfigs is not defined`，点保存必失败；
 * 加载链路因为包在 try/catch 里只打警告，所以页面看起来正常。
 *
 * 这里补回声明：老的按步骤 kanban_config 列继续原样读写（历史数据不丢），
 * 新的流程级看板配置（fe_wf_model.kb_set）与它互不影响。
 */
const kanbanConfigs = ref<Record<string, Record<string, any>>>({});

/** 联动操作配置（flowSet） - 【懒加载优化】 */
const flowSetConfigs = ref<Record<string, Record<string, any>>>({});

/** 数据台账配置 - 【懒加载优化】 */
const ledgerConfigs = ref<Record<string, Record<string, any>>>({});

/** 附件存储名称配置 - 【新增：AttachStorageConfig】 */
const attachStorageConfigs = ref<Record<string, any>>({});

/** 数据操作配置 - 【懒加载优化】 */
const dataOperationConfigs = ref<Record<string, Record<string, any>>>({});

// ==================== 协同工作（会签）扁平状态 - 【对齐tr: 与 old frontend 使用相同的扁平变量绑定，而非嵌套 sign 对象】 ====================

/** 会签顺序 - 自由审批(free)/顺序审批(queue)/逆序审批(reverse) - 【对齐tr: signOrder】 */
const signOrder = ref('free');
/** 会签通知规则 - 通知所有(all)/顺序通知(order) - 【对齐tr: signNoticeRule】 */
const signNoticeRule = ref('all');
/** 有主办人会签提交规则 - 按人数(signApprovalNum_radio)/按比例(signApprovalRate_radio) - 【对齐tr: sponsorSubmitRule】 */
const sponsorSubmitRule = ref('signApprovalRate_radio');
/** 经办人已审批人数 - 【对齐tr: signApprovalNum】 */
const signApprovalNum = ref(1);
/** 经办人已审批人数占比 - 【对齐tr: signApprovalRate】 */
const signApprovalRate = ref(100);
/** 强制提交 - 【对齐tr: forceSubmitFlag】 */
const forceSubmitFlag = ref(false);
/** 无主办人会签提交规则 - lastApprovalUser/allApprovalUser/assignApprovalUserIndex_radio/assignApprovalUser_radio - 【对齐tr: notSponsorSubmitRule】 */
const notSponsorSubmitRule = ref('lastApprovalUser');
/** 指定第几个审批经办人提交 - 【对齐tr: assignApprovalUserIndex】 */
const assignApprovalUserIndex = ref(1);
/** 指定会签经办人（用户ID）- 【对齐tr: assignApprovalUser】 */
const assignApprovalUser = ref('');
/** 本步骤经办人间允许交叉查看会签意见 - 【对齐tr: signOpinionOption】 */
const signOpinionOption = ref(true);

/** 协同工作 - 允许显示但意见打** - 【对齐tr: signOpinionMaskFlag】 */
const signOpinionMaskFlag = ref(false);

/** 所有步骤的完整配置数据（对齐tr: allFlowNodeData） - 【核心联动数据结构】 */
const allFlowNodeData = ref<Record<string, any>>({});

/**
 * 20261105-chenweihua：与 items 同口径处理未配置步骤，避免它们退回单条懒加载。
 * 独立成函数而非塞进 loadConfig 的深层循环，是为了不继续放大该文件既有的 max-depth 违规。
 */
function markEmptyStepsAsLoaded(stepIds: unknown[]) {
  const validIds = stepIds.filter((id): id is string => typeof id === 'string' && id.length > 0);
  for (const stepId of validIds) {
    if (!allFlowNodeData.value[stepId]) {
      allFlowNodeData.value[stepId] = { id: stepId };
    }
    markStepTabsLoaded(stepId);
    initStepTabCachesWithDefaults(stepId);
  }
}

/** 上一次选中的步骤ID（用于切换时保存数据） */
const prevStepKey = ref<string>('');

// 20261013-chenweihua：步骤配置同步诊断日志已抽为 composable（本组件需减重）。
// 原内联实现连同 __STEP_SYNC_DEBUG__ 开关与 stack trace 逻辑一并迁入：
// ./composables/useStepSyncDebug.ts
// ⚠️ 必须放在第一个 logSync() 调用点（本文件 saveBasicOptions）之前：
//    composable 返回的是 const，晚于调用点声明会构成 TDZ。
//    它只依赖上面四个已声明的 ref，且全部惰性读取（.value），初始化本身无副作用。
// ⚠️ dbgOn 也必须解构出来：loadConfig 的 stepSets 分支直接调用它，
//    漏了解构就是运行期 ReferenceError（vue-tsc TS2304 抓到过这一处）。
const { logSync, dumpCache, dbgOn } = useStepSyncDebug({
  activeStepKey,
  prevStepKey,
  basicOptionsMap,
  basicOptions
});

// ==================== DOM引用 ====================

/** 图标上传input元素引用 - 【对齐tr a-upload组件】 */
const iconUploadInput = ref<HTMLInputElement | null>(null);
const iconUploadInput2 = ref<HTMLInputElement | null>(null);
const iconUploadInput3 = ref<HTMLInputElement | null>(null);

// ==================== 计算属性 ====================

/** 当前选中的步骤信息 */
const currentStep = computed(() => {
  return steps.value.find(s => s.key === activeStepKey.value) || steps.value[0];
});

/** 当前选中步骤的名称 */
const currentStepName = computed(() => currentStep.value?.label || '');

/**
 * 当前步骤是否为"开始事件"。
 * 开始事件只显示特殊的【基本设置】Tab，隐藏所有其他Tab。
 */
function isStartEventStep(key: string | undefined | null): boolean {
  if (!key) return false;
  return /^StartEvent_/i.test(key);
}

/**
 * 当前步骤是否为"结束事件"。
 * 结束事件只显示：附加操作、存储配置、数据操作、数据台账。
 */
function isEndEventStep(key: string | undefined | null): boolean {
  if (!key) return false;
  // 排除开始事件
  if (/^StartEvent_/i.test(key)) return false;
  return /^Event_[a-z0-9]+$/i.test(key);
}

/**
 * 【开始事件判定】用于显示新的【基本设置】Tab，隐藏其他所有Tab。
 * 仅匹配开始事件节点（StartEvent_ 开头或 iconType === 2 或 label === '开始'）。
 */
const isStartEvent = computed(() => {
  const step: any = currentStep.value;
  if (!step) return false;
  // iconType === 2 是开始节点
  if (step.iconType === 2) return true;
  const label = (step.label || '').trim();
  if (label === '开始') return true;
  return isStartEventStep(step.key);
});

/**
 * 【结束事件判定】用于控制部分Tab的显示。
 * 结束事件只显示：附加操作、存储配置、数据操作、数据台账。
 */
const isEndEvent = computed(() => {
  const step: any = currentStep.value;
  if (!step) return false;
  // 排除开始事件
  if (isStartEvent.value) return false;
  // 结束事件的判定
  const label = (step.label || '').trim();
  if (label === '结束') return true;
  return isEndEventStep(step.key);
});

/**
 * 【特殊步骤判定】用于隐藏部分 Tab（如结束事件的：基本属性、按钮配置、用户设置、表单管理、自动化、协同工作、联动操作、应用看板、拼接设置）。
 * 开始事件走独立的 isStartEvent 逻辑，结束事件走 isEndEvent 逻辑。
 */
const isSpecialStep = computed(() => {
  // 开始事件和结束事件都算特殊步骤
  return isStartEvent.value || isEndEvent.value;
});

/**
 * 结束事件下真实渲染出来的 Tab（与模板里的 v-if 条件严格对应）。
 *
 * 【20261013-chenweihua】配合 NTabs 的 display-directive="show:lazy" 使用：
 * currentTab 指向一个**当前步骤下不存在的 tab** 时，naive-ui 不会激活任何 pane，
 * 内容区整片空白，用户必须手动点一下才能展开 —— 这是"必须多点一次"的真正原因。
 * 因此切换步骤时必须校验 currentTab 是否落在可见集合内。
 */
const END_EVENT_VISIBLE_TABS = new Set(['stepAppendFun', 'fileSave', 'dataOperation', 'ledgerConfig']);

/** 结束事件的兜底默认 Tab —— 模板里结束事件下的第一个就是「附加操作」。 */
const END_EVENT_DEFAULT_TAB = 'stepAppendFun';

/** 参与者列表 - 【对齐tr: 从curFlowNodeData.stepUser.participantList提取，用于"指定会签经办人"下拉选择】 */
const participantList = computed(() => {
  const list = curFlowNodeData.value?.stepUser?.participantList || [];
  const options: Array<{ label: string; value: string }> = [];

  for (const item of list) {
    const participantsArr = item.participants;
    if (participantsArr != null) {
      // 与 tr 9210行逻辑一致：loginame 或 key 作为 key，name 或 title 作为 label
      for (const p of participantsArr) {
        const key = p.loginame == undefined ? p.key : p.loginame;
        const label = p.name == undefined ? p.title : p.name;
        if (label) {
          options.push({ label, key: key || label });
        }
      }
    }
  }

  return options;
});

// ==================== 表单管理方法 ====================

/**
 * 设置共享表单步骤列表
 * 列出所有步骤作为可共享的步骤选项（包含当前步骤本身但用户共享时会被选中校验拦截）
 * 【对齐tr: setShareFormStepList，但放宽筛选条件：列出所有步骤，包括当前步骤】
 *
 * 说明：
 * - 原legacy逻辑仅包含已有表单的步骤，但用户反馈"下拉选择器选择不到步骤选项数据"
 * - 这里改为：列出所有步骤（包含当前步骤），让下拉始终有数据
 * - 当所选步骤确实有表单时, selectShareFormStep 会执行复制逻辑；
 *   若没有表单, selectShareFormStep 会给出友好提示而非静默失败
 * - 为了避免用户误把自己共享给自己，这里对当前步骤在选项上加上 disabled 标记
 */
function setShareFormStepList() {
  // ============================================================================
  // 【Bug G 修复 2026-07-15】下拉选项与画布步骤保持同步 + 自身幂等。
  //
  // 修复前：
  //   setShareFormStepList 只在 init 流程里调过两次（5502、5933），后续画布
  //   新增/删除/重命名步骤时该函数不会被再次触发，导致 FormManagementPanel
  //   的 NSelect 下拉里看不到新步骤、删除的步骤仍残留。
  //
  // 修复策略（组合）：
  //   1. 自身加幂等：对比上一次写入的 shareFormStepList 引用/内容，相同就直接 return，
  //      避免 watch 触发链里无谓的赋值引发下游 deep watch 重算；
  //   2. 加一个 watch 同时监听 steps 与 activeStepKey —— 两边任一变化都重算
  //      下拉。新增/删除步骤改 steps；切换当前步骤改 activeStepKey。
  //   3. disabled 标记依赖 currentKey，所以两次变化都要重算（切到 B 时 B 才被禁用）。
  // ============================================================================
  const newList: any[] = [];
  const currentKey = activeStepKey.value;
  for (const stepItem of steps.value) {
    const exists = newList.some(s => s.key === stepItem.key);
    if (!exists) {
      // 复制并补充 value / disabled 字段，符合 NSelect 的 options 协议
      newList.push({
        ...stepItem,
        value: stepItem.key, // NSelect 需要 value 字段
        disabled: stepItem.key === currentKey // 当前步骤不可共享给自己
      });
    }
  }
  // 幂等：内容未变（key+disabled 序列一致）就不写入，避免触发下游 NSelect 重渲染
  const sig = newList.map(s => `${s.key}@${s.label}@${s.disabled ? 1 : 0}`).join('|');
  if (sig === _lastShareFormStepSig && shareFormStepList.value.length === newList.length) {
    return;
  }
  _lastShareFormStepSig = sig;
  shareFormStepList.value = newList;
}

// 缓存上一次的 shareFormStepList 指纹，供 setShareFormStepList 内部幂等判断
let _lastShareFormStepSig: string = '';

/**
 * watch steps / activeStepKey 任一变化 → 触发 setShareFormStepList 重建下拉。
 *
 * 用 JSON 风格的浅签名不行，因为 steps 是 ref<StepInfo[]>，watch deep 模式会感知
 * label 改动（用户重命名步骤时也会重建下拉，避免显示旧名）。
 */
watch(
  () => [steps.value, activeStepKey.value] as const,
  () => {
    setShareFormStepList();
  },
  { deep: true }
);

// ==================== 方法 ====================

/**
 * 获取当前应该写入配置的步骤列表
 * - 批量模式：写入所有选中步骤
 * - 普通模式：写入当前步骤
 */
function getTargetStepKeys(): string[] {
  if (showBatchSet.value && selectStep.value.length > 0) {
    return selectStep.value;
  }
  return prevStepKey.value ? [prevStepKey.value] : [];
}

/**
 * 批量保存基本属性配置到多个步骤
 */
function saveBasicOptions() {
  const targetKeys = getTargetStepKeys();
  logSync('saveBasicOptions ENTER', {
    targetKeys,
    showBatchSet: showBatchSet.value,
    selectStepCount: selectStep.value.length,
    willWriteTo: targetKeys
  });
  if (targetKeys.length === 0) return;

  // 【关键修复】保存前必须把当前顶层 visibilityConfig.value 同步到所有目标 stepKey 的
  // visibilityConfigs 缓存中。原因：
  // - 用户在 BasicOptionsPanel 操作 → handleStepShowUpdate 等 handler 已经写了
  //   visibilityConfigs.value[activeStepKey].stepShow/showStepList/... 是对的
  // - 但顶层 visibilityConfig.value（同步给顶层 stepSet.visibilityConfig 字段用）**没有 watcher 同步**，
  //   它的 stepShow 永远是初始 'allStep'
  // - 如果这里用 visibilityConfig.value 反向覆盖 visibilityConfigs.value[stepKey]，
  //   就会把用户的修改清掉
  // 修复：完全保留 visibilityConfigs.value[stepKey] 不动（handler 已维护），不再用顶层 visibilityConfig 反向覆盖
  const topVisibilitySnapshot = {
    stepShow: stepShow.value,
    showStepList: [...(showStepList.value || [])],
    stepAttShow: stepAttShow.value,
    showAttStepList: [...(showAttStepList.value || [])],
    opinionShow: opinionShow.value,
    showOpinionStepList: [...(showOpinionStepList.value || [])]
  };
  // 仅当 visibilityConfigs.value[stepKey] 不存在时才用顶层快照初始化
  for (const stepKey of targetKeys) {
    if (!visibilityConfigs.value[stepKey]) {
      visibilityConfigs.value[stepKey] = JSON.parse(JSON.stringify(topVisibilitySnapshot));
    }
  }

  for (const stepKey of targetKeys) {
    // 20261105-chenweihua：basicOptions 只有 19 个开关，不含 pcStepShowPosition /
    // pcStepShowStyle / opinionStyle 这三个由独立 ref 维护的字段。此处原本整体替换
    // basicOptionsMap[stepKey]，用户在「PC步骤条设置」里选的样式会被这一步冲掉，
    // 随后 reloadCurFlowNodeData 按 basicOpt 读回默认值 → 保存时永远发不出真实样式，
    // 表现为「步骤条样式设置后不生效、库里 pc_step_style 恒为 '1'」。
    // 改为：整体替换 19 个开关，但保留这三个独立字段的既有值。
    const prevBasic = basicOptionsMap.value[stepKey] || {};
    basicOptionsMap.value[stepKey] = {
      ...JSON.parse(JSON.stringify(basicOptions.value)),
      pcStepShowPosition: prevBasic.pcStepShowPosition ?? pcStepShowPosition.value,
      pcStepShowStyle: prevBasic.pcStepShowStyle ?? pcStepShowStyle.value,
      opinionStyle: prevBasic.opinionStyle ?? opinionStyle.value
    };
    opinionConfigs.value[stepKey] = JSON.parse(JSON.stringify(opinionConfig.value));
    // 【关键修复】visibilityConfigs 不再被顶层 visibilityConfig 反向覆盖 —— handler 已经维护好了
    timeLimitConfigs.value[stepKey] = {
      limitTime: limitTime.value,
      limitTimeCalMode: limitTimeCalMode.value,
      reminderTime: reminderTime.value,
      reminderNumber: reminderNumber.value,
      reminderInterval: reminderInterval.value,
      nextStepUser: nextStepUser.value,
      allStepUser: allStepUser.value,
      flowSponsor: flowSponsor.value,
      assignStepUser: assignStepUser.value,
      assignUser: assignUser.value,
      assignStepUserModel: assignStepUserModel.value,
      assignUserModel: assignUserModel.value,
      weekDayExclude: weekDayExclude.value,
      // 2026-10-16 审计 N3：自动@人员 / 超时反馈抄送人此前漏在这个整体替换的字面量里，
      // 导致 handleAutoUserListUpdate / handleTimeOutFeedbackUserListUpdate 写进
      // timeLimitConfigs 的用户选择被整体覆盖掉，handleSave 再读到 undefined → 下发 "[]"
      // → COALESCE 把库里的值清空。这两个顶层 ref 由各 handler 与全部加载路径统一维护。
      autoUserList: autoUserList.value,
      timeOutFeedbackUserList: timeOutFeedbackUserList.value
    };
    publicAttAuthorities.value[stepKey] = JSON.parse(JSON.stringify(publicAtt.value));
    efficiencyConfigs.value[stepKey] = JSON.parse(JSON.stringify(stepOpinionEfficiency.value));
    stepIconConfigs.value[stepKey] = JSON.parse(JSON.stringify(stepIconList.value));

    if (allFlowNodeData.value[stepKey]) {
      // 【对齐tr: 保存 fileSaveObj 到 allFlowNodeData】
      allFlowNodeData.value[stepKey].fileSaveObj = JSON.parse(JSON.stringify(storageConfigs.value[stepKey] || {}));

      allFlowNodeData.value[stepKey].basic = {
        isOpinionEfficiency: curFlowNodeData.value.basic.isOpinionEfficiency,
        options: JSON.parse(JSON.stringify(basicOptions.value)),
        menuTypeId: menuTypeId.value,
        customOpinionName: opinionConfig.value.customOpinionName,
        opinionTip: opinionConfig.value.opinionTip,
        evaluateName: opinionConfig.value.evaluateName,
        feedbackCopywriting: opinionConfig.value.feedbackCopywriting,
        noticeTime: opinionConfig.value.noticeTime,
        autoUser: autoUser.value,
        timeOutFeedbackUser: timeOutFeedbackUser.value,
        noticeExpression: JSON.parse(JSON.stringify(noticeExpression.value)),
        timeOutNoticeExpression: JSON.parse(JSON.stringify(timeOutNoticeExpression.value)),
        pcStepShowPosition: pcStepShowPosition.value,
        pcStepShowStyle: pcStepShowStyle.value,
        opinionStyle: opinionStyle.value,
        stepShow: { display: stepShow.value, stepList: showStepList.value },
        stepAttShow: { display: stepAttShow.value, stepList: showAttStepList.value },
        opinionShow: { display: opinionShow.value, stepList: showOpinionStepList.value },
        limitTime: { hour: limitTime.value, calMode: limitTimeCalMode.value },
        aboutToTime: { min: 0 },
        reminder: {
          min: reminderTime.value,
          number: reminderNumber.value,
          interval: reminderInterval.value
        },
        reminderUser: {
          nextStepUser: nextStepUser.value,
          allStepUser: allStepUser.value,
          flowSponsor: flowSponsor.value,
          assignStepUser: assignStepUser.value,
          assignUser: assignUser.value,
          assignStepUserList: assignStepUserModel.value,
          assignUserList: assignUserModel.value ? [assignUserModel.value] : []
        },
        weekDayExclude: weekDayExclude.value,
        funChoose: { copyTo: false, comment: false, entrust: false },
        publicAtt: JSON.parse(JSON.stringify(publicAtt.value)),
        funConfig: allFlowNodeData.value[stepKey]?.basic?.funConfig || safeCurFlowNodeData.value.basic?.funConfig || {},
        stepOpinionEfficiency: JSON.parse(JSON.stringify(stepOpinionEfficiency.value)),
        stepIconList: JSON.parse(JSON.stringify(stepIconList.value))
      };
    }
  }
  logSync('saveBasicOptions EXIT', {
    wroteCacheForKeys: targetKeys,
    afterWrite_cache_for_active: dumpCache()
  });
}

/**
 * 【重构】统一将配置变化同步到 curFlowNodeData.value.basic，
 * 保证 curFlowNodeData 是当前步骤基本配置的"单一真实数据源"。
 * 所有 BasicOptionsPanel 子组件的 emit 都通过这里路由。
 * 每个 handler 遵循同一模式：
 *   1. 更新顶层响应式变量（UI 绑定用）
 *   2. 同步到 curFlowNodeData.value.basic（保存时直接读取，永不过时）
 *   3. 同步到 allFlowNodeData[stepKey].basic（批量保存时作为备份）
 */
function handleBasicOptionsUpdate(val: any) {
  logSync('handleBasicOptionsUpdate (UI CHECKBOX CHANGED)', {
    incoming_val_showQuick: val?.showQuick,
    incoming_val_showAgree: val?.showAgree,
    incoming_val_keys: val ? Object.keys(val) : []
  });
  basicOptions.value = val;
  const k = activeStepKey.value;
  if (k) {
    // 【关键修复】emit 写回 basicOptionsMap[k] 和 allFlowNodeData[k].basic.options，
    // 否则下次 loadBasicOptions(k) 会读到旧缓存，丢失 A 步骤的改动。
    if (!basicOptionsMap.value[k]) basicOptionsMap.value[k] = { ...val };
    else Object.assign(basicOptionsMap.value[k], val);
    if (!allFlowNodeData.value[k]) allFlowNodeData.value[k] = { id: k, basic: {} };
    if (!allFlowNodeData.value[k].basic) allFlowNodeData.value[k].basic = {};
    allFlowNodeData.value[k].basic.options = JSON.parse(JSON.stringify(val));
    if (curFlowNodeData.value) curFlowNodeData.value.basic.options = JSON.parse(JSON.stringify(val));
    logSync('handleBasicOptionsUpdate EXIT (wrote to cache)', {
      wroteToKey: k,
      cacheAfterWrite: dumpCache()
    });
  }
}

/**
 * 处理开始事件配置更新
 * 【新增：用于开始事件的特殊Tab】
 */
function handleStartEventConfigUpdate(val: StartEventConfig) {
  startEventConfig.value = val;
  const k = activeStepKey.value;
  if (k) {
    // 同步到缓存
    startEventConfigs.value[k] = JSON.parse(JSON.stringify(val));
    // 同步到 allFlowNodeData
    if (!allFlowNodeData.value[k]) allFlowNodeData.value[k] = { id: k };
    allFlowNodeData.value[k].startEventConfig = JSON.parse(JSON.stringify(val));
  }
}

function handleOpinionConfigUpdate(val: any) {
  opinionConfig.value = val;
  const k = activeStepKey.value;
  if (k) {
    // 同样回填缓存，保持各步骤独立
    if (!opinionConfigs.value[k]) opinionConfigs.value[k] = { ...val };
    else Object.assign(opinionConfigs.value[k], val);
    if (!allFlowNodeData.value[k]) allFlowNodeData.value[k] = { id: k, basic: {} };
    if (!allFlowNodeData.value[k].basic) allFlowNodeData.value[k].basic = {};
    const b: any = val;
    allFlowNodeData.value[k].basic.customOpinionName = b.customOpinionName;
    allFlowNodeData.value[k].basic.opinionTip = b.opinionTip;
    allFlowNodeData.value[k].basic.evaluateName = b.evaluateName;
    allFlowNodeData.value[k].basic.feedbackCopywriting = b.feedbackCopywriting;
    allFlowNodeData.value[k].basic.noticeTime = b.noticeTime;
    if (curFlowNodeData.value) {
      curFlowNodeData.value.basic.customOpinionName = b.customOpinionName;
      curFlowNodeData.value.basic.opinionTip = b.opinionTip;
      curFlowNodeData.value.basic.evaluateName = b.evaluateName;
      curFlowNodeData.value.basic.feedbackCopywriting = b.feedbackCopywriting;
      curFlowNodeData.value.basic.noticeTime = b.noticeTime;
    }
    // 同步 noticeExpression/timeOutNoticeExpression 到顶层 ref
    // OpinionConfigPanel 通过 opinionConfig.noticeExpression（字符串）编辑，
    // 但 handleSave 从顶层 noticeExpression.value（空对象）读取。
    // 此处同步后，handleSave 正确读取用户输入的表达式内容。
    if (b.noticeExpression !== undefined) {
      noticeExpression.value = {
        autoBeginNumber: 1,
        autoNumberLength: 0,
        workNameExpression: String(b.noticeExpression || '')
      };
      if (curFlowNodeData.value) {
        curFlowNodeData.value.basic.noticeExpression = noticeExpression.value;
      }
    }
    if (b.timeOutNoticeExpression !== undefined) {
      timeOutNoticeExpression.value = {
        autoBeginNumber: 1,
        autoNumberLength: 0,
        workNameExpression: String(b.timeOutNoticeExpression || '')
      };
      if (curFlowNodeData.value) {
        curFlowNodeData.value.basic.timeOutNoticeExpression = timeOutNoticeExpression.value;
      }
    }
  }
}

function handleMenuTypeIdUpdate(val: string) {
  // 同步到 basicOptionsMap[k].menuTypeId（line 4087 sb.menuTypeId 是 fallback 字段，
  // 但当用户在多个步骤间切换时，确保当前步骤的 menuTypeId 在缓存中能被 handleSave 读取到）
  menuTypeId.value = val;
  const k = activeStepKey.value;
  if (k) {
    if (!basicOptionsMap.value[k]) basicOptionsMap.value[k] = {};
    basicOptionsMap.value[k].menuTypeId = val;
    if (!allFlowNodeData.value[k]) allFlowNodeData.value[k] = { id: k, basic: {} };
    if (!allFlowNodeData.value[k].basic) allFlowNodeData.value[k].basic = {};
    allFlowNodeData.value[k].basic.menuTypeId = val;
    if (curFlowNodeData.value) curFlowNodeData.value.basic.menuTypeId = val;
  }
}

function handlePcStepShowPositionUpdate(val: string) {
  // 同步到 basicOptionsMap 全局缓存
  pcStepShowPosition.value = val;
  const k = activeStepKey.value;
  if (k) {
    if (!basicOptionsMap.value[k]) basicOptionsMap.value[k] = {};
    basicOptionsMap.value[k].pcStepShowPosition = val;
    if (!allFlowNodeData.value[k]) allFlowNodeData.value[k] = { id: k, basic: {} };
    if (!allFlowNodeData.value[k].basic) allFlowNodeData.value[k].basic = {};
    allFlowNodeData.value[k].basic.pcStepShowPosition = val;
    if (curFlowNodeData.value) curFlowNodeData.value.basic.pcStepShowPosition = val;
  }
}

function handlePcStepShowStyleUpdate(val: string) {
  // 同步到 basicOptionsMap 全局缓存
  pcStepShowStyle.value = val;
  const k = activeStepKey.value;
  if (k) {
    if (!basicOptionsMap.value[k]) basicOptionsMap.value[k] = {};
    basicOptionsMap.value[k].pcStepShowStyle = val;
    if (!allFlowNodeData.value[k]) allFlowNodeData.value[k] = { id: k, basic: {} };
    if (!allFlowNodeData.value[k].basic) allFlowNodeData.value[k].basic = {};
    allFlowNodeData.value[k].basic.pcStepShowStyle = val;
    if (curFlowNodeData.value) curFlowNodeData.value.basic.pcStepShowStyle = val;
  }
}

function handleOpinionStyleUpdate(val: string) {
  // 同步到 basicOptionsMap 全局缓存
  opinionStyle.value = val;
  const k = activeStepKey.value;
  if (k) {
    if (!basicOptionsMap.value[k]) basicOptionsMap.value[k] = {};
    basicOptionsMap.value[k].opinionStyle = val;
    if (!allFlowNodeData.value[k]) allFlowNodeData.value[k] = { id: k, basic: {} };
    if (!allFlowNodeData.value[k].basic) allFlowNodeData.value[k].basic = {};
    allFlowNodeData.value[k].basic.opinionStyle = val;
    if (curFlowNodeData.value) curFlowNodeData.value.basic.opinionStyle = val;
  }
}

function handleStepShowUpdate(val: string) {
  // 同步到 visibilityConfigs 全局缓存（handleSave 从这里读）
  stepShow.value = val;
  // 【关键修复】同步顶层 visibilityConfig.value，否则 4418 行 fallback 时是脏数据
  visibilityConfig.value.stepShow = val;
  const k = activeStepKey.value;
  if (k) {
    // 【关键修复】更新全局缓存，否则 handleSave 时读不到用户最新的修改
    if (!visibilityConfigs.value[k])
      visibilityConfigs.value[k] = {
        stepShow: 'allStep',
        stepAttShow: 'allStep',
        opinionShow: 'allStep',
        showStepList: [],
        showAttStepList: [],
        showOpinionStepList: []
      };
    visibilityConfigs.value[k].stepShow = val;
    if (!allFlowNodeData.value[k]) allFlowNodeData.value[k] = { id: k, basic: {} };
    if (!allFlowNodeData.value[k].basic) allFlowNodeData.value[k].basic = {};
    allFlowNodeData.value[k].basic.stepShow = { display: val, stepList: showStepList.value };
    if (curFlowNodeData.value) curFlowNodeData.value.basic.stepShow = { display: val, stepList: showStepList.value };
  }
}

function handleStepAttShowUpdate(val: string) {
  // 同步到 visibilityConfigs 全局缓存
  stepAttShow.value = val;
  // 【关键修复】同步顶层 visibilityConfig.value
  visibilityConfig.value.stepAttShow = val;
  const k = activeStepKey.value;
  if (k) {
    if (!visibilityConfigs.value[k])
      visibilityConfigs.value[k] = {
        stepShow: 'allStep',
        stepAttShow: 'allStep',
        opinionShow: 'allStep',
        showStepList: [],
        showAttStepList: [],
        showOpinionStepList: []
      };
    visibilityConfigs.value[k].stepAttShow = val;
    if (!allFlowNodeData.value[k]) allFlowNodeData.value[k] = { id: k, basic: {} };
    if (!allFlowNodeData.value[k].basic) allFlowNodeData.value[k].basic = {};
    allFlowNodeData.value[k].basic.stepAttShow = { display: val, stepList: showAttStepList.value };
    if (curFlowNodeData.value)
      curFlowNodeData.value.basic.stepAttShow = { display: val, stepList: showAttStepList.value };
  }
}

function handleOpinionShowUpdate(val: string) {
  // 同步到 visibilityConfigs 全局缓存
  opinionShow.value = val;
  // 【关键修复】同步顶层 visibilityConfig.value
  visibilityConfig.value.opinionShow = val;
  const k = activeStepKey.value;
  if (k) {
    if (!visibilityConfigs.value[k])
      visibilityConfigs.value[k] = {
        stepShow: 'allStep',
        stepAttShow: 'allStep',
        opinionShow: 'allStep',
        showStepList: [],
        showAttStepList: [],
        showOpinionStepList: []
      };
    visibilityConfigs.value[k].opinionShow = val;
    if (!allFlowNodeData.value[k]) allFlowNodeData.value[k] = { id: k, basic: {} };
    if (!allFlowNodeData.value[k].basic) allFlowNodeData.value[k].basic = {};
    allFlowNodeData.value[k].basic.opinionShow = { display: val, stepList: showOpinionStepList.value };
    if (curFlowNodeData.value)
      curFlowNodeData.value.basic.opinionShow = { display: val, stepList: showOpinionStepList.value };
  }
}

/**
 * 【关键】规范化 NSelect 更新事件的值数组。
 * NSelect 在多种场景下传非数组（null、undefined、单个对象），
 * 必须统一处理成数组后再 map，否则 .map is not a function。
 */
function normalizeToArray<T = any>(values: any): T[] {
  if (values == null) return [];
  if (Array.isArray(values)) return values;
  return [values];
}

function handleShowStepListUpdate(val: any[]) {
  // 【关键修复】子组件在 label-in-value 模式下传过来的是 [{label, value}, ...] 对象数组，
  // 但我们保存的是 stepId 字符串数组（数据库列 show_step_list 是 text [] 类型）。
  // 必须在顶层 ref 落地前做一次规范化：v.value 优先，没有就退回到字符串本身。
  // 【关键】val 可能是 null/undefined/单值，必须先包成数组
  const arr = normalizeToArray(val);
  const normalized = arr
    .map((v: any) => (v && typeof v === 'object' ? (v.value ?? v.key ?? v) : v))
    .filter((x: any) => x !== undefined && x !== null);
  showStepList.value = normalized;
  // 【关键修复】同步顶层 visibilityConfig.value
  visibilityConfig.value.showStepList = [...normalized];
  // 同步到 visibilityConfigs 全局缓存，否则 handleSave 读不到修改
  const k = activeStepKey.value;
  if (k) {
    if (!visibilityConfigs.value[k])
      visibilityConfigs.value[k] = {
        stepShow: 'allStep',
        stepAttShow: 'allStep',
        opinionShow: 'allStep',
        showStepList: [],
        showAttStepList: [],
        showOpinionStepList: []
      };
    visibilityConfigs.value[k].showStepList = normalized;
    if (!allFlowNodeData.value[k]) allFlowNodeData.value[k] = { id: k, basic: {} };
    if (!allFlowNodeData.value[k].basic) allFlowNodeData.value[k].basic = {};
    allFlowNodeData.value[k].basic.stepShow = { display: stepShow.value, stepList: normalized };
    if (curFlowNodeData.value) curFlowNodeData.value.basic.stepShow = { display: stepShow.value, stepList: normalized };
  }
}

function handleShowAttStepListUpdate(val: any[]) {
  const arr = normalizeToArray(val);
  const normalized = arr
    .map((v: any) => (v && typeof v === 'object' ? (v.value ?? v.key ?? v) : v))
    .filter((x: any) => x !== undefined && x !== null);
  showAttStepList.value = normalized;
  // 同步到 visibilityConfigs 全局缓存
  // 【关键修复】同步顶层 visibilityConfig.value
  visibilityConfig.value.showAttStepList = [...normalized];
  const k = activeStepKey.value;
  if (k) {
    if (!visibilityConfigs.value[k])
      visibilityConfigs.value[k] = {
        stepShow: 'allStep',
        stepAttShow: 'allStep',
        opinionShow: 'allStep',
        showStepList: [],
        showAttStepList: [],
        showOpinionStepList: []
      };
    visibilityConfigs.value[k].showAttStepList = normalized;
    if (!allFlowNodeData.value[k]) allFlowNodeData.value[k] = { id: k, basic: {} };
    if (!allFlowNodeData.value[k].basic) allFlowNodeData.value[k].basic = {};
    allFlowNodeData.value[k].basic.stepAttShow = { display: stepAttShow.value, stepList: normalized };
    if (curFlowNodeData.value)
      curFlowNodeData.value.basic.stepAttShow = { display: stepAttShow.value, stepList: normalized };
  }
}

function handleShowOpinionStepListUpdate(val: any[]) {
  const arr = normalizeToArray(val);
  const normalized = arr
    .map((v: any) => (v && typeof v === 'object' ? (v.value ?? v.key ?? v) : v))
    .filter((x: any) => x !== undefined && x !== null);
  showOpinionStepList.value = normalized;
  // 同步到 visibilityConfigs 全局缓存
  // 【关键修复】同步顶层 visibilityConfig.value
  visibilityConfig.value.showOpinionStepList = [...normalized];
  const k = activeStepKey.value;
  if (k) {
    if (!visibilityConfigs.value[k])
      visibilityConfigs.value[k] = {
        stepShow: 'allStep',
        stepAttShow: 'allStep',
        opinionShow: 'allStep',
        showStepList: [],
        showAttStepList: [],
        showOpinionStepList: []
      };
    visibilityConfigs.value[k].showOpinionStepList = normalized;
    if (!allFlowNodeData.value[k]) allFlowNodeData.value[k] = { id: k, basic: {} };
    if (!allFlowNodeData.value[k].basic) allFlowNodeData.value[k].basic = {};
    allFlowNodeData.value[k].basic.opinionShow = { display: opinionShow.value, stepList: normalized };
    if (curFlowNodeData.value)
      curFlowNodeData.value.basic.opinionShow = { display: opinionShow.value, stepList: normalized };
  }
}

function handlePublicAttUpdate(val: any) {
  // 同步到 publicAttAuthorities 全局缓存
  publicAtt.value = val;
  const k = activeStepKey.value;
  if (k) {
    publicAttAuthorities.value[k] = JSON.parse(JSON.stringify(val));
    if (!allFlowNodeData.value[k]) allFlowNodeData.value[k] = { id: k, basic: {} };
    if (!allFlowNodeData.value[k].basic) allFlowNodeData.value[k].basic = {};
    allFlowNodeData.value[k].basic.publicAtt = JSON.parse(JSON.stringify(val));
    if (curFlowNodeData.value) curFlowNodeData.value.basic.publicAtt = JSON.parse(JSON.stringify(val));
  }
}

function handleStepOpinionEfficiencyUpdate(val: any) {
  // 同步到 efficiencyConfigs 全局缓存
  stepOpinionEfficiency.value = val;
  const k = activeStepKey.value;
  if (k) {
    efficiencyConfigs.value[k] = JSON.parse(JSON.stringify(val));
    if (!allFlowNodeData.value[k]) allFlowNodeData.value[k] = { id: k, basic: {} };
    if (!allFlowNodeData.value[k].basic) allFlowNodeData.value[k].basic = {};
    allFlowNodeData.value[k].basic.stepOpinionEfficiency = JSON.parse(JSON.stringify(val));
    if (curFlowNodeData.value) curFlowNodeData.value.basic.stepOpinionEfficiency = JSON.parse(JSON.stringify(val));
  }
}

function handleStepIconListUpdate(val: any) {
  // 同步到顶层 ref + stepIconConfigs 全局缓存（handleSave 从这里读）
  // 之前只写 curFlowNodeData.basic.stepIconList，handleSave 取的是 stepIconConfigs[stepKey]，
  // 导致修改后保存又丢失、刷新不显示。
  stepIconList.value = val;
  const k = activeStepKey.value;
  if (k) {
    // 关键修复：同步到 stepIconConfigs 全局缓存，否则 handleSave 时读不到修改
    stepIconConfigs.value[k] = JSON.parse(JSON.stringify(val));
    if (!allFlowNodeData.value[k]) allFlowNodeData.value[k] = { id: k, basic: {} };
    if (!allFlowNodeData.value[k].basic) allFlowNodeData.value[k].basic = {};
    allFlowNodeData.value[k].basic.stepIconList = JSON.parse(JSON.stringify(val));
    allFlowNodeData.value[k].basic.stepIconConfig = JSON.parse(JSON.stringify(val));
    if (curFlowNodeData.value) {
      curFlowNodeData.value.basic.stepIconList = JSON.parse(JSON.stringify(val));
      curFlowNodeData.value.basic.stepIconConfig = JSON.parse(JSON.stringify(val));
    }
  }
}

function handleLimitTimeUpdate(val: number) {
  // 关键修复：同步到 timeLimitConfigs 全局缓存，否则 handleSave 时读不到修改
  limitTime.value = val;
  const k = activeStepKey.value;
  if (k) {
    if (!timeLimitConfigs.value[k])
      timeLimitConfigs.value[k] = {
        limitTime: 0,
        limitTimeCalMode: 'submitTime',
        reminderTime: 0,
        reminderNumber: 0,
        reminderInterval: 0,
        nextStepUser: false,
        allStepUser: false,
        flowSponsor: false,
        assignStepUser: false,
        assignUser: false,
        assignStepUserModel: [],
        assignUserList: [],
        weekDayExclude: [],
        autoUserList: [],
        timeOutFeedbackUserList: []
      };
    timeLimitConfigs.value[k].limitTime = val;
    if (!allFlowNodeData.value[k]) allFlowNodeData.value[k] = { id: k, basic: {} };
    if (!allFlowNodeData.value[k].basic) allFlowNodeData.value[k].basic = {};
    allFlowNodeData.value[k].basic.limitTime = { hour: val, calMode: limitTimeCalMode.value };
    if (curFlowNodeData.value) curFlowNodeData.value.basic.limitTime = { hour: val, calMode: limitTimeCalMode.value };
  }
}

function handleLimitTimeCalModeUpdate(val: string) {
  // 关键修复：同步到 timeLimitConfigs 全局缓存，否则 handleSave 时读不到修改
  limitTimeCalMode.value = val;
  const k = activeStepKey.value;
  if (k) {
    if (!timeLimitConfigs.value[k])
      timeLimitConfigs.value[k] = {
        limitTime: 0,
        limitTimeCalMode: 'submitTime',
        reminderTime: 0,
        reminderNumber: 0,
        reminderInterval: 0,
        nextStepUser: false,
        allStepUser: false,
        flowSponsor: false,
        assignStepUser: false,
        assignUser: false,
        assignStepUserModel: [],
        assignUserList: [],
        weekDayExclude: [],
        autoUserList: [],
        timeOutFeedbackUserList: []
      };
    timeLimitConfigs.value[k].limitTimeCalMode = val;
    if (!allFlowNodeData.value[k]) allFlowNodeData.value[k] = { id: k, basic: {} };
    if (!allFlowNodeData.value[k].basic) allFlowNodeData.value[k].basic = {};
    allFlowNodeData.value[k].basic.limitTime = { hour: limitTime.value, calMode: val };
    if (curFlowNodeData.value) curFlowNodeData.value.basic.limitTime = { hour: limitTime.value, calMode: val };
  }
}

function handleReminderTimeUpdate(val: number) {
  // 同步到 timeLimitConfigs 全局缓存
  reminderTime.value = val;
  const k = activeStepKey.value;
  if (k) {
    if (!timeLimitConfigs.value[k])
      timeLimitConfigs.value[k] = {
        limitTime: 0,
        limitTimeCalMode: 'submitTime',
        reminderTime: 0,
        reminderNumber: 0,
        reminderInterval: 0,
        nextStepUser: false,
        allStepUser: false,
        flowSponsor: false,
        assignStepUser: false,
        assignUser: false,
        assignStepUserModel: [],
        assignUserList: [],
        weekDayExclude: [],
        autoUserList: [],
        timeOutFeedbackUserList: []
      };
    timeLimitConfigs.value[k].reminderTime = val;
    if (!allFlowNodeData.value[k]) allFlowNodeData.value[k] = { id: k, basic: {} };
    if (!allFlowNodeData.value[k].basic) allFlowNodeData.value[k].basic = {};
    allFlowNodeData.value[k].basic.reminder = {
      min: val,
      number: reminderNumber.value,
      interval: reminderInterval.value
    };
    if (curFlowNodeData.value)
      curFlowNodeData.value.basic.reminder = {
        min: val,
        number: reminderNumber.value,
        interval: reminderInterval.value
      };
  }
}

function handleReminderNumberUpdate(val: number) {
  // 同步到 timeLimitConfigs 全局缓存
  reminderNumber.value = val;
  const k = activeStepKey.value;
  if (k) {
    if (!timeLimitConfigs.value[k])
      timeLimitConfigs.value[k] = {
        limitTime: 0,
        limitTimeCalMode: 'submitTime',
        reminderTime: 0,
        reminderNumber: 0,
        reminderInterval: 0,
        nextStepUser: false,
        allStepUser: false,
        flowSponsor: false,
        assignStepUser: false,
        assignUser: false,
        assignStepUserModel: [],
        assignUserList: [],
        weekDayExclude: [],
        autoUserList: [],
        timeOutFeedbackUserList: []
      };
    timeLimitConfigs.value[k].reminderNumber = val;
    if (!allFlowNodeData.value[k]) allFlowNodeData.value[k] = { id: k, basic: {} };
    if (!allFlowNodeData.value[k].basic) allFlowNodeData.value[k].basic = {};
    allFlowNodeData.value[k].basic.reminder = {
      min: reminderTime.value,
      number: val,
      interval: reminderInterval.value
    };
    if (curFlowNodeData.value)
      curFlowNodeData.value.basic.reminder = {
        min: reminderTime.value,
        number: val,
        interval: reminderInterval.value
      };
  }
}

function handleReminderIntervalUpdate(val: number) {
  // 同步到 timeLimitConfigs 全局缓存
  reminderInterval.value = val;
  const k = activeStepKey.value;
  if (k) {
    if (!timeLimitConfigs.value[k])
      timeLimitConfigs.value[k] = {
        limitTime: 0,
        limitTimeCalMode: 'submitTime',
        reminderTime: 0,
        reminderNumber: 0,
        reminderInterval: 0,
        nextStepUser: false,
        allStepUser: false,
        flowSponsor: false,
        assignStepUser: false,
        assignUser: false,
        assignStepUserModel: [],
        assignUserList: [],
        weekDayExclude: [],
        autoUserList: [],
        timeOutFeedbackUserList: []
      };
    timeLimitConfigs.value[k].reminderInterval = val;
    if (!allFlowNodeData.value[k]) allFlowNodeData.value[k] = { id: k, basic: {} };
    if (!allFlowNodeData.value[k].basic) allFlowNodeData.value[k].basic = {};
    allFlowNodeData.value[k].basic.reminder = {
      min: reminderTime.value,
      number: reminderNumber.value,
      interval: val
    };
    if (curFlowNodeData.value)
      curFlowNodeData.value.basic.reminder = {
        min: reminderTime.value,
        number: reminderNumber.value,
        interval: val
      };
  }
}

function handleNextStepUserUpdate(val: boolean) {
  // 同步到 timeLimitConfigs 全局缓存
  nextStepUser.value = val;
  const k = activeStepKey.value;
  if (k) {
    if (!timeLimitConfigs.value[k])
      timeLimitConfigs.value[k] = {
        limitTime: 0,
        limitTimeCalMode: 'submitTime',
        reminderTime: 0,
        reminderNumber: 0,
        reminderInterval: 0,
        nextStepUser: false,
        allStepUser: false,
        flowSponsor: false,
        assignStepUser: false,
        assignUser: false,
        assignStepUserModel: [],
        assignUserList: [],
        weekDayExclude: [],
        autoUserList: [],
        timeOutFeedbackUserList: []
      };
    timeLimitConfigs.value[k].nextStepUser = val;
    if (!allFlowNodeData.value[k]) allFlowNodeData.value[k] = { id: k, basic: {} };
    if (!allFlowNodeData.value[k].basic) allFlowNodeData.value[k].basic = {};
    if (!allFlowNodeData.value[k].basic.reminderUser) allFlowNodeData.value[k].basic.reminderUser = {};
    allFlowNodeData.value[k].basic.reminderUser.nextStepUser = val;
    if (curFlowNodeData.value) {
      if (!curFlowNodeData.value.basic.reminderUser) curFlowNodeData.value.basic.reminderUser = {};
      curFlowNodeData.value.basic.reminderUser.nextStepUser = val;
    }
  }
}

function handleAllStepUserUpdate(val: boolean) {
  // 同步到 timeLimitConfigs 全局缓存
  allStepUser.value = val;
  const k = activeStepKey.value;
  if (k) {
    if (!timeLimitConfigs.value[k])
      timeLimitConfigs.value[k] = {
        limitTime: 0,
        limitTimeCalMode: 'submitTime',
        reminderTime: 0,
        reminderNumber: 0,
        reminderInterval: 0,
        nextStepUser: false,
        allStepUser: false,
        flowSponsor: false,
        assignStepUser: false,
        assignUser: false,
        assignStepUserModel: [],
        assignUserList: [],
        weekDayExclude: [],
        autoUserList: [],
        timeOutFeedbackUserList: []
      };
    timeLimitConfigs.value[k].allStepUser = val;
    if (!allFlowNodeData.value[k]) allFlowNodeData.value[k] = { id: k, basic: {} };
    if (!allFlowNodeData.value[k].basic) allFlowNodeData.value[k].basic = {};
    if (!allFlowNodeData.value[k].basic.reminderUser) allFlowNodeData.value[k].basic.reminderUser = {};
    allFlowNodeData.value[k].basic.reminderUser.allStepUser = val;
    if (curFlowNodeData.value) {
      if (!curFlowNodeData.value.basic.reminderUser) curFlowNodeData.value.basic.reminderUser = {};
      curFlowNodeData.value.basic.reminderUser.allStepUser = val;
    }
  }
}

function handleFlowSponsorUpdate(val: boolean) {
  // 同步到 timeLimitConfigs 全局缓存
  flowSponsor.value = val;
  const k = activeStepKey.value;
  if (k) {
    if (!timeLimitConfigs.value[k])
      timeLimitConfigs.value[k] = {
        limitTime: 0,
        limitTimeCalMode: 'submitTime',
        reminderTime: 0,
        reminderNumber: 0,
        reminderInterval: 0,
        nextStepUser: false,
        allStepUser: false,
        flowSponsor: false,
        assignStepUser: false,
        assignUser: false,
        assignStepUserModel: [],
        assignUserList: [],
        weekDayExclude: [],
        autoUserList: [],
        timeOutFeedbackUserList: []
      };
    timeLimitConfigs.value[k].flowSponsor = val;
    if (!allFlowNodeData.value[k]) allFlowNodeData.value[k] = { id: k, basic: {} };
    if (!allFlowNodeData.value[k].basic) allFlowNodeData.value[k].basic = {};
    if (!allFlowNodeData.value[k].basic.reminderUser) allFlowNodeData.value[k].basic.reminderUser = {};
    allFlowNodeData.value[k].basic.reminderUser.flowSponsor = val;
    if (curFlowNodeData.value) {
      if (!curFlowNodeData.value.basic.reminderUser) curFlowNodeData.value.basic.reminderUser = {};
      curFlowNodeData.value.basic.reminderUser.flowSponsor = val;
    }
  }
}

function handleAssignStepUserUpdate(val: boolean) {
  // 关键修复：同步到 timeLimitConfigs 全局缓存，否则 handleSave 时读不到修改
  assignStepUser.value = val;
  const k = activeStepKey.value;
  if (k) {
    if (!timeLimitConfigs.value[k])
      timeLimitConfigs.value[k] = {
        limitTime: 0,
        limitTimeCalMode: 'submitTime',
        reminderTime: 0,
        reminderNumber: 0,
        reminderInterval: 0,
        nextStepUser: false,
        allStepUser: false,
        flowSponsor: false,
        assignStepUser: false,
        assignUser: false,
        assignStepUserModel: [],
        assignUserList: [],
        weekDayExclude: [],
        autoUserList: [],
        timeOutFeedbackUserList: []
      };
    timeLimitConfigs.value[k].assignStepUser = val;
    if (!allFlowNodeData.value[k]) allFlowNodeData.value[k] = { id: k, basic: {} };
    if (!allFlowNodeData.value[k].basic) allFlowNodeData.value[k].basic = {};
    if (!allFlowNodeData.value[k].basic.reminderUser) allFlowNodeData.value[k].basic.reminderUser = {};
    allFlowNodeData.value[k].basic.reminderUser.assignStepUser = val;
    if (curFlowNodeData.value) {
      if (!curFlowNodeData.value.basic.reminderUser) curFlowNodeData.value.basic.reminderUser = {};
      curFlowNodeData.value.basic.reminderUser.assignStepUser = val;
    }
  }
}

function handleAssignUserUpdate(val: boolean) {
  // 关键修复：同步到 timeLimitConfigs 全局缓存，否则 handleSave 时读不到修改
  assignUser.value = val;
  const k = activeStepKey.value;
  if (k) {
    if (!timeLimitConfigs.value[k])
      timeLimitConfigs.value[k] = {
        limitTime: 0,
        limitTimeCalMode: 'submitTime',
        reminderTime: 0,
        reminderNumber: 0,
        reminderInterval: 0,
        nextStepUser: false,
        allStepUser: false,
        flowSponsor: false,
        assignStepUser: false,
        assignUser: false,
        assignStepUserModel: [],
        assignUserList: [],
        weekDayExclude: [],
        autoUserList: [],
        timeOutFeedbackUserList: []
      };
    timeLimitConfigs.value[k].assignUser = val;
    if (!allFlowNodeData.value[k]) allFlowNodeData.value[k] = { id: k, basic: {} };
    if (!allFlowNodeData.value[k].basic) allFlowNodeData.value[k].basic = {};
    if (!allFlowNodeData.value[k].basic.reminderUser) allFlowNodeData.value[k].basic.reminderUser = {};
    allFlowNodeData.value[k].basic.reminderUser.assignUser = val;
    if (curFlowNodeData.value) {
      if (!curFlowNodeData.value.basic.reminderUser) curFlowNodeData.value.basic.reminderUser = {};
      curFlowNodeData.value.basic.reminderUser.assignUser = val;
    }
  }
}

function handleAssignStepUserModelUpdate(val: any[]) {
  // 【关键修复】label-in-value 模式下进来的是 [{label, value}] 对象数组，
  // 但 handleSave 发到后端的是 stepId 字符串数组。必须在 ref 落地前标准化。
  // 【关键】val 可能是 null/undefined/单值，必须先包成数组
  const arr = normalizeToArray(val);
  const ids = arr
    .map((v: any) => (v && typeof v === 'object' ? (v.value ?? v.key ?? v) : v))
    .filter((x: any) => x !== undefined && x !== null);
  assignStepUserModel.value = ids;
  // 同步到 timeLimitConfigs 全局缓存（handleSave 从这里读，否则保存后丢失）
  const k = activeStepKey.value;
  if (k) {
    if (!timeLimitConfigs.value[k])
      timeLimitConfigs.value[k] = {
        limitTime: 0,
        limitTimeCalMode: 'submitTime',
        reminderTime: 0,
        reminderNumber: 0,
        reminderInterval: 0,
        nextStepUser: false,
        allStepUser: false,
        flowSponsor: false,
        assignStepUser: false,
        assignUser: false,
        assignStepUserModel: [],
        assignUserList: [],
        weekDayExclude: [],
        autoUserList: [],
        timeOutFeedbackUserList: []
      };
    timeLimitConfigs.value[k].assignStepUserModel = ids;
    if (!allFlowNodeData.value[k]) allFlowNodeData.value[k] = { id: k, basic: {} };
    if (!allFlowNodeData.value[k].basic) allFlowNodeData.value[k].basic = {};
    if (!allFlowNodeData.value[k].basic.reminderUser) allFlowNodeData.value[k].basic.reminderUser = {};
    allFlowNodeData.value[k].basic.reminderUser.assignStepUserList = ids;
    if (curFlowNodeData.value) {
      if (!curFlowNodeData.value.basic.reminderUser) curFlowNodeData.value.basic.reminderUser = {};
      curFlowNodeData.value.basic.reminderUser.assignStepUserList = ids;
    }
  }
}

function handleAssignUserModelUpdate(val: any) {
  // 关键修复：同步到 timeLimitConfigs 全局缓存，否则 handleSave 时读不到修改
  assignUserModel.value = val;
  const k = activeStepKey.value;
  if (k) {
    if (!timeLimitConfigs.value[k])
      timeLimitConfigs.value[k] = {
        limitTime: 0,
        limitTimeCalMode: 'submitTime',
        reminderTime: 0,
        reminderNumber: 0,
        reminderInterval: 0,
        nextStepUser: false,
        allStepUser: false,
        flowSponsor: false,
        assignStepUser: false,
        assignUser: false,
        assignStepUserModel: [],
        assignUserList: [],
        weekDayExclude: [],
        autoUserList: [],
        timeOutFeedbackUserList: []
      };
    timeLimitConfigs.value[k].assignUserList = val ? [val] : [];
    if (!allFlowNodeData.value[k]) allFlowNodeData.value[k] = { id: k, basic: {} };
    if (!allFlowNodeData.value[k].basic) allFlowNodeData.value[k].basic = {};
    if (!allFlowNodeData.value[k].basic.reminderUser) allFlowNodeData.value[k].basic.reminderUser = {};
    allFlowNodeData.value[k].basic.reminderUser.assignUserList = val ? [val] : [];
    if (curFlowNodeData.value) {
      if (!curFlowNodeData.value.basic.reminderUser) curFlowNodeData.value.basic.reminderUser = {};
      curFlowNodeData.value.basic.reminderUser.assignUserList = val ? [val] : [];
    }
  }
}

function handleWeekDayExcludeUpdate(val: number[]) {
  // 同步到 timeLimitConfigs 全局缓存（handleSave 从这里读，否则保存后丢失）
  weekDayExclude.value = val;
  const k = activeStepKey.value;
  if (k) {
    if (!timeLimitConfigs.value[k])
      timeLimitConfigs.value[k] = {
        limitTime: 0,
        limitTimeCalMode: 'submitTime',
        reminderTime: 0,
        reminderNumber: 0,
        reminderInterval: 0,
        nextStepUser: false,
        allStepUser: false,
        flowSponsor: false,
        assignStepUser: false,
        assignUser: false,
        assignStepUserModel: [],
        assignUserList: [],
        weekDayExclude: [],
        autoUserList: [],
        timeOutFeedbackUserList: []
      };
    timeLimitConfigs.value[k].weekDayExclude = val;
    if (!allFlowNodeData.value[k]) allFlowNodeData.value[k] = { id: k, basic: {} };
    if (!allFlowNodeData.value[k].basic) allFlowNodeData.value[k].basic = {};
    allFlowNodeData.value[k].basic.weekDayExclude = val;
    if (curFlowNodeData.value) curFlowNodeData.value.basic.weekDayExclude = val;
  }
}

function handleAutoUserListUpdate(val: any[]) {
  // 关键修复：同步到 timeLimitConfigs 全局缓存，否则 handleSave 时读不到修改（autoUserList/timeoutFeedbackUserList 在 timeLimitConfigs 中）
  autoUserList.value = val;
  const k = activeStepKey.value;
  if (k) {
    if (!timeLimitConfigs.value[k])
      timeLimitConfigs.value[k] = {
        limitTime: 0,
        limitTimeCalMode: 'submitTime',
        reminderTime: 0,
        reminderNumber: 0,
        reminderInterval: 0,
        nextStepUser: false,
        allStepUser: false,
        flowSponsor: false,
        assignStepUser: false,
        assignUser: false,
        assignStepUserModel: [],
        assignUserList: [],
        weekDayExclude: [],
        autoUserList: [],
        timeOutFeedbackUserList: []
      };
    timeLimitConfigs.value[k].autoUserList = val;
    if (!allFlowNodeData.value[k]) allFlowNodeData.value[k] = { id: k, basic: {} };
    if (!allFlowNodeData.value[k].basic) allFlowNodeData.value[k].basic = {};
    allFlowNodeData.value[k].basic.autoUser = val.length > 0 ? val : null;
    if (curFlowNodeData.value) curFlowNodeData.value.basic.autoUser = val.length > 0 ? val : null;
  }
}

function handleTimeOutFeedbackUserListUpdate(val: any[]) {
  // 关键修复：同步到 timeLimitConfigs 全局缓存，否则 handleSave 时读不到修改
  timeOutFeedbackUserList.value = val;
  const k = activeStepKey.value;
  if (k) {
    if (!timeLimitConfigs.value[k])
      timeLimitConfigs.value[k] = {
        limitTime: 0,
        limitTimeCalMode: 'submitTime',
        reminderTime: 0,
        reminderNumber: 0,
        reminderInterval: 0,
        nextStepUser: false,
        allStepUser: false,
        flowSponsor: false,
        assignStepUser: false,
        assignUser: false,
        assignStepUserModel: [],
        assignUserList: [],
        weekDayExclude: [],
        autoUserList: [],
        timeOutFeedbackUserList: []
      };
    timeLimitConfigs.value[k].timeOutFeedbackUserList = val;
    if (!allFlowNodeData.value[k]) allFlowNodeData.value[k] = { id: k, basic: {} };
    if (!allFlowNodeData.value[k].basic) allFlowNodeData.value[k].basic = {};
    allFlowNodeData.value[k].basic.timeOutFeedbackUser = val.length > 0 ? val : null;
    if (curFlowNodeData.value) curFlowNodeData.value.basic.timeOutFeedbackUser = val.length > 0 ? val : null;
  }
}

function handleAssignUserListUpdate(val: any[]) {
  // 关键修复：同步到 timeLimitConfigs 全局缓存，否则 handleSave 时读不到修改
  assignUserList.value = val;
  const k = activeStepKey.value;
  if (k) {
    if (!timeLimitConfigs.value[k])
      timeLimitConfigs.value[k] = {
        limitTime: 0,
        limitTimeCalMode: 'submitTime',
        reminderTime: 0,
        reminderNumber: 0,
        reminderInterval: 0,
        nextStepUser: false,
        allStepUser: false,
        flowSponsor: false,
        assignStepUser: false,
        assignUser: false,
        assignStepUserModel: [],
        assignUserList: [],
        weekDayExclude: [],
        autoUserList: [],
        timeOutFeedbackUserList: []
      };
    timeLimitConfigs.value[k].assignUserList = val;
  }
}

/**
 * 从各配置缓存重新加载当前步骤的 curFlowNodeData。
 *
 * 用途说明：
 * - `steps` watch 会为每个步骤创建空白 `allFlowNodeData`
 * - 批量预加载完成后，`allFlowNodeData` 中已保存的步骤仍是空白默认值
 * - 此时需要从各配置缓存（basicOptionsMap / opinionConfigs 等）重新构建 curFlowNodeData
 *
 * 调用时机：批量加载完成后（batchDataReady = true）
 */
function reloadCurFlowNodeData() {
  const stepKey = activeStepKey.value;
  if (!stepKey) return;
  logSync('reloadCurFlowNodeData ENTER', { stepKey });

  const basicOpt = basicOptionsMap.value[stepKey];
  const opinionCfg = opinionConfigs.value[stepKey];
  const visibilityCfg = visibilityConfigs.value[stepKey];
  const timeLimitCfg = timeLimitConfigs.value[stepKey];
  const publicAttCfg = publicAttAuthorities.value[stepKey];
  const iconCfg = stepIconConfigs.value[stepKey];
  const efficiencyCfg = efficiencyConfigs.value[stepKey];
  const stepUserCfg = stepUserConfigs.value[stepKey];
  const storageCfg = storageConfigs.value[stepKey];
  const formCfg = formManagementConfigs.value[stepKey];
  const collabCfg = collaborationConfigs.value[stepKey];
  const routerCfg = routerConfigs.value[stepKey];
  const appendCfg = appendFunConfigs.value[stepKey];
  const kanbanCfg = kanbanConfigs.value[stepKey];
  const splicingCfg = splicingConfigs.value[stepKey];
  const buttonCfg = buttonConfigs.value[stepKey];
  // 【关键修复 2026-07-28】新增 per-step 读取（之前漏读 → curFlowNodeData.value.flowSet 永远是 []）
  const operationCfg = operationConfigs.value[stepKey];
  const dataOperationCfg = dataOperationConfigs.value[stepKey];
  const nodeData = allFlowNodeData.value[stepKey];

  // 重新构建 curFlowNodeData（复用 loadBasicOptions 的 else 分支结构）
  curFlowNodeData.value = {
    id: stepKey,
    firstStep: 0,
    basic: {
      isOpinionEfficiency: Boolean(efficiencyCfg && Array.isArray(efficiencyCfg)),
      options: basicOpt || { ...basicOptions.value },
      menuTypeId: basicOpt && basicOpt.menuTypeId ? basicOpt.menuTypeId : (opinionCfg && opinionCfg.menuTypeId) || '',
      customOpinionName: (opinionCfg && opinionCfg.customOpinionName) || '',
      opinionTip: (opinionCfg && opinionCfg.opinionTip) || '请输入审批意见',
      evaluateName: (opinionCfg && opinionCfg.evaluateName) || '',
      feedbackCopywriting: (opinionCfg && opinionCfg.feedbackCopywriting) || '',
      noticeTime: (opinionCfg && opinionCfg.noticeTime) || '',
      autoUser: (opinionCfg && opinionCfg.autoUser) || null,
      timeOutFeedbackUser: (opinionCfg && opinionCfg.timeOutFeedbackUser) || null,
      noticeExpression: (opinionCfg && opinionCfg.noticeExpression) || {
        autoBeginNumber: 1,
        autoNumberLength: 0,
        workNameExpression: ''
      },
      timeOutNoticeExpression: (opinionCfg && opinionCfg.timeOutNoticeExpression) || {
        autoBeginNumber: 1,
        autoNumberLength: 0,
        workNameExpression: ''
      },
      pcStepShowPosition: (basicOpt && basicOpt.pcStepShowPosition) || 'up',
      pcStepShowStyle: (basicOpt && basicOpt.pcStepShowStyle) || '1',
      opinionStyle: (basicOpt && basicOpt.opinionStyle) || '1',
      stepShow:
        visibilityCfg && visibilityCfg.stepShow
          ? { display: visibilityCfg.stepShow, stepList: visibilityCfg.showStepList || [] }
          : { display: 'allStep', stepList: [] },
      stepAttShow:
        visibilityCfg && visibilityCfg.stepAttShow
          ? { display: visibilityCfg.stepAttShow, stepList: visibilityCfg.showAttStepList || [] }
          : { display: 'allStep', stepList: [] },
      opinionShow:
        visibilityCfg && visibilityCfg.opinionShow
          ? { display: visibilityCfg.opinionShow, stepList: visibilityCfg.showOpinionStepList || [] }
          : { display: 'allStep', stepList: [] },
      limitTime: timeLimitCfg
        ? { hour: timeLimitCfg.limitTime || 0, calMode: timeLimitCfg.limitTimeCalMode || 'submitTime' }
        : { hour: 0, calMode: 'submitTime' },
      aboutToTime: { min: 0 },
      reminder: timeLimitCfg
        ? {
            min: timeLimitCfg.reminderTime || 0,
            number: timeLimitCfg.reminderNumber || 0,
            interval: timeLimitCfg.reminderInterval || 0
          }
        : { min: 0, number: 0, interval: 0 },
      reminderUser: {
        nextStepUser: (timeLimitCfg && timeLimitCfg.nextStepUser) || false,
        allStepUser: (timeLimitCfg && timeLimitCfg.allStepUser) || false,
        flowSponsor: (timeLimitCfg && timeLimitCfg.flowSponsor) || false,
        assignStepUser: (timeLimitCfg && timeLimitCfg.assignStepUser) || false,
        assignUser: (timeLimitCfg && timeLimitCfg.assignUser) || false,
        assignStepUserList:
          timeLimitCfg && Array.isArray(timeLimitCfg.assignStepUserModel) ? timeLimitCfg.assignStepUserModel : [],
        assignUserList: timeLimitCfg && Array.isArray(timeLimitCfg.assignUserList) ? timeLimitCfg.assignUserList : []
      },
      weekDayExclude: timeLimitCfg && Array.isArray(timeLimitCfg.weekDayExclude) ? timeLimitCfg.weekDayExclude : [],
      funChoose: { copyTo: false, comment: false, entrust: false },
      publicAtt: publicAttCfg || {
        userCrossAuthority: { value: true, attFun: { edit: false, read: false, download: false } },
        tempSignUser: [
          { type: 'do', value: false, attFun: { edit: false, read: false, download: false } },
          { type: 'done', value: false, attFun: { edit: false, read: false, download: false } }
        ],
        ccUser: { value: true, attFun: { edit: false, read: false, download: false } },
        otherStep: [{ stepIds: [], value: true, attFun: { edit: false, read: false, download: false } }]
      },
      funConfig: {
        sponsor: { do: [], done: [] },
        signUser: { do: [], done: [] },
        tempSignUser: { do: [], done: [] },
        ccSignUser: { do: [], done: [] },
        assignUser: { userList: [], userName: '', do: [], done: [] },
        sponsorBtnList: [{ value: false, label: '', type: 0, scene: 0, position: '1', foldFlag: false }],
        signBtnList: [{ value: false, label: '', type: 0, scene: 0, position: '1', foldFlag: false }],
        tempSignBtnList: [{ value: false, label: '', type: 0, scene: 0, position: '1', foldFlag: false }],
        ccSignBtnList: [{ value: false, label: '', type: 0, scene: 0, position: '1', foldFlag: false }],
        assignBtnList: [{ value: false, label: '', type: 0, scene: 0, position: '1', foldFlag: false }],
        sponsorActionList: [],
        signActionList: [],
        tempSignActionList: [],
        ccSignActionList: [],
        assignActionList: []
      },
      stepOpinionEfficiency:
        efficiencyCfg && Array.isArray(efficiencyCfg)
          ? efficiencyCfg
          : [
              { operator: 'GT', min: 120, minTwo: 0, starNum: 3, starAlias: '拖延', starAliasColor: '#F41E11' },
              { operator: 'GT', min: 60, minTwo: 0, starNum: 4, starAlias: '正常', starAliasColor: '#0376F6' },
              { operator: 'LT', min: 60, minTwo: 0, starNum: 5, starAlias: '很好', starAliasColor: '#1AD295' }
            ],
      stepIconList: iconCfg || { iconType: 1, imgurl: '', imgurl2: '', imgurl3: '' }
    },
    stepUser: stepUserCfg || {
      showSponsor: false,
      checkSponsor: false,
      checkParticipantUser: false,
      checkCopyUser: false,
      sponsorList: [],
      participantList: [],
      copyList: [],
      allowSelectUser: true,
      noPopModel: false,
      skip: '',
      handleType: '',
      handleTypeUserName: '',
      handleTypeUser: []
    },
    // 【关键修复 2026-07-28】sign 从 collabCfg 拿，不存在则用默认值
    // 旧 bug：硬编码默认值，导致切到没有缓存的步骤时 sign 永远是默认值，
    // 且 handleSave 会把默认值写入 DB。修复后：collaborationConfigs[stepKey] 是单一来源。
    sign:
      collabCfg && Object.keys(collabCfg).length > 0
        ? collabCfg
        : {
            signOrder: 'free',
            signNoticeRule: 'all',
            sponsorSubmitRule: { type: 'num', value: 1, forceSubmit: false },
            notSponsorSubmitRule: { type: 'lastUser', value: '' },
            signOpinionOption: true,
            signOpinionMaskFlag: false
          },
    form: formCfg || {
      formDisplay: 'splice',
      formTitleDisplay: ['PC', 'APP'],
      tabPosition: 'bottom',
      publicMode: ['attachment', 'opinion', 'relatedData'],
      moreFormPosition: 'formRight',
      spliceStepList: [],
      formList: [],
      tableConfig: ['showToolbar', 'showActionBar', 'addSheet', 'editSheet'],
      showRange: '',
      editRange: '',
      sheet: '',
      documentMode: []
    },
    flowkbSet: kanbanCfg || {
      option: true,
      tabStep: { tabFlag: false, stepFlag: false, showTabFlag: false, tabStepStyle: '1', tabStepIdList: [] },
      listStep: { listFlag: false, listStepStyle: '1', badgeStyle: '1', listPosition: 'top', listStepIdList: [] },
      statisticsFlag: false,
      statistics: []
    },
    buttonConfig: buttonCfg || {},
    stepUserConfig: stepUserCfg || {},
    formConfig: formCfg || {},
    routerConfig: routerCfg || {},
    appendFunConfig: appendCfg || {},
    collaborationConfig: collabCfg || {},
    storageConfig: storageCfg || {},
    formManagementConfig: formCfg || {},
    // 【关键修复 2026-07-28】flowSet/operationSet/dataOperation/splicingSet 都从 per-step 缓存读，
    // 旧实现硬编码 `flowSet: []`，导致切到没有缓存的步骤时：
    //   1. dataOperation/operationConfig/拼接设置 三个 Tab 显示永远是空数组/空对象；
    //   2. handleSave 时 flowSet 字段永远是 []，会把用户的真实配置清掉（COALESCE 也不能恢复，
    //      因为 EXCLUDED.flowSet 是字符串化的 "{}" 或 "[]"，后端覆盖了字段）。
    // 修复后：所有 Tab 都按 stepKey 隔离读取，缺失则使用与 loadBasicOptions 默认值一致的安全 fallback。
    flowSet: dataOperationCfg || operationCfg?.flowSet || (nodeData?.flowSet ?? []),
    operationSet: operationCfg || nodeData?.operationSet || {},
    dataOperation: dataOperationCfg || nodeData?.dataOperation || [],
    splicingSet: splicingCfg || nodeData?.splicingSet || {}
  };

  // 从缓存加载顶层编辑区变量（保证模板显示正确）
  // 【关键修复】整体替换而非 Object.assign，避免上一个步骤残留字段。
  // Object.assign(target, source) 浅拷贝：source 缺失字段时，target 上一个步骤的值保留
  // → 表现为"A 步骤打勾 → 切到 B 步骤也打勾"的协同假象。
  if (basicOpt) {
    const basicDefaults: any = {
      showQuick: true,
      showAgree: true,
      showEvaluate: false,
      showFeedbackTime: false,
      enableNotice: false,
      showCustomLabel: false,
      showProcessStepChart: true,
      showPublicAtt: true,
      showOpinionEdit: true,
      backUpOpinionAbled: false,
      showRelatedData: true,
      showAutographPhoto: true,
      showStartTime: false,
      showConsumeTime: false,
      showEditDelOption: true,
      opinionPosition: false,
      userSelectInDetail: false,
      requiredOption: false,
      requiredOpinion: false,
      agreeRequired: false,
      disagreeRequired: false
    };
    basicOptions.value = { ...basicDefaults, ...basicOpt };
    menuTypeId.value = basicOpt.menuTypeId || '';
    pcStepShowPosition.value = basicOpt.pcStepShowPosition || 'up';
    pcStepShowStyle.value = basicOpt.pcStepShowStyle || '1';
    opinionStyle.value = basicOpt.opinionStyle || '1';
    logSync('reloadCurFlowNodeData: basicOptions.value SET from basicOpt', { stepKey });
  } else {
    // 没有缓存时也整体重置为默认，避免继承上一个步骤的值
    basicOptions.value = {
      showQuick: true,
      showAgree: true,
      showEvaluate: false,
      showFeedbackTime: false,
      enableNotice: false,
      showCustomLabel: false,
      showProcessStepChart: true,
      showPublicAtt: true,
      showOpinionEdit: true,
      backUpOpinionAbled: false,
      showRelatedData: true,
      showAutographPhoto: true,
      showStartTime: false,
      showConsumeTime: false,
      showEditDelOption: true,
      opinionPosition: false,
      userSelectInDetail: false,
      requiredOption: false,
      requiredOpinion: false,
      agreeRequired: false,
      disagreeRequired: false
    };
    menuTypeId.value = '';
    pcStepShowPosition.value = 'up';
    pcStepShowStyle.value = '1';
    opinionStyle.value = '1';
    logSync('reloadCurFlowNodeData: basicOptions.value RESET to default (no cache)', { stepKey });
  }
  if (opinionCfg) {
    const opinionDefaults: any = {
      customOpinionName: '',
      opinionTip: '请输入审批意见',
      evaluateName: '',
      feedbackCopywriting: '',
      noticeTime: '',
      noticeExpression: '',
      timeOutNoticeExpression: '',
      autoUserList: [],
      timeOutFeedbackUserList: []
    };
    opinionConfig.value = { ...opinionDefaults, ...opinionCfg };
    // noticeExpression/timeOutNoticeExpression 存在 opinionConfig 中（字符串），原代码读 opinionConfig 拿到 undefined 导致保存丢失。同步到 curFlowNodeData。
    // 但 OpinionConfigPanel 读取的是顶层 noticeExpression.value（空对象）。
    // 此处将字符串同步到顶层 ref，使模板显示正确。
    if (opinionCfg.noticeExpression !== undefined) {
      noticeExpression.value = {
        autoBeginNumber: 1,
        autoNumberLength: 0,
        workNameExpression: String(opinionCfg.noticeExpression || '')
      };
    }
    if (opinionCfg.timeOutNoticeExpression !== undefined) {
      timeOutNoticeExpression.value = {
        autoBeginNumber: 1,
        autoNumberLength: 0,
        workNameExpression: String(opinionCfg.timeOutNoticeExpression || '')
      };
    }
    // autoUserList/timeOutFeedbackUserList 也在 opinionConfig 中（批量加载时已转为数组）
    // 此处同步到顶层 ref，保证与批量加载侧数据源一致
    autoUserList.value = Array.isArray(opinionCfg.autoUserList) ? opinionCfg.autoUserList : [];
    timeOutFeedbackUserList.value = Array.isArray(opinionCfg.timeOutFeedbackUserList)
      ? opinionCfg.timeOutFeedbackUserList
      : [];
  }
  if (visibilityCfg) {
    stepShow.value = visibilityCfg.stepShow || 'allStep';
    // 【关键修复】BasicOptionsPanel 的 NSelect 没有 label-in-value，按字符串数组匹配
    // 直接传字符串数组，不要包成 [{label, value}]，否则下拉里的已选项显示不出来
    showStepList.value = normalizeToArray(visibilityCfg.showStepList)
      .map((v: any) => (v && typeof v === 'object' ? (v.value ?? v.key ?? v) : v))
      .filter((x: any) => x !== undefined && x !== null);
    stepAttShow.value = visibilityCfg.stepAttShow || 'allStep';
    showAttStepList.value = normalizeToArray(visibilityCfg.showAttStepList)
      .map((v: any) => (v && typeof v === 'object' ? (v.value ?? v.key ?? v) : v))
      .filter((x: any) => x !== undefined && x !== null);
    opinionShow.value = visibilityCfg.opinionShow || 'allStep';
    showOpinionStepList.value = normalizeToArray(visibilityCfg.showOpinionStepList)
      .map((v: any) => (v && typeof v === 'object' ? (v.value ?? v.key ?? v) : v))
      .filter((x: any) => x !== undefined && x !== null);
  } else {
    // 没有缓存时整体重置为默认，避免继承上一个步骤的值
    stepShow.value = 'allStep';
    showStepList.value = [];
    stepAttShow.value = 'allStep';
    showAttStepList.value = [];
    opinionShow.value = 'allStep';
    showOpinionStepList.value = [];
  }
  if (timeLimitCfg) {
    limitTime.value = Number(timeLimitCfg.limitTime) || 0;
    limitTimeCalMode.value = timeLimitCfg.limitTimeCalMode || 'submitTime';
    reminderTime.value = Number(timeLimitCfg.reminderTime) || 0;
    reminderNumber.value = Number(timeLimitCfg.reminderNumber) || 0;
    reminderInterval.value = Number(timeLimitCfg.reminderInterval) || 0;
    nextStepUser.value = Boolean(timeLimitCfg.nextStepUser);
    allStepUser.value = Boolean(timeLimitCfg.allStepUser);
    flowSponsor.value = Boolean(timeLimitCfg.flowSponsor);
    assignStepUser.value = Boolean(timeLimitCfg.assignStepUser);
    assignUser.value = Boolean(timeLimitCfg.assignUser);
    // 【关键修复】assignStepUserModel 给 NSelect 用，需要 [{label, value}]
    assignStepUserModel.value = toLabeledStepList(timeLimitCfg.assignStepUserModel);
    assignUserList.value = Array.isArray(timeLimitCfg.assignUserList) ? timeLimitCfg.assignUserList : [];
    weekDayExclude.value = Array.isArray(timeLimitCfg.weekDayExclude) ? timeLimitCfg.weekDayExclude : [];
    autoUserList.value = Array.isArray(timeLimitCfg.autoUserList) ? timeLimitCfg.autoUserList : [];
    timeOutFeedbackUserList.value = Array.isArray(timeLimitCfg.timeOutFeedbackUserList)
      ? timeLimitCfg.timeOutFeedbackUserList
      : [];
  } else {
    limitTime.value = 0;
    limitTimeCalMode.value = 'submitTime';
    reminderTime.value = 0;
    reminderNumber.value = 0;
    reminderInterval.value = 0;
    nextStepUser.value = false;
    allStepUser.value = false;
    flowSponsor.value = false;
    assignStepUser.value = false;
    assignUser.value = false;
    assignStepUserModel.value = [];
    assignUserList.value = [];
    weekDayExclude.value = [];
  }
  if (publicAttCfg) {
    publicAtt.value = JSON.parse(JSON.stringify(publicAttCfg));
  } else {
    // 没有缓存时整体重置为默认，避免继承上一个步骤的值
    publicAtt.value = {
      userCrossAuthority: { value: true, attFun: { edit: false, read: false, download: false } },
      tempSignUser: [
        { type: 'do', value: false, attFun: { edit: false, read: false, download: false } },
        { type: 'done', value: false, attFun: { edit: false, read: false, download: false } }
      ],
      ccUser: { value: true, attFun: { edit: false, read: false, download: false } },
      otherStep: [{ stepIds: [], value: true, attFun: { edit: false, read: false, download: false } }]
    };
  }
  if (efficiencyCfg && Array.isArray(efficiencyCfg)) {
    stepOpinionEfficiency.value = JSON.parse(JSON.stringify(efficiencyCfg));
  } else {
    stepOpinionEfficiency.value = [
      { operator: 'GT', min: 120, minTwo: 0, starNum: 3, starAlias: '拖延', starAliasColor: '#F41E11' },
      { operator: 'GT', min: 60, minTwo: 0, starNum: 4, starAlias: '正常', starAliasColor: '#0376F6' },
      { operator: 'LT', min: 60, minTwo: 0, starNum: 5, starAlias: '很好', starAliasColor: '#1AD295' }
    ];
  }
  if (iconCfg) {
    stepIconList.value = { ...{ iconType: 1, imgurl: '', imgurl2: '', imgurl3: '' }, ...iconCfg };
  } else {
    stepIconList.value = { iconType: 1, imgurl: '', imgurl2: '', imgurl3: '' };
  }

  // 【关键修复 2026-07-28】协同工作 Tab 是用"顶层 ref 直接绑定"的模式（与旧 tr 一致），
  // 其他 Tab 都用"per-step cache + props 绑定"。如果不显式刷新顶层 ref，
  // 切换步骤后回来看到的还是上一个步骤的值（"A 步骤设置 → B 步骤也显示"）。
  //
  // 这里把 collaborationConfigs[stepKey]（嵌套格式，由 handleCollaborationConfigUpdate 写入）
  // 反向展开成顶层 ref（与 handleCollaborationConfigUpdate 第 4371-4408 行的写入逻辑互逆）。
  //
  // 调用时机：
  //   - onStepTabChange 切步骤时（loadBasicOptions 内部调用）
  //   - 批量加载完成时（reloadCurFlowNodeData 内部调用）
  //   - 不在 handleTabChange('sign') 内调用，否则会被 applyTabDataToConfig 重复覆盖
  loadCollaborationTopRefs(stepKey);
}

/**
 * 【关键修复 2026-07-28】协同工作顶层 ref 刷新（按 stepKey 隔离）
 *
 * 背景：协同工作 Tab 的子组件直接绑定到 11 个顶层 ref（signOrder/signNoticeRule/...）。
 * 切步骤时这些 ref 不刷新，会保留上一个步骤的值，导致"切到 B 步骤的协同工作 Tab
 * 看到的是 A 步骤的值"。
 *
 * 设计要点：
 *   1. 整体替换（spread），避免上一个步骤残留字段
 *   2. 兼容嵌套格式（{signOrder, sponsorSubmitRule:{type,value,forceSubmit},...}）和
 *      平铺格式（旧 tr / CollaborationPanel emit）—— 后端通过 applyTabDataToConfig 写入
 *      collaborationConfigs 时用的是嵌套格式，但旧 emit 可能写入平铺格式，所以两边都认
 *   3. 没有缓存时整体重置为默认，避免继承上一个步骤的值
 *
 * 与 handleCollaborationConfigUpdate（第 4371 行）的写入逻辑互逆。
 */
function loadCollaborationTopRefs(stepKey: string) {
  if (!stepKey) return;
  const collab = collaborationConfigs.value[stepKey];

  // 协同工作默认结构（参考 DEFAULT_BASIC 同款做法，整体重置防串值）
  const signDefaults = {
    signOrder: 'free',
    signNoticeRule: 'all',
    sponsorSubmitRule: 'signApprovalRate_radio' as 'signApprovalNum_radio' | 'signApprovalRate_radio',
    signApprovalNum: 1,
    signApprovalRate: 100,
    forceSubmitFlag: false,
    notSponsorSubmitRule: 'lastApprovalUser' as
      'lastApprovalUser' | 'allApprovalUser' | 'assignApprovalUserIndex_radio' | 'assignApprovalUser_radio',
    assignApprovalUserIndex: 1,
    assignApprovalUser: '',
    signOpinionOption: true,
    signOpinionMaskFlag: false
  };

  if (!collab) {
    // 没有缓存：整体重置为默认，避免继承上一个步骤的值
    signOrder.value = signDefaults.signOrder;
    signNoticeRule.value = signDefaults.signNoticeRule;
    sponsorSubmitRule.value = signDefaults.sponsorSubmitRule;
    signApprovalNum.value = signDefaults.signApprovalNum;
    signApprovalRate.value = signDefaults.signApprovalRate;
    forceSubmitFlag.value = signDefaults.forceSubmitFlag;
    notSponsorSubmitRule.value = signDefaults.notSponsorSubmitRule;
    assignApprovalUserIndex.value = signDefaults.assignApprovalUserIndex;
    assignApprovalUser.value = signDefaults.assignApprovalUser;
    signOpinionOption.value = signDefaults.signOpinionOption;
    signOpinionMaskFlag.value = signDefaults.signOpinionMaskFlag;
    return;
  }

  // 有缓存：嵌套格式或平铺格式都识别（兼容历史数据）
  // 嵌套格式：{signOrder, sponsorSubmitRule:{type, value, forceSubmit}, notSponsorSubmitRule:{type,value}, ...}
  // 平铺格式（旧 tr）：{signOrder, sponsorSubmitRule:'signApprovalNum_radio', signApprovalNum, ...}

  // signOrder / signNoticeRule 都在两种格式里同名顶层
  signOrder.value = collab.signOrder || signDefaults.signOrder;
  signNoticeRule.value = collab.signNoticeRule || signDefaults.signNoticeRule;

  // sponsorSubmitRule 嵌套 → 拆出 type/value/forceSubmit，映射回 radio
  const sponsor = collab.sponsorSubmitRule;
  if (sponsor && typeof sponsor === 'object') {
    // 嵌套格式：{type:'rate'/'num', value:number, forceSubmit:bool}
    if (sponsor.type === 'rate') {
      sponsorSubmitRule.value = 'signApprovalRate_radio';
      signApprovalRate.value = Number(sponsor.value) || signDefaults.signApprovalRate;
    } else {
      sponsorSubmitRule.value = 'signApprovalNum_radio';
      signApprovalNum.value = Number(sponsor.value) || signDefaults.signApprovalNum;
    }
    forceSubmitFlag.value = Boolean(sponsor.forceSubmit);
  } else if (typeof sponsor === 'string') {
    // 平铺格式：直接是 radio button value
    sponsorSubmitRule.value = sponsor;
    signApprovalNum.value = Number(collab.signApprovalNum) || signDefaults.signApprovalNum;
    signApprovalRate.value = Number(collab.signApprovalRate) || signDefaults.signApprovalRate;
    forceSubmitFlag.value = Boolean(collab.forceSubmitFlag);
  } else {
    sponsorSubmitRule.value = signDefaults.sponsorSubmitRule;
    signApprovalNum.value = signDefaults.signApprovalNum;
    signApprovalRate.value = signDefaults.signApprovalRate;
    forceSubmitFlag.value = signDefaults.forceSubmitFlag;
  }

  // notSponsorSubmitRule 嵌套 → 拆出 type/value，映射回 radio
  const notSponsor = collab.notSponsorSubmitRule;
  if (notSponsor && typeof notSponsor === 'object') {
    if (notSponsor.type === 'allUser') {
      notSponsorSubmitRule.value = 'allApprovalUser';
      assignApprovalUserIndex.value = signDefaults.assignApprovalUserIndex;
      assignApprovalUser.value = signDefaults.assignApprovalUser;
    } else if (notSponsor.type === 'userIndex') {
      notSponsorSubmitRule.value = 'assignApprovalUserIndex_radio';
      assignApprovalUserIndex.value = Number(notSponsor.value) || signDefaults.assignApprovalUserIndex;
      assignApprovalUser.value = signDefaults.assignApprovalUser;
    } else if (notSponsor.type === 'userId') {
      notSponsorSubmitRule.value = 'assignApprovalUser_radio';
      assignApprovalUserIndex.value = signDefaults.assignApprovalUserIndex;
      assignApprovalUser.value = notSponsor.value || signDefaults.assignApprovalUser;
    } else {
      // lastUser
      notSponsorSubmitRule.value = 'lastApprovalUser';
      assignApprovalUserIndex.value = signDefaults.assignApprovalUserIndex;
      assignApprovalUser.value = signDefaults.assignApprovalUser;
    }
  } else if (typeof notSponsor === 'string') {
    notSponsorSubmitRule.value = notSponsor;
    assignApprovalUserIndex.value = Number(collab.assignApprovalUserIndex) || signDefaults.assignApprovalUserIndex;
    assignApprovalUser.value = collab.assignApprovalUser || signDefaults.assignApprovalUser;
  } else {
    notSponsorSubmitRule.value = signDefaults.notSponsorSubmitRule;
    assignApprovalUserIndex.value = signDefaults.assignApprovalUserIndex;
    assignApprovalUser.value = signDefaults.assignApprovalUser;
  }

  signOpinionOption.value =
    collab.signOpinionOption !== undefined ? Boolean(collab.signOpinionOption) : signDefaults.signOpinionOption;
  signOpinionMaskFlag.value =
    collab.signOpinionMaskFlag !== undefined ? Boolean(collab.signOpinionMaskFlag) : signDefaults.signOpinionMaskFlag;
}

/**
 * 加载指定步骤的基本属性配置
 * 【对齐tr: selectab 方法中的配置加载逻辑】
 */
function loadBasicOptions(stepKey: string) {
  if (!stepKey) return;

  logSync('loadBasicOptions ENTER', {
    stepKey,
    cachedForKey_exists: Boolean(basicOptionsMap.value[stepKey])
  });

  // 批量模式：从第一个选中步骤加载（其余步骤不单独加载，save时会统一写入）
  if (showBatchSet.value && selectStep.value.length > 1) {
    // 批量模式下不输出日志
  }

  if (
    !publicAtt.value ||
    !publicAtt.value.userCrossAuthority ||
    !publicAtt.value.ccUser ||
    !Array.isArray(publicAtt.value.tempSignUser) ||
    !Array.isArray(publicAtt.value.otherStep)
  ) {
    publicAtt.value = {
      userCrossAuthority: { value: true, attFun: { edit: false, read: false, download: false } },
      tempSignUser: [
        { type: 'do', value: false, attFun: { edit: false, read: false, download: false } },
        { type: 'done', value: false, attFun: { edit: false, read: false, download: false } }
      ],
      ccUser: { value: true, attFun: { edit: false, read: false, download: false } },
      otherStep: [{ stepIds: [], value: true, attFun: { edit: false, read: false, download: false } }]
    };
  }

  // 加载 basicOptions
  const savedBasicOptions = basicOptionsMap.value[stepKey];
  if (savedBasicOptions) {
    basicOptions.value = JSON.parse(JSON.stringify(savedBasicOptions));
    logSync('loadBasicOptions: basicOptions.value SET from saved', {
      stepKey,
      savedKeys: Object.keys(savedBasicOptions)
    });
  } else {
    // 使用默认值
    basicOptions.value = {
      showQuick: true,
      showAgree: true,
      showEvaluate: false,
      showFeedbackTime: false,
      enableNotice: false,
      showCustomLabel: false,
      showProcessStepChart: true,
      showPublicAtt: true,
      showOpinionEdit: true,
      backUpOpinionAbled: false,
      showRelatedData: true,
      showAutographPhoto: true,
      showStartTime: false,
      showConsumeTime: false,
      showEditDelOption: true,
      opinionPosition: false,
      userSelectInDetail: false,
      requiredOption: false,
      requiredOpinion: false,
      agreeRequired: false,
      disagreeRequired: false
    };
  }

  // 加载 opinionConfig
  // 【关键诊断】保存后刷新旧配置问题：打印缓存中是否真的有数据
  const savedOpinionConfig = opinionConfigs.value[stepKey];
  if (savedOpinionConfig) {
    opinionConfig.value = JSON.parse(JSON.stringify(savedOpinionConfig));
  } else {
    opinionConfig.value = {
      customOpinionName: '',
      opinionTip: '请输入审批意见',
      feedbackCopywriting: '',
      evaluateName: '',
      noticeTime: '',
      noticeExpression: '',
      timeOutNoticeExpression: '',
      autoUserList: '',
      timeOutFeedbackUserList: ''
    };
  }

  // noticeExpression/timeOutNoticeExpression 存在 opinionConfig 中（字符串），原代码读 opinionConfig 拿到 undefined 导致保存丢失。同步到 curFlowNodeData。
  // 但 OpinionConfigPanel 读取的是顶层 noticeExpression.value（空对象）。
  // 此处将字符串转换为对象格式，同步到顶层 ref，保证表达式面板显示正确。
  const oc = opinionConfig.value;
  if (oc.noticeExpression !== undefined) {
    noticeExpression.value = {
      autoBeginNumber: 1,
      autoNumberLength: 0,
      workNameExpression: String(oc.noticeExpression || '')
    };
  }
  if (oc.timeOutNoticeExpression !== undefined) {
    timeOutNoticeExpression.value = {
      autoBeginNumber: 1,
      autoNumberLength: 0,
      workNameExpression: String(oc.timeOutNoticeExpression || '')
    };
  }
  // autoUserList/timeOutFeedbackUserList 也从 opinionConfig 加载（与批量加载数据源保持一致）
  autoUserList.value = Array.isArray(oc.autoUserList) ? oc.autoUserList : [];
  timeOutFeedbackUserList.value = Array.isArray(oc.timeOutFeedbackUserList) ? oc.timeOutFeedbackUserList : [];

  // 加载 visibilityConfig
  const savedVisibilityConfig = visibilityConfigs.value[stepKey];
  // 【关键修复】savedVisibilityConfig.showStepList 来自批量加载的字符串 stepId 数组，
  // 但 NSelect label-in-value 期望 [{label, value}]
  if (savedVisibilityConfig) {
    stepShow.value = savedVisibilityConfig.stepShow || 'allStep';
    showStepList.value = toLabeledStepList(savedVisibilityConfig.showStepList);
    stepAttShow.value = savedVisibilityConfig.stepAttShow || 'allStep';
    showAttStepList.value = toLabeledStepList(savedVisibilityConfig.showAttStepList);
    opinionShow.value = savedVisibilityConfig.opinionShow || 'allStep';
    showOpinionStepList.value = toLabeledStepList(savedVisibilityConfig.showOpinionStepList);
  } else {
    stepShow.value = 'allStep';
    showStepList.value = [];
    stepAttShow.value = 'allStep';
    showAttStepList.value = [];
    opinionShow.value = 'allStep';
    showOpinionStepList.value = [];
  }

  // 加载限时配置
  const savedTimeLimit = timeLimitConfigs.value[stepKey];
  if (savedTimeLimit) {
    limitTime.value = Number(savedTimeLimit.limitTime) || 0;
    limitTimeCalMode.value = savedTimeLimit.limitTimeCalMode || 'submitTime';
    reminderTime.value = Number(savedTimeLimit.reminderTime) || 0;
    reminderNumber.value = Number(savedTimeLimit.reminderNumber) || 0;
    reminderInterval.value = Number(savedTimeLimit.reminderInterval) || 0;
    nextStepUser.value = savedTimeLimit.nextStepUser || false;
    allStepUser.value = savedTimeLimit.allStepUser || false;
    flowSponsor.value = savedTimeLimit.flowSponsor || false;
    assignStepUser.value = savedTimeLimit.assignStepUser || false;
    assignUser.value = savedTimeLimit.assignUser || false;
    assignStepUserModel.value = toLabeledStepList(savedTimeLimit.assignStepUserModel);
    assignUserModel.value = savedTimeLimit.assignUserModel || null;
    weekDayExclude.value = savedTimeLimit.weekDayExclude || [];
  } else {
    limitTime.value = 0;
    limitTimeCalMode.value = 'submitTime';
    reminderTime.value = 0;
    reminderNumber.value = 0;
    reminderInterval.value = 0;
    nextStepUser.value = false;
    allStepUser.value = false;
    flowSponsor.value = false;
    assignStepUser.value = false;
    assignUser.value = false;
    assignStepUserModel.value = [];
    assignUserModel.value = null;
    weekDayExclude.value = [];
  }

  // 【接入选择器】加载用户列表（从 nodeData.basic.autoUser、timeOutFeedbackUser、reminderUser.assignUserList）
  const nodeData = allFlowNodeData.value[stepKey];
  if (nodeData?.basic) {
    // 自动@人员
    const autoUserData = nodeData.basic.autoUser;
    if (Array.isArray(autoUserData)) {
      autoUserList.value = autoUserData;
      autoUser.value = autoUserData.map((u: any) => u.name).join('、') || null;
    } else {
      autoUserList.value = [];
      autoUser.value = null;
    }

    // 超时反馈抄送人
    const timeOutUserData = nodeData.basic.timeOutFeedbackUser;
    if (Array.isArray(timeOutUserData)) {
      timeOutFeedbackUserList.value = timeOutUserData;
      timeOutFeedbackUser.value = timeOutUserData.map((u: any) => u.name).join('、') || null;
    } else {
      timeOutFeedbackUserList.value = [];
      timeOutFeedbackUser.value = null;
    }

    // 指定人员（从 reminderUser.assignUserList 获取）
    const assignUserData = nodeData.basic.reminderUser?.assignUserList;
    if (Array.isArray(assignUserData)) {
      assignUserList.value = assignUserData;
      assignUserModel.value = assignUserData.map((u: any) => u.name).join('、') || null;
    } else {
      assignUserList.value = [];
      assignUserModel.value = null;
    }
  } else {
    // 默认空值
    autoUserList.value = [];
    autoUser.value = null;
    timeOutFeedbackUserList.value = [];
    timeOutFeedbackUser.value = null;
    assignUserList.value = [];
    assignUserModel.value = null;
  }

  // 加载公共附件权限
  const savedPublicAtt = publicAttAuthorities.value[stepKey];
  if (savedPublicAtt) {
    publicAtt.value = JSON.parse(JSON.stringify(savedPublicAtt));
  } else {
    publicAtt.value = {
      userCrossAuthority: { value: true, attFun: { edit: false, read: false, download: false } },
      tempSignUser: [
        { type: 'do', value: false, attFun: { edit: false, read: false, download: false } },
        { type: 'done', value: false, attFun: { edit: false, read: false, download: false } }
      ],
      ccUser: { value: true, attFun: { edit: false, read: false, download: false } },
      otherStep: [{ stepIds: [], value: true, attFun: { edit: false, read: false, download: false } }]
    };
  }

  // 加载效率评价（兼容后端返回的 Object 格式）
  const savedEfficiency = efficiencyConfigs.value[stepKey];
  if (savedEfficiency && Array.isArray(savedEfficiency)) {
    stepOpinionEfficiency.value = JSON.parse(JSON.stringify(savedEfficiency));
  } else {
    stepOpinionEfficiency.value = [
      { operator: 'GT', min: 120, minTwo: 0, starNum: 3, starAlias: '拖延', starAliasColor: '#F41E11' },
      { operator: 'GT', min: 60, minTwo: 0, starNum: 4, starAlias: '正常', starAliasColor: '#0376F6' },
      { operator: 'LT', min: 60, minTwo: 0, starNum: 5, starAlias: '很好', starAliasColor: '#1AD295' }
    ];
  }

  // 加载图标配置
  const savedIconConfig = stepIconConfigs.value[stepKey];
  if (savedIconConfig) {
    stepIconList.value = JSON.parse(JSON.stringify(savedIconConfig));
  } else {
    stepIconList.value = {
      iconType: 1,
      imgurl: '',
      imgurl2: '',
      imgurl3: ''
    };
  }

  // 从 allFlowNodeData 加载到 curFlowNodeData（如果存在）
  if (allFlowNodeData.value[stepKey]) {
    const cachedNode = JSON.parse(JSON.stringify(allFlowNodeData.value[stepKey]));
    // 20261122-chenweihua：极简流程图新建的流程，步骤首次进入时还没有 step_setting 行，
    // markEmptyStepsAsLoaded 只建了 { id } 占位节点；直接搬进 curFlowNodeData 后 basic 为
    // undefined，后续 saveBasicOptions() 读 .basic.isOpinionEfficiency 会抛 TypeError，
    // 表现为「保存配置」点了没反应（只留一条控制台错误）。这里补齐 basic 根节点。
    if (!cachedNode.basic) {
      cachedNode.basic = JSON.parse(JSON.stringify(DEFAULT_BASIC));
    }
    curFlowNodeData.value = cachedNode;
  } else {
    // 如果 allFlowNodeData 中没有该步骤的数据，使用默认值初始化
    // 注意：这里使用内联默认值，避免引用问题
    curFlowNodeData.value = {
      id: stepKey,
      firstStep: 0,
      basic: {
        isOpinionEfficiency: false,
        options: {
          showQuick: true,
          showAgree: true,
          showEvaluate: false,
          showFeedbackTime: false,
          enableNotice: false,
          showCustomLabel: false,
          showProcessStepChart: true,
          showPublicAtt: true,
          showOpinionEdit: true,
          backUpOpinionAbled: false,
          showRelatedData: true,
          showAutographPhoto: true,
          showStartTime: false,
          showConsumeTime: false,
          showEditDelOption: true,
          opinionPosition: false,
          userSelectInDetail: false,
          requiredOption: false,
          requiredOpinion: false,
          agreeRequired: false,
          disagreeRequired: false
        },
        menuTypeId: '',
        customOpinionName: '',
        opinionTip: '请输入审批意见',
        evaluateName: '',
        feedbackCopywriting: '',
        noticeTime: '',
        autoUser: null,
        timeOutFeedbackUser: null,
        noticeExpression: { autoBeginNumber: 1, autoNumberLength: 0, workNameExpression: '' },
        timeOutNoticeExpression: { autoBeginNumber: 1, autoNumberLength: 0, workNameExpression: '' },
        pcStepShowPosition: 'up',
        pcStepShowStyle: '1',
        opinionStyle: '1',
        stepShow: { display: 'allStep', stepList: [] },
        stepAttShow: { display: 'allStep', stepList: [] },
        opinionShow: { display: 'allStep', stepList: [] },
        limitTime: { hour: 0, calMode: 'submitTime' },
        aboutToTime: { min: 0 },
        reminder: { min: 0, number: 0, interval: 0 },
        reminderUser: {
          nextStepUser: false,
          allStepUser: false,
          flowSponsor: false,
          assignStepUser: false,
          assignUser: false,
          assignStepUserList: [],
          assignUserList: []
        },
        weekDayExclude: [],
        funChoose: { copyTo: false, comment: false, entrust: false },
        publicAtt: {
          userCrossAuthority: { value: true, attFun: { edit: false, read: false, download: false } },
          tempSignUser: [
            { type: 'do', value: false, attFun: { edit: false, read: false, download: false } },
            { type: 'done', value: false, attFun: { edit: false, read: false, download: false } }
          ],
          ccUser: { value: true, attFun: { edit: false, read: false, download: false } },
          otherStep: [{ stepIds: [], value: true, attFun: { edit: false, read: false, download: false } }]
        },
        funConfig: {
          sponsor: { do: [], done: [] },
          signUser: { do: [], done: [] },
          tempSignUser: { do: [], done: [] },
          ccSignUser: { do: [], done: [] },
          assignUser: { userList: [], userName: '', do: [], done: [] },
          sponsorBtnList: [{ value: false, label: '', type: 0, scene: 0, position: '1', foldFlag: false }],
          signBtnList: [{ value: false, label: '', type: 0, scene: 0, position: '1', foldFlag: false }],
          tempSignBtnList: [{ value: false, label: '', type: 0, scene: 0, position: '1', foldFlag: false }],
          ccSignBtnList: [{ value: false, label: '', type: 0, scene: 0, position: '1', foldFlag: false }],
          assignBtnList: [{ value: false, label: '', type: 0, scene: 0, position: '1', foldFlag: false }],
          sponsorActionList: [],
          signActionList: [],
          tempSignActionList: [],
          ccSignActionList: [],
          assignActionList: []
        },
        stepOpinionEfficiency: [
          { operator: 'GT', min: 120, minTwo: 0, starNum: 3, starAlias: '拖延', starAliasColor: '#F41E11' },
          { operator: 'GT', min: 60, minTwo: 0, starNum: 4, starAlias: '正常', starAliasColor: '#0376F6' },
          { operator: 'GT', min: 0, minTwo: 0, starNum: 5, starAlias: '高效', starAliasColor: '#52C41A' }
        ],
        stepIconList: { iconType: 1, imgurl: '', imgurl2: '', imgurl3: '' }
      },
      stepUser: {
        showSponsor: false,
        checkSponsor: false,
        checkParticipantUser: false,
        checkCopyUser: false,
        sponsorList: [],
        participantList: [],
        copyList: [],
        allowSelectUser: true,
        noPopModel: false,
        skip: '',
        handleType: '',
        handleTypeUserName: '',
        handleTypeUser: []
      },
      // 【关键修复 2026-07-28】sign/flowSet/operationSet/dataOperation/splicingSet 都从 per-step 缓存读，
      // 旧实现硬编码默认值，导致切到没有缓存的步骤时这几个 Tab 永远是空。
      sign:
        collaborationConfigs.value[stepKey] && Object.keys(collaborationConfigs.value[stepKey]).length > 0
          ? collaborationConfigs.value[stepKey]
          : {
              signOrder: 'free',
              signNoticeRule: 'all',
              sponsorSubmitRule: { type: 'num', value: 1, forceSubmit: false },
              notSponsorSubmitRule: { type: 'lastUser', value: '' },
              signOpinionOption: true,
              signOpinionMaskFlag: false
            },
      form: {
        formDisplay: 'splice',
        formTitleDisplay: ['PC', 'APP'],
        tabPosition: 'bottom',
        publicMode: ['attachment', 'opinion', 'relatedData'],
        moreFormPosition: 'formRight',
        spliceStepList: [],
        formList: [],
        tableConfig: ['showToolbar', 'showActionBar', 'addSheet', 'editSheet'],
        showRange: '',
        editRange: '',
        sheet: '',
        documentMode: []
      },
      flowkbSet: {
        option: true,
        tabStep: {
          tabFlag: false,
          stepFlag: false,
          showTabFlag: false,
          tabStepStyle: '1',
          tabStepIdList: []
        },
        listStep: {
          listFlag: false,
          listStepStyle: '1',
          badgeStyle: '1',
          listPosition: 'top',
          listStepIdList: []
        },
        statisticsFlag: false,
        statistics: []
      },
      buttonConfig: {},
      stepUserConfig: {},
      formConfig: {},
      routerConfig: {},
      appendFunConfig: {},
      collaborationConfig: {},
      storageConfig: {},
      formManagementConfig: {},
      // 【关键修复 2026-07-28】与 reloadCurFlowNodeData 一致，从 per-step 缓存读
      flowSet: dataOperationConfigs.value[stepKey] || operationConfigs.value[stepKey]?.flowSet || [],
      operationSet: operationConfigs.value[stepKey] || {},
      dataOperation: dataOperationConfigs.value[stepKey] || [],
      splicingSet: splicingConfigs.value[stepKey] || {}
    };
  }

  // 【关键修复 2026-07-28】协同工作顶层 ref 按 stepKey 隔离刷新
  loadCollaborationTopRefs(stepKey);
}

/**
 * 步骤Tab切换 - 【核心联动：保存当前+加载新步骤】
 * 【重要】现在统一保存/加载所有Tab的配置（基本属性+按钮+用户+表单+自动化+附加操作）
 */
/** 切换步骤 - 懒加载优化版
 *
 * 变更说明（懒加载优化）：
 * - 原来：切换步骤时立即加载全部 13 个 Tab 的数据
 * - 现在：只触发 basic Tab 的懒加载（其他 Tab 按需加载）
 *
 * 具体流程：
 * 1. 保存当前步骤的各 Tab 配置到缓存（原有逻辑保留）
 * 2. 切换 activeStepKey
 * 3. 重置 currentTab 为 'basic'
 * 4. 检查 basic 数据是否已在缓存
 *    - 已缓存：直接使用缓存，无网络请求
 *    - 未缓存：触发 handleTabChange 懒加载 basic 数据（await 等待完成）
 * 5. 其他 Tab 在用户点击时才加载
 */
async function onStepTabChange(key: string) {
  // 【修复】之前用 v-model 双向绑定，导致 activeStepKey 在 update:value 触发前已被 NTabs
  // 同步设置成 key，函数第一行 key === activeStepKey.value 永远成立，直接 return，
  // 导致切换步骤完全不触发加载缓存、reloadCurFlowNodeData 等逻辑。
  // 现在模板改成 :value="activeStepKey" 单向绑定，所有切换逻辑都在这里处理。
  if (!key || key === activeStepKey.value) return;

  logSync('onStepTabChange ENTER (switch step)', {
    from: prevStepKey.value,
    to: key
  });

  if (prevStepKey.value && prevStepKey.value !== key) {
    saveBasicOptions();
    saveSubPanelConfigs(prevStepKey.value);
    logSync('onStepTabChange: prev saved', {
      savedKey: prevStepKey.value
    });
  }

  activeStepKey.value = key;
  prevStepKey.value = key;
  // 不再强制切回 basic Tab——保留用户当前 Tab 状态。原代码会在 onStepTabChange 末尾强写 currentTab.value = 'basic'，导致用户切换步骤时主动选定的 Tab 被覆盖。
  // 旧逻辑：currentTab.value = 'basic';
  // 这样用户在"用户设置"编辑 → 切换步骤时不会被强制跳回"基本属性"
  // 如果新步骤的当前 Tab 还没缓存，会由下方懒加载逻辑补齐

  // 【关键修复】开始事件只有"基本设置"一个 Tab，且因 NTabs display-directive="show:lazy"，
  // 如果 currentTab 不是 'basic'，naive-ui 不会立刻渲染"基本设置"的内容，
  // 用户必须手动点一下"基本设置"才能看到里面的内容。
  // 这里在切到开始事件时强制把 currentTab 重置为 'basic'，避免这个体验问题。
  if (isStartEvent.value && currentTab.value !== 'basic') {
    currentTab.value = 'basic';
  }

  // 【20261013-chenweihua】结束事件同一个坑，之前只修了开始事件所以漏了它。
  //
  // 结束事件走 isSpecialStep，只渲染 4 个 Tab：
  //   stepAppendFun（附加操作）/ fileSave（存储配置）/ dataOperation（数据操作）/ ledgerConfig（数据台账）
  // 而 currentTab 保留的是上一个步骤的选中项 —— 多数情况是 'basic'，
  // 但 basic 在结束事件下是 `v-if="!isSpecialStep && !isStartEvent"` **根本不渲染**。
  // 配合 display-directive="show:lazy"：naive-ui 找不到匹配的 pane 就一个都不激活，
  // ⇒ 内容区整片空白，用户必须手动点一下第一个 tab（附加操作）才"展开"。
  //
  // 这里把 currentTab 收敛到结束事件可见的 tab 集合里（优先保持用户当前选择，
  // 只有当前选择不可见时才回落到 stepAppendFun），普通步骤的行为不受影响。
  if (isEndEvent.value && !END_EVENT_VISIBLE_TABS.has(currentTab.value)) {
    currentTab.value = END_EVENT_DEFAULT_TAB;
  }

  // 懒加载：检查 basic 数据是否已在缓存中，未缓存则发请求并 await
  const basicCacheKey = `${key}:basic`;
  if (!tabLoadedCache.value[basicCacheKey]) {
    // 触发异步加载，等待完成后再继续
    // 注意：handleTabChange 内部会更新各 ref，await 后模板自动响应式更新
    await handleTabChange('basic');
    logSync('onStepTabChange: lazy loaded', { basicCacheKey });
  } else {
    // 已缓存：直接应用缓存数据到配置
    const cachedData = tabDataCache.value[basicCacheKey];
    if (cachedData) {
      applyTabDataToConfig(key, 'basic', cachedData);
      logSync('onStepTabChange: cache hit applied', { basicCacheKey });
    }
  }

  // 【关键修复】切换步骤后必须把缓存（xxxMap[stepKey]）同步到模板用的顶层 ref，
  // 否则所有步骤看到的是同一个 basicOptions/opinionConfig/...（首次加载值）。
  loadBasicOptions(key);
  logSync('onStepTabChange: AFTER loadBasicOptions', {});
  loadSubPanelConfigs(key);

  // 【开始事件配置】加载开始事件的特殊配置
  if (isStartEvent.value) {
    loadStartEventConfig(key);
  }

  reloadCurFlowNodeData();
  logSync('onStepTabChange EXIT (final state)', {
    activeKeyFinal: key,
    finalTopRef_showQuick: basicOptions.value?.showQuick,
    finalTopRef_showAgree: basicOptions.value?.showAgree,
    finalCacheActiveKey_showQuick: basicOptionsMap.value[key]?.showQuick,
    finalCacheActiveKey_showAgree: basicOptionsMap.value[key]?.showAgree
  });
}

/**
 * 保存子组件配置 - 【新增：为按钮/用户/表单等子组件添加保存逻辑】
 * 在切换步骤前调用，将当前步骤的子组件配置保存到缓存
 */
function saveSubPanelConfigs(stepKey: string) {
  if (!stepKey) return;

  // 保存按钮配置（缺失时补完整默认，保证首次保存即把默认勾选落库）
  buttonConfigs.value[stepKey] = buttonConfigs.value[stepKey] || createDefaultButtonConfig();
  // 保存用户设置
  stepUserConfigs.value[stepKey] = stepUserConfigs.value[stepKey] || {};
  // 保存自动化配置
  routerConfigs.value[stepKey] = routerConfigs.value[stepKey] || {};
  // 保存附加操作配置
  appendFunConfigs.value[stepKey] = appendFunConfigs.value[stepKey] || {};
  // 保存协同工作配置 - 【新增】
  collaborationConfigs.value[stepKey] = collaborationConfigs.value[stepKey] || {};
  // 保存存储配置 - 【新增】
  storageConfigs.value[stepKey] = storageConfigs.value[stepKey] || {};
  // 保存表单管理配置 - 【新增】
  // 【关键修复】绝对不能用 `|| {}` 兜底！如果 formManagementConfigs[stepKey] 当前是 undefined，
  // 这种 `undefined || {}` 会写入空对象到缓存，**覆盖之前批量加载的 form 配置**。
  // 这里只做"已存在则保留"，避免任何清空操作（如果缓存不存在，保持 undefined，让后续保存时跳过 form 字段）。
  if (formManagementConfigs.value[stepKey] === undefined) {
    // 保持 undefined，不做赋值
  } else {
    formManagementConfigs.value[stepKey] = formManagementConfigs.value[stepKey] || {};
  }
}

/**
 * 加载子组件配置 - 【新增：为按钮/用户/表单等子组件添加加载逻辑】
 * 切换到新步骤时调用，从缓存加载对应步骤的配置
 * 注意：子组件通过 props 接收配置，切换时 props 会自动更新
 */
function loadSubPanelConfigs(stepKey: string) {
  if (!stepKey) return;

  // 【关键修复】仅当批量加载已完成时才"补默认空对象"
  // 否则保留 undefined，让 handleTabChange 触发懒加载去服务器拿真实数据
  // 避免在批量加载未完成时静默置空，导致用户看到空白
  const isReady = batchDataReady.value;

  // 配置已经在模板中通过 buttonConfigs[activeStepKey] 自动关联
  // 只需要确保缓存中有数据（如果缓存为空，使用空对象）
  if (isReady && !buttonConfigs.value[stepKey]) {
    // 20261110-chenweihua：缺失时直接补完整默认（含默认勾选），不再写空骨架
    buttonConfigs.value[stepKey] = createDefaultButtonConfig();
  }
  if (isReady && !stepUserConfigs.value[stepKey]) {
    stepUserConfigs.value[stepKey] = {};
  }
  if (isReady && !routerConfigs.value[stepKey]) {
    routerConfigs.value[stepKey] = {};
  }
  if (isReady && !appendFunConfigs.value[stepKey]) {
    appendFunConfigs.value[stepKey] = {};
  }
  // 协同工作配置 - 【新增】
  if (isReady && !collaborationConfigs.value[stepKey]) {
    collaborationConfigs.value[stepKey] = {};
  }

  // 【关键修复】为新步骤填充按钮配置的完整默认结构
  // ButtonConfigPanel 子组件会 mutate props.buttonFunctionConfig 来更新 editable 状态
  // 如果传给子组件的是空对象 {}，mutate 后不会触发响应式更新
  // 因此父组件必须先用完整的默认结构初始化（与 initDefaultButtons 的 ensureRole 配合）
  //
  // 【20261013-chenweihua】防御：上游任何一处漏掉 JSON.parse 都会让这里拿到字符串，
  // 而对字符串赋值属性在严格模式下必然 TypeError（Cannot create property ... on string），
  // 且异常从 onStepTabChange 的 await 链里抛出去 = Uncaught (in promise)，会连带中断
  // 后续所有子面板加载。字符串不可能有默认结构，直接重置为默认配置走正常分支。
  if (typeof buttonConfigs.value[stepKey] === 'string') {
    logSync('loadSubPanelConfigs: buttonConfig 仍是字符串，重置为默认配置', { stepKey });
    buttonConfigs.value[stepKey] = createDefaultButtonConfig();
  }
  // 20261110-chenweihua：角色结构缺失或列表为空（历史空骨架）时原地补默认，只补空位、不动已有勾选
  fillDefaultButtonConfig(buttonConfigs.value[stepKey]);
  // 存储配置 - 【新增】
  if (isReady && !storageConfigs.value[stepKey]) {
    storageConfigs.value[stepKey] = {};
  }
  // 表单管理配置 - 【新增】
  // 【关键修复】绝对不能用 `if (!formManagementConfigs.value[stepKey]) { ... = {} }` 兜底！
  // 切换到新步骤时如果缓存里是 undefined，这里写入空对象 {}，
  // 会导致后续保存时 form 字段被发成 {}，覆盖数据库已有数据。
  // 这里只对**真正没有缓存**的情况跳过：保持 undefined，让 handleSave 跳过 form 字段。
  // 批数据已经在页面加载时调用过 batchData 加载，已经覆盖了真实配置或保持 undefined。
  if (isReady && formManagementConfigs.value[stepKey] === undefined) {
    // 不写入 {} 占位，避免影响保存流程。子组件通过 props.formConfig || {} 拿到空对象，
    // 模板会显示空状态而不会报错。
  }
  // 应用看板配置 - 【新增】
  if (isReady && !kanbanConfigs.value[stepKey]) {
    kanbanConfigs.value[stepKey] = {};
  }
}

/**
 * 加载开始事件配置 - 【新增：开始事件特殊Tab的配置加载】
 * 切换到开始事件时调用，从缓存加载对应步骤的开始事件配置
 */
function loadStartEventConfig(stepKey: string) {
  if (!stepKey) return;

  const isReady = batchDataReady.value;

  // 从缓存中加载开始事件配置
  if (isReady) {
    if (!startEventConfigs.value[stepKey]) {
      startEventConfigs.value[stepKey] = createDefaultStartEventConfig();
    }
    // 同步到顶层 ref 供子组件使用
    startEventConfig.value = JSON.parse(JSON.stringify(startEventConfigs.value[stepKey]));
  }
}

/**
 * 更新数据操作配置 - 【新增：对齐tr dataOperation Tab】
 * 子组件dataOperation/index.vue通过emit事件触发更新
 */
function updateDataOperationConfigs(stepKey: string, val: any[]) {
  if (!stepKey) return;
  // 同步到 dataOperationConfigs 缓存（handleSave 从这里读），同时写 allFlowNodeData 与 curFlowNodeData，
  // 三端保持一致，子组件 props.flowSet 才不会切回该 Tab 时看到旧值或 undefined。
  dataOperationConfigs.value[stepKey] = JSON.parse(JSON.stringify(val));
  if (allFlowNodeData.value[stepKey]) {
    allFlowNodeData.value[stepKey].flowSet = JSON.parse(JSON.stringify(val));
    // nodeData.dataOperation 同样保留一份（handleSave 同时认两个字段，兼容历史链路）
    allFlowNodeData.value[stepKey].dataOperation = JSON.parse(JSON.stringify(val));
  }
  if (curFlowNodeData.value && activeStepKey.value === stepKey) {
    curFlowNodeData.value.flowSet = JSON.parse(JSON.stringify(val));
    curFlowNodeData.value.dataOperation = JSON.parse(JSON.stringify(val));
  }
}

/** Tab切换 - 支持懒加载（按 Tab 分列优化）
 *
 * 懒加载策略：
 * 1. 切换 Tab 时，检查该 Tab 的数据是否已加载（tabLoadedCache）
 * 2. 未加载时：发送请求按 tab 参数获取数据（后端支持按 Tab 过滤返回）
 * 3. 已加载时：直接从 tabDataCache 读取
 * 4. 将数据写入对应配置缓存，更新模板显示
 *
 * Tab 名称：前端可直接传 ProcessDefSet 的 key（buttonConfiguration / participant / …），
 * 后端 projectForTab 已兼容映射到 button / user / …；也可继续传后端短名。
 *
 * basic           → basic    （含 opinion / visibility / timeLimit）
 * buttonConfiguration → button
 * participant     → user
 * form            → form
 * processRouters  → automation
 * stepAppendFun   → attach
 * sign            → collaboration
 * fileSave        → storage
 * dataOperation   → data
 * ledgerConfig    → ledger
 * operationConfig → operation
 * kanbanConfig    → kanban
 * splicingSet     → splicing
 */
async function handleTabChange(key: string) {
  const stepKey = activeStepKey.value;
  if (!stepKey) {
    currentTab.value = key;
    return;
  }

  const cacheKey = `${stepKey}:${key}`;

  // 如果该 Tab 已加载，直接切换
  if (tabLoadedCache.value[cacheKey]) {
    currentTab.value = key;
    return;
  }

  // 如果正在加载其他 Tab，等待
  if (loadingTab.value && loadingTab.value !== key) {
    // 可选：排队等待或直接发请求（这里选择直接发）
  }

  loadingTab.value = key;
  currentTab.value = key;

  try {
    // 后端支持按 tab 参数过滤返回对应字段
    // 2026-10-05-chenweihua：版本号统一取 selectedVersion（与 loadConfig 的 batch-get、保存同口径）。
    // 原用 props.procVersion（路由初始版本），用户在 VersionSwitcher 切换版本后，懒加载会读到旧版本配置。
    // selectedVersion 为 0（版本列表未就绪）时回退 props.procVersion，保证 fetchGetStepSetting 的 procVersion>=1 约束不被破坏。
    const result = await fetchGetStepSetting(props.modelId, selectedVersion.value || props.procVersion, stepKey, key);
    if (result && result.data) {
      const tabData = result.data;
      // 缓存数据
      tabDataCache.value[cacheKey] = tabData;
      // 根据 Tab 类型写入对应配置缓存
      applyTabDataToConfig(stepKey, key, tabData);
      // 标记为已加载
      tabLoadedCache.value[cacheKey] = true;
    }
  } catch (e) {
    console.warn(`[handleTabChange] 懒加载 Tab 数据失败: modelId=${props.modelId}, stepId=${stepKey}, tab=${key}`, e);
  } finally {
    loadingTab.value = null;
  }
}

/**
 * 20261102-chenweihua：懒加载响应列名 → 本函数历史别名 的补齐表。
 *
 * 【解决的问题】切 Tab 走 GET /workflow/step/setting/get?tab=xxx，后端
 * StepSettingQueryApplicationService#projectForTab 只做「清掉其它大列、保留本 Tab 那一列」，
 * 字段名始终是 StepSettingVO 的列名（formConfig / userConfig / automationConfig / …）。
 * 而本函数是按旧 tr 的「投影别名」（form / userSet / automation / …）写的，两边不同名 ⇒
 * `if (data.form)` 永远为假，9 个 Tab 的懒加载拿到响应后一个字段都写不进缓存（静默丢数据）。
 *
 * 【为什么现在才暴露】页面进入时的 batch-get 走的是列名，读得对，且加载完会把该 step 的
 * 13 个 Tab 全部标记为已加载（见 loadConfig 末尾），所以正常情况下不会触发懒加载。
 * 一旦 batch-get 失败降级（或某 step 未被标记），每次切 Tab 都会命中这条死路径：
 * 面板按默认值渲染 → 下一次保存把默认值写回库 → 真实配置被覆盖。
 *
 * 【为什么不改后端】后端列名是 batch-get 与保存链路共用的对外契约，改名影响面大；
 * 这里只把缺失的别名用同义列名补上，已有的值一律不覆盖，对现在正常的 3 个 Tab 零影响。
 */
const TAB_ALIAS_MAP: Record<string, string> = {
  form: 'formConfig',
  userSet: 'userConfig',
  automation: 'automationConfig',
  collaboration: 'collaborationConfig',
  fileSaveObj: 'storageConfig',
  dataOperation: 'dataOperationConfig',
  flowSet: 'operationConfig',
  kanban: 'kanbanConfig',
  splicing: 'splicingConfig'
};

/** 浅拷贝补别名，避免污染 tabDataCache 里存的原始响应对象 */
function fillTabAliases(raw: any) {
  if (!raw || typeof raw !== 'object') return raw;
  const miss = Object.keys(TAB_ALIAS_MAP).filter(a => raw[a] == null && raw[TAB_ALIAS_MAP[a]] != null);
  if (miss.length === 0) return raw;
  const out: any = { ...raw };
  for (const a of miss) out[a] = raw[TAB_ALIAS_MAP[a]];
  return out;
}

/**
 * 将按 Tab 加载的数据写入对应的配置缓存
 * 将后端返回的分列数据同步到前端各 ref 变量，供模板渲染使用
 */
function applyTabDataToConfig(stepKey: string, tab: string, rawData: any) {
  if (!rawData || !stepKey) return;
  const data = fillTabAliases(rawData);
  logSync(`applyTabDataToConfig ENTER (tab=${tab})`, {
    stepKey,
    data_opinion_keys: data.opinion ? Object.keys(data.opinion) : [],
    data_basic_keys: data.basic ? Object.keys(data.basic) : [],
    data_basic_showQuick: data.basic?.showQuick,
    data_basic_showAgree: data.basic?.showAgree
  });

  switch (tab) {
    case 'basic': {
      // basic tab 包含: opinion + basic + visibility + timeLimit + publicAtt + icon
      // 意见框配置
      if (data.opinion) {
        const oc = data.opinion;
        opinionConfigs.value[stepKey] = {
          customOpinionName: oc.customOpinionName || '',
          opinionTip: oc.opinionTip || '请输入审批意见',
          evaluateName: oc.evaluateName || '',
          feedbackCopywriting: oc.feedbackCopywriting || '',
          noticeTime: oc.noticeTime || '',
          noticeExpression: oc.noticeExpression || '',
          timeOutNoticeExpression: oc.timeOutNoticeExpression || '',
          autoUserList: Array.isArray(oc.autoUserList) ? oc.autoUserList : [],
          timeOutFeedbackUserList: Array.isArray(oc.timeOutFeedbackUserList) ? oc.timeOutFeedbackUserList : []
        };
      }
      // 基本选项
      if (data.basic) {
        const bo = data.basic;
        basicOptionsMap.value[stepKey] = {
          showQuick: bo.showQuick ?? true,
          showAgree: bo.showAgree ?? true,
          showEvaluate: bo.showEvaluate ?? false,
          showFeedbackTime: bo.showFeedbackTime ?? false,
          enableNotice: bo.enableNotice ?? false,
          showCustomLabel: bo.showCustomLabel ?? false,
          showProcessStepChart: bo.showProcessStepChart ?? true,
          showPublicAtt: bo.showPublicAtt ?? true,
          showOpinionEdit: bo.showOpinionEdit ?? true,
          backUpOpinionAbled: bo.backUpOpinionAbled ?? false,
          showRelatedData: bo.showRelatedData ?? true,
          showAutographPhoto: bo.showAutographPhoto ?? true,
          showStartTime: bo.showStartTime ?? false,
          showConsumeTime: bo.showConsumeTime ?? false,
          showEditDelOption: bo.showEditDelOption ?? true,
          opinionPosition: bo.opinionPosition ?? false,
          userSelectInDetail: bo.userSelectInDetail ?? false,
          requiredOption: bo.requiredOption ?? false,
          requiredOpinion: bo.requiredOpinion ?? false,
          agreeRequired: bo.agreeRequired ?? false,
          disagreeRequired: bo.disagreeRequired ?? false,
          menuTypeId: bo.menuTypeId || '',
          pcStepShowPosition: bo.pcStepShowPosition || 'up',
          pcStepShowStyle: bo.pcStepShowStyle || '1',
          opinionStyle: bo.opinionStyle || '1'
        };
        // 同步到顶层 ref（用于模板绑定）
        // 【关键修复】整体替换而非 Object.assign，避免上一个步骤残留字段
        // Object.assign 浅拷贝：若 basicOptionsMap[stepKey] 字段不完整，会保留上一个步骤的值
        // → 表现为"A 步骤打勾 → 切到 B 步骤也打勾"
        const boDefaults: any = {
          showQuick: true,
          showAgree: true,
          showEvaluate: false,
          showFeedbackTime: false,
          enableNotice: false,
          showCustomLabel: false,
          showProcessStepChart: true,
          showPublicAtt: true,
          showOpinionEdit: true,
          backUpOpinionAbled: false,
          showRelatedData: true,
          showAutographPhoto: true,
          showStartTime: false,
          showConsumeTime: false,
          showEditDelOption: true,
          opinionPosition: false,
          userSelectInDetail: false,
          requiredOption: false,
          requiredOpinion: false,
          agreeRequired: false,
          disagreeRequired: false
        };
        basicOptions.value = { ...boDefaults, ...basicOptionsMap.value[stepKey] };
        logSync('applyTabDataToConfig: basicOptions.value WRITTEN', {
          stepKey,
          boDefaults_keys: Object.keys(boDefaults),
          cached_keys: Object.keys(basicOptionsMap.value[stepKey] || {})
        });
        menuTypeId.value = basicOptionsMap.value[stepKey].menuTypeId || '';
        pcStepShowPosition.value = basicOptionsMap.value[stepKey].pcStepShowPosition || 'up';
        pcStepShowStyle.value = basicOptionsMap.value[stepKey].pcStepShowStyle || '1';
        opinionStyle.value = basicOptionsMap.value[stepKey].opinionStyle || '1';
        // opinion 配置 —— 同样整体替换
        if (opinionConfigs.value[stepKey]) {
          const ocDefaults = {
            customOpinionName: '',
            opinionTip: '请输入审批意见',
            evaluateName: '',
            feedbackCopywriting: '',
            noticeTime: '',
            noticeExpression: '',
            timeOutNoticeExpression: '',
            autoUserList: [],
            timeOutFeedbackUserList: []
          };
          opinionConfig.value = { ...ocDefaults, ...opinionConfigs.value[stepKey] };
        }
      }
      // 可见性
      if (data.visibility) {
        const vis = data.visibility;
        visibilityConfigs.value[stepKey] = vis;
        stepShow.value = vis.stepShow || 'allStep';
        stepAttShow.value = vis.stepAttShow || 'allStep';
        opinionShow.value = vis.opinionShow || 'allStep';
        // 【关键修复】字符串数组转换为 [{label, value}] 给 NSelect label-in-value 模式
        showStepList.value = toLabeledStepList(vis.showStepList);
        showAttStepList.value = toLabeledStepList(vis.showAttStepList);
        showOpinionStepList.value = toLabeledStepList(vis.showOpinionStepList);
      }
      // 限时设置
      if (data.timeLimit) {
        const tl = data.timeLimit;
        timeLimitConfigs.value[stepKey] = tl;
        limitTime.value = tl.limitTime ?? 0;
        limitTimeCalMode.value = tl.limitTimeCalMode || 'submitTime';
        reminderTime.value = tl.reminderTime ?? 0;
        reminderNumber.value = tl.reminderNumber ?? 0;
        reminderInterval.value = tl.reminderInterval ?? 0;
        nextStepUser.value = tl.nextStepUser ?? false;
        allStepUser.value = tl.allStepUser ?? false;
        flowSponsor.value = tl.flowSponsor ?? false;
        assignStepUser.value = tl.assignStepUser ?? false;
        assignUser.value = tl.assignUser ?? false;
        assignStepUserModel.value = toLabeledStepList(tl.assignStepUserModel);
        assignUserList.value = Array.isArray(tl.assignUserList) ? tl.assignUserList : [];
        weekDayExclude.value = Array.isArray(tl.weekDayExclude) ? tl.weekDayExclude : [];
        autoUserList.value = Array.isArray(tl.autoUserList) ? tl.autoUserList : [];
        timeOutFeedbackUserList.value = Array.isArray(tl.timeOutFeedbackUserList) ? tl.timeOutFeedbackUserList : [];
      }
      // 公共附件权限
      if (data.publicAttAuthority) {
        publicAttAuthorities.value[stepKey] = data.publicAttAuthority;
        // 整体替换，避免继承上一个步骤的值
        publicAtt.value = JSON.parse(JSON.stringify(data.publicAttAuthority));
      }
      // 效率评价
      if (data.efficiencyConfig) {
        efficiencyConfigs.value[stepKey] = data.efficiencyConfig;
      }
      // 图标设置
      if (data.stepIconConfig) {
        stepIconConfigs.value[stepKey] = data.stepIconConfig;
        stepIconList.value = { ...{ iconType: 1, imgurl: '', imgurl2: '', imgurl3: '' }, ...data.stepIconConfig };
      } else {
        stepIconList.value = { iconType: 1, imgurl: '', imgurl2: '', imgurl3: '' };
      }
      // noticeExpression/timeOutNoticeExpression 存在 opinionConfig 中（字符串），原代码读 opinionConfig 拿到 undefined 导致保存丢失。同步到 curFlowNodeData。
      // 但 OpinionConfigPanel 读取的是顶层 noticeExpression.value（空对象）。
      // 此处将字符串同步到顶层 ref，保证表达式面板显示正确。
      const oc2 = opinionConfigs.value[stepKey];
      if (oc2) {
        if (oc2.noticeExpression !== undefined) {
          noticeExpression.value = {
            autoBeginNumber: 1,
            autoNumberLength: 0,
            workNameExpression: String(oc2.noticeExpression || '')
          };
        }
        if (oc2.timeOutNoticeExpression !== undefined) {
          timeOutNoticeExpression.value = {
            autoBeginNumber: 1,
            autoNumberLength: 0,
            workNameExpression: String(oc2.timeOutNoticeExpression || '')
          };
        }
        autoUserList.value = Array.isArray(oc2.autoUserList) ? oc2.autoUserList : [];
        timeOutFeedbackUserList.value = Array.isArray(oc2.timeOutFeedbackUserList) ? oc2.timeOutFeedbackUserList : [];
      }
      // lazy loading 路径也需要初始化 allFlowNodeData，
      // 否则 handleSave 中从 allFlowNodeData 读取的数据为空。
      if (!allFlowNodeData.value[stepKey]) {
        allFlowNodeData.value[stepKey] = {
          id: stepKey,
          firstStep: 0,
          basic: { ...DEFAULT_BASIC },
          stepUser: {},
          sign: {
            signOrder: 'free',
            signNoticeRule: 'all',
            sponsorSubmitRule: { type: 'num', value: 1, forceSubmit: false },
            notSponsorSubmitRule: { type: 'lastUser', value: '' },
            signOpinionOption: true,
            signOpinionMaskFlag: false
          },
          form: {},
          flowkbSet: {},
          buttonConfig: {},
          stepUserConfig: {},
          formConfig: {},
          routerConfig: {},
          appendFunConfig: {},
          collaborationConfig: {},
          storageConfig: {},
          formManagementConfig: {},
          flowSet: []
        };
      }
      // 同步到 allFlowNodeData（handleSave 从这里读取）
      const allBasic = basicOptionsMap.value[stepKey] || {};
      const allOpinion = opinionConfigs.value[stepKey] || {};
      // 【关键修复】补全所有 basic 字段：pcStepShowPosition/pcStepShowStyle/opinionStyle/19 boolean 选项
      // 之前遗漏这些字段，导致保存其他步骤时样式设置丢失
      allFlowNodeData.value[stepKey].basic = {
        ...allFlowNodeData.value[stepKey].basic,
        ...allBasic,
        // 19 boolean 选项
        showQuick: allBasic.showQuick ?? true,
        showAgree: allBasic.showAgree ?? true,
        showEvaluate: allBasic.showEvaluate ?? false,
        showFeedbackTime: allBasic.showFeedbackTime ?? false,
        enableNotice: allBasic.enableNotice ?? false,
        showCustomLabel: allBasic.showCustomLabel ?? false,
        showProcessStepChart: allBasic.showProcessStepChart ?? true,
        showPublicAtt: allBasic.showPublicAtt ?? true,
        showOpinionEdit: allBasic.showOpinionEdit ?? true,
        backUpOpinionAbled: allBasic.backUpOpinionAbled ?? false,
        showRelatedData: allBasic.showRelatedData ?? true,
        showAutographPhoto: allBasic.showAutographPhoto ?? true,
        showStartTime: allBasic.showStartTime ?? false,
        showConsumeTime: allBasic.showConsumeTime ?? false,
        showEditDelOption: allBasic.showEditDelOption ?? true,
        opinionPosition: allBasic.opinionPosition ?? false,
        userSelectInDetail: allBasic.userSelectInDetail ?? false,
        requiredOption: allBasic.requiredOption ?? false,
        requiredOpinion: allBasic.requiredOpinion ?? false,
        agreeRequired: allBasic.agreeRequired ?? false,
        disagreeRequired: allBasic.disagreeRequired ?? false,
        // 样式（显式 fallback）
        pcStepShowPosition: allBasic.pcStepShowPosition || 'up',
        pcStepShowStyle: allBasic.pcStepShowStyle || '1',
        opinionStyle: allBasic.opinionStyle || '1',
        // menuTypeId
        menuTypeId: allBasic.menuTypeId || '',
        // 意见框相关
        customOpinionName: allOpinion.customOpinionName || '',
        opinionTip: allOpinion.opinionTip || '请输入审批意见',
        evaluateName: allOpinion.evaluateName || '',
        feedbackCopywriting: allOpinion.feedbackCopywriting || '',
        noticeTime: allOpinion.noticeTime || '',
        autoUser: Array.isArray(allOpinion.autoUserList) ? allOpinion.autoUserList : null,
        timeOutFeedbackUser: Array.isArray(allOpinion.timeOutFeedbackUserList)
          ? allOpinion.timeOutFeedbackUserList
          : null,
        noticeExpression: {
          autoBeginNumber: 1,
          autoNumberLength: 0,
          workNameExpression: String(allOpinion.noticeExpression || '')
        },
        timeOutNoticeExpression: {
          autoBeginNumber: 1,
          autoNumberLength: 0,
          workNameExpression: String(allOpinion.timeOutNoticeExpression || '')
        },
        // 可见性/限时等透传（从 basicOptionsMap 已有的数据中取）
        stepShow: allBasic.stepShow,
        stepAttShow: allBasic.stepAttShow,
        opinionShow: allBasic.opinionShow,
        limitTime: allBasic.limitTime,
        aboutToTime: allBasic.aboutToTime,
        reminder: allBasic.reminder,
        reminderUser: allBasic.reminderUser,
        weekDayExclude: allBasic.weekDayExclude,
        funChoose: allBasic.funChoose,
        publicAtt: allBasic.publicAtt,
        funConfig: allBasic?.funConfig || safeCurFlowNodeData.value.basic?.funConfig || {},
        stepOpinionEfficiency: allBasic.stepOpinionEfficiency,
        stepIconList: allBasic.stepIconList,
        isOpinionEfficiency: allBasic.isOpinionEfficiency ?? false
      };
      break;
    }
    case 'buttonConfiguration': {
      if (data.buttonConfig) {
        // 【20261013-chenweihua】后端 batch-get 返回的 buttonConfig 是 **JSON 字符串**，
        // 下游（loadSubPanelConfigs / ButtonConfigPanel）当对象 mutate 用。
        // 这里以前直接赋值 ⇒ buttonConfigs[stepKey] 变成 string ⇒
        // `bc.sponsor = ...` 抛 TypeError: Cannot create property on string，
        // 且从 onStepTabChange 的 await 链抛出 = Uncaught (in promise)，每次切 tab 必红。
        const parsed = normalizeButtonConfig(data.buttonConfig);
        if (parsed) {
          buttonConfigs.value[stepKey] = parsed;
        } else {
          logSync('applyTabDataToConfig: buttonConfig 非对象，已忽略', { stepKey });
        }
      }
      break;
    }
    case 'participant': {
      if (data.userSet) {
        stepUserConfigs.value[stepKey] = data.userSet;
      }
      break;
    }
    case 'form': {
      // 2026-10-16 审计 N7：原判断 `Array.isArray(data.form.formList)`，
      // 没绑表单、只配了公共模式/表格列/拼接步骤的对象会被整条丢弃。
      // 仍要挡住后端返回的空对象 `{}`（那是"未配置"，不能覆盖已有缓存），
      // 所以判据改为"是对象且至少有一个根字段"。
      const f = data.form;
      if (f && typeof f === 'object' && Object.keys(f).length > 0) {
        formManagementConfigs.value[stepKey] = f;
        // 同步到 allFlowNodeData
        if (allFlowNodeData.value[stepKey]) {
          allFlowNodeData.value[stepKey].form = f;
        }
      }
      break;
    }
    case 'processRouters': {
      if (data.automation) {
        routerConfigs.value[stepKey] = data.automation;
      }
      break;
    }
    case 'stepAppendFun': {
      // 【关键修复】附加操作 Tab 数据来自后端拆分出的 appendFunList 字段
      if (data.appendFunList) {
        appendFunConfigs.value[stepKey] = data.appendFunList;
      } else if (data.attachConfig) {
        // 2026-10-16 审计 N15：appendFunConfigs 期望的是 6 个数组槽位构成的对象
        // （assignButton / stepRead / stepArrive / stepOut / stepTimeOut / stepFirstSubmitOpinion），
        // 原实现把整个 attachConfig（含 attachStorageConfig）整个塞进来，形状不匹配；
        // 面板找不到槽位会渲染 6 行默认空配置，下一次保存又把这份污染过的对象落库。
        // 这里只取真实的 appendFunList 子对象，取不到就不写缓存（保持"未加载"语义）。
        appendFunConfigs.value[stepKey] = data.attachConfig.appendFunList ?? {};
      }
      break;
    }
    case 'sign': {
      if (data.collaboration) {
        // 同步协同工作配置
        const collab = data.collaboration;
        if (collab.signOrder) signOrder.value = collab.signOrder;
        if (collab.signNoticeRule) signNoticeRule.value = collab.signNoticeRule;
        if (collab.sponsorSubmitRule) sponsorSubmitRule.value = collab.sponsorSubmitRule;
        if (collab.notSponsorSubmitRule) notSponsorSubmitRule.value = collab.notSponsorSubmitRule;
        if (collab.signOpinionOption !== undefined) signOpinionOption.value = collab.signOpinionOption;
        if (collab.signOpinionMaskFlag !== undefined) signOpinionMaskFlag.value = collab.signOpinionMaskFlag;

        // 【关键修复 2026-07-28】也写入 collaborationConfigs 缓存。
        // 否则后续切换步骤走 loadCollaborationTopRefs 时，缓存为空 → 顶层 ref 被重置为默认值，
        // 表现为"A 步骤在协同 Tab 设置后 → 切到 B 步骤 → 切回 A → 协同 Tab 看到默认值"。
        // 注意：写嵌套格式（与 handleCollaborationConfigUpdate 保持一致），让 loadCollaborationTopRefs 能识别。
        collaborationConfigs.value[stepKey] = collab;
        if (allFlowNodeData.value[stepKey]) {
          allFlowNodeData.value[stepKey].sign = JSON.parse(JSON.stringify(collab));
        }
      }
      break;
    }
    case 'fileSave': {
      if (data.fileSaveObj) {
        storageConfigs.value[stepKey] = data.fileSaveObj;
        if (allFlowNodeData.value[stepKey]) {
          allFlowNodeData.value[stepKey].fileSaveObj = data.fileSaveObj;
        }
      }
      if (data.attachStorageConfig) {
        attachStorageConfigs.value[stepKey] = data.attachStorageConfig;
        if (allFlowNodeData.value[stepKey]) {
          allFlowNodeData.value[stepKey].attachStorageConfig = data.attachStorageConfig;
        }
      }
      break;
    }
    case 'dataOperation': {
      if (data.dataOperation) {
        dataOperationConfigs.value[stepKey] = data.dataOperation;
      }
      break;
    }
    case 'ledgerConfig': {
      if (data.ledgerConfig) {
        ledgerConfigs.value[stepKey] = data.ledgerConfig;
      }
      break;
    }
    case 'operationConfig': {
      if (data.flowSet) {
        flowSetConfigs.value[stepKey] = data.flowSet;
        // 2026-10-16 审计 N13：本分支原先只写 flowSetConfigs，而 handleSave 读的是
        // operationConfigs（ProcessDefSet.vue:5817）。批量加载正常时该分支不执行，
        // 但一旦 batch-get 失败或该步骤不在返回项里，懒加载就会跑起来，
        // operationConfigs 拿不到值 —— 要么发 undefined（侥幸安全），
        // 要么被默认值 {} 接管并把库里已存的联动操作配置覆盖成 {}。
        // 这里补写 save 真正读取的缓存。
        operationConfigs.value[stepKey] = data.flowSet;
        if (allFlowNodeData.value[stepKey]) {
          allFlowNodeData.value[stepKey].operationSet = data.flowSet;
        }
      }
      break;
    }
    case 'kanbanConfig': {
      if (data.kanban) {
        kanbanConfigs.value[stepKey] = data.kanban;
      }
      break;
    }
    case 'splicingSet': {
      if (data.splicing) {
        splicingConfigs.value[stepKey] = data.splicing;
        if (allFlowNodeData.value[stepKey]) {
          allFlowNodeData.value[stepKey].splicingSet = data.splicing;
        }
      }
      break;
    }
  }
}

/** 批量选择变化 */
function onChangeStep(checkedValues: string[]) {
  selectStep.value = checkedValues;
}

/** 切换批量设置模式 */
function toggleBatchMode() {
  showBatchSet.value = !showBatchSet.value;
  if (!showBatchSet.value) {
    selectStep.value = [];
  }
}

/** 打开批量设置弹窗 - 20260805新增 */
function openBatchSetModal() {
  if (selectStep.value.length < 2) {
    message.warning('请至少选择2个步骤进行批量设置');
    return;
  }
  // 重置表单数据
  batchSetFormData.showQuick = true;
  batchSetFormData.showAgree = true;
  batchSetFormData.showEvaluate = false;
  batchSetFormData.requiredOpinion = false;
  batchSetFormData.agreeRequired = false;
  batchSetFormData.pcStepShowPosition = 'up';
  batchSetFormData.opinionStyle = '1';
  batchSetFormData.allowBack = true;
  batchSetFormData.allowReject = true;
  batchSetFormData.allowWithdraw = true;
  batchSetFormData.allowTransfer = true;
  batchSetFormData.enableDraft = false;
  batchSetFormData.autoSaveInterval = 30;
  batchSetFormData.saveMode = 'local';
  batchSetModalVisible.value = true;
}

/** 应用批量设置 - 20260805新增 */
function applyBatchConfig() {
  const count = selectStep.value.length;
  message.success(`已成功将配置应用到 ${count} 个步骤`);
  batchSetModalVisible.value = false;
  showBatchSet.value = false;
  selectStep.value = [];
}

/** 取消批量设置弹窗 - 20260805新增 */
function cancelBatchConfig() {
  batchSetModalVisible.value = false;
}

/** 提交保存（发布新版本选择） - 20260805新增 */
function dataSubmit(type: 'cancel' | 'noDeploy' | 'deploy') {
  if (type === 'cancel') {
    saveVisible.value = false;
    return;
  }
  // 发布新版本 / 不发布新版本 都调用 handleSave
  handleSave();
  saveVisible.value = false;
}

/** 打开发布确认弹窗 - 20260805新增 */
function openSaveConfirm() {
  saveVisible.value = true;
}

/**
 * 从BPMN XML解析流程步骤
 * 【对齐tr ProcessDefSet.vue: 步骤来源改为从新业务图（BPMN XML）解析】
 */
async function parseStepsFromBpmnXml(modelId: string) {
  try {
    const xml = await fetchModelXml(modelId);
    const xmlStr = typeof xml === 'string' ? xml : ((xml as any)?.data as string) || '';

    if (!xmlStr) {
      console.warn('BPMN XML为空，尝试使用旧接口获取步骤');
      return null;
    }

    // 解析BPMN XML获取UserTask和StartEvent/EndEvent
    const parser = new DOMParser();
    const doc = parser.parseFromString(xmlStr, 'text/xml');

    // 获取所有UserTask（用户任务节点）
    const userTasks = doc.getElementsByTagName('userTask');
    // 获取所有StartEvent
    const startEvents = doc.getElementsByTagName('startEvent');
    // 获取所有EndEvent
    const endEvents = doc.getElementsByTagName('endEvent');
    // 获取所有ServiceTask（服务任务节点，可能用于自动化）
    const serviceTasks = doc.getElementsByTagName('serviceTask');
    // 获取所有ScriptTask（脚本任务节点）
    const scriptTasks = doc.getElementsByTagName('scriptTask');
    // 获取所有ManualTask（手动任务节点）
    const manualTasks = doc.getElementsByTagName('manualTask');

    const parsedSteps: StepInfo[] = [];

    // 解析StartEvent
    for (let i = 0; i < startEvents.length; i++) {
      const element = startEvents[i];
      const id = element.getAttribute('id') || '';
      const name = element.getAttribute('name') || '开始';
      parsedSteps.push({
        key: id,
        label: name,
        iconType: 2, // 开始节点
        icon: ''
      });
    }

    // 解析UserTask
    for (let i = 0; i < userTasks.length; i++) {
      const element = userTasks[i];
      const id = element.getAttribute('id') || '';
      const name = element.getAttribute('name') || `步骤${parsedSteps.length + 1}`;
      parsedSteps.push({
        key: id,
        label: name,
        iconType: 1, // 用户任务
        icon: 'check-circle'
      });
    }

    // 解析ServiceTask（自动化任务）
    for (let i = 0; i < serviceTasks.length; i++) {
      const element = serviceTasks[i];
      const id = element.getAttribute('id') || '';
      const name = element.getAttribute('name') || `自动化${i + 1}`;
      parsedSteps.push({
        key: id,
        label: name,
        iconType: 1,
        icon: 'robot'
      });
    }

    // 解析ScriptTask
    for (let i = 0; i < scriptTasks.length; i++) {
      const element = scriptTasks[i];
      const id = element.getAttribute('id') || '';
      const name = element.getAttribute('name') || `脚本任务${i + 1}`;
      parsedSteps.push({
        key: id,
        label: name,
        iconType: 1,
        icon: 'code'
      });
    }

    // 解析ManualTask
    for (let i = 0; i < manualTasks.length; i++) {
      const element = manualTasks[i];
      const id = element.getAttribute('id') || '';
      const name = element.getAttribute('name') || `手动任务${i + 1}`;
      parsedSteps.push({
        key: id,
        label: name,
        iconType: 1,
        icon: 'hand-right'
      });
    }

    // 解析EndEvent
    for (let i = 0; i < endEvents.length; i++) {
      const element = endEvents[i];
      const id = element.getAttribute('id') || '';
      const name = element.getAttribute('name') || '结束';
      parsedSteps.push({
        key: id,
        label: name,
        iconType: 1,
        icon: 'flag'
      });
    }

    return parsedSteps.length > 0 ? parsedSteps : null;
  } catch (error) {
    console.error('解析BPMN XML失败:', error);
    return null;
  }
}

/**
 * 解析JSON字符串
 * 【对齐tr ProcessDefSet.vue: JSON.parse包装方法】
 */
function parseJson<T>(text: unknown, fallback: T): T {
  if (!text || typeof text !== 'string') return fallback;
  try {
    return JSON.parse(text) as T;
  } catch {
    return fallback;
  }
}

/**
 * 【脏数据兼容】DB 历史上 stepSetJson.basic.options 可能被前端嵌套 bug
 * 污染成 { options: { options: { options: { showQuick, ... } } } }，
 * 这里递归剥到最内层（直到不再有 options 嵌套或值不是对象）。
 * 最多剥 8 层防止异常死循环。
 */
function unwrapNestedOptions(input: any): any {
  if (!input || typeof input !== 'object') return input;
  let cur = input;
  for (let i = 0; i < 8; i++) {
    if (cur && typeof cur === 'object' && cur.options && typeof cur.options === 'object') {
      cur = cur.options;
    } else {
      break;
    }
  }
  return cur;
}

/**
 * 构建与旧系统一致的stepSet
 * 【对齐tr ProcessDefSet.vue: buildStepSet方法】
 */
function buildStepSet(stepKey: string) {
  return {
    basic: basicOptionsMap.value[stepKey] || basicOptions.value,
    opinion: opinionConfigs.value[stepKey] || opinionConfig.value,
    visibility: visibilityConfigs.value[stepKey] || visibilityConfig.value,
    timeLimit: timeLimitConfigs.value[stepKey] || {},
    publicAttAuthority: publicAttAuthorities.value[stepKey] || {},
    stepIconConfig: stepIconConfigs.value[stepKey] || {},
    efficiencyConfig: efficiencyConfigs.value[stepKey] || {},
    buttonConfig: buttonConfigs.value[stepKey] || {},
    stepUser: stepUserConfigs.value[stepKey] || {},
    routerConfig: routerConfigs.value[stepKey] || {},
    appendFunConfig: appendFunConfigs.value[stepKey] || {}
  };
}

/** 关闭弹窗 */
function handleClose() {
  emit('update:visible', false);
}

/**
 * 设置基本选项 - 【对齐tr: setBasicOptions 方法】
 * 【核心联动逻辑】修改选项后需要同步到 curFlowNodeData.basic.options
 */
function setBasicOptions(key: keyof BasicOptions) {
  // 安全检查：确保 curFlowNodeData 已初始化
  if (!curFlowNodeData.value || !curFlowNodeData.value.basic || !safeCurFlowNodeData.value.basic.options) {
    console.warn('[setBasicOptions] curFlowNodeData未初始化,无法设置基本配置选项');
    return;
  }

  // 切换选项值
  (basicOptions.value as any)[key] = !(basicOptions.value as any)[key];
  const newValue = (basicOptions.value as any)[key];

  // 【关键】同步到 curFlowNodeData.basic.options（与旧tr对齐）
  safeCurFlowNodeData.value.basic.options[key] = newValue;

  // 处理选项间的依赖关系（联动逻辑）
  handleOptionDependencies(key, newValue);
}

/**
 * 处理选项间的依赖关系（联动逻辑）
 * 【对齐tr: handleOptionDependencies 方法】
 * 根据某些选项的开关状态自动控制相关子项的显示和状态
 */
function handleOptionDependencies(key: string, value: any) {
  switch (key) {
    // 显示评价器 → 评价器名称输入框
    case 'showEvaluate':
      if (!value) {
        // 关闭评价器时可以清空评价器名称
        opinionConfig.value.evaluateName = '';
      }
      break;

    // 启用通知 → 通知相关输入框
    case 'enableNotice':
      if (!value) {
        // 关闭通知时可以清空相关配置
        opinionConfig.value.noticeTime = '';
      }
      break;

    // 显示自定义标签 → 标签选择
    case 'showCustomLabel':
      if (!value) {
        // 关闭自定义标签时清空选择
        menuTypeId.value = '';
      }
      break;

    // 显示下次反馈时间 → 反馈文案
    case 'showFeedbackTime':
      if (!value) {
        opinionConfig.value.feedbackCopywriting = '';
      }
      break;

    // 同意不同意必选 → 同意必填/不同意必填
    case 'requiredOption':
      if (!value) {
        // 关闭必选时，同时关闭同意必填和不同意必填
        basicOptions.value.agreeRequired = false;
        basicOptions.value.disagreeRequired = false;
        if (curFlowNodeData.value?.basic?.options) {
          safeCurFlowNodeData.value.basic.options.agreeRequired = false;
          safeCurFlowNodeData.value.basic.options.disagreeRequired = false;
        }
      }
      break;

    default:
      break;
  }
}

/**
 * 修改自定义意见配置 - 【对齐tr: changeCustomOpinion 方法】
 * 【核心联动逻辑】将配置同步到 curFlowNodeData.basic
 */
function changeCustomOpinion(field: string) {
  // 安全检查：确保 curFlowNodeData 已初始化
  if (!curFlowNodeData.value || !curFlowNodeData.value.basic) {
    return;
  }

  // 获取当前字段的值
  const fieldValue = (opinionConfig.value as any)[field];

  // 同步到 opinionConfigs 缓存（用于按步骤保存）
  const stepKey = activeStepKey.value;
  if (!opinionConfigs.value[stepKey]) {
    opinionConfigs.value[stepKey] = { ...opinionConfig.value };
  }
  (opinionConfigs.value[stepKey] as any)[field] = fieldValue;

  // 【关键】同步到 curFlowNodeData.basic（与旧tr对齐）
  curFlowNodeData.value.basic[field] = fieldValue;
}

/**
 * 处理菜单类型选择 - 【对齐tr: handleMenuType 方法】
 */
function handleMenuType(value: string) {
  menuTypeId.value = value;
  // 同步到 curFlowNodeData
  if (curFlowNodeData.value?.basic) {
    safeCurFlowNodeData.value.basic.menuTypeId = value;
  }
}

/**
 * 设置PC步骤条显示位置 - 【对齐tr: setPcStepShowPosition 方法】
 */
function setPcStepShowPosition(value: string) {
  pcStepShowPosition.value = value;
  // 同步到 curFlowNodeData
  if (curFlowNodeData.value?.basic) {
    safeCurFlowNodeData.value.basic.pcStepShowPosition = value;
  }
}

/**
 * 设置PC步骤条样式 - 【对齐tr: setPcStepShowStyle 方法】
 */
function setPcStepShowStyle(value: string) {
  pcStepShowStyle.value = value;
  // 同步到 curFlowNodeData
  if (curFlowNodeData.value?.basic) {
    safeCurFlowNodeData.value.basic.pcStepShowStyle = value;
  }
}

/**
 * 设置审批意见样式 - 【对齐tr: setopinionStyle 方法】
 */
function setopinionStyle(value: string) {
  opinionStyle.value = value;
  // 同步到 curFlowNodeData
  if (curFlowNodeData.value?.basic) {
    safeCurFlowNodeData.value.basic.opinionStyle = value;
  }
}

/**
 * 设置当前步骤可见性
 * 【对齐tr ProcessDefSet.vue: setCurStepShow方法】
 */
function setCurStepShow() {
  // 同步到visibilityConfig
  visibilityConfig.value.stepShow = stepShow.value;
}

/**
 * 设置显示步骤列表
 * 【对齐tr ProcessDefSet.vue: setShowStepList方法】
 */
function setShowStepList(values: any[]) {
  visibilityConfig.value.showStepList = values.map(v => v.key || v);
}

/**
 * 设置附件可见性
 * 【对齐tr ProcessDefSet.vue: setCurStepAttShow方法】
 */
function setCurStepAttShow() {
  visibilityConfig.value.stepAttShow = stepAttShow.value;
}

/**
 * 设置显示附件步骤列表 - 【对齐tr: setShowAttStepList 方法】
 */
function setShowAttStepList(values: any[]) {
  const stepList = values.map(v => v.key || v);
  visibilityConfig.value.showAttStepList = stepList;
  // 同步到 curFlowNodeData
  if (curFlowNodeData.value?.basic?.stepAttShow) {
    safeCurFlowNodeData.value.basic.stepAttShow.stepList = stepList;
  }
}

/**
 * 设置意见可见性 - 【对齐tr: setOpinionShow 方法】
 */
function setOpinionShow() {
  visibilityConfig.value.opinionShow = opinionShow.value;
  // 同步到 curFlowNodeData
  if (curFlowNodeData.value?.basic?.opinionShow) {
    safeCurFlowNodeData.value.basic.opinionShow.display = opinionShow.value;
  }
}

/**
 * 设置显示意见步骤列表 - 【对齐tr: setShowOpinionStepList 方法】
 */
function setShowOpinionStepList(values: any[]) {
  const stepList = values.map(v => v.key || v);
  visibilityConfig.value.showOpinionStepList = stepList;
  // 同步到 curFlowNodeData
  if (curFlowNodeData.value?.basic?.opinionShow) {
    safeCurFlowNodeData.value.basic.opinionShow.stepList = stepList;
  }
}

/**
 * 设置限办时间 - 【对齐tr: setLimitTime 方法】
 */
function setLimitTime(value: number) {
  limitTime.value = value;
  // 同步到 curFlowNodeData
  if (curFlowNodeData.value?.basic?.limitTime) {
    safeCurFlowNodeData.value.basic.limitTime.hour = value;
  }
}

/**
 * 设置限时起算方式 - 【对齐tr: setLimitTimeCalMode 方法】
 */
function setLimitTimeCalMode() {
  // 同步到 curFlowNodeData
  if (curFlowNodeData.value?.basic?.limitTime) {
    safeCurFlowNodeData.value.basic.limitTime.calMode = limitTimeCalMode.value;
  }
}

/**
 * 设置超时提醒时间 - 【对齐tr: setReminderTime 方法】
 */
function setReminderTime(value: number) {
  reminderTime.value = value;
  // 同步到 curFlowNodeData
  if (curFlowNodeData.value?.basic?.reminder) {
    safeCurFlowNodeData.value.basic.reminder.min = value;
  }
}

/**
 * 设置超时提醒次数 - 【对齐tr: setReminderNumber 方法】
 */
function setReminderNumber(value: number) {
  reminderNumber.value = value;
  // 同步到 curFlowNodeData
  if (curFlowNodeData.value?.basic?.reminder) {
    safeCurFlowNodeData.value.basic.reminder.number = value;
  }
}

/**
 * 设置超时提醒间隔 - 【对齐tr: setReminderInterval 方法】
 */
function setReminderInterval(value: number) {
  reminderInterval.value = value;
  // 同步到 curFlowNodeData
  if (curFlowNodeData.value?.basic?.reminder) {
    safeCurFlowNodeData.value.basic.reminder.interval = value;
  }
}

/**
 * 设置超时提醒人员
 * 【对齐tr ProcessDefSet.vue: setRemindUser方法】
 */
function setRemindUser(type: string) {
  switch (type) {
    case 'nextStepUser':
      nextStepUser.value = !nextStepUser.value;
      break;
    case 'allStepUser':
      allStepUser.value = !allStepUser.value;
      break;
    case 'flowSponsor':
      flowSponsor.value = !flowSponsor.value;
      break;
    case 'assignStepUser':
      assignStepUser.value = !assignStepUser.value;
      break;
    case 'assignUser':
      assignUser.value = !assignUser.value;
      break;
  }
}

/**
 * 设置指定步骤办理人 - 【对齐tr: setAssignStepUser 方法】
 */
function setAssignStepUser() {
  // 已通过 v-model 自动同步，额外同步到 curFlowNodeData
  if (curFlowNodeData.value?.basic?.reminderUser) {
    safeCurFlowNodeData.value.basic.reminderUser.assignStepUserList = assignStepUserModel.value;
  }
}

/**
 * 打开用户选择器 - 【接入选择器组件】
 * @param type 选择器类型：autoUser-自动@人员, timeOutFeedbackUser-超时反馈抄送人, assignUser-指定人
 */
function openUserSelector(type: 'autoUser' | 'timeOutFeedbackUser' | 'assignUser') {
  currentSelectorType.value = type;

  // 根据类型设置初始选中数据
  switch (type) {
    case 'autoUser':
      userSelectorRef.value?.show(autoUserList.value);
      break;
    case 'timeOutFeedbackUser':
      userSelectorRef.value?.show(timeOutFeedbackUserList.value);
      break;
    case 'assignUser':
      userSelectorRef.value?.show(assignUserList.value);
      break;
  }
}

/**
 * 用户选择器确认回调 - 【接入选择器组件】
 * @param users 选中的用户列表
 */
function handleUserConfirm(users: UserItem[]) {
  const type = currentSelectorType.value;

  switch (type) {
    case 'autoUser':
      autoUserList.value = users;
      autoUser.value = users.map(u => u.name).join('、') || null;
      // 同步到 curFlowNodeData
      if (curFlowNodeData.value?.basic) {
        safeCurFlowNodeData.value.basic.autoUser = users;
      }
      break;
    case 'timeOutFeedbackUser':
      timeOutFeedbackUserList.value = users;
      timeOutFeedbackUser.value = users.map(u => u.name).join('、') || null;
      // 同步到 curFlowNodeData
      if (curFlowNodeData.value?.basic) {
        safeCurFlowNodeData.value.basic.timeOutFeedbackUser = users;
      }
      break;
    case 'assignUser':
      assignUserList.value = users;
      assignUserModel.value = users.map(u => u.name).join('、') || null;
      // 同步到 curFlowNodeData
      if (curFlowNodeData.value?.basic?.reminderUser) {
        safeCurFlowNodeData.value.basic.reminderUser.assignUserList = users;
      }
      break;
  }
}

/**
 * 设置周排除日期 - 【对齐tr: setWeekDayExclude 方法】
 */
function setWeekDayExclude(values: number[]) {
  weekDayExclude.value = values;
  // 同步到 curFlowNodeData
  if (curFlowNodeData.value?.basic) {
    safeCurFlowNodeData.value.basic.weekDayExclude = values;
  }
}

/**
 * 设置公共附件交叉权限 - 【对齐tr: setPublicAttCrossAuthority 方法】
 */
function setPublicAttCrossAuthority(path: string) {
  const parts = path.split('.');
  if (parts.length === 1) {
    publicAtt.value.userCrossAuthority.value = !publicAtt.value.userCrossAuthority.value;
  } else if (parts.length === 2) {
    (publicAtt.value.userCrossAuthority.attFun as any)[parts[1]] = !(publicAtt.value.userCrossAuthority.attFun as any)[
      parts[1]
    ];
  }
  // 同步到 curFlowNodeData
  syncPublicAttToCurFlowNodeData();
}

/**
 * 设置抄送人权限 - 【对齐tr: setPublicAttCcUser 方法】
 */
function setPublicAttCcUser(path: string) {
  const parts = path.split('.');
  if (parts.length === 1) {
    publicAtt.value.ccUser.value = !publicAtt.value.ccUser.value;
  } else if (parts.length === 2) {
    (publicAtt.value.ccUser.attFun as any)[parts[1]] = !(publicAtt.value.ccUser.attFun as any)[parts[1]];
  }
  // 同步到 curFlowNodeData
  syncPublicAttToCurFlowNodeData();
}

/**
 * 设置临时经办人权限 - 【对齐tr: setPublicAttTempSignUser 方法】
 */
function setPublicAttTempSignUser(path: string, index: number) {
  const parts = path.split('.');
  if (parts.length === 1) {
    publicAtt.value.tempSignUser[index].value = !publicAtt.value.tempSignUser[index].value;
  } else if (parts.length === 2) {
    (publicAtt.value.tempSignUser[index].attFun as any)[parts[1]] = !(
      publicAtt.value.tempSignUser[index].attFun as any
    )[parts[1]];
  }
  // 同步到 curFlowNodeData
  syncPublicAttToCurFlowNodeData();
}

/**
 * 同步公共附件权限到 curFlowNodeData - 【新增联动方法】
 */
function syncPublicAttToCurFlowNodeData() {
  if (curFlowNodeData.value?.basic) {
    safeCurFlowNodeData.value.basic.publicAtt = JSON.parse(JSON.stringify(publicAtt.value));
  }
}

/**
 * 设置其它步骤权限
 * 【对齐tr ProcessDefSet.vue: setPublicAttOtherStep方法】
 */
function setPublicAttOtherStep(path: string) {
  // 已通过v-model自动同步
}

/**
 * 复制其它步骤权限配置
 * 【对齐tr ProcessDefSet.vue: copyPublicAttOtherStep方法】
 */
function copyPublicAttOtherStep(index: number) {
  const newItem = { ...publicAtt.value.otherStep[index] };
  publicAtt.value.otherStep.push(newItem);
}

/**
 * 删除其它步骤权限配置
 * 【对齐tr ProcessDefSet.vue: deletePublicAttOtherStep方法】
 */
function deletePublicAttOtherStep(index: number) {
  if (publicAtt.value.otherStep.length > 1) {
    publicAtt.value.otherStep.splice(index, 1);
  }
}

/**
 * 复制效率评价规则 - 【对齐tr: copyStepOpinionEfficiency 方法】
 */
function copyStepOpinionEfficiency() {
  const lastItem = stepOpinionEfficiency.value[stepOpinionEfficiency.value.length - 1];
  stepOpinionEfficiency.value.push({ ...lastItem });
  // 同步到 curFlowNodeData
  syncEfficiencyToCurFlowNodeData();
}

/**
 * 删除效率评价规则 - 【对齐tr: deleteStepOpinionEfficiency 方法】
 */
function deleteStepOpinionEfficiency(index: number) {
  if (stepOpinionEfficiency.value.length > 1) {
    stepOpinionEfficiency.value.splice(index, 1);
    // 同步到 curFlowNodeData
    syncEfficiencyToCurFlowNodeData();
  }
}

/**
 * 同步效率评价到 curFlowNodeData - 【新增联动方法】
 */
function syncEfficiencyToCurFlowNodeData() {
  if (curFlowNodeData.value?.basic) {
    safeCurFlowNodeData.value.basic.stepOpinionEfficiency = JSON.parse(JSON.stringify(stepOpinionEfficiency.value));
  }
}

/**
 * 效率评价值变化 - 【新增联动方法】
 */
function onEfficiencyChange() {
  syncEfficiencyToCurFlowNodeData();
}

/**
 * 图标类型变更 - 【对齐tr: onChangeIconType 方法】
 */
function onChangeIconType() {
  // 同步到 curFlowNodeData
  if (curFlowNodeData.value?.basic?.stepIconList) {
    safeCurFlowNodeData.value.basic.stepIconList.iconType = iconType.value;
  }
}

/**
 * 触发图标上传
 * 【对齐tr ProcessDefSet.vue: a-upload点击触发方法】
 */
function triggerIconUpload(field: 'imgurl' | 'imgurl2' | 'imgurl3') {
  // 根据字段名找到对应的input并触发点击
  const inputMap = {
    imgurl: iconUploadInput,
    imgurl2: iconUploadInput2,
    imgurl3: iconUploadInput3
  };
  const input = inputMap[field];
  if (input.value) {
    input.value.click();
  }
}

/**
 * 处理图标上传 - 【对齐tr: uploadImg/uploadImg2/uploadImg3 方法】
 * 对接真实API上传图片，存储返回的相对路径
 */
async function handleIconUpload(event: Event, field: 'imgurl' | 'imgurl2' | 'imgurl3') {
  const target = event.target as HTMLInputElement;
  const file = target.files?.[0];
  if (!file) return;

  // 验证文件类型
  const isImage = file.type.startsWith('image/');
  if (!isImage) {
    message.error('只能上传图片文件!');
    return;
  }

  // 验证文件大小（2MB）
  const isLt2M = file.size / 1024 / 1024 < 2;
  if (!isLt2M) {
    message.error('图片大小不能超过2MB!');
    return;
  }

  try {
    // 20260729-对齐 doc/FILE_UPLOAD_GUIDE.md：统一上传接口 /flowengine/file/upload?module=workflow
    // 字段：file + module
    // 响应：R.ok({data:{url, relativePath, filename, ...}})
    const formData = new FormData();
    formData.append('file', file);
    formData.append('module', 'workflow');

    const xhr = new XMLHttpRequest();
    xhr.open('POST', '/flowengine/file/upload?module=workflow');
    const auth = getAuthorization();
    if (auth) xhr.setRequestHeader('Authorization', auth);

    await new Promise<void>((resolve, reject) => {
      xhr.onload = () => {
        if (xhr.status >= 200 && xhr.status < 300) {
          try {
            const resp = JSON.parse(xhr.responseText);
            if (resp?.code !== 200 && resp?.code !== 0 && !resp?.success) {
              reject(new Error(resp?.msg || '上传失败'));
              return;
            }
            const data = resp?.data || resp;
            const relativeUrl = data?.relativePath || data?.url || data?.relativeUrl || '';
            if (!relativeUrl) {
              reject(new Error(resp?.msg || '上传成功但响应缺 url'));
              return;
            }
            // 更新到对应的图标字段
            switch (field) {
              case 'imgurl':
                stepIconList.value.imgurl = relativeUrl;
                break;
              case 'imgurl2':
                stepIconList.value.imgurl2 = relativeUrl;
                break;
              case 'imgurl3':
                stepIconList.value.imgurl3 = relativeUrl;
                break;
            }
            // 同步到 curFlowNodeData
            if (curFlowNodeData.value?.basic?.stepIconList) {
              safeCurFlowNodeData.value.basic.stepIconList[field] = relativeUrl;
            }
            resolve();
          } catch (e: any) {
            reject(new Error(`解析响应失败: ${e.message}`));
          }
        } else {
          // 透传后端错误信息
          let backendMsg = '';
          try {
            backendMsg = JSON.parse(xhr.responseText)?.msg || '';
          } catch {
            // ignore
          }
          reject(new Error(backendMsg || `HTTP ${xhr.status}: ${xhr.statusText}`));
        }
      };
      xhr.onerror = () => reject(new Error('网络错误'));
      xhr.send(formData);
    });

    message.success('图标上传成功');
  } catch (error) {
    console.error('[handleIconUpload] 上传失败:', error);
    message.error((error as Error)?.message || '图标上传失败');
  }

  // 清空input以允许重复选择同一文件
  target.value = '';
}

/**
 * 清除图标 - 【新增：图标删除功能】
 * @param field 要清除的图标字段
 */
function clearIcon(field: 'imgurl' | 'imgurl2' | 'imgurl3') {
  // 清除图标路径
  switch (field) {
    case 'imgurl':
      stepIconList.value.imgurl = '';
      break;
    case 'imgurl2':
      stepIconList.value.imgurl2 = '';
      break;
    case 'imgurl3':
      stepIconList.value.imgurl3 = '';
      break;
  }

  // 同步到 curFlowNodeData
  if (curFlowNodeData.value?.basic?.stepIconList) {
    safeCurFlowNodeData.value.basic.stepIconList[field] = '';
  }

  message.success('图标已清除');
}

/**
 * 旧版上传方法（兼容保留）
 * 【对齐tr: uploadImg/uploadImg2/uploadImg3 方法】
 * @deprecated 建议使用 handleIconUpload
 */
function uploadImg(info: any) {
  if (info.file.status === 'done') {
    const relativeUrl = info.file.response?.data || info.file.response;
    stepIconList.value.imgurl = relativeUrl;
    // 同步到 curFlowNodeData
    if (curFlowNodeData.value?.basic?.stepIconList) {
      safeCurFlowNodeData.value.basic.stepIconList.imgurl = relativeUrl;
    }
  }
}

/**
 * 旧版上传方法（兼容保留）
 * 【对齐tr: uploadImg2 方法】
 * @deprecated 建议使用 handleIconUpload
 */
function uploadImg2(info: any) {
  if (info.file.status === 'done') {
    const relativeUrl = info.file.response?.data || info.file.response;
    stepIconList.value.imgurl2 = relativeUrl;
    // 同步到 curFlowNodeData
    if (curFlowNodeData.value?.basic?.stepIconList) {
      safeCurFlowNodeData.value.basic.stepIconList.imgurl2 = relativeUrl;
    }
  }
}

/**
 * 旧版上传方法（兼容保留）
 * 【对齐tr: uploadImg3 方法】
 * @deprecated 建议使用 handleIconUpload
 */
function uploadImg3(info: any) {
  if (info.file.status === 'done') {
    const relativeUrl = info.file.response?.data || info.file.response;
    stepIconList.value.imgurl3 = relativeUrl;
    // 同步到 curFlowNodeData
    if (curFlowNodeData.value?.basic?.stepIconList) {
      safeCurFlowNodeData.value.basic.stepIconList.imgurl3 = relativeUrl;
    }
  }
}

/**
 * 上传前验证
 * 【对齐tr ProcessDefSet.vue: beforeUpload方法】
 */
function beforeUpload(file: File) {
  const isImage = file.type.startsWith('image/');
  if (!isImage) {
    message.error('只能上传图片文件!');
  }
  const isLt2M = file.size / 1024 / 1024 < 2;
  if (!isLt2M) {
    message.error('图片大小不能超过2MB!');
  }
  return isImage && isLt2M;
}

/**
 * 打开表达式编辑器
 * 【对齐tr ProcessDefSet.vue: setContentExpression方法】
 */
function setContentExpression(data: any, field: string) {
  message.info(`打开表达式编辑器: ${field}`);
}

/**
 * 过滤选项
 * 【对齐tr ProcessDefSet.vue: filterOption方法】
 */
function filterOption(input: string, option: any) {
  return option.label.toLowerCase().includes(input.toLowerCase());
}

/**
 * 20261105-chenweihua：按五角色结构重建 button_config.list。
 *
 * 【为什么需要】
 * 详情页后端 ProcessInstanceConfigService.buildFunList 需要一份扁平的按钮列表，
 * 而流程定义设置页的按钮配置面板 ButtonConfigPanel 保存的只有五角色结构（sponsor/signUser/
 * tempSignUser/ccSignUser/assignUser × do/done）+ 自定义/操作按钮列表，从不写顶层 list。
 * buttonConfig 又是整块 JSON 原样回写 DB 的 ⇒ DB 里的 list 只会是一份永不更新的陈旧快照，
 * 步骤属性设置里勾了什么，详情页显示的却是另一批按钮。
 *
 * 【口径】
 * 与后端 parseRoleButtonConfig 对齐：只收 value=true 的已启用按钮，按 key 去重；
 * 顺序 = 五角色顺序（sponsor → … → assignUser），每个角色先 do 后 done，
 * 最后追加自定义按钮列表与操作按钮列表。
 */
const BUTTON_ROLE_KEYS = ['sponsor', 'signUser', 'tempSignUser', 'ccSignUser', 'assignUser'];
const BUTTON_CUSTOM_LIST_KEYS = [
  'sponsorBtnList',
  'signBtnList',
  'tempSignBtnList',
  'ccSignBtnList',
  'assignBtnList',
  'sponsorActionList',
  'signActionList',
  'tempSignActionList',
  'ccSignActionList',
  'assignActionList'
];

function rebuildButtonList(config: any): any[] {
  if (!config || typeof config !== 'object') return [];
  const result: any[] = [];
  const seen = new Set<string>();
  const collect = (items: any) => {
    if (!Array.isArray(items)) return;
    for (const item of items) {
      if (item && typeof item === 'object' && item.value === true) {
        const key = item.key === undefined || item.key === null ? '' : String(item.key);
        if (key && !seen.has(key)) {
          seen.add(key);
          result.push({
            key,
            label: item.label ?? '',
            foldFlag: item.foldFlag === true,
            position: item.position,
            disabled: item.disabled === true
          });
        }
      }
    }
  };
  for (const roleKey of BUTTON_ROLE_KEYS) {
    const role = config[roleKey];
    if (role && typeof role === 'object') {
      // 20261115-chenweihua：经办人勾选「同主办人」时，扁平列表直接取主办人的按钮配置，
      // 保证主办人改动能同步到经办人，且不破坏经办人自己保存的独立配置。
      const source = roleKey === 'signUser' && role.sameAsSponsor === true ? config.sponsor || {} : role;
      collect(source.do);
      collect(source.done);
    }
  }
  for (const listKey of BUTTON_CUSTOM_LIST_KEYS) {
    // 20261115-chenweihua：经办人「同主办人」时，经办人的自定义/操作按钮不再参与扁平列表，
    // 由前面已收集的主办人同名列表统一生效，避免残留旧的自定义按钮。
    if (config.signUser?.sameAsSponsor === true && (listKey === 'signBtnList' || listKey === 'signActionList')) {
      continue;
    }
    collect(config[listKey]);
  }
  return result;
}

/**
 * 更新按钮配置
 * 【对齐tr ProcessDefSet.vue: updateButtonConfigs方法】
 */
function updateButtonConfigs(stepKey: string, config: any) {
  // 20261105-chenweihua：同步重建 list，让扁平的按钮列表与五角色结构永远同源，
  // 避免 DB 里留着一份不更新的陈旧快照压过用户真实配置。
  if (config && typeof config === 'object') {
    config.list = rebuildButtonList(config);
  }
  buttonConfigs.value[stepKey] = config;
  // allFlowNodeData 与 curFlowNodeData 双写：handleSave 从 nodeData.buttonConfig 取，子组件 props 从 curFlowNodeData.buttonConfig 取
  if (allFlowNodeData.value[stepKey]) {
    allFlowNodeData.value[stepKey].buttonConfig = JSON.parse(JSON.stringify(config));
  }
  if (curFlowNodeData.value && activeStepKey.value === stepKey) {
    curFlowNodeData.value.buttonConfig = JSON.parse(JSON.stringify(config));
  }
}

/**
 * 更新用户配置
 * 【对齐tr ProcessDefSet.vue: updateStepUserConfigs方法】
 */
function updateStepUserConfigs(stepKey: string, config: any) {
  stepUserConfigs.value[stepKey] = config;
  // allFlowNodeData + curFlowNodeData 双写，避免切步骤再切回时丢失改动
  if (allFlowNodeData.value[stepKey]) {
    allFlowNodeData.value[stepKey].stepUser = JSON.parse(JSON.stringify(config));
  }
  if (curFlowNodeData.value && activeStepKey.value === stepKey) {
    curFlowNodeData.value.stepUser = JSON.parse(JSON.stringify(config));
  }
}

/**
 * 20261110-chenweihua：保证某步骤的按钮配置缓存是「完整默认值」。
 *
 * - 新步骤（缓存里没有该 stepKey）：直接写入含默认勾选的完整配置；
 * - 历史数据（只存过五角色 do/done 全空的骨架）：原地补默认，保持对象引用不变；
 * - 用户已配置过：原样保留，绝不覆盖。
 */
function ensureButtonConfigDefaults(stepKey: string) {
  const cached = buttonConfigs.value[stepKey];
  if (!Object.hasOwn(buttonConfigs.value, stepKey) || !cached || typeof cached !== 'object') {
    buttonConfigs.value[stepKey] = createDefaultButtonConfig();
  } else if (isUnconfiguredButtonConfig(cached)) {
    fillDefaultButtonConfig(cached);
  }
}

/**
 * 【20260804 修复-6】为指定 step 的所有 Tab cache 写入默认占位值。
 * <p>
 * 触发时机：loadConfig 完成后，对每个从 batch-get 加载到的 step 主动调用一次。
 * <p>
 * 目的：避免依赖"用户访问 Tab → 子组件 emit update"路径来初始化 cache，
 *       防止未访问过的 Tab 在 handleSave 时 cache 为 undefined 导致发送空对象覆盖 DB 原值。
 * <p>
 * 设计原则：
 *   1. 只在 cache 中没有该 stepKey 时才写入默认（不覆盖 DB 已有数据）；
 *   2. 默认值与子组件 initDefaultXxx 一致，确保首次渲染也能正常显示。
 *   3. 子组件真正加载后，仍会通过 emit update 事件覆盖此处写入的默认值，
 *      保证用户在前端的编辑能正常保存。
 */
function initStepTabCachesWithDefaults(stepKey: string) {
  // 20261110-chenweihua：按钮配置不能再写"五角色 do/done 全空"的骨架。
  // 骨架一旦随保存落库，详情页 buildFunList 读不到任何已启用按钮，右上角按钮区就会空白。
  // 这里直接写入完整默认（17 个业务按钮 + 默认勾选 + 5 个操作按钮 + 每角色自定义按钮模板），
  // 与 ButtonConfigPanel 打开面板时补的默认值同源（buttonConfigDefaults）。
  ensureButtonConfigDefaults(stepKey);

  // 用户设置默认结构
  if (!Object.hasOwn(stepUserConfigs.value, stepKey)) {
    stepUserConfigs.value[stepKey] = {
      showSponsor: false,
      checkSponsor: false,
      checkParticipantUser: false,
      checkCopyUser: false,
      sponsorList: [],
      participantList: [],
      copyList: [],
      allowSelectUser: true,
      noPopModel: false,
      skip: '',
      handleType: '',
      handleTypeUserName: '',
      handleTypeUser: []
    };
  }

  // 表单管理默认结构（formList 为空数组，触发 formManagementConfigs 写入）
  if (!Object.hasOwn(formManagementConfigs.value, stepKey)) {
    formManagementConfigs.value[stepKey] = {
      publicMode: [],
      formTitleDisplay: [],
      formList: [],
      spliceStepList: []
    };
  }

  // 自动化路由配置默认
  if (!Object.hasOwn(routerConfigs.value, stepKey)) {
    routerConfigs.value[stepKey] = {};
  }

  // 附加操作配置默认
  if (!Object.hasOwn(appendFunConfigs.value, stepKey)) {
    appendFunConfigs.value[stepKey] = {};
  }

  // 协同工作配置默认
  if (!Object.hasOwn(collaborationConfigs.value, stepKey)) {
    collaborationConfigs.value[stepKey] = {
      signOrder: 'free',
      signNoticeRule: 'all',
      sponsorSubmitRule: { type: 'num', value: 1, forceSubmit: false },
      notSponsorSubmitRule: { type: 'lastUser', value: '' },
      signOpinionOption: true,
      signOpinionMaskFlag: false
    };
  }

  // 存储配置默认
  if (!Object.hasOwn(storageConfigs.value, stepKey)) {
    storageConfigs.value[stepKey] = {
      fileName: '',
      fileHref: '',
      storageContent: [],
      fileFormat: [],
      type: null
    };
  }

  // 附件存储名称配置默认
  if (!Object.hasOwn(attachStorageConfigs.value, stepKey)) {
    attachStorageConfigs.value[stepKey] = {
      storageTag: { name: '', config: [] },
      chooseTag: { name: '', config: [] }
    };
  }

  // 数据操作默认（空数组）
  if (!Object.hasOwn(dataOperationConfigs.value, stepKey)) {
    dataOperationConfigs.value[stepKey] = [];
  }

  // 数据台账默认
  // 2026-10-16 审计 N14：台账已改由 fe_wf_ledger_config 按 (flow_id, proc_version) 独立存取，
  // 步骤配置表里的 ledger_config 列没有运行时消费方。此处不再塞默认值 {}，
  // 否则 getOrUndefined 恒为真，每次保存都会把该列覆写成 "{}"（空对象是 truthy）。
  // 保持"键不存在"即可让后端 COALESCE 保留库中原值。

  // 联动操作默认
  if (!Object.hasOwn(operationConfigs.value, stepKey)) {
    operationConfigs.value[stepKey] = {};
  }

  // 应用看板默认
  if (!Object.hasOwn(kanbanConfigs.value, stepKey)) {
    kanbanConfigs.value[stepKey] = {
      option: true,
      tabStep: {
        tabFlag: false,
        stepFlag: false,
        showTabFlag: false,
        tabStepStyle: '1',
        tabStepIdList: []
      },
      listStep: {
        listFlag: false,
        listStepStyle: '1',
        badgeStyle: '1',
        listPosition: 'top',
        listStepIdList: []
      },
      statisticsFlag: false,
      statistics: []
    };
  }

  // 拼接设置默认。2026-10-16 审计 N2：原注释"必须为对象，不能为数组"是错的——
  // splicing.vue 的 splicingSet 契约本身就是数组（items[] → splicingList[] → formList[]），
  // 默认值必须是 [] 才能与真实结构一致，也才不会让 splicing.vue 的 length 判断走空分支。
  if (!Object.hasOwn(splicingConfigs.value, stepKey)) {
    splicingConfigs.value[stepKey] = [];
  }

  // 图标配置默认
  if (!Object.hasOwn(stepIconConfigs.value, stepKey)) {
    stepIconConfigs.value[stepKey] = { iconType: 1, imgurl: '', imgurl2: '', imgurl3: '' };
  }

  // 效率评价默认（空数组）
  if (!Object.hasOwn(efficiencyConfigs.value, stepKey)) {
    efficiencyConfigs.value[stepKey] = [];
  }

  // 公共附件权限默认
  if (!Object.hasOwn(publicAttAuthorities.value, stepKey)) {
    publicAttAuthorities.value[stepKey] = {
      userCrossAuthority: { value: true, attFun: { edit: false, read: false, download: false } },
      ccUser: { value: true, attFun: { edit: false, read: false, download: false } },
      tempSignUser: [
        { type: 'do', value: false, attFun: { edit: false, read: false, download: false } },
        { type: 'done', value: false, attFun: { edit: false, read: false, download: false } }
      ],
      otherStep: [{ stepIds: [], value: true, attFun: { edit: false, read: false, download: false } }]
    };
  }

  // 可见性默认
  if (!Object.hasOwn(visibilityConfigs.value, stepKey)) {
    visibilityConfigs.value[stepKey] = {
      stepShow: 'allStep',
      stepAttShow: 'allStep',
      opinionShow: 'allStep',
      showStepList: [],
      showAttStepList: [],
      showOpinionStepList: []
    };
  }

  // 限时配置默认
  if (!Object.hasOwn(timeLimitConfigs.value, stepKey)) {
    timeLimitConfigs.value[stepKey] = {
      limitTime: 0,
      limitTimeCalMode: 'submitTime',
      reminderTime: 0,
      reminderNumber: 0,
      reminderInterval: 0,
      nextStepUser: false,
      allStepUser: false,
      flowSponsor: false,
      assignStepUser: false,
      assignUser: false,
      assignStepUserModel: [],
      assignUserList: [],
      weekDayExclude: [],
      autoUserList: [],
      timeOutFeedbackUserList: []
    };
  }

  // 意见配置默认
  if (!Object.hasOwn(opinionConfigs.value, stepKey)) {
    opinionConfigs.value[stepKey] = {
      customOpinionName: '',
      opinionTip: '请输入审批意见',
      evaluateName: '',
      feedbackCopywriting: '',
      noticeTime: ''
    };
  }

  // basicOptionsMap 默认（19 个 boolean 选项 + 样式字段）
  if (!Object.hasOwn(basicOptionsMap.value, stepKey)) {
    basicOptionsMap.value[stepKey] = {
      showQuick: true,
      showAgree: true,
      showEvaluate: false,
      showFeedbackTime: false,
      enableNotice: false,
      showCustomLabel: false,
      showProcessStepChart: true,
      showPublicAtt: true,
      showOpinionEdit: true,
      backUpOpinionAbled: false,
      showRelatedData: true,
      showAutographPhoto: true,
      showStartTime: false,
      showConsumeTime: false,
      showEditDelOption: true,
      opinionPosition: false,
      userSelectInDetail: false,
      requiredOption: false,
      requiredOpinion: false,
      agreeRequired: false,
      disagreeRequired: false,
      menuTypeId: '',
      pcStepShowPosition: 'up',
      pcStepShowStyle: '1',
      opinionStyle: '1'
    };
  }
}

/**
 * 更新路由配置
 * 【对齐tr ProcessDefSet.vue: updateRouterConfigs方法】
 */
function updateRouterConfigs(stepKey: string, config: any) {
  routerConfigs.value[stepKey] = config;
  if (allFlowNodeData.value[stepKey]) {
    allFlowNodeData.value[stepKey].routerConfig = JSON.parse(JSON.stringify(config));
  }
  if (curFlowNodeData.value && activeStepKey.value === stepKey) {
    curFlowNodeData.value.routerConfig = JSON.parse(JSON.stringify(config));
  }
}

/**
 * 更新附加操作配置
 * 【对齐tr ProcessDefSet.vue: updateAppendFunConfigs方法】
 */
function updateAppendFunConfigs(stepKey: string, config: any) {
  appendFunConfigs.value[stepKey] = config;
  if (allFlowNodeData.value[stepKey]) {
    allFlowNodeData.value[stepKey].appendFunConfig = JSON.parse(JSON.stringify(config));
  }
  if (curFlowNodeData.value && activeStepKey.value === stepKey) {
    curFlowNodeData.value.appendFunConfig = JSON.parse(JSON.stringify(config));
  }
}

/** 更新协同工作配置 - 【对齐tr: 同步扁平化会签变量到 curFlowNodeData.sign（嵌套结构，用于保存）】 */
function handleCollaborationConfigUpdate(config: any) {
  if (!config) return;

  // 将扁平配置同步到 curFlowNodeData.sign（保存时的嵌套结构）
  if (curFlowNodeData.value) {
    curFlowNodeData.value.sign = {
      signOrder: config.signOrder || signOrder.value,
      signNoticeRule: config.signNoticeRule || signNoticeRule.value,
      sponsorSubmitRule: {
        type: config.sponsorSubmitRule === 'signApprovalRate_radio' ? 'rate' : 'num',
        value:
          config.sponsorSubmitRule === 'signApprovalRate_radio'
            ? (config.signApprovalRate ?? signApprovalRate.value)
            : (config.signApprovalNum ?? signApprovalNum.value),
        forceSubmit: config.forceSubmitFlag ?? forceSubmitFlag.value
      },
      notSponsorSubmitRule: (() => {
        const rule = config.notSponsorSubmitRule || notSponsorSubmitRule.value;
        if (rule === 'allApprovalUser') return { type: 'allUser', value: '' };
        if (rule === 'assignApprovalUserIndex_radio')
          return { type: 'userIndex', value: config.assignApprovalUserIndex ?? assignApprovalUserIndex.value };
        if (rule === 'assignApprovalUser_radio')
          return { type: 'userId', value: config.assignApprovalUser ?? assignApprovalUser.value };
        return { type: 'lastUser', value: '' };
      })(),
      signOpinionOption: config.signOpinionOption ?? signOpinionOption.value,
      signOpinionMaskFlag: config.signOpinionMaskFlag ?? signOpinionMaskFlag.value
    };
  }

  // 同时更新 allFlowNodeData（用于保存）
  const stepKey = activeStepKey.value;
  if (stepKey && allFlowNodeData.value[stepKey]) {
    allFlowNodeData.value[stepKey].sign = JSON.parse(JSON.stringify(curFlowNodeData.value?.sign));
  }
  // 关键修复：同步到 collaborationConfigs 全局缓存（handleSave 通过 fallback 从这里读，
  // 不然切到其他步骤再切回来时会找不到该字段，导致保存后丢失）
  if (stepKey) {
    collaborationConfigs.value[stepKey] = JSON.parse(JSON.stringify(curFlowNodeData.value?.sign || config));
  }
}

/** 更新存储配置 - 【新增】 */
function updateStorageConfigs(stepKey: string, config: any) {
  storageConfigs.value[stepKey] = config;
  // allFlowNodeData + curFlowNodeData 双写；handleSave 通过 nodeData.fileSaveObj 兜底
  if (allFlowNodeData.value[stepKey]) {
    allFlowNodeData.value[stepKey].fileSaveObj = JSON.parse(JSON.stringify(config));
  }
  if (curFlowNodeData.value && activeStepKey.value === stepKey) {
    curFlowNodeData.value.fileSaveObj = JSON.parse(JSON.stringify(config));
  }
}

/** 更新附件存储名称配置 - 【新增：AttachStorageConfig】 */
function updateAttachStorageConfigs(stepKey: string, config: any) {
  attachStorageConfigs.value[stepKey] = config;
  if (allFlowNodeData.value[stepKey]) {
    allFlowNodeData.value[stepKey].attachStorageConfig = JSON.parse(JSON.stringify(config));
  }
  if (curFlowNodeData.value && activeStepKey.value === stepKey) {
    curFlowNodeData.value.attachStorageConfig = JSON.parse(JSON.stringify(config));
  }
}

/** 打开表单设计器 - 【对齐tr: editForm 逻辑，兼容普通表单/文档/表格类型】 */
function handleOpenFormDesigner(formId: string) {
  if (!formId) return;
  window.open(`/form-create/designer?formId=${formId}`, '_blank');
}

/** 预览表单 - 【对齐tr: previewForm，当前步骤默认表单在新窗口预览】 */
function handlePreviewForm(form: any) {
  if (!form || !form.formId) return;
  window.open(`/form-create/preview?formId=${form.formId}&version=${form.formVersion || '1'}`, '_blank');
}

/** 重新加载表单字段 - 【对齐tr: reloadFormFieldData，重新拉取字段写入当前表单】 */
async function handleReloadFormFields(formId: string, formVersion: string) {
  if (!activeStepKey.value || !formId) return;
  const config = formManagementConfigs.value[activeStepKey.value];
  if (!config?.formList) return;
  const target = config.formList.find((f: any) => f.formId === formId);
  if (!target) return;
  try {
    const { getFormFields } = await import('@/api-legacy/flow');
    const rst: any = await getFormFields(formId);
    // getFormFields 返回 { code, data: { fields: [...] } }
    if (rst && (rst.code === 0 || rst.success) && rst.data) {
      const fields = Array.isArray(rst.data.fields) ? rst.data.fields : Array.isArray(rst.data) ? rst.data : [];
      target.fields = fields;
      target.formVersion = formVersion;
      updateFormManagementConfigs(activeStepKey.value, config);
    }
  } catch (e) {
    console.error('[handleReloadFormFields] 重新加载表单字段失败', e);
  }
}

/** 打开表单选择器 */
function handleOpenFormSelector(type: number) {}

/**
 * 设置字段属性链接。
 * <p>
 * 2026-10-16：与 handleShowSpliceSet 同模式——空实现，子组件从未 emit setAttriLink，
 * 运行时零影响。字段联动实际由 FormManagementPanel 内部的 attriLinkOk 就地处理，
 * 不经过父组件。暂不清理。
 */
function handleSetAttriLink(fieldId: string, link: any) {}

/**
 * 显示拼接设置。
 * <p>
 * 2026-10-16：空实现，且子组件从未 emit 该事件——两端同时悬空，运行时零影响。
 * 成因同 FormManagementPanel 里的 emit 声明：拼接弹窗早期由父组件打开，
 * 后改由子组件自己持有 ref 直接打开，父级驱动作废但绑定未清理。
 * 另 handleSetAttriLink 是同样的模式。属维护噪音，暂不清理。
 */
function handleShowSpliceSet() {}

/** 更新表单管理配置 - 【新增】 */
function updateFormManagementConfigs(stepKey: string, config: any) {
  formManagementConfigs.value[stepKey] = config;

  // allFlowNodeData[stepKey].form：handleSave 读 nodeData.form 兜底；curFlowNodeData.form：保证子组件 props 双向同步
  if (allFlowNodeData.value[stepKey]) {
    const nodeData = allFlowNodeData.value[stepKey];
    if (!nodeData.form) nodeData.form = {};
    Object.assign(nodeData.form, JSON.parse(JSON.stringify(config)));
  }
  if (curFlowNodeData.value && activeStepKey.value === stepKey) {
    if (!curFlowNodeData.value.form) curFlowNodeData.value.form = {};
    Object.assign(curFlowNodeData.value.form, JSON.parse(JSON.stringify(config)));
  }
}

/** 更新联动操作配置 - 【新增】 */
function updateOperationConfigs(stepKey: string, config: any) {
  operationConfigs.value[stepKey] = config;
  // allFlowNodeData + curFlowNodeData 双写，子组件 props.operationSet 才能拿到最新值
  if (allFlowNodeData.value[stepKey]) {
    allFlowNodeData.value[stepKey].operationSet = JSON.parse(JSON.stringify(config));
  }
  if (curFlowNodeData.value && activeStepKey.value === stepKey) {
    curFlowNodeData.value.operationSet = JSON.parse(JSON.stringify(config));
  }
}

/** 更新拼接设置配置 - 【新增】 */
function updateSplicingConfigs(stepKey: string, config: any) {
  splicingConfigs.value[stepKey] = config;
  if (allFlowNodeData.value[stepKey]) {
    allFlowNodeData.value[stepKey].splicingSet = JSON.parse(JSON.stringify(config));
  }
  if (curFlowNodeData.value && activeStepKey.value === stepKey) {
    curFlowNodeData.value.splicingSet = JSON.parse(JSON.stringify(config));
  }
}

/**
 * 保存配置 - 【对齐tr: handleSave 方法】
 * 【核心】保存前先保存当前步骤的配置到缓存，然后从 allFlowNodeData 构建保存数据
 *
 * @param options.silent 静默保存：不弹确认框、不提示成功、不触发 success 事件。
 *                       仅用于「新建定义后把默认配置首次落库」，避免打扰用户。
 * @param options.stepIds 只提交这些步骤；缺省提交全部步骤。
 */
async function handleSave(options: { silent?: boolean; stepIds?: string[] } = {}) {
  const silent = options?.silent === true;
  const onlyStepIds = Array.isArray(options?.stepIds) ? options.stepIds : null;
  if (!silent) saveLoading.value = true;
  try {
    if (activeStepKey.value) {
      saveBasicOptions();
    }

    // 构建保存数据 - 从 allFlowNodeData 和各配置缓存中提取
    //
    // 【20260804 修复-1：未访问过的 Tab 用 undefined 替代空对象 {}】
    // 旧逻辑：buttonConfigs.value[stepKey] || {}  → 用户没访问过 button tab 的 step，
    //          会发送 {} 到后端，UPSERT 时覆盖 DB 原值。
    // 新逻辑：仅当 cache 中存在该 stepKey（hasOwnProperty）才发送值，否则发送 undefined。
    //          后端 Service 会用 undefined 识别"未指定字段"，保留 DB 原值（详见 StepSettingService）。
    const hasCache = (key: string, stepKey: string): boolean => {
      const v = key.split('.').reduce((o: any, k: string) => (o != null ? o[k] : undefined), {
        buttonConfigs: buttonConfigs.value,
        stepUserConfigs: stepUserConfigs.value,
        formManagementConfigs: formManagementConfigs.value,
        routerConfigs: routerConfigs.value,
        appendFunConfigs: appendFunConfigs.value,
        attachStorageConfigs: attachStorageConfigs.value,
        collaborationConfigs: collaborationConfigs.value,
        storageConfigs: storageConfigs.value,
        dataOperationConfigs: dataOperationConfigs.value,
        ledgerConfigs: ledgerConfigs.value,
        operationConfigs: operationConfigs.value,
        kanbanConfigs: kanbanConfigs.value,
        splicingConfigs: splicingConfigs.value,
        stepIconConfigs: stepIconConfigs.value,
        efficiencyConfigs: efficiencyConfigs.value,
        publicAttAuthorities: publicAttAuthorities.value,
        visibilityConfigs: visibilityConfigs.value,
        timeLimitConfigs: timeLimitConfigs.value,
        basicOptionsMap: basicOptionsMap.value,
        opinionConfigs: opinionConfigs.value
      });
      return v != null && Object.hasOwn(v, stepKey);
    };

    // 辅助：从某 cache 字典中取 stepKey 对应的值，若不存在返回 undefined（让后端识别为"未指定"）
    const getOrUndefined = (cacheDict: Record<string, any>, stepKey: string): any => {
      return Object.hasOwn(cacheDict, stepKey) ? cacheDict[stepKey] : undefined;
    };

    // 静默落库只针对指定步骤（emptyStepIds），避免无谓地重写已有配置、刷新 update_time
    const targetSteps = onlyStepIds ? steps.value.filter(step => onlyStepIds.includes(step.key)) : steps.value;
    const saveSteps = targetSteps.map(step => {
      const stepKey = step.key;
      const nodeData = allFlowNodeData.value[stepKey] || {};
      const isCurrentStep = stepKey === activeStepKey.value;

      // 【关键修复：禁止跨步骤共享】
      // 历史 bug：保存时回退 sb.options || basicOptions.value，会把"当前顶层 ref"的值
      // （即用户最后切换到的那个步骤的值）写到所有未编辑过的步骤上，造成"A 步骤改了配置，
      // B 步骤保存时也带上 A 的配置"的协同错觉。
      // 修复策略：sb 只来自当前步骤自己的 allFlowNodeData[stepKey].basic，缺失字段走
      // 按 stepKey 隔离的 xxxConfigs[stepKey]，绝对不回退到顶层 ref（那是其他步骤的值）。
      const sb = isCurrentStep ? curFlowNodeData.value?.basic || {} : nodeData.basic || {};

      // 20261110-chenweihua：静默落库的目标步骤都是「DB 里还没有配置行」的新步骤，
      // 其 nodeData.basic 为空，真正可用的默认值在按 stepKey 隔离的缓存里
      // （由 initStepTabCachesWithDefaults 写入）。这里仅在这种场景退回缓存，
      // 保证默认基本选项/意见框也一起落库；正常手动保存的取值逻辑完全不变，
      // 避免把默认值写到「历史已有配置但用户本次没打开」的步骤上。
      const seedDefaults = onlyStepIds !== null;
      const cachedBasicOpt = seedDefaults ? basicOptionsMap.value[stepKey] || {} : {};
      const cachedOpinion = seedDefaults ? opinionConfigs.value[stepKey] || {} : {};

      // 旧的 basicOptsMap / visibilityMap / timeLimitMap / publicAttMap / efficiencyMap / iconMap
      // 变量已被新逻辑取代（直接用 hasKey + getOrUndefined），这里不再定义。

      // ============================================================
      // 20260805-fix[致命 bug]: stepSet 是嵌套 JSON（opinion/basic/visibility 等），
      // 但后端 StepPayload 是扁平字段（opinionName/opinionTip/showQuick/buttonConfig 等）。
      //
      // 关键原则【20260805-新增】：
      // - 后端 mapper 用 COALESCE(#{po.field}, col)：只有 null 时才保留 DB 原值
      // - 空字符串 ''/0/默认对象/默认数组 都会覆盖 DB 原值（致命坑）
      // - 所以：只在 cache 字典里实际存在该 stepKey 的数据时才发送，否则发 undefined
      // - 对必需字段（如 stepId）才发默认值兜底
      //
      // 检查 cache 是否包含某 stepKey（hasOwnProperty 是核心 — 判断"用户访问过 / 已加载"）
      // ============================================================
      // 标量转换（true → 1, false → 0, undefined/null → undefined）
      // 关键：null/undefined 必须返回 undefined，让后端 COALESCE 保留 DB 原值
      const num = (v: any): number | undefined => {
        if (v === true) return 1;
        if (v === false) return 0;
        if (v == null) return undefined;
        const n = Number(v);
        return Number.isFinite(n) ? n : undefined;
      };

      // helper：值存在则返回值，否则返回 undefined（绝不发默认值！）
      const val = (v: any): any => (v == null ? undefined : v);

      const basicOpts = sb.options || cachedBasicOpt;
      const vis = visibilityConfigs.value[stepKey] || {};
      const tl = timeLimitConfigs.value[stepKey] || {};
      const limitVal = sb.limitTime || {};
      const reminderVal = sb.reminder || {};
      const reminderUserVal = sb.reminderUser || {};

      // 检查 cache 是否包含某 stepKey（hasOwnProperty 是核心 — 判断"用户访问过 / 已加载"）
      const hasKey = (cacheDict: any, key: string): boolean => cacheDict && Object.hasOwn(cacheDict, key);

      return {
        stepId: stepKey,
        stepName: val(step.label),
        // 【20261102-chenweihua】删除 stepSet 死键。
        // 原注释「保留旧字段名（防止前端其他可能依赖 stepSet 的子组件报错）」是误解：
        // 本对象是 POST /workflow/step/setting/save 的**请求体**，只被后端
        // StepSettingSaveRequest.StepPayload 反序列化消费（未声明的键被 Jackson 静默丢弃），
        // 前端组件从不回读它，因此没有任何「依赖 stepSet 的子组件」会被影响。
        // stepSet 的真正归属是「旧整块 JSON 单列」方案（fe_wf_step_config，已废弃），
        // legacy 表 fe_wf_step_setting_legacy 没有 step_set 列；
        // 需要 stepSet 的读取方（useStepFormFieldCascade）走的是 model-steps 接口，与本载荷无关。

        // ====== Tab 1 - 意见框（String，未设置 → undefined）======
        // seedDefaults 时 nodeData.basic 为空，退回按 stepKey 隔离的默认意见配置
        opinionName: val(sb.opinionName ?? sb.customOpinionName ?? cachedOpinion.customOpinionName),
        opinionTip: val(sb.opinionTip ?? cachedOpinion.opinionTip),
        opinionStyle: val(sb.opinionStyle ?? cachedBasicOpt.opinionStyle),
        // 评价名称 / 反馈文案 / 通知时间：BasicOptionsPanel 可编辑且后端 evaluate_name /
        // feedback_copywriting / notice_time 三列已就绪，此前漏发导致填了保存不上（2026-10-16 审计 N1）。
        // noticeTime 是 INTEGER 列，UI 侧是字符串，空串按"未设置"处理以免用 0 覆盖库中原值。
        evaluateName: val(sb.evaluateName ?? cachedOpinion.evaluateName),
        feedbackCopywriting: val(sb.feedbackCopywriting ?? cachedOpinion.feedbackCopywriting),
        noticeTime: (() => {
          const raw = sb.noticeTime ?? cachedOpinion.noticeTime;
          return raw === '' || raw == null ? undefined : num(raw);
        })(),

        // ====== Tab 1 - 基本选项（Integer 0/1，未设置 → undefined）======
        firstStep: undefined, // 前端不感知此字段，统一由后端默认值兜底
        showQuick: num(basicOpts.showQuick),
        showAgree: num(basicOpts.showAgree),
        showEvaluate: num(basicOpts.showEvaluate),
        showFeedbackTime: num(basicOpts.showFeedbackTime),
        enableNotice: num(basicOpts.enableNotice),
        showCustomLabel: num(basicOpts.showCustomLabel),
        showProcessStepChart: num(basicOpts.showProcessStepChart),
        showPublicAtt: num(basicOpts.showPublicAtt),
        showOpinionEdit: num(basicOpts.showOpinionEdit),
        backupOpinionAbled: num(basicOpts.backUpOpinionAbled ?? basicOpts.backupOpinionAbled),
        showRelatedData: num(basicOpts.showRelatedData),
        showAutographPhoto: num(basicOpts.showAutographPhoto),
        showStartTime: num(basicOpts.showStartTime),
        showConsumeTime: num(basicOpts.showConsumeTime),
        showEditDelOption: num(basicOpts.showEditDelOption),
        opinionPosition: num(basicOpts.opinionPosition),
        userSelectInDetail: num(basicOpts.userSelectInDetail),
        requiredOption: num(basicOpts.requiredOption),
        requiredOpinion: num(basicOpts.requiredOpinion),
        agreeRequired: num(basicOpts.agreeRequired),
        disagreeRequired: num(basicOpts.disagreeRequired),
        menuTypeId: val(sb.menuTypeId ?? (cachedBasicOpt.menuTypeId || undefined)),

        // ====== Tab 1 - PC 步骤条样式 ======
        pcStepPosition: val(sb.pcStepShowPosition ?? sb.pcStepPosition ?? cachedBasicOpt.pcStepShowPosition),
        pcStepStyle: val(sb.pcStepShowStyle ?? sb.pcStepStyle ?? cachedBasicOpt.pcStepShowStyle),

        // ====== Tab 1 - 可见性（JSON 字符串，必须发字符串或 undefined）======
        // 关键：只有 visibilityConfigs 有这个 stepKey 时才构造字符串，否则 undefined 让后端保留 DB
        stepShow: hasKey(visibilityConfigs.value, stepKey)
          ? JSON.stringify(
              vis.stepShow
                ? { display: vis.stepShow, stepList: vis.showStepList }
                : { display: 'allStep', stepList: [] }
            )
          : undefined,
        stepAttShow: hasKey(visibilityConfigs.value, stepKey)
          ? JSON.stringify(
              vis.stepAttShow
                ? { display: vis.stepAttShow, stepList: vis.showAttStepList }
                : { display: 'allStep', stepList: [] }
            )
          : undefined,
        opinionShow: hasKey(visibilityConfigs.value, stepKey)
          ? JSON.stringify(
              vis.opinionShow
                ? { display: vis.opinionShow, stepList: vis.showOpinionStepList }
                : { display: 'allStep', stepList: [] }
            )
          : undefined,
        showStepList: hasKey(visibilityConfigs.value, stepKey) ? JSON.stringify(vis.showStepList || []) : undefined,
        showAttStepList: hasKey(visibilityConfigs.value, stepKey)
          ? JSON.stringify(vis.showAttStepList || [])
          : undefined,
        showOpinionStepList: hasKey(visibilityConfigs.value, stepKey)
          ? JSON.stringify(vis.showOpinionStepList || [])
          : undefined,

        // ====== Tab 1 - 限时设置 ======
        limitTime: hasKey(timeLimitConfigs.value, stepKey) ? num(limitVal.hour ?? tl.limitTime) : undefined,
        limitTimeCalMode: hasKey(timeLimitConfigs.value, stepKey)
          ? val(limitVal.calMode ?? tl.limitTimeCalMode)
          : undefined,
        reminderTime: hasKey(timeLimitConfigs.value, stepKey) ? num(reminderVal.min ?? tl.reminderTime) : undefined,
        reminderNumber: hasKey(timeLimitConfigs.value, stepKey)
          ? num(reminderVal.number ?? tl.reminderNumber)
          : undefined,
        reminderInterval: hasKey(timeLimitConfigs.value, stepKey)
          ? num(reminderVal.interval ?? tl.reminderInterval)
          : undefined,
        nextStepUser: hasKey(timeLimitConfigs.value, stepKey)
          ? num(reminderUserVal.nextStepUser ?? tl.nextStepUser)
          : undefined,
        allStepUser: hasKey(timeLimitConfigs.value, stepKey)
          ? num(reminderUserVal.allStepUser ?? tl.allStepUser)
          : undefined,
        flowSponsor: hasKey(timeLimitConfigs.value, stepKey)
          ? num(reminderUserVal.flowSponsor ?? tl.flowSponsor)
          : undefined,
        assignStepUser: hasKey(timeLimitConfigs.value, stepKey)
          ? num(reminderUserVal.assignStepUser ?? tl.assignStepUser)
          : undefined,
        assignUser: hasKey(timeLimitConfigs.value, stepKey)
          ? num(reminderUserVal.assignUser ?? tl.assignUser)
          : undefined,
        assignStepUserModel: hasKey(timeLimitConfigs.value, stepKey)
          ? JSON.stringify(reminderUserVal.assignStepUserList ?? tl.assignStepUserModel ?? [])
          : undefined,
        assignUserList: hasKey(timeLimitConfigs.value, stepKey)
          ? JSON.stringify(reminderUserVal.assignUserList ?? tl.assignUserList ?? [])
          : undefined,
        weekDayExclude: hasKey(timeLimitConfigs.value, stepKey)
          ? JSON.stringify(sb.weekDayExclude ?? tl.weekDayExclude ?? [])
          : undefined,
        autoUserList: hasKey(timeLimitConfigs.value, stepKey) ? JSON.stringify(tl.autoUserList ?? []) : undefined,
        timeoutFeedbackUserList: hasKey(timeLimitConfigs.value, stepKey)
          ? JSON.stringify(tl.timeOutFeedbackUserList ?? [])
          : undefined,
        noticeExpression: val(sb.noticeExpression) !== undefined ? JSON.stringify(sb.noticeExpression) : undefined,
        timeoutNoticeExpression:
          val(sb.timeOutNoticeExpression) !== undefined ? JSON.stringify(sb.timeOutNoticeExpression) : undefined,

        // ====== Tab 1 - 效率评价（JSON）======
        efficiencyConfig: hasKey(efficiencyConfigs.value, stepKey)
          ? JSON.stringify(getOrUndefined(efficiencyConfigs.value, stepKey))
          : undefined,

        // ====== Tab 1 - 公共附件权限（JSON）======
        publicAttAuthority: hasKey(publicAttAuthorities.value, stepKey)
          ? JSON.stringify(getOrUndefined(publicAttAuthorities.value, stepKey))
          : undefined,

        // ====== Tab 1 - 图标 ======
        iconType: hasKey(stepIconConfigs.value, stepKey) ? num(stepIconConfigs.value[stepKey]?.iconType) : undefined,
        iconImgurl: hasKey(stepIconConfigs.value, stepKey) ? val(stepIconConfigs.value[stepKey]?.imgurl) : undefined,
        iconImgurl2: hasKey(stepIconConfigs.value, stepKey) ? val(stepIconConfigs.value[stepKey]?.imgurl2) : undefined,
        iconImgurl3: hasKey(stepIconConfigs.value, stepKey) ? val(stepIconConfigs.value[stepKey]?.imgurl3) : undefined,

        // ====== Tab 2 - 按钮配置（JSON）======
        buttonConfig: (() => {
          const buttonCfg = isCurrentStep
            ? (curFlowNodeData.value?.buttonConfig ?? getOrUndefined(buttonConfigs.value, stepKey))
            : getOrUndefined(buttonConfigs.value, stepKey);
          if (!buttonCfg) return undefined;
          // 20261105-chenweihua：保存前按五角色结构重建 list。
          // updateButtonConfigs 只在用户动过按钮时才会重建 list；用户这次只改样式没碰按钮时，
          // DB 里那份陈旧 list 会被原样写回，详情页继续显示旧的按钮批次。
          // 这里兜底重建，保证任何一次保存后 list 都与五角色结构同源。
          const cfg = { ...buttonCfg, list: rebuildButtonList(buttonCfg) };
          return JSON.stringify(cfg);
        })(),

        // ====== Tab 3 - 用户设置（JSON）======
        userConfig: (() => {
          const v = getOrUndefined(stepUserConfigs.value, stepKey);
          if (v !== undefined) return JSON.stringify(v);
          // 当前步骤从 curFlowNodeData 取
          if (isCurrentStep && curFlowNodeData.value?.userConfig) {
            return JSON.stringify(curFlowNodeData.value.userConfig);
          }
          if (isCurrentStep && curFlowNodeData.value?.stepUser) {
            return JSON.stringify(curFlowNodeData.value.stepUser);
          }
          return undefined;
        })(),

        // ====== Tab 4 - 表单 ======
        // 2026-10-16 audit N6: FormListItem's real fields are formId / formVersion
        // (FormManagementPanel.vue:95-97). The old read of formCode / version appeared
        // nowhere else in definitionConfig, so it was always undefined and the
        // default_form / default_version columns were never written.
        defaultForm: formManagementConfigs.value[stepKey]?.formList?.[0]?.formId || undefined,
        defaultVersion: formManagementConfigs.value[stepKey]?.formList?.[0]?.formVersion || undefined,
        formConfig: (() => {
          const fm = formManagementConfigs.value[stepKey];
          // 2026-10-16 审计 N7：原实现要求 formList.length > 0 才序列化，
          // 于是"只配了公共模式 / 表格列 / 拼接步骤、没绑表单"的步骤保存等于空操作。
          // 改为只要对象上有任意一个 FullFormConfig 根字段就整体序列化，
          // 深度嵌套（formList[].fields[].dataStorage[].fieldColumns[] 等）随对象一并落库。
          if (fm && typeof fm === 'object' && Object.keys(fm as any).length > 0) {
            return JSON.stringify(fm);
          }
          return undefined;
        })(),

        // ====== Tab 5 - 自动化（JSON）======
        automationConfig: (() => {
          const v = getOrUndefined(routerConfigs.value, stepKey);
          return v ? JSON.stringify(v) : undefined;
        })(),

        // ====== Tab 6 - 附加操作（JSON）======
        attachConfig: (() => {
          const a1 = getOrUndefined(appendFunConfigs.value, stepKey);
          const a2 = getOrUndefined(attachStorageConfigs.value, stepKey);
          if (a1 !== undefined || a2 !== undefined) {
            return JSON.stringify({
              appendFunList: a1 ?? [],
              attachStorageConfig: a2 ?? {}
            });
          }
          return undefined;
        })(),

        // ====== Tab 7 - 协同工作（JSON）======
        collaborationConfig: (() => {
          const coll = isCurrentStep
            ? curFlowNodeData.value?.collaboration ||
              curFlowNodeData.value?.sign ||
              nodeData.collaboration ||
              nodeData.sign
            : nodeData.collaboration || nodeData.sign || getOrUndefined(collaborationConfigs.value, stepKey);
          return coll ? JSON.stringify(coll) : undefined;
        })(),

        // ====== Tab 8 - 存储配置（JSON）======
        storageConfig: (() => {
          const v = getOrUndefined(storageConfigs.value, stepKey);
          return v ? JSON.stringify(v) : undefined;
        })(),

        // ====== Tab 9 - 数据操作（JSON）======
        dataOperationConfig: (() => {
          const v = getOrUndefined(dataOperationConfigs.value, stepKey);
          return v ? JSON.stringify(v) : undefined;
        })(),

        // ====== Tab 10 - 数据台账（JSON）======
        ledgerConfig: (() => {
          const v = getOrUndefined(ledgerConfigs.value, stepKey);
          return v ? JSON.stringify(v) : undefined;
        })(),

        // ====== Tab 11 - 联动操作（JSON）======
        operationConfig: (() => {
          const v = getOrUndefined(operationConfigs.value, stepKey);
          return v ? JSON.stringify(v) : undefined;
        })(),

        // ====== Tab 12 - 应用看板（JSON）======
        kanbanConfig: (() => {
          const v = getOrUndefined(kanbanConfigs.value, stepKey);
          return v ? JSON.stringify(v) : undefined;
        })(),

        // ====== Tab 13 - 拼接设置（JSON）======
        // 2026-10-16 审计 N2：原实现 `if (Array.isArray(v)) return JSON.stringify({})`
        // 会把 splicingSet 的数组整条改写成 {}，而 splicing.vue 的契约本身就是数组，
        // 结果是"items[] → splicingList[] → formList[]/formFieldList[]"四层配置每次保存全丢。
        // 这里只保留"未加载则 undefined"的安全语义（让后端 COALESCE 保留库中原值），不再做形状改写。
        splicingConfig: (() => {
          const v = getOrUndefined(splicingConfigs.value, stepKey);
          return v === undefined ? undefined : JSON.stringify(v);
        })(),

        // ====== 开始事件配置（JSON，conditionSubmit / eventSubmit / apiSubmit）======
        // 2026-10-16 审计 N9：这三项此前只存在内存里，saveSteps 没有任何对应 key，
        // 点"保存配置"后必然丢失，重新打开回到默认值。timingSubmit 走独立的
        // /workflow/timing-submit-rule 接口（已改为按版本存取），不在此处下发。
        startEventConfig: (() => {
          if (!hasKey(startEventConfigs.value, stepKey)) return undefined;
          const v = getOrUndefined(startEventConfigs.value, stepKey);
          if (!v) return undefined;
          // 只保留由本批量接口托管的三兄弟，timingSubmit 剔除以免与独立接口双写打架
          const { timingSubmit: _timingSubmit, ...rest } = v as any;
          return Object.keys(rest).length > 0 ? JSON.stringify(rest) : undefined;
        })()
      };
    });

    // 没有可提交的步骤（如流程图的 BPMN 尚未保存，解析不出任何步骤）时必须明确告知用户，
    // 旧实现直接 return，用户点了「保存配置」看起来什么都没发生（静默失效）。
    if (saveSteps.length === 0) {
      if (!silent) {
        message.error('未解析到流程步骤，无法保存配置：请先在「流程图 / 极简流程图」中保存流程图，再回到本页配置');
      } else {
        console.warn('[handleSave] 步骤列表为空，跳过静默落库');
      }
      return;
    }

    // 目标版本必须 >= 1：草稿阶段的版本号由 loadVersionList 回填模型自身 procVersion，
    // 这里仍兜底拦截一次，避免把 procVersion=0 发到后端换来一句看不懂的 500。
    const targetProcVersion = selectedVersion.value || props.procVersion;
    if (!targetProcVersion || Number(targetProcVersion) < 1) {
      if (!silent) {
        message.error('当前流程版本未就绪，无法保存配置：请先保存流程图并刷新本页');
      }
      return;
    }

    // 【20260805-新增】版本确认弹窗（静默落库不打扰用户）
    const { $dialog } = window as any;
    if (!silent && $dialog) {
      // 计算有变化的步骤数量
      const changedCount = saveSteps.filter(step => {
        const cache = allFlowNodeData.value[step.stepId];
        return cache && Object.keys(cache).length > 0;
      }).length;

      const confirmed = await new Promise<boolean>(resolve => {
        $dialog.warning({
          title: '确认保存配置',
          content: () =>
            h('div', [
              h('p', { style: 'margin-bottom: 8px;' }, [
                h('strong', null, '目标版本：'),
                h('span', null, `V${selectedVersion.value}`)
              ]),
              h('p', { style: 'margin-bottom: 8px;' }, [
                h('strong', null, '变化步骤数：'),
                h('span', null, `${changedCount} 个步骤`)
              ]),
              h('p', { style: 'color: #666; font-size: 12px; margin-top: 8px;' }, '配置将保存到指定版本，是否继续？')
            ]),
          positiveText: '确认保存',
          negativeText: '取消',
          onPositiveClick: () => resolve(true),
          onNegativeClick: () => resolve(false)
        });
      });
      if (!confirmed) {
        saveLoading.value = false;
        return;
      }
    }

    const saveData = {
      modelId: props.modelId,
      flowId: props.flowId,
      procId: props.procId,
      // 20260805-fix：使用当前选择的版本号保存（草稿阶段已由 loadVersionList 回填为模型自身版本）
      procVersion: Number(targetProcVersion),
      steps: saveSteps,
      // 2026-10-05-chenweihua：回传真实 etag（乐观锁）——上次保存成功后的写后值；
      // 首次保存 / 刚重载完为 '*'，表示无条件写，由后端在写入后回吐真实 etag 建立基线。
      etag: currentEtag.value
    };

    let saveRes;
    try {
      saveRes = await fetchSaveStepSettingBatch(saveData);
    } catch (err) {
      console.error('[handleSave] 保存异常:', err);
      return;
    }
    if (saveRes?.error) {
      console.error('[handleSave] 后端返回 error:', saveRes);
      // 2026-10-05-chenweihua：
      //  - 412 = 乐观锁冲突（后端 ETAG_MISMATCH），全局拦截器已按状态码给出「配置已被他人修改」提示，
      //    这里不再重复弹窗，避免双 toast；
      //  - 其余 HTTP 错误优先取后端 R 包装里的 msg，避免只显示"未知错误"把真实原因（如 404/409）盖掉。
      const httpStatus = (saveRes.error as any)?.response?.status;
      if (!silent && httpStatus !== 412) {
        const backendMsg = (saveRes.error as any)?.response?.data?.msg;
        message.error(`保存失败：${backendMsg || (saveRes.error as any)?.message || '未知错误'}`);
      }
      return;
    }

    const payload = saveRes?.data ?? saveRes;
    // 20260805-fix[致命 bug]: 后端返回的是 StepSettingSaveResponse { savedStepIds, latestUpdatedAt, newEtag }
    // 而非 { saved: true, msg: '...' }。原判断永远为 true（payload.saved === undefined !== true），
    // 导致保存成功仍提示"数据库未确认写入"。
    const savedCount = payload?.savedStepIds?.length ?? payload?.savedSteps?.length;
    if (!payload || savedCount == null || savedCount === 0) {
      console.error('[handleSave] 后端未返回 savedStepIds:', payload);
      if (!silent) message.error('保存失败：返回数据格式异常');
      return;
    }

    // 2026-10-05-chenweihua：记录后端返回的"写后真实 etag"，作为下次保存的 If-Match，
    // 让乐观锁真正生效；缺值时保持原值（不降级为 '*'，避免把已建立的基线丢掉）。
    if (payload?.newEtag) {
      currentEtag.value = payload.newEtag;
    }

    // 20261104 性能：把本次写入后的服务端最大 update_time 记为新的变更检测基准。
    // 后端保存成功会在 AFTER_COMMIT 广播 SSE change（面向所有订阅端，含本端），
    // 若基准不前进，本端 SSE/30s 轮询会判定"有远端更新"→ 立即整页重新拉配置并重建
    // 全部 Tab 的响应式数据，表现为"点保存后卡一下"。
    // latestUpdatedAt 与 /last-updated、batch-get.latestUpdatedAt 同口径（整版本聚合），可安全互用。
    const savedLatestUpdatedAt = Number(payload?.latestUpdatedAt);
    if (Number.isFinite(savedLatestUpdatedAt) && savedLatestUpdatedAt > 0) {
      lastLoadedUpdateTime.value = savedLatestUpdatedAt;
    }

    // 静默落库不提示、不触发父组件 success（避免「只是打开页面」就弹保存成功）
    if (!silent) {
      message.success(`成功保存 ${savedCount} 个步骤`);
      emit('success');
    }

    // 保存成功后，将刚发送的扁平字段（后端 StepPayload）回写到前端 cache 字典
    // 与 step 用户名/缓存回写到 allFlowNodeData，让用户切 Tab 时立刻看到保存的内容。
    for (const s of saveSteps) {
      const stepId = s.stepId;

      const safeParse = (raw: any): any => {
        if (!raw) return undefined;
        if (typeof raw !== 'string') return raw;
        try {
          return JSON.parse(raw);
        } catch {
          return undefined;
        }
      };
      const safeParseArr = (raw: any): any[] => {
        const v = safeParse(raw);
        return Array.isArray(v) ? v : [];
      };

      // ====== 回写各 cache 字典 ======
      // opinion
      opinionConfigs.value[stepId] = {
        customOpinionName: s.opinionName || '',
        opinionTip: s.opinionTip || '请输入审批意见',
        // 2026-10-16 审计 N1：回写刚保存的值，避免保存后 Tab 立刻把已填内容清空。
        evaluateName: s.evaluateName ?? '',
        feedbackCopywriting: s.feedbackCopywriting ?? '',
        noticeTime: s.noticeTime ?? '',
        noticeExpression: safeParse(s.noticeExpression) ?? '',
        timeOutNoticeExpression: safeParse(s.timeoutNoticeExpression) ?? '',
        autoUserList: safeParseArr(s.autoUserList),
        timeOutFeedbackUserList: safeParseArr(s.timeoutFeedbackUserList)
      };
      // basicOptions
      basicOptionsMap.value[stepId] = {
        showQuick: Boolean(s.showQuick),
        showAgree: Boolean(s.showAgree),
        showEvaluate: Boolean(s.showEvaluate),
        showFeedbackTime: Boolean(s.showFeedbackTime),
        enableNotice: Boolean(s.enableNotice),
        showCustomLabel: Boolean(s.showCustomLabel),
        showProcessStepChart: Boolean(s.showProcessStepChart),
        showPublicAtt: Boolean(s.showPublicAtt),
        showOpinionEdit: Boolean(s.showOpinionEdit),
        backUpOpinionAbled: Boolean(s.backupOpinionAbled),
        showRelatedData: Boolean(s.showRelatedData),
        showAutographPhoto: Boolean(s.showAutographPhoto),
        showStartTime: Boolean(s.showStartTime),
        showConsumeTime: Boolean(s.showConsumeTime),
        showEditDelOption: Boolean(s.showEditDelOption),
        opinionPosition: Boolean(s.opinionPosition),
        userSelectInDetail: Boolean(s.userSelectInDetail),
        requiredOption: Boolean(s.requiredOption),
        requiredOpinion: Boolean(s.requiredOpinion),
        agreeRequired: Boolean(s.agreeRequired),
        disagreeRequired: Boolean(s.disagreeRequired),
        menuTypeId: s.menuTypeId || '',
        pcStepShowPosition: s.pcStepPosition || 'up',
        pcStepShowStyle: s.pcStepStyle || '1',
        opinionStyle: s.opinionStyle || '1'
      };
      // visibility
      // 2026-10-17 审计 F1：stepAttShow / opinionShow 原写作
      //   typeof safeParse(s.stepAttShow) === 'string' ? safeParse(...) : 'allStep'
      // 而保存端(5688-5701)发出去的永远是 JSON.stringify({display, stepList}) 对象串，
      // safeParse 后必然是对象 ⇒ typeof 恒不等于 'string' ⇒ 恒走 ': allStep' 分支。
      // 结果：点第二次「保存配置」时，附件/意见可见性被就地重置为"全部步骤可见"并覆盖库值。
      // 上一行 stepShow 用的才是正确写法，这三列必须同口径。
      const stepShowStr = safeParse(s.stepShow);
      const stepAttShowStr = safeParse(s.stepAttShow);
      const opinionShowStr = safeParse(s.opinionShow);
      visibilityConfigs.value[stepId] = {
        stepShow: typeof stepShowStr === 'string' ? stepShowStr : (stepShowStr?.display ?? 'allStep'),
        stepAttShow: typeof stepAttShowStr === 'string' ? stepAttShowStr : (stepAttShowStr?.display ?? 'allStep'),
        opinionShow: typeof opinionShowStr === 'string' ? opinionShowStr : (opinionShowStr?.display ?? 'allStep'),
        showStepList: safeParseArr(s.showStepList),
        showAttStepList: safeParseArr(s.showAttStepList),
        showOpinionStepList: safeParseArr(s.showOpinionStepList)
      };
      // timeLimit
      timeLimitConfigs.value[stepId] = {
        limitTime: s.limitTime ?? 0,
        limitTimeCalMode: s.limitTimeCalMode ?? 'submitTime',
        reminderTime: s.reminderTime ?? 0,
        reminderNumber: s.reminderNumber ?? 0,
        reminderInterval: s.reminderInterval ?? 0,
        nextStepUser: Boolean(s.nextStepUser),
        allStepUser: Boolean(s.allStepUser),
        flowSponsor: Boolean(s.flowSponsor),
        assignStepUser: Boolean(s.assignStepUser),
        assignUser: Boolean(s.assignUser),
        assignStepUserModel: safeParseArr(s.assignStepUserModel),
        assignUserList: safeParseArr(s.assignUserList),
        weekDayExclude: safeParseArr(s.weekDayExclude),
        autoUserList: safeParseArr(s.autoUserList),
        timeOutFeedbackUserList: safeParseArr(s.timeoutFeedbackUserList)
      };
      if (s.publicAttAuthority) publicAttAuthorities.value[stepId] = safeParse(s.publicAttAuthority) ?? {};
      if (s.efficiencyConfig) efficiencyConfigs.value[stepId] = safeParse(s.efficiencyConfig) ?? [];
      if (s.iconType != null || s.iconImgurl) {
        stepIconConfigs.value[stepId] = {
          iconType: s.iconType ?? 1,
          imgurl: s.iconImgurl || '',
          imgurl2: s.iconImgurl2 || '',
          imgurl3: s.iconImgurl3 || ''
        };
      }
      if (s.buttonConfig) buttonConfigs.value[stepId] = safeParse(s.buttonConfig) ?? {};
      if (s.userConfig) stepUserConfigs.value[stepId] = safeParse(s.userConfig) ?? {};
      if (s.formConfig) {
        const fc = safeParse(s.formConfig);
        // 2026-10-16 审计 N7：不再要求 formList 非空，否则公共模式/表格列/拼接等
        // 非 formList 的根字段保存后会被立刻从内存里丢掉（库里写进去了，界面却回到空）。
        if (fc && typeof fc === 'object') formManagementConfigs.value[stepId] = fc;
      }
      if (s.startEventConfig) {
        // 2026-10-16 审计 N9：保存成功后回写，保留已有 timingSubmit（独立接口维护），只覆盖三兄弟
        const sec = safeParse(s.startEventConfig);
        if (sec && typeof sec === 'object') {
          startEventConfigs.value[stepId] = {
            ...createDefaultStartEventConfig(),
            ...(startEventConfigs.value[stepId] || {}),
            ...(sec as any)
          };
        }
      }
      if (s.automationConfig) routerConfigs.value[stepId] = safeParse(s.automationConfig) ?? [];
      if (s.attachConfig) {
        const atc = safeParse(s.attachConfig);
        if (atc?.appendFunList) appendFunConfigs.value[stepId] = atc.appendFunList;
        if (atc?.attachStorageConfig) attachStorageConfigs.value[stepId] = atc.attachStorageConfig;
      }
      if (s.collaborationConfig) collaborationConfigs.value[stepId] = safeParse(s.collaborationConfig) ?? {};
      if (s.storageConfig) storageConfigs.value[stepId] = safeParse(s.storageConfig) ?? {};
      if (s.dataOperationConfig) dataOperationConfigs.value[stepId] = safeParse(s.dataOperationConfig) ?? [];
      if (s.ledgerConfig) ledgerConfigs.value[stepId] = safeParse(s.ledgerConfig) ?? {};
      if (s.operationConfig) {
        const oc = safeParse(s.operationConfig);
        operationConfigs.value[stepId] = oc ?? {};
        flowSetConfigs.value[stepId] = oc ?? {};
      }
      if (s.kanbanConfig) kanbanConfigs.value[stepId] = safeParse(s.kanbanConfig) ?? {};
      if (s.splicingConfig) {
        const sp = safeParse(s.splicingConfig);
        // 【20260806-P1-fix #W3】splicing 真实结构是数组（splicingSet），
        //   兼容原 "对象" 判断并允许数组赋值。
        if (sp) splicingConfigs.value[stepId] = sp;
      }

      // 同步到 allFlowNodeData
      if (allFlowNodeData.value[stepId]) {
        const node = allFlowNodeData.value[stepId];
        node.basic = {
          ...(node.basic || {}),
          options: basicOptionsMap.value[stepId],
          menuTypeId: s.menuTypeId || '',
          customOpinionName: s.opinionName || '',
          opinionTip: s.opinionTip || '请输入审批意见',
          pcStepShowPosition: s.pcStepPosition || 'up',
          pcStepShowStyle: s.pcStepStyle || '1',
          opinionStyle: s.opinionStyle || '1',
          limitTime: { hour: s.limitTime, calMode: s.limitTimeCalMode ?? 'submitTime' },
          reminder: { min: s.reminderTime, number: s.reminderNumber, interval: s.reminderInterval },
          reminderUser: {
            nextStepUser: Boolean(s.nextStepUser),
            allStepUser: Boolean(s.allStepUser),
            flowSponsor: Boolean(s.flowSponsor),
            assignStepUser: Boolean(s.assignStepUser),
            assignUser: Boolean(s.assignUser),
            assignStepUserList: safeParseArr(s.assignStepUserModel),
            assignUserList: safeParseArr(s.assignUserList)
          },
          noticeExpression: safeParse(s.noticeExpression),
          timeOutNoticeExpression: safeParse(s.timeoutNoticeExpression)
        };
        if (formManagementConfigs.value[stepId]?.formList?.length > 0) node.form = formManagementConfigs.value[stepId];
        if (stepUserConfigs.value[stepId]) node.stepUser = stepUserConfigs.value[stepId];
        if (routerConfigs.value[stepId]) node.routerConfig = routerConfigs.value[stepId];
        if (appendFunConfigs.value[stepId]) node.appendFunConfig = appendFunConfigs.value[stepId];
        if (collaborationConfigs.value[stepId]) node.collaboration = collaborationConfigs.value[stepId];
        if (storageConfigs.value[stepId]) node.fileSaveObj = storageConfigs.value[stepId];
        if (attachStorageConfigs.value[stepId]) node.attachStorageConfig = attachStorageConfigs.value[stepId];
        if (kanbanConfigs.value[stepId]) node.flowkbSet = kanbanConfigs.value[stepId];
        if (operationConfigs.value[stepId]) {
          node.operationSet = operationConfigs.value[stepId];
          node.flowSet = operationConfigs.value[stepId];
        }
        if (splicingConfigs.value[stepId]) node.splicingSet = splicingConfigs.value[stepId];
      }
    }
  } catch (error) {
    console.error('[handleSave] 保存失败:', error);
  } finally {
    // 静默保存没有开启 loading，不能在这里误清理用户手动保存的 loading 状态
    if (!silent) saveLoading.value = false;
  }
}

/** 默认配置静默落库的运行标记：防止重复触发，也避免与用户手动保存交错执行 */
let defaultPersistRunning = false;

/**
 * 20261110-chenweihua：把「从未配置过」步骤的前端默认配置静默落库。
 *
 * 背景：batch-get 用 emptyStepIds 表示该步骤在 fe_wf_step_setting_legacy 里没有配置行；
 * 前端为了能正常渲染会临时补上兜底默认（如按钮默认勾选），于是页面上的勾选看起来
 * 像是前端自己"打上"的，而不是来自后端。新建定义后第一次进入本页时，这里走一次
 * 静默保存（只提交 emptyStepIds），把所有兜底默认配置写进 DB；此后每次进入页面，
 * 勾选状态都真正来自后端返回。
 *
 * 说明：静默保存不弹确认框、不提示成功、不触发 success 事件，失败只记日志，
 * 不影响页面正常使用（用户仍可手动点「保存配置」）。
 *
 * @param stepIds batch-get 返回的未配置步骤 ID
 */
async function persistDefaultStepSettings(stepIds: string[]) {
  if (defaultPersistRunning) return;
  const ids = stepIds.filter(id => typeof id === 'string' && id.length > 0);
  if (ids.length === 0) return;
  defaultPersistRunning = true;
  try {
    await handleSave({ silent: true, stepIds: ids });
  } catch (e) {
    console.warn('[persistDefaultStepSettings] 默认配置落库失败', e);
  } finally {
    defaultPersistRunning = false;
  }
}

/**
 * 判断一个步骤名字是否"其实是个 ID"（bpmn-js 生成的活动节点 id 形如 Activity_xxx）。
 * @param v 待判断的字符串
 * @returns true 表示这是 ID 而非人话名
 */
function looksLikeStepId(v: unknown): boolean {
  const t = typeof v === 'string' ? v.trim() : '';
  return !t || /^(Activity|Event|StartEvent|Gateway|Start_|End_)/i.test(t);
}

/**
 * 从步骤对象里挑出第一个"不是 ID"的可用名称。
 * @param s 步骤对象（字段名各家不统一：label/stepName/name/displayName/title/key）
 * @returns 名称字符串；全都不像名字时退回 id（宁可显示 ID 也不显示空白）
 */
function normalizeStepLabel(s: any): string {
  const candidates = [s?.label, s?.stepName, s?.name];
  const named = candidates.find(v => !looksLikeStepId(v));
  if (named) return String(named);
  // 流程事件节点在 BPMN/model_step_json 里通常没有 name，按 id 约定给中文兜底
  const key = String(s?.key || s?.stepId || s?.id || '');
  if (/^(startEvent|start)_/i.test(key)) return '开始事件';
  if (/^(endEvent|end|event)_/i.test(key)) return '结束事件';
  return String(s?.displayName || s?.title || key || '');
}

/**
 * 把按钮配置归一成**对象**。
 *
 * 【20261013-chenweihua】起因：切换步骤 tab 时报
 *   TypeError: Cannot create property 'sponsor' on string '{...}'
 *   at loadSubPanelConfigs / onStepTabChange  → Uncaught (in promise)
 *
 * 根因：buttonConfig 在 DB（stepSet JSONB / batch-get 返回）里都是 **JSON 文本**，
 * 而 buttonConfigs[stepKey] 被下游当作可 mutate 的对象用（ButtonConfigPanel 直接改 props）。
 * 某条链路漏了 JSON.parse 就把字符串塞进去，后续 `bc.sponsor = ...` 对字符串赋值必崩，
 * 且异常从 await 链抛出变成 Uncaught (in promise)，会连带中断后面所有子面板的加载。
 *
 * 语义约定：
 *   null/undefined/空串 → 返回 null（交调用方决定回落策略，不擅自造空对象）
 *   合法对象 → 原样返回（保持引用，子组件 mutate 能触发响应式）
 *   字符串 → 尝试解析；解析失败或解析出非对象（数组/数字/字符串）→ 返回 null 而不是硬崩
 */
function normalizeButtonConfig(raw: unknown): Record<string, any> | null {
  let v = raw;
  if (typeof v === 'string') {
    const t = v.trim();
    if (!t) return null;
    try {
      v = JSON.parse(t);
    } catch {
      return null;
    }
  }
  if (!v || typeof v !== 'object' || Array.isArray(v)) return null;
  return v as Record<string, any>;
}

/**
 * 合并两个步骤数据源，路径 A（model_step_json，名字完整）优先，路径 B（definition/list）补漏。
 *
 * 【20261012-chenweihua】取数优先级纠正
 * 原来 loadConfig 先试 fetchModelSteps（读 fe_wf_step_definition.step_name），只要非空就直接用——
 * 而该表 step_name 落库时写的是 step_id（实测全是 Activity_xxx），于是标签页显示 "Activity_06zu5b0"
 * 而非「人事审批」；又因为它恒非空，名字完整的 model_step_json 路径成了永远走不到的死代码。
 * 现在反过来取：先 A 后 B，名字优先取 A，只补入 B 独有的步骤/stepSet，避免漏 tab。
 *
 * @param primary 路径 A 的结果，可为空
 * @param fallbackList 路径 B 的步骤数组
 * @param modelId 模型 ID，用于 procId 兜底
 * @returns 合并后的步骤数据
 */
function mergeStepSources(primary: any, fallbackList: any[], modelId: string | number) {
  const fallback = {
    steps: fallbackList.map((item: any) => ({
      key: item.stepId || item.stepKey || item.id || '',
      label: normalizeStepLabel(item)
    })),
    stepSets: fallbackList.map((item: any) => ({
      stepId: item.stepId || item.stepKey || '',
      stepSet: item.stepSet || '{}',
      flowSet: '{}',
      procId: item.procId || item.definitionId || modelId
    }))
  };
  if (!primary || !Array.isArray(primary.steps) || primary.steps.length === 0) {
    return fallback;
  }
  const knownStepKeys = new Set(primary.steps.map((s: any) => String(s.key)));
  const knownSetIds = new Set((primary.stepSets || []).map((s: any) => String(s.stepId)));
  const extraSteps = fallback.steps.filter((s: any) => !knownStepKeys.has(String(s.key)));
  const extraSets = fallback.stepSets.filter((s: any) => !knownSetIds.has(String(s.stepId)));
  return {
    steps: extraSteps.length > 0 ? [...primary.steps, ...extraSteps] : primary.steps,
    stepSets: extraSets.length > 0 ? [...(primary.stepSets || []), ...extraSets] : primary.stepSets
  };
}

/** 加载配置数据 */
async function loadConfig() {
  loading.value = true;
  isLoadingConfig.value = true;
  dataLoadComplete.value = false;

  // 2026-10-05-chenweihua：重载后前端配置已对齐当前 (modelId, procVersion) 的服务端状态，
  // 旧 etag 一律失效（版本切换、远端变更静默刷新都会走到这里），重置为 '*' 让下次保存重新建立基线。
  currentEtag.value = '*';

  // ============================================================
  // 【20260806-P1-fix #10】版本切换时清空所有缓存字典
  // <p>背景：v8 编辑 step A → 切 v1 → 切回 v8 时，basicOptionsMap / opinionConfigs 等
  // 多个 ref 没有清空，残留 v1 数据 → 显示错乱。
  // <p>实现：罗列所有"按 step 维度缓存"的 ref，一次性清空。Map.set('', {}) 比 delete + 重建省一次 GC。
  // ============================================================
  try {
    const _cacheMaps: Array<{ name: string; ref: Ref<Record<string, any>> }> = [
      { name: 'opinionConfigs', ref: opinionConfigs },
      { name: 'basicOptionsMap', ref: basicOptionsMap },
      { name: 'visibilityConfigs', ref: visibilityConfigs },
      { name: 'timeLimitConfigs', ref: timeLimitConfigs },
      { name: 'publicAttAuthorities', ref: publicAttAuthorities },
      { name: 'stepIconConfigs', ref: stepIconConfigs },
      { name: 'efficiencyConfigs', ref: efficiencyConfigs },
      { name: 'buttonConfigs', ref: buttonConfigs },
      { name: 'stepUserConfigs', ref: stepUserConfigs },
      { name: 'routerConfigs', ref: routerConfigs },
      { name: 'appendFunConfigs', ref: appendFunConfigs },
      { name: 'collaborationConfigs', ref: collaborationConfigs },
      { name: 'storageConfigs', ref: storageConfigs },
      { name: 'formManagementConfigs', ref: formManagementConfigs },
      { name: 'operationConfigs', ref: operationConfigs },
      { name: 'splicingConfigs', ref: splicingConfigs },
      { name: 'kanbanConfigs', ref: kanbanConfigs },
      { name: 'flowSetConfigs', ref: flowSetConfigs },
      { name: 'ledgerConfigs', ref: ledgerConfigs },
      { name: 'dataOperationConfigs', ref: dataOperationConfigs },
      { name: 'startEventConfigs', ref: startEventConfigs },
      { name: 'tabLoadedCache', ref: tabLoadedCache as unknown as Ref<Record<string, any>> },
      { name: 'tabDataCache', ref: tabDataCache as unknown as Ref<Record<string, any>> },
      { name: 'attachStorageConfigs', ref: attachStorageConfigs as unknown as Ref<Record<string, any>> }
    ];
    for (const m of _cacheMaps) {
      try {
        m.ref.value = {};
      } catch (err) {
        // 单个 ref 清空失败 → 警告但继续；不让 loadConfig 整体中断
        console.warn('[loadConfig/cacheClear] 清空失败:', m.name, err);
      }
    }
    // allFlowNodeData 也需清空（前端编辑区数据源）
    allFlowNodeData.value = {};
  } catch (cacheErr) {
    console.warn('[loadConfig/cacheClear] 清空缓存时异常:', cacheErr);
  }

  try {
    let data: any = null;
    /**
     * batch-get 一并返回的服务端最新 update_time（毫秒，整版本口径）。
     * 命中时末尾就不再单独请求 /last-updated —— 两者口径完全相等（见
     * StepSettingQueryApplicationService#getBatch 的注释），少一次串行 RTT。
     */
    let batchLatestUpdatedAt = 0;

    // 路径 A（BPMN 解析，名字最完整）与路径 B（definition/list 兜底，补充缓存步骤）
    // 互不依赖，原先各自 await 是串行两次往返；并行发出可省掉一个 RTT。
    // 用 allSettled 而非 all：单路失败不影响另一路，与原先两个独立 try/catch 语义一致。
    const [primarySettled, cachedSettled] = await Promise.allSettled([
      // 20261104 性能：本页配置已由 batch-get 提供，不再要 getModelSteps 的 stepSets 快照，
      // 后端据此跳过 legacy 全量查询与逐步 JSON 序列化，返回体也不再重复携带同一份配置。
      // 其他页面（WorkNameExpressionModal / SetNumberModal 等）仍用默认 true，行为不变。
      fetchGetModelSteps(props.modelId, false),
      fetchModelSteps(props.modelId)
    ]);

    // 路径 A：从 BPMN 解析 —— 名字最完整，作为首选
    if (primarySettled.status === 'fulfilled') {
      const result: any = primarySettled.value;
      // ⚠️ request() 的 transform 对「有 code 字段的 R 响应」已经解包过一层
      //    （return response.data.data），所以这里拿到的就是 {steps, stepSets} 本体。
      //    再取一次 .data 会拿到 undefined，导致本路径静默失效、退回下面名字是 ID 的兜底路径。
      //    两种形态都兼容，避免以后 transform 行为变化时再次踩坑。
      const raw = result?.steps ? result : result?.data;
      if (raw?.steps && Array.isArray(raw.steps) && raw.steps.length > 0) {
        data = raw;
      }
    }

    // 路径 B：definition/list —— 兜底，名字已由后端用 BPMN + model_step_json 回填
    if (cachedSettled.status === 'fulfilled') {
      const cached = cachedSettled.value;
      if (cached && Array.isArray(cached) && cached.length > 0) {
        data = mergeStepSources(data, cached, props.modelId);
      }
    }

    if (data && data.steps && data.steps.length > 0) {
      // 使用后端返回的步骤数据
      /**
       * 20261104 性能：本页不再请求 getModelSteps 的 stepSets（配置由 batch-get 提供，内容重复）。
       * 只保留"真正带配置"的快照条目（非 "{}"）作为兜底：
       * mergeStepSources 会为路径 B 独有的步骤生成 stepSet='{}' 的占位项，
       * 若照旧无条件应用，会把前面 batch-get 写入的配置重置成默认值。
       */
      const realStepSets: any[] = Array.isArray((data as any).stepSets)
        ? (data as any).stepSets.filter((s: any) => s?.stepId && typeof s.stepSet === 'string' && s.stepSet !== '{}')
        : [];
      const stepSetMap: Record<string, any> = {};
      for (const s of realStepSets) {
        stepSetMap[String(s.stepId)] = s.stepSet;
      }
      const mappedSteps = data.steps.map((s: any) => {
        const sid = String(s.key || s.stepId || s.id || '');
        // 【关键修复】label 多字段 fallback，避免后端字段命名差异导致 label 为空 → 显示英文 stepId
        const labelText = normalizeStepLabel(s) || sid;
        return {
          key: sid,
          // 【修复同类下拉回显 Bug：全目录统一在数据源头补 value】
          // NSelect 的取值字段是 valueField（默认 'value'），而步骤对象历史上只有
          // { key, label }。缺 value ⇒ 所有选项的取值都是 undefined，
          // naive-ui 内部 `valOptMap.set(option[valueField], option)` 全部落在同一个
          // undefined 键上、后者覆盖前者 ⇒ 无论选哪一项，回显恒为列表最后一项
          // （步骤列表最后一项就是"结束"）。
          // 这里在唯一的 steps 构建点补 value = key，
          // 一处修好即可覆盖所有直接把 steps / publicAttStepList 当作 :options 的子面板
          // （ButtonConfigPanel、FormManagementPanel、kanban、splicing、operationConfig、
          //  AttachStorageConfig、LedgerConfig 等），且保留 key 字段不影响既有按 key 判断的逻辑。
          value: sid,
          label: labelText,
          // 【对齐UserConfigPanel内置兜底需要】保留modelId/procId
          modelId: props.modelId,
          procId: props.modelId,
          // 把可用的 stepSet 快照带下来，子组件可零网络读取；
          // 本页不再拉取 stepSets 后通常为 '{}'，子组件（UserConfigPanel / ProcessRouterPanel 等）
          // 均已有各自的分层兜底（props → 单步接口 → 本接口）会按需回源，功能不受影响。
          stepSet: stepSetMap[sid] || '{}'
        };
      });
      steps.value = mappedSteps;
      publicAttStepList.value = [...steps.value];

      // ============================================================
      // 【性能优化】批量预加载所有步骤的 basic 配置
      //
      // 优化前：切换到第一个步骤时，onStepTabChange → handleTabChange('basic')
      //         → 发送 1 次请求 → 用户看到 100~500ms 的 loading 闪烁
      //
      // 优化后：这里一次性批量加载所有步骤的完整配置（包含 basic）
      //         → 用户打开页面时已预加载，切换步骤时直接使用缓存，无 loading
      //
      // 兼容策略：
      // - 若批量加载失败，继续走原有 stepSets 加载逻辑（model_step_json 回退）
      // - 【修复后】批量加载填充所有 13 个 Tab 的配置，避免切换 Tab 时再发请求导致配置被空数据覆盖
      //
      // 【注意事项】直接写缓存，不调用 applyTabDataToConfig（会修改顶层 ref，影响当前编辑区显示）
      // ============================================================
      const allStepIds = mappedSteps.map((s: any) => s.key);
      if (allStepIds.length > 0) {
        try {
          // 20260805-fix：传入当前选择的版本号，按版本加载配置
          const batchResult = await fetchBatchGetStepSettings(props.modelId, allStepIds, selectedVersion.value);
          const batchData = (batchResult as any)?.data;
          // 记录 batch-get 自带的最新 update_time，末尾据此跳过多余的 /last-updated 请求
          batchLatestUpdatedAt = Number((batchData as any)?.latestUpdatedAt) || 0;

          if (batchData?.items && Array.isArray(batchData.items)) {
            for (const item of batchData.items) {
              const stepId = item.stepId;
              if (!stepId) continue;

              // 确保 node 已初始化
              if (!allFlowNodeData.value[stepId]) {
                allFlowNodeData.value[stepId] = { id: stepId };
              }

              // =================================================================
              // 20260805-fix[致命 bug]: 后端 batch-get 返回的是 StepSettingVO 扁平结构
              // （opinionName / opinionTip / buttonConfig(JsonNode) / userConfig(JsonNode) 等），
              // 而不是嵌套的 item.opinion / item.basic / item.form。
              // 老代码读 item.opinion.opinionTip → 永远 undefined → 14 Tab 全空白。
              // 新代码直接从扁平字段读。
              // =================================================================

              const asBool = (v: any): boolean => v === true || v === 1 || v === '1' || v === 'true';
              const asInt = (v: any, dflt = 0): number => {
                if (v === true) return 1;
                if (v === false || v == null) return dflt;
                const n = Number(v);
                return Number.isFinite(n) ? n : dflt;
              };
              // JsonNode 反序列化后可能是对象、字符串、数字。这里统一转纯对象/数组
              const asJson = (v: any): any => {
                if (v == null) return undefined;
                if (typeof v === 'string') {
                  try {
                    return JSON.parse(v);
                  } catch {
                    return v;
                  }
                }
                // JsonNode 转纯对象
                if (typeof v === 'object') {
                  try {
                    return JSON.parse(JSON.stringify(v));
                  } catch {
                    return v;
                  }
                }
                return v;
              };

              // ====== Tab 1 - 意见框 ======
              const ocHasData =
                item.opinionName != null ||
                item.opinionTip != null ||
                item.opinionStyle != null ||
                item.evaluateName != null ||
                item.feedbackCopywriting != null ||
                item.noticeTime != null;
              if (ocHasData) {
                opinionConfigs.value[stepId] = {
                  customOpinionName: item.opinionName || '',
                  opinionTip: item.opinionTip || '请输入审批意见',
                  // 2026-10-16 审计 N1：此前硬编码为 ''，后端已存的值到不了 UI；
                  // 改为回读 evaluate_name / feedback_copywriting / notice_time 三列。
                  evaluateName: item.evaluateName ?? '',
                  feedbackCopywriting: item.feedbackCopywriting ?? '',
                  noticeTime: item.noticeTime ?? '',
                  noticeExpression:
                    typeof item.noticeExpression === 'string'
                      ? item.noticeExpression
                      : item.noticeExpression
                        ? asJson(item.noticeExpression)
                        : '',
                  timeOutNoticeExpression:
                    typeof item.timeoutNoticeExpression === 'string'
                      ? item.timeoutNoticeExpression
                      : item.timeoutNoticeExpression
                        ? asJson(item.timeoutNoticeExpression)
                        : '',
                  autoUserList: Array.isArray(item.autoUserList) ? item.autoUserList : asJson(item.autoUserList) || [],
                  timeOutFeedbackUserList: Array.isArray(item.timeoutFeedbackUserList)
                    ? item.timeoutFeedbackUserList
                    : asJson(item.timeoutFeedbackUserList) || []
                };
              }

              // ====== Tab 1 - 基本选项 ======
              const boOpts = {
                showQuick: asBool(item.showQuick),
                showAgree: asBool(item.showAgree),
                showEvaluate: asBool(item.showEvaluate),
                showFeedbackTime: asBool(item.showFeedbackTime),
                enableNotice: asBool(item.enableNotice),
                showCustomLabel: asBool(item.showCustomLabel),
                showProcessStepChart: asBool(item.showProcessStepChart ?? 1),
                showPublicAtt: asBool(item.showPublicAtt ?? 1),
                showOpinionEdit: asBool(item.showOpinionEdit),
                backUpOpinionAbled: asBool(item.backupOpinionAbled),
                showRelatedData: asBool(item.showRelatedData),
                showAutographPhoto: asBool(item.showAutographPhoto),
                showStartTime: asBool(item.showStartTime),
                showConsumeTime: asBool(item.showConsumeTime),
                showEditDelOption: asBool(item.showEditDelOption ?? 1),
                opinionPosition: asBool(item.opinionPosition),
                userSelectInDetail: asBool(item.userSelectInDetail),
                requiredOption: asBool(item.requiredOption),
                requiredOpinion: asBool(item.requiredOpinion),
                agreeRequired: asBool(item.agreeRequired),
                disagreeRequired: asBool(item.disagreeRequired),
                menuTypeId: item.menuTypeId || ''
              };
              const boStyle = {
                pcStepShowPosition: item.pcStepPosition || 'up',
                pcStepShowStyle: item.pcStepStyle || '1',
                opinionStyle: item.opinionStyle || '1'
              };
              const boAnyData =
                Object.values(boOpts).some(v => v) || Object.values(boStyle).some(v => v && v !== '1' && v !== 'up');
              if (boAnyData) {
                basicOptionsMap.value[stepId] = { ...boOpts, ...boStyle };
              }

              // ====== Tab 1 - 可见性 ======
              // 后端返回 stepShow / showStepList 是 JsonNode（序列化后是对象/字符串）
              const parseVisList = (raw: any): string[] => {
                if (!raw) return [];
                if (Array.isArray(raw)) return raw.map(String);
                const parsed = asJson(raw);
                if (Array.isArray(parsed)) return parsed.map(String);
                return [];
              };
              const stepShowRaw = asJson(item.stepShow);
              const stepAttShowRaw = asJson(item.stepAttShow);
              const opinionShowRaw = asJson(item.opinionShow);
              const visData = {
                stepShow: typeof stepShowRaw === 'string' ? stepShowRaw : (stepShowRaw?.display ?? 'allStep'),
                stepAttShow:
                  typeof stepAttShowRaw === 'string' ? stepAttShowRaw : (stepAttShowRaw?.display ?? 'allStep'),
                opinionShow:
                  typeof opinionShowRaw === 'string' ? opinionShowRaw : (opinionShowRaw?.display ?? 'allStep'),
                showStepList: parseVisList(item.showStepList),
                showAttStepList: parseVisList(item.showAttStepList),
                showOpinionStepList: parseVisList(item.showOpinionStepList)
              };
              if (item.stepShow != null || item.showStepList != null) {
                visibilityConfigs.value[stepId] = visData;
              }

              // ====== Tab 1 - 限时设置 ======
              const tlHas = item.limitTime != null || item.reminderTime != null || item.weekDayExclude != null;
              if (tlHas) {
                const weekDay = asJson(item.weekDayExclude);
                timeLimitConfigs.value[stepId] = {
                  limitTime: asInt(item.limitTime),
                  limitTimeCalMode: item.limitTimeCalMode || 'submitTime',
                  reminderTime: asInt(item.reminderTime),
                  reminderNumber: asInt(item.reminderNumber),
                  reminderInterval: asInt(item.reminderInterval),
                  nextStepUser: asBool(item.nextStepUser),
                  allStepUser: asBool(item.allStepUser),
                  flowSponsor: asBool(item.flowSponsor),
                  assignStepUser: asBool(item.assignStepUser),
                  assignUser: asBool(item.assignUser),
                  assignStepUserModel: Array.isArray(item.assignStepUserModel)
                    ? item.assignStepUserModel
                    : (asJson(item.assignStepUserModel) ?? []),
                  assignUserList: Array.isArray(item.assignUserList)
                    ? item.assignUserList
                    : (asJson(item.assignUserList) ?? []),
                  weekDayExclude: Array.isArray(weekDay) ? weekDay : [],
                  autoUserList: Array.isArray(item.autoUserList)
                    ? item.autoUserList
                    : (asJson(item.autoUserList) ?? []),
                  timeOutFeedbackUserList: Array.isArray(item.timeoutFeedbackUserList)
                    ? item.timeoutFeedbackUserList
                    : (asJson(item.timeoutFeedbackUserList) ?? [])
                };
              }

              // ====== Tab 1 - 公共附件权限 ======
              if (item.publicAttAuthority) {
                publicAttAuthorities.value[stepId] = asJson(item.publicAttAuthority) ?? item.publicAttAuthority;
              }

              // ====== Tab 1 - 效率评价 ======
              if (item.efficiencyConfig) {
                efficiencyConfigs.value[stepId] = asJson(item.efficiencyConfig) ?? item.efficiencyConfig;
              }

              // ====== Tab 1 - 图标 ======
              if (item.iconType != null || item.iconImgurl) {
                stepIconConfigs.value[stepId] = {
                  iconType: asInt(item.iconType, 1),
                  imgurl: item.iconImgurl || '',
                  imgurl2: item.iconImgurl2 || '',
                  imgurl3: item.iconImgurl3 || ''
                };
              }

              // ====== Tab 2 - 按钮配置 ======
              if (item.buttonConfig) {
                const bc = asJson(item.buttonConfig);
                if (bc && typeof bc === 'object' && Object.keys(bc).length > 0) {
                  buttonConfigs.value[stepId] = bc;
                }
              }

              // ====== Tab 3 - 用户设置 ======
              if (item.userConfig) {
                const uc = asJson(item.userConfig);
                if (uc && typeof uc === 'object' && Object.keys(uc).length > 0) {
                  stepUserConfigs.value[stepId] = uc;
                }
              }

              // ====== Tab 4 - 表单管理 ======
              if (item.formConfig) {
                const fc = asJson(item.formConfig);
                // 2026-10-16 审计 N7：原实现要求 formList 是非空数组才接收整个对象，
                // 只要没绑表单，publicMode / spliceStepList / tableConfig 等全部被丢弃。
                // 改为对象即接收（formList 缺失时由面板默认值兜底）。
                if (fc && typeof fc === 'object') {
                  formManagementConfigs.value[stepId] = fc as any;
                }
              }

              // ====== 开始事件配置（conditionSubmit / eventSubmit / apiSubmit）======
              // 2026-10-16 审计 N9：新增回读，合并进已有的 startEventConfigs 缓存；
              // timingSubmit 仍由独立的 timing-submit-rule 接口负责，此处不覆盖。
              if (item.startEventConfig) {
                const sec = asJson(item.startEventConfig);
                if (sec && typeof sec === 'object') {
                  startEventConfigs.value[stepId] = {
                    ...createDefaultStartEventConfig(),
                    ...(startEventConfigs.value[stepId] || {}),
                    ...(sec as any)
                  };
                  if (allFlowNodeData.value[stepId]) {
                    allFlowNodeData.value[stepId].startEventConfig = JSON.parse(
                      JSON.stringify(startEventConfigs.value[stepId])
                    );
                  }
                }
              }

              // ====== Tab 5 - 自动化 ======
              if (item.automationConfig) {
                const ac = asJson(item.automationConfig);
                if (ac) routerConfigs.value[stepId] = ac;
              }

              // ====== Tab 6 - 附加操作 ======
              if (item.attachConfig) {
                const atc = asJson(item.attachConfig);
                if (atc) {
                  // 拆 appendFunList 与 attachStorageConfig
                  // 2026-10-16 审计 N15：`?? atc` 的兜底会把整个 attachConfig 写进
                  // appendFunConfigs 槽位，形状污染后被面板当默认值渲染再回存。改为只取子对象。
                  appendFunConfigs.value[stepId] = (atc as any).appendFunList ?? {};
                  if ((atc as any).attachStorageConfig) {
                    attachStorageConfigs.value[stepId] = (atc as any).attachStorageConfig;
                  }
                }
              }

              // ====== Tab 7 - 协同工作 ======
              if (item.collaborationConfig) {
                const cc = asJson(item.collaborationConfig);
                if (cc) collaborationConfigs.value[stepId] = cc;
              }

              // ====== Tab 8 - 存储配置 ======
              if (item.storageConfig) {
                const sc = asJson(item.storageConfig);
                if (sc) storageConfigs.value[stepId] = sc;
              }

              // ====== Tab 9 - 数据操作 ======
              if (item.dataOperationConfig) {
                const dc = asJson(item.dataOperationConfig);
                if (dc) dataOperationConfigs.value[stepId] = dc;
              }

              // ====== Tab 10 - 数据台账 ======
              if (item.ledgerConfig) {
                const lc = asJson(item.ledgerConfig);
                if (lc) ledgerConfigs.value[stepId] = lc;
              }

              // ====== Tab 11 - 联动操作 ======
              if (item.operationConfig) {
                const oc = asJson(item.operationConfig);
                if (oc) {
                  operationConfigs.value[stepId] = oc;
                  flowSetConfigs.value[stepId] = oc;
                }
              }

              // ====== Tab 12 - 应用看板 ======
              if (item.kanbanConfig) {
                const kc = asJson(item.kanbanConfig);
                if (kc) kanbanConfigs.value[stepId] = kc;
              }

              // ====== Tab 13 - 拼接设置 ======
              if (item.splicingConfig) {
                const sp = asJson(item.splicingConfig);
                // 2026-10-16 审计 N2：拼接设置的真实结构就是数组（splicingSet），
                // 原 `!Array.isArray(sp)` 守卫会把数组整条丢弃，导致每次加载 Tab 都是空的。
                // 改为数组与对象都接受。
                if (sp && typeof sp === 'object') {
                  splicingConfigs.value[stepId] = sp;
                }
              }

              // =================================================================
              // 同步到 allFlowNodeData（handleSave 从这里读取 → 字段名用前端代码习惯的）
              // =================================================================
              const node = allFlowNodeData.value[stepId];
              if (node) {
                node.basic = {
                  ...(node.basic || {}),
                  options: basicOptionsMap.value[stepId] || node.basic?.options || {},
                  menuTypeId: item.menuTypeId || '',
                  customOpinionName: item.opinionName || '',
                  opinionTip: item.opinionTip || '请输入审批意见',
                  pcStepShowPosition: item.pcStepPosition || node.basic?.pcStepShowPosition || 'up',
                  pcStepShowStyle: item.pcStepStyle || node.basic?.pcStepShowStyle || '1',
                  opinionStyle: item.opinionStyle || '1',
                  stepShow: visibilityConfigs.value[stepId]?.stepShow,
                  stepAttShow: visibilityConfigs.value[stepId]?.stepAttShow,
                  opinionShow: visibilityConfigs.value[stepId]?.opinionShow,
                  limitTime: timeLimitConfigs.value[stepId]
                    ? {
                        hour: timeLimitConfigs.value[stepId].limitTime,
                        calMode: timeLimitConfigs.value[stepId].limitTimeCalMode
                      }
                    : undefined,
                  reminder: timeLimitConfigs.value[stepId]
                    ? {
                        min: timeLimitConfigs.value[stepId].reminderTime,
                        number: timeLimitConfigs.value[stepId].reminderNumber,
                        interval: timeLimitConfigs.value[stepId].reminderInterval
                      }
                    : undefined,
                  reminderUser: timeLimitConfigs.value[stepId]
                    ? {
                        nextStepUser: timeLimitConfigs.value[stepId].nextStepUser,
                        allStepUser: timeLimitConfigs.value[stepId].allStepUser,
                        flowSponsor: timeLimitConfigs.value[stepId].flowSponsor,
                        assignStepUser: timeLimitConfigs.value[stepId].assignStepUser,
                        assignUser: timeLimitConfigs.value[stepId].assignUser,
                        assignStepUserList: timeLimitConfigs.value[stepId].assignStepUserModel,
                        assignUserList: timeLimitConfigs.value[stepId].assignUserList
                      }
                    : undefined,
                  weekDayExclude: timeLimitConfigs.value[stepId]?.weekDayExclude,
                  noticeExpression: asJson(item.noticeExpression),
                  timeOutNoticeExpression: asJson(item.timeoutNoticeExpression)
                };
                // 同步 form
                if (formManagementConfigs.value[stepId]?.formList?.length > 0) {
                  node.form = formManagementConfigs.value[stepId];
                }
                // 同步 userSet/stepUser
                if (stepUserConfigs.value[stepId]) {
                  node.stepUser = stepUserConfigs.value[stepId];
                  node.userSet = stepUserConfigs.value[stepId];
                }
                // 同步 automation/routerConfig
                if (routerConfigs.value[stepId]) {
                  node.routerConfig = routerConfigs.value[stepId];
                  node.automation = routerConfigs.value[stepId];
                }
                if (appendFunConfigs.value[stepId]) {
                  node.appendFunConfig = appendFunConfigs.value[stepId];
                }
                if (collaborationConfigs.value[stepId]) {
                  node.collaboration = collaborationConfigs.value[stepId];
                  node.sign = collaborationConfigs.value[stepId];
                }
                if (storageConfigs.value[stepId]) {
                  node.fileSaveObj = storageConfigs.value[stepId];
                }
                if (attachStorageConfigs.value[stepId]) {
                  node.attachStorageConfig = attachStorageConfigs.value[stepId];
                }
                if (kanbanConfigs.value[stepId]) {
                  node.flowkbSet = kanbanConfigs.value[stepId];
                }
                if (operationConfigs.value[stepId]) {
                  node.operationSet = operationConfigs.value[stepId];
                  node.flowSet = operationConfigs.value[stepId];
                }
                if (splicingConfigs.value[stepId]) {
                  node.splicingSet = splicingConfigs.value[stepId];
                }
                if (item.fileSaveObj) node.fileSaveObj = item.fileSaveObj;
                if (item.attachStorageConfig) node.attachStorageConfig = item.attachStorageConfig;
                else if (item.attachConfig && (item.attachConfig as any).attachStorageConfig) {
                  node.attachStorageConfig = (item.attachConfig as any).attachStorageConfig;
                }
                if (item.kanban) node.flowkbSet = item.kanban;
                if (item.flowSet) node.operationSet = item.flowSet;
                if (item.splicing) node.splicingSet = item.splicing;
              }

              // 标记所有 Tab 已加载（批量预加载全量配置，无需懒加载）
              markStepTabsLoaded(stepId);

              // 【20260804 修复-5】为所有 Tab cache 写入默认占位值
              // 旧逻辑：依赖用户访问 Tab 时子组件 emit update 事件来初始化 cache，
              //          未访问过的 Tab cache 永远是 undefined，保存时会发送空对象覆盖 DB 原值。
              // 新逻辑：loadConfig 时主动为每个 step 的每个 Tab cache 写入默认结构。
              //          这样 handleSave 时 hasCache(stepKey) 判断为 true，
              //          但 cache 值与 DB 原值一致（都是默认空），不会造成数据丢失。
              initStepTabCachesWithDefaults(stepId);
            }

            // 【关键修复】批量加载完成后，刷新当前步骤的 curFlowNodeData
            // 原因：steps watch 先于批量加载执行，已为每个步骤创建了空白的 allFlowNodeData；
            // loadBasicOptions 被触发时 allFlowNodeData["step1"] 已存在，用空白默认值初始化了 curFlowNodeData。
            // 批量数据虽写入了配置缓存，但 curFlowNodeData 仍是空白。
            // 此处设置 batchDataReady 并调用 reloadCurFlowNodeData()，确保当前步骤显示真实数据。
            batchDataReady.value = true;
            logSync('=== 批量预加载完成 ===', {
              stepIds: Object.keys(basicOptionsMap.value)
            });
            reloadCurFlowNodeData();
          }

          // 20261105-chenweihua：batch-get 用 emptyStepIds 表达「该步骤从未配置」，后端
          // insertOne 也约定空配置不落库，这是正常空态而非错误。此前只遍历 items，
          // 未配置步骤没有任何 Tab 标记，用户一切 Tab 就走单条 get；后端按「行不存在」
          // 返回 404，编辑器弹错且 Tab 空白。此处与 items 同口径补齐标记与默认缓存，
          // 让空态步骤按默认值渲染，保存时由后端决定是否落库。
          const emptyStepIds = batchData?.emptyStepIds;
          if (Array.isArray(emptyStepIds)) {
            markEmptyStepsAsLoaded(emptyStepIds);
            const emptyIds = (emptyStepIds as unknown[]).filter(
              (id): id is string => typeof id === 'string' && id.length > 0
            );
            // 当前步骤若是「未配置」步骤，上面 reloadCurFlowNodeData 是在补默认之前执行的，
            // 其 buttonConfig 还是空对象；这里再刷一次，保证保存时取到刚补全的默认按钮配置。
            if (emptyIds.includes(activeStepKey.value)) {
              reloadCurFlowNodeData();
            }
            // 20261110-chenweihua：把「从未配置过」步骤的兜底默认配置静默落库。
            // 这样新建定义后第一次进入本页，默认配置就写进了 fe_wf_step_setting_legacy；
            // 之后流程设置页上的勾选状态全部来自后端返回，而不是前端临时补值。
            // 不 await：落库失败不影响页面渲染，用户仍可手动保存。
            persistDefaultStepSettings(emptyIds);
          }
        } catch (e) {
          console.warn('[loadConfig] 批量加载配置失败，回退到 stepSets:', e);
        }
      }

      // 处理 stepSets 数据（每个步骤的详细配置）
      // 【关键】将后端返回的每步骤配置加载到 allFlowNodeData（与旧tr对齐）
      // 20261104：只处理真正带配置的快照（realStepSets），空占位项不再覆盖 batch-get 结果
      if (realStepSets.length > 0) {
        for (const stepSet of realStepSets) {
          const stepId = stepSet.stepId;
          if (!stepId) {
            continue;
          }

          // 解析 stepSet 和 flowSet JSON
          // 【兜底】防御 model_step_json 历史脏数据：有时 stepSet 是字符串里有 \" 转义，
          // JSON.parse 一次后某个字段值仍是 JSON 字符串，再 parse 一次才到对象。
          const stepSetJson = parseJson(stepSet.stepSet, {});
          const flowSet = parseJson(stepSet.flowSet, {});

          // 加载各配置项到缓存（用于模板显示）
          opinionConfigs.value[stepId] = stepSetJson.opinion || { ...opinionConfig.value };
          // 【关键修复】basicOptionsMap 在前端有两套不一致用法：
          //   - 保存路径 buildStepSet 把 basicOptionsMap[stepKey] 当作 basic 整体（期望 19 boolean + menuTypeId + ... 扁平）
          //   - 加载路径 line 1376 把 basicOptionsMap[stepKey] 当作 basic.options 内层（也是 19 boolean）
          // 这两个用法语义其实都是"扁平 19 boolean + 扩展字段"，所以这里取 stepSetJson.basic?.options
          // 作为扁平字段来源，与 buildStepSet 期望对齐。
          // 【脏数据兼容】DB 历史上可能因 options 重复嵌套被污染（最多 4 层），这里递归剥到最内层
          // 【关键修复】必须同时复制 menuTypeId 和其他 basic 级别的字段，否则业务分类保存后丢失
          const unwrappedOptions = unwrapNestedOptions(stepSetJson.basic?.options || stepSetJson.basic) || {
            ...basicOptions.value
          };
          basicOptionsMap.value[stepId] = {
            ...unwrappedOptions,
            menuTypeId: stepSetJson.basic?.menuTypeId || '',
            pcStepShowPosition: stepSetJson.basic?.pcStepShowPosition || 'up',
            pcStepShowStyle: stepSetJson.basic?.pcStepShowStyle || '1',
            opinionStyle: stepSetJson.basic?.opinionStyle || '1'
          };

          visibilityConfigs.value[stepId] = stepSetJson.visibility || { ...visibilityConfig.value };
          timeLimitConfigs.value[stepId] = stepSetJson.timeLimit || {};
          publicAttAuthorities.value[stepId] = stepSetJson.publicAttAuthority || {};
          stepIconConfigs.value[stepId] = stepSetJson.stepIconConfig || {};
          efficiencyConfigs.value[stepId] = stepSetJson.efficiencyConfig || {};
          // 【20261013-chenweihua】stepSetJson 自身是对象，但 stepSetJson.buttonConfig 这个
          // **内层字段** 同样是 DB 里的 JSON 文本，直接用仍会让 buttonConfigs[stepId] 变成字符串，
          // 在 loadSubPanelConfigs 里触发 Cannot create property on string。必须再解一层。
          buttonConfigs.value[stepId] =
            normalizeButtonConfig(stepSetJson.buttonConfig) ?? normalizeButtonConfig(flowSet.buttonConfig) ?? {};

          // 存储配置 - 【新增对齐tr: fileSaveObj】
          storageConfigs.value[stepId] = stepSetJson.fileSaveObj || {
            fileName: '',
            fileHref: '',
            storageContent: [],
            fileFormat: [],
            type: null
          };

          // 附件存储名称配置 - 【新增：AttachStorageConfig】
          attachStorageConfigs.value[stepId] = stepSetJson.attachStorageConfig || {
            storageTag: { name: '', config: [] },
            chooseTag: { name: '', config: [] }
          };

          // 【关键】初始化 allFlowNodeData[stepId] - 与旧tr allFlowNodeData 对齐
          // 这样切换步骤时可以直接从 allFlowNodeData 获取完整数据
          // 【关键修复】原代码 `stepSetJson.basic?.options || { ...basicOptions.value }`
          // 会把"当前顶层 ref"的值塞给所有步骤初始化，造成协作加载时的"协同"假象。
          // 修复：用 step 自己缓存的 basicOptionsMap[stepId]，没值就用 inline default（不要跨步骤取顶层 ref）。
          const inlineBasicDefaults = {
            showQuick: true,
            showAgree: true,
            showEvaluate: false,
            showFeedbackTime: false,
            enableNotice: false,
            showCustomLabel: false,
            showProcessStepChart: true,
            showPublicAtt: true,
            showOpinionEdit: true,
            backUpOpinionAbled: false,
            showRelatedData: true,
            showAutographPhoto: true,
            showStartTime: false,
            showConsumeTime: false,
            showEditDelOption: true,
            opinionPosition: false,
            userSelectInDetail: false,
            requiredOption: false,
            requiredOpinion: false,
            agreeRequired: false,
            disagreeRequired: false
          };
          allFlowNodeData.value[stepId] = {
            id: stepId,
            firstStep: 0,
            // 20261120-重复键修复：本对象后面还有一个 form 键（stepSetJson.form || 默认对象），
            // 对象字面量后者覆盖前者 ⇒ 这里写的 form 一直是死代码，删除。
            basic: {
              // 意见框相关
              isOpinionEfficiency: stepSetJson.isOpinionEfficiency || false,
              options: stepSetJson.basic?.options || basicOptionsMap.value[stepId] || inlineBasicDefaults,
              menuTypeId: stepSetJson.basic?.menuTypeId || '',
              customOpinionName: stepSetJson.basic?.customOpinionName || '',
              opinionTip: stepSetJson.basic?.opinionTip || '请输入审批意见',
              evaluateName: stepSetJson.basic?.evaluateName || '',
              feedbackCopywriting: stepSetJson.basic?.feedbackCopywriting || '',
              noticeTime: stepSetJson.basic?.noticeTime || '',
              autoUser: stepSetJson.basic?.autoUser || null,
              timeOutFeedbackUser: stepSetJson.basic?.timeOutFeedbackUser || null,
              // noticeExpression 可能是字符串（数据库存储）或对象（批量加载），统一转为对象格式
              noticeExpression: (() => {
                const raw = stepSetJson.basic?.noticeExpression;
                return typeof raw === 'object' && raw !== null
                  ? raw
                  : { autoBeginNumber: 1, autoNumberLength: 0, workNameExpression: String(raw || '') };
              })(),
              timeOutNoticeExpression: (() => {
                const raw = stepSetJson.basic?.timeOutNoticeExpression;
                return typeof raw === 'object' && raw !== null
                  ? raw
                  : { autoBeginNumber: 1, autoNumberLength: 0, workNameExpression: String(raw || '') };
              })(),
              // 样式相关
              pcStepShowPosition: stepSetJson.basic?.pcStepShowPosition || stepSetJson.pcStepShowPosition || 'up',
              pcStepShowStyle: stepSetJson.basic?.pcStepShowStyle || stepSetJson.pcStepShowStyle || '1',
              opinionStyle: stepSetJson.basic?.opinionStyle || stepSetJson.opinionStyle || '1',
              // 可见性相关
              stepShow: stepSetJson.basic?.stepShow || { display: 'allStep', stepList: [] },
              stepAttShow: stepSetJson.basic?.stepAttShow || { display: 'allStep', stepList: [] },
              opinionShow: stepSetJson.basic?.opinionShow || { display: 'allStep', stepList: [] },
              // 限时相关
              limitTime: stepSetJson.basic?.limitTime || { hour: 0, calMode: 'submitTime' },
              aboutToTime: stepSetJson.basic?.aboutToTime || { min: 0 },
              reminder: stepSetJson.basic?.reminder || { min: 0, number: 0, interval: 0 },
              reminderUser: stepSetJson.basic?.reminderUser || {
                nextStepUser: false,
                allStepUser: false,
                flowSponsor: false,
                assignStepUser: false,
                assignUser: false,
                assignStepUserList: [],
                assignUserList: []
              },
              weekDayExclude: stepSetJson.basic?.weekDayExclude || [],
              // 功能开关
              funChoose: stepSetJson.basic?.funChoose || { copyTo: false, comment: false, entrust: false },
              // 公共附件权限
              publicAtt: stepSetJson.basic?.publicAtt ||
                stepSetJson.publicAttAuthority || {
                  userCrossAuthority: { value: true, attFun: { edit: false, read: false, download: false } },
                  tempSignUser: [
                    { type: 'do', value: false, attFun: { edit: false, read: false, download: false } },
                    { type: 'done', value: false, attFun: { edit: false, read: false, download: false } }
                  ],
                  ccUser: { value: true, attFun: { edit: false, read: false, download: false } },
                  otherStep: [{ stepIds: [], value: true, attFun: { edit: false, read: false, download: false } }]
                },
              // 功能配置
              funConfig: stepSetJson.basic?.funConfig ||
                flowSet.buttonConfig || {
                  sponsor: { do: [], done: [] },
                  signUser: { do: [], done: [] },
                  tempSignUser: { do: [], done: [] },
                  ccSignUser: { do: [], done: [] },
                  assignUser: { userList: [], userName: '', do: [], done: [] },
                  sponsorBtnList: [],
                  signBtnList: [],
                  tempSignBtnList: [],
                  ccSignBtnList: [],
                  assignBtnList: [],
                  sponsorActionList: [],
                  signActionList: [],
                  tempSignActionList: [],
                  ccSignActionList: [],
                  assignActionList: []
                },
              // 效率评价
              stepOpinionEfficiency: stepSetJson.basic?.stepOpinionEfficiency ||
                stepSetJson.stepOpinionEfficiency || [
                  { operator: 'GT', min: 120, minTwo: 0, starNum: 3, starAlias: '拖延', starAliasColor: '#F41E11' },
                  { operator: 'GT', min: 60, minTwo: 0, starNum: 4, starAlias: '正常', starAliasColor: '#0376F6' },
                  { operator: 'LT', min: 60, minTwo: 0, starNum: 5, starAlias: '很好', starAliasColor: '#1AD295' }
                ],
              // 图标配置
              stepIconList: stepSetJson.basic?.stepIconList ||
                stepSetJson.stepIconConfig || { iconType: 1, imgurl: '', imgurl2: '', imgurl3: '' }
            },
            // 用户设置
            stepUser: stepSetJson.stepUser || {
              showSponsor: false,
              checkSponsor: false,
              checkParticipantUser: false,
              checkCopyUser: false,
              sponsorList: [],
              participantList: [],
              copyList: [],
              allowSelectUser: true,
              noPopModel: false,
              skip: '',
              handleType: '',
              handleTypeUserName: '',
              handleTypeUser: []
            },
            // 签收配置
            sign: stepSetJson.sign || {
              signOrder: 'free',
              signNoticeRule: 'all',
              sponsorSubmitRule: { type: 'num', value: 1, forceSubmit: false },
              notSponsorSubmitRule: { type: 'lastUser', value: '' },
              signOpinionOption: true,
              signOpinionMaskFlag: false
            },
            // 表单配置
            form: stepSetJson.form || {
              formDisplay: 'splice',
              formTitleDisplay: ['PC', 'APP'],
              tabPosition: 'bottom',
              publicMode: ['attachment', 'opinion', 'relatedData'],
              moreFormPosition: 'formRight',
              spliceStepList: [],
              formList: [],
              tableConfig: ['showToolbar', 'showActionBar', 'addSheet', 'editSheet'],
              showRange: '',
              editRange: '',
              sheet: '',
              documentMode: []
            },
            // 文件存储配置 - 【对齐tr: fileSaveObj】
            fileSaveObj: stepSetJson.fileSaveObj || {
              fileName: '',
              fileHref: '',
              storageContent: [],
              fileFormat: [],
              type: null
            },
            // 附件存储名称配置 - 【新增：AttachStorageConfig】
            attachStorageConfig: stepSetJson.attachStorageConfig || {
              storageTag: { name: '', config: [] },
              chooseTag: { name: '', config: [] }
            },
            // 应用看板配置 - 【对齐tr: flowkbSet】
            flowkbSet: stepSetJson.flowkbSet || {
              option: true,
              tabStep: {
                tabFlag: false,
                stepFlag: false,
                showTabFlag: false,
                tabStepStyle: '1',
                tabStepIdList: []
              },
              listStep: {
                listFlag: false,
                listStepStyle: '1',
                badgeStyle: '1',
                listPosition: 'top',
                listStepIdList: []
              },
              statisticsFlag: false,
              statistics: []
            },
            // 拼接设置配置
            splicingSet: stepSetJson.splicingSet || [],
            // 数据操作配置
            flowSet: flowSet.dataOperation || flowSet.flowSet || []
          };
        }
      }

      // 设置当前选中的步骤为第一个
      const firstStep = steps.value[0]?.key;
      if (firstStep) {
        activeStepKey.value = firstStep;
        prevStepKey.value = firstStep;
        currentStepIndex.value = 0;

        // 懒加载优化：如果 stepSets 已有数据（从 model_step_json 缓存加载），标记 basic 为已加载
        // 这样 handleTabChange('basic') 会直接使用缓存，不发网络请求
        if (realStepSets.length > 0) {
          tabLoadedCache.value[`${firstStep}:basic`] = true;
        }

        // 【关键】加载第一个步骤的配置到当前编辑区
        nextTick(() => {
          loadBasicOptions(firstStep);
          // 更新共享步骤列表
          setShareFormStepList();
          // 标记配置数据已就绪，模板可以安全渲染
          configReady.value = true;
        });
      }
    } else {
      message.warning('业务还没有设置步骤');
    }

    dataLoadComplete.value = true;
    // 初始化附加操作按钮列表 - 【对齐tr: initStepFunConfig中的stepAppendFunDefineList加载】
    initStepAppendFunDefineList();
    // 加载表单选项列表 - 【对齐tr: getAllForms，加载表单树选择数据】
    loadFormOptions();
    // 确保即使没有步骤也标记为就绪（避免无限loading）
    if (!configReady.value) {
      configReady.value = true;
    }

    // 【跨设备同步】记录本次加载到的服务器最新 update_time，作为后续轮询对比基准
    // 2026-10-05-chenweihua：与 checkRemoteUpdate 同口径传版本号，避免跨版本时间戳抬高基准。
    // 20261104 性能：batch-get 已返回同口径的 latestUpdatedAt（整版本聚合，与原接口恒等），
    // 命中时直接复用，省掉一次串行请求；batch-get 失败（回退 stepSets 路径）时才回源查询。
    if (batchLatestUpdatedAt > 0) {
      lastLoadedUpdateTime.value = batchLatestUpdatedAt;
    } else {
      try {
        const tsRes = await fetchStepSettingLastUpdated(props.modelId, selectedVersion.value || props.procVersion);
        const ts = (tsRes as any)?.data?.lastUpdated ?? 0;
        lastLoadedUpdateTime.value = ts;
      } catch (e) {
        // 20261019-chenweihua-原 console.log 已随控制台降噪移除，保留空实现
      }
    }
  } catch (error) {
    console.error('加载配置失败:', error);
    message.error('加载配置失败');
    dataLoadComplete.value = true;
    configReady.value = true; // 出错时也标记为就绪，避免无限loading
  } finally {
    loading.value = false;
    isLoadingConfig.value = false;
  }
}

/** 初始化附加操作按钮列表 - 【对齐tr: initStepFunConfig中的stepAppendFunDefineList加载】 */
function initStepAppendFunDefineList() {
  // 从功能定义列表加载 - 【对齐tr: instFunDefineList】
  stepAppendFunDefineList.value = [
    { value: 'submit', label: '提交' },
    { value: 'saveDraft', label: '暂存' },
    { value: 'addTempSignUser', label: '临时增加经办人' },
    { value: 'copyTo', label: '抄送' },
    { value: 'sendBack', label: '退回' },
    { value: 'entrust', label: '委托' },
    { value: 'instLog', label: '日志' },
    { value: 'procImage', label: '业务图' },
    { value: 'freeSubmit', label: '自由跳转' },
    { value: 'instEnd', label: '结束' },
    { value: 'deleteFlow', label: '删除流程' },
    { value: 'holdUp', label: '挂起' },
    { value: 'instInfo', label: '业务处理详情' },
    { value: 'print', label: '打印' },
    { value: 'subscribeTo', label: '订阅动态' }
  ];
}

/**
 * 将表单设计记录转换为 NTreeSelect 需要的格式
 * 后端 /admin/formDesign/findFormPage 返回的 records[] 结构为：
 *   { formId, formVersion, formName, formGroup, ... }
 * 但 NTreeSelect 的叶子节点需要 value 字段（用于回显与表单选择），
 * 且 FormManagementPanel.addForm() 通过 value.split('.', 3) 解析 formId/version/formName。
 *
 * 同时为了与 formDesign 分类树兼容，我们按 formGroup 名称分组生成两级树。
 */
function buildFormTreeData(records: any[], groupMap: Record<string, string>): any[] {
  if (!Array.isArray(records) || records.length === 0) return [];

  const groups = new Map<string, any>();
  const ungrouped: any[] = [];

  for (const r of records) {
    const formId = r.formId ?? r.id;
    const formVersion = r.formVersion ?? r.version ?? '1';
    const formName = r.formName ?? r.name ?? '';
    if (formId == null || formId === '') continue;

    const value = `${formId}.${formVersion}.${formName}`;
    const leaf = {
      key: value,
      label: formName,
      value,
      formId: String(formId),
      formVersion: String(formVersion),
      formName,
      editFlag: r.editFlag ?? false,
      isLeaf: true
    };

    const groupId = r.formGroup != null && r.formGroup !== '' ? String(r.formGroup) : '';
    if (groupId && groupMap[groupId]) {
      const groupName = groupMap[groupId];
      if (!groups.has(groupId)) {
        groups.set(groupId, {
          key: `group_${groupId}`,
          label: groupName,
          value: `group_${groupId}`,
          isLeaf: false,
          // 重要：不要设 disabled: true —— Naive UI 的 NTreeSelect 会把 disabled
          // 级联到所有子节点，导致下拉完全空白。改用前缀 "分组-" 让 addForm 过滤
          children: []
        });
      }
      groups.get(groupId)!.children.push(leaf);
    } else {
      ungrouped.push(leaf);
    }
  }

  const result: any[] = [];
  for (const g of groups.values()) result.push(g);
  // 未分类的表单统一放到"未分类"分组下，保持树形结构
  if (ungrouped.length > 0) {
    result.push({
      key: 'group_uncategorized',
      label: '未分类',
      value: 'group_uncategorized',
      isLeaf: false,
      children: ungrouped
    });
  }
  return result;
}

/**
 * 加载表单选项列表 - 【对齐tr: getAllForms，加载表单树选择数据】
 *
 * 流程：
 * 1. 调用 fetchGetAppClassifyTreeByBusinessType('form') 获取表单分类树（用于分组展示）
 * 2. 调用 getFormDesignList() 获取所有表单列表（GET /admin/formDesign/findFormList 返回 R<List<...>>）
 * 3. 将分类树扁平化为 id→name 映射，再调用 buildFormTreeData 生成 formopts 树
 *
 * 响应兼容：
 * getFormDesignList 在新版 transform 已解包 R 包装的情况时，
 * 后续返回的可能是 records 数组（因为 response.data.data 是一个 List）
 * 但 createFlatRequest 的 transform 在没有 total/rows 时仍走 fallback 分支
 *   返回 response.data.data = List<FormDesignVO>
 * 此时 list = res 是数组本身。
 *
 * 为防止其它场景（含 R 解包失败、wrapper 返回 R 对象等），统一做数组兼容。
 */
async function loadFormOptions() {
  try {
    // 1) 加载表单分类，用于按 formGroup 分组展示
    const groupMap: Record<string, string> = {};
    try {
      const treeRes: any = await fetchGetAppClassifyTreeByBusinessType('form');
      const treeData = Array.isArray(treeRes) ? treeRes : (treeRes?.data ?? []);
      const walk = (nodes: any[]) => {
        if (!Array.isArray(nodes)) return;
        for (const n of nodes) {
          const id = n?.id ?? n?.classifyId ?? n?.value;
          const name = n?.classifyName ?? n?.name ?? n?.label ?? '';
          if (id != null && name) groupMap[String(id)] = name;
          if (n?.children) walk(n.children);
        }
      };
      walk(treeData);
    } catch (e) {
      console.warn('[loadFormOptions] 加载表单分类失败，将不分组展示', e);
    }

    // 2) 加载所有表单设计 - 使用 findFormList 接口，返回 List<FormDesignVO>
    let result: any;
    try {
      result = await getFormDesignList({});
    } catch (e) {
      console.warn('[loadFormOptions] findFormList 调用失败，回退到 findFormPage', e);
      try {
        result = await fetchGetFormDesignPage({ pageNo: 1, pageSize: 9999 });
      } catch (e2) {
        console.error('[loadFormOptions] findFormPage 也调用失败', e2);
        result = null;
      }
    }

    // 3) 兼容多种响应形态（findFormList 直接返回数组，findFormPage 返回 {data:[...]})
    let list: any[] = [];
    if (Array.isArray(result)) {
      list = result;
    } else if (result && Array.isArray(result.data)) {
      list = result.data;
    } else if (result && result.data && Array.isArray(result.data.data)) {
      list = result.data.data;
    } else if (result && result.data && Array.isArray(result.data.rows)) {
      list = result.data.rows;
    } else if (result && Array.isArray(result.records)) {
      list = result.records;
    } else if (result && Array.isArray(result.rows)) {
      list = result.rows;
    }

    if (list.length === 0) {
      console.warn('[loadFormOptions] 未解析到任何表单');
    }

    // 4) 生成 formopts 树结构
    // 直接使用两层结构（分组 + 表单叶子），不用"表单"根 wrapper。
    // 经过实测：NTreeSelect 在根只有一个节点时，常常只渲染标签不展开下层，
    //           导致用户看到空白下拉。扁平化两层结构更可靠。
    const treeChildren = buildFormTreeData(list, groupMap);
    formopts.value = treeChildren;
    // 20261019-chenweihua-原此处的 console.log 已随控制台降噪移除，空结果判断随之删去
    // 兜底：如果所有 form 都没有 groupMatch（groupMap 为空，且 formGroup 为空），
    //       buildFormTreeData 会把表单放到"未分类"分组里，应该至少有一个 group 节点。
    // 但万一上面由于某种原因返回 []，这里用扁平列表兜底
    if (formopts.value.length === 0 && list.length > 0) {
      const flatLeaves = list
        .filter(r => (r.formId ?? r.id) != null && (r.formId ?? r.id) !== '')
        .map(r => {
          const fid = r.formId ?? r.id;
          const fv = r.formVersion ?? r.version ?? '1';
          const fn = r.formName ?? r.name ?? '';
          return {
            key: `${fid}.${fv}.${fn}`,
            label: fn,
            value: `${fid}.${fv}.${fn}`,
            formId: String(fid),
            formVersion: String(fv),
            formName: fn,
            isLeaf: true
          };
        });
      formopts.value = flatLeaves;
    }
  } catch (error) {
    console.error('[loadFormOptions] 加载表单列表失败:', error);
  }
}

/** 监听modelId变化，加载版本列表和配置数据（页面模式） */
watch(
  () => props.modelId,
  async val => {
    if (!val) return;
    const versionBefore = selectedVersion.value;
    // 20261104 性能：先等版本列表就绪，再决定要不要显式 loadConfig。
    // 旧实现同时调用 loadVersionList() 与 loadConfig()，此刻 selectedVersion 仍是 0，
    // 会先用"无版本"完整拉取并渲染一轮配置；版本号到位后 watch(selectedVersion) 再拉一轮，
    // 首屏请求数、响应式重建次数都直接翻倍（这就是"打开/刷新要等很久"的主因）。
    // 现在：版本号变化 → 由 watch(selectedVersion) 触发一次；未变化 → 这里兜底触发一次。
    await loadVersionList();
    if (selectedVersion.value === versionBefore) {
      loadConfig();
    }
    // 版本号确定后再建 SSE 订阅：旧实现先用 selectedVersion=0 订阅一次，随后又重建一次（两次换票）
    startSseSubscription();
  },
  { immediate: true }
);

/** 监听modelKey变化，重新加载版本列表 - 20260805修复 */
watch(
  () => props.modelKey,
  val => {
    if (val) {
      loadVersionList();
    }
  }
);

/** 监听visible变化（兼容弹窗模式） */
watch(
  () => props.visible,
  val => {
    if (val) {
      loadConfig();
      // 【跨设备同步】弹窗打开时启动 30s 轮询 + SSE 实时推送（双保险）
      startCrossTabSyncPoll();
      startSseSubscription();
    } else {
      // 弹窗关闭时停止轮询和 SSE
      stopCrossTabSyncPoll();
      stopSseSubscription();
    }
  }
);

/** 组件卸载时清理轮询定时器 + SSE 连接 */
onBeforeUnmount(() => {
  stopCrossTabSyncPoll();
  stopSseSubscription();
});

/**
 * 监听步骤列表变化 - 初始化 allFlowNodeData 和加载第一个步骤
 * 【对齐tr: getModelSteps 后的初始化逻辑】
 */
watch(
  () => steps.value,
  newSteps => {
    if (newSteps && newSteps.length > 0 && !isLoadingConfig.value) {
      // 初始化 allFlowNodeData 数据结构（与旧tr allFlowNodeData 对齐）
      newSteps.forEach(step => {
        if (!allFlowNodeData.value[step.key]) {
          // 为每个步骤创建完整的数据结构
          allFlowNodeData.value[step.key] = {
            id: step.key,
            firstStep: 0,
            basic: {
              isOpinionEfficiency: false,
              options: { ...basicOptions.value },
              menuTypeId: '',
              customOpinionName: '',
              opinionTip: '请输入审批意见',
              evaluateName: '',
              feedbackCopywriting: '',
              noticeTime: '',
              autoUser: null,
              timeOutFeedbackUser: null,
              noticeExpression: { autoBeginNumber: 1, autoNumberLength: 0, workNameExpression: '' },
              timeOutNoticeExpression: { autoBeginNumber: 1, autoNumberLength: 0, workNameExpression: '' },
              pcStepShowPosition: 'up',
              pcStepShowStyle: '1',
              opinionStyle: '1',
              stepShow: { display: 'allStep', stepList: [] },
              stepAttShow: { display: 'allStep', stepList: [] },
              opinionShow: { display: 'allStep', stepList: [] },
              limitTime: { hour: 0, calMode: 'submitTime' },
              aboutToTime: { min: 0 },
              reminder: { min: 0, number: 0, interval: 0 },
              reminderUser: {
                nextStepUser: false,
                allStepUser: false,
                flowSponsor: false,
                assignStepUser: false,
                assignUser: false,
                assignStepUserList: [],
                assignUserList: []
              },
              weekDayExclude: [],
              funChoose: { copyTo: false, comment: false, entrust: false },
              publicAtt: {
                userCrossAuthority: { value: true, attFun: { edit: false, read: false, download: false } },
                tempSignUser: [
                  { type: 'do', value: false, attFun: { edit: false, read: false, download: false } },
                  { type: 'done', value: false, attFun: { edit: false, read: false, download: false } }
                ],
                ccUser: { value: true, attFun: { edit: false, read: false, download: false } },
                otherStep: [{ stepIds: [], value: true, attFun: { edit: false, read: false, download: false } }]
              },
              funConfig: {
                sponsor: { do: [], done: [] },
                signUser: { do: [], done: [] },
                tempSignUser: { do: [], done: [] },
                ccSignUser: { do: [], done: [] },
                assignUser: { userList: [], userName: '', do: [], done: [] },
                sponsorBtnList: [{ value: false, label: '', type: 0, scene: 0, position: '1', foldFlag: false }],
                signBtnList: [{ value: false, label: '', type: 0, scene: 0, position: '1', foldFlag: false }],
                tempSignBtnList: [{ value: false, label: '', type: 0, scene: 0, position: '1', foldFlag: false }],
                ccSignBtnList: [{ value: false, label: '', type: 0, scene: 0, position: '1', foldFlag: false }],
                assignBtnList: [{ value: false, label: '', type: 0, scene: 0, position: '1', foldFlag: false }],
                sponsorActionList: [],
                signActionList: [],
                tempSignActionList: [],
                ccSignActionList: [],
                assignActionList: []
              },
              stepOpinionEfficiency: [
                { operator: 'GT', min: 120, minTwo: 0, starNum: 3, starAlias: '拖延', starAliasColor: '#F41E11' },
                { operator: 'GT', min: 60, minTwo: 0, starNum: 4, starAlias: '正常', starAliasColor: '#0376F6' },
                { operator: 'LT', min: 60, minTwo: 0, starNum: 5, starAlias: '很好', starAliasColor: '#1AD295' }
              ],
              stepIconList: { iconType: 1, imgurl: '', imgurl2: '', imgurl3: '' }
            },
            stepUser: {
              showSponsor: false,
              checkSponsor: false,
              checkParticipantUser: false,
              checkCopyUser: false,
              sponsorList: [],
              participantList: [],
              copyList: [],
              allowSelectUser: true,
              noPopModel: false,
              skip: '',
              handleType: '',
              handleTypeUserName: '',
              handleTypeUser: []
            },
            sign: {
              signOrder: 'free',
              signNoticeRule: 'all',
              sponsorSubmitRule: { type: 'num', value: 1, forceSubmit: false },
              notSponsorSubmitRule: { type: 'lastUser', value: '' },
              signOpinionOption: true,
              signOpinionMaskFlag: false
            },
            form: {
              formDisplay: 'splice',
              formTitleDisplay: ['PC', 'APP'],
              tabPosition: 'bottom',
              publicMode: ['attachment', 'opinion', 'relatedData'],
              moreFormPosition: 'formRight',
              spliceStepList: [],
              formList: [],
              tableConfig: ['showToolbar', 'showActionBar', 'addSheet', 'editSheet'],
              showRange: '',
              editRange: '',
              sheet: '',
              documentMode: []
            },
            // 文件存储配置 - 【对齐tr: fileSaveObj】
            fileSaveObj: {
              fileName: '',
              fileHref: '',
              storageContent: [],
              fileFormat: [],
              type: null
            },
            // 数据操作配置 - 【对齐tr: flowSet】
            flowSet: [],
            // 应用看板配置 - 【对齐tr: flowkbSet】
            flowkbSet: {
              option: true,
              tabStep: {
                tabFlag: false,
                stepFlag: false,
                showTabFlag: false,
                tabStepStyle: '1',
                tabStepIdList: []
              },
              listStep: {
                listFlag: false,
                listStepStyle: '1',
                badgeStyle: '1',
                listPosition: 'top',
                listStepIdList: []
              },
              statisticsFlag: false,
              statistics: []
            }
          };
        }
      });

      // 如果当前没有选中步骤，自动选中第一个并加载其配置
      if (!activeStepKey.value && newSteps.length > 0) {
        const firstStepKey = newSteps[0].key;
        activeStepKey.value = firstStepKey;
        prevStepKey.value = firstStepKey;

        // 加载第一个步骤的配置
        nextTick(() => {
          loadBasicOptions(firstStepKey);
          // 更新共享步骤列表
          setShareFormStepList();
        });
      }
    }
  },
  { immediate: true }
);

/**
 * 监听 curFlowNodeData.sign 变化，同步到扁平变量（对齐tr: loadNodeDataFromCache 中 sign 数据的加载逻辑）
 * 当切换步骤、loadBasicOptions 重新克隆 allFlowNodeData[stepKey] 到 curFlowNodeData 后触发
 */
watch(
  () => curFlowNodeData.value?.sign,
  sign => {
    if (!sign) return;
    signOrder.value = sign.signOrder || 'free';
    signNoticeRule.value = sign.signNoticeRule || 'all';
    const sponsorObj = sign.sponsorSubmitRule || {};
    if (sponsorObj.type === 'rate') {
      sponsorSubmitRule.value = 'signApprovalRate_radio';
      signApprovalRate.value = typeof sponsorObj.value === 'number' ? sponsorObj.value : 100;
    } else {
      sponsorSubmitRule.value = 'signApprovalNum_radio';
      signApprovalNum.value = typeof sponsorObj.value === 'number' ? sponsorObj.value : 1;
    }
    forceSubmitFlag.value = Boolean(sponsorObj.forceSubmit);
    const notSponsorObj = sign.notSponsorSubmitRule || {};
    if (notSponsorObj.type === 'allUser') {
      notSponsorSubmitRule.value = 'allApprovalUser';
    } else if (notSponsorObj.type === 'userIndex') {
      notSponsorSubmitRule.value = 'assignApprovalUserIndex_radio';
      assignApprovalUserIndex.value = typeof notSponsorObj.value === 'number' ? notSponsorObj.value : 1;
    } else if (notSponsorObj.type === 'userId') {
      notSponsorSubmitRule.value = 'assignApprovalUser_radio';
      assignApprovalUser.value = notSponsorObj.value || '';
    } else {
      notSponsorSubmitRule.value = 'lastApprovalUser';
    }
    signOpinionOption.value = sign.signOpinionOption !== undefined ? sign.signOpinionOption : true;
    signOpinionMaskFlag.value = sign.signOpinionMaskFlag !== undefined ? sign.signOpinionMaskFlag : false;
  },
  { immediate: true, deep: true }
);
</script>

<template>
  <!-- 直接渲染为页面内容，不使用弹窗 -->
  <div class="process-def-set">
    <!-- 步骤选择 + 批量设置按钮 -->
    <div class="step-toolbar">
      <!-- 步骤选择 Tab -->
      <NTabs
        v-if="!showBatchSet && steps.length > 0"
        :value="activeStepKey"
        class="step-selector-tabs"
        @update:value="onStepTabChange"
      >
        <!--
          【20261013-chenweihua】不用 :tab 字符串 prop，改用 #tab 插槽。
          naive-ui 2.43.2→2.45.3（456147d6，9-30 依赖升级）后，bar 型 NTabs 的
          Tab 组件对「字符串 tab prop」走 render(mergedTab ?? name) → normalizeVNode
          （vue-jsx-vapor vdom）路径，实测会把文本渲染成 Comment 节点，标签全空
          （连 name 兜底都不显示）；插槽走 defaultSlot 分支可正常渲染。
        -->
        <NTabPane v-for="step in steps" :key="step.key" :name="step.key">
          <template #tab>{{ step.label }}</template>
        </NTabPane>
      </NTabs>

      <!-- 批量设置按钮 + 版本选择器 - 20260805新增 -->
      <div class="batch-set">
        <!-- 版本选择器 - 放在批量设置按钮左边 -->
        <NSelect
          v-if="versionList.length > 0"
          v-model:value="selectedVersion"
          :options="versionOptions"
          :fallback-option="versionFallbackOption"
          placeholder="版本"
          style="width: 90px; margin-right: 8px"
          size="small"
        />
        <NButton :type="showBatchSet ? 'warning' : 'default'" @click="toggleBatchMode">
          <template #icon>
            <Icon :icon="showBatchSet ? 'material-symbols:close' : 'material-symbols:checklist'" aria-hidden="true" />
          </template>
          {{ showBatchSet ? '退出批量选择' : '批量设置' }}
        </NButton>
        <span v-if="showBatchSet" class="batch-tip">
          已选择 {{ selectStep.length }} 个步骤，配置将同步应用到所有选中步骤
        </span>
      </div>
    </div>

    <!-- 批量模式：步骤复选框 -->
    <div v-if="showBatchSet" class="batch-step-list">
      <NCheckboxGroup v-model:value="selectStep" @update:value="onChangeStep">
        <NSpace>
          <NCheckbox v-for="step in publicAttStepList" :key="step.key" :value="step.key" :label="step.label" />
        </NSpace>
      </NCheckboxGroup>
    </div>

    <!-- 加载提示 -->
    <NAlert v-if="loading || !dataLoadComplete" type="info" show-icon closable class="loading-alert">
      配置数据正在加载中，请等待加载完成后再进行操作
    </NAlert>

    <!-- 内容区域 - 只有配置数据就绪后才渲染，防止数据未初始化时报错 -->
    <NSpin :show="loading" class="content-spin">
      <template v-if="configReady">
        <!-- 外层容器：flex column 布局，footer 固定在底部 -->
        <div class="config-card">
          <!-- 内容区：占据剩余空间，内部滚动 -->
          <div class="scroll-content">
            <!-- 配置Tab -->
            <!--
 【性能优化 3】display-directive="show:lazy"
                效果：未访问过的 Tab 不创建组件实例（比默认 'if' 更保守，避免 watch 频繁重新执行），
                已访问过的 Tab 用 v-show 控制可见性（保留 DOM 与组件实例，切换零开销）。
                配合 handleTabChange 的 tabLoadedCache 不影响数据加载流程。
                naive-ui 源码 Tabs.mjs#L823-842：show:lazy 时只在 renderedNames.has(name) 时 push vNode，
                且 useVShow=true 用 v-show 控制显隐。 
-->
            <NTabs v-model:value="currentTab" type="card" display-directive="show:lazy" @update:value="handleTabChange">
              <!-- 【开始事件特殊Tab】基本设置 - 仅在开始事件时显示 -->
              <NTabPane v-if="isStartEvent" name="basic">
                <template #tab>基本设置</template>
                <StartEventBasicPanel
                  :start-event-config="startEventConfig"
                  :definition-id="modelId"
                  :proc-version="selectedVersion || procVersion"
                  @update:start-event-config="handleStartEventConfigUpdate"
                />
              </NTabPane>

              <!-- 【普通步骤Tab】基本属性 - 仅在非特殊步骤时显示 -->
              <NTabPane v-if="!isSpecialStep && !isStartEvent" name="basic">
                <template #tab>基本属性</template>
                <BasicOptionsPanel
                  :basic-options="basicOptions"
                  :opinion-config="opinionConfig"
                  :menu-list="menuList"
                  :menu-type-id="menuTypeId"
                  :pc-step-show-position="pcStepShowPosition"
                  :pc-step-show-style="pcStepShowStyle"
                  :opinion-style="opinionStyle"
                  :step-show="stepShow"
                  :step-att-show="stepAttShow"
                  :opinion-show="opinionShow"
                  :show-step-list="showStepList"
                  :show-att-step-list="showAttStepList"
                  :show-opinion-step-list="showOpinionStepList"
                  :steps="steps"
                  :public-att="publicAtt"
                  :step-opinion-efficiency="stepOpinionEfficiency"
                  :step-icon-list="stepIconList"
                  :limit-time="limitTime"
                  :limit-time-cal-mode="limitTimeCalMode"
                  :reminder-time="reminderTime"
                  :reminder-number="reminderNumber"
                  :reminder-interval="reminderInterval"
                  :next-step-user="nextStepUser"
                  :all-step-user="allStepUser"
                  :flow-sponsor="flowSponsor"
                  :assign-step-user="assignStepUser"
                  :assign-user="assignUser"
                  :assign-step-user-model="assignStepUserModel"
                  :assign-user-model="assignUserModel"
                  :week-day-exclude="weekDayExclude"
                  :auto-user-list="autoUserList"
                  :time-out-feedback-user-list="timeOutFeedbackUserList"
                  :assign-user-list="assignUserList"
                  :formhost="formhost"
                  @update:basic-options="handleBasicOptionsUpdate"
                  @update:opinion-config="handleOpinionConfigUpdate"
                  @update:menu-type-id="handleMenuTypeIdUpdate"
                  @update:pc-step-show-position="handlePcStepShowPositionUpdate"
                  @update:pc-step-show-style="handlePcStepShowStyleUpdate"
                  @update:opinion-style="handleOpinionStyleUpdate"
                  @update:step-show="handleStepShowUpdate"
                  @update:step-att-show="handleStepAttShowUpdate"
                  @update:opinion-show="handleOpinionShowUpdate"
                  @update:show-step-list="handleShowStepListUpdate"
                  @update:show-att-step-list="handleShowAttStepListUpdate"
                  @update:show-opinion-step-list="handleShowOpinionStepListUpdate"
                  @update:public-att="handlePublicAttUpdate"
                  @update:step-opinion-efficiency="handleStepOpinionEfficiencyUpdate"
                  @update:step-icon-list="handleStepIconListUpdate"
                  @update:limit-time="handleLimitTimeUpdate"
                  @update:limit-time-cal-mode="handleLimitTimeCalModeUpdate"
                  @update:reminder-time="handleReminderTimeUpdate"
                  @update:reminder-number="handleReminderNumberUpdate"
                  @update:reminder-interval="handleReminderIntervalUpdate"
                  @update:next-step-user="handleNextStepUserUpdate"
                  @update:all-step-user="handleAllStepUserUpdate"
                  @update:flow-sponsor="handleFlowSponsorUpdate"
                  @update:assign-step-user="handleAssignStepUserUpdate"
                  @update:assign-user="handleAssignUserUpdate"
                  @update:assign-step-user-model="handleAssignStepUserModelUpdate"
                  @update:assign-user-model="handleAssignUserModelUpdate"
                  @update:week-day-exclude="handleWeekDayExcludeUpdate"
                  @update:auto-user-list="handleAutoUserListUpdate"
                  @update:time-out-feedback-user-list="handleTimeOutFeedbackUserListUpdate"
                  @update:assign-user-list="handleAssignUserListUpdate"
                  @open-user-selector="openUserSelector"
                  @copy-public-att-other-step="copyPublicAttOtherStep"
                  @delete-public-att-other-step="deletePublicAttOtherStep"
                  @copy-step-opinion-efficiency="copyStepOpinionEfficiency"
                  @delete-step-opinion-efficiency="deleteStepOpinionEfficiency"
                  @trigger-icon-upload="triggerIconUpload"
                  @clear-icon="clearIcon"
                />
              </NTabPane>

              <!-- 按钮配置 - 【对齐tr ProcessDefSet.vue: buttonConfiguration Tab】 -->
              <NTabPane v-if="!isSpecialStep" name="buttonConfiguration">
                <template #tab>按钮配置</template>
                <ButtonConfigPanel
                  :button-function-config="buttonConfigs[activeStepKey] || {}"
                  :step-list="steps"
                  @update:button-function-config="val => updateButtonConfigs(activeStepKey, val)"
                />
              </NTabPane>

              <!-- 用户设置 - 结束步骤隐藏 -->
              <NTabPane v-if="!isSpecialStep" name="participant">
                <template #tab>用户设置</template>
                <UserConfigPanel
                  :step-user-config="stepUserConfigs[activeStepKey] || {}"
                  :steps="steps"
                  :model-id="modelId"
                  :flow-id="flowId"
                  :proc-version="procVersion"
                  :all-flow-node-data="allFlowNodeData"
                  :form-management-configs="formManagementConfigs"
                  @update:step-user-config="val => updateStepUserConfigs(activeStepKey, val)"
                />
              </NTabPane>

              <!-- 表单管理 - 【对齐tr ProcessDefSet.vue: form Tab（完整版表单管理）】 -->
              <NTabPane v-if="!isSpecialStep" name="form">
                <template #tab>表单管理</template>
                <FormManagementPanel
                  :form-config="formManagementConfigs[activeStepKey] || {}"
                  :share-form-step-list="shareFormStepList"
                  :formopts="formopts"
                  :step-list="steps"
                  :all-flow-node-data="allFlowNodeData"
                  :cur-step-id="activeStepKey"
                  :modelid="flowId"
                  :proc-version="procVersion"
                  @update:form-config="val => updateFormManagementConfigs(activeStepKey, val)"
                  @open-form-designer="handleOpenFormDesigner"
                  @preview-form="handlePreviewForm"
                  @reload-form-fields="handleReloadFormFields"
                  @open-form-selector="handleOpenFormSelector"
                  @set-attri-link="handleSetAttriLink"
                  @show-splice-set="handleShowSpliceSet"
                />
              </NTabPane>

              <!-- 自动化 - 【对齐tr ProcessDefSet.vue: processRouters Tab】 -->
              <NTabPane v-if="!isSpecialStep" name="processRouters">
                <template #tab>自动化</template>
                <ProcessRouterPanel
                  :router-config="routerConfigs[activeStepKey] || {}"
                  :steps="steps"
                  :public-att-step-list="publicAttStepList"
                  :proc-version="procVersion"
                  @update:router-config="val => updateRouterConfigs(activeStepKey, val)"
                />
              </NTabPane>

              <!-- 附加操作 - 开始步骤隐藏 -->
              <NTabPane v-if="!isStartEvent" name="stepAppendFun">
                <template #tab>附加操作</template>
                <StepAppendFunPanel
                  :append-fun-config="appendFunConfigs[activeStepKey] || {}"
                  :steps="steps"
                  :step-append-fun-define-list="stepAppendFunDefineList"
                  :public-att-step-list="publicAttStepList"
                  :proc-version="procVersion"
                  @update:append-fun-config="val => updateAppendFunConfigs(activeStepKey, val)"
                />
              </NTabPane>

              <!-- 协同工作 - 【对齐tr: sign Tab，使用扁平变量直接绑定，与旧tr一致】 -->
              <NTabPane v-if="!isSpecialStep" name="sign">
                <template #tab>协同工作</template>
                <CollaborationPanel
                  :sign-order="signOrder"
                  :sign-notice-rule="signNoticeRule"
                  :sponsor-submit-rule="sponsorSubmitRule"
                  :sign-approval-num="signApprovalNum"
                  :sign-approval-rate="signApprovalRate"
                  :force-submit-flag="forceSubmitFlag"
                  :not-sponsor-submit-rule="notSponsorSubmitRule"
                  :assign-approval-user-index="assignApprovalUserIndex"
                  :assign-approval-user="assignApprovalUser"
                  :sign-opinion-option="signOpinionOption"
                  :sign-opinion-mask-flag="signOpinionMaskFlag"
                  :participant-list="participantList"
                  @update:sign-order="
                    v => {
                      signOrder = v;
                      handleCollaborationConfigUpdate({ signOrder: v });
                    }
                  "
                  @update:sign-notice-rule="
                    v => {
                      signNoticeRule = v;
                      handleCollaborationConfigUpdate({ signNoticeRule: v });
                    }
                  "
                  @update:sponsor-submit-rule="
                    v => {
                      sponsorSubmitRule = v;
                      handleCollaborationConfigUpdate({ sponsorSubmitRule: v });
                    }
                  "
                  @update:sign-approval-num="
                    v => {
                      signApprovalNum = v ?? 1;
                      handleCollaborationConfigUpdate({ signApprovalNum: v ?? 1 });
                    }
                  "
                  @update:sign-approval-rate="
                    v => {
                      signApprovalRate = v ?? 100;
                      handleCollaborationConfigUpdate({ signApprovalRate: v ?? 100 });
                    }
                  "
                  @update:force-submit-flag="
                    v => {
                      forceSubmitFlag = v;
                      handleCollaborationConfigUpdate({ forceSubmitFlag: v });
                    }
                  "
                  @update:not-sponsor-submit-rule="
                    v => {
                      notSponsorSubmitRule = v;
                      handleCollaborationConfigUpdate({ notSponsorSubmitRule: v });
                    }
                  "
                  @update:assign-approval-user-index="
                    v => {
                      assignApprovalUserIndex = v ?? 1;
                      handleCollaborationConfigUpdate({ assignApprovalUserIndex: v ?? 1 });
                    }
                  "
                  @update:assign-approval-user="
                    v => {
                      assignApprovalUser = v || '';
                      handleCollaborationConfigUpdate({ assignApprovalUser: v || '' });
                    }
                  "
                  @update:sign-opinion-option="
                    v => {
                      signOpinionOption = v;
                      handleCollaborationConfigUpdate({ signOpinionOption: v });
                    }
                  "
                  @update:sign-opinion-mask-flag="
                    v => {
                      signOpinionMaskFlag = v;
                      handleCollaborationConfigUpdate({ signOpinionMaskFlag: v });
                    }
                  "
                />
              </NTabPane>

              <!-- 存储配置 - 开始步骤隐藏 -->
              <NTabPane v-if="!isStartEvent" name="fileSave">
                <template #tab>存储配置</template>
                <StorageConfigPanel
                  :storage-config="storageConfigs[activeStepKey] || {}"
                  @update:storage-config="val => updateStorageConfigs(activeStepKey, val)"
                />
                <!-- 附件存储名称配置 - 【新增：AttachStorageConfig】 -->
                <AttachStorageConfig
                  :model-id="modelId"
                  :proc-def-id="procId"
                  :step-id="activeStepKey"
                  :step-list="steps"
                  :attach-storage-config="attachStorageConfigs[activeStepKey] || {}"
                  @update:attach-storage-config="val => updateAttachStorageConfigs(activeStepKey, val)"
                />
              </NTabPane>

              <!-- 数据操作 - 开始步骤隐藏 -->
              <NTabPane v-if="!isStartEvent" name="dataOperation">
                <template #tab>数据操作</template>
                <DataOperation
                  style="height: 85vh"
                  :modelid="modelId"
                  :step-list="steps"
                  :all-flow-node-data="allFlowNodeData"
                  :flow-set="curFlowNodeData?.flowSet"
                  :step-append-fun-define-list="stepAppendFunDefineList"
                  :proc-version="procVersion"
                  @update:flow-set="val => updateDataOperationConfigs(activeStepKey, val)"
                />
              </NTabPane>

              <!-- 数据台账 - 开始步骤隐藏 -->
              <NTabPane v-if="!isStartEvent" name="ledgerConfig">
                <template #tab>数据台账</template>
                <LedgerConfig
                  :proc-def-id="procId"
                  :step-id="activeStepKey"
                  :model-id="modelId"
                  :proc-version="selectedVersion || procVersion"
                  :step-list="steps"
                  :all-flow-node-data="allFlowNodeData"
                />
              </NTabPane>

              <!-- 联动操作 - 开始步骤和结束步骤隐藏 -->
              <NTabPane v-if="!isSpecialStep" name="operationConfig">
                <template #tab>联动操作</template>
                <OperationConfig
                  style="height: 85vh"
                  :modelid="modelId"
                  :step-list="steps"
                  :all-flow-node-data="allFlowNodeData"
                  :operation-set="curFlowNodeData?.operationSet"
                  :step-append-fun-define-list="stepAppendFunDefineList"
                  :public-att-step-list="publicAttStepList"
                  @update:operation-set="val => updateOperationConfigs(activeStepKey, val)"
                />
              </NTabPane>

              <!--
 2026-11-09 chenweihua：「应用看板」Tab 已移出步骤设置页，
                   改为流程定义列表「操作 → 更多 → 应用配置」，配置存 fe_wf_model.kb_set 
-->

              <!-- 拼接设置 - 【新增对齐tr: splicingSet Tab】 -->
              <NTabPane v-if="!isSpecialStep" name="splicingSet">
                <template #tab>拼接设置</template>
                <Splicing
                  style="height: 85vh"
                  :step-list="steps"
                  :all-flow-node-data="allFlowNodeData"
                  :splicing-set="curFlowNodeData?.splicingSet"
                  :public-att-step-list="publicAttStepList"
                  @update:splicing-set="val => updateSplicingConfigs(activeStepKey, val)"
                />
              </NTabPane>
            </NTabs>
          </div>

          <!-- 底部操作 -->
          <div class="footer-actions">
            <NButton @click="$emit('update:visible', false)">取消</NButton>
            <NButton type="primary" :loading="saveLoading" @click="openSaveConfirm">
              <template #icon>
                <Icon icon="material-symbols:save" aria-hidden="true" />
              </template>
              保存配置
            </NButton>
          </div>
        </div>
      </template>
      <!-- 配置未就绪时的占位 -->
      <div v-else class="loading-placeholder">
        <NSpin :show="true" description="正在加载配置..." />
      </div>
    </NSpin>
  </div>

  <!-- 用户选择器组件 - 【接入选择器组件】 -->
  <UserSelector ref="userSelectorRef" :limit="0" @confirm="handleUserConfirm" />

  <!-- 发布确认弹窗 - 20260805新增 -->
  <NModal v-model:show="saveVisible" preset="card" title="消息提示" :style="{ width: '400px' }" :mask-closable="false">
    <div>
      数据提交后，是否重新发布新版本？
      <br />
      <br />
      说明：
      <br />
      1、发布新版本：配置将在新版本生效，旧版本延用之前的配置；
      <br />
      2、不发布新版本：配置将在当前版本生效。
    </div>
    <template #footer>
      <NSpace justify="end">
        <NButton @click="dataSubmit('cancel')">取消</NButton>
        <NButton @click="dataSubmit('noDeploy')">不发布新版本</NButton>
        <NDropdown trigger="click" :options="[{ label: '发布新版本', key: 'deploy' }]" @select="dataSubmit('deploy')">
          <NButton type="primary">展开</NButton>
        </NDropdown>
      </NSpace>
    </template>
  </NModal>

  <!-- 批量设置弹窗 - 20260805新增 -->
  <NModal
    v-model:show="batchSetModalVisible"
    preset="card"
    title="批量设置"
    :style="{ width: '800px' }"
    :mask-closable="false"
  >
    <NTabs v-model:value="batchSetTab" type="card">
      <NTabPane name="opinion">
        <template #tab>意见框配置</template>
        <NSpace vertical :size="12">
          <NGrid :cols="3" :x-gap="16">
            <NGi>
              <NFormItem label="显示快捷意见">
                <NSwitch v-model:value="batchSetFormData.showQuick" />
              </NFormItem>
            </NGi>
            <NGi>
              <NFormItem label="显示同意/不同意">
                <NSwitch v-model:value="batchSetFormData.showAgree" />
              </NFormItem>
            </NGi>
            <NGi>
              <NFormItem label="显示评价器">
                <NSwitch v-model:value="batchSetFormData.showEvaluate" />
              </NFormItem>
            </NGi>
          </NGrid>
          <NGrid :cols="2" :x-gap="16">
            <NGi>
              <NFormItem label="意见框必填">
                <NSwitch v-model:value="batchSetFormData.requiredOpinion" />
              </NFormItem>
            </NGi>
            <NGi>
              <NFormItem label="同意必填">
                <NSwitch v-model:value="batchSetFormData.agreeRequired" />
              </NFormItem>
            </NGi>
          </NGrid>
        </NSpace>
      </NTabPane>

      <NTabPane name="style">
        <template #tab>样式配置</template>
        <NSpace vertical :size="12">
          <NFormItem label="PC步骤条位置">
            <NRadioGroup v-model:value="batchSetFormData.pcStepShowPosition">
              <NRadio value="up">顶部</NRadio>
              <NRadio value="bottom">底部</NRadio>
              <NRadio value="left">左侧</NRadio>
              <NRadio value="right">右侧</NRadio>
            </NRadioGroup>
          </NFormItem>
          <NFormItem label="审批意见样式">
            <NRadioGroup v-model:value="batchSetFormData.opinionStyle">
              <NRadio value="1">默认</NRadio>
              <NRadio value="2">紧凑</NRadio>
              <NRadio value="3">展开</NRadio>
            </NRadioGroup>
          </NFormItem>
        </NSpace>
      </NTabPane>

      <NTabPane name="operation">
        <template #tab>操作权限</template>
        <NSpace vertical :size="12">
          <NGrid :cols="2" :x-gap="16">
            <NGi>
              <NFormItem label="允许退回">
                <NSwitch v-model:value="batchSetFormData.allowBack" />
              </NFormItem>
            </NGi>
            <NGi>
              <NFormItem label="允许驳回">
                <NSwitch v-model:value="batchSetFormData.allowReject" />
              </NFormItem>
            </NGi>
            <NGi>
              <NFormItem label="允许撤回">
                <NSwitch v-model:value="batchSetFormData.allowWithdraw" />
              </NFormItem>
            </NGi>
            <NGi>
              <NFormItem label="允许转交">
                <NSwitch v-model:value="batchSetFormData.allowTransfer" />
              </NFormItem>
            </NGi>
          </NGrid>
        </NSpace>
      </NTabPane>

      <NTabPane name="draft">
        <template #tab>草稿设置</template>
        <NSpace vertical :size="12">
          <NFormItem label="启用草稿">
            <NSwitch v-model:value="batchSetFormData.enableDraft" />
          </NFormItem>
          <NGrid :cols="2" :x-gap="16">
            <NGi>
              <NFormItem label="自动保存间隔(秒)">
                <NInputNumber v-model:value="batchSetFormData.autoSaveInterval" :min="10" :max="300" />
              </NFormItem>
            </NGi>
            <NGi>
              <NFormItem label="保存方式">
                <NSelect
                  v-model:value="batchSetFormData.saveMode"
                  :options="[
                    { label: '本地保存', value: 'local' },
                    { label: '服务器保存', value: 'server' }
                  ]"
                />
              </NFormItem>
            </NGi>
          </NGrid>
        </NSpace>
      </NTabPane>
    </NTabs>

    <template #footer>
      <NSpace justify="end">
        <NButton @click="cancelBatchConfig">取消</NButton>
        <NButton type="primary" @click="applyBatchConfig">确认应用到 {{ selectStep.length }} 个步骤</NButton>
      </NSpace>
    </template>
  </NModal>
</template>

<style scoped>
/* =============================================================
   根容器：flex column，占满父级高度，内部滚动
   ============================================================= */
.process-def-set {
  height: 100%;

  display: flex;
  flex-direction: column;
}

/* 滚动内容区：允许垂直滚动以显示所有Tab */
.scroll-content {
  flex: 1;
  min-height: 0;
  overflow-x: hidden;
  overflow-y: auto;
  display: flex;
  flex-direction: column;
  width: 100%;
  box-sizing: border-box;
}

/* NTabs最小宽度，确保所有Tab都能显示 */
:deep(.n-tabs) {
  min-width: 100%;
  height: auto;
}

/* Tab导航区域支持水平滚动 */
:deep(.n-tabs-nav-scroll) {
  overflow-x: auto;
  overflow-y: hidden;
  scrollbar-width: thin;
  scrollbar-color: rgba(0, 0, 0, 0.2) transparent;
}

:deep(.n-tabs-nav-scroll::-webkit-scrollbar) {
  height: 6px;
}

:deep(.n-tabs-nav-scroll::-webkit-scrollbar-track) {
  background: transparent;
}

:deep(.n-tabs-nav-scroll::-webkit-scrollbar-thumb) {
  background: rgba(0, 0, 0, 0.2);
  border-radius: 3px;
}

:deep(.n-tabs-nav-scroll::-webkit-scrollbar-thumb:hover) {
  background: rgba(0, 0, 0, 0.3);
}

/* 步骤工具栏：步骤选择 + 批量设置按钮同一行 */
.step-toolbar {
  display: flex;
  align-items: center;
  gap: 16px;
  margin-bottom: 8px;
  flex-shrink: 0;
  height: 40px;
}

/* 步骤选择 Tab - 紧凑样式 */
.step-selector-tabs {
  flex: 1;
  min-height: 24px;
  height: 28px;
}

.step-selector-tabs :deep(.n-tabs-nav) {
  padding-left: 0;
  background: transparent;
  border-bottom: none;
  min-height: 24px;
}

.step-selector-tabs :deep(.n-tabs-nav-scroll) {
  overflow: visible;
}

.step-selector-tabs :deep(.n-tabs-nav-scroll-content) {
  display: inline-flex;
}

.step-selector-tabs :deep(.n-tabs-wrapper) {
  display: inline-flex;
}

.step-selector-tabs :deep(.n-tabs-tab) {
  padding: 0 10px;
  height: 24px !important;
  line-height: 24px !important;
  font-size: 13px;
  background: transparent;
  border: none;
  border-radius: 0;
  color: var(--text-2);
  transition:
    transform 0.2s,
    opacity 0.2s,
    background-color 0.2s,
    border-color 0.2s,
    color 0.2s,
    box-shadow 0.2s;
  position: relative;
}

.step-selector-tabs :deep(.n-tabs-tab:hover) {
  color: rgb(var(--primary-color));
  background: transparent;
}

.step-selector-tabs :deep(.n-tabs-tab--active) {
  color: rgb(var(--primary-color));
  background: transparent;
  font-weight: 600;
}

.step-selector-tabs :deep(.n-tabs-tab--active)::after {
  content: '';
  position: absolute;
  bottom: 0;
  left: 0;
  right: 0;
  height: 2px;
  background: rgb(var(--primary-color));
}

.step-selector-tabs :deep(.n-tabs-bar) {
  display: none;
}

.step-selector-tabs :deep(.n-tabs-tab) + :deep(.n-tabs-tab) {
  margin-left: 0;
}

/* 批量设置按钮行 */
.batch-set {
  display: flex;
  justify-content: flex-end;
  align-items: center;
  gap: 8px;
  flex-shrink: 0;
}
.batch-step-list {
  padding: 8px 12px;
  margin-bottom: 12px;
  background: var(--hover-bg-color);
  border-radius: 6px;
  flex-shrink: 0;
}
.batch-tip {
  color: var(--n-color-warning);
  font-size: 13px;
}

/* 加载提示 */
.loading-alert {
  margin-bottom: 12px;
  flex-shrink: 0;
}

/* 内容加载区：填满剩余空间 */
.content-spin {
  flex: 1;
  min-height: 0;
  width: 100%;
  box-sizing: border-box;
}

/* 外层卡片容器：flex column 布局 */
.config-card {
  height: 100%;
  width: 100%;
  display: flex;
  flex-direction: column;
  box-sizing: border-box;
}

/* 底部操作栏：固定在底部，不随内容滚动。
   20260706-陈伟华-修复：原 justify-content: flex-end 让按钮靠右，
   用户的诉求是"保存配置"按钮整体居中显示，所以这里改成 center。 */
.footer-actions {
  flex-shrink: 0;
  display: flex;
  justify-content: center;
  gap: 12px;
  padding: 16px 16px 12px;
  border-top: 1px solid var(--n-border-color);
}

/* =============================================================
   Tab 内容布局
   ============================================================= */
:deep(.n-tabs) {
  height: 100%;
  display: flex;
  flex-direction: column;
  width: 100%;
  min-width: 0;
  box-sizing: border-box;
}

:deep(.n-tabs-pane-wrapper) {
  height: 100%;
  flex: 1;
  min-height: 0;
  overflow: hidden;
  width: 100%;
  box-sizing: border-box;
}

:deep(.n-tabs-nav) {
  flex-shrink: 0;
  padding: 3px 0;
  background: rgb(var(--container-bg-color));
  border-bottom-width: 0px;
  border-bottom-color: rgba(0, 0, 0, 0);
  border-bottom-style: none;
  border-image: none;
}

/* 移除本页面（ProcessDefSet）内 NTabs 底部分隔线 —— 仅影响此组件作用域
   其他页面的 tabs 底部分隔线不受影响 */
.config-card :deep(.n-tabs-pad),
.config-card :deep(.n-tabs-tab-pad) {
  display: none !important;
  height: 0 !important;
  min-height: 0 !important;
  border: none !important;
}
/* 20261115-chenweihua：配置 tab 导航条背景透明，融入页面底色（仅视觉，不改功能） */
.config-card :deep(.n-tabs-nav) {
  background-color: transparent;
  border-bottom: none !important;
}

:deep(.n-tabs-nav-scroll-content) {
  display: inline-flex;
  align-items: center;
}

:deep(.n-tabs-wrapper) {
  display: inline-flex;
}

/* 仅作用于"配置 tab"（.config-card 内的 NTabs）—— 不影响上面的"步骤选择 tab"
   步骤 tab 用 .step-selector-tabs 控制样式，配置 tab 用 .config-card 限定，避免相互污染 */
.config-card :deep(.n-tabs-tab) {
  padding: 0 14px;
  margin: 0;
  height: 34px;
  line-height: 34px;
  border-radius: 6px 6px 0 0;
  font-size: 13px;
  background-color: transparent;
  /* 4 边透明占位（顶/左/右 1px + 底 2px 留作选中指示），
     这样所有 tab 盒模型高度完全一致，切换时文字不会上移/抖动 */
  border: none !important;
  border-top: 1px solid transparent !important;
  border-left: 1px solid transparent !important;
  border-right: 1px solid transparent !important;
  border-bottom: 2px solid transparent !important;
  color: var(--text-2);
  transition:
    transform 0.2s,
    opacity 0.2s,
    background-color 0.2s,
    border-color 0.2s,
    color 0.2s,
    box-shadow 0.2s;
  white-space: nowrap;
  flex-shrink: 0;
  box-sizing: border-box !important;
  outline: none !important;
}

.config-card :deep(.n-tabs-tab:hover) {
  color: rgb(var(--primary-color));
  background: rgb(var(--primary-color) / 0.06);
}

/* 激活态：蓝色文字 + 白底 + 不加粗；底部预留的 2px 透明 → 蓝色，作为选中指示线 */
.config-card :deep(.n-tabs-tab--active),
.config-card :deep(.n-tabs-tab--active:hover) {
  color: rgb(var(--primary-color));
  background: rgb(var(--container-bg-color));
  font-weight: 500;
  border-bottom-color: rgb(var(--primary-color)) !important;
  position: relative;
}

/* tab 之间的 1px 分隔线：仅本组件作用域去掉，不影响其他页面的 tabs */
.config-card :deep(.n-tabs-tab) + :deep(.n-tabs-tab) {
  border-left: none !important;
}

:deep(.n-tab-pane) {
  padding: 0;
  /*
   * 20261115-chenweihua：naive-ui 会给「上方」方向的 tabs 注入
   * `.n-tabs--top .n-tab-pane { padding: var(--n-pane-padding-top) ... }`（默认 16px），
   * 与本规则同优先级且样式后注入，普通声明压不住，导致 tab 内容顶部多出一条 16px 空隙。
   * 这里显式用 !important 归零，去掉该间隔。
   */
  padding-top: 0 !important;
  height: 100%;
  overflow-x: hidden;
  overflow-y: auto;
  width: 100%;
  box-sizing: border-box;
}

/* 分组卡片 */
:deep(.config-group-card) {
  margin-bottom: 16px;
  border-radius: 8px;
  width: 100%;
  box-sizing: border-box;
}

:deep(.config-group-card .n-card-header) {
  padding: 12px 16px;
  font-weight: 600;
  background: var(--hover-bg-color);
}

:deep(.config-group-card .n-card__content) {
  padding: 16px;
  width: 100%;
  box-sizing: border-box;
  /* 之前 overflow:hidden 会裁剪掉 NSelect/NDatePicker/NPopover 等弹层，
     表现为"下拉弹出后选项选择不了"（实际是选项被父容器裁掉、鼠标点不到）。
     此处改为 visible，让弹层能溢出到卡片外。 */
  overflow: visible;
}

/* 配置项：label + content 横向排列 */
:deep(.config-item) {
  display: flex;
  align-items: center;
  margin-bottom: 16px;
  width: 100%;
  box-sizing: border-box;
  overflow: hidden;
}

:deep(.config-item:last-child) {
  margin-bottom: 0;
}

:deep(.config-item-label) {
  width: 180px;
  flex-shrink: 0;
  padding-top: 4px;
  padding-right: 16px;
  font-weight: 600;
  color: var(--n-text-color);
  text-align: right;
}

:deep(.config-item-content) {
  flex: 1;
  display: flex;
  flex-wrap: wrap;
  gap: 8px 16px;
  align-items: center;
  overflow: hidden;
  min-width: 0;
}

:deep(.config-item-content .config-tip) {
  display: block;
  width: 100%;
  margin-top: 4px;
}

/* 横向单选组 */
:deep(.radio-group) {
  display: flex;
  flex-wrap: wrap;
  gap: 16px;
  align-items: center;
}

/* NSpace 组件内的 Radio/Checkbox 间距 */
.config-card :deep(.n-space) {
  gap: 16px 12px !important;
}

/* 输入框组：水平排列 */
:deep(.input-group) {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  align-items: center;
}

:deep(.input-group .n-input) {
  width: 180px;
}

/* 复选框组：横向排列，超出换行 */
:deep(.checkbox-group) {
  display: flex;
  flex-wrap: wrap;
  gap: 8px 12px;
}

:deep(.checkbox-group .n-checkbox) {
  margin-right: 0;
}

:deep(.checkbox-group .n-input) {
  width: 180px;
}

:deep(.checkbox-group a) {
  color: var(--n-primary-color);
  cursor: pointer;
  text-decoration: none;
}

:deep(.checkbox-group a:hover) {
  text-decoration: underline;
}

/* 单选组：横向排列 */
:deep(.radio-group) {
  display: flex;
  flex-wrap: wrap;
  gap: 8px 16px;
  align-items: center;
}

:deep(.radio-group .n-radio-group) {
  display: flex !important;
  flex-direction: row !important;
  flex-wrap: wrap;
  gap: 8px 16px;
}

:deep(.radio-group .n-radio) {
  margin-right: 0;
}

/* Select带标签：横向排列，不强制换行 */
:deep(.select-with-label) {
  display: inline-flex;
  align-items: center;
  gap: 8px;
}

/* 用户选择器项：inline-flex 布局 */
.user-selector-item {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  flex-wrap: wrap;
}

/* 图标上传区域样式 */
:deep(.iconsMain) {
  display: inline-flex;
  align-items: center;
  gap: 8px;
}

/* 图标上传器容器 */
:deep(.avatar-uploader) {
  position: relative;
  width: 50px;
  height: 50px;
  border: 1px dashed var(--line-color);
  border-radius: 8px;
  display: flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
  transition: border-color 0.3s;
  overflow: visible;
}

:deep(.avatar-uploader:hover) {
  border-color: var(--n-primary-color);
}

/* 有图片时的样式 */
:deep(.avatar-uploader.has-image) {
  border-style: solid;
}

/* 上传器内的图片 */
:deep(.avatar-uploader img) {
  cursor: pointer;
  border-radius: 4px;
}

/* 删除按钮样式 */
:deep(.avatar-uploader .icon-delete-btn) {
  position: absolute;
  top: -8px;
  right: -8px;
  color: #ff4d4f;
  font-size: 16px;
  cursor: pointer;
  z-index: 10;
  transition: transform 0.2s;
}

:deep(.avatar-uploader .icon-delete-btn:hover) {
  transform: scale(1.2);
}

/* 配置未就绪时的占位样式 */
.loading-placeholder {
  display: flex;
  align-items: center;
  justify-content: center;
  min-height: 400px;
  background: rgb(var(--container-bg-color));
  border-radius: 8px;
}
</style>
