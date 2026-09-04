<template>
  <div class="edit-pool">
    <div class="edit-section pt-20px">
      <div class="font-bold text-lg mb-6px">{{ $t('message.files') }}</div>
      <el-row :gutter="10" class="mt-10">
        <el-col :span="8">
          <el-upload ref="uploadRef" :on-exceed="handleExceed" action="http" :http-request="uploadHandle" :limit="1" :accept="fileAccept" v-loading="uploading" class="edit-upload">
            <div class="item-box">
              <IconUpload class="icon-font" />
              <div class="mt-8px">{{ $t('message.uploadFiles') }}</div>
            </div>
          </el-upload>
        </el-col>
      </el-row>
    </div>
    <div class="edit-section">
      <div class="font-bold text-lg mb-6px">{{ $t('message.text') }}</div>
      <el-row :gutter="10" class="mt-10">
        <el-col :span="8">
          <div
            class="item-box"
            role="button"
            tabindex="0"
            @click="drawText(80)"
            @keydown.enter.prevent="$event.currentTarget?.click()"
            @keydown.space.prevent="$event.currentTarget?.click()"
            draggable="true"
            @dragstart="(e) => handleTextDragStart(e, 80, 'transverse', false)"
          >
            <IconH1 class="icon-font" />
            <div class="mt-5px">{{ $t('message.title') }}</div>
          </div>
        </el-col>
        <el-col :span="8">
          <div
            class="item-box"
            role="button"
            tabindex="0"
            @click="drawText(60)"
            @keydown.enter.prevent="$event.currentTarget?.click()"
            @keydown.space.prevent="$event.currentTarget?.click()"
            draggable="true"
            @dragstart="(e) => handleTextDragStart(e, 60, 'transverse', false)"
          >
            <IconH3 class="icon-font" />
            <div class="mt-5px">{{ $t('message.subtitle') }}</div>
          </div>
        </el-col>
        <el-col :span="8">
          <div
            class="item-box"
            role="button"
            tabindex="0"
            @click="drawText(36)"
            @keydown.enter.prevent="$event.currentTarget?.click()"
            @keydown.space.prevent="$event.currentTarget?.click()"
            draggable="true"
            @dragstart="(e) => handleTextDragStart(e, 36, 'transverse', false)"
          >
            <IconTextRotationNone class="icon-font" />
            <div class="mt-5px">{{ $t('message.horizontalText') }}</div>
          </div>
        </el-col>
        <el-col :span="8">
          <div
            class="item-box"
            role="button"
            tabindex="0"
            @click="drawVerticalText(36)"
            @keydown.enter.prevent="$event.currentTarget?.click()"
            @keydown.space.prevent="$event.currentTarget?.click()"
            draggable="true"
            @dragstart="(e) => handleTextDragStart(e, 36, 'direction', false)"
          >
            <IconTextRotationDown class="icon-font" />
            <div class="mt-5px">{{ $t('message.verticalText') }}</div>
          </div>
        </el-col>
        <el-col :span="8">
          <div
            class="item-box"
            role="button"
            tabindex="0"
            @click="drawText(36, undefined, true)"
            @keydown.enter.prevent="$event.currentTarget?.click()"
            @keydown.space.prevent="$event.currentTarget?.click()"
            draggable="true"
            @dragstart="(e) => handleTextDragStart(e, 36, 'transverse', true)"
          >
            <IconText class="icon-font" />
            <div class="mt-5px">{{ $t('message.hollowOutText') }}</div>
          </div>
        </el-col>
        <el-col :span="8">
          <div
            class="item-box"
            role="button"
            tabindex="0"
            @click="drawArcText"
            @keydown.enter.prevent="$event.currentTarget?.click()"
            @keydown.space.prevent="$event.currentTarget?.click()"
            draggable="true"
            @dragstart="(e) => handleArcTextDragStart(e)"
          >
            <i class="icon-font iconfont icon-text-path" />
            <div class="mt-5px">{{ $t('message.circularText') }}</div>
          </div>
        </el-col>
      </el-row>
    </div>
    <div class="edit-section">
      <div class="font-bold text-lg mb-6px">{{ $t('message.shape') }}</div>
      <el-row :gutter="10" class="mt-10">
        <el-col :span="8" v-for="(shape, index) in PathShapeLibs" :key="index">
          <div 
            class="item-box" 
            draggable="true"
            @mousedown="handleShapeMouseDown"
            @mouseup="handleShapeMouseUp(shape, index)"
            @dragstart="(e) => handleShapeDragStart(e, shape)"
          >
            <svg overflow="visible" width="20" height="20">
              <g :transform="`scale(${20 / shape.viewBox[0]}, ${20 / shape.viewBox[1]}) translate(0,0) matrix(1,0,0,1,0,0)`">
                <path class="shape-path" :class="{ outlined: shape.outlined }" vector-effect="non-scaling-stroke" stroke-linecap="butt" stroke-miterlimit="8" :fill="shape.outlined ? '#999' : 'transparent'" :stroke="shape.outlined ? 'transparent' : '#999'" stroke-width="2" :d="shape.path"></path>
              </g>
            </svg>
          </div>
        </el-col>
        <!-- 20260318-陈伟华-业务容器（保留原入口，供老项目使用） -->
        <el-col :span="8">
          <div
            class="item-box"
            draggable="true"
            @mousedown="handleBusinessContainerMouseDown"
            @mouseup="handleBusinessContainerMouseUp"
            @dragstart="handleBusinessContainerDragStart"
          >
            <svg overflow="visible" width="20" height="20" viewBox="0 0 24 24">
              <rect x="2" y="4" width="20" height="16" rx="2" fill="none" stroke="#999" stroke-width="2"/>
              <line x1="2" y1="8" x2="22" y2="8" stroke="#999" stroke-width="1.5"/>
              <circle cx="5" cy="6" r="1" fill="#999"/>
            </svg>
            <div class="mt-5px">业务容器</div>
          </div>
        </el-col>

        <!-- 20260318-陈伟华-新增7个独立业务组件 -->
        <!-- 页面 -->
        <el-col :span="8">
          <div
            class="item-box"
            draggable="true"
            @mousedown="handleBusinessComponentMouseDown('page')"
            @mouseup="handleBusinessComponentMouseUp('page')"
            @dragstart="(e) => handleBusinessComponentDragStart(e, 'page')"
          >
            <svg overflow="visible" width="20" height="20" viewBox="0 0 24 24">
              <rect x="3" y="3" width="18" height="18" rx="2" fill="none" stroke="#2254f4" stroke-width="2"/>
              <line x1="3" y1="9" x2="21" y2="9" stroke="#2254f4" stroke-width="1.5"/>
            </svg>
            <div class="mt-5px">页面</div>
          </div>
        </el-col>
        <!-- 菜单 -->
        <el-col :span="8">
          <div
            class="item-box"
            draggable="true"
            @mousedown="handleBusinessComponentMouseDown('menu')"
            @mouseup="handleBusinessComponentMouseUp('menu')"
            @dragstart="(e) => handleBusinessComponentDragStart(e, 'menu')"
          >
            <svg overflow="visible" width="20" height="20" viewBox="0 0 24 24">
              <line x1="3" y1="6" x2="21" y2="6" stroke="#2254f4" stroke-width="2"/>
              <line x1="3" y1="12" x2="15" y2="12" stroke="#2254f4" stroke-width="2"/>
              <line x1="3" y1="18" x2="18" y2="18" stroke="#2254f4" stroke-width="2"/>
            </svg>
            <div class="mt-5px">菜单</div>
          </div>
        </el-col>
        <!-- 轮播图 -->
        <el-col :span="8">
          <div
            class="item-box"
            draggable="true"
            @mousedown="handleBusinessComponentMouseDown('carousel')"
            @mouseup="handleBusinessComponentMouseUp('carousel')"
            @dragstart="(e) => handleBusinessComponentDragStart(e, 'carousel')"
          >
            <svg overflow="visible" width="20" height="20" viewBox="0 0 24 24">
              <rect x="2" y="4" width="20" height="12" rx="2" fill="none" stroke="#2254f4" stroke-width="2"/>
              <circle cx="6" cy="16" r="2" fill="#2254f4"/>
              <circle cx="12" cy="16" r="2" fill="#ddd"/>
              <circle cx="18" cy="16" r="2" fill="#ddd"/>
            </svg>
            <div class="mt-5px">轮播图</div>
          </div>
        </el-col>
        <!-- 应用 -->
        <el-col :span="8">
          <div
            class="item-box"
            draggable="true"
            @mousedown="handleBusinessComponentMouseDown('app')"
            @mouseup="handleBusinessComponentMouseUp('app')"
            @dragstart="(e) => handleBusinessComponentDragStart(e, 'app')"
          >
            <svg overflow="visible" width="20" height="20" viewBox="0 0 24 24">
              <rect x="4" y="4" width="7" height="7" rx="1" fill="none" stroke="#2254f4" stroke-width="2"/>
              <rect x="13" y="4" width="7" height="7" rx="1" fill="none" stroke="#2254f4" stroke-width="2"/>
              <rect x="4" y="13" width="7" height="7" rx="1" fill="none" stroke="#2254f4" stroke-width="2"/>
              <rect x="13" y="13" width="7" height="7" rx="1" fill="none" stroke="#2254f4" stroke-width="2"/>
            </svg>
            <div class="mt-5px">应用</div>
          </div>
        </el-col>
        <!-- 文件 -->
        <el-col :span="8">
          <div
            class="item-box"
            draggable="true"
            @mousedown="handleBusinessComponentMouseDown('folder')"
            @mouseup="handleBusinessComponentMouseUp('folder')"
            @dragstart="(e) => handleBusinessComponentDragStart(e, 'folder')"
          >
            <svg overflow="visible" width="20" height="20" viewBox="0 0 24 24">
              <path d="M3 6h18v14H3V6z" fill="none" stroke="#2254f4" stroke-width="2"/>
              <path d="M3 6l3-3h6l3 3" fill="none" stroke="#2254f4" stroke-width="2"/>
            </svg>
            <div class="mt-5px">文件</div>
          </div>
        </el-col>
        <!-- 文章列表 -->
        <el-col :span="8">
          <div
            class="item-box"
            draggable="true"
            @mousedown="handleBusinessComponentMouseDown('articleList')"
            @mouseup="handleBusinessComponentMouseUp('articleList')"
            @dragstart="(e) => handleBusinessComponentDragStart(e, 'articleList')"
          >
            <svg overflow="visible" width="20" height="20" viewBox="0 0 24 24">
              <rect x="3" y="3" width="18" height="4" rx="1" fill="#2254f4"/>
              <rect x="3" y="9" width="18" height="2" rx="1" fill="#ddd"/>
              <rect x="3" y="13" width="12" height="2" rx="1" fill="#ddd"/>
              <rect x="3" y="17" width="14" height="2" rx="1" fill="#ddd"/>
            </svg>
            <div class="mt-5px">文章列表</div>
          </div>
        </el-col>
        <!-- 搜索 -->
        <el-col :span="8">
          <div
            class="item-box"
            draggable="true"
            @mousedown="handleBusinessComponentMouseDown('search')"
            @mouseup="handleBusinessComponentMouseUp('search')"
            @dragstart="(e) => handleBusinessComponentDragStart(e, 'search')"
          >
            <svg overflow="visible" width="20" height="20" viewBox="0 0 24 24">
              <circle cx="9" cy="9" r="6" fill="none" stroke="#2254f4" stroke-width="2"/>
              <line x1="13" y1="13" x2="20" y2="20" stroke="#2254f4" stroke-width="2"/>
            </svg>
            <div class="mt-5px">搜索</div>
          </div>
        </el-col>
        <el-col :span="8" v-for="(line, j) in LinePoolItems" :key="j" @click="drawLine(line)">
          <div 
            class="item-box"
            draggable="true"
            @dragstart="(e) => handleLineDragStart(e, line)"
          >
            <svg overflow="visible" width="20" height="20">
              <defs>
                <LinePointMarker class="line-marker" v-if="line.points[0]" :id="`preset-line-${j}`" position="start" :type="line.points[0]" color="currentColor" :baseSize="2" />
                <LinePointMarker class="line-marker" v-if="line.points[1]" :id="`preset-line-${j}`" position="end" :type="line.points[1]" color="currentColor" :baseSize="2" />
              </defs>
              <path
                class="line-path"
                :d="line.path"
                stroke="#999"
                fill="none"
                stroke-width="2"
                :stroke-dasharray="line.style === 'solid' ? '0, 0' : '4, 1'"
                :marker-start="line.points[0] ? `url(#${`preset-line-${j}`}-${line.points[0]}-start)` : ''"
                :marker-end="line.points[1] ? `url(#${`preset-line-${j}`}-${line.points[1]}-end)` : ''"
              ></path>
            </svg>
          </div>
        </el-col>
      </el-row>
    </div>
    <!-- 20260428-新增首页面板业务组件分类 -->
    <div class="edit-section">
      <div class="font-bold text-lg mb-6px">业务组件</div>
      <el-row :gutter="10" class="mt-10">
        <!-- 用户信息类 -->
        <el-col :span="8">
          <div class="item-box" draggable="true" @mousedown="handleBusinessComponentMouseDown('userInfoOne')" @mouseup="handleBusinessComponentMouseUp('userInfoOne')" @dragstart="(e) => handleBusinessComponentDragStart(e, 'userInfoOne')">
            <svg overflow="visible" width="20" height="20" viewBox="0 0 24 24">
              <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2" fill="none" stroke="#409eff" stroke-width="2"/>
              <circle cx="12" cy="7" r="4" fill="none" stroke="#409eff" stroke-width="2"/>
            </svg>
            <div class="mt-5px">用户信息1</div>
          </div>
        </el-col>
        <el-col :span="8">
          <div class="item-box" draggable="true" @mousedown="handleBusinessComponentMouseDown('userInfoTwo')" @mouseup="handleBusinessComponentMouseUp('userInfoTwo')" @dragstart="(e) => handleBusinessComponentDragStart(e, 'userInfoTwo')">
            <svg overflow="visible" width="20" height="20" viewBox="0 0 24 24">
              <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2" fill="none" stroke="#67c23a" stroke-width="2"/>
              <circle cx="12" cy="7" r="4" fill="none" stroke="#67c23a" stroke-width="2"/>
            </svg>
            <div class="mt-5px">用户信息2</div>
          </div>
        </el-col>
        <el-col :span="8">
          <div class="item-box" draggable="true" @mousedown="handleBusinessComponentMouseDown('userInfoThree')" @mouseup="handleBusinessComponentMouseUp('userInfoThree')" @dragstart="(e) => handleBusinessComponentDragStart(e, 'userInfoThree')">
            <svg overflow="visible" width="20" height="20" viewBox="0 0 24 24">
              <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2" fill="none" stroke="#e6a23c" stroke-width="2"/>
              <circle cx="12" cy="7" r="4" fill="none" stroke="#e6a23c" stroke-width="2"/>
            </svg>
            <div class="mt-5px">用户信息3</div>
          </div>
        </el-col>
        <!-- 快捷入口类 -->
        <el-col :span="8">
          <div class="item-box" draggable="true" @mousedown="handleBusinessComponentMouseDown('quickApp')" @mouseup="handleBusinessComponentMouseUp('quickApp')" @dragstart="(e) => handleBusinessComponentDragStart(e, 'quickApp')">
            <svg overflow="visible" width="20" height="20" viewBox="0 0 24 24">
              <rect x="3" y="3" width="7" height="7" rx="1" fill="none" stroke="#409eff" stroke-width="2"/>
              <rect x="14" y="3" width="7" height="7" rx="1" fill="none" stroke="#409eff" stroke-width="2"/>
              <rect x="14" y="14" width="7" height="7" rx="1" fill="none" stroke="#409eff" stroke-width="2"/>
              <rect x="3" y="14" width="7" height="7" rx="1" fill="none" stroke="#409eff" stroke-width="2"/>
            </svg>
            <div class="mt-5px">快捷应用</div>
          </div>
        </el-col>
        <el-col :span="8">
          <div class="item-box" draggable="true" @mousedown="handleBusinessComponentMouseDown('quickApp2')" @mouseup="handleBusinessComponentMouseUp('quickApp2')" @dragstart="(e) => handleBusinessComponentDragStart(e, 'quickApp2')">
            <svg overflow="visible" width="20" height="20" viewBox="0 0 24 24">
              <rect x="3" y="3" width="7" height="7" rx="1" fill="none" stroke="#67c23a" stroke-width="2"/>
              <rect x="14" y="3" width="7" height="7" rx="1" fill="none" stroke="#67c23a" stroke-width="2"/>
              <rect x="14" y="14" width="7" height="7" rx="1" fill="none" stroke="#67c23a" stroke-width="2"/>
              <rect x="3" y="14" width="7" height="7" rx="1" fill="none" stroke="#67c23a" stroke-width="2"/>
            </svg>
            <div class="mt-5px">快捷应用2</div>
          </div>
        </el-col>
        <el-col :span="8">
          <div class="item-box" draggable="true" @mousedown="handleBusinessComponentMouseDown('quickApp3')" @mouseup="handleBusinessComponentMouseUp('quickApp3')" @dragstart="(e) => handleBusinessComponentDragStart(e, 'quickApp3')">
            <svg overflow="visible" width="20" height="20" viewBox="0 0 24 24">
              <rect x="3" y="3" width="7" height="7" rx="1" fill="none" stroke="#e6a23c" stroke-width="2"/>
              <rect x="14" y="3" width="7" height="7" rx="1" fill="none" stroke="#e6a23c" stroke-width="2"/>
              <rect x="14" y="14" width="7" height="7" rx="1" fill="none" stroke="#e6a23c" stroke-width="2"/>
              <rect x="3" y="14" width="7" height="7" rx="1" fill="none" stroke="#e6a23c" stroke-width="2"/>
            </svg>
            <div class="mt-5px">快捷应用3</div>
          </div>
        </el-col>
        <el-col :span="8">
          <div class="item-box" draggable="true" @mousedown="handleBusinessComponentMouseDown('recentApp')" @mouseup="handleBusinessComponentMouseUp('recentApp')" @dragstart="(e) => handleBusinessComponentDragStart(e, 'recentApp')">
            <svg overflow="visible" width="20" height="20" viewBox="0 0 24 24">
              <circle cx="12" cy="12" r="10" fill="none" stroke="#e6a23c" stroke-width="2"/>
              <polyline points="12 6 12 12 16 14" fill="none" stroke="#e6a23c" stroke-width="2"/>
            </svg>
            <div class="mt-5px">最近应用</div>
          </div>
        </el-col>
        <!-- 业务流程类 -->
        <el-col :span="8">
          <div class="item-box" draggable="true" @mousedown="handleBusinessComponentMouseDown('businessPanel')" @mouseup="handleBusinessComponentMouseUp('businessPanel')" @dragstart="(e) => handleBusinessComponentDragStart(e, 'businessPanel')">
            <svg overflow="visible" width="20" height="20" viewBox="0 0 24 24">
              <path d="M9 11l3 3L22 4" fill="none" stroke="#409eff" stroke-width="2"/>
              <path d="M21 12v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11" fill="none" stroke="#409eff" stroke-width="2"/>
            </svg>
            <div class="mt-5px">业务面板</div>
          </div>
        </el-col>
        <el-col :span="8">
          <div class="item-box" draggable="true" @mousedown="handleBusinessComponentMouseDown('processStart')" @mouseup="handleBusinessComponentMouseUp('processStart')" @dragstart="(e) => handleBusinessComponentDragStart(e, 'processStart')">
            <svg overflow="visible" width="20" height="20" viewBox="0 0 24 24">
              <polygon points="5 3 19 12 5 21 5 3" fill="none" stroke="#67c23a" stroke-width="2"/>
            </svg>
            <div class="mt-5px">新建流程</div>
          </div>
        </el-col>
        <el-col :span="8">
          <div class="item-box" draggable="true" @mousedown="handleBusinessComponentMouseDown('flowReport')" @mouseup="handleBusinessComponentMouseUp('flowReport')" @dragstart="(e) => handleBusinessComponentDragStart(e, 'flowReport')">
            <svg overflow="visible" width="20" height="20" viewBox="0 0 24 24">
              <line x1="18" y1="20" x2="18" y2="10" fill="none" stroke="#e6a23c" stroke-width="2"/>
              <line x1="12" y1="20" x2="12" y2="4" fill="none" stroke="#e6a23c" stroke-width="2"/>
              <line x1="6" y1="20" x2="6" y2="14" fill="none" stroke="#e6a23c" stroke-width="2"/>
            </svg>
            <div class="mt-5px">流程报表</div>
          </div>
        </el-col>
        <!-- 消息资讯类 -->
        <el-col :span="8">
          <div class="item-box" draggable="true" @mousedown="handleBusinessComponentMouseDown('comment')" @mouseup="handleBusinessComponentMouseUp('comment')" @dragstart="(e) => handleBusinessComponentDragStart(e, 'comment')">
            <svg overflow="visible" width="20" height="20" viewBox="0 0 24 24">
              <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" fill="none" stroke="#909399" stroke-width="2"/>
            </svg>
            <div class="mt-5px">评论</div>
          </div>
        </el-col>
        <el-col :span="8">
          <div class="item-box" draggable="true" @mousedown="handleBusinessComponentMouseDown('messagePanel1')" @mouseup="handleBusinessComponentMouseUp('messagePanel1')" @dragstart="(e) => handleBusinessComponentDragStart(e, 'messagePanel1')">
            <svg overflow="visible" width="20" height="20" viewBox="0 0 24 24">
              <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" fill="none" stroke="#409eff" stroke-width="2"/>
            </svg>
            <div class="mt-5px">消息面板1</div>
          </div>
        </el-col>
        <el-col :span="8">
          <div class="item-box" draggable="true" @mousedown="handleBusinessComponentMouseDown('messagePanel2')" @mouseup="handleBusinessComponentMouseUp('messagePanel2')" @dragstart="(e) => handleBusinessComponentDragStart(e, 'messagePanel2')">
            <svg overflow="visible" width="20" height="20" viewBox="0 0 24 24">
              <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" fill="none" stroke="#67c23a" stroke-width="2"/>
            </svg>
            <div class="mt-5px">消息面板2</div>
          </div>
        </el-col>
        <el-col :span="8">
          <div class="item-box" draggable="true" @mousedown="handleBusinessComponentMouseDown('newsPanel')" @mouseup="handleBusinessComponentMouseUp('newsPanel')" @dragstart="(e) => handleBusinessComponentDragStart(e, 'newsPanel')">
            <svg overflow="visible" width="20" height="20" viewBox="0 0 24 24">
              <path d="M4 22h16a2 2 0 0 0 2-2V4a2 2 0 0 0-2-2H8a2 2 0 0 0-2 2v16a2 2 0 0 1-2 2zm0 0a2 2 0 0 1-2-2v-9c0-1.1.9-2 2-2h2" fill="none" stroke="#409eff" stroke-width="2"/>
            </svg>
            <div class="mt-5px">新闻面板</div>
          </div>
        </el-col>
        <el-col :span="8">
          <div class="item-box" draggable="true" @mousedown="handleBusinessComponentMouseDown('newsPanel2')" @mouseup="handleBusinessComponentMouseUp('newsPanel2')" @dragstart="(e) => handleBusinessComponentDragStart(e, 'newsPanel2')">
            <svg overflow="visible" width="20" height="20" viewBox="0 0 24 24">
              <path d="M4 22h16a2 2 0 0 0 2-2V4a2 2 0 0 0-2-2H8a2 2 0 0 0-2 2v16a2 2 0 0 1-2 2zm0 0a2 2 0 0 1-2-2v-9c0-1.1.9-2 2-2h2" fill="none" stroke="#67c23a" stroke-width="2"/>
            </svg>
            <div class="mt-5px">新闻面板2</div>
          </div>
        </el-col>
        <el-col :span="8">
          <div class="item-box" draggable="true" @mousedown="handleBusinessComponentMouseDown('noticePanel')" @mouseup="handleBusinessComponentMouseUp('noticePanel')" @dragstart="(e) => handleBusinessComponentDragStart(e, 'noticePanel')">
            <svg overflow="visible" width="20" height="20" viewBox="0 0 24 24">
              <path d="M22 17H2a3 3 0 0 0 3-3V9a7 7 0 0 1 14 0v5a3 3 0 0 0 3 3zm-8.27 4a2 2 0 0 1-3.46 0" fill="none" stroke="#e6a23c" stroke-width="2"/>
            </svg>
            <div class="mt-5px">公告面板</div>
          </div>
        </el-col>
        <el-col :span="8">
          <div class="item-box" draggable="true" @mousedown="handleBusinessComponentMouseDown('noticePanel2')" @mouseup="handleBusinessComponentMouseUp('noticePanel2')" @dragstart="(e) => handleBusinessComponentDragStart(e, 'noticePanel2')">
            <svg overflow="visible" width="20" height="20" viewBox="0 0 24 24">
              <path d="M22 17H2a3 3 0 0 0 3-3V9a7 7 0 0 1 14 0v5a3 3 0 0 0 3 3zm-8.27 4a2 2 0 0 1-3.46 0" fill="none" stroke="#909399" stroke-width="2"/>
            </svg>
            <div class="mt-5px">公告面板2</div>
          </div>
        </el-col>
        <!-- 日历类 -->
        <el-col :span="8">
          <div class="item-box" draggable="true" @mousedown="handleBusinessComponentMouseDown('calendar')" @mouseup="handleBusinessComponentMouseUp('calendar')" @dragstart="(e) => handleBusinessComponentDragStart(e, 'calendar')">
            <svg overflow="visible" width="20" height="20" viewBox="0 0 24 24">
              <rect x="3" y="4" width="18" height="18" rx="2" ry="2" fill="none" stroke="#409eff" stroke-width="2"/>
              <line x1="16" y1="2" x2="16" y2="6" stroke="#409eff" stroke-width="2"/>
              <line x1="8" y1="2" x2="8" y2="6" stroke="#409eff" stroke-width="2"/>
              <line x1="3" y1="10" x2="21" y2="10" stroke="#409eff" stroke-width="2"/>
            </svg>
            <div class="mt-5px">日历</div>
          </div>
        </el-col>
        <el-col :span="8">
          <div class="item-box" draggable="true" @mousedown="handleBusinessComponentMouseDown('calendar1')" @mouseup="handleBusinessComponentMouseUp('calendar1')" @dragstart="(e) => handleBusinessComponentDragStart(e, 'calendar1')">
            <svg overflow="visible" width="20" height="20" viewBox="0 0 24 24">
              <rect x="3" y="4" width="18" height="18" rx="2" ry="2" fill="none" stroke="#67c23a" stroke-width="2"/>
              <line x1="16" y1="2" x2="16" y2="6" stroke="#67c23a" stroke-width="2"/>
              <line x1="8" y1="2" x2="8" y2="6" stroke="#67c23a" stroke-width="2"/>
              <line x1="3" y1="10" x2="21" y2="10" stroke="#67c23a" stroke-width="2"/>
            </svg>
            <div class="mt-5px">日历1</div>
          </div>
        </el-col>
        <el-col :span="8">
          <div class="item-box" draggable="true" @mousedown="handleBusinessComponentMouseDown('calendar2')" @mouseup="handleBusinessComponentMouseUp('calendar2')" @dragstart="(e) => handleBusinessComponentDragStart(e, 'calendar2')">
            <svg overflow="visible" width="20" height="20" viewBox="0 0 24 24">
              <rect x="3" y="4" width="18" height="18" rx="2" ry="2" fill="none" stroke="#e6a23c" stroke-width="2"/>
              <line x1="16" y1="2" x2="16" y2="6" stroke="#e6a23c" stroke-width="2"/>
              <line x1="8" y1="2" x2="8" y2="6" stroke="#e6a23c" stroke-width="2"/>
              <line x1="3" y1="10" x2="21" y2="10" stroke="#e6a23c" stroke-width="2"/>
            </svg>
            <div class="mt-5px">日历2</div>
          </div>
        </el-col>
        <!-- 会议类 -->
        <el-col :span="8">
          <div class="item-box" draggable="true" @mousedown="handleBusinessComponentMouseDown('conferencePanel')" @mouseup="handleBusinessComponentMouseUp('conferencePanel')" @dragstart="(e) => handleBusinessComponentDragStart(e, 'conferencePanel')">
            <svg overflow="visible" width="20" height="20" viewBox="0 0 24 24">
              <path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2" fill="none" stroke="#409eff" stroke-width="2"/>
              <circle cx="9" cy="7" r="4" fill="none" stroke="#409eff" stroke-width="2"/>
              <path d="M23 21v-2a4 4 0 0 0-3-3.87" fill="none" stroke="#409eff" stroke-width="2"/>
              <path d="M16 3.13a4 4 0 0 1 0 7.75" fill="none" stroke="#409eff" stroke-width="2"/>
            </svg>
            <div class="mt-5px">会议面板</div>
          </div>
        </el-col>
        <el-col :span="8">
          <div class="item-box" draggable="true" @mousedown="handleBusinessComponentMouseDown('conferencePanel2')" @mouseup="handleBusinessComponentMouseUp('conferencePanel2')" @dragstart="(e) => handleBusinessComponentDragStart(e, 'conferencePanel2')">
            <svg overflow="visible" width="20" height="20" viewBox="0 0 24 24">
              <path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2" fill="none" stroke="#67c23a" stroke-width="2"/>
              <circle cx="9" cy="7" r="4" fill="none" stroke="#67c23a" stroke-width="2"/>
              <path d="M23 21v-2a4 4 0 0 0-3-3.87" fill="none" stroke="#67c23a" stroke-width="2"/>
              <path d="M16 3.13a4 4 0 0 1 0 7.75" fill="none" stroke="#67c23a" stroke-width="2"/>
            </svg>
            <div class="mt-5px">会议面板2</div>
          </div>
        </el-col>
        <!-- 项目类 -->
        <el-col :span="8">
          <div class="item-box" draggable="true" @mousedown="handleBusinessComponentMouseDown('projectPanel')" @mouseup="handleBusinessComponentMouseUp('projectPanel')" @dragstart="(e) => handleBusinessComponentDragStart(e, 'projectPanel')">
            <svg overflow="visible" width="20" height="20" viewBox="0 0 24 24">
              <path d="M22 19a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5l2 3h9a2 2 0 0 1 2 2z" fill="none" stroke="#409eff" stroke-width="2"/>
            </svg>
            <div class="mt-5px">项目面板</div>
          </div>
        </el-col>
        <el-col :span="8">
          <div class="item-box" draggable="true" @mousedown="handleBusinessComponentMouseDown('projectPanel2')" @mouseup="handleBusinessComponentMouseUp('projectPanel2')" @dragstart="(e) => handleBusinessComponentDragStart(e, 'projectPanel2')">
            <svg overflow="visible" width="20" height="20" viewBox="0 0 24 24">
              <path d="M22 19a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5l2 3h9a2 2 0 0 1 2 2z" fill="none" stroke="#67c23a" stroke-width="2"/>
            </svg>
            <div class="mt-5px">项目面板2</div>
          </div>
        </el-col>
        <!-- 任务类 -->
        <el-col :span="8">
          <div class="item-box" draggable="true" @mousedown="handleBusinessComponentMouseDown('taskPanel')" @mouseup="handleBusinessComponentMouseUp('taskPanel')" @dragstart="(e) => handleBusinessComponentDragStart(e, 'taskPanel')">
            <svg overflow="visible" width="20" height="20" viewBox="0 0 24 24">
              <path d="M9 11l3 3L22 4" fill="none" stroke="#e6a23c" stroke-width="2"/>
              <path d="M21 12v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11" fill="none" stroke="#e6a23c" stroke-width="2"/>
            </svg>
            <div class="mt-5px">任务面板</div>
          </div>
        </el-col>
        <el-col :span="8">
          <div class="item-box" draggable="true" @mousedown="handleBusinessComponentMouseDown('taskPanel1')" @mouseup="handleBusinessComponentMouseUp('taskPanel1')" @dragstart="(e) => handleBusinessComponentDragStart(e, 'taskPanel1')">
            <svg overflow="visible" width="20" height="20" viewBox="0 0 24 24">
              <path d="M9 11l3 3L22 4" fill="none" stroke="#909399" stroke-width="2"/>
              <path d="M21 12v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11" fill="none" stroke="#909399" stroke-width="2"/>
            </svg>
            <div class="mt-5px">任务面板1</div>
          </div>
        </el-col>
        <el-col :span="8">
          <div class="item-box" draggable="true" @mousedown="handleBusinessComponentMouseDown('taskPanel2')" @mouseup="handleBusinessComponentMouseUp('taskPanel2')" @dragstart="(e) => handleBusinessComponentDragStart(e, 'taskPanel2')">
            <svg overflow="visible" width="20" height="20" viewBox="0 0 24 24">
              <path d="M9 11l3 3L22 4" fill="none" stroke="#409eff" stroke-width="2"/>
              <path d="M21 12v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11" fill="none" stroke="#409eff" stroke-width="2"/>
            </svg>
            <div class="mt-5px">任务面板2</div>
          </div>
        </el-col>
        <el-col :span="8">
          <div class="item-box" draggable="true" @mousedown="handleBusinessComponentMouseDown('taskPanel3')" @mouseup="handleBusinessComponentMouseUp('taskPanel3')" @dragstart="(e) => handleBusinessComponentDragStart(e, 'taskPanel3')">
            <svg overflow="visible" width="20" height="20" viewBox="0 0 24 24">
              <path d="M9 11l3 3L22 4" fill="none" stroke="#f56c6c" stroke-width="2"/>
              <path d="M21 12v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11" fill="none" stroke="#f56c6c" stroke-width="2"/>
            </svg>
            <div class="mt-5px">我的任务</div>
          </div>
        </el-col>
        <el-col :span="8">
          <div class="item-box" draggable="true" @mousedown="handleBusinessComponentMouseDown('backlogPanel')" @mouseup="handleBusinessComponentMouseUp('backlogPanel')" @dragstart="(e) => handleBusinessComponentDragStart(e, 'backlogPanel')">
            <svg overflow="visible" width="20" height="20" viewBox="0 0 24 24">
              <path d="M12 22c5.523 0 10-4.477 10-10S17.523 2 12 2 2 6.477 2 12s4.477 10 10 10z" fill="none" stroke="#67c23a" stroke-width="2"/>
              <path d="M12 8v4l3 3" fill="none" stroke="#67c23a" stroke-width="2"/>
            </svg>
            <div class="mt-5px">待办面板</div>
          </div>
        </el-col>
        <el-col :span="8">
          <div class="item-box" draggable="true" @mousedown="handleBusinessComponentMouseDown('backlogPanel2')" @mouseup="handleBusinessComponentMouseUp('backlogPanel2')" @dragstart="(e) => handleBusinessComponentDragStart(e, 'backlogPanel2')">
            <svg overflow="visible" width="20" height="20" viewBox="0 0 24 24">
              <path d="M12 22c5.523 0 10-4.477 10-10S17.523 2 12 2 2 6.477 2 12s4.477 10 10 10z" fill="none" stroke="#e6a23c" stroke-width="2"/>
              <path d="M12 8v4l3 3" fill="none" stroke="#e6a23c" stroke-width="2"/>
            </svg>
            <div class="mt-5px">待办事项</div>
          </div>
        </el-col>
        <el-col :span="8">
          <div class="item-box" draggable="true" @mousedown="handleBusinessComponentMouseDown('workGroup')" @mouseup="handleBusinessComponentMouseUp('workGroup')" @dragstart="(e) => handleBusinessComponentDragStart(e, 'workGroup')">
            <svg overflow="visible" width="20" height="20" viewBox="0 0 24 24">
              <path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2" fill="none" stroke="#e6a23c" stroke-width="2"/>
              <circle cx="9" cy="7" r="4" fill="none" stroke="#e6a23c" stroke-width="2"/>
              <path d="M23 21v-2a4 4 0 0 0-3-3.87" fill="none" stroke="#e6a23c" stroke-width="2"/>
              <path d="M16 3.13a4 4 0 0 1 0 7.75" fill="none" stroke="#e6a23c" stroke-width="2"/>
            </svg>
            <div class="mt-5px">工作小组</div>
          </div>
        </el-col>
        <el-col :span="8">
          <div class="item-box" draggable="true" @mousedown="handleBusinessComponentMouseDown('keyTask')" @mouseup="handleBusinessComponentMouseUp('keyTask')" @dragstart="(e) => handleBusinessComponentDragStart(e, 'keyTask')">
            <svg overflow="visible" width="20" height="20" viewBox="0 0 24 24">
              <path d="M12 2l3.09 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l6.91-1.01L12 2z" fill="none" stroke="#f56c6c" stroke-width="2"/>
            </svg>
            <div class="mt-5px">重点任务</div>
          </div>
        </el-col>
        <!-- 文件类 -->
        <el-col :span="8">
          <div class="item-box" draggable="true" @mousedown="handleBusinessComponentMouseDown('fliePanel')" @mouseup="handleBusinessComponentMouseUp('fliePanel')" @dragstart="(e) => handleBusinessComponentDragStart(e, 'fliePanel')">
            <svg overflow="visible" width="20" height="20" viewBox="0 0 24 24">
              <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" fill="none" stroke="#409eff" stroke-width="2"/>
              <polyline points="14 2 14 8 20 8" fill="none" stroke="#409eff" stroke-width="2"/>
            </svg>
            <div class="mt-5px">文件面板</div>
          </div>
        </el-col>
        <!-- 考勤类 -->
        <el-col :span="8">
          <div class="item-box" draggable="true" @mousedown="handleBusinessComponentMouseDown('checkIn')" @mouseup="handleBusinessComponentMouseUp('checkIn')" @dragstart="(e) => handleBusinessComponentDragStart(e, 'checkIn')">
            <svg overflow="visible" width="20" height="20" viewBox="0 0 24 24">
              <circle cx="12" cy="12" r="10" fill="none" stroke="#67c23a" stroke-width="2"/>
              <polyline points="12 6 12 12 16 14" fill="none" stroke="#67c23a" stroke-width="2"/>
            </svg>
            <div class="mt-5px">考勤打卡</div>
          </div>
        </el-col>
        <el-col :span="8">
          <div class="item-box" draggable="true" @mousedown="handleBusinessComponentMouseDown('checkIn2')" @mouseup="handleBusinessComponentMouseUp('checkIn2')" @dragstart="(e) => handleBusinessComponentDragStart(e, 'checkIn2')">
            <svg overflow="visible" width="20" height="20" viewBox="0 0 24 24">
              <circle cx="12" cy="12" r="10" fill="none" stroke="#409eff" stroke-width="2"/>
              <polyline points="12 6 12 12 16 14" fill="none" stroke="#409eff" stroke-width="2"/>
            </svg>
            <div class="mt-5px">考勤打卡2</div>
          </div>
        </el-col>
        <el-col :span="8">
          <div class="item-box" draggable="true" @mousedown="handleBusinessComponentMouseDown('checkIn3')" @mouseup="handleBusinessComponentMouseUp('checkIn3')" @dragstart="(e) => handleBusinessComponentDragStart(e, 'checkIn3')">
            <svg overflow="visible" width="20" height="20" viewBox="0 0 24 24">
              <circle cx="12" cy="12" r="10" fill="none" stroke="#67c23a" stroke-width="2"/>
              <polyline points="12 6 12 12 16 14" fill="none" stroke="#67c23a" stroke-width="2"/>
            </svg>
            <div class="mt-5px">考勤打卡3</div>
          </div>
        </el-col>
        <el-col :span="8">
          <div class="item-box" draggable="true" @mousedown="handleBusinessComponentMouseDown('checkIn4')" @mouseup="handleBusinessComponentMouseUp('checkIn4')" @dragstart="(e) => handleBusinessComponentDragStart(e, 'checkIn4')">
            <svg overflow="visible" width="20" height="20" viewBox="0 0 24 24">
              <circle cx="12" cy="12" r="10" fill="none" stroke="#e6a23c" stroke-width="2"/>
              <polyline points="12 6 12 12 16 14" fill="none" stroke="#e6a23c" stroke-width="2"/>
            </svg>
            <div class="mt-5px">考勤打卡4</div>
          </div>
        </el-col>
        <el-col :span="8">
          <div class="item-box" draggable="true" @mousedown="handleBusinessComponentMouseDown('checkInPanel1')" @mouseup="handleBusinessComponentMouseUp('checkInPanel1')" @dragstart="(e) => handleBusinessComponentDragStart(e, 'checkInPanel1')">
            <svg overflow="visible" width="20" height="20" viewBox="0 0 24 24">
              <circle cx="12" cy="12" r="10" fill="none" stroke="#909399" stroke-width="2"/>
              <polyline points="12 6 12 12 16 14" fill="none" stroke="#909399" stroke-width="2"/>
            </svg>
            <div class="mt-5px">考勤面板1</div>
          </div>
        </el-col>
        <!-- 天气数据类 -->
        <el-col :span="8">
          <div class="item-box" draggable="true" @mousedown="handleBusinessComponentMouseDown('weather')" @mouseup="handleBusinessComponentMouseUp('weather')" @dragstart="(e) => handleBusinessComponentDragStart(e, 'weather')">
            <svg overflow="visible" width="20" height="20" viewBox="0 0 24 24">
              <circle cx="12" cy="12" r="5" fill="none" stroke="#409eff" stroke-width="2"/>
              <line x1="12" y1="1" x2="12" y2="3" stroke="#409eff" stroke-width="2"/>
              <line x1="12" y1="21" x2="12" y2="23" stroke="#409eff" stroke-width="2"/>
              <line x1="4.22" y1="4.22" x2="5.64" y2="5.64" stroke="#409eff" stroke-width="2"/>
              <line x1="18.36" y1="18.36" x2="19.78" y2="19.78" stroke="#409eff" stroke-width="2"/>
              <line x1="1" y1="12" x2="3" y2="12" stroke="#409eff" stroke-width="2"/>
              <line x1="21" y1="12" x2="23" y2="12" stroke="#409eff" stroke-width="2"/>
              <line x1="4.22" y1="19.78" x2="5.64" y2="18.36" stroke="#409eff" stroke-width="2"/>
              <line x1="18.36" y1="5.64" x2="19.78" y2="4.22" stroke="#409eff" stroke-width="2"/>
            </svg>
            <div class="mt-5px">天气</div>
          </div>
        </el-col>
        <el-col :span="8">
          <div class="item-box" draggable="true" @mousedown="handleBusinessComponentMouseDown('dataSelector')" @mouseup="handleBusinessComponentMouseUp('dataSelector')" @dragstart="(e) => handleBusinessComponentDragStart(e, 'dataSelector')">
            <svg overflow="visible" width="20" height="20" viewBox="0 0 24 24">
              <polyline points="22 12 18 12 15 21 9 3 6 12 2 12" fill="none" stroke="#67c23a" stroke-width="2"/>
            </svg>
            <div class="mt-5px">数据选择</div>
          </div>
        </el-col>
        <el-col :span="8">
          <div class="item-box" draggable="true" @mousedown="handleBusinessComponentMouseDown('tableComponent')" @mouseup="handleBusinessComponentMouseUp('tableComponent')" @dragstart="(e) => handleBusinessComponentDragStart(e, 'tableComponent')">
            <svg overflow="visible" width="20" height="20" viewBox="0 0 24 24">
              <rect x="3" y="3" width="18" height="18" rx="2" ry="2" fill="none" stroke="#e6a23c" stroke-width="2"/>
              <line x1="3" y1="9" x2="21" y2="9" stroke="#e6a23c" stroke-width="2"/>
              <line x1="3" y1="15" x2="21" y2="15" stroke="#e6a23c" stroke-width="2"/>
              <line x1="9" y1="3" x2="9" y2="21" stroke="#e6a23c" stroke-width="2"/>
            </svg>
            <div class="mt-5px">表格组件</div>
          </div>
        </el-col>
        <el-col :span="8">
          <div class="item-box" draggable="true" @mousedown="handleBusinessComponentMouseDown('rankingList')" @mouseup="handleBusinessComponentMouseUp('rankingList')" @dragstart="(e) => handleBusinessComponentDragStart(e, 'rankingList')">
            <svg overflow="visible" width="20" height="20" viewBox="0 0 24 24">
              <path d="M12 2l3.09 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l6.91-1.01L12 2z" fill="none" stroke="#409eff" stroke-width="2"/>
            </svg>
            <div class="mt-5px">排行榜</div>
          </div>
        </el-col>
        <el-col :span="8">
          <div class="item-box" draggable="true" @mousedown="handleBusinessComponentMouseDown('dataCenter')" @mouseup="handleBusinessComponentMouseUp('dataCenter')" @dragstart="(e) => handleBusinessComponentDragStart(e, 'dataCenter')">
            <svg overflow="visible" width="20" height="20" viewBox="0 0 24 24">
              <ellipse cx="12" cy="5" rx="9" ry="3" fill="none" stroke="#67c23a" stroke-width="2"/>
              <path d="M21 12c0 1.66-4 3-9 3s-9-1.34-9-3" fill="none" stroke="#67c23a" stroke-width="2"/>
              <path d="M3 5v14c0 1.66 4 3 9 3s9-1.34 9-3V5" fill="none" stroke="#67c23a" stroke-width="2"/>
            </svg>
            <div class="mt-5px">数据中心</div>
          </div>
        </el-col>
        <el-col :span="8">
          <div class="item-box" draggable="true" @mousedown="handleBusinessComponentMouseDown('statistical')" @mouseup="handleBusinessComponentMouseUp('statistical')" @dragstart="(e) => handleBusinessComponentDragStart(e, 'statistical')">
            <svg overflow="visible" width="20" height="20" viewBox="0 0 24 24">
              <line x1="18" y1="20" x2="18" y2="10" fill="none" stroke="#e6a23c" stroke-width="2"/>
              <line x1="12" y1="20" x2="12" y2="4" fill="none" stroke="#e6a23c" stroke-width="2"/>
              <line x1="6" y1="20" x2="6" y2="14" fill="none" stroke="#e6a23c" stroke-width="2"/>
            </svg>
            <div class="mt-5px">统计分析</div>
          </div>
        </el-col>
        <!-- 展示类 -->
        <el-col :span="8">
          <div class="item-box" draggable="true" @mousedown="handleBusinessComponentMouseDown('slideshow')" @mouseup="handleBusinessComponentMouseUp('slideshow')" @dragstart="(e) => handleBusinessComponentDragStart(e, 'slideshow')">
            <svg overflow="visible" width="20" height="20" viewBox="0 0 24 24">
              <rect x="2" y="3" width="20" height="14" rx="2" ry="2" fill="none" stroke="#909399" stroke-width="2"/>
              <line x1="8" y1="21" x2="16" y2="21" stroke="#909399" stroke-width="2"/>
              <line x1="12" y1="17" x2="12" y2="21" stroke="#909399" stroke-width="2"/>
            </svg>
            <div class="mt-5px">轮播展示</div>
          </div>
        </el-col>
        <el-col :span="8">
          <div class="item-box" draggable="true" @mousedown="handleBusinessComponentMouseDown('carouselPanel')" @mouseup="handleBusinessComponentMouseUp('carouselPanel')" @dragstart="(e) => handleBusinessComponentDragStart(e, 'carouselPanel')">
            <svg overflow="visible" width="20" height="20" viewBox="0 0 24 24">
              <rect x="2" y="3" width="20" height="14" rx="2" ry="2" fill="none" stroke="#409eff" stroke-width="2"/>
              <line x1="8" y1="21" x2="16" y2="21" stroke="#409eff" stroke-width="2"/>
              <line x1="12" y1="17" x2="12" y2="21" stroke="#409eff" stroke-width="2"/>
            </svg>
            <div class="mt-5px">轮播图</div>
          </div>
        </el-col>
        <!-- 图表类 -->
        <el-col :span="8">
          <div class="item-box" draggable="true" @mousedown="handleBusinessComponentMouseDown('mindmap')" @mouseup="handleBusinessComponentMouseUp('mindmap')" @dragstart="(e) => handleBusinessComponentDragStart(e, 'mindmap')">
            <svg overflow="visible" width="20" height="20" viewBox="0 0 24 24">
              <line x1="3" y1="12" x2="21" y2="12" stroke="#f56c6c" stroke-width="2"/>
              <line x1="5" y1="8" x2="12" y2="12" stroke="#f56c6c" stroke-width="2"/>
              <line x1="5" y1="16" x2="12" y2="12" stroke="#f56c6c" stroke-width="2"/>
              <line x1="9" y1="5" x2="12" y2="12" stroke="#f56c6c" stroke-width="2"/>
              <line x1="9" y1="19" x2="12" y2="12" stroke="#f56c6c" stroke-width="2"/>
              <line x1="15" y1="8" x2="12" y2="12" stroke="#f56c6c" stroke-width="2"/>
              <line x1="15" y1="16" x2="12" y2="12" stroke="#f56c6c" stroke-width="2"/>
              <line x1="19" y1="5" x2="12" y2="12" stroke="#f56c6c" stroke-width="2"/>
              <line x1="19" y1="19" x2="12" y2="12" stroke="#f56c6c" stroke-width="2"/>
              <polygon points="21,12 21,10 24,12 21,14" fill="#f56c6c"/>
            </svg>
            <div class="mt-5px">思维导图</div>
          </div>
        </el-col>
        <!-- 通讯录类 -->
        <el-col :span="8">
          <div class="item-box" draggable="true" @mousedown="handleBusinessComponentMouseDown('addressBook')" @mouseup="handleBusinessComponentMouseUp('addressBook')" @dragstart="(e) => handleBusinessComponentDragStart(e, 'addressBook')">
            <svg overflow="visible" width="20" height="20" viewBox="0 0 24 24">
              <path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2" fill="none" stroke="#67c23a" stroke-width="2"/>
              <circle cx="9" cy="7" r="4" fill="none" stroke="#67c23a" stroke-width="2"/>
              <path d="M23 21v-2a4 4 0 0 0-3-3.87" fill="none" stroke="#67c23a" stroke-width="2"/>
              <path d="M16 3.13a4 4 0 0 1 0 7.75" fill="none" stroke="#67c23a" stroke-width="2"/>
            </svg>
            <div class="mt-5px">通讯录</div>
          </div>
        </el-col>
        <el-col :span="8">
          <div class="item-box" draggable="true" @mousedown="handleBusinessComponentMouseDown('addressBook2')" @mouseup="handleBusinessComponentMouseUp('addressBook2')" @dragstart="(e) => handleBusinessComponentDragStart(e, 'addressBook2')">
            <svg overflow="visible" width="20" height="20" viewBox="0 0 24 24">
              <path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2" fill="none" stroke="#e6a23c" stroke-width="2"/>
              <circle cx="9" cy="7" r="4" fill="none" stroke="#e6a23c" stroke-width="2"/>
              <path d="M23 21v-2a4 4 0 0 0-3-3.87" fill="none" stroke="#e6a23c" stroke-width="2"/>
              <path d="M16 3.13a4 4 0 0 1 0 7.75" fill="none" stroke="#e6a23c" stroke-width="2"/>
            </svg>
            <div class="mt-5px">通讯录2</div>
          </div>
        </el-col>
        <el-col :span="8">
          <div class="item-box" draggable="true" @mousedown="handleBusinessComponentMouseDown('addressBook3')" @mouseup="handleBusinessComponentMouseUp('addressBook3')" @dragstart="(e) => handleBusinessComponentDragStart(e, 'addressBook3')">
            <svg overflow="visible" width="20" height="20" viewBox="0 0 24 24">
              <path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2" fill="none" stroke="#409eff" stroke-width="2"/>
              <circle cx="9" cy="7" r="4" fill="none" stroke="#409eff" stroke-width="2"/>
              <path d="M23 21v-2a4 4 0 0 0-3-3.87" fill="none" stroke="#409eff" stroke-width="2"/>
              <path d="M16 3.13a4 4 0 0 1 0 7.75" fill="none" stroke="#409eff" stroke-width="2"/>
            </svg>
            <div class="mt-5px">通讯录3</div>
          </div>
        </el-col>
        <!-- 生活服务类 -->
        <el-col :span="8">
          <div class="item-box" draggable="true" @mousedown="handleBusinessComponentMouseDown('mealPanel')" @mouseup="handleBusinessComponentMouseUp('mealPanel')" @dragstart="(e) => handleBusinessComponentDragStart(e, 'mealPanel')">
            <svg overflow="visible" width="20" height="20" viewBox="0 0 24 24">
              <path d="M18 8h1a4 4 0 0 1 0 8h-1" fill="none" stroke="#67c23a" stroke-width="2"/>
              <path d="M2 8h16v9a4 4 0 0 1-4 4H6a4 4 0 0 1-4-4V8z" fill="none" stroke="#67c23a" stroke-width="2"/>
              <line x1="6" y1="1" x2="6" y2="4" stroke="#67c23a" stroke-width="2"/>
              <line x1="10" y1="1" x2="10" y2="4" stroke="#67c23a" stroke-width="2"/>
              <line x1="14" y1="1" x2="14" y2="4" stroke="#67c23a" stroke-width="2"/>
            </svg>
            <div class="mt-5px">用餐面板</div>
          </div>
        </el-col>
        <el-col :span="8">
          <div class="item-box" draggable="true" @mousedown="handleBusinessComponentMouseDown('dutyManagement')" @mouseup="handleBusinessComponentMouseUp('dutyManagement')" @dragstart="(e) => handleBusinessComponentDragStart(e, 'dutyManagement')">
            <svg overflow="visible" width="20" height="20" viewBox="0 0 24 24">
              <rect x="3" y="4" width="18" height="18" rx="2" ry="2" fill="none" stroke="#e6a23c" stroke-width="2"/>
              <line x1="16" y1="2" x2="16" y2="6" stroke="#e6a23c" stroke-width="2"/>
              <line x1="8" y1="2" x2="8" y2="6" stroke="#e6a23c" stroke-width="2"/>
              <line x1="3" y1="10" x2="21" y2="10" stroke="#e6a23c" stroke-width="2"/>
            </svg>
            <div class="mt-5px">值班管理</div>
          </div>
        </el-col>
        <!-- 办事专题类 -->
        <el-col :span="8">
          <div class="item-box" draggable="true" @mousedown="handleBusinessComponentMouseDown('affairsTopic')" @mouseup="handleBusinessComponentMouseUp('affairsTopic')" @dragstart="(e) => handleBusinessComponentDragStart(e, 'affairsTopic')">
            <svg overflow="visible" width="20" height="20" viewBox="0 0 24 24">
              <path d="M4 4h16c1.1 0 2 .9 2 2v12c0 1.1-.9 2-2 2H4c-1.1 0-2-.9-2-2V6c0-1.1.9-2 2-2z" fill="none" stroke="#409eff" stroke-width="2"/>
              <polyline points="22 6 12 13 2 6" fill="none" stroke="#409eff" stroke-width="2"/>
            </svg>
            <div class="mt-5px">办事专题</div>
          </div>
        </el-col>
        <el-col :span="8">
          <div class="item-box" draggable="true" @mousedown="handleBusinessComponentMouseDown('newFlow')" @mouseup="handleBusinessComponentMouseUp('newFlow')" @dragstart="(e) => handleBusinessComponentDragStart(e, 'newFlow')">
            <svg overflow="visible" width="20" height="20" viewBox="0 0 24 24">
              <path d="M9 11l3 3L22 4" fill="none" stroke="#67c23a" stroke-width="2"/>
              <path d="M21 12v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11" fill="none" stroke="#67c23a" stroke-width="2"/>
            </svg>
            <div class="mt-5px">新建流程2</div>
          </div>
        </el-col>
        <el-col :span="8">
          <div class="item-box" draggable="true" @mousedown="handleBusinessComponentMouseDown('affairsPlatformNav')" @mouseup="handleBusinessComponentMouseUp('affairsPlatformNav')" @dragstart="(e) => handleBusinessComponentDragStart(e, 'affairsPlatformNav')">
            <svg overflow="visible" width="20" height="20" viewBox="0 0 24 24">
              <path d="M3 9l9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z" fill="none" stroke="#e6a23c" stroke-width="2"/>
              <polyline points="9 22 9 12 15 12 15 22" fill="none" stroke="#e6a23c" stroke-width="2"/>
            </svg>
            <div class="mt-5px">平台导航</div>
          </div>
        </el-col>
        <!-- 20260822-工作台卡片业务组件（/wecom/workbench 8 张卡片） -->
        <el-col :span="8">
          <div class="item-box" draggable="true" @mousedown="handleBusinessComponentMouseDown('carouselBanner')" @mouseup="handleBusinessComponentMouseUp('carouselBanner')" @dragstart="(e) => handleBusinessComponentDragStart(e, 'carouselBanner')">
            <svg overflow="visible" width="20" height="20" viewBox="0 0 24 24">
              <rect x="2" y="3" width="20" height="14" rx="2" ry="2" fill="none" stroke="#409eff" stroke-width="2"/>
              <line x1="8" y1="21" x2="16" y2="21" stroke="#409eff" stroke-width="2"/>
              <line x1="12" y1="17" x2="12" y2="21" stroke="#409eff" stroke-width="2"/>
              <rect x="6" y="6" width="12" height="8" rx="1" fill="#409eff" opacity="0.25"/>
            </svg>
            <div class="mt-5px">轮播横幅</div>
          </div>
        </el-col>
        <el-col :span="8">
          <div class="item-box" draggable="true" @mousedown="handleBusinessComponentMouseDown('solidBanner')" @mouseup="handleBusinessComponentMouseUp('solidBanner')" @dragstart="(e) => handleBusinessComponentDragStart(e, 'solidBanner')">
            <svg overflow="visible" width="20" height="20" viewBox="0 0 24 24">
              <rect x="3" y="4" width="18" height="16" rx="2" fill="none" stroke="#0e42d2" stroke-width="2"/>
              <rect x="5" y="7" width="12" height="3" rx="1" fill="#0e42d2" opacity="0.4"/>
              <rect x="5" y="12" width="4" height="2" fill="#0e42d2"/>
            </svg>
            <div class="mt-5px">纯色横幅</div>
          </div>
        </el-col>
        <el-col :span="8">
          <div class="item-box" draggable="true" @mousedown="handleBusinessComponentMouseDown('dynamicData')" @mouseup="handleBusinessComponentMouseUp('dynamicData')" @dragstart="(e) => handleBusinessComponentDragStart(e, 'dynamicData')">
            <svg overflow="visible" width="20" height="20" viewBox="0 0 24 24">
              <rect x="3" y="4" width="4" height="16" rx="1" fill="none" stroke="#67c23a" stroke-width="2"/>
              <rect x="10" y="4" width="4" height="16" rx="1" fill="none" stroke="#67c23a" stroke-width="2"/>
              <rect x="17" y="4" width="4" height="16" rx="1" fill="none" stroke="#67c23a" stroke-width="2"/>
            </svg>
            <div class="mt-5px">动态数据</div>
          </div>
        </el-col>
        <el-col :span="8">
          <div class="item-box" draggable="true" @mousedown="handleBusinessComponentMouseDown('todoData')" @mouseup="handleBusinessComponentMouseUp('todoData')" @dragstart="(e) => handleBusinessComponentDragStart(e, 'todoData')">
            <svg overflow="visible" width="20" height="20" viewBox="0 0 24 24">
              <path d="M9 11l3 3L22 4" fill="none" stroke="#e6a23c" stroke-width="2"/>
              <path d="M21 12v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11" fill="none" stroke="#e6a23c" stroke-width="2"/>
            </svg>
            <div class="mt-5px">待办数据</div>
          </div>
        </el-col>
        <el-col :span="8">
          <div class="item-box" draggable="true" @mousedown="handleBusinessComponentMouseDown('noticeColumn')" @mouseup="handleBusinessComponentMouseUp('noticeColumn')" @dragstart="(e) => handleBusinessComponentDragStart(e, 'noticeColumn')">
            <svg overflow="visible" width="20" height="20" viewBox="0 0 24 24">
              <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" fill="none" stroke="#909399" stroke-width="2"/>
              <polyline points="14 2 14 8 20 8" fill="none" stroke="#909399" stroke-width="2"/>
              <line x1="8" y1="12" x2="16" y2="12" stroke="#909399" stroke-width="2"/>
              <line x1="8" y1="16" x2="16" y2="16" stroke="#909399" stroke-width="2"/>
            </svg>
            <div class="mt-5px">信息栏目</div>
          </div>
        </el-col>
        <el-col :span="8">
          <div class="item-box" draggable="true" @mousedown="handleBusinessComponentMouseDown('quickEntry')" @mouseup="handleBusinessComponentMouseUp('quickEntry')" @dragstart="(e) => handleBusinessComponentDragStart(e, 'quickEntry')">
            <svg overflow="visible" width="20" height="20" viewBox="0 0 24 24">
              <rect x="3" y="3" width="7" height="7" rx="1" fill="none" stroke="#409eff" stroke-width="2"/>
              <rect x="14" y="3" width="7" height="7" rx="1" fill="none" stroke="#409eff" stroke-width="2"/>
              <rect x="3" y="14" width="7" height="7" rx="1" fill="none" stroke="#409eff" stroke-width="2"/>
              <rect x="14" y="14" width="7" height="7" rx="1" fill="none" stroke="#409eff" stroke-width="2"/>
            </svg>
            <div class="mt-5px">常用入口</div>
          </div>
        </el-col>
        <el-col :span="8">
          <div class="item-box" draggable="true" @mousedown="handleBusinessComponentMouseDown('systemApps')" @mouseup="handleBusinessComponentMouseUp('systemApps')" @dragstart="(e) => handleBusinessComponentDragStart(e, 'systemApps')">
            <svg overflow="visible" width="20" height="20" viewBox="0 0 24 24">
              <rect x="3" y="3" width="7" height="7" rx="1" fill="none" stroke="#67c23a" stroke-width="2"/>
              <rect x="14" y="3" width="7" height="7" rx="1" fill="none" stroke="#67c23a" stroke-width="2"/>
              <rect x="3" y="14" width="7" height="7" rx="1" fill="none" stroke="#67c23a" stroke-width="2"/>
              <rect x="14" y="14" width="7" height="7" rx="1" fill="none" stroke="#67c23a" stroke-width="2"/>
            </svg>
            <div class="mt-5px">系统应用</div>
          </div>
        </el-col>
        <el-col :span="8">
          <div class="item-box" draggable="true" @mousedown="handleBusinessComponentMouseDown('commonMaterials')" @mouseup="handleBusinessComponentMouseUp('commonMaterials')" @dragstart="(e) => handleBusinessComponentDragStart(e, 'commonMaterials')">
            <svg overflow="visible" width="20" height="20" viewBox="0 0 24 24">
              <path d="M22 19a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5l2 3h9a2 2 0 0 1 2 2z" fill="none" stroke="#e6a23c" stroke-width="2"/>
              <line x1="3" y1="10" x2="21" y2="10" stroke="#e6a23c" stroke-width="2"/>
            </svg>
            <div class="mt-5px">常用资料</div>
          </div>
        </el-col>
      </el-row>
    </div>
    <div class="edit-section">
      <div class="font-bold text-lg mb-6px">{{ $t('message.module') }}</div>
      <el-row :gutter="10" class="mt-10">
        <el-col :span="8">
          <div
            class="item-box"
            role="button"
            tabindex="0"
            @click="createBarElement"
            @keydown.enter.prevent="$event.currentTarget?.click()"
            @keydown.space.prevent="$event.currentTarget?.click()"
            draggable="true"
            @dragstart="(e) => handleBarCodeDragStart(e)"
          >
            <IconPayCodeTwo class="icon-font" />
            <div class="mt-5px">{{ $t("message.barCode") }}</div>
          </div>
        </el-col>
        <el-col :span="8">
          <div
            class="item-box"
            role="button"
            tabindex="0"
            @click="createQRElement('A1')"
            @keydown.enter.prevent="$event.currentTarget?.click()"
            @keydown.space.prevent="$event.currentTarget?.click()"
            draggable="true"
            @dragstart="(e) => handleQRCodeDragStart(e, 'A1')"
          >
            <IconTwoDimensionalCodeTwo class="icon-font" />
            <div class="mt-5px">{{ $t("message.QRCode") }}</div>
          </div>
        </el-col>
        <el-col :span="8">
          <div
            class="item-box"
            role="button"
            tabindex="0"
            @click="openUpload"
            @keydown.enter.prevent="$event.currentTarget?.click()"
            @keydown.space.prevent="$event.currentTarget?.click()"
            draggable="true"
            @dragstart="(e) => handleAIImageDragStart(e)"
          >
            <IconMagicWand class="icon-font" />
            <div class="mt-5px">{{ $t("message.AICutoutImage") }}</div>
          </div>
        </el-col>
      </el-row>
    </div>
    <!-- 20260422-新增系统业务组件 -->
    <div class="edit-section">
      <div class="font-bold text-lg mb-6px">系统</div>
      <el-row :gutter="10" class="mt-10">
        <!-- 办事大厅 -->
        <el-col :span="8">
          <div
            class="item-box"
            draggable="true"
            @mousedown="handleBusinessComponentMouseDown('serviceHall')"
            @mouseup="handleBusinessComponentMouseUp('serviceHall')"
            @dragstart="(e) => handleBusinessComponentDragStart(e, 'serviceHall')"
          >
            <svg overflow="visible" width="20" height="20" viewBox="0 0 24 24">
              <path d="M12 2L2 7l10 5 10-5-10-5z" fill="none" stroke="#1890ff" stroke-width="2"/>
              <path d="M2 17l10 5 10-5" fill="none" stroke="#1890ff" stroke-width="2"/>
              <path d="M2 12l10 5 10-5" fill="none" stroke="#1890ff" stroke-width="2"/>
              <circle cx="12" cy="12" r="2" fill="#1890ff"/>
            </svg>
            <div class="mt-5px">办事大厅</div>
          </div>
        </el-col>
        <!-- 招标采购 -->
        <el-col :span="8">
          <div
            class="item-box"
            draggable="true"
            @mousedown="handleBusinessComponentMouseDown('procurement')"
            @mouseup="handleBusinessComponentMouseUp('procurement')"
            @dragstart="(e) => handleBusinessComponentDragStart(e, 'procurement')"
          >
            <svg overflow="visible" width="20" height="20" viewBox="0 0 24 24">
              <path d="M6 2L3 6v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6l-3-4z" fill="none" stroke="#e6a23c" stroke-width="2"/>
              <line x1="3" y1="6" x2="21" y2="6" stroke="#e6a23c" stroke-width="2"/>
              <path d="M16 10a4 4 0 0 1-8 0" fill="none" stroke="#e6a23c" stroke-width="2"/>
            </svg>
            <div class="mt-5px">招标采购</div>
          </div>
        </el-col>
        <!-- 自助大厅 -->
        <el-col :span="8">
          <div
            class="item-box"
            draggable="true"
            @mousedown="handleBusinessComponentMouseDown('employeeService')"
            @mouseup="handleBusinessComponentMouseUp('employeeService')"
            @dragstart="(e) => handleBusinessComponentDragStart(e, 'employeeService')"
          >
            <svg overflow="visible" width="20" height="20" viewBox="0 0 24 24">
              <rect x="3" y="3" width="18" height="18" rx="2" fill="none" stroke="#165DFF" stroke-width="2"/>
              <path d="M3 9h18M9 21V9" stroke="#165DFF" stroke-width="2"/>
            </svg>
            <div class="mt-5px">自助大厅</div>
          </div>
        </el-col>
        <!-- 应用工作台 -->
        <el-col :span="8">
          <div
            class="item-box"
            draggable="true"
            @mousedown="handleBusinessComponentMouseDown('appWorkbench')"
            @mouseup="handleBusinessComponentMouseUp('appWorkbench')"
            @dragstart="(e) => handleBusinessComponentDragStart(e, 'appWorkbench')"
          >
            <svg overflow="visible" width="20" height="20" viewBox="0 0 24 24">
              <rect x="3" y="3" width="7" height="7" rx="1" fill="none" stroke="#2D5BFF" stroke-width="2"/>
              <rect x="14" y="3" width="7" height="7" rx="1" fill="none" stroke="#2D5BFF" stroke-width="2"/>
              <rect x="14" y="14" width="7" height="7" rx="1" fill="none" stroke="#2D5BFF" stroke-width="2"/>
              <rect x="3" y="14" width="7" height="7" rx="1" fill="none" stroke="#2D5BFF" stroke-width="2"/>
            </svg>
            <div class="mt-5px">应用工作台</div>
          </div>
        </el-col>
        <!-- 帮助中心 -->
        <el-col :span="8">
          <div
            class="item-box"
            draggable="true"
            @mousedown="handleBusinessComponentMouseDown('helpCenter')"
            @mouseup="handleBusinessComponentMouseUp('helpCenter')"
            @dragstart="(e) => handleBusinessComponentDragStart(e, 'helpCenter')"
          >
            <svg overflow="visible" width="20" height="20" viewBox="0 0 24 24">
              <circle cx="12" cy="12" r="10" fill="none" stroke="#165DFF" stroke-width="2"/>
              <path d="M9.09 9a3 3 0 0 1 5.83 1c0 2-3 3-3 3" fill="none" stroke="#165DFF" stroke-width="2"/>
              <line x1="12" y1="17" x2="12.01" y2="17" stroke="#165DFF" stroke-width="2"/>
            </svg>
            <div class="mt-5px">帮助中心</div>
          </div>
        </el-col>
        <!-- 项目管理 -->
        <el-col :span="8">
          <div
            class="item-box"
            draggable="true"
            @mousedown="handleBusinessComponentMouseDown('projectManage')"
            @mouseup="handleBusinessComponentMouseUp('projectManage')"
            @dragstart="(e) => handleBusinessComponentDragStart(e, 'projectManage')"
          >
            <svg overflow="visible" width="20" height="20" viewBox="0 0 24 24">
              <path d="M22 19a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5l2 3h9a2 2 0 0 1 2 2z" fill="none" stroke="#2196F3" stroke-width="2"/>
            </svg>
            <div class="mt-5px">项目管理</div>
          </div>
        </el-col>
        <!-- 合同管理 -->
        <el-col :span="8">
          <div
            class="item-box"
            draggable="true"
            @mousedown="handleBusinessComponentMouseDown('contractManage')"
            @mouseup="handleBusinessComponentMouseUp('contractManage')"
            @dragstart="(e) => handleBusinessComponentDragStart(e, 'contractManage')"
          >
            <svg overflow="visible" width="20" height="20" viewBox="0 0 24 24">
              <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" fill="none" stroke="#00B42A" stroke-width="2"/>
              <polyline points="14 2 14 8 20 8" fill="none" stroke="#00B42A" stroke-width="2"/>
              <line x1="16" y1="13" x2="8" y2="13" stroke="#00B42A" stroke-width="2"/>
              <line x1="16" y1="17" x2="8" y2="17" stroke="#00B42A" stroke-width="2"/>
              <polyline points="10 9 9 9 8 9" stroke="#00B42A" stroke-width="2"/>
            </svg>
            <div class="mt-5px">合同管理</div>
          </div>
        </el-col>
        <!-- 人事系统 -->
        <el-col :span="8">
          <div
            class="item-box"
            draggable="true"
            @mousedown="handleBusinessComponentMouseDown('hrManage')"
            @mouseup="handleBusinessComponentMouseUp('hrManage')"
            @dragstart="(e) => handleBusinessComponentDragStart(e, 'hrManage')"
          >
            <svg overflow="visible" width="20" height="20" viewBox="0 0 24 24">
              <path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2" fill="none" stroke="#722ed1" stroke-width="2"/>
              <circle cx="9" cy="7" r="4" fill="none" stroke="#722ed1" stroke-width="2"/>
              <path d="M23 21v-2a4 4 0 0 0-3-3.87" fill="none" stroke="#722ed1" stroke-width="2"/>
              <path d="M16 3.13a4 4 0 0 1 0 7.75" fill="none" stroke="#722ed1" stroke-width="2"/>
            </svg>
            <div class="mt-5px">人事系统</div>
          </div>
        </el-col>
        <!-- 应用中心 -->
        <el-col :span="8">
          <div
            class="item-box"
            draggable="true"
            @mousedown="handleBusinessComponentMouseDown('appCenter')"
            @mouseup="handleBusinessComponentMouseUp('appCenter')"
            @dragstart="(e) => handleBusinessComponentDragStart(e, 'appCenter')"
          >
            <svg overflow="visible" width="20" height="20" viewBox="0 0 24 24">
              <rect x="3" y="3" width="7" height="7" rx="1" fill="none" stroke="#2D5BFF" stroke-width="2"/>
              <rect x="14" y="3" width="7" height="7" rx="1" fill="none" stroke="#2D5BFF" stroke-width="2"/>
              <rect x="14" y="14" width="7" height="7" rx="1" fill="none" stroke="#2D5BFF" stroke-width="2"/>
              <rect x="3" y="14" width="7" height="7" rx="1" fill="none" stroke="#2D5BFF" stroke-width="2"/>
            </svg>
            <div class="mt-5px">应用中心</div>
          </div>
        </el-col>
        <!-- 主页模板 -->
        <el-col :span="8">
          <div
            class="item-box"
            draggable="true"
            @mousedown="handleBusinessComponentMouseDown('homeTemplate')"
            @mouseup="handleBusinessComponentMouseUp('homeTemplate')"
            @dragstart="(e) => handleBusinessComponentDragStart(e, 'homeTemplate')"
          >
            <svg overflow="visible" width="20" height="20" viewBox="0 0 24 24">
              <path d="M3 9l9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z" fill="none" stroke="#165DFF" stroke-width="2"/>
              <polyline points="9 22 9 12 15 12 15 22" fill="none" stroke="#165DFF" stroke-width="2"/>
            </svg>
            <div class="mt-5px">主页模板</div>
          </div>
        </el-col>
        <!-- 登录页面 -->
        <el-col :span="8">
          <div
            class="item-box"
            draggable="true"
            @mousedown="handleBusinessComponentMouseDown('loginPage')"
            @mouseup="handleBusinessComponentMouseUp('loginPage')"
            @dragstart="(e) => handleBusinessComponentDragStart(e, 'loginPage')"
          >
            <svg overflow="visible" width="20" height="20" viewBox="0 0 24 24">
              <path d="M15 3h4a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2h-4" fill="none" stroke="#1890ff" stroke-width="2"/>
              <polyline points="10 17 15 12 10 7" fill="none" stroke="#1890ff" stroke-width="2"/>
              <line x1="15" y1="12" x2="3" y2="12" fill="none" stroke="#1890ff" stroke-width="2"/>
            </svg>
            <div class="mt-5px">登录页面</div>
          </div>
        </el-col>
        <!-- 培训平台 -->
        <el-col :span="8">
          <div
            class="item-box"
            draggable="true"
            @mousedown="handleBusinessComponentMouseDown('trainingPlatform')"
            @mouseup="handleBusinessComponentMouseUp('trainingPlatform')"
            @dragstart="(e) => handleBusinessComponentDragStart(e, 'trainingPlatform')"
          >
            <svg overflow="visible" width="20" height="20" viewBox="0 0 24 24">
              <path d="M2 3h6a4 4 0 0 1 4 4v14a3 3 0 0 0-3-3H2z" fill="none" stroke="#3b82f6" stroke-width="2"/>
              <path d="M22 3h-6a4 4 0 0 0-4 4v14a3 3 0 0 1 3-3h7z" fill="none" stroke="#3b82f6" stroke-width="2"/>
            </svg>
            <div class="mt-5px">培训平台</div>
          </div>
        </el-col>
      </el-row>
    </div>
    <ImageMatting :visible="dialogVisible" @close="closeUpload" />
  </div>
</template>

<script lang="ts" setup>
import { ref } from "vue";
import { ShapePathFormulasKeys, PathListItem } from "@/views/design/types/elements";
import { ElMessage, genFileId, UploadInstance, UploadProps, UploadRawFile } from "element-plus"
import { encodeData, renderer25D, rendererRect, rendererRound, rendererRandRound, rendererDSJ, rendererRandRect, rendererImage, rendererCircle, rendererLine, rendererLine2, rendererFuncA, rendererFuncB, CodeOption } from "beautify-qrcode";
import { PathPoolItem } from '@/views/design/types/elements'
import { QRCodeType, Template } from "@/views/design/types/canvas";
import { getImageDataURL, getImageText } from "@/views/design/utils/image";
import { LinePoolItems, LinePoolItem } from "@/views/design/configs/lines";
import { loadSVGFromString } from 'fabric'
import { uploadFile } from '@/views/design/api/file'
import useCanvasScale from '@/views/design/hooks/useCanvasScale'
import useHandleCreate from '@/views/design/hooks/useHandleCreate'
import useHandleTemplate from '@/views/design/hooks/useHandleTemplate'
import JsBarCode from "jsbarcode";
import useI18n from "@/views/design/hooks/useI18n";
import useCanvas from "@/views/design/views/Canvas/useCanvas";

const { t } = useI18n();
const { addTemplate } = useHandleTemplate()
const { setCanvasTransform } = useCanvasScale()
const { 
  createQRCodeElement, 
  createBarCodeElement, 
  createImageElement, 
  createTextElement, 
  createPathElement, 
  createLineElement, 
  createArcTextElement, 
  createVerticalTextElement, 
  createVideoElement,
  createBusinessContainerElement,
  createBusinessComponentElement,
  createShapeElement
} = useHandleCreate();
const codeContent = ref<string>(window.location.href);
const codeSpace = ref<boolean>(true);
const codeError = ref<number>(0);
const uploadRef = ref<UploadInstance>()
const dialogVisible = ref(false);
const isDragging = ref(false); // 拖拽标记
const generateQRCodeMap = {
  A1: rendererRect,
  A2: rendererRound,
  A3: rendererRandRound,
  SP1: rendererDSJ,
  SP2: rendererRandRect,
  SP3: rendererCircle,
  B1: renderer25D,
  C1: rendererImage,
  A_a1: rendererLine,
  A_a2: rendererLine2,
  A_b1: rendererFuncA,
  A_b2: rendererFuncB,
};
const fileAccept = ref(".pdf,.psd,.cdr,.ai,.svg,.jpg,.jpeg,.png,.webp,.json,.mp4");
const uploading = ref(false);
const PathShapeLibs: PathPoolItem[] = [
  {
    viewBox: [200, 200],
    path: "M 0 0 L 200 0 L 200 200 L 0 200 Z",
  },
  {
    viewBox: [200, 200],
    path: "M 100 0 L 0 200 L 200 200 L 100 0 Z",
    pathFormula: ShapePathFormulasKeys.TRIANGLE,
  },
  {
    viewBox: [200, 200],
    path: "M 100 0 A 50 50 0 1 1 100 200 A 50 50 0 1 1 100 0 Z",
  },
];

// 获取qrcode
const getEncodeData = (width = 118, height = 118) => {
  const codeOption: CodeOption = {
    text: codeContent.value,
    width,
    height,
    correctLevel: codeError.value,
    isSpace: codeSpace.value,
  };
  return encodeData(codeOption);
};

const createBarElement = () => {
  const codeOption: JsBarCode.BaseOptions = {
    format: "pharmacode",
    lineColor: "#0aa",
    width: 4,
    height: 40,
    displayValue: false,
  };
  JsBarCode("#barcode", "1234", codeOption);
  const barcode = document.getElementById("barcode");
  if (!barcode) return;
  const s = new XMLSerializer().serializeToString(barcode);
  const src = `data:image/svg+xml;base64,` + btoa(s);
  createBarCodeElement(src, "1234", codeOption);
};

const createQRElement = (style: QRCodeType) => {
  const src = `data:image/svg+xml;base64,` + btoa(generateQRCodeMap[style](getEncodeData(118, 118)));
  const codeOption = {
    codeStyle: style,
    codeSpace: codeSpace.value,
    codeError: codeError.value,
  };
  createQRCodeElement(src, codeOption, codeContent.value);
};

const openUpload = () => {
  dialogVisible.value = true;
};

const closeUpload = () => {
  dialogVisible.value = false;
};

// 上传文件
const uploadHandle = async (option: any) => {
  const [canvas] = useCanvas();
  const filename = option.file.name;
  const fileSuffix = filename.split(".").pop();
  if (!fileAccept.value.split(",").includes(`.${fileSuffix}`)) return;
  if (fileSuffix === "svg") {
    const dataText = await getImageText(option.file);
    const content = await loadSVGFromString(dataText);
    canvas.add(...content.objects as any);
    canvas.renderAll();
  }
  if (fileSuffix === "json") {
    const dataText = await getImageText(option.file);
    const template = JSON.parse(dataText);
    addTemplate(template);
  }
  if (["jpg", "jpeg", "png", "webp"].includes(fileSuffix)) {
    const dataURL = await getImageDataURL(option.file);
    createImageElement(dataURL);
  }
  if (['mp4'].includes(fileSuffix)) {
    const dataURL = URL.createObjectURL(option.file)
    createVideoElement(dataURL)
  }
  //   uploading.value = true
  const res = await uploadFile(option.file, fileSuffix);
  uploading.value = false;
  if (res && res.data.code === 200) {
    const template = res.data.data as Template;
    if (!template) return;
    await addTemplate(template);
    setCanvasTransform();
  }
};

const handleExceed: UploadProps["onExceed"] = (files: File[]) => {
  uploadRef.value!.clearFiles();
  const file = files[0] as UploadRawFile;
  file.uid = genFileId();
  uploadRef.value!.handleStart(file);
};

// 添加标题文字
const drawText = (fontSize: number, textStyle: "transverse" | "direction" = "transverse", textHollow = false) => {
  createTextElement(fontSize, textStyle, textHollow);
};

// 添加环形文字
const drawArcText = () => {
  createArcTextElement(36)
}

const drawVerticalText = (fontSize: number) => {
  createVerticalTextElement(fontSize)
}

// 添加形状
const drawPath = (shape: PathPoolItem, index?: number) => {
  // 如果是矩形（第一个形状），使用 Rect 类型以支持圆角
  if (index === 0 || shape.path === "M 0 0 L 200 0 L 200 200 L 0 200 Z") {
    createShapeElement('rect');
  } else {
    createPathElement(shape.path);
  }
};

// 添加线条
const drawLine = (line: LinePoolItem) => {
  const strokeDashArray: [number, number] | undefined = line.style === "dashed" ? [6, 6] : undefined;
  createLineElement(line.data, line.points[0], line.points[1], strokeDashArray);
};

// 形状拖拽开始
const handleShapeDragStart = (e: DragEvent, shape: PathPoolItem) => {
  if (!e.dataTransfer) return
  isDragging.value = true; // 设置拖拽标记
  e.dataTransfer.effectAllowed = 'copy'
  e.dataTransfer.setData('application/json', JSON.stringify({
    type: 'path',
    data: shape
  }))
}

// 鼠标按下
const handleShapeMouseDown = () => {
  isDragging.value = false; // 重置拖拽标记
}

// 鼠标松开
const handleShapeMouseUp = (shape: PathPoolItem, index: number) => {
  // 只有在非拖拽状态下才创建元素（即点击）
  if (!isDragging.value) {
    drawPath(shape, index);
  } else {
    // 延迟重置拖拽标记
    setTimeout(() => {
      isDragging.value = false;
    }, 100);
  }
}

// 线条拖拽开始
const handleLineDragStart = (e: DragEvent, line: LinePoolItem) => {
  if (!e.dataTransfer) return
  e.dataTransfer.effectAllowed = 'copy'
  e.dataTransfer.setData('application/json', JSON.stringify({
    type: 'line',
    data: line
  }))
}

// 文字拖拽开始
const handleTextDragStart = (e: DragEvent, fontSize: number, textStyle: 'transverse' | 'direction' = 'transverse', textHollow = false) => {
  if (!e.dataTransfer) return
  e.dataTransfer.effectAllowed = 'copy'
  e.dataTransfer.setData('application/json', JSON.stringify({
    type: 'text',
    data: { fontSize, textStyle, textHollow }
  }))
}

// 环形文字拖拽开始
const handleArcTextDragStart = (e: DragEvent) => {
  if (!e.dataTransfer) return
  e.dataTransfer.effectAllowed = 'copy'
  e.dataTransfer.setData('application/json', JSON.stringify({
    type: 'arcText',
    data: { fontSize: 36 }
  }))
}

// 条形码拖拽开始
const handleBarCodeDragStart = (e: DragEvent) => {
  if (!e.dataTransfer) return
  e.dataTransfer.effectAllowed = 'copy'
  e.dataTransfer.setData('application/json', JSON.stringify({
    type: 'barcode',
    data: { content: codeContent.value }
  }))
}

// 二维码拖拽开始
const handleQRCodeDragStart = (e: DragEvent, type: string) => {
  if (!e.dataTransfer) return
  e.dataTransfer.effectAllowed = 'copy'
  e.dataTransfer.setData('application/json', JSON.stringify({
    type: 'qrcode',
    data: { type, content: codeContent.value }
  }))
}

// AI抠图拖拽开始
const handleAIImageDragStart = (e: DragEvent) => {
  if (!e.dataTransfer) return
  e.dataTransfer.effectAllowed = 'copy'
  e.dataTransfer.setData('application/json', JSON.stringify({
    type: 'aiImage',
    data: {}
  }))
}

// 业务容器拖拽标记
const isBusinessContainerDragging = ref(false)

// 20260422-新增系统业务组件的拖拽标记
const isBusinessComponentDragging = ref<Record<string, boolean>>({
  page: false,
  menu: false,
  carousel: false,
  app: false,
  folder: false,
  articleList: false,
  search: false,
  serviceHall: false,
  procurement: false,
  employeeService: false,
  appWorkbench: false,
  helpCenter: false,
  projectManage: false,
  contractManage: false,
  hrManage: false,
  appCenter: false,
  homeTemplate: false,
  loginPage: false,
  trainingPlatform: false,
  // 20260428-首页面板业务组件
  userInfoOne: false, userInfoTwo: false, userInfoThree: false,
  quickApp: false, quickApp2: false, quickApp3: false, recentApp: false,
  businessPanel: false, processStart: false, flowReport: false,
  comment: false, messagePanel1: false, messagePanel2: false,
  newsPanel: false, newsPanel2: false, noticePanel: false, noticePanel2: false,
  calendar: false, calendar1: false, calendar2: false,
  conferencePanel: false, conferencePanel2: false,
  projectPanel: false, projectPanel2: false,
  taskPanel: false, taskPanel1: false, taskPanel2: false, taskPanel3: false,
  backlogPanel: false, backlogPanel2: false, workGroup: false, keyTask: false,
  fliePanel: false,
  checkIn: false, checkIn2: false, checkIn3: false, checkIn4: false, checkInPanel1: false,
  weather: false, dataSelector: false, tableComponent: false,
  rankingList: false, dataCenter: false, statistical: false,
  slideshow: false, carouselPanel: false,
  // 20260429-思维导图
  mindmap: false,
  addressBook: false, addressBook2: false, addressBook3: false,
  mealPanel: false, dutyManagement: false,
  affairsTopic: false, newFlow: false, affairsPlatformNav: false
})

// 业务容器鼠标按下
const handleBusinessContainerMouseDown = () => {
  isBusinessContainerDragging.value = false
}

// 业务容器鼠标松开（点击创建）
const handleBusinessContainerMouseUp = () => {
  if (!isBusinessContainerDragging.value) {
    createBusinessContainerElement()
  } else {
    setTimeout(() => {
      isBusinessContainerDragging.value = false
    }, 100)
  }
}

// 业务容器拖拽开始
const handleBusinessContainerDragStart = (e: DragEvent) => {
  if (!e.dataTransfer) return
  isBusinessContainerDragging.value = true
  e.dataTransfer.effectAllowed = 'copy'
  e.dataTransfer.setData('application/json', JSON.stringify({
    type: 'businessContainer',
    data: {}
  }))
}

// 20260318-陈伟华-新增7个独立业务组件的鼠标按下处理
const handleBusinessComponentMouseDown = (contentType: string) => {
  isBusinessComponentDragging.value[contentType] = false
}

// 20260318-陈伟华-新增7个独立业务组件的鼠标松开（点击创建）处理
const handleBusinessComponentMouseUp = (contentType: string) => {
  if (!isBusinessComponentDragging.value[contentType]) {
    createBusinessComponentElement(contentType as any)
  } else {
    setTimeout(() => {
      isBusinessComponentDragging.value[contentType] = false
    }, 100)
  }
}

// 20260318-陈伟华-新增7个独立业务组件的拖拽开始处理
const handleBusinessComponentDragStart = (e: DragEvent, contentType: string) => {
  if (!e.dataTransfer) return
  isBusinessComponentDragging.value[contentType] = true
  e.dataTransfer.effectAllowed = 'copy'
  e.dataTransfer.setData('application/json', JSON.stringify({
    type: 'businessComponent',
    data: { contentType }
  }))
}
</script>

<style lang="scss" scoped>
.edit-pool {
  overflow: scroll;
}
.mt-10 {
  margin-top: 10px;
}
.edit-section {
  width: 90%;
  margin: 0px 20px 0px 20px;
  .item-box {
    background-color: #f6f6f6;
    border-radius: 5px;
    padding: 15px 10px;
    display: flex;
    justify-content: center;
    align-items: center;
    cursor: pointer;
    flex-direction: column;
    font-size: 12px;
    margin-bottom: 10px;
    &:hover {
      background-color: #e8eaec;
    }
  }
}
.mt-5px {
  margin-top: 5px;
}
.edit-upload {
  .item-box {
    width: 100%;
  }
}
.code-common {
  width: 100%;
  height: 80px;
  border: 1px solid $borderColor;
  border-radius: 5px;
  margin: 0 20px 20px 20px;
  background: #f6f6f6;
  display: flex;
  cursor: pointer;
}
.code-icon {
  width: 50px;
  display: flex;
  align-items: center;
  justify-content: center;
}
.code-text {
  display: flex;
  justify-content: center;
  flex-direction: column;
}
.font-middle {
  font-size: 12px;
  font-weight: 500;
  color: #31363f;
  line-height: 12px;
  margin: 5px 0;
}
.font-little {
  font-size: 12px;
  font-weight: 400;
  color: #31363f;
  line-height: 12px;
  margin: 5px 0;
}
.icon-font {
  font-size: 20px;
  height: 20px;
}
:deep(.edit-upload .el-upload) {
  width: 100%;
}
</style>
