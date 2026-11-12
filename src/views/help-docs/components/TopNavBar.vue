<script setup lang="ts">
import { ref } from 'vue';
import { useRouter } from 'vue-router';
import { NButton, NModal, NSelect } from 'naive-ui';
import { docList, hotDocs, topCategories } from '../mock/docs';

const router = useRouter();
const keyword = ref('');

function search() {
  if (!keyword.value.trim()) return;
  router.push(`/help-docs/category/all?q=${encodeURIComponent(keyword.value.trim())}`);
}

/**
 * 文库配置弹框（顶栏「文库配置」按钮触发）。
 *
 * 说明：帮文库目前是纯前端演示页，没有对应的后端配置接口，
 * 因此这里只维护弹框内的本地选项状态，「保存」关闭弹框即完成交互，
 * 不伪造请求（接上接口后把 handleSave 换成真实的读写即可）。
 */
const showConfig = ref(false);

/** 顶部菜单候选：直接用分类导航的一级分类 */
const menuOptions = topCategories.map(c => ({ label: c.name, value: c.name }));
/** 热门文档候选：首页「热门文档」区块的文档池 */
const hotDocOptions = hotDocs.map(d => ({ label: d.title, value: String(d.id) }));
/** 常用文档候选：全量文档列表 */
const commonDocOptions = docList.map(d => ({ label: d.title, value: String(d.id) }));

const topMenu = ref<string | null>(null);
const hotDoc = ref<string | null>(null);
const commonDoc = ref<string | null>(null);
/** 已选 logo 文件名（无后端，不实际上传） */
const logoName = ref('');

function handleLogoPick(e: Event) {
  logoName.value = (e.target as HTMLInputElement).files?.[0]?.name ?? '';
}

function handleSave() {
  showConfig.value = false;
}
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
            class="h-7 cursor-pointer rounded-full bg-[#1e6fff] px-4 text-[13px] text-white font-medium transition-colors hover:bg-[#1a5ce0]"
            @click="search"
          >
            搜索
          </button>
        </div>
      </div>

      <button
        class="h-8 flex cursor-pointer items-center justify-self-end gap-1.5 rounded-full border-none bg-transparent px-3 text-[13px] text-[#4e5969] transition-colors hover:bg-[#f2f3f5] hover:text-[#1e6fff]"
        @click="showConfig = true"
      >
        <!-- 原为「⚙」文本字符：不同系统/字体会渲染成 emoji 或粗细不一的齿轮。改用项目离线的 lucide 矢量齿轮（SvgIcon 走 currentColor，跟随按钮文字色变化） -->
        <SvgIcon icon="lucide:settings" class="text-[15px]" />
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

    <!--
      文库配置弹框：两列四项，与产品示意图一致
        左列：选择顶部菜单（下拉）/ 选择热门文档（下拉）
        右列：选择常用文档（下拉）/ 上传 logo（文件选择）
      用 NModal(preset=card) 而非自绘遮罩：项目全局已挂 naive-ui 主题，自带遮罩、ESC 关闭、滚动锁定与焦点处理。
    -->
    <NModal
      :show="showConfig"
      preset="card"
      title="文库配置"
      class="max-w-[92vw] w-[640px]"
      :bordered="false"
      @update:show="showConfig = $event"
    >
      <div class="grid grid-cols-2 gap-x-6 gap-y-5">
        <div>
          <div class="mb-2 text-[13px] text-[#4e5969]">选择顶部菜单</div>
          <NSelect
            :value="topMenu"
            :options="menuOptions"
            placeholder="请选择"
            clearable
            @update:value="topMenu = $event"
          />
        </div>
        <div>
          <div class="mb-2 text-[13px] text-[#4e5969]">选择常用文档</div>
          <NSelect
            :value="commonDoc"
            :options="commonDocOptions"
            placeholder="请选择"
            filterable
            clearable
            @update:value="commonDoc = $event"
          />
        </div>
        <div>
          <div class="mb-2 text-[13px] text-[#4e5969]">选择热门文档</div>
          <NSelect
            :value="hotDoc"
            :options="hotDocOptions"
            placeholder="请选择"
            filterable
            clearable
            @update:value="hotDoc = $event"
          />
        </div>
        <div>
          <div class="mb-2 text-[13px] text-[#4e5969]">上传logo</div>
          <!-- label 包裹隐藏 input：点整块虚线区即可选文件，无需 JS 触发点击 -->
          <label
            class="h-[34px] flex cursor-pointer items-center gap-2 border border-[#d0d3d9] rounded-md border-dashed px-3 text-[13px] text-[#8a8f99] transition-colors hover:border-[#1e6fff] hover:text-[#1e6fff]"
          >
            <SvgIcon icon="lucide:cloud-upload" class="text-[16px]" />
            <span class="truncate">{{ logoName || '上传文件' }}</span>
            <input type="file" accept="image/*" class="hidden" @change="handleLogoPick" />
          </label>
        </div>
      </div>
      <template #footer>
        <div class="flex justify-end gap-3">
          <NButton size="small" @click="showConfig = false">取消</NButton>
          <NButton type="primary" size="small" @click="handleSave">保存</NButton>
        </div>
      </template>
    </NModal>
  </header>
</template>
