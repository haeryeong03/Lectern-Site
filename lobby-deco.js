/* =========================================================
   Lectern Company — 로비 날짜 장식 (lobby-deco.js)
   ---------------------------------------------------------
   · 현실 날짜(한국 시간 KST) 기준으로 로비 창문 밖 녹색 바탕에 아주 소소한 장식을 얹습니다.
   · 하늘 · 빛 · 창문(아치)은 건드리지 않습니다. 장식은 #stage의 가장자리 쪽에만 놓입니다.
   · 클릭을 막지 않습니다(pointer-events: none).
   · '동작 줄이기'(calm) 또는 OS의 동작 줄이기 설정이 켜져 있으면 장식을 숨깁니다.

   [ 날짜 표 수정 ]  아래 EVENTS 목록만 고치면 됩니다. (Canto 3 등 나중에 바꿀 때도 여기만)
   [ 미리보기 ]      주소 뒤에 ?deco=2026-12-25 처럼 붙이면 그 날짜로 봅니다. ?deco=off 는 끔.
   [ 명절 ]          설날 · 추석은 음력이라 연도별 양력 날짜를 LUNAR 표에 적습니다.
   ========================================================= */
(function(){
  'use strict';

  /* ---------- 1. 명절 표 (양력 날짜, 연도별) ---------- */
  var LUNAR = {
    2026: { seol:'2026-02-17', chuseok:'2026-09-25' },
    2027: { seol:'2027-02-06', chuseok:'2027-09-15' },
    2028: { seol:'2028-01-26', chuseok:'2028-10-03' },
    2029: { seol:'2029-02-13', chuseok:'2029-09-22' },
    2030: { seol:'2030-02-03', chuseok:'2030-09-12' },
    2031: { seol:'2031-01-23', chuseok:'2031-10-01' }
  };

  /* ---------- 2. 이벤트 표 ----------
     fx    : 효과 종류 (아래 FX 참고)
     test  : 날짜(md = 'MM-DD', ymd = 'YYYY-MM-DD') 가 맞는지 판정
     우선순위: 위에서부터 먼저 맞는 항목 하나만 적용  */
  var EVENTS = [
    { id:'nye',       name:'연말',       fx:'fireworks', test:function(md){ return md === '12-31'; } },
    { id:'newyear',   name:'새해',       fx:'gold',      test:function(md){ return md === '01-01' || md === '01-02'; } },
    { id:'lunar',     name:'설날 · 추석', fx:'lantern',   test:function(md, ymd){ return nearLunar(ymd); } },
    { id:'valentine', name:'발렌타인',   fx:'heart',     test:function(md){ return md >= '02-10' && md <= '02-14'; } },
    { id:'halloween', name:'할로윈',     fx:'firefly',   test:function(md){ return md >= '10-25' && md <= '10-31'; } },
    { id:'christmas', name:'크리스마스', fx:'snow',      test:function(md){ return md >= '12-18' && md <= '12-25'; } }
  ];

  /* ---------- 3. 효과 정의 (개수는 '살짝 보일 정도'로 적게) ---------- */
  var FX = {
    snow:      { count:9,  cls:'dx-snow' },
    gold:      { count:10, cls:'dx-gold' },
    heart:     { count:6,  cls:'dx-heart' },
    firefly:   { count:6,  cls:'dx-firefly' },
    lantern:   { count:5,  cls:'dx-lantern' },
    fireworks: { count:0,  cls:'' }   /* 12/31 — 주기적으로 작은 불꽃 한 번씩 */
  };

  var BURST_EVERY = 7000;   /* 12/31 불꽃 간격(ms) */
  var TICK = 60 * 1000;     /* 날짜·설정 확인 주기(ms) */

  /* ---------- 유틸 ---------- */
  function kstYmd(){
    var q = new URLSearchParams(location.search).get('deco');
    if(q === 'off') return null;
    if(q && /^\d{4}-\d{2}-\d{2}$/.test(q)) return q;
    try{
      var f = new Intl.DateTimeFormat('en-CA', { timeZone:'Asia/Seoul', year:'numeric', month:'2-digit', day:'2-digit' });
      return f.format(new Date());         /* 'YYYY-MM-DD' */
    }catch(e){
      var d = new Date(Date.now() + 9 * 3600 * 1000);   /* 대비용: UTC+9 직접 계산 */
      return d.toISOString().slice(0, 10);
    }
  }
  function dayDiff(a, b){ return Math.round((Date.parse(a) - Date.parse(b)) / 864e5); }
  function nearLunar(ymd){
    var L = LUNAR[+ymd.slice(0, 4)]; if(!L) return false;
    return Math.abs(dayDiff(ymd, L.seol)) <= 1 || Math.abs(dayDiff(ymd, L.chuseok)) <= 1;
  }
  function pickEvent(ymd){
    if(!ymd) return null;
    var md = ymd.slice(5);
    for(var i = 0; i < EVENTS.length; i++){
      if(EVENTS[i].test(md, ymd)) return EVENTS[i];
    }
    return null;
  }
  function calmOn(){
    if(document.documentElement.classList.contains('calm')) return true;
    if(window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches) return true;
    try{ var p = JSON.parse(localStorage.getItem('lc-lobby-prefs')) || {}; return !!p.calm; }catch(e){ return false; }
  }
  function rnd(a, b){ return a + Math.random() * (b - a); }

  /* 창문(가운데)을 피해 가장자리 쪽 좌표를 고릅니다 (x,y: %) */
  function marginPos(yMin, yMax){
    var x, y, t = 0;
    do{
      x = rnd(0, 100);
      y = rnd(yMin == null ? 0 : yMin, yMax == null ? 100 : yMax);
      t++;
    }while(Math.abs(x - 50) < 24 && Math.abs(y - 48) < 44 && t < 25);
    return [x, y];
  }

  /* ---------- 스타일 (한 번만 주입) ---------- */
  function injectStyle(){
    if(document.getElementById('lobby-deco-style')) return;
    var css = [
      '#lobby-deco{position:absolute;inset:0;pointer-events:none;overflow:hidden;z-index:0}',
      '#lobby-deco i{position:absolute;display:block;will-change:transform,opacity}',

      /* 크리스마스 — 눈송이 */
      '.dx-snow{width:3px;height:3px;border-radius:50%;background:#E9E4D8;opacity:0;',
      '  animation:dxFall var(--d) linear var(--dl) infinite}',
      '@keyframes dxFall{0%{transform:translate3d(0,-6vh,0);opacity:0}10%{opacity:var(--o)}',
      '  90%{opacity:var(--o)}100%{transform:translate3d(var(--sw),108vh,0);opacity:0}}',

      /* 연말 · 새해 — 금빛 입자가 위로 */
      '.dx-gold{width:2px;height:2px;border-radius:50%;background:var(--brass2,#d4b47c);opacity:0;',
      '  box-shadow:0 0 4px var(--brass2,#d4b47c);animation:dxRise var(--d) ease-out var(--dl) infinite}',
      '@keyframes dxRise{0%{transform:translate3d(0,0,0);opacity:0}15%{opacity:var(--o)}',
      '  100%{transform:translate3d(var(--sw),-38vh,0);opacity:0}}',

      /* 발렌타인 — 작은 하트가 천천히 떠오름 */
      '.dx-heart{font-size:9px;line-height:1;color:#c98b93;opacity:0;',
      '  animation:dxRise var(--d) ease-in-out var(--dl) infinite}',

      /* 할로윈 — 호박빛 반딧불이 맴돌며 깜빡임 */
      '.dx-firefly{width:3px;height:3px;border-radius:50%;background:#e0a25a;opacity:0;',
      '  box-shadow:0 0 6px #e0a25a;animation:dxWander var(--d) ease-in-out var(--dl) infinite}',
      '@keyframes dxWander{0%{transform:translate3d(0,0,0);opacity:0}20%{opacity:var(--o)}',
      '  50%{transform:translate3d(var(--sw),-3vh,0);opacity:.15}70%{opacity:var(--o)}',
      '  100%{transform:translate3d(calc(var(--sw) * -.6),2vh,0);opacity:0}}',

      /* 설날 · 추석 — 한지 등불 점이 은은하게 */
      '.dx-lantern{width:5px;height:7px;border-radius:2px;background:#f1dfb4;opacity:.2;',
      '  box-shadow:0 0 8px rgba(241,223,180,.55);animation:dxGlow var(--d) ease-in-out var(--dl) infinite}',
      '@keyframes dxGlow{0%,100%{opacity:.18}50%{opacity:var(--o)}}',

      /* 연말 — 가끔 터지는 작은 불꽃 */
      '.dx-burst{position:absolute;width:0;height:0}',
      '.dx-burst i{width:2px;height:2px;border-radius:50%;background:#fffbec;left:0;top:0;',
      '  box-shadow:0 0 4px #fffbec;animation:dxBurst 1.5s ease-out forwards}',
      '@keyframes dxBurst{0%{transform:translate3d(0,0,0);opacity:1}',
      '  100%{transform:translate3d(var(--ax),var(--ay),0);opacity:0}}',

      /* 동작 줄이기 · 설정 켬이면 장식 숨김 */
      'html.calm #lobby-deco{display:none}',
      '@media (prefers-reduced-motion:reduce){#lobby-deco{display:none}}'
    ].join('\n');
    var s = document.createElement('style'); s.id = 'lobby-deco-style'; s.textContent = css;
    document.head.appendChild(s);
  }

  /* ---------- 컨테이너 ---------- */
  function ensureLayer(){
    var layer = document.getElementById('lobby-deco');
    if(layer) return layer;
    var stage = document.getElementById('stage'); if(!stage) return null;
    layer = document.createElement('div');
    layer.id = 'lobby-deco'; layer.setAttribute('aria-hidden', 'true');
    var bd = stage.querySelector('.backdrop');
    if(bd) bd.after(layer); else stage.insertBefore(layer, stage.firstChild);
    return layer;
  }

  /* ---------- 효과 그리기 ---------- */
  var burstTimer = null;
  function spawnBurst(layer){
    var p = marginPos(0, 100), box = document.createElement('div');
    box.className = 'dx-burst'; box.style.left = p[0] + '%'; box.style.top = p[1] + '%';
    var n = 8;
    for(var i = 0; i < n; i++){
      var a = (Math.PI * 2 * i) / n + rnd(-.2, .2), r = rnd(22, 40);
      var dot = document.createElement('i');
      dot.style.setProperty('--ax', (Math.cos(a) * r).toFixed(1) + 'px');
      dot.style.setProperty('--ay', (Math.sin(a) * r).toFixed(1) + 'px');
      box.appendChild(dot);
    }
    layer.appendChild(box);
    setTimeout(function(){ box.remove(); }, 1700);
  }
  function draw(layer, ev){
    var cfg = FX[ev.fx] || { count:0 };
    for(var i = 0; i < cfg.count; i++){
      var el = document.createElement('i');
      var p, sw = rnd(-3, 3).toFixed(1) + 'vw', d, dl = (-rnd(0, 14)).toFixed(2) + 's', o = rnd(.45, .75).toFixed(2);

      if(ev.fx === 'snow'){
        p = marginPos(0, 100); d = rnd(13, 22).toFixed(1) + 's';
        el.className = cfg.cls; el.style.left = p[0] + '%'; el.style.top = '0';
        el.style.setProperty('--sw', rnd(-2.5, 2.5).toFixed(1) + 'vw');
      }else if(ev.fx === 'gold'){
        p = marginPos(60, 96); d = rnd(8, 13).toFixed(1) + 's';
        el.className = cfg.cls; el.style.left = p[0] + '%'; el.style.top = p[1] + '%';
        el.style.setProperty('--sw', rnd(-1.5, 1.5).toFixed(1) + 'vw');
      }else if(ev.fx === 'heart'){
        p = marginPos(55, 98); d = rnd(10, 15).toFixed(1) + 's';
        el.className = cfg.cls; el.textContent = '♥'; el.style.left = p[0] + '%'; el.style.top = p[1] + '%';
        el.style.setProperty('--sw', rnd(-1.5, 1.5).toFixed(1) + 'vw');
        o = rnd(.35, .6).toFixed(2);
      }else if(ev.fx === 'firefly'){
        p = marginPos(0, 100); d = rnd(7, 11).toFixed(1) + 's';
        el.className = cfg.cls; el.style.left = p[0] + '%'; el.style.top = p[1] + '%';
        el.style.setProperty('--sw', rnd(-2, 2).toFixed(1) + 'vw');
      }else if(ev.fx === 'lantern'){
        p = marginPos(8, 92); d = rnd(3.5, 5.5).toFixed(1) + 's';
        el.className = cfg.cls; el.style.left = p[0] + '%'; el.style.top = p[1] + '%';
        o = rnd(.55, .8).toFixed(2);
      }else { continue; }

      el.style.setProperty('--d', d);
      el.style.setProperty('--dl', dl);
      el.style.setProperty('--o', o);
      layer.appendChild(el);
    }
    if(ev.fx === 'fireworks'){
      spawnBurst(layer);
      burstTimer = setInterval(function(){ if(!calmOn()) spawnBurst(layer); }, BURST_EVERY);
    }
  }

  /* ---------- 상태 관리 ---------- */
  var shownKey = null;   /* 지금 그려진 상태 (이벤트 id + 날짜 기준) */
  function render(){
    var layer = ensureLayer(); if(!layer) return;
    injectStyle();
    var ymd = kstYmd(), ev = pickEvent(ymd);
    var key = (calmOn() ? 'calm' : (ev ? ev.id : 'none')) + '|' + (ymd || '');

    if(key === shownKey) return;
    shownKey = key;

    if(burstTimer){ clearInterval(burstTimer); burstTimer = null; }
    layer.innerHTML = '';
    if(!ev || calmOn()) return;
    draw(layer, ev);
  }

  function start(){
    render();
    setInterval(render, TICK);   /* 자정 넘김 · 동작 줄이기 변경 반영 */
    window.LC_DECO = { render: render, current: function(){ var y = kstYmd(); var e = pickEvent(y); return e ? e.id : null; } };
  }

  if(document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start);
  else start();
})();

/* =========================================================
   크리스마스 당일(12/25 KST) — 로비에 서 있는 내 캐릭터에게 산타 모자
   · 캐릭터 이미지에서 머리 꼭대기를 찾아 그 위에 얹음 (앞모습 · 뒷모습 각각 계산)
   · 미리보기: ?deco=2026-12-25 / 끄기: ?deco=off
   ========================================================= */
(function(){
  'use strict';
  function ymd(){
    var q = new URLSearchParams(location.search).get('deco');
    if(q === 'off') return null;
    if(q && /^\d{4}-\d{2}-\d{2}$/.test(q)) return q;
    try{ return new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Seoul',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date()); }
    catch(e){ return new Date(Date.now()+9*3600e3).toISOString().slice(0,10); }
  }
  function isXmas(){ var d = ymd(); return !!d && d.slice(5) === '12-25'; }

  var HAT = '<svg viewBox="0 0 120 100" aria-hidden="true">'
    + '<defs><linearGradient id="lcHatR" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#e2404a"/><stop offset="1" stop-color="#9c1622"/></linearGradient></defs>'
    + '<path d="M14 78 C 30 40, 52 14, 84 10 C 98 9, 108 18, 106 30 C 96 24, 84 26, 78 36 C 72 48, 74 62, 80 78 Z" fill="url(#lcHatR)"/>'
    + '<path d="M40 44 C 56 26, 70 18, 86 16" stroke="rgba(255,255,255,.18)" stroke-width="5" fill="none" stroke-linecap="round"/>'
    + '<rect x="6" y="70" width="84" height="20" rx="10" fill="#f7f3ea"/>'
    + '<rect x="6" y="70" width="84" height="7" rx="3.5" fill="#ffffff" opacity=".7"/>'
    + '<circle cx="104" cy="32" r="11" fill="#f7f3ea"/><circle cx="101" cy="29" r="4" fill="#fff" opacity=".8"/>'
    + '</svg>';

  var cache = {};
  function headOf(img){   // 이미지 비율 기준 머리 꼭대기 위치 { x, y, w } (0~1)
    var key = img.currentSrc || img.src; if(cache[key]) return cache[key];
    try{
      var W = 160, H = Math.max(1, Math.round(W * img.naturalHeight / img.naturalWidth));
      var cv = document.createElement('canvas'); cv.width = W; cv.height = H;
      var cx = cv.getContext('2d'); cx.drawImage(img, 0, 0, W, H);
      var d = cx.getImageData(0, 0, W, H).data, top = -1;
      var span = function(y){ var a = -1, b = -1; for(var x = 0; x < W; x++){ if(d[(y*W + x)*4 + 3] > 60){ if(a < 0) a = x; b = x; } } return a < 0 ? null : [a, b]; };
      for(var y = 0; y < H; y++){ if(span(y)){ top = y; break; } }
      if(top < 0) return null;
      var s = span(Math.min(H - 1, top + Math.round(H * 0.05))) || span(top);
      var r = { x: (s[0] + s[1]) / 2 / W, y: top / H, w: Math.max((s[1] - s[0]) / W, 0.22) };
      cache[key] = r; return r;
    }catch(e){ return null; }   // 다른 출처 이미지 등 → 기본 위치
  }

  function place(){
    var el = document.getElementById('me-char'); if(!el) return;
    var turn = el.querySelector('.turn'); if(!turn) return;
    var hat = turn.querySelector('.lc-xmas-hat');
    if(!isXmas()){ if(hat) hat.remove(); return; }
    var img = el.classList.contains('facing') ? turn.querySelector('img.sf') : turn.querySelector('img.sb');
    if(!img || !img.complete || !img.naturalWidth){ if(img) img.addEventListener('load', place, { once:true }); return; }
    if(!hat){
      hat = document.createElement('span'); hat.className = 'lc-xmas-hat'; hat.innerHTML = HAT;
      turn.style.position = 'relative'; turn.appendChild(hat);
    }
    var h = headOf(img) || { x: .5, y: .02, w: .3 };
    var iw = img.offsetWidth, ih = img.offsetHeight, ox = img.offsetLeft, oy = img.offsetTop;
    var hw = Math.max(18, h.w * iw * 1.25);            // 모자 폭 = 머리 폭보다 조금 넓게
    hat.style.width = hw + 'px';
    hat.style.left = (ox + h.x * iw - hw * 0.42) + 'px';
    hat.style.top = (oy + h.y * ih - hw * 0.62) + 'px';
  }

  function style(){
    if(document.getElementById('lc-xmas-style')) return;
    var s = document.createElement('style'); s.id = 'lc-xmas-style';
    s.textContent = '.lc-xmas-hat{position:absolute;pointer-events:none;z-index:2;transform:rotate(-8deg);transform-origin:40% 90%;'
      + 'filter:drop-shadow(0 2px 3px rgba(0,0,0,.35));animation:lcHatIn .6s cubic-bezier(.2,1.5,.4,1) both}'
      + '.lc-xmas-hat svg{display:block;width:100%;height:auto}'
      + '@keyframes lcHatIn{from{opacity:0;transform:translateY(-14px) rotate(-20deg)}}';
    document.head.appendChild(s);
  }

  function start(){
    if(!isXmas()) return;
    style();
    var el = document.getElementById('me-char'); if(!el) return;
    new MutationObserver(function(){ requestAnimationFrame(place); }).observe(el, { childList:true, attributes:true, attributeFilter:['class','style'] });
    addEventListener('resize', function(){ requestAnimationFrame(place); });
    setInterval(place, 60 * 1000);   // 자정이 지나면 모자를 벗김
    place();
  }
  if(document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
})();
