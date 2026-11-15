<script setup lang="ts">
// 20261115-mavis：对外采购网站页脚（联系方式、备案与版权、帮助链接、快捷入口）。
// 20261115-chenweihua：首页联系我们面板按需求迁入页脚「联系我们」列，联系信息只保留这一处，
// 数据统一取 demo/procurement-home 的 portalContact，避免页脚内再出现第二份硬编码联系方式。
// 依赖：vue-router（站内路由链接）、demo/procurement-home（联系信息单一来源）。
// 被依赖：PqSiteShell。
// 约束：链接一律指向 /procurement/** 站内路由并用 RouterLink（不写 <a href>）；联系方式与备案号为演示占位文案，
// 不冒充真实主体信息；20261115-chenweihua：页脚改指定暗色底 #181721 + 白色系文字，不再走 --pv-* 浅色变量。
import { portalContact } from '../../demo/procurement-home';

const props = withDefaults(defineProps<{ brandName?: string }>(), { brandName: '采购门户' });

const contact = portalContact;

interface FooterLink {
  label: string;
  path: string;
}

const helpLinks: FooterLink[] = [
  { label: '办事指南', path: '/procurement/rules' },
  { label: '资讯动态', path: '/procurement/news' },
  { label: '注册审核进度', path: '/procurement/register/status' },
  { label: '投诉建议', path: '/procurement/feedback' },
  { label: '统一登录', path: '/procurement/login' }
];

// 20261115-mavis：客服入口落到独立的联系我们页（原「暂落工作台」的过渡口径随新页交付移除）
const quickLinks: FooterLink[] = [
  { label: '供应商注册', path: '/procurement/register' },
  { label: '采购公告', path: '/procurement/notices' },
  { label: '结果公示', path: '/procurement/results' },
  { label: '制度文件', path: '/procurement/rules' },
  { label: '联系我们', path: '/procurement/contact' }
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
        <div class="foot-col-title">联系我们</div>
        <div class="foot-hotline">{{ contact.hotline }}</div>
        <div class="foot-hours">{{ contact.hours }}</div>
        <ul class="foot-contact">
          <li>服务邮箱：{{ contact.email }}</li>
          <li>办公地址：{{ contact.address }}</li>
        </ul>
        <RouterLink to="/procurement/contact" class="foot-link">联系详情</RouterLink>
        <p class="foot-note">{{ contact.note }}</p>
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
/* 20261115-chenweihua：暗色页脚（#181721 为需求指定色值），文字统一白色系、以透明度分层级 */
.pq-footer {
  background: #181721;
  border-top: 1px solid rgba(255, 255, 255, 0.12);
  color: rgba(255, 255, 255, 0.75);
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
  background: var(--pv-primary);
  color: #fff;
  font-size: 16px;
  font-weight: 600;
}
.foot-logo strong {
  font-size: 16px;
  font-weight: 600;
  color: #fff;
}
.foot-desc {
  margin: 0 0 10px;
  font-size: 12px;
  line-height: 1.7;
  color: rgba(255, 255, 255, 0.65);
  max-width: 380px;
}
/* 20261115-chenweihua：联系信息从首页面板迁入，正文级可读色（原品牌区占位列表的淡色不再适用） */
.foot-hotline {
  font-size: 16px;
  font-weight: 700;
  color: #fff;
  font-variant-numeric: tabular-nums;
}
.foot-hours {
  font-size: 12px;
  color: rgba(255, 255, 255, 0.55);
}
.foot-contact {
  margin: 0;
  padding: 0;
  list-style: none;
  font-size: 12px;
  line-height: 1.9;
  color: rgba(255, 255, 255, 0.75);
}
.foot-note {
  margin: 0;
  font-size: 11px;
  color: rgba(255, 255, 255, 0.45);
}
.foot-col {
  display: flex;
  flex-direction: column;
  gap: 8px;
}
.foot-col-title {
  font-size: 13px;
  font-weight: 600;
  color: #fff;
  margin-bottom: 2px;
}
.foot-link {
  font-size: 12px;
  color: rgba(255, 255, 255, 0.65);
  text-decoration: none;
}
.foot-link:hover {
  color: #fff;
}
.foot-extra {
  font-size: 12px;
  color: rgba(255, 255, 255, 0.65);
}
.pq-footer-bottom {
  max-width: 1280px;
  margin: 0 auto;
  padding: 12px 20px 20px;
  border-top: 1px solid rgba(255, 255, 255, 0.12);
  display: flex;
  flex-wrap: wrap;
  gap: 8px 20px;
  font-size: 11px;
  color: rgba(255, 255, 255, 0.45);
}
.foot-icp {
  color: rgba(255, 255, 255, 0.45);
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
