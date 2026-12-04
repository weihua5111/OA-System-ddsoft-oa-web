<script setup lang="ts">
/**
 * IM 单条消息行（系统 / 对方 / 我）
 * MessageArea DOM 窗口与 VirtualMessageList slot 共用。
 */
import { computed, ref } from 'vue';
import type { Message } from '../types/im';
import { messageFromId, messageKey } from '../utils/im-ids';
import MessageBubbleContent from './MessageBubbleContent.vue';
import MessageStatusIcon from './MessageStatusIcon.vue';
import MessageWithdrawButton from './MessageWithdrawButton.vue';
import MessageReadReceipt from './MessageReadReceipt.vue';

const props = withDefaults(
  defineProps<{
    msg: any;
    index?: number;
    isMine: boolean;
    isSystem: boolean;
    isGroup?: boolean;
    showMultiSelect?: boolean;
    isSelected?: boolean;
    systemText?: string;
    senderName?: string;
    otherAvatar?: string;
    myAvatar?: string;
    timeText?: string;
    wrapItem?: boolean;
  }>(),
  {
    index: 0,
    isGroup: false,
    showMultiSelect: false,
    isSelected: false,
    systemText: '',
    senderName: '',
    otherAvatar: '',
    myAvatar: '',
    timeText: '',
    /** VirtualMessageList 外层已有 message-item，传 false */
    wrapItem: true
  }
);

const emit = defineEmits<{
  (e: 'rowClick', msg: Message): void;
  (e: 'toggleSelect', msg: Message): void;
  (e: 'contextmenu', event: MouseEvent, msg: Message): void;
  (e: 'download', message: Message): void;
  (e: 'openMerge', payload: any): void;
  (e: 'withdraw', message: Message): void;
  (e: 'withdrawSuccess', message: Message): void;
  (e: 'withdrawFailed', message: Message, error: any): void;
}>();

const keyPrefix = () => {
  const id = messageKey(props.msg) || props.index;
  return `${props.isMine ? 'mine' : 'other'}-${id}`;
};

/**
 * 20261204-chenweihua：对方是否已读。
 * 两个来源：消息自身的 readState（对方阅读后后端推 msg_state 写入）与已读回执组件查到的结果。
 * 已读后不再展示撤回按钮（已读即不可撤回，避免用户点了才报错）。
 */
const receiptRead = ref(false);

function onReadChange(read: boolean) {
  receiptRead.value = read;
}

const readByPeer = computed(() => {
  const state = String(props.msg?.readState ?? '');
  return state === '1' || props.msg?.isRead === true || receiptRead.value;
});
</script>

<template>
  <div
    :class="[wrapItem ? 'message-item' : 'message-item-inner', { 'is-mine': isMine, 'is-system': isSystem }]"
    :data-msg-id="messageKey(msg) || undefined"
  >
    <div v-if="isSystem" class="system-message">
      <span class="system-message-text">{{ systemText }}</span>
    </div>

    <div
      v-else-if="!isMine"
      class="message-row"
      :class="{ 'is-selecting': showMultiSelect, 'is-selected': isSelected }"
      role="button"
      tabindex="0"
      @click="emit('rowClick', msg)"
      @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
      @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
    >
      <div
        v-if="showMultiSelect"
        class="message-select-box"
        role="button"
        tabindex="0"
        @click.stop="emit('toggleSelect', msg)"
        @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
        @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
      >
        <input class="message-select-native" type="checkbox" :checked="isSelected" readonly />
      </div>
      <div class="message-avatar">
        <img :src="otherAvatar" class="avatar-img" alt="" />
      </div>
      <div class="message-content-wrapper">
        <!--
          20261204-chenweihua：人名与时间同一行，放在气泡上方（原来时间在气泡下方，
          会在气泡和正文之间多出一行，视觉上很散）
        -->
        <div class="message-meta-row">
          <span v-if="isGroup || senderName" class="sender-name">{{ senderName }}</span>
          <span class="message-time">{{ timeText }}</span>
        </div>
        <div class="message-bubble" @contextmenu.prevent="emit('contextmenu', $event, msg)">
          <MessageBubbleContent
            :msg="msg"
            :is-mine="false"
            :key-prefix="keyPrefix()"
            @download="emit('download', $event)"
            @open-merge="emit('openMerge', $event)"
          />
        </div>
      </div>
    </div>

    <div
      v-else
      class="message-row mine"
      :class="{ 'is-selecting': showMultiSelect, 'is-selected': isSelected }"
      role="button"
      tabindex="0"
      @click="emit('rowClick', msg)"
      @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
      @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
    >
      <div
        v-if="showMultiSelect"
        class="message-select-box"
        role="button"
        tabindex="0"
        @click.stop="emit('toggleSelect', msg)"
        @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
        @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
      >
        <input class="message-select-native" type="checkbox" :checked="isSelected" readonly />
      </div>
      <div class="message-content-wrapper">
        <div v-if="isGroup" class="sender-name mine-name">{{ senderName }}</div>
        <div class="message-bubble mine-bubble" @contextmenu.prevent="emit('contextmenu', $event, msg)">
          <MessageBubbleContent
            :msg="msg"
            :is-mine="true"
            :key-prefix="keyPrefix()"
            @download="emit('download', $event)"
            @open-merge="emit('openMerge', $event)"
          />
        </div>
        <!--
          20261204-chenweihua：时间、发送状态、已读回执、撤回按钮统一收进一行，
          原来四个块级元素纵向排列，每多一项就多一行。
        -->
        <div class="message-meta-row mine-meta">
          <span class="message-time mine-time">{{ timeText }}</span>
          <span class="message-status">
            <MessageStatusIcon :status="msg.detailStatus" :is-group="isGroup" :read-state="msg.readState" />
            <MessageReadReceipt
              v-if="msg.mine"
              :message="msg"
              :is-group="isGroup"
              :show-detail="true"
              @read-change="onReadChange"
            />
          </span>
          <!-- 已读即不可撤回：单聊里对方看过之后直接不显示，避免用户点了才报错；群聊仍按时间窗判断 -->
          <MessageWithdrawButton
            v-if="msg.mine && (isGroup || !readByPeer)"
            :message="msg"
            :show="true"
            @withdraw="emit('withdraw', $event)"
            @withdraw-success="emit('withdrawSuccess', $event)"
            @withdraw-failed="(m, err) => emit('withdrawFailed', m, err)"
          />
        </div>
      </div>
      <div class="message-avatar">
        <img :src="myAvatar" class="avatar-img" alt="" />
      </div>
    </div>
  </div>
</template>

<style scoped>
.message-item-inner {
  width: 100%;
}
</style>
