'use strict';
(function(){
const A = window.Android || null;
const $ = (s,r)=> (r||document).querySelector(s);
const view = $('#view'), sheet = $('#sheet');
const AR = n => String(n).replace(/\d/g, d => '٠١٢٣٤٥٦٧٨٩'[d]);
const KAABA = {lat:21.4225, lon:39.8262};
const PRAYERS = [['fajr','الفجر'],['sunrise','الشروق'],['dhuhr','الظهر'],['asr','العصر'],['maghrib','المغرب'],['isha','العشاء']];
const FIVE = ['fajr','dhuhr','asr','maghrib','isha'];
const IC = {
 pin:'<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" style="vertical-align:-1px"><path d="M12 22s7-6.2 7-12a7 7 0 1 0-14 0c0 5.8 7 12 7 12z"/><circle cx="12" cy="10" r="2.5"/></svg>',
 bell:'<svg width="22" height="22" viewBox="0 0 24 24" fill="#E8C26A" stroke="#E8C26A" stroke-width="1.6"><path d="M6 17V11a6 6 0 1 1 12 0v6l2 2H4z"/><path d="M10 21h4" fill="none"/></svg>',
 bellOff:'<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="#ffffff88" stroke-width="1.8"><path d="M6 17V11a6 6 0 0 1 9-5.2M18 11v6l2 2H4M10 21h4M3 3l18 18"/></svg>'
};
const NAME = Object.fromEntries(PRAYERS);
const METHODS = [['Egyptian','الهيئة المصرية العامة للمساحة'],['UmmAlQura','أم القرى (مكة المكرمة)'],['MuslimWorldLeague','رابطة العالم الإسلامي'],['Karachi','جامعة العلوم الإسلامية، كراتشي'],['NorthAmerica','أمريكا الشمالية (ISNA)'],['Dubai','دبي'],['Qatar','قطر'],['Kuwait','الكويت'],['Singapore','سنغافورة'],['Turkey','رئاسة الشؤون الدينية التركية'],['Tehran','معهد الجيوفيزياء، طهران'],['MoonsightingCommittee','لجنة رؤية الهلال']];

// ---------- storage ----------
const DEF = {city:null, method:'Egyptian', madhab:'Shafi', hour12:true, sound:'system',
  adj:{fajr:0,sunrise:0,dhuhr:0,asr:0,maghrib:0,isha:0},
  notify:{fajr:true,dhuhr:true,asr:true,maghrib:true,isha:true,sunrise:false}, qsize:27, notifAsked:false};
let S;
try { S = Object.assign({}, DEF, JSON.parse(localStorage.getItem('pq.s')||'{}')); } catch(e){ S = Object.assign({}, DEF); }
S.adj = Object.assign({}, DEF.adj, S.adj); S.notify = Object.assign({}, DEF.notify, S.notify);
const save = () => { localStorage.setItem('pq.s', JSON.stringify(S)); };
const jget = (k,d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch(e){ return d; } };
const jset = (k,v) => localStorage.setItem(k, JSON.stringify(v));

// ---------- prayer times ----------
function ymdIn(date, tz){
  const p = new Intl.DateTimeFormat('en-CA',{timeZone:tz,year:'numeric',month:'2-digit',day:'2-digit'}).format(date).split('-').map(Number);
  return {y:p[0], m:p[1], d:p[2]};
}
function paramsFor(coords){
  const p = adhan.CalculationMethod[S.method]();
  p.madhab = adhan.Madhab[S.madhab];
  p.highLatitudeRule = adhan.HighLatitudeRule.recommended(coords);
  // adhan-js adds +1 min to Dhuhr for the Egyptian preset; the Egyptian Survey Authority's own tables list Dhuhr at the solar transit, so remove it.
  if (S.method === 'Egyptian') p.methodAdjustments.dhuhr = 0;
  for (const k of Object.keys(S.adj)) p.adjustments[k] = (p.adjustments[k]||0) + (S.adj[k]||0);
  return p;
}
function timesFor(y,m,d){
  const c = S.city, coords = new adhan.Coordinates(c.lat, c.lon);
  const pt = new adhan.PrayerTimes(coords, new Date(y, m-1, d), paramsFor(coords));
  return {fajr:pt.fajr, sunrise:pt.sunrise, dhuhr:pt.dhuhr, asr:pt.asr, maghrib:pt.maghrib, isha:pt.isha};
}
function dayTimes(offset, now){
  const t = ymdIn(now||new Date(), S.city.tz);
  const dt = new Date(t.y, t.m-1, t.d + offset);
  return timesFor(dt.getFullYear(), dt.getMonth()+1, dt.getDate());
}
function isFriday(date){ return new Intl.DateTimeFormat('en-US',{timeZone:S.city.tz,weekday:'short'}).format(date)==='Fri'; }
function pname(k, date){ return (k==='dhuhr' && isFriday(date)) ? 'الجمعة' : NAME[k]; }
const fmt = d => new Intl.DateTimeFormat('ar-EG',{hour:'numeric',minute:'2-digit',hour12:!!S.hour12,timeZone:S.city.tz}).format(d);
function nextPrayer(now){
  const today = dayTimes(0, now);
  for (const k of FIVE) if (today[k] > now) return {k, t:today[k], tomorrow:false};
  const tm = dayTimes(1, now);
  return {k:'fajr', t:tm.fajr, tomorrow:true};
}
function pad(n){ return String(n).padStart(2,'0'); }
function cdText(ms){
  let s = Math.max(0, Math.round(ms/1000));
  const h = Math.floor(s/3600), m = Math.floor(s%3600/60), sec = s%60;
  return pad(h)+':'+pad(m)+':'+pad(sec);
}

// ---------- scheduling adhan (native) ----------
function scheduleAdhan(){
  if (!A || !S.city) return;
  const now = new Date(), list = [];
  for (let i=0;i<30;i++){
    const day = dayTimes(i, now); const ref = day.dhuhr;
    for (const k of Object.keys(S.notify)) {
      if (!S.notify[k]) continue;
      if (day[k] > now) list.push({t: day[k].getTime(), n: pname(k, day[k])});
    }
  }
  A.scheduleAdhan(JSON.stringify(list), S.sound, S.city.n);
}

// ---------- routing ----------
let route = {tab:'home', sub:null};
let azkarSession = 0;       // chapters opened this session
let tickTimer = null;
function setBanner(){ if (A) A.setBanner(route.tab==='home' || route.tab==='azkar'); }
function go(tab, sub){
  if (route.tab==='qibla' && tab!=='qibla') stopCompass();
  route = {tab, sub: sub||null};
  document.querySelectorAll('#nav button').forEach(b=>b.classList.toggle('on', b.dataset.tab===tab));
  clearInterval(tickTimer);
  view.scrollTop = 0;
  ({home:renderHome, quran:renderQuran, azkar:renderAzkar, qibla:renderQibla, settings:renderSettings})[tab]();
  setBanner();
}
window.__back = function(){
  if (!sheet.classList.contains('hidden')) { closeSheet(); return true; }
  if (route.sub != null) { go(route.tab); return true; }
  if (route.tab !== 'home') { go('home'); return true; }
  return false;
};
document.querySelectorAll('#nav button').forEach(b => b.addEventListener('click', ()=>go(b.dataset.tab)));
window.onResumeApp = function(){ if (S.city) { scheduleAdhan(); if (route.tab==='home' && !route.sub) renderHome(); } };

function openSheet(html){ sheet.innerHTML = '<div class="in">'+html+'</div>'; sheet.classList.remove('hidden'); }
function closeSheet(){ sheet.classList.add('hidden'); sheet.innerHTML=''; }
sheet.addEventListener('click', e => { if (e.target===sheet && S.city) closeSheet(); });

// ---------- home ----------
function renderHome(){
  if (!S.city) { view.innerHTML=''; chooseCity(true); return; }
  const now = new Date();
  const today = dayTimes(0, now);
  const nx = nextPrayer(now);
  const mark = nx.tomorrow ? null : nx.k;
  const resume = jget('pq.last', null);
  let rows = '';
  for (const [k,n] of PRAYERS){
    const passed = today[k] <= now && k!==mark;
    const bell = FIVE.includes(k) ? `<button class="bell ${S.notify[k]?'':'off'}" data-bell="${k}" aria-label="تنبيه">${S.notify[k]?IC.bell:IC.bellOff}</button>` : '<span style="width:34px"></span>';
    rows += `<div class="row ${k===mark?'next':''} ${passed?'passed':''}"><div class="n">${pname(k,today[k])}</div><div class="t">${fmt(today[k])}</div>${bell}</div>`;
  }
  view.innerHTML = `
    <div class="top"><h1>مواقيت الصلاة</h1><button class="city" id="cityBtn">${IC.pin} ${S.city.n}</button></div>
    <div class="hero">
      <div class="lbl">${nx.tomorrow?'الصلاة القادمة (غدًا)':'الصلاة القادمة'}</div>
      <div class="name">${pname(nx.k, nx.t)}</div>
      <div class="at">${fmt(nx.t)}</div>
      <div class="cd" id="cd">${cdText(nx.t-now)}</div>
      <div class="rem">الوقت المتبقي</div>
    </div>
    <div class="list">${rows}</div>
    ${resume?`<div class="card tap" id="resume"><div><b>تابع القراءة</b><div class="sub">سورة ${resume.name} · آية ${AR(resume.a)}</div></div><div>◀</div></div>`:''}`;
  $('#cityBtn').onclick = () => chooseCity(false);
  const r = $('#resume'); if (r) r.onclick = () => { go('quran'); openSura(resume.s, resume.a); };
  view.querySelectorAll('[data-bell]').forEach(b => b.onclick = () => { toggleNotify(b.dataset.bell); renderHome(); });
  tickTimer = setInterval(()=>{
    const n = new Date(), left = nx.t - n;
    if (left <= 0) { renderHome(); return; }
    const el = $('#cd'); if (el) el.textContent = cdText(left);
  }, 1000);
}
function toggleNotify(k){
  S.notify[k] = !S.notify[k]; save(); scheduleAdhan();
  if (S.notify[k] && !S.notifAsked) askNotif();
}

// ---------- location / city ----------
let CITIES = null;
function loadScript(src){ return new Promise((res,rej)=>{ const s=document.createElement('script'); s.src=src; s.onload=res; s.onerror=rej; document.head.appendChild(s); }); }
async function chooseCity(first){
  if (!CITIES) { await loadScript('data/cities.js'); CITIES = window.CITIES; }
  const list = CITIES.map((c,i)=>`<button data-i="${i}">${c.n}</button>`).join('');
  openSheet(`<h3>${first?'مرحبًا، اختر موقعك':'تغيير الموقع'}</h3>
    <div class="p">تُحسب مواقيت الصلاة على جهازك دون إنترنت. لا نحتاج حسابًا ولا تسجيل دخول.</div>
    <button class="big-btn" id="gps">استخدم موقعي الحالي</button>
    <div class="p" id="gpsmsg" style="color:var(--mut);font-size:12px">الموقع التقريبي فقط، ويبقى على جهازك.</div>
    <input class="search" id="q" placeholder="ابحث عن مدينتك">
    <div class="citygrid" id="cl">${list}</div>`);
  $('#gps').onclick = () => {
    if (!A) { $('#gpsmsg').textContent='تحديد الموقع غير متاح هنا، اختر مدينة من القائمة.'; return; }
    $('#gpsmsg').textContent='جارٍ تحديد الموقع…'; A.requestLocation();
  };
  const norm = s => s.replace(/[\u064B-\u0652\u0640]/g,'').replace(/[أإآ]/g,'ا').replace(/ة/g,'ه').replace(/ى/g,'ي');
  $('#q').oninput = e => { const q = norm(e.target.value.trim());
    $('#cl').querySelectorAll('button').forEach(b => b.classList.toggle('hidden', q && !norm(b.textContent).includes(q))); };
  $('#cl').onclick = e => { const b = e.target.closest('button'); if (!b) return; const c = CITIES[+b.dataset.i];
    setCity({n:c.n, lat:c.lat, lon:c.lon, tz:c.tz}); };
}
function nearestCity(lat, lon){
  let best=null, bd=1e9;
  for (const c of (CITIES||[])) { const d = dist(lat,lon,c.lat,c.lon); if (d<bd) {bd=d; best=c;} }
  return {c:best, d:bd};
}
function dist(a,b,c,d){ const R=6371, r=Math.PI/180, dl=(c-a)*r, dn=(d-b)*r;
  const x=Math.sin(dl/2)**2+Math.cos(a*r)*Math.cos(c*r)*Math.sin(dn/2)**2; return 2*R*Math.asin(Math.sqrt(x)); }
window.onLocation = async function(lat, lon){
  if (!CITIES) { await loadScript('data/cities.js'); CITIES = window.CITIES; }
  const tz = Intl.DateTimeFormat().resolvedOptions().timeZone || 'Africa/Cairo';
  const nc = nearestCity(lat, lon);
  const label = nc.c && nc.d < 60 ? nc.c.n : (nc.c ? 'قرب '+nc.c.n : 'موقعي');
  setCity({n:label, lat:+lat, lon:+lon, tz, gps:true});
};
window.onLocationError = function(why){
  const m = $('#gpsmsg'); if (!m) return;
  m.textContent = why==='denied' ? 'لم يُسمح بالموقع. اختر مدينتك من القائمة.' : 'تعذّر تحديد الموقع. اختر مدينتك من القائمة.';
  m.style.color = '#ffb4a2';
};
function setCity(c){
  S.city = c; save(); closeSheet(); scheduleAdhan();
  go(route.tab==='settings'?'settings':'home');
  if (!S.notifAsked) setTimeout(askNotifSheet, 400);
}
function askNotifSheet(){
  openSheet(`<h3>تنبيه الأذان</h3>
    <div class="p">لنرسل لك تنبيهًا عند دخول وقت كل صلاة، يعمل دون إنترنت. يمكنك إيقاف أي صلاة من الشاشة الرئيسية في أي وقت.</div>
    <button class="big-btn" id="yes">تفعيل التنبيهات</button>
    <button class="big-btn sec" id="no">ليس الآن</button>`);
  $('#yes').onclick = () => { closeSheet(); askNotif(); };
  $('#no').onclick = () => { S.notifAsked = true; save(); closeSheet(); };
}
function askNotif(){ S.notifAsked = true; save(); if (A) A.requestNotifications(); }
window.onNotifPermission = function(ok){
  if (ok) { scheduleAdhan(); checkExact(); }
  else openSheet(`<h3>التنبيهات متوقفة</h3><div class="p">لن يصلك تنبيه الأذان حتى تسمح بالإشعارات من إعدادات الهاتف ثم التطبيقات ثم هذا التطبيق.</div><button class="big-btn" onclick="document.getElementById('sheet').classList.add('hidden')">حسنًا</button>`);
};
function checkExact(){
  if (!A) return; let i={}; try{ i = JSON.parse(A.info()); }catch(e){}
  if (i.exactAlarm===false) openSheet(`<h3>دقة موعد الأذان</h3>
    <div class="p">لكي يصل التنبيه في الدقيقة نفسها، فعّل إذن «المنبّهات والتذكيرات» لهذا التطبيق. بدونه قد يتأخر التنبيه بضع دقائق.</div>
    <button class="big-btn" id="ex">فتح الإعدادات</button><button class="big-btn sec" id="cl2">لاحقًا</button>`),
    $('#ex').onclick = () => { A.openExactAlarmSettings(); closeSheet(); }, $('#cl2').onclick = closeSheet;
}

// ---------- Quran ----------
let QL = null;
async function ensureQuran(){ if (!window.QURAN) await loadScript('data/quran.js'); QL = window.QURAN; }
async function renderQuran(){
  await ensureQuran();
  if (route.tab !== 'quran' || route.sub) return;
  const last = jget('pq.last', null);
  const normq = s => s.replace(/[\u064B-\u0652\u0640\u0670]/g,'').replace(/[أإآٱ]/g,'ا').replace(/ة/g,'ه').replace(/ى/g,'ي');
  view.innerHTML = `<div class="top"><h1>القرآن الكريم</h1></div>
    ${last?`<div class="card tap" id="resume"><div><b>تابع القراءة</b><div class="sub">سورة ${last.name} · آية ${AR(last.a)}</div></div><div>◀</div></div>`:''}
    <input class="search" id="q" placeholder="ابحث عن سورة">
    <div id="sl">${QL.meta.map(m=>`<div class="sura" data-s="${m.n}"><div class="no">${AR(m.n)}</div><div class="nm">${m.name}</div><div class="meta">${m.type==='Meccan'?'مكية':'مدنية'} · ${AR(m.ayas)} آية</div></div>`).join('')}</div>
    <div class="note">نص المصحف: مشروع تنزيل (tanzil.net) برواية حفص بالرسم العثماني. الترخيص: Creative Commons Attribution 3.0.</div>`;
  const r=$('#resume'); if (r) r.onclick = ()=> openSura(last.s, last.a);
  $('#sl').onclick = e => { const d=e.target.closest('.sura'); if (d) openSura(+d.dataset.s, 1); };
  $('#q').oninput = e => { const q=normq(e.target.value.trim());
    $('#sl').querySelectorAll('.sura').forEach(d=>d.classList.toggle('hidden', q && !normq(QL.meta[+d.dataset.s-1].name).includes(q) && String(d.dataset.s)!==q)); };
}
async function openSura(s, ayah){
  await ensureQuran();
  route = {tab:'quran', sub:'sura'}; setBanner();   // no ads on the reader, ever
  const m = QL.meta[s-1], verses = QL.v[s-1];
  let html = '';
  verses.forEach((t,i)=>{
    const a = i+1; let txt = t;

    html += `<span class="ay" data-a="${a}">${txt}</span><span class="num">${AR(a)}</span> `;
  });
  view.innerHTML = `<div class="reader-top"><button class="ibtn" id="bk">▶</button><div class="title">سورة ${m.name}</div><button class="ibtn" id="fm">أ-</button><button class="ibtn" id="fp" style="margin-inline-start:6px">أ+</button></div>
    <div class="quran" id="qt" style="font-size:${S.qsize}px">${html}</div>`;
  $('#bk').onclick = () => go('quran');
  const qt = $('#qt');
  $('#fm').onclick = () => { S.qsize=Math.max(20,S.qsize-2); save(); qt.style.fontSize=S.qsize+'px'; };
  $('#fp').onclick = () => { S.qsize=Math.min(44,S.qsize+2); save(); qt.style.fontSize=S.qsize+'px'; };
  let tmr=null;
  const remember = () => {
    const top = view.getBoundingClientRect().top + 60;
    let cur = 1; for (const el of qt.querySelectorAll('.ay')) { if (el.getBoundingClientRect().bottom > top) { cur = +el.dataset.a; break; } }
    jset('pq.last', {s, a:cur, name:m.name});
  };
  view.onscroll = () => { clearTimeout(tmr); tmr = setTimeout(remember, 400); };
  jset('pq.last', {s, a:ayah||1, name:m.name});
  if (ayah && ayah>1) { const el = qt.querySelector(`.ay[data-a="${ayah}"]`); if (el) { view.scrollTop = 0; setTimeout(()=>{ view.scrollTop = el.offsetTop - 70; }, 60); } }
  else view.scrollTop = 0;
}

// ---------- Azkar ----------
let AZ = null;
const dayKey = () => { const t = S.city ? ymdIn(new Date(), S.city.tz) : ymdIn(new Date(),'UTC'); return t.y+'-'+t.m+'-'+t.d; };
async function ensureAzkar(){ if (!window.AZKAR) await loadScript('data/azkar.js'); AZ = window.AZKAR; }
async function renderAzkar(){
  await ensureAzkar(); if (route.tab!=='azkar' || route.sub) return;
  const cards = AZ.cats.map(c=>{
    const st = jget('az.'+c.id+'.'+dayKey(), []); const done = c.items.filter((it,i)=>(st[i]||0)>=it.c).length;
    return `<button class="cat" data-c="${c.id}">${c.title}<small>${AR(done)} / ${AR(c.items.length)}</small></button>`; }).join('');
  view.innerHTML = `<div class="top"><h1>الأذكار</h1></div><div class="cats">${cards}</div>
    <div class="note">نصوص الأذكار من «حصن المسلم» للشيخ سعيد بن علي بن وهف القحطاني، من نسخة JSON مرخّصة MIT (github.com/asellam/HisnElMuslim). يُعاد العدّ كل يوم تلقائيًا.</div>`;
  view.querySelectorAll('.cat').forEach(b => b.onclick = () => openCat(b.dataset.c));
}
async function openCat(id){
  await ensureAzkar();
  const c = AZ.cats.find(x=>x.id===id);
  route = {tab:'azkar', sub:id}; setBanner();
  azkarSession++;
  if (azkarSession > 1 && A) A.betweenSections();   // interstitial slot: between azkar chapters (native enforces timing)
  const key = 'az.'+id+'.'+dayKey(); let st = jget(key, []);
  view.scrollTop = 0;
  const render = () => {
    view.innerHTML = `<div class="reader-top"><button class="ibtn" id="bk">▶</button><div class="title" style="font-family:Cairo;font-size:19px">${c.title}</div><button class="ibtn" id="rs">إعادة</button></div>` +
      c.items.map((it,i)=>{ const n = st[i]||0, done = n>=it.c;
        return `<div class="dz ${done?'done':''}" data-i="${i}"><div class="tx">${esc(it.t)}</div><div class="rf">${esc(it.r)}</div>
        <div class="ctr"><button class="btn">${done?'✓ تم':AR(it.c-n)}</button><span class="cnt">${it.c>1?AR(n)+' / '+AR(it.c):'مرة واحدة'}</span></div></div>`; }).join('') +
      '<div style="height:20px"></div>';
    $('#bk').onclick = () => go('azkar');
    $('#rs').onclick = () => { st=[]; jset(key, st); render(); };
    view.querySelectorAll('.dz .btn').forEach(b => b.onclick = () => {
      const card = b.closest('.dz'), i = +card.dataset.i, it = c.items[i];
      if ((st[i]||0) >= it.c) return;
      st[i] = (st[i]||0)+1; jset(key, st);
      if (A) A.haptic();
      const done = st[i] >= it.c;
      card.classList.toggle('done', done);
      card.querySelector('.btn').textContent = done ? '✓ تم' : AR(it.c-st[i]);
      card.querySelector('.cnt').textContent = it.c>1 ? AR(st[i])+' / '+AR(it.c) : 'مرة واحدة';
      if (done) { const nx = card.nextElementSibling; if (nx && nx.classList.contains('dz')) setTimeout(()=>nx.scrollIntoView({behavior:'smooth',block:'center'}), 250); }
    });
  };
  render();
}
function esc(s){ return String(s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;'); }

// ---------- Qibla ----------
let heading = null, acc = 0, lastHeadTime = 0, qb = 0;
function stopCompass(){ if (A) A.stopCompass(); }
window.onHeading = function(h, a){ heading = h; acc = a; lastHeadTime = Date.now(); updateCompass(); };
function renderQibla(){
  if (!S.city) { chooseCity(true); return; }
  route = {tab:'qibla', sub:null}; setBanner();    // never an ad here
  const coords = new adhan.Coordinates(S.city.lat, S.city.lon);
  qb = adhan.Qibla(coords);
  const km = Math.round(dist(S.city.lat, S.city.lon, KAABA.lat, KAABA.lon));
  let info = {}; try { info = A ? JSON.parse(A.info()) : {}; } catch(e){}
  let ticks = ''; for (let i=0;i<72;i++) ticks += `<div class="tick ${i%9===0?'m':''}" style="transform:rotate(${i*5}deg)"></div>`;
  const L = [['ش',0],['شر',90],['ج',180],['غ',270]].map(([t,a])=>`<div class="L" style="transform:rotate(${a}deg) translateY(-112px) rotate(${-a}deg)">${t}</div>`).join('');
  view.innerHTML = `<div class="top"><h1>اتجاه القبلة</h1><button class="city" id="cityBtn">${IC.pin} ${S.city.n}</button></div>
    <div class="compass"><div class="dial" id="dial">${ticks}${L}
      <div class="ptr" id="qptr" style="transform:rotate(${qb}deg)"><div class="k" id="qk" style="transform:rotate(${-qb}deg)"><svg width="44" height="44" viewBox="0 0 48 48"><polygon points="8,12 18,4 44,4 34,12" fill="#D9C089"/><rect x="8" y="12" width="26" height="32" fill="#F5E6BC"/><rect x="8" y="20" width="26" height="6" fill="#123A2C"/></svg></div><div class="a"><svg viewBox="0 0 28 110"><path d="M14 0 L27 40 L17 36 L17 110 L11 110 L11 36 L1 40Z" fill="#E8C26A"/></svg></div></div></div><div class="center"></div></div>
    <div class="qinfo" id="qi"><div class="big">${AR(qb.toFixed(1))}°</div><div class="sub">اتجاه القبلة من الشمال (باتجاه عقارب الساعة) · المسافة ${AR(km)} كم</div><div class="dev" id="qdev"></div></div>
    <div id="qmsg"></div>
    <div class="note">ضع الهاتف أفقيًا ثم أدِر جسمك حتى يستقر السهم على الكعبة. ابتعد عن المعادن والمغناطيس. البوصلة تعتمد على مستشعر الهاتف ولم نستطع اختبارها على أجهزة حقيقية؛ فإن لم تستقر القراءة فالرقم أعلاه هو المرجع.</div>`;
  $('#cityBtn').onclick = () => chooseCity(false);
  heading = null;
  if (A && info.hasCompass) { A.startCompass(S.city.lat, S.city.lon); setTimeout(()=>{ if (heading===null && route.tab==='qibla') showFallback('لم يصل أي قراءة من البوصلة.'); }, 2500); }
  else showFallback('جهازك لا يحتوي على مستشعر بوصلة.');
}
function showFallback(why){
  const d = $('#qdev'); if (d) d.textContent = '';
  const m = $('#qmsg'); if (!m) return;
  m.innerHTML = `<div class="warn">${why}<br>استخدم الرقم: اتجه نحو الشمال ثم أدِر جسمك <b>${AR(Math.round(qb))}°</b> مع عقارب الساعة (الشرق = ٩٠°، الجنوب = ١٨٠°، الغرب = ٢٧٠°). أو اتجه نحو أقرب مسجد.</div>`;
}
function updateCompass(){
  if (route.tab!=='qibla') return;
  const dial = $('#dial'); if (!dial) return;
  dial.style.transform = `rotate(${-heading}deg)`;
  const k = $('#qk'); if (k) k.style.transform = 'rotate(' + (heading - qb) + 'deg)';
  const diff = ((qb - heading + 540) % 360) - 180;
  const qi = $('#qi'), ok = Math.abs(diff) <= 3;
  qi.classList.toggle('ok', ok);
  const dev = $('#qdev');
  if (dev) dev.textContent = ok ? '✓ أنت تواجه القبلة'
    : 'اتجاهك الآن '+AR(Math.round(heading))+'° · دُر '+AR(Math.abs(Math.round(diff)))+'° '+(diff>0?'يمينًا':'يسارًا');
  const m = $('#qmsg');
  if (acc <= 1) m.innerHTML = `<div class="warn">دقة البوصلة ضعيفة. حرّك الهاتف على شكل ٨ في الهواء عدة مرات لمعايرتها، وإلا فاعتمد الرقم: <b>${AR(Math.round(qb))}°</b> من الشمال مع عقارب الساعة.</div>`;
  else m.innerHTML = '';
}
setInterval(()=>{ if (route.tab==='qibla' && heading!==null && Date.now()-lastHeadTime>3000) showFallback('توقفت قراءات البوصلة.'); }, 3000);

// ---------- Settings ----------
function renderSettings(){
  if (!S.city) { chooseCity(true); return; }
  const adj = FIVE.concat(['sunrise']).map(k=>`<div class="set"><span>تعديل ${NAME[k]} (دقائق)</span><span class="stp"><button data-adj="${k}" data-d="-1">−</button><b>${AR(S.adj[k])}</b><button data-adj="${k}" data-d="1">+</button></span></div>`).join('');
  const nt = FIVE.map(k=>`<div class="set"><span>أذان ${NAME[k]}</span><button class="sw ${S.notify[k]?'on':''}" data-n="${k}"></button></div>`).join('');
  view.innerHTML = `<div class="top"><h1>الإعدادات</h1></div>
    <div class="set"><span>الموقع</span><button class="city" id="cityBtn">${S.city.n}</button></div>
    <div class="set"><span>طريقة الحساب</span><select id="meth">${METHODS.map(([k,n])=>`<option value="${k}" ${S.method===k?'selected':''}>${n}</option>`).join('')}</select></div>
    <div class="set"><span>مذهب العصر</span><select id="mad"><option value="Shafi" ${S.madhab==='Shafi'?'selected':''}>جمهور (شافعي/مالكي/حنبلي)</option><option value="Hanafi" ${S.madhab==='Hanafi'?'selected':''}>حنفي</option></select></div>
    <div class="set"><span>نظام ١٢ ساعة</span><button class="sw ${S.hour12?'on':''}" id="h12"></button></div>
    <div class="h2">التنبيهات</div>${nt}
    <div class="set"><span>نغمة التنبيه</span><select id="snd"><option value="system" ${S.sound==='system'?'selected':''}>صوت الإشعار الافتراضي</option><option value="silent" ${S.sound==='silent'?'selected':''}>اهتزاز بدون صوت</option></select></div>
    <div class="note">التنبيه يعتمد على نظام الهاتف وصلاحياته: على بعض الأجهزة لا يصل التنبيه إذا كان التطبيق مغلقًا، ولم نستطع اختبار وصوله على كل الهواتف. فعّل «التنبيهات الدقيقة» و«الإشعارات» لهذا التطبيق من إعدادات الهاتف، وتأكد بنفسك من أول يوم.</div>
    <div class="h2">ضبط دقيق للمواقيت</div>${adj}
    <div class="note">الافتراضي لمصر: الهيئة المصرية العامة للمساحة (الفجر ١٩٫٥° والعشاء ١٧٫٥°). قارنّا الحساب بجداول الهيئة المصرية العامة للمساحة ليوم ٢٠ مارس ٢٠٢٦ للقاهرة والإسكندرية وأسوان والإسماعيلية، والفرق في حدود دقيقة. قد تختلف مواقيت بلدك الرسمية بدقيقة، فاستعمل الضبط الدقيق لمطابقتها.</div>
    <div class="h2">عن التطبيق</div>
    <div class="note">الإصدار ١٫٠٫٠ · بدون حساب ويعمل دون إنترنت.<br>
    <b>القرآن الكريم:</b> Tanzil Quran Text © 2007-2021 Tanzil Project، ترخيص Creative Commons Attribution 3.0، النص كما هو دون تغيير. <a href="#" id="tz">tanzil.net</a><br>
    <b>الأذكار:</b> حصن المسلم، نسخة JSON بترخيص MIT (asellam/HisnElMuslim).<br>
    <b>حساب المواقيت:</b> adhan-js، ترخيص MIT.<br>
    إن لم يصل تنبيه الأذان: تأكد من صلاحية الإشعارات و«التنبيهات الدقيقة» لهذا التطبيق في إعدادات هاتفك.<br>
    إن لم يستقر سهم القبلة: اعتمد الرقم بالدرجات أعلاه.<br>
    <b>الخطوط:</b> Amiri Quran و Cairo، ترخيص SIL OFL 1.1.</div><div style="height:16px"></div>`;
  $('#cityBtn').onclick = () => chooseCity(false);
  $('#meth').onchange = e => { S.method = e.target.value; save(); scheduleAdhan(); };
  $('#mad').onchange = e => { S.madhab = e.target.value; save(); scheduleAdhan(); };
  $('#snd').onchange = e => { S.sound = e.target.value; save(); scheduleAdhan(); };
  $('#h12').onclick = e => { S.hour12 = !S.hour12; save(); e.target.classList.toggle('on', S.hour12); };
  view.querySelectorAll('[data-n]').forEach(b => b.onclick = () => { toggleNotify(b.dataset.n); b.classList.toggle('on', S.notify[b.dataset.n]); });
  view.querySelectorAll('[data-adj]').forEach(b => b.onclick = () => { const k=b.dataset.adj; S.adj[k] = Math.max(-30, Math.min(30, S.adj[k] + (+b.dataset.d))); save(); scheduleAdhan(); renderSettings(); });
  $('#tz').onclick = e => { e.preventDefault(); if (A) A.openUrl('https://tanzil.net'); };
}

// debug helpers for offline verification (harmless in the app)
window.__pq = {S, timesFor, dayTimes, go, openSura, openCat, chooseCity, setCity, nextPrayer};

// ---------- start ----------
document.fonts && document.fonts.ready;
go('home');
if (S.city) scheduleAdhan();
})();
