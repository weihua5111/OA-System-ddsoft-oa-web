<script lang="ts">
// 20261225-chenweihua：实际工作台视图由 extended-views 指向 ../dashboard.vue，
// 本文件是 elegant-router 扫描生成的同名路由视图；转发默认导出，避免两份实现分叉，
// 同时消除旧静态版里的假环比与硬编码色值（§5.2 / §5.7）。
// 注意：不能写 `export { default } from '../dashboard.vue'`——Volar 会为无显式
// default 的 SFC 合成一个默认导出，触发 TS2528 多默认导出；改为显式导入后再导出。
import Dashboard from '../dashboard.vue';

export default Dashboard;
</script>
