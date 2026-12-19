/* ============================================================
   灵签 · 主应用
   路由 / 签筒管理 / 抽签算法 / 摇签动画 / AI解读 / 分享卡片
   ============================================================ */

(() => {
  'use strict';

  /* ============ 1. 存储层（localStorage） ============ */
  const Store = {
    KEY_TUBES: 'lingqian.tubes.v1',
    KEY_HISTORY: 'lingqian.history.v1',
    drawCache: {}, // 内存中"不重复抽取"的已抽集合

    getTubes() {
      try { return JSON.parse(localStorage.getItem(this.KEY_TUBES)) || null; }
      catch (e) { return null; }
    },
    setTubes(tubes) {
      localStorage.setItem(this.KEY_TUBES, JSON.stringify(tubes));
    },
    ensureDefault() {
      let tubes = this.getTubes();
      if (!tubes || !Array.isArray(tubes)) {
        tubes = [Data.DEFAULT_TUBE];
        this.setTubes(tubes);
      }
      return tubes;
    },
    saveTube(tube) {
      const tubes = this.ensureDefault();
      const idx = tubes.findIndex(t => t.id === tube.id);
      if (idx >= 0) tubes[idx] = tube;
      else tubes.unshift(tube);
      this.setTubes(tubes);
      return tube;
    },
    removeTube(id) {
      const tubes = this.ensureDefault().filter(t => t.id !== id);
      this.setTubes(tubes);
    },
    getTube(id) {
      return this.ensureDefault().find(t => t.id === id);
    },

    getHistory() {
      try { return JSON.parse(localStorage.getItem(this.KEY_HISTORY)) || []; }
      catch (e) { return []; }
    },
    pushHistory(entry) {
      const list = this.getHistory();
      list.unshift(entry);
      if (list.length > 100) list.length = 100;
      localStorage.setItem(this.KEY_HISTORY, JSON.stringify(list));
    },
  };

  /* ============ 2. 全局状态 ============ */
  const State = {
    currentTubeId: 'default-guanyin',
    currentStick: null,      // 当前抽到的签
    drawnSet: new Set(),     // 本次不重复抽取已用签号
    aiStyle: 'classic',
    aiCause: 'none',
    userApiKey: localStorage.getItem('lingqian.apiKey') || '',  // 浏览器本地存的 Key
    // AI API endpoint: 优先 ?api= 参数，否则相对路径 /api/interpret
    apiEndpoint: new URLSearchParams(location.search).get('api') || '/api/interpret',
  };

  /* ============ 3. 工具函数 ============ */
  const $ = (sel) => document.querySelector(sel);
  const $$ = (sel) => document.querySelectorAll(sel);

  function toast(msg) {
    const el = $('#toast');
    el.textContent = msg;
    el.hidden = false;
    clearTimeout(el._t);
    el._t = setTimeout(() => { el.hidden = true; }, 1800);
  }

  function uid() {
    return 'tube-' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
  }

  /* ============ 4. 路由（hash） ============ */
  const Routes = {
    home: 'page-home',
    draw: 'page-draw',
    result: 'page-result',
    ai: 'page-ai',
    create: 'page-create',
    my: 'page-my',
  };

  function navigate(name) {
    // 特殊参数：?tube=xxx 表示直接打开指定签筒抽签
    const urlTube = new URLSearchParams(location.search).get('tube');
    if (urlTube && name === 'draw') {
      const t = Store.getTube(urlTube);
      if (t) State.currentTubeId = t.id;
    }

    Object.values(Routes).forEach(id => $('#' + id).classList.remove('active'));
    $('#' + Routes[name]).classList.add('active');
    window.scrollTo({ top: 0, behavior: 'smooth' });

    // 顶栏高亮
    $$('.topnav a').forEach(a => a.classList.toggle('active', a.dataset.nav === name));

    // 进入特定页面时的初始化
    if (name === 'draw') onEnterDraw();
    if (name === 'home') renderHomeRecent();
    if (name === 'my') renderMyPage();
    if (name === 'result') renderResultPage();
  }

  function onHashChange() {
    const hash = location.hash.replace(/^#\//, '') || 'home';
    navigate(hash);
  }

  /* ============ 5. 首页：最近签筒 ============ */
  function renderHomeRecent() {
    const tubes = Store.ensureDefault();
    const list = $('#home-recent-list');
    const recent = tubes.slice(0, 5);
    if (!recent.length) {
      list.innerHTML = '<li><span class="name">暂无签筒</span></li>';
      return;
    }
    list.innerHTML = recent.map(t => `
      <li data-tube="${t.id}">
        <span class="name">${escapeHtml(t.name)}</span>
        <span class="count">${t.drawCount || 0} 次抽签</span>
      </li>
    `).join('');
    list.querySelectorAll('li').forEach(li => {
      li.addEventListener('click', () => {
        State.currentTubeId = li.dataset.tube;
        location.hash = '#/draw';
      });
    });
  }

  function escapeHtml(s) {
    return String(s || '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  }

  /* ============ 6. 抽签页 ============ */
  function onEnterDraw() {
    const tube = Store.getTube(State.currentTubeId) || Store.ensureDefault()[0];
    if (tube) State.currentTubeId = tube.id;

    $('#draw-title').textContent = tube.name;
    $('#draw-desc').textContent = tube.desc || '心诚则灵';

    // 填充签筒下拉
    const sel = $('#draw-tube-select');
    sel.innerHTML = Store.ensureDefault().map(t =>
      `<option value="${t.id}" ${t.id === tube.id ? 'selected' : ''}>${escapeHtml(t.name)}</option>`
    ).join('');

    // 重置"不重复"集合
    State.drawnSet = new Set();
  }

  function pickStick(tube) {
    const noRepeat = $('#no-repeat').checked;
    let pool = tube.sticks;
    if (noRepeat) {
      pool = tube.sticks.filter(s => !State.drawnSet.has(s.no));
      if (!pool.length) {
        toast('本筒已抽完，已重置');
        State.drawnSet.clear();
        pool = tube.sticks;
      }
    }
    return pool[Math.floor(Math.random() * pool.length)];
  }

  function doDraw() {
    const tube = Store.getTube(State.currentTubeId);
    if (!tube || !tube.sticks.length) {
      toast('签筒为空，请先添加签文');
      return;
    }

    const tubeEl = $('#tube');
    const btn = $('#btn-draw');
    const skip = $('#btn-skip');
    btn.disabled = true;
    skip.hidden = false;

    // 摇签动画
    tubeEl.classList.add('shaking');
    $('#draw-hint').textContent = '摇签中… 心诚则灵';

    let finished = false;
    const finish = () => {
      if (finished) return;
      finished = true;
      clearTimeout(timer);
      tubeEl.classList.remove('shaking');
      skip.hidden = true;
      btn.disabled = false;

      // 抽取并展示
      const stick = pickStick(tube);
      State.currentStick = stick;
      State.drawnSet.add(stick.no);
      tube.drawCount = (tube.drawCount || 0) + 1;
      Store.saveTube(tube);

      // 写历史
      Store.pushHistory({
        tubeId: tube.id, tubeName: tube.name,
        stickNo: stick.no, level: stick.level, poem: stick.poem, jie: stick.jie,
        ts: Date.now(),
      });

      // 跳结果页（短暂延迟，让用户看到动画结束）
      setTimeout(() => { location.hash = '#/result'; }, 300);
    };

    const timer = setTimeout(finish, 2200);
    skip.onclick = finish;
  }

  /* ============ 7. 结果页 ============ */
  function renderResultPage() {
    const stick = State.currentStick;
    if (!stick) { location.hash = '#/draw'; return; }

    const tube = Store.getTube(State.currentTubeId);
    $('#r-no').textContent = `第 ${stick.no} 签 · ${tube ? tube.name : ''}`;

    const fortune = Data.FORTUNE[stick.level] || Data.FORTUNE.zhong;
    const seal = $('#r-seal');
    seal.textContent = fortune.label;
    seal.className = 'seal ' + fortune.cls;

    $('#r-poem').innerHTML = stick.poem.split(',').map(l => `<p class="poem-line">${escapeHtml(l)}</p>`).join('');
    $('#r-jie').innerHTML = `<p>${escapeHtml(stick.jie)}</p>`;

    $('#ai-meta-no').textContent = `第 ${stick.no} 签 · ${fortune.label}`;
  }

  /* ============ 8. AI 解读 ============ */
  async function interpret() {
    const stick = State.currentStick;
    if (!stick) { toast('请先抽签'); return; }

    const out = $('#ai-output');
    out.innerHTML = `<div class="ai-loading">解签中<span class="dot">.</span><span class="dot">.</span><span class="dot">.</span></div>`;

    const payload = {
      stick: { no: stick.no, level: stick.level, poem: stick.poem, jie: stick.jie },
      style: State.aiStyle,
      cause: State.aiCause,
      apiKey: State.userApiKey || '',
    };

    const cacheKey = `${stick.no}|${State.aiStyle}|${State.aiCause}`;
    if (Store.drawCache[cacheKey]) {
      out.innerHTML = `<div class="ai-text">${escapeHtml(Store.drawCache[cacheKey])}</div>`;
      return;
    }

    let text = null;
    let apiMeta = '';

    // 尝试真实 API 调用（Flask 代理转发到智谱 GLM）
    try {
      const resp = await fetch(State.apiEndpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      if (resp.ok) {
        const data = await resp.json();
        if (data.ok && data.text) {
          text = data.text;
          apiMeta = `\n\n——— 由 ${data.model || 'GLM'} 生成 ———`;
        } else {
          console.warn('API 返回失败，降级 mock：', data.error || data);
        }
      }
    } catch (e) {
      // 网络错误/路径不存在 → 走 mock
      console.warn('AI API 不可用，降级到本地 mock：', e);
    }

    // 兜底 mock
    if (!text) {
      text = Data.AI_MOCK[State.aiStyle](stick, State.aiCause === 'none' ? null : State.aiCause);
      text += '\n\n（本地 mock 解读 · 未检测到可用的 AI 后端）';
    } else {
      text += apiMeta;
    }

    Store.drawCache[cacheKey] = text;
    out.innerHTML = `<div class="ai-text">${escapeHtml(text)}</div>`;
  }

  /* ============ 9. 签筒创建页 ============ */
  function renderStickList(sticks) {
    const wrap = $('#stick-list');
    if (!sticks || !sticks.length) {
      wrap.innerHTML = '<div style="color:#999;font-size:13px;padding:8px 0;">暂无签文，点击"AI 一键生成"或"新增"</div>';
      return;
    }
    wrap.innerHTML = sticks.map((s, i) => `
      <div class="stick-item" data-idx="${i}">
        <div class="stick-item-head">
          <input type="text" class="s-no" value="${escapeHtml(s.no)}" placeholder="签号">
          <select class="s-level">
            <option value="ji" ${s.level==='ji'?'selected':''}>上吉</option>
            <option value="zhong" ${s.level==='zhong'?'selected':''}>中平</option>
            <option value="xiong" ${s.level==='xiong'?'selected':''}>下下</option>
          </select>
          <button class="btn-text del-btn" data-del="${i}">删除</button>
        </div>
        <textarea class="s-poem" rows="2" placeholder="签诗（用逗号分隔两句）">${escapeHtml(s.poem)}</textarea>
        <textarea class="s-jie" rows="2" placeholder="签解">${escapeHtml(s.jie)}</textarea>
      </div>
    `).join('');
    wrap.querySelectorAll('[data-del]').forEach(b => {
      b.addEventListener('click', () => {
        const idx = +b.dataset.del;
        SticksDraft.splice(idx, 1);
        renderStickList(SticksDraft);
      });
    });
  }

  let SticksDraft = [];

  function collectSticksFromDom() {
    const list = [];
    $$('#stick-list .stick-item').forEach(item => {
      list.push({
        no: item.querySelector('.s-no').value.trim() || '?',
        level: item.querySelector('.s-level').value,
        poem: item.querySelector('.s-poem').value.trim(),
        jie: item.querySelector('.s-jie').value.trim(),
      });
    });
    return list;
  }

  function saveTubeFromForm() {
    const name = $('#f-name').value.trim();
    if (!name) { toast('请填写签筒名称'); return; }
    const sticks = collectSticksFromDom();
    if (!sticks.length) { toast('签文列表为空'); return; }

    const tube = {
      id: uid(),
      name,
      desc: $('#f-desc').value.trim(),
      cover: $('#f-cover').value,
      createdAt: Date.now(),
      drawCount: 0,
      sticks,
    };
    Store.saveTube(tube);
    toast('签筒已保存 ✓');
    State.currentTubeId = tube.id;
    setTimeout(() => { location.hash = '#/draw'; }, 600);
  }

  /* ============ 10. 我的签筒 / 历史 ============ */
  function renderMyPage() {
    const tubes = Store.ensureDefault();
    $('#my-tubes-list').innerHTML = tubes.map(t => `
      <li>
        <div class="info">
          <div class="name">
            <span class="cover-dot" style="background:${t.cover === 'teal' ? 'var(--c-teal)' : t.cover === 'gold' ? 'var(--c-gold)' : 'var(--c-red)'}"></span>
            ${escapeHtml(t.name)}
          </div>
          <div class="meta">${t.sticks.length} 支签 · 已抽 ${t.drawCount || 0} 次</div>
        </div>
        <div class="actions">
          <button class="btn-text btn-sm" data-open="${t.id}">抽签</button>
          ${t.id !== 'default-guanyin' ? `<button class="btn-text btn-sm" data-del="${t.id}">删除</button>` : ''}
        </div>
      </li>
    `).join('');

    $('#my-tubes-list').querySelectorAll('[data-open]').forEach(b => {
      b.addEventListener('click', () => {
        State.currentTubeId = b.dataset.open;
        location.hash = '#/draw';
      });
    });
    $('#my-tubes-list').querySelectorAll('[data-del]').forEach(b => {
      b.addEventListener('click', () => {
        if (confirm('确定删除该签筒？')) {
          Store.removeTube(b.dataset.del);
          renderMyPage();
          toast('已删除');
        }
      });
    });

    const hist = Store.getHistory();
    $('#my-history-list').innerHTML = hist.length ? hist.map(h => {
      const f = Data.FORTUNE[h.level] || Data.FORTUNE.zhong;
      return `
        <li>
          <div class="info">
            <div class="name">${escapeHtml(h.tubeName)} · 第 ${h.stickNo} 签 <span style="color:var(--c-${f.cls==='seal-ji'?'red':f.cls==='seal-xiong'?'teal':'gold'})">[${f.label}]</span></div>
            <div class="poem-preview">${escapeHtml(h.poem)}</div>
            <div class="meta">${new Date(h.ts).toLocaleString('zh-CN')}</div>
          </div>
        </li>
      `;
    }).join('') : '<li><span class="meta">暂无抽签记录</span></li>';
  }

  /* ============ 11. 分享卡片（canvas 导出） ============ */
  function shareResult() {
    const stick = State.currentStick;
    if (!stick) return;
    const tube = Store.getTube(State.currentTubeId);
    const cv = $('#share-canvas');
    const ctx = cv.getContext('2d');
    const W = cv.width, H = cv.height;

    // 背景
    ctx.fillStyle = '#F5F0E6';
    ctx.fillRect(0, 0, W, H);
    // 边框
    ctx.strokeStyle = '#C9A24B';
    ctx.lineWidth = 4;
    ctx.strokeRect(20, 20, W - 40, H - 40);

    // 标题
    ctx.fillStyle = '#B5342A';
    ctx.font = 'bold 36px "KaiTi", serif';
    ctx.textAlign = 'center';
    ctx.fillText('灵 签', W / 2, 80);

    ctx.fillStyle = '#6B5E52';
    ctx.font = '18px sans-serif';
    ctx.fillText(tube ? tube.name : '', W / 2, 115);

    // 签号
    ctx.fillStyle = '#2A2420';
    ctx.font = 'bold 28px "KaiTi", serif';
    ctx.fillText(`第 ${stick.no} 签`, W / 2, 180);

    // 印章
    const fortune = Data.FORTUNE[stick.level] || Data.FORTUNE.zhong;
    ctx.strokeStyle = '#B5342A';
    ctx.lineWidth = 3;
    ctx.strokeRect(W / 2 - 40, 210, 80, 80);
    ctx.fillStyle = '#B5342A';
    ctx.font = 'bold 30px "KaiTi", serif';
    ctx.fillText(fortune.label, W / 2, 262);

    // 签诗
    ctx.fillStyle = '#2A2420';
    ctx.font = '26px "KaiTi", serif';
    const lines = stick.poem.split(',');
    lines.forEach((l, i) => ctx.fillText(l, W / 2, 360 + i * 45));

    // 分隔符
    ctx.fillStyle = '#C9A24B';
    ctx.font = '16px sans-serif';
    ctx.fillText('❖ ❖ ❖', W / 2, 480);

    // 签解
    ctx.fillStyle = '#6B5E52';
    ctx.font = '18px sans-serif';
    ctx.fillText(stick.jie, W / 2, 530);

    // 底部
    ctx.fillStyle = '#B5342A';
    ctx.font = '16px "KaiTi", serif';
    ctx.fillText('—— 扫码求一签 ——', W / 2, H - 60);

    // 下载
    const link = document.createElement('a');
    link.download = `灵签-${tube ? tube.name : '签文'}-第${stick.no}签.png`;
    link.href = cv.toDataURL('image/png');
    link.click();
    toast('结果卡片已保存');
  }

  /* ============ 12. 事件绑定 ============ */
  function bindEvents() {
    // 全局导航
    document.addEventListener('click', (e) => {
      const nav = e.target.closest('[data-nav]');
      if (nav) {
        const name = nav.dataset.nav;
        if (name === 'draw') { State.drawnSet.clear(); }
        location.hash = '#/' + name;
      }
    });

    // 抽签按钮
    $('#btn-draw').addEventListener('click', doDraw);

    // 切换签筒
    $('#draw-switch').addEventListener('click', () => {
      const sel = $('#draw-tube-select');
      sel.hidden = !sel.hidden;
    });
    $('#draw-tube-select').addEventListener('change', (e) => {
      State.currentTubeId = e.target.value;
      State.drawnSet.clear();
      onEnterDraw();
      toast('已切换签筒');
    });

    // 再抽一次
    $('#btn-redraw').addEventListener('click', () => { location.hash = '#/draw'; });

    // AI 解读入口
    $('#btn-ai').addEventListener('click', () => {
      location.hash = '#/ai';
    });

    // 风格 / 事由切换
    $('#style-row').addEventListener('click', (e) => {
      const c = e.target.closest('.chip'); if (!c) return;
      $$('#style-row .chip').forEach(x => x.classList.remove('active'));
      c.classList.add('active');
      State.aiStyle = c.dataset.style;
    });
    $('#cause-row').addEventListener('click', (e) => {
      const c = e.target.closest('.chip'); if (!c) return;
      $$('#cause-row .chip').forEach(x => x.classList.remove('active'));
      c.classList.add('active');
      State.aiCause = c.dataset.cause;
    });
    $('#btn-interpret').addEventListener('click', interpret);

    // API Key 配置
    function updateKeyStatus() {
      const saved = State.userApiKey;
      const text = $('#key-status-text');
      if (saved) {
        const masked = saved.length > 8 ? saved.slice(0, 4) + '****' + saved.slice(-4) : '****';
        text.textContent = `已配置：${masked}`;
        text.classList.add('configured');
      } else {
        text.textContent = '未配置 API Key（将使用服务器默认 Key）';
        text.classList.remove('configured');
      }
    }
    updateKeyStatus();

    $('#btn-edit-key').addEventListener('click', () => {
      $('#key-input-area').hidden = false;
      $('#api-key-input').value = State.userApiKey || '';
      $('#api-key-input').focus();
    });
    $('#btn-cancel-key').addEventListener('click', () => {
      $('#key-input-area').hidden = true;
    });
    $('#btn-save-key').addEventListener('click', () => {
      const val = $('#api-key-input').value.trim();
      if (val) {
        State.userApiKey = val;
        localStorage.setItem('lingqian.apiKey', val);
        toast('Key 已保存到浏览器');
      } else {
        State.userApiKey = '';
        localStorage.removeItem('lingqian.apiKey');
        toast('已清除自定义 Key');
      }
      $('#key-input-area').hidden = true;
      updateKeyStatus();
    });

    // 创建页：模板选择
    $('#f-template').addEventListener('change', (e) => {
      const tpl = Data.TEMPLATES[e.target.value];
      if (tpl) {
        $('#f-name').value = tpl.name;
        $('#f-desc').value = tpl.desc;
        SticksDraft = JSON.parse(JSON.stringify(tpl.sticks));
        renderStickList(SticksDraft);
      } else {
        SticksDraft = [];
        renderStickList(SticksDraft);
      }
    });

    // AI 一键生成（mock）
    $('#btn-ai-gen').addEventListener('click', () => {
      SticksDraft = Data.genSticksMock(10);
      renderStickList(SticksDraft);
      toast('已生成 10 支签文');
    });

    // 新增签文
    $('#btn-add-stick').addEventListener('click', () => {
      SticksDraft.push({ no: String(SticksDraft.length + 1), level: 'zhong', poem: '', jie: '' });
      renderStickList(SticksDraft);
    });

    // 保存签筒
    $('#btn-save-tube').addEventListener('click', saveTubeFromForm);

    // 我的页面 tabs
    $('.my-tabs').addEventListener('click', (e) => {
      const c = e.target.closest('.chip'); if (!c) return;
      $$('.my-tabs .chip').forEach(x => x.classList.remove('active'));
      c.classList.add('active');
      $('#tab-tubes').classList.toggle('active', c.dataset.tab === 'tubes');
      $('#tab-history').classList.toggle('active', c.dataset.tab === 'history');
    });

    // 分享
    $('#btn-share-result').addEventListener('click', shareResult);

    // 顶栏 brand 点击
    $('.brand').addEventListener('click', () => { location.hash = '#/home'; });
  }

  /* ============ 13. 启动 ============ */
  function init() {
    Store.ensureDefault();
    bindEvents();
    window.addEventListener('hashchange', onHashChange);
    // 初始路由
    onHashChange();
  }

  document.addEventListener('DOMContentLoaded', init);
})();
