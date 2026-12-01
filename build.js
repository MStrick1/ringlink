const fs=require('node:fs'),path=require('node:path');
const read=n=>fs.readFileSync(path.join(__dirname,n),'utf8');
const html=read('frontend/template.html').replace('/*ENGINE*/',()=>read('engine.js')).replace('/*DATA*/',()=>read('data.json').replace(/<\//g,'<\\/'));
const base=(process.env.RINGLINK_API_BASE||'').trim().replace(/\/$/,'');
if(base&&!/^https?:\/\//i.test(base))throw Error('RINGLINK_API_BASE must be an HTTP(S) URL');
fs.mkdirSync(path.join(__dirname,'dist'),{recursive:true});
fs.writeFileSync(path.join(__dirname,'dist/index.html'),html);
fs.writeFileSync(path.join(__dirname,'dist/config.js'),'window.RINGLINK_API_BASE='+JSON.stringify(base)+';\n');
