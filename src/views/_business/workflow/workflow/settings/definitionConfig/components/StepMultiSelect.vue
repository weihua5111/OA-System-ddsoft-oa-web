<!--
  StepMultiSelect - 自实现步骤多选器

  为什么不直接用 NSelect multi：
  naive-ui 的 NSelect multi 模式在外部控制 :value（受控）和内部 selected 状态同步时，
  存在点击后 tag 不显示、第二次点击失灵等问题（已确认在 2.43.2 版本复现）。
  本组件完全自实现：NPopover 弹层 + NCheckbox group + NTag 列表展示已选项。
  数据流：
    - 父组件传 :value="string[]"（步骤 id 数组）
    - 用户点 checkbox → 本组件 emit('update:value', string[]) 给父
    - 父组件完全不参与 v-model → 不会出现 prop 流回覆盖内部状态的问题
-->
<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import { NCheckbox, NCheckboxGroup, NEmpty, NIcon, NInput, NPopover, NScrollbar, NTag } from 'naive-ui';

interface StepOption {
  label: string;
  value: string;
}

// withDefaults + visible 默认 true：
//   父组件未传 visible 时也直接渲染，避免父组件忘掉传 visible 时整个组件被 v-if 干掉。
const props = withDefaults(
  defineProps<{
    /** 步骤 id 字符串数组（受控） */
    value: string[];
    /** 选项 [{label, value}] */
    options: StepOption[];
    /**
     * 是否显示（父组件用 v-if 控制，但本组件也支持，避免父组件频繁重挂载）。
     * 默认 true：父组件未传时直接渲染，不依赖父组件额外配置。
     */
    visible?: boolean;
    placeholder?: string;
  }>(),
  {
    visible: true
  }
);

const emit = defineEmits<{
  (e: 'update:value', value: string[]): void;
}>();

const showPopover = ref(false);
const filterText = ref('');

// 过滤后的选项
const filteredOptions = computed(() => {
  const kw = filterText.value.trim().toLowerCase();
  if (!kw) return props.options || [];
  return (props.options || []).filter(o =>
    String(o.label || '')
      .toLowerCase()
      .includes(kw)
  );
});

// 当前选中项（用于显示 tag）
// props.value 是统一维护的字符串数组（对外接口：['Activity_xxx', ...]）
// selectedItems 用于渲染 NTag：把 value 字符串映射回 label
// 【关键修复】防御以下情况：
//   1. v 是字符串：直接用
//   2. v 是 {value: string} 对象：取 v.value
//   3. v 是嵌套 {value: {label, value}}：递归展开到最内层字符串
//   4. v.value 是对象：递归取，直到拿到字符串 id
const selectedItems = computed(() => {
  const map = new Map<string, string>();
  for (const o of props.options || []) {
    map.set(String(o.value), String(o.label ?? o.value));
  }
  const seen = new Set<string>();
  const items: Array<{ value: string; label: string }> = [];
  for (const v of props.value || []) {
    const sk = extractId(v);
    if (!sk || seen.has(sk)) continue;
    seen.add(sk);
    const label = map.get(sk) ?? sk;
    items.push({ value: sk, label });
  }
  return items;
});

const summaryText = computed(() => {
  if (!selectedItems.value.length) return '';
  const labels = selectedItems.value.map(s => s.label);
  if (labels.length <= 2) return labels.join('、');
  return `${labels.slice(0, 2).join('、')} 等 ${labels.length} 项`;
});

function extractId(val: any): string {
  if (val === undefined || val === null) return '';
  if (typeof val === 'string' || typeof val === 'number') return String(val);
  if (typeof val === 'object' && 'value' in val) return extractId(val.value);
  if (typeof val === 'object' && 'key' in val) return extractId(val.key);
  return String(val);
}

function toggle(value: any) {
  const valueKey = extractId(value);
  const current = (props.value || []).map(extractId);
  const arr = [...current];
  const idx = arr.indexOf(valueKey);
  if (idx >= 0) arr.splice(idx, 1);
  else arr.push(valueKey);
  emit('update:value', arr);
}

function removeTag(value: string, e?: Event) {
  if (e) e.stopPropagation();
  emit(
    'update:value',
    (props.value || []).filter(v => v !== value)
  );
}

function clearAll(e?: Event) {
  if (e) e.stopPropagation();
  emit('update:value', []);
}

function selectAll() {
  emit(
    'update:value',
    (props.options || []).map(o => o.value)
  );
}

function invert() {
  const all = (props.options || []).map(o => o.value);
  const current = new Set(props.value || []);
  emit(
    'update:value',
    all.filter(v => !current.has(v))
  );
}

// 关闭弹层时清空搜索框，避免下次打开残留
watch(showPopover, v => {
  if (!v) filterText.value = '';
});
</script>

<template>
  <div v-if="visible" class="step-multi-select" @click.stop>
    <NPopover
      v-model:show="showPopover"
      trigger="click"
      placement="bottom-start"
      :width="320"
      :show-arrow="false"
      raw
      :overlap="false"
    >
      <template #trigger>
        <div class="step-multi-select-trigger" :class="{ 'is-active': showPopover, 'is-empty': !selectedItems.length }">
          <div class="trigger-content">
            <template v-if="selectedItems.length">
              <NTag
                v-for="item in selectedItems"
                :key="String(item.value)"
                type="info"
                size="small"
                closable
                style="margin: 2px"
                @close="(e: MouseEvent) => removeTag(String(item.value), e)"
              >
                {{ item.label }}
              </NTag>
            </template>
            <span v-else class="trigger-placeholder">{{ placeholder || '请选择步骤' }}</span>
          </div>
          <div class="trigger-actions">
            <span
              v-if="selectedItems.length"
              class="trigger-clear"
              title="清空"
              role="button"
              tabindex="0"
              @click.stop="clearAll"
              @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
              @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
            >
              ×
            </span>
            <span class="trigger-arrow" :class="{ 'is-open': showPopover }">▾</span>
          </div>
        </div>
      </template>

      <div class="step-multi-select-popover">
        <div class="popover-header">
          <NInput v-model:value="filterText" placeholder="搜索步骤名称" size="small" clearable />
          <div class="popover-actions">
            <a class="link" @click="selectAll">全选</a>
            <a class="link" @click="invert">反选</a>
            <a class="link danger" @click="clearAll">清空</a>
          </div>
        </div>

        <NScrollbar style="max-height: 240px">
          <div v-if="!filteredOptions.length" class="popover-empty">
            <NEmpty description="无匹配步骤" />
          </div>
          <ul v-else class="step-list">
            <li
              v-for="opt in filteredOptions"
              :key="String(opt.value)"
              class="step-item"
              :class="{ 'is-selected': (value || []).map(extractId).includes(extractId(opt.value)) }"
              @click.prevent="toggle(opt.value)"
            >
              <NCheckbox
                :checked="(value || []).map(extractId).includes(extractId(opt.value))"
                @update:checked="toggle(opt.value)"
                @click.stop
              />
              <span class="step-label">{{ opt.label }}</span>
            </li>
          </ul>
        </NScrollbar>

        <div class="popover-footer">
          <span class="footer-text">已选 {{ selectedItems.length }} / {{ (options || []).length }}</span>
          <a class="link primary" @click="showPopover = false">关闭</a>
        </div>
      </div>
    </NPopover>
  </div>
</template>

<style scoped>
.step-multi-select {
  /* 原本 width: 100% 在父容器是 flex row 时会挤掉同行的其它元素（如复选框）。
     改为 inline-flex + auto 宽度，让自身只占内容宽度，父容器放不下时由父级 flex-wrap 换行。 */
  display: inline-flex;
  width: auto;
  vertical-align: middle;
}
.step-multi-select-trigger {
  /* align-items: center 让 × 和 ▾ 垂直居中，不再贴底偏移。
     height 固定 32px + line-height 32px 让所有图标上下居中；
     之前 align-items: flex-start 导致多 NTag 换行时图标始终顶到顶部。 */
  display: flex;
  align-items: center;
  justify-content: space-between;
  height: 32px;
  padding: 0 10px;
  border: 1px solid var(--line-color);
  border-radius: 4px;
  background: rgb(var(--container-bg-color));
  cursor: pointer;
  transition: border-color 0.2s;
  gap: 8px;
  box-sizing: border-box;
}
.step-multi-select-trigger:hover {
  border-color: rgb(var(--primary-color));
}
.step-multi-select-trigger.is-active {
  border-color: rgb(var(--primary-color));
  box-shadow: 0 0 0 2px rgba(24, 160, 88, 0.15);
}
.trigger-content {
  flex: 1;
  display: flex;
  flex-wrap: wrap;
  gap: 4px;
  align-items: center;
  min-width: 0;
  /* 内容溢出时允许横向滚动而不撑高容器（height: 32px 固定） */
  max-height: 28px;
  overflow: hidden;
}
.trigger-placeholder {
  color: var(--text-3);
  font-size: 14px;
}
.trigger-actions {
  display: flex;
  align-items: center;
  gap: 6px;
  flex-shrink: 0;
  /* 不再 padding-top: 6px，避免 × 和 ▾ 视觉上偏出触发器底部 */
}
.trigger-clear {
  color: var(--text-3);
  font-size: 16px;
  cursor: pointer;
  width: 16px;
  height: 16px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  border-radius: 50%;
}
.trigger-clear:hover {
  background: var(--fill-3);
  color: var(--text-1);
}
.trigger-arrow {
  color: var(--text-3);
  font-size: 12px;
  transition: transform 0.2s;
}
.trigger-arrow.is-open {
  transform: rotate(180deg);
}

.step-multi-select-popover {
  width: 320px;
  background: rgb(var(--container-bg-color));
  border-radius: 4px;
}
.popover-header {
  padding: 8px;
  border-bottom: 1px solid var(--line-color);
}
.popover-actions {
  display: flex;
  gap: 12px;
  margin-top: 8px;
  font-size: 12px;
}
.link {
  color: rgb(var(--primary-color));
  cursor: pointer;
  user-select: none;
}
.link:hover {
  text-decoration: underline;
}
.link.danger {
  color: #d03050;
}
.link.primary {
  color: rgb(var(--primary-color));
}
.step-list {
  list-style: none;
  margin: 0;
  padding: 4px 0;
}
.step-item {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 6px 12px;
  cursor: pointer;
  transition: background 0.15s;
}
.step-item:hover {
  background: var(--hover-bg-color);
}
.step-label {
  flex: 1;
  font-size: 14px;
  color: var(--text-1);
}
.popover-empty {
  padding: 16px;
}
.popover-footer {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 8px 12px;
  border-top: 1px solid var(--line-color);
  font-size: 12px;
  color: var(--text-2);
}
</style>
