<script lang="ts" setup>
import { onMounted, ref, watch } from 'vue';
import useI18n from '@/views/design/hooks/useI18n';
import useHandleTemplate from '@/views/design/hooks/useHandleTemplate';
import ReferencePopover from '@/views/design/components/ReferencePopover.vue';

const props = defineProps({
  menuRef: {
    type: null
  },
  menuPopoverRef: {
    type: null
  },
  menuVisibleRef: {
    type: Boolean,
    default: false
  }
});
const emit = defineEmits<{
  (event: 'hide'): void;
}>();
// 20260328-陈伟华-延迟到 onMounted，避免 Pinia 未就绪
let createTemplate = () => {};
let t = (key: string) => key;

onMounted(() => {
  createTemplate = useHandleTemplate().createTemplate;
  t = useI18n().t;
});

const hasHelp = ref(false);
const popoverVisible = ref(false);
const dialogVisible = ref(false);
const referenceRef = ref();
const referencePopoverRef = ref();
const setHome = (val: boolean) => {
  hasHelp.value = val;
};

const openUpload = () => {
  dialogVisible.value = true;
};

const closeUpload = () => {
  dialogVisible.value = false;
};
</script>

<template>
  <div>
    <ElPopover
      :ref="props.menuPopoverRef"
      placement="right"
      width="220"
      trigger="click"
      popper-class="home-pop"
      :virtual-ref="props.menuRef"
      virtual-triggering
      @before-enter="setHome(true)"
      @hide="setHome(false)"
    >
      <ElRow class="pop-row" @click="createTemplate()">
        <IconPlus class="pop-icon" />
        <span class="pop-text">添加模板</span>
      </ElRow>
      <ElRow class="pop-row">
        <IconNewlybuild class="pop-icon" />
        <span class="pop-text">{{ t('message.createDesign') }}</span>
      </ElRow>
      <ElRow class="pop-row" @click="openUpload">
        <IconUpload class="pop-icon" />
        <span class="pop-text">{{ t('message.uploadFiles') }}</span>
      </ElRow>
      <ElRow ref="referenceRef" class="pop-row">
        <IconDividingLine class="pop-icon" />
        <span class="pop-text">{{ t('message.referenceLine') }}</span>
      </ElRow>
    </ElPopover>
    <FileUpload :visible="dialogVisible" @close="closeUpload" />
    <ReferencePopover :reference-ref="referenceRef" :reference-popover-ref="referencePopoverRef" />
  </div>
</template>

<style lang="scss" scoped>
.home-pop {
  margin: 10px;
  padding: 0;
}
.pop-row {
  margin: 0 10px;
  font-size: 15px;
  padding: 10px 15px;
  cursor: pointer;
  .pop-icon {
    font-size: 20px;
  }

  .pop-text {
    padding-left: 15px;
  }
}
.pop-row:hover {
  border-radius: $borderRadius;
  background-color: $hoverColor;
}
</style>
