<script setup lang="ts">
/**
 * 底栏画布尺寸：预设 + 自定义；键盘漫游；同尺寸不打接口。
 *
 * 依赖：stores/document、repository、core/canvasPresets、useFloatingMenu、stores/prefs
 * 被依赖：editor/index.vue
 * 20260918-chenweihua
 */

import { computed, nextTick, ref, watch } from 'vue';
import { storeToRefs } from 'pinia';
import { CANVAS_SIZE_PRESETS, clampCanvasSide, matchCanvasPreset } from '../core/canvasPresets';
import { toMessage } from '../core/message';
import { useFloatingMenu, useMenuRoaming } from '../composables/useFloatingMenu';
import { studioRepository } from '../repository';
import { useDocumentStore, usePrefsStore } from '../stores';

defineOptions({ name: 'StudioStatusCanvasSize' });

const MENU_ID = 'studio-canvas-size-menu';

const documentStore = useDocumentStore();
const prefs = usePrefsStore();
const { resolvedTheme } = storeToRefs(prefs);

const open = ref(false);
const customMode = ref(false);
const saving = ref(false);
const errorText = ref('');
const btnRef = ref<HTMLButtonElement | null>(null);
const panelRef = ref<HTMLElement | null>(null);
const widthInput = ref('');
const heightInput = ref('');
const activeIndex = ref(0);

/**
 * 优先当前画布尺寸，与 setCanvasSize 写入一致。
 * 必须显式读 version：doc 是 shallowRef，markStruct 只把文档对象换新，
 * currentCanvas 重算后取出的仍是同一个画布对象，Vue 按 Object.is 判定「值没变」，
 * 不会通知下游 —— 改完画布尺寸底栏还显示旧值，看着就像没保存成功。20260930-chenweihua
 */
const width = computed(() => {
  void documentStore.version;
  return documentStore.currentCanvas?.width ?? documentStore.doc?.width ?? 0;
});
const height = computed(() => {
  void documentStore.version;
  return documentStore.currentCanvas?.height ?? documentStore.doc?.height ?? 0;
});
const label = computed(() => `${width.value} × ${height.value}`);
const activePresetId = computed(() => matchCanvasPreset(width.value, height.value)?.id ?? null);

/** 预设条数 + 「自定义」一项 */
const menuCount = computed(() => (customMode.value ? 0 : CANVAS_SIZE_PRESETS.length + 1));
const activeDescendant = computed(() =>
  open.value && !customMode.value ? `${MENU_ID}-${activeIndex.value}` : undefined
);

const {
  panelStyle,
  place,
  close: closeMenu
} = useFloatingMenu({
  open,
  anchorRef: btnRef,
  panelRef,
  align: 'start',
  focusOnOpen: true,
  onClose: () => {
    customMode.value = false;
    errorText.value = '';
  }
});

const { onPanelKeydown } = useMenuRoaming({
  open,
  count: menuCount,
  activeIndex,
  isDisabled: () => saving.value,
  onSelect: index => {
    if (customMode.value || saving.value) return;
    if (index >= 0 && index < CANVAS_SIZE_PRESETS.length) {
      pickPreset(CANVAS_SIZE_PRESETS[index]);
      return;
    }
    openCustom();
  },
  panelRef,
  itemIdPrefix: MENU_ID
});

function close() {
  closeMenu();
}

function toggle() {
  if (open.value) close();
  else {
    open.value = true;
    customMode.value = false;
    errorText.value = '';
  }
}

async function persistSize(nextW: number, nextH: number) {
  const doc = documentStore.doc;
  const canvas = documentStore.currentCanvas;
  if (!doc || !canvas) return;
  const w = clampCanvasSide(nextW);
  const h = clampCanvasSide(nextH);
  // 同尺寸：关菜单即可，禁止空转乐观锁
  if (w === width.value && h === height.value) {
    close();
    return;
  }
  const revision = documentStore.canvasRevisions[canvas.id];
  if (revision === undefined) {
    errorText.value = '缺少画布版本号，请刷新后重试';
    return;
  }
  const prevW = width.value;
  const prevH = height.value;
  documentStore.setCanvasSize(w, h);
  saving.value = true;
  errorText.value = '';
  try {
    // SB-02：尺寸落在画布实体，不再写项目级 canvasWidth/Height
    const nextRevision = await studioRepository.updateCanvas({
      id: canvas.id,
      revision,
      width: w,
      height: h
    });
    documentStore.setCanvasRevision(canvas.id, nextRevision);
    close();
  } catch (error) {
    documentStore.setCanvasSize(prevW, prevH);
    errorText.value = toMessage(error, '画布尺寸保存失败');
  } finally {
    saving.value = false;
  }
}

function pickPreset(preset: (typeof CANVAS_SIZE_PRESETS)[number]) {
  if (saving.value) return;
  persistSize(preset.width, preset.height).catch(() => undefined);
}

function openCustom() {
  customMode.value = true;
  widthInput.value = String(width.value);
  heightInput.value = String(height.value);
  nextTick(() => {
    place();
    panelRef.value?.querySelector<HTMLInputElement>('input')?.focus();
  }).catch(() => undefined);
}

function applyCustom() {
  if (saving.value) return;
  const w = Number(widthInput.value);
  const h = Number(heightInput.value);
  if (!Number.isFinite(w) || !Number.isFinite(h)) {
    errorText.value = '请输入有效数字';
    return;
  }
  persistSize(w, h).catch(() => undefined);
}

function swapCustom() {
  const a = widthInput.value;
  widthInput.value = heightInput.value;
  heightInput.value = a;
}

watch(customMode, () => {
  if (open.value) nextTick(place).catch(() => undefined);
});
</script>

<template>
  <div class="studio-status-canvas">
    <button
      ref="btnRef"
      type="button"
      class="studio-statusbar__slot studio-status-canvas__trigger"
      :title="open ? '关闭画布尺寸' : '画布尺寸'"
      :aria-expanded="open"
      aria-haspopup="menu"
      :aria-controls="MENU_ID"
      @click.stop="toggle"
    >
      <span class="studio-status-canvas__icon i-lucide-frame" aria-hidden="true" />
      <span>画布 {{ label }}</span>
      <span class="studio-status-canvas__caret i-lucide-chevron-up" :class="{ 'is-open': open }" />
    </button>

    <Teleport to="body">
      <div
        v-if="open"
        :id="MENU_ID"
        ref="panelRef"
        class="studio-status-pop"
        :data-theme="resolvedTheme"
        :style="panelStyle"
        role="menu"
        tabindex="0"
        aria-label="画布尺寸"
        :aria-activedescendant="activeDescendant"
        @keydown="onPanelKeydown"
      >
        <template v-if="!customMode">
          <button
            v-for="(preset, index) in CANVAS_SIZE_PRESETS"
            :id="`${MENU_ID}-${index}`"
            :key="preset.id"
            type="button"
            class="studio-status-pop__item"
            role="menuitem"
            tabindex="-1"
            :class="{ 'is-active': index === activeIndex }"
            :aria-pressed="index === activeIndex"
            :aria-current="preset.id === activePresetId ? 'true' : undefined"
            :disabled="saving"
            @mouseenter="activeIndex = index"
            @click="pickPreset(preset)"
          >
            <span class="studio-status-pop__label">{{ preset.label }}</span>
            <span class="studio-status-pop__meta">{{ preset.width }} × {{ preset.height }}</span>
            <span v-if="preset.id === activePresetId" class="studio-status-pop__check i-lucide-check" />
          </button>
          <div class="studio-status-pop__sep" role="separator" />
          <button
            :id="`${MENU_ID}-${CANVAS_SIZE_PRESETS.length}`"
            type="button"
            class="studio-status-pop__item"
            role="menuitem"
            tabindex="-1"
            :class="{ 'is-active': activeIndex === CANVAS_SIZE_PRESETS.length }"
            :aria-pressed="activeIndex === CANVAS_SIZE_PRESETS.length"
            :disabled="saving"
            @mouseenter="activeIndex = CANVAS_SIZE_PRESETS.length"
            @click="openCustom"
          >
            <span class="studio-status-pop__label">自定义…</span>
          </button>
        </template>

        <div v-else class="studio-status-pop__custom" @keydown.stop>
          <div class="studio-status-pop__fields">
            <label class="studio-status-pop__field">
              <span>宽</span>
              <input
                v-model="widthInput"
                type="number"
                min="64"
                max="8192"
                aria-label="画布宽度"
                @keydown.enter.prevent="applyCustom"
              />
            </label>
            <button
              type="button"
              class="studio-status-pop__swap"
              title="交换宽高"
              aria-label="交换宽高"
              @click="swapCustom"
            >
              <span class="i-lucide-repeat-2" />
            </button>
            <label class="studio-status-pop__field">
              <span>高</span>
              <input
                v-model="heightInput"
                type="number"
                min="64"
                max="8192"
                aria-label="画布高度"
                @keydown.enter.prevent="applyCustom"
              />
            </label>
          </div>
          <div class="studio-status-pop__actions">
            <button type="button" class="studio-text-btn" :disabled="saving" @click="customMode = false">返回</button>
            <button type="button" class="studio-text-btn" :disabled="saving" @click="applyCustom">
              {{ saving ? '保存中…' : '应用' }}
            </button>
          </div>
        </div>

        <p v-if="errorText" class="studio-status-pop__error" role="alert">{{ errorText }}</p>
      </div>
    </Teleport>
  </div>
</template>
