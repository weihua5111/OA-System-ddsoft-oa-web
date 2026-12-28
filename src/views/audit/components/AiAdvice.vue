<script setup lang="ts">
// 20261225-chenweihua：AI 解读/建议统一面板（建议态，只读）。
// 约束（§4 AI 原生）：模型只负责理解与解释，规则/公式负责事实与判定；本面板永不修改业务字段，
// 采纳仅在本浏览器 localStorage 写入采纳留痕（并向后兼容抛出 accept 事件），不触发任何业务状态流转；
// 关闭 AI 开关后隐藏模型摘要，仅保留规则口径依据。
// 20261226-chenweihua：演示态（demoMode=true）沿用页面传入的演示/规则建议；后台数据态（demoMode=false）
// 不再直接展示演示预设，而是携带当前页面实际接口响应快照调用模型生成解读，未配置模型/无数据时展示引导与重试。
import { computed, onMounted, ref, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { NButton, NEmpty } from 'naive-ui';
import { toastError, toastOk } from '../feedback';
import { demoMode } from '../demo/mode';
import { auditDataVersion, getAuditPageSnapshots, waitForAuditPageData } from '../ai/page-data';
import { type PageAdviceError, generateModelPageAdvice } from '../ai/page-advice-ai';
import { getAuditNavMeta } from '../demo/ext/ai-advisor-rules';
import { buildProductivityAdvice } from '../ai/productivity/engine';
import type { ProductivityResult } from '../ai/productivity/types';
import type { AiAdviceData } from '../types-grc';
import AiProductivityPanel from './AiProductivityPanel.vue';

const props = defineProps<{
  advice?: AiAdviceData | null;
  compact?: boolean;
  /** nav.ts 中不带 /audit/ 前缀的页面标识，后台态用于上下文与日志定位 */
  pageKey?: string;
  /** 可选的显式实际业务摘要（后台态一并传给模型） */
  context?: Record<string, unknown>;
}>();

const emit = defineEmits<{
  /** 采纳建议时抛出（向后兼容的新增事件，父页面可选择接入业务备注） */
  (e: 'accept', advice: AiAdviceData): void;
}>();

const route = useRoute();
const router = useRouter();

/**
 * 20261227-chenweihua：AI 解读默认折叠为一行工具栏，点击展开完整卡片（含生产力面板）。
 * 仅控制展示显隐（v-show），不销毁内部状态，收起后重新展开仍保留已生成的解读与选中页签。
 */
const open = ref(false);

/** 采纳留痕仅保存在本浏览器，不回写业务事实字段 */
const ACCEPT_STORAGE_KEY = 'audit:ai-advice-accepts:v1';

interface AdviceAcceptRecord {
  key: string;
  route: string;
  pageKey?: string;
  title: string;
  text: string;
  at: string;
}

function readAccepts(): AdviceAcceptRecord[] {
  try {
    const raw = window.localStorage.getItem(ACCEPT_STORAGE_KEY);
    const parsed: unknown = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? (parsed as AdviceAcceptRecord[]) : [];
  } catch {
    return [];
  }
}

const acceptTick = ref(0);
const modelAdvice = ref<AiAdviceData | null>(null);
const loading = ref(false);
const errorText = ref('');
const errorCode = ref('');
const modelUnconfigured = ref(false);

let reqSeq = 0;
let scheduleTimer: ReturnType<typeof setTimeout> | null = null;
let lastFingerprint = '';

/** 后台数据模式：演示态维持原样，不发起任何模型请求 */
const backendMode = computed(() => !demoMode.value);

const advice = computed<AiAdviceData | null>(() => {
  if (backendMode.value) return modelAdvice.value;
  return props.advice ?? null;
});

const adviceFingerprint = computed(() => `${route.path}::${advice.value?.title ?? ''}::${advice.value?.text ?? ''}`);
const accepted = computed(() => {
  // acceptTick 变化后重新读取 localStorage，驱动按钮态刷新
  return acceptTick.value >= 0 && readAccepts().some(r => r.key === adviceFingerprint.value);
});

// 20261227：统一置信度口径——演示预设（PAGE_ADVICE / depth-advice-*）按 0–100 记，模型返回按 0–1 记，
// 这里归一为 0–100 百分比后展示，避免出现“置信度 8400%”这类越界显示。
const confidencePct = computed(() => {
  const raw = advice.value?.confidence ?? 0.8;
  const pct = raw > 1 ? raw : raw * 100;
  return Math.min(100, Math.max(0, Math.round(pct)));
});
const confTone = computed(() => {
  if (confidencePct.value >= 85) return 'high';
  if (confidencePct.value >= 70) return 'mid';
  return 'low';
});
const displayMode = computed(() => {
  if (loading.value) return '读取实际数据 · 模型生成中…';
  if (errorText.value) return '模型解读 · 后台实时数据';
  return advice.value?.mode || (backendMode.value ? '模型解读 · 后台实时数据' : '');
});

function accept(): void {
  if (accepted.value || !advice.value) return;
  const record: AdviceAcceptRecord = {
    key: adviceFingerprint.value,
    route: route.path,
    pageKey: props.pageKey,
    title: advice.value.title || pageTitle(),
    text: advice.value.text,
    at: new Date().toISOString()
  };
  const list = readAccepts();
  list.unshift(record);
  try {
    window.localStorage.setItem(ACCEPT_STORAGE_KEY, JSON.stringify(list.slice(0, 200)));
  } catch (e) {
    toastError(e);
    return;
  }
  acceptTick.value += 1;
  emit('accept', advice.value);
  toastOk('已采纳并写入本浏览器采纳留痕（不改变业务事实字段）');
}

function computeFingerprint(): string {
  return getAuditPageSnapshots(route.path)
    .map(s => `${s.resource}:${JSON.stringify(s.summary)}`)
    .join('|');
}

function pageTitle(): string {
  if (props.advice?.title) return props.advice.title;
  const metaTitle = (route.meta as Record<string, unknown>)?.title;
  return typeof metaTitle === 'string' && metaTitle ? metaTitle : props.pageKey || route.path;
}

// 20261227-chenweihua：L3 确定性生产力引擎（仅演示态挂载，后台态仍走模型逻辑，互不影响）。
// 引擎只读演示内存库与页面快照，输出 5 个生产力区块；任何异常都在引擎内部降级，不影响本面板既有建议态。
const productivity = ref<ProductivityResult | null>(null);

function refreshProductivity(): void {
  if (backendMode.value) {
    productivity.value = null;
    return;
  }
  const key = props.pageKey || route.path.replace(/^\/audit\//, '');
  const navMeta = getAuditNavMeta(key);
  productivity.value = buildProductivityAdvice({
    pageKey: key,
    title: pageTitle() || navMeta?.title || '',
    group: navMeta?.group || '',
    routePath: route.path,
    snapshots: getAuditPageSnapshots(route.path)
  });
}

function markError(e: unknown): void {
  const err = e as PageAdviceError;
  errorCode.value = err?.code || '';
  const rawMessage = String(err?.message || '');
  modelUnconfigured.value = Boolean(err?.modelUnconfigured || /未配置|未接入|provider|MODEL/i.test(rawMessage));
  errorText.value = rawMessage || '模型解读生成失败，请稍后重试。';
  modelAdvice.value = null;
}

async function generate(force = false): Promise<void> {
  if (!backendMode.value) return;
  const before = computeFingerprint();
  if (!force && before && before === lastFingerprint && modelAdvice.value) return;

  reqSeq += 1;
  const seq = reqSeq;
  loading.value = true;
  errorText.value = '';
  errorCode.value = '';
  modelUnconfigured.value = false;
  try {
    // 等待本页接口把实际数据登记进快照，避免模型在数据尚未返回时生成空解读
    await waitForAuditPageData(route.path, 1500);
    if (seq !== reqSeq || !backendMode.value) return;
    const next = await generateModelPageAdvice({
      routePath: route.path,
      pageKey: props.pageKey || route.path.replace(/^\/audit\//, ''),
      title: pageTitle(),
      fallbackBasis: props.advice?.basis,
      extraContext: props.context
    });
    if (seq !== reqSeq || !backendMode.value) return;
    modelAdvice.value = next;
    lastFingerprint = computeFingerprint();
  } catch (e) {
    if (seq === reqSeq && backendMode.value) markError(e);
  } finally {
    if (seq === reqSeq) loading.value = false;
  }
}

function scheduleGenerate(): void {
  if (scheduleTimer) clearTimeout(scheduleTimer);
  scheduleTimer = setTimeout(() => {
    scheduleTimer = null;
    generate();
  }, 450);
}

function goModelConfig(): void {
  router.push('/ai/model-config');
}

onMounted(() => {
  refreshProductivity();
  if (backendMode.value) scheduleGenerate();
});

watch(backendMode, isBackend => {
  reqSeq += 1;
  if (scheduleTimer) {
    clearTimeout(scheduleTimer);
    scheduleTimer = null;
  }
  loading.value = false;
  errorText.value = '';
  errorCode.value = '';
  modelAdvice.value = null;
  lastFingerprint = '';
  if (isBackend) scheduleGenerate();
});

watch(
  () => auditDataVersion.value,
  () => {
    if (backendMode.value) scheduleGenerate();
  }
);

watch(
  () => [props.pageKey, props.context, route.path],
  () => {
    lastFingerprint = '';
    if (backendMode.value) scheduleGenerate();
    refreshProductivity();
  }
);

// 演示态切换 / 后台数据版本变化时重算引擎（后台态引擎不展示，仅在切回演示态时重新取数）
watch(
  () => [demoMode.value, auditDataVersion.value],
  () => refreshProductivity()
);
</script>

<template>
  <!-- 20261227-chenweihua：收起态整块区域可点击展开；展开态仅右侧按钮可收起，避免误触内容区 -->
  <section class="aa" :class="{ compact, 'is-open': open }" @click="!open && (open = true)">
    <header class="aa-head">
      <span class="aa-title">AI 解读</span>
      <span class="aa-badge">建议态 · 不作为业务事实</span>
      <span v-if="!open && advice" class="aa-conf aa-conf-inline">置信度 {{ confidencePct }}%</span>
      <span class="aa-mode">{{ displayMode }}</span>
      <!-- 20261227-chenweihua：折叠开关，默认收起节省页面纵向空间 -->
      <button
        type="button"
        class="aa-toggle"
        :class="{ 'is-open': open }"
        :aria-expanded="open"
        :aria-label="open ? '收起 AI 解读' : '展开 AI 解读'"
        :title="open ? '收起 AI 解读' : '展开 AI 解读'"
        @click.stop="open = !open"
      >
        <span>{{ open ? '收起' : '展开' }}</span>
        <svg class="aa-arrow" viewBox="0 0 16 16" width="14" height="14" fill="none" aria-hidden="true">
          <path d="M3.5 6l4.5 4.5L12.5 6" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" />
        </svg>
      </button>
    </header>

    <!-- 折叠区：默认不占空间，展开后显示完整解读与生产力面板 -->
    <div v-show="open" class="aa-body">
    <!-- 后台数据模式：模型生成中 -->
    <template v-if="loading">
      <p class="aa-text aa-loading">正在读取当前页面实际后台数据，并由模型生成解读…</p>
      <div class="aa-meta">
        <span class="aa-conf">模型调用中</span>
        <span class="aa-conf-track">
          <i class="aa-conf-fill cf-mid aa-shimmer aa-conf-fill-full" />
        </span>
      </div>
    </template>

    <!-- 后台数据模式：模型未配置/后台数据未就绪/调用失败 -->
    <template v-else-if="errorText">
      <p class="aa-text aa-error">{{ errorText }}</p>
      <div class="aa-meta">
        <span class="aa-conf">{{ errorCode ? `错误码 ${errorCode}` : '模型解读暂不可用' }}</span>
      </div>
      <footer class="aa-foot">
        <span class="aa-note">后台数据模式不使用演示预设替代；数据就绪或模型恢复后可重新生成。</span>
        <div class="aa-actions">
          <NButton v-if="modelUnconfigured" size="tiny" type="primary" secondary @click="goModelConfig">
            去配置大模型
          </NButton>
          <NButton size="tiny" secondary :loading="loading" @click="generate(true)">重新生成</NButton>
        </div>
      </footer>
    </template>

    <!-- 演示态预设 / 后台态模型结果 -->
    <template v-else-if="advice">
      <p class="aa-text">{{ advice.text }}</p>

      <div class="aa-meta">
        <span class="aa-conf">置信度 {{ confidencePct }}%</span>
        <span class="aa-conf-track">
          <i class="aa-conf-fill" :class="`cf-${confTone}`" :style="{ width: `${confidencePct}%` }" />
        </span>
      </div>

      <ul v-if="advice.basis.length" class="aa-basis">
        <li v-for="b in advice.basis" :key="b">{{ b }}</li>
      </ul>
      <NEmpty v-else description="暂无规则口径依据" size="small" />

      <footer class="aa-foot">
        <span class="aa-note">依据取自上方规则/数据口径；确认与执行由人工完成，关闭 AI 后本页业务功能不受影响。</span>
        <div class="aa-actions">
          <NButton size="tiny" secondary :disabled="accepted" @click="accept">
            {{ accepted ? '已采纳为备注' : advice.actionLabel || '采纳为备注' }}
          </NButton>
        </div>
      </footer>
    </template>

    <!-- 后台态尚无任何结果（例如页面未接入后台接口）：明确说明而不展示演示预设 -->
    <template v-else-if="backendMode">
      <p class="aa-text aa-loading">当前页面暂无后台实际数据，模型解读将在数据接入后生成。</p>
    </template>

    <!-- 演示态且无静态预设：引擎面板会在下方渲染确定性画像，这里仅保留短暂加载提示 -->
    <template v-else>
      <p class="aa-text aa-loading">本地规则引擎正在生成页面建议…</p>
    </template>

    <!-- L3 生产力区块：动态解读 / 风险 / 证据清单 / 草稿提纲 / 整改建议（仅演示态，本地计算） -->
    <AiProductivityPanel v-if="productivity && !backendMode" :result="productivity" @retry="refreshProductivity" />
    </div>
  </section>
</template>

<style scoped>
.aa {
  display: flex;
  flex-direction: column;
  gap: 8px;
  padding: 10px 16px;
  border: 1px solid var(--pv-border-soft);
  border-radius: var(--pv-radius);
  background: var(--pv-surface);
}
/* 展开后恢复原卡片内边距 */
.aa.is-open {
  padding: 16px 20px;
}
/* 收起态整块区域可点击展开 */
.aa:not(.is-open) {
  cursor: pointer;
}
.aa-head {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 8px;
  min-height: 24px;
}
.aa-body {
  display: flex;
  flex-direction: column;
  gap: 8px;
}
.aa-conf-inline {
  padding: 2px 8px;
  border-radius: var(--pv-radius-sm);
  background: rgb(var(--base-text-color) / 0.06);
  color: var(--pv-text-2);
  font-size: 12px;
  line-height: 18px;
}
/* 20261227-chenweihua：展开/收起按钮，风格与筛选条展开按钮一致（hover 仅变色不变背景） */
.aa-toggle {
  flex: 0 0 auto;
  display: inline-flex;
  align-items: center;
  gap: 2px;
  height: 26px;
  padding: 0 8px;
  border: 1px solid var(--pv-primary);
  border-radius: 6px;
  /* 20261227-chenweihua：按用户要求使用主题色蓝底白字 */
  background: var(--pv-primary);
  color: #fff;
  font-size: 12px;
  line-height: 1;
  cursor: pointer;
  box-sizing: border-box;
  transition: background-color 0.15s, border-color 0.15s, opacity 0.15s;
}
.aa-toggle:hover {
  color: #fff;
  border-color: var(--pv-primary);
  opacity: 0.88;
}
.aa-toggle:focus-visible {
  outline: 1px solid var(--pv-primary);
  outline-offset: 2px;
}
.aa-toggle.is-open {
  background: var(--pv-primary);
  border-color: var(--pv-primary);
  color: #fff;
}
.aa-arrow {
  transition: transform 0.15s;
}
.aa-toggle.is-open .aa-arrow {
  transform: rotate(180deg);
}
.aa-title {
  font-size: 13px;
  font-weight: 600;
  color: var(--pv-text);
}
.aa-badge {
  padding: 2px 8px;
  border-radius: var(--pv-radius-sm);
  border: 1px solid rgb(var(--info-color) / 0.18);
  background: rgb(var(--info-color) / 0.12);
  color: rgb(var(--info-color));
  font-size: 12px;
  font-weight: 500;
  line-height: 18px;
}
.aa-mode {
  margin-left: auto;
  font-size: 12px;
  color: var(--pv-muted);
}
.aa-text {
  margin: 0;
  font-size: 13px;
  line-height: 1.7;
  color: var(--pv-text-2);
}
.aa-loading {
  color: var(--pv-muted);
}
.aa-error {
  color: rgb(var(--error-color));
}
.aa-meta {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 12px;
  color: var(--pv-muted);
}
.aa-conf {
  flex: 0 0 auto;
  font-variant-numeric: tabular-nums;
}
.aa-conf-track {
  flex: 0 0 140px;
  height: 4px;
  border-radius: 2px;
  background: rgb(var(--base-text-color) / 0.1);
  overflow: hidden;
}
.aa-conf-fill {
  display: block;
  height: 100%;
  border-radius: 2px;
}
.cf-high {
  background: rgb(var(--success-color));
}
.cf-mid {
  background: rgb(var(--warning-color));
}
.cf-low {
  background: rgb(var(--error-color));
}
.aa-shimmer {
  opacity: 0.35;
  animation: aa-pulse 1.2s ease-in-out infinite;
}
.aa-conf-fill-full {
  width: 100%;
}
@keyframes aa-pulse {
  0%,
  100% {
    opacity: 0.35;
  }
  50% {
    opacity: 0.8;
  }
}
.aa-basis {
  margin: 0;
  padding-left: 16px;
  font-size: 12px;
  line-height: 1.7;
  color: var(--pv-muted);
}
.aa-foot {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
}
.aa-note {
  min-width: 0;
  font-size: 12px;
  line-height: 1.5;
  color: var(--pv-muted);
}
.aa-actions {
  flex: 0 0 auto;
  display: inline-flex;
  align-items: center;
  gap: 8px;
}
.aa.compact .aa-text {
  font-size: 12px;
}
</style>
