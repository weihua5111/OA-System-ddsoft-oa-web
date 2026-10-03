<script lang="ts" setup>
const props = defineProps({
  loading: {
    type: Boolean,
    default: false
  },
  tip: {
    type: String,
    default: ''
  }
});
</script>

<template>
  <div v-if="loading" class="fullscreen-spin"><Spin :tip="tip" size="large" /></div>
</template>

<style lang="scss" scoped>
.fullscreen-spin {
  position: fixed;
  top: 0;
  bottom: 0;
  left: 0;
  right: 0;
  z-index: 100;
  display: flex;
  justify-content: center;
  align-items: center;
  background-color: rgba($color: #f1f1f1, $alpha: 0.7);
}
</style>
