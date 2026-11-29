importScripts('gds-core.js');
onmessage=({data})=>{try{const start=performance.now();const doc=GDS.parse(data.buffer,p=>postMessage({progress:p}));const transfer=[];for(const c of doc.cells)for(const g of c.groups)transfer.push(g.tri.buffer,g.line.buffer,g.fallback.buffer);postMessage({doc,ms:performance.now()-start},transfer);}catch(e){postMessage({error:e.message});}};
