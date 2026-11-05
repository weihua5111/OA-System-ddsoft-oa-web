<script setup lang="ts">
/**
 * 合同AI机器人Tab组件
 *
 * 功能说明：
 * 1. 智能问答 - 合同相关问题解答
 * 2. 风险提示 - 自动识别合同条款风险点
 * 3. 条款审查 - AI辅助审查合同条款
 * 4. 摘要生成 - 合同摘要自动生成
 * 5. 相似合同推荐 - 根据当前合同推荐相似历史合同
 * 6. 到期提醒 - AI预测合同到期风险
 * 7. 智能搜索 - 基于语义理解的合同检索
 * 8. 对话历史 - 对话记录保存和管理
 */
import { computed, nextTick, onMounted, ref, watch } from 'vue';
// 20261105-chenweihua 脚本里 icon: DocumentTextOutline 未导入会直接抛 ReferenceError（模板里的
// 同类写法只会「图标不显示」，脚本里是真报错），补齐导入。
import {
  NAlert,
  NAvatar,
  NBadge,
  NButton,
  NCard,
  NDivider,
  NEmpty,
  NIcon,
  NInput,
  NList,
  NListItem,
  NModal,
  NPopconfirm,
  NProgress,
  NScrollbar,
  NSpace,
  NSpin,
  NTag,
  NThing,
  NTooltip,
  useMessage
} from 'naive-ui';
import {
  AddOutline,
  AlertCircleOutline,
  BookOutline,
  ChatbubblesOutline,
  CheckmarkCircleOutline,
  ChevronForwardOutline,
  CopyOutline,
  DocumentTextOutline,
  PauseOutline,
  SearchOutline,
  SendOutline,
  ShieldOutline,
  SparklesOutline,
  TimeOutline,
  TrashOutline,
  WarningOutline
} from '@vicons/ionicons5';

// ==================== 类型定义 ====================

/** 聊天消息 */
interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  timestamp: string;
  attachments?: string[];
  isStreaming?: boolean;
}

/** AI建议 */
interface AiSuggestion {
  id: string;
  type: 'risk' | 'suggestion' | 'summary' | 'similar';
  title: string;
  content: string;
  confidence: number; // 0-100
  highlightText?: string;
}

/** 相似合同 */
interface SimilarContract {
  id: string;
  contractNo: string;
  contractName: string;
  similarity: number; // 0-100
  status: string;
}

/** AI功能类型 */
type AiFunctionType = 'qa' | 'risk' | 'review' | 'summary' | 'similar' | 'expiry' | 'search' | 'history';

/** AI功能项 */
interface AiFunctionItem {
  key: AiFunctionType;
  label: string;
  icon: typeof ChatbubblesOutline;
  badge?: number;
  description: string;
}

/** 对话会话 */
interface ChatSession {
  id: string;
  title: string;
  createTime: string;
  updateTime: string;
  messageCount: number;
}

const props = withDefaults(defineProps<Props>(), {
  contractId: '',
  contractName: '',
  disabled: false,
  contractContent: ''
});

const emit = defineEmits<{
  (e: 'send-message', message: string, type: AiFunctionType): void;
  (e: 'load-session', sessionId: string): void;
  (e: 'delete-session', sessionId: string): void;
  (e: 'clear-messages'): void;
  (e: 'select-similar', contract: SimilarContract): void;
}>();

// ==================== 常量定义 ====================

/** AI功能列表 */
const AI_FUNCTIONS: AiFunctionItem[] = [
  {
    key: 'qa',
    label: '智能问答',
    icon: ChatbubblesOutline,
    description: '合同相关问题解答'
  },
  {
    key: 'risk',
    label: '风险提示',
    icon: ShieldOutline,
    description: '识别合同条款风险点'
  },
  {
    key: 'review',
    label: '条款审查',
    icon: DocumentTextOutline,
    description: 'AI辅助审查合同条款'
  },
  {
    key: 'summary',
    label: '合同摘要',
    icon: BookOutline,
    description: '自动生成合同摘要'
  },
  {
    key: 'similar',
    label: '相似合同',
    icon: CopyOutline,
    description: '推荐相似历史合同'
  },
  {
    key: 'expiry',
    label: '到期提醒',
    icon: TimeOutline,
    description: '预测合同到期风险'
  },
  {
    key: 'search',
    label: '智能搜索',
    icon: SearchOutline,
    description: '语义理解合同检索'
  },
  {
    key: 'history',
    label: '对话历史',
    icon: TimeOutline,
    description: '管理对话记录'
  }
];

/** 快捷问题列表 */
const QUICK_QUESTIONS: Record<AiFunctionType, string[]> = {
  qa: ['这份合同的主要条款是什么？', '合同的有效期是多久？', '有哪些付款方式和时间节点？', '违约条款是如何规定的？'],
  risk: ['识别合同中的风险条款', '检查是否有不公平条款', '评估合同的法律风险', '提示需要注意的条款'],
  review: ['审查合同完整性', '检查条款逻辑一致性', '验证合同合规性', '评估合同可执行性'],
  summary: ['生成合同摘要', '提取关键条款', '总结双方权利义务', '概述合同核心内容'],
  similar: ['查找相似合同', '推荐参考范本', '对比历史合同', '分析合同趋势'],
  expiry: ['预测到期风险', '提醒续约时间', '检查终止条款', '评估合同稳定性'],
  search: ['搜索付款条款', '查找保密协议', '定位争议解决条款', '检索知识产权条款'],
  history: []
};

// ==================== Props & Emits ====================

interface Props {
  /** 当前合同ID */
  contractId?: string;
  /** 当前合同名称 */
  contractName?: string;
  /** 是否可交互 */
  disabled?: boolean;
  /** 当前合同内容（用于AI分析） */
  contractContent?: string;
}

// ==================== 响应式数据 ====================

const message = useMessage();

/** 当前选中的AI功能 */
const currentFunction = ref<AiFunctionType>('qa');

/** 消息列表 */
const messages = ref<ChatMessage[]>([]);

/** 输入内容 */
const inputContent = ref('');

/** 发送中状态 */
const isSending = ref(false);

/** 流式响应内容 */
const streamingContent = ref('');

/** 是否正在流式输出 */
const isStreaming = ref(false);

/** 消息列表滚动引用 */
const messageScrollRef = ref<InstanceType<typeof NScrollbar> | null>(null);

/** 输入框引用 */
const inputRef = ref<InstanceType<typeof NInput> | null>(null);

/** 会话列表 */
const sessionList = ref<ChatSession[]>([]);

/** 当前会话ID */
const currentSessionId = ref<string | null>(null);

/** 相似合同列表 */
const similarContracts = ref<SimilarContract[]>([]);

/** AI建议列表 */
const aiSuggestions = ref<AiSuggestion[]>([]);

// ==================== 计算属性 ====================

/** 当前快捷问题列表 */
const currentQuickQuestions = computed(() => {
  return QUICK_QUESTIONS[currentFunction.value] || [];
});

/** 是否有消息 */
const hasMessages = computed(() => messages.value.length > 0);

/** 获取当前功能信息 */
const currentFunctionInfo = computed(() => {
  return AI_FUNCTIONS.find(f => f.key === currentFunction.value);
});

/** 格式化时间 */
function formatTime(timestamp: string): string {
  const date = new Date(timestamp);
  const now = new Date();
  const diff = now.getTime() - date.getTime();
  const oneDay = 24 * 60 * 60 * 1000;

  if (diff < 60000) {
    return 'Just now';
  } else if (diff < 3600000) {
    return `${Math.floor(diff / 60000)}m ago`;
  } else if (diff < oneDay) {
    return `${Math.floor(diff / 3600000)}h ago`;
  }
  return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
}

/** 生成唯一ID */
function generateId(): string {
  return `${Date.now()}-${Math.random().toString(36).substring(2, 9)}`;
}

// ==================== 方法 ====================

/** 选择AI功能 */
function selectFunction(func: AiFunctionType) {
  currentFunction.value = func;
  if (func !== 'history') {
    similarContracts.value = [];
    aiSuggestions.value = [];
  }
}

/** 发送消息 */
async function handleSendMessage() {
  const content = inputContent.value.trim();
  if (!content || isSending.value) return;

  const userMessage: ChatMessage = {
    id: generateId(),
    role: 'user',
    content,
    timestamp: new Date().toISOString()
  };

  messages.value.push(userMessage);
  inputContent.value = '';
  isSending.value = true;

  scrollToBottom();

  try {
    await simulateAiResponse(content);
  } finally {
    isSending.value = false;
  }
}

/** 模拟AI响应（实际项目中替换为真实API调用） */
async function simulateAiResponse(userMessage: string) {
  isStreaming.value = true;
  streamingContent.value = '';

  const aiMessage: ChatMessage = {
    id: generateId(),
    role: 'assistant',
    content: '',
    timestamp: new Date().toISOString(),
    isStreaming: true
  };

  messages.value.push(aiMessage);

  // 根据当前功能生成不同类型的回复
  let responseContent = '';

  switch (currentFunction.value) {
    case 'qa':
      responseContent = generateQaResponse(userMessage);
      break;
    case 'risk':
      responseContent = generateRiskResponse();
      break;
    case 'review':
      responseContent = generateReviewResponse();
      break;
    case 'summary':
      responseContent = generateSummaryResponse();
      break;
    case 'similar':
      responseContent = generateSimilarResponse();
      break;
    case 'expiry':
      responseContent = generateExpiryResponse();
      break;
    case 'search':
      responseContent = generateSearchResponse(userMessage);
      break;
    default:
      responseContent = generateDefaultResponse();
  }

  // 打字机效果
  for (let i = 0; i < responseContent.length; i++) {
    streamingContent.value += responseContent[i];
    aiMessage.content = streamingContent.value;
    await new Promise(resolve => setTimeout(resolve, 15));
  }

  aiMessage.isStreaming = false;
  isStreaming.value = false;
  streamingContent.value = '';

  scrollToBottom();
}

/** 生成智能问答响应 */
function generateQaResponse(question: string): string {
  if (question.includes('主要条款')) {
    return `根据对合同的分析，主要条款包括：

**1. 合同双方信息**
- 甲方：[甲方名称]
- 乙方：[乙方名称]

**2. 合同标的**
- 合同内容：[具体内容描述]

**3. 合同金额**
- 总价：¥[金额]
- 付款方式：[分期/一次性]

**4. 合同期限**
- 生效日期：[日期]
- 终止日期：[日期]

**5. 违约责任**
- [违约条款描述]

如需了解更详细的条款，请告诉我具体想了解哪一方面。`;
  } else if (question.includes('有效期') || question.includes('期限')) {
    return `**合同期限分析：**

- **生效日期**：[待填充]
- **终止日期**：[待填充]
- **合同时长**：约 [X] 个月
- **自动续期**：是/否

**时间节点提醒：**
1. 合同签订后 [X] 个工作日内生效
2. 提前 [X] 天通知可解除合同
3. 合同到期前 [X] 天建议启动续约流程

建议在合同到期前 30 天开始评估是否续约。`;
  } else if (question.includes('付款')) {
    return `**付款条款分析：**

| 付款阶段 | 金额比例 | 时间节点 |
|---------|---------|---------|
| 首付款   | XX%     | 合同生效后X天 |
| 进度款   | XX%     | 按进度支付 |
| 验收款   | XX%     | 验收合格后X天 |
| 质保金   | XX%     | 质保期满后 |

**注意事项：**
- 请确保收款账户信息准确
- 保留所有付款凭证
- 关注发票开具时间要求`;
  }
  return `**智能分析结果：**

针对您的问题"${question}"，我从合同中提取了相关信息：

[AI分析结果将根据合同内容生成]

如果您有其他问题，可以：
1. 点击快捷问题快速查询
2. 输入具体问题获取详细解答
3. 使用条款审查功能深度分析`;
}

/** 生成风险提示响应 */
function generateRiskResponse(): string {
  aiSuggestions.value = [
    {
      id: generateId(),
      type: 'risk',
      title: '付款风险',
      content: '建议增加分期付款保障条款',
      confidence: 85,
      highlightText: '建议增加第三方资金托管'
    },
    {
      id: generateId(),
      type: 'risk',
      title: '违约条款不明确',
      content: '违约金计算方式需要明确',
      confidence: 72,
      highlightText: '建议明确违约金上限'
    },
    {
      id: generateId(),
      type: 'suggestion',
      title: '履约保障建议',
      content: '建议增加履约保证金条款',
      confidence: 68
    }
  ];

  return `**合同风险分析报告**

经过AI智能分析，发现以下风险点：

### 🔴 高风险（置信度 > 80%）

**1. 付款保障不足**
- 风险描述：当前合同缺少分期付款保障机制
- 建议措施：建议增加第三方资金托管或银行保函
- 影响程度：高

**2. 违约金条款模糊**
- 风险描述：违约金额计算方式不明确
- 建议措施：明确违约金计算基准和上限
- 影响程度：中

### 🟡 中风险（置信度 60-80%）

**3. 履约保障缺失**
- 风险描述：缺少履约保证金或担保条款
- 建议措施：根据合同金额设置适当履约保障
- 影响程度：中

### 💡 优化建议

1. 增加不可抗力条款的详细定义
2. 明确争议解决方式和管辖法院
3. 增加合同变更的书面确认要求

是否需要我对某个风险点进行详细分析？`;
}

/** 生成条款审查响应 */
function generateReviewResponse(): string {
  return `**合同条款审查报告**

### ✅ 审查通过项

| 条款 | 状态 | 说明 |
|-----|------|-----|
| 合同主体 | ✓ | 双方主体资格合法 |
| 标的条款 | ✓ | 标的明确可执行 |
| 数量条款 | ✓ | 数量约定清晰 |
| 质量条款 | ✓ | 标准约定明确 |

### ⚠️ 需要完善项

| 条款 | 状态 | 说明 |
|-----|------|-----|
| 违约责任 | ! | 建议明确违约金计算方式 |
| 争议解决 | ! | 建议明确管辖法院 |
| 不可抗力 | ! | 建议增加详细定义 |

### 📋 完整性评估

- **条款完整度**：85%
- **法律合规性**：良好
- **可执行性**：良好
- **建议修改**：3处

是否需要查看详细审查结果？`;
}

/** 生成摘要响应 */
function generateSummaryResponse(): string {
  return `**合同摘要报告**

### 📄 基本信息
- **合同名称**：[合同名称]
- **合同编号**：[合同编号]
- **签订日期**：[日期]
- **合同金额**：[金额]

### 📌 核心要点

**1. 合同主体**
甲乙双方本着平等、自愿的原则签订本合同。

**2. 主要权利义务**
- 甲方权利：...
- 甲方义务：...
- 乙方权利：...
- 乙方义务：...

**3. 关键条款**
- 付款方式：[描述]
- 履约期限：[描述]
- 违约责任：[描述]

**4. 特殊约定**
[特殊条款描述]

### ⏰ 重要时间节点
- 签订时间：[日期]
- 生效时间：[日期]
- 到期时间：[日期]
- 续约节点：[日期]

### 📊 AI评估
- 条款清晰度：良好
- 风险等级：中等
- 建议关注：付款条款和违约条款
`;
}

/** 生成相似合同响应 */
function generateSimilarResponse(): string {
  similarContracts.value = [
    {
      id: '1',
      contractNo: 'HT2024001',
      contractName: 'XXX采购合同',
      similarity: 92,
      status: '履行中'
    },
    {
      id: '2',
      contractNo: 'HT2023065',
      contractName: 'YYY服务协议',
      similarity: 78,
      status: '已完成'
    },
    {
      id: '3',
      contractNo: 'HT2023088',
      contractName: 'ZZZ框架协议',
      similarity: 65,
      status: '已归档'
    }
  ];

  return `**相似合同推荐**

根据当前合同的内容和特征，AI为您推荐以下相似合同：

### 🔥 高相似度（>85%）

**1. XXX采购合同**
- 合同编号：HT2024001
- 相似度：92%
- 状态：履行中
- 签订日期：2024-03-15

### 📋 中相似度（70-85%）

**2. YYY服务协议**
- 合同编号：HT2023065
- 相似度：78%
- 状态：已完成
- 签订日期：2023-08-20

### 📁 参考范本（50-70%）

**3. ZZZ框架协议**
- 合同编号：HT2023088
- 相似度：65%
- 状态：已归档
- 签订日期：2023-11-05

---
是否需要查看某个合同的详细信息？`;
}

/** 生成到期提醒响应 */
function generateExpiryResponse(): string {
  return `**合同到期风险预测**

### ⏰ 时间线分析

| 时间节点 | 距今天数 | 提醒等级 |
|---------|---------|---------|
| 合同到期 | 45天 | 🟡 注意 |
| 续约窗口 | 30天 | 🟡 注意 |
| 提前通知 | 15天 | 🟢 正常 |

### 📊 风险评估

**续约可能性：高**
- 历史履约记录：良好
- 合作关系：稳定
- 市场环境：正常

**建议措施：**
1. 提前60天启动续约评估
2. 确认双方续约意向
3. 准备新合同文本
4. 完成内部审批流程

### 📅 关键日期提醒
- 📌 [当前日期+45天]：合同到期
- 📌 [当前日期+30天]：建议发起续约谈判
- 📌 [当前日期+15天]：最终通知截止日

是否需要我帮您设置到期提醒？`;
}

/** 生成智能搜索响应 */
function generateSearchResponse(query: string): string {
  return `**智能搜索结果**

关键词："${query}"

### 📑 匹配条款

**1. 相关条款位置**
- 文档位置：第3章 第2节
- 匹配度：95%
- 内容预览："..."

**2. 相关条款位置**
- 文档位置：第5章 第1节
- 匹配度：82%
- 内容预览："..."

### 📊 语义分析
基于AI语义理解，还找到了以下相关内容：

- 相关条款A（语义相似度：78%）
- 相关条款B（语义相似度：72%）
- 相关定义C（语义相似度：65%）

---
是否需要查看条款详细内容？`;
}

/** 默认响应 */
function generateDefaultResponse(): string {
  return `您好！我是合同AI助手，可以帮助您：

1. **智能问答** - 回答关于合同的各类问题
2. **风险提示** - 识别合同中的潜在风险
3. **条款审查** - 审查合同条款的完整性
4. **摘要生成** - 自动生成合同摘要
5. **相似合同** - 推荐相似历史合同
6. **到期提醒** - 预测合同到期风险
7. **智能搜索** - 语义理解检索合同内容

请从左侧选择功能，或直接输入您的问题。`;
}

/** 滚动到底部 */
function scrollToBottom() {
  nextTick(() => {
    if (messageScrollRef.value) {
      messageScrollRef.value.scrollTo({ top: messageScrollRef.value.scrollTop + 1000, behavior: 'smooth' });
    }
  });
}

/** 选择快捷问题 */
function selectQuickQuestion(question: string) {
  inputContent.value = question;
  inputRef.value?.focus();
}

/** 清空消息 */
function handleClearMessages() {
  messages.value = [];
  emit('clear-messages');
  message.success('Chat cleared');
}

/** 停止流式输出 */
function stopStreaming() {
  if (isStreaming.value) {
    isStreaming.value = false;
    streamingContent.value = '';
    const lastMsg = messages.value[messages.value.length - 1];
    if (lastMsg?.isStreaming) {
      lastMsg.content = 'Response interrupted';
      lastMsg.isStreaming = false;
    }
  }
}

/** 选择相似合同 */
function handleSelectSimilar(contract: SimilarContract) {
  emit('select-similar', contract);
  message.info(`Navigating to contract: ${contract.contractName}`);
}

/** 加载会话 */
function loadSession(session: ChatSession) {
  currentSessionId.value = session.id;
  emit('load-session', session.id);
  message.success(`Session loaded: ${session.title}`);
}

/** 删除会话 */
function deleteSession(sessionId: string) {
  sessionList.value = sessionList.value.filter(s => s.id !== sessionId);
  emit('delete-session', sessionId);
  message.success('Session deleted');
}

/** 新建会话 */
function createNewSession() {
  const newSession: ChatSession = {
    id: generateId(),
    title: `Chat ${sessionList.value.length + 1}`,
    createTime: new Date().toISOString(),
    updateTime: new Date().toISOString(),
    messageCount: 0
  };
  sessionList.value.unshift(newSession);
  currentSessionId.value = newSession.id;
  messages.value = [];
  currentFunction.value = 'qa';
  message.success('New session created');
}

/** 初始化建议 */
function initSuggestions() {
  if (currentFunction.value === 'risk' && messages.value.length === 0) {
    aiSuggestions.value = [
      {
        id: generateId(),
        type: 'risk',
        title: '建议运行风险分析',
        content: '点击发送按钮开始分析合同风险',
        confidence: 0
      }
    ];
  }
}

// 监听功能变化
watch(currentFunction, () => {
  initSuggestions();
});

// 组件挂载时初始化
onMounted(() => {
  initSuggestions();
});
</script>

<template>
  <div class="contract-ai-tab">
    <div class="ai-container">
      <!-- 左侧功能菜单 -->
      <div class="ai-sidebar">
        <div class="sidebar-header">
          <NIcon :component="SparklesOutline" :size="20" aria-hidden="true" />
          <span>AI助手</span>
        </div>

        <NScrollbar class="sidebar-scroll">
          <div class="function-list">
            <div
              v-for="func in AI_FUNCTIONS"
              :key="func.key"
              class="function-item"
              :class="{ active: currentFunction === func.key }"
              role="button"
              tabindex="0"
              @click="selectFunction(func.key)"
              @keydown.enter.prevent="$event.currentTarget?.click()"
              @keydown.space.prevent="$event.currentTarget?.click()"
            >
              <div class="function-icon">
                <NIcon :component="func.icon" :size="20" aria-hidden="true" />
                <NBadge v-if="func.badge" :value="func.badge" :max="99" class="function-badge" />
              </div>
              <div class="function-info">
                <span class="function-label">{{ func.label }}</span>
                <span class="function-desc">{{ func.description }}</span>
              </div>
              <NIcon :component="ChevronForwardOutline" :size="16" class="function-arrow" aria-hidden="true" />
            </div>
          </div>
        </NScrollbar>

        <div class="sidebar-footer">
          <NButton block quaternary @click="createNewSession">
            <template #icon>
              <NIcon :component="AddOutline" aria-hidden="true" />
            </template>
            New Chat
          </NButton>
        </div>
      </div>

      <!-- 右侧对话区域 -->
      <div class="ai-main">
        <!-- 消息列表 -->
        <div class="message-area">
          <NScrollbar ref="messageScrollRef" class="message-scroll">
            <!-- 欢迎消息 -->
            <NEmpty
              v-if="!hasMessages && !isStreaming"
              description="Start a conversation with AI"
              class="welcome-empty"
            >
              <template #icon>
                <NIcon :component="ChatbubblesOutline" :size="48" aria-hidden="true" />
              </template>
              <template #extra>
                <NSpace vertical :size="12">
                  <span class="welcome-hint">Select a function and ask questions</span>
                  <div v-if="currentQuickQuestions.length > 0" class="quick-questions">
                    <NTag
                      v-for="q in currentQuickQuestions"
                      :key="q"
                      size="small"
                      round
                      :bordered="false"
                      class="quick-tag"
                      @click="selectQuickQuestion(q)"
                    >
                      {{ q }}
                    </NTag>
                  </div>
                </NSpace>
              </template>
            </NEmpty>

            <!-- 消息列表 -->
            <div v-else class="message-list">
              <div v-for="msg in messages" :key="msg.id" class="message-item" :class="msg.role">
                <NAvatar round :size="32" :class="msg.role === 'user' ? 'user-avatar' : 'ai-avatar'">
                  {{ msg.role === 'user' ? 'U' : 'AI' }}
                </NAvatar>
                <div class="message-content">
                  <div class="message-bubble">
                    <div v-if="msg.content" class="message-text">{{ msg.content }}</div>
                    <div v-else class="typing-indicator">
                      <span></span>
                      <span></span>
                      <span></span>
                    </div>
                  </div>
                  <div class="message-time">
                    {{ formatTime(msg.timestamp) }}
                  </div>
                </div>
              </div>

              <!-- AI建议列表 -->
              <div v-if="aiSuggestions.length > 0" class="suggestions-panel">
                <div class="suggestions-title">
                  <NIcon :component="SparklesOutline" :size="16" aria-hidden="true" />
                  <span>AI Suggestions</span>
                </div>
                <div class="suggestions-list">
                  <div
                    v-for="suggestion in aiSuggestions"
                    :key="suggestion.id"
                    class="suggestion-item"
                    :class="suggestion.type"
                  >
                    <div class="suggestion-header">
                      <NIcon
                        v-if="suggestion.type === 'risk'"
                        :component="WarningOutline"
                        :size="16"
                        class="risk-icon"
                        aria-hidden="true"
                      />
                      <NIcon
                        v-else-if="suggestion.type === 'suggestion'"
                        :component="AlertCircleOutline"
                        :size="16"
                        class="suggestion-icon"
                        aria-hidden="true"
                      />
                      <NIcon
                        v-else
                        :component="CheckmarkCircleOutline"
                        :size="16"
                        class="info-icon"
                        aria-hidden="true"
                      />
                      <span class="suggestion-title">{{ suggestion.title }}</span>
                      <NProgress
                        v-if="suggestion.confidence > 0"
                        type="line"
                        :percentage="suggestion.confidence"
                        :height="12"
                        :show-indicator="false"
                        :stroke-width="8"
                        :color="
                          suggestion.confidence > 80 ? '#f56c6c' : suggestion.confidence > 60 ? '#e6a23c' : '#67c23a'
                        "
                        class="confidence-progress"
                      />
                    </div>
                    <div class="suggestion-content">
                      {{ suggestion.content }}
                    </div>
                    <div v-if="suggestion.highlightText" class="suggestion-highlight">
                      <NTag size="small" :bordered="false" type="warning">
                        {{ suggestion.highlightText }}
                      </NTag>
                    </div>
                  </div>
                </div>
              </div>

              <!-- 相似合同列表 -->
              <div v-if="similarContracts.length > 0" class="similar-panel">
                <div class="similar-title">
                  <NIcon :component="CopyOutline" :size="16" aria-hidden="true" />
                  <span>Similar Contracts</span>
                </div>
                <div class="similar-list">
                  <div
                    v-for="contract in similarContracts"
                    :key="contract.id"
                    class="similar-item"
                    role="button"
                    tabindex="0"
                    @click="handleSelectSimilar(contract)"
                    @keydown.enter.prevent="$event.currentTarget?.click()"
                    @keydown.space.prevent="$event.currentTarget?.click()"
                  >
                    <div class="similar-info">
                      <span class="similar-name">{{ contract.contractName }}</span>
                      <span class="similar-no">{{ contract.contractNo }}</span>
                    </div>
                    <div class="similar-meta">
                      <NProgress
                        type="line"
                        :percentage="contract.similarity"
                        :height="8"
                        :show-indicator="false"
                        :stroke-width="6"
                        :color="contract.similarity > 85 ? '#0088fe' : contract.similarity > 70 ? '#67c23a' : '#909399'"
                        class="similar-progress"
                      />
                      <span class="similar-status">{{ contract.status }}</span>
                    </div>
                  </div>
                </div>
              </div>

              <!-- 加载指示器 -->
              <div v-if="isSending && !isStreaming" class="loading-indicator">
                <NSpin size="small" />
                <span>AI is thinking...</span>
              </div>

              <!-- 停止按钮 -->
              <div v-if="isStreaming" class="stop-button">
                <NButton size="small" @click="stopStreaming">
                  <template #icon>
                    <NIcon :component="PauseOutline" aria-hidden="true" />
                  </template>
                  Stop
                </NButton>
              </div>
            </div>
          </NScrollbar>
        </div>

        <!-- 快捷问题 -->
        <div v-if="hasMessages && currentQuickQuestions.length > 0" class="quick-bar">
          <NSpace :size="8">
            <NTag
              v-for="q in currentQuickQuestions"
              :key="q"
              size="small"
              round
              :bordered="false"
              class="quick-tag"
              @click="selectQuickQuestion(q)"
            >
              {{ q }}
            </NTag>
          </NSpace>
        </div>

        <!-- 输入区域 -->
        <div class="input-area">
          <div class="input-container">
            <NInput
              ref="inputRef"
              v-model:value="inputContent"
              type="textarea"
              placeholder="Type your message... (Shift+Enter for new line)"
              :autosize="{ minRows: 1, maxRows: 4 }"
              :disabled="disabled || isSending"
              @keydown.enter.exact.prevent="handleSendMessage"
            />
            <div class="input-actions">
              <NPopconfirm v-if="hasMessages" @positive-click="handleClearMessages">
                <template #trigger>
                  <NButton quaternary circle :disabled="isSending">
                    <template #icon>
                      <NIcon :component="TrashOutline" aria-hidden="true" />
                    </template>
                  </NButton>
                </template>
                Clear chat history?
              </NPopconfirm>
              <NButton
                type="primary"
                :disabled="!inputContent.trim() || disabled || isSending"
                :loading="isSending"
                @click="handleSendMessage"
              >
                <template #icon>
                  <NIcon :component="SendOutline" aria-hidden="true" />
                </template>
              </NButton>
            </div>
          </div>
          <div class="input-hint">AI may produce inaccurate information, please verify important content</div>
        </div>
      </div>
    </div>
  </div>
</template>

<style scoped>
.contract-ai-tab {
  height: 100%;
  padding: 16px;
  background: var(--surface-bg-color);
}

.ai-container {
  display: flex;
  height: 100%;
  background: rgb(var(--container-bg-color));
  border-radius: 12px;
  box-shadow: 0 2px 12px rgba(0, 0, 0, 0.08);
  overflow: hidden;
}

/* 侧边栏 */
.ai-sidebar {
  width: 240px;
  background: linear-gradient(180deg, #667eea 0%, #764ba2 100%);
  display: flex;
  flex-direction: column;
  color: #fff;
}

.sidebar-header {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 20px 16px;
  font-size: 18px;
  font-weight: 600;
  border-bottom: 1px solid rgba(255, 255, 255, 0.1);
}

.sidebar-scroll {
  flex: 1;
  padding: 12px 0;
}

.function-list {
  padding: 0 8px;
}

.function-item {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 12px;
  border-radius: 8px;
  cursor: pointer;
  transition:
    transform 0.2s ease,
    opacity 0.2s ease,
    background-color 0.2s ease,
    border-color 0.2s ease,
    color 0.2s ease,
    box-shadow 0.2s ease;
  margin-bottom: 4px;
}

.function-item:hover {
  background: rgba(255, 255, 255, 0.15);
}

.function-item.active {
  background: rgba(255, 255, 255, 0.25);
}

.function-icon {
  position: relative;
  display: flex;
  align-items: center;
  justify-content: center;
  width: 36px;
  height: 36px;
  background: rgba(255, 255, 255, 0.2);
  border-radius: 8px;
}

.function-badge {
  position: absolute;
  top: -6px;
  right: -6px;
}

.function-info {
  flex: 1;
  min-width: 0;
}

.function-label {
  display: block;
  font-size: 14px;
  font-weight: 500;
  margin-bottom: 2px;
}

.function-desc {
  display: block;
  font-size: 11px;
  opacity: 0.7;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.function-arrow {
  opacity: 0;
  transition: opacity 0.2s;
}

.function-item:hover .function-arrow,
.function-item.active .function-arrow {
  opacity: 1;
}

.sidebar-footer {
  padding: 12px;
  border-top: 1px solid rgba(255, 255, 255, 0.1);
}

/* 主内容区 */
.ai-main {
  flex: 1;
  display: flex;
  flex-direction: column;
  min-width: 0;
}

/* 消息区域 */
.message-area {
  flex: 1;
  overflow: hidden;
  padding: 16px;
}

.message-scroll {
  height: 100%;
}

.welcome-empty {
  height: 100%;
  display: flex;
  flex-direction: column;
  justify-content: center;
  align-items: center;
}

.welcome-hint {
  color: #909399;
  font-size: 14px;
}

.quick-questions {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  justify-content: center;
  max-width: 400px;
}

.quick-tag {
  cursor: pointer;
  transition:
    transform 0.2s,
    opacity 0.2s,
    background-color 0.2s,
    border-color 0.2s,
    color 0.2s,
    box-shadow 0.2s;
}

.quick-tag:hover {
  transform: scale(1.05);
}

.message-list {
  padding-bottom: 16px;
}

.message-item {
  display: flex;
  gap: 12px;
  margin-bottom: 20px;
}

.message-item.user {
  flex-direction: row-reverse;
}

.message-content {
  max-width: 70%;
}

.message-bubble {
  padding: 12px 16px;
  border-radius: 12px;
  font-size: 14px;
  line-height: 1.6;
  white-space: pre-wrap;
  word-break: break-word;
}

.message-item.user .message-bubble {
  background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
  color: #fff;
  border-bottom-right-radius: 4px;
}

.message-item.assistant .message-bubble {
  background: var(--surface-bg-color);
  color: #303133;
  border-bottom-left-radius: 4px;
}

.message-time {
  font-size: 11px;
  color: #909399;
  margin-top: 4px;
  padding: 0 8px;
}

.message-item.user .message-time {
  text-align: right;
}

/* 打字指示器 */
.typing-indicator {
  display: flex;
  gap: 4px;
  padding: 4px 0;
}

.typing-indicator span {
  width: 8px;
  height: 8px;
  background: #909399;
  border-radius: 50%;
  animation: typing 1.4s infinite ease-in-out both;
}

.typing-indicator span:nth-child(1) {
  animation-delay: -0.32s;
}

.typing-indicator span:nth-child(2) {
  animation-delay: -0.16s;
}

@keyframes typing {
  0%,
  80%,
  100% {
    transform: scale(0.6);
    opacity: 0.5;
  }
  40% {
    transform: scale(1);
    opacity: 1;
  }
}

/* AI建议面板 */
.suggestions-panel {
  background: #fff7e6;
  border: 1px solid #faecd8;
  border-radius: 12px;
  padding: 16px;
  margin-top: 16px;
}

.suggestions-title,
.similar-title {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 14px;
  font-weight: 600;
  color: #e6a23c;
  margin-bottom: 12px;
}

.suggestions-list {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.suggestion-item {
  background: rgb(var(--container-bg-color));
  border-radius: 8px;
  padding: 12px;
  border-left: 3px solid;
}

.suggestion-item.risk {
  border-color: #f56c6c;
}

.suggestion-item.suggestion {
  border-color: #e6a23c;
}

.suggestion-item.summary,
.suggestion-item.similar {
  border-color: #67c23a;
}

.suggestion-header {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-bottom: 8px;
}

.risk-icon {
  color: #f56c6c;
}

.suggestion-icon {
  color: #e6a23c;
}

.info-icon {
  color: #67c23a;
}

.suggestion-title {
  font-weight: 600;
  font-size: 13px;
  color: #303133;
}

.confidence-progress {
  width: 60px;
  margin-left: auto;
}

.suggestion-content {
  font-size: 13px;
  color: #606266;
  line-height: 1.5;
}

.suggestion-highlight {
  margin-top: 8px;
}

/* 相似合同面板 */
.similar-panel {
  background: #e6f7ff;
  border: 1px solid #91d5ff;
  border-radius: 12px;
  padding: 16px;
  margin-top: 16px;
}

.similar-title {
  color: #0088fe;
}

.similar-list {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.similar-item {
  background: rgb(var(--container-bg-color));
  border-radius: 8px;
  padding: 12px;
  cursor: pointer;
  transition:
    transform 0.2s,
    opacity 0.2s,
    background-color 0.2s,
    border-color 0.2s,
    color 0.2s,
    box-shadow 0.2s;
}

.similar-item:hover {
  transform: translateX(4px);
  box-shadow: 0 2px 8px rgba(0, 0, 0, 0.1);
}

.similar-info {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 8px;
}

.similar-name {
  font-weight: 600;
  font-size: 13px;
  color: #303133;
}

.similar-no {
  font-size: 12px;
  color: #909399;
}

.similar-meta {
  display: flex;
  align-items: center;
  gap: 12px;
}

.similar-progress {
  flex: 1;
}

.similar-status {
  font-size: 12px;
  color: #67c23a;
}

/* 加载指示器 */
.loading-indicator {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 12px 0;
  color: #909399;
  font-size: 13px;
}

/* 停止按钮 */
.stop-button {
  padding: 12px 0;
}

/* 快捷问题栏 */
.quick-bar {
  padding: 0 16px 12px;
  border-top: 1px solid #f0f0f0;
  background: var(--hover-bg-color);
}

/* 输入区域 */
.input-area {
  padding: 16px;
  background: rgb(var(--container-bg-color));
  border-top: 1px solid #f0f0f0;
}

.input-container {
  display: flex;
  align-items: flex-end;
  gap: 12px;
  background: var(--surface-bg-color);
  border-radius: 12px;
  padding: 8px 12px;
}

.input-container :deep(.n-input) {
  background: transparent;
}

.input-container :deep(.n-input__input-el) {
  resize: none;
}

.input-actions {
  display: flex;
  align-items: center;
  gap: 8px;
}

.input-hint {
  font-size: 11px;
  color: #909399;
  text-align: center;
  margin-top: 8px;
}

/* 深色样式 */
:deep(.user-avatar) {
  background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
}

:deep(.ai-avatar) {
  background: #e6a23c;
}
</style>
