<script setup lang="ts">
// 20261218-chenweihua：会议归档（归档检索 + 恢复 + 只读快照提示）。
// 依赖：demo/store、demo/theme、McPage。被依赖：路由 meeting-center_archive。
// 约束：归档记录只读；恢复操作走 store.changeStatus 并留日志。
import { computed, ref } from 'vue';
import { useRouter } from 'vue-router';
import { NButton, NInput, NTag } from 'naive-ui';
import McPage from './components/McPage.vue';
import { changeStatus, db } from './demo/source';
import { meetingStatusLabel } from './demo/theme';

defineOptions({ name: 'MeetingCenterArchive' });

const router = useRouter();
const keyword = ref('');

const archived = computed(() =>
  db.meetings
    .filter(m => {
      if (m.status !== 'archived') return false;
      if (keyword.value && !`${m.title}${m.code}${m.content}${m.minutes}`.includes(keyword.value)) return false;
      return true;
    })
    .sort((a, b) => (b.archivedAt || '').localeCompare(a.archivedAt || ''))
);

async function restore(id: string): Promise<void> {
  await changeStatus(id, 'completed', '恢复归档');
}
function goDetail(id: string): void {
  router.push(`/meeting-center/detail/${id}`);
}
</script>

<template>
  <McPage title="会议归档" desc="归档会议保留纪要、任务、签到与操作日志快照；只读，可恢复到已完成状态">
    <template #actions>
      <span class="mc-faint summary">已归档 {{ archived.length }} 场</span>
    </template>

    <section class="mc-panel">
      <div class="filter-bar">
        <NInput
          v-model:value="keyword"
          size="small"
          placeholder="检索标题 / 编号 / 纪要内容"
          clearable
          style="width: 280px"
        />
      </div>
      <table class="mc-table">
        <thead>
          <tr>
            <th>编号</th>
            <th>会议标题</th>
            <th>会议时间</th>
            <th>归档时间</th>
            <th>纪要</th>
            <th>任务</th>
            <th>状态</th>
            <th>操作</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="m in archived" :key="m.id">
            <td class="mc-mono mc-faint">{{ m.code }}</td>
            <td>
              <span class="mc-link" @click="goDetail(m.id)">{{ m.title }}</span>
            </td>
            <td class="mc-mono">{{ m.date }} {{ m.start }}</td>
            <td class="mc-mono mc-muted">{{ m.archivedAt || '—' }}</td>
            <td>{{ m.minutes ? '已归档' : '无' }}</td>
            <td>{{ m.tasks.length }} 项</td>
            <td>
              <NTag size="small" type="warning" :bordered="false">{{ meetingStatusLabel[m.status] }}</NTag>
            </td>
            <td><NButton size="tiny" quaternary @click="restore(m.id)">恢复</NButton></td>
          </tr>
          <tr v-if="!archived.length">
            <td colspan="8" class="empty">暂无归档会议（可在会议详情中对已完成会议执行归档）</td>
          </tr>
        </tbody>
      </table>
    </section>

    <section class="mc-panel note-panel">
      <div class="mc-panel-head"><h3 class="mc-panel-title">归档说明</h3></div>
      <div class="notes">
        <div class="note">
          <strong>只读快照</strong>
          <span>归档后会议信息、议程、纪要、任务与日志整体只读，避免历史被误改。</span>
        </div>
        <div class="note">
          <strong>可恢复</strong>
          <span>恢复会将会置为「已完成」，操作留痕；正式版保留策略按年配置，到期只标记不物理删除。</span>
        </div>
        <div class="note">
          <strong>检索口径</strong>
          <span>演示态按标题/编号/纪要文本匹配；正式版接全文检索与标签。</span>
        </div>
      </div>
    </section>
  </McPage>
</template>

<style scoped>
.summary {
  font-size: 12px;
}
.filter-bar {
  display: flex;
  align-items: center;
  padding: 14px 16px;
}
.empty {
  padding: 24px;
  text-align: center;
  color: var(--mc-faint);
  font-size: 12px;
}
.note-panel {
  margin-top: 12px;
}
.notes {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 12px;
  padding: 0 16px 16px;
}
.note {
  display: flex;
  flex-direction: column;
  gap: 6px;
  padding: 12px;
  border: 1px solid var(--mc-border-soft);
  border-radius: 8px;
}
.note strong {
  font-size: 13px;
  font-weight: 600;
}
.note span {
  font-size: 12px;
  line-height: 1.6;
  color: var(--mc-muted);
}
@media (max-width: 1000px) {
  .notes {
    grid-template-columns: minmax(0, 1fr);
  }
}
</style>
