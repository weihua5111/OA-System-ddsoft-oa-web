/**
 * 数据面板：静态数据源 + 内容绑定 + 条件渲染 + 表单校验（P2-T33-01 / 文档 10 §8）。
 * 仅低代码开启且选中可绑对象时由注册表显示。编辑态不发 HTTP。
 * 20260923-chenweihua
 */

<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import { nextId } from '../../core/id';
import { buildDataRoots } from '../../core/data/buildContext';
import { evalDataBool, evalDataExpression, toDisplayScalar } from '../../core/data/expression';
import { readFieldValidation } from '../../core/data/validateField';
import { useDocumentStore, useSelectionStore, useUiStore } from '../../stores';
import type { DataBinding, DataSource, FieldValidation, RenderCondition, RepeatConfig } from '../../types/datasource';
import type { ComponentType } from '../../types/schema';
import { clampRepeatLimit } from '../../types/datasource';

defineOptions({ name: 'StudioDataPanel' });

const FORM_TYPES = new Set<ComponentType>([
  'input',
  'textarea',
  'select',
  'checkbox',
  'radio',
  'switch',
  'slider',
  'rate',
  'date',
  'upload',
  'cascader',
  'treeSelect',
  'transfer'
]);

const document = useDocumentStore();
const selection = useSelectionStore();
const ui = useUiStore();

const selectedNodes = computed(() => document.getComponentsByIds(selection.selectedIds));
const single = computed(() => (selectedNodes.value.length === 1 ? selectedNodes.value[0] : null));

const sources = computed(() => document.doc?.dataSources ?? []);

const editorRoots = computed(() =>
  buildDataRoots({
    dataSources: sources.value,
    variables: [...(document.doc?.variables ?? []), ...(document.currentPage?.variables ?? [])],
    editor: true
  })
);

/** —— 数据源草稿 —— */
const dsName = ref('');
const dsJson = ref('{\n  "title": "示例"\n}');
const dsError = ref('');

function addStaticSource() {
  dsError.value = '';
  let data: unknown;
  try {
    data = JSON.parse(dsJson.value);
  } catch {
    dsError.value = 'JSON 无效';
    return;
  }
  const name = dsName.value.trim() || `数据源 ${sources.value.length + 1}`;
  const next: DataSource = {
    id: nextId('ds'),
    name,
    type: 'static',
    staticData: data,
    mock: data
  };
  document.setDocumentDataSources([...sources.value, next]);
  dsName.value = '';
}

function removeSource(id: string) {
  document.setDocumentDataSources(sources.value.filter(s => s.id !== id));
}

/** —— 绑定 —— */
const bindExpr = ref('{{ demo.title }}');
const bindPreview = computed(() => {
  const r = evalDataExpression(bindExpr.value, editorRoots.value);
  return r.ok ? toDisplayScalar(r.value) : `错误：${r.reason}`;
});

watch(
  single,
  node => {
    const first = node?.bindings?.[0];
    if (first) bindExpr.value = first.expression;
  },
  { immediate: true }
);

function applyContentBinding() {
  const node = single.value;
  if (!node) return;
  const expression = bindExpr.value.trim();
  if (!expression) {
    document.setNodeBinding([node.id], { bindings: null });
    return;
  }
  const binding: DataBinding = { target: 'content', key: 'text', expression };
  document.setNodeBinding([node.id], { bindings: [binding] });
}

function clearBinding() {
  const node = single.value;
  if (!node) return;
  document.setNodeBinding([node.id], { bindings: null });
}

/** —— 条件 —— */
const condExpr = ref('');
const condFallback = ref<RenderCondition['fallback']>('hide');
const condMet = computed(() => {
  if (!condExpr.value.trim()) return null;
  return evalDataBool(condExpr.value, editorRoots.value);
});

watch(
  single,
  node => {
    condExpr.value = node?.condition?.expression ?? '';
    condFallback.value = node?.condition?.fallback ?? 'hide';
  },
  { immediate: true }
);

function applyCondition() {
  const node = single.value;
  if (!node) return;
  const expression = condExpr.value.trim();
  if (!expression) {
    document.setNodeBinding([node.id], { condition: null });
    return;
  }
  document.setNodeBinding([node.id], {
    condition: { expression, fallback: condFallback.value }
  });
}

function clearCondition() {
  const node = single.value;
  if (!node) return;
  document.setNodeBinding([node.id], { condition: null });
}

/** —— 循环（编辑器不展开，只存配置 + mock 条数徽标）—— */
const repeatSource = ref('');
const repeatItem = ref('item');
const repeatIndex = ref('index');
const repeatLimit = ref(100);
const repeatCountHint = computed(() => {
  if (!repeatSource.value.trim()) return null;
  const r = evalDataExpression(repeatSource.value, editorRoots.value);
  if (!r.ok) return `错误：${r.reason}`;
  if (!Array.isArray(r.value)) return '源不是数组';
  const lim = clampRepeatLimit(repeatLimit.value);
  return `循环 ×${Math.min(r.value.length, lim)}（编辑器不展开）`;
});

watch(
  single,
  node => {
    repeatSource.value = node?.repeat?.source ?? '';
    repeatItem.value = node?.repeat?.itemName ?? 'item';
    repeatIndex.value = node?.repeat?.indexName ?? 'index';
    repeatLimit.value = node?.repeat?.limit ?? 100;
  },
  { immediate: true }
);

function applyRepeat() {
  const node = single.value;
  if (!node) return;
  const source = repeatSource.value.trim();
  if (!source) {
    document.setNodeBinding([node.id], { repeat: null });
    return;
  }
  const repeat: RepeatConfig = {
    source,
    itemName: repeatItem.value.trim() || 'item',
    indexName: repeatIndex.value.trim() || 'index',
    limit: clampRepeatLimit(repeatLimit.value)
  };
  document.setNodeBinding([node.id], { repeat });
}

function clearRepeat() {
  const node = single.value;
  if (!node) return;
  document.setNodeBinding([node.id], { repeat: null });
}

/** —— 校验（写入 props.validation；运行时生效）—— */
const showValidation = computed(() => single.value && FORM_TYPES.has(single.value.type));
const valRequired = ref(false);
const valRules = ref<FieldValidation['rules']>([]);
const valMessage = ref('');

watch(
  single,
  node => {
    const v = readFieldValidation(node?.props);
    valRequired.value = v?.required ?? false;
    valRules.value = v?.rules ? [...v.rules] : [];
    valMessage.value = v?.message ?? '';
  },
  { immediate: true }
);

function applyValidation() {
  const node = single.value;
  if (!node || !showValidation.value) return;
  if (!valRequired.value && valRules.value.length === 0 && !valMessage.value.trim()) {
    document.setNodeProps([node.id], { validation: null });
    return;
  }
  const validation: FieldValidation = {
    required: valRequired.value,
    rules: [...valRules.value],
    ...(valMessage.value.trim() ? { message: valMessage.value.trim() } : {})
  };
  document.setNodeProps([node.id], { validation });
}

function toggleRule(rule: FieldValidation['rules'][number]) {
  const set = new Set(valRules.value);
  if (set.has(rule)) set.delete(rule);
  else set.add(rule);
  valRules.value = [...set];
}

const lowcodeOff = computed(() => !ui.lowcodeEnabled);
</script>

<template>
  <section class="studio-group">
    <h4 class="studio-group__title">数据</h4>
    <p v-if="lowcodeOff" class="studio-panel__hint">请先开启低代码能力（事件面板开关）。</p>
    <template v-else>
      <h5 class="studio-group__subtitle">数据源（静态）</h5>
      <ul v-if="sources.length" class="studio-data__list">
        <li v-for="ds in sources" :key="ds.id" class="studio-data__row">
          <span class="studio-data__name" :title="ds.id">{{ ds.name }}</span>
          <button type="button" class="studio-chip" title="删除数据源" @click="removeSource(ds.id)">删</button>
        </li>
      </ul>
      <p v-else class="studio-panel__hint">尚无数据源。编辑态只用 static/mock，不发 HTTP。</p>
      <div class="studio-prop">
        <span class="studio-prop__label">名称</span>
        <div class="studio-prop__body">
          <input v-model="dsName" class="studio-input" type="text" placeholder="如 demo" />
        </div>
      </div>
      <div class="studio-prop studio-prop--block">
        <span class="studio-prop__label">JSON</span>
        <textarea v-model="dsJson" class="studio-input studio-data__json" rows="4" spellcheck="false" />
      </div>
      <p v-if="dsError" class="studio-panel__hint" role="alert">{{ dsError }}</p>
      <button type="button" class="studio-chip" @click="addStaticSource">添加静态数据源</button>

      <template v-if="single">
        <h5 class="studio-group__subtitle">内容绑定</h5>
        <div class="studio-prop studio-prop--block">
          <span class="studio-prop__label">表达式</span>
          <input v-model="bindExpr" class="studio-input" type="text" placeholder="{{ demo.title }}" />
        </div>
        <p class="studio-panel__hint">预览：{{ bindPreview }}</p>
        <div class="studio-data__actions">
          <button type="button" class="studio-chip" @click="applyContentBinding">应用绑定</button>
          <button type="button" class="studio-chip" @click="clearBinding">清除</button>
        </div>

        <h5 class="studio-group__subtitle">条件渲染</h5>
        <div class="studio-prop studio-prop--block">
          <span class="studio-prop__label">表达式</span>
          <input v-model="condExpr" class="studio-input" type="text" placeholder="demo.visible == true" />
        </div>
        <div class="studio-prop">
          <span class="studio-prop__label">不满足</span>
          <div class="studio-prop__body">
            <select v-model="condFallback" class="studio-select">
              <option value="hide">隐藏</option>
              <option value="placeholder">占位</option>
              <option value="remove">移除</option>
            </select>
          </div>
        </div>
        <p v-if="condMet !== null" class="studio-panel__hint">
          当前 mock：{{ condMet ? '满足' : '不满足' }}
        </p>
        <div class="studio-data__actions">
          <button type="button" class="studio-chip" @click="applyCondition">应用条件</button>
          <button type="button" class="studio-chip" @click="clearCondition">清除</button>
        </div>

        <h5 class="studio-group__subtitle">列表渲染</h5>
        <div class="studio-prop studio-prop--block">
          <span class="studio-prop__label">源</span>
          <input v-model="repeatSource" class="studio-input" type="text" placeholder="demo.list" />
        </div>
        <div class="studio-prop">
          <span class="studio-prop__label">item</span>
          <div class="studio-prop__body">
            <input v-model="repeatItem" class="studio-input" type="text" />
          </div>
        </div>
        <div class="studio-prop">
          <span class="studio-prop__label">index</span>
          <div class="studio-prop__body">
            <input v-model="repeatIndex" class="studio-input" type="text" />
          </div>
        </div>
        <div class="studio-prop">
          <span class="studio-prop__label">上限</span>
          <div class="studio-prop__body">
            <input v-model.number="repeatLimit" class="studio-input" type="number" min="1" max="1000" />
          </div>
        </div>
        <p v-if="repeatCountHint" class="studio-panel__hint">{{ repeatCountHint }}</p>
        <p class="studio-panel__hint">子项内可用 item / index 表达式；预览只读画布会展开。</p>
        <div class="studio-data__actions">
          <button type="button" class="studio-chip" @click="applyRepeat">应用循环</button>
          <button type="button" class="studio-chip" @click="clearRepeat">清除</button>
        </div>

        <template v-if="showValidation">
          <h5 class="studio-group__subtitle">表单校验（预览生效）</h5>
          <label class="studio-data__check">
            <input v-model="valRequired" type="checkbox" />
            必填
          </label>
          <div class="studio-data__rules">
            <button
              v-for="rule in (['email', 'phone', 'number', 'url', 'length'] as const)"
              :key="rule"
              type="button"
              class="studio-chip"
              :class="{ 'is-active': valRules.includes(rule) }"
              @click="toggleRule(rule)"
            >
              {{ rule }}
            </button>
          </div>
          <div class="studio-prop">
            <span class="studio-prop__label">文案</span>
            <div class="studio-prop__body">
              <input v-model="valMessage" class="studio-input" type="text" placeholder="错误提示" />
            </div>
          </div>
          <button type="button" class="studio-chip" @click="applyValidation">应用校验</button>
        </template>
      </template>
      <p v-else class="studio-panel__hint">选中单个对象以配置绑定 / 条件。</p>
    </template>
  </section>
</template>

<style scoped>
.studio-group__subtitle {
  margin: 10px 0 4px;
  font-size: var(--st-font-size-xs);
  font-weight: 600;
  color: var(--st-text-muted, #6b7280);
}

.studio-data__list {
  margin: 0 0 8px;
  padding: 0;
  list-style: none;
}

.studio-data__row {
  display: flex;
  gap: 8px;
  align-items: center;
  margin-bottom: 4px;
}

.studio-data__name {
  flex: 1;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  font-size: var(--st-font-size-xs);
}

.studio-data__json {
  width: 100%;
  min-height: 72px;
  font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
  font-size: 11px;
  resize: vertical;
}

.studio-data__actions {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  margin-bottom: 8px;
}

.studio-data__check {
  display: flex;
  gap: 6px;
  align-items: center;
  margin: 4px 0;
  font-size: var(--st-font-size-xs);
}

.studio-data__rules {
  display: flex;
  flex-wrap: wrap;
  gap: 4px;
  margin: 4px 0 8px;
}

.studio-chip.is-active {
  color: var(--st-accent-contrast, #fff);
  background: var(--st-accent, #2563eb);
}

.studio-prop--block {
  flex-direction: column;
  align-items: stretch;
}
</style>
