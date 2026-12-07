"use strict";
function renderReagent(container, toolId) {
  const reagent = toolId === 'reagent';
  const units = [['M','M'],['mM','mM'],['uM','µM'],['nM','nM'],['gL','g/L'],['mgml','mg/mL'],['ugml','µg/mL'],['ngml','ng/mL']];
  const factors = {M:1,mM:1e-3,uM:1e-6,nM:1e-9,gL:1,mgml:1,ugml:1e-3,ngml:1e-6};
  const molar = u => ['M','mM','uM','nM'].includes(u);
  const field = (id,label,value) => `<div class="form-group"><label for="${id}">${label}</label><input id="${id}" type="number" min="0" step="any" value="${value}"></div>`;
  const select = (id,label,opts) => `<div class="form-group"><label for="${id}">${label}</label><select id="${id}">${opts.map(([v,t])=>`<option value="${v}">${t}</option>`).join('')}</select></div>`;
  container.innerHTML = `<div class="calculator-panel"><div class="form-grid">${reagent ? select('kind','調製方法',[['mol','モル濃度'],['wv','% w/v（固体）'],['vv','% v/v（液体）']])+field('conc','目的濃度','')+`<div id="unit-wrap">${select('unit','濃度単位',units.slice(0,4))}</div>`+field('volume','最終液量（mL）','100')+field('extra','余分量（%）','0') : field('conc','換算する濃度','')+select('from','換算前の単位',units)+select('to','換算後の単位',units)}<div id="mw-wrap">${field('mw','分子量（g/mol）','')}</div></div><div id="result" aria-live="polite"></div><div class="button-group"><button id="copy" class="primary-button">結果をコピー</button><button id="reset" class="secondary-button">リセット</button></div><p id="status" role="status"></p></div>`;
  const get = id => container.querySelector('#'+id);
  if(reagent) get('unit').value='mM'; else get('to').value='mM';
  const read = (id,positive=false) => {const el=get(id),v=Number(el.value);if(!el.value.trim()||!Number.isFinite(v)||v<0||(positive&&v===0))throw Error('入力値を確認してください。');return v;};
  const fmt = n => Number(n.toPrecision(3)).toString();
  let copyText='';
  function calculate(){
    get('status').textContent=''; get('copy').disabled=true; copyText='';
    const kind=reagent?get('kind').value:null;
    const cross=!reagent&&molar(get('from').value)!==molar(get('to').value);
    get('mw-wrap').hidden=reagent?kind!=='mol':!cross;
    if(reagent)get('unit-wrap').hidden=kind!=='mol';
    try {
      const c=read('conc'); let rows=[],note='';
      if(reagent){
        const v=read('volume',true)*(1+read('extra')/100);
        if(kind==='vv'&&c>100)throw Error('% v/v は100以下にしてください。');
        const amount=kind==='mol'?c*factors[get('unit').value]*v/1000*read('mw',true):c*v/100;
        rows=[['最終調製量',v,'mL'],[kind==='vv'?'液体試薬量':'必要秤量値',amount,kind==='vv'?'mL':'g']];
        if(kind!=='vv')rows.push(['必要秤量値（mg）',amount*1000,'mg']);
        note='試薬を溶媒に溶かし、指定の最終液量に調整してください。純度100%を仮定しています。';
        if(kind==='vv')note='液体試薬を加え、溶媒で最終液量に調整してください。体積の単純加算は仮定しません。';
      }else{
        const from=get('from').value,to=get('to').value;let value=c*factors[from];
        if(cross){const mw=read('mw',true);value=molar(from)?value*mw:value/mw;}
        rows=[['換算結果',value/factors[to],units.find(x=>x[0]===to)[1]]];
      }
      if(rows.some(r=>!Number.isFinite(r[1])))throw Error('計算範囲を超えています。');
      get('result').innerHTML=`<div class="result-box">${rows.map(([k,n,u])=>`<p>${k}：<strong class="result-value">${fmt(n)} ${u}</strong></p>`).join('')}<p>${note}</p><p>表示は有効数字3桁の概算です。実験条件を確認してください。</p></div>`;
      copyText=rows.map(([k,n,u])=>`${k}: ${fmt(n)} ${u}`).join('\n')+'\n'+note;get('copy').disabled=false;
    }catch(e){get('result').textContent=e.message;}
  }
  container.querySelectorAll('input,select').forEach(el=>el.addEventListener('input',calculate));
  get('reset').onclick=()=>renderReagent(container,toolId);
  get('copy').onclick=async()=>{try{await navigator.clipboard.writeText(copyText);get('status').textContent='コピーしました。';}catch{get('status').textContent='コピーできませんでした。';}};
  calculate();
}
