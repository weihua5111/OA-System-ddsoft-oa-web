<script setup lang="ts">
/**
 * 极简流程图编辑器页面。
 *
 * 【定位】这是「极简版」画图器，不是 /workflow/workflow/bpmn-editor 的替换：
 * 本页只画「开始 / 用户任务 / 结束 + 连线」，适合简单流程；网关（并行、排他）、
 * 服务任务、子流程、条件路由等完整 BPMN 能力仍要用完整编辑器（右上角按钮进入）。
 * 含复杂元素的流程打开时会弹框提示不兼容并引导切换，本页只能只读查看，绝不覆盖。
 *
 * 只替换「画图器」：加载、保存（含 409 乐观锁）、部署、下载 XML 全部复用
 * bpmn-editor 现成的接口与编排，后端零改动。
 * 从 definition 页【流程图】按钮进入，query 与老编辑器一致。
 */
import { computed, h, nextTick, onMounted, ref } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { NAlert, NButton, NSpace, NSpin, useDialog, useMessage } from 'naive-ui';
import {
  type FlowModel,
  fetchDeployModel,
  fetchModelDetail,
  fetchModelXml,
  fetchSaveModelBpmnXml,
  fetchSaveModelSteps
} from '@/service/api/workflow/model';
import { fetchLatestDeployedVersion } from '@/service/api/workflow';
import { useAuthStore } from '@/store/modules/auth';
import { clearDraft } from '@/composables/use-draft-cache';
import FlowCanvas from './FlowCanvas.vue';
import {
  type FlowGraph,
  type ValidationResult,
  buildSteps,
  createDefaultGraph,
  inspectBpmnXml,
  parseBpmnXml,
  serializeBpmnXml,
  validateGeneratedXml,
  validateGraph
} from './flow-bpmn';

defineOptions({ name: 'SimpleFlowEditor' });

const route = useRoute();
const router = useRouter();
const message = useMessage();
const dialog = useDialog();
const authStore = useAuthStore();

const definitionId = ref((route.query.definitionId as string) || '');
const processName = ref((route.query.name as string) || '新流程');
/**
 * 只读模式由路由 meta 决定（查看器路由 workflow_simple_flow_viewer）
 * @description 不能用 query 参数判断：query 在地址栏可改，用户删掉 readonly=1 就能编辑，
 *              等于没做只读。meta 随前端路由表下发，URL 无法篡改。
 */
const forcedReadonly = computed(() => route.meta.readonly === true);
const modelKey = ref('');
const currentRev = ref<number | null>(null);
const latestProcVersion = ref(0);

const loading = ref(false);
const hasLoaded = ref(false);
const loadError = ref('');
const saving = ref(false);
const deploying = ref(false);
const dirty = ref(false);

const graph = ref<FlowGraph | null>(null);
const canvasRef = ref<InstanceType<typeof FlowCanvas> | null>(null);
const fileInputRef = ref<HTMLInputElement | null>(null);
const validation = ref<ValidationResult>({ errors: [], warnings: [] });

const isReadonly = computed(
  () => forcedReadonly.value || !hasLoaded.value || Boolean(graph.value?.hasUnsupported) || Boolean(loadError.value)
);

const readonlyHint = computed(() => {
  if (!graph.value?.hasUnsupported) return '';
  const tags = graph.value.unsupportedTags;
  return `该流程含有极简版无法兼容显示的元素（${describeTags(tags) || '未知元素'}），已切换为只读。为避免覆盖，请用完整编辑器修改。`;
});

function isBpmnXmlString(value: unknown): value is string {
  if (typeof value !== 'string' || !value.trim()) return false;
  const trimmed = value.trim();
  return trimmed.startsWith('<?xml') || trimmed.startsWith('<definitions') || trimmed.startsWith('<bpmn:definitions');
}

/** 画布每次结构变化都重算校验；校验是 O(N+E)，节点数极少无需防抖 */
function recalcValidation() {
  const current = canvasRef.value?.getGraph();
  if (!current) return;
  validation.value = validateGraph(current);
}

function onCanvasChange() {
  recalcValidation();
  dirty.value = true;
}

function currentXml(): string {
  const current = canvasRef.value?.getGraph();
  if (!current) return '';
  // 只读模式下下载的是服务端原文，保证与库里完全一致
  if (current.hasUnsupported) return current.originalXml;
  return serializeBpmnXml(current, modelKey.value, processName.value);
}

async function refreshLatestVersion() {
  if (!modelKey.value) return;
  try {
    const res: any = await fetchLatestDeployedVersion(modelKey.value);
    const real = Number(res?.data?.version ?? res?.version ?? 0) || 0;
    if (real > latestProcVersion.value) latestProcVersion.value = real;
  } catch {
    // 版本校正失败不阻断编辑器使用
  }
}

async function initializeData() {
  if (!definitionId.value) {
    loadError.value = '缺少流程定义 ID，请从流程定义列表进入';
    hasLoaded.value = true;
    return;
  }

  loading.value = true;
  try {
    const [detail, xml] = await Promise.all([
      loadDetail().catch(() => null),
      fetchModelXml(definitionId.value).catch(() => null)
    ]);

    if (detail) {
      if (detail.name) processName.value = detail.name;
      if (isPresent(detail.rev)) currentRev.value = detail.rev;
      modelKey.value = detail.key || (detail as any).modelKey || '';
      latestProcVersion.value = Number(detail.procVersion ?? detail.version ?? 0) || 0;
    }
    await refreshLatestVersion();

    if (isBpmnXmlString(xml)) {
      try {
        graph.value = parseBpmnXml(xml);
        dirty.value = false;
      } catch (e) {
        loadError.value = e instanceof Error ? e.message : '现有流程图解析失败';
      }
    } else {
      // 新模型 / 后端降级返回 JSON：给一条可直接保存的三节点流程。
      // 这条默认图只存在于画布、尚未写库，必须标记为「未保存」：
      // 否则用户直接点【部署】时 dirty=false 会跳过保存，后端报「流程图不存在，
      // 请先在流程设计器中保存」，与页面上已经画好的图完全对不上。
      graph.value = createDefaultGraph(processName.value);
      dirty.value = true;
    }

    hasLoaded.value = true;
    await nextTick();
    recalcValidation();
  } catch (e) {
    loadError.value = e instanceof Error ? e.message : '加载流程数据失败';
    hasLoaded.value = true;
  } finally {
    loading.value = false;
    maybePromptIncompatible();
  }
}

/** 生成后的结构自检：良构 + DI 完整 + 回读一致，挡住「写进库但画不出来」 */
function assertXml(xml: string): string | null {
  const current = canvasRef.value?.getGraph();
  if (!current) return '画布未就绪';
  return validateGeneratedXml(xml, current.nodes.length, current.edges.length);
}

/** 只排除 null / undefined，保留 0 这类有效值 */
function isPresent<T>(value: T | null | undefined): value is T {
  return value !== null && value !== undefined;
}

/**
 * flat request 运行时已把 data 解到外层，但 request<T> 的静态类型仍是包装对象，
 * 这里统一收口成 FlowModel，避免每处调用都靠 any 绕过类型检查。
 */
async function loadDetail(): Promise<FlowModel | null> {
  const res = await fetchModelDetail(definitionId.value);
  return (res as unknown as FlowModel | null) ?? null;
}

function currentUserId(): string | undefined {
  const id = authStore.userInfo?.user?.userId;
  return isPresent(id) ? String(id) : undefined;
}

function isConflict(res: any): boolean {
  if (!res) return false;
  const status = res?.error?.response?.status;
  const msg = res?.error?.message || res?.msg || '';
  return status === 409 || res?.code === 409 || /已被他人修改|版本冲突/.test(String(msg));
}

/**
 * 完整编辑器会按 modelId 把「当时的 XML」缓存在 localStorage（flowengine:draft:*），
 * 打开时与服务端比对，不一致就提示「未提交的本地草稿」。本页保存成功后服务端版本已前进，
 * 那份旧草稿便成了误导源：老页面会误报未提交改动，误点「恢复」还会把旧图覆盖回来。
 * 因此保存成功即清掉，与老编辑器 saveXml 成功后 clearDraft 的口径保持一致。
 */
function clearLegacyDraft() {
  clearDraft(definitionId.value);
}

// eslint-disable-next-line complexity -- 沿用老页面的乐观锁与错误码分支编排，拆分会打散保存时序
async function handleSave(): Promise<boolean> {
  if (saving.value) return false;
  if (isReadonly.value) {
    message.warning('当前为只读状态，不能保存');
    return false;
  }
  if (validation.value.errors.length > 0) {
    message.error(`请先修正画布问题：${validation.value.errors[0]}`);
    return false;
  }

  const xml = currentXml();
  const problem = assertXml(xml);
  if (problem) {
    message.error(problem);
    return false;
  }

  saving.value = true;
  try {
    const res: any = await fetchSaveModelBpmnXml(definitionId.value, xml, currentRev.value, undefined, currentUserId());
    if (isConflict(res)) {
      await handle409(res?.error?.message || res?.msg || 'BPMN 已被他人修改', xml);
      return false;
    }
    if (res?.error) {
      message.error(res.error?.message || 'BPMN XML 保存失败');
      return false;
    }
    if (res && res.code !== undefined && res.code !== 0 && res.code !== 200) {
      message.error(res.msg || 'BPMN XML 保存失败');
      return false;
    }

    // rev 必须与服务端同步推进，否则下一次保存永远 409
    if (isPresent(currentRev.value)) currentRev.value += 1;

    // 步骤字典无条件覆盖写（空数组也发）；半成功必须明确提示，否则步骤页会显示成 Activity_xxx
    try {
      const steps = buildSteps(canvasRef.value?.getGraph() as FlowGraph);
      await fetchSaveModelSteps(definitionId.value, steps);
    } catch {
      message.error('XML 已保存，但步骤名称同步失败，请重新保存一次');
      return false;
    }

    dirty.value = false;
    clearLegacyDraft();
    message.success('保存成功');
    return true;
  } catch (e: any) {
    const msg = e?.message || e?.msg || '保存失败';
    if (e?.code === 409 || /已被他人修改|版本冲突/.test(msg)) {
      await handle409(msg, xml);
      return false;
    }
    message.error(msg);
    return false;
  } finally {
    saving.value = false;
  }
}

/** 409 三选一：覆盖 / 加载最新 / 放弃（沿用老页面编排） */
async function handle409(serverMsg: string, xml: string) {
  message.warning(serverMsg, { duration: 6000 });
  dialog.warning({
    title: '保存冲突（409）',
    content: 'BPMN 已被他人修改。请选择处理方式：',
    positiveText: '覆盖我的版本（用我的本地）',
    negativeText: '加载最新版本（放弃我的修改）',
    onPositiveClick: () => forceSave(xml),
    onNegativeClick: () => loadLatest(),
    onClose: () => message.info('已放弃本次保存，本地改动未入库')
  });
}

async function forceSave(xml: string) {
  const ok = await new Promise<boolean>(resolve => {
    dialog.warning({
      title: '二次确认：强制覆盖',
      content: '此操作会用本地版本覆盖服务端最新版本，其他人的并发修改将丢失且不可恢复。',
      positiveText: '确认覆盖（不可撤销）',
      negativeText: '取消',
      onPositiveClick: () => resolve(true),
      onNegativeClick: () => resolve(false),
      onClose: () => resolve(false)
    });
  });
  if (!ok) {
    message.info('已取消强制覆盖');
    return;
  }
  try {
    const detail = await loadDetail();
    currentRev.value = detail?.rev ?? currentRev.value;
    const res: any = await fetchSaveModelBpmnXml(definitionId.value, xml, currentRev.value, undefined, currentUserId());
    if (isConflict(res)) {
      message.warning('仍存在并发保存，请稍后重试或加载最新版本');
      return;
    }
    const fresh = await loadDetail();
    if (isPresent(fresh?.rev)) currentRev.value = fresh.rev;
    else if (isPresent(currentRev.value)) currentRev.value += 1;
    await fetchSaveModelSteps(definitionId.value, buildSteps(canvasRef.value?.getGraph() as FlowGraph));
    dirty.value = false;
    clearLegacyDraft();
    message.success('已强制覆盖保存');
  } catch (e: any) {
    message.error(e?.message || '强制保存失败');
  }
}

async function loadLatest() {
  try {
    const [detail, xml] = await Promise.all([loadDetail(), fetchModelXml(definitionId.value)]);
    if (isPresent(detail?.rev)) currentRev.value = detail.rev;
    if (detail?.name) processName.value = detail.name;
    if (isBpmnXmlString(xml)) graph.value = parseBpmnXml(xml);
    await nextTick();
    recalcValidation();
    dirty.value = false;
    message.warning('已加载最新版本，本地改动已丢失');
    maybePromptIncompatible();
  } catch {
    message.error('加载最新版本失败');
  }
}

async function confirmAndDeploy() {
  if (!definitionId.value) return;
  let version = latestProcVersion.value;
  try {
    const detail = await loadDetail();
    if (detail) version = Number(detail.procVersion ?? detail.version ?? version) || version;
  } catch {
    // 查失败不阻断，用缓存版本提示
  }
  dialog.warning({
    title: '确认部署',
    content: `即将为流程「${processName.value}」创建新版本：v${version} → v${version + 1}。发布后旧版本实例不受影响。`,
    positiveText: '确认部署',
    negativeText: '取消',
    onPositiveClick: () => handleDeploy()
  });
}

// eslint-disable-next-line complexity -- 部署前刷盘与返回码分支沿用老页面编排
async function handleDeploy() {
  deploying.value = true;
  try {
    // 部署前先刷盘，否则部署的是服务端旧图
    if (dirty.value) {
      message.info('检测到未保存的改动，先保存再部署...');
      if (!(await handleSave())) return;
    }
    const res: any = await fetchDeployModel(definitionId.value);
    if (res?.error) {
      message.error(res.error?.message || '部署失败');
      return;
    }
    if (res && res.code !== undefined && res.code !== 0 && res.code !== 200) {
      message.error(res.msg || '部署失败');
      return;
    }
    const result: any = res?.data ?? res;
    if (result?.skipped) {
      message.warning(result.message || '流程内容无变化，已跳过部署');
    } else {
      message.success(`部署成功（v${result?.newVersion ?? '?'}）`);
      if (result?.newModelId) {
        // 部署会新建一条版本行，它的 rev 从 0 开始；旧实现只换 id 不换 rev，
        // 之后在本页再点【保存】就会拿旧 rev 去匹配新行，被误判成 409「已被他人修改」，
        // 用户以为保存没生效。这里同步把 rev 归零，保持乐观锁基线正确。
        definitionId.value = String(result.newModelId);
        currentRev.value = 0;
      }
      latestProcVersion.value =
        Number(result?.newVersion ?? latestProcVersion.value + 1) || latestProcVersion.value + 1;
    }
  } catch (e: any) {
    message.error(e?.message || '部署失败');
  } finally {
    deploying.value = false;
  }
}

/** 下载 XML：照 BpmnEditor.vue:826 的现成做法 */
function handleDownload() {
  const xml = currentXml();
  if (!xml) {
    message.warning('暂无可下载的流程图');
    return;
  }
  const blob = new Blob([xml], { type: 'application/xml' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `${processName.value || 'process'}.bpmn`;
  link.click();
  URL.revokeObjectURL(url);
}

/**
 * 导入本地 XML：只替换当前画布，不自动写库，必须再点【保存】才入库。
 * 完整性检查由 inspectBpmnXml 分级：errors 一律拒绝且画布不动；warnings 允许导入，
 * 因为结构缺陷可以在画布上补，底栏校验会持续显示。流程名保持当前模型名，不被文件带跑。
 */
function openImport() {
  fileInputRef.value?.click();
}

// eslint-disable-next-line complexity -- 文件读取 / 分级提示 / 覆盖确认按序编排，拆分会打散导入时序
async function onImportFile(e: Event) {
  const input = e.target as HTMLInputElement;
  const file = input.files?.[0];
  input.value = ''; // 允许连续选同一个文件
  if (!file) return;

  let text = '';
  try {
    text = await file.text();
  } catch {
    message.error('文件读取失败');
    return;
  }
  const result = inspectBpmnXml(text);
  if (result.errors.length) {
    dialog.error({
      title: '导入失败：XML 不完整',
      content: () =>
        h('div', { style: 'line-height:1.75' }, [
          h('p', { style: 'margin:0 0 8px' }, `文件「${file.name}」未通过完整性检查，画布没有被改动：`),
          ...result.errors.slice(0, 8).map(item => h('p', { style: 'margin:0 0 4px' }, `· ${item}`)),
          h(
            'p',
            { style: 'margin:6px 0 0' },
            result.errors.length > 8
              ? `另有 ${result.errors.length - 8} 项问题`
              : '请重新下载或用完整编辑器导出后再试。'
          )
        ]),
      positiveText: '知道了'
    });
    return;
  }

  const applyImport = async () => {
    if (!result.graph) return;
    graph.value = result.graph;
    loadError.value = '';
    hasLoaded.value = true;
    dirty.value = true;
    await nextTick();
    recalcValidation();
    if (result.warnings.length) {
      const brief = result.warnings.slice(0, 2).join('；');
      message.warning(`${brief}${result.warnings.length > 2 ? ` 等 ${result.warnings.length} 项提示` : ''}`, {
        duration: 6000
      });
    }
    message.success('导入成功，请点【保存】写入服务器');
    maybePromptIncompatible();
  };

  if (dirty.value) {
    dialog.warning({
      title: '导入会覆盖当前画布',
      content: '当前有未保存的改动，导入 XML 会丢弃这些改动（服务端数据不受影响，直到你点保存）。是否继续？',
      positiveText: '继续导入',
      negativeText: '取消',
      onPositiveClick: () => applyImport()
    });
  } else {
    await applyImport();
  }
}

/** 弹框里把 BPMN 标签名说成人话，用户能看懂「这张图多了什么」 */
const TAG_LABELS: Record<string, string> = {
  exclusiveGateway: '排他网关',
  parallelGateway: '并行网关',
  inclusiveGateway: '包容网关',
  complexGateway: '复杂网关',
  eventBasedGateway: '事件网关',
  serviceTask: '服务任务',
  scriptTask: '脚本任务',
  manualTask: '手工任务',
  receiveTask: '接收任务',
  sendTask: '发送任务',
  businessRuleTask: '业务规则任务',
  callActivity: '调用子流程',
  subProcess: '子流程',
  transaction: '事务子流程',
  boundaryEvent: '边界事件',
  intermediateCatchEvent: '中间捕获事件',
  intermediateThrowEvent: '中间抛出事件',
  conditionExpression: '条件表达式',
  multiInstanceLoopCharacteristics: '多实例会签',
  loopCharacteristics: '循环配置',
  executionListener: '执行监听器',
  taskListener: '任务监听器',
  script: '脚本',
  timerEventDefinition: '定时器事件',
  signalEventDefinition: '信号事件',
  messageEventDefinition: '消息事件',
  errorEventDefinition: '错误事件',
  compensateEventDefinition: '补偿事件',
  laneSet: '泳道',
  dataObject: '数据对象',
  dataObjectReference: '数据对象引用',
  dataStoreReference: '数据存储',
  ioSpecification: '输入输出规范',
  textAnnotation: '文字注释',
  association: '注释连线',
  multipleProcess: '多个流程池'
};

function describeTags(tags: string[]): string {
  return tags.map(tag => TAG_LABELS[tag] || tag).join('、');
}

/**
 * 极简版不可能 100% 还原完整 BPMN：网关（并行、排他）、服务任务、子流程等
 * 在本页只能画成灰色占位块。打开时必须明确告知，确认后直接用完整编辑器打开，
 * 避免用户误以为「显示一样」而保存、把别人的复杂流程覆盖成一条直线。
 */
function promptIncompatible(reason: string, tags: string[]) {
  dialog.warning({
    title: '当前流程与极简编辑器不兼容',
    content: () =>
      h('div', { style: 'line-height:1.75' }, [
        h('p', { style: 'margin:0 0 8px' }, reason),
        h(
          'p',
          { style: 'margin:0 0 8px' },
          '本页是极简版，只支持「开始 / 用户任务 / 结束 + 连线」，不可能 100% 显示或编辑网关（并行、排他）、服务任务、子流程、边界事件等完整流程图内容。继续留在本页只能只读查看，不能保存或部署。'
        ),
        h(
          'p',
          { style: 'margin:0' },
          tags.length
            ? `检测到的元素：${describeTags(tags)}。建议用完整流程图编辑器打开。`
            : '建议用完整流程图编辑器打开；简单流程再回到本页。'
        )
      ]),
    positiveText: '用完整编辑器打开',
    negativeText: '留在此页（只读查看）',
    onPositiveClick: () => openFullEditor('self')
  });
}

function maybePromptIncompatible() {
  // 外部只读查看时不弹「不兼容」引导框，避免查看页把人引到编辑流程
  if (forcedReadonly.value) return;
  if (graph.value?.hasUnsupported) {
    promptIncompatible('检测到本流程含极简版不支持的元素，图形无法完全还原。', graph.value.unsupportedTags);
  } else if (loadError.value) {
    promptIncompatible('现有流程图无法解析，极简版无法兼容显示。', []);
  }
}

/**
 * 完整流程图编辑器入口，也就是 definition 页原来「画流程图」按钮的去处。
 * 复杂流程用完整编辑器，简单流程留在本页；两者共用同一份 bpmn_xml。
 * 弹框确认走 self（当前页切过去，不留一个只读空页），顶栏按钮走新标签页。
 */
function openFullEditor(mode: 'blank' | 'self' = 'blank') {
  const url = router.resolve({
    path: '/workflow/workflow/bpmn-editor',
    query: { definitionId: definitionId.value, name: processName.value }
  });
  if (mode === 'self') window.location.href = url.href;
  else window.open(url.href, '_blank');
}

onMounted(() => {
  initializeData();
});
</script>

<template>
  <div class="simple-flow-page">
    <!-- 20261109-chenweihua：只读查看（发起页【流程图】）时整页只保留流程图，顶栏 / 底栏都不渲染 -->
    <div v-if="!forcedReadonly" class="sf-topbar">
      <div class="sf-head">
        <span class="sf-title">流程图</span>
        <!-- 极简版定位：只画三类节点 + 连线，不是完整编辑器的替换 -->
        <span
          class="sf-edition"
          title="本页是极简版，只支持开始 / 用户任务 / 结束 + 连线，不是完整流程图编辑器的替换；复杂流程（网关、并行、服务任务等）请用右侧【完成流程图编辑器】"
        >
          极简版
        </span>
        <span class="sf-name">{{ processName }}</span>
        <span class="sf-version">v{{ latestProcVersion }}</span>
        <!-- 外部只读访问（发起页【流程图】）的标识 -->
        <span v-if="forcedReadonly" class="sf-readonly" title="只读模式：仅供查看流程图，不能编辑或部署">只读</span>
        <span v-if="dirty" class="sf-dirty">未保存</span>
      </div>
      <NSpace :size="8">
        <template v-if="!forcedReadonly">
          <NButton size="small" @click="openImport">导入XML</NButton>
        </template>
        <NButton size="small" @click="handleDownload">下载XML</NButton>
        <template v-if="!forcedReadonly">
          <NButton size="small" type="primary" :loading="saving" :disabled="isReadonly" @click="handleSave">
            保存
          </NButton>
          <NButton
            size="small"
            type="primary"
            :loading="deploying"
            :disabled="isReadonly || !definitionId"
            @click="confirmAndDeploy"
          >
            部署
          </NButton>
          <!-- 原 definition 页「画流程图」入口迁移到这里：复杂流程仍用完整编辑器 -->
          <!-- 2026-11-09 chenweihua：与【部署】保持一致，改成主色按钮，避免弱化成 tertiary 后用户找不到入口 -->
          <NButton size="small" type="primary" title="复杂流程请在这里打开完整 BPMN 设计器" @click="openFullEditor()">
            完成流程图编辑器
          </NButton>
        </template>
      </NSpace>
    </div>

    <!-- 导入用的原生文件选择器，藏在页面里由【导入XML】按钮触发 -->
    <input
      v-if="!forcedReadonly"
      ref="fileInputRef"
      type="file"
      class="sf-file-input"
      accept=".bpmn,.xml,text/xml,application/xml"
      @change="onImportFile"
    />

    <NAlert v-if="readonlyHint" type="warning" :bordered="false" class="sf-alert">
      <div class="sf-alert-row">
        <span>{{ readonlyHint }}</span>
        <NButton v-if="!forcedReadonly" size="tiny" secondary @click="openFullEditor()">用完整编辑器打开</NButton>
      </div>
    </NAlert>

    <div class="sf-body">
      <NSpin v-if="loading" size="large" class="sf-loading" />
      <div v-else-if="loadError || !graph" class="sf-empty">
        <p>{{ loadError || '暂无流程图数据' }}</p>
        <NButton v-if="loadError && !forcedReadonly" size="small" @click="openFullEditor()">用完整编辑器打开</NButton>
      </div>
      <FlowCanvas v-else ref="canvasRef" :graph="graph" :readonly="isReadonly" @change="onCanvasChange" />
    </div>

    <!-- 只读查看同样不渲染底栏（校验结果 / 模式说明），把整屏留给画布 -->
    <div v-if="!forcedReadonly" class="sf-footer">
      <NAlert v-if="validation.errors.length" type="error" :bordered="false" class="sf-validate">
        <div v-for="(item, index) in validation.errors.slice(0, 4)" :key="index">{{ item }}</div>
        <div v-if="validation.errors.length > 4">另有 {{ validation.errors.length - 4 }} 项问题</div>
      </NAlert>
      <NAlert v-else-if="validation.warnings.length" type="warning" :bordered="false" class="sf-validate">
        <div v-for="(item, index) in validation.warnings.slice(0, 3)" :key="index">{{ item }}</div>
      </NAlert>
      <span v-else class="sf-ok">
        {{ forcedReadonly ? '只读模式 · 仅供查看流程图' : '校验通过 · 本页是极简版，完整流程请用「完成流程图编辑器」' }}
      </span>
    </div>
  </div>
</template>

<style scoped>
/* 与 bpmn-editor 页面同款 flex 撑满，避免 absolute 在 layout 动画容器里跑偏 */
.simple-flow-page {
  height: 100%;
  flex: 1 1 auto;
  min-height: 0;
  display: flex;
  flex-direction: column;
  overflow: hidden;
  /* 画布页铺满内容区：框架 16px 边距由路由 meta.noPadding 与全屏名单豁免，这里也不留白 */
  padding: 0;
  gap: 0;
}

.sf-topbar {
  flex: 0 0 auto;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  /* 贴边时去掉左右框线与圆角，避免圆角处透出底色像没贴实 */
  padding: 8px 16px;
  border-bottom: 1px solid #e8ebef;
  background: var(--surface-bg-color);
}

.sf-file-input {
  display: none;
}

.sf-head {
  display: flex;
  align-items: center;
  gap: 10px;
  min-width: 0;
}

.sf-title {
  font-size: 14px;
  font-weight: 500;
  color: var(--text-1);
  white-space: nowrap;
}

.sf-name {
  font-size: 13px;
  color: var(--text-3);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.sf-version,
.sf-dirty,
.sf-readonly {
  flex: 0 0 auto;
  padding: 2px 8px;
  border-radius: 10px;
  font-size: 11px;
  font-variant-numeric: tabular-nums;
}

.sf-edition {
  flex: 0 0 auto;
  padding: 2px 8px;
  border: 1px solid #dfe3e8;
  border-radius: 10px;
  font-size: 11px;
  color: var(--text-3);
  cursor: help;
}

.sf-version {
  background: #f0f4fa;
  color: #3a6dd9;
}

.sf-dirty {
  background: #fff4e5;
  color: #b26a00;
}

.sf-readonly {
  background: #eef2f7;
  color: #55637a;
}

.sf-alert {
  flex: 0 0 auto;
  margin: 8px 16px 0;
}

.sf-alert-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
}

.sf-body {
  flex: 1 1 auto;
  min-height: 0;
  display: flex;
  flex-direction: column;
  background: var(--surface-bg-color);
  overflow: hidden;
}

.sf-loading,
.sf-empty {
  margin: auto;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 12px;
  color: var(--text-3);
  font-size: 13px;
}

.sf-footer {
  flex: 0 0 auto;
  min-height: 30px;
  padding: 0 16px;
}

.sf-validate {
  font-size: 12px;
}

.sf-ok {
  display: inline-block;
  padding: 4px 10px;
  font-size: 12px;
  color: #3b6d11;
}
</style>
