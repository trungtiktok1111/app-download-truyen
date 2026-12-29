'use strict';
const Store=(()=>{
let opening;function db(){if(!opening)opening=new Promise((resolve,reject)=>{let r=indexedDB.open('TruyenExportV2',1);r.onupgradeneeded=()=>{let d=r.result;d.createObjectStore('jobs',{keyPath:'id'});let c=d.createObjectStore('chapters',{keyPath:['jobId','url']});c.createIndex('job','jobId');};r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error);r.onblocked=()=>reject(Error('Cơ sở dữ liệu đang bị khóa bởi tab khác.'))});return opening}
async function request(store,mode,fn){let d=await db();return new Promise((resolve,reject)=>{let t=d.transaction(store,mode),r;try{r=fn(t.objectStore(store))}catch(e){t.abort();reject(e);return}t.oncomplete=()=>resolve(r?.result);t.onerror=()=>reject(t.error);t.onabort=()=>reject(t.error||Error('Không lưu được dữ liệu.'))})}
const jobs=()=>request('jobs','readonly',s=>s.getAll());
const getJob=id=>request('jobs','readonly',s=>s.get(id));
const saveJob=job=>request('jobs','readwrite',s=>s.put(job));
const chapters=id=>request('chapters','readonly',s=>s.index('job').getAll(IDBKeyRange.only(id)));
const saveChapter=r=>request('chapters','readwrite',s=>s.put(r));
const removeChapter=(id,url)=>request('chapters','readwrite',s=>s.delete([id,url]));
async function deleteJob(id){let d=await db();return new Promise((resolve,reject)=>{let t=d.transaction(['jobs','chapters'],'readwrite');t.objectStore('jobs').delete(id);let r=t.objectStore('chapters').index('job').openCursor(IDBKeyRange.only(id));r.onsuccess=()=>{let c=r.result;if(c){c.delete();c.continue()}};t.oncomplete=resolve;t.onerror=()=>reject(t.error);t.onabort=()=>reject(t.error)})}
return {jobs,getJob,saveJob,chapters,saveChapter,removeChapter,deleteJob};
})();
