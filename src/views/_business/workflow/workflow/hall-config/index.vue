<!--
  使用帮助配置页（纯配置，无实时预览）

  访问路径: /workflow/workflow/hall-config?definitionId=xxx&name=xxx
  来源入口: /workflow/workflow/definition 列表页 → 「使用帮助」按钮

  这是独立页面，不依赖也不修改政务大厅的 /wecom/hall/* 路由与页面。

  配置项:
    ① 基本字段：标题 / 标签（每行一个）/ 综合评分 / 评分标签
    ② Meta 字段：6 项逐项配置（标签 + 值 + 颜色 + 必填星号）
    ③ Tab 开关：7 个 Tab 开关 + 每个的区块标题可改
    ④ 基本信息：富文本编辑器（Tiptap，本页额外开放文字大小 / 文字颜色）
    ⑤ 办理流程步骤：从 BPMN 自动解析 → 可增/删/改序/改名称/改说明
    ⑥ 申请材料：标题 + 开关（与 ③ 的「申请材料」Tab 开关同一个状态，两处同开同关）+ 动态行（材料名/类型/份数/必要性/附件）
    ⑦ 办理条件：标题 + 开关 + 动态行
    ⑧ 收费标准：标题 + 动态行（维护方式同办理条件）
    ⑨ 设定依据：标题 + 动态行（名称 + 附件/URL 二选一）
    ⑩ 办理地点：标题 + 动态行（维护方式同办理条件）
    ⑪ 常见问题：动态问答行（问题 + 答案）
    ⑫ 底部 5 个操作按钮文案 + 显示开关（默认开启）+ 咨询按钮绑定人员（UserSelector 单选）

  右上角「预览」按钮：先保存，再新窗口打开 /workflow/workflow/hall-config/preview 查看效果。
-->

<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { NButton, NColorPicker, NInput, NInputNumber, NPopconfirm, NSelect, NSwitch, useMessage } from 'naive-ui';
import { fetchModelSteps, fetchModelXml } from '@/service/api/workflow/model';
// 统一附件上传（《20260812-统一附件上传使用指南》）
import { uploadFile } from '@/service/api/system/personal-setting';
import RichTextEditor from '@/components/workflow/RichTextEditor.vue';
// 人员选择器（绑定咨询人，单选）
import type { UserItem } from '@/views/design/components/selectors';
import UserSelector from '@/views/design/components/UserSelector/index.vue';
import {
  type BasisLinkType,
  type BasisRow,
  type ConfigState,
  type TabKey,
  createDefaultConfig,
  loadConfig,
  matTypeOptions,
  necessityOptions,
  resetConfig,
  safeDecodeUrlQuery,
  saveConfig
} from './config';

// ==================== 路由与状态 ====================
const route = useRoute();
const router = useRouter();
const message = useMessage();

const definitionId = computed(() => String(route.query.definitionId ?? ''));
const definitionName = computed(() => safeDecodeUrlQuery(route.query.name));

/** 当前配置（响应式，所有表单双向绑定到它）；初值为默认数据，初始化时被后端已保存的配置覆盖 */
const config = ref<ConfigState>(createDefaultConfig(definitionName.value));
/**
 * 后端 fe_wf_hall_config 里是否已有该流程的配置行。
 * 两个用途：顶栏标明当前看到的是「默认数据」还是「已保存配置」；
 * 以及决定要不要用流程图步骤覆盖 processSteps（已保存的配置不允许被覆盖）。
 */
const saved = ref(false);
/** 存 / 删请求进行中，用来禁用按钮避免重复提交 */
const submitting = ref(false);
const loadingBpmn = ref(false);

// ==================== 保存 / 重置 / 预览 ====================
async function handleSave(showTip = true): Promise<boolean> {
  if (submitting.value) return false;
  submitting.value = true;
  // 失败不再额外弹提示：请求层已统一弹出后端返回的 msg，这里重复弹会变成两条同款提示
  const ok = await saveConfig(definitionId.value, config.value);
  submitting.value = false;
  if (!ok) return false;
  saved.value = true;
  if (showTip) message.success('已保存');
  return true;
}

/**
 * 「启用帮助」是功能开关，打开即落盘，不等「保存配置」按钮：
 * 管理员开完通常立刻去发起页验证，若还要求手动保存，很容易被当成开关没生效。
 * 整份保存会把表单里其它编辑一并写入，语义与点「保存配置」一致；
 * 失败时把开关回滚，避免界面显示已启用、库里仍是关闭状态。
 */
async function onHelpEnabledChange(value: boolean) {
  if (submitting.value) return;
  const previous = config.value.helpEnabled;
  config.value.helpEnabled = value;
  const ok = await handleSave(false);
  if (!ok) {
    config.value.helpEnabled = previous;
    return;
  }
  message.success(value ? '已启用使用帮助：在线办理将先进入帮助页' : '已关闭使用帮助：在线办理将直接发起流程');
}

/**
 * 底部按钮显示开关与 ⑫ 里的文案同属一份配置，随「保存配置」一起落盘，不做即时保存；
 * 右上角「预览」会先保存再打开新窗口，所以预览看到的始终是最新状态。
 */
function onFooterButtonsEnabledChange(value: boolean) {
  config.value.footerButtonsEnabled = value;
}

/**
 * 重置 = 删掉后端那一行配置，页面回落到 config.ts 里的默认数据。
 * 删除失败时保持界面不动：若先把表单刷成默认值、库里却仍是旧配置，
 * 用户再点保存就会把「他以为已经丢掉的旧内容」重新写回去。
 */
async function handleReset() {
  if (submitting.value) return;
  submitting.value = true;
  const ok = await resetConfig(definitionId.value);
  submitting.value = false;
  if (!ok) return;
  config.value = createDefaultConfig(definitionName.value);
  saved.value = false;
  message.success('已重置为默认配置');
}

/** 预览：先落盘再新窗口打开预览页，保证预览看到的是最新配置 */
async function handlePreview() {
  // 必须 await：预览页是新标签页、自己去后端读配置，
  // 不写完就打开会读到上一次保存的内容（改为后端存取前是同步写 localStorage，无此问题）
  await handleSave(false);
  const url = router.resolve({
    path: '/workflow/workflow/hall-config/preview',
    // 显式全屏标记：预览页要铺满屏幕宽度，不带后台框架
    query: { definitionId: definitionId.value, name: definitionName.value, _full: '1' }
  });
  window.open(url.href, '_blank');
}

// ==================== BPMN 步骤解析 ====================
/** 从 BPMN XML 中提取 userTask 节点（文档顺序即流程顺序） */
function parseUserTasksFromXml(xml: string): Array<{ id: string; name: string }> {
  try {
    const doc = new DOMParser().parseFromString(xml, 'application/xml');
    return Array.from(doc.getElementsByTagName('userTask')).map(el => ({
      id: el.getAttribute('id') || '',
      name: el.getAttribute('name') || ''
    }));
  } catch {
    return [];
  }
}

/** 拉取 BPMN 步骤：优先后端缓存，降级解析 XML */
async function loadBpmnSteps() {
  if (!definitionId.value) return;
  loadingBpmn.value = true;
  try {
    let tasks: Array<{ id: string; name: string }> = [];
    const cached = await fetchModelSteps(definitionId.value);
    if (cached && cached.length > 0) {
      // 后端缓存字段为 stepId/stepName，统一映射成 id/name
      tasks = cached.map((t: { stepId: string; stepName: string }) => ({ id: t.stepId, name: t.stepName }));
    } else {
      const xml = await fetchModelXml(definitionId.value);
      if (xml) tasks = parseUserTasksFromXml(xml);
    }
    if (tasks.length > 0) {
      config.value.processSteps = tasks.map((t, i) => ({
        id: t.id || `bpmn-${i}`,
        index: i + 1,
        name: t.name || `步骤 ${i + 1}`,
        desc: ''
      }));
      message.success(`已从流程图解析 ${tasks.length} 个步骤`);
    }
  } catch {
    // 拉取失败不阻断配置：保留原有步骤，用户可手动编辑
    message.warning('流程图步骤加载失败，可手动编辑');
  } finally {
    loadingBpmn.value = false;
  }
}

// ==================== 流程步骤编辑 ====================
/** 重排序号：按当前顺序重新编号 1..n */
function reindexSteps() {
  config.value.processSteps.forEach((s, i) => {
    s.index = i + 1;
  });
}

function addStep() {
  config.value.processSteps.push({
    id: `new-${Date.now()}`,
    index: config.value.processSteps.length + 1,
    name: '新步骤',
    desc: ''
  });
  reindexSteps();
}

function removeStep(id: string) {
  const i = config.value.processSteps.findIndex(s => s.id === id);
  if (i < 0) return;
  config.value.processSteps.splice(i, 1);
  reindexSteps();
}

/** 上移 / 下移（dir = -1 / +1） */
function moveStep(id: string, dir: -1 | 1) {
  const list = config.value.processSteps;
  const i = list.findIndex(s => s.id === id);
  const j = i + dir;
  if (i < 0 || j < 0 || j >= list.length) return;
  [list[i], list[j]] = [list[j], list[i]];
  reindexSteps();
}

// ==================== 申请材料编辑 ====================
function addMaterial() {
  config.value.materials.push({
    id: `m-${Date.now()}`,
    name: '',
    type: '电子表单',
    copies: '1 份',
    necessity: 'required'
  });
}

function removeMaterial(id: string) {
  const i = config.value.materials.findIndex(m => m.id === id);
  if (i >= 0) config.value.materials.splice(i, 1);
}

// ==================== 附件上传（申请材料 / 设定依据共用） ====================
/** 模块标识：文件落在 {basePath}/workflow/yyyy-MM/ 下，与工作流其它附件同目录 */
const ATTACHMENT_MODULE = 'workflow';

/**
 * 附件所在行的最小形状：MaterialRow 与 BasisRow 都满足，
 * 上传/清除/取展示名三个函数因此可以两处共用一份实现。
 */
type AttachmentRow = { attachment?: string; attachmentName?: string };

/**
 * 唤起系统文件选择框。
 * 动态建一个 input 而不是给每行塞隐藏节点：附件行可增删、可排序，
 * 隐藏节点要么跟着行一起渲染、要么靠 ref 数组对齐下标，都比一次性 input 复杂。
 * 用户取消时走 cancel 事件回落 null，调用方直接返回，不留「已上传」的假提示。
 */
function pickFile(): Promise<File | null> {
  return new Promise(resolve => {
    const input = document.createElement('input');
    input.type = 'file';
    input.addEventListener('change', () => resolve(input.files?.[0] ?? null), { once: true });
    input.addEventListener('cancel', () => resolve(null), { once: true });
    input.click();
  });
}

/**
 * 选择并上传附件，成功后把 fileHref 与原始文件名写回所在行。
 *
 * 行里只存后端返回的相对路径（如 workflow/2026-11/xx.pdf），不存绝对 URL ——
 * 换域名、换环境、走 nginx 前缀时配置内容都不用重写，
 * 与仓库里 login-settings / 文章编辑器等场景的用法保持一致。
 *
 * 2026-11-10-chenweihua：额外记一份 attachmentName。落盘名可能被后端重写，
 * 按钮上要显示的是用户选的那个文件，光靠路径末段认不出来。
 */
async function uploadAttachment(row: AttachmentRow) {
  const file = await pickFile();
  if (!file) return;
  try {
    const uploaded = await uploadFile(file, ATTACHMENT_MODULE);
    const fileInfo = Array.isArray(uploaded) ? uploaded[0] : uploaded;
    const href = fileInfo?.fileHref || '';
    if (!href) {
      message.error('上传失败：后端未返回文件路径');
      return;
    }
    row.attachment = href;
    row.attachmentName = fileInfo?.fileName || file.name;
    message.success(`附件已上传：${row.attachmentName}`);
  } catch {
    // 体积超限、类型不允许等原因已由请求层统一弹窗，这里只保证按钮状态不被误标成已上传
    message.error('附件上传失败，请重试');
  }
}

/**
 * 清除附件：路径与展示名一起清，只清路径会让按钮继续显示已经失效的文件名。
 * 写 undefined 而非 delete，与 changeBasisType 清另一来源的写法保持一致。
 */
function clearAttachment(row: AttachmentRow) {
  row.attachment = undefined;
  row.attachmentName = undefined;
}

/**
 * 附件按钮的文案：有附件时显示文件名（超长由 CSS 截断，完整名走 title），无附件显示「上传」。
 * 老数据（记 attachmentName 之前上传的）没有这个字段，回落到路径末段并解码，
 * 至少还能认出是哪个文件，不至于显示成一串存储编号。
 */
function attachmentLabel(row: AttachmentRow): string {
  if (row.attachmentName) return row.attachmentName;
  const href = row.attachment ?? '';
  if (!href) return '';
  return safeDecodeUrlQuery(href.split('/').pop() || href);
}

// ==================== 办理条件编辑 ====================
function addCondition() {
  config.value.conditions.push({ id: `c-${Date.now()}`, text: '' });
}

function removeCondition(id: string) {
  const i = config.value.conditions.findIndex(c => c.id === id);
  if (i >= 0) config.value.conditions.splice(i, 1);
}

// ==================== 收费标准 / 办理地点编辑（与办理条件同构） ====================
function addFee() {
  config.value.fees.push({ id: `f-${Date.now()}`, text: '' });
}

function removeFee(id: string) {
  const i = config.value.fees.findIndex(f => f.id === id);
  if (i >= 0) config.value.fees.splice(i, 1);
}

function addLocation() {
  config.value.locations.push({ id: `l-${Date.now()}`, text: '' });
}

function removeLocation(id: string) {
  const i = config.value.locations.findIndex(l => l.id === id);
  if (i >= 0) config.value.locations.splice(i, 1);
}

// ==================== 常见问题编辑 ====================
function addFaq() {
  config.value.faqs.push({ id: `q-${Date.now()}`, q: '', a: '' });
}

function removeFaq(id: string) {
  const i = config.value.faqs.findIndex(f => f.id === id);
  if (i >= 0) config.value.faqs.splice(i, 1);
}

// ==================== 咨询绑定人员 ====================
/** 咨询人选择器（单选）：选中结果写入 config.consultUser，随「保存配置」落盘 */
const consultSelectorRef = ref<InstanceType<typeof UserSelector> | null>(null);

function openConsultSelector() {
  // 已绑定则回显当前人员，方便换人
  const preselected = config.value.consultUser ? [config.value.consultUser as unknown as UserItem] : [];
  consultSelectorRef.value?.show(preselected);
}

function onConsultUserConfirm(users: UserItem[]) {
  const u = users[0];
  config.value.consultUser = u ? { id: String(u.id), name: u.name } : null;
  message.success(config.value.consultUser ? `已绑定咨询人「${u.name}」，点击「保存配置」生效` : '已清除咨询人');
}

function clearConsultUser() {
  config.value.consultUser = null;
}

// ==================== 设定依据编辑（名称 + 附件/URL 二选一） ====================
function addBasis() {
  config.value.basisRows.push({ id: `b-${Date.now()}`, name: '', linkType: 'url', url: '' });
}

function removeBasis(id: string) {
  const i = config.value.basisRows.findIndex(b => b.id === id);
  if (i >= 0) config.value.basisRows.splice(i, 1);
}

/**
 * 切换链接方式：附件 / URL 只能二选一，
 * 切换时清空另一种，避免同一行同时带两种来源。
 * 展示名与附件路径同生同灭，否则切回附件时按钮会显示一个已失效的文件名。
 */
function changeBasisType(row: BasisRow, type: BasisLinkType) {
  row.linkType = type;
  if (type === 'attachment') row.url = undefined;
  else clearAttachment(row);
}

// ==================== Tab 开关辅助 ====================
function isTabEnabled(key: TabKey) {
  return config.value.tabs.find(t => t.key === key)?.enabled ?? false;
}

/**
 * 「申请材料」的开关有两处入口：③ Tab 开关列表 + ⑥ 章节标题。
 * 两处读写同一个 tabs.materials.enabled（原独立的 materialsEnabled 字段已删除），
 * 因此两个开关天然同开同关，不会出现「③ 关了 ⑥ 还开着」的分叉状态。
 */
const materialsEnabled = computed<boolean>({
  get: () => isTabEnabled('materials'),
  set: (v: boolean) => {
    const tab = config.value.tabs.find(t => t.key === 'materials');
    if (tab) tab.enabled = v;
  }
});

/**
 * 这些 Tab 的区块标题由各自章节里的「区块标题」输入维护（⑥⑧⑨⑩），
 * ③ 不再重复渲染输入框，避免同一标题两处可改、改一处另一处不同步。
 */
const tabsWithOwnTitle: TabKey[] = ['materials', 'fee', 'basis', 'location'];
function tabHasOwnTitle(key: TabKey): boolean {
  return tabsWithOwnTitle.includes(key);
}

/** 设定依据链接方式选项（附件 / URL 二选一） */
const basisTypeOptions: Array<{ label: string; value: BasisLinkType }> = [
  { label: 'URL', value: 'url' },
  { label: '附件', value: 'attachment' }
];

// ==================== 标签编辑（数组 ⇄ 多行文本） ====================
/** 标签用多行文本编辑，这里转成 computed 双向绑定，避免在模板里反复 split/join */
const tagsText = computed({
  get: () => config.value.tags.join('\n'),
  set: (v: string) => {
    config.value.tags = v
      .split('\n')
      .map(t => t.trim())
      .filter(Boolean);
  }
});

// ==================== 初始化 ====================
/**
 * 读后端配置 → 覆盖默认数据 → 未配置过时再补流程图步骤。
 *
 * 顺序不能颠倒：loadBpmnSteps 是整段替换 processSteps 的，
 * 用户已经存过配置时先跑它，会把手改过的步骤名/说明抹掉，
 * 且下一次保存会把抹掉的内容写回库里（改为后端存取前是本地缓存，同样有这个问题）。
 */
async function initConfig() {
  const loaded = await loadConfig(definitionId.value, definitionName.value);
  config.value = loaded.config;
  saved.value = loaded.saved;
  if (!loaded.saved) await loadBpmnSteps();
}

onMounted(() => {
  initConfig();
});

// definitionId 变化时重新加载（同一页面切换流程定义）
watch(definitionId, () => {
  initConfig();
});
</script>

<!-- ============================ 模板 ============================ -->
<template>
  <div class="hall-cfg-page">
    <!-- 顶部工具栏 -->
    <div class="page-toolbar">
      <div class="toolbar-left">
        <button class="back-btn" @click="router.back()">← 返回</button>
        <h2 class="page-title">使用帮助配置 · {{ definitionName }}</h2>
        <span class="page-sub">definitionId: {{ definitionId }}</span>
        <!-- 标明当前表单内容来自哪里：默认数据还没落库，改完必须保存才会成为用户配置 -->
        <span class="data-state" :class="saved ? 'is-saved' : 'is-default'">
          {{ saved ? '已保存配置' : '默认数据（未保存）' }}
        </span>
      </div>
      <div class="toolbar-right">
        <label class="help-switch" title="开启后，发起页点「在线办理」先进入使用帮助页">
          <NSwitch
            :value="config.helpEnabled"
            :disabled="submitting"
            size="small"
            @update:value="onHelpEnabledChange"
          />
          <span>启用帮助</span>
        </label>
        <NPopconfirm @positive-click="handleReset">
          <template #trigger>
            <NButton size="small" :disabled="submitting || !saved">重置</NButton>
          </template>
          确定重置为默认配置吗？当前配置会被删除。
        </NPopconfirm>
        <NButton size="small" type="info" ghost :loading="submitting" @click="handlePreview">预览</NButton>
        <NButton size="small" type="primary" :loading="submitting" @click="handleSave()">保存配置</NButton>
      </div>
    </div>

    <!-- 配置主体：单列，宽度铺满内容区 -->
    <div class="page-body">
      <div class="config-wrap">
        <!-- ① 基本字段 -->
        <div class="config-section">
          <h3 class="section-title">① 基本字段</h3>
          <div class="form-row">
            <label class="form-label">页面标题</label>
            <NInput v-model:value="config.title" placeholder="办件名称" />
          </div>
          <div class="form-row">
            <label class="form-label">标签（每行一个）</label>
            <NInput
              v-model:value="tagsText"
              type="textarea"
              :autosize="{ minRows: 2, maxRows: 4 }"
              placeholder="行政许可&#10;全程网办&#10;最多跑一次"
            />
            <div class="hint">每行一个标签，预览页渲染为标签气泡</div>
          </div>
          <div class="form-row two-col">
            <div>
              <label class="form-label">综合评分（0–5）</label>
              <NInputNumber v-model:value="config.score" :min="0" :max="5" :step="0.1" />
            </div>
            <div>
              <label class="form-label">评分标签</label>
              <NInput v-model:value="config.scoreLabel" placeholder="综合评分" />
            </div>
          </div>
        </div>

        <!-- ② Meta 字段 -->
        <div class="config-section">
          <h3 class="section-title">② 详情字段（标签 + 值 + 颜色）</h3>
          <div v-for="m in config.meta" :key="m.key" class="meta-row">
            <div class="meta-col"><NInput v-model:value="m.label" size="small" placeholder="标签" /></div>
            <div class="meta-col wide"><NInput v-model:value="m.value" size="small" placeholder="值" /></div>
            <div class="meta-col color-col">
              <NColorPicker v-model:value="m.color" :modes="['hex']" size="small" style="width: 100%" />
            </div>
            <label class="meta-check">
              <input v-model="m.required" type="checkbox" />
              必填
            </label>
          </div>
        </div>

        <!-- ③ Tab 开关 -->
        <div class="config-section">
          <h3 class="section-title">③ Tab 开关</h3>
          <div v-for="tab in config.tabs" :key="tab.key" class="tab-switch-row">
            <NSwitch v-model:value="tab.enabled" size="small" />
            <span class="tab-key">{{ tab.label }}</span>
            <NInput
              v-if="!tabHasOwnTitle(tab.key)"
              v-model:value="tab.blockTitle"
              size="small"
              class="tab-title-input"
              :disabled="!tab.enabled"
              placeholder="区块标题"
            />
          </div>
        </div>

        <!-- ④ 基本信息（富文本） -->
        <div v-show="isTabEnabled('basic')" class="config-section">
          <h3 class="section-title">④ 基本信息（富文本）</h3>
          <!-- 字号 / 文字颜色等排版工具由共用组件全站默认提供，本页不再单独开启 -->
          <RichTextEditor v-model="config.basicInfo" :height="220" placeholder="请输入事项基本信息..." />
        </div>

        <!-- ⑤ 办理流程步骤 -->
        <div v-show="isTabEnabled('process')" class="config-section">
          <h3 class="section-title">
            ⑤ 办理流程步骤
            <NButton size="tiny" type="info" ghost :loading="loadingBpmn" @click="loadBpmnSteps">
              从流程图重新解析
            </NButton>
          </h3>
          <!-- 一行三列网格排布步骤卡片，减少纵向占用 -->
          <div class="steps-grid">
            <div v-for="step in config.processSteps" :key="step.id" class="step-card">
              <div class="step-card-head">
                <span class="step-index">#{{ step.index }}</span>
                <div class="step-actions">
                  <button class="mini-btn" title="上移" @click="moveStep(step.id, -1)">↑</button>
                  <button class="mini-btn" title="下移" @click="moveStep(step.id, +1)">↓</button>
                  <NPopconfirm @positive-click="removeStep(step.id)">
                    <template #trigger>
                      <button class="mini-btn danger" title="删除">✕</button>
                    </template>
                    确定删除该步骤吗？
                  </NPopconfirm>
                </div>
              </div>
              <div class="step-card-body">
                <div class="form-row inline">
                  <label class="form-label">名称</label>
                  <NInput v-model:value="step.name" />
                </div>
                <div class="form-row inline">
                  <label class="form-label">说明</label>
                  <NInput v-model:value="step.desc" type="textarea" :autosize="{ minRows: 1, maxRows: 3 }" />
                </div>
              </div>
            </div>
          </div>
          <button class="add-row-btn" @click="addStep">+ 新增步骤</button>
        </div>

        <!-- ⑥ 申请材料 -->
        <!--
          这里不再用 isTabEnabled('materials') 隐藏整节：
          ⑥ 的开关与 ③ 的 Tab 开关是同一个状态，若整节跟着隐藏，
          用户在 ⑥ 上关掉开关后连开关本身也会消失，只能滚回 ③ 才能重开。
          保持章节常驻、只隐藏下方表格编辑器（见下方 v-show），与 ⑦ 的交互一致。
        -->
        <div class="config-section">
          <h3 class="section-title">
            ⑥ 申请材料
            <!-- 与 ③「申请材料」Tab 开关同一个状态，两处一起开/关 -->
            <NSwitch v-model:value="materialsEnabled" size="small" />
          </h3>
          <div class="form-row">
            <label class="form-label">区块标题</label>
            <NInput v-model:value="config.materialsTitle" placeholder="申请材料" />
          </div>
          <!-- 表头文字：6 列逐列可改，预览表格同步 -->
          <div class="form-row">
            <label class="form-label">表头文字</label>
            <div class="header-inputs">
              <NInput v-model:value="config.materialHeaders.index" size="small" class="header-input" />
              <NInput v-model:value="config.materialHeaders.name" size="small" class="header-input" />
              <NInput v-model:value="config.materialHeaders.type" size="small" class="header-input" />
              <NInput v-model:value="config.materialHeaders.copies" size="small" class="header-input" />
              <NInput v-model:value="config.materialHeaders.necessity" size="small" class="header-input" />
              <NInput v-model:value="config.materialHeaders.action" size="small" class="header-input" />
            </div>
          </div>
          <div v-show="materialsEnabled" class="materials-editor">
            <div class="materials-header">
              <span class="col col-idx">#</span>
              <span class="col col-name">材料名称</span>
              <span class="col col-type">类型</span>
              <span class="col col-copies">份数</span>
              <span class="col col-necessity">必要性</span>
              <span class="col col-attach">附件</span>
              <span class="col col-ops">操作</span>
            </div>
            <div v-for="(m, i) in config.materials" :key="m.id" class="materials-row">
              <span class="col col-idx">{{ i + 1 }}</span>
              <span class="col col-name"><NInput v-model:value="m.name" size="small" /></span>
              <span class="col col-type">
                <NSelect v-model:value="m.type" size="small" :options="matTypeOptions" />
              </span>
              <span class="col col-copies"><NInput v-model:value="m.copies" size="small" /></span>
              <span class="col col-necessity">
                <NSelect v-model:value="m.necessity" size="small" :options="necessityOptions" />
              </span>
              <span class="col col-attach">
                <!-- 按钮直接显示文件名（超长省略，完整名看 title），点一下就是换文件；旁边「清除」删掉附件 -->
                <button
                  class="attach-btn"
                  :class="{ 'attach-btn--file': m.attachment }"
                  :title="m.attachment ? `${attachmentLabel(m)}（点击可重新上传）` : '上传附件'"
                  @click="uploadAttachment(m)"
                >
                  {{ attachmentLabel(m) || '上传' }}
                </button>
                <button v-if="m.attachment" class="mini-btn danger" @click="clearAttachment(m)">清除</button>
              </span>
              <span class="col col-ops">
                <button class="mini-btn danger" @click="removeMaterial(m.id)">删除</button>
              </span>
            </div>
            <button class="add-row-btn" @click="addMaterial">+ 新增材料行</button>
          </div>
        </div>

        <!-- ⑦ 办理条件（与旧版一致：挂在「基本信息」Tab 上，不单独占 Tab） -->
        <div v-show="isTabEnabled('basic')" class="config-section">
          <h3 class="section-title">
            ⑦ 办理条件
            <NSwitch v-model:value="config.conditionsEnabled" size="small" />
          </h3>
          <div class="form-row">
            <label class="form-label">区块标题</label>
            <NInput v-model:value="config.conditionsTitle" placeholder="办理条件" />
          </div>
          <div v-show="config.conditionsEnabled">
            <div v-for="(c, i) in config.conditions" :key="c.id" class="condition-row">
              <span class="condition-idx">{{ i + 1 }}.</span>
              <NInput v-model:value="c.text" size="small" />
              <button class="mini-btn danger" @click="removeCondition(c.id)">删除</button>
            </div>
            <button class="add-row-btn" @click="addCondition">+ 新增一条</button>
          </div>
        </div>

        <!-- ⑧ 收费标准（维护方式同办理条件） -->
        <div v-show="isTabEnabled('fee')" class="config-section">
          <h3 class="section-title">⑧ 收费标准</h3>
          <div class="form-row">
            <label class="form-label">区块标题</label>
            <NInput v-model:value="config.feeTitle" placeholder="收费标准" />
          </div>
          <div v-for="(f, i) in config.fees" :key="f.id" class="condition-row">
            <span class="condition-idx">{{ i + 1 }}.</span>
            <NInput v-model:value="f.text" size="small" placeholder="如：本事项不收取任何费用。" />
            <button class="mini-btn danger" @click="removeFee(f.id)">删除</button>
          </div>
          <button class="add-row-btn" @click="addFee">+ 新增一条</button>
        </div>

        <!-- ⑨ 设定依据（名称 + 附件/URL 二选一） -->
        <div v-show="isTabEnabled('basis')" class="config-section">
          <h3 class="section-title">⑨ 设定依据</h3>
          <div class="form-row">
            <label class="form-label">区块标题</label>
            <NInput v-model:value="config.basisTitle" placeholder="设定依据" />
          </div>
          <div v-for="b in config.basisRows" :key="b.id" class="basis-row">
            <NInput v-model:value="b.name" size="small" class="basis-name" placeholder="依据名称" />
            <NSelect
              :value="b.linkType"
              size="small"
              class="basis-type"
              :options="basisTypeOptions"
              @update:value="v => changeBasisType(b, v as BasisLinkType)"
            />
            <div class="basis-source">
              <template v-if="b.linkType === 'attachment'">
                <!-- 同 ⑥：按钮显示文件名，点一下换文件，右侧「清除」删附件 -->
                <button
                  class="attach-btn"
                  :class="{ 'attach-btn--file': b.attachment }"
                  :title="b.attachment ? `${attachmentLabel(b)}（点击可重新上传）` : '上传附件'"
                  @click="uploadAttachment(b)"
                >
                  {{ attachmentLabel(b) || '上传附件' }}
                </button>
                <button v-if="b.attachment" class="mini-btn danger" @click="clearAttachment(b)">清除</button>
              </template>
              <NInput v-else v-model:value="b.url" size="small" placeholder="https://..." />
            </div>
            <button class="mini-btn danger" @click="removeBasis(b.id)">删除</button>
          </div>
          <button class="add-row-btn" @click="addBasis">+ 新增一条</button>
        </div>

        <!-- ⑩ 办理地点（维护方式同办理条件） -->
        <div v-show="isTabEnabled('location')" class="config-section">
          <h3 class="section-title">⑩ 办理地点</h3>
          <div class="form-row">
            <label class="form-label">区块标题</label>
            <NInput v-model:value="config.locationTitle" placeholder="办理地点" />
          </div>
          <div v-for="(l, i) in config.locations" :key="l.id" class="condition-row">
            <span class="condition-idx">{{ i + 1 }}.</span>
            <NInput v-model:value="l.text" size="small" placeholder="如：办理地点 / 工作时间 / 联系电话" />
            <button class="mini-btn danger" @click="removeLocation(l.id)">删除</button>
          </div>
          <button class="add-row-btn" @click="addLocation">+ 新增一条</button>
        </div>

        <!-- ⑪ 常见问题（问答动态行，预览页 FAQ 区块逐条渲染） -->
        <div v-show="isTabEnabled('faq')" class="config-section">
          <h3 class="section-title">⑪ 常见问题</h3>
          <div v-for="(f, i) in config.faqs" :key="f.id" class="faq-row">
            <div class="condition-row">
              <span class="condition-idx">Q{{ i + 1 }}</span>
              <NInput v-model:value="f.q" size="small" placeholder="问题" />
              <button class="mini-btn danger" @click="removeFaq(f.id)">删除</button>
            </div>
            <div class="form-row inline">
              <label class="form-label">答案</label>
              <NInput
                v-model:value="f.a"
                size="small"
                type="textarea"
                :autosize="{ minRows: 1, maxRows: 3 }"
                placeholder="答案"
              />
            </div>
          </div>
          <button class="add-row-btn" @click="addFaq">+ 新增问题</button>
        </div>

        <!-- ⑫ 底部按钮文案 + 显示开关 + 咨询绑定人员 -->
        <div class="config-section">
          <h3 class="section-title">
            ⑫ 底部操作按钮文案
            <NSwitch :value="config.footerButtonsEnabled" size="small" @update:value="onFooterButtonsEnabledChange" />
            <span class="section-hint">关闭后详情页底部不显示这一排按钮</span>
          </h3>
          <!-- 开关常驻，关闭时只收起文案编辑区（参考 ⑦ 的交互），不会出现「关掉后连开关都找不到」 -->
          <div v-show="config.footerButtonsEnabled">
            <div class="footer-btn-row">
              <label class="form-label">收藏</label>
              <NInput v-model:value="config.footerButtons.fav.label" />
            </div>
            <div class="footer-btn-row">
              <label class="form-label">分享</label>
              <NInput v-model:value="config.footerButtons.share.label" />
            </div>
            <div class="footer-btn-row">
              <label class="form-label">咨询</label>
              <NInput v-model:value="config.footerButtons.consult.label" />
              <!-- 绑定咨询人：预览页点「咨询」直接与该用户聊天（未绑定则提示） -->
              <div class="consult-user">
                <span class="consult-user-name" :class="{ empty: !config.consultUser }">
                  {{ config.consultUser ? `咨询人：${config.consultUser.name}` : '未绑定咨询人' }}
                </span>
                <button class="mini-btn" @click="openConsultSelector">
                  {{ config.consultUser ? '换人' : '选择人员' }}
                </button>
                <button v-if="config.consultUser" class="mini-btn danger" @click="clearConsultUser">清除</button>
              </div>
            </div>
            <div class="footer-btn-row">
              <label class="form-label">查看办事指南</label>
              <NInput v-model:value="config.footerButtons.viewGuide.label" />
            </div>
            <div class="footer-btn-row">
              <label class="form-label">立即在线办理</label>
              <NInput v-model:value="config.footerButtons.apply.label" />
            </div>
          </div>
        </div>
      </div>
    </div>

    <!-- 咨询人选择器（limit=1 单选） -->
    <UserSelector ref="consultSelectorRef" :limit="1" @confirm="onConsultUserConfirm" />
  </div>
</template>

<!-- ============================ 样式 ============================ -->
<style scoped>
.hall-cfg-page {
  /* 页面运行在框架布局内容区里，用 100% 而非 100vh，避免撑出多余滚动条 */
  height: 100%;
  min-height: 0;
  display: flex;
  flex-direction: column;
  background: #f2f2f7;
}

/* ========== 顶部工具栏 ========== */
.page-toolbar {
  flex: 0 0 auto;
  height: 56px;
  background: var(--surface-bg-color);
  border-bottom: 1px solid #e5e5ea;
  padding: 0 16px;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
}
.toolbar-left {
  display: flex;
  align-items: center;
  gap: 12px;
  min-width: 0;
}
.toolbar-right {
  display: flex;
  align-items: center;
  gap: 8px;
  flex: 0 0 auto;
}
/* 开关与右侧按钮组同一行，文案不因工具栏收窄而折行 */
.help-switch {
  display: flex;
  align-items: center;
  gap: 6px;
  margin-right: 4px;
  font-size: 13px;
  color: #1f1f1f;
  white-space: nowrap;
  cursor: pointer;
  user-select: none;
}
.back-btn {
  padding: 4px 12px;
  border: 1px solid #d1d1d6;
  background: var(--surface-bg-color);
  border-radius: 6px;
  cursor: pointer;
  font-size: 13px;
  color: #1f1f1f;
}
.back-btn:hover {
  background: #f2f2f7;
}
.page-title {
  font-size: 15px;
  font-weight: 600;
  margin: 0;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.page-sub {
  font-size: 12px;
  color: #86868b;
  font-family: var(--font-mono);
  white-space: nowrap;
}

/* 配置来源标记：主题色描边 = 已落库的用户配置，灰底 = 还在默认数据阶段。
   用全站 --primary-color（RGB 三元组，需 rgb() 包一层），跟预览页 .hall-primary 同源，
   换主题色时这里自动跟着变，不写死色值。 */
.data-state {
  flex: 0 0 auto;
  padding: 2px 8px;
  border-radius: 999px;
  font-size: 12px;
  line-height: 18px;
  white-space: nowrap;
}
.data-state.is-saved {
  color: rgb(var(--primary-color, 22 93 255));
  border: 1px solid rgb(var(--primary-color, 22 93 255));
  background: var(--surface-bg-color);
}
.data-state.is-default {
  color: #86868b;
  border: 1px solid #d1d1d6;
  background: #f2f2f7;
}

/* ========== 配置主体 ========== */
.page-body {
  flex: 1;
  min-height: 0;
  overflow-y: auto;
  padding: 20px 16px 40px;
}
/* 宽度铺满内容区（原 max-width: 900px 居中，两侧留白过多） */
.config-wrap {
  background: var(--surface-bg-color);
  border-radius: 12px;
  border: 1px solid #e5e5ea;
  padding: 20px 24px;
}

.config-section {
  padding-bottom: 18px;
  margin-bottom: 18px;
  border-bottom: 1px dashed #e5e5ea;
}
.config-section:last-child {
  border-bottom: none;
  margin-bottom: 0;
  padding-bottom: 0;
}
.section-title {
  display: flex;
  align-items: center;
  gap: 10px;
  font-size: 14px;
  font-weight: 600;
  color: #1f1f1f;
  margin: 0 0 14px 0;
}
/* 标题右侧说明：常规字重，不与标题抢视觉 */
.section-hint {
  font-size: 12px;
  font-weight: 400;
  color: #86868b;
}

.form-row {
  margin-bottom: 12px;
}
.form-row:last-child {
  margin-bottom: 0;
}
.form-row.two-col {
  display: flex;
  gap: 16px;
}
.form-row.two-col > div {
  flex: 1;
  min-width: 0;
}
.form-row.inline {
  display: flex;
  align-items: center;
  gap: 10px;
  margin-bottom: 8px;
}
.form-row.inline .form-label {
  flex: 0 0 64px;
  margin-bottom: 0;
}
.form-label {
  display: block;
  font-size: 12px;
  color: #86868b;
  margin-bottom: 5px;
}
.hint {
  font-size: 11px;
  color: #86868b;
  margin-top: 4px;
}

/* ========== ② Meta 字段 ========== */
.meta-row {
  display: flex;
  align-items: center;
  gap: 12px;
  margin-bottom: 8px;
}
.meta-col {
  flex: 0 0 150px;
  min-width: 0;
}
.meta-col.wide {
  flex: 1;
}
/* 颜色选择器固定宽度，与「必填」勾选框之间留 12px 间距，避免误点 */
.meta-col.color-col {
  flex: 0 0 104px;
}
.meta-check {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 5px;
  flex: 0 0 76px;
  padding: 3px 8px;
  font-size: 12px;
  color: #86868b;
  background: var(--surface-bg-color);
  border: 1px solid #e5e5ea;
  border-radius: 6px;
  cursor: pointer;
  user-select: none;
}
.meta-check:hover {
  border-color: #165dff;
  color: #165dff;
}

/* ========== ③ Tab 开关 ========== */
.tab-switch-row {
  display: flex;
  align-items: center;
  gap: 10px;
  margin-bottom: 8px;
}
.tab-key {
  flex: 0 0 80px;
  font-size: 13px;
  color: #1f1f1f;
}
.tab-title-input {
  flex: 1;
}

/* ========== ④ 步骤卡片 ========== */
/* 一行三列：窄屏（<1100px）自动降为一行两列，卡片不出现横向溢出 */
.steps-grid {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 10px;
  margin-bottom: 10px;
}
@media (max-width: 1100px) {
  .steps-grid {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}
/* 三列下卡片内标签缩短，给输入框留更多宽度 */
.steps-grid .form-row.inline .form-label {
  flex: 0 0 40px;
}
.step-card {
  border: 1px solid #e5e5ea;
  border-radius: 8px;
  overflow: hidden;
  margin-bottom: 10px;
}
.steps-grid .step-card {
  margin-bottom: 0;
}
.step-card-head {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 6px 12px;
  background: var(--fill-2);
  border-bottom: 1px solid #e5e5ea;
}
.step-index {
  font-weight: 600;
  font-size: 12px;
  color: #165dff;
}
.step-actions {
  display: flex;
  gap: 4px;
}
.step-card-body {
  padding: 10px 12px;
}

/* ========== 通用小按钮 ========== */
.mini-btn {
  padding: 2px 8px;
  border: 1px solid #d1d1d6;
  background: var(--surface-bg-color);
  border-radius: 4px;
  font-size: 12px;
  cursor: pointer;
  color: #1f1f1f;
  /* 所在行是 flex 且输入框 width:100%，不锁死宽度会让「删除」两字竖排成两行 */
  flex: 0 0 auto;
  white-space: nowrap;
}
.mini-btn:hover {
  background: #f2f2f7;
}
.mini-btn.danger {
  color: #f53f3f;
  border-color: #f53f3f;
}
.mini-btn.danger:hover {
  background: #fff1f0;
}

.add-row-btn {
  width: 100%;
  padding: 8px;
  border: 1px dashed #d1d1d6;
  background: transparent;
  border-radius: 6px;
  font-size: 13px;
  cursor: pointer;
  color: #165dff;
  margin-top: 4px;
}
.add-row-btn:hover {
  background: #eef4ff;
}

/* ========== ⑤ 申请材料 ========== */
.materials-editor {
  margin-top: 12px;
}
.materials-header,
.materials-row {
  display: flex;
  gap: 6px;
  align-items: center;
  font-size: 12px;
}
.materials-header {
  font-weight: 600;
  color: #86868b;
  padding: 4px 0;
}
.materials-row {
  padding: 6px 0;
  border-top: 1px solid #f2f2f7;
}
.col {
  display: flex;
  align-items: center;
  min-width: 0;
}
.col-idx {
  flex: 0 0 28px;
  color: #86868b;
}
.col-name {
  flex: 1;
}
.col-type {
  flex: 0 0 110px;
}
.col-copies {
  flex: 0 0 80px;
}
.col-necessity {
  flex: 0 0 110px;
}
.col-attach {
  /* 2026-11-10-chenweihua：列内要放下「文件名按钮 + 清除」，76px 只够两个字；
     多出来的宽度由 flex:1 的「材料名称」列自动让出，窄屏下名称列继续可压缩 */
  flex: 0 0 184px;
  gap: 4px;
}
.col-ops {
  flex: 0 0 52px;
}
.attach-btn {
  padding: 3px 8px;
  border: 1px solid #d1d1d6;
  background: var(--surface-bg-color);
  border-radius: 4px;
  font-size: 12px;
  cursor: pointer;
  /* 按钮上显示的是用户上传的文件名，长度不可控：
     overflow 非 visible 同时把 flex 子项的自动最小宽度降为 0，长名才会截断而不是把整行撑宽 */
  max-width: 100%;
  overflow: hidden;
  white-space: nowrap;
  text-overflow: ellipsis;
}
.attach-btn:hover {
  background: #eef4ff;
  border-color: #165dff;
}
/* 已挂附件：文案换成文件名并染成链接色，与「上传」的空状态一眼区分开 */
.attach-btn--file {
  color: #165dff;
  border-color: #bcd3ff;
  background: #f5f8ff;
}

/* 表头文字：6 个输入框等宽一行排开（窄屏自动压缩，min-width 0 防溢出） */
.header-inputs {
  display: flex;
  gap: 6px;
}
.header-input {
  flex: 1;
  min-width: 0;
}

/* ========== ⑥ 办理条件 ========== */
.condition-row {
  display: flex;
  gap: 8px;
  align-items: center;
  margin-bottom: 8px;
}
.condition-idx {
  flex: 0 0 24px;
  font-size: 12px;
  color: #86868b;
}

/* ========== ⑨ 设定依据 ========== */
.basis-row {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-bottom: 8px;
}
.basis-name {
  flex: 1;
  min-width: 0;
}
.basis-type {
  flex: 0 0 96px;
}
.basis-source {
  /* 与 ⑥ 的附件列同理：文件名按钮 + 清除，宽度让 flex:1 的依据名称列分摊 */
  flex: 0 0 224px;
  display: flex;
  align-items: center;
  gap: 4px;
  min-width: 0;
}
.basis-source .attach-btn {
  flex: 1;
}

/* ========== ⑦ 底部按钮 ========== */
.footer-btn-row {
  display: flex;
  align-items: center;
  gap: 12px;
  margin-bottom: 8px;
}
.footer-btn-row .form-label {
  flex: 0 0 96px;
  margin-bottom: 0;
}

/* 咨询绑定人员：文案输入框右侧的选人区（名称 + 选择/清除按钮） */
.consult-user {
  display: flex;
  align-items: center;
  gap: 8px;
  flex: 0 0 auto;
}
.consult-user-name {
  font-size: 12px;
  color: #1f1f1f;
  white-space: nowrap;
}
.consult-user-name.empty {
  color: #86868b;
}

/* ========== ⑪ 常见问题 ========== */
.faq-row {
  border: 1px solid #f2f2f7;
  border-radius: 8px;
  padding: 8px 10px;
  margin-bottom: 8px;
}
.faq-row .condition-row {
  margin-bottom: 6px;
}
.faq-row .form-row.inline {
  margin-bottom: 0;
}
</style>
