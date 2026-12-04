(()=>{
const enc=s=>new TextEncoder().encode(s);
function zip(files){
 const data=[],index=[];let offset=0;
 function header(n,...fields){let a=new Uint8Array(n),v=new DataView(a.buffer);
 for(const [i,x,size] of fields)v[size===2?'setUint16':'setUint32'](i,x,true);return a}
 for(const [name,xml] of Object.entries(files)){
 const b=enc(xml),p=enc(name);let c=-1;
 for(const x of b){c^=x;for(let j=0;j<8;j++)c=(c>>>1)^((c&1)?0xedb88320:0)}
 const h=header(30,[0,0x04034b50],[4,20,2],[12,33,2],[14,~c],[18,b.length],[22,b.length],[26,p.length,2]);
 const k=header(46,[0,0x02014b50],[4,20,2],[42,offset]);k.set(h.slice(4),6);
 data.push(h,p,b);index.push(k,p);offset+=30+p.length+b.length
 }
 const n=index.length/2;
 return new Blob([...data,...index,header(22,[0,0x06054b50],[8,n,2],[10,n,2],[12,index.reduce((s,x)=>s+x.length,0)],[16,offset])],{type:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'})
}
const esc=s=>String(s).replace(/[\x00-\x08\x0b\x0c\x0e-\x1f\ufffe\uffff]/g,'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;');
globalThis.completeWallLinks=(text,links)=>{
 const urls=Array.isArray(links)?links:String(links||'').split(/\r?\n/);
 return String(text||'').replace(/(?:https?:\/\/)?(?:[\w-]+\.)+[a-z]{2,}\/[^\s<>"«»]*?(?:\.\.\.|…)(?=\s|$|[),;!?»])/gi,short=>{
 const prefix=short.replace(/(?:\.\.\.|…)$/,'').replace(/^https?:\/\//i,'');
 const matches=[...new Set(urls.filter(u=>/^https?:\/\//i.test(u)&&u.replace(/^https?:\/\//i,'').startsWith(prefix)))];
 return matches.length===1?matches[0]:short
 })
};
const internal=new Set(['date_source','year_inferred','date_label','possibly_truncated','date_estimate_local']);
globalThis.wallFile=(input,fmt)=>{
 const rows=input.map(r=>{
 const out=Object.fromEntries(Object.entries(r).filter(([k])=>!internal.has(k)));
 if('text' in out)out.text=globalThis.completeWallLinks(out.text,out.links);
 return out
 });
 if(fmt==='xlsx'&&rows.some(r=>String(r.text||'').length>32767))throw Error('Текст длиннее лимита ячейки Excel. Выберите JSON или CSV, чтобы сохранить его целиком.');
 if(fmt==='json')return new Blob([JSON.stringify(rows,null,2)],{type:'application/json'});
 const col=n=>n?col(Math.floor((n-1)/26))+String.fromCharCode(65+(n-1)%26):'';
 const keys=Object.keys(rows[0]),table=[keys,...rows.map(r=>keys.map(k=>Array.isArray(r[k])?r[k].join('\n'):r[k]&&typeof r[k]==='object'?JSON.stringify(r[k]):r[k]??''))];
 if(fmt==='csv')return new Blob(['\ufeff',table.map(row=>row.map(x=>'"'+(typeof x==='string'&&/^\s*[=+@-]/.test(x)?"'":"")+String(x).replaceAll('"','""')+'"').join(';')).join('\r\n')],{type:'text/csv;charset=utf-8'});
 const ns='http://schemas.openxmlformats.org/',rel=ns+'officeDocument/2006/relationships';
 const link=(type,target)=>'<Relationships xmlns="'+ns+'package/2006/relationships"><Relationship Id="r1" Type="'+rel+'/'+type+'" Target="'+target+'"/></Relationships>';
 const widths=keys.map((k,i)=>'<col min="'+(i+1)+'" max="'+(i+1)+'" width="'+(k==='text'?90:['url','links','videos','photos'].includes(k)?42:21)+'" customWidth="1"/>').join('');
 const body=table.map(row=>'<row>'+row.map(x=>typeof x==='number'?'<c><v>'+x+'</v></c>':'<c t="inlineStr"><is><t xml:space="preserve">'+esc(String(x).slice(0,32767))+'</t></is></c>').join('')+'</row>').join('');
 return zip({'[Content_Types].xml':'<Types xmlns="'+ns+'package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/></Types>',
 '_rels/.rels':link('officeDocument','xl/workbook.xml'),'xl/_rels/workbook.xml.rels':link('worksheet','worksheets/sheet1.xml'),
 'xl/workbook.xml':'<workbook xmlns="'+ns+'spreadsheetml/2006/main" xmlns:r="'+rel+'"><sheets><sheet name="VK" sheetId="1" r:id="r1"/></sheets></workbook>',
 'xl/worksheets/sheet1.xml':'<worksheet xmlns="'+ns+'spreadsheetml/2006/main"><sheetViews><sheetView workbookViewId="0"><pane ySplit="1" topLeftCell="A2" state="frozen"/></sheetView></sheetViews><cols>'+widths+'</cols><sheetData>'+body+'</sheetData><autoFilter ref="A1:'+col(keys.length)+table.length+'"/></worksheet>'})
}
})();
