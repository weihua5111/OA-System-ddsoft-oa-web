import { request } from '@/service/request';
import type { HelpDocsConfig } from '@/types/api/help-docs';

/**
 * 20261112-chenweihua：帮文库首页配置读写。
 *
 * <p>后端 flowengine-configuration 模块以 KV 方式持久化（help_docs_config），
 * 接口只做整份配置的读写，字段含义见 {@link HelpDocsConfig}。</p>
 */

/** 查询帮文库配置（未配置时后端返回空对象） */
export function fetchFindHelpDocs() {
  return request<HelpDocsConfig>({
    url: '/config/findHelpDocs',
    method: 'get'
  });
}

/** 保存帮文库配置（整份覆盖） */
export function saveHelpDocs(data: HelpDocsConfig) {
  return request<boolean>({
    url: '/config/saveHelpDocs',
    method: 'post',
    data
  });
}
