<!--
  办件配置页（政务大厅办件详情页的可视化配置 + 实时预览）

  访问路径: /wecom/hall/personal?definitionId=xxx&name=xxx
  来源入口: /workflow/workflow/definition 列表页 → 「办件配置」按钮（画流程图左边）

  整体结构:
    左栏（配置面板）:
      ├─ ① 基本字段：标题/标签/部门/服务对象/办件类型/承诺时限/办理形式/到场次数/综合评分
      ├─ ② Tab 开关：7 个 Tab 每个可开启/关闭
      ├─ ③ 办理流程：从 BPMN XML 解析的步骤 → 可编辑（增/删/改序号/改名称/改说明）
      ├─ ④ 申请材料：文案可改 + 开关 + 动态行（序号/材料名/类型/份数/必要性/操作）
      ├─ ⑤ 办理办件：文案可改 + 开关 + 动态行
      ├─ ⑥ 底部按钮文案 + 配置开关
      └─ 保存/重置按钮
    右栏（实时预览）:
      └─ 政务大厅办件详情页完整外观（与 wecom-hall.vue detail 页 1:1 对齐）

  数据持久化: 目前存 localStorage（key = `wecom.hall.personal.{definitionId}`）
             → 后端表设计好后换成 API 读写
-->

<script setup lang="ts">
import { computed, onMounted, reactive, ref, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import {
  NButton,
  NColorPicker,
  NEmpty,
  NInput,
  NInputNumber,
  NPopconfirm,
  NSelect,
  NSpin,
  NSwitch,
  NTag,
  useMessage
} from 'naive-ui';
import { fetchModelDetail, fetchModelSteps, fetchModelXml } from '@/service/api/workflow/model';

// ==================== 选择器组件（用于分享/咨询的人员选择） ====================
import { UserSelectorModal } from '@/components/selector';
import type { UserItem } from '@/components/selector';

// ==================== 图标 ====================
import WecomIcon from '../components/WecomIcon.vue';

// ==================== 常量 ====================
const STORAGE_KEY_PREFIX = 'wecom.hall.personal';

// ==================== NSelect options ====================
const matTypeOptions = [
  { label: '电子表单', value: '电子表单' },
  { label: '电子证照', value: '电子证照' },
  { label: '扫描件', value: '扫描件' },
  { label: '纸质材料', value: '纸质材料' },
  { label: '图片', value: '图片' },
  { label: '其他', value: '其他' }
];
const necessityOptions = [
  { label: '必需', value: 'required' },
  { label: '容缺', value: 'optional' },
  { label: '条件必交', value: 'conditional' }
];

/** 7 个 Tab 的内部 key */
type TabKey = 'basic' | 'process' | 'materials' | 'fee' | 'basis' | 'location' | 'faq';

interface TabConfig {
  key: TabKey;
  label: string; // Tab 顶部显示的文案（可改）
  blockTitle: string; // 详情内容里 <h3> 区块标题（可改）
  enabled: boolean; // 是否开启
}

/** 详情页 meta 字段配置（每一个都支持: 文案 label + 值 value + 颜色 color） */
interface MetaField {
  key: string;
  label: string; // meta-label 文案（可改）
  value: string; // meta-value 文案（可改）
  color: string; // meta-value 的颜色（高亮或普通）
  required?: boolean; // 是否显示红色星号（用于部门）
}

/** 办理流程步骤（从 BPMN 解析后 → 可编辑） */
interface ProcessStep {
  id: string; // 稳定 ID（来自 BPMN element.id 或前端生成）
  index: number; // 序号（可改）
  name: string; // 步骤名 → 显示在 h4
  desc: string; // 步骤说明 → 显示在 p
  bpmnNodeId?: string; // 原始 BPMN 节点 id（编辑时保留关联）
}

/** 申请材料行 */
interface MaterialRow {
  id: string;
  name: string; // 材料名称
  type: string; // 材料类型（电子表单 / 电子证照 / 扫描件 / 纸质 / ...）
  copies: string; // 份数
  necessity: 'required' | 'optional' | 'conditional'; // 必要性
  attachment?: string; // 附件 URL（点击名称打开）
}

/** 办理办件行 */
interface ConditionRow {
  id: string;
  text: string; // 文案
}

/** 完整配置状态（也是 localStorage 存储格式） */
interface ConfigState {
  /** 标题 + 标签 */
  title: string;
  tags: string[];

  /** 右侧评分 */
  score: number;
  scoreLabel: string;

  /** meta 字段（7 项，顺序即渲染顺序） */
  meta: MetaField[];

  /** 7 个 Tab 配置 */
  tabs: TabConfig[];

  /** 办理流程步骤（已按 index 排序） */
  processSteps: ProcessStep[];

  /** 申请材料区：标题 + 开关 + 动态行 */
  materialsTitle: string;
  materialsEnabled: boolean;
  materials: MaterialRow[];

  /** 办理办件区：标题 + 开关 + 动态行 */
  conditionsTitle: string;
  conditionsEnabled: boolean;
  conditions: ConditionRow[];

  /** 底部 5 按钮区 */
  footerButtons: {
    fav: { label: string };
    share: { label: string };
    consult: { label: string };
    viewGuide: { label: string };
    apply: { label: string };
  };
}

// ==================== 默认配置（首次进入/存储不存在时使用） ====================
function createDefaultConfig(definitionName: string): ConfigState {
  return {
    title: definitionName || '企业职工基本养老保险参保登记',
    tags: ['行政许可', '全程网办', '最多跑一次', '即办件'],

    score: 4.9,
    scoreLabel: '综合评分',

    meta: [
      { key: 'dept', label: '承办部门', value: '市人力资源和社会保障局', color: '#1f1f1f' },
      { key: 'object', label: '服务对象', value: '自然人 / 企业法人', color: '#1f1f1f' },
      { key: 'itemType', label: '办件类型', value: '承诺件', color: '#1f1f1f' },
      { key: 'time', label: '承诺时限', value: '1个工作日', color: '#165DFF', required: true },
      { key: 'form', label: '办理形式', value: '网上办理 / 窗口办理', color: '#1f1f1f' },
      { key: 'onSite', label: '到现场次数', value: '0 次', color: '#1f1f1f' }
    ],

    tabs: [
      { key: 'basic', label: '基本信息', blockTitle: '基本信息', enabled: true },
      { key: 'process', label: '办理流程', blockTitle: '办理流程', enabled: true },
      { key: 'materials', label: '申请材料', blockTitle: '申请材料', enabled: true },
      { key: 'fee', label: '收费标准', blockTitle: '收费标准', enabled: true },
      { key: 'basis', label: '设定依据', blockTitle: '设定依据', enabled: true },
      { key: 'location', label: '办理地点', blockTitle: '办理地点', enabled: true },
      { key: 'faq', label: '常见问题', blockTitle: '常见问题', enabled: true }
    ],

    processSteps: [
      { id: 's1', index: 1, name: '在线申请', desc: '用户登录平台，填写申请信息并上传电子材料', bpmnNodeId: undefined },
      {
        id: 's2',
        index: 2,
        name: '受理审核',
        desc: '工作人员对申请材料进行审查，确认是否齐全合规',
        bpmnNodeId: undefined
      },
      { id: 's3', index: 3, name: '后台办理', desc: '转入后台流程审批，需通过所有审批节点', bpmnNodeId: undefined },
      {
        id: 's4',
        index: 4,
        name: '出证送达',
        desc: '办理完成后电子证照自动下发，纸质证照可邮寄',
        bpmnNodeId: undefined
      }
    ],

    materialsTitle: '申请材料',
    materialsEnabled: true,
    materials: [
      { id: 'm1', name: '社会保险参保登记表', type: '电子表单', copies: '1 份', necessity: 'required' },
      { id: 'm2', name: '申请人身份证件', type: '电子证照', copies: '1 份', necessity: 'required' },
      { id: 'm3', name: '近期免冠一寸照片', type: '扫描件', copies: '1 份', necessity: 'optional' },
      { id: 'm4', name: '委托代办授权书', type: '扫描件', copies: '1 份', necessity: 'conditional' }
    ],

    conditionsTitle: '办理条件',
    conditionsEnabled: true,
    conditions: [
      { id: 'c1', text: '申请人已年满 16 周岁（灵活就业人员不受此限）' },
      { id: 'c2', text: '与用人单位签订劳动合同或存在事实劳动关系' },
      { id: 'c3', text: '用人单位已依法办理社会保险登记' },
      { id: 'c4', text: '材料齐全且符合法定形式' }
    ],

    footerButtons: {
      fav: { label: '收藏' },
      share: { label: '分享' },
      consult: { label: '咨询' },
      viewGuide: { label: '查看办事指南' },
      apply: { label: '立即在线办理' }
    }
  };
}

// ==================== 状态 ====================
const route = useRoute();
const router = useRouter();
const message = useMessage();

const definitionId = computed(() => String(route.query.definitionId ?? ''));
const definitionName = computed(() => decodeURIComponent(String(route.query.name ?? '')));
const storageKey = computed(() => `${STORAGE_KEY_PREFIX}.${definitionId.value || 'default'}`);

const config = reactive<ConfigState>(createDefaultConfig(definitionName.value));

const loadingBpmn = ref(false);

// ==================== 持久化（localStorage） ====================
function loadConfigFromStorage() {
  try {
    const raw = localStorage.getItem(storageKey.value);
    if (raw) {
      const data = JSON.parse(raw);
      Object.assign(config, data);
      message.success('已加载本地缓存');
    }
  } catch (e) {
    console.error('解析本地配置失败:', e);
  }
}

function saveConfig() {
  localStorage.setItem(storageKey.value, JSON.stringify(config));
  message.success('已保存（存储到浏览器本地）');
}

function resetConfig() {
  Object.assign(config, createDefaultConfig(definitionName.value));
  localStorage.removeItem(storageKey.value);
  message.success('已重置为默认配置');
}

// ==================== BPMN 步骤解析 ====================
/** 从 BPMN XML 字符串中提取 UserTask 节点（按 BPMN 顺序即流程顺序） */
function parseUserTasksFromXml(xml: string): Array<{ id: string; name: string }> {
  try {
    // 用 DOMParser 解析
    const parser = new DOMParser();
    const doc = parser.parseFromString(xml, 'application/xml');
    const userTasks = Array.from(doc.getElementsByTagName('userTask')) as Element[];
    return userTasks.map(el => ({
      id: el.getAttribute('id') || '',
      name: el.getAttribute('name') || ''
    }));
  } catch {
    return [];
  }
}

async function loadBpmnSteps() {
  if (!definitionId.value) return;
  loadingBpmn.value = true;
  try {
    // 优先用后端缓存（model_step_json）
    const cached = await fetchModelSteps(definitionId.value);
    let tasks: Array<{ stepId: string; stepName: string }> = [];

    if (cached && cached.length > 0) {
      tasks = cached;
    } else {
      // 降级：调 fetchModelXml 拿 BPMN XML，手动解析
      const xml = await fetchModelXml(definitionId.value);
      if (xml) {
        const parsed = parseUserTasksFromXml(xml);
        tasks = parsed.map(t => ({ stepId: t.id, stepName: t.name }));
      }
    }

    if (tasks.length > 0) {
      // 用 BPMN 里的步骤覆盖 config.processSteps（但保留用户已改的 desc：先从 BPMN 取，再给 desc 留空让用户填）
      config.processSteps = tasks.map((t, i) => ({
        id: t.stepId || `bpmn-${i}`,
        index: i + 1,
        name: t.stepName || `步骤 ${i + 1}`,
        desc: '',
        bpmnNodeId: t.stepId
      }));
      message.success(`已从流程图解析 ${tasks.length} 个步骤`);
    } else {
      message.info('该流程暂无可用的流程图步骤，使用默认值');
    }
  } catch (e) {
    console.warn('BPMN 步骤加载失败，使用默认值:', e);
    message.warning('流程图加载失败，使用默认步骤');
  } finally {
    loadingBpmn.value = false;
  }
}

// ==================== Tab 开关辅助 ====================
function isTabEnabled(key: TabKey) {
  return config.tabs.find(t => t.key === key)?.enabled ?? false;
}

// ==================== 办理流程步骤编辑 ====================
function addProcessStep() {
  const maxIndex = config.processSteps.reduce((m, s) => Math.max(m, s.index), 0);
  config.processSteps.push({
    id: `new-${Date.now()}`,
    index: maxIndex + 1,
    name: '新步骤',
    desc: '请填写该步骤的说明文字'
  });
  reindexProcessSteps();
}

function removeProcessStep(id: string) {
  const idx = config.processSteps.findIndex(s => s.id === id);
  if (idx >= 0) {
    config.processSteps.splice(idx, 1);
    reindexProcessSteps();
  }
}

function moveProcessStep(id: string, dir: -1 | 1) {
  const idx = config.processSteps.findIndex(s => s.id === id);
  const swapIdx = idx + dir;
  if (idx >= 0 && swapIdx >= 0 && swapIdx < config.processSteps.length) {
    const arr = config.processSteps;
    [arr[idx], arr[swapIdx]] = [arr[swapIdx], arr[idx]];
    reindexProcessSteps();
  }
}

function reindexProcessSteps() {
  config.processSteps.sort((a, b) => a.index - b.index).forEach((s, i) => (s.index = i + 1));
}

// ==================== 申请材料编辑 ====================
function addMaterial() {
  config.materials.push({
    id: `m-${Date.now()}`,
    name: '',
    type: '电子表单',
    copies: '1 份',
    necessity: 'required'
  });
}

function removeMaterial(id: string) {
  const idx = config.materials.findIndex(m => m.id === id);
  if (idx >= 0) config.materials.splice(idx, 1);
}

// ==================== 办理办件编辑 ====================
function addCondition() {
  config.conditions.push({ id: `c-${Date.now()}`, text: '' });
}

function removeCondition(id: string) {
  const idx = config.conditions.findIndex(c => c.id === id);
  if (idx >= 0) config.conditions.splice(idx, 1);
}

// ==================== 分享/咨询（UserSelectorModal） ====================
const showShareSelector = ref(false);
const shareUsers = ref<UserItem[]>([]);

const showConsultSelector = ref(false);
const consultUser = ref<UserItem[]>([]);

function openShare() {
  shareUsers.value = [];
  showShareSelector.value = true;
}
function onShareConfirm(users: UserItem[]) {
  showShareSelector.value = false;
  const names = users.map(u => u.nickName || u.name).join('、');
  message.success(`已将「${config.title}」分享给 ${names}（内部消息通知）`);
  // TODO: 后端 API 接入 → 发内部 IM 通知被分享人
}

function openConsult() {
  consultUser.value = [];
  showConsultSelector.value = true;
}
function onConsultConfirm(users: UserItem[]) {
  showConsultSelector.value = false;
  const u = users[0];
  if (!u) return;
  const name = u.nickName || u.name;
  message.success(`已发起与 ${name} 的咨询对话（打开 IM 聊天）`);
  // TODO: 跳转到 IM 聊天或调用 IM 内部消息 API
}

// ==================== 底部按钮功能实现 ====================
function toggleFav() {
  // localStorage 收藏（key: wecom.hall.fav.{definitionId}）
  const favKey = `wecom.hall.fav.${definitionId.value}`;
  const existed = localStorage.getItem(favKey);
  if (existed) {
    localStorage.removeItem(favKey);
    message.success('已取消收藏');
  } else {
    localStorage.setItem(favKey, JSON.stringify({ title: config.title, time: Date.now() }));
    message.success('已收藏');
  }
}

function applyNow() {
  // TODO: 发起流程 → 跳转到 /workflow/workflow/approval?definitionId=xxx
  message.success(`正在为您发起「${config.title}」流程实例...`);
  // router.push({ path: '/workflow/workflow/approval', query: { definitionId: definitionId.value } });
}

// ==================== 生命周期 ====================
onMounted(async () => {
  loadConfigFromStorage();
  await loadBpmnSteps();
});
</script>

<!-- ============================ 模板 ============================ -->
<template>
  <div class="hall-config-page">
    <!-- 顶部工具栏 -->
    <div class="page-toolbar">
      <div class="toolbar-left">
        <button class="back-btn" @click="router.back()">← 返回</button>
        <h2 class="page-title">办件配置 · {{ definitionName }}</h2>
        <span class="page-sub">definitionId: {{ definitionId }}</span>
      </div>
      <div class="toolbar-right">
        <NPopconfirm @positive-click="resetConfig">
          <template #trigger>
            <NButton size="small">重置</NButton>
          </template>
          确定重置为默认配置吗？当前未保存的修改会丢失。
        </NPopconfirm>
        <NButton type="primary" size="small" @click="saveConfig">💾 保存配置</NButton>
      </div>
    </div>

    <div class="page-body">
      <!-- ========== 左栏：配置面板 ========== -->
      <aside class="config-pane">
        <!-- 加载 BPMN 步骤 -->
        <div class="config-section">
          <h3 class="section-title">① 基本字段</h3>

          <div class="form-row">
            <label class="form-label">页面标题</label>
            <NInput v-model:value="config.title" placeholder="办件名称（必填）" />
          </div>

          <div class="form-row">
            <label class="form-label">标签（每行一个）</label>
            <NInput
              v-model:value="config.tags"
              type="textarea"
              :autosize="{ minRows: 2, maxRows: 4 }"
              placeholder="行政许可&#10;全程网办&#10;最多跑一次"
            />
            <div class="hint">每行一个标签，实时渲染成右侧的 tag 气泡</div>
          </div>

          <div class="form-row">
            <label class="form-label">综合评分（0–5）</label>
            <NInputNumber v-model:value="config.score" :min="0" :max="5" :step="0.1" />
          </div>
          <div class="form-row">
            <label class="form-label">评分标签</label>
            <NInput v-model:value="config.scoreLabel" placeholder="综合评分" />
          </div>
        </div>

        <!-- Meta 字段（6 项：部门/服务对象/办件类型/承诺时限/办理形式/到场次数） -->
        <div class="config-section">
          <h3 class="section-title">详情 Meta 字段（逐项配置文案 + 颜色）</h3>
          <div v-for="m in config.meta" :key="m.key" class="meta-editor">
            <div class="meta-editor-row">
              <div class="meta-col">
                <label class="form-label">标签</label>
                <NInput v-model:value="m.label" />
              </div>
              <div class="meta-col">
                <label class="form-label">值</label>
                <NInput v-model:value="m.value" />
              </div>
              <div class="meta-col color-col">
                <label class="form-label">颜色</label>
                <NColorPicker v-model:value="m.color" :modes="['hex']" size="small" />
              </div>
            </div>
          </div>
        </div>

        <!-- Tab 开关 -->
        <div class="config-section">
          <h3 class="section-title">② Tab 开关（每个可开启/关闭，也可改区块标题）</h3>
          <div v-for="tab in config.tabs" :key="tab.key" class="tab-switch-row">
            <NSwitch v-model:value="tab.enabled" />
            <span class="tab-key">{{ tab.label }}</span>
            <NInput v-model:value="tab.blockTitle" size="small" class="tab-title-input" :disabled="!tab.enabled" />
          </div>
        </div>

        <!-- 办理流程步骤 -->
        <div v-show="isTabEnabled('process')" class="config-section">
          <h3 class="section-title">
            ③ 办理流程步骤（可增/删/改序/改文字）
            <NButton size="tiny" type="info" ghost :loading="loadingBpmn" @click="loadBpmnSteps">
              🔄 从流程图重新解析
            </NButton>
          </h3>
          <div v-if="loadingBpmn" class="loading-wrap">
            <NSpin />
          </div>
          <div v-else class="step-editor">
            <div v-for="step in config.processSteps" :key="step.id" class="step-card">
              <div class="step-card-head">
                <span class="step-index">#{{ step.index }}</span>
                <div class="step-actions">
                  <button class="mini-btn" title="上移" @click="moveProcessStep(step.id, -1)">↑</button>
                  <button class="mini-btn" title="下移" @click="moveProcessStep(step.id, +1)">↓</button>
                  <NPopconfirm @positive-click="removeProcessStep(step.id)">
                    <template #trigger>
                      <button class="mini-btn danger" title="删除">✕</button>
                    </template>
                    确定删除该步骤吗？
                  </NPopconfirm>
                </div>
              </div>
              <div class="step-card-body">
                <div class="form-row inline">
                  <label class="form-label">步骤名</label>
                  <NInput v-model:value="step.name" />
                </div>
                <div class="form-row inline">
                  <label class="form-label">步骤说明</label>
                  <NInput v-model:value="step.desc" type="textarea" :autosize="{ minRows: 1, maxRows: 3 }" />
                </div>
              </div>
            </div>
            <button class="add-row-btn" @click="addProcessStep">+ 新增步骤</button>
          </div>
        </div>

        <!-- 申请材料 -->
        <div v-show="isTabEnabled('materials')" class="config-section">
          <h3 class="section-title">
            ④ 申请材料
            <NSwitch v-model:value="config.materialsEnabled" size="small" />
          </h3>
          <NInput v-model:value="config.materialsTitle" placeholder="申请材料" class="materials-title-input" />

          <div v-show="config.materialsEnabled" class="materials-editor">
            <!-- 表头 -->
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
              <span class="col col-copies"><NInput v-model:value="m.copies" size="small" style="width: 70px" /></span>
              <span class="col col-necessity">
                <NSelect v-model:value="m.necessity" size="small" :options="necessityOptions" />
              </span>
              <span class="col col-attach">
                <button class="attach-btn" @click="m.attachment = m.attachment || 'uploaded://sample.pdf'">
                  📎 {{ m.attachment ? '已上传' : '点击上传' }}
                </button>
              </span>
              <span class="col col-ops">
                <button class="mini-btn danger" @click="removeMaterial(m.id)">删除</button>
              </span>
            </div>
            <button class="add-row-btn" @click="addMaterial">+ 新增材料行</button>
          </div>
        </div>

        <!-- 办理办件（办理条件） -->
        <div v-show="isTabEnabled('basic')" class="config-section">
          <h3 class="section-title">
            ⑤ 办理办件（办理条件）
            <NSwitch v-model:value="config.conditionsEnabled" size="small" />
          </h3>
          <NInput v-model:value="config.conditionsTitle" placeholder="办理条件" class="conditions-title-input" />

          <div v-show="config.conditionsEnabled" class="conditions-editor">
            <div v-for="(c, i) in config.conditions" :key="c.id" class="condition-row">
              <span class="condition-idx">{{ i + 1 }}.</span>
              <NInput v-model:value="c.text" size="small" />
              <button class="mini-btn danger" @click="removeCondition(c.id)">删除</button>
            </div>
            <button class="add-row-btn" @click="addCondition">+ 新增一条</button>
          </div>
        </div>

        <!-- 底部按钮文案 -->
        <div class="config-section">
          <h3 class="section-title">⑥ 底部操作按钮文案</h3>
          <div class="footer-btn-row">
            <label class="form-label">收藏按钮</label>
            <NInput v-model:value="config.footerButtons.fav.label" />
          </div>
          <div class="footer-btn-row">
            <label class="form-label">分享按钮</label>
            <NInput v-model:value="config.footerButtons.share.label" />
          </div>
          <div class="footer-btn-row">
            <label class="form-label">咨询按钮</label>
            <NInput v-model:value="config.footerButtons.consult.label" />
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
      </aside>

      <!-- ========== 右栏：实时预览 ========== -->
      <section class="preview-pane">
        <div class="preview-header">实时预览（政务大厅办件详情页）</div>
        <div class="preview-body">
          <div class="preview-detail">
            <!-- 详情头部 -->
            <div class="detail-header">
              <div class="detail-header-main">
                <h2 class="detail-title">{{ config.title }}</h2>
                <div class="detail-tags">
                  <NTag v-for="(t, i) in config.tags" :key="i" type="info" round size="small">{{ t }}</NTag>
                </div>
                <div class="detail-meta">
                  <div v-for="m in config.meta" :key="m.key" class="meta-item">
                    <span class="meta-label">
                      <span v-if="m.required" class="required-star">*</span>
                      {{ m.label }}
                    </span>
                    <span class="meta-value" :style="{ color: m.color }">{{ m.value }}</span>
                  </div>
                </div>
              </div>
              <div class="detail-header-side">
                <div class="score-box">
                  <div class="score-num">{{ config.score.toFixed(1) }}</div>
                  <div class="score-star">⭐⭐⭐⭐⭐</div>
                  <div class="score-label">{{ config.scoreLabel }}</div>
                </div>
                <!-- 用户说：【立即办理】按钮不要了（删除） -->
              </div>
            </div>

            <!-- Tab 导航（只渲染 enabled 的） -->
            <div class="detail-tabs">
              <div
                v-for="(tab, i) in config.tabs.filter(t => t.enabled)"
                :key="tab.key"
                class="tab-item"
                :class="{ active: i === 0 }"
              >
                {{ tab.label }}
              </div>
              <div v-if="config.tabs.filter(t => !t.enabled).length" class="tabs-disabled-hint">
                （已关闭 {{ config.tabs.filter(t => !t.enabled).length }} 个 Tab）
              </div>
            </div>

            <!-- 详情内容（Tab 内容区） -->
            <div class="detail-content">
              <!-- 办理流程 -->
              <div v-show="isTabEnabled('process')" class="content-block">
                <h3 class="block-title">{{ config.tabs.find(t => t.key === 'process')?.blockTitle }}</h3>
                <div class="flow-steps">
                  <div v-for="(step, i) in config.processSteps" :key="step.id" class="step-item">
                    <div class="step-num">{{ step.index }}</div>
                    <div class="step-content">
                      <h4>{{ step.name || `步骤 ${step.index}` }}</h4>
                      <p>{{ step.desc || '（请填写步骤说明）' }}</p>
                    </div>
                    <div v-if="i < config.processSteps.length - 1" class="step-line"></div>
                  </div>
                </div>
              </div>

              <!-- 申请材料 -->
              <div v-show="isTabEnabled('materials') && config.materialsEnabled" class="content-block">
                <h3 class="block-title">{{ config.materialsTitle }}</h3>
                <table class="material-table">
                  <thead>
                    <tr>
                      <th width="60">#</th>
                      <th>材料名称</th>
                      <th width="100">类型</th>
                      <th width="80">份数</th>
                      <th width="100">必要性</th>
                      <th width="140">操作</th>
                    </tr>
                  </thead>
                  <tbody>
                    <tr v-for="(m, i) in config.materials" :key="m.id">
                      <td>{{ i + 1 }}</td>
                      <td>
                        <a
                          v-if="m.attachment"
                          href="javascript:;"
                          class="table-link"
                          @click="message.success('打开附件: ' + m.attachment)"
                        >
                          {{ m.name || '（未填写）' }}
                        </a>
                        <span v-else>{{ m.name || '（未填写）' }}</span>
                      </td>
                      <td>{{ m.type }}</td>
                      <td>{{ m.copies }}</td>
                      <td>
                        <span v-if="m.necessity === 'required'" class="tag-required">必需</span>
                        <span v-else-if="m.necessity === 'optional'" class="tag-optional">容缺</span>
                        <span v-else class="tag-condition">条件必交</span>
                      </td>
                      <td><a href="javascript:;" class="table-link">在线填写/模板下载</a></td>
                    </tr>
                    <tr v-if="config.materials.length === 0">
                      <td colspan="6" class="empty-row">暂无材料</td>
                    </tr>
                  </tbody>
                </table>
              </div>

              <!-- 办理办件（办理条件） -->
              <div v-show="isTabEnabled('basic') && config.conditionsEnabled" class="content-block">
                <h3 class="block-title">{{ config.conditionsTitle }}</h3>
                <ul class="condition-list">
                  <li v-for="c in config.conditions" :key="c.id">{{ c.text || '（未填写）' }}</li>
                </ul>
              </div>

              <!-- 收费标准（静态） -->
              <div v-show="isTabEnabled('fee')" class="content-block">
                <h3 class="block-title">{{ config.tabs.find(t => t.key === 'fee')?.blockTitle }}</h3>
                <p class="static-text">本事项不收取任何费用。</p>
              </div>

              <!-- 设定依据（静态） -->
              <div v-show="isTabEnabled('basis')" class="content-block">
                <h3 class="block-title">{{ config.tabs.find(t => t.key === 'basis')?.blockTitle }}</h3>
                <ul class="basis-list">
                  <li>《中华人民共和国社会保险法》（中华人民共和国主席令第三十五号）</li>
                  <li>《社会保险登记管理暂行办法》（劳动和社会保障部令第 1 号）</li>
                  <li>《关于印发&lt;社会保险登记管理暂行办法&gt;的通知》（劳社部发〔1999〕3 号）</li>
                </ul>
              </div>

              <!-- 办理地点（静态） -->
              <div v-show="isTabEnabled('location')" class="content-block">
                <h3 class="block-title">{{ config.tabs.find(t => t.key === 'location')?.blockTitle }}</h3>
                <div class="location-info">
                  <div>
                    <strong>办理地点：</strong>
                    政务服务中心 3 楼人力资源和社会保障窗口
                  </div>
                  <div>
                    <strong>工作时间：</strong>
                    工作日 09:00 – 17:00（中午 12:00 – 13:30 休息）
                  </div>
                  <div>
                    <strong>联系电话：</strong>
                    010-12345678
                  </div>
                  <div>
                    <strong>交通指引：</strong>
                    地铁 1 号线 XX 站 B 出口步行 300 米
                  </div>
                </div>
              </div>

              <!-- 常见问题（静态） -->
              <div v-show="isTabEnabled('faq')" class="content-block">
                <h3 class="block-title">{{ config.tabs.find(t => t.key === 'faq')?.blockTitle }}</h3>
                <div class="faq-list">
                  <div class="faq-item">
                    <div class="faq-q">Q：灵活就业人员如何缴纳基本养老保险？</div>
                    <div class="faq-a">A：可通过本大厅在线申请，也可携带身份证到社保经办机构办理。</div>
                  </div>
                  <div class="faq-item">
                    <div class="faq-q">Q：办理后多久可以在社保系统查询到缴费记录？</div>
                    <div class="faq-a">A：正常情况下 3 个工作日内可查询。银行代扣的建议 7 个工作日后查询。</div>
                  </div>
                  <div class="faq-item">
                    <div class="faq-q">Q：是否可以为他人代办？</div>
                    <div class="faq-a">A：可以。需提供双方身份证原件及授权委托书（扫描件）。</div>
                  </div>
                </div>
              </div>
            </div>

            <!-- 底部操作栏 -->
            <div class="detail-footer-bar">
              <div class="footer-bar-left">
                <button class="btn-icon" @click="toggleFav">
                  <WecomIcon name="star" :size="16" color="currentColor" />
                  {{ config.footerButtons.fav.label }}
                </button>
                <button class="btn-icon" @click="openShare">
                  <WecomIcon name="send" :size="16" color="currentColor" />
                  {{ config.footerButtons.share.label }}
                </button>
                <button class="btn-icon" @click="openConsult">
                  <WecomIcon name="message" :size="16" color="currentColor" />
                  {{ config.footerButtons.consult.label }}
                </button>
              </div>
              <div class="footer-bar-right">
                <button class="btn-outline-lg">
                  {{ config.footerButtons.viewGuide.label }}
                </button>
                <button class="btn-primary-lg" @click="applyNow">
                  {{ config.footerButtons.apply.label }}
                </button>
              </div>
            </div>
          </div>
        </div>
      </section>
    </div>

    <!-- ========== 弹窗：分享/咨询的人员选择器 ========== -->
    <UserSelectorModal v-model:visible="showShareSelector" v-model="shareUsers" :limit="20" @confirm="onShareConfirm" />
    <UserSelectorModal v-model:visible="showConsultSelector" v-model="consultUser" single @confirm="onConsultConfirm" />
  </div>
</template>

<!-- ============================ 样式 ============================ -->
<style scoped>
/* ========== 页面整体布局 ========== */
.hall-config-page {
  height: 100vh;
  display: flex;
  flex-direction: column;
  background: #f2f2f7;
}

.page-toolbar {
  flex: 0 0 auto;
  height: 56px;
  background: #fff;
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
}
.toolbar-right {
  display: flex;
  align-items: center;
  gap: 8px;
}

.back-btn {
  padding: 4px 12px;
  border: 1px solid #d1d1d6;
  background: #fff;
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
}
.page-sub {
  font-size: 12px;
  color: #86868b;
  font-family: monospace;
}

.page-body {
  flex: 1;
  min-height: 0;
  display: flex;
  overflow: hidden;
}

/* ========== 左栏配置面板 ========== */
.config-pane {
  flex: 0 0 420px;
  background: #fff;
  border-right: 1px solid #e5e5ea;
  overflow-y: auto;
  padding: 16px;
}

.config-section {
  margin-bottom: 20px;
  padding-bottom: 16px;
  border-bottom: 1px dashed #e5e5ea;
}
.config-section:last-child {
  border-bottom: none;
}

.section-title {
  font-size: 13px;
  font-weight: 600;
  color: #1f1f1f;
  margin: 0 0 12px 0;
  padding-right: 8px;
  display: flex;
  align-items: center;
  gap: 8px;
}

.form-row {
  margin-bottom: 10px;
}
.form-row.inline {
  display: flex;
  align-items: center;
  gap: 8px;
}
.form-row.inline .form-label {
  flex: 0 0 70px;
  margin-bottom: 0;
}
.form-label {
  display: block;
  font-size: 12px;
  color: #86868b;
  margin-bottom: 4px;
}
.hint {
  font-size: 11px;
  color: #86868b;
  margin-top: 2px;
}

/* meta 字段编辑器 */
.meta-editor {
  margin-bottom: 8px;
}
.meta-editor-row {
  display: flex;
  gap: 8px;
  align-items: flex-end;
  padding: 8px;
  background: #fafafa;
  border-radius: 6px;
}
.meta-col {
  flex: 1;
  min-width: 0;
}
.meta-col.color-col {
  flex: 0 0 auto;
}

/* Tab 开关 */
.tab-switch-row {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-bottom: 6px;
}
.tab-key {
  flex: 0 0 80px;
  font-size: 12px;
}
.tab-title-input {
  flex: 1;
}

/* 步骤编辑 */
.step-editor {
  display: flex;
  flex-direction: column;
  gap: 8px;
}
.loading-wrap {
  display: flex;
  justify-content: center;
  padding: 16px;
}

.step-card {
  border: 1px solid #e5e5ea;
  border-radius: 8px;
  overflow: hidden;
}
.step-card-head {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 6px 10px;
  background: #f2f2f7;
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
  padding: 8px 10px;
}

.mini-btn {
  padding: 2px 6px;
  border: 1px solid #d1d1d6;
  background: #fff;
  border-radius: 4px;
  font-size: 11px;
  cursor: pointer;
  color: #1f1f1f;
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
  padding: 6px;
  border: 1px dashed #d1d1d6;
  background: transparent;
  border-radius: 6px;
  font-size: 12px;
  cursor: pointer;
  color: #165dff;
  width: 100%;
}
.add-row-btn:hover {
  background: #eef4ff;
}

/* 材料编辑器 */
.materials-title-input {
  margin-bottom: 10px;
}
.materials-editor {
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.materials-header,
.materials-row {
  display: flex;
  gap: 4px;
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
}
.col-idx {
  width: 28px;
  color: #86868b;
}
.col-name {
  flex: 2;
  min-width: 0;
}
.col-type {
  flex: 1;
  min-width: 0;
}
.col-copies {
  flex: 0 0 60px;
}
.col-necessity {
  flex: 0 0 90px;
}
.col-attach {
  flex: 0 0 90px;
}
.col-ops {
  flex: 0 0 40px;
}

.attach-btn {
  padding: 2px 6px;
  border: 1px solid #d1d1d6;
  background: #fff;
  border-radius: 4px;
  font-size: 11px;
  cursor: pointer;
}
.attach-btn:hover {
  background: #eef4ff;
  border-color: #165dff;
}

/* 办理办件 */
.conditions-title-input {
  margin-bottom: 10px;
}
.condition-row {
  display: flex;
  gap: 6px;
  align-items: center;
  margin-bottom: 6px;
}
.condition-idx {
  flex: 0 0 20px;
  font-size: 12px;
  color: #86868b;
}

/* 底部按钮配置 */
.footer-btn-row {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-bottom: 6px;
}
.footer-btn-row .form-label {
  flex: 0 0 90px;
  margin-bottom: 0;
}

/* ========== 右栏预览 ========== */
.preview-pane {
  flex: 1;
  min-width: 0;
  overflow-y: auto;
  background: #f2f2f7;
}
.preview-header {
  position: sticky;
  top: 0;
  z-index: 10;
  background: #fff;
  border-bottom: 1px solid #e5e5ea;
  padding: 10px 20px;
  font-size: 13px;
  font-weight: 600;
  color: #86868b;
}
.preview-body {
  padding: 20px;
}

.preview-detail {
  max-width: 1100px;
  margin: 0 auto;
  background: #fff;
  border-radius: 12px;
  overflow: hidden;
  border: 1px solid #e5e5ea;
}

/* 详情头部 */
.detail-header {
  padding: 24px;
  display: flex;
  gap: 24px;
  background: linear-gradient(135deg, #fafbff 0%, #ffffff 100%);
}
.detail-header-main {
  flex: 1;
}

.detail-title {
  font-size: 22px;
  font-weight: 700;
  margin: 0 0 12px 0;
  color: #1f1f1f;
}

.detail-tags {
  display: flex;
  gap: 6px;
  flex-wrap: wrap;
  margin-bottom: 16px;
}

.detail-meta {
  display: grid;
  grid-template-columns: repeat(2, 1fr);
  gap: 10px 24px;
}
.meta-item {
  display: flex;
  gap: 8px;
  font-size: 13px;
}
.meta-label {
  color: #86868b;
  flex: 0 0 72px;
}
.meta-value {
  color: #1f1f1f;
}
.required-star {
  color: #f53f3f;
  margin-right: 2px;
}

.detail-header-side {
  flex: 0 0 auto;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 12px;
}

.score-box {
  width: 120px;
  text-align: center;
  padding: 16px;
  background: #fff;
  border-radius: 10px;
  border: 1px solid #e5e5ea;
}
.score-num {
  font-size: 28px;
  font-weight: 700;
  color: #fa8c16;
}
.score-star {
  font-size: 14px;
  margin: 4px 0;
}
.score-label {
  font-size: 12px;
  color: #86868b;
}

/* Tab 导航 */
.detail-tabs {
  display: flex;
  gap: 0;
  border-bottom: 1px solid #e5e5ea;
  padding: 0 24px;
  background: #fff;
  align-items: center;
}
.tab-item {
  padding: 14px 18px;
  font-size: 14px;
  color: #86868b;
  cursor: pointer;
  border-bottom: 2px solid transparent;
  transition: all 0.15s;
}
.tab-item.active {
  color: #165dff;
  border-bottom-color: #165dff;
  font-weight: 600;
}
.tabs-disabled-hint {
  font-size: 11px;
  color: #c7c7cc;
  margin-left: auto;
}

/* Tab 内容 */
.detail-content {
  padding: 24px;
}
.content-block {
  margin-bottom: 28px;
}
.content-block:last-child {
  margin-bottom: 0;
}

.block-title {
  font-size: 15px;
  font-weight: 600;
  color: #1f1f1f;
  margin: 0 0 16px 0;
  padding-bottom: 8px;
  border-bottom: 1px solid #f2f2f7;
}

/* 办理流程 */
.flow-steps {
  display: flex;
  flex-direction: column;
}
.step-item {
  display: flex;
  gap: 14px;
  position: relative;
  padding-bottom: 20px;
}
.step-item:last-child {
  padding-bottom: 0;
}

.step-num {
  flex: 0 0 36px;
  width: 36px;
  height: 36px;
  border-radius: 50%;
  background: #165dff;
  color: #fff;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 14px;
  font-weight: 600;
  position: relative;
  z-index: 1;
}
.step-content h4 {
  margin: 0 0 4px 0;
  font-size: 14px;
  font-weight: 600;
  color: #1f1f1f;
}
.step-content p {
  margin: 0;
  font-size: 13px;
  color: #6b7280;
  line-height: 1.6;
}
.step-line {
  position: absolute;
  left: 17px;
  top: 40px;
  bottom: -2px;
  width: 2px;
  background: #e5e5ea;
  z-index: 0;
}

/* 申请材料表 */
.material-table {
  width: 100%;
  border-collapse: collapse;
  font-size: 13px;
}
.material-table th {
  background: #f2f2f7;
  padding: 10px 12px;
  text-align: left;
  font-weight: 600;
  color: #1f1f1f;
  font-size: 12px;
  border-bottom: 1px solid #e5e5ea;
}
.material-table td {
  padding: 12px;
  border-bottom: 1px solid #f2f2f7;
  color: #4b5563;
}
.material-table tr:hover td {
  background: #fafafa;
}

.tag-required {
  display: inline-block;
  padding: 2px 8px;
  background: #fff1f0;
  color: #f53f3f;
  border-radius: 4px;
  font-size: 12px;
}
.tag-optional {
  display: inline-block;
  padding: 2px 8px;
  background: #e6f7ff;
  color: #165dff;
  border-radius: 4px;
  font-size: 12px;
}
.tag-condition {
  display: inline-block;
  padding: 2px 8px;
  background: #fffbe6;
  color: #d46b08;
  border-radius: 4px;
  font-size: 12px;
}

.table-link {
  color: #165dff;
  text-decoration: none;
}
.table-link:hover {
  text-decoration: underline;
}

.empty-row {
  text-align: center;
  color: #86868b;
  padding: 24px !important;
  font-size: 13px;
}

/* 办理办件 */
.condition-list {
  margin: 0;
  padding-left: 18px;
  line-height: 2;
  font-size: 13px;
  color: #4b5563;
}

/* 设定依据 */
.basis-list {
  margin: 0;
  padding-left: 18px;
  line-height: 2;
  font-size: 13px;
  color: #4b5563;
}

/* 办理地点 */
.location-info {
  font-size: 13px;
  color: #4b5563;
  line-height: 2;
}
.location-info strong {
  color: #1f1f1f;
}

/* 常见问题 */
.faq-list {
  display: flex;
  flex-direction: column;
  gap: 16px;
}
.faq-item {
  padding: 12px 14px;
  background: #fafafa;
  border-radius: 8px;
  border-left: 3px solid #165dff;
}
.faq-q {
  font-size: 13px;
  font-weight: 600;
  color: #1f1f1f;
  margin-bottom: 4px;
}
.faq-a {
  font-size: 13px;
  color: #4b5563;
  line-height: 1.6;
}

.static-text {
  font-size: 13px;
  color: #4b5563;
  line-height: 1.8;
  margin: 0;
}

/* 底部操作栏 */
.detail-footer-bar {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 16px 24px;
  background: #fafafa;
  border-top: 1px solid #e5e5ea;
  gap: 16px;
}
.footer-bar-left {
  display: flex;
  gap: 12px;
}
.footer-bar-right {
  display: flex;
  gap: 10px;
}

.btn-icon {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 8px 14px;
  border: 1px solid #e5e5ea;
  background: #fff;
  border-radius: 8px;
  cursor: pointer;
  font-size: 13px;
  color: #1f1f1f;
  transition: all 0.15s;
}
.btn-icon:hover {
  border-color: #165dff;
  color: #165dff;
  background: #eef4ff;
}

.btn-outline-lg {
  padding: 10px 20px;
  border: 1px solid #165dff;
  background: #fff;
  border-radius: 8px;
  cursor: pointer;
  font-size: 13px;
  color: #165dff;
}
.btn-outline-lg:hover {
  background: #eef4ff;
}

.btn-primary-lg {
  padding: 10px 24px;
  border: none;
  background: #165dff;
  color: #fff;
  border-radius: 8px;
  cursor: pointer;
  font-size: 13px;
  font-weight: 600;
  box-shadow: 0 2px 6px rgba(22, 93, 255, 0.2);
}
.btn-primary-lg:hover {
  background: #0e4ad9;
}
</style>
