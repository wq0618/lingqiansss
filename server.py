"""
灵签 · 后端代理
- 前端调用 POST /api/interpret
- 服务端转发请求到智谱 BigModel (GLM-4-Flash)
- API Key 从环境变量 / .env 文件读取，不写入源码
"""
import os
import json
import urllib.request
import urllib.error
from flask import Flask, request, jsonify, send_from_directory
from dotenv import load_dotenv

# 加载 .env 文件（如果存在）
load_dotenv()

app = Flask(__name__, static_folder='.', static_url_path='')

# ============ 配置 ============
GLM_API_KEY = os.getenv('GLM_API_KEY', '')
GLM_ENDPOINT = os.getenv('GLM_ENDPOINT', 'https://open.bigmodel.cn/api/paas/v4/chat/completions')
GLM_MODEL = os.getenv('GLM_MODEL', 'glm-4-flash')
PORT = int(os.getenv('PORT', '8000'))

# 前端静态文件目录（与 server.py 同级）
FRONTEND_DIR = os.path.dirname(os.path.abspath(__file__))


# ============ 路由：静态首页 ============
@app.route('/')
def index():
    return send_from_directory(FRONTEND_DIR, 'index.html')


# ============ 路由：静态资源（css/js） ============
@app.route('/<path:path>')
def static_files(path):
    full = os.path.join(FRONTEND_DIR, path)
    if os.path.isfile(full):
        return send_from_directory(FRONTEND_DIR, path)
    # SPA fallback
    return send_from_directory(FRONTEND_DIR, 'index.html')


# ============ 路由：AI 解读代理 ============
@app.route('/api/interpret', methods=['POST'])
def interpret():
    payload = request.get_json(force=True, silent=True) or {}

    # 优先使用请求体里的 apiKey（朋友自己的 Key），否则用 .env 里的
    api_key = payload.get('apiKey', '').strip() or GLM_API_KEY

    if not api_key:
        return jsonify({
            'ok': False,
            'error': '未配置 API Key。请在页面输入你的智谱 API Key，或在 .env 文件中设置 GLM_API_KEY=xxx',
            'text': None,
        }), 200

    stick = payload.get('stick', {})
    style = payload.get('style', 'classic')
    cause = payload.get('cause', 'none')

    # 风格 → 中文说明
    style_map = {
        'classic': '古典解签风格：文言雅致，引经据典，语气庄重',
        'modern': '现代幽默风格：轻松活泼，用网络梗和表情包式语言，接地气',
        'savage': '毒舌吐槽风格：犀利一针见血，讽刺但不刻薄，带点黑色幽默',
    }
    cause_map = {
        'none': '不针对具体事由，泛泛解读',
        'career': '结合事业/工作运势解读',
        'love': '结合感情/桃花运势解读',
        'study': '结合学业/考试运势解读',
        'health': '结合健康/身心运势解读',
    }

    system_prompt = (
        '你是一位精通寺庙签文解读的解签先生。'
        f'本次解读风格：{style_map.get(style, style_map["classic"])}。'
        f'结合事由：{cause_map.get(cause, cause_map["none"])}。'
        '请用 150~250 字给出白话解读和具体建议，结尾加一句点睛之言。'
        '不要复述签文原文，直接给出解读。'
    )

    user_prompt = (
        f'请解读以下签文：\n'
        f'签号：{stick.get("no", "?")}\n'
        f'吉凶：{stick.get("level", "zhong")}\n'
        f'签诗：{stick.get("poem", "")}\n'
        f'签解：{stick.get("jie", "")}\n'
    )

    body = {
        'model': GLM_MODEL,
        'messages': [
            {'role': 'system', 'content': system_prompt},
            {'role': 'user', 'content': user_prompt},
        ],
        'temperature': 0.8,
        'max_tokens': 500,
    }

    req = urllib.request.Request(
        GLM_ENDPOINT,
        data=json.dumps(body).encode('utf-8'),
        headers={
            'Authorization': f'Bearer {api_key}',
            'Content-Type': 'application/json',
        },
        method='POST',
    )

    try:
        with urllib.request.urlopen(req, timeout=30) as resp:
            data = json.loads(resp.read().decode('utf-8'))
            text = data['choices'][0]['message']['content'].strip()
            return jsonify({'ok': True, 'text': text, 'model': GLM_MODEL})
    except urllib.error.HTTPError as e:
        err_body = e.read().decode('utf-8', errors='ignore')
        print(f'[GLM API Error] HTTP {e.code}: {err_body[:300]}')
        return jsonify({
            'ok': False,
            'error': f'GLM API HTTP {e.code}',
            'detail': err_body[:300],
            'text': None,
        }), 200
    except Exception as e:
        print(f'[GLM API Error] {type(e).__name__}: {e}')
        return jsonify({
            'ok': False,
            'error': f'{type(e).__name__}: {e}',
            'text': None,
        }), 200


# ============ 启动 ============
if __name__ == '__main__':
    if not GLM_API_KEY:
        print('\n⚠️  警告：GLM_API_KEY 未配置！')
        print('   请复制 .env.example 为 .env，并填入你的智谱 API Key')
        print('   申请地址：https://open.bigmodel.cn/usercenter/apikeys\n')
    else:
        masked = GLM_API_KEY[:4] + '****' + GLM_API_KEY[-4:] if len(GLM_API_KEY) > 8 else '****'
        print(f'✓ GLM API Key 已加载：{masked}')
        print(f'✓ 模型：{GLM_MODEL}')
        print(f'✓ 端点：{GLM_ENDPOINT}\n')

    print(f'🚀 灵签服务已启动：http://localhost:{PORT}')
    app.run(host='0.0.0.0', port=PORT, debug=False)
