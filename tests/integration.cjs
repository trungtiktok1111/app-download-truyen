'use strict';
// Simulates the Mobile controller with an in-memory store and native bridge.
const fs=require('node:fs'),vm=require('node:vm'),path=require('node:path'),assert=require('node:assert/strict');
const root=path.resolve(__dirname,'../app/src/main/assets'),html=fs.readFileSync(path.join(root,'index.html'),'utf8');
const nodes=new Map();function fake(){return {value:'',type:'text',textContent:'',checked:false,disabled:false,children:[],dataset:{},classList:{toggle(){}},append(...x){this.children.push(...x)},replaceChildren(...x){this.children=x},querySelectorAll(){return []},addEventListener(){},click(){}}}
for(let match of html.matchAll(/<([a-z]+)[^>]*\bid="([^"]+)"[^>]*>/g)){let node=fake();node.type=match[0].match(/type="([^"]+)"/)?.[1]||'text';node.value=match[0].match(/value="([^"]+)"/)?.[1]||'';nodes.set(match[2],node)}
nodes.get('filter').value='all';
let navigation=['library','catalog','chapters','collect','export'].map(nav=>({...fake(),dataset:{nav}}));
let document={getElementById:id=>nodes.get(id),createElement:fake,createDocumentFragment:fake,querySelectorAll:q=>q==='[data-nav]'?navigation:[]};
let jobs=new Map(),records=new Map();let store={jobs:async()=>[...jobs.values()].map(x=>structuredClone(x)),getJob:async id=>structuredClone(jobs.get(id)),saveJob:async j=>jobs.set(j.id,structuredClone(j)),chapters:async id=>[...records.values()].filter(x=>x.jobId===id).map(x=>structuredClone(x)),saveChapter:async r=>records.set(r.jobId+'|'+r.url,structuredClone(r)),removeChapter:async(id,u)=>records.delete(id+'|'+u),deleteJob:async id=>jobs.delete(id)};
let page=1,source='https://example.test/sach',list=()=>({links:[{url:source+'/chuong-'+(page*2-1),title:'Chương '+(page*2-1)},{url:source+'/chuong-'+(page*2),title:'Chương '+(page*2)}],page,scope:'mock',title:'Truyện kiểm thử',author:'Mẫu',cover:''});
let native={call:async(a,x)=>{switch(a){case 'authorize':return !!x.accepted;case 'sourceUrl':return source;case 'scan':return list();case 'advance':return page<3?(page++,true):false;case 'openSource':case 'stayAwake':return true;default:throw Error('Unsupported fixture action '+a)}},save:async()=>true};
const ctx=vm.createContext({document,window:{scrollTo(){}},location:new URL('https://appassets.androidplatform.net/assets/index.html'),URL,URLSearchParams,Map,Set,console,clearTimeout,setTimeout:(fn,ms)=>setTimeout(fn,Math.max(1,Math.min(ms,1))),structuredClone,crypto,Store:store,Native:native,confirm:()=>true,navigator:{},scanSource:function scanSource(){},advanceSource:function advanceSource(){},Blob,TextEncoder});
vm.runInContext(fs.readFileSync(path.join(root,'core.js'),'utf8'),ctx);
vm.runInContext(fs.readFileSync(path.join(root,'app.js'),'utf8'),ctx);
const run=s=>vm.runInContext(s,ctx);
(async()=>{await new Promise(r=>setTimeout(r,10));assert.equal(run('job'),null);assert(navigation.slice(1).every(x=>x.disabled));
 nodes.get('sourceEnter').value=source;await nodes.get('newJob').onclick();assert(run('job'));assert(navigation.every(x=>!x.disabled));
 nodes.get('rights').checked=true;await nodes.get('grant').onclick();nodes.get('expected').value='6';nodes.get('expectedPages').value='3';await nodes.get('scan').onclick();assert.equal(run('job.items.length'),6);assert.equal(run('job.pages.length'),3);assert.equal(run('auditData().difference'),0);
 let id=run('job.id');await store.saveChapter({jobId:id,url:source+'/chuong-1',state:'done',title:'Chương 1',paragraphs:['Dữ liệu tự tạo để kiểm thử phục hồi.'],hash:'mock-hash',len:40,warnings:[]});await run('openJob(job.id)');assert.equal(run('counters().done'),1);assert.equal(run('counters().pending'),5);assert.equal(nodes.get('done').textContent,'1');assert.equal(nodes.get('rights').checked,false);
 run(`getChapter=async c=>({jobId:job.id,url:c.url,state:'done',title:c.title,paragraphs:['Văn bản kiểm thử do công cụ tạo.'],hash:c.url,len:40,warnings:[]})`);nodes.get('rights').checked=true;await nodes.get('grant').onclick();await nodes.get('collect').onclick();assert.equal(run('counters().done'),6);assert.equal((await store.chapters(id)).length,6);
 // A source-wide refusal stops once; it is not counted as an individual chapter error.
 await run('Promise.all(chosen().map(c=>Store.removeChapter(job.id,c.url)))');run('records.clear();render()');
 run("globalThis.networkCalls=0;getChapter=async()=>{networkCalls++;throw new DownloadError('HTTP 403 – nguồn từ chối truy cập','access')}");
 await run('collect(false)');assert.equal(run('networkCalls'),1);assert.equal(run('counters().errors'),0);assert.equal(run('job.sourceGate.type'),'access');assert(nodes.get('collect').disabled);
 await run('collect(false)');assert.equal(run('networkCalls'),1);
 // An explicitly authorized single-chapter recheck receiving 429 starts a cooldown.
 run("getChapter=async()=>{networkCalls++;throw new DownloadError('HTTP 429','rate',120)}");
 await run('preview()');assert.equal(run('networkCalls'),2);assert.equal(run('job.sourceGate.type'),'rate');assert(nodes.get('preview').disabled);
 let until=run('guardUntil');await run('preview()');assert.equal(run('networkCalls'),2);assert.equal(run('guardUntil'),until);
 console.log('PASS source gates: 403 stops once, no chapter error, no automatic retries, 429 cooldown not extended.');
 console.log('PASS Mobile controller: tạo dự án từ URL, quét 3 trang động, khôi phục kho lưu mô phỏng, tiếp tục chỉ mục chưa tải.');
})().catch(e=>{console.error(e);process.exitCode=1});
