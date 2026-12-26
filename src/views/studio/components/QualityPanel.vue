<script setup lang="ts">
/**
 * 质量检查面板：批量扫描 + 问题列表 + 色盲模拟（P2-T37-01）。
 *
 * 20260923-chenweihua
 * 依赖：core/quality/*、stores、structureNavIntent
 * 被依赖：editor/index.vue
 */

import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue';
import {
  COLOR_BLIND_OPTIONS,
  COLOR_BLIND_SVG_DEFS,
  type ColorBlindMode,
  QUALITY_RULE_LABEL,
  type QualityIssue,
  type QualityRuleId,
  colorBlindCssFilter,
  countByRule,
  filterQualityIssues,
  scanQuality,
  scoreQuality
} from '../core/quality/scan';
import { requestStructureSubTab } from '../core/structureNavIntent';
import { useDocumentStore, usePrefsStore, useSelectionStore, useUiStore, useViewportStore } from '../stores';

const emit = defineEmits<{
  (e: 'close'): void;
}>();

defineOptions({ name: 'StudioQualityPanel' });

const document = useDocumentStore();
const selection = useSelectionStore();
const viewport = useViewportStore();
const ui = useUiStore();
/** 质量规则偏好（qualityRules）与 updatePrefs 归 studio-prefs store，不在 studio-ui store 上 */
const prefsStore = usePrefsStore();

const ruleFilter = ref<QualityRuleId | 'all'>('all');
const colorBlind = ref<ColorBlindMode>('off');
const settingsOpen = ref(false);

const score = computed(() => scoreQuality(issues.value, prefsStore.prefs.qualityRules));
const scanSettings = computed(() =>
  Object.fromEntries(
    (Object.keys(QUALITY_RULE_LABEL) as QualityRuleId[]).map(rule => [
      rule,
      { enabled: prefsStore.prefs.qualityRules[rule].enabled }
    ])
  )
);

function updateRule(rule: QualityRuleId, patch: { enabled?: boolean; weight?: number }) {
  const current = prefsStore.prefs.qualityRules[rule];
  const weight = patch.weight;
  prefsStore.updatePrefs({
    qualityRules: {
      ...prefsStore.prefs.qualityRules,
      [rule]: {
        ...current,
        ...patch,
        ...(weight === undefined
          ? {}
          : {
              weight: Number.isFinite(weight) ? Math.min(10, Math.max(0, weight)) : current.weight
            })
      }
    }
  });
}

const RULE_FILTERS: { value: QualityRuleId | 'all'; label: string }[] = [
  { value: 'all', label: '全部' },
  ...(Object.keys(QUALITY_RULE_LABEL) as QualityRuleId[]).map(id => ({
    value: id,
    label: QUALITY_RULE_LABEL[id]
  }))
];

const pages = computed(() => {
  const doc = document.doc;
  if (!doc) return [];
  return doc.pages.map(page => ({
    id: page.id,
    name: page.name,
    background: page.background ?? doc.background ?? null,
    components: page.components.map(c => ({
      id: c.id,
      type: c.type,
      name: c.name,
      left: c.left,
      top: c.top,
      width: c.width,
      height: c.height,
      parentId: c.parentId,
      hidden: c.hidden,
      sizeH: c.sizeH,
      sizeV: c.sizeV,
      style: c.style,
      props: c.props
    }))
  }));
});

const issues = computed(() => {
  void document.version;
  return scanQuality(pages.value, scanSettings.value);
});

const counts = computed(() => countByRule(issues.value));

const visible = computed(() => filterQualityIssues(issues.value, ruleFilter.value));

function displayName(issue: QualityIssue): string {
  return issue.name || issue.type;
}

function locate(issue: QualityIssue) {
  const doc = document.doc;
  if (!doc) return;
  if (doc.currentPageId !== issue.pageId) document.setCurrentPage(issue.pageId);
  ui.setLeftTab('structure');
  if (ui.leftCollapsed) ui.toggleLeftCollapse();
  requestStructureSubTab('layers');
  selection.set([issue.nodeId]);
  viewport.fitToRect({
    left: issue.left,
    top: issue.top,
    width: Math.max(1, issue.width),
    height: Math.max(1, issue.height)
  });
  nextTick(() => {
    globalThis.document.getElementById(`studio-layer-${issue.nodeId}`)?.scrollIntoView({
      block: 'nearest'
    });
  }).catch(() => undefined);
}

/** 色盲滤镜挂在画布世界层，关闭面板时清掉 */
function applyColorBlind(mode: ColorBlindMode) {
  const host = globalThis.document.querySelector('.studio-canvas .studio-world') as HTMLElement | null;
  const fallback = globalThis.document.querySelector('.studio-canvas') as HTMLElement | null;
  const el = host ?? fallback;
  if (!el) return;
  const filter = colorBlindCssFilter(mode);
  if (filter) el.style.filter = filter;
  else el.style.removeProperty('filter');
}

watch(colorBlind, mode => applyColorBlind(mode), { flush: 'post' });

let defsHost: HTMLElement | null = null;

onMounted(() => {
  defsHost = globalThis.document.createElement('div');
  defsHost.setAttribute('data-studio-cb-defs', '');
  defsHost.innerHTML = COLOR_BLIND_SVG_DEFS;
  globalThis.document.body.appendChild(defsHost);
  applyColorBlind(colorBlind.value);
});

onBeforeUnmount(() => {
  applyColorBlind('off');
  defsHost?.remove();
  defsHost = null;
});
</script>

<template>
  <aside class="studio-quality" role="dialog" aria-label="质量检查">
    <header class="studio-quality__head">
      <span class="studio-quality__icon i-lucide-shield-check" aria-hidden="true" />
      <span class="studio-quality__title">质量检查</span>
      <span class="studio-quality__score" :class="score < 60 ? 'is-low' : score < 85 ? 'is-mid' : 'is-high'">
        {{ score }} 分
      </span>
      <span class="studio-quality__count">{{ counts.all }}</span>
      <button type="button" class="studio-quality__close" title="关闭" @click="emit('close')">
        <span class="i-lucide-x" />
      </button>
    </header>

    <section class="studio-quality__settings" aria-label="规则配置">
      <button
        type="button"
        class="studio-quality__settings-toggle"
        :aria-expanded="settingsOpen"
        @click="settingsOpen = !settingsOpen"
      >
        规则与权重
        <span class="i-lucide-chevron-down" :class="{ 'is-open': settingsOpen }" aria-hidden="true" />
      </button>
      <div v-if="settingsOpen" class="studio-quality__settings-list">
        <div v-for="(label, rule) in QUALITY_RULE_LABEL" :key="rule" class="studio-quality__setting">
          <input
            :id="`quality-rule-${rule}`"
            type="checkbox"
            :checked="prefsStore.prefs.qualityRules[rule].enabled"
            :aria-label="`启用${label}规则`"
            @change="updateRule(rule, { enabled: ($event.target as HTMLInputElement).checked })"
          />
          <label class="studio-quality__setting-name" :for="`quality-rule-${rule}`">{{ label }}</label>
          <span class="studio-quality__setting-weight">权重</span>
          <input
            class="studio-quality__weight-input"
            type="number"
            min="0"
            max="10"
            step="1"
            :aria-label="`${label}权重`"
            :value="prefsStore.prefs.qualityRules[rule].weight"
            @change="updateRule(rule, { weight: Number(($event.target as HTMLInputElement).value) })"
          />
        </div>
      </div>
    </section>

    <section class="studio-quality__blind" aria-label="色盲模拟">
      <span class="studio-quality__blind-label">色盲模拟</span>
      <div class="studio-quality__blind-opts">
        <button
          v-for="opt in COLOR_BLIND_OPTIONS"
          :key="opt.value"
          type="button"
          class="studio-quality__chip"
          :class="{ 'is-on': colorBlind === opt.value }"
          @click="colorBlind = opt.value"
        >
          {{ opt.label }}
        </button>
      </div>
    </section>

    <section class="studio-quality__filters" aria-label="规则筛选">
      <button
        v-for="opt in RULE_FILTERS"
        :key="opt.value"
        type="button"
        class="studio-quality__chip"
        :class="{ 'is-on': ruleFilter === opt.value }"
        @click="ruleFilter = opt.value"
      >
        {{ opt.label }}
        <span v-if="opt.value === 'all' ? counts.all : counts[opt.value]" class="studio-quality__chip-n">
          {{ opt.value === 'all' ? counts.all : counts[opt.value] }}
        </span>
      </button>
    </section>

    <p v-if="visible.length === 0" class="studio-quality__ok">当前筛选下无问题</p>
    <ul v-else class="studio-quality__list">
      <li v-for="issue in visible" :key="issue.key">
        <button type="button" class="studio-quality__item" @click="locate(issue)">
          <span
            class="studio-quality__sev"
            :class="issue.severity === 'error' ? 'is-error' : 'is-warn'"
            :title="issue.severity === 'error' ? '错误' : '警告'"
          />
          <span class="studio-quality__name">{{ displayName(issue) }}</span>
          <span class="studio-quality__meta">
            {{ QUALITY_RULE_LABEL[issue.rule] }} · {{ issue.message }} · {{ issue.pageName }}
          </span>
        </button>
      </li>
    </ul>
  </aside>
</template>
