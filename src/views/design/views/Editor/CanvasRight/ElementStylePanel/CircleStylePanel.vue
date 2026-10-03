<script lang="ts" setup>
import ElementPosition from '../Components/ElementPosition.vue';
import ElementOpacity from '../Components/ElementOpacity.vue';
import ElementOutline from '../Components/ElementOutline.vue';
import ElementShadow from '../Components/ElementShadow.vue';
import ElementFill from '../Backgrounds/ElementFill.vue';
</script>

<template>
  <div class="shape-style-panel">
    <ElementPosition />
    <ElDivider style="margin: 12px 0" />
    <ElementFill />
    <ElDivider style="margin: 12px 0" />
    <ElementOutline />
    <ElDivider style="margin: 12px 0" />
    <ElementShadow :has-shadow="false" />
    <ElDivider style="margin: 12px 0" />
    <ElementOpacity />
  </div>
</template>

<style lang="scss" scoped>
// 2026-10-03 chenweihua：外观tab精致化 - 圆形面板统一紧凑布局
.shape-style-panel {
  user-select: none;
}
.row {
  width: 100%;
  display: flex;
  align-items: center;
  margin-bottom: 8px;
}
.font-size-btn {
  padding: 0;
}
.slider {
  flex: 3;
}
.mb-10 {
  margin-bottom: 8px;
}
.full-row {
  flex: 1;
  width: 100%;
}

.gradient-box {
  display: flex;
  flex: 1;
  .el-button {
    width: 100%;
  }
}

.mt-10 {
  margin-top: 8px;
}
.full-group {
  display: flex;
  flex: 1;
  .el-button {
    width: 50%;
  }
}

.tooltip-popover {
  .el-button {
    width: 100%;
    border-radius: 0;
  }
  .font-color {
    border-top-left-radius: 4px;
    border-bottom-left-radius: 4px;
    border-right: 0;
  }
  .high-light {
    border-right: 0;
  }
}
.font-size {
  border-top-left-radius: 0;
  border-bottom-left-radius: 0;
}
</style>
