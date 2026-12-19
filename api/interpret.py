"""
Vercel Serverless Function 入口
Vercel 会把 /api/* 的所有请求都转发给这个 Flask app
"""
import os
import json
import urllib.request
import urllib.error
from flask import Flask, request, jsonify

app = Flask(__name__)


@app.route('/api/interpret', methods=['POST'])
def interpret():
    payload = request.get_json(force=True, silent=True) or {}

    # 优先使用请求体里的 apiKey（朋友自己的 Key），否则用环境变量里的
    api_key = (payload.get('apiKey', '') or '').strip() or os.environ.get('GLM_API_KEY', '')

    if not api_key:
        return jsonify({
            'ok': False,
            'error': '未配置 API Key。请在页面输入你的智谱 API Key，或在 Vercel 环境变量中设置 GLM_API_KEY',
            'text': None,
        })

    stick = payload.get('stick', {})
    style = payload.get('style', 'classic')
    cause = payload.get('cause', 'none')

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
        'model': os.environ.get('GLM_MODEL', 'glm-4-flash'),
        'messages': [
            {'role': 'system', 'content': system_prompt},
            {'role': 'user', 'content': user_prompt},
        ],
        'temperature': 0.8,
        'max_tokens': 500,
    }

    req = urllib.request.Request(
        os.environ.get('GLM_ENDPOINT', 'https://open.bigmodel.cn/api/paas/v4/chat/completions'),
        data=json.dumps(body).encode('utf-8'),
        headers={
            'Authorization': f'Bearer {api_key}',
            'Content-Type': 'application/json',
        },
        method='POST',
    )

    try:
        with urllib.request.urlopen(req, timeout=25) as resp:
            data = json.loads(resp.read().decode('utf-8'))
            text = data['choices'][0]['message']['content'].strip()
            return jsonify({
                'ok': True,
                'text': text,
                'model': os.environ.get('GLM_MODEL', 'glm-4-flash'),
            })
    except urllib.error.HTTPError as e:
        err_body = e.read().decode('utf-8', errors='ignore')
        return jsonify({
            'ok': False,
            'error': f'GLM API HTTP {e.code}',
            'detail': err_body[:300],
            'text': None,
        })
    except Exception as e:
        return jsonify({
            'ok': False,
            'error': f'{type(e).__name__}: {e}',
            'text': None,
        })


# Vercel 需要这个导出
app
