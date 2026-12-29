'use strict';
// Standalone function: Chrome serializes it into the source tab.
function scanSource(cfg){
 const re=new RegExp(cfg.pattern,'i'),prefix=cfg.prefix;
 function link(a){let h=a.getAttribute('href');if(!h)return null;let u;try{u=new URL(h,location.href)}catch{return null}if(u.origin!==location.origin||!u.pathname.startsWith(prefix))return null;let rest=u.pathname.slice(prefix.length).replace(/\/$/,'');if(!rest||rest.includes('/'))return null;u.hash='';for(let k of [...u.searchParams.keys()])if(/^utm_/i.test(k)||/^(fbclid|gclid)$/i.test(k))u.searchParams.delete(k);let title=(a.innerText||a.textContent||a.title||'').trim().replace(/\s+/g,' ');if(!title)return null;return {url:u.href,title,numbered:re.test(u.pathname)||/^\s*(?:chương|chapter)\s*\d+/i.test(title)}}
 function visible(a){return a.getClientRects().length>0&&!a.closest('[hidden],[aria-hidden="true"]')}
 let all=[...document.querySelectorAll(cfg.link)].filter(visible),candidates=all.filter(a=>link(a)?.numbered),root=null,roots=[];
 if(cfg.container){roots=[...document.querySelectorAll(cfg.container)];if(!roots.length)throw Error('Không tìm thấy CSS vùng danh sách.')}
 else if(candidates.length>=2){
  let counts=new Map();for(let a of candidates){let p=a.parentElement;while(p&&p!==document.body&&p!==document.documentElement){counts.set(p,(counts.get(p)||0)+1);p=p.parentElement}}
  let max=Math.max(0,...counts.values());let eligible=[...counts].filter(([p,n])=>n>=Math.max(2,max*.95)&&n/Math.max(1,p.querySelectorAll(cfg.link).length)>=.55).map(([p,n])=>({p,n,total:p.querySelectorAll(cfg.link).length}));
  eligible.sort((a,b)=>a.total-b.total||b.n-a.n);root=eligible[0]?.p||null;if(root)roots=[root];
 }
 let pool=roots.length?[...new Set(roots.flatMap(r=>[...r.querySelectorAll(cfg.link)]))].filter(visible):all;
 // Keep source order. Do not mistake navigation shortcuts for actual entries.
 let links=pool.map(link).filter(x=>x&&(x.numbered||(cfg.special&&roots.length&& !/^(?:chương cuối|chương tiếp|trang tiếp|cuối|đầu|next|previous)$/i.test(x.title)))).filter(x=>!/^(?:chương cuối|chương tiếp|trang tiếp|cuối|đầu|next|previous)\s*[»›]?$/i.test(x.title));
 let active=[...document.querySelectorAll('.pagination .active,.pagination [aria-current="page"],.pager .active,[aria-current="page"]')].find(x=>/^\s*\d+\s*$/.test(x.textContent));let page=active?Number(active.textContent.trim()):null;
 let meta=(name)=>document.querySelector('meta[property="'+name+'"],meta[name="'+name+'"]')?.content?.trim()||'';
 let title=meta('og:title')||document.querySelector('h1')?.innerText?.trim()||document.title;
 return {links:links.map(({url,title})=>({url,title})),page,scope:cfg.container?'CSS chỉ định':root?'Tự nhận diện vùng mục lục':'Toàn trang (cần kiểm tra)',all:candidates.length,title,author:meta('author')||meta('book:author'),cover:meta('og:image')};
}
function advanceSource(sel,current){
 function valid(el){return el&&!el.disabled&&!el.closest('[aria-disabled="true"],.disabled,[hidden]')&&el.getClientRects().length>0}
 let el;if(sel)el=[...document.querySelectorAll(sel)].find(valid);else{
  let roots=[...document.querySelectorAll('.pagination,.pager,[aria-label*="pagination" i]')];
  for(let r of roots){let opts=[...r.querySelectorAll('a,button')];let n=opts.find(x=>valid(x)&&Number(x.textContent.trim())===current+1&&/^\d+$/.test(x.textContent.trim()));if(n){el=n;break}let active=[...r.querySelectorAll('.active,[aria-current="page"]')].find(x=>/^\d+$/.test(x.textContent.trim()));let next=active?.nextElementSibling;let x=next?.matches('a,button')?next:next?.querySelector('a,button');if(valid(x)&&!/(?:cuối|last|»)/i.test(x.textContent.trim())){el=x;break}let arrow=opts.find(x=>valid(x)&&/^(?:›|❯|>|trang tiếp|trang sau|next page)$/i.test(x.textContent.trim()));if(arrow){el=arrow;break}}
  if(!el){let r=document.querySelector('a[rel="next"]');if(valid(r)&&!/(?:chuong|chapter)[-_]/i.test(r.getAttribute('href')||''))el=r}
  if(!el){el=[...document.querySelectorAll('a,button')].find(x=>valid(x)&&/^(?:›|❯|>|trang tiếp|trang sau|next page)$/i.test(x.textContent.trim())&&!/(?:chuong|chapter)[-_]/i.test(x.getAttribute('href')||''))}
 }
 if(!valid(el))return false;el.click();return true;
}
if(typeof module!=='undefined')module.exports={scanSource,advanceSource};
