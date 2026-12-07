  function csv(text,separator=',') {
    const rows=[];let row=[],value='',quoted=false;
    for(let i=0;i<text.length;i++){const c=text[i];if(c==='"'){if(quoted&&text[i+1]==='"'){value+='"';i++;}else quoted=!quoted;}
      else if(c===separator&&!quoted){row.push(value.trim());value='';}
      else if((c==='\n'||c==='\r')&&!quoted){if(c==='\r'&&text[i+1]==='\n')i++;row.push(value.trim());if(row.some(Boolean))rows.push(row);row=[];value='';}
      else value+=c;
    }row.push(value.trim());if(row.some(Boolean))rows.push(row);return rows;
  }
  function contacts(text) {
    const first=text.split(/\r?\n/).find(l=>l.trim()&&!/^\s*(#|\/\/)/.test(l))||'';
    const sep=first.includes('\t')?'\t':first.includes('|')?'|':',';
    const rows=csv(text,sep).filter(r=>!/^\s*(#|\/\/)/.test(r[0]));
    let idx=[0,1,2,3,4]; const h=(rows[0]||[]).map(x=>x.toLowerCase().replace(/[ _-]/g,''));
    if(h.includes('to')) {idx=[h.findIndex(x=>['interdictionport','port','airport'].includes(x)),h.findIndex(x=>['airlinecode','airline','carrier'].includes(x)),h.findIndex(x=>['airlinename','name'].includes(x)),h.indexOf('to'),h.indexOf('cc')];rows.shift();}
    const emails=x=>unique(x.split(/[;,]/).map(clean).filter(Boolean));
    const aloByPort=new Map();
    const map={};for(const row of rows){
      if(upper(row[0])==='ALO'){
        const port=upper(row[1]);
        if(/^[A-Z]{3}$/.test(port))aloByPort.set(port,[...(aloByPort.get(port)||[]),...emails(row.slice(2).join(','))]);
        continue;
      }
      const [port,airline,name,to,cc]=idx.map(i=>row[i]||'');if(!/^[A-Z]{3}$/.test(upper(port))||!/^[A-Z0-9]{2,3}$/.test(upper(airline)))continue;
      const key=upper(port)+'|'+upper(airline);
      const prev=map[key];map[key]={name:clean(name),to:unique([...(prev?.to||[]),...emails(to)]),cc:unique([...(prev?.cc||[]),...emails(cc)])};
    }
    for(const [key,record] of Object.entries(map)){
      const alo=aloByPort.get(key.split('|')[0]);
      if(!alo?.length)continue;
      const seen=new Set(record.cc.map(address=>address.toLowerCase()));
      for(const address of alo){
        const normalized=address.toLowerCase();
        if(seen.has(normalized))continue;
        seen.add(normalized);
        record.cc.push(address);
      }
    }
    return map;
  }
  function fillTemplate(text,values) {
    return text.replace(/\{\{([a-zA-Z]+)\}\}/g,(_,key)=>{if(!Object.hasOwn(values,key))throw Error('Unknown template field: '+key);return String(values[key]??'');});
  }
