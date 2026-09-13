import type { App } from 'vue';
import Contextmenu from './contextmenu';
import ClickOutside from './clickOutside';
import DropImage from './dropImage';

/**
 * 20260913-chenweihua-勿再注册名为 contextmenu 的指令。
 * Avue 会注册同名指令；设计器先装时 Avue 再 app.use 会触发
 * Directive "contextmenu" has already been registered。
 * 设计器改用 design-contextmenu（模板：v-design-contextmenu）。
 */
function safeDirective(app: App, name: string, directive: object) {
  const registered = app._context.directives || {};
  if (registered[name]) {
    delete registered[name];
  }
  app.directive(name, directive as any);
}

export default {
  install(app: App) {
    safeDirective(app, 'design-contextmenu', Contextmenu);
    safeDirective(app, 'click-outside', ClickOutside);
    safeDirective(app, 'drop-image', DropImage);
  }
};
