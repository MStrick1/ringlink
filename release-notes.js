/* Build-time rendering and validation. No extra browser request is required. */
const assert=require('node:assert/strict');
const TYPES=new Set(['Added','Improved','Fixed','Changed','Removed']);
const versionPattern=/^(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)$/;
const parts=v=>v.split('.').map(Number);
function compare(a,b){const x=parts(a),y=parts(b);for(let i=0;i<3;i++)if(x[i]!==y[i])return x[i]-y[i];return 0;}
function validate(releases,version){
 assert.ok(typeof version==='string'&&versionPattern.test(version),'Expected a numeric major.minor.patch version');
 assert.ok(Array.isArray(releases)&&releases.length,'Release notes must not be empty');
 assert.equal(releases[0].version,version,'Latest release notes must match package.json version');
 let previous=null;
 for(const r of releases){
  assert.ok(r&&typeof r.version==='string'&&versionPattern.test(r.version),'Invalid release version');
  assert.ok(previous===null||compare(previous,r.version)>0,'Release versions must be unique and newest first');
  assert.ok(typeof r.title==='string'&&r.title.trim(),'Missing release title');
  assert.ok(Array.isArray(r.changes)&&r.changes.length,'Release must describe at least one change');
  for(const c of r.changes)assert.ok(c&&TYPES.has(c.type)&&typeof c.text==='string'&&c.text.trim(),'Invalid release change');
  previous=r.version;
 }
}
function escapeHtml(value){return String(value).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));}
function render(releases,version,context=''){
 validate(releases,version);
 const preview=['branch-deploy','deploy-preview'].includes(context);
 return '<details id="changelog" class="release-notes"><summary>Changelog <span class="release-version">v'+escapeHtml(version)+'</span>'+(preview?' <span class="muted">· Development preview</span>':'')+'</summary><div class="release-entries"><p class="small">What has changed in RingLink. Version history is grouped by development milestone.</p>'+releases.map((r,i)=>'<article class="release-entry"><h3>v'+escapeHtml(r.version)+(i===0?' <span class="muted">· Current build</span>':'')+'</h3><div class="release-title">'+escapeHtml(r.title)+'</div><ul>'+r.changes.map(c=>'<li><strong>'+escapeHtml(c.type)+':</strong> '+escapeHtml(c.text)+'</li>').join('')+'</ul></article>').join('')+'</div></details>';
}
module.exports={validate,render};
