<script setup lang="ts">
/**
 * FlowEngine IM Emoji Picker Component
 *
 * 2026-08-08 改造：
 *   1. 移除分类切换/搜索，表情一次性铺开
 *   2. 仅保留约 200 个常用表情（从原 400+ 砍半），避免选择疲劳
 *
 * 设计原则：
 *  - 单一职责：仅渲染 + 选择常用 emoji
 *  - 精选原则：只保留聊天场景高频使用的表情，去除生僻/重複项
 *  - 兼容：保留 select/update:visible 事件签名，外部 SendBox 无需改动
 *
 * @author chenweihua
 */
import { computed } from 'vue';

const props = withDefaults(defineProps<Props>(), {
  visible: false,
  mode: 'emoji'
});

const emit = defineEmits<{
  (e: 'update:visible', value: boolean): void;
  (e: 'select', emoji: string, type: 'emoji' | 'gif'): void;
}>();

// 调试开关：生产环境设为false，开发环境可设为true
const EMOJI_DEBUG = import.meta.env.DEV && localStorage.getItem('emojiDebug') === '1';

function emojiLog(...args: any[]) {
  if (EMOJI_DEBUG) console.log(...args);
}

interface Props {
  /** 是否显示 */
  visible: boolean;
  /** Emoji 模式：'emoji' | 'gif'（保留兼容，本组件仅渲染 emoji） */
  mode?: 'emoji' | 'gif';
}

/**
 * 常用表情分类（精选版）
 * - 总数控制在约 200 个
 * - 按聊天场景使用频率排序
 * - 同语义的表情只保留 1-2 个代表
 */
const COMMON_GROUPS: { id: string; name: string; icon: string; emojis: string[] }[] = [
  {
    id: 'smile',
    name: '笑脸',
    icon: '😀',
    emojis: [
      '😀',
      '😃',
      '😄',
      '😁',
      '😆',
      '😅',
      '🤣',
      '😂',
      '🙂',
      '🙃',
      '😉',
      '😊',
      '😇',
      '🥰',
      '😍',
      '🤩',
      '😘',
      '😚',
      '😋',
      '😜',
      '🤪',
      '😝',
      '🤑',
      '🤗',
      '🤭',
      '🤫',
      '🤔',
      '😐',
      '😑',
      '😶',
      '😏',
      '😒',
      '🙄',
      '😬',
      '😮',
      '😯',
      '😪',
      '😫',
      '😴',
      '😛',
      '😢',
      '😭',
      '😤',
      '😠',
      '😡',
      '🤬',
      '😈',
      '👿',
      '💀',
      '💩',
      '🤡',
      '👻',
      '👽',
      '🤖'
    ]
  },
  {
    id: 'people',
    name: '手势',
    icon: '👋',
    emojis: [
      '👋',
      '🤚',
      '✋',
      '🖐️',
      '🖖',
      '👌',
      '🤌',
      '🤏',
      '✌️',
      '🤞',
      '🤟',
      '🤘',
      '🤙',
      '👈',
      '👉',
      '👆',
      '👇',
      '☝️',
      '👍',
      '👎',
      '✊',
      '👊',
      '🤛',
      '🤜',
      '👏',
      '🙌',
      '👐',
      '🤲',
      '🙏',
      '💪',
      '🤝',
      '🫶'
    ]
  },
  {
    id: 'heart',
    name: '爱心',
    icon: '❤️',
    emojis: [
      '❤️',
      '🧡',
      '💛',
      '💚',
      '💙',
      '💜',
      '🖤',
      '🤍',
      '🤎',
      '💔',
      '❣️',
      '💕',
      '💞',
      '💓',
      '💗',
      '💖',
      '💘',
      '💝',
      '💟',
      '💌',
      '💋'
    ]
  },
  {
    id: 'symbol',
    name: '符号',
    icon: '✨',
    emojis: [
      '💯',
      '🔥',
      '⭐',
      '🌟',
      '✨',
      '⚡',
      '💥',
      '💫',
      '☀️',
      '🌙',
      '☁️',
      '❄️',
      '🎉',
      '🎊',
      '🎁',
      '🎂',
      '🎈',
      '💨',
      '💦',
      '💧',
      '🌊',
      '🎵',
      '🎶',
      '✅',
      '❌',
      '⚠️',
      '🚫',
      '❓',
      '❗',
      '💢',
      '💬',
      '💭'
    ]
  },
  {
    id: 'animal',
    name: '动物',
    icon: '🐱',
    emojis: ['🐱', '🐶', '🐭', '🐹', '🐰', '🦊', '🐻', '🐼', '🐨', '🐯', '🦁', '🐮', '🐷', '🐸', '🐵', '🐔']
  },
  {
    id: 'food',
    name: '食物',
    icon: '🍔',
    emojis: [
      '🍔',
      '🍕',
      '🍟',
      '🌭',
      '🍿',
      '🍩',
      '🍪',
      '🎂',
      '🍰',
      '🍭',
      '🍬',
      '🍫',
      '🍺',
      '🍻',
      '🥂',
      '🍷',
      '☕',
      '🍵',
      '🍶',
      '🍹',
      '🍣',
      '🍜',
      '🍚',
      '🍱'
    ]
  },
  {
    id: 'object',
    name: '物品',
    icon: '💡',
    emojis: ['💡', '💻', '📱', '⌚', '💎', '🔑', '🔒', '💰', '💵', '💳', '🎮', '🎲', '🎯', '🏆', '🥇', '🥈']
  }
];

/** 总表情数（用于调试/统计） */
const TOTAL_COUNT = computed(() => COMMON_GROUPS.reduce((sum, g) => sum + g.emojis.length, 0));

/** 选择表情 */
function selectEmoji(item: { emoji: string }) {
  emit('select', item.emoji, 'emoji');
  emit('update:visible', false);
}

// 调试：仅在开发环境且开启调试时打印总数
emojiLog(`[EmojiPicker] 加载常用表情共 ${TOTAL_COUNT.value} 个`);
</script>

<template>
  <div class="emoji-picker">
    <!-- 全部表情：按分类分块，全部铺开展示 -->
    <div class="emoji-all">
      <div v-for="group in COMMON_GROUPS" :key="group.id" class="emoji-group">
        <div class="emoji-group-title">
          <span class="emoji-group-icon">{{ group.icon }}</span>
          <span>{{ group.name }}</span>
          <span class="emoji-group-count">({{ group.emojis.length }})</span>
        </div>
        <div class="emoji-group-grid">
          <span
            v-for="(e, idx) in group.emojis"
            :key="`${group.id}-${idx}`"
            class="emoji-item"
            :title="e"
            role="button"
            tabindex="0"
            @click="selectEmoji({ emoji: e })"
            @keydown.enter.prevent="$event.currentTarget?.click()"
            @keydown.space.prevent="$event.currentTarget?.click()"
          >
            {{ e }}
          </span>
        </div>
      </div>
    </div>
  </div>
</template>

<style scoped>
.emoji-picker {
  width: 540px;
  max-height: 480px;
  background: rgb(var(--container-bg-color));
  border-radius: 8px;
  overflow: hidden;
  display: flex;
  flex-direction: column;
}

/* 全部表情滚动区 */
.emoji-all {
  flex: 1;
  overflow-y: auto;
  padding: 10px 14px 14px;
}

/* 自定义滚动条（窄而隐） */
.emoji-all::-webkit-scrollbar {
  width: 6px;
}
.emoji-all::-webkit-scrollbar-thumb {
  background: #e5e7eb;
  border-radius: 3px;
}
.emoji-all::-webkit-scrollbar-thumb:hover {
  background: #d1d5db;
}

/* 单个分类块 */
.emoji-group {
  margin-bottom: 10px;
}
.emoji-group:last-child {
  margin-bottom: 0;
}

/* 分类小标题 */
.emoji-group-title {
  display: flex;
  align-items: center;
  gap: 4px;
  font-size: 12px;
  color: var(--text-2);
  padding: 4px 2px 6px;
  border-bottom: 1px solid var(--line-color);
  margin-bottom: 6px;
  position: sticky;
  top: 0;
  background: rgb(var(--container-bg-color));
  z-index: 1;
}
.emoji-group-icon {
  font-size: 14px;
}
.emoji-group-count {
  color: #d1d5db;
  font-size: 11px;
  margin-left: 2px;
}

/* 分类内表情网格：13 列布局，适配 540px 宽面板（360×1.5） */
.emoji-group-grid {
  display: grid;
  grid-template-columns: repeat(13, 1fr);
  gap: 4px;
}

/* 单个表情 */
.emoji-item {
  width: 36px;
  height: 36px;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 22px;
  cursor: pointer;
  border-radius: 6px;
  transition:
    background-color 0.15s,
    transform 0.1s;
  user-select: none;
}
.emoji-item:hover {
  background: var(--fill-3);
  transform: scale(1.15);
}
.emoji-item:active {
  transform: scale(0.95);
}
</style>
