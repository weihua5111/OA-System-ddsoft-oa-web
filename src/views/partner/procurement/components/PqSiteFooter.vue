<script setup lang="ts">
// 20261115-mavis：对外采购网站页脚（联系方式、备案与版权、帮助链接、快捷入口）。
// 依赖：vue-router（站内路由链接）。
// 被依赖：PqSiteShell。
// 约束：链接一律指向 /procurement/** 站内路由并用 RouterLink（不写 <a href>）；联系方式与备案号为演示占位文案，
// 不冒充真实主体信息；颜色走 --pv-* 变量别名。
const props = withDefaults(defineProps<{ brandName?: string }>(), { brandName: '采购门户' });

interface FooterLink {
  label: string;
  path: string;
}

const helpLinks: FooterLink[] = [
  { label: '办事指南', path: '/procurement/rules' },
  { label: '常见问题', path: '/procurement/rules' },
  { label: '注册审核进度', path: '/procurement/register/status' },
  { label: '统一登录', path: '/procurement/login' }
];

/** 客服入口当前没有独立页面，暂落工作台（工作台内的咨询入口在 P1「制度与知识」批次补齐） */
const quickLinks: FooterLink[] = [
  { label: '供应商注册', path: '/procurement/register' },
  { label: '采购公告', path: '/procurement/notices' },
  { label: '结果公示', path: '/procurement/results' },
  { label: '制度文件', path: '/procurement/rules' },
  { label: '服务与客服', path: '/procurement/workbench' }
];
</script>

<template>
  <footer class="pq-footer">
    <div class="pq-footer-inner">
      <div class="foot-brand">
        <div class="foot-logo">
          <span class="foot-mark">采</span>
          <strong>{{ props.brandName }}</strong>
        </div>
        <p class="foot-desc">
          统一采购门户：对外发布采购公告与结果公示，为供应商、渠道商、生态伙伴、评标专家与评委提供统一注册、
          投标与工作台入口。
        </p>
        <ul class="foot-contact">
          <li>客服热线：400-000-0000（演示占位）</li>
          <li>服务邮箱：procurement@example.com（演示占位）</li>
          <li>办公地址：演示市演示区采购大厦（演示占位）</li>
        </ul>
      </div>

      <div class="foot-col">
        <div class="foot-col-title">帮助中心</div>
        <RouterLink v-for="item in helpLinks" :key="item.label" :to="item.path" class="foot-link">
          {{ item.label }}
        </RouterLink>
      </div>

      <div class="foot-col">
        <div class="foot-col-title">快捷入口</div>
        <RouterLink v-for="item in quickLinks" :key="item.label" :to="item.path" class="foot-link">
          {{ item.label }}
        </RouterLink>
      </div>

      <div class="foot-col foot-extra">
        <div class="foot-col-title">站点说明</div>
        <slot />
      </div>
    </div>

    <div class="pq-footer-bottom">
      <span>© 2026 {{ props.brandName }}（演示环境：全部数据为静态演示数据，不构成真实采购信息）</span>
      <span class="foot-icp">备案号（演示占位） · 隐私政策 · 使用条款</span>
    </div>
  </footer>
</template>

<style scoped>
.pq-footer {
  background: var(--pv-surface);
  border-top: 1px solid var(--pv-border-soft);
  color: var(--pv-text-2);
  margin-top: 32px;
}
.pq-footer-inner {
  max-width: 1280px;
  margin: 0 auto;
  padding: 24px 20px 20px;
  display: grid;
  grid-template-columns: 1.6fr 1fr 1fr 1.2fr;
  gap: 24px;
}
.foot-logo {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-bottom: 10px;
}
.foot-mark {
  width: 28px;
  height: 28px;
  border-radius: var(--pv-radius-sm);
  display: grid;
  place-items: center;
  background: var(--pv-primary-soft);
  color: var(--pv-primary);
  font-size: 16px;
  font-weight: 600;
}
.foot-logo strong {
  font-size: 16px;
  font-weight: 600;
  color: var(--pv-text);
}
.foot-desc {
  margin: 0 0 10px;
  font-size: 12px;
  line-height: 1.7;
  color: var(--pv-muted);
  max-width: 380px;
}
.foot-contact {
  margin: 0;
  padding: 0;
  list-style: none;
  font-size: 12px;
  line-height: 1.9;
  color: var(--pv-faint);
}
.foot-col {
  display: flex;
  flex-direction: column;
  gap: 8px;
}
.foot-col-title {
  font-size: 13px;
  font-weight: 600;
  color: var(--pv-text);
  margin-bottom: 2px;
}
.foot-link {
  font-size: 12px;
  color: var(--pv-muted);
  text-decoration: none;
}
.foot-link:hover {
  color: var(--pv-primary);
}
.foot-extra {
  font-size: 12px;
  color: var(--pv-muted);
}
.pq-footer-bottom {
  max-width: 1280px;
  margin: 0 auto;
  padding: 12px 20px 20px;
  border-top: 1px solid var(--pv-border-soft);
  display: flex;
  flex-wrap: wrap;
  gap: 8px 20px;
  font-size: 11px;
  color: var(--pv-faint);
}
.foot-icp {
  color: var(--pv-faint);
}
@media (max-width: 900px) {
  .pq-footer-inner {
    grid-template-columns: 1fr 1fr;
  }
}
@media (max-width: 767px) {
  .pq-footer-inner {
    grid-template-columns: 1fr;
    padding: 20px 12px 12px;
    gap: 16px;
  }
  .pq-footer-bottom {
    padding: 12px;
  }
}
</style>
