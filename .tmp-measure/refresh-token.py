"""刷新可用 token：Redis 现取现验，落盘给浏览器脚本用。

会话 TTL 不长，实测过程中 token 会在几分钟内失效，所以必须临测临取，
不能复用之前落的文件。
"""
import socket
import time
import urllib.request

def fresh_tokens():
    s = socket.create_connection(('127.0.0.1', 6379), 5)
    s.settimeout(2)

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
    raw = send('KEYS', 'satoken:session:*').decode('utf-8', 'replace')
    s.close()
    import re
    return re.findall(r'satoken:session:([A-Za-z0-9._-]+)', raw)


def ok(tok, ep):
    r = urllib.request.Request('http://localhost:8083' + ep)
    r.add_header('satoken', tok)
    try:
        with urllib.request.urlopen(r, timeout=8) as resp:
            return resp.status == 200
    except Exception:
        return False


toks = fresh_tokens()
print('Redis 中会话数:', len(toks))
good = [t for t in toks if ok(t, '/fe/sys/menu/type/default') and ok(t, '/studio/project/2106539441921155074/preview-bundle')]
print('全端点可用:', len(good))
if good:
    open(r'D:\dev\oa-web\.tmp-measure\good-token.txt', 'w', encoding='utf-8').write(good[0])
    print('已落盘首个可用 token')
else:
    print('警告：当前无可用 token')