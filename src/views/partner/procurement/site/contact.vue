<script setup lang="ts">
// 20261115-mavis：联系我们页（服务渠道卡片 + 部门直通车 + 在线入口）。
// 依赖：demo/procurement-home（portalContact 演示占位联系方式）、components/PqSiteShell.vue。
// 被依赖：路由 /procurement/contact。
// 约束：联系方式为演示占位，不冒充真实主体信息；站内跳转一律 RouterLink / useRouter；配色走 --pv-*。
import { useRouter } from 'vue-router';
import { portalContact } from '../../demo/procurement-home';
import PqSiteShell from '../components/PqSiteShell.vue';

defineOptions({ name: 'PqSiteContact' });

const router = useRouter();
const contact = portalContact;

const channels = [
  { key: 'hotline', title: '客服热线', value: contact.hotline, desc: `${contact.hours}，投标截止日延时服务` },
  { key: 'email', title: '服务邮箱', value: contact.email, desc: '1 个工作日内响应，附件请标注项目编号' },
  { key: 'address', title: '办公地址', value: contact.address, desc: '来访请提前预约，携带主体资质材料' }
];

const departments = [
  { name: '业务咨询', duty: '采购方式、公告与流程咨询', ext: '转 1', link: '/procurement/rules', action: '办事指南' },
  {
    name: '注册审核',
    duty: '注册资料、品类准入与审核进度',
    ext: '转 2',
    link: '/procurement/register/status',
    action: '审核进度'
  },
  {
    name: '投标支持',
    duty: '报名、保证金与投标文件递交',
    ext: '转 3',
    link: '/procurement/workbench/bid',
    action: '投标中心'
  },
  { name: '投诉监督', duty: '投诉建议、举报与异议受理', ext: '转 4', link: '/procurement/feedback', action: '在线提交' }
];

function go(link: string): void {
  router.push(link);
}
</script>

<template>
  <PqSiteShell>
    <div class="page">
      <header class="head">
        <h1>联系我们</h1>
        <p>服务渠道与部门直通车，采购相关问题请按职能选择入口</p>
      </header>

      <NGrid cols="1 s:2 m:3" :x-gap="16" :y-gap="16" responsive="screen">
        <NGi v-for="c in channels" :key="c.key">
          <div class="channel">
            <div class="channel-title">{{ c.title }}</div>
            <div class="channel-value">{{ c.value }}</div>
            <div class="channel-desc">{{ c.desc }}</div>
          </div>
        </NGi>
      </NGrid>

      <section class="panel">
        <div class="panel-head"><h2>部门直通车</h2></div>
        <table class="dtable">
          <thead>
            <tr>
              <th>部门</th>
              <th>受理范围</th>
              <th class="col-ext">热线分机</th>
              <th class="col-action">在线入口</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="d in departments" :key="d.name">
              <td class="d-name">{{ d.name }}</td>
              <td class="d-duty">{{ d.duty }}</td>
              <td class="col-ext">{{ contact.hotline }} {{ d.ext }}</td>
              <td class="col-action">
                <NButton size="small" tertiary @click="go(d.link)">{{ d.action }}</NButton>
              </td>
            </tr>
          </tbody>
        </table>
      </section>

      <section class="panel online">
        <div class="panel-head"><h2>在线服务</h2></div>
        <div class="online-grid">
          <RouterLink to="/procurement/feedback" class="online-item">
            <span class="online-title">投诉建议</span>
            <span class="online-desc">在线提交投诉、建议、举报与咨询，全程留痕可查询</span>
          </RouterLink>
          <RouterLink to="/procurement/rules" class="online-item">
            <span class="online-title">帮助中心</span>
            <span class="online-desc">办事流程、合规口径与模板下载</span>
          </RouterLink>
          <RouterLink to="/procurement/register" class="online-item">
            <span class="online-title">供应商注册</span>
            <span class="online-desc">一次提交覆盖供应商、渠道商、伙伴与专家四类身份</span>
          </RouterLink>
        </div>
        <p class="note">{{ contact.note }}</p>
      </section>
    </div>
  </PqSiteShell>
</template>

<style scoped>
.page {
  display: flex;
  flex-direction: column;
  gap: 16px;
}
/* 20261115-chenweihua：页头标题与说明改一行显示（基线对齐），窄屏放不下时整段换行 */
.head {
  display: flex;
  align-items: baseline;
  flex-wrap: wrap;
  gap: 4px 12px;
}
.head h1 {
  margin: 0;
  font-size: 20px;
  font-weight: 600;
  color: var(--pv-text);
}
.head p {
  margin: 0;
  font-size: 13px;
  color: var(--pv-muted);
}
.channel {
  height: 100%;
  padding: 16px;
  background: var(--pv-surface);
  border: 1px solid var(--pv-border);
  border-radius: var(--pv-radius);
}
.channel-title {
  font-size: 12px;
  color: var(--pv-muted);
}
.channel-value {
  margin-top: 6px;
  font-size: 18px;
  font-weight: 700;
  color: var(--pv-primary);
  word-break: break-all;
}
.channel-desc {
  margin-top: 6px;
  font-size: 12px;
  line-height: 1.7;
  color: var(--pv-faint);
}
.panel {
  padding: 16px;
  background: var(--pv-surface);
  border: 1px solid var(--pv-border);
  border-radius: var(--pv-radius);
}
.panel-head {
  padding-bottom: 10px;
  margin-bottom: 12px;
  border-bottom: 1px solid var(--pv-border-soft);
}
.panel-head h2 {
  margin: 0;
  font-size: 15px;
  font-weight: 600;
  color: var(--pv-text);
}
.dtable {
  width: 100%;
  border-collapse: collapse;
}
.dtable th {
  padding: 8px 10px;
  font-size: 12px;
  font-weight: 600;
  color: var(--pv-muted);
  text-align: left;
  background: var(--pv-fill);
  border-bottom: 1px solid var(--pv-border);
}
.dtable td {
  padding: 10px;
  font-size: 13px;
  border-bottom: 1px solid var(--pv-border-soft);
}
.dtable tbody tr:last-child td {
  border-bottom: 0;
}
.d-name {
  font-weight: 600;
  color: var(--pv-text);
  white-space: nowrap;
}
.d-duty {
  color: var(--pv-text-2);
}
.col-ext {
  width: 200px;
  color: var(--pv-muted);
  font-variant-numeric: tabular-nums;
}
.col-action {
  width: 110px;
}
.online-grid {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 12px;
}
.online-item {
  display: flex;
  flex-direction: column;
  gap: 4px;
  padding: 12px;
  border: 1px solid var(--pv-border-soft);
  border-radius: var(--pv-radius);
  text-decoration: none;
  transition:
    border-color 0.15s,
    background-color 0.15s;
}
.online-item:hover {
  border-color: var(--pv-primary);
  background: var(--pv-primary-softer);
}
.online-title {
  font-size: 13px;
  font-weight: 600;
  color: var(--pv-text);
}
.online-item:hover .online-title {
  color: var(--pv-primary);
}
.online-desc {
  font-size: 12px;
  line-height: 1.6;
  color: var(--pv-muted);
}
.note {
  margin: 12px 0 0;
  font-size: 11px;
  color: var(--pv-faint);
}
@media (max-width: 900px) {
  .online-grid {
    grid-template-columns: 1fr;
  }
  .col-ext {
    width: auto;
  }
}
</style>
