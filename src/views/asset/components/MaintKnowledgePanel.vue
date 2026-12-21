<script setup lang="ts">
// 20261220-chenweihua：故障知识库页签（后台走 getKnowledgePage，演示读 db.knowledgeBase）。
// 依赖：@/service/api/asset、demo/index、demo/f0-map、AsTable、KnowledgeEditModal。
// 约束：保存后重载列表；后端 solution/spareParts/laborMinutes/score/refCount 映射到展示列。
import { computed, onMounted, ref, watch } from 'vue';
import { type DataTableColumns } from 'naive-ui';
import { getKnowledgePage } from '@/service/api/asset';
import { useAuth } from '@/hooks/business/auth';
import type { KnowledgeVO } from '@/types/api/asset';
import { db } from '../demo';
import { mapKnowledgeVO } from '../demo/f0-map';
import { isBackendMode } from '../demo/source';
import { ASSET_F0_PERMS } from '../perms';
import AsTable from './AsTable.vue';
import KnowledgeEditModal from './KnowledgeEditModal.vue';
import { numCell, tagCell } from './cell';

defineOptions({ name: 'MaintKnowledgePanel' });

interface KnowledgeBackendVO extends KnowledgeVO {
  solution?: string;
  spareParts?: string;
  laborMinutes?: number;
  refCount?: number;
  score?: number;
}

interface KbRow {
  id: string;
  title: string;
  faultCode: string;
  cause: string;
  action: string;
  spares: string;
  avgHours: number;
  uses: number;
  rating: number;
  status: string;
}

/** 20261220-chenweihua：后端 VO 字段名与前端 DTO 有别，按真实字段回填展示列 */
function mapKnowledgeRow(vo: KnowledgeBackendVO): KbRow {
  const base = mapKnowledgeVO(vo);
  const minutes = vo.laborMinutes;
  const hours = typeof minutes === 'number' ? Math.round((minutes / 60) * 10) / 10 : base.avgHours;
  return {
    id: base.id,
    title: vo.title ?? base.title,
    faultCode: vo.faultCode ?? base.faultCode,
    cause: vo.cause ?? base.cause,
    action: vo.solution ?? vo.action ?? base.action,
    spares: vo.spareParts ?? vo.spares ?? base.spares,
    avgHours: vo.avgHours ?? hours,
    uses: vo.refCount ?? vo.uses ?? base.uses,
    rating: vo.score ?? vo.rating ?? base.rating,
    status: vo.status === 'INACTIVE' ? '已失效' : '生效'
  };
}

const { hasAuth } = useAuth();

const kbActions = computed((): ('view' | 'edit')[] => (hasAuth(ASSET_F0_PERMS.knowledgeEdit.code) ? ['edit'] : []));

const backendRows = ref<KbRow[]>([]);
const kbShow = ref(false);
const kbMode = ref<'edit' | 'fromWo'>('fromWo');
const activeKbRow = ref<KbRow | null>(null);

const kbRows = computed(() => (isBackendMode() ? backendRows.value : db.knowledgeBase));

function openKbFromWo(): void {
  kbMode.value = 'fromWo';
  activeKbRow.value = null;
  kbShow.value = true;
}

function openKbEdit(row: KbRow): void {
  kbMode.value = 'edit';
  activeKbRow.value = row;
  kbShow.value = true;
}

async function loadKb(): Promise<void> {
  if (!isBackendMode()) return;
  try {
    const page = await getKnowledgePage({ pageNum: 1, pageSize: 200 });
    backendRows.value = page.rows.map(mapKnowledgeRow);
  } catch {
    // 请求层已原样弹出后端错误，此处只置空态
    backendRows.value = [];
  }
}

function onSaved(): void {
  loadKb();
}

onMounted(() => {
  loadKb();
});
watch(isBackendMode, () => {
  loadKb();
});

const kbColumns: DataTableColumns<KbRow> = [
  { title: '标题', key: 'title', minWidth: 220, ellipsis: { tooltip: true } },
  { title: '故障码', key: 'faultCode', width: 116 },
  { title: '常见原因', key: 'cause', minWidth: 200, ellipsis: { tooltip: true } },
  { title: '处理措施', key: 'action', minWidth: 240, ellipsis: { tooltip: true } },
  { title: '备件', key: 'spares', width: 168, ellipsis: { tooltip: true } },
  { title: '平均耗时', key: 'avgHours', width: 96, render: (r: KbRow) => `${r.avgHours} 小时` },
  { title: '引用', key: 'uses', width: 80, render: (r: KbRow) => numCell(r.uses) },
  { title: '评分', key: 'rating', width: 80, render: (r: KbRow) => numCell(r.rating) },
  {
    title: '状态',
    key: 'status',
    width: 88,
    render: (r: KbRow) => tagCell(r.status, r.status === '生效' ? 'success' : 'default')
  }
];
</script>

<template>
  <div>
    <AsTable
      :rows="kbRows"
      :columns="kbColumns"
      :search-keys="['title', 'faultCode', 'cause', 'action']"
      search-placeholder="搜索知识条目"
      :filters="[
        {
          key: 'status',
          label: '状态',
          options: [
            { label: '生效', value: '生效' },
            { label: '已失效', value: '已失效' }
          ]
        }
      ]"
      :actions="kbActions"
      :action-labels="{ edit: '编辑' }"
      :page-size="10"
      empty-text="暂无知识条目"
      @edit="openKbEdit"
    >
      <template #toolbar>
        <NButton v-if="hasAuth(ASSET_F0_PERMS.knowledgeAdd.code)" size="small" type="primary" @click="openKbFromWo">
          从工单转入
        </NButton>
      </template>
    </AsTable>
    <KnowledgeEditModal v-model:show="kbShow" :mode="kbMode" :record="activeKbRow" @saved="onSaved" />
  </div>
</template>
