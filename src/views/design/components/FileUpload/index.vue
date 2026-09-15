<script lang="ts" setup>
import { onMounted, ref, watch } from 'vue';
import type { UploadInstance, UploadProps, UploadRawFile } from 'element-plus';
import { ElMessage, genFileId } from 'element-plus';
import { UploadFilled } from '@element-plus/icons-vue';
import type { Object as FabricObject, Image } from 'fabric';
import { loadSVGFromString } from 'fabric';
import { nanoid } from 'nanoid';
import { uploadDesignAsset, uploadFile } from '@/views/design/api/file';
import {
  POSTER_ASSETS_DISABLED_TIP,
  getDesignFileImportAccept,
  isPosterImportSuffix
} from '@/views/design/configs/designFeatureFlags';
import { WorkSpaceDrawData, propertiesToInclude } from '@/views/design/configs/canvas';
import useCanvasScale from '@/views/design/hooks/useCanvasScale';
import useHandleCreate from '@/views/design/hooks/useHandleCreate';
import useHandleTemplate from '@/views/design/hooks/useHandleTemplate';
import { useTemplatesStore } from '@/views/design/store';
import type { Template } from '@/views/design/types/canvas';
import { getImageText } from '@/views/design/utils/image';
import useCanvas from '@/views/design/views/Canvas/useCanvas';

const props = defineProps({
  visible: {
    type: Boolean,
    required: true
  }
});
const emit = defineEmits<{
  (event: 'close'): void;
}>();
// 20260328-陈伟华-延迟到 onMounted，避免 Pinia 未就绪
let templatesStore: ReturnType<typeof useTemplatesStore>;
let setCanvasTransform: ReturnType<typeof useCanvasScale>['setCanvasTransform'];
let createImageElement: ReturnType<typeof useHandleCreate>['createImageElement'];
let createVideoElement: ReturnType<typeof useHandleCreate>['createVideoElement'];
let addTemplate: ReturnType<typeof useHandleTemplate>['addTemplate'];

onMounted(() => {
  templatesStore = useTemplatesStore();
  setCanvasTransform = useCanvasScale().setCanvasTransform;
  const hc = useHandleCreate();
  createImageElement = hc.createImageElement;
  createVideoElement = hc.createVideoElement;
  addTemplate = useHandleTemplate().addTemplate;
});

const dialogVisible = ref(false);
const uploading = ref(false);
const fileAccept = ref(getDesignFileImportAccept());
const uploadRef = ref<UploadInstance>();
watch(
  () => props.visible,
  val => {
    dialogVisible.value = val;
    if (val) {
      uploadRef.value?.clearFiles();
    }
  }
);

const closeUpload = () => {
  emit('close');
};

const generateSVGTemplate = async (dataText: string) => {
  const content = await loadSVGFromString(dataText);
  const options = content.options;
  const svgData: any[] = [];
  content.objects.slice(0, 1000).forEach(ele => svgData.push((ele as FabricObject).toObject(propertiesToInclude)));
  WorkSpaceDrawData.width = options.width;
  WorkSpaceDrawData.height = options.height;
  const emptyTemplate: Template = {
    id: nanoid(10),
    version: '6.12',
    zoom: 1,
    width: options.width,
    height: options.height,
    clip: 2,
    objects: [WorkSpaceDrawData, ...svgData],
    workSpace: {
      fillType: 0,
      left: 0,
      top: 0,
      angle: 0,
      scaleX: 1,
      scaleY: 1
    }
  };
  return emptyTemplate;
};

const uploadHandle = async (option: any) => {
  const [canvas] = useCanvas();
  const filename = option.file.name;
  const fileSuffix = filename.split('.').pop();
  if (!fileAccept.value.split(',').includes(`.${fileSuffix}`)) {
    if (isPosterImportSuffix(fileSuffix || '')) {
      ElMessage.warning(POSTER_ASSETS_DISABLED_TIP);
    }
    return;
  }
  if (fileSuffix === 'svg') {
    const dataText = await getImageText(option.file);
    const emptyTemplate = await generateSVGTemplate(dataText);
    await templatesStore.addTemplate(emptyTemplate);
    setCanvasTransform();
    emit('close');
    return;
  }
  if (fileSuffix === 'json') {
    const dataText = await getImageText(option.file);
    const template = JSON.parse(dataText);
    addTemplate(template);
    emit('close');
    return;
  }
  if (['jpg', 'jpeg', 'png', 'webp'].includes(fileSuffix)) {
    uploading.value = true;
    try {
      const url = await uploadDesignAsset(option.file);
      createImageElement(url);
    } catch {
      return;
    } finally {
      uploading.value = false;
    }
    emit('close');
    return;
  }
  if (['mp4'].includes(fileSuffix)) {
    uploading.value = true;
    try {
      const url = await uploadDesignAsset(option.file);
      createVideoElement(url);
    } catch {
      return;
    } finally {
      uploading.value = false;
    }
    emit('close');
    return;
  }
  uploading.value = true;
  const res = await uploadFile(option.file, fileSuffix);
  uploading.value = false;
  if (res && res.data.code === 200) {
    const template = res.data.data;
    if (!template) return;
    if (['pdf', 'ai'].includes(fileSuffix)) {
      await templatesStore.addTemplate(template);
      setCanvasTransform();
      emit('close');
      return;
    }
    await templatesStore.addTemplate(template);
    setCanvasTransform();
    emit('close');
  }
};

const setImageMask = (image: Image) => {
  if (!image.mask) return;
};

const handleExceed: UploadProps['onExceed'] = (files: File[]) => {
  uploadRef.value!.clearFiles();
  const file = files[0] as UploadRawFile;
  file.uid = genFileId();
  uploadRef.value!.handleStart(file);
};
</script>

<template>
  <ElDialog v-model="dialogVisible" title="导入文件" width="35%" class="upload-dialog" :before-close="closeUpload">
    <ElUpload
      ref="uploadRef"
      v-loading="uploading"
      class="upload-demo"
      :on-exceed="handleExceed"
      drag
      action="http"
      :http-request="uploadHandle"
      :limit="1"
      :accept="fileAccept"
    >
      <ElIcon :size="50">
        <UploadFilled />
      </ElIcon>
      <div class="el-upload__text">
        拖拽文件到这里，或者
        <em>选择文件上传</em>
      </div>
      <template #tip>
        <div class="el-upload__tip">默认支持 JSON；开启「工具 → 海报/图片/PDF/SVG」后可导入设计稿与图片</div>
      </template>
    </ElUpload>
  </ElDialog>
</template>

<style lang="scss" scoped></style>

<style>
.upload-dialog .el-dialog__header {
  text-align: left;
}
.upload-dialog .el-upload__tip {
  text-align: left;
}
.upload-dialog .el-upload-list__item-name {
  padding: 0;
}
.upload-dialog .el-upload-list__item-info {
  width: 100%;
  margin-left: 0;
}
</style>
