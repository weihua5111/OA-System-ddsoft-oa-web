<script setup lang="ts">
// 20261227-chenweihua：IT 审计标杆 —— 系统清单与分级（等保/关键系统/多组织覆盖，分级分组统计 + 筛选 + CSV）。
import { computed, ref } from 'vue';
import { NButton, NInput, NSelect, NTag } from 'naive-ui';
import { exportTableCsv, fileStamp } from '../../../demo/ext/depth-C10';
import { ITB_LEVEL_MAP, ITB_LEVEL_OPTIONS, type ItbLevel, type ItbSystem, itbStore } from './it-bench-data';
import AuditFilterBar from '../../../components/AuditFilterBar.vue';

defineOptions({ name: 'ItbSystems' });

const levelFilter = ref<ItbLevel | 'ALL'>('ALL');
const criticalFilter = ref<'ALL' | 'YES' | 'NO'>('ALL');
const keyword = ref('');

const levelOptions = [{ label: '全部等保级别', value: 'ALL' }, ...ITB_LEVEL_OPTIONS];
const criticalOptions = [
  { label: '全部系统', value: 'ALL' },
  { label: '仅关键系统', value: 'YES' },
  { label: '非关键系统', value: 'NO' }
];

const filtered = computed<ItbSystem[]>(() => {
  const text = keyword.value.trim().toLowerCase();
  return itbStore.systems.filter(s => {
    if (levelFilter.value !== 'ALL' && s.level !== levelFilter.value) return false;
    if (criticalFilter.value === 'YES' && !s.critical) return false;
    if (criticalFilter.value === 'NO' && s.critical) return false;
    if (text && ![s.name, s.code, s.org, s.dept].some(v => v.toLowerCase().includes(text))) return false;
    return true;
  });
});

const levelStats = computed(() => {
  const order: ItbLevel[] = ['LEVEL3', 'LEVEL2', 'LEVEL1', 'UNRATED'];
  const total = filtered.value.length || 1;
  return order.map(level => {
    const count = filtered.value.filter(s => s.level === level).length;
    return { level, count, pct: Math.round((count / total) * 100) };
  });
});

const orgStats = computed(() => {
  const map = new Map<string, { count: number; users: number; critical: number }>();
  filtered.value.forEach(s => {
    const cur = map.get(s.org) || { count: 0, users: 0, critical: 0 };
    cur.count += 1;
    cur.users += s.users;
    if (s.critical) cur.critical += 1;
    map.set(s.org, cur);
  });
  return [...map.entries()].map(([org, v]) => ({ org, ...v })).sort((a, b) => b.count - a.count);
});

const totalUsers = computed(() => filtered.value.reduce((s, x) => s + x.users, 0));
const totalInterfaces = computed(() => filtered.value.reduce((s, x) => s + x.interfaces, 0));

function levelTagType(level: ItbLevel): 'error' | 'warning' | 'info' | 'default' {
  if (level === 'LEVEL3') return 'error';
  if (level === 'LEVEL2') return 'warning';
  if (level === 'LEVEL1') return 'info';
  return 'default';
}

function exportCsv(): void {
  exportTableCsv(
    `IT系统清单与分级_${fileStamp()}.csv`,
    [
      { title: '系统编号', key: 'code' },
      { title: '系统名称', key: 'name' },
      { title: '等保级别', render: (r: ItbSystem) => ITB_LEVEL_MAP[r.level] },
      { title: '关键系统', render: (r: ItbSystem) => (r.critical ? '是' : '否') },
      { title: '上线年份', key: 'onlineYear' },
      { title: '所属组织/板块', key: 'org' },
      { title: '责任部门', key: 'dept' },
      { title: '覆盖用户数', key: 'users' },
      { title: '接口数', key: 'interfaces' },
      { title: '状态', render: (r: ItbSystem) => (r.status === 'RUNNING' ? '在用' : '已下线') }
    ],
    filtered.value
  );
}
</script>

<template>
  <section id="itb-sec-sys" class="itb-panel">
    <div class="itb-panel-head">
      <div class="itb-title-wrap">
        <h3 class="itb-title">信息系统清单与分级</h3>
        <span class="itb-sub">
          按等保级别、关键系统标记、上线年份、责任组织、覆盖用户与接口数建立资产视图，支持分级分组统计与筛选导出；数据为
          IT 审计标杆演示台账（itb- 前缀），不改动既有系统台账。
        </span>
      </div>
      <div class="itb-actions">
        <NButton size="small" @click="exportCsv">导出筛选结果 CSV</NButton>
      </div>
    </div>

    <AuditFilterBar class="itb-toolbar">
      <NSelect v-model:value="levelFilter" size="small" :options="levelOptions" class="itb-w-140" />
      <NSelect v-model:value="criticalFilter" size="small" :options="criticalOptions" class="itb-w-130" />
      <NInput
        v-model:value="keyword"
        size="small"
        clearable
        class="itb-mw-260"
        placeholder="系统名 / 编号 / 组织 / 部门"
      />
      <span class="itb-sub">
        {{ filtered.length }} 套 · 用户 {{ totalUsers.toLocaleString('zh-CN') }} · 接口 {{ totalInterfaces }}
      </span>
    </AuditFilterBar>

    <div class="itb-sys-layout">
      <aside class="itb-side-card">
        <div class="itb-side-title">等保分级分布（当前筛选）</div>
        <div v-for="x in levelStats" :key="x.level">
          <div class="itb-progress-head">
            <span>{{ ITB_LEVEL_MAP[x.level] }}</span>
            <b>{{ x.count }} 套 · {{ x.pct }}%</b>
          </div>
          <div class="itb-bar-track">
            <div
              class="itb-bar-fill"
              :style="{
                width: `${x.pct}%`,
                background:
                  x.level === 'LEVEL3'
                    ? 'var(--pv-error)'
                    : x.level === 'LEVEL2'
                      ? 'var(--pv-warning, #f0a020)'
                      : 'var(--pv-primary)'
              }"
            />
          </div>
        </div>
        <div class="itb-side-title itb-mt-6">按组织 / 板块分布</div>
        <div v-for="o in orgStats" :key="o.org" class="itb-org-row">
          <span>{{ o.org }}（关键 {{ o.critical }}）</span>
          <b>{{ o.count }} 套 / {{ o.users.toLocaleString('zh-CN') }} 人</b>
        </div>
      </aside>

      <div class="itb-table-wrap">
        <table class="itb-table">
          <thead>
            <tr>
              <th>系统名称 / 编号</th>
              <th>等保级别</th>
              <th>关键</th>
              <th>上线年份</th>
              <th>责任组织 / 部门</th>
              <th class="itb-num">用户数</th>
              <th class="itb-num">接口数</th>
              <th>状态</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="s in filtered" :key="s.id">
              <td>
                <div class="itb-cell-main">{{ s.name }}</div>
                <div class="itb-cell-sub">{{ s.code }}</div>
              </td>
              <td>
                <NTag size="small" :bordered="false" :type="levelTagType(s.level)">{{ ITB_LEVEL_MAP[s.level] }}</NTag>
              </td>
              <td>
                <NTag v-if="s.critical" size="small" type="error" :bordered="false">关键系统</NTag>
                <span v-else class="itb-cell-sub">一般</span>
              </td>
              <td class="itb-num">{{ s.onlineYear }}</td>
              <td>
                <div class="itb-cell-main">{{ s.org }}</div>
                <div class="itb-cell-sub">{{ s.dept }}</div>
              </td>
              <td class="itb-num">{{ s.users.toLocaleString('zh-CN') }}</td>
              <td class="itb-num">{{ s.interfaces }}</td>
              <td>
                <NTag size="small" :bordered="false" :type="s.status === 'RUNNING' ? 'success' : 'default'">
                  {{ s.status === 'RUNNING' ? '在用' : '已下线' }}
                </NTag>
              </td>
            </tr>
            <tr v-if="!filtered.length">
              <td colspan="8"><div class="itb-empty">没有符合筛选条件的系统。</div></td>
            </tr>
          </tbody>
        </table>
      </div>
    </div>
  </section>
</template>

<style scoped src="./it-bench.css"></style>
