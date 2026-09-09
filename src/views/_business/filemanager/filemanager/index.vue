<template>
  <!-- .file-page 命名空间用于在 global.css 中精准限定本页面样式，不影响其他 TableSiderLayout 业务页 -->
  <div class="file-page h-full" :style="pageBgStyle">
  <TableSiderLayout sider-title="文件管理">
    <!-- 左侧菜单 -->
    <template #sider>
      <n-menu
        v-model:value="activeMenu"
        :options="menuOptions"
        @update:value="handleMenuSelect"
      />
    </template>

    <!-- 右侧主内容 -->
    <div class="file-content">
      <!-- 工具栏 -->
      <div class="file-toolbar">
        <div class="toolbar-left">
          <!-- 新建文件夹：demo 环境无后端时也保留可见，权限交由后端接口校验 -->
          <n-button
            type="primary"
            @click="handleCreateFolder"
          >
            <template #icon>
              <n-icon aria-hidden="true"><FolderAdd /></n-icon>
            </template>
            新建文件夹
          </n-button>
          <!-- 新建 Office 文档下拉菜单：同上，权限交由后端校验 -->
          <n-dropdown
            @select="handleCreateOffice"
            trigger="click"
            :options="officeOptions"
          >
            <n-button type="primary">
              <template #icon>
                <n-icon aria-hidden="true"><Document /></n-icon>
              </template>
              新建文档
              <template #suffix>
                <n-icon aria-hidden="true"><ArrowDown /></n-icon>
              </template>
            </n-button>
          </n-dropdown>
          <!-- 上传文件：手点 button 触发隐藏 input.click()，绕开 Naive UI n-upload 在
               :custom-request + slot 组合下「点击不触发 input」的偶发问题；
               文件提交走统一的 uploadFile(file, 'filemanager')（见 docs/20260812-统一附件上传使用指南.md） -->
          <n-button type="primary" @click="triggerFilePicker">
            <template #icon>
              <n-icon aria-hidden="true"><Upload /></n-icon>
            </template>
            上传文件
          </n-button>
          <!-- ✅ 20260909-新增：上传任务面板开关按钮 -->
          <n-button
            v-if="uploadTasks.length > 0"
            type="default"
            @click="toggleUploadPanel"
          >
            <template #icon>
              <n-icon aria-hidden="true"><List /></n-icon>
            </template>
            上传任务 ({{ uploadTasks.length }})
          </n-button>
          <!-- 隐藏的多选 file input：通过 button @click 主动调用 .click() 打开系统选择器；
               class="file-picker-input" + global.css 里 display:none !important 双保险防样式复位 -->
          <input
            ref="filePickerInput"
            type="file"
            multiple
            class="file-picker-input"
            @change="onFilePickerChange"
          />
          <!-- ✅ 20260604-已对齐：清空回收站按钮（仅回收站视图） -->
          <n-button
            type="error"
            @click="handleClearRecycle"
            v-if="activeMenu === 'recycle' && fileList.length > 0"
          >
            <template #icon>
              <n-icon aria-hidden="true"><Delete /></n-icon>
            </template>
            清空回收站
          </n-button>
        </div>
        <div class="toolbar-right">
          <!-- ✅ 20260604-已对齐：搜索功能 -->
          <n-input
            v-model:value="searchKeyword"
            placeholder="搜索文件"
            style="width: 200px"
            @keyup.enter="handleSearch"
            clearable
          >
            <template #prefix>
              <n-icon aria-hidden="true"><Search /></n-icon>
            </template>
          </n-input>
          <!-- ✅ 20260604-已对齐：排序功能 -->
          <div class="sort-selector">
            <n-dropdown @select="handleSortChange" trigger="click" :options="sortOptions">
              <span class="sort-trigger">
                <n-icon aria-hidden="true"><Sort /></n-icon>
                {{ currentSortLabel }}
                <n-icon aria-hidden="true"><ArrowDown /></n-icon>
              </span>
            </n-dropdown>
            <!-- 升序/降序切换 -->
            <n-button
              text
              @click="toggleSortOrder"
              :title="sortOrder === 'asc' ? '升序' : '降序'"
            >
              <template #icon>
                <n-icon aria-hidden="true">
                  <Top v-if="sortOrder === 'asc'" />
                  <Bottom v-else />
                </n-icon>
              </template>
            </n-button>
          </div>
          <!-- 视图切换 -->
          <n-button-group style="margin-left: 10px">
            <n-button
              :type="viewMode === 'list' ? 'primary' : 'default'"
              @click="viewMode = 'list'"
            >
              <template #icon>
                <n-icon aria-hidden="true"><List /></n-icon>
              </template>
            </n-button>
            <n-button
              :type="viewMode === 'grid' ? 'primary' : 'default'"
              @click="viewMode = 'grid'"
            >
              <template #icon>
                <n-icon aria-hidden="true"><Grid /></n-icon>
              </template>
            </n-button>
          </n-button-group>
        </div>
      </div>

      <!-- 文件路径导航 -->
      <div class="file-breadcrumb">
        <n-breadcrumb separator="/">
          <template v-for="(item, index) in breadcrumbList" :key="index">
            <n-breadcrumb-item
              v-if="item"
              @click="handleBreadcrumbClick(index)"
            >
              {{ item.name }}
            </n-breadcrumb-item>
          </template>
        </n-breadcrumb>
      </div>

      <!-- ✅ 20260909-新增：文件上传进度显示 -->
      <div v-if="uploadStatus !== 'idle'" class="upload-progress-bar">
        <div class="upload-progress-content">
          <div class="upload-progress-info">
            <n-icon v-if="uploadStatus === 'uploading'" class="is-loading" aria-hidden="true"><Loading /></n-icon>
            <n-icon v-else-if="uploadStatus === 'success'" aria-hidden="true" color="#18a058"><Check /></n-icon>
            <n-icon v-else-if="uploadStatus === 'error'" aria-hidden="true" color="#d03050"><Close /></n-icon>
            <span class="upload-progress-text">{{ uploadMessage }}</span>
            <span v-if="uploadFileName" class="upload-filename">{{ uploadFileName }}</span>
          </div>
          <div v-if="uploadStatus === 'uploading'" class="upload-progress-track">
            <div class="upload-progress-fill" :style="{ width: uploadProgress + '%' }"></div>
          </div>
          <div v-if="uploadStatus !== 'uploading'" class="upload-progress-status">
            <span :class="{ 'status-success': uploadStatus === 'success', 'status-error': uploadStatus === 'error' }">
              {{ uploadStatus === 'success' ? '上传成功' : '上传失败' }}
            </span>
            <n-button text size="small" @click="uploadStatus = 'idle'">关闭</n-button>
          </div>
        </div>
      </div>

      <!-- ✅ 20260909-新增：分片上传任务面板 -->
      <div v-if="showUploadPanel" class="upload-panel">
        <div v-if="uploadTasks.length > 0">
          <div class="upload-panel-header">
            <span class="upload-panel-title">上传任务 ({{ uploadTasks.length }})</span>
            <div class="upload-panel-actions">
              <n-button text size="small" @click="clearCompletedTasks">清理已完成</n-button>
              <n-button text size="small" @click="showUploadPanel = false">关闭</n-button>
            </div>
          </div>
          <div class="upload-task-list">
            <div v-for="task in uploadTasks" :key="task.id" class="upload-task-item">
              <div class="upload-task-info">
                <div class="upload-task-name">{{ task.file.name }}</div>
                <div class="upload-task-meta">
                  <span>{{ formatFileSize(task.file.size) }}</span>
                  <span v-if="task.isDuplicate" class="upload-task-duplicate">秒传</span>
                  <span v-else class="upload-task-chunks">{{ task.uploadedChunks }}/{{ task.totalChunks }} 分片</span>
                  <span v-if="task.speed > 0" class="upload-task-speed">{{ formatFileSize(task.speed) }}/s</span>
                </div>
              </div>
              <div class="upload-task-progress">
                <div class="upload-task-progress-bar">
                  <div class="upload-task-progress-fill" :style="{ width: task.progress + '%' }"></div>
                </div>
                <div class="upload-task-status-text">{{ task.progress }}%</div>
              </div>
              <div class="upload-task-actions">
                <n-button
                  v-if="task.status === 'uploading'"
                  text
                  size="small"
                  @click="pauseUpload(task.id)"
                >
                  暂停
                </n-button>
                <n-button
                  v-if="task.status === 'paused'"
                  text
                  size="small"
                  @click="resumeUpload(task.id)"
                >
                  继续
                </n-button>
                <n-button
                  v-if="task.status === 'pending' || task.status === 'paused' || task.status === 'error'"
                  text
                  size="small"
                  type="error"
                  @click="cancelUpload(task.id)"
                >
                  取消
                </n-button>
                <span v-if="task.status === 'completed'" class="upload-task-completed">完成</span>
                <span v-if="task.status === 'error'" class="upload-task-error">失败</span>
              </div>
            </div>
          </div>
        </div>
        <div v-else class="upload-panel-empty">
          <span>暂无上传任务</span>
        </div>
      </div>

      <!-- 加载状态 -->
      <!-- ✅ 20260604-100%对齐：使用listLoadingFlag加载状态 -->
      <div v-if="listLoadingFlag" class="loading-wrapper">
        <n-icon class="is-loading" aria-hidden="true"><Loading /></n-icon>
        <span>文件加载中...</span>
      </div>

      <!-- 文件列表 -->
      <div v-else class="file-list-container" :class="viewMode" @contextmenu.prevent="handleContainerContextMenu($event)">
        <!-- 列表视图 -->
        <n-data-table
          v-if="viewMode === 'list'"
          :columns="tableColumns"
          :data="sortedFileList"
          :row-key="(row: any) => row.id"
          :row-props="(row: any) => ({ onContextmenu: (e: MouseEvent) => { e.stopPropagation(); e.preventDefault(); handleContextMenu(e, row); } })"
          :row-class-name="() => 'file-table-row'"
          :pagination="false"
        />

        <!-- 网格视图 -->
        <div v-else class="file-grid">
          <div
            v-for="file in sortedFileList"
            :key="file.id"
            class="file-grid-item"
            :class="{ selected: selectedIds.includes(file.id) }"
            @click="handleGridClick(file)"
            @contextmenu="(e: MouseEvent) => { e.stopPropagation(); e.preventDefault(); handleContextMenu(e, file); }"
           role="button" tabindex="0" @keydown.enter.prevent="$event.currentTarget?.click()" @keydown.space.prevent="$event.currentTarget?.click()">
            <div class="file-grid-icon">
              <FileIcons :type="getFileIcon(file)" :size="48" :class="'file-icon-' + file.fileType" />
            </div>
            <div class="file-grid-name">{{ file.fileName }}</div>
            <div class="file-grid-size">{{ formatFileSize(file.fileSize) }}</div>
          </div>
        </div>

        <!-- 空状态 -->
        <n-empty v-if="sortedFileList.length === 0" description="暂无文件" />
      </div>

      <!-- 分页 -->
      <div class="file-pagination" v-if="total > 0">
        <n-pagination
          v-model:page="currentPage"
          v-model:page-size="pageSize"
          :page-count="Math.ceil(total / pageSize)"
          :page-sizes="[20, 50, 100]"
          show-size-picker
          @update:page="handlePageChange"
          @update:page-size="handlePageChange"
        />
      </div>

      <!-- 文件数量统计 -->
      <!-- ✅ 20260604-100%对齐：加载状态和已全部加载提示 -->
      <div class="file-count-info">
        <span v-if="listLoadingFlag">文件加载中...</span>
        <span v-else-if="!!sortedFileList.length">已全部加载，共{{ sortedFileList.length }}项</span>
      </div>

      <!-- ✅ 20260604-已对齐：右键菜单（完整功能） -->
      <div
        v-if="contextMenuVisible"
        ref="contextMenuRef"
        class="context-menu"
        :style="{ left: contextMenuX + 'px', top: contextMenuY + 'px' }"
      >
      <!-- 选中文件时的菜单 -->
      <template v-if="contextMenuFile">
        <!-- 打开 -->
        <div class="context-menu-item" @click="handleOpen(contextMenuFile)">
          <n-icon aria-hidden="true"><FolderOpened /></n-icon>打开
        </div>
        <!-- 下载 -->
        <div class="context-menu-item" @click="handleDownload(contextMenuFile)" v-if="hasDownloadPermission(contextMenuFile)">
          <n-icon aria-hidden="true"><Download /></n-icon>下载
        </div>
        <!-- 复制 -->
        <div class="context-menu-item" @click="handleCopy(contextMenuFile)" v-if="hasEditPermission(contextMenuFile)">
          <n-icon aria-hidden="true"><DocumentCopy /></n-icon>复制
        </div>
        <!-- 剪切 -->
        <div class="context-menu-item" @click="handleCut(contextMenuFile)" v-if="hasEditPermission(contextMenuFile)">
          <n-icon aria-hidden="true"><Scissor /></n-icon>剪切
        </div>
        <!-- 粘贴（有复制/剪切内容时显示） -->
        <!-- ✅ 20260604-100%对齐：使用 fileType === 'dir' 判断文件夹 -->
        <div class="context-menu-item" @click="handlePaste" v-if="clipboardFiles.length > 0 && contextMenuFile?.fileType === 'dir'">
          <n-icon aria-hidden="true"><Document /></n-icon>粘贴
        </div>
        <n-divider style="margin: 4px 0" />
        <!-- 重命名 -->
        <div class="context-menu-item" @click="handleRename(contextMenuFile)" v-if="hasEditPermission(contextMenuFile)">
          <n-icon aria-hidden="true"><Edit /></n-icon>重命名
        </div>
        <!-- ✅ 20260604-已对齐：操作日志 -->
        <div class="context-menu-item" @click="handleShowLog(contextMenuFile)" v-if="hasLogPermission(contextMenuFile)">
          <n-icon aria-hidden="true"><Files /></n-icon>查看日志
        </div>
        <!-- ✅ 20260604-已对齐：设置权限 -->
        <div class="context-menu-item" @click="handleShowAuthority(contextMenuFile)" v-if="hasOwnerPermission(contextMenuFile)">
          <n-icon aria-hidden="true"><Key /></n-icon>设置权限
        </div>
        <!-- 分享 -->
        <div class="context-menu-item" @click="handleShare(contextMenuFile)" v-if="hasEditPermission(contextMenuFile)">
          <n-icon aria-hidden="true"><Share /></n-icon>分享
        </div>
        <!-- ✅ 20260909-共享（只有所有者才能共享） -->
        <div class="context-menu-item" @click="handleShowShareToUser(contextMenuFile)" v-if="hasSharePermission(contextMenuFile)">
          <n-icon aria-hidden="true"><UserFilled /></n-icon>共享
        </div>
        <!-- 移动到 -->
        <div class="context-menu-item" @click="handleMove(contextMenuFile)" v-if="hasEditPermission(contextMenuFile)">
          <n-icon aria-hidden="true"><FolderOpened /></n-icon>移动到
        </div>
        <n-divider style="margin: 4px 0" />
        <!-- 删除 -->
        <div class="context-menu-item" @click="handleDelete(contextMenuFile)" v-if="hasDeletePermission(contextMenuFile)">
          <n-icon aria-hidden="true"><Delete /></n-icon>删除
        </div>
      </template>
      <!-- 空白区域菜单 -->
      <template v-else>
        <!-- 新建文件夹 -->
        <div class="context-menu-item" @click="handleCreateFolder" v-if="hasCreatePermission">
          <n-icon aria-hidden="true"><FolderAdd /></n-icon>新建文件夹
        </div>
        <!-- 粘贴（有复制/剪切内容时显示） -->
        <div class="context-menu-item" @click="handlePasteToCurrent" v-if="clipboardFiles.length > 0">
          <n-icon aria-hidden="true"><Document /></n-icon>粘贴
        </div>
        <!-- 刷新 -->
        <div class="context-menu-item" @click="loadFileList">
          <n-icon aria-hidden="true"><Refresh /></n-icon>刷新
        </div>
      </template>
      <!-- 收藏/取消收藏（仅选中文件时显示） -->
      <template v-if="contextMenuFile">
        <div class="context-menu-item" @click="handleFavorite(contextMenuFile)">
          <n-icon aria-hidden="true"><Star /></n-icon>{{ isFavorite(contextMenuFile?.id) ? '取消收藏' : '收藏' }}
        </div>
        <!-- 常用文件 -->
        <div class="context-menu-item" @click="handleCommonUse(contextMenuFile)">
          <n-icon aria-hidden="true"><Collection /></n-icon>{{ isCommonUse(contextMenuFile?.id) ? '取消常用' : '设为常用' }}
        </div>
        <!-- ✅ 20260604-已对齐：右键菜单-我分享的-取消分享 -->
        <div class="context-menu-item" @click="handleCancelShare(contextMenuFile)" v-if="activeMenu === 'share-my'">
          <n-icon aria-hidden="true"><Share /></n-icon>取消分享
        </div>
        <!-- ✅ 20260604-已对齐：右键菜单-分享给我的-标记已读 -->
        <div class="context-menu-item" @click="handleMarkShareRead(contextMenuFile)" v-if="activeMenu === 'share-to-me' && contextMenuFile?.shareFileType === 'folder'">
          <n-icon aria-hidden="true"><Check /></n-icon>标记已读
        </div>
      </template>
      <n-divider style="margin: 4px 0" />
      <!-- 删除（正常视图） -->
      <div class="context-menu-item" @click="handleDelete(contextMenuFile)" v-if="contextMenuFile?.recycleFlag !== '1' && hasDeletePermission(contextMenuFile)" role="button" tabindex="0" @keydown.enter.prevent="$event.currentTarget?.click()" @keydown.space.prevent="$event.currentTarget?.click()">
        <n-icon aria-hidden="true"><Delete /></n-icon>删除
      </div>
      <!-- ✅ 20260604-已对齐：还原（回收站视图） -->
      <div class="context-menu-item" @click="handleRestore(contextMenuFile)" v-if="contextMenuFile?.recycleFlag === '1'" role="button" tabindex="0" @keydown.enter.prevent="$event.currentTarget?.click()" @keydown.space.prevent="$event.currentTarget?.click()">
        <n-icon aria-hidden="true"><Refresh /></n-icon>还原
      </div>
      <!-- ✅ 20260604-已对齐：彻底删除（回收站视图） -->
      <div class="context-menu-item danger" @click="handlePermanentDelete(contextMenuFile)" v-if="contextMenuFile?.recycleFlag === '1' && hasDeletePermission(contextMenuFile)" role="button" tabindex="0" @keydown.enter.prevent="$event.currentTarget?.click()" @keydown.space.prevent="$event.currentTarget?.click()">
        <n-icon aria-hidden="true"><DeleteFilled /></n-icon>彻底删除
      </div>
    </div>

    <!-- 新建文件夹对话框 -->
    <n-modal v-model:show="createFolderDialogVisible" preset="dialog" title="新建文件夹">
      <n-input v-model:value="newFolderName" placeholder="请输入文件夹名称" @keyup.enter="confirmCreateFolder" />
      <template #action>
        <n-button @click="createFolderDialogVisible = false">取消</n-button>
        <n-button type="primary" @click="confirmCreateFolder">确定</n-button>
      </template>
    </n-modal>

    <!-- ✅ 20260604-已对齐：新建Office文档对话框 -->
    <n-modal v-model:show="createOfficeDialogVisible" preset="dialog" :title="officeDialogTitle">
      <n-form :model="officeForm" label-placement="left" label-width="80px">
        <n-form-item label="文件名">
          <n-input v-model:value="officeForm.fileName" :placeholder="'请输入文件名（不含扩展名）'" />
        </n-form-item>
        <n-form-item label="文件类型">
          <n-tag>{{ officeForm.fileType }}</n-tag>
        </n-form-item>
      </n-form>
      <template #action>
        <n-button @click="createOfficeDialogVisible = false">取消</n-button>
        <n-button type="primary" @click="confirmCreateOffice">创建</n-button>
      </template>
    </n-modal>

    <!-- 重命名对话框 -->
    <n-modal v-model:show="renameDialogVisible" preset="dialog" title="重命名">
      <n-input v-model:value="newFileName" placeholder="请输入新名称" />
      <template #action>
        <n-button @click="renameDialogVisible = false">取消</n-button>
        <n-button type="primary" @click="confirmRename">确定</n-button>
      </template>
    </n-modal>

    <!-- 移动文件对话框 -->
    <n-modal v-model:show="moveDialogVisible" preset="dialog" title="移动到" style="width: 500px;">
      <n-tree
        :data="folderTree"
        :render-label="renderTreeLabel"
        block-line
        expand-on-click
        :default-expanded-keys="[folderTree[0]?.id]"
        @update:selected-keys="handleFolderSelect"
      />
      <template #action>
        <n-button @click="moveDialogVisible = false">取消</n-button>
        <n-button type="primary" @click="confirmMove">确定</n-button>
      </template>
    </n-modal>

    <!-- 复制文件对话框 -->
    <n-modal v-model:show="copyDialogVisible" preset="dialog" title="复制到" style="width: 500px;">
      <n-tree
        :data="folderTree"
        :render-label="renderTreeLabel"
        block-line
        expand-on-click
        :default-expanded-keys="[folderTree[0]?.id]"
        @update:selected-keys="handleFolderSelect"
      />
      <template #action>
        <n-button @click="copyDialogVisible = false">取消</n-button>
        <n-button type="primary" @click="confirmCopy">确定</n-button>
      </template>
    </n-modal>

    <!-- 分享对话框 -->
    <n-modal v-model:show="shareDialogVisible" preset="dialog" title="分享文件" style="width: 500px;">
      <n-form :model="shareForm" label-placement="left" label-width="80px">
        <n-form-item label="分享类型">
          <n-radio-group v-model:value="shareForm.shareType">
            <n-radio value="1">内部分享</n-radio>
            <n-radio value="2">外部分享</n-radio>
          </n-radio-group>
        </n-form-item>
        <n-form-item label="有效期">
          <n-date-picker
            v-model:value="shareForm.expireTime"
            type="datetime"
            placeholder="选择过期时间"
            :is-date-disabled="disabledDate"
            style="width: 100%"
          />
        </n-form-item>
        <n-form-item label="访问密码">
          <n-input v-model:value="shareForm.password" type="password" placeholder="留空则无密码" show-password-on="mousedown" />
        </n-form-item>
        <n-form-item label="下载权限">
          <n-switch v-model:value="shareForm.btnDown" :checked-value="'1'" :unchecked-value="'0'" />
        </n-form-item>
        <n-form-item label="编辑权限">
          <n-switch v-model:value="shareForm.btnEdit" :checked-value="'1'" :unchecked-value="'0'" />
        </n-form-item>
      </n-form>
      <template #action>
        <n-button @click="shareDialogVisible = false">取消</n-button>
        <n-button type="primary" @click="confirmShare">确定分享</n-button>
      </template>
    </n-modal>

    <!-- ✅ 20260604-100%对齐：分享给用户对话框 -->
    <n-modal v-model:show="shareToUserDialogVisible" preset="dialog" title="分享给用户" style="width: 500px;">
      <n-form :model="shareToUserForm" label-placement="left" label-width="80px">
        <n-form-item label="选择用户">
          <n-select
            v-model:value="shareToUserForm.users"
            multiple
            filterable
            placeholder="请选择用户"
            :options="userOptions"
            style="width: 100%"
          />
        </n-form-item>
        <n-form-item label="文件名称">
          <span>{{ shareToUserFile?.fileName || shareToUserFile?.file_name || '-' }}</span>
        </n-form-item>
      </n-form>
      <template #action>
        <n-button @click="shareToUserDialogVisible = false">取消</n-button>
        <n-button type="primary" @click="confirmShareToUser">确定分享</n-button>
      </template>
    </n-modal>

    <!-- ✅ 20260604-已对齐：日志查看抽屉 -->
    <n-drawer
      v-model:show="logDrawerVisible"
      :width="600"
      placement="right"
    >
      <n-drawer-content title="操作日志">
        <template #header>
          <span>操作日志</span>
        </template>
        <div class="log-content" v-if="logLoading">
          <n-spin />
        </div>
        <div class="log-content" v-else>
          <n-data-table
            v-if="logList.length > 0"
            :columns="logTableColumns"
            :data="logList"
            :pagination="false"
            :bordered="true"
          />
          <n-empty v-if="logList.length === 0" description="暂无日志记录" />
        </div>
      </n-drawer-content>
    </n-drawer>

    <!-- ✅ 20260604-100%对齐：权限设置对话框（8个Tab页） -->
    <FileAuthDialog
      v-model:visible="fileAuthDialogVisible"
      :file-id="fileAuthFileId"
      :file-name="fileAuthFileName"
      :file-href="fileAuthFileHref"
      @success="handleFileAuthSuccess"
    />
  </div>
  </TableSiderLayout>
  </div>
</template>

<script setup lang="ts">
// 20260903-方案A：显式命名组件。script setup 匿名组件的 name 会被推断为文件名 "index"，
// 与其他页面全部撞名，KeepAlive 的 include/exclude 按组件名匹配时行为不可控；
// 显式声明后名称稳定唯一，缓存/排除逻辑（如 resetRouteCache）可精准命中本页
defineOptions({
  name: 'FileManager'
});

import { ref, reactive, onMounted, onUnmounted, computed, h, nextTick } from 'vue';
import { NMenu, NButton, NIcon, NInput, NDropdown, NDivider, NDataTable, NEmpty, NPagination, NBreadcrumb, NBreadcrumbItem, NModal, NForm, NFormItem, NTag, NTree, NFormItemRow, NRadioGroup, NRadio, NDatePicker, NSelect, NSwitch, NBadge, NDrawer, NDrawerContent, NSpin, NButtonGroup, useMessage, useDialog, useNotification } from 'naive-ui';

import {
  FolderOpened, Clock, Star, Collection, Delete, FolderAdd, Upload,
  List, Grid, Download, Share, Edit, ArrowDown, DocumentCopy, Scissor,
  Refresh, DeleteFilled, VideoPlay, Document, Picture, Headset, Files, Link,
  Sort, Check, Top, Bottom, Key, Promotion, Loading, Search, Close, UserFilled
} from '@element-plus/icons-vue';
import FileIcons from './components/FileIcons.vue';
// ✅ 20260604-100%对齐：8 Tab权限设置对话框
import FileAuthDialog from './components/FileAuthDialog.vue';
import {
  fileList, fileRoot, fileChildren, fileDetail, createFolder, fileUpload,
  moveToRecycle, restoreFromRecycle, permanentDelete, recycleList,
  moveFile, renameFile, fileFolders,
  fileRecently, fileCommonUse, fileFavorite,
  fileFavoriteAdd, fileFavoriteRemove, fileFavoriteIds,
  fileCommonUseAdd, fileCommonUseRemove, fileCommonUseIds,
  fileShareCreate,
  // ✅ 20260604-已对齐：分享相关API
  fileShareMy, fileShareToMe, fileShareDelete, fileShareRead, fileAuth,
  // ✅ 20260604-新增：日志相关API
  getLogsPage, getLogTypes,
  // ✅ 20260604-100%对齐：旧系统API路径
  fileManagerRoot, fileManagerGetFileInfoById, fileManagerRename,
  fileManagerCreateFile, fileManagerDelToRecycle, fileManagerRecycleList,
  fileManagerRestoreRecycle, fileManagerDeleteRecycle,
  fileManagerGetMeShareFile, fileManagerGetToMeShare,
  fileManagerReadShareDir, fileManagerShareToUser,
  fileManagerGetRecently, fileManagerAddRecently,
  fileManagerGetCommonUse, fileManagerAddCommonUse,
  fileManagerGetCollect, fileManagerAddCollect,
} from '@/service/api/filemanager';
// ✅ 20260604-新增：复制文件和Office文档创建API
import { fetchCopyFile, fetchCreateDoc } from '@/service/api/file';
// ✅ 20260604-新增：用户、角色列表API
import { fetchGetUserList as fetchUserList } from '@/service/api/system/user';
import { fetchGetAllRoleList as fetchRoleList } from '@/service/api/system/role';
// 统一附件上传：复用 personal-setting 提供的 uploadFile（见 docs/20260812-统一附件上传使用指南.md）
import { uploadFile as uploadUnifiedFile } from '@/service/api/system/personal-setting';
// ✅ 20260909-新增：分片上传工具
import { chunkedUploader, type UploadTask } from '@/utils/chunkedUpload';
import TableSiderLayout from '@/components/advanced/table-sider-layout.vue';

// 页面底色：用户设置了系统背景时让位给系统背景，否则亮色保持 #f0f2f5、暗色走主题 token。
// 左右两张白卡（.sider-layout-card / .file-content）不受影响，始终是卡片色。
import { useThemeStore } from '@/store/modules/theme';
const themeStore = useThemeStore();
const pageBgStyle = computed(() => {
  if (themeStore.hasCustomBackground) return undefined;
  return themeStore.darkMode ? undefined : { backgroundColor: '#f0f2f5' };
});

// ✅ 20260604-替换为Naive UI：Message, Dialog, Notification
const message = useMessage();
const dialog = useDialog();
const notification = useNotification();

const activeMenu = ref('all');
const viewMode = ref('list');
const searchKeyword = ref('');
const currentPage = ref(1);
const pageSize = ref(20);
const total = ref(0);
const loading = ref(false);
// ✅ 20260604-100%对齐：加载状态标志（与旧系统一致）
const listLoadingFlag = ref(false);

// ✅ 20260604-100%对齐：选中文件列表（用于批量操作）
const checkedList = ref<any[]>([]);

// ✅ 20260604-已对齐：分享相关状态
const unReadCount = ref(0); // 分享给我的未读数量
const unReadDirList = ref<any[]>([]); // 分享给我的未读文件夹列表

// ✅ 20260604-新增：排序相关状态
const sortField = ref('updateDate'); // updateDate, createDate, fileShowName
const sortOrder = ref<'asc' | 'desc'>('desc'); // asc 升序, desc 降序

// ✅ 20260604-新增：排序标签计算
const currentSortLabel = computed(() => {
  const labels: Record<string, string> = {
    updateDate: '按修改时间',
    createDate: '按创建时间',
    fileShowName: '按名字'
  };
  return labels[sortField.value] || '按修改时间';
});

// ✅ 20260604-新增：权限状态
// currentPageAuth: [read, down, edit, del, create, owner, log]
const currentPageAuth = ref<number[]>([1, 1, 1, 1, 1, 1, 1]);
const fileAuths = ref<Record<number, any>>({}); // 文件ID -> 权限信息

// 权限判断函数（性能优化：统一权限检查逻辑）
const hasCreatePermission = computed(() => {
  return currentPageAuth.value[4] === 1 || currentPageAuth.value[5] === 1;
});

// ✅ 20260909-性能优化：统一的权限检查函数
const checkFilePermission = (file: any, permissionKey: string, fallbackIndex: number) => {
  if (!file) return false;
  const auth = fileAuths.value[file.id];
  if (auth?.owner === '1') return true;
  return auth?.[permissionKey] === '1' || currentPageAuth.value[fallbackIndex] === 1;
};

const hasDownloadPermission = (file: any) => checkFilePermission(file, 'down', 5);
const hasEditPermission = (file: any) => checkFilePermission(file, 'edit', 5);
const hasDeletePermission = (file: any) => checkFilePermission(file, 'del', 5);
const hasLogPermission = (file: any) => checkFilePermission(file, 'logger', 6);
const hasOwnerPermission = (file: any) => checkFilePermission(file, 'owner', 5);
const hasSharePermission = (file: any) => checkFilePermission(file, 'owner', 5);

const fileList = ref<any[]>([]);
const selectedIds = ref<number[]>([]);
const favoriteIds = ref<number[]>([]);
const commonUseIds = ref<number[]>([]);
const currentParentId = ref<number | null>(null);
const breadcrumbList = ref<{ id: number | null; name: string }[]>([{ id: null, name: '全部文件' }]);
const folderTree = ref<any[]>([]);

// ✅ 20260604-新增：剪贴板状态（复制/剪切）
const clipboardFiles = ref<any[]>([]);
const clipboardType = ref<'copy' | 'cut'>('copy');

// ✅ 20260604-新增：日志相关状态
const logDrawerVisible = ref(false);
const logLoading = ref(false);
const logList = ref<any[]>([]);
const logTypes = ref<Record<number, string>>({});

// ✅ 20260604-新增：分享给用户对话框状态
const userList = ref<any[]>([]);

// ✅ 20260604-新增：角色列表（用于权限设置）
const roleList = ref<any[]>([]);

// ✅ 20260604-100%对齐：权限设置相关状态（8个Tab对话框）
const fileAuthDialogVisible = ref(false);
const fileAuthFileId = ref<number | null>(null);
const fileAuthFileName = ref('');
const fileAuthFileHref = ref('');

// ✅ 20260604-新增：新建Office文档状态
const createOfficeDialogVisible = ref(false);
const officeDialogTitle = ref('新建文档');
const officeForm = reactive({
  fileName: '',
  fileType: '' as 'docx' | 'xlsx' | 'pptx' | ''
});

// ✅ 20260909-新增：文件上传进度和状态管理
const uploadProgress = ref(0); // 当前进度百分比
const uploadStatus = ref<'idle' | 'uploading' | 'success' | 'error'>('idle'); // 上传状态
const uploadMessage = ref(''); // 上传状态消息
const uploadFileName = ref(''); // 当前上传的文件名

// ✅ 20260909-新增：分片上传任务管理
const uploadTasks = ref<UploadTask[]>([]); // 上传任务列表
const showUploadPanel = ref(true); // 是否显示上传面板（默认显示）

// 右键菜单
const contextMenuVisible = ref(false);
const contextMenuX = ref(0);
const contextMenuY = ref(0);
const contextMenuFile = ref<any>(null);
const contextMenuRef = ref<HTMLElement | null>(null);

// 对话框
const createFolderDialogVisible = ref(false);
const newFolderName = ref('');
const renameDialogVisible = ref(false);
const newFileName = ref('');
const moveDialogVisible = ref(false);
const copyDialogVisible = ref(false);
const targetFolderId = ref<number | null>(null);
const shareDialogVisible = ref(false);
const shareForm = reactive({
  shareType: '1',
  expireTime: null as Date | null,
  password: '',
  btnDown: '1',
  btnEdit: '0',
});
const shareFile = ref<any>(null);

// ✅ 20260604-100%对齐：分享给用户相关状态
const shareToUserDialogVisible = ref(false);
const shareToUserForm = reactive({
  users: [] as number[]
});
const shareToUserFile = ref<any>(null);

// 统一附件上传：调用 uploadFile(file, 'filemanager') 走后端统一上传端点，
// 上传完成后用返回的 fileHref 关联到当前目录（根目录允许父级为空）。
// 抽出 FILE_MANAGER_UPLOAD_MODULE 常量便于在其它位置复用同一模块标识。
const FILE_MANAGER_UPLOAD_MODULE = 'filemanager';

// ✅ 20260604-替换为Naive UI：菜单选项
const menuOptions = computed(() => [
  {
    label: '全部文件',
    key: 'all',
    icon: () => h(NIcon, null, { default: () => h(FolderOpened) })
  },
  {
    label: '我分享的',
    key: 'share-my',
    icon: () => h(NIcon, null, { default: () => h(Share) })
  },
  {
    // 20260831-修复：Naive UI NMenu 的 label 渲染函数必须返回 VNode；
    // 原代码把 children 写成第三个参数的函数，导致渲染为空，左侧只显示图标没有文字。
    label: () => {
      const children: ReturnType<typeof h>[] = [h('span', null, '分享给我的')];
      if (unReadCount.value > 0) {
        children.push(
          h(NBadge, { value: unReadCount.value, max: 99, style: 'margin-left: 6px;' })
        );
      }
      return h('div', { style: 'display: inline-flex; align-items: center;' }, children);
    },
    key: 'share-to-me',
    icon: () => h(NIcon, null, { default: () => h(Promotion) })
  },
  {
    label: '回收站',
    key: 'recycle',
    icon: () => h(NIcon, null, { default: () => h(Delete) })
  },
  {
    label: '最近使用',
    key: 'recent',
    icon: () => h(NIcon, null, { default: () => h(Clock) })
  },
  {
    label: '我的收藏',
    key: 'favorite',
    icon: () => h(NIcon, null, { default: () => h(Collection) })
  },
  {
    label: '常用文件',
    key: 'common',
    icon: () => h(NIcon, null, { default: () => h(Star) })
  }
]);

// ✅ 20260604-替换为Naive UI：排序选项
const sortOptions = [
  { label: () => h('span', { style: { display: 'flex', justifyContent: 'space-between', alignItems: 'center' } }, ['按修改时间', sortField.value === 'updateDate' ? h(NIcon, null, { default: () => h(Check) }) : null]), key: '{ "field": "updateDate", "label": "按修改时间" }' },
  { label: () => h('span', { style: { display: 'flex', justifyContent: 'space-between', alignItems: 'center' } }, ['按创建时间', sortField.value === 'createDate' ? h(NIcon, null, { default: () => h(Check) }) : null]), key: '{ "field": "createDate", "label": "按创建时间" }' },
  { label: () => h('span', { style: { display: 'flex', justifyContent: 'space-between', alignItems: 'center' } }, ['按名字', sortField.value === 'fileShowName' ? h(NIcon, null, { default: () => h(Check) }) : null]), key: '{ "field": "fileShowName", "label": "按名字" }' }
];

// ✅ 20260604-替换为Naive UI：Office文档选项
const officeOptions = [
  { label: () => h('span', { style: 'display: flex; align-items: center; gap: 8px' }, [h(NIcon, null, { default: () => h(Document) }), 'Word 文档']), key: 'docx' },
  { label: () => h('span', { style: 'display: flex; align-items: center; gap: 8px' }, [h(NIcon, null, { default: () => h(Grid) }), 'Excel 表格']), key: 'xlsx' },
  { label: () => h('span', { style: 'display: flex; align-items: center; gap: 8px' }, [h(NIcon, null, { default: () => h(Files) }), 'PPT 演示']), key: 'pptx' }
];

// ✅ 20260604-替换为Naive UI：用户选项
const userOptions = computed(() =>
  userList.value.map((user: any) => ({
    label: user.userName,
    value: user.userId
  }))
);

// ✅ 20260604-替换为Naive UI：表格列定义
const tableColumns = computed(() => [
  {
    type: 'selection',
    width: 50
  },
  {
    title: '文件名',
    key: 'fileName',
    minWidth: 300,
    render(row: any) {
      // 直接在这里判断文件是否存在
      const fileExists = row.fileExists !== false;
      // 判断是否为文件夹（支持多种文件夹类型标识）
      const isFolder = row.fileType === 'dir' || row.fileType === 'folder';
      return h('div', {
        class: `file-name-cell ${isFolder ? 'is-folder' : ''}`,
        style: { display: 'flex', alignItems: 'center', gap: '8px', cursor: 'pointer' },
        onClick: (e: MouseEvent) => {
          e.stopPropagation();
          e.preventDefault();
          if (isFolder) {
            handleFolderClick(row);
          } else {
            handleFilePreview(row);
          }
        }
      }, [
        h(FileIcons, { type: getFileIcon(row), size: 20, class: `file-icon-${row.fileType}` }),
        h('span', {
          style: {
            flex: 1,
            overflow: 'hidden',
            textOverflow: 'ellipsis',
            whiteSpace: 'nowrap',
            color: fileExists ? undefined : '#ccc'
          }
        }, row.fileName),
        row.recycleFlag === '1' ? h(NTag, { type: 'error', size: 'small' }, { default: () => '已删除' }) : null
      ]);
    }
  },
  {
    title: '大小',
    key: 'fileSize',
    width: 120,
    render(row: any) {
      return formatFileSize(row.fileSize);
    }
  },
  {
    title: '类型',
    key: 'fileType',
    width: 100,
    render(row: any) {
      return getFileTypeName(row.fileType);
    }
  },
  {
    title: '修改时间',
    key: 'updateTime',
    width: 180
  },
  {
    title: '操作',
    key: 'actions',
    width: 250,
    render(row: any) {
      const actions: any[] = [];

      if (hasDownloadPermission(row)) {
        actions.push(
          h(NButton, { text: true, type: 'primary', onClick: (e: MouseEvent) => { e.stopPropagation(); handleDownload(row); } }, { default: () => '下载' })
        );
      }
      if (hasEditPermission(row)) {
        actions.push(
          h(NButton, { text: true, type: 'primary', onClick: (e: MouseEvent) => { e.stopPropagation(); handleShare(row); } }, { default: () => '分享' })
        );
      }

      // 更多操作下拉（性能优化：仅在需要时创建）
      if (hasEditPermission(row) || hasDeletePermission(row)) {
        const moreOptions: any[] = [];
        if (hasEditPermission(row)) {
          moreOptions.push({ label: '重命名', key: 'rename' });
          moreOptions.push({ label: '移动', key: 'move' });
          moreOptions.push({ label: '复制', key: 'copy' });
        }
        moreOptions.push({ label: activeMenu.value !== 'favorite' ? (isFavorite(row.id) ? '取消收藏' : '收藏') : '', key: 'favorite' });
        moreOptions.push({ label: activeMenu.value !== 'common' ? (isCommonUse(row.id) ? '取消常用' : '设为常用') : '', key: 'commonUse' });

        if (activeMenu.value === 'share-my') {
          moreOptions.push({ label: '取消分享', key: 'cancelShare' });
        }
        if (activeMenu.value === 'share-to-me' && row.shareFileType === 'folder') {
          moreOptions.push({ label: '标记已读', key: 'markRead' });
        }

        if (row.recycleFlag !== '1' && hasDeletePermission(row)) {
          moreOptions.push({ label: '删除', key: 'delete' });
        }
        if (row.recycleFlag === '1') {
          moreOptions.push({ label: '还原', key: 'restore' });
        }
        if (row.recycleFlag === '1' && hasDeletePermission(row)) {
          moreOptions.push({ label: '彻底删除', key: 'permanentDelete' });
        }

        actions.push(
          h(NDropdown, {
            onSelect: (key: string) => handleMoreCommand(key, row),
            trigger: 'click',
            options: moreOptions
          }, {
            default: () => h(NButton, { text: true, type: 'primary' }, { default: () => [h('span', '更多'), h(NIcon, null, { default: () => h(ArrowDown) })] })
          })
        );
      }

      return h('div', { style: 'display: flex; align-items: center; gap: 4px; flex-wrap: nowrap;' }, actions);
    }
  }
]);

// ✅ 20260604-替换为Naive UI：日志表格列
const logTableColumns = [
  { title: '操作类型', key: 'logType', width: 100, render(row: any) { return getLogTypeName(row.logType); } },
  { title: '描述', key: 'description', minWidth: 150 },
  { title: '操作人', key: 'userName', width: 100 },
  { title: '操作时间', key: 'createTime', width: 180 },
  { title: 'IP地址', key: 'ip', width: 130 }
];

// ✅ 20260604-替换为Naive UI：树形控件渲染
const renderTreeLabel = (option: any) => {
  return h('div', { style: 'display: flex; align-items: center; gap: 8px;' }, [
    h(FileIcons, { type: option.fileType === 'dir' ? 'folder' : 'file', size: 16 }),
    h('span', option.fileName)
  ]);
};

// ✅ 20260604-替换为Naive UI：日期禁用
const disabledDate = (timestamp: number) => {
  return timestamp < Date.now();
};

// ✅ 20260604-100%对齐：排序后的文件列表
const sortedFileList = computed(() => {
  let list = [...fileList.value];

  // ✅ 20260604-100%对齐：最近使用时跳过排序
  if (activeMenu.value === 'recent') {
    return list;
  }

  // ✅ 20260604-100%对齐：分离文件夹和文件，使用 item.fileType === 'dir'
  const folders = list.filter(item => item.fileType === 'dir');
  const files = list.filter(item => item.fileType !== 'dir');

  // 排序函数
  const sortFn = (a: any, b: any) => {
    let result = 0;
    if (sortField.value === 'updateDate') {
      // ✅ 20260604-100%对齐：使用updateDate字段
      result = new Date(a.updateDate || 0).getTime() - new Date(b.updateDate || 0).getTime();
    } else if (sortField.value === 'createDate') {
      // ✅ 20260604-100%对齐：使用createDate字段
      result = new Date(a.createDate || 0).getTime() - new Date(b.createDate || 0).getTime();
    } else if (sortField.value === 'fileShowName') {
      // ✅ 20260604-100%对齐：使用fileShowName字段
      result = String(a.fileShowName || '').localeCompare(String(b.fileShowName || ''));
    }
    // 升序/降序
    return sortOrder.value === 'asc' ? result : -result;
  };

  // 分别排序
  folders.sort(sortFn);
  files.sort(sortFn);

  // 文件夹排在前面
  return [...folders, ...files];
});

onMounted(() => {
  loadFileList();
  loadFavoriteIds();
  loadCommonUseIds();
  loadLogTypes();
  loadUserList();
  loadRoleList();
  document.addEventListener('click', hideContextMenu);
  document.addEventListener('contextmenu', handleGlobalContextMenu);
});

onUnmounted(() => {
  document.removeEventListener('click', hideContextMenu);
  document.removeEventListener('contextmenu', handleGlobalContextMenu);
});

// ✅ 20260604-新增：全局右键菜单处理
const handleGlobalContextMenu = (e: MouseEvent) => {
  // 如果点击的是文件区域外，隐藏右键菜单
  const target = e.target as HTMLElement;
  if (!target.closest('.file-grid-item') && !target.closest('.el-table__row')) {
    hideContextMenu();
  }
};

// ✅ 20260604-新增：加载日志类型
const loadLogTypes = async () => {
  try {
    const res = await getLogTypes();
    logTypes.value = res.data || {};
  } catch (error) {
    console.error('加载日志类型失败', error);
  }
};

// ✅ 20260604-新增：获取日志类型名称
const getLogTypeName = (type: number) => {
  const typeNames: Record<number, string> = {
    1: '读取',
    2: '下载',
    3: '创建',
    4: '编辑',
    5: '权限更新',
    6: '移动',
    7: '删除',
    8: '分享',
    9: '重命名',
    10: '复制',
    11: '预览',
    12: '收藏',
    13: '取消收藏'
  };
  return typeNames[type] || logTypes.value[type] || '未知';
};

// ✅ 20260604-新增：加载用户列表
const loadUserList = async () => {
  try {
    const res = await fetchUserList();
    userList.value = res.rows || [];
  } catch (error) {
    console.error('加载用户列表失败', error);
  }
};

// ✅ 20260604-新增：加载角色列表
const loadRoleList = async () => {
  try {
    const res = await fetchRoleList();
    roleList.value = res.rows || [];
  } catch (error) {
    console.error('加载角色列表失败', error);
  }
};

// ✅ 20260604-新增：排序切换
const handleSortChange = (command: { field: string; label: string }) => {
  sortField.value = command.field;
  // 触发重新排序（computed会自动更新）
};

const toggleSortOrder = () => {
  sortOrder.value = sortOrder.value === 'asc' ? 'desc' : 'asc';
};

const loadFileList = async () => {
  // ✅ 20260604-100%对齐：设置加载状态
  listLoadingFlag.value = true;
  loading.value = true;
  try {
    let res: any;
    // ✅ 20260604-100%对齐：使用旧系统API路径
    // ✅ 20260902-修复：request 拦截器 transform 会把 R 响应的外层 code/msg 剥掉，
    // 所以这里拿到的 res 可能是「剥层后的 data」或「完整 R 对象」两种形态，
    // 统一用 unify 兜底：优先取 res.data（完整 R），否则取 res 本身（已剥层）。
    if (activeMenu.value === 'all') {
      if (currentParentId.value === null) {
        // ✅ 20260604-100%对齐：获取根目录
        res = await fileManagerRoot();
        // ✅ 20260604-100%对齐：处理返回结构 res.data.fileDatas.map(item => item.fileManager)
        // 兼容完整 R({code,data}) 与剥层后({fileDatas,rootPath,authRel})两种形态
        const data: any = res?.data && typeof res.data === 'object' && 'fileDatas' in res.data
          ? res.data
          : res;
        if (data && (data.fileDatas || data.rows || res?.code === 200 || res?.code === '0' || res?.code === 0)) {
          fileList.value = (data.fileDatas || []).map((item: any) => {
            return item.fileManager ? { ...item.fileManager } : { ...item };
          });
          // ✅ 20260604-100%对齐：设置页面权限
          if (data.authRel) {
            currentPageAuth.value = [
              data.authRel.readAuth ? 1 : 0,
              data.authRel.downAuth ? 1 : 0,
              data.authRel.editAuth ? 1 : 0,
              data.authRel.delAuth ? 1 : 0,
              data.authRel.createAuth ? 1 : 0,
              data.authRel.ownerAuth ? 1 : 0,
              data.authRel.loggerAuth ? 1 : 0
            ];
          }
        }
      } else {
        // ✅ 20260604-100%对齐：获取文件夹内容
        res = await fileManagerGetFileInfoById(currentParentId.value);
        const data: any = res?.data && typeof res.data === 'object' && 'fileDatas' in res.data
          ? res.data
          : res;
        if (data && (data.fileDatas || data.rows || res?.code === 200 || res?.code === '0' || res?.code === 0)) {
          fileList.value = (data.fileDatas || []).map((item: any) => {
            return item.fileManager ? { ...item.fileManager } : { ...item };
          });
          // ✅ 20260604-100%对齐：加载文件权限
          await loadFileAuths(data.fileDatas || data.rows || []);
        }
      }
    } else if (activeMenu.value === 'recent') {
      // ✅ 20260604-100%对齐：最近使用（使用rows结构）
      res = await fileRecently();
      const data: any = res?.data && typeof res.data === 'object' && 'rows' in res.data ? res.data : res;
      if (data && (data.rows || res?.code === 200 || res?.code === '0' || res?.code === 0)) {
        fileList.value = (data.rows || []).map((item: any) => {
          return item.fileManager ? { ...item.fileManager } : { ...item };
        });
      }
    } else if (activeMenu.value === 'common') {
      // ✅ 20260604-100%对齐：常用文件（使用rows结构）
      res = await fileCommonUse();
      const data: any = res?.data && typeof res.data === 'object' && 'rows' in res.data ? res.data : res;
      if (data && (data.rows || res?.code === 200 || res?.code === '0' || res?.code === 0)) {
        fileList.value = (data.rows || []).map((item: any) => {
          return item.fileManager ? { ...item.fileManager } : { ...item };
        });
      }
    } else if (activeMenu.value === 'favorite') {
      // ✅ 20260604-100%对齐：我的收藏（使用rows结构）
      res = await fileFavorite();
      const data: any = res?.data && typeof res.data === 'object' && 'rows' in res.data ? res.data : res;
      if (data && (data.rows || res?.code === 200 || res?.code === '0' || res?.code === 0)) {
        fileList.value = (data.rows || []).map((item: any) => {
          return item.fileManager ? { ...item.fileManager } : { ...item };
        });
      }
    } else if (activeMenu.value === 'recycle') {
      // ✅ 20260604-100%对齐：回收站
      res = await fileManagerRecycleList();
      // 回收站接口返回 R.ok(List)，transform 剥层后 res 本身就是数组
      const recycleData: any = res?.data ?? res;
      fileList.value = Array.isArray(recycleData) ? recycleData : [];
    } else if (activeMenu.value === 'share-my') {
      // ✅ 20260604-100%对齐：我分享的
      res = await fileManagerGetMeShareFile();
      const data: any = res?.data && typeof res.data === 'object' && 'fileDatas' in res.data ? res.data : res;
      if (data && (data.fileDatas || res?.code === 200 || res?.code === '0' || res?.code === 0)) {
        fileList.value = (data.fileDatas || []).map((item: any) => {
          return item.fileManager ? { ...item.fileManager } : { ...item };
        });
      }
    } else if (activeMenu.value === 'share-to-me') {
      // ✅ 20260604-100%对齐：分享给我的
      res = await fileManagerGetToMeShare();
      const data: any = res?.data && typeof res.data === 'object' && 'fileDatas' in res.data ? res.data : res;
      if (data && (data.fileDatas || res?.code === 200 || res?.code === '0' || res?.code === 0)) {
        const list = data.fileDatas || [];
        fileList.value = list.map((item: any) => {
          return item.fileManager ? { ...item.fileManager } : { ...item };
        });
        // 分离未读文件夹并更新未读数量
        unReadDirList.value = [];
        list.forEach((item: any) => {
          if (item.shareFileType === 'folder' && !item.readFlag) {
            unReadDirList.value.push(item);
          }
        });
        unReadCount.value = data.hasUnRead === 'true' ? unReadDirList.value.length : 0;
      }
    }
  } catch (error: any) {
    message.error(error.message || '加载文件列表失败');
  } finally {
    // ✅ 20260604-100%对齐：清除加载状态
    listLoadingFlag.value = false;
    loading.value = false;
  }
};

// ✅ 20260604-新增：加载文件权限（性能优化：批量加载）
const loadFileAuths = async (files: any[]) => {
  if (!files || files.length === 0) return;
  
  // 性能优化：批量并行加载权限
  const authPromises = files.map(async (file) => {
    try {
      const res = await fileAuth(file.id);
      if (res.data) {
        fileAuths.value[file.id] = res.data;
      }
    } catch (error) {
      console.error(`加载文件权限失败: ${file.id}`, error);
    }
  });
  
  await Promise.allSettled(authPromises);
};

const loadFavoriteIds = async () => {
  try {
    const res = await fileFavoriteIds();
    if (res.data) {
      favoriteIds.value = res.data || [];
    }
  } catch (error) {
    console.error('加载收藏列表失败', error);
  }
};

const loadCommonUseIds = async () => {
  try {
    const res = await fileCommonUse(1, 100);
    if (res.data?.list || res.data?.records) {
      const list = res.data.list || res.data.records;
      commonUseIds.value = list.map((f: any) => f.id);
    }
  } catch (error) {
    console.error('加载常用列表失败', error);
  }
};

const handleMenuSelect = (index: string) => {
  activeMenu.value = index;
  currentParentId.value = null;
  breadcrumbList.value = [{ id: null, name: getMenuName(index) }];
  currentPage.value = 1;
  fileList.value = [];
  // ✅ 20260604-100%对齐：清空选中列表
  checkedList.value = [];
  selectedIds.value = [];
  // ✅ 20260604-已对齐：切换到分享给我的菜单时加载未读数量
  if (index === 'share-to-me') {
    loadShareToMeUnreadCount();
  }
  loadFileList();
};

// ✅ 20260604-新增：获取菜单名称
const getMenuName = (index: string) => {
  const names: Record<string, string> = {
    'all': '全部文件',
    'recent': '最近使用',
    'common': '常用文件',
    'favorite': '我的收藏',
    'recycle': '回收站',
    'share-my': '我分享的',
    'share-to-me': '分享给我'
  };
  return names[index] || '全部文件';
};

const handleSearch = () => {
  currentPage.value = 1;
  loadFileList();
};

const handlePageChange = () => {
  loadFileList();
};

const handleFolderClick = (row: any) => {
  // ✅ 20260604-100%对齐：使用 fileType === 'dir' 判断文件夹
  // 支持 'dir' 和 'folder' 两种文件夹类型标识
  if (row.fileType === 'dir' || row.fileType === 'folder') {
    currentParentId.value = row.id;
    breadcrumbList.value.push({ id: row.id, name: row.fileName || row.fileShowName });
    // ✅ 20260604-100%对齐：分享给我的页面进入文件夹时自动标记已读
    if (activeMenu.value === 'share-to-me' && row.shareId) {
      handleMarkShareRead(row);
    }
    loadFileList();
  }
};

const handleRowClick = (row: any) => {
  if (row.fileType === 'dir') {
    handleFolderClick(row);
  } else {
    handleFilePreview(row);
  }
};

const handleGridClick = (file: any) => {
  // ✅ 20260604-100%对齐：使用 fileType === 'dir' 判断文件夹
  if (file.fileType === 'dir') {
    currentParentId.value = file.id;
    breadcrumbList.value.push({ id: file.id, name: file.fileName || file.fileShowName });
    // ✅ 20260604-100%对齐：分享给我的页面进入文件夹时自动标记已读
    if (activeMenu.value === 'share-to-me' && file.shareId) {
      handleMarkShareRead(file);
    }
    loadFileList();
  } else {
    handleFilePreview(file);
  }
};

// 处理文件预览
// 20260908-陈伟华-修正预览路径，匹配后端Controller路径
const handleFilePreview = (file: any) => {
  // 获取文件预览URL
  const previewUrl = `/file/preview/${file.id}`;
  // 在新窗口打开预览
  window.open(previewUrl, '_blank');
};

const handleBreadcrumbClick = (index: number) => {
  if (index < breadcrumbList.value.length - 1) {
    currentParentId.value = breadcrumbList.value[index].id;
    breadcrumbList.value = breadcrumbList.value.slice(0, index + 1);
    loadFileList();
  }
};

const handleSelectionChange = (selection: any[]) => {
  selectedIds.value = selection.map((s: any) => s.id);
  // ✅ 20260604-100%对齐：更新选中列表
  checkedList.value = selection;
};

const handleContextMenu = (event: MouseEvent, row?: any) => {
  contextMenuFile.value = row;
  calculateMenuPosition(event.clientX, event.clientY);
  contextMenuVisible.value = true;
};

// ✅ 20260909-新增：容器空白区域右键菜单
const handleContainerContextMenu = (event: MouseEvent) => {
  contextMenuFile.value = null; // 空白区域，没有选中文件
  calculateMenuPosition(event.clientX, event.clientY);
  contextMenuVisible.value = true;
};

// ✅ 20260909-新增：智能计算菜单位置
const calculateMenuPosition = (x: number, y: number) => {
  const padding = 10; // 边距
  const estimatedMenuHeight = 500; // 预估菜单高度（包含所有菜单项）
  const estimatedMenuWidth = 180; // 预估菜单宽度

  // 检查是否超出底部，如果是则向上显示
  if (y + estimatedMenuHeight > window.innerHeight - padding) {
    // 向上显示
    contextMenuY.value = Math.max(padding, y - estimatedMenuHeight);
  } else {
    // 向下显示
    contextMenuY.value = y;
  }

  // 检查是否超出右侧，如果是则向左显示
  if (x + estimatedMenuWidth > window.innerWidth - padding) {
    // 向左显示
    contextMenuX.value = Math.max(padding, x - estimatedMenuWidth);
  } else {
    // 向右显示
    contextMenuX.value = x;
  }
};

const hideContextMenu = () => {
  contextMenuVisible.value = false;
};

const handleCreateFolder = () => {
  newFolderName.value = '新建文件夹';
  createFolderDialogVisible.value = true;
};

// ✅ 20260604-新增：创建Office文档
const handleCreateOffice = (type: string) => {
  officeForm.fileName = '';
  officeForm.fileType = type as 'docx' | 'xlsx' | 'pptx';
  const typeNames: Record<string, string> = {
    'docx': '新建 Word 文档',
    'xlsx': '新建 Excel 表格',
    'pptx': '新建 PPT 演示'
  };
  officeDialogTitle.value = typeNames[type] || '新建文档';
  createOfficeDialogVisible.value = true;
};

// ✅ 20260604-新增：确认创建Office文档
const confirmCreateOffice = async () => {
  if (!officeForm.fileName.trim()) {
    message.warning('请输入文件名');
    return;
  }
  try {
    const res = await fetchCreateDoc({
      fileName: officeForm.fileName,
      parentId: currentParentId.value || undefined,
      fileType: officeForm.fileType as 'docx' | 'xlsx' | 'pptx' | 'txt'
    });
    // ✅ 20260902-修复：新建文档返回未校验。后端 create-doc 返回 R.ok({id})，失败会走 catch，
    // 这里拿到返回即视为成功，但仍校验一下非空以防后端返回异常结构。
    const docId = (res as any)?.id ?? (res as any)?.data?.id;
    if (docId == null) {
      message.error('创建失败：服务端未返回有效文档ID');
      return;
    }
    message.success('创建成功');
    createOfficeDialogVisible.value = false;
    loadFileList();
  } catch (error: any) {
    message.error(error?.message || error?.msg || '创建失败');
  }
};

const confirmCreateFolder = async () => {
  try {
    // ✅ 20260604-100%对齐：使用旧系统API
    const res = await fileManagerCreateFile(
      newFolderName.value,
      currentParentId.value ? String(currentParentId.value) : undefined
    );
    // ✅ 20260902-修复：request 拦截器 transform 会剥掉 code/msg，拿到的是 data 或完整 R。
    // 后端 createFile 失败会走 catch（R.fail 由 isBackendSuccess 判定后进 onBackendFail），
    // 因此这里只要没抛异常即视为成功，不再用 res.code == null 去误判。
    // 后端 R.fail 场景由 axios 层统一拦截并抛出，不会走到这里。
    message.success('创建新文件夹成功');
    createFolderDialogVisible.value = false;
    loadFileList();
  } catch (error: any) {
    // ✅ 20260604-100%对齐：创建文件夹失败提示
    message.error('创建文件夹失败，' + (error?.message || error?.msg || '未知错误'));
  }
};

const beforeUpload = (file: File) => {
  const maxSize = 10 * 1024 * 1024 * 1024; // 10GB - 支持大文件上传
  if (file.size > maxSize) {
    message.error('文件大小不能超过10GB');
    return false;
  }
  return true;
};

/**
 * 文件选择器 change 处理：拿到原生 File 列表逐个走 uploadFile(file, 'filemanager') 上传。
 * 这里彻底脱离 n-upload 的 custom-request 接口（直接拿原生 File 更可控），上传完成后
 * 调 loadFileList() 刷新列表。
 */
const filePickerInput = ref<HTMLInputElement | null>(null);

/**
 * 触发隐藏 <input type=file> 点击，调起系统文件选择器。
 * 之所以不用 n-upload + custom-request：某些 slot 组合下点击不冒泡到内部 input，
 * 表现为「按钮在但点不开」。手动 ref 直接 .click() 是最稳的。
 */
function triggerFilePicker() {
  console.log('=== 触发文件选择器 ===', filePickerInput.value);
  if (filePickerInput.value) {
    filePickerInput.value.click();
  } else {
    console.error('filePickerInput ref 为空');
    message.error('文件选择器未就绪，请刷新页面重试');
  }
}

/**
 * 处理用户在系统选择器里选中的文件：使用分片上传器进行上传
 * ✅ 20260909-新增：支持断点续传、秒传、队列管理等高级功能
 */
async function onFilePickerChange(event: Event) {
  console.log('=== 文件选择器change事件触发 ===');
  const target = event.target as HTMLInputElement;
  const files = target.files;
  console.log('=== 选择的文件 ===', files);
  console.log('=== 文件数量 ===', files?.length);

  // 先检查文件
  if (!files || files.length === 0) {
    console.log('=== 没有选择文件 ===');
    return;
  }

  const fileArr = Array.from(files);
  console.log('=== 文件数组 ===', fileArr);
  showUploadPanel.value = true;
  console.log('=== 显示上传面板 ===', showUploadPanel.value);

  // 配置分片上传器
  chunkedUploader.options = {
    chunkSize: 5 * 1024 * 1024, // 5MB分片
    maxRetries: 3, // 最大重试3次
    maxConcurrent: 3, // 最大并发3个
    enableResume: true, // 启用断点续传
    enableDeduplication: true, // 启用秒传
    timeout: 30000, // 30秒超时
    enableRateLimit: true, // 启用限流
    rateLimit: 2 * 1024 * 1024, // 限流2MB/s，避免网络拥塞
    parentId: currentParentId.value, // 传递当前目录ID
    onProgress: (task) => {
      console.log('=== 上传进度 ===', task);
      // 更新任务进度
      const taskIndex = uploadTasks.value.findIndex(t => t.id === task.id);
      if (taskIndex !== -1) {
        uploadTasks.value[taskIndex] = task;
      }
    },
    onComplete: (task) => {
      console.log('=== 上传完成 ===', task);
      // 任务完成
      const taskIndex = uploadTasks.value.findIndex(t => t.id === task.id);
      if (taskIndex !== -1) {
        uploadTasks.value[taskIndex] = task;
      }
      if (task.isDuplicate) {
        message.success(`${task.file.name} 秒传成功`);
      } else {
        message.success(`${task.file.name} 上传成功`);
      }
      // 延迟刷新列表，确保后端处理完成
      setTimeout(() => {
        loadFileList();
      }, 1000);
    },
    onError: (task, error) => {
      console.error('=== 上传失败 ===', task, error);
      // 任务失败
      const taskIndex = uploadTasks.value.findIndex(t => t.id === task.id);
      if (taskIndex !== -1) {
        uploadTasks.value[taskIndex] = task;
      }
      message.error(`${task.file.name} 上传失败: ${error.message}`);
    }
  };

  // 添加文件到上传队列
  for (const file of fileArr) {
    console.log('=== 处理文件 ===', file.name);
    if (!beforeUpload(file)) {
      console.log('=== 文件未通过验证 ===', file.name);
      continue;
    }

    // 每次上传前更新 parentId，确保上传到当前目录
    chunkedUploader.parentId = currentParentId.value;
    console.log('=== 当前目录ID ===', currentParentId.value);

    try {
      console.log('=== 添加任务到上传器 ===', file.name);
      const task = await chunkedUploader.addTask(file, FILE_MANAGER_UPLOAD_MODULE);
      console.log('=== 任务创建成功 ===', task);
      uploadTasks.value.push(task);
      console.log('=== 当前任务列表 ===', uploadTasks.value);
    } catch (error: any) {
      console.error('=== 添加任务失败 ===', file.name, error);
      message.error(`${file.name} 添加到上传队列失败: ${error?.message || '未知错误'}`);
    }
  }

  // 所有任务添加完成后清空 input，允许再次选择同名文件
  setTimeout(() => {
    target.value = '';
  }, 100);
}

// ✅ 20260909-新增：上传任务控制函数
function pauseUpload(taskId: string) {
  chunkedUploader.pauseTask(taskId);
}

function resumeUpload(taskId: string) {
  chunkedUploader.resumeTask(taskId);
}

function cancelUpload(taskId: string) {
  chunkedUploader.cancelTask(taskId);
  uploadTasks.value = uploadTasks.value.filter(t => t.id !== taskId);
}

function clearCompletedTasks() {
  uploadTasks.value = uploadTasks.value.filter(t => t.status !== 'completed' && t.status !== 'error');
}

function toggleUploadPanel() {
  showUploadPanel.value = !showUploadPanel.value;
}

const handleDownload = (file: any) => {
  window.open(`/fe/file/download/${file.filePath}`, '_blank');
  hideContextMenu();
};

// ✅ 20260909-新增：打开文件/文件夹
const handleOpen = (file: any) => {
  if (!file) return;
  
  // 文件夹：进入文件夹
  if (file.fileType === 'dir' || file.fileType === 'folder') {
    currentParentId.value = file.id;
    breadcrumbList.value.push({ id: file.id, name: file.fileName || file.fileShowName });
    currentPage.value = 1;
    loadFileList();
  } else {
    // 文件：下载/预览文件
    handleDownload(file);
  }
  hideContextMenu();
};

const handleShare = (file: any) => {
  shareFile.value = file;
  shareForm.shareType = '1';
  shareForm.expireTime = null;
  shareForm.password = '';
  shareForm.btnDown = '1';
  shareForm.btnEdit = '0';
  shareDialogVisible.value = true;
  hideContextMenu();
};

// ✅ 20260604-新增：分享给用户（共享功能）
const handleShowShareToUser = (file: any) => {
  shareToUserFile.value = file;
  shareToUserForm.users = [];
  shareToUserDialogVisible.value = true;
  hideContextMenu();
};

// ✅ 20260604-新增：确认分享给用户（共享功能）
// 被共享人有和新建人一样的功能，只有新建人才能共享
const confirmShareToUser = async () => {
  if (shareToUserForm.users.length === 0) {
    message.warning('请选择用户');
    return;
  }
  try {
    await fileManagerShareToUser({
      fileId: shareToUserFile.value.id,
      userIds: shareToUserForm.users
    });
    message.success('共享成功，被共享人将获得与创建人相同的权限');
    shareToUserDialogVisible.value = false;
    loadFileList();
  } catch (error: any) {
    message.error(error.message || '共享失败');
  }
};

const confirmShare = async () => {
  try {
    await fileShareCreate({
      fileId: shareFile.value.id,
      shareType: shareForm.shareType,
      expireTime: shareForm.expireTime?.toISOString(),
      password: shareForm.password,
      btnDown: shareForm.btnDown,
      btnEdit: shareForm.btnEdit,
    });
    message.success('分享创建成功');
    shareDialogVisible.value = false;
  } catch (error: any) {
    message.error(error.message || '分享失败');
  }
};

// ✅ 20260604-新增：复制文件
const handleCopy = (file: any) => {
  clipboardFiles.value = [file];
  clipboardType.value = 'copy';
  message.success('已复制到剪贴板');
  hideContextMenu();
};

// ✅ 20260604-新增：剪切文件
const handleCut = (file: any) => {
  clipboardFiles.value = [file];
  clipboardType.value = 'cut';
  message.success('已剪切到剪贴板');
  hideContextMenu();
};

// ✅ 20260604-新增：粘贴文件
const handlePaste = async () => {
  if (clipboardFiles.value.length === 0) return;

  try {
    if (clipboardType.value === 'copy') {
      await fetchCopyFile({
        sourceIds: clipboardFiles.value.map(f => f.id),
        targetParentId: contextMenuFile.value?.id || currentParentId.value || 0
      });
      message.success('复制成功');
    } else {
      await moveFile(
        clipboardFiles.value[0].id,
        contextMenuFile.value?.id || currentParentId.value || undefined
      );
      message.success('移动成功');
    }
    clipboardFiles.value = [];
    loadFileList();
  } catch (error: any) {
    message.error(error.message || '操作失败');
  }
  hideContextMenu();
};

// ✅ 20260909-新增：粘贴到当前目录（空白区域右键）
const handlePasteToCurrent = async () => {
  if (clipboardFiles.value.length === 0) return;

  try {
    if (clipboardType.value === 'copy') {
      await fetchCopyFile({
        sourceIds: clipboardFiles.value.map(f => f.id),
        targetParentId: currentParentId.value || 0
      });
      message.success('复制成功');
    } else {
      await moveFile(
        clipboardFiles.value[0].id,
        currentParentId.value || undefined
      );
      message.success('移动成功');
    }
    clipboardFiles.value = [];
    loadFileList();
  } catch (error: any) {
    message.error(error.message || '操作失败');
  }
  hideContextMenu();
};

const handleMoreCommand = async (command: string, file: any) => {
  switch (command) {
    case 'rename':
      handleRename(file);
      break;
    case 'move':
      handleMove(file);
      break;
    case 'copy':
      handleCopy(file);
      break;
    case 'favorite':
      await handleFavorite(file);
      break;
    case 'commonUse':
      await handleCommonUse(file);
      break;
    case 'delete':
      await handleDelete(file);
      break;
    case 'restore':
      await handleRestore(file);
      break;
    case 'permanentDelete':
      await handlePermanentDelete(file);
      break;
    // ✅ 20260604-已对齐：更多操作-取消分享
    case 'cancelShare':
      await handleCancelShare(file);
      break;
    // ✅ 20260604-已对齐：更多操作-标记已读
    case 'markRead':
      await handleMarkShareRead(file);
      break;
  }
};

const handleRename = (file: any) => {
  newFileName.value = file.fileName;
  contextMenuFile.value = file;
  renameDialogVisible.value = true;
  hideContextMenu();
};

const confirmRename = async () => {
  try {
    // ✅ 20260604-100%对齐：使用旧系统API
    const res = await fileManagerRename(contextMenuFile.value.id, newFileName.value);
    // ✅ 20260604-100%对齐：使用服务端返回的message
    if (res.code === '0' || res.code === 0 || res.code === 200) {
      message.success(res.message || '重命名成功');
      renameDialogVisible.value = false;
      loadFileList();
    } else {
      message.error(res.message || '重命名失败');
    }
  } catch (error: any) {
    message.error(error.message || '重命名失败');
  }
};

const handleMove = async (file: any) => {
  contextMenuFile.value = file;
  const res = await fileFolders();
  folderTree.value = res.data || [];
  targetFolderId.value = null;
  moveDialogVisible.value = true;
  hideContextMenu();
};

const handleFolderSelect = (data: any) => {
  targetFolderId.value = data.id;
};

const confirmMove = async () => {
  try {
    await moveFile(contextMenuFile.value.id, targetFolderId.value || undefined);
    message.success('移动成功');
    moveDialogVisible.value = false;
    loadFileList();
  } catch (error: any) {
    message.error(error.message || '移动失败');
  }
};

// ✅ 20260604-新增：复制确认
const confirmCopy = async () => {
  try {
    await fetchCopyFile({
      sourceIds: [contextMenuFile.value.id],
      targetParentId: targetFolderId.value || 0
    });
    message.success('复制成功');
    copyDialogVisible.value = false;
    loadFileList();
  } catch (error: any) {
    message.error(error.message || '复制失败');
  }
};

const handleFavorite = async (file: any) => {
  try {
    if (isFavorite(file.id)) {
      await fileFavoriteRemove(file.id);
      favoriteIds.value = favoriteIds.value.filter((id) => id !== file.id);
      message.success('已取消收藏');
    } else {
      await fileFavoriteAdd(file.id);
      favoriteIds.value.push(file.id);
      message.success('已添加收藏');
    }
  } catch (error: any) {
    message.error(error.message || '操作失败');
  }
};

const handleCommonUse = async (file: any) => {
  try {
    if (isCommonUse(file.id)) {
      await fileCommonUseRemove(file.id);
      commonUseIds.value = commonUseIds.value.filter((id) => id !== file.id);
      message.success('已取消常用');
    } else {
      await fileCommonUseAdd(file.id);
      commonUseIds.value.push(file.id);
      message.success('已设为常用');
    }
  } catch (error: any) {
    message.error(error.message || '操作失败');
  }
};

const handleDelete = async (file: any) => {
  try {
    // ✅ 20260604-100%对齐：旧系统无确认弹窗，直接删除
    await fileManagerDelToRecycle([file.id]);
    message.success('已移到回收站');
    loadFileList();
  } catch (error: any) {
    message.error(error.message || '删除失败');
  }
  hideContextMenu();
};

const handleRestore = async (file: any) => {
  try {
    // ✅ 20260604-100%对齐：批量还原支持
    let ids: number[] = [];
    if (checkedList.value.length > 0) {
      // 批量还原
      ids = checkedList.value.map(f => f.id);
    } else {
      // 单个还原
      ids = [file.id];
    }
    const res = await fileManagerRestoreRecycle(ids);
    if (res.code === '0' || res.code === 0 || res.code === 200) {
      // ✅ 20260604-100%对齐：使用服务端返回的message
      message.success('文件已被还原，' + (res.message || ''));
    } else {
      message.error(res.message || '还原失败');
    }
    loadFileList();
  } catch (error: any) {
    message.error(error.message || '还原失败');
  }
  hideContextMenu();
};

const handlePermanentDelete = async (file: any) => {
  // ✅ 20260604-100%对齐：批量删除支持
  let ids: number[] = [];
  if (checkedList.value.length > 0) {
    // 批量删除
    ids = checkedList.value.map(f => f.id);
  } else {
    // 单个删除
    ids = [file.id];
  }
  // ✅ 20260604-100%对齐：旧系统确认弹窗文案
  dialog.warning({
    title: '删除文件',
    content: '确定要完全删除这 ' + ids.length + ' 项文件？此操作将删除该目录下所有文件（包含之前已经删除并放入回收站的文件），点击确认后，将真实删除这些文件，日后无法恢复',
    positiveText: '确认',
    negativeText: '取消',
    onPositiveClick: async () => {
      try {
        const res = await fileManagerDeleteRecycle(ids);
        if (res.code === '0' || res.code === 0 || res.code === 200) {
          message.success('文件已被彻底删除，' + (res.message || ''));
        } else {
          message.error(res.message || '删除失败');
        }
        loadFileList();
      } catch (error: any) {
        message.error(error.message || '删除失败');
      }
    }
  });
  hideContextMenu();
};

// ✅ 20260604-100%对齐：清空回收站
const handleClearRecycle = () => {
  // ✅ 20260604-100%对齐：旧系统确认弹窗文案
  dialog.warning({
    title: '清空回收站',
    content: '确定要完全删除这 ' + fileList.value.length + ' 项文件？此操作将删除该目录下所有文件（包含之前已经删除并放入回收站的文件），点击确认后，将真实删除这些文件，日后无法恢复',
    positiveText: '确认',
    negativeText: '取消',
    onPositiveClick: async () => {
      // 清空所有回收站文件
      const allRecycleIds = fileList.value.map(f => f.id);
      if (allRecycleIds.length > 0) {
        try {
          const res = await fileManagerDeleteRecycle(allRecycleIds);
          if (res.code === '0' || res.code === 0 || res.code === 200) {
            message.success('回收站已清空，' + (res.message || ''));
          } else {
            message.error(res.message || '清空失败');
          }
          loadFileList();
        } catch (error: any) {
          message.error(error.message || '清空失败');
        }
      }
    }
  });
};

// ✅ 20260604-新增：查看日志
const handleShowLog = async (file: any) => {
  contextMenuFile.value = file;
  logDrawerVisible.value = true;
  logLoading.value = true;
  logList.value = [];

  try {
    const res = await getLogsPage({
      fileId: file.id,
      pageNo: 1,
      pageSize: 100
    });
    logList.value = res.data?.rows || [];
    total.value = res.data?.total || 0;
  } catch (error: any) {
    message.error(error.message || '加载日志失败');
  } finally {
    logLoading.value = false;
  }
  hideContextMenu();
};

// ✅ 20260604-100%对齐：设置权限（打开8个Tab对话框）
const handleShowAuthority = async (file: any) => {
  contextMenuFile.value = file;
  // ✅ 20260604-100%对齐：传递fileId, fileName, fileHref给FileAuthDialog
  fileAuthFileId.value = file.id;
  fileAuthFileName.value = file.fileName || file.fileShowName;
  fileAuthFileHref.value = file.fileHref || '';
  fileAuthDialogVisible.value = true;
  hideContextMenu();
};

// ✅ 20260604-100%对齐：权限设置成功回调
const handleFileAuthSuccess = () => {
  loadFileList();
};

const isFavorite = (fileId: number) => favoriteIds.value.includes(fileId);
const isCommonUse = (fileId: number) => commonUseIds.value.includes(fileId);

// ✅ 20260604-已对齐：取消分享功能
const handleCancelShare = async (file: any) => {
  dialog.warning({
    title: '提示',
    content: '确定要取消分享吗？',
    positiveText: '确定',
    negativeText: '取消',
    onPositiveClick: async () => {
      try {
        await fileShareDelete(file.shareCode);
        message.success('已取消分享');
        loadFileList();
      } catch (error: any) {
        message.error(error.message || '取消分享失败');
      }
    }
  });
};

// ✅ 20260604-已对齐：标记分享文件夹已读
const handleMarkShareRead = async (file: any) => {
  try {
    if (file.shareId) {
      await fileShareRead(file.shareId);
      // 更新本地未读列表
      unReadDirList.value = unReadDirList.value.filter(item => item.shareId !== file.shareId);
      unReadCount.value = unReadDirList.value.length;
      loadFileList();
    }
  } catch (error) {
    console.error('标记已读失败', error);
  }
};

// ✅ 20260604-已对齐：加载分享给我的未读数量
const loadShareToMeUnreadCount = async () => {
  try {
    const res = await fileShareToMe(1, 1);
    unReadCount.value = res.data?.unReadCount || 0;
  } catch (error) {
    console.error('加载未读数量失败', error);
  }
};

const getFileIcon = (file: any) => {
  // ✅ 20260604-100%对齐：处理旧系统的 'dir' 文件类型
  const fileType = file.fileType || 'folder';
  // 旧系统使用 'dir' 表示文件夹
  if (fileType === 'dir') return 'folder';
  return fileType;
};

const formatFileSize = (size: number) => {
  if (!size) return '-';
  if (size < 1024) return size + ' B';
  if (size < 1024 * 1024) return (size / 1024).toFixed(2) + ' KB';
  if (size < 1024 * 1024 * 1024) return (size / 1024 / 1024).toFixed(2) + ' MB';
  return (size / 1024 / 1024 / 1024).toFixed(2) + ' GB';
};

const getFileTypeName = (type: string) => {
  const fileType = type || 'folder';
  const typeMap: Record<string, string> = {
    folder: '文件夹',
    image: '图片',
    video: '视频',
    audio: '音频',
    pdf: 'PDF',
    word: 'Word',
    excel: 'Excel',
    ppt: 'PPT',
    text: '文本',
    zip: '压缩包',
    other: '其他',
  };
  return typeMap[fileType] || '其他';
};
</script>

<style scoped lang="scss">
.file-manager {
  display: flex;
  height: calc(100vh - 140px);
  background: rgb(var(--container-bg-color));
  border-radius: 8px;
  overflow: hidden;
}

.file-sidebar {
  width: 200px;
  background: rgb(var(--container-bg-color, 255 255 255));
  border-right: 1px solid rgba(245, 247, 250, 1);
  overflow-y: auto;
}

.file-content {
  // 与 /workflow/workflow/approval 页面一致：右栏白卡直接填充 NLayoutContent，
  // 四周留白由 GlobalContent 的 p-16px 提供、左右中缝由 n-layout-content padding-left:24px 提供，
  // 因此这里不再加 margin，否则会与页面内边距叠加导致上下左右间距错乱。
  flex: 1;
  height: 100%;
  display: flex;
  flex-direction: column;
  overflow: hidden;
  // 20260831-补充：主内容区卡片化。显式 fallback 255 255 255，亮色主题下
  // 即使 --container-bg-color 变量未注入也保持纯白卡片；
  // 暗色主题走 44 44 46，与全局 token 一致。
  background: rgb(var(--container-bg-color, 255 255 255));
  border-radius: var(--n-border-radius);
  box-shadow: 0 1px 2px rgba(0, 0, 0, 0.06);
}

// 右侧内容列的中缝灰底由 global.css 里 .file-page 作用域统一处理
// （:deep 与 html:not(.dark) 前缀组合会被 Vue scoped 转换破坏，故不在此处写）

// toolbar / breadcrumb / list 与 file-content 卡片同色，避免 Naive UI 子组件默认背景透出导致看起来"灰白"
.file-toolbar,
.file-breadcrumb,
.file-list-container,
.file-pagination,
.file-count-info {
  background: rgb(var(--container-bg-color, 255 255 255));
}

.file-toolbar {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 12px 16px;
  border-bottom: 1px solid #e4e7ed;

  .toolbar-left,
  .toolbar-right {
    display: flex;
    align-items: center;
    gap: 8px;
  }
}

// ✅ 20260604-新增：排序选择器样式
.sort-selector {
  display: flex;
  align-items: center;
  gap: 4px;

  .sort-trigger {
    display: flex;
    align-items: center;
    gap: 4px;
    cursor: pointer;
    padding: 4px 8px;
    border-radius: 4px;
    font-size: 13px;

    &:hover {
      background: var(--surface-bg-color);
    }
  }
}

.file-breadcrumb {
  padding: 8px 16px;
  border-bottom: 1px solid #e4e7ed;
  cursor: pointer;
}

.loading-wrapper {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
  padding: 40px;
  color: #909399;
}

.file-list-container {
  flex: 1;
  overflow-y: auto;
  padding: 16px;

  &.grid {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(120px, 1fr));
    gap: 16px;
  }
}

.file-grid-item {
  display: flex;
  flex-direction: column;
  align-items: center;
  padding: 16px;
  border: 1px solid transparent;
  border-radius: 8px;
  cursor: pointer;
  transition: transform 0.2s, opacity 0.2s, background-color 0.2s, border-color 0.2s, color 0.2s, box-shadow 0.2s;

  &:hover {
    background: var(--surface-bg-color);
  }

  &.selected {
    background: #ecf5ff;
    border-color: #409eff;
  }

  .file-grid-icon {
    margin-bottom: 8px;
  }

  .file-grid-name {
    font-size: 12px;
    text-align: center;
    word-break: break-all;
    max-width: 100px;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  .file-grid-size {
    font-size: 11px;
    color: #909399;
    margin-top: 4px;
  }
}

.file-name-cell {
  display: flex;
  align-items: center;
  gap: 8px;

  span {
    flex: 1;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  &.is-folder {
    cursor: pointer;
    color: var(--n-primary-color);

    &:hover {
      text-decoration: underline;
    }
  }
}

.file-pagination {
  padding: 12px 16px;
  border-top: 1px solid #e4e7ed;
  display: flex;
  justify-content: flex-end;
}

// ✅ 20260604-新增：文件数量统计
.file-count-info {
  padding: 8px 16px;
  font-size: 12px;
  color: #909399;
  text-align: right;
}

.context-menu {
  position: fixed;
  background: rgb(var(--container-bg-color));
  border: 1px solid #e4e7ed;
  border-radius: 4px;
  box-shadow: 0 2px 12px rgba(0, 0, 0, 0.1);
  padding: 4px 0;
  z-index: 9999;
  min-width: 150px;
  max-height: 75vh;
  overflow-y: auto;
  overflow-x: hidden;

  .context-menu-item {
    display: flex;
    align-items: center;
    padding: 8px 16px;
    cursor: pointer;
    font-size: 13px;
    white-space: nowrap;
    gap: 8px;

    &:hover {
      background: var(--surface-bg-color);
    }

    &.danger {
      color: #f56c6c;
    }

    .n-icon {
      margin-right: 8px;
    }
  }
}

.file-icon-folder { color: #FBBF24; }
.file-icon-image { color: #10B981; }
.file-icon-video { color: #8B5CF6; }
.file-icon-audio { color: #EC4899; }
.file-icon-pdf { color: #EF4444; }
.file-icon-word { color: #3B82F6; }
.file-icon-excel { color: #22C55E; }
.file-icon-ppt { color: #F97316; }
.file-icon-text { color: #6B7280; }
.file-icon-zip { color: #8B5CF6; }
.file-icon-file { color: #6B7280; }

// ✅ 20260909-新增：文件上传进度条样式
.upload-progress-bar {
  background: rgb(var(--container-bg-color, 255 255 255));
  border-bottom: 1px solid #e4e7ed;
  padding: 12px 16px;
}

.upload-progress-content {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.upload-progress-info {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 13px;
}

.upload-progress-text {
  color: #606266;
  flex: 1;
}

.upload-filename {
  color: #909399;
  font-size: 12px;
  max-width: 200px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.upload-progress-track {
  height: 4px;
  background: #e4e7ed;
  border-radius: 2px;
  overflow: hidden;
}

.upload-progress-fill {
  height: 100%;
  background: linear-gradient(90deg, #409eff, #67c23a);
  border-radius: 2px;
  transition: width 0.3s ease;
}

.upload-progress-status {
  display: flex;
  align-items: center;
  justify-content: space-between;
  font-size: 13px;

  .status-success {
    color: #67c23a;
    font-weight: 500;
  }

  .status-error {
    color: #f56c6c;
    font-weight: 500;
  }
}

// ✅ 20260909-新增：分片上传任务面板样式
.upload-panel {
  background: rgb(var(--container-bg-color, 255 255 255));
  border-bottom: 1px solid #e4e7ed;
  padding: 16px;
  margin-bottom: 16px;
  border-radius: 8px;
  box-shadow: 0 2px 8px rgba(0, 0, 0, 0.1);
}

.upload-panel-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 12px;
  padding-bottom: 8px;
  border-bottom: 1px solid #e4e7ed;
}

.upload-panel-title {
  font-size: 14px;
  font-weight: 500;
  color: #303133;
}

.upload-panel-actions {
  display: flex;
  gap: 8px;
}

.upload-task-list {
  display: flex;
  flex-direction: column;
  gap: 12px;
  max-height: 400px;
  overflow-y: auto;
}

.upload-task-item {
  display: flex;
  flex-direction: column;
  gap: 10px;
  padding: 12px;
  background: #f5f7fa;
  border-radius: 6px;
  border: 1px solid #e4e7ed;
  transition: all 0.3s ease;

  &:hover {
    border-color: #409eff;
    box-shadow: 0 2px 4px rgba(64, 158, 255, 0.1);
  }
}

.upload-task-info {
  display: flex;
  justify-content: space-between;
  align-items: center;
}

.upload-task-name {
  font-size: 13px;
  color: #303133;
  max-width: 400px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  font-weight: 500;
}

.upload-task-meta {
  display: flex;
  gap: 12px;
  font-size: 12px;
  color: #909399;
  align-items: center;
}

.upload-task-duplicate {
  color: #67c23a;
  font-weight: 500;
  background: #f0f9ff;
  padding: 2px 6px;
  border-radius: 3px;
}

.upload-task-chunks {
  color: #409eff;
  background: #ecf5ff;
  padding: 2px 6px;
  border-radius: 3px;
}

.upload-task-speed {
  color: #e6a23c;
  background: #fef9e7;
  padding: 2px 6px;
  border-radius: 3px;
}

.upload-task-progress {
  display: flex;
  align-items: center;
  gap: 12px;
}

.upload-task-progress-bar {
  flex: 1;
  height: 8px;
  background: #e4e7ed;
  border-radius: 4px;
  overflow: hidden;
}

.upload-task-progress-fill {
  height: 100%;
  background: linear-gradient(90deg, #409eff, #67c23a);
  border-radius: 4px;
  transition: width 0.3s ease;
}

.upload-task-status-text {
  font-size: 13px;
  color: #606266;
  min-width: 50px;
  text-align: right;
  font-weight: 500;
}

.upload-task-actions {
  display: flex;
  justify-content: flex-end;
  gap: 8px;
  align-items: center;
}

.upload-task-completed {
  color: #67c23a;
  font-size: 13px;
  font-weight: 500;
  background: #f0f9ff;
  padding: 4px 8px;
  border-radius: 4px;
}

.upload-task-error {
  color: #f56c6c;
  font-size: 13px;
  font-weight: 500;
  background: #fef0f0;
  padding: 4px 8px;
  border-radius: 4px;
}

// ✅ 20260604-新增：日志抽屉样式
.log-content {
  padding: 16px;
}

// ✅ 20260604-新增：权限抽屉样式
.authority-content {
  padding: 16px;

  .authority-footer {
    margin-top: 24px;
    text-align: right;
  }
}
</style>
