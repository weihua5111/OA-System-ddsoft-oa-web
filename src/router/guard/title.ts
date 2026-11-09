import type { Router } from 'vue-router';
import { useTitle } from '@vueuse/core';
import { setDocumentTitle } from '@/utils/document-title';
import { $t } from '@/locales';

export function createDocumentTitleGuard(router: Router) {
  router.afterEach(to => {
    const { i18nKey, title } = to.meta;

    const documentTitle = i18nKey ? $t(i18nKey) : title;

    // 20261109-chenweihua：应用窗口的标题已锁定为应用名，这里只在同一路由内保留，
    // 跳离应用页面后自动解锁并按路由 meta 写入
    setDocumentTitle(documentTitle, to.path);
    // 同步到 vueuse 的响应式标题状态，页面内部改标题的逻辑仍可正常联动
    if (document.title === documentTitle) useTitle(documentTitle);
  });
}
