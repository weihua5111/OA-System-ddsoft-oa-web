<script lang="ts" setup>
import { computed, onActivated, onMounted, ref, watch } from 'vue';
import { storeToRefs } from 'pinia';
import { debounce } from 'lodash-es';
import { Gradient, Pattern, util } from 'fabric';
import { useMainStore, useTemplatesStore } from '@/views/design/store';
import {
  BackgroundFillGradientMode,
  BackgroundFillGridMode,
  BackgroundFillImageMode,
  BackgroundFillMode,
  TransparentFill
} from '@/views/design/configs/background';
import { GridColorLibs } from '@/views/design/configs/colorGrid';
import { GradientColorLibs } from '@/views/design/configs/colorGradient';
import { ShadingBackgroudInit, ShadingColorLibInit, ShadingLigntColors } from '@/views/design/configs/colorShading';
import type { GradientCoords, ShadingBackground, ShadingColorLib } from '@/views/design/types/elements';
import type { BackgroundElement, CanvasElement, TextboxElement } from '@/views/design/types/canvas';
import { getRandomNum } from '@/views/design/utils/common';
import { uploadDesignAsset } from '@/views/design/api/file';
import { getColorShading } from '@/views/design/api/color';
import trianglify from '@/views/design/plugins/trianglify/trianglify';
import useCanvas from '@/views/design/views/Canvas/useCanvas';
import GridFill from './GridFill.vue';
import GradientFill from './GradientFill.vue';

const mainStore = useMainStore();
const templatesStore = useTemplatesStore();
const { canvasObject } = storeToRefs(mainStore);

// 渐变偏移
const gradientOpacity = ref(1);
const gradientRotate = ref(0);
const gradientOffsetX = ref(0);
const gradientOffsetY = ref(0);

// 20260109-新增：网格颜色优先从后端获取，不再使用localStorage
const gridColorRecent = ref<string[][]>([]);
const isGridLibData = ref(true);
const gridColorMode = ref<'interpolateLinear' | 'sparkle' | 'shadows'>('sparkle');
const gridSizeRef = ref(0.15);
const gridColorsRef = ref<string[]>(GridColorLibs[0].color);
const gridStrengthRef = ref(0.5);
const gridVarianceRef = ref(0.5);
const gridColorDialog = ref(false);

const shadingColorLibs = ref<ShadingColorLib[]>([]);
const shadingColorLib = ref<ShadingColorLib>(ShadingColorLibInit); // 底色 预定参
const shadingBackground = ref<ShadingBackground>(ShadingBackgroudInit);

// 20260109-新增：从后端获取最近使用的网格颜色
onMounted(async () => {
  const recentGrids = templatesStore.getRecentGrids();
  if (recentGrids && recentGrids.length > 0) {
    gridColorRecent.value = recentGrids;
  }
  const res = await getColorShading();
  shadingColorLibs.value = res.data;
  // 修复空检查，避免访问undefined[0]
  if (shadingColorLibs.value && shadingColorLibs.value.length > 0) {
    shadingColorLib.value = shadingColorLibs.value[0];
  }
});

// 20260109-新增：保存最近使用的网格颜色到后端
watch(
  gridColorRecent,
  () => {
    if (gridColorRecent.value && gridColorRecent.value.length > 0) {
      templatesStore.updateRecentGrids(gridColorRecent.value);
    }
  },
  { deep: true }
);

const handleElement = computed(() => {
  gradientOpacity.value = canvasObject.value?.opacity ?? 1;
  gradientRotate.value = canvasObject.value?.fill?.gradientRotate ?? 0;
  gradientOffsetX.value = (canvasObject.value?.fill?.offsetX ?? 0) / canvasObject.value?.width;
  gradientOffsetY.value = (canvasObject.value?.fill?.offsetY ?? 0) / canvasObject.value?.height;
  return canvasObject.value as CanvasElement;
});

const background = computed(() => {
  if (!handleElement.value) {
    return {
      fillType: 0,
      fill: '#fff'
    } as BackgroundElement;
  }
  if (!handleElement.value.background) {
    return {
      fillType: 0,
      fill: handleElement.value.fill,
      color: (handleElement.value as TextboxElement).color
    } as BackgroundElement;
  }
  const bg = handleElement.value.background as BackgroundElement;
  // 2026-09-14 chenweihua：只读归一化，禁止 computed 内写回
  const fillType = Number((bg as any).fillType ?? 0);
  if ((bg as any).fillType === fillType) return bg;
  return { ...bg, fillType } as BackgroundElement;
});

// 2026-09-14 chenweihua：ElSelect 数值 0 显示成「0」→ 用字符串选项匹配 label
const backgroundFillType = computed(() => String(Number(background.value?.fillType ?? 0)));

const onBackgroundFillTypeChange = (type: string | number) => {
  changeBackgroundType(Number(type));
};

// 设置背景颜色隐藏
const removeBackgroundElement = () => {
  const [canvas] = useCanvas();
  if (!canvas) return;
  canvas.set('backgroundImage', null);
  canvas.renderAll();
};

// 设置背景模式纯色，图片渐变，网格图形，
const changeBackgroundType = (type: number) => {
  // 纯色
  if (type === 0) {
    const elementBackground: BackgroundElement = {
      ...background.value,
      fillType: type,
      fill: background.value.color || '#fff'
    };
    updateBackground(elementBackground);
  }
  // 图片
  else if (type === 1) {
    const elementBackground: BackgroundElement = {
      ...background.value,
      fillType: type,
      fill: background.value.fill,
      imageURL: background.value.imageURL || '',
      imageSize: background.value.imageSize || 'cover'
    };
    updateBackground(elementBackground);
    generateImageBackground();
  }
  // 网格
  else if (type === 3) {
    const elementBackground: BackgroundElement = {
      ...background.value,
      fillType: type,
      fill: background.value.fill,
      gaidImageURL: background.value.gaidImageURL || ''
    };
    updateBackground(elementBackground);
    generateGridBackground();
  }
  // 底色
  else if (type === 4) {
    const elementBackground: BackgroundElement = {
      ...background.value,
      fillType: type,
      backgroundColor: TransparentFill,
      shadingImageURL: background.value.shadingImageURL || ''
    };
    removeBackgroundElement();
    updateBackground(elementBackground);
    generateShadingBackground();
  }
  // 渐变
  else {
    const elementBackground: BackgroundElement = {
      ...background.value,
      fillType: 2,
      gradientType: background.value.gradientType || 'linear',
      gradientColor: background.value.gradientColor || GradientColorLibs[0].colors,
      gradientName: background.value.gradientName || GradientColorLibs[0].name
    };
    updateBackground(elementBackground);
    generateGradientBackground();
  }
};

// 设置背景
const updateBackground = (props: Partial<BackgroundElement>) => {
  const [canvas] = useCanvas();
  if (!canvasObject.value) return;
  const color = props.color ? props.color : (handleElement.value as TextboxElement).color;
  const opacity = props.opacity !== undefined ? props.opacity : 1;
  // canvasObject.value.set({ fill: props.fill, color, fillType: background.value.fillType, background: { ...background.value, ...props }, opacity });
  canvas?.renderAll();
  templatesStore.modifedElement(canvasObject.value, {
    fill: props.fill,
    color,
    fillType: background.value.fillType,
    background: { ...background.value, ...props },
    opacity: opacity || 1
  });
};

// 修改上传背景
const generateImageBackground = async () => {
  const imageURL = background.value.imageURL;
  if (!imageURL) return;
  if (background.value.imageSize === 'repeat') {
    const source = await util.loadImage(imageURL);
    const elementPattern = new Pattern({ source, repeat: 'repeat' });
    updateBackground({ fill: elementPattern, imageURL });
  } else {
    const source = await util.loadImage(imageURL);
    // const { width, height } = await getImageSize(imageURL)
    if (!handleElement.value) return;
    // source.width = handleElement.value.width
    // source.height = handleElement.value.height
    // source.style.width = handleElement.value.width + 'px'
    // source.style.height = handleElement.value.height + 'px'
    // source.style.transform = 'scale(0.1)'
    const elementPattern = new Pattern({ source, repeat: 'no-repeat' });
    updateBackground({ fill: elementPattern, imageURL });
  }
};

// 上传背景图
const uploadBackgroundImage = async (files: FileList) => {
  const imageFile = files[0];
  if (!imageFile) return;
  background.value.imageURL = await uploadDesignAsset(imageFile);
  generateImageBackground();
};

// 修改背景图
const changeImageSize = () => {
  generateImageBackground();
};

// 修改渐变名称
const changeGradientName = (gradientName: string) => {
  const gradientColorLib = GradientColorLibs.filter(item => item.name === gradientName)[0];
  if (gradientColorLib) {
    background.value.gradientName = gradientName;
    updateBackground({ gradientColor: gradientColorLib.colors });
    generateGradientBackground();
  }
};

// 修改渐变类型
const changeGradientType = () => {
  updateBackground({ gradientType: background.value.gradientType });
  generateGradientBackground();
};

// 修改渐变颜色
const updateGradientBackground = (index: number, color: string) => {
  const gradientBackgroundColor = background.value.gradientColor;
  if (gradientBackgroundColor) {
    gradientBackgroundColor[index].color = color;
    updateBackground({ gradientColor: gradientBackgroundColor });
    generateGradientBackground();
  }
};

// 计算渐变角度后的位置
const rotateRectangle = (width: number, height: number, gradientRotate: number) => {
  const proportion = (gradientRotate % 180) / 180;
  let x1 = width * proportion;
  let x2 = width - x1;
  const y1 = gradientRotate <= 180 ? 0 : height;
  const y2 = height - y1;
  if (gradientRotate >= 180) {
    [x2, x1] = [x1, x2];
  }
  // 返回旋转后的坐标
  return { x1, y1, x2, y2 };
};

// 生成渐变背景
const generateGradientBackground = () => {
  if (!handleElement.value) return;
  const width = handleElement.value.width;
  const height = handleElement.value.height;
  let coords: GradientCoords = { x1: 0, y1: 0, x2: width, y2: 0 };
  if (background.value.gradientType !== 'linear') {
    coords = { r1: 0, r2: height / 2, x1: width / 2, y1: height / 2, x2: width / 2, y2: height / 2 };
  } else {
    coords = rotateRectangle(width, height, gradientRotate.value);
  }
  const rotateCos = Math.cos((gradientRotate.value * Math.PI) / 180.0);
  const rotateSin = Math.sin((gradientRotate.value * Math.PI) / 180.0);
  const gradient = new Gradient({
    type: background.value.gradientType,
    colorStops: background.value.gradientColor || GradientColorLibs[0].colors,
    coords,
    offsetX: gradientOffsetX.value * width,
    offsetY: gradientOffsetY.value * height,
    gradientUnits: 'pixels',
    gradientTransform: [rotateCos, rotateSin, -1 * rotateSin, rotateCos, 0, 0]
  });
  gradient.gradientRotate = gradientRotate.value;

  updateBackground({ fill: gradient, opacity: gradientOpacity.value });
};

// 更新缓存保存最大的网格
const updateGridColorRecentCache = debounce(
  function () {
    const maxLength = 10;
    if (gridColorRecent.value.length > maxLength) {
      gridColorRecent.value = gridColorRecent.value.slice(0, maxLength) as [string[]];
    }
  },
  300,
  { trailing: true }
);

// 修改网格图片强度
const changeGridStrength = (value: number) => {
  gridStrengthRef.value = value;
  generateGridBackground();
};
// 修改网格图片差异
const changeGridVariance = (value: number) => {
  gridVarianceRef.value = value;
  generateGridBackground();
};
// 修改网格图片尺寸
const changeGridSize = (value: number) => {
  gridSizeRef.value = value;
  generateGridBackground();
};

// 随机数字生成网格
const generateGridBackgroundRandom = () => {
  gridStrengthRef.value = Math.floor(getRandomNum(0, 1) * 100) / 100;
  gridVarianceRef.value = Math.floor(getRandomNum(0, 1) * 100) / 100;
  gridSizeRef.value = Math.floor(getRandomNum(0, 0.25) * 100) / 100;
  generateGridBackground();
};

// 随机颜色生成网格
const generateGridBackgroundRandColor = () => {
  generateGridBackground('random');
};

// 显示网格自定义
const showGridColorSelf = () => {
  gridColorDialog.value = true;
};
// 隐藏网格自定义
const hideGridColorSelf = () => {
  gridColorDialog.value = false;
};

// 保存网格自定义
const saveGridColorSelf = (colors: string[]) => {
  gridColorRecent.value.unshift(colors);
  updateGridColorRecentCache();
};

// 选择网格图片颜色
const changeGridColor = (colors: string[]) => {
  gridColorsRef.value = colors;
  generateGridBackground();
};

// 选择网格颜色模式
const changeGridColorMode = (mode: 'interpolateLinear' | 'sparkle' | 'shadows') => {
  gridColorMode.value = mode;
  generateGridBackground();
};

// 获取网格图片颜色模式
const getGridColorFunction = () => {
  if (gridColorMode.value === 'interpolateLinear') {
    return trianglify.colorFunctions.interpolateLinear(gridStrengthRef.value);
  } else if (gridColorMode.value === 'sparkle') {
    return trianglify.colorFunctions.sparkle(gridStrengthRef.value);
  } else if (gridColorMode.value === 'shadows') {
    return trianglify.colorFunctions.shadows(gridStrengthRef.value);
  }
  return trianglify.colorFunctions.sparkle(gridStrengthRef.value);
};

// 生成网格图片
const generateGridBackground = async (status?: string) => {
  if (!handleElement.value) return;
  const width = handleElement.value.width;
  const height = handleElement.value.height;
  const gridColors =
    gridColorsRef.value && gridColorsRef.value.length > 0 && status !== 'random' ? gridColorsRef.value : 'random';

  const defaultOptions = {
    width,
    height,
    cellSize: gridSizeRef.value * width,
    variance: gridVarianceRef.value,
    seed: null,
    xColors: gridColors,
    yColors: 'match',
    fill: true,
    palette: trianglify.utils.colorbrewer,
    colorSpace: 'lab',
    colorFunction: getGridColorFunction(),
    strokeWidth: 0,
    points: null
  };
  const trianglifier = trianglify(defaultOptions);
  const canvas = document.createElement('canvas');
  const canvasBackground = trianglifier.toCanvas(canvas, {});
  const dataURL = canvasBackground.toDataURL('image/svg');
  const source = await util.loadImage(dataURL);
  const elementPattern = new Pattern({ source, repeat: 'repeat' });
  updateBackground({ fill: elementPattern, gaidImageURL: dataURL });
};

// 底色样式读取
const shadingSvgPattern = (width: number, height: number, path: string, mode: string) => {
  let strokeGroup = '';
  for (let i = 0; i < path.split('~').length; i++) {
    const svgColor = ShadingLigntColors[i + 1];
    let strokeFill = `stroke-width='1' stroke='${svgColor}' fill='none'`;
    if (mode === 'fill') strokeFill = `stroke='none' fill='${svgColor}'`;
    strokeGroup += path.split('~')[i].replace('/>', ` ${strokeFill}/>`);
  }
  const patternData =
    `<svg width='100%' height='100%' xmlns='http://www.w3.org/2000/svg'><defs>` +
    `<pattern id='a' patternUnits='userSpaceOnUse' width='${width}' height='${height}'><rect x='0' y='0' width='${
      width
    }' height='${height}' fill='${ShadingLigntColors[0]}'/>${
      strokeGroup
    }</pattern></defs><rect width='100%' height='100%' fill='url(%23a)'/></svg>`;
  const svgShading = `data:image/svg+xml;base64,${btoa(patternData)}`;
  return svgShading;
};

// 多重画底线
const multiStroke = (
  index: number,
  vHeight: number,
  maxColors: number,
  mode: string,
  path: string,
  item: ShadingBackground
) => {
  const colors = item.colors;
  const colorCounts = item.colorCounts;
  const join = item.join;
  const spacing = item.spacing;
  const stroke = item.stroke;
  let defColor = colors[index + 1];
  let joinMode = '';
  let strokeFill = '';
  if (vHeight === 0 && maxColors > 2) {
    if (colorCounts === 3 && maxColors === 4 && index === 2) defColor = colors[1];
    else if (colorCounts === 4 && maxColors === 5 && index === 3) defColor = colors[1];
    else if (colorCounts === 3 && maxColors === 5 && index === 3) defColor = colors[1];
    else if (colorCounts === 3 && maxColors === 5 && index === 2) defColor = colors[1];
    else if (colorCounts === 2) defColor = colors[1];
  }
  if (mode === 'stroke-join') {
    strokeFill = ` stroke='${defColor}' fill='none'`;
    joinMode = join === 2 ? "stroke-linejoin='round' stroke-linecap='round' " : "stroke-linecap='square' ";
  } else if (mode === 'stroke') {
    strokeFill = ` stroke='${defColor}' fill='none'`;
  } else {
    strokeFill = ` stroke='none' fill='${defColor}'`;
  }
  return path
    .split('~')
    [index].replace(
      '/>',
      ` transform='translate(${spacing[0] / 2},0)' ${joinMode}stroke-width='${stroke}'${strokeFill}/>`
    )
    .replace("transform='translate(0,0)' ", ' ');
};

// 底色样式背景生成
const generateShadingBackground = async () => {
  if (!handleElement.value || !shadingColorLib.value) return;
  const item = shadingColorLib.value;
  const maxColors = item.path.split('~').length + 1;
  const width = item.width;
  const height = item.height;
  const vHeight = item.vHeight;
  const path = item.path;
  const mode = item.mode;
  const svgWidth = width + shadingBackground.value.spacing[0];
  const svgHeight =
    height - vHeight * (maxColors - shadingBackground.value.colorCounts) + shadingBackground.value.spacing[1];
  const imageWidth = handleElement.value.width;
  const imageHeight = handleElement.value.height;
  let strokeGroup = '';
  for (let i = 0; i < maxColors - 1; i++) {
    strokeGroup += multiStroke(i, vHeight, maxColors, mode, path, shadingBackground.value);
  }
  const translateX = shadingBackground.value.scale * shadingBackground.value.moveLeft;
  const translateY = shadingBackground.value.scale * shadingBackground.value.moveTop;
  const svg = `
    <svg id='patternId' width='${imageWidth}' height='${imageHeight}' xmlns='http://www.w3.org/2000/svg'>
      <defs>
        <pattern id='a' patternUnits='userSpaceOnUse' 
          width='${svgWidth}' 
          height='${svgHeight}'
          patternTransform='scale(${shadingBackground.value.scale}) rotate(${shadingBackground.value.angle})'
        >
          <rect x='0' y='0' width='100%' height='100%' fill='${shadingBackground.value.colors[0]}'/>
          ${strokeGroup}
        </pattern>
      </defs>
      <rect x="0" y="0" width='${imageWidth}' height='${imageHeight}' transform='translate(${translateX},${translateY})' fill='url(%23a)' />
    </svg>
  `;
  const imageURL = `data:image/svg+xml;base64,${btoa(svg)}`;
  const source = await util.loadImage(imageURL);
  const elementPattern = new Pattern({ source, repeat: 'no-repeat' });
  updateBackground({ shadingImageURL: imageURL, fill: elementPattern });
};

// // 选择底色填充
const changeShadingElement = (item: ShadingColorLib) => {
  shadingColorLib.value = item;
  shadingBackground.value.colorCounts = item.colors;
  generateShadingBackground();
};

// 修改底色缩放
const changeShadingZoom = (value: number) => {
  shadingBackground.value.scale = value;
  generateShadingBackground();
};
// 修改底色水平位置
const changeShadingHorizontal = (value: number) => {
  shadingBackground.value.moveLeft = value;
  generateShadingBackground();
};
// 修改底色垂直位置
const changeShadingVertical = (value: number) => {
  shadingBackground.value.moveTop = value;
  generateShadingBackground();
};
// 修改底色线条粗细
const changeShadingStroke = (value: number) => {
  shadingBackground.value.stroke = value;
  generateShadingBackground();
};
// 修改底色水平间隔
const changeShadingHSpacing = (value: number) => {
  shadingBackground.value.spacing[0] = value;
  generateShadingBackground();
};
// 修改底色垂直间隔
const changeShadingVSpacing = (value: number) => {
  shadingBackground.value.spacing[1] = value;
  generateShadingBackground();
};
// 修改底色填充时旋转角度
const changeShadingAngle = (value: number) => {
  shadingBackground.value.angle = value;
  generateShadingBackground();
};
// 修改底色填充颜色数量
const changeShadingColors = (value: number) => {
  shadingBackground.value.colorCounts = value;
  generateShadingBackground();
};
// 随机底色填充形状
const generateShadingBackgroundRandom = () => {
  const item = shadingColorLibs.value[Math.floor(getRandomNum(0, shadingColorLibs.value.length - 1))];
  shadingColorLib.value = item;
  if (item.colors) shadingBackground.value.colorCounts = item.colors;
  generateShadingBackground();
};
</script>

<template>
  <div class="background-content">
    <!-- 避免 el-col 被压缩改为 flex 双列等宽 + 颜色/图选择器原布局 -->
    <div class="row fill-toolbar-row">
      <div class="fill-toolbar-cell">
        <ElSelect
          :model-value="backgroundFillType"
          size="small"
          class="fill-toolbar-select"
          @change="onBackgroundFillTypeChange"
        >
          <ElOption
            v-for="item in BackgroundFillMode"
            :key="item.id"
            :label="item.name"
            :value="String(item.id)"
          ></ElOption>
        </ElSelect>
      </div>

      <div class="fill-toolbar-cell fill-toolbar-cell--right">
        <template v-if="background.fillType === 0">
          <ElPopover trigger="click" placement="bottom" :width="265">
            <template #reference>
              <ColorButton :color="background.fill || '#fff'" />
            </template>
            <ColorPicker
              :model-value="background.fill"
              @update:modelValue="(color: string) => updateBackground({ color: color, fill: color })"
            />
          </ElPopover>
        </template>

        <ElSelect
          v-else-if="background.fillType === 1"
          v-model="background.imageSize"
          size="small"
          class="fill-toolbar-select"
          @change="changeImageSize"
        >
          <ElOption
            v-for="item in BackgroundFillImageMode"
            :key="item.id"
            :label="item.name"
            :value="item.id"
          ></ElOption>
        </ElSelect>

        <ElSelect
          v-else-if="background.fillType === 2"
          v-model="background.gradientType"
          size="small"
          class="fill-toolbar-select"
          @change="changeGradientType"
        >
          <ElOption
            v-for="item in BackgroundFillGradientMode"
            :key="item.id"
            :value="item.value"
            :label="item.name"
          ></ElOption>
        </ElSelect>

        <ElSelect
          v-else-if="background.fillType === 3"
          v-model="gridColorMode"
          size="small"
          class="fill-toolbar-select"
          @change="changeGridColorMode"
        >
          <ElOption
            v-for="item in BackgroundFillGridMode"
            :key="item.id"
            :label="item.name"
            :value="item.value"
          ></ElOption>
        </ElSelect>

        <ElButton
          v-else-if="background.fillType === 4"
          class="full-row"
          size="small"
          @click="generateShadingBackgroundRandom"
        >
          {{ $t('style.randomShape') }}
        </ElButton>
      </div>
    </div>

    <!-- 图片填充 -->
    <div v-if="background.fillType === 1">
      <FileInput class="mb-10" @change="(files: FileList) => uploadBackgroundImage(files)">
        <div class="background-image">
          <div class="content" :style="{ backgroundImage: `url(${background.imageURL})` }">
            <IconPlus />
          </div>
        </div>
      </FileInput>
    </div>

    <!-- 渐变填充 -->
    <div v-if="background.fillType === 2">
      <div class="background-gradient-body">
        <div
          v-for="(item, nameIndex) in GradientColorLibs"
          :key="nameIndex"
          class="gradient-content"
          :value="item.name"
          role="button"
          tabindex="0"
          @click.stop="changeGradientName(item.name)"
          @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
          @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
        >
          <GradientFill :name="item.name" :type="background.gradientType" :colors="item.colors"></GradientFill>
        </div>
      </div>
      <ElRow>
        <ElCol :span="7" class="slider-name">{{ $t('style.opacity') }}：</ElCol>
        <ElCol :span="13">
          <ElSlider
            v-model="gradientOpacity"
            class="common-slider"
            :min="0"
            :max="1"
            :step="0.01"
            @change="generateGradientBackground"
          />
        </ElCol>
        <ElCol :span="4" class="slider-num">{{ gradientOpacity }}</ElCol>
      </ElRow>
      <ElRow v-if="background.gradientType === 'linear'">
        <ElCol :span="7" class="slider-name">{{ $t('style.gradientAngle') }}：</ElCol>
        <ElCol :span="13">
          <ElSlider
            v-model="gradientRotate"
            class="common-slider"
            :min="0"
            :max="360"
            :step="1"
            @change="generateGradientBackground"
          />
        </ElCol>
        <ElCol :span="4" class="slider-num">{{ gradientRotate }}</ElCol>
      </ElRow>
      <ElRow>
        <ElCol :span="7" class="slider-name">{{ $t('style.horizontalPosition') }}：</ElCol>
        <ElCol :span="13">
          <ElSlider
            v-model="gradientOffsetX"
            class="common-slider"
            :min="0"
            :max="1"
            :step="0.01"
            @change="generateGradientBackground"
          />
        </ElCol>
        <ElCol :span="4" class="slider-num">{{ gradientOffsetX }}</ElCol>
      </ElRow>
      <ElRow>
        <ElCol :span="7" class="slider-name">{{ $t('style.verticalPosition') }}：</ElCol>
        <ElCol :span="13">
          <ElSlider
            v-model="gradientOffsetY"
            class="common-slider"
            :min="0"
            :max="1"
            :step="0.01"
            @change="generateGradientBackground"
          />
        </ElCol>
        <ElCol :span="4" class="slider-num">{{ gradientOffsetY }}</ElCol>
      </ElRow>
      <div class="row">
        <div v-for="(item, index) in background.gradientColor" :key="index" class="gradient-box">
          <ElPopover trigger="click" width="265">
            <template #reference>
              <ColorButton :color="item.color || '#fff'" />
            </template>
            <ColorPicker
              :model-value="item.color"
              @update:modelValue="(color: string) => updateGradientBackground(index, color)"
            />
          </ElPopover>
        </div>
      </div>
    </div>

    <!-- 网格填充 -->
    <div v-if="background.fillType === 3" class="mb-10">
      <ElRow>
        <ElCol :span="4" class="slider-name">{{ $t('style.strength') }}：</ElCol>
        <ElCol :span="16">
          <ElSlider
            v-model="gridStrengthRef"
            class="common-slider"
            :min="0"
            :max="1"
            :step="0.01"
            @change="changeGridStrength"
          />
        </ElCol>
        <ElCol :span="4" class="slider-num">{{ gridStrengthRef }}</ElCol>
      </ElRow>
      <ElRow>
        <ElCol :span="4" class="slider-name">{{ $t('style.variance') }}：</ElCol>
        <ElCol :span="16">
          <ElSlider
            v-model="gridVarianceRef"
            class="common-slider"
            :min="0"
            :max="1"
            :step="0.01"
            @change="changeGridVariance"
          />
        </ElCol>
        <ElCol :span="4" class="slider-num">{{ gridVarianceRef }}</ElCol>
      </ElRow>
      <ElRow class="mb-10">
        <ElCol :span="4" class="slider-name">{{ $t('style.size') }}：</ElCol>
        <ElCol :span="16">
          <ElSlider
            v-model="gridSizeRef"
            class="common-slider"
            :min="0.1"
            :max="0.25"
            :step="0.01"
            @change="changeGridSize"
          />
        </ElCol>
        <ElCol :span="4" class="slider-num">{{ gridSizeRef }}</ElCol>
      </ElRow>
      <ElRow class="mb-10">
        <ElButton class="full-row" @click="generateGridBackgroundRandom">{{ $t('style.randomGeneration') }}</ElButton>
      </ElRow>
      <ElRow class="mb-10">
        <ElRadioGroup v-model="isGridLibData" class="full-ratio">
          <ElRadioButton :value="true">{{ $t('style.colorSelect') }}</ElRadioButton>
          <ElRadioButton :value="false">{{ $t('style.customize') }}</ElRadioButton>
        </ElRadioGroup>
      </ElRow>
      <ElRow>
        <ElButton v-if="isGridLibData" class="full-row" @click="generateGridBackgroundRandColor">
          <IconShuffleOne />
        </ElButton>
        <ElButton v-else class="full-row" @click="showGridColorSelf">
          <IconPlus />
        </ElButton>
      </ElRow>
      <div v-if="isGridLibData" class="mt-10">
        <div v-for="(item, index) in GridColorLibs" :key="index" class="row color-contianer">
          <div
            v-for="color in item.color"
            :key="color"
            class="color-box"
            :style="{ backgroundColor: color }"
            role="button"
            tabindex="0"
            @click="changeGridColor(item.color)"
            @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
            @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
          ></div>
        </div>
      </div>
      <div v-else class="mt-10">
        <div
          v-for="(item, index) in gridColorRecent"
          :key="index"
          class="color-contianer"
          :class="[item.length > 0 ? 'row' : '']"
        >
          <div
            v-for="color in item"
            :key="color"
            class="color-box"
            :style="{ backgroundColor: color }"
            role="button"
            tabindex="0"
            @click="changeGridColor(item)"
            @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
            @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
          ></div>
        </div>
      </div>
    </div>

    <!-- 底色填充 -->
    <div v-if="background.fillType === 4" class="mb-10">
      <ElRow>
        <ElCol :span="7" class="slider-name">{{ $t('style.graphScale') }}：</ElCol>
        <ElCol :span="13">
          <ElSlider
            v-model="shadingBackground.scale"
            class="common-slider"
            :min="1"
            :max="shadingColorLib.maxScale"
            :step="1"
            @change="changeShadingZoom"
          />
        </ElCol>
        <ElCol :span="4" class="slider-num">{{ shadingBackground.colorCounts }}</ElCol>
      </ElRow>
      <ElRow>
        <ElCol :span="7" class="slider-name">{{ $t('style.horizontalPosition') }}：</ElCol>
        <ElCol :span="13">
          <ElSlider
            v-model="shadingBackground.moveLeft"
            class="common-slider"
            :min="0"
            :max="shadingColorLib.width * 2"
            :step="1"
            @change="changeShadingHorizontal"
          />
        </ElCol>
        <ElCol :span="4" class="slider-num">{{ shadingBackground.moveLeft }}</ElCol>
      </ElRow>
      <ElRow>
        <ElCol :span="7" class="slider-name">{{ $t('style.verticalPosition') }}：</ElCol>
        <ElCol :span="13">
          <ElSlider
            v-model="shadingBackground.moveTop"
            class="common-slider"
            :min="0"
            :max="shadingColorLib.height"
            :step="1"
            @change="changeShadingVertical"
          />
        </ElCol>
        <ElCol :span="4" class="slider-num">{{ shadingBackground.moveTop }}</ElCol>
      </ElRow>

      <ElRow v-if="shadingColorLib.mode === 'stroke-join' || shadingColorLib.mode === 'stroke'">
        <ElCol :span="7" class="slider-name">{{ $t('style.lineThickness') }}：</ElCol>
        <ElCol :span="13">
          <ElSlider
            v-model="shadingBackground.stroke"
            class="common-slider"
            :min="0.5"
            :max="shadingColorLib.maxStroke"
            :step="0.5"
            @change="changeShadingStroke"
          />
        </ElCol>
        <ElCol :span="4" class="slider-num">{{ shadingBackground.stroke }}</ElCol>
      </ElRow>

      <ElRow v-if="shadingColorLib.maxSpacing[0] > 0">
        <ElCol :span="7" class="slider-name">{{ $t('style.verticalSpace') }}：</ElCol>
        <ElCol :span="13">
          <ElSlider
            v-model="shadingBackground.spacing[0]"
            class="common-slider"
            :min="0"
            :max="shadingColorLib.maxSpacing[0]"
            :step="0.5"
            @change="changeShadingHSpacing"
          />
        </ElCol>
        <ElCol :span="4" class="slider-num">{{ shadingBackground.spacing[0] }}</ElCol>
      </ElRow>

      <ElRow v-if="shadingColorLib.maxSpacing[1] > 0">
        <ElCol :span="7" class="slider-name">{{ $t('style.horizontalSpace') }}：</ElCol>
        <ElCol :span="13">
          <ElSlider
            v-model="shadingBackground.spacing[1]"
            class="common-slider"
            :min="0"
            :max="shadingColorLib.maxSpacing[1]"
            :step="0.5"
            @change="changeShadingVSpacing"
          />
        </ElCol>
        <ElCol :span="4" class="slider-num">{{ shadingBackground.spacing[1] }}</ElCol>
      </ElRow>

      <ElRow>
        <ElCol :span="7" class="slider-name">{{ $t('style.rotationAngle') }}：</ElCol>
        <ElCol :span="13">
          <ElSlider
            v-model="shadingBackground.angle"
            class="common-slider"
            :min="0"
            :max="180"
            :step="1"
            @change="changeShadingAngle"
          />
        </ElCol>
        <ElCol :span="4" class="slider-num">{{ shadingBackground.angle }}</ElCol>
      </ElRow>
      <ElRow>
        <ElCol :span="7" class="slider-name">{{ $t('style.colorNumber') }}：</ElCol>
        <ElCol :span="13">
          <ElSlider
            v-model="shadingBackground.colorCounts"
            class="common-slider"
            :min="2"
            :max="shadingColorLib.colors"
            :step="1"
            @change="changeShadingColors"
          />
        </ElCol>
        <ElCol :span="4" class="slider-num">{{ shadingBackground.colorCounts }}</ElCol>
      </ElRow>
      <div class="row">
        <div
          v-for="(color, index) in shadingBackground.colors"
          :key="index"
          :class="index + 1 <= shadingBackground.colorCounts ? 'color-item' : 'color-non'"
          :style="{ backgroundColor: color }"
        >
          <ElPopover trigger="click" placement="bottom" :width="265">
            <template #reference>
              <div class="color-select"></div>
            </template>
            <ColorPicker :model-value="color" />
          </ElPopover>
        </div>
      </div>
      <div class="background-shading-body">
        <div
          v-for="item in shadingColorLibs"
          :key="item.title"
          class="shading-box"
          :style="{
            backgroundImage: `url(&quot;${shadingSvgPattern(item.width, item.height, item.path, item.mode)}&quot;)`
          }"
          role="button"
          tabindex="0"
          @click="changeShadingElement(item)"
          @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
          @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
        ></div>
      </div>
    </div>
    <GridFill v-model:visible="gridColorDialog" @close="hideGridColorSelf" @save="saveGridColorSelf"></GridFill>
  </div>
</template>

<style lang="scss" scoped>
// 2026-10-03 chenweihua：外观tab精致化 - 填充面板统一紧凑布局
.icon-btn {
  cursor: pointer;
}
.canvas-design-panel {
  user-select: none;
}
.row {
  width: 100%;
  display: flex;
  align-items: center;
  margin-bottom: 8px;
}

.fill-toolbar-row {
  display: flex;
  align-items: stretch;
  gap: 8px;
  width: 100%;
  box-sizing: border-box;
}

.fill-toolbar-cell {
  flex: 1 1 0;
  min-width: 0;
  display: flex;
  align-items: center;
}

.fill-toolbar-cell--right {
  justify-content: stretch;
  // 20260329-新增：与左侧el-select(size="small") 高度对齐 */
  min-height: var(--el-input-height, 32px);
}

.fill-toolbar-select {
  width: 100%;
}

.fill-toolbar-cell :deep(.el-select),
.fill-toolbar-cell :deep(.el-select__wrapper) {
  width: 100%;
}

.fill-toolbar-cell--right :deep(.color-btn) {
  width: 100%;
  height: var(--el-input-height, 32px);
  min-height: var(--el-input-height, 32px);
  box-sizing: border-box;
  border-radius: var(--el-border-radius-base, 4px);
}
.title {
  margin-bottom: 10px;
}

.fixed-ratio {
  display: flex;
  flex-direction: column;
  justify-content: center;
}
.slider-name {
  display: flex;
  align-items: center;
  font-size: 12px;
  color: $textPrimary;
}
.slider-num {
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 12px;
  color: $textMuted;
}
.mb-10 {
  margin-bottom: 8px;
}
.full-row {
  flex: 1;
  width: 100%;
}

.full-group {
  display: flex;
  flex: 1;
  .el-button {
    width: 50%;
  }
}

.full-ratio {
  display: flex;
  flex: 1;
  .el-radio-button {
    width: 50%;
  }
  .el-radio-button__inner {
    width: 100%;
  }
}

.background-image {
  height: 0;
  padding-bottom: 56.25%;
  border: 1px dashed var(--el-border-color);
  border-radius: $borderRadius;
  position: relative;
  transition: all $transitionDelay;

  &:hover {
    border-color: var(--el-color-primary);
    color: var(--el-color-primary);
  }

  .content {
    @include absolute-0();

    display: flex;
    justify-content: center;
    align-items: center;
    background-position: center;
    background-size: contain;
    background-repeat: no-repeat;
    cursor: pointer;
  }
}

.theme-list {
  @include flex-grid-layout();
}
.theme-item {
  @include flex-grid-layout-children(2, 48%);

  padding-bottom: 30%;
  border-radius: $borderRadius;
  position: relative;
  cursor: pointer;

  .theme-item-content {
    @include absolute-0();

    display: flex;
    flex-direction: column;
    justify-content: center;
    padding: 8px;
    border: 1px solid $borderColor;
  }

  .text {
    font-size: 16px;
  }
  .colors {
    display: flex;
  }
  .color-block {
    margin-top: 8px;
    width: 12px;
    height: 12px;
    margin-right: 2px;
  }

  &:hover .btns {
    display: flex;
  }

  .btns {
    @include absolute-0();

    flex-direction: column;
    justify-content: center;
    align-items: center;
    display: none;
    background-color: rgba($textPrimary, $alpha: 0.25);
  }
  .btn {
    width: 72px;
    padding: 5px 0;
    text-align: center;
    background-color: $themeColor;
    color: $bgBase;
    font-size: 12px;
    border-radius: $borderRadius;

    &:hover {
      background-color: #d93418;
    }

    & + .btn {
      margin-top: 5px;
    }
  }
}
.slider {
  flex: 3;
}
.mt-10 {
  margin-top: 8px;
}
.color-group {
  display: flex;
  flex: 1 1;
}
.color-box {
  flex: 1 1;
  height: 25px;
}
.color-contianer:hover {
  box-shadow: 0 0 20px 2px rgb(0 0 0 / 40%);
  width: calc(100% - 5px) !important;
  cursor: pointer;
}

.config-strength {
  flex: 10;
}

.config-variance {
  flex: 10;
}
.config-size {
  flex: 10;
}
.gradient-box {
  display: flex;
  flex: 1;
  .el-button {
    width: 100%;
  }
}
.background-gradient-body {
  height: 300px;
  overflow: auto;
}
.gradient-content {
  display: flex;
  justify-content: center;
  padding-bottom: 2px;
}
.gradient-content:hover {
  width: calc(100% - 2px) !important;
  border-color: $themeColor;
  cursor: pointer;
}
.background-shading-body {
  height: 500px;
  overflow: auto;
}
.shading-box {
  flex: 1;
  height: 50px;
  margin-bottom: 5px;
  border: 1px solid transparent;
  border-color: #d9d9d9;
  border-radius: 5px;
}
.shading-box:hover {
  // box-shadow: 0 0 20px 2px rgb(0 0 0 / 40%);
  width: calc(100% - 2px) !important;
  cursor: pointer;
  border-color: $borderHover;
}
:deep(.el-slider__button:hover) {
  border-color: $borderPrimary;
  border-radius: 5px;
  flex: 1;
  display: inline-block;
  cursor: pointer;
  margin: 0 2px;
  transition:
    transform 0.2s ease,
    box-shadow 0.2s ease;
}

.color-item:hover {
  border-color: $themeColor;
}

.color-non {
  display: none;
}
.color-select {
  width: 100%;
  height: 100%;
}

.common-slider {
  width: 90%;
  margin: 0 auto;
}
</style>

<style scoped>
:deep(.el-input .el-input-group__prepend) {
  padding: 0 5px;
}
:deep(.el-input .el-input-group__append) {
  padding: 0 5px;
}
:deep(.full-ratio .el-radio-button__inner) {
  width: 100%;
}
/* 2026-10-05 chenweihua：原生 CSS 块内 // 注释无效（PostCSS 报 Unexpected '/'），改为块注释 */
/* 2026-10-03 chenweihua：外观tab精致化 - 颜色模式按钮组圆角衔接 */
:deep(.full-ratio .el-radio-button:first-child .el-radio-button__inner) {
  border-radius: 6px 0 0 6px;
}
:deep(.full-ratio .el-radio-button:last-child .el-radio-button__inner) {
  border-radius: 0 6px 6px 0;
}
</style>
