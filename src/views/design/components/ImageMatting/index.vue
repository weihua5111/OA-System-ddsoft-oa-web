<script lang="ts" setup>
import { computed, onMounted, reactive, ref, watch } from 'vue';
import type { UploadInstance, UploadProps, UploadRawFile } from 'element-plus';
import { ElMessage, genFileId } from 'element-plus';
import { UploadFilled } from '@element-plus/icons-vue';
import type { Image } from 'fabric';
import { getImageDataURL, getImageSize, getImageText } from '@/views/design/utils/image';
import { downloadLinkFile } from '@/views/design/utils/download';
import { uploadImage, uploadURL } from '@/views/design/api/matting';
import { uploadDesignAsset } from '@/views/design/api/file';
import { useTemplatesStore } from '@/views/design/store';
import { MattingModel } from '@/views/design/configs/key';
import useCanvasScale from '@/views/design/hooks/useCanvasScale';
import useHandleCreate from '@/views/design/hooks/useHandleCreate';
import useHandleTemplate from '@/views/design/hooks/useHandleTemplate';
import useCanvas from '@/views/design/views/Canvas/useCanvas';
import useI18n from '@/views/design/hooks/useI18n';

const props = defineProps({
  visible: {
    type: Boolean,
    required: true
  },
  imageId: {
    type: String,
    required: false
  },
  image: {
    type: String,
    required: false
  }
});
const emit = defineEmits<{
  (event: 'close'): void;
}>();
// 20260328-陈伟华-延迟到 onMounted，避免 Pinia 未就绪
let t = (key: string) => key;
let templatesStore: ReturnType<typeof useTemplatesStore>;
let setCanvasTransform: ReturnType<typeof useCanvasScale>['setCanvasTransform'];
let createImageElement: ReturnType<typeof useHandleCreate>['createImageElement'];
let addTemplate: ReturnType<typeof useHandleTemplate>['addTemplate'];

onMounted(() => {
  t = useI18n().t;
  templatesStore = useTemplatesStore();
  setCanvasTransform = useCanvasScale().setCanvasTransform;
  createImageElement = useHandleCreate().createImageElement;
  addTemplate = useHandleTemplate().addTemplate;
});

interface TImageMattingState {
  dialogVisible: boolean;
  fileAccept: string;
  show: boolean;
  filename: string;
  originImage: string;
  resultImage: string;
  offsetWidth: number;
  percent: number;
  progress: number;
  progressText: string;
  toolModel: boolean;
  loading: boolean;
}

const state = reactive<TImageMattingState>({
  dialogVisible: false,
  fileAccept: '.jpg,.jpeg,.png,.webp',
  show: false,
  filename: '',
  originImage: '',
  resultImage: '',
  offsetWidth: 0,
  percent: 0,
  progress: 0,
  progressText: '',
  toolModel: true,
  loading: false
});

const isRuning = ref(false);
const mattingModel = ref<string>(MattingModel[0].key);
const uploadRef = ref<UploadInstance>();
watch(
  () => props.visible,
  val => {
    state.dialogVisible = val;
    if (val) {
      uploadRef.value?.clearFiles();
      updateElement(props.image);
    }
  }
);

const closeUpload = () => {
  emit('close');
};

const uploadHandle = async (option: any) => {
  state.filename = option.file.name;
  const fileSuffix = state.filename.split('.').pop();
  if (!state.fileAccept.split(',').includes(`.${fileSuffix}`)) return;
  state.originImage = await getImageDataURL(option.file);
  const res = await uploadImage(option.file, fileSuffix);
  const mattingData = res.data;
  const { width, height } = await getImageSize(state.originImage);
  if (mattingData.code === 200) {
    state.resultImage = mattingData.resultImage;
    // state.offsetWidth = mattingData.size.width
    requestAnimationFrame(run);
  }
};

const updateElement = async (image?: string) => {
  if (!image) return;
  state.originImage = image;
  const res = await uploadURL(image);
  const mattingData = res.data;
  const { width, height } = await getImageSize(state.originImage);
  if (mattingData.code === 200) {
    state.resultImage = mattingData.resultImage;
    // state.offsetWidth = mattingData.size.width
    requestAnimationFrame(run);
  }
};

// 20260914-chenweihua-抠图结果若为 data/blob，先上传统一附件再替换画布图
const replaceImage = async () => {
  const [canvas] = useCanvas();
  const activeObject = canvas.getActiveObject() as Image;
  if (!activeObject || !state.resultImage) return;
  state.loading = true;
  try {
    let url = state.resultImage;
    if (url.startsWith('data:') || url.startsWith('blob:')) {
      const blob = await (await fetch(url)).blob();
      const file = new File([blob], `matting-${Date.now()}.png`, {
        type: blob.type || 'image/png'
      });
      url = await uploadDesignAsset(file);
    }
    await activeObject.setSrc(url);
    canvas.renderAll();
    emit('close');
  } catch (err) {
    console.error('抠图结果上传失败', err);
    ElMessage.error('抠图结果上传失败');
  } finally {
    state.loading = false;
  }
};

const handleExceed: UploadProps['onExceed'] = (files: File[]) => {
  uploadRef.value!.clearFiles();
  const file = files[0] as UploadRawFile;
  file.uid = genFileId();
  uploadRef.value!.handleStart(file);
};

const clear = () => {
  URL.revokeObjectURL(state.originImage);
  state.originImage = '';
  state.resultImage = '';
  state.percent = 0;
  state.offsetWidth = 0;
};

const run = () => {
  state.percent += 1;
  isRuning.value = true;
  state.percent < 100 ? requestAnimationFrame(run) : (isRuning.value = false);
};

const edit = () => {};

const download = () => {
  if (!state.resultImage) return;
  downloadLinkFile(state.resultImage, `yft-design-${Date.now()}-matting-${state.filename}`);
};

const mousemove = (e: MouseEvent) => {
  !isRuning.value && (state.percent = (e.offsetX / (e.target as any).width) * 100);
};
</script>

<template>
  <ElDialog
    v-model="state.dialogVisible"
    :title="t('message.AICutoutImage')"
    width="35%"
    class="matting-dialog"
    :before-close="closeUpload"
    :close-on-click-modal="false"
  >
    <ElRow class="model-row">
      <ElCol :span="2" class="model-tip">{{ t('message.model') }}</ElCol>
      <ElCol :span="4">
        <ElSelect v-model="mattingModel">
          <ElOption v-for="item in MattingModel" :key="item.key" :value="item.id" :label="item.name"></ElOption>
        </ElSelect>
      </ElCol>
    </ElRow>
    <ElUpload
      v-if="!state.originImage"
      ref="uploadRef"
      v-loading="state.loading"
      class="upload-demo"
      :on-exceed="handleExceed"
      drag
      action="http"
      :http-request="uploadHandle"
      :limit="1"
      :accept="state.fileAccept"
    >
      <ElIcon :size="50">
        <UploadFilled />
      </ElIcon>
      <div class="el-upload__text">
        {{ t('message.dragAndDropFiles') }}
        <em>{{ t('message.selectFileUpload') }}</em>
      </div>
      <template #tip>
        <div class="el-upload__tip">{{ t('message.imageLimit2MTips') }}</div>
      </template>
    </ElUpload>
    <div class="content">
      <div
        v-show="state.originImage"
        v-loading="!state.resultImage"
        :style="{ width: state.offsetWidth ? state.offsetWidth + 'px' : '100%' }"
        class="scan-effect transparent-background"
      >
        <img
          ref="raw"
          :style="{ 'clip-path': 'inset(0 0 0 ' + state.percent + '%)' }"
          :src="state.originImage"
          :alt="t('message.rawImage')"
        />
        <img
          v-show="state.resultImage"
          :src="state.resultImage"
          :alt="t('message.resultImage')"
          @mousemove="mousemove"
        />
        <div v-show="state.resultImage" :style="{ left: state.percent + '%' }" class="scan-line"></div>
      </div>
    </div>
    <template #footer>
      <div class="dialog-footer">
        <ElButton v-show="state.originImage && state.toolModel" type="danger" @click="clear">
          {{ t('message.clear') }}
        </ElButton>
        <ElButton v-show="state.resultImage" type="primary" @click="edit">{{ t('message.edit') }}</ElButton>
        <ElButton v-show="state.resultImage && state.toolModel" type="success" @click="download">
          {{ t('message.download') }}
        </ElButton>
        <ElButton v-show="state.resultImage && !state.toolModel" v-loading="state.loading" type="primary">
          {{ state.loading ? t('message.uploading') : t('message.completeImageCutout') }}
        </ElButton>
        <ElButton
          v-show="state.resultImage && props.image"
          v-loading="state.loading"
          type="primary"
          @click="replaceImage"
        >
          替换
        </ElButton>
      </div>
    </template>
  </ElDialog>
</template>

<style lang="scss" scoped>
.model-row {
  padding-bottom: 10px;
  .model-tip {
    display: flex;
    align-items: center;
  }
}
.content {
  position: relative;
  display: flex;
  justify-content: center;
}
.scan-effect {
  position: relative;
  overflow: hidden;
  height: 50vh;
  img {
    width: 100%;
    height: 100%;
    object-fit: contain;
    position: absolute;
  }
}
.scan-line {
  position: absolute;
  top: 0;
  width: 1.5px;
  height: 100%;
  background: rgba(0, 0, 0, 0.6);
  box-shadow: 0 0 2px rgba(0, 0, 0, 0.3);
}
</style>

<style>
.matting-dialog .el-dialog__header {
  text-align: left;
}
.matting-dialog .el-upload__tip {
  text-align: left;
}
.matting-dialog .el-dialog__body {
  padding-top: 0;
}
.matting-dialog .el-upload-list__item-name {
  padding: 0;
}
.matting-dialog .el-upload-list__item-info {
  width: 100%;
  margin-left: 0;
}
</style>
