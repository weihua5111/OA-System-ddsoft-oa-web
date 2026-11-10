<script setup lang="ts">
/**
 * 20261108-chenweihua：超级表单实例详情页
 * <p>
 * 结构对照设计图：
 * <ol>
 *   <li>顶部标题条：取配置的标题字段值，无值时后端已回落为配置名称；</li>
 *   <li>标题下方：绑定的主表表单，只显示非折叠字段，折叠字段点「展开」才显示；</li>
 *   <li>下方 tab 区：表格 tab + 任务/目标/日程/信息 tab，只显示本实例新建的记录。</li>
 * </ol>
 */
import { computed, onMounted, ref, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { NAlert, NButton, NCard, NEllipsis, NEmpty, NSpace, NSpin, NTabPane, NTabs } from 'naive-ui';
import {
  fetchAvueConfigOptions,
  fetchSuperFormDetail,
  fetchSuperFormInstanceDetail,
  fetchSuperFormInstancePage
} from '@/service/api/superForm';
import type { SuperFormInstanceDetail, SuperFormInstanceTab } from '@/types/api/super-form';
import SuperFormMainForm from '../components/SuperFormMainForm.vue';
import SuperFormMainFormEditor from '../components/SuperFormMainFormEditor.vue';
import SuperFormShareModal from '../components/SuperFormShareModal.vue';
import SuperFormLogDrawer from '../components/SuperFormLogDrawer.vue';
import SuperFormCommentPanel from '../components/SuperFormCommentPanel.vue';
import SuperFormTableTab from '../components/SuperFormTableTab.vue';
import SuperFormTaskTab from '../components/SuperFormTaskTab.vue';
import SuperFormGoalTab from '../components/SuperFormGoalTab.vue';
import SuperFormScheduleTab from '../components/SuperFormScheduleTab.vue';
import SuperFormInfoTab from '../components/SuperFormInfoTab.vue';
import { PENDING_CREATE_KEY } from '../constants';

defineOptions({ name: 'SuperFormInstanceDetail' });

const route = useRoute();
const router = useRouter();

const loading = ref(false);
const loadError = ref('');
const detail = ref<SuperFormInstanceDetail | null>(null);

const instanceId = computed(() => String(route.query.id ?? route.params.id ?? ''));

/** 只带了配置 ID（从配置页「实例」入口过来）时，用它兜底找实例 */
const configId = computed(() => String(route.query.configId ?? ''));

/** 没带实例 ID、也没带配置 ID：给个能点回去的空态，而不是甩一条红色报错 */
const missingId = computed(() => !instanceId.value && !configId.value);

/**
 * 实际解析出来的实例 ID。
 * <p>
 * 20261108-chenweihua：走 ?configId= 入口时实例 ID 是运行时才查出来的，
 * 不能直接用路由上的 instanceId——那是空串，
 * 表格 tab 会因此退回 avue 公共数据（读到的不是本实例的行）。
 */
const resolvedInstanceId = ref('');

/** 带了配置 ID 但该配置下还没有实例 */
const emptyForConfig = ref(false);

/**
 * 该配置的名字（只带 configId 进来时用得上）。
 * <p>
 * 20261108-chenweihua：空态要说清「是哪个配置还没有实例」，
 * 否则用户看到「该配置下还没有实例」会以为是系统没读到配置。
 */
const configName = ref('');

function goList() {
  // 直接指到列表子路由：父路由的 redirect 是固定路径，走它会把 query（configId 过滤）丢掉
  router.push({
    path: '/super-form-instance/list',
    query: configId.value ? { configId: configId.value } : {}
  });
}

/**
 * 去新建实例：写一次性标记 + 带上 configId，
 * 实例列表页据此直接打开「新建实例」抽屉并预选该配置。
 * <p>
 * 20261108-chenweihua：用 sessionStorage 传标记而不是 URL 参数 ——
 * URL 参数会在列表页被 router.replace 清掉，那次替换会重建页面组件，
 * 把刚打开的抽屉一起关掉（详见 constants.ts 的注释）。
 */
function goCreate() {
  try {
    sessionStorage.setItem(PENDING_CREATE_KEY, configId.value || '1');
  } catch {
    // sessionStorage 不可用：仍跳转列表页，用户手动点「新建实例」
  }
  router.push({
    path: '/super-form-instance/list',
    query: configId.value ? { configId: configId.value } : {}
  });
}

/** 取配置名（只带 configId 进来时） */
async function loadConfigName() {
  if (!configId.value) return;
  const { data } = await fetchSuperFormDetail(configId.value);
  if (data?.configName) configName.value = data.configName;
}

/** 业务类型 → tab 标题 */
const BIZ_TAB_LABEL: Record<string, string> = {
  task: '任务',
  schedule: '日程',
  goal: '目标',
  info: '信息'
};

/** 主表表单 ID */
const mainFormId = computed(() => {
  const formId = detail.value?.config?.mainFormId;
  return formId ? Number(formId) : null;
});

/** 折叠字段（field 名） */
const collapseFields = computed(() => {
  const raw = detail.value?.config?.collapseField;
  if (!raw) return [] as string[];
  return String(raw)
    .split(',')
    .map(item => item.trim())
    .filter(Boolean);
});

/** tab 列表：表格 tab 在前，业务 tab 在后 */
const tabs = computed<SuperFormInstanceTab[]>(() => detail.value?.tabs ?? []);

/**
 * 20261108-chenweihua：协作相关的派生状态（权限由后端判定，前端只按它显示按钮）
 */
const permissions = computed(() => detail.value?.permissions ?? {});
const canEdit = computed(() => Boolean(permissions.value.canEdit));
const canShare = computed(() => Boolean(permissions.value.canShare));
const canComment = computed(() => Boolean(permissions.value.canComment));
/** 标题栏是否显示（配置开关；后端没给时默认显示） */
const showTitle = computed(() => detail.value?.showTitle !== false);
/** 是否渲染评论区（配置开关 + 用户有评论权限时才给输入框） */
const commentEnabled = computed(() => detail.value?.commentEnabled !== false);
/** 评论标签（发表评论时的下拉选项） */
const commentTags = computed(() => detail.value?.commentTags ?? []);

/**
 * 20261108-chenweihua：标题栏三个动作的弹框开关
 */
const editorVisible = ref(false);
const logVisible = ref(false);
const shareVisible = ref(false);

function openEditor() {
  editorVisible.value = true;
}

function openLogs() {
  logVisible.value = true;
}

function openShare() {
  shareVisible.value = true;
}

/** 编辑保存后刷新详情（标题、字段值都可能变了） */
async function onEditorSaved() {
  await loadDetail();
}

/**
 * 20261108-chenweihua：当前激活的 tab。
 * <p>
 * 各 tab 的「新建 / 新增 / 刷新 / 导出」按钮都放回**各自表格的右上角**，
 * 页面顶部不再有操作条（浏览器批注：新建等操作按钮不该跑到页面顶部）。
 */
const activeTab = ref('');

/** 表格 tab 的展示名：取 avue 配置名 */
const tableNameMap = ref<Record<string, string>>({});

/** 表格 tab 名来自 avue 配置列表（绑定的是 avue 表格，名字取它的配置名） */
async function loadTableNames() {
  const { data, error } = await fetchAvueConfigOptions();
  if (error || !data?.rows) return;
  const map: Record<string, string> = {};
  for (const item of data.rows) {
    map[String(item.id)] = item.configName || String(item.id);
  }
  tableNameMap.value = map;
}

async function loadDetail() {
  loading.value = true;
  loadError.value = '';
  emptyForConfig.value = false;
  try {
    let id = instanceId.value;
    if (!id && configId.value) {
      // 只带了 configId（从配置页过来）：取该配置下最近的一条实例
      const { data, error } = await fetchSuperFormInstancePage({
        pageNum: 1,
        pageSize: 1,
        configId: configId.value
      });
      if (error) {
        loadError.value = error?.message || '加载实例列表失败';
        return;
      }
      const first = data?.rows?.[0];
      if (!first?.id) {
        emptyForConfig.value = true;
        return;
      }
      id = String(first.id);
    }
    if (!id) {
      return;
    }
    const { data, error } = await fetchSuperFormInstanceDetail(id);
    if (error || !data) {
      loadError.value = error?.message || '加载实例详情失败';
      return;
    }
    detail.value = data;
    resolvedInstanceId.value = String(data.instance?.id ?? id);
  } finally {
    loading.value = false;
  }
}

onMounted(() => {
  loadTableNames();
  loadConfigName();
  loadDetail();
});

/**
 * 20261108-chenweihua：tab 列表到位后把激活项对齐。
 * <p>
 * 支持深链：URL 带 {@code ?tab=task}（或 schedule / goal / info）时直接定位到对应页签，
 * 带的是表格页签时用表格序号（table1、table2…）。都没带就落到第一个 tab。
 */
watch(
  () => tabs.value.map(tab => `${tab.type}-${tab.configId ?? ''}`).join(','),
  () => {
    const names = tabs.value.map(tab => `${tab.type}-${tab.configId ?? ''}`);
    if (!names.length || names.includes(activeTab.value)) return;
    const want = String(route.query.tab ?? '').trim();
    const hit = want
      ? names.find(name => name === want || name.startsWith(`${want}-`)) ||
        names.find(name => name.startsWith('table-') && `table${names.indexOf(name) + 1}` === want)
      : '';
    activeTab.value = hit || names[0];
  },
  { immediate: true }
);
</script>

<template>
  <div class="super-form-instance-detail">
    <NSpin :show="loading">
      <NAlert v-if="loadError" type="error" :title="loadError" class="error-alert" />

      <!-- 没带实例 ID：给一条能点回去的路，而不是空白页 -->
      <NCard v-if="missingId || emptyForConfig" class="missing-card" :bordered="false">
        <NEmpty
          :description="
            emptyForConfig
              ? configName
                ? `配置「${configName}」下还没有实例`
                : '该配置下还没有实例'
              : '没有指定实例，请从实例列表选择一条'
          "
        >
          <template #extra>
            <NSpace justify="center">
              <NButton type="primary" @click="goCreate">新建实例</NButton>
              <NButton @click="goList">去实例列表</NButton>
            </NSpace>
          </template>
        </NEmpty>
      </NCard>

      <!--
        实例标题卡（浏览器批注 2）：
        标题做成和下方一样的卡片布局，右侧放【编辑】【日志】【分享】三个按钮；
        配置里「显示标题栏」关掉时，这一整行都不渲染。
      -->
      <NCard v-if="detail && showTitle" class="title-card" :bordered="false">
        <template #header>
          <NEllipsis class="title-card__title" :tooltip="{ trigger: 'hover' }">
            {{ detail.instance?.title || '超级表单实例' }}
          </NEllipsis>
        </template>
        <template #header-extra>
          <NSpace :size="8">
            <NButton v-if="canEdit" size="small" @click="openEditor">编辑</NButton>
            <NButton v-if="canEdit" size="small" @click="openLogs">日志</NButton>
            <NButton v-if="canShare" size="small" @click="openShare">分享</NButton>
          </NSpace>
        </template>
      </NCard>

      <!-- 主表表单 -->
      <NCard v-if="detail" class="main-form-card" :bordered="false">
        <SuperFormMainForm
          :form-id="mainFormId"
          :collapse-fields="collapseFields"
          :model-value="detail.mainFormData ?? {}"
          :read-only="true"
        />
      </NCard>

      <!--
 tab 区：20261108-chenweihua 按浏览器批注改成「左侧竖排」——
           原来的顶部横排 tab 行（表格名 / 日程 / 任务 / 目标 / 信息）
           移到内容区左边，内容在右边，表格区不再重复出现标题 
-->
      <NCard v-if="detail" class="tab-card" :bordered="false">
        <!--
          20261109-chenweihua：display-directive="show:lazy" ——
          naive-ui 页签默认 "if" 会把切走的页签销毁（表格重新拉一遍、页签内编辑状态全丢），
          "show:lazy" 是首次激活才渲染、之后保持挂载。
        -->
        <NTabs v-model:value="activeTab" type="line" placement="left" animated class="vertical-tabs">
          <NTabPane
            v-for="tab in tabs"
            :key="`${tab.type}-${tab.configId ?? ''}`"
            :name="`${tab.type}-${tab.configId ?? ''}`"
            display-directive="show:lazy"
          >
            <template #tab>
              {{
                tab.type === 'table'
                  ? tableNameMap[tab.configId ?? ''] || `表格 ${tab.configId}`
                  : BIZ_TAB_LABEL[tab.type] || tab.type
              }}
            </template>
            <SuperFormTableTab
              v-if="tab.type === 'table' && tab.configId"
              :instance-id="resolvedInstanceId"
              :config-id="tab.configId"
            />
            <!-- 任务：复用协同任务域的列工厂 + TaskFormDrawer + 结项汇报 -->
            <SuperFormTaskTab v-else-if="tab.type === 'task'" :instance-id="resolvedInstanceId" />
            <!-- 目标：复用 OKR 域的列工厂 + ObjectiveWriteForm -->
            <SuperFormGoalTab v-else-if="tab.type === 'goal'" :instance-id="resolvedInstanceId" />
            <!-- 日程：复用日历域的 CalendarAgendaView（日程列表视图）+ CalendarEventEditor -->
            <SuperFormScheduleTab v-else-if="tab.type === 'schedule'" :instance-id="resolvedInstanceId" />
            <!-- 信息：复用信息域的列工厂 + publish.vue 发布表单 -->
            <SuperFormInfoTab v-else-if="tab.type === 'info'" :instance-id="resolvedInstanceId" />
          </NTabPane>
        </NTabs>
      </NCard>

      <!--
        评论区（浏览器批注 3）：在实例详情的表单下方。
        配置里「开启评论」关掉时不渲染；有评论权限的人才有输入框。
      -->
      <NCard v-if="detail && commentEnabled" class="comment-card" :bordered="false">
        <template #header>评论</template>
        <SuperFormCommentPanel :instance-id="resolvedInstanceId" :can-comment="canComment" :tags="commentTags" />
      </NCard>

      <!-- 编辑主表表单（含负责人 / 协作人设置） -->
      <SuperFormMainFormEditor
        :show="editorVisible"
        :instance-id="resolvedInstanceId"
        :form-id="mainFormId"
        :model-value="detail?.mainFormData ?? {}"
        :owner-id="detail?.ownerId ?? undefined"
        :collaborator-ids="detail?.collaboratorIds ?? []"
        @update:show="editorVisible = $event"
        @saved="onEditorSaved"
      />

      <!-- 分享：选人后被分享人可阅读该实例 -->
      <SuperFormShareModal
        :show="shareVisible"
        :instance-id="resolvedInstanceId"
        @update:show="shareVisible = $event"
      />

      <!-- 操作日志：字段与页签数据的增删改、实例访问与分享 -->
      <SuperFormLogDrawer :show="logVisible" :instance-id="resolvedInstanceId" @update:show="logVisible = $event" />
    </NSpin>
  </div>
</template>

<style scoped>
/* 20261108：页面改由内容区铺满，去掉四周 12px 留白 */
.super-form-instance-detail {
  padding: 0;
  height: 100%;
  box-sizing: border-box;
  overflow: auto;
}
.instance-title {
  margin: 0 0 12px;
  font-size: 18px;
  font-weight: 600;
  line-height: 1.4;
}
/*
20261108-chenweihua：标题卡（浏览器批注 2：标题也要卡片布局，和下方的一样）。
   与主表表单卡、页签卡之间统一 12px 间距。
*/
.title-card {
  margin-bottom: 12px;
}
.title-card__title {
  font-size: 18px;
  font-weight: 600;
  line-height: 1.4;
}
/*
20261108-chenweihua：标题栏收紧（用户要求：整行比右侧 small 按钮略高，视觉同一层级）。
   naive 默认 header 纵向内边距 19/20px，加上 18px 标题的实际行高 28.8px，整行约 64px，
  比右侧 28px 的 small 按钮高出一大截；改成上下 3px 后整行 35px，比按钮高 7px（上下各 3.5px）。
  只作用于标题卡，主表 / 页签 / 评论卡片的头部不受影响，右侧按钮尺寸也保持不变。
*/
.title-card :deep(.n-card-header) {
  padding-top: 3px;
  padding-bottom: 3px;
}
.error-alert {
  margin-bottom: 12px;
}
.missing-card {
  margin-bottom: 12px;
}
.main-form-card {
  margin-bottom: 12px;
}
/* 20261108-chenweihua：评论区卡片（浏览器批注 3：显示在实例详情的表单下方） */
.comment-card {
  margin-top: 12px;
}
/* 20261108-chenweihua：左侧竖排 tab —— 导航列固定宽度，内容区靠右并留出间距 */
.vertical-tabs :deep(.n-tabs-nav) {
  width: 110px;
  flex: 0 0 110px;
}
/*
20261108-chenweihua：tab 内容区不能被表格撑宽。
   .n-tab-pane 是 .n-tabs（flex 容器）的直接子项，flex 子项的 min-width 默认是 auto，
   表格的 scroll-x（任务 1400 / 目标 1200 / 信息 1600）会被算进最小内容宽度，
   于是内容区比视口还宽 —— 「新建」按钮就被顶到屏幕右侧之外，看不见。
   给它 min-width: 0，宽度就由 flex 分配，表格自己在内部横向滚动。
*/
.vertical-tabs :deep(.n-tab-pane),
.vertical-tabs :deep(.n-tabs-pane-wrapper) {
  min-width: 0;
}
/*
20261108-chenweihua：页签内容区固定高度（浏览器批注：不管点左边哪一个 tab，高度都要固定，
   是现在的 2/3 高度）。
   基准：表格页签原内容区高 529px（971 视口）→ 2/3 ≈ 353px ≈ 36.3vh。
   固定之后各页签内容区高度一致，切换页签不再跳高度；
   内容超出时由各页签自己的内容区滚动（头部行含「新建」按钮保持可见）。
*/
.vertical-tabs {
  --sf-tab-content-height: 36.3vh;
}
.vertical-tabs :deep(.n-tab-pane),
.vertical-tabs :deep(.n-tabs-pane-wrapper) {
  height: var(--sf-tab-content-height);
  padding-left: 16px;
}
/* 内容区的滚动交给各页签自己处理，这里不滚，避免头部行被滚走 */
.vertical-tabs :deep(.n-tab-pane) {
  overflow: hidden;
}
</style>
