(() => {
'use strict';
const folders = {photo:'Фото',video:'Видео',other:'Другие вложения'};
const labels = {photo:'Скачать фото',video:'Скачать видео',other:'Скачать другие файлы',all:'Скачать всё доступное'};
const extensions = {
 photo:'jpg jpeg png webp avif gif bmp heic',
 video:'mp4 webm mov m4v mkv avi ogv',
 other:'pdf doc docx odt rtf txt csv xls xlsx ods ppt pptx odp zip rar 7z mp3 m4a ogg wav flac opus aac epub fb2 djvu'
};
function safeUrl(value, base) {
 if(typeof value!=='string'||!value.trim())return '';
 try {
 const url = new URL(value, base);
 if (url.protocol !== 'https:' || url.username || url.password) return '';
 url.hash = '';
 return url.href;
 } catch {return ''}
}
function kindFor(ext) {
 return Object.keys(extensions).find(kind => extensions[kind].split(' ').includes(ext)) || '';
}
function extFor(value) {
 try {return decodeURIComponent(new URL(value).pathname).match(/\.([a-z0-9]{2,5})$/i)?.[1].toLowerCase() || ''}
 catch {return ''}
}
function viewer(value) {
 try {
 const url = new URL(value);
 if (!/(^|\.)(vk\.com|vk\.ru|vkvideo\.ru|vkvideo\.com)$/i.test(url.hostname)) return null;
 const all = [url.searchParams.get('z'),url.searchParams.get('w'),url.pathname];
 for (const route of all) {
 const match = route?.match(/(?:^|\/)(photo|video|clip|doc|audio)(-?\d+_\d+)(?=$|[/?&#])/i);
 if (match) return {kind:({photo:'photo',video:'video',clip:'video',doc:'other',audio:'other'})[match[1].toLowerCase()],key:(match[1]+match[2]).toLowerCase()};
 }
 } catch {}
 return null;
}
const avatar = 'header,nav,[class*="avatar" i],[class*="emoji" i],[class*="stickerpicker" i],[class*="PostHeader" i]';
const stream = /\.(m3u8|mpd|m4s|ts)(?:[?#]|$)/i;
const mimeExtensions = {'image/jpeg':'jpg','image/png':'png','image/webp':'webp','image/avif':'avif','image/gif':'gif','video/mp4':'mp4','video/webm':'webm','audio/mpeg':'mp3','audio/ogg':'ogg','audio/mp4':'m4a'};
function readHints(card, skip) {
 const hits = [];
 const base = document.baseURI;
 const elements = card.querySelectorAll('img, video, audio, [style*="background-image"]');
 for (const node of elements) {
 if (skip(node) || node.closest(avatar)) continue;
 const page = safeUrl(node.closest('a[href]')?.href,base);
 const target = viewer(page);
 if (node.matches('img')) {
 if (target && target.kind !== 'photo' || node.closest('video,[class*="VideoCover" i],[class*="ClipCover" i],[class*="VideoPreview" i]')) continue;
 if (!target && (Math.max(node.width,node.height,node.naturalWidth,node.naturalHeight)<140 || page)) continue;
 const sizes = (node.getAttribute('srcset')||'').split(/,\s+/)
 .map(part=>part.trim().split(/\s+/)).sort((a,b)=>parseFloat(b[1]||1)-parseFloat(a[1]||1));
 const raw = node.getAttribute('data-original')||sizes[0]?.[0]||node.currentSrc||node.src||node.getAttribute('data-src');
 const url = safeUrl(raw,base);
 if (url) hits.push({kind:'photo',url,ext:extFor(url)||'jpg',page});
 } else if (node.matches('video,audio')) {
 const kind = node.localName === 'video' ? 'video' : 'other';
 const sources = [...node.querySelectorAll('source[src]')];
 const choices = [[node.currentSrc,node.getAttribute('type')],...sources.map(e=>[e.src,e.type]),[node.src,node.getAttribute('type')]];
 for (const [raw,type] of choices) {
 if (!raw) continue;
 const url = safeUrl(raw,base);
 if (!url || stream.test(url) || /(?:mpegurl|dash\+xml)/i.test(type||'')) continue;
 const ext = kindFor(extFor(url))===kind ? extFor(url) : mimeExtensions[type?.split(';')[0]]||(kind==='video'?'mp4':'mp3');
 hits.push({kind,url,ext,page:target?.kind===kind?page:''});break;
 }
 } else if (target?.kind === 'photo' && !node.querySelector('img')) {
 const raw = node.style.backgroundImage.match(/url\(["']?([^"')]+)["']?\)/)?.[1];
 const url = raw && safeUrl(raw,base);
 if (url) hits.push({kind:'photo',url,ext:extFor(url)||'jpg',page});
 }
 }
 return hits;
}
function listFor(row,hints){
 const files=new Map(), pages=new Map();
 for(const raw of [...(row.photos||[]),...(row.videos||[]),...(row.links||[])]){
 const url=safeUrl(raw);
 if(!url)continue;
 const parsed=viewer(url);
 if(parsed){if(!pages.has(parsed.key))pages.set(parsed.key,{page:url,kind:parsed.kind});continue}
 const ext=extFor(url),kind=kindFor(ext);
 if(kind)files.set(url,{kind,url,ext,page:''})
 }
 for(const entry of hints||[]){
 if(kindFor(entry.ext)!==entry.kind)continue;
 const existing=files.get(entry.url);
 files.set(entry.url,{...existing,...entry,page:entry.page||existing?.page||''})
 }
 for(const kind of ['video','other']){
 const singlePage=[...pages.values()].filter(p=>p.kind===kind);
 const unpaired=[...files.values()].filter(p=>p.kind===kind&&!p.page);
 if(singlePage.length===1&&unpaired.length===1)unpaired[0].page=singlePage[0].page
 }
 const matched=new Set([...files.values()].map(file=>viewer(file.page)?.key).filter(Boolean));
 const items=[...files.values(),...[...pages].filter(([key])=>!matched.has(key)).map(([,item])=>({...item,url:''}))];
 const id=row.owner_id+'_'+row.id;
 return items.map((item,index)=>({...item,id,index:index+1}));
}
function setup(root,{send,rows,rescan,canRescan}){
 const $=sel=>root.querySelector(sel);
 const buttons=[...root.querySelectorAll('[data-media]')];
 const hints=new Map(),done=new Map(),active=new Map();
 let list=[],running=false,aborted=false,built=false,dirty=false;
 const key=item=>[item.id,item.kind,item.url||item.page].join('|');
 function remember(id,items){
 if(!items.length)return;
 const saved=hints.get(id)||new Map();
 for(const item of items)saved.set(item.kind+'|'+item.url,item);
 hints.set(id,saved);dirty=true
 }
 function refresh(){
 const pending=list.filter(item=>item.url&&!done.get(key(item))?.ok);
 for(const button of buttons){
 const kind=button.dataset.media;
 const count=pending.filter(item=>kind==='all'||kind===item.kind).length;
 button.textContent=labels[kind]+' · '+count;
 button.disabled=running||!count;
 }
 const unavailable=list.filter(x=>!x.url).length;
 $('#mediaSummary').textContent=built?(list.length?pending.length+' к загрузке · '+unavailable+' без прямой ссылки':'В выбранных публикациях вложения не найдены.'):'Подготовьте список после сбора публикаций.';
 if(built&&dirty)$('#mediaSummary').textContent+=' Чтобы включить новые записи, обновите список.';
 $('#mediaPrepare').disabled=running||!canRescan()||!rows.size;
 $('#mediaReport').disabled=!list.length||running;
 $('#mediaStop').hidden=!running
 }
 function prepare(){
 if(!canRescan()||running)return;
 rescan(remember);
 list=[...rows.values()].flatMap(r=>listFor(r,hints.get(r.owner_id+'_'+r.id)?.values()));
 built=true;dirty=false;refresh();
 $('#mediaStatus').textContent='';
 }
 async function one(item){
 const {url,id,kind,ext,index}=item;
 const start=await send('attachmentStart',{url,id,kind,ext,index});
 if(!start?.ok)throw Error(start?.error||'Chrome не начал загрузку');
 const job={url,downloadId:start.downloadId};
 active.set(key(item),job);
 try{
 for(;;){
 if(aborted)await send('attachmentCancel',job);
 const result=await send('attachmentState',job);
 if(!result?.ok)throw Error(result?.error||'Состояние загрузки недоступно');
 if(result.state==='complete'){done.set(key(item),{ok:true,status:'Скачано',file:result.file});return}
 if(result.state==='interrupted')throw Error(aborted?'Остановлено':result.error||'Загрузка прервана');
 await new Promise(resolve=>setTimeout(resolve,650));
 }
 }finally{active.delete(key(item))}
 }
 async function start(kind){
 if(running)return;
 const jobs=list.filter(x=>x.url&&(kind==='all'||x.kind===kind)&&!done.get(key(x))?.ok);
 running=true;aborted=false;refresh();
 let cursor=0,saved=0,failed=0;
 const progress=()=>{$('#mediaStatus').textContent='Скачано '+saved+' из '+jobs.length+' · с ошибкой '+failed};
 async function worker(){
 while(!aborted&&cursor<jobs.length){
 const item=jobs[cursor++];
 try{await one(item);saved++}catch(e){failed++;done.set(key(item),{ok:false,status:e.message})}
 progress()
 }
 }
 progress();
 try{await Promise.all([worker(),worker()])}
 finally{running=false;refresh();$('#mediaStatus').textContent+=aborted?' · остановлено':' · завершено'}
 }
 for(const b of buttons)b.onclick=()=>start(b.dataset.media);
 $('#mediaPrepare').onclick=prepare;
 $('#mediaStop').onclick=()=>{
 aborted=true;
 for(const job of active.values())void send('attachmentCancel',job);
 };
 $('#mediaReport').onclick=()=>{
 const report=list.map(x=>{
 const result=done.get(key(x));
 return {post:'https://vk.com/wall'+x.id,type:folders[x.kind],status:result?.status||(x.url?'Готово к скачиванию':'Нет прямой ссылки'),file:result?.file||'',page:x.page||'',source:result?.ok?'':x.url};
 });
 if(!report.length)return;
 const a=document.createElement('a');a.href=URL.createObjectURL(globalThis.wallFile(report,'csv'));a.download='VK_вложения.csv';a.click();
 setTimeout(()=>URL.revokeObjectURL(a.href),60000);
 };
 refresh();
 return {remember,refresh,get running(){return running},changed(){if(built)dirty=true},clear(){
 hints.clear();done.clear();list=[];built=false;dirty=false;
 $('#mediaStatus').textContent='';refresh()
 }};
}
globalThis.vkAttachments={folders,safeUrl,kindFor,readHints,listFor,setup};
})();

