<script setup lang="ts">
// 菜单项接口
interface MenuItem {
  name: string;
  id?: string | number;
}

defineProps<{ menuList: MenuItem[] }>();

function clickMenu(i: number, name: string) {
  window.open(`/answerfound?setid=2&name=${encodeURIComponent(name)}`, '_blank');
}
</script>

<template>
  <div class="menus">
    <div class="answer-class-right">
      <div class="answer-class-title">问题分类</div>
      <div class="answer-class-box">
        <div
          v-for="(item, is) in menuList"
          :key="is"
          class="answer-menu"
          role="button"
          tabindex="0"
          @click="clickMenu(is, item.name)"
          @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
          @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
        >
          <span class="menu-icon">📁</span>
          <span class="menu-text">{{ item.name }}</span>
        </div>
      </div>
    </div>
  </div>
</template>

<style scoped>
.answer-class-right {
  width: 408px;
  background: rgb(var(--container-bg-color));
  border-radius: 4px;
}
.answer-class-title {
  font-size: 16px;
  font-weight: 400;
  text-align: center;
  color: var(--text-1);
  padding-top: 19px;
  padding-bottom: 18px;
}
.answer-class-box {
  display: flex;
  flex-wrap: wrap;
  width: 350px;
  min-height: 342px;
  border: 1px solid #f2f2f2;
  border-right: none;
  border-bottom: none;
  margin-left: 30px;
}
.answer-menu {
  width: 116px;
  height: 113px;
  border: 1px solid #f2f2f2;
  border-top: none;
  border-left: none;
  display: flex;
  flex-direction: column;
  justify-content: center;
  align-items: center;
  cursor: pointer;
}
.menu-icon {
  font-size: 24px;
  margin-bottom: 8px;
}
.menu-text {
  font-size: 14px;
  font-weight: 400;
  text-align: center;
  color: var(--text-1);
}
</style>
