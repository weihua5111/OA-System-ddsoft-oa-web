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
// 20261022-chenweihua:办件进度页（/affair-progress）的暗色主题令牌（--ap-*）。
// 同样走全局入口，理由见上一条。
import '../views/_business/affair-progress/styles/theme.css';
// 20261022-chenweihua:流程定义页（/workflow/workflow/definition）的暗色主题令牌（--wfd-*）。
import '../views/_business/workflow/workflow/definition/styles/theme.css';
// 20261022-chenweihua:登录页面编辑器（/svc/login-editor/:templateId）的暗色主题令牌（--svc-*）。
import '../views/_common/svc-login-editor/styles/theme.css';
// 20261022-chenweihua:文件管理页（/filemanager/filemanager）的暗色主题令牌（--fm-*）。
// 这组令牌还负责把普通元素上的 var(--n-*, 浅色回退值) 换成主题感知值 ——
// naive-ui 的 --n-* 变量只挂在它自己的组件根节点上，普通 div 取不到，
// 不换的话暗色里会出现纯白面板与亮白描边。详见 styles/theme.css 头部说明。
import '../views/_business/filemanager/filemanager/styles/theme.css';
// 20261103-chenweihua:CRM 模块视觉基线（--crm-* 令牌 + 筛选行/工具栏/表格共享类）。
// CRM 有 75 个页面用 CrmPageShell、30 个用 CrmListToolbar、52 个用 CrmListFooter，
// 但筛选条却有 33 个各自命名的 class —— 同一个模块里翻两页像两个系统。
// 这份令牌走全局入口，理由与上面 okr-theme.css 相同（暗色规则在 scoped 里不生效）。
import '../views/crms/styles/crm-theme.css';
// 20261115-chenweihua:帮文库（/help-docs 首页/分类/详情/记录页）的深/浅色令牌（--hd-*）。
// 同样走全局入口：html.dark 覆盖规则必须在非 scoped 的全局样式里才能生效，
// 且首屏前变量就绪，避免先浅色后深色的闪烁。详见 theme.css 头部说明。
import '../views/help-docs/theme.css';
