<script setup lang="ts">
import { computed, ref } from 'vue';
import { useRoute } from 'vue-router';
import { relatedDocs } from './mock/docs';
import DocTypeIcon from './components/DocTypeIcon.vue';
import TopNavBar from './components/TopNavBar.vue';

const route = useRoute();
const id = computed(() => String(route.params.id || ''));

const currentDoc = computed(() => ({
  id: id.value,
  title: '2024年交通安全日主题的活动总结模板',
  category: '交通安全日专题'
}));

const collected = ref(false);
const collapsed = ref(false);

// 本页为左右双栏固定高度布局：滚动只发生在正文容器内，页面根用 overflow-hidden 锁死，
// 因此不需要再改 document.body 的 overflow（全屏独立页下 document 本来就不滚）。
</script>

<template>
  <!-- 全屏独立页（layout.blank）：外层 .page-host 是 h-full + overflow:hidden，页面根同样锁高不滚，双栏在剩余空间内各自滚动 -->
  <div class="h-full min-h-0 flex flex-col overflow-hidden bg-[#f5f6f8]">
    <TopNavBar />
    <main class="mx-auto max-w-[1440px] min-h-0 w-full flex-1 overflow-hidden px-6 py-5">
      <!-- 高度由 main 的剩余空间给出（h-full），不再用 100vh 减去估算的顶栏/页脚高度：那套数值依赖 OA 框架的标签栏与页脚，全屏后已不存在 -->
      <div class="h-full flex items-start" :class="collapsed ? 'gap-0' : 'gap-3'">
        <aside
          class="max-h-full flex flex-col shrink-0 overflow-hidden rounded-lg bg-white transition-all duration-200"
          :class="collapsed ? 'w-0 opacity-0' : 'w-[220px] opacity-100'"
        >
          <div
            class="flex shrink-0 items-center justify-between border-b border-[#f0f1f3] px-3 py-2.5 text-[14px] text-[#1f2329] font-bold"
          >
            <span class="truncate">{{ currentDoc.category }}</span>
            <button
              class="px-1 text-[14px] text-[#8a8f99] hover:text-[#1e6fff]"
              title="收起侧栏"
              @click="collapsed = true"
            >
              ‹
            </button>
          </div>
          <div class="scrollbar-hide flex-1 overflow-y-auto">
            <div
              v-for="d in relatedDocs"
              :key="d.id"
              class="cursor-pointer border-b border-[#f5f6f8] px-3 py-2.5 hover:bg-[#fafbfc]"
            >
              <div class="flex items-start gap-2">
                <DocTypeIcon :type="d.type" :size="14" class="mt-0.5 shrink-0" />
                <div class="min-w-0 flex-1">
                  <div
                    class="text-ellipsis text-[12px] leading-snug"
                    :class="d.id === 102 ? 'text-[#1e6fff] font-medium' : 'text-[#1f2329]'"
                  >
                    {{ d.title }}
                  </div>
                  <div class="mt-0.5 text-[11px] text-[#a9aeb8]">{{ d.views }} {{ d.collects }}收藏</div>
                </div>
              </div>
            </div>
          </div>
        </aside>

        <div class="h-full min-w-0 flex flex-col flex-1">
          <div class="mb-3 flex shrink-0 items-center gap-3 rounded-lg bg-white px-5 py-3">
            <button
              v-if="collapsed"
              class="shrink-0 px-1 text-[16px] text-[#8a8f99] leading-none hover:text-[#1e6fff]"
              title="展开侧栏"
              @click="collapsed = false"
            >
              ›
            </button>
            <DocTypeIcon type="word" :size="22" />
            <h1 class="truncate text-[16px] text-[#1f2329] font-bold">{{ currentDoc.title }}</h1>
            <div class="flex-1"></div>
            <!--
              收藏/分享为纯文字操作：项目 reset.css 未重置按钮背景，这里显式透明化并去掉边框，
              用与"编辑文档"一致的 h-8 高度对齐，hover 时才出现浅色底作为可点反馈。
            -->
            <button
              class="h-8 flex cursor-pointer items-center gap-1.5 rounded-md border-none bg-transparent px-3 text-[13px] text-[#4e5969] transition-colors hover:bg-[#f5f6f8] hover:text-[#1e6fff]"
              @click="collected = !collected"
            >
              <span class="text-[15px] leading-none" :class="collected ? 'text-[#ff9500]' : ''">
                {{ collected ? '★' : '☆' }}
              </span>
              收藏
            </button>
            <button
              class="h-8 flex cursor-pointer items-center gap-1.5 rounded-md border-none bg-transparent px-3 text-[13px] text-[#4e5969] transition-colors hover:bg-[#f5f6f8] hover:text-[#1e6fff]"
            >
              <span class="text-[15px] leading-none">⤴</span>
              分享
            </button>
            <button
              class="h-8 flex items-center gap-1 border border-[#1e6fff] rounded px-4 text-[13px] text-[#1e6fff] transition-colors hover:bg-[#1e6fff] hover:text-white"
            >
              <span>✎</span>
              编辑文档
            </button>
          </div>

          <div class="min-h-0 flex-1 overflow-y-auto rounded-lg bg-white px-6 py-8">
            <div
              class="w-full bg-white px-12 py-10 text-[15px] text-[#2b2b2b] leading-[1.9] shadow-[0_2px_12px_rgba(0,0,0,0.06)]"
            >
              <h1 class="mb-6 text-center text-[22px] font-bold">2024年交通安全日主题的活动总结模板</h1>
              <p class="mb-6 text-center text-[16px] text-gray-600">活动总结模板</p>
              <p class="mb-4">标题：____年交通安全日主题活动总结</p>

              <h2 class="mb-3 mt-6 text-[18px] font-bold">一、活动背景</h2>
              <p class="mb-4 text-justify indent-8">
                ____年交通安全日主题活动于 XX 年 XX 月 XX 日在 XX
                市举行，旨在提高公众对交通安全的认识，促进交通文明，减少交通事故发生。本次活动得到了市交通管理局、公安局等相关单位的大力支持和协助。
              </p>

              <h2 class="mb-3 mt-6 text-[18px] font-bold">二、活动内容</h2>
              <h3 class="mb-2 mt-4 text-[16px] font-bold">1. 主题宣传</h3>
              <p class="mb-4 text-justify indent-8">
                本次活动以"共建交通文明，共享安全出行"为主题，通过宣传栏、横幅、海报等形式，将主题宣传贯穿始终，让人们对交通安全意识形成深刻的印象。
              </p>

              <h3 class="mb-2 mt-4 text-[16px] font-bold">2. 教育培训</h3>
              <p class="mb-4 text-justify indent-8">
                在活动现场设立了多个交通安全知识教育展板，为参与者提供了丰富的图文资料，并安排志愿者现场讲解交通标志、安全出行常识以及事故案例分析，使参与者在互动中学习、在体验中感悟。
              </p>

              <h3 class="mb-2 mt-4 text-[16px] font-bold">3. 互动体验</h3>
              <p class="mb-4 text-justify indent-8">
                活动现场设置了酒驾模拟、安全头盔佩戴体验、斑马线互动游戏等多个体验区，吸引了大量市民参与，通过沉浸式体验加深对交通安全的理解。
              </p>

              <h2 class="mb-3 mt-6 text-[18px] font-bold">三、活动成效</h2>
              <p class="mb-4 text-justify indent-8">
                本次活动共吸引市民参与约 5000 人次，发放宣传材料 8000 余份，相关话题线上阅读量突破 20
                万，有效提升了市民的交通安全意识，营造了文明出行的良好氛围。
              </p>
            </div>
          </div>
        </div>
      </div>
    </main>
  </div>
</template>
