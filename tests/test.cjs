'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),C=require('../app/src/main/assets/core.js'),F=require('../app/src/main/assets/formats.js'),{scanSource,advanceSource}=require('../app/src/main/assets/scanner.js');
const url=n=>'https://example.test/sach/chuong-'+n;
function item(n,t){return {url:url(n),title:t||'Chương '+n}}
let pages=[{page:2,links:[item(5),item(4),item('4-b','Chương 4: bản khác'),item(8,'Chương 6: lệch số')]},{page:1,links:[item(1),item(2),item(2),{url:'https://example.test/sach/thong-bao',title:'Thông báo'}]}],old=[{url:url(2),selected:false}];
let items=C.rebuild(pages,old);assert.deepEqual(items.map(x=>x.title),['Chương 1','Chương 2','Thông báo','Chương 5','Chương 4','Chương 4: bản khác','Chương 6: lệch số']);assert.equal(items[1].selected,false);assert.equal(items[5].urlN,4);
let records=new Map([[url(1),{hash:'abc'}],[url(2),{hash:'abc'}]]);
let a=C.audit(items,pages,8,3,records);assert.equal(a.items,7);assert.equal(a.repeatedURLs,1);assert.deepEqual(a.missingPages,[[3,3]]);assert.deepEqual(a.missingNumbers,[[3,3],[7,8]]);assert.equal(a.duplicateNumbers[0].n,4);assert.equal(a.mismatch[0].url,8);assert.deepEqual(a.reverse,[5]);assert.deepEqual(a.duplicateContents,[[1,2]]);
// 15 dynamic list pages, 1442 unique numbered items, order supplied by source
let big=[];for(let p=1;p<=15;p++){let links=[];for(let n=(p-1)*100+1;n<=Math.min(p*100,1442);n++)links.push(item(n));big.push({page:p,links});}let b=C.rebuild(big.reverse());assert.equal(b.length,1442);assert.equal(b.at(-1).n,1442);let ba=C.audit(b,big,1442,15);assert.equal(ba.difference,0);assert.equal(ba.missingNumbers.length,0);
assert.deepEqual(C.parts([1,2,3,4,5],2),[[1,2],[3,4],[5]]);
assert.equal(C.canonical(url(1)+'?utm_source=x#abc'),url(1));assert.equal(C.retrySeconds('120'),120);
// Minimal DOM fixture. Actual Chromium is not installed in this runtime.
global.location=new URL('https://example.test/sach');global.document={body:{},documentElement:{},title:'Sách thử',querySelector:()=>null};
let current=1;
function links(){return [1,2].map(i=>({getAttribute:()=>'/sach/chuong-'+((current-1)*2+i),innerText:'Chương '+((current-1)*2+i),getClientRects:()=>[1],closest:()=>null}));}
let next={textContent:'›',getAttribute:()=>'',getClientRects:()=>[1],closest:()=>null,get disabled(){return current>=3},click(){current++}};
let root={querySelectorAll:()=>[...links(),{getAttribute:()=>'/sach/thong-bao',innerText:'Thông báo',getClientRects:()=>[1],closest:()=>null},{getAttribute:()=>'/khac/chuong-99',innerText:'Chương 99',getClientRects:()=>[1],closest:()=>null}]};
document.querySelectorAll=q=>q==='#toc'?[root]:q==='a[href]'?root.querySelectorAll():q==='#next'?[next]:q.startsWith('.pagination .active')?[{textContent:String(current)}]:[];
let conf={prefix:'/sach/',pattern:'(?:^|/)chuong-[^/]+',link:'a[href]',container:'#toc',special:true};let s1=scanSource(conf);assert.equal(s1.links.length,3);assert.equal(s1.page,1);assert(advanceSource('#next',1));let s2=scanSource(conf);assert.equal(s2.page,2);assert.notEqual(C.pageSignature(s1.links),C.pageSignature(s2.links));assert(advanceSource('#next',2));assert(!advanceSource('#next',3));
(async()=>{let meta={title:'Sách thử – Ánh trăng',author:'Tác giả mẫu'},chapters=[{title:'Chương 1',paragraphs:['Đây là văn bản thử nghiệm tự tạo.','Tiếng Việt & dấu < >.']},{title:'Chương 2',paragraphs:['Nội dung chương thứ hai trong bộ dữ liệu thử.']}];let out=process.argv[2]||require('os').tmpdir();for(let ext of ['epub','docx'])fs.writeFileSync(path.join(out,'sample.'+ext),Buffer.from(await F[ext](meta,chapters).arrayBuffer()));fs.writeFileSync(path.join(out,'sample.txt'),C.txt(meta,chapters));fs.writeFileSync(path.join(out,'sample.json'),JSON.stringify({...meta,chapters},null,2));console.log('PASS: 15 trang/1442 chương, giữ thứ tự, URL lặp, ngoại lệ số chương, đối soát, nút chuyển trang mô phỏng, chia tập, 4 định dạng.');})().catch(e=>{console.error(e);process.exitCode=1});
