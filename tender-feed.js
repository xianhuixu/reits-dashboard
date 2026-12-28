/* 招投标专用数据与新闻合并；核查时间和公告日期分开展示。 */
(function(root){
  'use strict';
  function merge(news, tenders) {
    var seen=new Map();
    (news||[]).concat(tenders||[]).forEach(function(row){
      var key=String(row.date)+'|'+String(row.title).replace(/\s+/g,'').toLowerCase();
      var old=seen.get(key);
      // A verified original should never be displaced by a repost.
      function rank(x){return x&&(x.verification==='official'||['ctbpsp','ceb','xiongan','szwater'].includes(x.source))?2:x&&x.verification==='repost'?0:1;}
      if(!old||rank(row)>=rank(old))seen.set(key,row);
    });
    return Array.from(seen.values()).sort(function(a,b){return String(b.date).localeCompare(String(a.date));});
  }
  if(typeof module!=='undefined'&&module.exports)module.exports={merge:merge};
  if(!root.document)return;
  // 数据状态角标（data-status.js）：status 非 ok 或核查超 30 小时 → 「缓存 · as-of 最新公告日」
  function markCard(host,state){var card=host&&host.closest('.card');if(card&&state&&root.ReitsDataStatus)root.ReitsDataStatus.apply(card,state);}
  function show(payload, supplement) {
    var host=document.getElementById('tenderStatus');
    host.replaceChildren();
    var line=document.createElement('p');
    line.textContent='招投标：'+(payload.status==='ok'?'主源已核查':payload.status==='degraded'?'主源未完整取得，部分来源可用':'本轮抓取失败，保留历史公告')+' · 最新公告 '+(payload.latestBulletinDate||'暂无')+' · 核查 '+String(payload.checkedAt||'未提供').replace('T',' ').slice(0,16)+'（北京时间）';
    if(supplement&&supplement.status!=='failed') {
      line.textContent+=' · 独立检索补充 '+supplement.items.length+' 条';
    }
    host.append(line);
    var details=document.createElement('details'),summary=document.createElement('summary');
    summary.textContent='查看数据来源与更新状态';details.append(summary);
    var schedule=document.createElement('p');schedule.textContent=(payload.schedule||'主管道核查时间暂缺')+'；展示最近90天公告。';details.append(schedule);
    var independent=document.createElement('p');
    var searchAge=supplement?Date.now()-Date.parse(supplement.checkedAt):Infinity;
    independent.textContent=supplement
      ? '独立公开检索：'+(supplement.status==='failed'?'本轮失败，保留历史线索':'已补充 '+supplement.items.length+' 条线索')+' · 核查 '+String(supplement.checkedAt||'未提供').replace('T',' ').slice(0,16)+'（北京时间）'+(!Number.isFinite(searchAge)||searchAge>30*3600000?' · 核查超30小时':'')+'。'+(supplement.scope||'不代表全国全量覆盖')
      : '独立公开检索：暂未加载，主源和其他已取得的数据仍可使用。';
    details.append(independent);
    (payload.sources||[]).forEach(function(source){var p=document.createElement('p');p.textContent=source.name+'：'+({ok:'核查成功',partial:'部分取得',failed:'未成功'}[source.status]||'待核查')+'，本轮 '+source.count+' 条；最近成功 '+(source.lastSuccessAt?source.lastSuccessAt.replace('T',' ').slice(0,16):'暂无')+'。'+(source.scope||'');details.append(p);});
    var age=Date.now()-Date.parse(payload.checkedAt);
    if(!Number.isFinite(age)||age>30*3600000){var warning=document.createElement('p');warning.textContent='招投标核查已超过30小时或时间缺失，请检查定时任务。';warning.className='tender-warning';host.prepend(warning);}
    markCard(host,root.ReitsDataStatus&&root.ReitsDataStatus.fromTenders(payload));
    var a=document.createElement('a');a.href='https://ctbpsp.com/#/bulletinList?keyWords=reits';a.target='_blank';a.rel='noopener';a.textContent='打开指定主源搜索页';details.append(a);host.append(details);
  }
  root.ReitsTenders={load:async function(news){
    var controller=new AbortController(),timer=setTimeout(function(){controller.abort();},12000);
    try{
      async function read(path, primary) {
        var response=await fetch(path,{cache:'no-cache',signal:controller.signal});
        if(!response.ok)throw new Error(path+' 未加载');
        var data=await response.json();
        if(!Array.isArray(data.items)||(primary&&!Array.isArray(data.sources)))throw new Error(path+' 格式异常');
        return data;
      }
      // Isolated inputs: one fetch failure never hides the other source.
      var results=await Promise.allSettled([read('tenders.json',true),read('tenders-search.json',false)]);
      var primary=results[0].status==='fulfilled'?results[0].value:null;
      var supplement=results[1].status==='fulfilled'?results[1].value:null;
      if(!primary&&!supplement)throw new Error('招投标数据未加载');
      var data=primary||{status:'failed',items:[],sources:[],schedule:'主管道数据暂不可用'};
      var cutoff=new Date(Date.now()-90*86400000).toISOString().slice(0,10);
      var additional=(supplement?supplement.items:[]).filter(function(x){return x.date>=cutoff;});
      show(data,supplement);
      return Object.assign({},news,{items:merge(merge(news.items,data.items),additional),tags:Array.from(new Set((news.tags||['全部']).concat(['招投标'])))});
    }catch(error){var host=document.getElementById('tenderStatus');host.textContent='招投标专用数据暂不可用，当前显示新闻中的历史线索；请稍后刷新。';markCard(host,root.ReitsDataStatus&&root.ReitsDataStatus.make('cached',{note:'招投标专用数据未加载，显示新闻中的历史线索'}));return news;}
    finally{clearTimeout(timer);}
  }};
})(typeof window==='undefined'?globalThis:window);
