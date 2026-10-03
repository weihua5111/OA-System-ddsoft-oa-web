<script lang="ts" setup>
import { reactive, ref } from 'vue';
import { ElMessage } from 'element-plus';
import { debounce } from 'lodash-es';
import { Image } from 'fabric';
import { nanoid } from 'nanoid';
import useCanvas from '@/views/design/views/Canvas/useCanvas';
import useI18n from '@/views/design/hooks/useI18n';
import { WorkSpaceDrawType, WorkSpaceThumbType } from '@/views/design/configs/canvas';
import { ElementNames } from '@/views/design/types/elements';

const { t } = useI18n();
const activeNames = ref(['TextWatermark']);

// const { fontsList, loadFont } = useFont();
// const { canvasEditor }: any = useSelect();
const waterMarkState = reactive({
  text: '',
  size: 24,
  isRotate: 0, // 组件不支持boolean
  fontFamily: '字体', // 可考虑自定义字体
  color: '#ccc', // 可考虑自定义颜色
  position: 'lt' // lt 左上 lr 右上 lb 左下  rb 右下 full 平铺
});

const createCanvas = (width: number, height: number) => {
  const waterCanvas = document.createElement('canvas');
  waterCanvas.width = width;
  waterCanvas.height = height;
  waterCanvas.style.position = 'fixed';
  waterCanvas.style.opacity = '0';
  waterCanvas.style.zIndex = '-1';
  return waterCanvas;
};

const drawWaterMark: Record<string, any> = {
  lt: (width: number, height: number, cb: (imgString: string) => void) => {
    let waterCanvas: HTMLCanvasElement | null = createCanvas(width, height);
    const w = waterCanvas.width || width;
    let ctx: CanvasRenderingContext2D | null = waterCanvas.getContext('2d')!;
    ctx.fillStyle = waterMarkState.color;
    ctx.font = `${waterMarkState.size}px ${waterMarkState.fontFamily}`;
    ctx.fillText(waterMarkState.text, 10, waterMarkState.size + 10, w - 20);
    cb && cb(waterCanvas.toDataURL());
    waterCanvas = null;
    ctx = null;
  },
  rt: (width: number, height: number, cb: (imgString: string) => void) => {
    let waterCanvas: HTMLCanvasElement | null = createCanvas(width, height);
    let ctx: CanvasRenderingContext2D | null = waterCanvas.getContext('2d')!;
    const w = waterCanvas.width || width;
    ctx.fillStyle = waterMarkState.color;
    ctx.font = `${waterMarkState.size}px ${waterMarkState.fontFamily}`;
    ctx.fillText(
      waterMarkState.text,
      w - ctx.measureText(waterMarkState.text).width - 20,
      waterMarkState.size + 10,
      w - 20
    );
    cb && cb(waterCanvas.toDataURL());
    waterCanvas = null;
    ctx = null;
  },
  lb: (width: number, height: number, cb: (imgString: string) => void) => {
    let waterCanvas: HTMLCanvasElement | null = createCanvas(width, height);
    let ctx: CanvasRenderingContext2D | null = waterCanvas.getContext('2d')!;
    const w = waterCanvas.width || width;
    const h = waterCanvas.height || height;
    ctx.fillStyle = waterMarkState.color;
    ctx.font = `${waterMarkState.size}px ${waterMarkState.fontFamily}`;
    ctx.fillText(waterMarkState.text, 10, h - waterMarkState.size, w - 20);
    cb && cb(waterCanvas.toDataURL());
    waterCanvas = null;
    ctx = null;
  },
  rb: (width: number, height: number, cb: (imgString: string) => void) => {
    let waterCanvas: HTMLCanvasElement | null = createCanvas(width, height);
    let ctx: CanvasRenderingContext2D | null = waterCanvas.getContext('2d')!;
    const w = waterCanvas.width || width;
    ctx.fillStyle = waterMarkState.color;
    ctx.font = `${waterMarkState.size}px ${waterMarkState.fontFamily}`;
    ctx.fillText(
      waterMarkState.text,
      w - ctx.measureText(waterMarkState.text).width - 20,
      height - waterMarkState.size,
      width - 20
    );
    cb && cb(waterCanvas.toDataURL());
    waterCanvas = null;
    ctx = null;
  },
  full: (width: number, height: number, cb: (imgString: string) => void) => {
    let waterCanvas: HTMLCanvasElement | null = createCanvas(width, height);
    let ctx: CanvasRenderingContext2D | null = waterCanvas.getContext('2d')!;
    const textW = ctx.measureText(waterMarkState.text).width + 40;
    let patternCanvas: HTMLCanvasElement | null = createCanvas(
      waterMarkState.isRotate === 0 ? textW : textW * 2, // 如果有倾斜，那斜边都会大于直角边 按0度算2倍 简单
      waterMarkState.isRotate === 0 ? waterMarkState.size + 20 : textW + 20
    );
    document.body.appendChild(patternCanvas);
    let ctxWater: CanvasRenderingContext2D | null = patternCanvas.getContext('2d')!;
    ctxWater.textAlign = 'left';
    ctxWater.textBaseline = 'top';
    ctxWater.font = `${waterMarkState.size}px ${waterMarkState.fontFamily}`;
    ctxWater.fillStyle = `${waterMarkState.color}`;
    if (waterMarkState.isRotate === 0) {
      ctxWater.fillText(waterMarkState.text, 10, 10);
    } else {
      ctxWater.translate(0, textW - 10);
      ctxWater.rotate((-30 * Math.PI) / 180); // 简单例子 按0度算
      ctxWater.fillText(waterMarkState.text, 0, 0);
    }
    ctx.fillStyle = ctx.createPattern(patternCanvas, 'repeat')!;
    ctx.fillRect(0, 0, width, height);
    cb && cb(waterCanvas.toDataURL());
    waterCanvas = null;
    patternCanvas = null;
    ctx = null;
    ctxWater = null;
  }
};

// 添加水印
const addWaterMark = async () => {
  if (!waterMarkState.text)
    return ElMessage({
      type: 'warning',
      message: '水印名称不能为空'
    });
  const [canvas] = useCanvas();
  const workspace = canvas.getObjects().find((item: any) => item.id === WorkSpaceDrawType);
  const { width, height, left, top } = workspace;
  drawWaterMark[waterMarkState.position](width, height, async (imgString: string) => {
    canvas.overlayImage = await Image.fromURL(
      imgString,
      {},
      {
        id: nanoid(10),
        crossOrigin: 'anonymous',
        left,
        top,
        angle: waterMarkState.isRotate === 1 ? 30 : 0
      }
    ); // 清除覆盖层
    canvas.renderAll();
  });
};

// 清除水印
const remWaterMark = () => {
  const [canvas] = useCanvas();
  canvas.set({ overlayImage: null });
  canvas.renderAll();
};
</script>

<template>
  <ElRow>
    <div>
      <div class="title">
        <b>{{ t('waterMark.text') }}</b>
      </div>
      <ElRow class="mt-[10px]">
        <ElCol :span="5" class="flex items-center">{{ t('waterMark.setting.name') }}</ElCol>
        <!-- <span class="mr-10px"></span> -->
        <ElCol :span="19">
          <ElInput
            v-model="waterMarkState.text"
            class="w-320"
            maxlength="15"
            show-word-limit
            type="textarea"
            autosize
          />
        </ElCol>
      </ElRow>
      <!--
 <div class="setting-item font-selector">
        <span class="mr-10px">选择字体</span>
        <Select class="w-320" v-model="waterMarkState.fontFamily" @on-change="changeFontFamily">
          <Option v-for="item in fontsList" :value="item.name" :key="`font-${item.name}`">
            <div class="font-item" v-if="!item.preview">{{ item.name }}</div>
            <div class="font-item" v-else :style="`background-image:url('${item.preview}');`">
              {{ !item.preview ? item : '' }}
              <span style="display: none">{{ item.name }}</span>
            </div>
          </Option>
        </Select>
      </div> 
-->
      <ElRow class="mt-[10px]">
        <ElCol :span="5" class="flex items-center">{{ t('waterMark.setting.size') }}</ElCol>
        <ElCol :span="19">
          <ElSlider v-model="waterMarkState.size" class="w-11/12" :min="18" :max="48"></ElSlider>
        </ElCol>
      </ElRow>
      <ElRow class="mt-[10px]">
        <ElCol :span="5" class="flex items-center">{{ t('waterMark.setting.position.label') }}</ElCol>
        <ElCol :span="19">
          <ElRadioGroup v-model="waterMarkState.position" class="w-full">
            <ElRadioButton value="lt" class="w-1/5">
              <IconLeftSmallUp />
              <!-- {{ t('waterMark.setting.position.lt') }} -->
            </ElRadioButton>
            <ElRadioButton value="rt" class="w-1/5">
              <IconRightSmallUp />
              <!-- {{ t('waterMark.setting.position.rt') }} -->
            </ElRadioButton>
            <ElRadioButton value="lb" class="w-1/5">
              <IconLeftSmallDown />
              <!-- {{ t('waterMark.setting.position.lb') }} -->
            </ElRadioButton>
            <ElRadioButton value="rb" class="w-1/5">
              <IconRightSmallDown />
              <!-- {{ t('waterMark.setting.position.rb') }} -->
            </ElRadioButton>
            <ElRadioButton value="full" class="w-1/5">
              <IconFullScreen />
              <!-- {{ t('waterMark.setting.position.full') }} -->
            </ElRadioButton>
          </ElRadioGroup>
        </ElCol>
      </ElRow>
      <div v-show="waterMarkState.position === 'full'" class="mt-[10px]">
        <span class="mr-10px">{{ t('waterMark.setting.angle') }}</span>
        <div>
          <ElRadioGroup v-model="waterMarkState.isRotate">
            <ElRadio :value="0">横向</ElRadio>
            <ElRadio :value="1">倾斜</ElRadio>
          </ElRadioGroup>
        </div>
      </div>
      <div class="mt-[10px]">
        <ElButtonGroup class="w-full">
          <ElButton class="w-1/2" @click="remWaterMark">{{ t('default.cleanUp') }}</ElButton>
          <ElButton class="w-1/2" @click="addWaterMark">{{ t('default.ok') }}</ElButton>
        </ElButtonGroup>
      </div>
    </div>
  </ElRow>
</template>

<style lang="scss" scoped></style>

<style scoped>
:deep(.w-full .el-radio-button__inner) {
  width: 100%;
  display: flex;
  justify-content: center;
}
</style>
