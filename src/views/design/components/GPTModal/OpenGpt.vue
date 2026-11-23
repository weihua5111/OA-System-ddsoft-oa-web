<!--
 * @Author: June 1601745371@qq.com
 * @Date: 2024-05-18 14:34:26
 * @LastEditors: June 1601745371@qq.com
 * @LastEditTime: 2024-05-18 15:28:58
 * @FilePath: \yft-design\src\components\GPTModal\OpenGpt.vue
 * @Description: 打开GPT窗口
-->
<script lang="ts" setup>
import { ElMessage } from 'element-plus';
import { debounce } from 'lodash-es';
import { copyText } from '@/views/design/utils/clipboard';

const props = defineProps({
  visible: {
    type: Boolean,
    required: true
  }
});
const emits = defineEmits(['close']);
const dialogVisible = ref(false);

const handleClose = debounce(function () {
  dialogVisible.value = false;
  emits('close');
}, 250);

const handleCopy = debounce(async function () {
  const result = await copyText('15972699417');
  result && ElMessage.success('复制成功');
}, 250);

watch(
  () => props.visible,
  val => {
    dialogVisible.value = val;
  }
);
</script>

<template>
  <ElDialog
    v-model="dialogVisible"
    :width="500"
    :title="$t('gpt.openGPTTitle')"
    class="upload-dialog"
    :before-close="handleClose"
    :close-on-click-modal="false"
  >
    <div>
      <div class="mb-[20px] text-center">初级可换中级可换高级可换，让前端开发更轻松高效!</div>
      <div class="mb-[20px] text-center">限时优惠，数量有限，先到先得!</div>
      <div
        class="cursor-pointer text-center text-[18px] font-bold"
        role="button"
        tabindex="0"
        @click="handleCopy"
        @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
        @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
      >
        <div>
          <IconCopyOne />
          点击复制
          <IconWechat />
          微信号:
          <ElTag>15972699417</ElTag>
        </div>
      </div>
    </div>
    <template #footer>
      <div class="dialog-footer">
        <ElButton @click="handleClose">{{ $t('default.cancel') }}</ElButton>
        <ElButton type="primary" @click="handleClose">
          {{ $t('default.ok') }}
        </ElButton>
      </div>
    </template>
  </ElDialog>
</template>
