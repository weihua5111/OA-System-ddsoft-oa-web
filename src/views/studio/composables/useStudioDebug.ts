/**
 * 调试模式开关：读 URL ?debug=1，关时零采样。
 *
 * 20260922-chenweihua
 * 依赖：core/debugMode.ts、vue-router
 * 被依赖：editor/index.vue
 * 约束：不落 prefs；不进 Pinia；enabled=false 时调用方不得挂 rAF / 调试 canvas。
 */

import { computed } from 'vue';
import { useRoute } from 'vue-router';
import { isStudioDebugQuery } from '../core/debugMode';

export function useStudioDebug() {
  const route = useRoute();
  const enabled = computed(() => isStudioDebugQuery(route.query.debug));
  return { enabled };
}
