<script lang="ts">
// 20260802-改造：原为 re-export 旧版 Naive UI 版 UserSelector（workflow/components/UserSelector.vue）。
// 现在统一指向文档版 UserSelector（设计器版，el-dialog，ref+show() 接入，事件 @confirm）。
// 接入指南见 docs/20260515-UserSelector 用户选择器使用指南.md
import UserSelector from '@/views/design/components/UserSelector/index.vue';

export default UserSelector;
</script>
