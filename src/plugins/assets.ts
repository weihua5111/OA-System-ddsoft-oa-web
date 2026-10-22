import 'virtual:svg-icons-register';
import 'uno.css';
import '../styles/css/global.css';
// 20261010-chenweihua:OKR 十三模块的页面/组件样式全部依赖 okr-theme.css 里的 --okr-* 变量，
// 变量缺失会让 gap/padding/font-size 等声明整体失效（布局塌陷），所以必须在本入口同步引入：
// 走全局入口而非各页 import，是为了保证首屏前变量已就绪，不出现先塌陷后重排的闪烁。
import '../views/okr/style/okr-theme.css';
// 20261022-chenweihua:腾讯日历「日程管理」复刻页的暗色主题令牌（--rili-*）。
// 必须走全局入口：令牌里的 html.dark 规则若留在页面自身的 <style scoped> 里，
// 会被编译成 html.dark[data-v-xxx] 而永远不生效；放全局才能让整页跟随系统深浅色切换。
import '../views/_business/rili-calendar/styles/theme.css';
