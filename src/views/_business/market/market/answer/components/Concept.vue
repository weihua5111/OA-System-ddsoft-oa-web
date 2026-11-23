<script setup lang="ts">
// 概念项接口
interface Concept {
  name: string;
  id?: string | number;
}

defineProps<{ conceptList: Concept[] }>();

function handleClick(item: Concept) {
  // emit concept click
}
</script>

<template>
  <div class="concept">
    <div class="concept-box">
      <div
        v-for="(item, is) in conceptList"
        :key="is"
        class="text"
        :class="{ 'text-active': is !== 0 }"
        role="button"
        tabindex="0"
        @click="handleClick(item)"
        @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
        @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
      >
        <span>{{ item.name }}</span>
        <span v-if="is === 0" class="text-solid"></span>
      </div>
    </div>
    <div class="mome"></div>
  </div>
</template>

<style scoped>
.concept {
  background: rgb(var(--container-bg-color));
  border-radius: 4px;
  display: flex;
  align-items: center;
  padding: 0 20px;
  justify-content: space-between;
  height: 58px;
}
.concept-box {
  display: flex;
  align-items: center;
}
.text {
  height: 58px;
  font-size: 18px;
  font-weight: 700;
  color: #1684fc;
  cursor: pointer;
  display: flex;
  flex-direction: column;
  align-items: center;
  padding-top: 19px;
  margin-right: 50px;
}
.text-active {
  color: var(--text-1);
  font-size: 16px;
  font-weight: 400;
}
.text-solid {
  display: inline-block;
  width: 30px;
  height: 2px;
  background: #1684fc;
  border-radius: 1px;
  margin-top: 10px;
}
.mome {
  width: 16px;
  height: 16px;
  background: #1f98fc;
  cursor: pointer;
  border-radius: 2px;
}
</style>
