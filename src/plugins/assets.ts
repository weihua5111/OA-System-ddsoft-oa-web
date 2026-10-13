import 'virtual:svg-icons-register';
import 'uno.css';
import '../styles/css/global.css';
// 20261010-chenweihua:OKR 十三模块的页面/组件样式全部依赖 okr-theme.css 里的 --okr-* 变量，
// 变量缺失会让 gap/padding/font-size 等声明整体失效（布局塌陷），所以必须在本入口同步引入：
// 走全局入口而非各页 import，是为了保证首屏前变量已就绪，不出现先塌陷后重排的闪烁。
import '../views/okr/style/okr-theme.css';
