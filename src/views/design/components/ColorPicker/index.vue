<script lang="ts" setup>
import { computed, onMounted, ref, watch } from 'vue';
import { ElMessage } from 'element-plus';
import { debounce } from 'lodash-es';
import type { ColorFormats } from 'tinycolor2';
import tinycolor from 'tinycolor2';
// 20260822-性能优化：移除了顶层的 import { toCanvas } from 'html-to-image'。
// 取色器（吸管）是低频交互，原静态引入让设计器 ColorPicker 所在 chunk 无条件携带该库；
// 改为在 customEyeDropper 内部动态加载（见下方）。

import { useTemplatesStore } from '@/views/design/store';
import Alpha from './Alpha.vue';
import Checkboard from './Checkboard.vue';
import Hue from './Hue.vue';
import Saturation from './Saturation.vue';
import EditableInput from './EditableInput.vue';
// 20260109-阙尧锝?引入templatesStore，用于持久化最近使用的颜色

const props = defineProps({
  modelValue: {
    type: String,
    default: '#e86b99'
  }
});

const emit = defineEmits<{
  (event: 'update:modelValue', payload: string): void;
}>();

// 20260109-阙尧锝?移除localStorage，改用后端存储// const RECENT_COLORS = 'RECENT_COLORS'

// 20260109-阙尧?获取templatesStore实例（延迟到 onMounted 以避免 Pinia 未就绪时调用）
// eslint-disable-next-line prefer-const
let templatesStore: ReturnType<typeof useTemplatesStore>;

const presetColorConfig = [
  ['#7f7f7f', '#f2f2f2'],
  ['#0d0d0d', '#808080'],
  ['#1c1a10', '#ddd8c3'],
  ['#0e243d', '#c6d9f0'],
  ['#233f5e', '#dae5f0'],
  ['#632623', '#f2dbdb'],
  ['#4d602c', '#eaf1de'],
  ['#3f3150', '#e6e0ec'],
  ['#1e5867', '#d9eef3'],
  ['#99490f', '#fee9da']
];

const gradient = (startColor: string, endColor: string, step: number) => {
  const _startColor = tinycolor(startColor).toRgb();
  const _endColor = tinycolor(endColor).toRgb();

  const rStep = (_endColor.r - _startColor.r) / step;
  const gStep = (_endColor.g - _startColor.g) / step;
  const bStep = (_endColor.b - _startColor.b) / step;
  const gradientColorArr = [];

  for (let i = 0; i < step; i++) {
    const gradientColor = tinycolor({
      r: _startColor.r + rStep * i,
      g: _startColor.g + gStep * i,
      b: _startColor.b + bStep * i
    }).toRgbString();
    gradientColorArr.push(gradientColor);
  }
  return gradientColorArr;
};

const getPresetColors = () => {
  const presetColors = [];
  for (const color of presetColorConfig) {
    presetColors.push(gradient(color[1], color[0], 5));
  }
  return presetColors;
};

const themeColors = [
  '#000000',
  '#ffffff',
  '#eeece1',
  '#1e497b',
  '#4e81bb',
  '#e2534d',
  '#9aba60',
  '#8165a0',
  '#47acc5',
  '#f9974c'
];
const standardColors = [
  '#c21401',
  '#ff1e02',
  '#ffc12a',
  '#ffff3a',
  '#90cf5b',
  '#00af57',
  '#00afee',
  '#0071be',
  '#00215f',
  '#72349d'
];

const hue = ref(-1);
const recentColors = ref<string[]>([]);

const color = computed({
  get() {
    return tinycolor(props.modelValue).toRgb();
  },
  set(rgba: ColorFormats.RGBA) {
    const rgbaString = `rgba(${[rgba.r, rgba.g, rgba.b, rgba.a].join(',')})`;
    emit('update:modelValue', rgbaString);
  }
});

const presetColors = getPresetColors();

const currentColor = computed(() => {
  return `rgba(${[color.value.r, color.value.g, color.value.b, color.value.a].join(',')})`;
});

const selectPresetColor = (colorString: string) => {
  hue.value = tinycolor(colorString).toHsl().h;
  emit('update:modelValue', colorString);
};

// 20260109-阙尧锝?每次选择预置颜色时，需要将该颜色加到最近使用列表中，并保存到后端
const updateRecentColorsCache = debounce(
  function () {
    const _color = tinycolor(color.value).toRgbString();
    if (!recentColors.value.includes(_color)) {
      recentColors.value = [_color, ...recentColors.value];

      const maxLength = 10;
      if (recentColors.value.length > maxLength) {
        recentColors.value = recentColors.value.slice(0, maxLength);
      }
    }
  },
  300,
  { trailing: true }
);

// 20260109-阙尧锝?从后端加载最近使用的颜色
onMounted(() => {
  templatesStore = useTemplatesStore();
  const recentColorsCache = templatesStore.getRecentColors();
  if (recentColorsCache && recentColorsCache.length > 0) {
    recentColors.value = recentColorsCache;
  }
});

// 20260109-阙尧锝?监听颜色变化，保存到后端
watch(recentColors, () => {
  templatesStore.updateRecentColors(recentColors.value);
});

const changeColor = (value: ColorFormats.RGBA | ColorFormats.HSLA | ColorFormats.HSVA) => {
  if ('h' in value) {
    hue.value = value.h;
    color.value = tinycolor(value).toRgb();
  } else {
    hue.value = tinycolor(value).toHsl().h;
    color.value = value;
  }

  updateRecentColorsCache();
};

// 打开取色器
// 检查环境是否支持原生取色器，支持则使用原生取色器，否则使用自定义取色器
const openEyeDropper = () => {
  const isSupportedEyeDropper = 'EyeDropper' in window;

  if (isSupportedEyeDropper) browserEyeDropper();
  else customEyeDropper();
};

// 原生取色器
const browserEyeDropper = () => {
  ElMessage({
    type: 'success',
    message: '按 ESC 键关闭取色器'
  });

  // eslint-disable-next-line
  const eyeDropper = new (window as any).EyeDropper()
  eyeDropper
    .open()
    .then((result: { sRGBHex: string }) => {
      const tColor = tinycolor(result.sRGBHex);
      hue.value = tColor.toHsl().h;
      color.value = tColor.toRgb();

      updateRecentColorsCache();
    })
    .catch(() => {
      ElMessage({
        type: 'success',
        message: '关闭取色器'
      });
    });
};

// 基于 Canvas 的自定义取色器
const customEyeDropper = () => {
  const targetRef: HTMLElement | null = document.querySelector('.canvas');
  if (!targetRef) return;

  const maskRef = document.createElement('div');
  maskRef.style.cssText = 'position: fixed; top: 0; left: 0; bottom: 0; right: 0; z-index: 9999; cursor: wait;';
  document.body.appendChild(maskRef);

  const colorBlockRef = document.createElement('div');
  colorBlockRef.style.cssText =
    'position: absolute; top: -100px; left: -100px; width: 16px; height: 16px; border: 1px solid #000; z-index: 999';
  maskRef.appendChild(colorBlockRef);

  const { left, top, width, height } = targetRef.getBoundingClientRect();

  const filter = (node: HTMLElement) => {
    if (node.tagName && node.tagName.toUpperCase() === 'FOREIGNOBJECT') return false;
    if (node.classList && node.classList.contains('operate')) return false;
    return true;
  };

  // 20260822-性能优化：html-to-image 按需加载 —— 仅在用户真正点击吸管取色时才下载该库，
  // 加载完成后进入原有的 toCanvas(...).then(...) 逻辑（后续链保持不变）
  import('html-to-image')
    .then(({ toCanvas }) =>
      toCanvas(targetRef, {
        filter,
        fontEmbedCSS: '',
        width,
        height,
        canvasWidth: width,
        canvasHeight: height,
        pixelRatio: 1
      })
    )
    .then(canvasRef => {
      canvasRef.style.cssText = `position: absolute; top: ${top}px; left: ${left}px; cursor: crosshair;`;
      maskRef.style.cursor = 'default';
      maskRef.appendChild(canvasRef);

      const ctx = canvasRef.getContext('2d');
      if (!ctx) return;

      let currentColor = '';
      const handleMousemove = (e: MouseEvent) => {
        const x = e.x;
        const y = e.y;

        const mouseX = x - left;
        const mouseY = y - top;

        const [r, g, b, a] = ctx.getImageData(mouseX, mouseY, 1, 1).data;
        currentColor = `rgba(${r}, ${g}, ${b}, ${(a / 255).toFixed(2)})`;

        colorBlockRef.style.left = `${x + 10}px`;
        colorBlockRef.style.top = `${y + 10}px`;
        colorBlockRef.style.backgroundColor = currentColor;
      };
      const handleMouseleave = () => {
        currentColor = '';
        colorBlockRef.style.left = '-100px';
        colorBlockRef.style.top = '-100px';
        colorBlockRef.style.backgroundColor = '';
      };
      const handleMousedown = (e: MouseEvent) => {
        if (currentColor && e.button === 0) {
          const tColor = tinycolor(currentColor);
          hue.value = tColor.toHsl().h;
          color.value = tColor.toRgb();

          updateRecentColorsCache();
        }
        document.body.removeChild(maskRef);

        canvasRef.removeEventListener('mousemove', handleMousemove);
        canvasRef.removeEventListener('mouseleave', handleMouseleave);
        window.removeEventListener('mousedown', handleMousedown);
      };

      canvasRef.addEventListener('mousemove', handleMousemove);
      canvasRef.addEventListener('mouseleave', handleMouseleave);
      window.addEventListener('mousedown', handleMousedown);
    })
    .catch(() => {
      ElMessage({
        type: 'error',
        message: '取色器初始化失败'
      });
      document.body.removeChild(maskRef);
    });
};
</script>

<template>
  <div class="color-picker">
    <div class="picker-saturation-wrap">
      <Saturation :value="color" :hue="hue" @colorChange="value => changeColor(value)" />
    </div>
    <div class="picker-controls">
      <div class="picker-color-wrap">
        <div class="picker-current-color" :style="{ background: currentColor }"></div>
        <Checkboard />
      </div>
      <div class="picker-sliders">
        <div class="picker-hue-wrap">
          <Hue :value="color" :hue="hue" @colorChange="value => changeColor(value)" />
        </div>
        <div class="picker-alpha-wrap">
          <Alpha :value="color" @colorChange="value => changeColor(value)" />
        </div>
      </div>
    </div>

    <div class="picker-field">
      <EditableInput class="input" :value="color" @colorChange="value => changeColor(value)" />
      <div
        class="straw"
        role="button"
        tabindex="0"
        @click="openEyeDropper()"
        @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
        @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
      >
        <IconNeedle />
      </div>
    </div>

    <div class="picker-presets">
      <div
        v-for="c in themeColors"
        :key="c"
        class="picker-presets-color"
        :style="{ background: c }"
        role="button"
        tabindex="0"
        @click="selectPresetColor(c)"
        @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
        @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
      ></div>
    </div>

    <div class="picker-gradient-presets">
      <div v-for="(col, index) in presetColors" :key="index" class="picker-gradient-col">
        <div
          v-for="c in col"
          :key="c"
          class="picker-gradient-color"
          :style="{ background: c }"
          role="button"
          tabindex="0"
          @click="selectPresetColor(c)"
          @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
          @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
        ></div>
      </div>
    </div>

    <div class="picker-presets">
      <div
        v-for="c in standardColors"
        :key="c"
        class="picker-presets-color"
        :style="{ background: c }"
        role="button"
        tabindex="0"
        @click="selectPresetColor(c)"
        @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
        @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
      ></div>
    </div>

    <div v-if="recentColors.length" class="recent-colors-title">最近使用：</div>
    <div class="picker-presets">
      <div
        v-for="c in recentColors"
        :key="c"
        class="picker-presets-color alpha"
        role="button"
        tabindex="0"
        @click="selectPresetColor(c)"
        @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
        @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
      >
        <div class="picker-presets-color-content" :style="{ background: c }"></div>
      </div>
    </div>
  </div>
</template>

<style lang="scss" scoped>
.color-picker {
  position: relative;
  width: 240px;
  background: #fff;
  user-select: none;
  margin-bottom: -10px;
}
.picker-saturation-wrap {
  width: 100%;
  padding-bottom: 50%;
  position: relative;
  overflow: hidden;
}
.picker-controls {
  display: flex;
}
.picker-sliders {
  padding: 4px 0;
  flex: 1;
}
.picker-hue-wrap {
  position: relative;
  height: 10px;
}
.picker-alpha-wrap {
  position: relative;
  height: 10px;
  margin-top: 4px;
  overflow: hidden;
}
.picker-color-wrap {
  width: 24px;
  height: 24px;
  position: relative;
  margin-top: 4px;
  margin-right: 4px;
  outline: 1px dashed rgba($color: #666, $alpha: 0.12);

  .checkerboard {
    background-size: auto;
  }
}
.picker-current-color {
  @include absolute-0();

  z-index: 2;
}

.picker-field {
  display: flex;
  margin-bottom: 8px;

  .straw {
    width: 24px;
    height: 24px;
    margin-top: 4px;
    margin-left: 4px;
    display: flex;
    justify-content: flex-end;
    align-items: center;
    font-size: 20px;
    cursor: pointer;
  }
  .input {
    flex: 1;
  }
}

.picker-presets {
  @include flex-grid-layout();
}
.picker-presets-color {
  @include flex-grid-layout-children(10, 7%);

  height: 0;
  padding-bottom: 7%;
  flex-shrink: 0;
  position: relative;
  cursor: pointer;

  &.alpha {
    background-image: url(data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAABAAAAAQCAYAAAAf8/9hAAAAAXNSR0IArs4c6QAAADBJREFUOE9jfPbs2X8GPEBSUhKfNAPjqAHDIgz+//+PNx08f/4cfzoYNYCBceiHAQC5flV5JzgrxQAAAABJRU5ErkJggg==);
  }
}
.picker-presets-color-content {
  @include absolute-0();
}
.picker-gradient-presets {
  @include flex-grid-layout();
}
.picker-gradient-col {
  @include flex-grid-layout-children(10, 7%);

  display: flex;
  flex-direction: column;
}
.picker-gradient-color {
  width: 100%;
  height: 16px;
  position: relative;
  cursor: pointer;
}

.recent-colors-title {
  font-size: 12px;
  margin-bottom: 4px;
}
</style>
