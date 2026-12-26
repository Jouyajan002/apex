const sl = ms => new Promise(r => setTimeout(r, ms)); var L=[], OK=(n,c,d)=>L.push((c?'PASS ':'FAIL ')+n+(c?'':' :: '+JSON.stringify(d)));
try { if (CurrencySystem.getCurrencies().every(c=>c.code!=='USD')) CurrencySystem.addCurrency({code:'USD', name:'US Dollar', nameLocal:'دالر', symbol:'$'}); } catch(e) { L.push('cur '+e); }
try { CurrencySystem.setRate && CurrencySystem.setRate('USD', _baseCur(), 70); } catch(e) {}
showProductForm ? showProductForm() : showSection('product-form'); await sl(1200);
var px = k => document.querySelector('#productForm [data-apx-pcx="'+k+'"]');
OK('three price fields with in-field currency', !!px('buy') && !!px('sell') && !!px('p2') && px('buy').offsetParent && px('buy').querySelector('select').options.length >= 2, [!!px('buy'), px('buy') && px('buy').querySelector('select').innerHTML]);
var nm = document.getElementById('product-name'); nm.value = 'جنس آزمون ارز'; nm.dispatchEvent(new Event('input',{bubbles:true}));
var set = (k, cur, v) => { var p = px(k), s = p.querySelector('select'); s.value = cur; s.dispatchEvent(new Event('change',{bubbles:true})); var i = p.querySelector('input'); i.value = v; i.dispatchEvent(new Event('input',{bubbles:true})); };
set('buy', _baseCur(), '700.125'); set('sell', _baseCur(), '900.5');
set('buy', 'USD', '10.196'); set('sell', 'USD', '12.268'); set('p2', 'USD', '11.5');
await sl(300);
var u = document.getElementById('product-unit'); if (u && u.options.length < 2) { var o=document.createElement('option'); o.value=o.textContent='دانه'; u.appendChild(o); } if (u && !u.value) { u.value = u.options[1].value; u.dispatchEvent(new Event('change',{bubbles:true})); }
var cm = document.getElementById('product-category-main'); if (cm && cm.options.length > 1 && !cm.value) { cm.value = cm.options[1].value; cm.dispatchEvent(new Event('change',{bubbles:true})); }
var st = document.getElementById('product-initial-stock'); if (st) { st.value = '5'; st.dispatchEvent(new Event('input',{bubbles:true})); }
OK('real fields hold both currencies', document.getElementById('product-purchase-price-afn').value === '700.125' && (document.getElementById('product-purchase-price-x-USD')||{}).value === '10.196', [document.getElementById('product-purchase-price-afn').value, (document.getElementById('product-purchase-price-x-USD')||{}).value]);
await sl(300); var u2=document.getElementById('product-unit'); if(u2 && !u2.value){ if(u2.options.length<2){var o2=document.createElement('option');o2.value=o2.textContent='دانه';u2.appendChild(o2);} u2.value=u2.options[1].value; } var btn = document.getElementById('product-submit-btn'); btn.dispatchEvent(new PointerEvent('pointerdown',{bubbles:true})); btn.click(); await sl(1500);
var p = (db.getProducts()||[]).find(x=>x.name==='جنس آزمون ارز'); if(!p){ L.push('DBG '+JSON.stringify([...document.querySelectorAll('[class*=toast],[class*=notif],.swal2-popup,[role=alert]')].map(e=>e.textContent.trim()).filter(Boolean).slice(-3))+' inv='+JSON.stringify([...document.querySelectorAll('#productForm :invalid')].map(e=>e.id+':'+e.validationMessage))+' sec='+(document.querySelector('section.active')||{}).id+' n='+(db.getProducts()||[]).length+' names='+(db.getProducts()||[]).slice(-2).map(x=>x.name)); }
OK('saved with base + USD prices (decimals > 2 accepted)', p && parseFloat(p.purchasePriceAFN)===700.125 && p.purchasePrices && parseFloat(p.purchasePrices.USD)===10.196 && parseFloat(p.salePrices.USD)===12.268 && p.salePrices2 && parseFloat(p.salePrices2.USD)===11.5, p ? {pa:p.purchasePriceAFN, pp:p.purchasePrices, sp:p.salePrices, s2:p.salePrices2} : (document.querySelector('.toast, .apx-toast')||{}).textContent);
if (p) { if (typeof editProduct === 'function') editProduct(p.id); else if (typeof showProductForm === 'function') showProductForm(p.id); await sl(1500);
  var bsel = px('buy').querySelector('select'), bin = px('buy').querySelector('input');
  OK('edit opens with base currency and its value', bsel.value === _baseCur() && bin.value === '700.125', [bsel.value, bin.value]);
  bsel.value = 'USD'; bsel.dispatchEvent(new Event('change',{bubbles:true}));
  OK('switch to USD shows the USD price', bin.value === '10.196', bin.value); }
return L;
