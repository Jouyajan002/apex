const sl = ms => new Promise(r => setTimeout(r, ms));
// (2.1.34) شمارِ دوره‌ها به روزِ اجرا بستگی دارد (۳ یا ۴ دوره)؛ انتظارها نسبی است
var t = (typeof _empTodayJ==='function') ? _empTodayJ() : _empG2J(new Date());
var y=t[0], m=t[1]-4; if (m<1){m+=12;y--;} var hd = y+'/'+(m<10?'0':'')+m+'/05';
var r0 = db.savePerson({name:'کارمند معاش', category:'کارمند', contractType:'ماهوار', salary:5000, salaryCurrency:_baseCur(), hireDate:hd, status:'active'}); var id=r0.data.id;
_empSyncAccruals();
var acc = (pid) => (db.getTransactions()||[]).filter(x=>(x.empAccrual||x.salaryAccrual) && x.personId==pid).map(x=>x.amount);
var before = acc(id);
showPersonForm(id); await sl(700);
var salId = document.getElementById('emp-salary') ? 'emp-salary' : 'person-salary'; var f=document.getElementById(salId); f.value='6000'; f.dispatchEvent(new Event('input',{bubbles:true}));
[...document.querySelectorAll('#person-form button')].find(b=>b.offsetParent && /ذخیره/.test(b.textContent)).click(); await sl(1200);
try{_empSyncAccruals();}catch(e){}
var after = acc(id), p=(db.getPersons()||[]).find(x=>x.id==id);
var L=[]; var OK=(n,c,d)=>L.push((c?'PASS ':'FAIL ')+n+(c?'':' :: '+JSON.stringify(d)));
OK('form salary change keeps past months at 5000', before.length>=3 && before.every(v=>v===5000) && JSON.stringify(after)===JSON.stringify(before) && p.salary===6000, {before,after,s:p.salary});
var r1 = db.savePerson({name:'کارمند ب', category:'کارمند', contractType:'ماهوار', salary:8000, salaryCurrency:_baseCur(), hireDate:hd, status:'active'}); var id2=r1.data.id;
var hs=JSON.parse(localStorage.getItem('apex-emp-hr')||'{}'); hs.salary=hs.salary||[]; var y2=+hd.slice(0,4), m2=+hd.slice(5,7)+1; if(m2>12){m2-=12;y2++;}
hs.salary.push({emp:String(id2), date: y2+'/'+(m2<10?'0':'')+m2+'/20', old:5000, amount:8000, cur:_baseCur(), applied:true}); localStorage.setItem('apex-emp-hr', JSON.stringify(hs));
_empSyncAccruals();
OK('dated change (⋮ تغییرِ معاش) mid-period: 5000, prorated 6500, then 8000', (function(a){ return a.length>=3 && a[0]===5000 && a[1]===6500 && a.slice(2).every(v=>v===8000); })(acc(id2)), acc(id2));
return L;
