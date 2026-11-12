#!/bin/sh
# ============================================================
# oa-web 容器入口脚本
#
# 【它解决什么问题】
#   官方 nginx 镜像的 entrypoint 只会做一件事：把 /etc/nginx/templates/*.template
#   里的 ${变量} 替换掉，生成 conf.d/*.conf。它**不会**判断该不该上 HTTPS。
#   而「上不上 HTTPS」取决于宿主机有没有把证书挂进来 —— 这是运行期才知道的事，
#   镜像构建期无从得知。
#
#   所以本脚本在官方 entrypoint 之前跑，做两件事：
#     ① 判断容器里有没有 TLS 证书；
#     ② 按结果挑选要渲染的模板，并生成 listen 片段（监听端口 + 证书指令）。
#   然后 exec 官方 entrypoint，渲染照旧由它完成。
#
# 【两种模式】
#   无证书（默认）：listen 80，纯 HTTP。
#     · 模板：default.conf.template（监听行来自 listen.conf 片段）
#
#   有证书：listen 443 ssl（HTTP/2），80 端口 301 跳转到 443。
#     · 模板：default.conf.template（同一份！）+ redirect.conf.template（80 跳转）
#
#   注意两种模式的 default.conf.template 是**同一份文件**：
#   两种模式唯一差别就是 listen 片段和「要不要多渲染一个 80 跳转 server」，
#   所以正文的 location 规则不存在「两份配置漂移」的风险。
#
# 【证书怎么给】
#   宿主机把证书目录挂进容器的 /etc/nginx/certs（默认），放两个文件：
#     fullchain.pem  证书链（fullchain）
#     privkey.pem    私钥
#   路径可用环境变量覆盖：
#     OA_TLS_CERT_FILE  默认 /etc/nginx/certs/fullchain.pem
#     OA_TLS_KEY_FILE   默认 /etc/nginx/certs/privkey.pem
#   两个文件都存在且非空 → 启用 HTTPS；否则 → 回落 HTTP。
#   （判定用 -s 而不是 -e：空文件也算「没有证书」，
#     因为 nginx 读到空证书会直接启动失败。）
# ============================================================

set -e

TPL_DIR="/etc/nginx/templates"
TPL_SRC="/etc/nginx/templates-src"
SNIPPET_DIR="/etc/nginx/snippets"
LISTEN_SNIPPET="$SNIPPET_DIR/listen.conf"

CERT_FILE="${OA_TLS_CERT_FILE:-/etc/nginx/certs/fullchain.pem}"
KEY_FILE="${OA_TLS_KEY_FILE:-/etc/nginx/certs/privkey.pem}"

mkdir -p "$TPL_DIR" "$SNIPPET_DIR"
# 清空模板目录：官方 entrypoint 会渲染这个目录下的**每一个** .template，
# 残留的旧模板会被一起渲染进 conf.d/，造成重复的 server 块。
rm -f "$TPL_DIR"/*.template 2>/dev/null || true

if [ -s "$CERT_FILE" ] && [ -s "$KEY_FILE" ]; then
  echo "[oa-web] 检测到 TLS 证书 → 启用 HTTPS（80 端口将 301 跳转到 443）"
  echo "[oa-web]   证书: $CERT_FILE"
  echo "[oa-web]   私钥: $KEY_FILE"

  # default.conf.template 在两种模式下是**同一份** ——
  # 差异（listen 端口、证书指令）全在 listen.conf 片段里。
  cp "$TPL_SRC/default.conf.template"  "$TPL_DIR/default.conf.template"
  cp "$TPL_SRC/redirect.conf.template" "$TPL_DIR/redirect.conf.template"

  # 443 的 server 块与 SSL 参数。listen 行用 default_server，
  # 保证即使以后加了别的 443 server 块，访问 https://<域名> 命中的也是这个。
  cat > "$LISTEN_SNIPPET" <<EOF
listen 443 ssl default_server;
listen [::]:443 ssl default_server;

http2 on;

ssl_certificate     ${CERT_FILE};
ssl_certificate_key ${KEY_FILE};

ssl_protocols TLSv1.2 TLSv1.3;
ssl_ciphers ECDHE-ECDSA-AES128-GCM-SHA256:ECDHE-RSA-AES128-GCM-SHA256:ECDHE-ECDSA-AES256-GCM-SHA384:ECDHE-RSA-AES256-GCM-SHA384:ECDHE-ECDSA-CHACHA20-POLY1305:ECDHE-RSA-CHACHA20-POLY1305;
ssl_prefer_server_ciphers off;

ssl_session_cache   shared:SSL:10m;
ssl_session_timeout 1d;
ssl_session_tickets off;
EOF
else
  echo "[oa-web] 未检测到 TLS 证书 → 使用 HTTP（80 端口）"
  echo "[oa-web]   期望的证书位置: $CERT_FILE"
  echo "[oa-web]   期望的私钥位置: $KEY_FILE"
  echo "[oa-web]   提示：把证书挂进容器这两个位置后重启容器，即自动切换为 HTTPS"

  cp "$TPL_SRC/default.conf.template" "$TPL_DIR/default.conf.template"

  cat > "$LISTEN_SNIPPET" <<EOF
listen 80 default_server;
listen [::]:80 default_server;
EOF
fi

# 20261112-chenweihua：HTTP→HTTPS 跳转主机（审计 L10）。部署时设 OA_REDIRECT_HOST=你的域名
# 可杜绝 Host 头注入开放重定向；未设时回退 nginx 变量 $host 保持旧行为（字面量透传给模板）
export OA_REDIRECT_HOST="${OA_REDIRECT_HOST:-\$host}"

# 交棒给官方 entrypoint：它负责 envsubst 渲染 + 处理 ipv6 / 各类 env 文件。
exec /docker-entrypoint.sh "$@"
