<script setup lang="ts">
/**
 * 详情分区：文档、归档、用印与签署登记
 *
 * 依赖：ContractDetail（attachments/archive/borrows/stamps/signatories）
 * 被依赖：详情编排页
 * 约束：签署为线下登记，非电子签章；归档信息缺失时明确显示"未归档"，不编造。
 */
import { NTag } from 'naive-ui';
import type { ContractDetail } from '../../model/types';

defineProps<{ detail: ContractDetail }>();

const borrowMeta = {
  borrowed: { label: '借阅中', type: 'warning' as const },
  returned: { label: '已归还', type: 'success' as const },
  overdue: { label: '逾期未还', type: 'error' as const }
};
</script>

<template>
  <div class="detail-section">
    <div class="ch-panel">
      <div class="ch-panel-head">
        <h3 class="ch-panel-title">附件库</h3>
        <span class="ch-panel-extra">{{ detail.attachments.length }} 个文件</span>
      </div>
      <table class="data-table">
        <thead>
          <tr>
            <th>文件名</th>
            <th>分类</th>
            <th>大小</th>
            <th>上传人</th>
            <th>上传日期</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="a in detail.attachments" :key="a.id">
            <td>{{ a.name }}</td>
            <td>{{ a.category }}</td>
            <td class="ch-num">{{ a.size }}</td>
            <td>{{ a.uploader }}</td>
            <td class="ch-num">{{ a.uploadDate }}</td>
          </tr>
        </tbody>
      </table>
    </div>

    <div class="panel-pair">
      <div class="ch-panel">
        <div class="ch-panel-head">
          <h3 class="ch-panel-title">归档信息</h3>
          <span class="ch-panel-extra">电子 + 物理双轨</span>
        </div>
        <div v-if="!detail.archive" class="ch-empty">合同尚未归档</div>
        <dl v-else class="archive-grid">
          <dt>归档编号</dt>
          <dd class="ch-num">{{ detail.archive.archiveNo }}</dd>
          <dt>归档方式</dt>
          <dd>
            {{
              detail.archive.method === 'both'
                ? '电子 + 物理'
                : detail.archive.method === 'electronic'
                  ? '电子'
                  : '物理'
            }}
          </dd>
          <dt>存放位置</dt>
          <dd>{{ detail.archive.location }}</dd>
          <dt>归档日期</dt>
          <dd class="ch-num">{{ detail.archive.archiveDate }}</dd>
          <dt>保管人</dt>
          <dd>{{ detail.archive.keeper }}</dd>
          <dt>保管期限</dt>
          <dd>{{ detail.archive.retention }}</dd>
        </dl>
      </div>

      <div class="ch-panel">
        <div class="ch-panel-head">
          <h3 class="ch-panel-title">借阅记录</h3>
          <span class="ch-panel-extra">{{ detail.borrows.length }} 条</span>
        </div>
        <div v-if="!detail.borrows.length" class="ch-empty">暂无借阅记录</div>
        <div v-else class="ch-list">
          <div v-for="b in detail.borrows" :key="b.id" class="ch-list-item static">
            <span class="ch-list-main">
              <span class="ch-list-title">{{ b.borrower }}</span>
              <span class="ch-list-sub">
                借出 {{ b.borrowDate }} · 应还 {{ b.dueDate }}{{ b.returnDate ? ` · 实还 ${b.returnDate}` : '' }}
              </span>
            </span>
            <NTag :type="borrowMeta[b.status].type" size="small" :bordered="false">
              {{ borrowMeta[b.status].label }}
            </NTag>
          </div>
        </div>
      </div>
    </div>

    <div class="panel-pair">
      <div class="ch-panel">
        <div class="ch-panel-head">
          <h3 class="ch-panel-title">用印记录</h3>
          <span class="ch-panel-extra">线下用印登记</span>
        </div>
        <div v-if="!detail.stamps.length" class="ch-empty">暂无用印记录</div>
        <div v-else class="ch-list">
          <div v-for="s in detail.stamps" :key="s.id" class="ch-list-item static">
            <span class="ch-list-main">
              <span class="ch-list-title">{{ s.sealName }} · {{ s.copies }} 份</span>
              <span class="ch-list-sub">{{ s.useDate }} · {{ s.purpose }} · 经办 {{ s.registrant }}</span>
            </span>
          </div>
        </div>
      </div>

      <div class="ch-panel">
        <div class="ch-panel-head">
          <h3 class="ch-panel-title">签署方登记</h3>
          <span class="ch-panel-extra">线下签署，非电子签章</span>
        </div>
        <div v-if="!detail.signatories.length" class="ch-empty">尚未登记签署方</div>
        <div v-else class="ch-list">
          <div v-for="s in detail.signatories" :key="s.id" class="ch-list-item static">
            <span class="ch-list-main">
              <span class="ch-list-title">{{ s.role }} · {{ s.partyName }}</span>
              <span class="ch-list-sub">签署人 {{ s.signer }} · {{ s.signDate }} · {{ s.method }}</span>
            </span>
          </div>
        </div>
      </div>
    </div>
  </div>
</template>

<style scoped>
.detail-section {
  display: flex;
  flex-direction: column;
  gap: 16px;
}
.panel-pair {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 16px;
}
.data-table {
  width: 100%;
  border-collapse: collapse;
  font-size: 12px;
}
.data-table th,
.data-table td {
  padding: 9px 10px;
  border-bottom: 1px solid var(--ch-border-soft);
  text-align: left;
  white-space: nowrap;
}
.data-table th {
  color: var(--ch-muted);
  font-weight: 600;
}
.data-table td {
  color: var(--ch-text-2);
}
.archive-grid {
  display: grid;
  grid-template-columns: 88px 1fr;
  gap: 10px 12px;
  margin: 0;
  font-size: 13px;
}
.archive-grid dt {
  color: var(--ch-muted);
}
.archive-grid dd {
  margin: 0;
  color: var(--ch-text);
}
.ch-list-item.static {
  cursor: default;
}
@media (max-width: 1100px) {
  .panel-pair {
    grid-template-columns: minmax(0, 1fr);
  }
}
</style>
