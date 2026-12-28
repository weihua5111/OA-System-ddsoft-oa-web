<script setup lang="ts">
// 20261225-chenweihua：页面级 AI 解读轻量包装。
// 各一级菜单分组代表页只需挂载 <PageAiAdvice page-key="nav/path" />；
// 预设集中在 demo/ext/copilot-global.ts 的 PAGE_ADVICE。
// 20261227-chenweihua（AUDIT-TOP-TIER 3.0 L3）：
// 1. 有 PAGE_ADVICE 预设：保留原预设文案，并由 AiAdvice 叠加本地规则引擎的 5 个生产力区块；
// 2. 无预设页面（原 161 页）：演示态按 demo/ext/ai-advisor-rules.ts 的分组/前缀/标题画像生成
//    确定性兜底建议（含实时数据源的核心链路与专项页由引擎深化），绝大多数页面都有可用面板；
// 3. 详情页/编辑器/移动端预览/外链与 iframe 跳转页在无预设时豁免，不挂载面板；
// 4. 后台数据态严格保持旧行为：仅在存在预设时挂载，模型逻辑不受兜底引擎影响。
import { computed } from 'vue';
import { useRoute } from 'vue-router';
import { PAGE_ADVICE } from '../demo/ext/copilot-global';
import { demoMode } from '../demo/mode';
import { isAiAdvisorExempt } from '../demo/ext/ai-advisor-rules';
import AiAdvice from './AiAdvice.vue';

const props = defineProps<{
  /** nav.ts 中去掉 /audit/ 前缀的路径；不传时按当前路由推导 */
  pageKey?: string;
}>();

const route = useRoute();

const key = computed(() => {
  const raw = props.pageKey || (route.path || '').replace(/^\/audit\//, '');
  return raw.replace(/^\/audit\//, '').replace(/\/+$/, '');
});

const advice = computed(() => PAGE_ADVICE[key.value] || null);

/** 无预设时才应用豁免名单；有预设的页面（含外链配置页）保留原预设，不受豁免影响 */
const exempt = computed(() => !advice.value && isAiAdvisorExempt(key.value));

/**
 * 挂载策略：
 * - 有预设：演示态/后台态均挂载（后台态沿用模型逻辑，props.advice 仅在演示态生效）；
 * - 无预设：仅演示态挂载以呈现确定性兜底画像；后台态保持“无预设不渲染”的旧行为，避免批量模型请求；
 * - 豁免页（无预设）：不渲染。
 */
const showPanel = computed(() => {
  if (advice.value) return true;
  if (!demoMode.value) return false;
  return !exempt.value;
});
</script>

<template>
  <!-- 演示态：预设文案 + L3 引擎区块（无预设时为确定性兜底画像）；后台态：原模型逻辑 -->
  <AiAdvice v-if="showPanel" :advice="advice" :page-key="key" />
</template>
