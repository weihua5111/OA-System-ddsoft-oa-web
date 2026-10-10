<!--
  2026-10-08 chenweihua
  MenuLevelStyleEditorBlock — 菜单级别样式设置子面板
  对齐 design/MenuLevelStyleConfig.vue 布局（config-row 行式 + label 110px 右对齐），
  控件全部替换为 naive-ui（NRadioGroup/NRadio/NSelect/NColorPicker）。
  保留 script 逻辑与 update:modelValue 契约。
-->
<script setup lang="ts">
import { ref, watch } from 'vue';
import { NColorPicker, NRadio, NRadioGroup, NSelect } from 'naive-ui';
import { deepToRaw } from '../../../utils/biz/safeClone';

export interface MenuBackgroundStyle {
  mode: 'default' | 'hidden' | 'custom';
  type?: 'solid' | 'gradient';
  color?: string;
  gradientStart?: string;
  gradientEnd?: string;
  gradientDirection?: 'leftToRight' | 'rightToLeft' | 'topToBottom' | 'bottomToTop';
}

export interface MenuTextStyle {
  mode: 'default' | 'hidden' | 'custom';
  fontSize?: number;
  color?: string;
}

export interface MenuLevelStyle {
  defaultBackground: MenuBackgroundStyle;
  defaultTextStyle: MenuTextStyle;
  selectedBackground: MenuBackgroundStyle;
  selectedTextStyle: MenuTextStyle;
  indicatorColor: string;
}

const props = defineProps<{
  modelValue: MenuLevelStyle;
}>();

const emit = defineEmits<{
  (e: 'update:modelValue', v: MenuLevelStyle): void;
}>();

/**
 * 剥离 Vue 响应式代理后深拷。
 *
 * 2026-10-10 chenweihua：原先直接 `structuredClone(v)` + `JSON` 兜底。
 *   - structuredClone 遇到 reactive Proxy 必抛 DataCloneError（Proxy 不在结构化克隆的白名单里）；
 *   - 兜底的 `JSON.parse(JSON.stringify(v))` 虽然是「碰巧能过 Proxy」的写法，
 *     但它会静默丢掉 undefined 字段、且遇到循环引用同样抛 —— 不该靠它兜底。
 * 现统一走共享工具（同一个坑在 6 个兄弟块里也有，见 utils/biz/safeClone 头注释）。
 */
function clone<T>(v: T): T {
  return deepToRaw(v);
}

const defaults: MenuLevelStyle = {
  defaultBackground: { mode: 'default' },
  defaultTextStyle: { mode: 'default' },
  selectedBackground: { mode: 'default' },
  selectedTextStyle: { mode: 'default' },
  indicatorColor: ''
};

function normalize(val: Partial<MenuLevelStyle>): MenuLevelStyle {
  const s = clone({ ...defaults, ...val });
  s.defaultBackground = { ...defaults.defaultBackground, ...clone(val.defaultBackground) };
  s.defaultTextStyle = { ...defaults.defaultTextStyle, ...clone(val.defaultTextStyle) };
  s.selectedBackground = { ...defaults.selectedBackground, ...clone(val.selectedBackground) };
  s.selectedTextStyle = { ...defaults.selectedTextStyle, ...clone(val.selectedTextStyle) };
  return s;
}

// eslint-disable-next-line vue/no-setup-props-reactivity-loss -- 编辑器初始快照，后续通过 watch 同步 v-model 变更
const local = ref<MenuLevelStyle>(normalize(props.modelValue));

watch(
  () => props.modelValue,
  val => {
    local.value = normalize(val);
  },
  { deep: true }
);

function patch(partial: Partial<MenuLevelStyle>) {
  const next = { ...local.value, ...partial };
  local.value = next;
  emit('update:modelValue', clone(next));
}

function patchBg(key: 'defaultBackground' | 'selectedBackground', partial: Partial<MenuBackgroundStyle>) {
  const base = { ...local.value[key], ...partial };
  patch({ [key]: base } as Partial<MenuLevelStyle>);
}

function patchText(key: 'defaultTextStyle' | 'selectedTextStyle', partial: Partial<MenuTextStyle>) {
  const base = { ...local.value[key], ...partial };
  patch({ [key]: base } as Partial<MenuLevelStyle>);
}

const fontSizes = [12, 13, 14, 15, 16, 18, 20, 22, 24];
const fontSizeOptions = fontSizes.map(s => ({ label: `${s}px`, value: s }));

const dirOptions = [
  { value: 'leftToRight', label: '从左到右' },
  { value: 'rightToLeft', label: '从右到左' },
  { value: 'topToBottom', label: '从上到下' },
  { value: 'bottomToTop', label: '从下到上' }
];

const bgTypeOptions = [
  { value: 'solid', label: '纯色填充' },
  { value: 'gradient', label: '渐变填充' }
];

const modeOptions = [
  { value: 'default', label: '默认' },
  { value: 'hidden', label: '隐藏' },
  { value: 'custom', label: '自定义' }
];
</script>

<template>
  <div class="mls-block">
    <!-- 默认背景 -->
    <div class="config-row">
      <span class="config-label">默认背景：</span>
      <NRadioGroup
        :value="local.defaultBackground.mode"
        @update:value="val => patchBg('defaultBackground', { mode: val as any })"
      >
        <NRadio v-for="opt in modeOptions" :key="opt.value" :value="opt.value">{{ opt.label }}</NRadio>
      </NRadioGroup>
    </div>
    <template v-if="local.defaultBackground.mode === 'custom'">
      <div class="config-row indent">
        <span class="config-label">类型：</span>
        <NSelect
          :value="local.defaultBackground.type || 'gradient'"
          :options="bgTypeOptions"
          size="small"
          class="small-select"
          @update:value="val => patchBg('defaultBackground', { type: val as any })"
        />
      </div>
      <template v-if="local.defaultBackground.type === 'solid'">
        <div class="config-row indent">
          <span class="config-label">颜色：</span>
          <NColorPicker
            :value="local.defaultBackground.color || '#ffffff'"
            size="small"
            @update:value="val => patchBg('defaultBackground', { color: val })"
          />
        </div>
      </template>
      <template v-else>
        <div class="config-row indent">
          <span class="config-label">起始颜色：</span>
          <NColorPicker
            :value="local.defaultBackground.gradientStart || '#ffffff'"
            size="small"
            @update:value="val => patchBg('defaultBackground', { gradientStart: val })"
          />
        </div>
        <div class="config-row indent">
          <span class="config-label">结束颜色：</span>
          <NColorPicker
            :value="local.defaultBackground.gradientEnd || '#007AFF'"
            size="small"
            @update:value="val => patchBg('defaultBackground', { gradientEnd: val })"
          />
        </div>
        <div class="config-row indent">
          <span class="config-label">方向：</span>
          <NSelect
            :value="local.defaultBackground.gradientDirection || 'leftToRight'"
            :options="dirOptions"
            size="small"
            class="config-select"
            @update:value="val => patchBg('defaultBackground', { gradientDirection: val as any })"
          />
        </div>
      </template>
    </template>

    <!-- 默认文字 -->
    <div class="config-row">
      <span class="config-label">默认文字：</span>
      <NRadioGroup
        :value="local.defaultTextStyle.mode"
        @update:value="val => patchText('defaultTextStyle', { mode: val as any })"
      >
        <NRadio v-for="opt in modeOptions" :key="opt.value" :value="opt.value">{{ opt.label }}</NRadio>
      </NRadioGroup>
    </div>
    <template v-if="local.defaultTextStyle.mode === 'custom'">
      <div class="config-row indent">
        <span class="config-label">字号：</span>
        <NSelect
          :value="local.defaultTextStyle.fontSize || 14"
          :options="fontSizeOptions"
          size="small"
          class="small-select"
          @update:value="val => patchText('defaultTextStyle', { fontSize: val as number })"
        />
      </div>
      <div class="config-row indent">
        <span class="config-label">颜色：</span>
        <NColorPicker
          :value="local.defaultTextStyle.color || '#333333'"
          size="small"
          @update:value="val => patchText('defaultTextStyle', { color: val })"
        />
      </div>
    </template>

    <!-- 选中背景 -->
    <div class="config-row">
      <span class="config-label">选中背景：</span>
      <NRadioGroup
        :value="local.selectedBackground.mode"
        @update:value="val => patchBg('selectedBackground', { mode: val as any })"
      >
        <NRadio v-for="opt in modeOptions" :key="opt.value" :value="opt.value">{{ opt.label }}</NRadio>
      </NRadioGroup>
    </div>
    <template v-if="local.selectedBackground.mode === 'custom'">
      <div class="config-row indent">
        <span class="config-label">类型：</span>
        <NSelect
          :value="local.selectedBackground.type || 'gradient'"
          :options="bgTypeOptions"
          size="small"
          class="small-select"
          @update:value="val => patchBg('selectedBackground', { type: val as any })"
        />
      </div>
      <template v-if="local.selectedBackground.type === 'solid'">
        <div class="config-row indent">
          <span class="config-label">颜色：</span>
          <NColorPicker
            :value="local.selectedBackground.color || '#ffffff'"
            size="small"
            @update:value="val => patchBg('selectedBackground', { color: val })"
          />
        </div>
      </template>
      <template v-else>
        <div class="config-row indent">
          <span class="config-label">起始颜色：</span>
          <NColorPicker
            :value="local.selectedBackground.gradientStart || '#ffffff'"
            size="small"
            @update:value="val => patchBg('selectedBackground', { gradientStart: val })"
          />
        </div>
        <div class="config-row indent">
          <span class="config-label">结束颜色：</span>
          <NColorPicker
            :value="local.selectedBackground.gradientEnd || '#007AFF'"
            size="small"
            @update:value="val => patchBg('selectedBackground', { gradientEnd: val })"
          />
        </div>
        <div class="config-row indent">
          <span class="config-label">方向：</span>
          <NSelect
            :value="local.selectedBackground.gradientDirection || 'leftToRight'"
            :options="dirOptions"
            size="small"
            class="config-select"
            @update:value="val => patchBg('selectedBackground', { gradientDirection: val as any })"
          />
        </div>
      </template>
    </template>

    <!-- 选中文字 -->
    <div class="config-row">
      <span class="config-label">选中文字：</span>
      <NRadioGroup
        :value="local.selectedTextStyle.mode"
        @update:value="val => patchText('selectedTextStyle', { mode: val as any })"
      >
        <NRadio v-for="opt in modeOptions" :key="opt.value" :value="opt.value">{{ opt.label }}</NRadio>
      </NRadioGroup>
    </div>
    <template v-if="local.selectedTextStyle.mode === 'custom'">
      <div class="config-row indent">
        <span class="config-label">字号：</span>
        <NSelect
          :value="local.selectedTextStyle.fontSize || 14"
          :options="fontSizeOptions"
          size="small"
          class="small-select"
          @update:value="val => patchText('selectedTextStyle', { fontSize: val as number })"
        />
      </div>
      <div class="config-row indent">
        <span class="config-label">颜色：</span>
        <NColorPicker
          :value="local.selectedTextStyle.color || '#333333'"
          size="small"
          @update:value="val => patchText('selectedTextStyle', { color: val })"
        />
      </div>
    </template>

    <!-- 指示器颜色 -->
    <div class="config-row">
      <span class="config-label">指示器颜色：</span>
      <NColorPicker
        :value="local.indicatorColor || '#409eff'"
        size="small"
        @update:value="val => patch({ indicatorColor: val })"
      />
    </div>
  </div>
</template>

<style scoped>
/* 嵌套的「分级菜单样式」编辑器：单列行式（与全局 .config-stack 的语义一致），
 * 有自己的行间距与 110px label，不参与外层两列网格。 */
.mls-block {
  padding: 8px 0;
}
/* 2026-10-10：原先此处 scoped 重定义了 `.config-row` / `.config-label`
 * （同名不同值），违反 config-block.css 文首铁律 —— scoped 会生成
 * [data-v-x] 属性选择器，优先级天然高于全局且只对本块生效，
 * 导致同一个 .config-row 在不同块里表现不一致（用户反馈「布局很乱」）。
 * 现已删除：行/标签统一由全局提供（.config-row 的 flex+gap:8px、
 * .config-label 的 110px 等宽锁，与本块原意完全一致）。
 * 此处只保留本块独有的行距、缩进与选择器宽度。 */
.mls-block :deep(.config-row) {
  margin-bottom: 12px;
  flex-wrap: wrap;
  row-gap: 8px;
}
.indent {
  padding-left: 20px;
}
.small-select {
  width: 100px;
}
.config-select {
  width: 140px;
}
</style>
