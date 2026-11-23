<script setup lang="ts">
import { ref } from 'vue';
import { NButton, NInput, useMessage } from 'naive-ui';
import { sanitizeRichTextHtml } from '@/utils/sanitizeHtml';
import Rankings from './Rankings.vue';
import type { RankingItem } from './Ranking.vue';

// 消息项接口
interface MessageItem {
  id: string;
  sendUserName?: string;
  articleTitle?: string;
  articleContent?: string;
  homePageImag?: string;
  childTitle?: string;
  contentId?: string;
  showComments?: number;
  nameTime?: string;
  data?: string;
  likeNum?: number;
  commentCount?: number;
  replyCount?: number;
  readCount?: number;
  show?: number;
  comments?: CommentItem[];
}

// 评论项接口
interface CommentItem {
  userName?: string;
  createTime?: string;
  content?: string;
  likeCount?: number;
  replies?: ReplyItem[];
}

// 回复项接口
interface ReplyItem {
  userName?: string;
  createTime?: string;
  content?: string;
  likeCount?: number;
}

const props = defineProps<{
  messageList: MessageItem[];
  rankingList: RankingItem[];
}>();
const emit = defineEmits<{ (e: 'clickActive', val: number): void }>();
const message = useMessage();
const active = ref(1);
const commentsValue = ref('');
const timeColor = ref(false);

function clickActive(val: number) {
  active.value = val;
  emit('clickActive', val);
}
function clickShow(contentId: string, show: number) {
  // toggle comments
}
function clickShowContent(contentId: string, showComments: number) {
  // toggle content
}
function clickAdopt(contentId: string) {
  message.info('采纳功能开发中');
}
function clickTime() {
  timeColor.value = !timeColor.value;
}
function goDetail(id: string) {
  window.open(`/answerdetail?name=${id}`, '_blank');
}
function handleComment() {
  if (!commentsValue.value.trim()) return;
  message.success('发布成功');
  commentsValue.value = '';
}
</script>

<template>
  <div class="message">
    <div class="message-left">
      <div class="tab">
        <span
          :class="{ 'tab-active': active === 1 }"
          role="button"
          tabindex="0"
          @click="clickActive(1)"
          @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
          @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
        >
          最新
        </span>
        <span
          :class="{ 'tab-active': active === 2 }"
          role="button"
          tabindex="0"
          @click="clickActive(2)"
          @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
          @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
        >
          最热
        </span>
        <span
          :class="{ 'tab-active': active === 3 }"
          role="button"
          tabindex="0"
          @click="clickActive(3)"
          @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
          @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
        >
          精彩问答
        </span>
      </div>
      <div v-for="(item, is) in messageList" :key="is" class="mag">
        <div class="mag-box">
          <div class="mone">
            <div class="mone-avatar">{{ item.sendUserName?.charAt(0) || 'U' }}</div>
            <span class="name">{{ item.sendUserName }}</span>
            <span class="time">{{ item.nameTime }} {{ item.data }}</span>
          </div>
          <div
            class="title"
            role="button"
            tabindex="0"
            @click="goDetail(item.id)"
            @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
            @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
          >
            {{ item.articleTitle }}
          </div>
          <div style="padding-right: 20px">
            <div v-show="item.showComments == 1" class="mag-imgs">
              <div
                class="mag-img"
                role="button"
                tabindex="0"
                @click="goDetail(item.id)"
                @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
                @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
              >
                <img :src="'/api' + item.homePageImag" alt="" />
              </div>
              <div class="mag-text">
                <span>{{ item.childTitle }}</span>
                <span
                  class="all"
                  role="button"
                  tabindex="0"
                  @click.stop="clickShowContent(item.contentId, item.showComments)"
                  @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
                  @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
                >
                  阅读全文
                </span>
              </div>
            </div>
            <div
              v-show="item.showComments == 2"
              style="overflow: hidden"
              v-html="sanitizeRichTextHtml(item.articleContent)"
            ></div>
          </div>
        </div>
        <div class="order">
          <div class="order-box">
            <div class="order-zan">
              <span class="zan-icon">▲</span>
              <span class="zan" style="color: #1684fc">赞同 {{ item.likeNum }}</span>
            </div>
            <div
              class="order-pl"
              :class="{ 'active-pl': item.show == 2 }"
              role="button"
              tabindex="0"
              @click.stop="clickShow(item.contentId, item.show)"
              @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
              @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
            >
              <span class="pl-icon">💬</span>
              <span style="margin-left: 11px">{{ item.commentCount || 360 }}条评论</span>
            </div>
            <div class="order-pl">
              <span class="reply-icon">↩</span>
              <span style="margin-left: 11px">{{ item.replyCount || 1235 }}回复次数</span>
            </div>
            <div
              class="order-pl"
              role="button"
              tabindex="0"
              @click.stop="clickAdopt(item.contentId)"
              @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
              @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
            >
              <span class="adopt-icon">✓</span>
              <span style="margin-left: 11px">是否采纳</span>
            </div>
            <div class="order-pl">
              <span class="read-icon">👁</span>
              <span style="margin-left: 11px">{{ item.readCount || 123541 }}已阅读</span>
            </div>
          </div>
          <div
            v-if="item.showComments == 2"
            class="show"
            role="button"
            tabindex="0"
            @click="clickShowContent(item.contentId, item.showComments)"
            @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
            @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
          >
            收起
          </div>
        </div>
        <!-- 评论区域 -->
        <div v-if="item.show == 2" class="comments">
          <div class="comments-title">
            <span>{{ item.commentCount || 2565 }} 条评论</span>
            <span
              class="comments-time"
              :class="{ 'time-color': timeColor }"
              role="button"
              tabindex="0"
              @click="clickTime"
              @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
              @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
            >
              切换为时间排序
            </span>
          </div>
          <div class="comments-mone-box">
            <!-- 用户主评论 -->
            <div v-for="(comment, ci) in item.comments || []" :key="ci" class="comments-mone">
              <div class="father">
                <div class="father-box">
                  <div class="mone-box">
                    <div class="mone-header">
                      <div class="mone-avatar-sm">{{ comment.userName?.charAt(0) || 'U' }}</div>
                      <span class="name">{{ comment.userName || '用户' }}</span>
                      <span class="time">{{ comment.createTime || '今天16:00' }}</span>
                    </div>
                    <div class="comments-text">{{ comment.content || '评论内容...' }}</div>
                    <div class="mone-num">
                      <span class="mone-num-msg">{{ comment.likeCount || 2462 }}</span>
                      <span>是否采纳</span>
                    </div>
                  </div>
                  <div>08-21</div>
                </div>
              </div>
              <!-- 子评论 -->
              <div v-for="(reply, ri) in comment.replies || []" :key="ri" class="child">
                <div class="mone-box">
                  <div class="mone-header">
                    <div class="mone-avatar-sm">{{ reply.userName?.charAt(0) || 'U' }}</div>
                    <span class="name">{{ reply.userName || '用户' }}</span>
                    <span class="time">{{ reply.createTime || '今天16:00' }}</span>
                  </div>
                  <div class="comments-text">{{ reply.content || '回复内容...' }}</div>
                  <div class="mone-num">
                    <span class="mone-num-msg">{{ reply.likeCount || 0 }}</span>
                    <span>是否采纳</span>
                  </div>
                </div>
                <div>08-21</div>
              </div>
            </div>
          </div>
          <!-- 写评论 -->
          <div class="comments-input">
            <NInput v-model:value="commentsValue" placeholder="写下你的评论..." size="small" />
            <NButton type="primary" size="small" @click="handleComment">发布</NButton>
          </div>
        </div>
      </div>
    </div>
    <div class="message-right">
      <Rankings :ranking-list="rankingList"></Rankings>
    </div>
  </div>
</template>

<style scoped>
.message {
  display: flex;
}
.message-left {
  width: 1092px;
  margin-bottom: 50px;
  background: rgb(var(--container-bg-color));
  border-radius: 4px;
}
.tab {
  display: flex;
  gap: 0;
  padding: 22px 20px 20px;
}
.tab span {
  display: inline-block;
  width: 100px;
  height: 28px;
  border: 1px solid #e6e6e6;
  text-align: center;
  line-height: 28px;
  cursor: pointer;
  font-size: 14px;
}
.tab .tab-active {
  border: 1px solid #1684fc;
  color: #1684fc;
}
.mag {
  border-top: 1px solid #f2f2f2;
  margin-bottom: 40px;
}
.message-right {
  margin-left: 20px;
}
.mag-box {
  cursor: pointer;
  padding: 19px 21px;
}
.mone {
  display: flex;
  align-items: center;
  gap: 10px;
  margin-bottom: 8px;
}
.mone-avatar {
  width: 26px;
  height: 26px;
  background: #1684fc;
  border-radius: 50%;
  color: #fff;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 12px;
}
.name {
  font-size: 16px;
  color: var(--text-1);
}
.time {
  font-size: 12px;
  color: #808080;
  margin-left: 10px;
}
.title {
  font-size: 18px;
  font-weight: 700;
  color: var(--text-1);
  margin-top: 21px;
  margin-bottom: 14px;
}
.mag-imgs {
  display: flex;
  margin-top: 14px;
}
.mag-img {
  width: 308px;
  height: 171px;
  border-radius: 10px;
  overflow: hidden;
  background: #1684fc;
  cursor: pointer;
}
.mag-img img {
  width: 100%;
  height: 100%;
  object-fit: cover;
}
.mag-text {
  width: 690px;
  margin-top: 10px;
  margin-left: 20px;
  text-align: justify;
}
.all {
  color: #1684fc;
  cursor: pointer;
}
.order {
  margin-left: 20px;
  margin-top: 20px;
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding-right: 43px;
}
.order-box {
  display: flex;
  align-items: center;
  gap: 24px;
}
.show {
  cursor: pointer;
  color: #1684fc;
}
.order-zan {
  display: flex;
  cursor: pointer;
  align-items: center;
  justify-content: center;
  padding: 6px 16px;
  background: #e5efff;
  border-radius: 3px;
  min-width: 80px;
}
.order-pl {
  cursor: pointer;
  display: flex;
  align-items: center;
  color: var(--text-2);
  font-size: 13px;
}
.active-pl {
  color: #1684fc;
}
.comments {
  margin-top: 30px;
}
.comments-title {
  font-size: 16px;
  font-weight: 700;
  color: #000000;
  display: flex;
  justify-content: space-between;
  margin: 0 40px 21px;
}
.comments-time {
  font-size: 14px;
  font-weight: 400;
  color: #8893a9;
  cursor: pointer;
}
.time-color {
  color: #1684fc;
}
.comments-mone-box {
  width: 1052px;
  background: var(--hover-bg-color);
  margin-left: 20px;
}
.comments-mone {
}
.father {
  border-bottom: 1px solid #f2f2f2;
  padding: 20px 30px;
}
.father-box {
  display: flex;
  justify-content: space-between;
}
.mone-box {
  flex: 1;
}
.mone-header {
  display: flex;
  align-items: center;
  gap: 10px;
  margin-bottom: 8px;
}
.mone-avatar-sm {
  width: 24px;
  height: 24px;
  background: #1684fc;
  border-radius: 50%;
  color: #fff;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 11px;
}
.comments-text {
  font-size: 14px;
  color: var(--text-1);
  margin: 8px 0;
  line-height: 1.6;
}
.mone-num {
  display: flex;
  gap: 20px;
  font-size: 12px;
  color: var(--text-3);
  margin-top: 8px;
}
.child {
  display: flex;
  justify-content: space-between;
  padding: 12px 30px;
  border-bottom: 1px solid #f5f5f5;
}
.comments-input {
  display: flex;
  gap: 12px;
  padding: 16px 30px;
}
</style>
