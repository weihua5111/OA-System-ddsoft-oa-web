<script setup lang="ts">
/**
 * 右栏组件检查器：变体轴、实例属性、暴露与组合。
 * 选中与组件无关时不渲染。
 * 20260919-chenweihua
 */

import { computed, ref } from 'vue';
import { parseVariantName } from '../../core/component/variant';
import { useDocumentStore, useSelectionStore, useViewportStore } from '../../stores';
import type { ComponentDef, ComponentProp } from '../../types/component';
import type { ComponentSchema } from '../../types/schema';

defineOptions({ name: 'StudioComponentInspector' });

const document = useDocumentStore();
const selection = useSelectionStore();
const viewport = useViewportStore();

const exposeName = ref('');
const exposeType = ref<'boolean' | 'text' | 'swap'>('boolean');

const PROP_LABEL: Record<ComponentProp['type'], string> = {
  boolean: '显隐',
  text: '文本',
  swap: '替换',
  variant: '变体'
};

function owningMain(
  node: ComponentSchema,
  comps: readonly ComponentSchema[],
  defs: readonly ComponentDef[]
): ComponentDef | undefined {
  const byId = new Map(comps.map(item => [item.id, item]));
  let cur: ComponentSchema | undefined = node;
  let guard = 0;
  while (cur && guard < 10000) {
    const current = cur;
    const hit = defs.find(item => item.mainNodeId === current.id);
    if (hit) return hit;
    cur = cur.parentId ? byId.get(cur.parentId) : undefined;
    guard += 1;
  }
  return undefined;
}

const view = computed(() => {
  const comps = document.orderedComponents;
  const defs = document.doc?.componentDefs ?? [];
  const sets = document.doc?.componentSets ?? [];
  const selected = comps.filter(node => selection.isSelected(node.id));
  const instances = selected.filter(node => node.componentId);
  const mainIds = selected.filter(node => defs.some(def => def.mainNodeId === node.id)).map(node => node.id);
  const single = selected.length === 1 ? selected[0] : undefined;
  const instance = single?.componentId ? single : undefined;

  let variant: {
    instanceId: string;
    componentId: string;
    defName: string;
    axes: Record<string, string[]>;
    values: Record<string, string>;
    props: ComponentProp[];
    mainNodeId: string;
  } | null = null;

  if (instance?.componentId) {
    const def = defs.find(item => item.id === instance.componentId);
    if (def) {
      const set = def.setId ? sets.find(item => item.id === def.setId) : undefined;
      variant = {
        instanceId: instance.id,
        componentId: def.id,
        defName: set?.name || def.name,
        axes: set?.variantAxes ?? {},
        values: { ...parseVariantName(def.name).axes, ...(instance.variantValues ?? {}) },
        props: def.properties.filter(prop => prop.type !== 'variant'),
        mainNodeId: def.mainNodeId
      };
    }
  }

  const expose = single && !single.componentId ? owningMain(single, comps, defs) : undefined;
  return {
    empty: instances.length === 0 && mainIds.length === 0 && !expose,
    instanceIds: instances.map(node => node.id),
    mainIds,
    variant,
    defs,
    exposeNodeId: expose && single ? single.id : '',
    exposeMainId: expose?.mainNodeId ?? '',
    exposeProps: expose?.properties ?? []
  };
});

function propRaw(prop: ComponentProp): unknown {
  if (prop.type === 'variant') return prop.default;
  const id = view.value.variant?.instanceId;
  const node = id ? document.orderedComponents.find(item => item.id === id) : undefined;
  const stored = node?.propValues?.[prop.id];
  return stored !== undefined ? stored : prop.default;
}

function onAxis(axis: string, event: Event) {
  const current = view.value.variant;
  if (!current) return;
  const value = (event.target as HTMLSelectElement).value;
  document.setVariantValues(current.instanceId, { ...current.values, [axis]: value });
}

function onBool(propId: string, event: Event) {
  const id = view.value.variant?.instanceId;
  if (!id) return;
  document.setPropValues(id, { [propId]: (event.target as HTMLInputElement).checked });
}

function onTextProp(propId: string, event: Event) {
  const id = view.value.variant?.instanceId;
  if (!id) return;
  document.setPropValues(id, { [propId]: (event.target as HTMLInputElement).value });
}

function onSwapProp(propId: string, event: Event) {
  const id = view.value.variant?.instanceId;
  if (!id) return;
  const value = (event.target as HTMLSelectElement).value;
  document.setPropValues(id, { [propId]: value || null });
}

function onSwapDef(event: Event) {
  const id = view.value.variant?.instanceId;
  if (!id) return;
  const next = (event.target as HTMLSelectElement).value;
  if (next) document.swapInstance(id, next);
}

function focusMain(mainNodeId: string) {
  const value = document.doc;
  if (!value) return;
  for (const page of value.pages) {
    const node = page.components.find(item => item.id === mainNodeId);
    if (!node) continue;
    if (value.currentPageId !== page.id) document.setCurrentPage(page.id);
    selection.set([mainNodeId]);
    viewport.fitToRect({ left: node.left, top: node.top, width: node.width, height: node.height });
    return;
  }
}

function onInstance() {
  const id = view.value.mainIds.length === 1 ? view.value.mainIds[0] : view.value.variant?.instanceId;
  if (!id) return;
  const created = document.createInstance([id]);
  if (created) selection.set([created]);
}

function onExpose() {
  if (!view.value.exposeMainId || !view.value.exposeNodeId) return;
  const ok = document.exposeComponentProp(view.value.exposeMainId, view.value.exposeNodeId, {
    name: exposeName.value,
    type: exposeType.value
  });
  if (ok) exposeName.value = '';
}
</script>

<template>
  <div v-if="!view.empty" class="studio-component-inspector">
    <h4 class="studio-group__title">组件</h4>

    <template v-if="view.variant">
      <p class="studio-panel__hint">{{ view.variant.defName }}</p>
      <div v-for="(values, axis) in view.variant.axes" :key="axis" class="studio-prop">
        <span class="studio-prop__label">{{ axis }}</span>
        <div class="studio-prop__body">
          <select class="studio-select" :value="view.variant.values[axis] ?? ''" @change="onAxis(String(axis), $event)">
            <option v-for="item in values" :key="item" :value="item">{{ item }}</option>
          </select>
        </div>
      </div>

      <div v-for="prop in view.variant.props" :key="prop.id" class="studio-prop">
        <span class="studio-prop__label">{{ prop.name }}</span>
        <div class="studio-prop__body">
          <input
            v-if="prop.type === 'boolean'"
            type="checkbox"
            :checked="propRaw(prop) !== false"
            @change="onBool(prop.id, $event)"
          />
          <input
            v-else-if="prop.type === 'text'"
            class="studio-input"
            :value="String(propRaw(prop) ?? '')"
            @change="onTextProp(prop.id, $event)"
          />
          <select
            v-else-if="prop.type === 'swap'"
            class="studio-select"
            :value="typeof propRaw(prop) === 'string' ? propRaw(prop) : ''"
            @change="onSwapProp(prop.id, $event)"
          >
            <option value="">默认</option>
            <option v-for="def in view.defs" :key="def.id" :value="def.id">{{ def.name }}</option>
          </select>
        </div>
      </div>

      <div class="studio-prop">
        <span class="studio-prop__label">替换</span>
        <div class="studio-prop__body">
          <select class="studio-select" :value="view.variant.componentId" @change="onSwapDef">
            <option v-for="def in view.defs" :key="def.id" :value="def.id">{{ def.name }}</option>
          </select>
        </div>
      </div>
    </template>

    <template v-else-if="view.exposeMainId">
      <p v-if="view.exposeProps.length === 0" class="studio-panel__hint">还没有暴露给实例的属性。</p>
      <div v-for="prop in view.exposeProps" :key="prop.id" class="studio-prop">
        <span class="studio-prop__label">{{ prop.name }}</span>
        <div class="studio-prop__body">
          <span>{{ PROP_LABEL[prop.type] }}</span>
          <button type="button" class="studio-chip" @click="document.removeComponentProp(view.exposeMainId, prop.id)">
            移除
          </button>
        </div>
      </div>
      <div class="studio-prop">
        <span class="studio-prop__label">暴露</span>
        <div class="studio-prop__body">
          <input v-model="exposeName" class="studio-input" type="text" placeholder="属性名" />
          <select v-model="exposeType" class="studio-select">
            <option value="boolean">显隐</option>
            <option value="text">文本</option>
            <option value="swap">替换</option>
          </select>
          <button type="button" class="studio-chip" @click="onExpose">添加</button>
        </div>
      </div>
    </template>

    <div class="studio-btn-row">
      <button
        v-if="view.mainIds.length >= 2"
        type="button"
        class="studio-chip"
        @click="document.combineAsVariants(view.mainIds)"
      >
        组合为变体
      </button>
      <button v-if="view.mainIds.length === 1 || view.variant" type="button" class="studio-chip" @click="onInstance">
        创建实例
      </button>
      <button v-if="view.variant" type="button" class="studio-chip" @click="focusMain(view.variant.mainNodeId)">
        跳到主组件
      </button>
      <button
        v-if="view.instanceIds.length"
        type="button"
        class="studio-chip"
        @click="document.detachInstance(view.instanceIds)"
      >
        解除实例
      </button>
      <button
        v-if="view.instanceIds.length"
        type="button"
        class="studio-chip"
        @click="document.resetInstance(view.instanceIds)"
      >
        复位
      </button>
      <button
        v-if="view.mainIds.length"
        type="button"
        class="studio-chip"
        @click="document.releaseMainComponent(view.mainIds)"
      >
        脱离组件
      </button>
    </div>
  </div>
</template>
