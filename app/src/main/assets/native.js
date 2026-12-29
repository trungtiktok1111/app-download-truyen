'use strict';
const Native=(()=>{
let n=0,pending=new Map();
function call(action,args={}){return new Promise((resolve,reject)=>{if(!window.AndroidHost){reject(Error('Ứng dụng Android chưa kết nối'));return}let id=String(++n);let t=setTimeout(()=>{pending.delete(id);reject(Error('Hết thời gian chờ: '+action))},90000);pending.set(id,{resolve,reject,t});try{AndroidHost.request(id,action,JSON.stringify(args))}catch(e){clearTimeout(t);pending.delete(id);reject(e)}})}
window.nativeReply=(id,result,error)=>{let p=pending.get(id);if(!p)return;pending.delete(id);clearTimeout(p.t);if(error)p.reject(Error(error));else p.resolve(result)};
function read64(blob){return new Promise((resolve,reject)=>{let r=new FileReader();r.onload=()=>resolve(String(r.result).split(',')[1]);r.onerror=()=>reject(r.error);r.readAsDataURL(blob)})}
async function save(blob,name){let start=await call('exportStart',{name,mime:blob.type||'application/octet-stream'});let token=start.token;try{for(let i=0;i<blob.size;i+=256*1024)await call('exportChunk',{token,data:await read64(blob.slice(i,i+256*1024))});return await call('exportFinish',{token})}catch(e){await call('exportCancel',{token}).catch(()=>{});throw e}}
return {call,save};
})();
