(function() {
  let lang = 'ar', cfg = {}, admPass = '';
  const urlP = new URLSearchParams(window.location.search);
  if (urlP.get('ref')) localStorage.setItem('arkh_ref', urlP.get('ref').replace(/[^a-zA-Z0-9_-]/g, ''));
  if (urlP.get('invite')) localStorage.setItem('arkh_inv', urlP.get('invite').replace(/[^a-zA-Z0-9_-]/g, ''));
  const activeRef = localStorage.getItem('arkh_ref') || 'direct';

  function toast(m) {
    const t = document.getElementById('toast');
    t.textContent = m; t.classList.add('show');
    setTimeout(() => t.classList.remove('show'), 2800);
  }

  async function init() {
    const r = await fetch('/api/config');
    cfg = await r.json();
    document.getElementById('topBanner').style.display = cfg.showBanner ? 'flex' : 'none';
    document.getElementById('bannerTxt').textContent = cfg.bannerText;
    document.getElementById('broadcastAlert').textContent = cfg.broadcastMsg;
    startTimer(cfg.countdownEnd || (Date.now() + 864000000));
    renderCoupons();
    const p = urlP.get('p');
    if (p) { document.getElementById('qIn').value = p; doSearch(p); }
  }

  function startTimer(endTs) {
    setInterval(() => {
      const diff = Math.max(0, endTs - Date.now());
      const d = Math.floor(diff / 86400000);
      const h = Math.floor((diff % 86400000) / 3600000);
      const m = Math.floor((diff % 3600000) / 60000);
      const s = Math.floor((diff % 60000) / 1000);
      document.getElementById('timerBox').textContent = d + 'd ' + String(h).padStart(2,'0') + ':' + String(m).padStart(2,'0') + ':' + String(s).padStart(2,'0');
    }, 1000);
  }

  function renderCoupons() {
    const list = [
      { s: 'نون السعودية (Noon)', c: cfg.noonCode || 'NDB357', d: 'كاش باك وخصم حتى 10% على جميع المنتجات' },
      { s: 'أي هيرب (iHerb)', c: cfg.iherbCode || 'QCZ5348', d: 'خصم فوري على المكملات ومنتجات العناية' }
    ];
    document.getElementById('cpList').innerHTML = list.map(x => '<div style="display:flex; justify-content:space-between; align-items:center; padding:10px; border:1px solid var(--border); border-radius:10px; margin-bottom:8px;"><div><strong>' + x.s + '</strong><p style="font-size:0.8rem; color:var(--muted);">' + x.d + '</p></div><button class="badge-cp" style="padding:6px 12px; font-size:0.9rem;" data-cp="' + x.c + '">' + x.c + ' 📋</button></div>').join('');
  }

  function parsePrice(str) {
    if (!str) return 9999999;
    const e = str.replace(/[٠-٩]/g, d => '٠١٢٣٤٥٦٧٨٩'.indexOf(d));
    const n = parseFloat(e.replace(/[^0-9.]/g, ''));
    return isNaN(n) || n <= 0 ? 9999999 : n;
  }

  async function doSearch(query) {
    const st = document.getElementById('stBar'), box = document.getElementById('resBox');
    st.textContent = '⚡ جاري جلب الأسعار الحقيقية وصورة "' + query + '"...';
    box.innerHTML = '';

    const r = await fetch('/api/search', { method: 'POST', body: JSON.stringify({ query }) });
    const data = await r.json();
    const items = data.shopping || [];

    const catalog = [
      { k: 'amazon', n: 'أمازون السعودية', m: ['amazon', 'أمازون'], cp: '' },
      { k: 'noon', n: 'نون السعودية', m: ['noon', 'نون'], cp: cfg.noonCode || 'NDB357' },
      { k: 'jarir', n: 'مكتبة جرير', m: ['jarir', 'جرير'], cp: '' },
      { k: 'extra', n: 'إكسترا (eXtra)', m: ['extra', 'اكسترا', 'إكسترا'], cp: '' },
      { k: 'iherb', n: 'أي هيرب (iHerb)', m: ['iherb', 'اي هيرب'], cp: cfg.iherbCode || 'QCZ5348' },
      { k: 'shein', n: 'شي إن (SHEIN)', m: ['shein', 'شي ان'], cp: '' },
      { k: 'niceone', n: 'نايس ون', m: ['niceone', 'نايس ون'], cp: '' },
      { k: 'goldenscent', n: 'قولدن سنت', m: ['goldenscent', 'قولدن سنت'], cp: '' },
      { k: 'sephora', n: 'سيفورا السعودية', m: ['sephora', 'سيفورا'], cp: '' },
      { k: 'namshi', n: 'نمشي', m: ['namshi', 'نمشي'], cp: '' },
      { k: 'nike', n: 'نايك السعودية', m: ['nike', 'نايك'], cp: '' }
    ];

    let matched = [];
    catalog.forEach(c => {
      const hit = items.find(i => c.m.some(w => (i.source || '').toLowerCase().includes(w)));
      if (hit && hit.price) matched.push({ ...c, price: hit.price, num: parsePrice(hit.price), img: hit.imageUrl });
    });

    if (matched.length === 0 && items.length > 0) {
      matched = items.slice(0, 5).map(i => ({ k: 'amazon', n: i.source || 'متجر سعودي', price: i.price, num: parsePrice(i.price), cp: '', img: i.imageUrl }));
    }

    if (matched.length === 0) {
      st.textContent = '⚠️ تأكد من إضافة مفتاح Serper الصحيح في لوحة الأدمن ⚙ ثم مسح الكاش لعرض الأسعار الحقيقية.';
      return;
    }

    matched.sort((a, b) => a.num - b.num);
    const prodImg = matched.find(x => x.img)?.img || '';
    const shortUrl = window.location.origin + '/?p=' + query.trim().replace(/\s+/g, '+') + (activeRef !== 'direct' ? '&ref=' + activeRef : '');

    const rowsHTML = matched.map((m, idx) => {
      const isBest = idx === 0;
      const goUrl = '/go?s=' + m.k + '&q=' + encodeURIComponent(query) + '&ref=' + encodeURIComponent(activeRef);
      const shareMsg = encodeURIComponent('🔥 وفّرت لك "' + query + '" بأقل سعر في السعودية (' + m.price + ') من ' + m.n + '! ' + (m.cp ? 'استخدم كود الخصم: ' + m.cp + ' ' : '') + 'اطلبه مباشرة من هنا: ' + shortUrl);
      return '<div class="row ' + (isBest ? 'best' : '') + '"><div><strong>' + m.n + '</strong> ' + (isBest ? '<span class="badge-best">الأرخص 🏆</span> ' : '') + (m.cp ? '<button class="badge-cp" data-cp="' + m.cp + '">🏷 كود: ' + m.cp + '</button>' : '') + '</div><div style="display:flex; align-items:center; gap:8px;"><span class="price">' + m.price + '</span><button class="btn-ad" data-share="' + shareMsg + '">📢 مشاركة</button><a href="' + goUrl + '" target="_blank" class="btn-go" data-autocode="' + m.cp + '">شراء ↗</a></div></div>';
    }).join('');

    box.innerHTML = '<div class="card"><div class="card-top">' + (prodImg ? '<img src="' + prodImg + '" alt="' + query + '">' : '') + '<div><h2 style="font-size:1.1rem; font-weight:800;">' + query + '</h2><p style="font-size:0.82rem; color:var(--muted);">مقارنة الأسعار الحقيقية المرتبة من الأرخص للأغلى</p></div></div><div>' + rowsHTML + '</div></div>';
    st.textContent = '✅ تم العثور على ' + matched.length + ' عروض حقيقية لـ "' + query + '"';
  }

  function updateMethods() {
    const c = document.getElementById('affCountry').value, s = document.getElementById('wMethod');
    if (c === 'SA') s.innerHTML = '<option>STC Pay</option><option>تحويل بنكي محلي (IBAN)</option>';
    else if (c === 'EG') s.innerHTML = '<option>فودافون كاش</option><option>إنستا باي (InstaPay)</option>';
    else s.innerHTML = '<option>PayPal</option><option>Payoneer</option>';
  }

  document.addEventListener('click', (e) => {
    const openId = e.target.closest('[data-open]')?.getAttribute('data-open');
    if (openId) { document.getElementById(openId).classList.add('open'); if (openId === 'affModal') updateMethods(); return; }
    if (e.target.hasAttribute('data-close') || e.target.classList.contains('modal')) { document.querySelectorAll('.modal').forEach(m => m.classList.remove('open')); return; }
    const q = e.target.closest('[data-q]')?.getAttribute('data-q');
    if (q) { document.getElementById('qIn').value = q; doSearch(q); return; }
    const cp = e.target.closest('[data-cp]')?.getAttribute('data-cp');
    if (cp) { navigator.clipboard.writeText(cp); toast('تم نسخ الكود: ' + cp); return; }
    const sh = e.target.closest('[data-share]')?.getAttribute('data-share');
    if (sh) { navigator.clipboard.writeText(decodeURIComponent(sh)); toast('تم نسخ الرسالة التسويقية والرابط القصير!'); return; }
    const copyIn = e.target.closest('[data-copyin]')?.getAttribute('data-copyin');
    if (copyIn) { navigator.clipboard.writeText(document.getElementById(copyIn).value); toast('تم النسخ بنجاح!'); return; }
    const go = e.target.closest('[data-autocode]');
    if (go && go.getAttribute('data-autocode')) {
      navigator.clipboard.writeText(go.getAttribute('data-autocode'));
      toast('تم نسخ كود الخصم (' + go.getAttribute('data-autocode') + ') تلقائياً!');
    }
  });

  document.getElementById('sForm').addEventListener('submit', (e) => { e.preventDefault(); doSearch(document.getElementById('qIn').value.trim()); });
  document.getElementById('affCountry').addEventListener('change', updateMethods);

  document.getElementById('affGoBtn').addEventListener('click', async () => {
    const username = document.getElementById('affUser').value.trim(), country = document.getElementById('affCountry').value;
    const r = await fetch('/api/affiliate', { method: 'POST', body: JSON.stringify({ action: 'register', username, country, invitedBy: localStorage.getItem('arkh_inv') || '' }) });
    const out = await r.json();
    if (out.ok) {
      document.getElementById('affDash').style.display = 'block';
      document.getElementById('aClicks').textContent = out.data.clicks || 0;
      document.getElementById('aRecruits').textContent = (out.data.recruits || []).length;
      document.getElementById('aBal').textContent = (out.data.balance || 0) + ' ر.س';
      document.getElementById('aProdLink').value = window.location.origin + '/?ref=' + out.data.username;
      document.getElementById('aTeamLink').value = window.location.origin + '/?invite=' + out.data.username;
      document.getElementById('affChatBox').innerHTML = (out.data.messages || []).map(m => '<div><strong>' + (m.sender === 'admin' ? '🛡 الإدارة:' : 'أنت:') + '</strong> ' + m.text + '</div>').join('') || 'ابدأ محادثتك مع الإدارة هنا...';
    }
  });

  document.getElementById('affSendChat').addEventListener('click', async () => {
    const username = document.getElementById('affUser').value.trim(), msg = document.getElementById('affChatIn').value.trim();
    if (!msg) return;
    const r = await fetch('/api/affiliate', { method: 'POST', body: JSON.stringify({ action: 'chat', username, msg }) });
    const out = await r.json();
    document.getElementById('affChatIn').value = '';
    document.getElementById('affChatBox').innerHTML = out.messages.map(m => '<div><strong>' + (m.sender === 'admin' ? '🛡 الإدارة:' : 'أنت:') + '</strong> ' + m.text + '</div>').join('');
  });

  document.getElementById('wReqBtn').addEventListener('click', async () => {
    const username = document.getElementById('affUser').value.trim(), method = document.getElementById('wMethod').value, details = document.getElementById('wDetails').value.trim();
    if (!details) return toast('اكتب بيانات الحساب');
    await fetch('/api/affiliate', { method: 'POST', body: JSON.stringify({ action: 'withdraw', username, method, details }) });
    toast('تم إرسال طلب السحب للإدارة بنجاح!');
  });

  document.getElementById('admLoginBtn').addEventListener('click', async () => {
    admPass = document.getElementById('admPass').value;
    const r = await fetch('/api/admin', { method: 'POST', body: JSON.stringify({ password: admPass, action: 'dashboard' }) });
    const d = await r.json();
    if (!d.ok) return toast(d.error || 'خطأ');
    document.getElementById('admLogin').style.display = 'none';
    document.getElementById('admPanel').style.display = 'block';
    document.getElementById('stSerper').textContent = (d.stats.serperCalls || 0) + '/2500';
    document.getElementById('stCache').textContent = d.stats.cacheHits || 0;
    document.getElementById('stClicks').textContent = d.stats.totalClicks || 0;
    document.getElementById('cShowBan').checked = d.config.showBanner;
    document.getElementById('cBanTxt').value = d.config.bannerText;
    document.getElementById('cBroad').value = d.config.broadcastMsg || '';
    document.getElementById('cNoon').value = d.config.noonCode;
    document.getElementById('cIherb').value = d.config.iherbCode;
    document.getElementById('cLa').value = d.config.linkArabyId || '';

    const storesObj = d.stats.byStore || {};
    document.getElementById('admStores').innerHTML = Object.keys(storesObj).map(k => '<div>🏪 <strong>' + k + '</strong>: ' + storesObj[k] + ' نقرة</div>').join('') || 'لا توجد نقرات مسجلة بعد';
    document.getElementById('admTopAffs').innerHTML = d.affiliates.slice(0, 5).map((a, i) => '<div style="border-bottom:1px solid #e2e8f0; padding:6px 0;"><strong>#' + (i+1) + ' ' + a.username + '</strong> (' + a.country + ') — نقرات: ' + a.clicks + ' | فريق: ' + (a.recruits||[]).length + ' | رصيد: ' + a.balance + ' ر.س<br><small>آخر رسالة: ' + ((a.messages||[]).slice(-1)[0]?.text || 'لا يوجد') + '</small> <button class="btn-ad" onclick="replyToAff(\'' + a.username + '\')">رد ↩</button></div>').join('') || 'لا يوجد مسوقين بعد';
    document.getElementById('admWithdraws').innerHTML = d.withdrawals.map(w => '<div>💸 <strong>' + w.username + '</strong> (' + w.country + ') — ' + w.method + ': ' + w.details + ' (' + w.amount + ' ر.س)</div>').join('') || 'لا توجد طلبات سحب';
  });

  window.replyToAff = async (targetUser) => {
    const msg = prompt('اكتب ردك الخاص للمسوق ' + targetUser + ':');
    if (!msg) return;
    await fetch('/api/admin', { method: 'POST', body: JSON.stringify({ password: admPass, action: 'replyAff', targetUser, msg }) });
    toast('تم إرسال الرد للمسوق ' + targetUser);
  };

  document.getElementById('saveCfgBtn').addEventListener('click', async () => {
    const days = parseInt(document.getElementById('cDays').value) || 10;
    const newCfg = {
      serperKey: document.getElementById('cSerper').value.trim(),
      showBanner: document.getElementById('cShowBan').checked,
      bannerText: document.getElementById('cBanTxt').value,
      countdownEnd: Date.now() + days * 86400000,
      broadcastMsg: document.getElementById('cBroad').value,
      noonCode: document.getElementById('cNoon').value.trim(),
      iherbCode: document.getElementById('cIherb').value.trim(),
      linkArabyId: document.getElementById('cLa').value.trim()
    };
    await fetch('/api/admin', { method: 'POST', body: JSON.stringify({ password: admPass, action: 'saveConfig', config: newCfg }) });
    toast('تم حفظ الإعدادات وتحديث التايمر!');
  });

  document.getElementById('clrCacheBtn').addEventListener('click', async () => {
    await fetch('/api/admin', { method: 'POST', body: JSON.stringify({ password: admPass, action: 'clearCache' }) });
    toast('تم مسح الكاش السحابي!');
  });

  document.getElementById('langBtn').addEventListener('click', () => {
    lang = lang === 'ar' ? 'en' : 'ar';
    document.documentElement.dir = lang === 'ar' ? 'rtl' : 'ltr';
    document.getElementById('langBtn').textContent = lang === 'ar' ? 'EN' : 'عربي';
    document.getElementById('hTitle').textContent = lang === 'ar' ? 'قارن الأسعار الحقيقية في متاجر السعودية بضغطة زر!' : 'Compare Real Prices Across Top Saudi Stores Instantly!';
    document.getElementById('sBtn').textContent = lang === 'ar' ? 'قارن الآن' : 'Compare';
  });

  init();
})();
