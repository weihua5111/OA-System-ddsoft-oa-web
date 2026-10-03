<!--
 * @Author: June
 * @Description: 图片描边
 * @Date: 2024-04-12 21:12:06
 * @LastEditors: June
 * @LastEditTime: 2024-04-14 10:25:55
-->
<script lang="ts" setup>
import { storeToRefs } from 'pinia';
import { useMainStore } from '@/views/design/store';
import { RightStates } from '@/views/design/types/elements';

const { rightState } = storeToRefs(useMainStore());

const changeElementEffect = () => {
  rightState.value = RightStates.ELEMENT_EFFECT;
};
</script>

<template>
  <div>
    <ElRow>
      <ElCol :span="18">
        <ElButton size="large" class="full-btn">{{ $t('style.specialEffects') }}</ElButton>
      </ElCol>
      <ElCol :span="6">
        <ElButton size="large" class="full-btn btn-right" @click="changeElementEffect">
          <IconTransferData />
        </ElButton>
      </ElCol>
    </ElRow>
  </div>
</template>

<style lang="scss" scoped>
// 2026-10-03 chenweihua：外观tab精致化 - 特效入口按钮统一圆角
.full-btn {
  width: 98%;
  border-radius: 6px;

  .btn-right {
    display: flex;
    justify-content: flex-end;
  }
}
</style>
