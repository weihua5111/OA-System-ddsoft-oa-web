<script setup lang="ts">
// 20261127-chenweihua：浮动内平衡——预览 diff（仅延后总浮动>0 的非关键任务）→ 确认批量改期（FR-14.3）
import { computed, ref, watch } from 'vue';
import { useMessage } from 'naive-ui';
import { pmResourceApi } from '@/service/api/pm';

interface LevelShift {
  taskId: string;
  taskCode?: string;
  title?: string;
  projectId?: string;
  assigneeId?: string;
  oldStart?: string | null;
  oldEnd?: string | null;
  newStart?: string;
  newEnd?: string;
}

interface ApplyResult {
  total?: number;
  applied?: number;
  failed?: number;
  results?: { taskId: string; success?: boolean; reason?: string }[];
}

const props = defineProps<{ show: boolean; userId: string; userName?: string; dateFrom: string; dateTo: string }>();
const emit = defineEmits<{ (e: 'update:show', v: boolean): void; (e: 'applied'): void }>();
const message = useMessage();

const loading = ref(false);
const loadError = ref(false);
const shifts = ref<LevelShift[]>([]);
const applying = ref(false);
const failures = ref<{ taskId: string; reason?: string }[]>([]);

async function preview() {
  if (!props.userId) return;
  loading.value = true;
  loadError.value = false;
  failures.value = [];
  try {
    const data = await pmResourceApi.levelPreview({
      userId: props.userId,
      dateFrom: props.dateFrom,
      dateTo: props.dateTo
    });
    shifts.value = (data as unknown as LevelShift[] | null) || [];
  } catch {
    loadError.value = true;
  } finally {
    loading.value = false;
  }
}

watch(
  () => props.show,
  show => {
    if (show) preview();
  }
);

const title = computed(() => `浮动内平衡预览 · ${props.userName || props.userId}`);

function fmt(v?: string | null): string {
  return v ? String(v).slice(0, 10) : '—';
}

async function apply() {
  if (!shifts.value.length) return;
  applying.value = true;
  try {
    // 契约标注返回 Q[]，后端实际返回 {total, applied, failed, results} 汇总对象（缺口已报告）
    const data = await pmResourceApi.levelApply(
      shifts.value.map(s => ({ taskId: s.taskId, newStart: s.newStart, newEnd: s.newEnd }))
    );
    const result = data as unknown as ApplyResult | null;
    const applied = Number(result?.applied ?? 0);
    const failed = Number(result?.failed ?? 0);
    failures.value = (result?.results || [])
      .filter(r => r.success === false)
      .map(r => ({ taskId: r.taskId, reason: r.reason }));
    if (failed > 0) {
      message.warning(`已应用 ${applied} 条，失败 ${failed} 条（乐观锁冲突或无权限），请刷新后重试失败项`);
      emit('applied');
      preview();
    } else {
      message.success(`平衡完成，已改期 ${applied} 个任务`);
      emit('applied');
      emit('update:show', false);
    }
  } catch {
    // 全局错误提示已弹出
  } finally {
    applying.value = false;
  }
}
const modalStyle = { width: '760px', maxWidth: 'calc(100vw - 32px)' }; // 20261127-chenweihua：NModal 卡片会 teleport 到 body，宽度只能用行内 style 传给卡片，scoped CSS 命中不到
</script>

<template>
  <NModal
    :show="show"
    preset="card"
    :style="modalStyle"
    :title="title"
    class="level-modal"
    :bordered="false"
    @update:show="emit('update:show', $event)"
  >
    <NSpin :show="loading">
      <NResult v-if="loadError" status="error" title="预览失败" description="无权限或后端服务异常">
        <template #footer>
          <NButton size="small" @click="preview">重试</NButton>
        </template>
      </NResult>
      <template v-else-if="shifts.length">
        <p class="level-hint">仅延后总浮动 &gt; 0 的非关键任务消解过载，不推迟项目完工日；确认后按乐观锁逐条改期。</p>
        <NAlert v-if="failures.length" type="warning" title="部分任务应用失败" class="level-fail">
          <div v-for="f in failures" :key="f.taskId">{{ f.taskId }}：{{ f.reason || '未知原因' }}</div>
        </NAlert>
        <table class="pv-table">
          <thead>
            <tr>
              <th>任务</th>
              <th>原开始</th>
              <th>原结束</th>
              <th>新开始</th>
              <th>新结束</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="s in shifts" :key="s.taskId">
              <td class="task-cell">
                <span v-if="s.taskCode" class="task-code">{{ s.taskCode }}</span>
                {{ s.title || s.taskId }}
              </td>
              <td>{{ fmt(s.oldStart) }}</td>
              <td>{{ fmt(s.oldEnd) }}</td>
              <td class="changed">{{ fmt(s.newStart) }}</td>
              <td class="changed">{{ fmt(s.newEnd) }}</td>
            </tr>
          </tbody>
        </table>
      </template>
      <NEmpty v-else-if="!loading" description="无需调整：区间内没有可浮动消解的过载" />
    </NSpin>
    <template #footer>
      <div class="footer-row">
        <NButton @click="emit('update:show', false)">取消</NButton>
        <NButton type="primary" :loading="applying" :disabled="!shifts.length || loadError" @click="apply">
          确认应用（{{ shifts.length }} 条）
        </NButton>
      </div>
    </template>
  </NModal>
</template>

<style scoped>
.level-modal {
  width: 760px;
  max-width: calc(100vw - 32px);
}
.level-hint {
  margin: 0 0 12px;
  font-size: 12px;
  color: var(--text-3);
}
.level-fail {
  margin-bottom: 12px;
  font-size: 12px;
}
.pv-table {
  width: 100%;
  border-collapse: collapse;
  font-size: 12px;
}
.pv-table th {
  padding: 8px 10px;
  text-align: left;
  font-weight: 600;
  color: var(--text-2);
  background: var(--fill-3);
  border-bottom: 1px solid var(--line-color);
}
.pv-table td {
  padding: 10px;
  height: 44px;
  color: var(--text-1);
  border-bottom: 1px solid var(--line-color);
}
.pv-table tr:last-child td {
  border-bottom: none;
}
.task-cell {
  max-width: 260px;
}
.task-code {
  margin-right: 6px;
  color: var(--text-3);
}
.changed {
  color: rgb(var(--primary-color));
  font-weight: 600;
}
.footer-row {
  display: flex;
  justify-content: flex-end;
  gap: 8px;
}
</style>
