"""走一遍真实账密登录：取验证码 → 从 Redis 读答案 → 登录换 refresh cookie。

只用于本地实测采集请求时序，不改任何服务端配置。

Redis 读取用「每次新建连接、只发一条命令」的方式：复用连接时 recv 会一次带回
多条回复的尾巴，长度前缀串到下一条头上（验证码答案前多出 \\x03就是这么来的）。
新建连接只发一条就没有这个问题，也省掉了缓冲管理。
"""
import json
import socket
import time
import urllib.error
import urllib.request

BASE = 'http://localhost:8083'


def redis_get(key):
    """单命令读取：新连接 → AUTH → SELECT → GET，逐条读完再关。"""
    s = socket.create_connection(('127.0.0.1', 6379), 5)
    s.settimeout(3)

    def send(*a):
        out = f'*{len(a)}\r\n'.encode()
        for x in a:
            x = str(x).encode()
            out += b'$' + str(len(x)).encode() + b'\r\n' + x + b'\r\n'
        s.sendall(out)
        time.sleep(0.35)
        buf = b''
        try:
            while True:
                buf += s.recv(65536)
        except socket.timeout:
            pass
        return buf

    send('AUTH', '1258zaq')
    send('SELECT', 2)
    raw = send('GET', key).decode('utf-8', 'replace')
    s.close()
    lines = raw.split('\r\n')
    for i, p in enumerate(lines):
        if p.startswith('$') and i + 1 < len(lines):
            return lines[i + 1]
    return raw.strip()


def call(path, body=None, method=None, headers=None):
    data = json.dumps(body).encode() if body is not None else None
    r = urllib.request.Request(BASE + path, data=data, method=method or ('POST' if data else 'GET'))
    if data:
        r.add_header('Content-Type', 'application/json')
    for k, v in (headers or {}).items():
        r.add_header(k, v)
    try:
        with urllib.request.urlopen(r, timeout=15) as resp:
            return resp.status, resp.read().decode('utf-8', 'replace'), dict(resp.headers)
    except urllib.error.HTTPError as e:
        return e.code, e.read().decode('utf-8', 'replace'), dict(e.headers)


st, body, _ = call('/auth/code', None, 'GET')
info = json.loads(body)
if info.get('code') != 200:
    raise SystemExit(f'取验证码失败: {body[:200]}')
uuid = info['data']['uuid']

code = redis_get(f'global:captcha_codes:{uuid}')
print('验证码答案 =', repr(code))

st, body, hdrs = call(
    '/auth/login',
    {
        'username': 'admin',
        'password': '123456',
        'code': code,
        'uuid': uuid,
        'clientId': 'e5cd7e4891bf95d1d19206ce24a7b32e',
        'grantType': 'password',
        'tenantId': '000000',
    },
)
print('login ->', st, body[:300])
setc = hdrs.get('Set-Cookie', '')
print('Set-Cookie:', setc[:220])

with open(r'D:\dev\oa-web\.tmp-measure\login-result.txt', 'w', encoding='utf-8') as f:
    f.write(f'{st}\n{body}\n{setc}')