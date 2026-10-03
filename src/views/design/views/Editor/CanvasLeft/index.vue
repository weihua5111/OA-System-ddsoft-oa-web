<script lang="ts" setup>
import Label from './Label/index.vue';
import Menu from './Menu/index.vue';
// import Thumb from "./Thumb/index.vue";
</script>

<template>
  <div class="flex">
    <Label class="z-10 h-[100vh] w-[50px] bg-[#fff]" />
    <Menu />
    <!-- <Thumb class="w-[160px] h-full flex flex-shrink-0 bg-[#fff] flex-col select-none" /> -->
  </div>
</template>
