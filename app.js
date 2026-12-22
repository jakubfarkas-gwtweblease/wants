'use strict';
const $=(s,p=document)=>p.querySelector(s), $$=(s,p=document)=>Array.from(p.querySelectorAll(s));
const esc=x=>String(x??'').replace(/[<>&"']/g,t=>({'<':'&lt;','>':'&gt;','&':'&amp;','"':'&quot;',"'":'&#39;'}[t]));
const svg=(name,size=20)=>`<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${icons[name]||icons.Star}</svg>`;
const btn=(a,html,cl='',label='',attrs='')=>`<button type="button" class="${cl}" data-a="${esc(a)}" ${label?`aria-label="${esc(label)}" title="${esc(label)}"`:''} ${attrs}>${html}</button>`;
const ib=(a,i,label,cl='',size=20)=>btn(a,svg(i,size),'icon '+cl,label);
const uid=()=>crypto.randomUUID?.()||Array.from(crypto.getRandomValues(new Uint32Array(4))).join('-');
const pad=n=>String(n).padStart(2,'0');
function day(d=new Date()){return `${d.getFullYear()}-${pad(d.getMonth()+1)}-${pad(d.getDate())}`}
const cal=s=>new Date(s+'T12:00:00');
const shift=(s,n)=>{let d=cal(s);d.setDate(d.getDate()+n);return day(d)};
const nice=(s,full=false)=>s?(typeof s==='number'?new Date(s):cal(s)).toLocaleDateString('en-GB',{day:'numeric',month:'short',...(full?{year:'numeric'}:{})}):'';
const when=t=>t?nice(t,true)+' · '+new Date(t).toLocaleTimeString('en-GB',{hour:'2-digit',minute:'2-digit'}):'';
const range=(n,cb)=>Array.from({length:n},(_,i)=>cb(i));
const count=(n,a,b=a+'s')=>n+' '+(n===1?a:b);
const currencies=['EUR','USD','GBP','CZK','CHF','PLN','JPY','CAD','AUD','THB','HUF','DKK','NOK','SEK','AED','NZD','SGD','INR','ILS','CNY','HKD'];
const priced=n=>n!==''&&n!=null;
const money=(n,c='EUR')=>priced(n)?new Intl.NumberFormat('en-IE',{style:'currency',currency:c,minimumFractionDigits:n%1?2:0,maximumFractionDigits:2}).format(n):'';
const sum=(list,fn)=>list.reduce((v,r)=>v+Math.round((Number(fn(r))||0)*100),0)/100;
function totals(list,fn=x=>x.price){let by=[...new Set(list.filter(x=>priced(fn(x))).map(x=>x.cur))];return by.map(c=>money(sum(list.filter(x=>x.cur===c),fn),c)).join(' + ')}
function url(s){try{let v=String(s).trim();if(!v)return '';if(!v.includes('://')){if(!/^[^\s/:]+\.[^\s/:]+/.test(v))return '';v='https://'+v;}let u=new URL(v);return /^https?:$/.test(u.protocol)&&!u.username&&!u.password?u.href:''}catch{return ''}}
const colors=['blue','orange','pink','green','purple','yellow','teal','red','grey'];
const catIcons='Headphones Plane House Shirt Gift Camera Dumbbell Utensils BookOpen Music Watch Monitor Tent Car Heart Gamepad2 Laptop Coffee Bike Star ShoppingBag Compass Sparkles Palette PawPrint Leaf Tag'.split(' ');
// Default categories are referenced by stable ID, just like gift recipients.
const categories=[['Tech','Headphones','blue'],['Travel','Plane','teal'],['Lifestyle','Camera','purple'],['Gifts','Gift','pink'],['Home','House','orange'],['Style','Shirt','yellow'],['Health','Dumbbell','green'],['Other','Tag','grey']];

const sections={tasks:['Tasks','SquareCheckBig'],wants:['Wants','Bookmark'],vault:['Vault','FolderClosed'],people:['People','Users'],insights:['Insights','ChartNoAxesCombined']};
let data,db,revision,channel,busy=false,stale=false;
let page='tasks',recipient='',period='Month',statsCur='',month=day().slice(0,7);
let selected=day(), lastDay=day(), expanded=true, prior='tasks',collapsed=new Set(),wf={},tf={},vf={};
function reset(section=''){
 if(!section||section==='wants'){wf={view:'All',cat:'',who:'',priority:'',sort:'Newest',fav:false,cur:'',max:'',min:'',group:'Theme'};collapsed.clear()}
 if(!section||section==='tasks')tf={view:'Day',list:'',priority:'',sort:'Due date'};
 if(!section||section==='vault')vf={folder:'',tag:'',fav:false,sort:'Newest'};
}
reset();
// The number remains attached to a want across edits, filters, exports and sorting.
// Old backups are upgraded in memory and use the same local database and record IDs.
function prepare(n){
 const wants=n.items.filter(x=>x.type==='want'),used=new Set();
 let next=Number.isSafeInteger(n.settings.nextSerial)&&n.settings.nextSerial>0&&n.settings.nextSerial<1e10?n.settings.nextSerial:1;
 for(const x of wants){
  if(Number.isSafeInteger(x.serial)&&x.serial>0&&x.serial<1e10&&!used.has(x.serial)){used.add(x.serial);next=Math.max(next,x.serial+1)}
  else x.serial=0
 }
 for(const x of wants)if(!x.serial)x.serial=next++;
 n.settings.nextSerial=next;
 return n
}
const serial=x=>'#'+pad(x.serial);
const dateTitle=d=>cal(d).toLocaleDateString('en-GB',{weekday:'long'})+' '+d.slice(8)+'.'+d.slice(5,7)+'.';
function go(p,who=''){
 closeAll();hideToast();
 if(p===page){reset(p);if(p==='tasks'){selected=day();expanded=true;collapsed.clear()}}
 if(p==='insights'&&page!=='insights')prior=page;
 if(recipient||who||page==='people')reset('wants');
 page=p;recipient=who;
 window.scrollTo(0,0);render();
}
function render(){
 if(recipient&&!person(recipient))recipient='';
 document.documentElement.dataset.page=page;
 const tasks=page==='tasks';
 const activeTab=page==='people'?'wants':page;
 const title=tasks?dateTitle(selected):recipient?'Gifts for '+person(recipient).name:sections[page][0];
 const tab=p=>btn('go:'+p,svg(sections[p][1],23)+'<span>'+sections[p][0]+'</span>',p===activeTab?'chosen':'','',p===activeTab?'aria-current="page"':'');
 let left=tasks?ib('today','CalendarDays','Go to today','glass',22):
  recipient||page==='people'||page==='insights'?ib('go:'+(recipient?'people':page==='people'?'wants':prior),'ChevronLeft','Back','glass',24):
  page==='wants'?ib('go:people','Users','People and gifts','glass',21):ib('settings','Settings','Settings','glass',21);
 const heading=tasks?btn('toggleCal',esc(title)+svg(expanded?'ChevronUp':'ChevronDown',16),'dateTitle',expanded?'Collapse to one week':'Expand to full month',`aria-expanded="${expanded}"`):esc(title);
 $('#top').innerHTML=`<div class="topbar">${left}<h1 aria-label="${esc(title)}">${heading}</h1>
 <div class="glass topActions">${ib('search','Search','Search','',21)}${ib('menu','Ellipsis','Quick menu','',23)}</div></div>`;
 const add={tasks:['new:task','Add task'],wants:['new:want',recipient||wf.view==='Gifts'?'Add gift':'Add want'],vault:['new:note','Add note'],people:['person','Add person'],insights:['quick','Add']}[page];
 $('#dock').innerHTML=`<div class="glass navBar">${tab('tasks')+tab('wants')+tab('vault')}</div>`+ib(add[0],'Plus',add[1],'quick',30);
 const main=$('#main');
 main.innerHTML=({tasks:tasksPage,wants:wishlist,people:peoplePage,vault:vaultPage,insights:insightsPage})[page]();
 if(sampleBtn())main.insertAdjacentHTML('beforeend',`<aside class="sampleNote">Sample data included ${sampleBtn()}</aside>`);
 document.title=page==='wants'?'Wants':title+' · Wants';
}
function menu(){
 sheet('Quick menu',
  (page==='tasks'?rowAction('jump','CalendarSearch','Jump to date')+rowAction('taskFilter','SlidersHorizontal','Task lists and filters'):'')+
  (recipient?rowAction('person:'+recipient,'Pencil','Edit person'):'')+
  (page!=='insights'?rowAction('go:insights','ChartNoAxesCombined','Insights & history'):'')+
  rowAction('go:people','Users','People & gifts')+rowAction('categories','Tags','Manage themes')+
  rowAction('export','Download','Export CSV')+rowAction('settings','Settings','Settings & backup'),null,null,'compact')
}

function blank(){return {schema:1,items:[],people:[],cats:categories.map(([name,icon,color],i)=>({id:'c'+i,name,icon,color})),settings:{mode:'Dark',cur:'EUR',budgets:{},layout:'List'}}}
function demo(){
 const base=blank(), now=Date.now(), ago=n=>now-n*86400000;
 base.people=[{id:'p1',name:'Mum',note:'',color:'pink',created:ago(21),sample:true},{id:'p2',name:'Leo',note:'',color:'blue',created:ago(19),sample:true}];
 const seed=[
 ['Silver headphones',549,0,'buy','',true,'https://www.apple.com/airpods-max/'],
 ['Amalfi Coast getaway',1200,1,'do','',false,'https://www.italia.it/en/campania/amalfi-coast'],
 ['Film camera',285,2,'buy','',false,''],
 ['Pink peonies',45,3,'buy','p1',true,''],
 ['Hike in the Alps','',1,'do','',false,''],
 ['Suede sneakers',125,5,'buy','p2',false,'']];
 base.items=seed.map(([title,price,c,kind,who,fav,link],i)=>({id:'w'+i,type:'want',title,price,cur:'EUR',cat:'c'+c,kind,who,fav,links:link?[link]:[],created:ago(2+i),priority:i===0?'High':'Normal',sample:true,notes:'',saved:i===1?350:''}));
 base.items.push({id:'w6',type:'want',title:'Travel journal',kind:'buy',cat:'c2',price:30,paid:24,cur:'EUR',sample:true,priority:'Normal',created:ago(12),done:ago(1),links:[]});
 const add=(id,type,title,fields)=>base.items.push({id,type,title,created:ago(8),sample:true,links:[],priority:'Normal',...fields});
 add('t4','task','Review the weekly plan',{list:'Work',due:day(),priority:'High',subs:[]});
 add('t0','task','Plan a weekend hike',{list:'Personal',due:day(),subs:[{name:'Pick a trail',done:true},{name:'Check the forecast',done:false}]});
 add('t5','task','Evening swim',{list:'Health',due:day(),repeat:'Weekly',subs:[]});
 add('t1','task','Order birthday flowers',{list:'Gifts',due:shift(day(),1),priority:'High',subs:[]});
 add('t6','task','Send the invoice',{list:'Work',due:shift(day(),1),subs:[]});
 add('t2','task','Research flights to Italy',{list:'Travel',due:shift(day(),4),subs:[]});
 add('t3','task','Buy a travel journal',{list:'Travel',due:day(),done:now,subs:[]});
 add('v0','note','Amalfi in three days',{folder:'Travel',tags:['Italy','Ideas'],body:'## Three days on the coast\n\n**Day 1** · Explore the lanes of Amalfi and stop for lemon granita.\n\n**Day 2** · Walk the Path of the Gods early in the morning.\n\n**Day 3** · Take the ferry to Positano and spend the afternoon by the water.',related:['w1','t2'],fav:true});
 add('v1','note','A simple gift checklist',{folder:'Ideas',tags:['Gifts'],body:'- Something they mentioned in passing\n- Something we could do together\n- An upgrade for something they use every day',related:['t1']});
 base.items.find(x=>x.id==='w0').reason='After a €2,000 FX payout';
 base.items.find(x=>x.id==='w4').notes='Choose a trail near the lake.';
 base.items.find(x=>x.id==='t4').time='09:00';
 base.items.find(x=>x.id==='t0').time='13:00';
 base.items.find(x=>x.id==='t5').time='18:30';
 return prepare(base);
}
const item=id=>data.items.find(x=>x.id===id), person=id=>data.people.find(x=>x.id===id), cat=id=>data.cats.find(x=>x.id===id)||{name:'Other',color:'grey',icon:'Tag'};
const ofType=t=>data.items.filter(x=>x.type===t), active=x=>!x.done&&!x.archive;
// Save all related records together. Compare revisions inside the same transaction
// so an older browser tab cannot silently overwrite a more recent edit.
function database(){
 return new Promise((ok,fail)=>{
 const req=indexedDB.open('WantsLocal:'+location.pathname.replace(/index\.html$/,''),1);
 req.onupgradeneeded=()=>req.result.createObjectStore('records');
 req.onsuccess=()=>{db=req.result;db.onversionchange=()=>db.close();ok()};
 req.onerror=()=>fail(req.error);req.onblocked=()=>fail(Error('Storage blocked'));
 })
}
function read(){return new Promise((ok,fail)=>{const r=db.transaction('records').objectStore('records').get('all');r.onsuccess=()=>ok(r.result);r.onerror=()=>fail(r.error)})}
function write(next){
 return new Promise((ok,fail)=>{
 let tx=db.transaction('records','readwrite'), store=tx.objectStore('records'), r=store.get('all');
 r.onsuccess=()=>{if((r.result?.revision||0)!==revision){stale=true;tx.abort();return}store.put({revision:revision+1,data:next},'all')};
 tx.oncomplete=()=>{revision++;data=next;channel?.postMessage(revision);ok()};
 tx.onabort=()=>fail(tx.error||Error('conflict'));
 })
}
async function refresh(){
 if(busy||$('#layers').children.length)return;
 let state=await read();if(state&&state.revision>revision){data=prepare(state.data);revision=state.revision;stale=false;render()}
}
async function commit(change,message='',after=closeAll,undo=false){
 if(busy)return false;
 busy=true;let old=data,next=structuredClone(old);
 try{change(next);await write(prepare(next));
  if($('.checking,.unchecking')&&!reduced())await new Promise(r=>setTimeout(r,300));
 }
 catch(e){console.error(e);$('.checking,.unchecking')?.classList.remove('checking','unchecking');toast(stale?'Changed in another tab. Close this form and reopen it.':'Couldn’t save. Check the available space on this device.');return false}
 finally{busy=false}
 const savedAt=revision;
 after?.();render();
 if(message)toast(message,undo?()=>revision===savedAt?commit(n=>Object.assign(n,old),'Undone'):toast('Newer changes are already saved.'):null);
 else hideToast();
 return true;
}
let toastTimer,undoFn;
function hideToast(){clearTimeout(toastTimer);$('#toast').className='';undoFn=null}
function toast(msg,undo){hideToast();undoFn=undo;let t=$('#toast');(topLayer()||document.body).append(t);t.innerHTML=esc(msg)+(undo?btn('undo','Undo','text'):'' );t.className='show';toastTimer=setTimeout(hideToast,undo?6200:3600)}
const primary=(a,title,icon='Plus')=>btn(a,svg(icon,19)+esc(title),'primary');
const sampleBtn=()=>data.items.some(x=>x.sample)||data.people.some(x=>x.sample)?btn('samples','Clear examples','text samples'):'';
function tabs(options,active,key){
 return `<div class="tabs">${options.map(([label,short])=>btn(key+':'+label,esc(short||label),'pill '+(label===active?'on':''),'',`aria-pressed="${label===active}"`)).join('')}</div>`
}
const empty=(icon,title,desc,action='')=>'<section class="empty">'+svg(icon,30)+'<h2>'+esc(title)+'</h2>'+(desc?'<p>'+esc(desc)+'</p>':'')+action+'</section>';
function badge(icon,color,text=''){return `<span class="badge ${color}">${svg(icon,text?15:22)}${esc(text)}</span>`}
const avatar=p=>`<span class="avatar ${p.color}">${esc(p.name.trim().split(/\s+/).slice(0,2).map(s=>Array.from(s)[0]).join('').toUpperCase())}</span>`;
const fav=x=>ib('fav:'+x.id,'Heart',x.fav?'Remove from favourites':'Add to favourites','heart '+(x.fav?'loved':''),20);
const filterButton=(act,on)=>ib(act,'SlidersHorizontal','Filter and sort','filterBtn '+(on?'filtered':''),19);
const resetLine=(label,action)=>`<div class="filterNote"><span>${esc(label)}</span>${btn(action,'Reset','text')}</div>`;

const rank={High:3,Normal:2,Low:1};
function sortList(arr,key){
 return arr.sort((a,b)=>{switch(key){
 case 'Oldest':return a.created-b.created;
 case 'Name':return a.title.localeCompare(b.title);
 case 'Favourites first':return !!b.fav-!!a.fav||b.created-a.created;
 case 'Priority':return rank[b.priority]-rank[a.priority]||b.created-a.created;
 case 'Due date':return (a.due||'z').localeCompare(b.due||'z')||(a.time||'z').localeCompare(b.time||'z')||rank[b.priority]-rank[a.priority]||b.created-a.created;
 case 'Recently completed':return (b.done||0)-(a.done||0);
 case 'Price ↑':case 'Price ↓':return !priced(a.price)-!priced(b.price)||a.cur.localeCompare(b.cur)||(a.price-b.price)*(key==='Price ↑'?1:-1);
 default:return b.created-a.created;
 }})
}
function filtersOn(){return !!(wf.cat||wf.who||wf.priority||wf.fav||wf.cur||priced(wf.max)||priced(wf.min))}
function visibleWants(list){
 return sortList(list.filter(x=>(wf.view==='Completed'?x.done:wf.view==='Archived'?x.archive:active(x)&&({'All':true,'To buy':x.kind==='buy','To do':x.kind==='do',Gifts:x.who,Favourites:x.fav}[wf.view]))&&
 (!wf.cat||wf.cat===x.cat)&&(!wf.who||(wf.who==='me'?!x.who:wf.who===x.who))&&(!wf.priority||wf.priority===x.priority)&&(!wf.fav||x.fav)&&(!wf.cur||x.cur===wf.cur)&&(!priced(wf.max)||priced(x.price)&&x.price<=+wf.max)&&(!priced(wf.min)||priced(x.price)&&x.price>=+wf.min)),wf.sort)
}
// Wishlist, people, tasks, Vault and reporting views.


function wishlist(){
 const p=person(recipient),list=ofType('want').filter(x=>!p||x.who===p.id);
 const shown=visibleWants(list),done=wf.view==='Completed',archive=wf.view==='Archived',gifts=wf.view==='Gifts'||p;
 const value=done?totals(shown,x=>x.paid):totals(shown);
 const sortDefault=done?'Recently completed':'Newest';
 const flags=[wf.cat&&cat(wf.cat).name,wf.who==='me'?'For me':person(wf.who)?.name,wf.fav&&'Favourites',wf.priority,wf.cur,wf.min&&'Min '+wf.min,wf.max&&'Max '+wf.max,archive&&'Archived',wf.sort!==sortDefault&&wf.sort,wf.group==='List'&&'Single list'].filter(Boolean).join(' · ');
 const views=[['All'],['To buy','Buy'],['To do','Do'],...(!p?[['Gifts']]:[]),['Completed','Done']];
 const groups=new Map();
 for(const x of shown){
  const key=wf.group==='Theme'&&!done&&!archive?x.cat:'';
  if(!groups.has(key))groups.set(key,[]);
  groups.get(key).push(x)
 }
 let content='';
 for(const [key,rows] of groups){
  const folded=collapsed.has('theme'+key);
  const title=key?cat(key).name:done?'Completed':archive?'Archived':gifts?'Gifts':'Wants';
  content+=`<section class="wantGroup"><div class="between">${btn('fold:theme'+key,`<span>${esc(title)}</span>`+svg(folded?'ChevronRight':'ChevronDown',16),'subHead','',`aria-expanded="${!folded}"`)}
  <small>${rows.length}</small></div>${folded?'':rows.map(wantRow).join('')}</section>`
 }
 if(!shown.length)content=filtersOn()?empty('Search','No matching wants','Try changing your filters.',btn('clearFilters','Clear filters','secondary')):
 done?empty('CircleCheck','Nothing completed yet','Bought and finished items will appear here.'):
 archive?empty('Archive','No archived wants','You can archive a want in its options.'):
 empty(gifts?'Gift':'Bookmark',gifts?'No gifts yet':'Your list is ready',gifts?'Save a gift idea for someone.':'Add a purchase, an experience or a gift.',primary('new:want',gifts?'New gift':'New want'));
 return `<div class="tools">${tabs(views,wf.view,'view')}${filterButton('filter',!!flags)}</div>
 ${flags?resetLine(flags,'clearFilters'):''}
 ${wf.view==='Gifts'&&!p?`<div class="giftbar">${btn('person',svg('UserPlus',16)+'New person','personchip')}${data.people.map(q=>btn('who:'+q.id,avatar(q)+esc(q.name),'personchip '+(wf.who===q.id?'accent':''))).join('')}</div>`:''}
 ${content}${shown.length?`<div class="listHead sumline"><span>${count(shown.length,gifts?'gift':'want')}</span>${value?`<span>${done?'Paid':'Est.'} ${esc(value)}</span>`:''}</div>`:''}`
}
function wantRow(x){
 const p=person(x.who),done=!!x.done,paid=done&&priced(x.paid);
 const price=paid?x.paid:x.price;
 const shownPrice=priced(price)?(paid?'':'≈ ')+money(price,x.cur):'';
 const first=x.links[0];
 const link=first?`<div class="web"><a href="${esc(first)}" target="_blank" rel="noopener noreferrer" aria-label="Open ${esc(first)}">${svg('Link',15)}<span>${esc(new URL(first).host.replace(/^www\./,''))}</span></a>${ib('copyLink:'+x.id+':0','Copy','Copy link for '+x.title,'copy',16)}${x.links.length>1?btn('links:'+x.id,'+'+(x.links.length-1),'extra','Show all links'):''}</div>`:'';
 const sub=(icon,value,cls='')=>`<div class="wantSub ${cls}">${svg(icon,15)}<span>${esc(value)}</span></div>`;
 const context=[p&&!recipient?sub('Gift','For '+p.name):'',x.reason?sub('Flag',x.reason,'reason'):'',x.notes?sub('FileText',x.notes,'notePreview'):'',done?sub('CircleCheck',(x.kind==='buy'?'Bought':'Done')+' · '+when(x.done)):x.due?sub('CalendarDays',nice(x.due,true)):''].join('');
 return `<article class="wantRow">
 <button class="hit" aria-label="Open ${esc(x.title)}" data-a="open:${x.id}"></button>
 <span class="number">${serial(x)}</span>
 <div class="wantData"><div class="namePrice"><h3>${esc(x.title)}${x.fav?svg('Heart',13):''}</h3>
 ${shownPrice?`<strong aria-label="${paid?'Paid':'Estimate'} ${money(price,x.cur)}">${shownPrice}</strong>`:''}</div>
 <div class="quickRow">${link||(!context?sub(x.kind==='buy'?'ShoppingBag':'Compass',x.kind==='buy'?'To buy':'To do'):'')}${ib('more:'+x.id,'Ellipsis','Options for '+x.title,'wantOptions',19)}</div>
 ${context?`<div class="context ${first?'ruled':''}">${context}</div>`:''}</div></article>`
}
function wholeCard(x){
 const p=person(x.who),want=x.type==='want',task=x.type==='task',note=x.type==='note';
 const parts=[(want?serial(x)+' · ':'')+x.title];
 const push=(label,value)=>{if(value)parts.push(label+' — '+value)};
 if(want){
  push('Theme',cat(x.cat).name);push('Type',x.kind==='buy'?'To buy':'To do');
  if(p)push('For',p.name);
  push('Estimate',money(x.price,x.cur));push('Set aside',money(x.saved,x.cur));push('When',x.reason);
  if(x.done)push('Paid',money(x.paid,x.cur))
 }
 if(task){push('List',x.list);push('Repeat',x.repeat)}
 if(!note&&x.priority!=='Normal')push('Priority',x.priority);
 if(x.due)push(task?'Due':'Target',nice(x.due,true)+(x.time?' · '+x.time:''));
 if(note){push('Folder',x.folder);push('Tags',x.tags.join(', '));parts.push('\n'+x.body)}
 if(x.subs?.length)parts.push(...x.subs.map(s=>(s.done?'[x] ':'[ ] ')+s.name));
 if(x.links?.length)parts.push(...x.links);
 push('Notes',x.notes);
 const related=note?x.related.map(item).filter(Boolean):ofType('note').filter(y=>y.related.includes(x.id));
 push('Linked',related.map(y=>y.title).join(', '));
 push('Added',when(x.created));
 if(x.done)push(x.kind==='buy'?'Bought':'Completed',when(x.done));
 if(x.archive)push('Archived',when(x.archive));
 return parts.join('\n')
}
function more(x){
 const want=x.type==='want',task=x.type==='task';
 sheet(x.title,(x.type==='note'?rowAction('copy:'+x.id,'Copy','Copy response'):x.archive?'':rowAction('finish:'+x.id,x.done?'Undo2':'CircleCheck',x.done?'Reopen':want&&x.kind==='buy'?'Mark as bought':'Mark as done'))+
 (task&&!x.done?rowAction('move:'+x.id,'CalendarDays','Move to another day'):'')+
 rowAction('edit:'+x.id,'Pencil','Edit')+(task?rowAction('open:'+x.id,'FileText','Details & subtasks'):'')+
 rowAction('card:'+x.id,'ClipboardCopy','Copy whole card')+(want&&!x.done?rowAction('archive:'+x.id,'Archive',x.archive?'Restore':'Archive'):'')+showLinks(x)+rowAction('delete:'+x.id,'Trash2','Delete','','danger'),null,null,'compact')
}

function progress(n,d,label){return `<div class="progress" role="img" aria-label="${esc(label)}" title="${esc(label)}"><div style="width:${Math.max(0,Math.min(100,d?n/d*100:0))}%"></div></div>`}
function peoplePage(){
 const list=ofType('want').filter(x=>x.who);
 return data.people.length?`<div class="listHead"><strong>${svg('Users',17)}${count(data.people.length,'person','people')}</strong>${btn('person',svg('UserPlus',17)+'New person','text')}</div>
 <div class="people">${data.people.map(p=>{
 const gifts=list.filter(x=>x.who===p.id),open=gifts.filter(active),total=totals(open);
 return `<div class="person ${p.color}"><button data-a="gifts:${p.id}" class="personInfo">${avatar(p)}
 <span><b>${esc(p.name)}</b><small>${count(open.length,'gift idea')}${total?' · '+esc(total):''}${gifts.some(x=>x.done)?' · '+gifts.filter(x=>x.done).length+' done':''}</small>${p.birthday?`<small>Birthday · ${nice(p.birthday)}</small>`:''}</span></button>
 ${ib('person:'+p.id,'Pencil','Edit '+p.name,'',17)}${ib('gift:'+p.id,'Plus','Add gift for '+p.name,'newGift',20)}</div>`
 }).join('')}</div>`:empty('Users','Who’s on your list?','Add a person, then save gift ideas for them.',primary('person','New person'))
}
const unique=arr=>[...new Set(arr.filter(Boolean))].sort((a,b)=>a.localeCompare(b));
const rowAction=(act,icon,label,meta='',cl='')=>btn(act,svg(icon,19)+'<span>'+esc(label)+'</span>'+(meta?'<small>'+esc(meta)+'</small>':'')+svg('ChevronRight',16),'action '+cl);

function taskView(x,key){
 const now=day();if(key==='Completed')return !!x.done;
 if(key==='Day')return x.due===selected;
 return !x.done&&({All:true,Today:x.due===now,Tomorrow:x.due===shift(now,1),Upcoming:x.due>now,Overdue:x.due&&x.due<now,Undated:!x.due}[key])
}
function monthStep(d,n){
 const s=cal(d),mo=s.getMonth()+n,y=s.getFullYear();
 return day(new Date(y,mo,Math.min(s.getDate(),new Date(y,mo+1,0).getDate()),12))
}
function chooseDate(s,clear=false){
 if(!s||!/^\d{4}-\d{2}-\d{2}$/.test(s)||day(cal(s))!==s)return;
 selected=s;if(clear)reset('tasks');else tf.view='Day';
 closeAll();hideToast();render();window.scrollTo(0,0)
}
function jump(){
 sheet('Jump to date',field('Date',input('date',selected,'type="date" required min="0001-01-01" max="9999-12-31"')),'Show tasks',v=>chooseDate(v.date,true),'compact',btn('today','Today','secondary'))
}
function turnCalendar(n){chooseDate(expanded?monthStep(selected,n):shift(selected,7*n))}
function toggleCalendar(){
 const prev=$('.weekGrid')?.offsetHeight||0;
 expanded=!expanded;window.scrollTo(0,0);render();
 const grid=$('.weekGrid');
 if(!reduced()&&grid&&prev)grid.animate?.([{height:prev+'px'},{height:grid.offsetHeight+'px'}],{duration:245,easing:'cubic-bezier(.2,.8,.2,1)'})
}
function calendar(list){
 const now=day(),d=cal(selected),m=selected.slice(0,7);
 const start=expanded?m+'-01':selected, offset=(cal(start).getDay()+6)%7, first=shift(start,-offset);
 const length=expanded?Math.ceil((new Date(d.getFullYear(),d.getMonth()+1,0).getDate()+offset)/7)*7:7;
 const dates=new Map();
 for(const x of list){
  if(!x.due)continue;
  const stats=dates.get(x.due)||{all:0,done:0};
  stats.all++;if(x.done)stats.done++;dates.set(x.due,stats)
 }
 const cells=range(length,j=>{
  const k=shift(first,j),x=dates.get(k),isNow=k===now,current=k===selected;
  const status=x?(x.done===x.all?'finished':k<now?'late':'scheduled'):'';
  const date=cal(k).toLocaleDateString('en-GB',{weekday:'long',day:'numeric',month:'long',year:'numeric'});
  const aria=date+(isNow?', today':'')+(x?`, ${x.done} of ${x.all} completed`:', no tasks');
  return btn('date:'+k,`<span>${Number(k.slice(8))}</span><i></i>`,'calDay '+status+(current?' picked':'')+(isNow?' current':'')+(expanded&&!k.startsWith(m)?' adjacent':''),aria,`aria-pressed="${current}"${isNow?' aria-current="date"':''}`)
 }).join('');
 const caption=d.toLocaleDateString('en-GB',{month:'long',year:'numeric'}),unit=expanded?'month':'week';
 return `<section class="calendar" aria-label="Task calendar">
 <div class="monthLine">${btn('jump',caption+svg('ChevronDown',14),'monthName','Jump to date')}<span class="grow"></span>
 ${selected!==now?btn('today','Today','text todayBtn'):''}
 ${ib('step:-1','ChevronLeft','Previous '+unit)}${ib('step:1','ChevronRight','Next '+unit)}</div>
 <div class="weekDays">${['Mon','Tue','Wed','Thu','Fri','Sat','Sun'].map(s=>`<div>${s}</div>`).join('')}</div>
 <div class="weekGrid">${cells}</div>
 ${btn('toggleCal','<i></i>','handle',expanded?'Show week':'Show month')}</section>`
}
function meter(done,total){
 return btn('go:insights',`<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke-width="3">
 <circle cx="12" cy="12" r="9" stroke="#42474d"/>
 ${done?`<circle cx="12" cy="12" r="9" stroke="var(--blue)" stroke-linecap="round" stroke-dasharray="${56.55*done/total} 57" transform="rotate(-90 12 12)"/>`:''}</svg>
 <span>${done} of ${total}</span>`,'meter',`${done} of ${total} tasks completed. View insights`)
}
function tasksPage(){
 const list=ofType('task'),daily=tf.view==='Day',now=day(),today=daily&&selected===now;
 const filtered=list.filter(x=>(!tf.list||x.list===tf.list)&&(!tf.priority||x.priority===tf.priority));
 const shown=sortList(filtered.filter(x=>taskView(x,tf.view)),tf.sort);
 const done=shown.filter(x=>x.done).sort((a,b)=>b.done-a.done),pending=shown.filter(x=>!x.done);
 const late=today?sortList(filtered.filter(x=>taskView(x,'Overdue')),'Due date'):[];
 const noDate=today?filtered.filter(x=>taskView(x,'Undated')):[];
 const flags=[!daily&&({All:'All open tasks',Undated:'No date'}[tf.view]||tf.view),tf.list,tf.priority&&tf.priority+' priority',tf.sort!=='Due date'&&tf.sort].filter(Boolean).join(' · ');
 const group=(key,label,rows)=>rows.length?`<section class="subset ${key}">${btn('fold:'+key,esc(label)+svg(collapsed.has(key)?'ChevronRight':'ChevronDown',16),'subHead','',`aria-expanded="${!collapsed.has(key)}"`)}
 ${collapsed.has(key)?'':rows.map(x=>taskRow(x,true,key==='late')).join('')}</section>`:'';
 const result=pending.map(x=>taskRow(x,!daily,!x.done&&x.due&&x.due<now)).join('');
 const clear=flags?empty('SlidersHorizontal','No matching tasks','Try a different date or filter.',btn('resetTasks','Reset filters','secondary')):
 empty('CalendarPlus',today?'Nothing scheduled today':'No tasks for '+nice(selected),'',primary('new:task','New task'));
 return calendar(list)+`<div class="taskHead"><h2>Tasks</h2><span class="grow"></span>${meter(done.length,shown.length)}${filterButton('taskFilter',!!flags)}</div>`+
 (flags?resetLine(flags,'resetTasks'):'')+group('late','Overdue · '+late.length,late)+
 (late.length&&pending.length?'<h3 class="todayLabel">Today</h3>':'')+result+
 group('finished','Completed · '+done.length,done)+group('nodate','No date · '+noDate.length,noDate)+
 (!shown.length&&!late.length&&!noDate.length?clear:'')
}
const shortTime=t=>new Date(t).toLocaleTimeString('en-GB',{hour:'2-digit',minute:'2-digit'});
const reduced=()=>window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
function taskRow(x,withDate=false,overdue=false){
 const today=day(),elapsed=overdue||(!x.done&&x.time&&x.due===today&&x.time<shortTime(Date.now()));
 let date=x.done?(day(new Date(x.done))===selected&&tf.view==='Day'?'':nice(x.done)+' · ')+shortTime(x.done):
 [withDate&&x.due?nice(x.due,x.due.slice(0,4)!==today.slice(0,4)):'',x.time].filter(Boolean).join(' · ');
 const meta=[date?`<span class="${elapsed?'danger':'time'}">${svg(x.done?'Check':x.time?'Clock3':'CalendarDays',14)}${esc(date)}</span>`:'',
  x.subs.length?`<span>${svg('ListChecks',15)}${x.subs.filter(s=>s.done).length}/${x.subs.length}</span>`:'',
  x.list&&x.list!=='Personal'?`<span>${esc(x.list)}</span>`:'',x.repeat?svg('Repeat2',15):'',x.notes?svg('FileText',14):'',x.links?.length?svg('Link',14):''].filter(Boolean).join('');
 return `<article class="task ${x.done?'complete':''} ${overdue?'past':''}" data-task="${x.id}">
 ${btn('check:'+x.id,`<span class="box">${svg('Check',17)}</span>`,'check',`${x.done?'Reopen':'Complete'} ${x.title}`,`aria-pressed="${!!x.done}"`)}
 <button class="taskBody" data-a="edit:${x.id}" aria-label="Edit ${esc(x.title)}"><span class="taskName">${esc(x.title)}${x.priority==='High'&&!x.done?svg('Flag',13):''}</span>
 ${meta?`<span class="meta">${meta}</span>`:''}</button>
 ${overdue?btn('move:'+x.id,'Move','move','Move '+x.title):''}
 ${ib('more:'+x.id,'Ellipsis','Options for '+x.title,'options',19)}</article>`
}
function reschedule(x){
 const date=x.due||selected;
 const opts=[[day(),'Today'],[shift(day(),1),'Tomorrow'],[shift(day(),7),'In one week']];
 const apply=to=>{
  if(!to)return;
  commit(n=>{
   const y=n.items.find(r=>r.id===x.id);if(to!==y.due)y.anchor=undefined;
   y.due=to;y.touched=true;y.sample=false
  },'Moved to '+nice(to),()=>{closeAll();if(page==='tasks'&&tf.view==='Undated')tf.view='Day'},true)
 };
 sheet('Move task',`<h3>${esc(x.title)}</h3>${x.time?`<p>Time stays at ${esc(x.time)}.</p>`:''}`+
 opts.filter(([k])=>k!==x.due).map(([k,label])=>rowAction('moveTo:'+x.id+':'+k,'CalendarDays',label,nice(k))).join('')+
 field('Choose another date',input('moveDate',date,'type="date" required')),'Move to date',v=>apply(v.moveDate),'compact');
 topLayer().applyDate=apply
}
function watchDay(){
 if(!data||document.hidden||topLayer()||busy)return;
 const now=day();
 if(now!==lastDay){if(selected===lastDay)selected=now;lastDay=now;month=day().slice(0,7);render()}
 else if(page==='tasks'){
  for(const node of $$('.task:not(.complete)')){
   const x=item(node.dataset.task);
   if(x?.due===now&&x.time&&x.time<shortTime(Date.now()))$('.time',node)?.classList.add('danger')
  }
 }
}

function vaultPage(){
 const notes=ofType('note'),folders=unique(notes.map(x=>x.folder)),shown=sortList(notes.filter(x=>(!vf.folder||x.folder===vf.folder)&&(!vf.tag||x.tags.includes(vf.tag))&&(!vf.fav||x.fav)),vf.sort);
 const filters=vf.tag||vf.sort!=='Newest';
 return `<div class="tools vaultTools">${select('vaultFolder',[['','All folders'],...folders],vf.folder,'Folder')}${ib('noteFav','Heart','Favourites only','filterBtn '+(vf.fav?'loved':''))}${filterButton('noteFilter',filters)}</div>
 ${filters?resetLine([vf.tag,vf.sort].filter(Boolean).join(' · '),'resetNotes'):''}
 ${shown.length?`<div class="notes">${shown.map(x=>`<article class="note"><button class="hit" data-a="open:${x.id}" aria-label="Open ${esc(x.title)}"></button>
 <div class="between"><span class="folder">${svg('Folder',15)} ${esc(x.folder)}</span><small>${nice(x.created,true)}</small></div>
 <h2>${esc(x.title)}</h2><p>${esc((x.body||x.notes||'').slice(0,320).replace(/[*#_\x60]/g,''))}</p>
 <div class="row"><small class="grow">${x.tags.map(t=>'#'+esc(t)).join(' ')}</small>${fav(x)}${ib('copy:'+x.id,'Copy','Copy '+x.title,'copy',18)}</div></article>`).join('')}</div>`:vf.fav||filters||vf.folder?empty('Search','No matching notes','Try a different folder or tag.',btn('resetNotes','Show all notes','secondary')):empty('Bookmark','Save a response or idea','Paste text from ChatGPT and link it to a want or task.',primary('new:note','New note'))}`
}

function insightsPage(){
 let wants=ofType('want'),open=wants.filter(active),tasks=ofType('task'),today=day(),date=cal(today);
 const first={Week:shift(today,-((date.getDay()+6)%7)),Month:today.slice(0,7)+'-01',Year:today.slice(0,4)+'-01-01','All time':'0000-01-01'}[period];
 const inside=t=>t&&day(new Date(t))>=first&&day(new Date(t))<=today;
 const done=wants.filter(x=>inside(x.done)),added=wants.filter(x=>inside(x.created)),finishedTasks=tasks.filter(x=>inside(x.done));
 let cur=statsCur||data.settings.cur,ofCur=wants.filter(x=>x.cur===cur),bought=done.filter(x=>x.cur===cur&&priced(x.paid)),waiting=open.filter(x=>x.cur===cur),spent=sum(bought,x=>x.paid),compared=bought.filter(x=>priced(x.price)),diff=sum(compared,x=>x.price)-sum(compared,x=>x.paid);
 const fmt=n=>money(n,cur),budget=data.settings.budgets[cur],spentMonth=sum(ofCur.filter(x=>x.done&&day(new Date(x.done)).startsWith(month)),x=>x.paid);
 const rate=finishedTasks.length+tasks.filter(x=>!x.done&&((x.due&&x.due>=first&&x.due<=today)||(!x.due&&inside(x.created)))).length;
 const bars=data.cats.map(c=>[c,sum(bought.filter(x=>x.cat===c.id),x=>x.paid)]).filter(x=>x[1]).sort((a,b)=>b[1]-a[1]);
 const statIcons={'Spent':'Wallet','Wants completed':'Heart','Average wait':'Timer','Tasks completed':'CircleCheck'};
 const metric=(title,val,sub)=>`<div class="panel stat"><div class="statIcon">${svg(statIcons[title],19)}</div><p>${title}</p><h2>${val}</h2><small>${sub}</small></div>`;
 const recent=[...done,...finishedTasks].sort((a,b)=>b.done-a.done);
 let points=range(6,i=>{let d=new Date(date.getFullYear(),date.getMonth()-5+i,1);return [d.toLocaleString('en',{month:'short'}),sum(ofCur.filter(x=>x.done&&day(new Date(x.done)).startsWith(day(d).slice(0,7))),x=>x.paid)]}),peak=Math.max(1,...points.map(a=>a[1]));
 let oldest=[...open].sort((a,b)=>a.created-b.created)[0];
 return `<div class="tools">${tabs(['Week','Month','Year','All time'].map(x=>[x]),period,'period')}</div>
 <div class="between statsBar">${select('statsCur',currencies,cur,'Currency')}${btn('export',svg('Download',17)+'Export CSV','text')}</div>
 <div class="metrics">${metric('Spent',fmt(spent),count(bought.length,'recorded price'))}${metric('Wants completed',done.length,count(added.length,'new want'))}${metric('Average wait',done.length?(done.reduce((t,x)=>t+(x.done-x.created)/86400000,0)/done.length).toFixed(1)+' days':'—','Added to completed')}${metric('Tasks completed',finishedTasks.length,rate?Math.round(finishedTasks.length/rate*100)+'% of '+rate+' tasks':'No tasks due')}</div>
 <div class="split"><div class="panel report"><h2 class="reportHeading">${svg('ChartPie',19)}Spending by theme</h2>${bars.map(([c,n])=>`<div class="between">${badge(c.icon,c.color,c.name)}<b>${fmt(n)}</b></div>${progress(n,spent,c.name)}`).join('')||'<p>No amounts recorded for this period.</p>'}
 <div class="between"><span>Estimated vs paid</span><b>${compared.length?fmt(Math.abs(diff))+(diff>=0?' under':' over'):'—'}</b></div><small>Only wants with both prices are compared.</small></div>
 <div class="panel report"><h2 class="reportHeading">${svg('ChartColumn',19)}Monthly spending</h2><p>Last six months · ${cur}</p><div class="chart">${points.map(([label,n])=>`<div><small>${esc(new Intl.NumberFormat('en',{notation:'compact'}).format(n))}</small><div style="height:${Math.max(n/peak*96,3)}px" title="${fmt(n)}"></div><small>${label}</small></div>`).join('')}</div></div>
 <div class="panel report"><div class="between"><h2 class="reportHeading">${svg('Wallet',19)}Monthly budget</h2>${ib('budget','Pencil','Edit monthly budget')}</div>
 <p>${cal(today).toLocaleString('en',{month:'long',year:'numeric'})} · ${cur}</p>
 <h2>${fmt(spentMonth)} ${budget?'of '+fmt(budget):'spent'}</h2>${budget?progress(spentMonth,budget,'Monthly spending')+`<p>${fmt(Math.abs(budget-spentMonth))} ${budget>=spentMonth?'left':'over budget'}</p>`:btn('budget','Set monthly budget','text')}
 <div class="between"><span>Active wishlist</span><b>${fmt(sum(waiting,x=>x.price))}</b></div>
 <div class="between"><span>Set aside</span><b>${fmt(sum(waiting,x=>x.saved))}</b></div>
 ${oldest?rowAction('open:'+oldest.id,'Clock','Oldest want · '+oldest.title,nice(oldest.created,true)):''}</div>
 <div class="panel report"><h2 class="reportHeading">${svg('History',19)}Completion history</h2>${recent.map(x=>rowAction('open:'+x.id,x.type==='task'?'CircleCheck':x.kind==='buy'?'ShoppingBag':'Compass',x.title,when(x.done))).join('')||'<p>No completions in this period.</p>'}</div></div>
 <p class="hint">Money totals use the selected currency. Counts and completion history include all currencies. Task rate counts finished tasks and open tasks due in the period, including undated tasks created in it.</p>`
}


const topLayer=()=>$('#layers').lastElementChild;
function closeOne(){
 const d=topLayer();if(!d)return;
 if($('#toast',d)){hideToast();document.body.append($('#toast',d))}d.close();d.remove();
 if(!topLayer()){document.documentElement.classList.remove('locked');if(stale)refresh()}
}
function closeAll(){while(topLayer())closeOne()}
// Native modal sheets stack so adding a person or category keeps the draft intact.
function sheet(title,body,save,submit,cl='',buttons=''){
 const d=document.createElement('dialog');d.className=cl;d.setAttribute('aria-label',title);
 d.innerHTML=`<form><div class="sheetHead"><h2>${esc(title)}</h2>${ib('close','X','Close','close',19)}</div><div class="inside">${body}</div>${save?`<div class="sheetFoot">${buttons}<button class="primary" type="submit">${esc(save)}</button></div>`:''}</form></dialog>`;
 // The primary save action stays reachable above the iPhone keyboard.
 if(cl==='editor'){
  const head=$('.sheetHead',d),footer=$('.sheetFoot',d);
  head.prepend($('.close',head));
  head.append($('button[type=submit]',footer));
  if(!buttons)footer.remove();
  else {$('.inside',d).append(footer.firstElementChild);footer.remove()}
 }
 $('#layers').append(d);
 d.oncancel=e=>{e.preventDefault();$('.close',d).click()};
 d.onclick=e=>{if(e.target===d&&!(save&&d.dirty))closeOne()};
 d.oninput=()=>{d.dirty=true};
 const form=$('form',d);
 form.onsubmit=e=>{
  e.preventDefault();
  submit?.(Object.fromEntries(new FormData(form)),d)
 };
 form.addEventListener('invalid',e=>{const hidden=e.target.closest('details');if(hidden)hidden.open=true},true);
 document.documentElement.classList.add('locked');d.showModal();$('.inside',d).scrollTop=0;return d
}
function confirmAction(title,text,yes,fn){sheet(title,'<p>'+esc(text)+'</p>',yes,fn,'compact',btn('close','Cancel','secondary'))}
const input=(name,value='',attr='')=>`<input name="${name}" value="${esc(value)}" ${attr}>`;
const num=(name,v,extra='')=>input(name,v,'type="number" step="0.01" min="0" max="999999999999" inputmode="decimal" placeholder="0.00" '+extra);
const options=(arr,v)=>arr.map(k=>{const [key,label]=Array.isArray(k)?k:[k,k];return `<option value="${esc(key)}" ${key===v?'selected':''}>${esc(label)}</option>`}).join('');
const select=(name,arr,v,label='')=>`<span class="select"><select name="${name}" aria-label="${esc(label||name)}">${options(arr,v)}</select>${svg('ChevronDown',16)}</span>`;
const field=(label,content)=>`<label class="field"><span>${esc(label)}</span>${content}</label>`;
const area=(name,value,ph='',rows=3)=>`<textarea rows="${rows}" name="${name}" placeholder="${esc(ph)}">${esc(value)}</textarea>`;
const checkbox=(name,value,label,checked)=>`<label class="tick"><input type="checkbox" name="${name}" value="${esc(value)}" ${checked?'checked':''}><span>${esc(label)}</span></label>`;
const pair=(a,b)=>'<div class="pair">'+a+b+'</div>';
const line=(key,label)=>`<div class="between"><span>${esc(key)}</span><b>${esc(label)}</b></div>`;
const problem=(d,msg)=>{let el=$('.error',d);if(!el){el=document.createElement('p');el.className='error danger';$('.inside',d).append(el)}el.textContent=msg;el.scrollIntoView({block:'nearest'})};
const titleInput=(name,v,ph)=>input(name,v,`required pattern=".*\\S.*" maxlength="160" placeholder="${esc(ph)}" autocomplete="off"${!v?' autofocus':''}`);
const priority=(v,all=false)=>select('priority',[...(all?[['','Any priority']]:[]),'High','Normal','Low'],v??'Normal');
const catOpts=()=>data.cats.map(c=>[c.id,c.name]);
const peopleOpts=()=>[['','Myself'],...data.people.map(p=>[p.id,p.name])];
function namedSelect(n,arr,v,act,label){return `<div class="field"><span>${label}</span><div class="row">${select(n,arr,v,label)}${ib(act,'Plus','New '+label.toLowerCase(),'secondary')}</div></div>`}
function suggest(key,items,v,ph){
 return input(key,v,'list="'+key+'-suggest" maxlength="64" placeholder="'+esc(ph)+'"')+`<datalist id="${key}-suggest">${options(unique(items),'')}</datalist>`
}
function linkInput(s=''){return `<div class="row subline">${input('links',s,'inputmode="url" autocomplete="off" autocapitalize="off" placeholder="https://…" aria-label="Web link"')}${ib('minus','X','Remove link','',17)}</div>`}
function subInput(s={}){return `<div class="row subline"><input type="checkbox" aria-label="Subtask completed" ${s.done?'checked':''}>${input('sub',s.name,'maxlength="240" placeholder="Add a step" aria-label="Subtask"')}${ib('minus','X','Remove step','',17)}</div>`}
function linkEditor(x){return `<div class="field"><span>Web links</span><div class="linkList">${(x.links?.length?x.links:['']).map(linkInput).join('')}</div>${btn('addLink',svg('Plus',16)+'Add link','text')}</div>`}
function relatedEditor(x,type){
 const choices=data.items.filter(y=>type==='note'?y.type!=='note':y.type==='note');
 const rel=type==='note'?x.related||[]:choices.filter(y=>y.related.includes(x.id)).map(y=>y.id);
 return `<details class="fold" ${rel.length?'open':''}><summary>${type==='note'?'Link wants & tasks':'Link Vault notes'} (${rel.length})</summary><div class="related">${choices.map(y=>checkbox('rel',y.id,(y.type==='note'?y.folder:y.type==='task'?'Task':'Want')+' · '+y.title,rel.includes(y.id))).join('')||'<p>There’s nothing to link yet.</p>'}</div></details>`
}

function edit(type,id='',who=''){
 const x=item(id)||{},want=type==='want',task=type==='task',note=type==='note',gift=want&&!id&&(wf.view==='Gifts'||who||recipient),
       noun=gift?'gift':want?'want':task?'task':'note',cur=x.cur||(want&&wf.cur)||data.settings.cur;
 let body=field('Title',titleInput('title',x.title,want?'What would you love?':task?'What needs doing?':'Give this idea a title'));
 const optional=inner=>`<details class="fold extras" ${id?'open':''}><summary>More details</summary>${inner}</details>`;
 const notes=field(note?'Personal notes':'Notes',area('notes',x.notes,'Add any details…'));
 const favourite=checkbox('fav','yes','Favourite',x.fav);

 if(want){
 body+=`<div class="seg">${[['buy','ShoppingBag','To buy'],['do','Compass','To do']].map(([key,i,label])=>`<label><input type="radio" name="kind" value="${key}" ${(x.kind||(wf.view==='To do'?'do':'buy'))===key?'checked':''}><span>${svg(i,18)}${label}</span></label>`).join('')}</div>`+
 linkEditor(x)+pair(field('Rough estimate',num('price',x.price)),field('Currency',select('cur',currencies,cur,'Currency')))+
 field('When or why (optional)',area('reason',x.reason,'e.g. After a €2,000 FX payout',2))+
 namedSelect('cat',catOpts(),x.cat||wf.cat||data.cats.find(c=>c.id==='c7')?.id||data.cats.at(-1).id,'catInline','Theme')+
 namedSelect('who',gift?[['','Choose a person'],...peopleOpts().slice(1)]:peopleOpts(),x.who??(who||recipient||(wf.who!=='me'?wf.who:'')||''),'personInline','Recipient')+
 notes+optional(pair(field('Target date',input('due',x.due,'type="date"')),field('Priority',priority(x.priority)))+
 field(x.done?'Actual price paid':'Amount saved',x.done?num('paid',x.paid):num('saved',x.saved))+favourite)
 }
 if(task){
 const due=id?(x.due||''):(tf.view==='Undated'?'':['Tomorrow','Upcoming'].includes(tf.view)?shift(day(),1):selected);
 body+=`<div class="dateseg">${dateButtons(due)}</div>`+
 pair(field('Date',input('due',due,'type="date" aria-label="Due date"')),
 `<div class="field timeBox"><label for="timeField">Time (optional)</label><div>${input('time',x.time,'type="time" aria-label="Time (optional)" id="timeField"')}${ib('clearTime','X','Remove time','clearTime',16)}</div></div>`)+
 `<div class="field"><div class="subList">${(x.subs||[]).map(subInput).join('')}</div>${btn('addSub',svg('Plus',16)+'Add subtask','text')}</div>`+
 notes+optional(pair(field('List',suggest('list',ofType('task').map(y=>y.list),x.list??tf.list,'Personal')),field('Priority',priority(x.priority??(tf.priority||'Normal'))))+
 field('Repeat',select('repeat',[['','Never'],'Daily','Weekly','Monthly','Yearly'],x.repeat,'Repeat'))+linkEditor(x))
 }

 if(note)body+=field('Response or idea',area('body',x.body,'Paste a ChatGPT response or write here…',7))+field('Folder',suggest('folder',ofType('note').map(y=>y.folder),x.folder??vf.folder,'Ideas'))+field('Tags',input('tags',x.tags?.join(', '),'placeholder="Travel, research, ideas" maxlength="800"'))+optional(linkEditor(x)+notes+favourite);
 body+=relatedEditor(x,type);

 const d=sheet((id?'Edit ':'New ')+noun,body,id?'Save':'Add',async(v,d)=>{
 const links=$$('[name=links]',d).map(i=>i.value.trim()).filter(Boolean).map(url);
 if(links.includes(''))return problem(d,'Enter a valid website address beginning with https:// or http://.');
 if(gift&&!v.who){$('[name=who]',d).focus();return problem(d,'Choose a recipient or use + to add a person.')}
 if(v.repeat&&!v.due){$('[name=due]',d).focus();return problem(d,'Pick a due date for a repeating task.')}
 const rel=$$('[name=rel]:checked',d).map(i=>i.value);
 let rec={...x,touched:true,anchor:x.due===v.due?x.anchor:undefined,priority:x.priority||'Normal',id:id||uid(),created:x.created||Date.now(),type,title:v.title.trim(),notes:v.notes.trim(),links,fav:!!v.fav,sample:false};
 if(!note)Object.assign(rec,{priority:v.priority,due:v.due});
 const amt=t=>priced(t)?Number(t):'';
 if(want)Object.assign(rec,{kind:v.kind,reason:v.reason.trim(),cur:v.cur,price:amt(v.price),saved:amt(v.saved??x.saved),paid:amt(v.paid??x.paid),cat:v.cat,who:v.who});
 if(task)Object.assign(rec,{time:v.due?v.time||'':'',list:v.list.trim()||'Personal',repeat:v.repeat,subs:$$('.subList .subline',d).map(r=>({name:$('[name=sub]',r).value.trim(),done:$('[type=checkbox]',r).checked})).filter(s=>s.name)});
 if(note)Object.assign(rec,{body:v.body,folder:v.folder.trim()||'Ideas',tags:unique(v.tags.split(',').map(s=>s.trim().replace(/^#/,''))),related:rel});
 await commit(n=>{
 if(id)n.items[n.items.findIndex(r=>r.id===id)]=rec;else n.items.unshift(rec);
 if(want&&v.who)n.people.find(p=>p.id===v.who).sample=false;
 for(const y of n.items){
 if(note&&rel.includes(y.id))y.sample=false;
 if(!note&&y.type==='note'){
 y.related=y.related.filter(r=>r!==rec.id);
 if(rel.includes(y.id)){y.related.push(rec.id);y.sample=false}
 }
 }
 },id?'Changes saved':gift?'Gift saved':want?'Want saved':task?'Task saved':'Note saved',()=>{
 closeAll();
 if(!id){
  const keep=rec.who&&(rec.who===recipient||who)?rec.who:'';
  const giftView=want&&!keep&&wf.view==='Gifts'&&rec.who;
  const prevWant={...wf},prevNote={...vf};
  reset(type==='want'?'wants':type==='task'?'tasks':'vault');
  go(want?'wants':task?'tasks':'vault',keep);
  if(giftView)wf.view='Gifts';
  if(want&&!who){
   const basic=wf;wf=prevWant;
   if(!visibleWants([rec]).length)wf=basic;
  }
  if(note&&(!prevNote.folder||rec.folder===prevNote.folder)&&(!prevNote.tag||rec.tags.includes(prevNote.tag))&&(!prevNote.fav||rec.fav))vf=prevNote;
  if(task){
   selected=rec.due||day();
   if(!rec.due)tf.view='Undated'
  }
 }
 else if(recipient&&rec.who!==recipient&&want)recipient='';
 if(want){collapsed.delete('theme'+rec.cat);collapsed.delete('theme')}
 if(task&&!rec.due)collapsed.delete('nodate');
 if(id&&task&&page==='tasks'&&rec.due!==x.due){selected=rec.due||day();tf.view=rec.due?'Day':'Undated';window.scrollTo(0,0)}

 })
 },'editor',id?ib('delete:'+id,'Trash2','Delete '+noun,'danger'):'');

 if(task)syncTime(d);
 if(gift&&!data.people.length)editPerson('',true);
}
function editPerson(id='',inline=false){
 const p=person(id)||{},existing=!!p.id;
 sheet(existing?'Edit person':'New person',field('Name',titleInput('name',p.name,'Name or nickname'))+
 field('Birthday (optional)',input('birthday',p.birthday,'type="date"'))+field('Notes',area('note',p.note,'Sizes, favourite things, gift ideas…'))+swatches(p.color||colors[data.people.length%colors.length]),existing?'Save changes':'Add person',async(v,d)=>{
 const name=v.name.trim(),key=id||uid();
 if(data.people.some(q=>q.id!==key&&q.name.toLowerCase()===name.toLowerCase()))return problem(d,'Use a different name or a nickname.');
 let entry={id:key,name,note:v.note.trim(),birthday:v.birthday,color:v.color,created:p.created||Date.now()};
 await commit(n=>{if(existing)n.people[n.people.findIndex(y=>y.id===key)]=entry;else n.people.push(entry)},existing?'Person updated':'Person added',()=>{
 closeOne();if(inline){
  const select=$('[name=who]',topLayer());
  select.add(new Option(name,key,true,true));
 }
 })
 },'compact',existing?ib('deletePerson:'+id,'Trash2','Delete person','danger'):'')
}
const swatches=v=>`<div class="swatches">${colors.map(c=>`<label class="${c}"><input type="radio" name="color" aria-label="${c}" value="${c}" ${v===c?'checked':''}><span>${svg('Check',15)}</span></label>`).join('')}</div>`;
function editCategory(id='',inline=false){
 const c=id?cat(id):{icon:'Tag',color:'blue'};
 sheet(id?'Edit theme':'New theme',field('Name',titleInput('name',c.name,'Theme name'))+swatches(c.color)+`<div class="symbols">${catIcons.map(i=>`<label><input type="radio" name="icon" value="${i}" aria-label="${i}" ${c.icon===i?'checked':''}><span>${svg(i)}</span></label>`).join('')}</div>`,id?'Save changes':'Add theme',async(v,d)=>{
 let name=v.name.trim(),key=id||uid();
 if(data.cats.some(y=>y.id!==id&&y.name.toLowerCase()===name.toLowerCase()))return problem(d,'A theme with this name already exists.');
 await commit(n=>{if(id)Object.assign(n.cats.find(y=>y.id===id),{...v,name});else n.cats.push({...v,name,id:key})},'Theme saved',()=>{
 closeOne();if(inline)$('[name=cat]',topLayer()).innerHTML=options(catOpts(),key);
 else{closeOne();manageCats()}
 })
 },'compact',id&&data.cats.length>1?ib('deleteCat:'+id,'Trash2','Delete category','danger'):'')
}
function manageCats(){sheet('Themes',data.cats.map(c=>rowAction('category:'+c.id,c.icon,c.name)).join('')+primary('category','New theme'))}


// Disable embedded HTML and remote images. Allow only text formatting and web links.
function markdown(src){
 try{
 const parser=new marked.Marked({breaks:true,renderer:{
 html(t){return esc(t.raw)},image(t){return esc(t.text)},link(t){const u=url(t.href),label=this.parser.parseInline(t.tokens);return u?`<a href="${esc(u)}" target="_blank" rel="noopener noreferrer">${label}</a>`:label}
 }});
 const temp=document.createElement('template');temp.innerHTML=parser.parse(src);
 const allowed=new Set('A P H1 H2 H3 H4 H5 H6 EM BR STRONG DEL HR PRE CODE UL OL LI BLOCKQUOTE TABLE THEAD TBODY TH TD TR'.split(' '));
 for(const el of $$('*',temp.content)){
 if(!allowed.has(el.tagName)){el.replaceWith(document.createTextNode(el.textContent));continue}
 const href=el.getAttribute('href');
 for(let a of [...el.attributes])el.removeAttribute(a.name);
 if(el.tagName==='A'&&url(href)){el.href=url(href);el.target='_blank';el.rel='noopener noreferrer'}
 if(el.tagName==='PRE')el.insertAdjacentHTML('beforebegin',btn('copyCode',svg('Copy',15)+'Copy code','text'));
 }
 return temp.innerHTML
 }catch{return '<p class="preserve">'+esc(src)+'</p>'}
}
async function copy(s,notice='Copied'){
 try{await navigator.clipboard.writeText(s);toast(notice)}
 catch{const ta=document.createElement('textarea');ta.value=s;(topLayer()||document.body).append(ta);ta.select();let ok=false;try{ok=document.execCommand('copy')}catch{}ta.remove();if(ok)toast(notice);else sheet('Select and copy',area('manual',s,'',6))}
}
function showLinks(x){
 return x.links.map((link,i)=>`<div class="linkrow"><a href="${esc(url(link))}" target="_blank" rel="noopener noreferrer">${svg('Link',18)}<span>${esc(new URL(link).hostname.replace(/^www\./,''))}<small>${esc(link)}</small></span>${svg('ExternalLink',16)}</a>${ib('copyLink:'+x.id+':'+i,'Copy','Copy link','',18)}</div>`).join('')
}
function detail(id){
 let x=item(id);if(!x)return;
 const want=x.type==='want',note=x.type==='note',c=cat(x.cat),p=person(x.who),done=x.done;
 let body='';
 body+=`<div class="row">${want?badge(c.icon,c.color,c.name)+(p?badge('Gift',p.color,'For '+p.name):badge(x.kind==='do'?'Compass':'ShoppingBag','grey',x.kind==='do'?'To do':'To buy')):note?badge('Folder','purple',x.folder):badge('List','blue',x.list)}<span class="grow"></span>${x.type==='task'?'':fav(x)}${ib('edit:'+id,'Pencil','Edit','secondary',17)}</div>`;
 if(want){
 body+=line('Card',serial(x));
 if(x.reason)body+=line('When or why',x.reason);
 if(priced(x.price))body+=line('Estimated price',money(x.price,x.cur));
 if(done&&priced(x.paid))body+=line('Amount paid',money(x.paid,x.cur));
 if(!done&&priced(x.saved))body+=line('Saved',money(x.saved,x.cur))+(x.price?progress(x.saved,x.price,'Amount saved'):'');
 if(x.archive)body+=line('Archived',when(x.archive));
 }
 if(!note){
 if(x.due)body+=line(want?'Target date':'Due date',nice(x.due,true)+(x.time?' · '+x.time:''));
 if(x.repeat)body+=line('Repeat',x.repeat);
 if(x.priority!=='Normal')body+=line('Priority',x.priority);
 if(x.subs?.length)body+=`<div class="subtasks">${x.subs.map((s,i)=>btn('sub:'+id+':'+i,svg(s.done?'CircleCheck':'Circle',19)+esc(s.name),s.done?'crossed':'')).join('')}</div>`;
 }else{
 body+=`<div class="markdown">${markdown(x.body)}</div><p class="hint">${x.tags.map(t=>'#'+esc(t)).join(' ')}</p>`;
 }
 body+=showLinks(x);
 if(x.notes)body+='<div class="personal"><b>Notes</b><p class="preserve">'+esc(x.notes)+'</p></div>';
 const related=note?x.related.map(item).filter(Boolean):ofType('note').filter(y=>y.related.includes(id));
 if(related.length)body+='<h3>Linked items</h3>'+related.map(y=>rowAction('open:'+y.id,y.type==='note'?'Bookmark':y.type==='task'?'ListChecks':'Heart',y.title)).join('');
 body+='<div class="dates">'+line('Added',when(x.created))+(done?line(want&&x.kind==='buy'?'Bought':'Completed',when(done)):'')+'</div>';
 body+=btn('card:'+id,svg('ClipboardCopy',18)+'Copy whole card','secondary wide');
 const label=done?'Reopen':note?'Copy response':x.archive?'Restore':want&&x.kind==='buy'?'Mark as bought':'Mark as done';
 sheet(x.title,body,label,()=>note?copy(x.body):x.archive?archive(x):finish(x),'detail',ib('more:'+id,'Ellipsis','More options','secondary'))
}
function archive(x){commit(n=>{const y=n.items.find(r=>r.id===x.id);y.archive=x.archive?0:Date.now();y.sample=false},x.archive?'Restored':'Archived',closeAll,true)}
function nextDate(d,r,anchor){
 if(r==='Daily'||r==='Weekly')return shift(d,r==='Daily'?1:7);
 let dt=cal(d),mo=dt.getMonth()+(r==='Monthly'?1:12);
 return day(new Date(dt.getFullYear(),mo,Math.min(anchor||dt.getDate(),new Date(dt.getFullYear(),mo+1,0).getDate()),12))
}
function finish(x){
 if(x.done){
 let future=x.next&&item(x.next);
 return commit(n=>{let y=n.items.find(r=>r.id===x.id);y.done=0;y.sample=false;if(future&&!future.done&&!future.touched){removeFrom(n,future.id);y.next=''}},'Reopened',closeAll,true)
 }
 if(x.type==='task')return commit(n=>{
 const y=n.items.find(r=>r.id===x.id);
 y.done=Date.now();y.sample=false;y.subs.forEach(s=>s.done=true);
 if(y.repeat&&y.due&&!n.items.some(r=>r.id===y.next)){
 const anchor=y.anchor||cal(y.due).getDate(),due=nextDate(y.due,y.repeat,anchor),id=uid();
 n.items.unshift({...y,id,due,anchor,created:Date.now(),done:0,next:'',touched:false,subs:y.subs.map(s=>({...s,done:false}))});y.next=id;
 for(let r of n.items)if(r.type==='note'&&r.related.includes(y.id))r.related.push(id);
 }
 },x.repeat?'Task done · next date scheduled':'Task completed',closeAll,true);
 const buy=x.kind==='buy';
 sheet(buy?'Mark as bought':'Mark as done',`<p>${esc(x.title)}</p>`+field('Actual price paid ('+x.cur+') · optional',num('paid',priced(x.paid)?x.paid:x.price))+'<p class="hint">The current date and time will be recorded. Leave the amount empty to exclude this item from spending.</p>',buy?'Bought':'Done',v=>commit(n=>{const y=n.items.find(r=>r.id===x.id);y.done=Date.now();y.paid=priced(v.paid)?+v.paid:'';y.sample=false},buy?'Marked as bought':'Marked as done',closeAll,true),'compact')
}
function removeFrom(n,id){n.items=n.items.filter(x=>x.id!==id);for(let x of n.items){if(x.related)x.related=x.related.filter(i=>i!==id);if(x.next===id)x.next=''}}
function clearExamples(){
 commit(n=>{
 let keep=new Set(n.items.filter(x=>!x.sample).map(x=>x.id));
 for(let x of n.items)if(keep.has(x.id)&&x.related)for(let k of x.related)keep.add(k);
 n.items=n.items.filter(x=>keep.has(x.id));
 if(!n.items.some(x=>x.type==='want'))n.settings.nextSerial=1;
 for(let x of n.items){x.sample=false;if(x.related)x.related=x.related.filter(i=>keep.has(i));if(x.next&&!keep.has(x.next))x.next=''}
 n.people=n.people.filter(p=>!p.sample||n.items.some(x=>x.who===p.id));n.people.forEach(p=>p.sample=false)
 },'Examples removed',()=>{reset();closeAll()},true)
}
function search(){
 let d=sheet('Search',input('query','','type="search" autofocus placeholder="Search wants, tasks, people and notes…" aria-label="Search everything"')+'<div class="results"></div>'),q=$('[name=query]',d);
 function results(){const key=q.value.trim().toLowerCase();const priorityType=({wants:'want',tasks:'task',vault:'note'})[page];let all=[...data.people,...data.items].sort((a,b)=>Number(b.type===priorityType)-Number(a.type===priorityType)).filter(x=>[x.name,x.title,x.note,x.notes,x.list,x.body,x.folder,x.reason,x.time,x.due,x.serial&&serial(x),...(x.tags||[]),...(x.links||[]),...(x.subs?.map(s=>s.name)||[]),person(x.who)?.name,x.cat&&cat(x.cat).name].filter(Boolean).join(' ').toLowerCase().includes(key));
 $('.results',d).innerHTML=all.map(x=>rowAction((x.type?'open:':'gifts:')+x.id,({want:'Heart',task:'SquareCheckBig',note:'Bookmark'})[x.type]||'User',x.title||x.name,x.done?'Completed':x.archive?'Archived':x.serial?serial(x):x.due?nice(x.due):x.list||x.folder||'')).join('')||'<p>No results found.</p>'}
 q.oninput=results;results()
}

function filters(){
 const sorting=['Newest','Oldest','Name','Favourites first','Priority','Due date',['Price ↑','Price · low to high'],['Price ↓','Price · high to low'],'Recently completed'];
 sheet('Filter and sort',field('Sort by',select('sort',sorting,wf.sort,'Sort by'))+
 pair(field('Group by',select('group',[['Theme','Theme'],['List','None']],wf.group,'Group by')),field('Theme',select('cat',[['','All themes'],...catOpts()],wf.cat,'Theme')))+
 (!recipient?field('For',select('who',[['','Everyone'],['me','Myself'],...peopleOpts().slice(1)],wf.who,'For')):'')+
 pair(field('Priority',priority(wf.priority,true)),field('Currency',select('cur',[['','All currencies'],...currencies],wf.cur,'Currency')))+
 pair(field('Min. estimate',num('min',wf.min)),field('Max. estimate',num('max',wf.max)))+
 checkbox('fav','yes','Favourites only',wf.fav)+
 (ofType('want').some(x=>x.archive)?btn('archiveView',svg('Archive',17)+'View archived wants','text'):''),
 'Apply filters',(v,d)=>{
 if(v.min&&v.max&&+v.min>+v.max)return problem(d,'The maximum needs to be at least the minimum.');
 Object.assign(wf,v,{fav:!!v.fav});collapsed.clear();closeAll();render()
 },'compact',btn('clearFilters','Reset','secondary'))
}
function taskFilters(){
 sheet('Filter and sort',field('Show',select('view',[['Day','Selected day'],['All','All open tasks'],'Tomorrow','Upcoming','Overdue',['Undated','No date'],['Completed','Done']],tf.view,'Show'))+field('List',select('list',[['','All lists'],...unique(ofType('task').map(x=>x.list))],tf.list,'List'))+field('Priority',priority(tf.priority,true))+field('Sort by',select('sort',[['Due date','Date and time'],'Priority','Newest','Oldest','Name','Recently completed'],tf.sort,'Sort by')),'Apply',v=>{Object.assign(tf,v);if(v.view==='Completed')collapsed.delete('finished');closeAll();window.scrollTo(0,0);render()},'compact',btn('resetTasks','Reset','secondary'))
}
function dateButtons(due){
 return [[day(),'Today'],[shift(day(),1),'Tomorrow'],['','No date']].map(([v,t])=>btn('due:'+v,t,due===v?'selected':'','',`aria-pressed="${v===due}"`)).join('')
}

function noteFilters(){
 sheet('Vault',field('Tag',select('tag',[['','All tags'],...unique(ofType('note').flatMap(x=>x.tags))],vf.tag))+field('Sort by',select('sort',['Newest','Oldest','Name','Favourites first'],vf.sort)),'Apply',v=>{Object.assign(vf,v);closeOne();render()},'compact')
}
function settings(){
 const s=data.settings;
 sheet('Settings',field('Default currency',select('cur',currencies,s.cur,'Default currency'))+
 rowAction('go:insights','ChartNoAxesCombined','Insights & history')+rowAction('categories','Tags','Themes')+rowAction('go:people','Users','People & gifts')+rowAction('budget','Wallet','Monthly budget',s.cur)+
 `<h3>Your data</h3><p class="hint">Stored only in this browser or installed app. No account or sync. Back up before changing devices, deleting the app or clearing site data.</p>`+
 rowAction('export','FileSpreadsheet','Export CSV')+rowAction('backup','Download','Save full backup','JSON')+rowAction('restore','Upload','Restore from backup')+
 (sampleBtn()?rowAction('samples','Eraser','Clear examples'):'')+
 '<p class="hint">On iPhone, open this app in Safari, tap Share, then Add to Home Screen. Open the installed app before entering data or restoring your backup.</p>'+
 '<p class="fine">Wants 4.0 · '+(navigator.serviceWorker?.controller?'Offline cache active':'Local storage')+'</p>','Save settings',v=>commit(n=>Object.assign(n.settings,v),'Settings saved',()=>{statsCur='';closeAll()}))
}
function budget(){
 const cur=page==='insights'&&statsCur?statsCur:data.settings.cur;
 sheet('Monthly budget',field('Limit for each month ('+cur+')',num('limit',data.settings.budgets[cur]))+'<p class="hint">Set a separate limit for each currency in Insights. Leave blank to remove the limit.</p>','Save budget',v=>commit(n=>{if(+v.limit)n.settings.budgets[cur]=+v.limit;else delete n.settings.budgets[cur]},'Budget updated',closeOne),'compact')
}


function download(body,type,ext){
 const blob=new Blob([body],{type}),a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download='Wants-'+day()+'.'+ext;
 (topLayer()||document.body).append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(a.href),60000)
}
function csv(){
 const header=['ID','Type','Title','Status','Added (UTC)','Completed (UTC)','Archived (UTC)','Target or due','Category','Recipient','Currency','Estimate','Paid','Set aside','Priority','Favourite','Links','Notes','List','Repeats','Subtasks','Folder','Tags','Response','Related IDs','Birthday','Example','Task time (local)','Want number','When or why'];
 const stamp=t=>t?new Date(t).toISOString():'';
 const rows=data.items.map(x=>[x.id,x.kind||x.type,x.title,x.done?(x.kind==='buy'?'Bought':'Done'):x.archive?'Archived':'Open',stamp(x.created),stamp(x.done),stamp(x.archive),x.due,x.cat&&cat(x.cat).name,person(x.who)?.name,x.cur,x.price,x.paid,x.saved,x.priority,!!x.fav,x.links.join('\n'),x.notes,x.list,x.repeat,x.subs?.map(s=>(s.done?'[x] ':'[ ] ')+s.name).join('\n'),x.folder,x.tags?.join(', '),x.body,(x.related||ofType('note').filter(y=>y.related.includes(x.id)).map(y=>y.id)).join(', '),'',!!x.sample,x.time,x.serial,x.reason]);
 for(const p of data.people){let r=Array(header.length).fill('');r[0]=p.id;r[1]='person';r[2]=p.name;r[4]=stamp(p.created);r[17]=p.note;r[25]=p.birthday;r[26]=!!p.sample;rows.push(r)}
 function quote(v){let s=String(v??'');if(/^\s*[+=@-]|^[\t\r\n]/.test(s))s="'"+s;return '"'+s.replaceAll('"','""')+'"'}
 download('\uFEFF'+[header,...rows].map(r=>r.map(quote).join(',')).join('\r\n'),'text/csv;charset=utf-8','csv')
}
// Backups are external input. Reject unknown schema versions and invalid references
// before offering to replace the user's device-local data.
function validate(n){
 const ok=b=>{if(!b)throw Error('Invalid data')},str=v=>typeof v==='string',strings=a=>Array.isArray(a)&&a.every(str),validAmt=v=>!priced(v)||(typeof v==='number'&&v>=0&&Number.isFinite(v)),date=s=>!s||(str(s)&&/^\d{4}-\d\d-\d\d$/.test(s)&&day(cal(s))===s),stamp=v=>typeof v==='number'&&v>0&&v<8640000000000000;
 const settings=n.settings;
 ok(n.schema===1&&Array.isArray(n.people)&&Array.isArray(n.items)&&Array.isArray(n.cats)&&n.cats.length&&currencies.includes(settings.cur)&&['Grid','List'].includes(settings.layout)&&['Light','Dark','System'].includes(settings.mode)&&Object.entries(settings.budgets).every(([k,v])=>currencies.includes(k)&&validAmt(v)));
 const ids=new Set();
 for(const x of [...n.cats,...n.people,...n.items]){ok(str(x.id)&&/^[a-zA-Z0-9_-]{1,120}$/.test(x.id)&&!ids.has(x.id));ids.add(x.id)}
 for(const c of n.cats)ok(str(c.name)&&colors.includes(c.color)&&catIcons.includes(c.icon));
 for(const p of n.people)ok(str(p.name)&&colors.includes(p.color)&&stamp(p.created)&&date(p.birthday)&&str(p.note));
 for(const x of n.items){
 ok(str(x.title)&&stamp(x.created)&&(!x.done||stamp(x.done))&&(!x.archive||stamp(x.archive))&&date(x.due)&&strings(x.links)&&x.links.every(a=>url(a)&&url(a)===a)&&['want','note','task'].includes(x.type)&&(!x.notes||str(x.notes))&&['High','Normal','Low'].includes(x.priority));
 // Old image fields may be present in version 1 backups. They are never displayed or fetched.
 if(x.type==='want')ok((x.reason==null||str(x.reason))&&['buy','do'].includes(x.kind)&&n.cats.some(c=>c.id===x.cat)&&(!x.who||n.people.some(p=>p.id===x.who))&&currencies.includes(x.cur)&&[x.price,x.saved,x.paid].every(validAmt)&&(!x.photo||str(x.photo)&&/^(cover[0-5]\.webp|data:image\/jpeg;base64,[a-z0-9+/=]+)$/i.test(x.photo)));
 if(x.type==='task')ok((!x.time||str(x.time)&&/^([01]\d|2[0-3]):[0-5]\d$/.test(x.time)&&x.due)&&(!x.anchor||Number.isInteger(x.anchor)&&x.anchor>=1&&x.anchor<=31)&&(!x.next||n.items.some(y=>y.id===x.next&&y.type==='task'))&&str(x.list)&&(!x.repeat||['Daily','Weekly','Monthly','Yearly'].includes(x.repeat))&&Array.isArray(x.subs)&&x.subs.every(s=>str(s.name)&&typeof s.done==='boolean'));
 if(x.type==='note')ok(str(x.body)&&str(x.folder)&&strings(x.tags)&&strings(x.related)&&x.related.every(k=>n.items.some(y=>y.id===k&&y.type!=='note')));
 }
 return prepare(n)
}
$('#import').onchange=async e=>{
 const file=e.target.files[0];e.target.value='';if(!file)return;
 try{
 const restored=validate(JSON.parse(await file.text()));
 confirmAction('Replace local data?',`This backup includes ${count(restored.items.length,'item')} and ${count(restored.people.length,'person','people')}. It will replace all current items, people and settings on this device. Save a backup first if you need to keep them.`,'Restore',()=>commit(n=>Object.assign(n,restored),'Backup restored',()=>{statsCur='';selected=day();expanded=true;reset();go('tasks')},true))
 }catch{toast('Invalid Wants backup. Your data hasn’t changed.')}
};
function quick(){
 sheet('Add',rowAction('new:task','ListChecks','Task')+rowAction('new:want','Heart','Want')+rowAction('new:note','Bookmark','Vault note')+rowAction('person','UserPlus','Person'),null,null,'compact')
}

function syncTime(d){
 const time=$('[name=time]',d);if(!time)return;
 const dated=!!$('[name=due]',d).value;
 time.disabled=!dated;
 if(!dated)time.value='';
 $('.clearTime',d).hidden=!time.value;
}
let startPoint;
document.addEventListener('touchstart',ev=>{
 const t=ev.touches[0];
 startPoint=ev.touches.length===1&&ev.target.closest('.calendar')&&t.clientX>20?{x:t.clientX,y:t.clientY}:null
},{passive:true});
document.addEventListener('touchend',ev=>{
 if(!startPoint)return;
 const t=ev.changedTouches[0],dx=t.clientX-startPoint.x,dy=t.clientY-startPoint.y;
 startPoint=null;
 if(Math.abs(dx)>50&&Math.abs(dx)>1.5*Math.abs(dy)&&!topLayer()){if(ev.cancelable)ev.preventDefault();turnCalendar(dx<0?1:-1)}
},{passive:false});
document.addEventListener('input',ev=>{
 if(ev.target.name==='time'&&topLayer())syncTime(topLayer())
});


document.addEventListener('change',e=>{
 if(e.target.name==='statsCur'){statsCur=e.target.value;render()}
 if(e.target.name==='vaultFolder'){vf.folder=e.target.value;render()}
 if(e.target.name==='due'&&topLayer()&&$('.dateseg',topLayer())){$('.dateseg',topLayer()).innerHTML=dateButtons(e.target.value);syncTime(topLayer())}
});
document.addEventListener('click',e=>{
 const b=e.target.closest('[data-a]');if(!b||busy)return;
 const [a,k,i]=b.dataset.a.split(':'),x=item(k),d=topLayer();
 switch(a){

 case 'today':return chooseDate(day(),true);
 case 'date':return chooseDate(k);
 case 'jump':return jump();
 case 'toggleCal':return toggleCalendar();
 case 'step':return turnCalendar(+k);
 case 'fold':if(collapsed.has(k))collapsed.delete(k);else collapsed.add(k);break;
 case 'menu':return menu();
 case 'move':return reschedule(x);
 case 'moveTo':return d.applyDate(i);
 case 'clearTime':$('[name=time]',d).value='';syncTime(d);d.dirty=true;return;
 case 'card':return copy(wholeCard(x),'Card copied');
 case 'check':{
  if(!x)return;
  if(!x.done)collapsed.delete('finished');
  b.closest('.task').classList.add(x.done?'unchecking':'checking');
  return finish(x)
 }

 case 'go':return go(k);
 case 'close':
 if(d?.dirty&&d.classList.contains('editor'))return confirmAction('Discard changes?','The changes in this form haven’t been saved.','Discard',()=>{closeOne();closeOne()});
 return closeOne();
 case 'undo':if(undoFn)undoFn();return;
 case 'new':return edit(k);
 case 'edit':return edit(x.type,k);
 case 'open':return detail(k);
 case 'more':return more(x);
 case 'quick':return quick();
 case 'settings':return settings();
 case 'search':return search();
 case 'budget':return budget();
 case 'export':return csv();
 case 'backup':return download(JSON.stringify(data),'application/json','json');
 case 'restore':return $('#import').click();
 case 'samples':return clearExamples();
 case 'copyLink':return copy(x.links[i]);
 case 'copyCode':return copy(b.nextElementSibling.textContent);
 case 'copy':return copy(x.body);
 case 'archive':return archive(x);
 case 'finish':return finish(x);
 case 'delete':return confirmAction('Delete this item?',x.title+' will also be unlinked from related items.','Delete',()=>commit(n=>removeFrom(n,k),'Deleted',closeAll,true));
 case 'fav':return commit(n=>{const y=n.items.find(r=>r.id===k);y.fav=!y.fav;y.sample=false},'',()=>{if(d)b.outerHTML=fav({...x,fav:!x.fav})});
 case 'sub':return commit(n=>{let y=n.items.find(r=>r.id===k);y.subs[i].done=!y.subs[i].done;y.sample=false;y.touched=true},'',()=>{closeOne();detail(k)});
 case 'addLink':case 'addSub':{
 const target=$(a==='addLink'?'.linkList':'.subList',d);target.insertAdjacentHTML('beforeend',a==='addLink'?linkInput():subInput());$('input:not([type=checkbox])',target.lastElementChild).focus();return
 }
 case 'minus':d.dirty=true;b.closest('.subline').remove();return;
 case 'due':$('[name=due]',d).value=k;$('.dateseg',d).innerHTML=dateButtons(k);syncTime(d);d.dirty=true;return;
 case 'links':return sheet(x.title,showLinks(x));
 case 'resetTasks':reset('tasks');closeAll();break;
 case 'resetNotes':reset('vault');closeAll();break;
 case 'archiveView':reset('wants');wf.view='Archived';closeAll();break;
 case 'view':collapsed.clear();wf.view=k;wf.who='';if(k==='Completed')wf.sort='Recently completed';else if(wf.sort==='Recently completed')wf.sort='Newest';break;
 case 'who':wf.who=wf.who===k?'':k;break;
 case 'filter':return filters();
 case 'clearFilters':{let view=wf.view;reset('wants');if(view!=='Archived')wf.view=view;if(view==='Completed')wf.sort='Recently completed';closeAll();break}
 case 'gifts':return go('wants',k);
 case 'gift':return edit('want','',k);
 case 'person':case 'personInline':return editPerson(k,a==='personInline');
 case 'category':case 'catInline':return editCategory(k,a==='catInline');
 case 'categories':return manageCats();
 case 'deletePerson':return confirmAction('Remove '+person(k).name+'?','Their gifts will stay in your wishlist, assigned to yourself.','Remove',()=>commit(n=>{n.people=n.people.filter(p=>p.id!==k);for(let y of n.items)if(y.who===k)y.who=''},'Person removed',()=>{closeAll();wf.who=''},true));
 case 'deleteCat':{
 const other=data.cats.find(c=>c.id!==k);
 return confirmAction('Remove theme?','Existing wants will move to '+other.name+'.','Remove',()=>commit(n=>{n.cats=n.cats.filter(c=>c.id!==k);for(let y of n.items)if(y.cat===k)y.cat=other.id},'Category removed',()=>{closeAll();wf.cat=''},true))
 }


 case 'taskFilter':return taskFilters();
 case 'noteFilter':return noteFilters();

 case 'noteFav':vf.fav=!vf.fav;break;
 case 'period':period=k;break;
 default:return
 }
 render();if(['view','period'].includes(a))window.scrollTo(0,0)
});
document.addEventListener('keydown',e=>{if(!topLayer()&&(e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='k'){e.preventDefault();search()}});
async function start(){
 try{
 await database();setInterval(watchDay,30000);
 let st=await read();revision=st?.revision||0;
 if(st)data=prepare(st.data);else await write(demo());
 if('BroadcastChannel' in window){channel=new BroadcastChannel('Wants-'+location.pathname);channel.onmessage=ev=>{if(ev.data>revision){stale=true;refresh()}}}

 document.addEventListener('visibilitychange',()=>{if(!document.hidden){watchDay();refresh();if(!topLayer())render()}});
 render();
 }catch(err){
 console.error(err);$('#main').innerHTML=`<div class="empty"><h2>Wants couldn’t open</h2><p>Open in Safari and check that site storage is enabled. No changes were saved.</p>${btn('retry','Try again','primary')}</div>`;$('[data-a=retry]').onclick=()=>location.reload()
 }
}
start();
if('serviceWorker' in navigator&&window.isSecureContext&&location.protocol!=='file:')navigator.serviceWorker.register('./sw.js',{scope:'./'}).catch(()=>{});

