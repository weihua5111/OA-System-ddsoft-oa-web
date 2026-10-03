<script>
import { defineComponent } from 'vue';

export default defineComponent({
  name: 'TableFormView',
  data() {
    return {};
  }
});
</script>

<template>
  <div class="_fd-table-form">
    <div v-if="$slots.default" class="_fd-tf-wrap">
      <slot></slot>
    </div>
    <div v-else class="_fc-child-empty"></div>
  </div>
</template>

<style>
._fd-table-form {
  min-height: 130px;
  width: 100%;
  border: 1px solid #ececec;
  background: #fff;
}

._fc-child-empty {
  min-height: 130px;
}

._fd-tf-wrap {
  display: flex;
  overflow: auto;
}

._fd-tf-wrap > ._fd-drag-tool {
  flex-shrink: 0;
  display: flex;
  margin: 2px;
  height: auto;
  overflow: auto;
}
</style>
