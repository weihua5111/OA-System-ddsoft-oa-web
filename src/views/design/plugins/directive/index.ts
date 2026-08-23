import { App } from 'vue'
import Contextmenu from './contextmenu'
import ClickOutside from './clickOutside'
import DropImage from './dropImage'

export default {
  install(app: App) {
    // 检查指令是否已注册，避免热重载时重复注册警告
    // 使用 app._context.directives 来检查，而不是 globalProperties（更可靠）
    const registeredDirectives = app._context.directives || {}
    if (!registeredDirectives['contextmenu']) {
      app.directive('contextmenu', Contextmenu)
    }
    if (!registeredDirectives['click-outside']) {
      app.directive('click-outside', ClickOutside)
    }
    if (!registeredDirectives['drop-image']) {
      app.directive('drop-image', DropImage)
    }
  }
}
