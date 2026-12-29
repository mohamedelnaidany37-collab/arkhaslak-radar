const SAUDI_CATALOG_BY_SEASON = {
  winter: [
    'ماكينة قهوة ديلونجي ديديكا',
    'دفاية زيت ديلونجي 11 ريشة',
    'عطر سوفاج ديور 100 مل',
    'ماكينة قهوة نسبريسو اينيسيا',
    'عطر بلو دي شانيل او دي بارفان',
    'مطحنة قهوة بريفيل الذكية',
    'عطر خمرة لطافة 100 مل',
    'غلاية ماء كهربائية فيليبس',
    'ساعة ابل الترا 2',
    'آيفون 16 برو 256 جيجا',
    'كولاجين بحري كاليفورنيا جولد',
    'اوميجا 3 ناو فودز 200 كبسولة'
  ],
  ramadan_eid: [
    'قلاية هوائية فيليبس اكس لارج',
    'قلاية هوائية نينجا المزدوجة',
    'عجانة كينوود 1000 واط',
    'مكنسة روبوت شاومي S10',
    'محضرة طعام مولينكس',
    'طقم عطور العربية للعود',
    'عطر بلاك اوبيوم ايف سان لوران',
    'سماعة ابل ايربودز برو 2',
    'شاشة سامسونج سمارت 65 بوصة',
    'ماكينة قهوة دولتشي غوستو'
  ],
  summer_general: [
    'مكنسة بيسيل لغسيل السجاد',
    'سماعة سوني WH-1000XM5',
    'ايباد اير M2 11 انش',
    'بلايستيشن 5 سليم',
    'واي بروتين ايزو 100',
    'سيروم فيتامين سي اوز ناتشورال',
    'واقي شمس بيوتي اوف جوسون',
    'ساعة هواوي جي تي 4',
    'جالكسي S24 الترا 256 جيجا',
    'ماك بوك اير M3',
    'داش كام شاومي 70mai',
    'منقي هواء فيليبس'
  ]
};

function getCurrentSeasonProducts() {
  const month = new Date().getMonth() + 1;
  const winter = SAUDI_CATALOG_BY_SEASON.winter;
  const ramadan = SAUDI_CATALOG_BY_SEASON.ramadan_eid;
  const general = SAUDI_CATALOG_BY_SEASON.summer_general;
  if (month === 1 || month === 2 || month === 11 || month === 12) {
    return [...winter, ...general, ...ramadan];
  }
  if (month === 3 || month === 4) {
    return [...ramadan, ...winter, ...general];
  }
  return [...general, ...winter, ...ramadan];
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const path = url.pathname;

    if (path === '/go') {
      const store = url.searchParams.get('s') || 'amazon';
      const q = url.searchParams.get('q') || '';
      const ref = url.searchParams.get('ref') || 'direct';
      const cfg = (env.RADAR_DB && await env.RADAR_DB.get('site_config', 'json')) || getDefaultConfig();

      if (env.RADAR_DB) await trackClick(env, ref, store, q);

      const eq = encodeURIComponent(q);
      const sub = encodeURIComponent(ref);
      const la = cfg.linkArabyId ? '&utm_source=linkaraby&aff_id=' + cfg.linkArabyId + '&sub=' + sub : '';
      const p = 'https://';
      const routes = {
        amazon: p + 'www.amazon.sa' + '/s?k=' + eq + '&tag=' + (cfg.amazonTag || 'radartawfeer-21') + '&ascsubtag=' + sub,
        noon: p + 'noon.com' + '/saudi-ar/search/?q=' + eq,
        iherb: p + 'iherb.com' + '/search?kw=' + eq + '&rcode=' + (cfg.iherbCode || 'QCZ5348'),
        shein: p + 'shein.com' + '/pdsearch/' + eq + '/?aff_id=' + (cfg.dcmId || '175482') + '&aff_sub=' + sub,
        jarir: p + 'jarir.com' + '/sa-ar/catalogsearch/result?search=' + eq + la,
        extra: p + 'extra.com' + '/ar-sa/search/?text=' + eq + la,
        niceone: p + 'niceonesa.com' + '/ar/search?q=' + eq + la,
        goldenscent: p + 'goldenscent.com' + '/ar/search?q=' + eq + la,
        sephora: p + 'www.sephora.sa' + '/ar/search?q=' + eq + la,
        namshi: p + 'namshi.com' + '/saudi-ar/search/?q=' + eq + la,
        nike: p + 'www.nike.sa' + '/ar/search?q=' + eq + '&aff_id=' + (cfg.dcmId || '175482')
      };
      return Response.redirect(routes[store] || routes.amazon, 302);
    }

    if (path === '/robots.txt') {
      return new Response('User-agent: *\nAllow: /\nSitemap: ' + url.origin + '/sitemap.xml', {
        headers: { 'Content-Type': 'text/plain; charset=utf-8' }
      });
    }

    if (path === '/sitemap.xml') {
      const saved = (env.RADAR_DB && await env.RADAR_DB.get('seo_queries', 'json')) || [];
      const merged = Array.from(new Set([...getCurrentSeasonProducts(), ...saved]));
      const homeUrl = '<url><loc>' + url.origin + '/</loc><changefreq>daily</changefreq><priority>1.0</priority></url>';
      const items = merged.map(q => '<url><loc>' + url.origin + '/?p=' + encodeURIComponent(q) + '</loc><changefreq>daily</changefreq><priority>0.8</priority></url>').join('');
      return new Response('<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://sitemaps.org">' + homeUrl + items + '</urlset>', {
        headers: { 'Content-Type': 'application/xml; charset=utf-8' }
      });
    }

    if (path.startsWith('/api/')) {
      const headers = { 'Content-Type': 'application/json; charset=utf-8' };
      try {
        if (path === '/api/search' && request.method === 'POST') {
          const { query } = await request.json();
          const result = await fetchAndCacheProduct(env, query);
          return new Response(JSON.stringify(result), { headers });
        }

        if (path === '/api/config' && request.method === 'GET') {
          const cfg = (env.RADAR_DB && await env.RADAR_DB.get('site_config', 'json')) || getDefaultConfig();
          const safeCfg = { ...cfg, serperKey: cfg.serperKey ? '***' : '' };
          return new Response(JSON.stringify(safeCfg), { headers });
        }

        if (path === '/api/affiliate' && request.method === 'POST') {
          const body = await request.json();
          const u = (body.username || '').replace(/[^a-zA-Z0-9_-]/g, '');
          if (!u) return new Response(JSON.stringify({ error: 'اسم غير صالح' }), { status: 400, headers });

          const key = 'aff:' + u;
          let aff = (env.RADAR_DB && await env.RADAR_DB.get(key, 'json')) || {
            username: u, country: body.country || 'SA', visits: 0, clicks: 0, sales: 0, balance: 0,
            invitedBy: body.invitedBy || '', recruits: [], messages: []
          };

          if (body.action === 'register') {
            if (body.country) aff.country = body.country;
            if (body.invitedBy && body.invitedBy !== u && !aff.invitedBy) {
              aff.invitedBy = body.invitedBy;
              const parentKey = 'aff:' + body.invitedBy;
              const parent = env.RADAR_DB && await env.RADAR_DB.get(parentKey, 'json');
              if (parent && !parent.recruits.includes(u)) {
                parent.recruits.push(u);
                await env.RADAR_DB.put(parentKey, JSON.stringify(parent));
              }
            }
            if (env.RADAR_DB) {
              await env.RADAR_DB.put(key, JSON.stringify(aff));
              const allAffs = (await env.RADAR_DB.get('all_affiliates', 'json')) || [];
              if (!allAffs.includes(u)) {
                allAffs.push(u);
                await env.RADAR_DB.put('all_affiliates', JSON.stringify(allAffs));
              }
            }
            return new Response(JSON.stringify({ ok: true, data: aff }), { headers });
          }

          if (body.action === 'chat') {
            aff.messages = aff.messages || [];
            aff.messages.push({ sender: 'aff', text: body.msg, time: new Date().toLocaleTimeString('ar-SA') });
            if (env.RADAR_DB) await env.RADAR_DB.put(key, JSON.stringify(aff));
            return new Response(JSON.stringify({ ok: true, messages: aff.messages }), { headers });
          }

          if (body.action === 'withdraw' && env.RADAR_DB) {
            if ((aff.balance || 0) <= 0) return new Response(JSON.stringify({ error: 'لا يوجد رصيد مؤكد للسحب بعد' }), { status: 400, headers });
            const list = (await env.RADAR_DB.get('withdrawals', 'json')) || [];
            list.unshift({ id: Date.now(), username: u, country: aff.country, method: body.method, details: body.details, amount: aff.balance, status: 'pending' });
            await env.RADAR_DB.put('withdrawals', JSON.stringify(list));
            return new Response(JSON.stringify({ ok: true }), { headers });
          }

          return new Response(JSON.stringify({ ok: true, data: aff }), { headers });
        }

        if (path === '/api/admin' && request.method === 'POST') {
          const body = await request.json();
          const validPass = env.ADMIN_PASSWORD || 'khaled2jgsjhh';
          if (body.password !== validPass) return new Response(JSON.stringify({ error: 'كلمة المرور غير صحيحة' }), { status: 401, headers });

          if (body.action === 'dashboard') {
            const stats = (env.RADAR_DB && await env.RADAR_DB.get('site_stats', 'json')) || { serperCalls: 0, cacheHits: 0, totalClicks: 0, byStore: {}, byProduct: {} };
            const cfg = (env.RADAR_DB && await env.RADAR_DB.get('site_config', 'json')) || getDefaultConfig();
            const withdrawals = (env.RADAR_DB && await env.RADAR_DB.get('withdrawals', 'json')) || [];
            const allAffs = (env.RADAR_DB && await env.RADAR_DB.get('all_affiliates', 'json')) || [];
            const affiliates = [];
            for (const u of allAffs) {
              const d = await env.RADAR_DB.get('aff:' + u, 'json');
              if (d) affiliates.push(d);
            }
            affiliates.sort((a, b) => (b.clicks || 0) - (a.clicks || 0));
            return new Response(JSON.stringify({ ok: true, stats, config: cfg, withdrawals, affiliates }), { headers });
          }

          if (body.action === 'runAutoAgent' && env.RADAR_DB) {
            const customList = (body.products || '').split('\n').map(x => x.trim()).filter(Boolean);
            const targets = customList.length > 0 ? customList.slice(0, 12) : getCurrentSeasonProducts().slice(0, 8);
            let fetchedCount = 0;
            for (const prod of targets) {
              const res = await fetchAndCacheProduct(env, prod);
              if (res.shopping && res.shopping.length > 0) fetchedCount++;
            }
            return new Response(JSON.stringify({ ok: true, count: fetchedCount, total: targets.length }), { headers });
          }

          if (body.action === 'creditAff' && env.RADAR_DB) {
            const key = 'aff:' + body.targetUser;
            const aff = await env.RADAR_DB.get(key, 'json');
            if (aff) {
              aff.balance = Number(((aff.balance || 0) + Number(body.amount || 0)).toFixed(2));
              aff.sales = (aff.sales || 0) + 1;
              await env.RADAR_DB.put(key, JSON.stringify(aff));
            }
            return new Response(JSON.stringify({ ok: true }), { headers });
          }

          if (body.action === 'saveConfig' && env.RADAR_DB) {
            const oldCfg = (await env.RADAR_DB.get('site_config', 'json')) || getDefaultConfig();
            const newCfg = { ...oldCfg, ...body.config };
            if (!body.config.serperKey) newCfg.serperKey = oldCfg.serperKey;
            await env.RADAR_DB.put('site_config', JSON.stringify(newCfg));
            return new Response(JSON.stringify({ ok: true }), { headers });
          }

          if (body.action === 'replyAff' && env.RADAR_DB) {
            const key = 'aff:' + body.targetUser;
            const aff = await env.RADAR_DB.get(key, 'json');
            if (aff) {
              aff.messages = aff.messages || [];
              aff.messages.push({ sender: 'admin', text: body.msg, time: new Date().toLocaleTimeString('ar-SA') });
              await env.RADAR_DB.put(key, JSON.stringify(aff));
            }
            return new Response(JSON.stringify({ ok: true }), { headers });
          }

          if (body.action === 'clearCache' && env.RADAR_DB) {
            const list = await env.RADAR_DB.list({ prefix: 'search:' });
            for (const k of list.keys) await env.RADAR_DB.delete(k.name);
            return new Response(JSON.stringify({ ok: true }), { headers });
          }
        }

        return new Response(JSON.stringify({ error: 'Not found' }), { status: 404, headers });
      } catch (e) {
        return new Response(JSON.stringify({ error: e.message }), { status: 500, headers });
      }
    }

    const initProd = (url.searchParams.get('p') || '').trim();
    let ssrData = null;
    if (initProd && env.RADAR_DB) {
      ssrData = await env.RADAR_DB.get('search:' + initProd.toLowerCase(), 'json');
    }

    return new Response(renderUI(initProd, ssrData, url.origin), {
      headers: { 'Content-Type': 'text/html; charset=utf-8' }
    });
  },

  async scheduled(event, env, ctx) {
    if (!env.RADAR_DB) return;
    const allProds = getCurrentSeasonProducts();
    const cursor = Number((await env.RADAR_DB.get('agent_cursor')) || 0);
    const batchSize = 7;
    const batch = [];
    for (let i = 0; i < batchSize; i++) {
      batch.push(allProds[(cursor + i) % allProds.length]);
    }
    await env.RADAR_DB.put('agent_cursor', String((cursor + batchSize) % allProds.length));
    for (const prod of batch) {
      await fetchAndCacheProduct(env, prod);
    }
  }
};

async function fetchAndCacheProduct(env, rawQuery) {
  const cleanQ = (rawQuery || '').trim().toLowerCase();
  if (!cleanQ) return { shopping: [] };

  const cfg = (env.RADAR_DB && await env.RADAR_DB.get('site_config', 'json')) || getDefaultConfig();
  const apiKey = cfg.serperKey || env.SERPER_API_KEY;
  const cacheKey = 'search:' + cleanQ;

  if (env.RADAR_DB) {
    const cached = await env.RADAR_DB.get(cacheKey, 'json');
    if (cached && (Date.now() - cached.ts < 24 * 3600 * 1000)) {
      await bumpStat(env, 'cacheHits');
      return { ...cached, fromCache: true };
    }
    const seoList = (await env.RADAR_DB.get('seo_queries', 'json')) || [];
    if (!seoList.includes(rawQuery.trim())) {
      seoList.unshift(rawQuery.trim());
      await env.RADAR_DB.put('seo_queries', JSON.stringify(seoList.slice(0, 300)));
    }
  }

  let shopping = [];
  if (apiKey) {
    const sRes = await fetch('https://' + 'google.serper.dev/shopping', {
      method: 'POST',
      headers: { 'X-API-KEY': apiKey, 'Content-Type': 'application/json' },
      body: JSON.stringify({ q: rawQuery.trim(), gl: 'sa', hl: 'ar' })
    });
    const sData = await sRes.json();
    shopping = filterAccessories(rawQuery.trim(), sData.shopping || []);
    await bumpStat(env, 'serperCalls');
  }

  const payload = { ts: Date.now(), shopping };
  if (env.RADAR_DB && shopping.length > 0) {
    await env.RADAR_DB.put(cacheKey, JSON.stringify(payload), { expirationTtl: 86400 });
  }
  return { ...payload, fromCache: false };
}
function filterAccessories(query, items) {
  const qLower = query.toLowerCase();
  const isMainDevice = /(آيفون|ايفون|iphone|جالكسي|galaxy|ايباد|ipad|ماك بوك|macbook|بلايستيشن|ps5|شاشة|tv|ماكينة|قلاية|مكنسة|سماعة|airpods|ساعة)/i.test(qLower);
  if (!isMainDevice) return items;
  const junkWords = /(كفر|جراب|حافظة|غلاف|استيكر|حماية شاشة|شاحن|كيبل|سلك|قطعة غيار|فلتر|حامل|مجدد|مستعمل|renewed|refurbished|base|case|cover|strap|cable|charger)/i;
  const filtered = items.filter(i => !junkWords.test(i.title || ''));
  return filtered.length > 0 ? filtered : items;
}


async function bumpStat(env, field) {
  if (!env.RADAR_DB) return;
  const st = (await env.RADAR_DB.get('site_stats', 'json')) || { serperCalls: 0, cacheHits: 0, totalClicks: 0, byStore: {}, byProduct: {} };
  st[field] = (st[field] || 0) + 1;
  await env.RADAR_DB.put('site_stats', JSON.stringify(st));
}

async function trackClick(env, ref, store, product) {
  const st = (await env.RADAR_DB.get('site_stats', 'json')) || { serperCalls: 0, cacheHits: 0, totalClicks: 0, byStore: {}, byProduct: {} };
  st.totalClicks = (st.totalClicks || 0) + 1;
  st.byStore = st.byStore || {};
  st.byStore[store] = (st.byStore[store] || 0) + 1;
  if (product) {
    st.byProduct = st.byProduct || {};
    st.byProduct[product] = (st.byProduct[product] || 0) + 1;
  }
  await env.RADAR_DB.put('site_stats', JSON.stringify(st));

  if (ref && ref !== 'direct') {
    const key = 'aff:' + ref;
    const aff = (await env.RADAR_DB.get(key, 'json')) || { username: ref, country: 'SA', visits: 0, clicks: 0, sales: 0, balance: 0, recruits: [], messages: [] };
    aff.clicks = (aff.clicks || 0) + 1;
    await env.RADAR_DB.put(key, JSON.stringify(aff));
  }
}

function getDefaultConfig() {
  return {
    showBanner: true,
    bannerText: '🏆 تحدي الـ 10 أيام: 500 ريال مكافأة إضافية لأول مسوق يحقق 100 عملية شراء مؤكدة + 50% من صافي العمولة!',
    broadcastMsg: '🔥 رسالة للأبطال: ركزوا الأسبوع ده على ماكينات القهوة والآيفون والعطور، العمولات مضاعفة!',
    countdownEnd: Date.now() + 10 * 24 * 3600 * 1000,
    amazonTag: 'radartawfeer-21',
    noonCode: 'NDB357',
    iherbCode: 'QCZ5348',
    dcmId: '175482',
    linkArabyId: '',
    serperKey: ''
  };
}

function escHtml(str) {
  return String(str || '').replace(/[&<>"]/g, function(m) {
    return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[m];
  });
}
function parsePriceNum(str) {
  if (!str) return 0;
  const ar = '٠١٢٣٤٥٦٧٨٩';
  const clean = String(str).replace(/[٠-٩]/g, d => ar.indexOf(d)).replace(/[\u066C,]/g, '').replace(/\u066B/g, '.');

        var e = String(str).replace(/[٠-٩]/g, function(d) { return arabicNums.indexOf(d); }).replace(/[\u066C,]/g, '').replace(/\u066B/g, '.');
  


  const items = (ssrData && ssrData.shopping) || [];
  const seasonProds = getCurrentSeasonProducts();
  let schemaJson = '';
  let ssrHtml = '';

  if (initProd && items.length > 0) {
      const prices = items.map(i => parsePriceNum(i.price)).filter(n => n > 0);

    const lowPrice = prices.length ? Math.min(...prices) : 0;
    const highPrice = prices.length ? Math.max(...prices) : 0;

    if (lowPrice > 0) {
      schemaJson = '<script type="application/ld+json">' + JSON.stringify({
        '@context': 'https://schema.org',
        '@type': 'Product',
        name: initProd,
        image: items[0].imageUrl || '',
        description: 'مقارنة أسعار ' + initProd + ' في أمازون السعودية، نون، جرير، إكسترا وأي هيرب بالريال السعودي.',
        offers: {
          '@type': 'AggregateOffer',
          priceCurrency: 'SAR',
          lowPrice: lowPrice,
          highPrice: highPrice,
          offerCount: items.length
        }
    }) + '</scr' + 'ipt>'; 
    }

    ssrHtml = '<div class="card"><div class="card-top"><div><h2>مقارنة أسعار ' + safeProd + ' في السعودية (تحديث مباشر)</h2><p style="font-size:0.84rem; color:var(--muted);">أقل سعر مسجل: <strong>' + lowPrice + ' ر.س</strong> — جاري تحديث العروض الحية...</p></div></div><div>' +
      items.slice(0, 6).map(i => '<div class="row"><div><strong>' + escHtml(i.source || 'متجر سعودي') + '</strong><div style="font-size:0.8rem; color:var(--muted);">' + escHtml(i.title || '') + '</div></div><div class="price">' + escHtml(i.price || '') + '</div></div>').join('') +
      '</div></div>';
  }

  const hotTagsHtml = seasonProds.slice(0, 12).map(p => '<button class="tag" data-q="' + escHtml(p) + '">🔥 ' + escHtml(p) + '</button>').join('');
  const seoLinksHtml = seasonProds.map(p => '<a href="/?p=' + encodeURIComponent(p) + '" style="color:var(--primary); text-decoration:none; font-size:0.82rem; background:#fff; padding:4px 10px; border-radius:8px; border:1px solid var(--border);">' + escHtml(p) + '</a>').join('');

  return `<!DOCTYPE html>
<html lang="ar" dir="rtl">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>${safeProd ? 'أرخص سعر ' + safeProd + ' في السعودية اليوم (أمازون vs نون vs جرير) | أرخصلك' : 'أرخصلك السعودية | محرك مقارنة الأسعار والكوبونات الذكي'}</title>
  <meta name="description" content="قارن أسعار ${safeProd || 'أشهر المنتجات'} في أمازون السعودية، نون، جرير، إكسترا، شي إن، وأي هيرب بالريال السعودي مع كوبونات خصم فورية.">
  <link rel="canonical" href="${origin}/${safeProd ? '?p=' + encodeURIComponent(initProd) : ''}">
  ${schemaJson}

  <link href="https://googleapis.com" rel="stylesheet">
  <style>
    :root { --primary: #006c35; --dark: #004d26; --gold: #d97706; --bg: #f4f7f5; --card: #fff; --text: #0f172a; --muted: #64748b; --border: #e2e8f0; }
    * { box-sizing: border-box; margin: 0; padding: 0; font-family: 'Cairo', sans-serif; }
    body { background: var(--bg); color: var(--text); line-height: 1.6; }
    button { cursor: pointer; border: none; outline: none; transition: 0.2s; }
    input, select, textarea { outline: none; font-family: inherit; }
    .banner { background: linear-gradient(90deg, #022c22, #064e3b); color: #fff; padding: 10px 14px; text-align: center; font-size: 0.86rem; display: flex; flex-wrap: wrap; justify-content: center; align-items: center; gap: 10px; border-bottom: 2px solid #f59e0b; }
    .timer { background: rgba(0,0,0,0.45); border: 1px solid #f59e0b; padding: 3px 10px; border-radius: 8px; font-weight: 900; color: #fde68a; direction: ltr; }
    header { background: #fff; border-bottom: 1px solid var(--border); position: sticky; top: 0; z-index: 40; }
    .nav { max-width: 1100px; margin: 0 auto; padding: 12px 16px; display: flex; justify-content: space-between; align-items: center; flex-wrap: wrap; gap: 8px; }
    .logo { font-size: 1.35rem; font-weight: 900; color: var(--primary); text-decoration: none; }
    .nav-btns { display: flex; gap: 8px; align-items: center; flex-wrap: wrap; }
    .btn-s { padding: 7px 13px; border-radius: 99px; font-weight: 800; font-size: 0.84rem; }
    .hero { max-width: 860px; margin: 28px auto 18px; padding: 0 16px; text-align: center; }
    .hero h1 { font-size: clamp(1.45rem, 4vw, 2.2rem); font-weight: 900; margin-bottom: 8px; }
    .search-box { display: flex; background: #fff; padding: 6px; border-radius: 99px; border: 2px solid var(--primary); max-width: 650px; margin: 16px auto; box-shadow: 0 10px 25px rgba(0,108,53,0.1); }
    .search-box input { flex: 1; border: none; padding: 10px 16px; font-size: 1rem; background: transparent; }
    .btn-search { background: var(--primary); color: #fff; font-weight: 800; padding: 10px 24px; border-radius: 99px; }
    .tags { display: flex; flex-wrap: wrap; justify-content: center; gap: 8px; }
    .tag { background: #fff; border: 1px solid var(--border); padding: 6px 13px; border-radius: 99px; font-size: 0.82rem; font-weight: 700; }
    .tag:hover { border-color: var(--primary); color: var(--primary); }
    .container { max-width: 860px; margin: 0 auto 50px; padding: 0 16px; }
    .status { background: #fff; padding: 12px; border-radius: 12px; text-align: center; font-weight: 800; color: var(--primary); border: 1px solid var(--border); margin-bottom: 18px; }
    .card { background: #fff; border-radius: 16px; border: 1px solid var(--border); box-shadow: 0 8px 20px rgba(0,0,0,0.04); overflow: hidden; margin-bottom: 22px; }
    .card-top { display: flex; gap: 14px; padding: 16px; background: #f8fafc; border-bottom: 1px solid var(--border); align-items: center; }
    .card-top img { width: 90px; height: 90px; object-fit: contain; background: #fff; border-radius: 12px; padding: 6px; border: 1px solid var(--border); }
    .row { display: flex; justify-content: space-between; align-items: center; padding: 14px 18px; border-bottom: 1px solid var(--border); gap: 10px; flex-wrap: wrap; }
    .row.best { background: #ecfdf5; }
    .badge-best { background: #059669; color: #fff; font-size: 0.72rem; padding: 2px 8px; border-radius: 6px; font-weight: 800; }
    .badge-cp { background: #fef3c7; border: 1px dashed #d97706; color: #92400e; font-size: 0.78rem; padding: 2px 8px; border-radius: 6px; font-weight: 800; }
    .price { font-size: 1.15rem; font-weight: 900; color: var(--dark); }
    .btn-go { background: var(--primary); color: #fff; padding: 8px 16px; border-radius: 10px; font-weight: 800; font-size: 0.88rem; text-decoration: none; display: inline-block; }
    .btn-ad { background: #f1f5f9; color: var(--text); padding: 8px 10px; border-radius: 10px; font-size: 0.82rem; font-weight: 700; }
    .seo-hub { margin-top: 28px; padding: 18px; background: #fff; border-radius: 16px; border: 1px solid var(--border); }
    .seo-hub h3 { font-size: 1rem; margin-bottom: 10px; color: var(--dark); }
    .seo-links { display: flex; flex-wrap: wrap; gap: 8px; }
    footer { background: #fff; border-top: 1px solid var(--border); padding: 22px; text-align: center; color: var(--muted); font-size: 0.86rem; }
    .modal { position: fixed; inset: 0; background: rgba(15,23,42,0.65); display: none; align-items: center; justify-content: center; padding: 14px; z-index: 100; }
    .modal.open { display: flex; }
    .modal-body { background: #fff; width: 100%; max-width: 580px; max-height: 88vh; overflow-y: auto; border-radius: 16px; padding: 22px; position: relative; }
    .close-btn { position: absolute; top: 14px; left: 14px; background: #f1f5f9; width: 30px; height: 30px; border-radius: 50%; font-weight: 900; }
    .fg { margin-bottom: 11px; }
    .fg label { display: block; font-weight: 700; font-size: 0.86rem; margin-bottom: 4px; }
    .fc { width: 100%; padding: 9px 12px; border: 1px solid var(--border); border-radius: 10px; font-size: 0.9rem; }
    .btn-full { width: 100%; padding: 11px; border-radius: 10px; background: var(--primary); color: #fff; font-weight: 800; font-size: 0.94rem; }
    .grid-3 { display: grid; grid-template-columns: repeat(3, 1fr); gap: 8px; margin-bottom: 12px; }
    .stat-box { background: #f8fafc; border: 1px solid var(--border); padding: 10px; border-radius: 10px; text-align: center; }
    .stat-box strong { display: block; font-size: 1.1rem; color: var(--primary); }
    .chat-box { background: #f8fafc; border: 1px solid var(--border); border-radius: 10px; padding: 10px; max-height: 160px; overflow-y: auto; margin-bottom: 8px; font-size: 0.85rem; }
    .toast { position: fixed; bottom: 20px; right: 20px; background: #0f172a; color: #fff; padding: 10px 18px; border-radius: 10px; font-weight: 700; font-size: 0.88rem; opacity: 0; transform: translateY(50px); transition: 0.3s; z-index: 200; }
    .toast.show { opacity: 1; transform: translateY(0); }
  </style>
</head>
<body>
  <div class="banner" id="topBanner">
    <span id="bannerTxt">🏆 تحدي الـ 10 أيام: 500 ريال مكافأة إضافية لأول مسوق يحقق 100 عملية شراء مؤكدة!</span>
    <span class="timer" id="timerBox">10d 00:00:00</span>
  </div>
  <header>
    <div class="nav">
      <a href="/" class="logo">⚡ أرخصلك السعودية</a>
      <div class="nav-btns">
        <button class="btn-s" id="langBtn" style="background:#f1f5f9;">EN</button>
        <button class="btn-s" data-open="cpModal" style="background:#fef3c7; color:#92400e;">🎟 خزنة الأكواد</button>
        <button class="btn-s" data-open="affModal" style="background:var(--primary); color:#fff;">💰 حساب المسوقين</button>
      </div>
    </div>
  </header>
  <section class="hero">
    <h1 id="hTitle">قارن الأسعار الحقيقية في متاجر السعودية بضغطة زر!</h1>
    <p id="hSub" style="color:var(--muted);">نستخرج لك السعر الحقيقي وصورة المنتج من أمازون، نون، جرير، إكسترا، شي إن، وأي هيرب مرتبة من الأرخص للأغلى.</p>
    <form class="search-box" id="sForm">
      <input type="text" id="qIn" value="${safeProd}" placeholder="اكتب اسم المنتج (ماكينة قهوة ديلونجي، قلاية فيليبس، آيفون 16 برو)..." required>
      <button type="submit" class="btn-search" id="sBtn">قارن الآن</button>
    </form>
    <div class="tags">${hotTagsHtml}</div>
  </section>
  <main class="container">
    <div class="status" id="stBar">🇸🇦 جاهز للمقارنة الفورية في متاجر السعودية (SAR)</div>
    <div id="resBox">${ssrHtml}</div>
    <div class="seo-hub">
      <h3>📌 الأكثر بحثاً ومقارنة في السعودية هذا الموسم:</h3>
      <div class="seo-links">${seoLinksHtml}</div>
    </div>
  </main>
  <footer>
    <p>منصة <strong>أرخصلك</strong> — محرك مقارنة الأسعار الذكي للخليج والسعودية © 2026 <button data-open="admModal" style="background:none; font-size:1.1rem;">⚙</button></p>
  </footer>

  <div class="modal" id="affModal">
    <div class="modal-body">
      <button class="close-btn" data-close>✕</button>
      <h2 style="margin-bottom:8px;">💰 لوحة المسوقين الخاصة بك</h2>
      <div id="broadcastAlert" style="background:#fef3c7; border:1px solid #f59e0b; padding:10px; border-radius:10px; font-size:0.85rem; font-weight:700; margin-bottom:10px;"></div>
      <div class="fg"><label>معرّف المسوق (حروف إنجليزية):</label><input type="text" id="affUser" class="fc" placeholder="ahmed_sa"></div>
      <div class="fg">
        <label>دولتك (لتحديد طرق السحب المناسبة لبلدك):</label>
        <select id="affCountry" class="fc">
          <option value="SA">🇸🇦 السعودية / الخليج</option>
          <option value="EG">🇪🇬 مصر</option>
          <option value="OTHER">🌍 دولة أخرى</option>
        </select>
      </div>
      <button class="btn-full" id="affGoBtn">دخول / إنشاء حساب مسوق 🚀</button>

      <div id="affDash" style="display:none; margin-top:14px; border-top:1px solid var(--border); padding-top:12px;">
        <div class="grid-3">
          <div class="stat-box"><strong id="aClicks">0</strong><span>نقرات الشراء</span></div>
          <div class="stat-box"><strong id="aRecruits">0</strong><span>فريقك (مسوقين)</span></div>
          <div class="stat-box"><strong id="aBal">0 ر.س</strong><span>الأرباح المؤكدة</span></div>
        </div>
        <div class="fg">
          <label>1. رابطك لنشر المنتجات للعملاء:</label>
          <input type="text" id="aProdLink" class="fc" readonly style="direction:ltr; background:#f8fafc;">
          <button class="btn-full" data-copyin="aProdLink" style="margin-top:5px; background:#0f172a;">📋 نسخ رابط العملاء</button>
        </div>
        <div class="fg">
          <label>2. رابط تجنيد مسوقين جدد تحتك:</label>
          <input type="text" id="aTeamLink" class="fc" readonly style="direction:ltr; background:#f8fafc;">
          <button class="btn-full" data-copyin="aTeamLink" style="margin-top:5px; background:var(--gold);">🤝 نسخ رابط تجنيد المسوقين</button>
        </div>
        <hr style="margin:12px 0;">
        <h4>💬 تواصل مباشر مع الإدارة:</h4>
        <div class="chat-box" id="affChatBox"></div>
        <div style="display:flex; gap:6px; margin-bottom:12px;">
          <input type="text" id="affChatIn" class="fc" placeholder="اكتب رسالتك للإدارة...">
          <button class="btn-go" id="affSendChat">إرسال</button>
        </div>
        <hr style="margin:12px 0;">
        <h4>💸 سحب مستحقاتك المؤكدة:</h4>
        <div class="fg"><select id="wMethod" class="fc"></select></div>
        <div class="fg"><input type="text" id="wDetails" class="fc" placeholder="رقم المحفظة / الآيبان / باي بال"></div>
        <button class="btn-full" id="wReqBtn" style="background:#059669;">طلب سحب الأرباح 📩</button>
      </div>
    </div>
  </div>

  <div class="modal" id="cpModal">
    <div class="modal-body">
      <button class="close-btn" data-close>✕</button>
      <h2 style="margin-bottom:10px;">🎟 خزنة الأكواد الفعّالة في السعودية</h2>
      <div id="cpList"></div>
    </div>
  </div>

  <div class="modal" id="admModal">
    <div class="modal-body">
      <button class="close-btn" data-close>✕</button>
      <h2 style="margin-bottom:10px;">🛡 لوحة تحكم الإدارة الشاملة</h2>
      <div id="admLogin">
        <div class="fg"><label>كلمة سر الأدمن:</label><input type="password" id="admPass" class="fc"></div>
        <button class="btn-full" id="admLoginBtn">دخول الإدارة 🔐</button>
      </div>
      <div id="admPanel" style="display:none;">
        <div class="grid-3">
          <div class="stat-box"><strong id="stSerper">0</strong><span>Serper</span></div>
          <div class="stat-box"><strong id="stCache">0</strong><span>Cache</span></div>
          <div class="stat-box"><strong id="stClicks">0</strong><span>إجمالي النقرات</span></div>
        </div>

        <div style="background:#ecfdf5; border:1px solid #059669; padding:12px; border-radius:12px; margin-bottom:12px;">
          <h4 style="color:#065f46; margin-bottom:6px;">🤖 وكيل الأرشفة وجلب المنتجات (Auto-SEO Agent)</h4>
          <p style="font-size:0.8rem; color:#047857; margin-bottom:8px;">اكتب قائمة منتجات (كل منتج في سطر) أو اتركها فارغة لجلب أقوى 8 منتجات للموسم الحالي وتحديث خريطة جوجل:</p>
          <textarea id="agentProds" class="fc" rows="3" placeholder="اكتب كل منتج في سطر منفصل..."></textarea>
          <button class="btn-full" id="runAgentBtn" style="margin-top:6px; background:#059669;">⚡ تشغيل الوكيل وحقن الصفحات في جوجل</button>
        </div>

        <div class="fg"><label>🔑 مفتاح جوجل شوبنج (Serper API Key):</label><input type="text" id="cSerper" class="fc" placeholder="اتركه فارغاً للإبقاء على المفتاح المحفوظ"></div>
        <div class="fg"><label><input type="checkbox" id="cShowBan"> إظهار شريط المنافسة والعداد التنازلي</label></div>
        <div class="fg"><label>نص شريط المنافسة:</label><input type="text" id="cBanTxt" class="fc"></div>
        <div class="fg"><label>مدة العداد التنازلي من الآن (بالأيام):</label><input type="number" id="cDays" class="fc" value="10"></div>
        <div class="fg"><label>📢 رسالة جماعية للمسوقين:</label><input type="text" id="cBroad" class="fc"></div>
        <div class="fg"><label>كود نون السعودية:</label><input type="text" id="cNoon" class="fc"></div>
        <div class="fg"><label>كود أي هيرب:</label><input type="text" id="cIherb" class="fc"></div>
        <div class="fg"><label>معرف لينك عربي (جرير وإكسترا):</label><input type="text" id="cLa" class="fc"></div>
        <button class="btn-full" id="saveCfgBtn" style="margin-bottom:8px;">💾 حفظ كل الإعدادات</button>
        <button class="btn-full" id="clrCacheBtn" style="background:#dc2626; margin-bottom:12px;">🗑 مسح الكاش السحابي</button>

        <h4>📊 أداء المتاجر (النقرات لكل موقع):</h4>
        <div id="admStores" class="chat-box"></div>

        <h4>🏆 أعلى 5 مسوقين + إضافة عمولة مؤكدة:</h4>
        <div id="admTopAffs" class="chat-box"></div>

        <h4>💸 طلبات سحب المسوقين:</h4>
        <div id="admWithdraws" class="chat-box"></div>
      </div>
    </div>
  </div>

  <div class="toast" id="toast">تم!</div>

  <script>
    (function() {
      var lang = 'ar', cfg = {}, admPass = '';
      var urlP = new URLSearchParams(window.location.search);
      if (urlP.get('ref')) localStorage.setItem('arkh_ref', urlP.get('ref').replace(/[^a-zA-Z0-9_-]/g, ''));
      if (urlP.get('invite')) localStorage.setItem('arkh_inv', urlP.get('invite').replace(/[^a-zA-Z0-9_-]/g, ''));
      var activeRef = localStorage.getItem('arkh_ref') || 'direct';

      function toast(m) {
        var t = document.getElementById('toast');
        t.textContent = m;
        t.classList.add('show');
        setTimeout(function() { t.classList.remove('show'); }, 2800);
      }

      async function init() {
        try {
          var r = await fetch('/api/config');
          cfg = await r.json();
          document.getElementById('topBanner').style.display = cfg.showBanner ? 'flex' : 'none';
          document.getElementById('bannerTxt').textContent = cfg.bannerText;
          document.getElementById('broadcastAlert').textContent = cfg.broadcastMsg;
          startTimer(cfg.countdownEnd || (Date.now() + 864000000));
          renderCoupons();
          var q = document.getElementById('qIn').value.trim();
          if (q) doSearch(q);
        } catch (err) {
          console.error(err);
        }
      }

      function startTimer(endTs) {
        setInterval(function() {
          var diff = Math.max(0, endTs - Date.now());
          var d = Math.floor(diff / 86400000);
          var h = Math.floor((diff % 86400000) / 3600000);
          var m = Math.floor((diff % 3600000) / 60000);
          var s = Math.floor((diff % 60000) / 1000);
          document.getElementById('timerBox').textContent = d + 'd ' + String(h).padStart(2, '0') + ':' + String(m).padStart(2, '0') + ':' + String(s).padStart(2, '0');
        }, 1000);
      }

      function renderCoupons() {
        var list = [
          { s: 'نون السعودية (Noon)', c: cfg.noonCode || 'NDB357', d: 'كاش باك وخصم حتى 10% على جميع المنتجات' },
          { s: 'أي هيرب (iHerb)', c: cfg.iherbCode || 'QCZ5348', d: 'خصم فوري على المكملات ومنتجات العناية' }
        ];
        document.getElementById('cpList').innerHTML = list.map(function(x) {
          return '<div style="display:flex; justify-content:space-between; align-items:center; padding:10px; border:1px solid var(--border); border-radius:10px; margin-bottom:8px;"><div><strong>' + x.s + '</strong><p style="font-size:0.8rem; color:var(--muted);">' + x.d + '</p></div><button class="badge-cp" style="padding:6px 12px; font-size:0.9rem;" data-cp="' + x.c + '">' + x.c + ' 📋</button></div>';
        }).join('');
      }

            function parsePrice(str) {
        if (!str) return 9999999;
        var arabicNums = '٠١٢٣٤٥٦٧٨٩';
        var e = String(str)
          .replace(/[٠-٩]/g, function(d) { return arabicNums.indexOf(d); })
          .replace(/٬/g, '')
          .replace(/,/g, '')
          .replace(/٫/g, '.');
        var m = e.match(/[0-9]+(\.[0-9]+)?/);
        var n = m ? parseFloat(m[0]) : 9999999;
        return isNaN(n) || n <= 0 ? 9999999 : n;
      }


      async function doSearch(query) {
        var st = document.getElementById('stBar');
        var box = document.getElementById('resBox');
        st.textContent = '⚡ جاري مقارنة الأسعار الحقيقية لـ "' + query + '"...';
        var newUrl = window.location.origin + '/?p=' + encodeURIComponent(query);
        window.history.replaceState({}, '', newUrl);

        var r = await fetch('/api/search', { method: 'POST', body: JSON.stringify({ query: query }) });
        var data = await r.json();
        var items = data.shopping || [];

        var catalog = [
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

        var matched = [];
                catalog.forEach(function(c) {
          var hits = items.filter(function(i) {
            return i.price && c.m.some(function(w) { return (i.source || '').toLowerCase().indexOf(w) !== -1; });
          });
          if (hits.length > 0) {
            hits.sort(function(a, b) { return parsePrice(a.price) - parsePrice(b.price); });
            var bestHit = hits[0];
            matched.push({ k: c.k, n: c.n, cp: c.cp, price: bestHit.price, num: parsePrice(bestHit.price), img: bestHit.imageUrl });
          }
        });


        if (matched.length === 0 && items.length > 0) {
          matched = items.slice(0, 5).map(function(i) {
            return { k: 'amazon', n: i.source || 'متجر سعودي', price: i.price, num: parsePrice(i.price), img: i.imageUrl, cp: '' };
          });
        }

        if (matched.length === 0) {
          box.innerHTML = '<div class="card" style="padding:20px; text-align:center;"><p style="margin-bottom:12px;">لم نجد أسعاراً مطابقة بدقة حالياً، ابحث مباشرة في أكبر المتاجر:</p><div style="display:flex; gap:10px; justify-content:center; flex-wrap:wrap;"><a href="/go?s=amazon&q=' + encodeURIComponent(query) + '&ref=' + encodeURIComponent(activeRef) + '" target="_blank" class="btn-go">أمازون السعودية ↗</a><a href="/go?s=noon&q=' + encodeURIComponent(query) + '&ref=' + encodeURIComponent(activeRef) + '" target="_blank" class="btn-go" style="background:#d97706;">نون السعودية ↗</a></div></div>';
          st.textContent = '⚠️ جرب كتابة اسم المنتج بدقة أكبر';
          return;
        }

        matched.sort(function(a, b) { return a.num - b.num; });
        var foundImgObj = matched.find(function(x) { return x.img; });
        var prodImg = foundImgObj ? foundImgObj.img : '';
        var shortUrl = window.location.origin + '/?p=' + encodeURIComponent(query) + (activeRef !== 'direct' ? '&ref=' + encodeURIComponent(activeRef) : '');
        var maxPrice = matched[matched.length - 1].num;
        var minPrice = matched[0].num;
        var diffSave = (maxPrice < 900000 && maxPrice > minPrice) ? Math.round(maxPrice - minPrice) : 0;

        var rowsHTML = matched.map(function(m, idx) {
          var isBest = idx === 0;
          var goUrl = '/go?s=' + m.k + '&q=' + encodeURIComponent(query) + '&ref=' + encodeURIComponent(activeRef);
          var shareMsg = encodeURIComponent('🔥 وفّرت لك "' + query + '" بأقل سعر في السعودية (' + m.price + ') من ' + m.n + '! ' + (m.cp ? 'استخدم كود الخصم: ' + m.cp + ' ' : '') + 'قارن واطلب من هنا: ' + shortUrl);
          return '<div class="row ' + (isBest ? 'best' : '') + '"><div><strong>' + m.n + '</strong> ' + (isBest ? '<span class="badge-best">الأرخص 🏆</span> ' : '') + (m.cp ? '<button class="badge-cp" data-cp="' + m.cp + '">🏷 كود: ' + m.cp + '</button>' : '') + '</div><div style="display:flex; align-items:center; gap:8px;"><span class="price">' + m.price + '</span><button class="btn-ad" data-share="' + shareMsg + '">📢 مشاركة</button><a href="' + goUrl + '" target="_blank" class="btn-go" data-autocode="' + m.cp + '">شراء ↗</a></div></div>';
        }).join('');

        box.innerHTML = '<div class="card"><div class="card-top">' + (prodImg ? '<img src="' + prodImg + '" alt="' + query + '">' : '') + '<div><h2 style="font-size:1.1rem; font-weight:800;">' + query + '</h2><p style="font-size:0.82rem; color:var(--muted);">مقارنة الأسعار الحقيقية المرتبة من الأرخص للأغلى' + (diffSave > 5 ? ' — <strong style="color:#059669;">وفّر حتى ' + diffSave + ' ر.س!</strong>' : '') + '</p></div></div><div>' + rowsHTML + '</div></div>';
        st.textContent = '✅ تم العثور على ' + matched.length + ' عروض حقيقية لـ "' + query + '"';
      }

      function updateMethods() {
        var c = document.getElementById('affCountry').value;
        var s = document.getElementById('wMethod');
        if (c === 'SA') s.innerHTML = '<option>STC Pay</option><option>تحويل بنكي محلي (IBAN)</option>';
        else if (c === 'EG') s.innerHTML = '<option>فودافون كاش</option><option>إنستا باي (InstaPay)</option>';
        else s.innerHTML = '<option>PayPal</option><option>Payoneer</option>';
      }

      document.addEventListener('click', function(e) {
        var openEl = e.target.closest('[data-open]');
        if (openEl) {
          var openId = openEl.getAttribute('data-open');
          document.getElementById(openId).classList.add('open');
          if (openId === 'affModal') updateMethods();
          return;
        }
        if (e.target.hasAttribute('data-close') || e.target.classList.contains('modal')) {
          document.querySelectorAll('.modal').forEach(function(m) { m.classList.remove('open'); });
          return;
        }
        var qEl = e.target.closest('[data-q]');
        if (qEl) {
          var q = qEl.getAttribute('data-q');
          document.getElementById('qIn').value = q;
          doSearch(q);
          return;
        }
        var cpEl = e.target.closest('[data-cp]');
        if (cpEl) {
          var cp = cpEl.getAttribute('data-cp');
          navigator.clipboard.writeText(cp);
          toast('تم نسخ الكود: ' + cp);
          return;
        }
        var shEl = e.target.closest('[data-share]');
        if (shEl) {
          navigator.clipboard.writeText(decodeURIComponent(shEl.getAttribute('data-share')));
          toast('تم نسخ الرسالة التسويقية والرابط القصير!');
          return;
        }
        var copyInEl = e.target.closest('[data-copyin]');
        if (copyInEl) {
          navigator.clipboard.writeText(document.getElementById(copyInEl.getAttribute('data-copyin')).value);
          toast('تم النسخ بنجاح!');
          return;
        }
        var go = e.target.closest('[data-autocode]');
        if (go && go.getAttribute('data-autocode')) {
          navigator.clipboard.writeText(go.getAttribute('data-autocode'));
          toast('تم نسخ كود الخصم (' + go.getAttribute('data-autocode') + ') تلقائياً!');
        }
      });

      document.getElementById('sForm').addEventListener('submit', function(e) {
        e.preventDefault();
        doSearch(document.getElementById('qIn').value.trim());
      });
      document.getElementById('affCountry').addEventListener('change', updateMethods);

      document.getElementById('affGoBtn').addEventListener('click', async function() {
        var username = document.getElementById('affUser').value.trim();
        var country = document.getElementById('affCountry').value;
        var r = await fetch('/api/affiliate', { method: 'POST', body: JSON.stringify({ action: 'register', username: username, country: country, invitedBy: localStorage.getItem('arkh_inv') || '' }) });
        var out = await r.json();
        if (out.ok) {
          document.getElementById('affDash').style.display = 'block';
          document.getElementById('aClicks').textContent = out.data.clicks || 0;
          document.getElementById('aRecruits').textContent = (out.data.recruits || []).length;
          document.getElementById('aBal').textContent = (out.data.balance || 0) + ' ر.س';
          document.getElementById('aProdLink').value = window.location.origin + '/?ref=' + out.data.username;
          document.getElementById('aTeamLink').value = window.location.origin + '/?invite=' + out.data.username;
          document.getElementById('affChatBox').innerHTML = (out.data.messages || []).map(function(m) {
            return '<div><strong>' + (m.sender === 'admin' ? '🛡 الإدارة:' : 'أنت:') + '</strong> ' + m.text + '</div>';
          }).join('') || 'ابدأ محادثتك مع الإدارة هنا...';
        }
      });

      document.getElementById('affSendChat').addEventListener('click', async function() {
        var username = document.getElementById('affUser').value.trim();
        var msg = document.getElementById('affChatIn').value.trim();
        if (!msg) return;
        var r = await fetch('/api/affiliate', { method: 'POST', body: JSON.stringify({ action: 'chat', username: username, msg: msg }) });
        var out = await r.json();
        document.getElementById('affChatIn').value = '';
        document.getElementById('affChatBox').innerHTML = out.messages.map(function(m) {
          return '<div><strong>' + (m.sender === 'admin' ? '🛡 الإدارة:' : 'أنت:') + '</strong> ' + m.text + '</div>';
        }).join('');
      });

      document.getElementById('wReqBtn').addEventListener('click', async function() {
        var username = document.getElementById('affUser').value.trim();
        var method = document.getElementById('wMethod').value;
        var details = document.getElementById('wDetails').value.trim();
        if (!details) return toast('اكتب بيانات الحساب');
        var r = await fetch('/api/affiliate', { method: 'POST', body: JSON.stringify({ action: 'withdraw', username: username, method: method, details: details }) });
        var out = await r.json();
        if (!out.ok) return toast(out.error || 'خطأ');
        toast('تم إرسال طلب السحب للإدارة بنجاح!');
      });

      document.getElementById('admLoginBtn').addEventListener('click', async function() {
        admPass = document.getElementById('admPass').value;
        var r = await fetch('/api/admin', { method: 'POST', body: JSON.stringify({ password: admPass, action: 'dashboard' }) });
        var d = await r.json();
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

        var storesObj = d.stats.byStore || {};
        document.getElementById('admStores').innerHTML = Object.keys(storesObj).map(function(k) {
          return '<div>🏪 <strong>' + k + '</strong>: ' + storesObj[k] + ' نقرة</div>';
        }).join('') || 'لا توجد نقرات مسجلة بعد';

        document.getElementById('admTopAffs').innerHTML = d.affiliates.slice(0, 10).map(function(a, i) {
          var msgs = a.messages || [];
          var lastMsg = msgs.length ? msgs[msgs.length - 1].text : 'لا يوجد';
          return '<div style="border-bottom:1px solid #e2e8f0; padding:6px 0;"><strong>#' + (i + 1) + ' ' + a.username + '</strong> (' + a.country + ') — نقرات: ' + a.clicks + ' | مبيعات: ' + (a.sales || 0) + ' | رصيد: ' + a.balance + ' ر.س<br><small>آخر رسالة: ' + lastMsg + '</small> <button class="btn-ad" data-reply="' + a.username + '">رد ↩</button> <button class="btn-ad" style="background:#dcfce7;" data-credit="' + a.username + '">+ عمولة مؤكدة 💰</button></div>';
        }).join('') || 'لا يوجد مسوقين بعد';

        document.getElementById('admWithdraws').innerHTML = d.withdrawals.map(function(w) {
          return '<div>💸 <strong>' + w.username + '</strong> (' + w.country + ') — ' + w.method + ': ' + w.details + ' (' + w.amount + ' ر.س)</div>';
        }).join('') || 'لا توجد طلبات سحب';
      });

      document.getElementById('admTopAffs').addEventListener('click', async function(e) {
        var repUser = e.target.getAttribute('data-reply');
        if (repUser) {
          var msg = prompt('اكتب ردك الخاص للمسوق ' + repUser + ':');
          if (!msg) return;
          await fetch('/api/admin', { method: 'POST', body: JSON.stringify({ password: admPass, action: 'replyAff', targetUser: repUser, msg: msg }) });
          toast('تم إرسال الرد للمسوق ' + repUser);
        }
        var credUser = e.target.getAttribute('data-credit');
        if (credUser) {
          var amount = prompt('أدخل قيمة العمولة المؤكدة بالريال السعودي للمسوق ' + credUser + ':');
          if (!amount || isNaN(amount)) return;
          await fetch('/api/admin', { method: 'POST', body: JSON.stringify({ password: admPass, action: 'creditAff', targetUser: credUser, amount: amount }) });
          toast('تمت إضافة ' + amount + ' ر.س إلى رصيد ' + credUser);
        }
      });

      document.getElementById('runAgentBtn').addEventListener('click', async function() {
        var btn = document.getElementById('runAgentBtn');
        btn.textContent = '⏳ جاري سحب الأسعار وحقن صفحات SEO...';
        btn.disabled = true;
        var products = document.getElementById('agentProds').value;
        var r = await fetch('/api/admin', { method: 'POST', body: JSON.stringify({ password: admPass, action: 'runAutoAgent', products: products }) });
        var out = await r.json();
        btn.textContent = '⚡ تشغيل الوكيل وحقن الصفحات في جوجل';
        btn.disabled = false;
        if (out.ok) toast('✅ نجح الوكيل! تم تحديث وحقن ' + out.count + ' من ' + out.total + ' منتج في خريطة جوجل!');
        else toast(out.error || 'حدث خطأ');
      });

      document.getElementById('saveCfgBtn').addEventListener('click', async function() {
        var days = parseInt(document.getElementById('cDays').value) || 10;
        var newCfg = {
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

      document.getElementById('clrCacheBtn').addEventListener('click', async function() {
        await fetch('/api/admin', { method: 'POST', body: JSON.stringify({ password: admPass, action: 'clearCache' }) });
        toast('تم مسح الكاش السحابي!');
      });

      document.getElementById('langBtn').addEventListener('click', function() {
        lang = lang === 'ar' ? 'en' : 'ar';
        document.documentElement.dir = lang === 'ar' ? 'rtl' : 'ltr';
        document.getElementById('langBtn').textContent = lang === 'ar' ? 'EN' : 'عربي';
        document.getElementById('hTitle').textContent = lang === 'ar' ? 'قارن الأسعار الحقيقية في متاجر السعودية بضغطة زر!' : 'Compare Real Prices Across Top Saudi Stores Instantly!';
        document.getElementById('sBtn').textContent = lang === 'ar' ? 'قارن الآن' : 'Compare';
      });

      init();
    })();
  </script>
</body>
</html>`;
}
