<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref } from 'vue';
import { useRouter } from 'vue-router';
import { topCategories } from '../mock/docs';

const router = useRouter();
const keyword = ref('');

function search() {
  if (!keyword.value.trim()) return;
  router.push(`/help-docs/category/all?q=${encodeURIComponent(keyword.value.trim())}`);
}

// OA blank layout 的 .page-host 锁了 overflow:hidden + 100vh，这里放开让文库页整页滚动
let lockedEls: HTMLElement[] = [];
onMounted(() => {
  document.body.style.overflow = '';
  document.documentElement.style.overflow = '';
  const host = document.querySelector('.page-host') as HTMLElement | null;
  if (host) {
    lockedEls = [host, host.parentElement as HTMLElement].filter(Boolean) as HTMLElement[];
    lockedEls.forEach(el => {
      el.style.overflow = 'visible';
      el.style.height = 'auto';
      el.style.maxHeight = 'none';
    });
  }
});
onBeforeUnmount(() => {
  lockedEls.forEach(el => {
    el.style.overflow = '';
    el.style.height = '';
    el.style.maxHeight = '';
  });
  lockedEls = [];
});
</script>

<template>
  <header class="sticky top-0 z-40 bg-white">
    <div class="grid grid-cols-[1fr_auto_1fr] mx-auto max-w-[1440px] items-center gap-4 px-6 py-3">
      <RouterLink to="/help-docs" class="flex shrink-0 items-center justify-self-start gap-2">
        <span class="h-8 w-8 flex items-center justify-center rounded-lg bg-[#1e6fff] text-[16px] text-white font-bold">
          帮
        </span>
        <span class="text-[20px] text-[#1f2329] font-bold">帮文库</span>
      </RouterLink>

      <div class="max-w-[800px] w-full justify-self-center">
        <div class="h-9 flex items-center rounded-full bg-[#f2f3f5] px-4">
          <input
            v-model="keyword"
            class="flex-1 border-none bg-transparent text-[14px] outline-none placeholder:text-[#a9aeb8]"
            placeholder="搜索文档、模板、合同、试题..."
            @keyup.enter="search"
          />
          <button
            class="ml-2 h-7 rounded-full bg-[#1e6fff] px-4 text-[13px] text-white font-medium transition-colors hover:bg-[#1a5ce0]"
            @click="search"
          >
            搜索
          </button>
        </div>
      </div>

      <button
        class="h-8 flex items-center justify-self-end gap-1.5 rounded-full px-3 text-[13px] text-[#4e5969] transition-colors hover:bg-[#f2f3f5] hover:text-[#1e6fff]"
      >
        <span class="text-[15px]">⚙</span>
        文库配置
      </button>
    </div>

    <!-- 分类导航整条与页面同底色（#f5f6f8），卡片不再单独铺白底，hover 只靠位移与文字变色反馈 -->
    <nav class="bg-[#f5f6f8]">
      <div class="grid grid-cols-5 mx-auto max-w-[1440px] gap-3 px-6 py-3">
        <RouterLink
          v-for="c in topCategories"
          :key="c.name"
          :to="`/help-docs/category/${c.name}`"
          class="group px-4 py-3 transition-all duration-200 hover:-translate-y-0.5"
        >
          <div class="text-center text-[16px] text-[#1f2329] font-bold transition-colors group-hover:text-[#1e6fff]">
            {{ c.name }}
          </div>
          <div
            class="mt-1.5 max-h-[18px] flex flex-wrap justify-center gap-x-3 gap-y-1 overflow-hidden text-[12px] text-[#8a8f99] transition-all duration-200 group-hover:max-h-[80px]"
          >
            <span v-for="s in c.subs" :key="s" class="cursor-pointer leading-[18px] hover:text-[#1e6fff]">{{ s }}</span>
          </div>
        </RouterLink>
      </div>
    </nav>
  </header>
</template>
