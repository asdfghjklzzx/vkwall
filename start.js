importScripts('attachments.js');
chrome.action.onClicked.addListener(async tab=>{
 try {
 if(!vk(tab.url)) throw Error();
 await chrome.scripting.executeScript({target:{tabId:tab.id},files:['export.js','attachments.js','panel.js']});
 await chrome.action.setBadgeText({tabId:tab.id,text:''});
 } catch {
 await chrome.action.setBadgeText({tabId:tab.id,text:'VK?'});
 await chrome.action.setTitle({tabId:tab.id,title:'Откройте стену VK на обычном или мобильном адресе'});
 }
});

// Only the injected top-frame panel may request a pointer move in its own VK tab.
const attached=new Map(),cancelled=new Set();
const vk=url=>/^https:\/\/(?:(?:www|m)\.)?vk\.(com|ru)\//i.test(url||'');
async function release(tabId){
 const state=attached.get(tabId);if(!state)return;
 attached.delete(tabId);clearTimeout(state.timeout);
 try{await chrome.debugger.detach({tabId})}catch{}
}
chrome.debugger.onDetach.addListener(({tabId},reason)=>{
 clearTimeout(attached.get(tabId)?.timeout);attached.delete(tabId);
 if(reason==='canceled_by_user')cancelled.add(tabId)
});
chrome.tabs.onRemoved.addListener(id=>{cancelled.delete(id);release(id)});
chrome.tabs.onUpdated.addListener((id,change)=>{if(change.status==='loading'||change.url)release(id)});
chrome.tabs.onActivated.addListener(({tabId})=>{for(const id of attached.keys())if(id!==tabId)release(id)});
chrome.runtime.onMessage.addListener((msg,sender,reply)=>{
 const tabId=sender.tab?.id;
 if(sender.id!==chrome.runtime.id||sender.frameId!==0||!Number.isInteger(tabId)||!vk(sender.url))return;
 async function handle(){
 if(['attachmentStart','attachmentCancel','attachmentState'].includes(msg.type))return handleAttachment(msg,tabId,sender.url);
 if(msg.type==='finish'){await release(tabId);return {ok:true}}
 if(msg.type==='begin'){cancelled.delete(tabId);return {ok:true}}
 if(msg.type!=='move'||![msg.x,msg.y].every(n=>Number.isFinite(n)&&n>=0&&n<32768))return {ok:false};
 const tab=await chrome.tabs.get(tabId);
 if(!tab.active||!vk(tab.url)||tab.url!==sender.url)return {ok:false,error:'Оставьте вкладку VK активной.'};
 if(cancelled.has(tabId))return {ok:false,error:'Автонаведение отключено в Chrome. Для повторной попытки перезапустите сбор.'};
 if(!attached.has(tabId)){
 await chrome.debugger.attach({tabId},'1.3');attached.set(tabId,{});
 }
 const state=attached.get(tabId);clearTimeout(state.timeout);
 state.timeout=setTimeout(()=>release(tabId),15000);
 const current=await chrome.tabs.get(tabId);
 if(!current.active||current.url!==sender.url){await release(tabId);return {ok:false}}
 await chrome.debugger.sendCommand({tabId},'Input.dispatchMouseEvent',{type:'mouseMoved',x:msg.x,y:msg.y,button:'none',buttons:0,pointerType:'mouse'});
 return {ok:true}
 }
 handle().then(reply,async e=>{if(msg.type==='move')await release(tabId);reply({ok:false,error:String(e.message||e)})});
 return true
});



async function handleAttachment(msg,tabId,currentUrl){
 const {folders,safeUrl,kindFor}=globalThis.vkAttachments;
 if(!safeUrl(msg.url)||safeUrl(msg.url)!==msg.url)throw Error('Недопустимый адрес файла');
 if(msg.type==='attachmentStart'){
 const {url,id,kind,ext,index}=msg;
 const tab=await chrome.tabs.get(tabId);
 if(tab.url!==currentUrl||!vk(tab.url))throw Error('Страница VK изменилась');
 if(typeof id!=='string'||!/^-\d+_\d+$/.test(id)||!Number.isSafeInteger(index)||index<1||!Object.hasOwn(folders,kind)||kindFor(ext)!==kind)throw Error('Недопустимое имя файла');
 const filename='VK/'+id.split('_')[0]+'/'+folders[kind]+'/wall'+id+'_'+String(index).padStart(3,'0')+'.'+ext;
 const downloadId=await chrome.downloads.download({url,filename,saveAs:false,conflictAction:'uniquify'});
 return {ok:true,downloadId};
 }
 if(!Number.isInteger(msg.downloadId))throw Error('Неизвестная загрузка');
 const [item]=await chrome.downloads.search({id:msg.downloadId});
 if(!item||item.byExtensionId!==chrome.runtime.id||item.url!==msg.url)throw Error('Загрузка не принадлежит этому расширению');
 if(msg.type==='attachmentCancel'){
 if(item.state==='in_progress')await chrome.downloads.cancel(item.id);
 return {ok:true};
 }
 if(/^(text\/html|application\/xhtml\+xml|application\/(?:vnd\.apple\.mpegurl|x-mpegurl|dash\+xml))/i.test(item.mime||'')){
 if(item.state==='in_progress')await chrome.downloads.cancel(item.id);
 throw Error('По адресу VK ответил страницей или плейлистом');
 }
 if(item.state==='complete'&&item.fileSize===0)throw Error('Получен пустой файл');
 return {ok:true,state:item.state,error:item.error||'',file:(item.filename||'').split(/[\\/]/).slice(-4).join('/')};
}

