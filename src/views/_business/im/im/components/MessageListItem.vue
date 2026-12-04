<script setup lang="ts">
/**
 * IM 单条消息行（系统 / 对方 / 我）
 * MessageArea DOM 窗口与 VirtualMessageList slot 共用。
 */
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
          20261204-chenweihua：单聊也显示对方姓名（senderName 只在非本人消息时非空），
          避免两边头像相同、又没有名字，看不出这条是谁发的
        -->
        <div v-if="isGroup || senderName" class="sender-name">{{ senderName }}</div>
        <div class="message-bubble" @contextmenu.prevent="emit('contextmenu', $event, msg)">
          <MessageBubbleContent
            :msg="msg"
            :is-mine="false"
            :key-prefix="keyPrefix()"
            @download="emit('download', $event)"
            @open-merge="emit('openMerge', $event)"
          />
        </div>
        <div class="message-time">{{ timeText }}</div>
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
        <div class="message-time mine-time">{{ timeText }}</div>
        <div class="message-status">
          <MessageStatusIcon :status="msg.detailStatus" :is-group="isGroup" :read-state="msg.readState" />
          <MessageReadReceipt v-if="msg.mine" :message="msg" :is-group="isGroup" :show-detail="true" />
        </div>
        <MessageWithdrawButton
          v-if="msg.mine"
          :message="msg"
          :show="true"
          @withdraw="emit('withdraw', $event)"
          @withdraw-success="emit('withdrawSuccess', $event)"
          @withdraw-failed="(m, err) => emit('withdrawFailed', m, err)"
        />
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
