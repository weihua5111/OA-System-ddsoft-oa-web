<script setup lang="ts">
/**
 * 任务详情——基础信息（只读展示）
 *
 * 20261023-chenweihua 从 TaskDetailDrawer 拆出：
 * - 抽屉此前只展示 9 个字段，漏掉了新建人/参与人/抄送人/监控人/父任务/相关目标/
 *   相关项目/标签/权重/验收标准/附件/编号等表单已支持的设计字段，无法核对数据完整性；
 * - 拆成独立组件后抽屉可继续承载汇报、分解、检查事项等交互标签页而不破 500 行上限。
 * - 姓名一律走 `userNameOf`（API 层共享缓存），目标/项目/父任务/附件按需惰性拉取，
 *   任一辅助查询失败只降级为显示 ID，不影响基础信息本身。
 */
import { computed, ref, watch } from 'vue';
import { NDescriptions, NDescriptionsItem, NProgress, NSpace, NTag } from 'naive-ui';
import { ensureUserNames, fetchTaskAttachments, fetchTaskDetail, userNameOf } from '@/service/api/collab-task';
import { fetchObjectives } from '@/service/api/okr';
import { fetchProjectList } from '@/service/api/project';
import { sanitizeRichTextHtml } from '@/utils/sanitizeHtml';
import { openFilePreview } from '@/components/file-viewer/open-file-preview';
import type { Task, TaskAttachment } from '@/types/api/collab-task';
import { usePerms } from '@/views/collab-task/composables/usePerms';
import TaskStatusTag from './TaskStatusTag.vue';
import TaskPriorityTag from './TaskPriorityTag.vue';

const props = defineProps<{ task: Task }>();

/** 工时属成本字段，沿用抽屉的字段级权限显隐 */
const { canField } = usePerms();

/** 风险等级整数在映射层已转枚举，这里只做中文展示 */
const RISK_TEXT: Record<string, string> = { NONE: '无', LOW: '低', MID: '中', HIGH: '高' };

const attachments = ref<TaskAttachment[]>([]);
const goalNames = ref<string[]>([]);
const projectNames = ref<string[]>([]);
const parentLabel = ref('');

/**
 * 20261110-chenweihua：附件点开走全站统一预览弹窗。
 * 原先是裸 `<a target="_blank">`，Office/PDF 一律变成下载或浏览器原生打开，
 * 拿不到 OnlyOffice / pdf.js 的在线预览；OKR 的任务级附件也要求「可在线预览」，
 * 故与目标/KR/计划三级同一入口（`fileSize` 一并传，超限文件由预览层降级为只下载）。
 */
function previewAttachment(att: TaskAttachment): void {
  openFilePreview({ fileName: att.fileName, fileHref: att.fileUrl, fileSize: att.fileSize ?? null });
}

/** 参与人/抄送人/监控人姓名（缺失映射时由 userNameOf 回退为「用户N」） */
function namesOf(ids?: string[]): string[] {
  return (ids || []).map(id => userNameOf(id));
}
const participantNames = computed(() => namesOf(props.task?.participantIds));
const ccNames = computed(() => namesOf(props.task?.ccIds));
const monitorNames = computed(() => namesOf(props.task?.monitorIds));

/** 工期：后端无该列，按计划起止日推算（含首日） */
const durationText = computed(() => {
  const { planStart, planEnd } = props.task;
  if (!planStart || !planEnd) return '-';
  const days = Math.round((new Date(planEnd).getTime() - new Date(planStart).getTime()) / 86400000) + 1;
  return days > 0 ? `${days} 天` : '-';
});

/** 富文本描述含 HTML 标签，纯文本插值会把标签当正文显示 */
const hasDescription = computed(() => Boolean(props.task?.description && props.task.description.trim()));

async function load() {
  const t = props.task;
  if (!t?.id) return;
  await ensureUserNames();
  // 附件/目标/项目/父任务为辅助信息：接口异常时保持空值即可，不打断详情
  const [atts, goals, projects, parent] = await Promise.all([
    fetchTaskAttachments(t.id).catch(() => null),
    t.goalIds?.length ? fetchObjectives().catch(() => null) : Promise.resolve(null),
    t.projectIds?.length ? fetchProjectList({}).catch(() => null) : Promise.resolve(null),
    t.parentId ? fetchTaskDetail(t.parentId).catch(() => null) : Promise.resolve(null)
  ]);
  attachments.value = atts?.data || [];
  const goalMap = new Map((goals?.data || []).map(o => [String(o.id), o.title]));
  goalNames.value = (t.goalIds || []).map(id => goalMap.get(id) || id);
  const projectMap = new Map((projects?.data || []).map(p => [String(p.id), p.title || p.name || '']));
  projectNames.value = (t.projectIds || []).map(id => projectMap.get(id) || id);
  parentLabel.value = parent?.data ? `${parent.data.code} ${parent.data.title}` : t.parentId || '';
}

// 切换任务时重算；task 由抽屉异步注入，immediate 保证首次打开即有辅助数据
watch(() => props.task?.id, load, { immediate: true });
</script>

<template>
  <!-- 一行三列，标题在左、值在右；长内容字段（人员列表/富文本等）span=3 独占整行 -->
  <NDescriptions :column="3" label-placement="left" label-align="right" bordered size="small">
    <NDescriptionsItem label="编号">{{ task.code }}</NDescriptionsItem>
    <NDescriptionsItem label="类型">{{ task.type || '-' }}</NDescriptionsItem>
    <NDescriptionsItem label="状态"><TaskStatusTag :status="task.status" /></NDescriptionsItem>
    <NDescriptionsItem label="优先级"><TaskPriorityTag :priority="task.priority" /></NDescriptionsItem>
    <NDescriptionsItem label="分类">{{ task.category || '-' }}</NDescriptionsItem>
    <NDescriptionsItem label="风险">{{ RISK_TEXT[task.riskLevel || 'NONE'] }}</NDescriptionsItem>

    <NDescriptionsItem label="负责人">
      {{ task.assigneeName || userNameOf(task.assigneeId) || '未分配' }}
    </NDescriptionsItem>
    <NDescriptionsItem label="新建人">{{ task.creatorName || userNameOf(task.creatorId) || '-' }}</NDescriptionsItem>
    <NDescriptionsItem label="参与人" :span="3">
      <NSpace v-if="participantNames.length" :size="4">
        <NTag v-for="n in participantNames" :key="n" size="small" :bordered="false">{{ n }}</NTag>
      </NSpace>
      <span v-else>无</span>
    </NDescriptionsItem>
    <NDescriptionsItem label="抄送人" :span="3">
      <NSpace v-if="ccNames.length" :size="4">
        <NTag v-for="n in ccNames" :key="n" size="small" :bordered="false">{{ n }}</NTag>
      </NSpace>
      <span v-else>无</span>
    </NDescriptionsItem>
    <NDescriptionsItem v-if="task.monitorIds?.length" label="监控人" :span="3">
      <NSpace :size="4">
        <NTag v-for="n in monitorNames" :key="n" size="small" :bordered="false" type="info">{{ n }}</NTag>
      </NSpace>
    </NDescriptionsItem>
    <NDescriptionsItem label="父任务">{{ parentLabel || '无（顶级任务）' }}</NDescriptionsItem>
    <NDescriptionsItem label="层级">第 {{ (task.level ?? 0) + 1 }} 级</NDescriptionsItem>

    <NDescriptionsItem label="计划时间">{{ task.planStart || '-' }} ~ {{ task.planEnd || '-' }}</NDescriptionsItem>
    <NDescriptionsItem label="实际时间">{{ task.actualStart || '-' }} ~ {{ task.actualEnd || '-' }}</NDescriptionsItem>
    <NDescriptionsItem label="工期">{{ durationText }}</NDescriptionsItem>
    <NDescriptionsItem v-if="canField('cost')" label="工时">
      {{ task.actualHours ?? 0 }} / {{ task.estHours ?? 0 }} h
    </NDescriptionsItem>
    <NDescriptionsItem label="权重">{{ task.weight ?? '-' }}</NDescriptionsItem>
    <NDescriptionsItem label="里程碑">
      {{ task.milestone ? `M${task.milestoneLevel || 1} 级` : '否' }}
    </NDescriptionsItem>

    <NDescriptionsItem v-if="goalNames.length" label="相关目标" :span="3">{{ goalNames.join('、') }}</NDescriptionsItem>
    <NDescriptionsItem v-if="projectNames.length" label="相关项目" :span="3">
      {{ projectNames.join('、') }}
    </NDescriptionsItem>
    <NDescriptionsItem v-if="task.tags?.length" label="标签" :span="3">
      <NSpace :size="4">
        <NTag v-for="tag in task.tags" :key="tag" size="small" :bordered="false">{{ tag }}</NTag>
      </NSpace>
    </NDescriptionsItem>
    <NDescriptionsItem v-if="task.acceptanceCriteria?.length" label="验收标准" :span="3">
      <div v-for="(c, i) in task.acceptanceCriteria" :key="i">{{ i + 1 }}. {{ c }}</div>
    </NDescriptionsItem>
    <NDescriptionsItem v-if="attachments.length" label="附件" :span="3">
      <NSpace :size="4" wrap>
        <a v-for="a in attachments" :key="a.id" :href="a.fileUrl" @click.prevent="previewAttachment(a)">
          <NTag size="small" :bordered="false" type="info">{{ a.fileName }}</NTag>
        </a>
      </NSpace>
    </NDescriptionsItem>

    <NDescriptionsItem label="进度" :span="3">
      <NProgress type="line" :percentage="task.progress" :height="12" />
    </NDescriptionsItem>
    <NDescriptionsItem v-if="task.blockReason" label="阻塞原因" :span="3">
      <NTag type="error" :bordered="false">{{ task.blockReason }}</NTag>
    </NDescriptionsItem>
    <NDescriptionsItem label="任务内容" :span="3">
      <!-- 描述为任务创建者输入的富文本，属不可信 HTML：输出前必须过 sanitizeRichTextHtml（DOMPurify 白名单消毒），否则构成存储型 XSS -->
      <!-- eslint-disable-next-line vue/no-v-html, v-html-sanitize/require-sanitized-v-html -- 已消毒 -->
      <div v-if="hasDescription" v-html="sanitizeRichTextHtml(task.description)" />
      <span v-else>暂无描述</span>
    </NDescriptionsItem>
  </NDescriptions>
</template>
