<!--
  2026-10-06 chenweihua
  MenuLevelStyleEditorBlock — 菜单级别样式设置子面板
  对齐 design/MenuLevelStyleConfig：default/selected 背景 + 文字 + 指示器颜色。
  极简实现：三态 radio（默认/隐藏/自定义）+ 对应控件；背景支持纯色/渐变；文字支持字号/颜色。
  提交 shape：{ defaultBackground, defaultTextStyle, selectedBackground, selectedTextStyle, indicatorColor }。
-->
<script setup lang="ts">
import { ref, watch } from 'vue';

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

function clone<T>(v: T): T {
  try {
    return structuredClone(v);
  } catch {
    return JSON.parse(JSON.stringify(v));
  }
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
const dirOptions = [
  { value: 'leftToRight', label: '从左到右' },
  { value: 'rightToLeft', label: '从右到左' },
  { value: 'topToBottom', label: '从上到下' },
  { value: 'bottomToTop', label: '从下到上' }
];
</script>

<template>
  <div class="mls-block">
    <!-- 默认背景 -->
    <div class="bcfg-field">
      <label class="bcfg-label">默认背景</label>
      <div class="bcfg-radio-group">
        <label
          v-for="m in ['default', 'hidden', 'custom']"
          :key="m"
          class="bcfg-radio"
          :class="{ 'is-active': local.defaultBackground.mode === m }"
        >
          <input
            type="radio"
            :value="m"
            :checked="local.defaultBackground.mode === m"
            @change="patchBg('defaultBackground', { mode: m as any })"
          />
          <span>{{ m === 'default' ? '默认' : m === 'hidden' ? '隐藏' : '自定义' }}</span>
        </label>
      </div>
      <template v-if="local.defaultBackground.mode === 'custom'">
        <div class="bcfg-row" style="margin-top: 6px">
          <span class="bcfg-label" style="margin: 0; flex-shrink: 0">类型</span>
          <select
            class="bcfg-select"
            :value="local.defaultBackground.type || 'solid'"
            @change="patchBg('defaultBackground', { type: ($event.target as HTMLSelectElement).value as any })"
          >
            <option value="solid">纯色</option>
            <option value="gradient">渐变</option>
          </select>
        </div>
        <template v-if="local.defaultBackground.type === 'solid'">
          <div class="bcfg-row" style="margin-top: 6px">
            <span class="bcfg-label" style="margin: 0; flex-shrink: 0">颜色</span>
            <div class="bcfg-color">
              <input
                type="color"
                :value="local.defaultBackground.color || '#ffffff'"
                @input="patchBg('defaultBackground', { color: ($event.target as HTMLInputElement).value })"
              />
              <span class="bcfg-color-value">{{ local.defaultBackground.color || '#ffffff' }}</span>
            </div>
          </div>
        </template>
        <template v-else>
          <div class="bcfg-row" style="margin-top: 6px">
            <span class="bcfg-label" style="margin: 0; flex-shrink: 0">起始色</span>
            <div class="bcfg-color">
              <input
                type="color"
                :value="local.defaultBackground.gradientStart || '#ffffff'"
                @input="patchBg('defaultBackground', { gradientStart: ($event.target as HTMLInputElement).value })"
              />
              <span class="bcfg-color-value">{{ local.defaultBackground.gradientStart || '#ffffff' }}</span>
            </div>
          </div>
          <div class="bcfg-row" style="margin-top: 6px">
            <span class="bcfg-label" style="margin: 0; flex-shrink: 0">结束色</span>
            <div class="bcfg-color">
              <input
                type="color"
                :value="local.defaultBackground.gradientEnd || '#007AFF'"
                @input="patchBg('defaultBackground', { gradientEnd: ($event.target as HTMLInputElement).value })"
              />
              <span class="bcfg-color-value">{{ local.defaultBackground.gradientEnd || '#007AFF' }}</span>
            </div>
          </div>
          <div class="bcfg-row" style="margin-top: 6px">
            <span class="bcfg-label" style="margin: 0; flex-shrink: 0">方向</span>
            <select
              class="bcfg-select"
              :value="local.defaultBackground.gradientDirection || 'leftToRight'"
              @change="
                patchBg('defaultBackground', { gradientDirection: ($event.target as HTMLSelectElement).value as any })
              "
            >
              <option v-for="d in dirOptions" :key="d.value" :value="d.value">{{ d.label }}</option>
            </select>
          </div>
        </template>
      </template>
    </div>

    <!-- 默认文字 -->
    <div class="bcfg-field">
      <label class="bcfg-label">默认文字</label>
      <div class="bcfg-radio-group">
        <label
          v-for="m in ['default', 'hidden', 'custom']"
          :key="m"
          class="bcfg-radio"
          :class="{ 'is-active': local.defaultTextStyle.mode === m }"
        >
          <input
            type="radio"
            :value="m"
            :checked="local.defaultTextStyle.mode === m"
            @change="patchText('defaultTextStyle', { mode: m as any })"
          />
          <span>{{ m === 'default' ? '默认' : m === 'hidden' ? '隐藏' : '自定义' }}</span>
        </label>
      </div>
      <template v-if="local.defaultTextStyle.mode === 'custom'">
        <div class="bcfg-row" style="margin-top: 6px">
          <span class="bcfg-label" style="margin: 0; flex-shrink: 0">字号</span>
          <select
            class="bcfg-select"
            :value="local.defaultTextStyle.fontSize || 14"
            @change="patchText('defaultTextStyle', { fontSize: Number(($event.target as HTMLSelectElement).value) })"
          >
            <option v-for="s in fontSizes" :key="s" :value="s">{{ s }}px</option>
          </select>
        </div>
        <div class="bcfg-row" style="margin-top: 6px">
          <span class="bcfg-label" style="margin: 0; flex-shrink: 0">颜色</span>
          <div class="bcfg-color">
            <input
              type="color"
              :value="local.defaultTextStyle.color || '#333333'"
              @input="patchText('defaultTextStyle', { color: ($event.target as HTMLInputElement).value })"
            />
            <span class="bcfg-color-value">{{ local.defaultTextStyle.color || '#333333' }}</span>
          </div>
        </div>
      </template>
    </div>

    <!-- 选中背景 -->
    <div class="bcfg-field">
      <label class="bcfg-label">选中背景</label>
      <div class="bcfg-radio-group">
        <label
          v-for="m in ['default', 'hidden', 'custom']"
          :key="m"
          class="bcfg-radio"
          :class="{ 'is-active': local.selectedBackground.mode === m }"
        >
          <input
            type="radio"
            :value="m"
            :checked="local.selectedBackground.mode === m"
            @change="patchBg('selectedBackground', { mode: m as any })"
          />
          <span>{{ m === 'default' ? '默认' : m === 'hidden' ? '隐藏' : '自定义' }}</span>
        </label>
      </div>
      <template v-if="local.selectedBackground.mode === 'custom'">
        <div class="bcfg-row" style="margin-top: 6px">
          <span class="bcfg-label" style="margin: 0; flex-shrink: 0">类型</span>
          <select
            class="bcfg-select"
            :value="local.selectedBackground.type || 'solid'"
            @change="patchBg('selectedBackground', { type: ($event.target as HTMLSelectElement).value as any })"
          >
            <option value="solid">纯色</option>
            <option value="gradient">渐变</option>
          </select>
        </div>
        <template v-if="local.selectedBackground.type === 'solid'">
          <div class="bcfg-row" style="margin-top: 6px">
            <span class="bcfg-label" style="margin: 0; flex-shrink: 0">颜色</span>
            <div class="bcfg-color">
              <input
                type="color"
                :value="local.selectedBackground.color || '#ffffff'"
                @input="patchBg('selectedBackground', { color: ($event.target as HTMLInputElement).value })"
              />
              <span class="bcfg-color-value">{{ local.selectedBackground.color || '#ffffff' }}</span>
            </div>
          </div>
        </template>
        <template v-else>
          <div class="bcfg-row" style="margin-top: 6px">
            <span class="bcfg-label" style="margin: 0; flex-shrink: 0">起始色</span>
            <div class="bcfg-color">
              <input
                type="color"
                :value="local.selectedBackground.gradientStart || '#ffffff'"
                @input="patchBg('selectedBackground', { gradientStart: ($event.target as HTMLInputElement).value })"
              />
              <span class="bcfg-color-value">{{ local.selectedBackground.gradientStart || '#ffffff' }}</span>
            </div>
          </div>
          <div class="bcfg-row" style="margin-top: 6px">
            <span class="bcfg-label" style="margin: 0; flex-shrink: 0">结束色</span>
            <div class="bcfg-color">
              <input
                type="color"
                :value="local.selectedBackground.gradientEnd || '#007AFF'"
                @input="patchBg('selectedBackground', { gradientEnd: ($event.target as HTMLInputElement).value })"
              />
              <span class="bcfg-color-value">{{ local.selectedBackground.gradientEnd || '#007AFF' }}</span>
            </div>
          </div>
          <div class="bcfg-row" style="margin-top: 6px">
            <span class="bcfg-label" style="margin: 0; flex-shrink: 0">方向</span>
            <select
              class="bcfg-select"
              :value="local.selectedBackground.gradientDirection || 'leftToRight'"
              @change="
                patchBg('selectedBackground', { gradientDirection: ($event.target as HTMLSelectElement).value as any })
              "
            >
              <option v-for="d in dirOptions" :key="d.value" :value="d.value">{{ d.label }}</option>
            </select>
          </div>
        </template>
      </template>
    </div>

    <!-- 选中文字 -->
    <div class="bcfg-field">
      <label class="bcfg-label">选中文字</label>
      <div class="bcfg-radio-group">
        <label
          v-for="m in ['default', 'hidden', 'custom']"
          :key="m"
          class="bcfg-radio"
          :class="{ 'is-active': local.selectedTextStyle.mode === m }"
        >
          <input
            type="radio"
            :value="m"
            :checked="local.selectedTextStyle.mode === m"
            @change="patchText('selectedTextStyle', { mode: m as any })"
          />
          <span>{{ m === 'default' ? '默认' : m === 'hidden' ? '隐藏' : '自定义' }}</span>
        </label>
      </div>
      <template v-if="local.selectedTextStyle.mode === 'custom'">
        <div class="bcfg-row" style="margin-top: 6px">
          <span class="bcfg-label" style="margin: 0; flex-shrink: 0">字号</span>
          <select
            class="bcfg-select"
            :value="local.selectedTextStyle.fontSize || 14"
            @change="patchText('selectedTextStyle', { fontSize: Number(($event.target as HTMLSelectElement).value) })"
          >
            <option v-for="s in fontSizes" :key="s" :value="s">{{ s }}px</option>
          </select>
        </div>
        <div class="bcfg-row" style="margin-top: 6px">
          <span class="bcfg-label" style="margin: 0; flex-shrink: 0">颜色</span>
          <div class="bcfg-color">
            <input
              type="color"
              :value="local.selectedTextStyle.color || '#333333'"
              @input="patchText('selectedTextStyle', { color: ($event.target as HTMLInputElement).value })"
            />
            <span class="bcfg-color-value">{{ local.selectedTextStyle.color || '#333333' }}</span>
          </div>
        </div>
      </template>
    </div>

    <!-- 指示器颜色 -->
    <div class="bcfg-field">
      <label class="bcfg-label">指示器颜色</label>
      <div class="bcfg-color">
        <input
          type="color"
          :value="local.indicatorColor || '#409eff'"
          @input="patch({ indicatorColor: ($event.target as HTMLInputElement).value })"
        />
        <span class="bcfg-color-value">{{ local.indicatorColor || '#409eff' }}</span>
      </div>
    </div>
  </div>
</template>
