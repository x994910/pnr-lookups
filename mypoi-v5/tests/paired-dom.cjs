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
  const ri = createPage('RI.html',base+'RI.html', win => {
    const timeout = win.setTimeout.bind(win);
    win.setTimeout = (fn,ms,...args) => timeout(fn, ms === 8000 ? 100 : ms, ...args);
  });
  const get = (win,id) => win.document.getElementById(id);
  const choice = (win,value) => win.document.querySelector('input[type=checkbox][value="'+value+'"]');
  let poi, mismatch=false, invalidPassenger=false;
  ri.open = (url,target,features) => {
    assert.equal(target,'_blank');
    assert.match(features,/popup=yes.*left=/);
    assert.equal(new URL(url).pathname,'/mypoi-v5/MyPOI.html');
    poi = createPage('MyPOI.html',url, child=>{
      child.opener = {postMessage(data,origin,ports) {
        assert.equal(origin,base.startsWith('file:')?'*':ri.location.origin);
        if (invalidPassenger) {
          const post = ports[0].postMessage.bind(ports[0]);
          ports[0].postMessage = payload => post(payload.kind === 'import' ? {...payload,id:'unknown'} : payload);
        }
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
    await until(()=>get(ri,'popupNotice').textContent==='Imported into MyPOI v5.','pairing');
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
  assert.ok(get(poi,'raw').hidden);
  assert.equal(poi.document.activeElement.id,'personalBox');
  get(poi,'showRaw').click();
  assert.ok(!get(poi,'raw').hidden);
  get(poi,'showRaw').click();
  choice(poi,auto.value).click();
  choice(ri,'45').click();
  await delay(30);
  assert.ok(!auto.checked);
  assert.ok(choice(poi,'45').checked);
  assert.ok(!choice(poi,auto.value).parentElement.hasAttribute('data-prefilled'));
  poi.close();
  const error = 'MyPOI v5 didn’t import the data. Open RI from the extracted v5 folder with its matching MyPOI file.';
  for (const mode of ['release','passenger','legacy','missing','blocked']) {
    mismatch = mode==='release';
    invalidPassenger = mode==='passenger';
    if (mode==='legacy' || mode==='missing') ri.open=()=>({closed:false});
    if (mode==='blocked') ri.open=()=>null;
    get(ri,'proceed').click();
    await until(()=>get(ri,'popupNotice').textContent===error,mode);
    if (mismatch || invalidPassenger) {
      await until(()=>get(poi,'importStatus').textContent===error,mode+' recipient failure');
      assert.equal(get(poi,'raw').value,'');
      poi.close();
    }
  }
  ri.close();
  const direct=createPage('MyPOI.html',base+'MyPOI.html');
  assert.equal(get(direct,'raw').rows,1);
  assert.equal(get(direct,'raw').placeholder,'Copy and paste PNR here');
  assert.equal(get(direct,'analyse').textContent,'—');
  assert.equal(direct.getComputedStyle(get(direct,'raw')).height,'2.2rem');
  get(direct,'raw').focus();
  assert.equal(direct.document.activeElement,get(direct,'raw'));
  const focusedRule=[...direct.document.styleSheets[0].cssRules].find(rule => rule.selectorText?.startsWith('#raw:focus'));
  assert.equal(focusedRule.style.height,'12rem');
  get(direct,'raw').value=sample;get(direct,'analyse').click();
  await until(()=>direct.document.querySelector('input[name=passenger]:checked'),'direct parse');
  assert.equal(get(direct,'importStatus').textContent,'');
  assert.ok(!get(direct,'raw').hidden && get(direct,'showRaw').hidden);
  direct.close();
  const downloads=createPage('RI.html','file:///Downloads/RI.html');
  let opened=false;
  downloads.open=()=>{opened=true;return null;};
  get(downloads,'raw').value=sample;
  get(downloads,'analyse').click();
  await until(()=>get(downloads,'passenger').options.length===2,'Downloads parse');
  get(downloads,'proceed').click();
  assert.equal(opened,false);
  assert.equal(get(downloads,'popupNotice').textContent,error);
  downloads.close();
}
(async()=>{for(const base of ['file:///mypoi-v5/','https://fixture.invalid/mypoi-v5/']) await run(base);
 console.log('One-time import DOM checks passed for file and served origins.');})().catch(e=>{console.error(e.message);process.exit(1);});
