const sl = ms => new Promise(r => setTimeout(r, ms)); var L=[], OK=(n,c,d)=>L.push((c?'PASS ':'FAIL ')+n+(c?'':' :: '+JSON.stringify(d)));
var calls=[];
window.__jouyaAndB64 = () => Promise.resolve('AAAA');
window.__jouyaAndWrite = () => Promise.resolve({ uri: 'file:///x.pdf' });
window.__jouyaAndCall = (pl, m, o) => { calls.push(pl+'.'+m+(o&&o.files?'+file':'')); return (o && o.files) ? Promise.reject(new Error('Share canceled')) : Promise.resolve(); };
var ns = navigator.share; try { Object.defineProperty(navigator, 'share', { value: function(){ calls.push('nav'); return Promise.reject(new DOMException('Share canceled','AbortError')); }, configurable:true }); } catch(e){}
var err=null; await __jouyaAndSharePdf(new Blob(['x'],{type:'application/pdf'}), 'a.pdf', 'a').catch(e=>{err=e;});
OK('cancel rejects with cancel (no other path tried)', err && /cancel/i.test(err.message) && calls.join()==='Share.share+file', [err && err.message, calls]);
__jouyaAndShowDiag('ارسال ناموفق'); await sl(200);
OK('no technical overlay', !document.getElementById('jouya-and-diag'), 1);
calls=[]; window.__jouyaAndCall = (pl,m,o) => { calls.push(pl+'.'+m); return (o&&o.files) ? Promise.reject(new Error('plugin missing')) : Promise.resolve(); };
err=null; await __jouyaAndSharePdf(new Blob(['x']), 'a.pdf', 'a').catch(e=>{err=e;});
OK('real failure still tries browser share', calls.length===1 && err && /cancel/i.test(err.message), [calls, err&&err.message]);
__jouyaDiagReport('test'); await sl(300);
OK('diag report shows friendly msg only', !document.getElementById('jouya-diag-overlay') && /ارسال انجام نشد/.test(document.body.innerText), document.body.innerText.slice(-200));
return L;
