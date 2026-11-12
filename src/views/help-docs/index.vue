<script setup lang="ts">
import { ref } from 'vue';
import SectionBlock from './components/SectionBlock.vue';
import DocTypeIcon from './components/DocTypeIcon.vue';
import TopNavBar from './components/TopNavBar.vue';
import { hotDocs, recentBig, recentLinks } from './mock/docs';

// 首页仅保留两个区块，各自维护当前激活的页签
const hotTab = ref('当前热门');
const recentTab = ref('合同范本');
</script>

<template>
  <div class="min-h-screen flex flex-col bg-[#f5f6f8]">
    <TopNavBar />
    <main class="mx-auto max-w-[1440px] w-full flex-1 px-6 py-5">
      <!-- 最近阅读置顶，热门文档其次；其余区块（考试真题/职场办公/精品推荐/文档列表）已下线 -->
      <section class="mb-6">
        <div class="mb-4 flex items-center gap-5 border-b border-[#ebedf0]">
          <span
            v-for="t in ['最近阅读', '考试试卷', '合同范本', '年终总结']"
            :key="t"
            class="cursor-pointer pb-2 text-[16px] transition-colors"
            :class="
              t === recentTab
                ? 'text-[#1f2329] font-bold border-b-2 border-[#00b96b] -mb-px'
                : 'text-[#8a8f99] hover:text-[#4e5969]'
            "
            @click="recentTab = t"
          >
            {{ t }}
          </span>
        </div>

        <div class="rounded-lg bg-white p-4">
          <div class="grid grid-cols-2 mb-5 gap-3 lg:grid-cols-7 md:grid-cols-4 sm:grid-cols-3">
            <div
              v-for="d in recentBig"
              :key="d.id"
              class="group cursor-pointer"
              @click="$router.push(`/help-docs/doc/${d.id}`)"
            >
              <div class="aspect-[3/4] overflow-hidden rounded bg-[#f5f6f8]">
                <div class="p-2 space-y-1.5">
                  <div class="h-[4px] w-full rounded-sm bg-gray-200"></div>
                  <div class="h-[4px] w-10/12 rounded-sm bg-gray-200"></div>
                  <div class="h-[4px] w-full rounded-sm bg-gray-200"></div>
                  <div class="h-[4px] w-9/12 rounded-sm bg-gray-200"></div>
                  <div class="h-[4px] w-full rounded-sm bg-gray-200"></div>
                  <div class="h-[4px] w-11/12 rounded-sm bg-gray-200"></div>
                </div>
              </div>
              <div class="group-hover:text-brand line-clamp-2 mt-2 text-[13px] text-[#1f2329] leading-snug">
                {{ d.title }}
              </div>
            </div>
          </div>

          <div class="grid grid-cols-1 gap-x-8 gap-y-2.5 md:grid-cols-3">
            <div
              v-for="d in recentLinks"
              :key="d.id"
              class="hover:text-brand flex cursor-pointer items-center gap-2 text-[13px] text-[#4e5969]"
              @click="$router.push(`/help-docs/doc/${d.id}`)"
            >
              <DocTypeIcon :type="d.type" :size="16" />
              <span class="text-ellipsis">{{ d.title }}</span>
            </div>
          </div>
        </div>
      </section>

      <SectionBlock
        title="热门文档"
        :tabs="['当前热门', '考公专题', '教育资料', '常用模板', '法律合同']"
        :active-tab="hotTab"
        :docs="hotDocs"
        @update:active-tab="hotTab = $event"
      />
    </main>
  </div>
</template>
