<script setup lang="ts">
import { nextTick, ref } from 'vue';
import { NAlert, NButton, NCard, NDivider, NIcon, NImage, NRadio, NRadioGroup, NSpace, NSpin, NUpload } from 'naive-ui';
import type { UploadFileInfo } from 'naive-ui';
import { useI18n } from 'vue-i18n';

const { t } = useI18n();

defineOptions({
  name: 'WatermarkExtractor'
});

const uploadRef = ref<{ inputElRef: HTMLInputElement | null } | null>(null);
const imageUrl = ref<string | null>(null);
const extractMethod = ref<'contrast' | 'brightness' | 'lsb' | 'frequency'>('contrast');
const processing = ref(false);
const extractedImage = ref<string | null>(null);
const extractedText = ref<string>('');
const originalImage = ref<HTMLImageElement | null>(null);
const resultCanvas = ref<HTMLCanvasElement | null>(null);

function beforeUpload({ file }: { file: UploadFileInfo }) {
  const isImage = file.type?.startsWith('image/');
  if (!isImage) {
    window.$message?.error('只能上传图片文件！');
    return false;
  }
  const isLt10M = (file.file?.size || 0) / 1024 / 1024 < 10;
  if (!isLt10M) {
    window.$message?.error('图片大小不能超过10MB！');
    return false;
  }
  return false;
}

function handleChange({ file }: { file: UploadFileInfo }) {
  const reader = new FileReader();
  reader.onload = e => {
    const result = e.target?.result as string;
    imageUrl.value = result;
    loadImage(result);
  };
  reader.readAsDataURL(file.file as File);
}

function loadImage(url: string) {
  const img = new Image();
  img.onload = () => {
    originalImage.value = img;
  };
  img.src = url;
}

async function extractWatermark() {
  if (!originalImage.value) {
    window.$message?.warning('请先上传图片');
    return;
  }

  processing.value = true;
  extractedText.value = '';

  await nextTick();

  setTimeout(() => {
    try {
      if (!resultCanvas.value) {
        throw new Error('Canvas元素未找到');
      }

      switch (extractMethod.value) {
        case 'contrast':
          extractByContrast();
          break;
        case 'brightness':
          extractByBrightness();
          break;
        case 'lsb':
          extractByLSB();
          break;
        case 'frequency':
          extractByFrequency();
          break;
      }

      window.$message?.success('水印提取完成');
    } catch (error: any) {
      console.error('提取失败:', error);
      window.$message?.error(`水印提取失败: ${error.message}`);
    } finally {
      processing.value = false;
    }
  }, 100);
}

function extractByContrast() {
  const canvas = resultCanvas.value!;
  const ctx = canvas.getContext('2d')!;

  canvas.width = originalImage.value!.width;
  canvas.height = originalImage.value!.height;

  ctx.drawImage(originalImage.value!, 0, 0);

  const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
  const data = imageData.data;

  const contrast = 500;
  const factor = (259 * (contrast + 255)) / (255 * (259 - contrast));

  for (let i = 0; i < data.length; i += 4) {
    data[i] = Math.min(255, Math.max(0, factor * (data[i] - 128) + 128));
    data[i + 1] = Math.min(255, Math.max(0, factor * (data[i + 1] - 128) + 128));
    data[i + 2] = Math.min(255, Math.max(0, factor * (data[i + 2] - 128) + 128));
  }

  ctx.putImageData(imageData, 0, 0);
  extractedImage.value = canvas.toDataURL();
  extractedText.value = '已通过对比度增强显示水印，请查看上方图片';
}

function extractByBrightness() {
  const canvas = resultCanvas.value!;
  const ctx = canvas.getContext('2d')!;

  canvas.width = originalImage.value!.width;
  canvas.height = originalImage.value!.height;

  ctx.drawImage(originalImage.value!, 0, 0);

  const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
  const data = imageData.data;

  for (let i = 0; i < data.length; i += 4) {
    data[i] = 255 - data[i];
    data[i + 1] = 255 - data[i + 1];
    data[i + 2] = 255 - data[i + 2];
  }

  ctx.putImageData(imageData, 0, 0);
  extractedImage.value = canvas.toDataURL();
  extractedText.value = '已通过颜色反转显示水印，请查看上方图片';
}

function extractByLSB() {
  const canvas = resultCanvas.value!;
  const ctx = canvas.getContext('2d')!;

  canvas.width = originalImage.value!.width;
  canvas.height = originalImage.value!.height;

  ctx.drawImage(originalImage.value!, 0, 0);

  const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
  const data = imageData.data;

  let binaryString = '';

  for (let i = 2; i < data.length; i += 4) {
    binaryString += (data[i] & 1).toString();
  }

  let text = '';
  let validChars = 0;
  let totalChars = 0;

  for (let i = 0; i < Math.min(binaryString.length, 8000); i += 8) {
    const byte = binaryString.substring(i, i + 8);
    if (byte.length === 8) {
      const charCode = Number.parseInt(byte, 2);
      totalChars++;

      if ((charCode >= 32 && charCode <= 126) || (charCode >= 0x4e00 && charCode <= 0x9fa5)) {
        text += String.fromCharCode(charCode);
        validChars++;
      } else if (charCode === 0) {
        break;
      }
    }
  }

  for (let i = 0; i < data.length; i += 4) {
    const lsb = (data[i + 2] & 1) * 255;
    data[i] = lsb;
    data[i + 1] = lsb;
    data[i + 2] = lsb;
  }

  ctx.putImageData(imageData, 0, 0);
  extractedImage.value = canvas.toDataURL();

  const validRatio = totalChars > 0 ? validChars / totalChars : 0;

  if (text.trim() && validRatio > 0.3) {
    extractedText.value = `提取到的文本: ${text.substring(0, 200)}`;
  } else {
    extractedText.value =
      '未检测到有效的LSB水印信息。\n\n提示: 此图片可能使用了其他水印方法(如极低透明度或Canvas频域)，请尝试:\n1. 对比度增强 - 适用于极低透明度水印\n2. 亮度调整 - 通过颜色反转显示水印\n3. 频域分析 - 显示高频信息';
  }
}

function extractByFrequency() {
  const canvas = resultCanvas.value!;
  const ctx = canvas.getContext('2d')!;

  canvas.width = originalImage.value!.width;
  canvas.height = originalImage.value!.height;

  ctx.drawImage(originalImage.value!, 0, 0);

  const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
  const data = imageData.data;

  const tempData = new Uint8ClampedArray(data.length);

  for (let y = 1; y < canvas.height - 1; y++) {
    for (let x = 1; x < canvas.width - 1; x++) {
      const idx = (y * canvas.width + x) * 4;

      const center = data[idx];
      const top = data[((y - 1) * canvas.width + x) * 4];
      const bottom = data[((y + 1) * canvas.width + x) * 4];
      const left = data[(y * canvas.width + (x - 1)) * 4];
      const right = data[(y * canvas.width + (x + 1)) * 4];

      const value = Math.min(255, Math.abs(4 * center - top - bottom - left - right));

      tempData[idx] = value;
      tempData[idx + 1] = value;
      tempData[idx + 2] = value;
      tempData[idx + 3] = 255;
    }
  }

  for (let i = 0; i < data.length; i++) {
    data[i] = tempData[i];
  }

  ctx.putImageData(imageData, 0, 0);
  extractedImage.value = canvas.toDataURL();
  extractedText.value = '已通过频域分析显示高频信息，水印可能在边缘区域';
}
</script>

<template>
  <div class="watermark-extractor">
    <NCard :bordered="false">
      <template #header>
        <NIcon aria-hidden="true"><i class="i-material-symbols:image-outline" /></NIcon>
        {{ t('page.tools.watermark.title') }}
      </template>

      <NAlert type="info" :title="t('page.tools.watermark.usage')" class="mb-20px">
        <template #header>
          {{ t('page.tools.watermark.usage') }}
        </template>
        <div>
          <p>{{ t('page.tools.watermark.usageDesc') }}</p>
          <p>
            <b>{{ t('page.tools.watermark.recommendedMethods') }}:</b>
          </p>
          <ul style="margin-bottom: 0">
            <li>
              <b>{{ t('page.tools.watermark.contrast') }}</b>
              - {{ t('page.tools.watermark.contrastTip') }}
            </li>
            <li>
              <b>{{ t('page.tools.watermark.brightness') }}</b>
              - {{ t('page.tools.watermark.brightnessTip') }}
            </li>
            <li>
              <b>{{ t('page.tools.watermark.lsb') }}</b>
              - {{ t('page.tools.watermark.lsbTip') }}
            </li>
            <li>
              <b>{{ t('page.tools.watermark.frequency') }}</b>
              - {{ t('page.tools.watermark.frequencyTip') }}
            </li>
          </ul>
        </div>
      </NAlert>

      <NUpload
        :custom-request="
          o => {
            const file = o.file;
            if (beforeUpload({ file })) {
              return;
            }
            handleChange({ file });
          }
        "
        :max="1"
        accept="image/*"
        :show-file-list="false"
        drag
      >
        <div class="upload-area">
          <NIcon aria-hidden="true"><i class="i-material-symbols:upload" /></NIcon>
          <div class="text-gray-600">{{ t('page.tools.watermark.uploadTip') }}</div>
          <div class="mt-8px text-12px text-gray-400">{{ t('page.tools.watermark.uploadFormat') }}</div>
        </div>
      </NUpload>

      <template v-if="imageUrl">
        <NDivider>{{ t('page.tools.watermark.originalImage') }}</NDivider>
        <div class="image-container">
          <NImage :src="imageUrl" width="300" object-fit="contain" />
        </div>

        <NDivider>{{ t('page.tools.watermark.extractMethod') }}</NDivider>
        <NSpace vertical>
          <NRadioGroup v-model:value="extractMethod">
            <NSpace>
              <NRadio value="contrast">
                <span class="cursor-pointer">
                  {{ t('page.tools.watermark.contrast') }} ({{ t('page.tools.watermark.recommended') }})
                </span>
              </NRadio>
              <NRadio value="brightness">
                <span class="cursor-pointer">{{ t('page.tools.watermark.brightness') }}</span>
              </NRadio>
              <NRadio value="lsb">
                <span class="cursor-pointer">{{ t('page.tools.watermark.lsb') }}</span>
              </NRadio>
              <NRadio value="frequency">
                <span class="cursor-pointer">{{ t('page.tools.watermark.frequency') }}</span>
              </NRadio>
            </NSpace>
          </NRadioGroup>
          <NButton type="primary" :loading="processing" @click="extractWatermark">
            <template #icon>
              <NIcon aria-hidden="true"><i class="i-material-symbols:auto-awesome" /></NIcon>
            </template>
            {{ t('page.tools.watermark.extract') }}
          </NButton>
        </NSpace>

        <NSpin :show="processing" :description="t('page.tools.watermark.extracting')">
          <template v-if="extractedImage">
            <NDivider>{{ t('page.tools.watermark.result') }}</NDivider>
            <div class="image-container">
              <NImage :src="extractedImage" width="300" object-fit="contain" />
            </div>

            <div v-if="extractedText" class="mt-20px">
              <NAlert type="success" :title="t('page.tools.watermark.extractedInfo')">
                <pre class="whitespace-pre-wrap">{{ extractedText }}</pre>
              </NAlert>
            </div>
          </template>
        </NSpin>
      </template>

      <!-- 隐藏的Canvas用于图像处理 -->
      <canvas ref="resultCanvas" style="display: none" />
    </NCard>
  </div>
</template>

<style scoped lang="scss">
.watermark-extractor {
  padding: 16px;
}

.upload-area {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  padding: 48px;
  border: 1px dashed var(--n-border-color);
  border-radius: 8px;
  cursor: pointer;
  transition: border-color 0.3s;

  &:hover {
    border-color: var(--n-primary-color);
  }
}

.image-container {
  display: flex;
  justify-content: center;
  margin: 16px 0;
}
</style>
