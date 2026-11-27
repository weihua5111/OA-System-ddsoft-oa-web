<script setup lang="ts">
// 20261126-chenweihua：问答管理端——分类/标签/问题三页签（照 app-classify 表格+弹窗形态）。
// 路由 meta 权限 answer:admin:list 由 T19 接线；治理按钮统一走 answer:admin:edit（perms.ts 常量 + v-auth/hasAuth）。
// 单文件超 500 行红线，按 brief 拆到 components/Admin*Tab.vue；show:lazy 切签不丢已加载数据。
// 20261127-chenweihua：各页签的筛选/操作条上提到页签导航行右侧（NTabs #suffix），与页签同一行显示，省掉一整行纵向空间。
// 依赖：naive-ui、components/Admin{Category,Tag,Question}Tab.vue、perms.ts。筛选值存父级，子页签只负责「按生效条件查询」。
import { ref } from 'vue';
import { NButton, NInput, NSelect } from 'naive-ui';
import AdminCategoryTab from './components/AdminCategoryTab.vue';
import AdminTagTab from './components/AdminTagTab.vue';
import AdminQuestionTab from './components/AdminQuestionTab.vue';
import { ANSWER_ADMIN_PERMS } from './perms';

defineOptions({ name: 'AnswerAdmin' });

type AdminTab = 'category' | 'tag' | 'question';

const activeTab = ref<AdminTab>('category');

/*
  页签用 show:lazy 懒挂载，未激活过的页签没有组件实例（ref 为 null）；
  工具条只渲染当前激活页签的控件，所以点击时对应实例必然已挂载。
*/
const categoryTabRef = ref<InstanceType<typeof AdminCategoryTab> | null>(null);
const tagTabRef = ref<InstanceType<typeof AdminTagTab> | null>(null);
const questionTabRef = ref<InstanceType<typeof AdminQuestionTab> | null>(null);

/* 标签页签：关键词 */

const tagKeyword = ref('');

function onTagSearch() {
  tagTabRef.value?.search(tagKeyword.value);
}

function onTagReset() {
  tagKeyword.value = '';
  onTagSearch();
}

/* 问题页签：状态 + 关键词 */

const questionStatus = ref('');
const questionKeyword = ref('');

const statusOptions = [
  { label: '全部状态', value: '' },
  { label: '待解决', value: 'open' },
  { label: '已解决', value: 'resolved' },
  { label: '已关闭', value: 'closed' }
];

function onQuestionSearch() {
  questionTabRef.value?.search({ status: questionStatus.value, keyword: questionKeyword.value });
}

function onQuestionReset() {
  questionStatus.value = '';
  questionKeyword.value = '';
  onQuestionSearch();
}
</script>

<template>
  <div class="answer-admin">
    <NTabs v-model:value="activeTab" type="line" animated display-directive="show:lazy">
      <!-- 页签行右侧工具条：懒挂载下 ref 可能为空，统一用可选链兜底 -->
      <template #suffix>
        <!-- 分类：新增/刷新 -->
        <template v-if="activeTab === 'category'">
          <NButton v-auth="ANSWER_ADMIN_PERMS.edit.code" size="small" type="primary" @click="categoryTabRef?.openAdd()">
            新增分类
          </NButton>
          <NButton size="small" :loading="Boolean(categoryTabRef?.loading)" @click="categoryTabRef?.reload()">
            刷新
          </NButton>
        </template>

        <!-- 标签：关键词搜索 -->
        <template v-else-if="activeTab === 'tag'">
          <NInput
            v-model:value="tagKeyword"
            size="small"
            placeholder="搜索标签名称"
            clearable
            class="admin-filter"
            @keyup.enter="onTagSearch"
            @clear="onTagSearch"
          />
          <NButton size="small" type="primary" @click="onTagSearch">搜索</NButton>
          <NButton size="small" @click="onTagReset">重置</NButton>
        </template>

        <!-- 问题：状态 + 关键词 -->
        <template v-else>
          <NSelect
            v-model:value="questionStatus"
            size="small"
            :options="statusOptions"
            class="admin-select"
            @update:value="onQuestionSearch"
          />
          <NInput
            v-model:value="questionKeyword"
            size="small"
            placeholder="搜索标题/正文关键词"
            clearable
            class="admin-filter"
            @keyup.enter="onQuestionSearch"
            @clear="onQuestionSearch"
          />
          <NButton size="small" type="primary" @click="onQuestionSearch">搜索</NButton>
          <NButton size="small" @click="onQuestionReset">重置</NButton>
        </template>
      </template>

      <NTabPane name="category" tab="分类管理">
        <AdminCategoryTab ref="categoryTabRef" />
      </NTabPane>
      <NTabPane name="tag" tab="标签管理">
        <AdminTagTab ref="tagTabRef" />
      </NTabPane>
      <NTabPane name="question" tab="问题管理">
        <AdminQuestionTab ref="questionTabRef" />
      </NTabPane>
    </NTabs>
  </div>
</template>

<style scoped>
.answer-admin {
  padding: 16px;
}
/* 页签行内的工具条：控件 30px 高，靠 .n-tabs-nav 行高垂直居中 */
.answer-admin :deep(.n-tabs-nav__suffix) {
  gap: 8px;
}
.admin-select {
  width: 120px;
}
.admin-filter {
  width: 220px;
}
</style>
