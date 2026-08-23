<template>
  <div class="uni-login-container">
    <!-- SSO 登录区域 (优先) -->
    <div class="sso-section">
      <el-button
        type="primary"
        size="large"
        :loading="ssoLoading"
        class="sso-btn"
        @click="handleSSOLogin"
      >
        <el-icon class="el-icon--left"><Key /></el-icon>
        企业统一登录 (SSO)
      </el-button>
      <p class="sso-tip">
        <el-icon><InfoFilled /></el-icon>
        使用企业账号一键登录，免注册
      </p>
    </div>

    <!-- 分隔线 -->
    <el-divider>
      <span class="divider-text">或使用本地账号登录</span>
    </el-divider>

    <!-- 本地登录表单 (兜底) -->
    <div class="local-section">
      <el-form
        ref="formRef"
        :model="form"
        :rules="rules"
        label-width="0"
      >
        <el-form-item prop="username">
          <el-input
            v-model="form.username"
            placeholder="请输入用户名"
            prefix-icon="User"
            size="large"
            clearable
          />
        </el-form-item>

        <el-form-item prop="password">
          <el-input
            v-model="form.password"
            type="password"
            placeholder="请输入密码"
            prefix-icon="Lock"
            size="large"
            show-password
            clearable
            @keyup.enter="handleLocalLogin"
          />
        </el-form-item>

        <el-form-item>
          <el-button
            type="primary"
            :loading="localLoading"
            class="local-btn"
            size="large"
            @click="handleLocalLogin"
          >
            本地登录
          </el-button>
        </el-form-item>
      </el-form>
    </div>

    <!-- 错误提示 -->
    <el-alert
      v-if="errorMsg"
      :title="errorMsg"
      type="error"
      show-icon
      :closable="true"
      class="error-tip"
      @close="errorMsg = ''"
    />
  </div>
</template>

<script setup lang="ts">
import { ref, reactive } from 'vue'
import { ElMessage } from 'element-plus'
import { saveLoginData } from '@/views/design/utils/sso'
import { ssoLogin as apiSSOLogin } from '@/views/design/utils/ssoApi'

// 20260324-开发-统一登录组件
// 功能：提供SSO 优先 + 本地登录兜底的登录方式
const props = defineProps<{
  /** 本地登录接口函数 */
  localLoginApi?: (username: string, password: string) => Promise<any>
}>()

const emit = defineEmits<{
  (e: 'success', data: any): void
  (e: 'error', error: string): void
}>()

// ==================== 状态 ====================
const ssoLoading = ref(false)
const formRef = ref()
const localLoading = ref(false)
const errorMsg = ref('')
const form = reactive({
  username: '',
  password: ''
})

const rules = {
  username: [{ required: true, message: '请输入用户名', trigger: 'blur' }],
  password: [
    { required: true, message: '请输入密码', trigger: 'blur' }
  ]
}

// ==================== SSO 登录 (优先) ====================
function handleSSOLogin() {
  ssoLoading.value = true
  errorMsg.value = ''

  try {
    // 跳转到 SSO Center
    const redirectUrl = encodeURIComponent(window.location.href)
    const ssoUrl = import.meta.env.VITE_SSO_URL || 'http://localhost:9000'

    window.location.href = `${ssoUrl}/login?redirect=${redirectUrl}&appId=${import.meta.env.VITE_APP_ID}`
  } catch (error: any) {
    errorMsg.value = 'SSO 服务不可用，请使用本地登录'
    ElMessage.warning('SSO 跳转失败，已切换到本地登录')
  } finally {
    ssoLoading.value = false
  }
}

// ==================== 本地登录 (兜底) ====================
async function handleLocalLogin() {
  if (!formRef.value) return

  await formRef.value.validate(async (valid: boolean) => {
    if (!valid) return

    localLoading.value = true
    errorMsg.value = ''

    try {
      let result: any

      if (props.localLoginApi) {
        // 使用传入的接口
        result = await props.localLoginApi(form.username, form.password)
      } else {
        // 调用本地登录 API
        result = await apiSSOLogin(form.username, form.password)
      }

      if (result.success) {
        // 关键：使用统一存储到相同的 Key
        const token = result.token || getLoginToken() || 'local-token-' + Date.now()
        const user = result.user || {
          userId: result.userId,
          username: form.username,
          name: form.username,
          roles: []
        }

        saveLoginData(token, user, 'local')

        ElMessage.success('登录成功')
        emit('success', result)
      } else {
        errorMsg.value = result.error || result.msg || '登录失败'
        emit('error', errorMsg.value)
      }
    } catch (error: any) {
      errorMsg.value = error.message || '登录失败，请检查网络或联系管理员'
      emit('error', errorMsg.value)
    } finally {
      localLoading.value = false
    }
  })
}

// ==================== SSO 回调处理 ====================
// 在页面加载时调用
function handleSSOCallback() {
  const urlParams = new URLSearchParams(window.location.search)
  const token = urlParams.get('token')
  const error = urlParams.get('error')
  const userStr = urlParams.get('user')

  if (error) {
    errorMsg.value = 'SSO 登录失败: ' + decodeURIComponent(error)
    ElMessage.error('SSO 登录失败，请使用本地登录')
    return false
  }

  if (token) {
    // 关键：使用统一方法存储
    let user = null
    if (userStr) {
      try {
        user = JSON.parse(decodeURIComponent(userStr))
      } catch (e) {
        // 忽略
      }
    }

    if (user) {
      saveLoginData(token, user, 'sso')
      ElMessage.success('SSO 登录成功')
      emit('success', { token, user })
    }

    // 清理 URL 参数
    window.history.replaceState({}, document.title, window.location.pathname)

    return true
  }

  return false
}

// 暴露给外部
defineExpose({
  handleSSOCallback
})
</script>

<style scoped>
.uni-login-container {
  width: 100%;
  max-width: 380px;
  padding: 20px;
}

.sso-section {
  text-align: center;
  margin-bottom: 16px;
}

.sso-btn {
  width: 100%;
  height: 48px;
  font-size: 16px;
  font-weight: 500;
}

.sso-tip {
  color: #909399;
  font-size: 12px;
  margin-top: 12px;
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 4px;
}

.divider-text {
  color: #c0c4cc;
  font-size: 12px;
}

.local-section {
  margin-top: 10px;
}

.local-btn {
  width: 100%;
  height: 42px;
}

.error-tip {
  margin-top: 16px;
}
</style>
