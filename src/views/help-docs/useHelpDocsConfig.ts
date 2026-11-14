import { ref } from 'vue';
import { fetchFindHelpDocs } from '@/service/api/help-docs';
import type { HelpDocsConfig } from '@/types/api/help-docs';

/**
 * 20261112-chenweihua：帮文库首页配置（模块级单例）。
 *
 * <p>为什么用模块级 ref 而不是给每个组件各请求一次：
 * 顶栏要用它渲染 logo/文库名称/顶部菜单，首页要用它渲染常用/热门文件夹内容，
 * 两个组件在同一个页面同时挂载，各拉一次只会白打一次接口。</p>
 */
const config = ref<HelpDocsConfig>({});
let pending: Promise<HelpDocsConfig> | null = null;

/**
 * 加载配置。
 * - 并发/重复调用共享同一个 Promise，不会重复请求；
 * - 失败时不缓存（pending 置空），下次调用自动重试；
 * - force=true 强制重新拉取（保存成功后需要拿到后端最新值）。
 */
export function loadHelpDocsConfig(force = false): Promise<HelpDocsConfig> {
  if (!force && pending) return pending;
  pending = fetchFindHelpDocs()
    .then(res => {
      // 20261114-chenweihua：request 是 flat 封装，返回 { data, error, response }。
      // 配置本体在 res.data 里；这里以前直接把整个 flat 对象当配置存下来，
      // 导致 config.name / menuTypeId / 文件夹全部读到 undefined ——
      // 表现就是「保存成功，但重新进入文库配置后所有内容都是空的」。
      if (res.error) {
        // 失败不缓存：置空 pending，下次调用重新请求；已有配置保持不变
        pending = null;
        return config.value;
      }
      config.value = (res.data ?? {}) as HelpDocsConfig;
      return config.value;
    })
    .catch(() => {
      pending = null;
      return config.value;
    });
  return pending;
}

/** 保存成功后同步本地共享配置，避免为了刷新再打一次接口 */
export function setHelpDocsConfig(next: HelpDocsConfig) {
  config.value = next ?? {};
  pending = Promise.resolve(config.value);
}

export function useHelpDocsConfig() {
  return { config, loadHelpDocsConfig, setHelpDocsConfig };
}
