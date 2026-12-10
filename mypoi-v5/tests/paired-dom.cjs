// Run with jsdom 26 available. Only the browser shell and worker transport are simulated.
const {JSDOM} = require('jsdom');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const path = require('node:path');
const read = name => fs.readFileSync(path.join(__dirname, '..', name), 'utf8');
const release = JSON.parse(read('engine-latest.json'));
const sample = require('./baseline-clipboard.json').copied[0].split('\n')[29]
  .replace('/F/', '/M/').replace('/TESTER/ALICE+::1', '/OTHER/BOB+::2');
const delay = ms => new Promise(resolve => setTimeout(resolve, ms));
async function until(predicate, label) {
  for (let i = 0; i < 200; i++) {
    if (predicate()) return;
    await delay(10);
  }
  throw Error(label);
}
function createPage(name, url, configure) {
  const page = new JSDOM(read(name), {url,runScripts:'outside-only'}).window;
  Object.assign(page, {TextDecoder,MessageChannel,Response});
  Object.defineProperty(page, 'crypto', {value:crypto});
  page.fetch = async url => {
    if (url.includes('/api/ports')) return new Response('[]');
    const root = 'https://raw.githubusercontent.com/x994910/pnr-lookups/';
    if (url === root+'mypoi-v5/mypoi-v5/engine-latest.json') return new Response(JSON.stringify(release));
    const name = url.slice((root+release.commit+'/mypoi-v5/').length);
    assert.equal(url, root+release.commit+'/mypoi-v5/'+name);
    assert.ok(Object.hasOwn(release.hashes,name));
    return new Response(read(name));
  };
  configure?.(page);
  // Substitute the unavailable iframe/Worker boundary after digest verification.
  page.workerForTest = async source => {
    let receive, reply;
    vm.runInNewContext(source,{Intl,Date,addEventListener:(_,fn)=>{receive=fn;},postMessage:data=>{reply=data;}});
    return {async call(method,...args) {
      receive({data:{id:1,method,args}});
      assert.ok(!reply.failed);
      return structuredClone(reply.result);
    }};
  };
  for (const script of page.document.scripts) {
    page.eval(script.textContent.replace('function openEngine(source) {','function openEngine(source) { return window.workerForTest(source);'));
  }
  return page;
}
async function run(base) {
  const ri = createPage('RI.html',base+'RI.html');
  const get = (win,id) => win.document.getElementById(id);
  const choice = (win,value) => win.document.querySelector('input[type=checkbox][value="'+value+'"]');
  let poi, mismatch=false;
  ri.open = (url,target,features) => {
    assert.equal(target,'_blank');
    assert.match(features,/popup=yes.*left=/);
    assert.equal(new URL(url).pathname,'/MyPOI.html');
    poi = createPage('MyPOI.html',url, child=>{
      child.opener = {postMessage(data,origin,ports) {
        assert.equal(origin,base.startsWith('file:')?'*':ri.location.origin);
        setImmediate(()=>ri.dispatchEvent(new ri.MessageEvent('message',{data,ports,source:child,origin:ri.location.origin})));
      }};
      if (mismatch) {
        const fetch = child.fetch;
        child.fetch = url => url.endsWith('engine-latest.json') ? new Response(JSON.stringify({...release,version:'9.0.0'})) : fetch(url);
      }
    });
    return poi;
  };
  const raw=get(ri,'raw'), passenger=get(ri,'passenger');
  raw.value=sample;
  get(ri,'analyse').click();
  await until(()=>passenger.options.length===2,'RI parser: '+get(ri,'engineStatus').textContent);
  passenger.selectedIndex=1;
  passenger.dispatchEvent(new ri.Event('change'));
  const auto=ri.document.querySelector('[data-prefilled] input');
  assert.ok(auto, 'expected factual prefill for selected passenger');
  auto.click();
  choice(ri,'45').click();
  const pair=async()=>{
    get(ri,'proceed').click();
    await until(()=>get(poi,'pairStatus').textContent==='Paired with RI.','pairing');
  };
  await pair();
  assert.equal(get(poi,'raw').value,sample);
  assert.equal(poi.document.querySelector('input[name=passenger]:checked').value,passenger.value);
  for(const input of ri.document.querySelectorAll('input[type=checkbox]')){
    const other=choice(poi,input.value);
    assert.deepEqual([other.checked,other.disabled,other.parentElement.hasAttribute('data-prefilled')],
      [input.checked,input.disabled,input.parentElement.hasAttribute('data-prefilled')]);
  }
  assert.equal(get(ri,'count').textContent,get(poi,'offshoreCount').textContent);
  choice(poi,auto.value).click();
  await until(()=>auto.checked,'manual recheck of cleared prefill');
  assert.equal(auto.parentElement.hasAttribute('data-manual'),true);
  await until(()=>!get(poi,'offshoreChecklist').disabled,'acknowledged recheck');
  choice(poi,'45').click();
  await until(()=>!choice(ri,'45').checked,'POI update');
  await until(()=>!choice(poi,'6').disabled,'exclusion released');
  choice(ri,'6').click();
  await until(()=>choice(poi,'6').checked,'RI update');
  // Concurrent edits based on the old revision must not overwrite the newer RI choice.
  choice(poi,'48').click();
  choice(ri,'6').click();
  await until(()=>get(poi,'pairStatus').textContent.includes('changed first'),'stale edit');
  assert.equal(choice(ri,'48').checked,false);
  poi.document.querySelector('input[name=passenger]').click();
  await until(()=>get(ri,'popupNotice').textContent.includes('Pairing ended'),'passenger mismatch');
  poi.close();
  await pair();
  raw.value='replacement'; raw.dispatchEvent(new ri.Event('input'));
  await until(()=>get(poi,'pairStatus').textContent.includes('Pairing ended'),'new paste');
  poi.close();
  raw.value=sample; get(ri,'analyse').click();
  await until(()=>passenger.options.length===2,'reparse');
  await pair();
  poi.closed=true;
  await until(()=>get(ri,'popupNotice').textContent.includes('closed'),'peer closure');
  poi.close();
  mismatch=true;
  get(ri,'proceed').click();
  await until(()=>get(ri,'popupNotice').textContent.includes('ended') || get(ri,'popupNotice').textContent.includes('differ'),'release mismatch');
  poi.close();
  ri.open=()=>null; get(ri,'proceed').click();
  assert.match(get(ri,'popupNotice').textContent,/blocked/);
  ri.close();
  const direct=createPage('MyPOI.html',base+'MyPOI.html');
  get(direct,'raw').value=sample;get(direct,'analyse').click();
  await until(()=>direct.document.querySelector('input[name=passenger]:checked'),'direct parse');
  assert.equal(get(direct,'pairStatus').textContent,'');
  direct.close();
}
(async()=>{for(const base of ['file:///','https://fixture.invalid/']) await run(base);
 console.log('Paired DOM checks passed for file and served origins.');})().catch(e=>{console.error(e.message);process.exit(1);});
