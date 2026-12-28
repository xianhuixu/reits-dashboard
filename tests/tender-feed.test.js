const test=require('node:test');
const assert=require('node:assert/strict');
const {merge}=require('../tender-feed');
test('tender feed supplements news without collapsing related services',()=>{
 const base={date:'2026-09-14',tag:'招投标'};
 const prefix='某基础设施公募REITs发行及相关服务采购项目';
 const news=[{...base,title:prefix+'法律服务',url:'https://old.example'}];
 const tenders=[{...base,title:prefix+'法律服务',url:'https://official.example'},{...base,title:prefix+'审计服务',url:'https://official.example/a'}];
 const rows=merge(news,tenders);
 assert.equal(rows.length,2);
 assert.equal(rows.find(x=>x.title.endsWith('法律服务')).url,'https://official.example');
 assert.equal(news[0].url,'https://old.example');
});
test('original notice wins over repost regardless of feed order',()=>{
 const base={title:'雄安机构间REITs专项计划管理人项目',date:'2026-12-23'};
 const original={...base,verification:'official',source:'websearch',url:'https://official.example'};
 const repost={...base,verification:'repost',source:'websearch',url:'https://repost.example'};
 assert.equal(merge([original],[repost])[0].url,original.url);
 assert.equal(merge([repost],[original])[0].url,original.url);
});
test('main feed failure does not suppress independent public search',async()=>{
 const fs=require('node:fs'),vm=require('node:vm');
 const row={title:'已核实REITs选聘公告',date:new Date().toISOString().slice(0,10),source:'websearch',verification:'official'};
 function element(){return {textContent:'',children:[],replaceChildren(){this.children=[];},append(e){this.children.push(e);},prepend(e){this.children.unshift(e);},closest(){return null;}}}
 const host=element(), window={document:{getElementById(){return host},createElement:element}};
 const fetch=async path=>path==='tenders.json'?{ok:false}:{ok:true,json:async()=>({items:[row],status:'partial',checkedAt:new Date().toISOString()})};
 vm.runInNewContext(fs.readFileSync(require.resolve('../tender-feed'),'utf8'),{window,document:window.document,fetch,AbortController,setTimeout,clearTimeout,Date});
 const result=await window.ReitsTenders.load({items:[],tags:[]});
 assert.equal(result.items.length,1);
 assert.equal(result.items[0].title,row.title);
 assert.ok(host.children.some(el=>el.textContent.includes('独立检索补充')));
 assert.ok(host.children.some(el=>el.textContent.includes('本轮抓取失败')));
});
