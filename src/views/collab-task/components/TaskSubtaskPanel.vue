<script setup lang="ts">
/**
 * 任务详情——父子任务面板
 *
 * 20261120：新增「列表 / 导图」双视图切换：
 * - 列表：原有父任务行 + 子任务行，交互不变；
 * - 导图：复用项目已安装的 simple-mind-map 内核（与 MindMapPreview 同一插件、同一按需加载方式），
 *   以当前任务为高亮节点，向上展示完整祖先链、向下递归展示全部子孙任务；
 *   只读渲染，点节点标题与列表同口径——向上抛 open 由详情页新标签页打开。
 *
 * 20261120：tab 改名「父子任务」，父任务（parentTask 下传）与子任务列表均「有才显示」；
 * 点父/子任务标题向上抛 open，由详情页统一新浏览器标签页打开。
 *
 * 20261023-chenweihua 从 TaskDetailDrawer 拆出：
 * - 负责人在此把任务分解为子任务并分配到人；检查事项强制关联本面板产出的「直接子任务」，
 *   故分解入口必须在详情内可达，否则检查事项无法新建；
 * - 列表数据由抽屉统一 fetchSubTasks 后下传（检查事项面板共用同一份，避免重复请求），
 *   本面板只做新增/编辑/删除，成功后向上抛 changed 让抽屉重新取数。
 */
import { computed, nextTick, onBeforeUnmount, ref, watch } from 'vue';
import { NButton, NInput, NModal, NPopconfirm, NRadioButton, NRadioGroup, NSpace, NSpin, NText, useMessage } from 'naive-ui';
import { deleteTask, fetchSubTasks, fetchTaskDetail, userNameOf } from '@/service/api/collab-task';
import { pmTaskApi } from '@/service/api/pm';
import type { Task } from '@/types/api/collab-task';
import { TASK_STATUS_LABEL } from '@/types/api/collab-task';
import { usePerms } from '@/views/collab-task/composables/usePerms';
import TaskStatusTag from './TaskStatusTag.vue';
import TaskFormDrawer from './TaskFormDrawer.vue';

const props = defineProps<{ taskId: string; task: Task; subTasks: Task[]; parentTask?: Task | null }>();
const emit = defineEmits<{ (e: 'changed'): void; (e: 'open', id: string): void }>();

const { can } = usePerms();
const message = useMessage();
const showForm = ref(false);
/** 非空表示编辑既有子任务，空表示新建分解 */
const editing = ref<Task | null>(null);

/**
 * 20261206-chenweihua：项目任务（source=PM）的分解必须走 PM 接口。
 * 直接复用任务中心表单会把子任务建成 source 为空的「任务中心原生任务」，项目 WBS 树看不到，
 * 等于分解后数据跑到了另一个入口里。这里对 PM 任务给一个只填标题的最简创建弹窗。
 */
const isPm = computed(() => props.task?.source === 'PM');
const showPmForm = ref(false);
const pmTitle = ref('');
const pmSaving = ref(false);

function openCreate() {
  if (isPm.value) {
    pmTitle.value = '';
    showPmForm.value = true;
    return;
  }
  editing.value = null;
  showForm.value = true;
}

async function submitPmCreate() {
  const title = pmTitle.value.trim();
  if (!title) {
    message.warning('请输入子任务标题');
    return;
  }
  pmSaving.value = true;
  try {
    await pmTaskApi.create({ projectId: props.task.projectId, parentId: props.taskId, title });
    message.success('子任务已创建');
    showPmForm.value = false;
    emit('changed');
  } catch {
    // 全局请求层已提示
  } finally {
    pmSaving.value = false;
  }
}
function openEdit(t: Task) {
  editing.value = t;
  showForm.value = true;
}
async function remove(t: Task) {
  await deleteTask(t.id);
  emit('changed');
}

// 导图视图（20261120，复用 simple-mind-map 内核）

/** 当前视图：list=原列表；map=思维导图 */
const view = ref<'list' | 'map'>('list');
const mapEl = ref<HTMLDivElement | null>(null);
const mapLoading = ref(false);
const mapError = ref('');
/** 内核实例（any：simple-mind-map 无类型定义；不用 ref 深代理 svg.js 对象） */
let mindMap: any = null;
/** 渲染世代号：数据/视图连续变化时，过期的一次异步构建回来后不再写状态 */
let mapGen = 0;

/** 任务 → 导图节点：标题为正文，状态/进度/负责人作标签；当前任务蓝底白字高亮；uid 存任务 ID 供点击跳转 */
function nodeOf(t: Task, children: any[]): any {
  return {
    data: {
      text: t.title,
      uid: t.id,
      tag: [
        TASK_STATUS_LABEL[t.status] || t.status,
        `${Number(t.progress) || 0}%`,
        t.assigneeName || userNameOf(t.assigneeId) || '未分配'
      ],
      ...(t.id === props.taskId ? { fillColor: '#007AFF', color: '#fff' } : {})
    },
    children
  };
}

/**
 * 构建完整父子树：
 * - 向上：沿 parentId 逐级 fetchTaskDetail 直到顶级（单级失败即停止上溯，不影响已取部分）；
 * - 向下：当前任务的直接子任务复用父页下传的 subTasks（不重复请求），更深层递归 fetchSubTasks，
 *   同层并行拉取；seen 集合兼防脏数据成环导致死循环，深度上限 10 层兜底。
 */
async function buildTree(): Promise<any> {
  const seen = new Set<string>([props.taskId]);
  const chain: Task[] = [];
  let p = props.parentTask || null;
  while (p && !seen.has(p.id)) {
    seen.add(p.id);
    chain.unshift(p);
    // 上一级的 parentId 只能等上一级详情返回后才知道，天然串行，无法并行化
    // eslint-disable-next-line no-await-in-loop
    p = p.parentId ? ((await fetchTaskDetail(p.parentId).catch(() => null))?.data ?? null) : null;
  }
  async function childrenOf(t: Task, depth: number): Promise<any[]> {
    if (depth >= 10) return [];
    const list = t.id === props.taskId ? props.subTasks : (await fetchSubTasks(t.id).catch(() => null))?.data || [];
    const fresh = list.filter(c => !seen.has(c.id));
    fresh.forEach(c => seen.add(c.id));
    return Promise.all(fresh.map(async c => nodeOf(c, await childrenOf(c, depth + 1))));
  }
  // 自底向上包裹祖先链：顶级祖先为导图根节点，当前任务位于链尾
  let root = nodeOf(props.task, await childrenOf(props.task, 0));
  for (let i = chain.length - 1; i >= 0; i -= 1) root = nodeOf(chain[i], [root]);
  return root;
}

/**
 * 渲染导图：内核与样式按需动态 import（与 MindMapPreview 同口径，不看导图不付体积账）。
 * readonly 只读 + logicalStructure 逻辑结构图（左根右枝，符合任务分解阅读习惯）+ fit 初始自适应画布。
 */
async function renderMap() {
  mapGen += 1;
  const gen = mapGen;
  mapLoading.value = true;
  mapError.value = '';
  try {
    const data = await buildTree();
    if (gen !== mapGen) return;
    await nextTick();
    if (!mapEl.value) return;
    if (!mindMap) {
      const mod: any = await import('simple-mind-map');
      await import('simple-mind-map/dist/simpleMindMap.esm.css');
      if (gen !== mapGen) return;
      const MindMap = mod.default || mod;
      mindMap = new MindMap({
        el: mapEl.value,
        data,
        layout: 'logicalStructure',
        readonly: true,
        fit: true
      });
      // 点节点 = 列表点标题：新标签页打开该任务详情（uid 即任务 ID）
      mindMap.on('node_click', (node: any) => {
        const id = node?.getData?.('uid');
        if (id) emit('open', String(id));
      });
    } else {
      mindMap.setData(data);
      mindMap.view?.fit?.();
    }
  } catch (e) {
    if (gen === mapGen) mapError.value = e instanceof Error ? e.message : '导图加载失败';
  } finally {
    if (gen === mapGen) mapLoading.value = false;
  }
}

/** 销毁内核并作废进行中的渲染（切回列表 / 组件卸载时调用，避免残留事件与内存） */
function destroyMap() {
  mapGen += 1;
  mindMap?.destroy?.();
  mindMap = null;
}
onBeforeUnmount(destroyMap);

// 视图切换或任务数据刷新（父页 load() 会整体替换 task/subTasks/parentTask）时重建导图
watch([view, () => props.task, () => props.subTasks, () => props.parentTask], () => {
  if (view.value === 'map') renderMap();
  else destroyMap();
});
</script>

<template>
  <div>
    <NSpace align="center" justify="space-between" style="margin-bottom: 10px">
      <NText depth="3" style="font-size: 12px">
        已分解 {{ subTasks.length }} 个直接子任务；检查事项必须挂在子任务上，未分解时无法新建检查事项
      </NText>
      <!-- 20261120：列表/导图视图切换 + 新建子任务入口 -->
      <NSpace align="center" :size="8">
        <NRadioGroup v-model:value="view" size="small">
          <NRadioButton value="list">列表</NRadioButton>
          <NRadioButton value="map">导图</NRadioButton>
        </NRadioGroup>
        <NButton v-if="can('task:create')" size="small" type="primary" secondary @click="openCreate">
          新建子任务
        </NButton>
      </NSpace>
    </NSpace>

    <!-- 列表视图（原有行列表，交互不变） -->
    <template v-if="view === 'list'">
      <!-- 20261120：父任务有才显示；行样式与子任务行一致，点标题新标签页打开 -->
      <div
        v-if="parentTask"
        style="
          display: flex;
          align-items: center;
          gap: 8px;
          padding: 8px 0;
          border-bottom: 1px dashed var(--line-color, #f0f0f0);
        "
      >
        <NText depth="3" style="font-size: 12px">父任务</NText>
        <NButton text type="primary" style="font-size: 13px" @click="emit('open', parentTask.id)">
          {{ parentTask.title }}
        </NButton>
        <TaskStatusTag :status="parentTask.status" />
        <span style="font-size: 12px; color: #999; margin-left: auto">
          {{ parentTask.assigneeName || userNameOf(parentTask.assigneeId) || '未分配' }}｜{{ parentTask.progress }}%｜{{
            parentTask.planEnd || '无截止'
          }}
        </span>
      </div>

      <!-- 20261120：子任务有才显示（去掉空态占位） -->
      <div
        v-for="s in subTasks"
        :key="s.id"
        style="
          display: flex;
          align-items: center;
          gap: 8px;
          padding: 8px 0;
          border-bottom: 1px dashed var(--line-color, #f0f0f0);
        "
      >
        <NButton text type="primary" style="font-size: 13px" @click="emit('open', s.id)">{{ s.title }}</NButton>
        <TaskStatusTag :status="s.status" />
        <span style="font-size: 12px; color: #999; margin-left: auto">
          {{ s.assigneeName || userNameOf(s.assigneeId) || '未分配' }}｜{{ s.progress }}%｜{{ s.planEnd || '无截止' }}
        </span>
        <NButton v-if="can('task:update')" size="tiny" text @click="openEdit(s)">编辑</NButton>
        <NPopconfirm v-if="can('task:delete')" @positive-click="remove(s)">
          <template #trigger><NButton size="tiny" text type="error">删除</NButton></template>
          删除后该子任务下的检查事项将无法关联，确认删除？
        </NPopconfirm>
      </div>
    </template>

    <!-- 导图视图（simple-mind-map 只读渲染完整父子树） -->
    <template v-else>
      <NText depth="3" style="font-size: 12px; display: block; margin-bottom: 6px">
        蓝色为当前任务；向上为祖先任务、向下为全部子孙任务，点击节点在新标签页打开详情
      </NText>
      <div style="position: relative; height: 420px; border: 1px solid var(--line-color, #f0f0f0); border-radius: 6px">
        <div ref="mapEl" style="width: 100%; height: 100%"></div>
        <!-- 加载/失败态覆盖在画布上：内核 chunk 下载与递归取数期间不露空白 -->
        <div
          v-if="mapLoading || mapError"
          style="
            position: absolute;
            inset: 0;
            display: flex;
            align-items: center;
            justify-content: center;
            background: var(--card-color, #fff);
          "
        >
          <NSpin v-if="mapLoading" size="small" />
          <NText v-else depth="3">{{ mapError }}</NText>
        </div>
      </div>
    </template>

    <!-- 复用新建任务表单：presetParentId 预置为当前任务，字段与顶级任务完全一致 -->
    <TaskFormDrawer v-model:show="showForm" :task="editing" :preset-parent-id="taskId" @saved="emit('changed')" />

    <!-- 项目任务分解：只填标题，其余字段（编号/路径/默认状态）由 PM 服务端按项目规则补齐 -->
    <NModal
      v-model:show="showPmForm"
      preset="dialog"
      title="新增子任务"
      positive-text="创建"
      :loading="pmSaving"
      @positive-click="submitPmCreate"
    >
      <NInput v-model:value="pmTitle" placeholder="子任务标题" :maxlength="300" @keyup.enter="submitPmCreate" />
    </NModal>
  </div>
</template>
