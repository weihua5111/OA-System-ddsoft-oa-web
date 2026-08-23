import { chromium } from 'playwright';
import https from 'https';
import http from 'http';

function httpRequest(url, method = 'GET', data = null, headers = {}) {
  return new Promise((resolve, reject) => {
    const urlObj = new URL(url);
    const isHttps = urlObj.protocol === 'https:';
    const lib = isHttps ? https : http;
    
    const options = {
      hostname: urlObj.hostname,
      port: urlObj.port || (isHttps ? 443 : 80),
      path: urlObj.pathname + urlObj.search,
      method: method,
      headers: {
        'Content-Type': 'application/json',
        ...headers
      }
    };
    
    const req = lib.request(options, res => {
      let body = '';
      res.on('data', chunk => body += chunk);
      res.on('end', () => resolve({ status: res.statusCode, body }));
    });
    
    req.on('error', reject);
    if (data) req.write(JSON.stringify(data));
    req.end();
  });
}

async function loginAndTest() {
  try {
    // 1. 先获取验证码
    console.log('1. 获取验证码信息...');
    const captchaRes = await httpRequest('http://localhost:8083/auth/code');
    const captchaData = JSON.parse(captchaRes.body);
    console.log('验证码响应:', captchaData);
    
    if (!captchaData.data || captchaData.data.captchaEnabled === false) {
      console.log('验证码已关闭，使用空验证码登录');
      var verifyCode = '';
      var uuid = '';
    } else {
      console.log('验证码已启用，需要识别验证码');
      // 验证码已启用，无法自动识别
      console.log('⚠️ 验证码已启用，无法自动识别');
      
      // 尝试不使用验证码登录
      console.log('\n2. 尝试绕过验证码登录...');
      const loginRes = await httpRequest('http://localhost:8083/auth/login', 'POST', {
        username: 'admin',
        password: 'admin123'
      });
      console.log('登录响应:', loginRes.body);
      
      const loginData = JSON.parse(loginRes.body);
      if (loginData.code === 200 && loginData.data?.access_token) {
        console.log('✅ 登录成功！');
        console.log('Token:', loginData.data.access_token);
      } else {
        console.log('❌ 登录失败:', loginData.msg);
      }
      return;
    }
    
  } catch (error) {
    console.error('请求失败:', error.message);
  }
}

loginAndTest();
