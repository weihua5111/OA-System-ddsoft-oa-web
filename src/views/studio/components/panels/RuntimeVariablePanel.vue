<script setup lang="ts">
/**
 * 运行期变量区（文档 34 §6 / E6）：global + page；local 不落库。
 *
 * 意图：对齐图 10/11 空态与增删；与左栏 Design Token「变量」页签分离。
 * 20260923-chenweihua
 */

import { computed } from 'vue';
import { nextId } from '../../core/id';
import { useDocumentStore } from '../../stores';
import type { VariableDef, VariableType } from '../../types/event';

defineOptions({ name: 'StudioRuntimeVariablePanel' });

const document = useDocumentStore();

const TYPE_OPTIONS: { value: VariableType; label: string }[] = [
  { value: 'text', label: '文本' },
  { value: 'number', label: '数字' },
  { value: 'boolean', label: '布尔' },
  { value: 'color', label: '颜色' }
];

/**
 * 直接啃 doc + version，不经 currentPage。
 * shallowRef 下 markStruct 只浅拷贝文档外壳，页面仍是同一引用；
 * 若依赖 currentPage，Vue Object.is 判定未变，加了变量界面不刷新。20260923-chenweihua
 */
const globalVars = computed(() => {
  void document.version;
  return document.doc?.variables ?? [];
});

const pageVars = computed(() => {
  void document.version;
  const value = document.doc;
  if (!value) return [];
  const page = value.pages.find(item => item.id === value.currentPageId);
  return page?.variables ?? [];
});

const hasPage = computed(() => {
  void document.version;
  const value = document.doc;
  return Boolean(value && value.pages.some(item => item.id === value.currentPageId));
});

function defaultValueOf(type: VariableType): string | number | boolean {
  if (type === 'number') return 0;
  if (type === 'boolean') return false;
  if (type === 'color') return '#000000';
  return '';
}

function addVar(scope: 'global' | 'page') {
  const row: VariableDef = {
    id: nextId('var'),
    name: scope === 'global' ? `g${globalVars.value.length + 1}` : `p${pageVars.value.length + 1}`,
    type: 'number',
    scope,
    defaultValue: 0
  };
  if (scope === 'global') {
    document.setDocumentVariables([...globalVars.value, row], '添加全局变量');
  } else {
    document.setPageVariables([...pageVars.value, row], '添加页面变量');
  }
}

function removeVar(scope: 'global' | 'page', id: string) {
  if (scope === 'global') {
    document.setDocumentVariables(
      globalVars.value.filter(v => v.id !== id),
      '删除全局变量'
    );
  } else {
    document.setPageVariables(
      pageVars.value.filter(v => v.id !== id),
      '删除页面变量'
    );
  }
}

function patchVar(scope: 'global' | 'page', id: string, patch: Partial<VariableDef>, label: string) {
  const list = (scope === 'global' ? globalVars.value : pageVars.value).map(v => {
    if (v.id !== id) return v;
    const next = { ...v, ...patch };
    if (patch.type && patch.type !== v.type) {
      next.defaultValue = defaultValueOf(patch.type);
    }
    return next;
  });
  if (scope === 'global') document.setDocumentVariables(list, label);
  else document.setPageVariables(list, label);
}

function onName(scope: 'global' | 'page', id: string, event: Event) {
  const name = (event.target as HTMLInputElement).value.trim();
  if (!name) return;
  patchVar(scope, id, { name }, '改变量名');
}

function onType(scope: 'global' | 'page', id: string, event: Event) {
  patchVar(scope, id, { type: (event.target as HTMLSelectElement).value as VariableType }, '改变量类型');
}

function onDefault(scope: 'global' | 'page', id: string, type: VariableType, event: Event) {
  const raw = (event.target as HTMLInputElement).value;
  let value: string | number | boolean = raw;
  if (type === 'number') value = Number(raw) || 0;
  else if (type === 'boolean') value = raw === 'true';
  patchVar(scope, id, { defaultValue: value }, '改变量初值');
}
</script>

<template>
  <div class="studio-var-panel">
    <div class="studio-var-panel__head">
      <h4 class="studio-group__title">变量</h4>
    </div>
    <p class="studio-panel__hint">运行期状态（与 Design Token 无关）。局部变量由动作内联，不在此列出。</p>

    <div class="studio-var-block">
      <div class="studio-var-block__head">
        <span class="studio-var-block__label">全局</span>
        <button type="button" class="studio-icon-btn" title="添加全局变量" @click="addVar('global')">
          <span class="i-lucide-plus" />
        </button>
      </div>
      <p v-if="!globalVars.length" class="studio-panel__hint">尚未创建变量</p>
      <div v-for="v in globalVars" :key="v.id" class="studio-var-row">
        <input class="studio-input" :value="v.name" @change="onName('global', v.id, $event)" />
        <select class="studio-select" :value="v.type" @change="onType('global', v.id, $event)">
          <option v-for="t in TYPE_OPTIONS" :key="t.value" :value="t.value">{{ t.label }}</option>
        </select>
        <select
          v-if="v.type === 'boolean'"
          class="studio-select"
          :value="String(v.defaultValue)"
          @change="onDefault('global', v.id, v.type, $event)"
        >
          <option value="true">true</option>
          <option value="false">false</option>
        </select>
        <input
          v-else
          class="studio-input"
          :type="v.type === 'number' ? 'number' : v.type === 'color' ? 'color' : 'text'"
          :value="v.defaultValue"
          @change="onDefault('global', v.id, v.type, $event)"
        />
        <button type="button" class="studio-icon-btn" title="删除" @click="removeVar('global', v.id)">
          <span class="i-lucide-trash-2" />
        </button>
      </div>
    </div>

    <div class="studio-var-block">
      <div class="studio-var-block__head">
        <span class="studio-var-block__label">页面</span>
        <button type="button" class="studio-icon-btn" title="添加页面变量" :disabled="!hasPage" @click="addVar('page')">
          <span class="i-lucide-plus" />
        </button>
      </div>
      <p v-if="!pageVars.length" class="studio-panel__hint">尚未创建变量</p>
      <div v-for="v in pageVars" :key="v.id" class="studio-var-row">
        <input class="studio-input" :value="v.name" @change="onName('page', v.id, $event)" />
        <select class="studio-select" :value="v.type" @change="onType('page', v.id, $event)">
          <option v-for="t in TYPE_OPTIONS" :key="t.value" :value="t.value">{{ t.label }}</option>
        </select>
        <select
          v-if="v.type === 'boolean'"
          class="studio-select"
          :value="String(v.defaultValue)"
          @change="onDefault('page', v.id, v.type, $event)"
        >
          <option value="true">true</option>
          <option value="false">false</option>
        </select>
        <input
          v-else
          class="studio-input"
          :type="v.type === 'number' ? 'number' : v.type === 'color' ? 'color' : 'text'"
          :value="v.defaultValue"
          @change="onDefault('page', v.id, v.type, $event)"
        />
        <button type="button" class="studio-icon-btn" title="删除" @click="removeVar('page', v.id)">
          <span class="i-lucide-trash-2" />
        </button>
      </div>
    </div>
  </div>
</template>

<style scoped>
.studio-var-panel {
  margin-bottom: 12px;
}
.studio-var-panel__head .studio-group__title {
  margin: 0;
}
.studio-var-block {
  margin-top: 8px;
}
.studio-var-block__head {
  display: flex;
  align-items: center;
  justify-content: space-between;
}
.studio-var-block__label {
  font-size: 12px;
  font-weight: 600;
  color: var(--studio-fg-muted, #6b7280);
}
.studio-var-row {
  display: flex;
  flex-wrap: wrap;
  gap: 4px;
  align-items: center;
  margin-top: 4px;
}
.studio-var-row .studio-input,
.studio-var-row .studio-select {
  flex: 1;
  min-width: 64px;
}
</style>
