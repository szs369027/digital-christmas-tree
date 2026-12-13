  // Included inside the application closure by tools/add-cloud.py.
  var cloud = { id: '', token: '', revision: 0, editable: false, applying: false, dirty: false, busy: false, conflict: false, timer: null, ready: false };
  var CLOUD_API = 'https://corvgiuzfhoiwjrdklwd.supabase.co/functions/v1/christmas-works';
  function cloudFetch(url, options, timeoutMs) {
    var ctrl = typeof AbortController === 'function' ? new AbortController() : null;
    var timer;
    options = options || {};
    if (ctrl) options.signal = ctrl.signal;
    var timeout = new Promise(function(resolve, reject) {
      timer = setTimeout(function() { if (ctrl) ctrl.abort(); reject(new Error('连接超时，请检查网络后重试')); }, timeoutMs || 60000);
    });
    return Promise.race([fetch(url, options), timeout]).then(function(r) {
      clearTimeout(timer); return r;
    }, function(e) { clearTimeout(timer); throw e; });
  }
  function cloudStatus(text) { var el = $('cloudStatus'); if (el) el.textContent = text; }
  function cloudPermissions() {
    ['btnPhoto', 'btnImport', 'btnEdit', 'filePhoto', 'fileMusic', 'fileBundle'].forEach(function(id) {
      $(id).disabled = !cloud.editable;
      if (id.indexOf('btn') === 0) $(id).style.display = cloud.editable ? '' : 'none';
    });
    $('cloudSave').hidden = !cloud.editable;
    $('cloudLinks').hidden = !cloud.editable;
  }
  async function cloudRequest(data) {
    var r = await cloudFetch(CLOUD_API, {
      method: 'POST', headers: { 'Content-Type': 'application/json', 'x-edit-token': cloud.token },
      body: JSON.stringify(data)
    });
    var result = await r.json();
    if (!r.ok) { var err = new Error(result.error || '服务暂时不可用'); err.status = r.status; throw err; }
    return result;
  }
  function cloudDirty() {
    if (!cloud.editable || cloud.applying || !cloud.ready) return;
    cloud.dirty = true;
    cloudStatus('有改动 · 等待自动保存');
    clearTimeout(cloud.timer);
    cloud.timer = setTimeout(cloudSave, 1400);
  }
  async function cloudSave() {
    if (!cloud.editable || !cloud.dirty || cloud.busy || cloud.conflict) return;
    cloud.busy = true; cloud.dirty = false; cloudStatus('正在保存，请保持页面开启…');
    try {
      var bundle = buildBundle();
      if (new Blob([JSON.stringify(bundle)]).size > 15 * 1024 * 1024) throw new Error('作品超过15MB，请减少照片或更换较短音乐');
      var result = await cloudRequest({action:'save', id:cloud.id, revision:cloud.revision, bundle:bundle});
      cloud.revision = result.revision;
      cloudStatus(cloud.dirty ? '有新改动 · 继续保存' : '已保存到云端 ✓');
    } catch(e) {
      cloud.dirty = true;
      if (e.status === 409 || e.status === 403) cloud.conflict = true;
      cloudStatus('未保存：' + e.message + ' · 可用「保存」导出备份');
    } finally {
      cloud.busy = false;
      if (cloud.dirty && !cloud.conflict) { clearTimeout(cloud.timer); cloud.timer = setTimeout(cloudSave, 15000); }
    }
  }
  function cloudLibrary() {
    try { return JSON.parse(localStorage.getItem('xmas-cloud-library-v1') || '[]'); } catch(e) { return []; }
  }
  function cloudRemember() {
    var list = cloudLibrary().filter(function(w) { return w.id !== cloud.id; });
    list.unshift({id:cloud.id, token:cloud.token, name:CONFIG.to || '我的作品'});
    try { localStorage.setItem('xmas-cloud-library-v1', JSON.stringify(list)); } catch(e) { toast('浏览器不能记住管理链接，请自行备份', 5000); }
  }
  function cloudURL(id, token) {
    var u = new URL(location.href); u.search = ''; u.hash = ''; u.searchParams.set('work',id);
    if (token) u.hash = 'edit=' + token;
    return u.href;
  }
  function cloudShowLinks() {
    if (!cloud.editable) return;
    $('cloudViewURL').value = cloudURL(cloud.id);
    $('cloudEditURL').value = cloudURL(cloud.id, cloud.token);
    var dialog = $('cloudDialog');
    if (typeof dialog.showModal === 'function') dialog.showModal();
    else dialog.setAttribute('open', '');
  }
  async function cloudCreate() {
    if (cloud.busy || !cloud.ready) return;
    if (cloud.dirty) { toast('请等当前作品保存完成后再创建', 3000); return; }
    cloud.busy = true; $('cloudCreate').disabled = true;
    cloudStatus('正在创建独立作品…');
    var oldToken = cloud.token;
    try {
      cloud.token = Array.from(crypto.getRandomValues(new Uint8Array(32))).map(function(v) { return v.toString(16).padStart(2,'0'); }).join('');
      var result = await cloudRequest({action:'create', bundle:buildBundle()});
      cloud.id = result.id; cloud.revision = result.revision; cloud.editable = true; cloud.conflict = false;
      cloudRemember(); history.replaceState(null, '', cloudURL(cloud.id, cloud.token));
      cloudPermissions(); cloudStatus('作品已创建 · 修改会自动保存'); cloudShowLinks();
    } catch(e) { cloud.token = oldToken; cloudStatus('创建失败：' + e.message); }
    finally { cloud.busy = false; $('cloudCreate').disabled = false; }
  }
  async function cloudLoad() {
    var r = await cloudFetch(CLOUD_API + '?id=' + encodeURIComponent(cloud.id), {cache:'no-store'});
    var result = await r.json(); if (!r.ok) throw new Error(result.error || '读取失败');
    if (cloud.token) {
      await cloudRequest({action:'verify',id:cloud.id});
      cloud.editable = true;
    }
    cloud.applying = true;
    try { await importBundle(new File([JSON.stringify(result.bundle)], 'cloud.xmas', {type:'application/json'})); }
    finally { cloud.applying = false; }
    cloud.revision = result.revision;
    if (cloud.editable) cloudRemember();
    cloudStatus(cloud.editable ? '管理模式 · 修改会自动保存' : '观看模式 · 作品只能由作者修改');
    cloudPermissions();
  }
  async function initCloud() {
    document.head.insertAdjacentHTML('beforeend', '<meta name="referrer" content="no-referrer"><style>.cloudbar{position:fixed;left:12px;top:62px;z-index:50;max-width:calc(100vw - 24px);padding:10px;border-radius:12px;background:#10251fe8;color:#fff;font:12px/1.6 sans-serif}.cloudbar button, #cloudDialog button{background:#275b48;color:white;border:1px solid #719d88;border-radius:7px;padding:7px;margin:3px;cursor:pointer}.cloudbar button[hidden]{display:none}#cloudStatus{max-width:340px;white-space:normal}.cloudbar details a{display:block;color:#d6ffe5}#cloudDialog{background:#12291f;color:white;border:1px solid #719d88;border-radius:15px;width:min(440px,85vw)}#cloudDialog input{display:block;box-sizing:border-box;width:100%;padding:10px;margin:10px 0;color:#fff;background:#071a12;border:1px solid #719d88}#cloudDialog::backdrop{background:#000a}body.immersive .cloudbar{display:none}</style>');
    var bar = document.createElement('aside'); bar.className = 'cloudbar';
    bar.innerHTML = '<div id="cloudStatus" role="status" aria-live="polite">正在连接作品库…</div><button id="cloudCreate">创建我的作品</button><button id="cloudSave" hidden>立即保存</button><button id="cloudLinks" hidden>分享 / 管理链接</button><button id="cloudRetry" hidden>重新加载作品</button><details id="cloudLibrary"><summary>我的作品（此浏览器）</summary><div id="cloudLibraryList"></div></details>';
    document.body.appendChild(bar);
    var dialog = document.createElement('dialog'); dialog.id = 'cloudDialog';
    dialog.innerHTML = '<h3>作品链接</h3><label>公开观看链接：发给朋友，只能看<input id="cloudViewURL" readonly></label><button data-copy="cloudViewURL">复制观看链接</button><label>私人管理链接：只有你保管，可以修改<input id="cloudEditURL" readonly></label><button data-copy="cloudEditURL">复制管理链接</button><p>请备份管理链接。换手机用它继续编辑；没有账号，链接丢失无法通过身份找回。</p><button id="cloudClose">关闭</button>';
    document.body.appendChild(dialog);
    $('cloudClose').onclick = function() { if (typeof dialog.close === 'function') dialog.close(); else dialog.removeAttribute('open'); };
    dialog.querySelectorAll('[data-copy]').forEach(function(btn) { btn.onclick = async function() {
      var input = $(btn.dataset.copy); input.select();
      try { await navigator.clipboard.writeText(input.value); btn.textContent = '已复制'; }
      catch(e) { toast('请长按或选中文字复制', 3000); }
    }; });
    $('cloudCreate').onclick = cloudCreate;
    $('cloudRetry').onclick = async function() {
      if (cloud.applying) return;
      $('cloudRetry').disabled = true; cloudStatus('正在重新加载作品…');
      try { await cloudLoad(); cloud.ready = true; $('cloudRetry').hidden = true; }
      catch(e) { cloudStatus('作品加载失败，请检查网络后重试'); }
      finally { $('cloudRetry').disabled = false; }
    };
    $('cloudSave').onclick = function() { cloudSave(); };
    $('cloudLinks').onclick = cloudShowLinks;
    cloudLibrary().forEach(function(w) {
      var a = document.createElement('a'); a.textContent = w.name + ' · 管理'; a.href = cloudURL(w.id,w.token); $('cloudLibraryList').appendChild(a);
    });
    // Never reveal this browser's other workspaces on a public viewing link.
    $('cloudLibrary').hidden = !!qs.get('work');
    cloud.id = qs.get('work') || '';
    cloud.token = new URLSearchParams(location.hash.slice(1)).get('edit') || '';
    cloudPermissions();
    ['eTo','eGreet','eBody','eFrom'].forEach(function(id) { $(id).addEventListener('input', function() {
      if (!cloud.editable) return;
      CONFIG.to = $('eTo').value; CONFIG.greet = $('eGreet').value; CONFIG.body = $('eBody').value; CONFIG.from = $('eFrom').value;
      cloudDirty();
    }); });
    window.addEventListener('beforeunload', function(e) { if (cloud.dirty || cloud.busy) {e.preventDefault();e.returnValue='';} });
    window.addEventListener('online', function() { if(cloud.dirty) cloudSave(); });
    document.addEventListener('visibilitychange', function() { if(document.hidden && cloud.dirty) cloudSave(); });
    try {
      if (cloud.id) await cloudLoad();
      else cloudStatus('无需注册 · 创建自己的作品，或打开朋友的观看链接');
      cloud.ready = true;
    } catch(e) { cloudStatus('作品载入失败：' + e.message); $('cloudRetry').hidden = false; }
    // Viewers fetch the latest saved version when returning to this tab.
    document.addEventListener('visibilitychange', function() {
      if(!document.hidden && cloud.id && !cloud.editable && cloud.ready) cloudLoad().catch(function(e){cloudStatus('更新失败：'+e.message);});
    });
    setInterval(async function() {
      if (document.hidden || !cloud.id || cloud.editable || !cloud.ready || cloud.applying) return;
      try {
        var r = await cloudFetch(CLOUD_API + '?id=' + cloud.id + '&since=' + cloud.revision, {cache:'no-store'}, 30000);
        if (!r.ok) throw new Error('暂时无法更新');
        var value = await r.json();
        if (!value.unchanged) await cloudLoad();
      } catch(e) { cloudStatus('暂时无法更新 · 保留当前画面，联网后自动重试'); }
    }, 15000);
  }
