(()=>{
if(globalThis.vkPanel?.isConnected){globalThis.vkPanel.hidden=false;return}
const host=globalThis.vkPanel=document.createElement('div');
host.style.cssText='position:fixed;right:16px;top:72px;z-index:2147483647';
document.body.append(host);
const root=host.attachShadow({mode:'closed'});
root.innerHTML="<style>\n:host{all:initial}\n*{box-sizing:border-box}\nsection{width:min(374px,calc(100vw - 32px));max-height:calc(100vh - 95px);overflow:auto;border:1px solid #dbe5f0;border-radius:16px;background:#fff;color:#162843;box-shadow:0 14px 45px #14335633;font:14px/1.45 -apple-system,BlinkMacSystemFont,\"Segoe UI\",sans-serif}\n[hidden]{display:none!important}\nheader{display:flex;align-items:center;justify-content:space-between;gap:8px;padding:15px 16px 12px;border-bottom:1px solid #e4ebf3}\nh2{margin:0;font-size:18px}\nmain{padding:12px 16px 16px}\nsmall{display:block;color:#53647a}\nlabel{display:block}\n.row{display:flex;align-items:end;gap:8px;margin:8px 0}\n.row>*{flex:1;min-width:0}\nbutton,input,select{font:inherit;width:100%;padding:7px 9px;border:1px solid #cbd8e6;border-radius:8px;background:#fff;color:inherit}\nbutton{cursor:pointer;font-weight:600}\nbutton:disabled{opacity:.48;cursor:default}\nbutton:focus-visible,input:focus-visible,select:focus-visible,summary:focus-visible{outline:2px solid #0875e0;outline-offset:2px}\n#hide{width:34px;padding:3px;font-size:19px}\n#go,#save{background:#0868ca;border-color:#0868ca;color:white}\n#allPosts{width:auto;vertical-align:middle}\n#limitBox input,#keywords{margin-top:4px}\ndetails{padding:8px 0;border-bottom:1px solid #e4ebf3}\nsummary{cursor:pointer;font-weight:600}\n#activity{margin:8px 0;white-space:pre-line}\n#coverage{display:grid;grid-template-columns:1fr 1fr;gap:4px 8px;padding:8px 10px;background:#f1f6fc;border-radius:8px}\n#coverage span{font-size:12px}\nprogress{width:100%;height:8px;accent-color:#0868ca}\noutput{display:block;padding:8px 0;max-height:260px;overflow:auto;white-space:pre-wrap;overflow-wrap:anywhere}\n#clear{font-weight:500;margin-top:4px}\n</style>\n<section aria-label=\"Экспорт стены VK\">\n<header><h2>Экспорт стены VK</h2><button id=\"hide\" aria-label=\"Свернуть панель\">×</button></header>\n<main>\n  <label><input id=\"allPosts\" type=\"checkbox\" checked> Все записи без лимита</label>\n  <label id=\"limitBox\" hidden>Сколько записей собрать<input id=\"limit\" type=\"number\" min=\"1\" placeholder=\"Например, 100\"></label>\n  <label style=\"margin-top:8px\">Режим сбора\n    <select id=\"mode\"><option value=\"fast\">Быстрый</option><option value=\"exact\">С подсказками VK</option></select>\n  </label>\n  <small id=\"modeHint\">Собирает текст и видимые цифры без ожидания подсказок.</small>\n  <details>\n    <summary>Фильтры</summary>\n    <div class=\"row\"><label>С даты<input type=\"date\" id=\"from\"></label><label>По дату<input type=\"date\" id=\"to\"></label></div>\n    <label>Слова или фразы через запятую<input id=\"words\" placeholder=\"Все публикации\"></label>\n  </details>\n  <div class=\"row\"><button id=\"go\">Начать сбор</button><button id=\"stop\" disabled>Стоп</button></div>\n  <progress hidden aria-label=\"Прогресс сбора\"></progress>\n  <p id=\"activity\" role=\"status\"></p>\n  <div id=\"coverage\" aria-label=\"Заполненность полей\" hidden></div>\n  <details id=\"preview\" hidden><summary>Последняя публикация</summary><output></output></details>\n  <div class=\"row\"><select id=\"format\" aria-label=\"Формат файла\"><option value=\"xlsx\">Excel</option><option value=\"csv\">CSV</option><option value=\"json\">JSON</option></select><button id=\"save\" disabled>Скачать</button></div>\n  <button id=\"enrich\" hidden>Уточнить даты и просмотры</button>\n  <details id=\"attachments\">\n    <summary>Вложения публикаций</summary>\n    <small style=\"margin-top:6px\">Файлы сохраняются в папке загрузок Chrome по группам и типам.</small>\n    <button id=\"mediaPrepare\" style=\"margin-top:7px\">Подготовить список</button>\n    <p id=\"mediaSummary\" style=\"margin:6px 0\" aria-live=\"polite\"></p>\n    <div class=\"row\"><button data-media=\"photo\"></button><button data-media=\"video\"></button></div>\n    <div class=\"row\"><button data-media=\"other\"></button><button data-media=\"all\"></button></div>\n    <button id=\"mediaStop\" hidden>Остановить скачивание</button>\n    <small id=\"mediaStatus\" role=\"status\"></small>\n    <button id=\"mediaReport\" style=\"margin-top:6px\">Скачать отчёт по вложениям</button>\n  </details>\n  <button id=\"clear\" disabled>Очистить результаты</button>\n  <small style=\"margin-top:8px\">Оставьте вкладку VK активной. Скачайте результат перед обновлением страницы.</small>\n</main></section>\n";
const $=s=>root.querySelector(s),rows=new Map(),seen=new Set();
let timer=null,running=false,base='',idleSince=0,last='',lastNudge=0,opt;
const attachments=globalThis.vkAttachments.setup(root,{
 send:message,rows,
 canRescan:()=>!running,
 rescan(remember){
 for(const c of document.querySelectorAll(cardCandidates)){
 if(c.closest(commentsArea)||!visible(c))continue;
 const id=knownId(c)||[...c.querySelectorAll(permalink)].map(postIdentity).find(Boolean);
 if(!rows.has(id))continue;
 remember(id,globalThis.vkAttachments.readHints(c,e=>!!e.closest(commentsArea)));
 }
 }
});
const visible=e=>e&&e.getClientRects().length&&getComputedStyle(e).visibility==='visible';
const day=d=>[d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-');
const mobile=/^m\.vk\.(?:ru|com)$/i.test(location.hostname);
const browserZone=Intl.DateTimeFormat().resolvedOptions().timeZone;
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const months='янв фев мар апр май июн июл авг сен окт ноя дек'.split(' ');
const relative=/^(?:только что|(?:\d+\s*)?(?:сек\w*|секунд[ауы]?|мин(?:ут[уаы]?)?|час(?:а|ов)?|ч|д|день|дня|дней|нед(?:елю|ели|ель)?)\.?\s+назад)$/i;
function parseStamp(v,source,now=new Date()){
 const raw=String(v||'').replace(/\s+/g,' ').trim(),s=raw.toLowerCase();
 if(!s)return null;
 if(/^\d{10}(?:\d{3})?$/.test(s)||/^\d{4}-\d\d-\d\d[t ]\d\d:\d\d/i.test(s)){
 const d=/^\d+$/.test(s)?new Date(+s*(s.length===10?1000:1)):new Date(raw);
 return Number.isFinite(+d)?{d,raw,source,year_inferred:false}:null
 }
 const m=s.match(/^(?:(сегодня|вчера)|(\d{1,2})(?:\s+|\.)([а-яё]+|\d\d)\.?(?:[. ,]+(\d{4})(?:\s*г\.?)?)?)[, ]+(?:в\s*)?(\d{1,2}):(\d\d)(?::(\d\d))?$/);
 if(!m||+m[5]>23||+m[6]>59||+(m[7]||0)>59)return null;
 const d=new Date(now);d.setHours(+m[5],+m[6],+(m[7]||0),0);
 if(m[1]){if(m[1]==='вчера')d.setDate(d.getDate()-1)}
 else{
 const mon=Number(m[3])||(m[3]==='мая'?5:months.indexOf(m[3].slice(0,3))+1);
 if(!mon||mon>12)return null;
 d.setFullYear(+m[4]||now.getFullYear(),mon-1,+m[2]);
 if(!m[4]&&+d>+now+300000)d.setFullYear(d.getFullYear()-1);
 if(d.getMonth()!==mon-1||d.getDate()!==+m[2])return null
 }
 return {d,raw,source,year_inferred:!m[1]&&!m[4]}
}
function tooltipInfo(s){
 const value=String(s||'').replace(/[\u200b\u2060]/g,'').replace(/\s+/g,' ').trim();
 const m=value.match(/^(.*?\d{1,2}:\d\d(?:\:\d\d)?)\s*[·•,|—-]?\s*([\d\s.,]+(?:[кkмm]|тыс\.?|млн\.?)?\s*просмотр[а-я]*)?$/i);
 if(!m)return null;
 const stamp=parseStamp(m[1],'tooltip'),views=m[2]?.trim()||'';
 return stamp?{...stamp,views_display:views,views:views?count(views):null}:null
}
function nearTip(node,el){
 const a=el.getBoundingClientRect(),b=node.getBoundingClientRect();
 return b.width>0&&b.height>0&&b.width<600&&b.height<320&&Math.abs((a.left+a.right-b.left-b.right)/2)<310&&Math.max(0,a.top-b.bottom,b.top-a.bottom)<170
}
const commentsArea='.reply,.replies,[data-comment-id],[id^="reply"],[class*="CommentItem" i],[class*="CommentsList" i],[class*="PostComments" i],[class*="Replies" i],[class*="ReplyItem" i],[data-testid*="comment-item" i],[data-testid*="comment_item" i]';
function postIdentity(link){
 if(!link)return '';
 let url;
 try{url=new URL(link.href)}catch{return ''}
 if(url.protocol!=='file:'&&!/^(?:(?:www|m)\.)?vk\.(?:com|ru)$/i.test(url.hostname))return '';
 const route=url.searchParams.get('w')||url.searchParams.get('z')||url.pathname;
 if(/[?&](reply|thread|comment)=/i.test(url.href+' '+route))return '';
 return route.match(/^\/?wall(-\d+_\d+)(?:$|[/?#&])/i)?.[1]||''
}
function postLink(el,id){
 return postIdentity(el.closest('a[href*="wall-"]'))===id;
}
function compactDate(label){
 const text=label.trim().toLowerCase();
 if(!mobile)return null;
 if(/^\d+\s*(?:сек(?:унд[ауы]?)?|мин(?:ут[ауы]?)?|ч(?:ас(?:а|ов)?)?|д(?:ень|ня|ней)?|нед(?:елю|ели|ель)?)\.?$/i.test(text))return estimate(text+' назад');
 if(/^(?:сегодня|вчера|\d{1,2}\s+[а-яё]{3,9}\.?(?:\s+\d{4})?)$/i.test(text))return parseStamp(text+' в 0:00','day_filter')?.d||null;
 return null
}
function isDateLabel(label){
 return relative.test(label)||!!parseStamp(label,'label')||!!compactDate(label)
}
function footerFor(box,id){
 const links=[...box.querySelectorAll('a[href*="wall-"]')].filter(e=>visible(e)&&postLink(e,id)&&!e.closest(commentsArea));
 for(const link of links){
 const label=link.innerText.trim();
 if(!isDateLabel(label))continue;
 for(let n=link.parentElement;n&&box.contains(n);n=n.parentElement){
 const controls=[...n.querySelectorAll('button[aria-label],[role="button"][aria-label],[data-user-likes]')].filter(e=>visible(e)&&!e.closest(commentsArea));
 const like=controls.find(e=>e.hasAttribute('data-user-likes')||/отправить реакци|убрать реакци/i.test(e.ariaLabel||''));
 const comment=controls.find(e=>/коммент/i.test(e.ariaLabel||''));
 const share=controls.find(e=>/поделиться|репост/i.test(e.ariaLabel||''));
 if(like&&(comment||share))return {link,like,comment,share}
 }
 }
 return null
}
function footerValue(el){
 if(!el)return null;
 for(const v of [el.getAttribute('aria-label'),...[...el.querySelectorAll('span')].map(x=>x.innerText),el.innerText]){
 if(!v)continue;
 const n=count(v);if(n!==null)return n
 }
 return null
}
function tips(){
 const result=new Map();
 for(const e of document.querySelectorAll('[role=tooltip],[class*="tooltip" i],[class*="popover" i],[class*="tippy" i],[class*="hint" i],body > div > div')){
 if(!visible(e)||e.childElementCount>12)continue;
 const s=e.innerText?.trim();if(s&&s.length<160&&tooltipInfo(s))result.set(e,s)
 }
 return result
}
let warning='',nativeBlocked=false;
$('#allPosts').onchange=()=>{$('#limitBox').hidden=$('#allPosts').checked};
async function message(type,extra={}){
 try{return await chrome.runtime.sendMessage({type,...extra})}catch(e){return {ok:false,error:e.message}}
}
async function point(el,run){
 if(nativeBlocked||run!==generation||currentFeedLimit())return false;
 const rect=el.getBoundingClientRect();
 if(rect.top<100||rect.bottom>innerHeight-45){
 el.scrollIntoView({block:'center',inline:'nearest',behavior:'instant'});
 await sleep(60)
 }
 if(run!==generation||document.hidden||!el.isConnected)return false;
 const r=el.getBoundingClientRect(),x=r.left+r.width/2,y=r.top+r.height/2;
 if(x<0||x>=innerWidth||y<0||y>=innerHeight)return false;
 if(document.elementFromPoint(x,y)===host)host.style.pointerEvents='none';
 const hit=document.elementFromPoint(x,y);
 if(!hit||(!el.contains(hit)&&!hit.contains(el)))return false;
 const reply=await message('move',{x,y});
 if(run!==generation){void message('finish');return false}
 if(!reply?.ok){nativeBlocked=true;warning='Автонаведение Chrome недоступно. '+(reply?.error||'Проверьте разрешение расширения.')+' Сбор продолжается.';return false}
 return true
}
function fire(el,enter){
 for(const type of enter?['pointerover','pointerenter','mouseover','mouseenter','mousemove']:['pointerout','pointerleave','mouseout','mouseleave']){
 const r=el.getBoundingClientRect(),C=type.startsWith('pointer')?PointerEvent:MouseEvent;
 el.dispatchEvent(new C(type,{bubbles:!/(enter|leave)$/.test(type),clientX:r.left+r.width/2,clientY:r.top+r.height/2,pointerType:'mouse',view:window}))
 }
}
async function hover(el,run){
 const before=tips();
 let partial=null,moved=false,resolveTip;
 const ready=new Promise(resolve=>{resolveTip=resolve});
 async function waitForTip(ms){
 let timeout;
 try{return await Promise.race([ready,new Promise(resolve=>{timeout=setTimeout(resolve,ms)})])}
 finally{clearTimeout(timeout)}
 }
 const signature=new Map(before);
 function readCandidate(candidate){
 if(!candidate?.isConnected||candidate===document.body||candidate===document.documentElement||candidate===host||candidate.childElementCount>14||!nearTip(candidate,el))return;
 const text=candidate.innerText?.trim();
 if(!text||text.length>160||signature.get(candidate)===text)return;
 signature.set(candidate,text);
 const info=tooltipInfo(text);
 if(info?.views_display)resolveTip(info);else if(info)partial=info
 }
 const observer=new MutationObserver(changes=>{
 if(run!==generation||document.hidden)return;
 const candidates=new Set();
 function add(node){
 let parent=node.nodeType===Node.ELEMENT_NODE?node:node.parentElement;
 for(let i=0;parent&&i<4;i++,parent=parent.parentElement)candidates.add(parent)
 }
 for(const change of changes){
 add(change.target);
 for(const node of change.addedNodes)add(node)
 }
 for(const candidate of candidates)readCandidate(candidate)
 });
 observer.observe(document.body,{childList:true,subtree:true,characterData:true,attributes:true,attributeFilter:['class','hidden','aria-hidden','aria-describedby']});
 try{
 moved=await point(el,run);
 if(run!==generation||document.hidden)return null;
 if(!moved)fire(el,true);
 const first=await waitForTip(920);
 if(first)return first;
 if(run!==generation||document.hidden)return null;
 if(moved)await point(el,run);
 fire(el,true);
 for(const node of tips().keys())readCandidate(node);
 const second=await waitForTip(900);
 if(second)return second;
 for(const [node,text] of tips())if(before.get(node)!==text&&nearTip(node,el)){
 const info=tooltipInfo(text);if(info?.views_display)return info;if(info)partial=info
 }
 return tooltipInfo(el.title)||partial
 }finally{
 observer.disconnect();
 host.style.pointerEvents='';
 fire(el,false);
 if(moved&&!nativeBlocked&&run===generation&&!document.hidden)await message('move',{x:1,y:1})
 }
}


async function publication(id,all,run,footer,readMetrics){
 const pool=all('time,[datetime],[time],[data-time],[data-timestamp],.rel_date,.post_date,[data-testid*="date" i],[class*="Date"],a[href*="wall-"],[role=link],span').filter(e=>!e.closest(commentsArea)&&(!e.closest('a[href*="wall-"]')||postLink(e,id)));
 const own=footer?.link||pool.find(e=>e.matches('a')&&postLink(e,id)&&(isDateLabel(e.innerText.trim())||e.querySelector('time,[datetime],[data-time]')));
 const times=pool.filter(e=>e.matches('time[datetime],[data-timestamp],[data-time]')&&!e.closest('.copy_quote,.wall_copy,[class*="RepostContent"]'));
 const els=own?[...new Set([own,...pool.filter(e=>own.contains(e)),...(times.length===1?times:[])])]:pool;
 let exact=null,label='',target=null,info=null;
 for(const e of els){
 const txt=e.innerText?.trim()||'';
 const linked=e.closest('a[href*="wall-"]');
 const marked=e.matches('time,[datetime],[time],[data-time],[data-timestamp],.rel_date,.post_date,[data-testid*="date" i],[class*="Date"]')||linked;
 const rel=relative.test(txt)||!!(marked&&compactDate(txt)),abs=marked?parseStamp(txt,'label'):null;
 if(!marked&&!rel&&!abs)continue;
 if((rel||abs||/^(сегодня|вчера)$/i.test(txt))&&(!target||!label)){target=e;label=txt}
 if(marked){
 for(const v of [e.dateTime,e.getAttribute('time'),e.dataset.time,e.dataset.timestamp]){
 const t=parseStamp(v,'timestamp');if(t&&!exact)exact=t
 }
 for(const v of [e.title,e.ariaLabel,e.dataset.tooltipText,e.getAttribute('data-tooltip')]){
 const t=tooltipInfo(v);if(t)info={...t,source:'attribute'}
 }
 if(!info&&abs)info=abs;
 if(!target&&linked&&txt.length<45){target=e;if(!label)label=txt}
 }
 }
 if((enriching||opt.mode==="exact")&&target&&!info?.views_display&&(!(exact||info?.d)||!readMetrics().views||readMetrics().views.abbreviated)){
 $('#activity').textContent='Читаю дату и просмотры записи '+id+'…\nСобрано '+rows.size;
 const t=await hover(target,run);if(t)info=t
 }
 return {label,...info,...exact}
}
let generation=0,busy=false,enriching=false,updated=0;
function count(s){
 const m=String(s).toLowerCase().replace(/(?<=\d)[\s\u00a0]+(?=\d{3}(?:\D|$))/g,'').match(/(\d+(?:[.,]\d+)?)\s*(тыс|млн|[кkмm](?![а-яёa-z]))?/);
 return m?Math.round(Number(m[1].replace(',','.'))*(/^(млн|м|m)$/.test(m[2])?1e6:m[2]?1000:1)):null
}
const card='[role=article],[data-wall-post-id],[data-post_id],[data-testid=wall-post],[data-testid=post-card],.wall_item,[data-post-id],[id^="post-"],[data-testid="post"],[data-testid="wall_post"],article,.post,.Post';
let sample=null;
const empty=new Set();
const noise=commentsArea+',header,footer,nav,button,[role=button],.reply,.replies,[data-comment-id],[id^="reply"],[class*="CommentItem"],[class*="PostHeader"],[class*="PostBottom"],[class*="PostFooter"],[data-testid*="comment" i],time';
const bodies='.wall_post_text,.pi_text,.Post__text,[itemprop=articleBody],[data-testid="post-text" i],[data-testid="postText" i],[data-testid="post-text-content" i],[data-testid="post_text" i],[data-testid="post_content_text" i],[class*="PostText" i],[class*="PostContent__text"],[class*="wall_post_text"]';
function estimate(label,now=new Date()){
 const s=label.trim().toLowerCase();
 if(s==='только что')return now;
 const m=s.match(/^(?:(\d+)\s*)?(сек(?:унд[уыа]?)?|мин(?:ут[уыа]?)?|ч(?:ас(?:а|ов)?)?|д|день|дня|дней|нед(?:елю|ели|ель)?)\.?\s+назад$/);
 if(!m)return null;
 const factor=({с:1,м:60,ч:3600,д:86400,н:604800})[m[2][0]];
 return new Date(+now-Number(m[1]||1)*factor*1000)
}
function enclosingBox(start,id){
 let box=start;
 const owner=id.split('_')[0];
 while(box.parentElement&&box.parentElement!==document.body){
 const parent=box.parentElement;
 if(parent.matches('main,nav,[role=main],[role=feed],html'))break;
 if([...parent.querySelectorAll('a[href*="wall-"]')].some(a=>{
 const other=a.href.match(/wall(-\d+_\d+)/)?.[1];return other&&other!==id
 }))break;
 if([...parent.querySelectorAll('[data-post-id],[id^="post-"]')].some(e=>{
 const other=(e.dataset.postId||e.id).match(/(-\d+_\d+)/)?.[1];return other&&other!==id
 }))break;
 box=parent
 }
 return box
}
function metrics(box,exclude){
 const nodes=[...box.querySelectorAll('[aria-label],[title],[data-testid],button,[role=button],[class*="view" i],[class*="reaction" i],[class*="like" i],[class*="share" i],[class*="comment" i],.like_btn')].filter(e=>visible(e)&&!exclude(e)&&!e.closest(commentsArea+',.copy_quote,.wall_copy,[class*="RepostContent"]'));
 const tags=e=>[e.getAttribute('aria-label'),e.getAttribute('title'),e.dataset.testid,e.className?.baseVal??e.className].join(' ');
 const breakdown={};
 function read(e){
 const button=e.closest('button,[role=button]');
 const vals=[e.getAttribute('aria-label'),e.getAttribute('title'),e.innerText,button?.innerText];
 let best=null;
 for(const raw of vals){
 if(!raw||raw.length>150||/\d:\d\d|назад/i.test(raw))continue;
 const n=count(raw);if(n===null)continue;
 const abbreviated=/\d\s*(?:тыс|млн|[кkмm](?![а-яёa-z]))/i.test(raw);
 if(!best||(!abbreviated&&best.abbreviated))best={n,raw,abbreviated}
 }
 return best
 }
 const types=new Set();
 for(const e of nodes){
 const label=e.getAttribute('aria-label')||e.getAttribute('title')||'';
 const m=label.match(/^(?:реакция\s*[:«"]?\s*)?(нравится|любовь|сердце|смешно|удивление|грусть|злость|огонь|вау|класс|❤️?|😂|👍|🔥|😢|😡|😮)[»"]?\s*[:—–-]?\s*([\d.,\s]+[кkмm]?)$/iu);
 if(!m||(!/реакци|reaction/i.test(tags(e))&&/^[а-я]/i.test(m[1])))continue;
 const n=count(m[2]);if(n!==null){breakdown[m[1]]=n;types.add(e)}
 }
 function get(re){
 let result=null;
 for(const e of nodes){
 if(types.has(e)||!re.test(tags(e)))continue;
 const v=read(e);
 if(!v)continue;
 if(!result||(result.abbreviated&&!v.abbreviated))result=v;
 if(!result.abbreviated)break
 }
 return result
 }
 return {views:get(/просмотр|viewCount|post[_-]?views?|wall[_-]?views?|(?:^|[\s_-])views?(?:$|[\s_-])|like_views/i),
 likes:get(/нравится|лайк|оценили|реакци|like(?!_views|_btn|_button)|reaction/i),
 comments:get(/коммент|comment/i),reposts:get(/поделил|поделиться|репост|share|repost/i),breakdown}
}
const expandWords=/^(?:(?:показать|читать|прочитать) (?:полностью|весь текст|дальше|далее|ещ[её])|развернуть(?: текст)?|нажмите, чтобы развернуть|read more|show more)[.!…]*$/iu;
const explicitExpand=/^(?:(?:показать|читать|прочитать) (?:полностью|весь текст|дальше|далее)|развернуть текст|нажмите, чтобы развернуть)[.!…]*$/iu;
const textCandidates=bodies+', [class*="PostContent" i][class*="text" i], [data-testid*="post-text" i]';
function expandControl(cardElement,exclude=()=>false){
 const controls=cardElement.querySelectorAll('button,[role=button],[aria-expanded=false],a,span,div.wall_post_more,[class*="ReadMore" i],[class*="ShowMore" i],[data-testid="showmoretext-after"]');
 for(const candidate of controls){
 if(!visible(candidate)||exclude(candidate)||candidate.closest(commentsArea+',nav,footer,[role=menu],form'))continue;
 if(!candidate.matches('button,[role=button],[data-testid="showmoretext-after"]')&&candidate.querySelector('button,[role=button],[data-testid="showmoretext-after"]'))continue;
 const label=(candidate.innerText||'').trim();
 const aria=(candidate.getAttribute('aria-label')||candidate.title||'').trim();
 const scoped=candidate.closest(textCandidates+',.wall_post_more,[class*="ReadMore" i],[class*="ShowMore" i],[data-testid*="expand" i],[data-testid="showmoretext"]');
 if(!explicitExpand.test(label)&&!explicitExpand.test(aria)&&!(scoped&&(expandWords.test(label)||expandWords.test(aria)))&&!(mobile&&candidate.matches('[data-testid="showmoretext-after"]')&&/показать|развернуть/i.test(label)))continue;
 const control=candidate.closest('button,[role=button],a[href]')||candidate;
 if(control.closest('a[href]')&&!['','#'].includes(control.closest('a[href]').getAttribute('href')))continue;
 if(control.closest('[aria-expanded=true]'))continue;
 if(control.matches('button')&&control.type==='submit'&&control.form)continue;
 return control
 }
 return null
}
const expansionAttempts=new WeakMap();
async function expandPost(cardElement,run,exclude){
 for(let stage=0;stage<4&&run===generation;stage++){
 const control=expandControl(cardElement,exclude);
 if(!control||expansionAttempts.get(control)===run)return;
 expansionAttempts.set(control,run);
 const before=cardElement.innerText;
 control.click();
 for(let i=0;i<12&&run===generation;i++){
 await sleep(i===0?45:95);
 if(!cardElement.isConnected||document.hidden)return;
 if(!control.isConnected||!visible(control)||cardElement.innerText!==before){await sleep(45);break}
 }
 }
}
function visiblePostText(scope,id,exclude){
 const parts=[];
 const inlineNoise=/^(?:написать комментарий[.…]*|нравится|комментировать|поделиться|подписаться|ещ[её])$/i;
 function walk(node,preserve){
 if(node.nodeType===Node.TEXT_NODE){parts.push(preserve?node.data:node.data.replace(/\s+/g,' '));return}
 if(node.nodeType!==Node.ELEMENT_NODE)return;
 if(node!==scope&&(exclude(node)||(!visible(node)&&getComputedStyle(node).display!=='contents')||node.matches(noise+',script,style,iframe,textarea,[contenteditable=true],[aria-hidden=true],[class*="ScreenReader" i]')||postLink(node,id)))return;
 if(node.localName==='br'){parts.push('\n');return}
 if(node.localName==='img'){
 const alt=node.alt?.trim();if(alt&&/\p{Extended_Pictographic}/u.test(alt)&&alt.length<=12)parts.push(alt);
 return
 }
 const value=(node.innerText||'').trim();
 if(node!==scope&&node.childNodes.length<=2&&(inlineNoise.test(value)||expandWords.test(value)))return;
 const block=node!==scope&&/^(?:block|flex|grid|list-item|table)/.test(getComputedStyle(node).display);
 if(block)parts.push('\n');
 for(const child of node.childNodes)walk(child,preserve||node.localName==='pre');
 if(block)parts.push('\n')
 }
 walk(scope,false);
 return parts.join('').replace(/[ \t]+\n/g,'\n').replace(/\n[ \t]+/g,'\n').replace(/\n{3,}/g,'\n\n').trim()
}
function readPostText(cardElement,id,exclude,stamp){
 const candidates=[...cardElement.querySelectorAll(textCandidates)].filter(e=>visible(e)&&!exclude(e)&&!e.closest(noise));
 candidates.sort((a,b)=>b.innerText.length-a.innerText.length);
 const body=candidates[0];
 let text=visiblePostText(body||cardElement,id,exclude);
 if(!body)text=text.replace(/^[^\n]+\n+Верифицировано(?:\s*\n)+/i,'').split('\n')
 .filter(line=>line.trim()!==stamp.label&&line.trim()!==stamp.raw&&!/^(?:Верифицировано|\d{1,2}:\d\d(?::\d\d)?)$/i.test(line.trim())).join('\n').trim();
 const styled=body?[body,...body.querySelectorAll('[style*="line-clamp"],[class*="Clamp" i]')]:[...cardElement.querySelectorAll('[style*="line-clamp"],[class*="Clamp" i]')];
 const clipped=styled.some(e=>{const css=getComputedStyle(e);return Number(css.webkitLineClamp)>0&&e.scrollHeight>e.clientHeight+2});
 return {text,source:body?'post':'visible_lines',clipped}
}


const permalink='a[href*="wall-"]';
const article='article,[role=article]';
const cardCandidates=card+',[class*="Post__root"],[class*="Post--"],[class*="PostContainer"]';
const pending=new Set();
let indexObserver=null,wallRoot=null,scrollContainer=null;
function registerCard(el){
 if(host.contains(el)||el.closest(commentsArea))return;
 if(mobile){
 if(wallRoot?.isConnected&&!wallRoot.contains(el))return;
 if(el.closest('[data-post-nesting-lvl]:not([data-post-nesting-lvl="0"])'))return;
 const container=el.closest(article);
 if(container)el=container
 }
 pending.add(el);
}
function registerLink(link){
 if(link.closest(commentsArea)||!postIdentity(link))return;
 const closest=link.closest(article)||link.closest(cardCandidates);
 if(closest){registerCard(closest);return}
 const id=postIdentity(link);
 if(id&&postLink(link,id))registerCard(enclosingBox(link,id))
}
function indexBranch(el){
 if(el.nodeType!==Node.ELEMENT_NODE||el===host||host.contains(el))return;
 if(el.matches(cardCandidates))registerCard(el);
 if(el.matches(permalink))registerLink(el);
 for(const child of el.querySelectorAll(cardCandidates+','+permalink)){
 if(child.matches(permalink))registerLink(child);else registerCard(child)
 }
}
const loadError=/не удалось загрузить (?:посты|записи)|failed to load posts/i;
const rateError=/too many requests|слишком много запросов/i;
const retryLabel=/^(?:попробовать снова|повторить попытку|try again|retry)$/i;
const retrySelector='button,[role=button],a[href]';
const cooldownMs=60000;
const repeatedCooldownMs=120000;
let limitBox=null, limitUntil=0, checkRetryAt=0, retryUsed=false, slowUntil=0, edgeScrollAt=0;
function retryButton(scope){
 return [...scope.querySelectorAll(retrySelector)].find(e=>{
 const label=(e.getAttribute('aria-label')||e.textContent||'').trim();
 return retryLabel.test(label)&&visible(e)&&!e.matches(':disabled,[aria-disabled=true]')&&
 (!e.matches('a[href]')||['','#'].includes(e.getAttribute('href')))
 })
}
function shortErrorText(node){
 const walker=document.createTreeWalker(node,NodeFilter.SHOW_TEXT);
 let value='',count=0;
 while(walker.nextNode()){
 if(++count>42)return '';
 value+=' '+walker.currentNode.data;
 if(value.length>500)return ''
 }
 return value.trim()
}
function rememberLimit(node){
 let el=node.nodeType===Node.ELEMENT_NODE?node:node.parentElement;
 if(!el?.isConnected||el===document.body||el===host||host.contains(el)||el.closest(commentsArea+',article,[role=article]'))return;
 if(el.childElementCount>12)return;
 const initial=shortErrorText(el);
 if(!initial||(!loadError.test(initial)&&!rateError.test(initial)&&!retryLabel.test(initial)))return;
 for(let level=0;el&&el!==document.body&&level<5;level++,el=el.parentElement){
 if(el.childElementCount>16)break;
 const txt=shortErrorText(el);
 if(!txt)break;
 if(loadError.test(txt)&&rateError.test(txt)){limitBox=el;break}
 }
}
function findExistingLimit(){
 for(const e of document.querySelectorAll(retrySelector)){
 if(retryLabel.test((e.getAttribute('aria-label')||e.textContent||'').trim()))rememberLimit(e)
 }
}
function currentFeedLimit(){
 if(limitBox?.isConnected&&visible(limitBox)&&rateError.test(limitBox.textContent))return limitBox;
 return null
}
function ratePause(run){
 const now=Date.now();
 const box=currentFeedLimit();
 if(checkRetryAt){
 if(!box){
 checkRetryAt=0;limitUntil=0;idleSince=0;last='';slowUntil=now+180000;
 status('VK снова загружает ленту. Следующие порции запрашиваются реже.');
 return false
 }
 if(now<checkRetryAt){
 status('Проверяю, восстановилась ли загрузка VK…');schedule(run,950);return true
 }
 checkRetryAt=0;
 limitUntil=now+repeatedCooldownMs;
 stop('VK снова ограничил загрузку. Результат сохранён в панели. Продолжить можно через 2 минуты.');
 return true
 }
 if(box&&!limitUntil){
 if(retryUsed&&now<slowUntil){
 limitUntil=now+repeatedCooldownMs;
 stop('VK снова ограничил загрузку. Результат сохранён в панели. Продолжить можно через 2 минуты.');
 return true
 }
 retryUsed=false;
 limitUntil=now+cooldownMs;
 slowUntil=limitUntil+180000;
 }
 if(limitUntil>now){
 status('VK ограничил загрузку. Пауза ещё '+Math.ceil((limitUntil-now)/1000)+' с. Собранное можно скачать.');
 schedule(run,Math.min(1000,limitUntil-now));return true
 }
 if(!limitUntil)return false;
 limitUntil=0;idleSince=0;last='';slowUntil=now+180000;
 if(!box){retryUsed=false;return false}
 let button=null;
 for(let scope=box,level=0;scope&&scope!==document.body&&level<3&&!button;scope=scope.parentElement,level++){
 if(scope.childElementCount>16||(scope.textContent||'').length>600)break;
 button=retryButton(scope)
 }
 if(!button){
 stop('Пауза закончилась. Нажмите «Попробовать снова» в ленте VK, затем «Продолжить» в панели.');
 return true
 }
 retryUsed=true;checkRetryAt=now+8000;
 button.click();
 status('Пауза закончилась. Проверяю ответ VK…');schedule(run,750);return true
}
function edgeGap(){return Date.now()<slowUntil?4800:1900}
function findMobileWall(){
 return document.querySelector('#oct-tab-wall-content #page-wall,#oct-tab-wall-content,#page-wall,[class*="FeedItems__feedItems"]')
}
function findScrollContainer(wall){
 for(let node=wall;node&&node!==document.body&&node!==document.documentElement;node=node.parentElement){
 if(/^(?:auto|scroll|overlay)$/.test(getComputedStyle(node).overflowY)&&node.scrollHeight>node.clientHeight+1)return node
 }
 return null
}
function scrollInfo(){
 if(mobile&&!scrollContainer?.isConnected)scrollContainer=findScrollContainer(wallRoot);
 return scrollContainer
  ?{top:scrollContainer.scrollTop,viewport:scrollContainer.clientHeight,height:scrollContainer.scrollHeight}
  :{top:scrollY,viewport:innerHeight,height:document.documentElement.scrollHeight}
}
function moveWall(delta){
 if(scrollContainer)scrollContainer.scrollBy(0,delta);
 else scrollBy(0,delta)
}
function pacedScroll(){
 const {top,viewport,height}=scrollInfo();
 const distance=Math.max(200,viewport*.65);
 const nearEdge=height-viewport-top<=distance+85;
 const now=Date.now();
 if(nearEdge&&now<edgeScrollAt)return false;
 if(nearEdge)edgeScrollAt=now+edgeGap();
 moveWall(distance);return true
}


function startIndex(){
 if(indexObserver)return;
 wallRoot=mobile?findMobileWall():null;
 scrollContainer=mobile?findScrollContainer(wallRoot):null;
 indexBranch(wallRoot||document.body);findExistingLimit();
 indexObserver=new MutationObserver(changes=>{
 if(mobile&&(!wallRoot||!wallRoot.isConnected)){
 wallRoot=findMobileWall();scrollContainer=findScrollContainer(wallRoot);
 if(wallRoot)indexBranch(wallRoot)
 }
 const added=new Set();
 for(const m of changes){
 const el=m.target.nodeType===Node.ELEMENT_NODE?m.target:m.target.parentElement;
 if(!el||el===host||host.contains(el))continue;
 if(m.type==='characterData'||el.childElementCount<=8)rememberLimit(el);
 const current=el.closest(article)||el.closest(cardCandidates);
 if(current&&!indexed.has(current))registerCard(current);
 if(m.type==='attributes'){
 if(el.matches(permalink))registerLink(el);
 if(el.matches(cardCandidates))registerCard(el)
 }
 for(const n of m.addedNodes){
 rememberLimit(n);
 if(n.nodeType===Node.ELEMENT_NODE)added.add(n)
 }
 }
 for(const n of added)if(n.isConnected&&!added.has(n.parentElement))indexBranch(n)
 });
 indexObserver.observe(document.body,{subtree:true,childList:true,characterData:true,attributes:true,attributeFilter:['href','data-post-id','data-post_id','data-wall-post-id','id']})
}
let indexed=new WeakMap();
function stopIndex(){indexObserver?.disconnect();indexObserver=null;pending.clear();indexed=new WeakMap()}
function knownId(el){
 const data=el.dataset;
 const native=data.postId||data.post_id||data.wallPostId||el.id||'';
 const id=native.match(/^(?:post_?|wall)?(-\d+_\d+)$/)?.[1];
 if(id||!mobile||!el.matches(article))return id||'';
 const inner=el.querySelector('[data-testid="post"][data-post-id][data-post-nesting-lvl="0"],[data-testid="post"][data-post-id]:not([data-post-nesting-lvl])');
 return inner?.dataset.postId?.match(/^-\d+_\d+$/)?.[0]||''
}


function identify(c){
 if(!c.isConnected||c.closest(commentsArea)||(!c.matches('article,[role=article],[data-post-id],[data-wall-post-id],[id^="post-"]')&&c.querySelector('article,[role=article]')))return null;
 const native=knownId(c);
 if(native&&(enriching?!needsDetails(rows.get(native)):seen.has(native))){indexed.set(c,native);return null}
 if(!visible(c))return null;
 const all=selector=>Array.from(c.querySelectorAll(selector)).filter(visible);
 const anchors=all('a[href]');
 const id=native||anchors.map(postIdentity).find(Boolean);
 if(!id)return null;
 indexed.set(c,id);
 if(enriching?!needsDetails(rows.get(id)):seen.has(id))return null;
 const a=anchors.find(a=>postLink(a,id));
 const firstReply=anchors.find(x=>/[?&](reply|thread)=/.test(x.href));
 let boundary=firstReply;
 if(boundary)while(boundary.parentElement&&boundary.parentElement!==c&&!boundary.parentElement.contains(a)&&!boundary.parentElement.querySelector(bodies)&&boundary.parentElement.innerText.length<Math.max(150,c.innerText.length*.55))boundary=boundary.parentElement;
 const afterReply=e=>boundary&&(boundary.contains(e)||Boolean(boundary.compareDocumentPosition(e)&Node.DOCUMENT_POSITION_FOLLOWING));
 return {c,id,all,afterReply}
}
function needsDetails(row){return row&&(row.date_utc==null||row.views==null)}
async function scan(run){
 const useBatch=!enriching&&opt.mode==='fast'&&!opt.from&&!opt.to;
 while(pending.size&&run===generation&&!document.hidden&&location.pathname===base&&!currentFeedLimit()){
 const group=[],ids=new Set();
 const cap=useBatch?Math.min(8,opt.limit-rows.size):1;
 if(cap<1&&!enriching)return;
 let checked=0;
 for(const c of pending){
 pending.delete(c);
 const item=identify(c);
 if(item&&!ids.has(item.id)){ids.add(item.id);group.push(item)}
 if(group.length>=cap||++checked>=48)break
 }
 if(useBatch)await Promise.all(group.map(({c,afterReply})=>expandPost(c,run,afterReply)));
 for(const item of group){
 if(run!==generation||document.hidden||location.pathname!==base||currentFeedLimit()){
 if(run===generation&&item.c.isConnected)registerCard(item.c);
 continue
 }
 if(!item.c.isConnected)continue;
 await collectPost(item,run,useBatch);
 if(!enriching&&rows.size>=opt.limit)return
 }
 if(group.length||pending.size)await sleep(0)
 }
}
async function collectPost({c,id,all,afterReply},run,alreadyExpanded){
 const box=enclosingBox(c,id);
 const footer=footerFor(box,id);
 let memo;
 const readMetrics=()=>memo??=metrics(box,afterReply);
 const stamp=await publication(id,s=>[...box.querySelectorAll(s)].filter(e=>(visible(e)||e.matches('time[datetime]'))&&!afterReply(e)),run,footer,readMetrics);
 if(run!==generation||location.pathname!==base||document.hidden){if(run===generation&&c.isConnected)registerCard(c);return}
 if(enriching){
 const row=rows.get(id);
 if(!row)return;
 const next={...row};
 if(!row.date_utc&&stamp.d)Object.assign(next,{
 date_utc:stamp.d.toISOString(),date_local:day(stamp.d)+' '+stamp.d.toTimeString().slice(0,5),
 date_source:stamp.source,date_display:stamp.raw,year_inferred:stamp.year_inferred,date_estimate_local:null
 });
 if(next.views==null){const value=stamp.views??readMetrics().views?.n;if(value!=null){next.views=value;next.views_display=stamp.views_display||readMetrics().views?.raw||''}}
 if(next.date_utc!==row.date_utc||next.views!==row.views){recordRow(id,next);sample=next;updated++;if(performance.now()-lastPaint>330)status('Уточняю метрики…')}
 return
 }
 const d=stamp.d,raw=stamp.raw||stamp.label||'',approx=d?null:estimate(stamp.label||'')||compactDate(stamp.label||''),filterDate=d||approx;
 seen.add(id);
 if((opt.from||opt.to)&&(!filterDate||day(filterDate)<opt.from||(opt.to&&day(filterDate)>opt.to)))return;
 if(!alreadyExpanded)await expandPost(c,run,afterReply);
 if(run!==generation||!c.isConnected||document.hidden){seen.delete(id);if(run===generation&&c.isConnected)registerCard(c);return}
 let {text,source,clipped}=readPostText(c,id,afterReply,stamp);
 if(!text&&!rows.has(id))empty.add(id);else empty.delete(id);
 if(opt.words.length&&!opt.words.some(w=>text.toLowerCase().includes(w)))return;
 const stats=readMetrics();
 const links=[...new Set(all('a[href]').filter(x=>!afterReply(x)&&!x.closest(commentsArea)&&!x.href.includes("/blog/verification")).map(x=>{const u=new URL(x.href);u.searchParams.delete('trackcode');return u.href}).filter(x=>/^https?:/.test(x)&&postIdentity({href:x})!==id))];
 text=globalThis.completeWallLinks(text,links);
 const photos=links.filter(x=>/photo-?\d+_\d+/.test(x)),videos=links.filter(x=>/(video|clip)-?\d+_\d+/.test(x));
 if(!text&&!photos.length&&!videos.length&&!footer)return;
 const r={text_source:text?source:(photos.length||videos.length?'media':'metadata'),id:+id.split('_')[1],owner_id:+id.split('_')[0],url:'https://vk.com/wall'+id,date_utc:d?.toISOString()||null,date_display:raw,date_local:d?day(d)+' '+d.toTimeString().slice(0,5):null,time_zone:browserZone,date_source:stamp.source||(approx?'relative_estimate':'unknown'),year_inferred:stamp.year_inferred??null,date_label:stamp.label||'',text,possibly_truncated:clipped||!!expandControl(c,afterReply)||/(?:…|\.\.\.)\s*$/.test(text)||text.length>32767,date_estimate_local:approx?day(approx)+' '+approx.toTimeString().slice(0,5):null,views_display:(stats.views&&!stats.views.abbreviated?stats.views.raw:stamp.views_display||stats.views?.raw)||'',views:(stats.views&&!stats.views.abbreviated?stats.views.n:stamp.views??stats.views?.n)??null,likes:footerValue(footer?.like)??stats.likes?.n??null,reactions_by_type:stats.breakdown,reposts:footerValue(footer?.share)??stats.reposts?.n??null,comments:footerValue(footer?.comment)??stats.comments?.n??null,photos,videos,links};
 const prev=rows.get(id);
 if(!prev||(!prev.text&&text)||(source==='post'&&prev.text_source==='visible_lines')||(prev.text_source===r.text_source&&text.length>=prev.text.length)){
 if(prev?.date_utc&&!r.date_utc)for(const k of ['date_utc','date_local','date_display','date_source','year_inferred'])r[k]=prev[k];
 if(r.date_utc)r.date_estimate_local=null;
 if(prev)for(const k of ['views','likes','reposts','comments','views_display'])r[k]??=prev[k];
 recordRow(id,r);sample=r;
 attachments.remember(id,globalThis.vkAttachments.readHints(c,e=>afterReply(e)||!!e.closest(commentsArea)));
 attachments.changed();
 if(performance.now()-lastPaint>330)status('Сбор идёт…')
 }
}
const fields=[
 ['Текст без признаков обрыва',r=>r.text&&!r.possibly_truncated],
 ['Дата и время',r=>r.date_utc],['Просмотры',r=>r.views!=null],['Реакции',r=>r.likes!=null],
 ['Комментарии',r=>r.comments!=null],['Репосты',r=>r.reposts!=null]
];
const totals=fields.map(()=>0);
let partial=0,lastPaint=0,lastSample=null;
const counters=fields.map(()=>{
 const el=document.createElement('span');$('#coverage').append(el);return el
});
function recordRow(id,row){
 const old=rows.get(id);
 fields.forEach(([,has],i)=>totals[i]+=Number(!!has(row))-Number(!!old&&!!has(old)));
 partial+=Number(!!row.possibly_truncated)-Number(!!old?.possibly_truncated);
 rows.set(id,row)
}
function status(msg){
 lastPaint=performance.now();
 const bar=$('progress');
 bar.hidden=!running&&!Number.isFinite(opt?.limit);
 if(Number.isFinite(opt?.limit)){bar.max=opt.limit;bar.value=rows.size}
 else bar.removeAttribute('value');
 const total=rows.size;
 $('#activity').textContent=(msg||'Сбор начнётся с текущего места на стене.')+
 '\nСобрано '+total+' из '+seen.size+' найденных'+
 (partial?'\nВозможен обрыв текста у '+partial+' записей.':'')+
 (warning?'\n'+warning:'');
 const coverage=$('#coverage');
 coverage.hidden=!total;
 fields.forEach(([label],i)=>{const value=label+' '+totals[i]+'/'+total;if(counters[i].textContent!==value)counters[i].textContent=value});
 $('#preview').hidden=!sample;
 if(lastSample!==sample){lastSample=sample;
 $('output').textContent=sample?[
 sample.date_local||(sample.date_display?sample.date_display:'Точное время неизвестно'),
 'Просмотры '+(sample.views??'—')+' · Реакции '+(sample.likes??'—'),
 'Комментарии '+(sample.comments??'—')+' · Репосты '+(sample.reposts??'—'),
 '',sample.text||'[Нет текста]',sample.url].join('\n'):''}
 $('#save').disabled=!total;
 $('#clear').disabled=running||!seen.size||attachments.running;
 if(!$('#attachments').open)$('#mediaPrepare').disabled=running||!total;
 else attachments.refresh();
 const enrich=$('#enrich');enrich.hidden=!total||totals[1]===total&&totals[2]===total;enrich.disabled=running
}
function stop(msg){
 generation++;running=false;enriching=false;clearTimeout(timer);timer=null;stopIndex();
 void message('finish');host.style.pointerEvents='';
 $('#allPosts').disabled=$('#limit').disabled=$('#mode').disabled=false;
 $('#stop').disabled=true;$('#go').disabled=false;
 $('#go').textContent=seen.size?'Продолжить':'Начать сбор';
 status(msg)
}
function schedule(run,delay){
 if(!running||run!==generation)return;
 clearTimeout(timer);
 timer=setTimeout(()=>{timer=null;step(run)},delay)
}
window.addEventListener('pagehide',()=>{if(running)stop('Сбор остановлен.')});
document.addEventListener('visibilitychange',()=>{
 if(!running)return;
 if(document.hidden){
 clearTimeout(timer);timer=null;idleSince=0;lastNudge=0;
 void message('finish');status('Сбор на паузе. Вернитесь на вкладку VK.')
 }else schedule(generation,0)
});
async function step(run){
 if(!running||run!==generation||document.hidden)return;
 if(busy){schedule(run,80);return}
 busy=true;
 let delay=160;
 try{
 if(location.pathname!==base){stop('Страница изменилась. Сохраните результат.');return}
 if(ratePause(run))return;
 await scan(run);
 if(run!==generation||document.hidden)return;
 if(ratePause(run))return;
 if(enriching){stop('Уточнено записей: '+updated+'. Проверены сохранённые записи, карточки которых ещё на странице.');return}
 if(!rows.size&&seen.size>=3&&empty.size===seen.size){stop('Текст не найден. Проверьте, что открыта стена сообщества.');return}
 if(rows.size>=opt.limit){stop('Достигнут лимит.');return}
 const scroll=scrollInfo();
 const pos=[Math.round(scroll.top),scroll.height,seen.size].join('/');
 const now=performance.now();
 if(pos!==last){last=pos;idleSince=0;lastNudge=0}
 else if(!idleSince)idleSince=now;
 const waiting=idleSince?now-idleSince:0;
 const idleLimit=opt.mode==='fast'?12000:30000;
 if(waiting>=idleLimit){stop(seen.size?'Новых записей нет '+(idleLimit/1000)+' с. Скачайте результат или продолжите сбор.':'Записи не распознаны. Проверьте, что открыта стена группы.');return}
 if(waiting>=Math.max(4800,edgeGap()+1000)&&!lastNudge&&Date.now()>=edgeScrollAt){
 lastNudge++;moveWall(-250);await sleep(260);
 if(run!==generation||document.hidden||ratePause(run))return
 }
 status(waiting?'Жду загрузки записей…':'Сбор идёт…');
 if(!waiting||scroll.top+scroll.viewport<scroll.height-2)pacedScroll();
 delay=waiting?500:opt.mode==='fast'?130:210
 }catch(e){if(run===generation)stop('Сбор остановлен. '+e.message)}
 finally{busy=false;if(!document.hidden&&!timer)schedule(run,delay)}
}
$('#go').onclick=()=>{
 const next={mode:$('#mode').value,from:$('#from').value,to:$('#to').value,limit:$('#allPosts').checked?Infinity:Number($('#limit').value),words:$('#words').value.toLowerCase().split(',').map(x=>x.trim()).filter(Boolean)};
 if((next.limit!==Infinity&&!Number.isSafeInteger(next.limit))||next.limit<1||next.to&&next.from>next.to)return status('Проверьте даты и лимит.');
 if(seen.size&&(base!==location.pathname||next.from!==opt.from||next.to!==opt.to||String(next.words)!==String(opt.words)))return status('Сохраните и очистите результаты перед сменой стены или фильтров.');
 generation++;warning='';nativeBlocked=false;
 if(next.mode==='exact')void message('begin');
 $('#allPosts').disabled=$('#limit').disabled=$('#mode').disabled=true;
 if(rows.size>=next.limit){stop('Уже собрано столько записей. Увеличьте лимит или выберите все записи.');return}
 opt=next;base=location.pathname;idleSince=lastNudge=0;last='';running=true;
 $('#go').disabled=true;$('#clear').disabled=true;$('#stop').disabled=false;
 startIndex();schedule(generation,0)
};
$('#mode').onchange=()=>{
 $('#modeHint').textContent=$('#mode').value==='fast'
 ?'Собирает текст и видимые цифры без ожидания подсказок.'
 :'Читает всплывающие подсказки, когда дата или просмотры не найдены. Медленнее.';
};
$('#enrich').onclick=()=>{
 if(running||!rows.size)return;
 if(base!==location.pathname){status('Вернитесь на страницу, с которой собраны публикации.');return}
 generation++;enriching=true;updated=0;warning='';nativeBlocked=false;running=true;
 void message('begin');
 $('#allPosts').disabled=$('#limit').disabled=$('#mode').disabled=true;
 $('#go').disabled=$('#clear').disabled=true;$('#stop').disabled=false;
 status('Уточняю даты и просмотры на загруженных карточках…');
 startIndex();schedule(generation,0)
};
$('#stop').onclick=()=>stop('Приостановлено.');
$('#hide').onclick=()=>{stop('Приостановлено.');host.hidden=true};
$('#attachments').ontoggle=()=>{if($('#attachments').open)attachments.refresh()};
$('#clear').onclick=()=>{
 if(attachments.running)return;
 if(rows.size&&!confirm('Удалить собранные записи из памяти вкладки?'))return;
 sample=null;empty.clear();rows.clear();seen.clear();totals.fill(0);partial=0;attachments.clear();stop('Результаты очищены.')
};
status();
$('#save').onclick=()=>{try{const fmt=$('#format').value,a=document.createElement('a');a.href=URL.createObjectURL(globalThis.wallFile([...rows.values()],fmt));a.download='VK_'+day(new Date())+'_'+rows.size+'.'+fmt;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),60000)}catch(e){status('Ошибка сохранения. '+e.message)}};
})();

