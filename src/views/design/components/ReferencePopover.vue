<script lang="ts" setup>
import { ref } from 'vue';
import { ReferenceLine } from '@/views/design/extension/object/ReferenceLine';
import { useMainStore, useTemplatesStore } from '@/views/design/store';
import useCanvas from '@/views/design/views/Canvas/useCanvas';
const props = defineProps({
  referenceRef: {
    type: null
  },
  referencePopoverRef: {
    type: null
  }
});
const emit = defineEmits<{
  (event: 'add', payload: { direction: string; distance: number }): void;
}>();
const hasReference = ref(false);
const direction = ref<'horizontal' | 'vertical'>('horizontal');
const distance = ref(0);
const setReference = (val: boolean) => {
  hasReference.value = val;
};

const addReference = () => {
  const [canvas] = useCanvas();
  const ruler = canvas.ruler;
  if (!ruler) return;
  const tempReferenceLine = new ReferenceLine(Number(distance.value), {
    type: 'ReferenceLine',
    axis: direction.value,
    visible: true,
    name: 'ReferenceLine',
    selectable: true,
    hasControls: false,
    hasBorders: false,
    stroke: 'pink',
    fill: 'pink',
    originX: 'center',
    originY: 'center',
    padding: 4,
    globalCompositeOperation: 'difference'
  });
  canvas.add(tempReferenceLine);
  canvas.renderAll();
  const templatesStore = useTemplatesStore();
  templatesStore.addElement(tempReferenceLine);
};
</script>

<template>
  <div>
    <ElPopover
      :ref="props.referencePopoverRef"
      placement="right"
      trigger="click"
      :popper-style="{ padding: 0 }"
      width="240"
      :virtual-ref="props.referenceRef"
      virtual-triggering
      @before-enter="setReference(true)"
      @hide="setReference(false)"
    >
      <ElRow class="reference-pop-row">
        <ElCol :span="8" class="reference-pop-text">{{ $t('default.direction') }}</ElCol>
        <ElCol :span="16" class="reference-pop-direction">
          <ElRadioGroup v-model="direction">
            <ElRadio value="vertical" size="small">X {{ $t('style.axis') }}</ElRadio>
            <ElRadio value="horizontal" size="small">Y {{ $t('style.axis') }}</ElRadio>
          </ElRadioGroup>
        </ElCol>
      </ElRow>
      <ElRow class="reference-pop-row">
        <ElCol :span="6" class="reference-pop-text">{{ $t('style.position') }}</ElCol>
        <ElCol :span="18">
          <ElRow class="reference-flex-end">
            <ElCol :span="10">
              <ElInput v-model="distance" size="small"></ElInput>
            </ElCol>
            <ElCol :span="4" class="reference-pop-text reference-flex-end">px</ElCol>
          </ElRow>
        </ElCol>
      </ElRow>
      <ElRow class="reference-pop-btn">
        <ElButton size="small" @click="setReference(false)">{{ $t('default.cancel') }}</ElButton>
        <ElButton size="small" type="primary" @click="addReference">{{ $t('default.ok') }}</ElButton>
      </ElRow>
    </ElPopover>
  </div>
</template>

<style lang="scss" scoped>
.reference-pop-row {
  font-size: 13px;
  padding: 8px 15px;
  display: flex;
  .reference-pop-direction {
    display: flex;
    justify-content: flex-end;
  }
  .reference-pop-text {
    display: flex;
    align-items: center;
  }
  .reference-flex-end {
    justify-content: flex-end;
  }
}
.reference-pop-btn {
  font-size: 13px;
  padding: 8px 15px;
  justify-content: flex-end;
}
:deep(.el-radio-group) {
  flex-wrap: nowrap;
}
</style>
