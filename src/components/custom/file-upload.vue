<script setup lang="tsx">
import { computed, defineComponent, useAttrs } from 'vue';
import type { UploadFileInfo, UploadProps } from 'naive-ui';
import type { JSX } from 'vue/jsx-runtime';
import { fetchBatchDeleteOss } from '@/service/api/system/oss';
import { getToken } from '@/store/modules/auth/shared';
// 20261126-chenweihua：拦截可执行文件
import { beforeUploadGuard } from '@/utils/upload-guard';
import { getServiceBaseURL } from '@/utils/service';
import { AcceptType } from '@/enum/business';

const props = withDefaults(defineProps<Props>(), {
  action: `/resource/oss/upload`,
  data: undefined,
  defaultUpload: true,
  showTip: true,
  max: 5,
  accept: undefined,
  fileSize: 5,
  uploadType: 'file'
});

defineOptions({
  name: 'FileUpload'
});

interface Props {
  action?: string;
  data?: Record<string, any>;
  defaultUpload?: boolean;
  showTip?: boolean;
  max?: number;
  accept?: string;
  fileSize?: number;
  uploadType?: 'file' | 'image';
}

const accept = computed(() => {
  if (props.accept) {
    return props.accept;
  }
  return props.uploadType === 'file' ? AcceptType.File : AcceptType.Image;
});

const attrs = useAttrs() as UploadProps;

let fileNum = 0;
const fileList = defineModel<UploadFileInfo[]>('fileList', {
  default: () => []
});

const TooltipContent = defineComponent({
  setup() {
    const startTip = <>请上传</>;

    const maxTip = (
      <>
        数量不超过 <b class="text-info"> {props.max}个</b>，
      </>
    );

    const fileSizeTip = (
      <>
        大小不超过 <b class="text-info"> {props.fileSize}MB</b>，
      </>
    );

    const acceptTip = (
      <>
        格式为 <b class="text-info"> {props.accept?.replaceAll(',', ', ')} </b>
      </>
    );

    const tips: JSX.Element[] = [];
    if (props.max) tips.push(maxTip);
    if (props.fileSize) tips.push(fileSizeTip);
    if (props.accept) tips.push(acceptTip);

    const endTip = (
      <>
        {tips.length ? '的文件' : ''}
        {props.uploadType === 'file' ? '文件' : '图片'}
      </>
    );

    return () => (
      <NP depth={3}>
        {startTip}
        {tips.map(tip => tip)}
        {endTip}
      </NP>
    );
  }
});

const isHttpProxy = import.meta.env.DEV && import.meta.env.VITE_HTTP_PROXY === 'Y';
const { baseURL } = getServiceBaseURL(import.meta.env as Env.ImportMeta, isHttpProxy);

const headers: Record<string, string> = {
  Authorization: `Bearer ${getToken()}`,
  clientid: import.meta.env.VITE_APP_CLIENT_ID!
};

function beforeUpload(options: { file: UploadFileInfo; fileList: UploadFileInfo[] }) {
  fileNum += 1;
  const { file } = options;
  // 20261126-chenweihua：拦截可执行文件
  if (!beforeUploadGuard(file)) return false;

  // 检测文件类型
  if (accept.value) {
    const fileName = file.name.split('.');
    const fileExt = `.${fileName[fileName.length - 1]}`;
    const isTypeOk = accept.value.split(',')?.includes(fileExt);
    if (!isTypeOk) {
      window.$message?.error(`文件格式不正确，请上传${accept.value}格式文件!`);
      return false;
    }
  }
  // 检测文件名是否包含特殊字符
  if (file.name.includes(',')) {
    window.$message?.error('文件名不正确，不能包含英文逗号!');
    return false;
  }
  // 检测文件大小
  if (props.fileSize && file.file?.size) {
    const isLt = file.file?.size / 1024 / 1024 < props.fileSize;
    if (!isLt) {
      window.$message?.error(`上传文件大小不能超过 ${props.fileSize} MB!`);
      return false;
    }
  }
  return true;
}

function isErrorState(xhr: XMLHttpRequest) {
  const responseText = xhr?.responseText;
  const response = JSON.parse(responseText);
  return response.code !== 200;
}

function handleFinish(options: { file: UploadFileInfo; event?: ProgressEvent }) {
  fileNum -= 1;
  const { file, event } = options;
  const responseText = (event?.target as XMLHttpRequest | null | undefined)?.responseText;
  // responseText 运行时可能为 undefined（历史代码直接 JSON.parse），仅补类型断言，保持原取值
  const response = JSON.parse(responseText as string);
  const oss: Api.System.Oss = response.data;
  fileList.value.find(item => item.id === file.id)!.id = String(oss.ossId);
  file.id = String(oss.ossId);
  file.url = oss.url;
  file.name = oss.fileName;
  if (fileNum === 0) {
    window.$message?.success('上传成功');
  }
  return file;
}

function handleError(options: { file: UploadFileInfo; event?: ProgressEvent }) {
  const { event } = options;
  const responseText = (event?.target as XMLHttpRequest | null | undefined)?.responseText;
  // 同上，仅补类型断言，保持历史运行时表达式
  const msg = JSON.parse(responseText as string).msg;
  window.$message?.error(msg || '上传失败');
}

async function handleRemove(file: UploadFileInfo) {
  if (file.status !== 'finished') {
    return false;
  }
  const { error } = await fetchBatchDeleteOss([file.id]);
  if (error) return false;
  window.$message?.success('删除成功');
  return true;
}
</script>

<template>
  <div class="w-full flex-col">
    <NUpload
      v-bind="attrs"
      v-model:file-list="fileList"
      :action="`${baseURL}${action}`"
      :data="data"
      :headers="headers"
      :max="max"
      :accept="accept"
      :multiple="max > 1"
      directory-dnd
      :default-upload="defaultUpload"
      :list-type="uploadType === 'image' ? 'image-card' : 'text'"
      :is-error-state="isErrorState"
      @finish="handleFinish"
      @error="handleError"
      @before-upload="beforeUpload"
      @remove="({ file }) => handleRemove(file)"
    >
      <NUploadDragger v-if="uploadType === 'file'">
        <div class="mb-12px flex-center">
          <SvgIcon icon="material-symbols:unarchive-outline" class="text-58px color-#d8d8db dark:color-#a1a1a2" />
        </div>
        <NText class="text-16px">点击或拖拽文件到本区域来上传</NText>
        <TooltipContent v-if="showTip" class="mt-8px text-center" />
      </NUploadDragger>
      <NUploadDragger v-else>
        <SvgIcon icon="material-symbols:image-arrow-up-outline" class="text-58px color-#d8d8db dark:color-#a1a1a2" />
      </NUploadDragger>
    </NUpload>
    <TooltipContent v-if="showTip && uploadType === 'image'" class="mt-12px" />
  </div>
</template>

<style scoped></style>
