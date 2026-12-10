(() => {
"use strict";
const API_BASE = "/api";
const OPERATOR_ID = "301", GROUP_ID = "12.1";
const CACHE_KEY = "svet-dlya-tebya-data-v1";
const $ = id => document.getElementById(id);
let schedule = [], changes = [], lastSuccess = null, selectedDay = 0, cached = null;
const kyiv = new Intl.DateTimeFormat("en-CA",{timeZone:"Europe/Kyiv",year:"numeric",month:"2-digit",day:"2-digit"});
const dateKey = (d) => kyiv.format(d);
const todayKey = dateKey(new Date());
const plusDay = (key,n) => {const [y,m,d]=key.split("-").map(Number);const x=new Date(Date.UTC(y,m-1,d+n,12));return x.toISOString().slice(0,10)};
const fmtDate = key => {const [y,m,d]=key.split("-").map(Number);return new Intl.DateTimeFormat("ru-RU",{timeZone:"Europe/Kyiv",day:"numeric",month:"long",weekday:"long"}).format(new Date(Date.UTC(y,m-1,d,12)))};
function mins(t){const [h,m]=t.split(":").map(Number);return h*60+m}
const normSlots = slots => {
  if (!Array.isArray(slots)) return [];

  const toTime = value => {
    if (typeof value === "number" &&
        Number.isInteger(value) &&
        value >= 0 && value <= 1440) {
      const h = Math.floor(value / 60);
      const m = value % 60;
      return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`;
    }

    if (typeof value === "string" &&
        /^(?:[01]\d|2[0-3]):[0-5]\d$|^24:00$/.test(value)) {
      return value;
    }

    return null;
  };

  return slots
    .filter(s => Array.isArray(s) && s.length === 2)
    .map(s => [toTime(s[0]), toTime(s[1])])
    .filter(([a, b]) => a !== null && b !== null && mins(b) > mins(a));
};
function validSchedule(d){return !!d&&d.ok===true&&String(d.operator??"")===OPERATOR_ID&&String(d.group??"")===GROUP_ID&&Array.isArray(d.schedules)&&d.schedules.every(r=>r&&typeof r==="object"&&typeof r.day==="string"&&typeof r.status==="string"&&Array.isArray(r.slots));}
function validChanges(d){return !!d&&d.ok===true&&String(d.operator??"")===OPERATOR_ID&&String(d.group??"")===GROUP_ID&&Array.isArray(d.changes);}
function rowFor(key){return schedule.find(x=>x.day===key)||null}
function intervals(row){return row?normSlots(row.slots).map(([a,b])=>[mins(a),mins(b)]).filter(x=>x[1]>x[0]):[]}
function statusText(row){if(!row)return ["Нет данных на эту дату","Расписание ещё не получено"];if(row.status==="WaitingForSchedule")return ["Ожидаем график","ЯСНО ещё не опубликовала расписание"];if(row.status!=="ScheduleApplies")return ["Статус неизвестен","Проверяем данные источника"];return intervals(row).length?["Есть плановые отключения","Ниже показаны интервалы по графику"]:["Свет будет весь день","По опубликованному графику отключений нет"];}
function makeTrack(el,row){if(!el)return;el.innerHTML="";const off=intervals(row);let cursor=0;for(const [a,b] of off){if(a>cursor)addSeg(el,a-cursor,"is-ok");addSeg(el,b-a,"is-alert");cursor=b;}if(cursor<1440)addSeg(el,1440-cursor,row&&row.status==="ScheduleApplies"?"is-ok":"is-warn");}
function addSeg(el,width,cls){const s=document.createElement("span");s.className="timeline-seg "+cls;s.style.width=(width/1440*100)+"%";el.appendChild(s);}
function renderDay(key, prefix){const r=rowFor(key);$(prefix+"-date").textContent=fmtDate(key);$(prefix+"-hours-summary").textContent=!r?"Нет данных":r.status==="WaitingForSchedule"?"График ещё не опубликован":intervals(r).length?`Отключений: ${intervals(r).length}`:"Отключений нет";makeTrack($(prefix+"-timeline"),r);}
function renderHome(){const k=todayKey,r=rowFor(k),s=statusText(r);$("current-status").textContent=s[0];$("current-status-description").textContent=s[1];$("current-status-icon").textContent=!r||r.status!=="ScheduleApplies"?"🌷":intervals(r).length?"💗":"☀️";renderDay(k,"today");renderDay(plusDay(k,1),"tomorrow");}
function renderDetailed(){const key=plusDay(todayKey,selectedDay),r=rowFor(key);$("schedule-selected-date").textContent=fmtDate(key);makeTrack($("detailed-timeline"),r);const list=$("schedule-intervals");list.innerHTML="";if(!r){list.innerHTML='<div class="empty">Нет данных для этой даты</div>';return;}if(r.status==="WaitingForSchedule"){list.innerHTML='<div class="empty">ЯСНО ещё не опубликовала график</div>';return;}const slots=normSlots(r.slots);if(!slots.length){list.innerHTML='<div class="empty">По опубликованному графику отключений нет ☀️</div>';return;}slots.forEach(([a,b])=>{const d=document.createElement("div");d.className="interval-row";d.innerHTML=`<span>🔌 Отключение</span><b>${a} — ${b}</b>`;list.appendChild(d);});}
function renderCalendar(){const el=$("calendar-list");el.innerHTML="";schedule.slice().sort((a,b)=>a.day.localeCompare(b.day)).forEach(r=>{const d=document.createElement("article");d.className="card calendar-row";const st=statusText(r)[0];d.innerHTML=`<span>${fmtDate(r.day)}</span><b>${st}</b>`;el.appendChild(d);});if(!schedule.length)el.innerHTML='<div class="card empty">Данных пока нет</div>';}
function renderHistory(){const el=$("history-list");el.innerHTML="";const c=changes.slice(0,10);$("stat-total").textContent=c.length;$("stat-added").textContent=c.filter(x=>x.kind==="added").length;$("stat-removed").textContent=c.filter(x=>x.kind==="removed").length;$("stat-changed").textContent=c.filter(x=>x.kind==="changed").length;if(!c.length){el.innerHTML='<div class="card empty">Изменений пока нет</div>';return;}c.forEach(x=>{const d=document.createElement("article");d.className="card history-row";const label={added:"Добавлены интервалы",removed:"Убраны интервалы",changed:"Изменён график"}[x.kind]||"Изменение";d.innerHTML=`<span><b>${label}</b><br><small>${x.day||""}</small></span><span>${x.detected_at?new Date(x.detected_at).toLocaleString("ru-RU"):""}</span>`;el.appendChild(d);});}
function renderAll(){renderHome();renderDetailed();renderCalendar();renderHistory();}
function setSync(text,state){$("sync-status").textContent=text;$("sync-indicator").className="dot "+(state||"");}
async function loadData(){try{const [a,b]=await Promise.allSettled([fetch(API_BASE+"/schedule",{cache:"no-store"}),fetch(API_BASE+"/changes",{cache:"no-store"})]);if(a.status!=="fulfilled"||!a.value.ok)throw Error("Не удалось получить расписание");const sd=await a.value.json();if(!validSchedule(sd))throw Error("Ответ расписания не прошёл проверку");schedule=sd.schedules.map(r=>({...r,slots:normSlots(r.slots)}));lastSuccess=sd.last_success||null;if(b.status==="fulfilled"&&b.value.ok){const cd=await b.value.json();if(validChanges(cd))changes=cd.changes;}cached={schedule,changes,lastSuccess,savedAt:Date.now()};try{localStorage.setItem(CACHE_KEY,JSON.stringify(cached));}catch(e){}renderAll();const stamp=lastSuccess?new Date(lastSuccess).toLocaleTimeString("ru-RU",{timeZone:"Europe/Kyiv",hour:"2-digit",minute:"2-digit"}):"—";$("sync-time").textContent=stamp;$("settings-last-sync").textContent="Последняя синхронизация: "+(lastSuccess?new Date(lastSuccess).toLocaleString("ru-RU"):"неизвестно");setSync("Данные обновлены","online");}catch(e){setSync("Не удалось обновить данные","error");$("connection-status").textContent="Соединение: ошибка загрузки";if(!schedule.length)$("current-status-description").textContent="Нет связи с сервером. Проверьте подключение и попробуйте обновить.";}}
function switchView(name){document.querySelectorAll(".app-view").forEach(x=>x.classList.toggle("active",x.id==="view-"+name));document.querySelectorAll(".nav-button").forEach(x=>x.classList.toggle("active",x.dataset.view===name));}
document.querySelectorAll(".nav-button").forEach(b=>b.addEventListener("click",()=>switchView(b.dataset.view)));
$("refresh-button").addEventListener("click",loadData);
$("schedule-today-button").addEventListener("click",()=>{selectedDay=0;$("schedule-today-button").classList.add("active");$("schedule-tomorrow-button").classList.remove("active");renderDetailed();});
$("schedule-tomorrow-button").addEventListener("click",()=>{selectedDay=1;$("schedule-tomorrow-button").classList.add("active");$("schedule-today-button").classList.remove("active");renderDetailed();});
async function setupSW(){if(!("serviceWorker"in navigator)){$("sw-status").textContent="Service Worker не поддерживается";return;}try{await navigator.serviceWorker.register("./sw.js");$("sw-status").textContent="Service Worker: активен";}catch(e){$("sw-status").textContent="Service Worker: ошибка регистрации";}}
function b64ToBytes(s){const p="=".repeat((4-s.length%4)%4);const b=atob((s+p).replace(/-/g,"+").replace(/_/g,"/"));return Uint8Array.from(b,c=>c.charCodeAt(0));}
async function pushState(){
  const supported = "serviceWorker" in navigator && "PushManager" in window && "Notification" in window;
  $("push-status").textContent = supported ? "Push-уведомления поддерживаются этим браузером" : "Push-уведомления не поддерживаются";
  $("notification-permission").textContent = "Разрешение: " + ("Notification" in window ? Notification.permission : "недоступно");

  const enableButton = $("enable-push-button");
  const disableButton = $("disable-push-button");
  if (!supported) {
    if (enableButton) enableButton.hidden = true;
    if (disableButton) disableButton.hidden = true;
    return;
  }

  let subscribed = false;
  try {
    const registration = await navigator.serviceWorker.ready;
    subscribed = !!(await registration.pushManager.getSubscription());
  } catch (error) {
    // Если состояние подписки пока нельзя прочитать, оставляем кнопку включения.
  }

  if (enableButton) enableButton.hidden = subscribed;
  if (disableButton) disableButton.hidden = !subscribed;
}
$("enable-push-button").addEventListener("click",async()=>{try{if(!("Notification"in window)||!("serviceWorker"in navigator))throw Error("Браузер не поддерживает уведомления");if(!window.matchMedia("(display-mode: standalone)").matches&&!window.navigator.standalone){$("push-hint").textContent="Сначала установи приложение на экран «Домой» через Safari.";return;}const permission=await Notification.requestPermission();if(permission!=="granted")throw Error("Разрешение на уведомления не выдано");const reg=await navigator.serviceWorker.ready;const vr=await fetch(API_BASE+"/vapid");if(!vr.ok)throw Error("Не удалось получить ключ уведомлений");const vd=await vr.json();if(!vd.ok||!vd.publicKey)throw Error("Ключ уведомлений недоступен");let sub=await reg.pushManager.getSubscription();if(!sub)sub=await reg.pushManager.subscribe({userVisibleOnly:true,applicationServerKey:b64ToBytes(vd.publicKey)});const res=await fetch(API_BASE+"/subscribe",{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify(sub)});if(!res.ok)throw Error("Не удалось сохранить подписку");$("push-hint").textContent="Уведомления включены ❤️";await pushState();}catch(e){$("push-hint").textContent=e.message;}});
// Кнопки управления push: если кнопки отключения нет в HTML, создаём её рядом с включением.
const enablePushButton = $("enable-push-button");
if (enablePushButton && !$("disable-push-button")) {
  const disableButton = document.createElement("button");
  disableButton.id = "disable-push-button";
  disableButton.type = "button";
  disableButton.textContent = "Отключить уведомления";
  disableButton.className = enablePushButton.className;
  disableButton.style.marginTop = "10px";
  enablePushButton.insertAdjacentElement("afterend", disableButton);
}
const disablePushButton = $("disable-push-button");
if (disablePushButton) disablePushButton.addEventListener("click", async () => {
  disablePushButton.disabled = true;
  try {
    const reg = await navigator.serviceWorker.ready;
    const sub = await reg.pushManager.getSubscription();
    if (sub) {
      const response = await fetch(API_BASE + "/unsubscribe", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ endpoint: sub.endpoint })
      });
      if (!response.ok) throw Error("Сервер не подтвердил удаление подписки");
      const removed = await sub.unsubscribe();
      if (!removed) throw Error("Браузер не смог отключить подписку");
    }
    $("push-hint").textContent = "Старая подписка отключена. Теперь можно включить уведомления заново ❤️";
    await pushState();
  } catch (e) {
    $("push-hint").textContent = e.message || "Не удалось отключить подписку";
  } finally {
    disablePushButton.disabled = false;
  }
});

// Случайное «Важное напоминание» для главного экрана.
const compliments = [
  "Ты делаешь этот мир чуточку добрее просто тем, что ты в нём есть. ❤️",
  "Твоя улыбка способна сделать даже обычный день особенным.",
  "В тебе столько тепла, что рядом с тобой становится уютнее.",
  "Ты — маленькое чудо в огромном мире. ❤️",
  "Пусть сегодня у тебя будет столько поводов улыбнуться, сколько звёзд на небе.",
  "Ты заслуживаешь самого доброго отношения и самых счастливых моментов.",
  "С тобой даже простые мгновения становятся воспоминаниями.",
  "Твоя доброта — одна из самых красивых вещей в этом мире.",
  "Ты прекрасна не за что-то, а просто потому, что ты — это ты. ❤️",
  "Пусть каждый день напоминает тебе, насколько ты важна.",
  "В твоём присутствии обычный день становится светлее.",
  "Ты умеешь приносить радость даже маленькими мелочами.",
  "Миру повезло, что в нём есть именно ты.",
  "Твоё доброе сердце заслуживает всего самого светлого.",
  "Ты — причина многих тёплых мыслей и улыбок. ❤️",
  "Пускай сегодня всё складывается для тебя легко и красиво.",
  "Ты намного сильнее, чем иногда думаешь, и намного ценнее, чем можешь представить.",
  "Даже в пасмурный день в тебе есть своё солнышко.",
  "Твоя искренность делает тебя по-настоящему особенной.",
  "Пусть у тебя всегда будет место для мечты, радости и спокойствия.",
  "Ты умеешь делать этот мир мягче и добрее.",
  "Каждая твоя маленькая победа заслуживает большой гордости.",
  "Ты — чудесное сочетание нежности, характера и доброты.",
  "Пусть сегодня тебя окружают забота, улыбки и хорошие новости. ❤️",
  "Твоё присутствие — уже хороший повод для благодарности.",
  "Ты достойна не только больших праздников, но и маленького счастья каждый день.",
  "В тебе есть особенный свет, который невозможно спутать ни с чем.",
  "Надеюсь, сегодня ты найдёшь хотя бы одну причину искренне улыбнуться.",
  "Ты делаешь чью-то жизнь лучше, даже не замечая этого.",
  "Пусть все хорошие слова, которые ты слышишь, сегодня окажутся правдой — потому что ты их заслуживаешь.",
  "Ты — нежность, уют и радость в одном человеке. ❤️",
  "Не забывай радоваться себе так же, как радуешь других.",
  "Твои мечты важны, а твои чувства заслуживают внимания.",
  "Ты можешь гордиться собой даже за самые маленькие шаги.",
  "С тобой хочется замечать красоту в самых обычных вещах.",
  "Пусть в твоём дне будет больше приятных неожиданностей.",
  "Ты не обязана быть идеальной, чтобы быть удивительной.",
  "Твоя улыбка — прекрасное напоминание о том, что в мире много хорошего.",
  "Ты заслуживаешь спокойствия, поддержки и бесконечно добрых дней.",
  "Спасибо миру за то, что однажды в нём появилась ты. ❤️",
  "Пусть сегодня твоё сердце будет лёгким, а мысли — спокойными.",
  "Ты умеешь вдохновлять одним только своим существованием.",
  "В тебе есть столько хорошего, что одного напоминания на день мало.",
  "Ты — чья-то самая тёплая мысль сегодня.",
  "Пусть всё, о чём ты тихонько мечтаешь, постепенно становится реальностью.",
  "Ты важна. Ты ценна. И ты заслуживаешь счастья — каждый день.",
  "Даже когда день не идеален, это никак не меняет того, насколько ты замечательная.",
  "Твоя забота оставляет после себя тепло.",
  "Пусть сегодня жизнь будет к тебе особенно ласковой. ❤️",
  "Ты — прекрасная часть этого большого мира.",
  "Никогда не сомневайся: хорошего в тебе гораздо больше, чем ты замечаешь."
];
function showRandomCompliment() {
  const target = $("daily-compliment");
  if (!target) return;

  let previous = -1;
  try {
    previous = Number(localStorage.getItem("svet-last-compliment-index"));
  } catch (e) {}

  let index = Math.floor(Math.random() * compliments.length);
  if (compliments.length > 1 && index === previous) {
    index = (index + 1 + Math.floor(Math.random() * (compliments.length - 1))) % compliments.length;
  }

  target.textContent = compliments[index];
  try {
    localStorage.setItem("svet-last-compliment-index", String(index));
  } catch (e) {}
}

showRandomCompliment();

window.addEventListener("online",()=>{$("connection-status").textContent="Соединение: есть";loadData();});window.addEventListener("offline",()=>$("connection-status").textContent="Соединение: нет");
document.addEventListener("visibilitychange",()=>{if(!document.hidden){showRandomCompliment();loadData();}});
try{const raw=localStorage.getItem(CACHE_KEY);if(raw){cached=JSON.parse(raw);if(cached&&Array.isArray(cached.schedule)){schedule=cached.schedule;changes=Array.isArray(cached.changes)?cached.changes:[];lastSuccess=cached.lastSuccess;renderAll();setSync("Показаны сохранённые данные","");}}}catch(e){}
setupSW();pushState();$("connection-status").textContent=navigator.onLine?"Соединение: есть":"Соединение: нет";loadData();setInterval(()=>{if(!document.hidden)loadData();},300000);
})();
