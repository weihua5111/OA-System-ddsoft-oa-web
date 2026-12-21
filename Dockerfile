# ============================================================
# oa-web 生产镜像（多阶段构建：Node 构建 → Nginx 托管静态产物）
#
# 【为什么必须用 Nginx，不能用 node 直接跑】
#   oa-web 是 Vue3 + Vite 的**纯前端 SPA**，构建产物就是一堆静态文件
#   （index.html + assets/*.js|css）。它不需要 Node 运行时。
#   但 Nginx 干三件 Node 干不了的事：
#     ① history 路由回落：直接访问 /system/user 这类深层链接要回落到 index.html，
#        否则 404（Vue Router 的 history 模式不会用 hash）；
#     ② 同源反代：把 /dev-api/ 转发给后端，让浏览器看到的全是同源请求
#        （不跨域、不用写死后端地址，IP 和域名两个入口都能用）；
#     ③ 静态资源缓存：带 hash 的 js/css 长缓存，index.html 不缓存。
#
# 【构建】docker build -t oa-web:2.0.0 .
# 【运行】docker run -d --name oa-web -p 8080:80 oa-web:2.0.0
# ============================================================

# ---------- 阶段一：构建前端产物 ----------
FROM node:24-alpine AS builder

# pnpm 的 store 与构建缓存目录，留在镜像层里可复用（重复构建会快很多）
ENV PNPM_HOME=/pnpm
ENV PATH=$PNPM_HOME:$PATH
RUN corepack enable && corepack prepare pnpm@10.32.1 --activate

WORKDIR /app

# 构建期 Node 堆上限：项目体量大，默认堆（约 4GB）会被打爆（实测 heap out of memory）。
# 宿主机构建时给到 12GB 可稳定通过；容器内同理，按 Docker 可用内存调整。
ENV NODE_OPTIONS=--max-old-space-size=12288

# ---------- 构建期配置：直接用仓库里的生产模板当 .env.prod ----------
# 为什么不用 ARG/ENV 一个个声明 VITE_ 变量：
#   vite.config.mts 在**构建期**就要读一批变量（图标前缀 VITE_ICON_PREFIX /
#   VITE_ICON_LOCAL_PREFIX、base VITE_BASE_URL、代理开关 VITE_HTTP_PROXY …），
#   少声明一个就是 `Cannot read properties of undefined (reading 'replace')` 直接崩。
#   逐个声明 = 一份随时会漏的清单；用 env 文件 = 一份完整配置。
#
# 为什么用 .env.prod.example 而不是 .env.prod：
#   .env.prod 是本机实际配置（含内网拓扑），已被 .gitignore 排除，也被 .dockerignore 排除；
#   .env.prod.example 是入库的、去掉密钥的生产模板，Docker 构建就用它。
#   想换配置：把 .env.prod.example 换成你们自己的生产配置再构建，或在 CI 里覆盖这一行。
# 注意：VITE_ 变量会被内联进产物，等同公开发布 —— 这里只放公开信息，绝不放密钥。
COPY .env.prod.example /app/.env.prod

# 先只拷依赖清单 → 这一层在依赖不变时会命中缓存，改代码不用重装依赖
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml .npmrc ./
COPY packages ./packages

# 国内网络装依赖慢，装不上时可加 --registry=https://registry.npmmirror.com
RUN --mount=type=cache,id=pnpm-store,target=/pnpm/store \
    pnpm install --frozen-lockfile

# 再拷源码并构建
COPY . .
RUN pnpm build

# ---------- 阶段二：Nginx 托管产物 ----------
FROM nginx:1.30.9 AS runtime

# Nginx 配置模板里用到的环境变量的默认值。
# 有了这行，即使 docker run 时不传环境变量，Nginx 配置也能正常生成（不会因为
# ${OA_BACKEND_HOST} 没被替换而启动失败）；compose / docker run 传的值会覆盖它们。
#
# OA_TLS_* 是 TLS 证书的期望位置：入口脚本按这两个文件**是否存在且非空**
# 自动决定用 HTTPS 还是 HTTP，有证书就上 443，没证书就用 80。
#
# 20261114（审计 H8）：
#   OA_REQUIRE_HTTPS=Y  → 无证书时拒绝启动（生产建议开启，避免明文回落）；
#   OA_REDIRECT_HOST    → 填正式域名；OA_REQUIRE_HTTPS=Y 时必填（否则拒绝启动），
#                          防止 301 跳转沿用客户端 Host 头造成开放重定向。
# nginx 官方镜像的 master 进程需要 root 绑定 80/443，**worker 已由镜像自带的
# `user nginx;` 以非特权用户运行**。要进一步降权请在编排层加
# `--cap-drop=ALL --cap-add=NET_BIND_SERVICE --read-only` 并挂载 tmpfs 到
# /var/cache/nginx /var/run；直接加 USER 会让容器无法绑定特权端口。
ENV OA_BACKEND_HOST=host.docker.internal \
    OA_BACKEND_PORT=8083 \
    OA_ONLYOFFICE_HOST=host.docker.internal \
    OA_ONLYOFFICE_PORT=8078 \
    OA_REQUIRE_HTTPS=N \
    OA_TLS_CERT_FILE=/etc/nginx/certs/fullchain.pem \
    OA_TLS_KEY_FILE=/etc/nginx/certs/privkey.pem

# 官方镜像的 docker-entrypoint 会把 /etc/nginx/templates/*.template
# 里的 ${变量} 用容器环境变量替换后生成 /etc/nginx/conf.d/*.conf
# → 后端地址可以通过环境变量改，不用重新打镜像
#
# 模板放在 templates-src 而不是 templates/：官方 entrypoint 会渲染 templates/
# 下的**每一个** .template，而我们需要「有证书才渲染跳转配置」，
# 所以由自己的入口脚本先挑好要渲染哪几个，再放进 templates/。
COPY deploy/templates/default.conf.template  /etc/nginx/templates-src/default.conf.template
COPY deploy/templates/redirect.conf.template /etc/nginx/templates-src/redirect.conf.template

# 安全响应头片段（被 default.conf.template 在 server 与静态资源 location 各 include 一次）
COPY deploy/nginx/security-headers.conf /etc/nginx/snippets/security-headers.conf

# 入口脚本：检测 TLS 证书 → 选 HTTP / HTTPS 模板 → 交棒给官方 entrypoint
# （sed 去掉 CRLF：Windows 上编辑的脚本若带 \r，sh 会报 "not found"）
COPY deploy/entrypoint.sh /docker-entrypoint-oa.sh
RUN sed -i 's/\r$//' /docker-entrypoint-oa.sh && chmod +x /docker-entrypoint-oa.sh

# 构建产物
COPY --from=builder /app/dist /usr/share/nginx/html

# 容器内以后台方式跑 nginx
EXPOSE 80 443

HEALTHCHECK --interval=30s --timeout=5s --start-period=10s --retries=3 \
  CMD wget -q -O /dev/null http://127.0.0.1/ || exit 1

ENTRYPOINT ["/docker-entrypoint-oa.sh"]
CMD ["nginx", "-g", "daemon off;"]
