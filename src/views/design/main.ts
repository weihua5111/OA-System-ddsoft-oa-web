import { createApp } from "vue"
import { createPinia } from "pinia"
import App from "./App.vue"
import router from './router'; 
import { setupI18n } from '@/views/design/plugins/i18n'
// 20260106-阚宇桐-导入路由守卫
import { setupRouterGuards } from '@/views/design/router/guards'
// 20260129-阚宇桐-导入会话检查
import { startSessionCheck } from '@/views/design/utils/sessionCheck'

// 20260317-阚宇桐-性能优化：移除主入口的 fabric 扩展同步加载
// fabric 扩展将在 Editor 组件中按需加载，大幅减少首屏加载时间
// import "@/extension/index"
import 'element-plus/dist/index.css'
import "@icon-park/vue-next/styles/index.css"
import "@/assets/style/global.scss"
import "@/assets/style/font.scss"
import "@/assets/style/element-plus.scss"
import "@/assets/style/tailwindcss.scss"
import "@/assets/styles/design-isolated.scss"

import SvgIcon from "@/views/design/icons"
import Icon from "@/views/design/plugins/icon"
import Component from "@/views/design/plugins/component"
import Directive from "@/views/design/plugins/directive"

import "virtual:svg-icons-register"

async function start() {
    const app = createApp(App);
    await setupI18n(app)
    app.use(router);
    app.use(createPinia());
    app.use(Icon);
    app.use(SvgIcon);
    // 20260328-阚宇桐-组件中所有 store 调用已欢到 onMounted，不再依赖加载顺序
    app.use(Component);
    console.log('[main] Component 模块内容:', Component)
    app.use(Directive);
    
    // 20260106-阚宇桐-注册路由守卫，检查SSO登录状态
    setupRouterGuards(router)
    
    // 20260129-阚宇桐-启动会话检查，保持登录状态
    startSessionCheck()
    
    app.mount("#app");
}

start()
