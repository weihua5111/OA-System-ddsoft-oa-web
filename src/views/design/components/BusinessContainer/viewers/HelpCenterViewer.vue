<script setup>
import { ref } from 'vue';
import { sanitizeRichTextHtml } from '@/utils/sanitizeHtml';

const isDark = ref(false);
const searchQuery = ref('');
const ticketNo = ref('');
const activeSection = ref('docs');
const activeFaq = ref(null);
const chatOpen = ref(false);
const chatMsg = ref('');

const toolCards = [
  {
    id: 1,
    name: '全部文档',
    desc: '产品手册 & 使用指南',
    color: '#165DFF',
    icon: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M14 2H6a2 2 0 00-2 2v16a2 2 0 002 2h12a2 2 0 002-2V8z"/><polyline points="14 2 14 8 20 8"/></svg>'
  },
  {
    id: 2,
    name: '提交工单',
    desc: '获取人工支持',
    color: '#165DFF',
    icon: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M2 3h6a4 4 0 0 1 4 4v14a3 3 0 0 0-3-3H2z"/><path d="M22 3h-6a4 4 0 0 0-4 4v14a3 3 0 0 1 3-3h7z"/></svg>'
  },
  {
    id: 3,
    name: '工单查询',
    desc: '实时查看进度',
    color: '#165DFF',
    icon: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/></svg>'
  },
  {
    id: 4,
    name: '在线客服',
    desc: '实时响应',
    color: '#165DFF',
    icon: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/></svg>'
  }
];

const helpCards = [
  {
    id: 1,
    name: '客户支持',
    desc: '使用教程、功能说明、故障排除、账号问题、支付相关',
    color: '#165DFF',
    icon: '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/></svg>'
  },
  {
    id: 2,
    name: '合作伙伴专区',
    desc: '合作政策、接口文档、结算支持、推广资源、技术对接',
    color: '#165DFF',
    icon: '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M23 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/></svg>'
  },
  {
    id: 3,
    name: 'API 开放',
    desc: '接口说明、调试工具、错误码、接入流程、SDK下载',
    color: '#165DFF',
    icon: '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="16 18 22 12 16 6"/><polyline points="8 6 2 12 8 18"/></svg>'
  },
  {
    id: 4,
    name: '安全与合规',
    desc: '隐私政策、服务协议、数据安全、合规要求、认证体系',
    color: '#165DFF',
    icon: '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/></svg>'
  },
  {
    id: 5,
    name: '资源下载',
    desc: '安装包、素材、插件、模板、离线文档、开发软件',
    color: '#165DFF',
    icon: '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/></svg>'
  },
  {
    id: 6,
    name: '运营与增长',
    desc: '推广技术、数据分析、转化提升、活动运营、增长方案',
    color: '#165DFF',
    icon: '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><line x1="18" y1="20" x2="18" y2="10"/><line x1="12" y1="20" x2="12" y2="4"/><line x1="6" y1="20" x2="6" y2="14"/></svg>'
  }
];

const faqItems = [
  { id: 1, question: '如何重置账号密码？', answer: '登录页面点击"忘记密码"，按指引完成验证即可重置。' },
  { id: 2, question: '合作伙伴如何申请API权限？', answer: '进入合作伙伴控制台，提交资质审核，审核通过后自动开启。' },
  { id: 3, question: '工单一般多久响应？', answer: '工作时间9:00-18:00，平均响应时间约30分钟。' },
  { id: 4, question: '如何开具发票？', answer: '在费用中心选择订单，提交发票申请，1-3个工作日完成开具。' }
];

const contactItems = [
  {
    id: 1,
    name: '客服电话',
    value: '400-123-4567',
    icon: '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7A2 2 0 0 1 22 16.92z"/></svg>'
  },
  {
    id: 2,
    name: '客户邮箱',
    value: 'support@domain.com',
    icon: '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M4 4h16c1.1 0 2 .9 2 2v12c0 1.1-.9 2-2 2H4c-1.1 0-2-.9-2-2V6c0-1.1.9-2 2-2z"/><polyline points="22,6 12,13 2,6"/></svg>'
  },
  {
    id: 3,
    name: '合作伙伴专线',
    value: 'partner@domain.com',
    icon: '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M23 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/></svg>'
  },
  {
    id: 4,
    name: '在线客服',
    value: '7×12 小时在线',
    icon: '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/></svg>'
  }
];

const queryTicket = () => {
  /* 查询编辑 */
};
</script>

<template>
  <div class="help-center" :class="{ dark: isDark }">
    <!-- 顶部通知栏 -->
    <div class="top-bar">合作伙伴单元系统已升级，支持实时进度查询 & 消息推送</div>

    <!-- 导航 + 搜索栏 -->
    <nav class="navbar">
      <div class="logo">
        <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="#165DFF" stroke-width="2">
          <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" />
        </svg>
        <span>帮助中心</span>
      </div>
      <div class="top-search">
        <svg
          class="top-search-icon"
          width="16"
          height="16"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          stroke-width="2"
        >
          <circle cx="11" cy="11" r="8" />
          <line x1="21" y1="21" x2="16.65" y2="16.65" />
        </svg>
        <input v-model="searchQuery" type="text" class="top-search-input" placeholder="搜索文档、问题、API、手册..." />
      </div>
      <div class="nav-menu">
        <div
          class="nav-link"
          :class="{ active: activeSection === 'docs' }"
          role="button"
          tabindex="0"
          @click="activeSection = 'docs'"
          @keydown.enter.prevent="($event.currentTarget).click()"
          @keydown.space.prevent="($event.currentTarget).click()"
        >
          帮助文档
        </div>
        <div
          class="nav-link"
          :class="{ active: activeSection === 'ticket' }"
          role="button"
          tabindex="0"
          @click="activeSection = 'ticket'"
          @keydown.enter.prevent="($event.currentTarget).click()"
          @keydown.space.prevent="($event.currentTarget).click()"
        >
          工单服务
        </div>
        <div
          class="nav-link"
          :class="{ active: activeSection === 'faq' }"
          role="button"
          tabindex="0"
          @click="activeSection = 'faq'"
          @keydown.enter.prevent="($event.currentTarget).click()"
          @keydown.space.prevent="($event.currentTarget).click()"
        >
          常见问题
        </div>
        <div
          class="nav-link"
          :class="{ active: activeSection === 'contact' }"
          role="button"
          tabindex="0"
          @click="activeSection = 'contact'"
          @keydown.enter.prevent="($event.currentTarget).click()"
          @keydown.space.prevent="($event.currentTarget).click()"
        >
          联系我们
        </div>
        <div
          class="theme-toggle"
          role="button"
          tabindex="0"
          @click="isDark = !isDark"
          @keydown.enter.prevent="($event.currentTarget).click()"
          @keydown.space.prevent="($event.currentTarget).click()"
        >
          <svg
            v-if="!isDark"
            width="16"
            height="16"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            stroke-width="2"
          >
            <path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z" />
          </svg>
          <svg v-else width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
            <circle cx="12" cy="12" r="5" />
            <line x1="12" y1="1" x2="12" y2="3" />
            <line x1="12" y1="21" x2="12" y2="23" />
            <line x1="4.22" y1="4.22" x2="5.64" y2="5.64" />
            <line x1="18.36" y1="18.36" x2="19.78" y2="19.78" />
            <line x1="1" y1="12" x2="3" y2="12" />
            <line x1="21" y1="12" x2="23" y2="12" />
            <line x1="4.22" y1="19.78" x2="5.64" y2="18.36" />
            <line x1="18.36" y1="5.64" x2="19.78" y2="4.22" />
          </svg>
        </div>
      </div>
    </nav>

    <div class="container">
      <!-- 快捷工具 -->
      <div class="tool-grid">
        <div v-for="item in toolCards" :key="item.id" class="tool-card">
          <div class="tool-icon" :style="{ background: item.color + '20', color: item.color }">
            <span v-html="sanitizeRichTextHtml(item.icon)"></span>
          </div>
          <div class="tool-text">
            <h4>{{ item.name }}</h4>
            <p>{{ item.desc }}</p>
          </div>
        </div>
      </div>

      <!-- 帮助分类 -->
      <h3 id="docs" class="sec-title">
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#165DFF" stroke-width="2">
          <rect x="3" y="3" width="7" height="7" />
          <rect x="14" y="3" width="7" height="7" />
          <rect x="14" y="14" width="7" height="7" />
          <rect x="3" y="14" width="7" height="7" />
        </svg>
        帮助分类
      </h3>
      <div class="grid">
        <div v-for="item in helpCards" :key="item.id" class="card">
          <div class="card-icon" :style="{ background: item.color + '20', color: item.color }">
            <span v-html="sanitizeRichTextHtml(item.icon)"></span>
          </div>
          <h3>{{ item.name }}</h3>
          <p>{{ item.desc }}</p>
        </div>
      </div>

      <!-- 工单服务 -->
      <h3 id="ticket" class="sec-title">
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#165DFF" stroke-width="2">
          <path d="M2 3h6a4 4 0 0 1 4 4v14a3 3 0 0 0-3-3H2z" />
          <path d="M22 3h-6a4 4 0 0 0-4 4v14a3 3 0 0 1 3-3h7z" />
        </svg>
        工单服务
      </h3>
      <div class="ticket-box">
        <div class="ticket-header">
          <div>
            <h3>快速查询工单进度</h3>
            <p class="subtitle">输入工单号即可查询</p>
          </div>
          <div class="status">
            <span class="dot"></span>
            服务正常
          </div>
        </div>
        <div class="ticket-input-group">
          <input v-model="ticketNo" type="text" class="ticket-input" placeholder="请输入工单编号" />
          <button class="btn" @click="queryTicket">查询进度</button>
          <button class="btn btn-outline">提交新工单</button>
        </div>
      </div>

      <!-- 热门常见问题 -->
      <h3 id="faq" class="sec-title">
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#165DFF" stroke-width="2">
          <circle cx="12" cy="12" r="10" />
          <path d="M9.09 9a3 3 0 0 1 5.83 1c0 2-3 3-3 3" />
          <line x1="12" y1="17" x2="12.01" y2="17" />
        </svg>
        热门常见问题
      </h3>
      <div class="faq-list">
        <div
          v-for="item in faqItems"
          :key="item.id"
          class="faq-item"
          :class="[{ active: activeFaq === item.id }]"
          role="button"
          tabindex="0"
          @click="activeFaq = activeFaq === item.id ? null : item.id"
          @keydown.enter.prevent="($event.currentTarget).click()"
          @keydown.space.prevent="($event.currentTarget).click()"
        >
          <div class="faq-question">
            <span>{{ item.question }}</span>
            <svg
              width="16"
              height="16"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              stroke-width="2"
              :style="{ transform: activeFaq === item.id ? 'rotate(180deg)' : '' }"
            >
              <polyline points="6 9 12 15 18 9" />
            </svg>
          </div>
          <div v-if="activeFaq === item.id" class="faq-answer">{{ item.answer }}</div>
        </div>
      </div>

      <!-- 联系我们 -->
      <h3 id="contact" class="sec-title">
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#165DFF" stroke-width="2">
          <path
            d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7A2 2 0 0 1 22 16.92z"
          />
        </svg>
        联系我们
      </h3>
      <div class="contact-grid">
        <div v-for="item in contactItems" :key="item.id" class="contact-item">
          <div class="contact-icon" :style="{ color: '#165DFF' }">
            <span v-html="sanitizeRichTextHtml(item.icon)"></span>
          </div>
          <h4>{{ item.name }}</h4>
          <p>{{ item.value }}</p>
        </div>
      </div>
    </div>

    <!-- 页脚 -->
    <div class="footer">
      <div class="footer-links">
        <span class="footer-link">关于我们</span>
        <span class="footer-link">服务条款</span>
        <span class="footer-link">隐私政策</span>
      </div>
      <p>© 2025 帮助中心 - 客户与合作伙伴服务支持平台 版权所有</p>
    </div>

    <!-- 悬浮客服 -->
    <div
      class="chat-float"
      role="button"
      tabindex="0"
      @click="chatOpen = !chatOpen"
      @keydown.enter.prevent="($event.currentTarget).click()"
      @keydown.space.prevent="($event.currentTarget).click()"
    >
      <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
        <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" />
      </svg>
    </div>
    <div v-if="chatOpen" class="chat-window">
      <div class="chat-header">
        <span>在线客服</span>
        <button @click="chatOpen = false">关闭</button>
      </div>
      <div class="chat-body">
        <div class="chat-message bot">
          <div class="chat-bubble bot">您好，很高兴为您服务，请问有什么可以帮助您？</div>
        </div>
      </div>
      <div class="chat-input">
        <input v-model="chatMsg" type="text" placeholder="输入消息..." />
      </div>
    </div>
  </div>
</template>

<style scoped>
* {
  margin: 0;
  padding: 0;
  box-sizing: border-box;
  font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
}
.help-center {
  width: 100%;
  min-height: 100%;
  background: #fff;
  color: #1d2129;
  transition: all 0.25s;
}
.help-center.dark {
  background: #0f172a;
  color: #f1f5f9;
}

.top-bar {
  background: #165dff;
  color: white;
  padding: 8px 20px;
  font-size: 13px;
  text-align: center;
}
.navbar {
  position: sticky;
  top: 0;
  background: #fff;
  border-bottom: 1px solid #e5e6eb;
  padding: 16px 5%;
  display: flex;
  align-items: center;
  justify-content: space-between;
  z-index: 999;
  box-shadow: 0 2px 12px rgba(0, 0, 0, 0.06);
}
.dark .navbar {
  background: #0f172a;
  border-color: #334155;
}
.logo {
  display: flex;
  align-items: center;
  gap: 10px;
  font-size: 20px;
  font-weight: 700;
  color: #165dff;
  min-width: 160px;
}
.top-search {
  flex: 1;
  max-width: 500px;
  position: relative;
  margin: 0 30px;
}
.top-search-icon {
  position: absolute;
  left: 14px;
  top: 50%;
  transform: translateY(-50%);
  color: #86909c;
}
.top-search-input {
  width: 100%;
  padding: 10px 16px 10px 40px;
  border: 1px solid #e5e6eb;
  border-radius: 8px;
  font-size: 14px;
  background: #f7f8fa;
  outline: none;
  color: inherit;
}
.top-search-input:focus {
  border-color: #165dff;
  box-shadow: 0 0 0 3px rgba(22, 93, 255, 0.12);
}
.nav-menu {
  display: flex;
  align-items: center;
  gap: 20px;
}
.nav-link {
  font-weight: 500;
  font-size: 15px;
  color: inherit;
  cursor: pointer;
  white-space: nowrap;
  padding: 4px 8px;
  border-radius: 4px;
  transition: all 0.2s;
}
.nav-link:hover,
.nav-link.active {
  color: #165dff;
  background: rgba(22, 93, 255, 0.08);
}
.theme-toggle {
  background: none;
  border: none;
  font-size: 17px;
  color: inherit;
  cursor: pointer;
  width: 36px;
  height: 36px;
  border-radius: 50%;
  display: flex;
  align-items: center;
  justify-content: center;
}
.theme-toggle:hover {
  background: rgba(22, 93, 255, 0.08);
  color: #165dff;
}

.container {
  max-width: 1200px;
  margin: 0 auto;
  padding: 30px 20px;
}
.tool-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(200px, 1fr));
  gap: 14px;
  margin-bottom: 35px;
}
.tool-card {
  background: #f7f8fa;
  border: 1px solid #e5e6eb;
  border-radius: 12px;
  padding: 18px;
  display: flex;
  align-items: center;
  gap: 12px;
  cursor: pointer;
  transition: all 0.25s;
}
.tool-card:hover {
  border-color: #165dff;
  background: #e8f1ff;
  transform: translateY(-2px);
}
.tool-icon {
  width: 38px;
  height: 38px;
  border-radius: 8px;
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
}
.tool-text h4 {
  font-weight: 600;
  font-size: 15px;
  margin-bottom: 2px;
}
.tool-text p {
  font-size: 12px;
  color: #86909c;
}

.sec-title {
  font-size: 20px;
  font-weight: 600;
  margin-bottom: 20px;
  display: flex;
  align-items: center;
  gap: 8px;
}

.grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(260px, 1fr));
  gap: 20px;
  margin-bottom: 40px;
}
.card {
  background: #fff;
  border: 1px solid #e5e6eb;
  border-radius: 14px;
  padding: 24px;
  box-shadow: 0 2px 12px rgba(0, 0, 0, 0.06);
  cursor: pointer;
  transition: all 0.25s;
}
.dark .card {
  background: #1e293b;
  border-color: #334155;
}
.card:hover {
  transform: translateY(-3px);
  border-color: #165dff;
}
.card-icon {
  width: 48px;
  height: 48px;
  border-radius: 10px;
  display: flex;
  align-items: center;
  justify-content: center;
  margin-bottom: 16px;
}
.card h3 {
  font-size: 16px;
  margin-bottom: 6px;
}
.card p {
  font-size: 13px;
  color: #86909c;
  line-height: 1.5;
}
.dark .card p {
  color: #94a3b8;
}

.ticket-box {
  background: #f7f8fa;
  border: 1px solid #e5e6eb;
  border-radius: 14px;
  padding: 24px;
  margin-bottom: 40px;
}
.ticket-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 16px;
}
.ticket-header h3 {
  font-size: 16px;
  font-weight: 600;
}
.subtitle {
  font-size: 13px;
  color: #86909c;
  margin-top: 4px;
}
.status {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  background: #e6ffea;
  color: #00b42a;
  padding: 4px 10px;
  border-radius: 20px;
  font-size: 12px;
  font-weight: 500;
}
.dot {
  width: 8px;
  height: 8px;
  border-radius: 50%;
  background: #00b42a;
}
.ticket-input-group {
  display: flex;
  gap: 12px;
}
.ticket-input {
  flex: 1;
  padding: 14px 16px;
  border: 1px solid #e5e6eb;
  border-radius: 10px;
  background: #fff;
  color: inherit;
  outline: none;
  font-size: 14px;
}
.dark .ticket-input {
  background: #1e293b;
  border-color: #334155;
}
.btn {
  padding: 14px 24px;
  background: #165dff;
  color: white;
  border-radius: 10px;
  border: none;
  font-weight: 500;
  cursor: pointer;
  white-space: nowrap;
}
.btn:hover {
  background: #0e4bd9;
}
.btn-outline {
  background: transparent;
  border: 1px solid #165dff;
  color: #165dff;
}

.faq-list {
  margin-bottom: 40px;
}
.faq-item {
  padding: 16px 0;
  border-bottom: 1px solid #e5e6eb;
  cursor: pointer;
}
.faq-question {
  display: flex;
  justify-content: space-between;
  align-items: center;
  font-weight: 500;
  font-size: 15px;
}
.faq-answer {
  margin-top: 10px;
  color: #86909c;
  font-size: 13px;
  line-height: 1.6;
}
.dark .faq-answer {
  color: #94a3b8;
}

.contact-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(180px, 1fr));
  gap: 16px;
  margin-bottom: 40px;
}
.contact-item {
  text-align: center;
  padding: 20px;
  background: #f7f8fa;
  border-radius: 12px;
}
.dark .contact-item {
  background: #1e293b;
}
.contact-icon {
  margin-bottom: 10px;
}
.contact-item h4 {
  font-size: 14px;
  margin-bottom: 4px;
}
.contact-item p {
  font-size: 12px;
  color: #86909c;
}
.dark .contact-item p {
  color: #94a3b8;
}

.footer {
  background: #f7f8fa;
  border-top: 1px solid #e5e6eb;
  padding: 30px 5%;
  text-align: center;
  color: #86909c;
  font-size: 13px;
}
.dark .footer {
  background: #1e293b;
  border-color: #334155;
}
.footer-links {
  margin-bottom: 16px;
}
.footer-link {
  margin: 0 12px;
  cursor: pointer;
}
.footer-link:hover {
  color: #165dff;
}

.chat-float {
  position: fixed;
  bottom: 30px;
  right: 30px;
  width: 60px;
  height: 60px;
  border-radius: 50%;
  background: #165dff;
  color: white;
  display: flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
  box-shadow: 0 4px 16px rgba(22, 93, 255, 0.3);
  z-index: 998;
  transition: transform 0.2s;
}
.chat-float:hover {
  transform: scale(1.08);
}
.chat-window {
  position: fixed;
  bottom: 100px;
  right: 30px;
  width: 360px;
  height: 500px;
  background: #fff;
  border: 1px solid #e5e6eb;
  border-radius: 16px;
  box-shadow: 0 8px 30px rgba(0, 0, 0, 0.15);
  display: flex;
  flex-direction: column;
  z-index: 997;
  overflow: hidden;
}
.chat-header {
  padding: 16px;
  background: #165dff;
  color: white;
  font-weight: 600;
  display: flex;
  justify-content: space-between;
  align-items: center;
}
.chat-header button {
  background: none;
  border: none;
  color: white;
  font-size: 18px;
  cursor: pointer;
}
.chat-body {
  flex: 1;
  padding: 16px;
  overflow-y: auto;
  background: #f7f8fa;
}
.chat-bubble {
  padding: 10px 14px;
  border-radius: 12px;
  font-size: 14px;
  line-height: 1.4;
}
.chat-bubble.bot {
  background: #fff;
  border: 1px solid #e5e6eb;
}
.chat-input {
  padding: 12px;
  border-top: 1px solid #e5e6eb;
  display: flex;
}
.chat-input input {
  flex: 1;
  padding: 10px 14px;
  border: 1px solid #e5e6eb;
  border-radius: 20px;
  outline: none;
  font-size: 14px;
  background: #f7f8fa;
  color: inherit;
}
</style>
