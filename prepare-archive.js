const path=require('node:path'),{spawnSync}=require('node:child_process');
if(process.env.RINGLINK_IMPORT_RINGSIDE==='1'){
 const r=spawnSync(process.env.PYTHON||'python3',[path.join(__dirname,'scripts/import_ringside.py'),'--download','--output',path.join(__dirname,'generated/archive.json')],{stdio:'inherit'});
 if(r.error)throw r.error;
 if(r.status!==0)throw Error('Historical archive import failed; refusing silent starter fallback');
}
