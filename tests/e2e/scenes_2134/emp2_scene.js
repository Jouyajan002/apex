const sl = ms => new Promise(r => setTimeout(r, ms)); var L=[];
var errs=[]; window.addEventListener('error', e=>errs.push(String(e.message)));
showSection('financial-section'); await sl(300);
try { switchFinancialTab('employee-management'); } catch(e){ L.push('sw '+e); }
await sl(800);
L.push('hub='+JSON.stringify(window.__apxFinHub && __apxFinHub.state()));
// A: table re-render then navigate quickly
var tb=document.querySelector('#employees-table tbody'); tb.appendChild(document.createElement('tr'));
await sl(10); showSection('person-form'); await sl(300);
L.push('A errs='+JSON.stringify(errs)); errs.length=0;
// B: real flow — staff tab, add button, fill, save, return
showSection('financial-section'); await sl(300); switchFinancialTab('employee-management'); await sl(700);
var add=[...document.querySelectorAll('button, a, .fab, [onclick]')].find(e=>e.offsetParent && /کارمند جدید|ثبت کارمند/.test(e.textContent||e.title||''));
L.push('add='+(add&&(add.id+'.'+add.className+' '+(add.getAttribute('onclick')||'')).slice(0,120)));
if (add) add.click(); else showEmployeeForm(); await sl(900);
var sv=(id,v)=>{var e=document.getElementById(id); if(!e){L.push('no '+id);return;} e.value=v; e.dispatchEvent(new Event('input',{bubbles:true})); e.dispatchEvent(new Event('change',{bubbles:true}));};
sv('person-name','کارمند دو'); sv('emp-contract-type','ماهوار'); sv('emp-salary','12000'); sv('emp-hours','8');
var b=document.getElementById('person-submit-btn'); b.dispatchEvent(new PointerEvent('pointerdown',{bubbles:true})); b.click(); await sl(2500);
L.push('B sec='+(document.querySelector('section.active')||{}).id+' errs='+JSON.stringify(errs));
return L;
