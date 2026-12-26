/**
 * 按 uiSchemaId 拉取 UI Schema 的 composable。20261224：
 * - 后端 /ui-schema/views 要求 system:config:list 权限；无权限时不发请求（避免全局错误提示），直接降级；
 * - 拉取失败、视图缺失/未发布、schema 含白名单外组件或危险字段，统一降级到契约 fallback；
 * - 不渲染任意 HTML/脚本/外链，降级路径仅提供经 navigate 守卫校验的经典路由跳转。
 */
import { onMounted, ref, watch } from 'vue';
import { fetchUiSchemaViews } from '@/service/api/ui-schema';
import { useAuthStore } from '@/store/modules/auth';
import { useAuth } from '@/hooks/business/auth';
import { errText } from '../shared';
import { buildFallbackResolution, resolveUiSchemaFromViews } from './runtime';
import type { UiSchemaResolution } from './runtime';

const UI_SCHEMA_VIEW_PERMISSION = 'system:config:list';

export function useUiSchema(getUiSchemaId: () => string) {
  const authStore = useAuthStore();
  const { hasAuth } = useAuth();
  const loading = ref(false);
  const resolution = ref<UiSchemaResolution | null>(null);

  async function load(): Promise<void> {
    const id = (getUiSchemaId() || '').trim();
    if (!id) {
      resolution.value = buildFallbackResolution('', '未提供 uiSchemaId，已降级');
      return;
    }
    loading.value = true;
    try {
      if (!authStore.isLogin) {
        resolution.value = buildFallbackResolution(id, '未登录，无法读取 /ui-schema/views，已降级到 fallback');
        return;
      }
      if (!hasAuth(UI_SCHEMA_VIEW_PERMISSION)) {
        resolution.value = buildFallbackResolution(
          id,
          `当前账号缺少 ${UI_SCHEMA_VIEW_PERMISSION} 权限（后端 /ui-schema/views 强制要求），已降级到 fallback`
        );
        return;
      }
      const views = await fetchUiSchemaViews();
      resolution.value = resolveUiSchemaFromViews(id, Array.isArray(views) ? views : []);
    } catch (e) {
      resolution.value = buildFallbackResolution(id, `读取 /ui-schema/views 失败：${errText(e)}，已降级到 fallback`);
    } finally {
      loading.value = false;
    }
  }

  onMounted(load);
  watch(getUiSchemaId, () => {
    load();
  });

  return { loading, resolution, reload: load };
}
