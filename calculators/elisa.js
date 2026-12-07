"use strict";
function renderElisa(container) {
  const fmt = n => Number(n.toPrecision(3)).toString();
  const field = (id,label,value,step='any') => `<div class="form-group"><label for="${id}">${label}</label><input id="${id}" type="number" step="${step}" min="0" value="${value}"></div>`;
  const grid = (...items) => `<div class="form-grid">${items.join('')}</div>`;
  const select = (id,label,options) => `<div class="form-group"><label for="${id}">${label}</label><select id="${id}">${options.map(([v,t])=>`<option value="${v}">${t}</option>`).join('')}</select></div>`;
  const section = (id,title,body) => `<div class="calculator-panel"><h3><label><input type="checkbox" id="use-${id}" checked> ${title}</label></h3><div id="panel-${id}">${body}</div></div>`;
  container.innerHTML = `<div class="calculator-panel"><h3>共通設定</h3>${grid(field('wells','基本ウェル数',96,1),field('extra','余分量（%）',0))}<p>各工程のウェル数は個別に変更できます。空欄なら基本ウェル数を使用します。</p><button class="secondary-button" id="all">全工程を選択</button> <button class="secondary-button" id="none">全工程を解除</button></div>` +
  section('coat','1. 固相化',grid(field('ct','目的濃度（µg/mL）',20),field('cv','液量（µL/well）',50))+'<div id="antigens"></div><button id="add-antigen" class="secondary-button">＋ 抗原を追加</button><p>原液濃度は mg/mL で入力。固相化用希釈液は調製済みのものを使用。</p>') +
  section('block','2. ブロッキング',grid(field('bw','ウェル数（空欄＝基本）','',1),field('bv','液量（µL/well）',350))) +
  section('primary','3. 一次抗体',select('cm','原液濃度の入力方法',[['direct','濃度を直接入力'],['abs','吸光度から計算']])+`<div id="direct-fields">${field('pc','原液濃度（mg/mL）','')}</div><div id="abs-fields">${grid(field('abs','吸光度 A280',''),field('eps','モル吸光係数（M⁻¹ cm⁻¹）',''),field('mw','分子量（Da）',''),field('path','光路長（cm）',1),field('df','測定時の希釈倍率',1))}</div>`+select('pm','調製方法',[['uniform','全ウェル同一濃度'],['serial','段階希釈']])+grid(field('pt','目的濃度／最高濃度（µg/mL）',10),field('pv','液量（µL/well）',50))+`<div id="uniform-fields">${field('pw','ウェル数（空欄＝基本）','',1)}</div><div id="serial-fields">${grid(field('ratio','希釈倍率',2),field('steps','段階数',8,1),field('rep','各濃度のウェル数',12,1))}</div><p>希釈液：PBST（共通ブロッキング液とは別）</p>`) +
  section('secondary','4. 二次抗体',grid(field('sw','ウェル数（空欄＝基本）','',1),field('sv','液量（µL/well）',50),field('sd','希釈倍率',5000))) +
  `<div class="calculator-panel" id="milk-panel">${field('milk','共通バッファーのスキムミルク濃度（% w/v）',5)}</div>`+
  section('color','5. 発色液',grid(field('aw','ウェル数（空欄＝基本）','',1),field('av','ABTS液量（µL/well）',100),field('ab','基準ABTS量（mL）',10),field('hp','基準過酸化水素水量（µL）',17.5)))+
  '<div id="results" aria-live="polite"></div><div class="button-group"><button id="copy" class="primary-button">結果をコピー</button><button id="reset" class="secondary-button">リセット</button></div><p id="status" role="status"></p>';
  const get = id => container.querySelector('#'+id);
  const ids=['coat','block','primary','secondary','color'];
  const on=id=>get('use-'+id).checked;
  const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  let index=0, copyText='';
  function addAntigen(){
    const i=++index, row=document.createElement('div');
    row.className='calculator-panel antigen';
    row.innerHTML=`<div class="form-group"><label>抗原名<input class="antigen-name" type="text" value="抗原 ${i}"></label></div>${grid(field('ac'+i,'原液濃度（mg/mL）',''),field('an'+i,'ウェル数（空欄＝基本）','',1))}<button class="secondary-button remove-antigen">削除</button>`;
    row.dataset.index=i; get('antigens').append(row);
  }
  function num(id,min=0,integer=false,strict=false){const el=get(id), n=Number(el.value);if(el.value.trim()===''||!Number.isFinite(n)||(strict?n<=min:n<min)||(integer&&!Number.isSafeInteger(n)))throw Error(el.labels?.[0]?.textContent.trim()+' を確認してください。');return n;}
  function wells(id){return get(id).value.trim()===''?num('wells',1,true):num(id,1,true);}
  const positive=id=>num(id,0,false,true);
  function calculate(){
    ids.forEach(id=>get('panel-'+id).hidden=!on(id));
    get('milk-panel').hidden=!(on('block')||on('secondary'));
    get('direct-fields').hidden=get('cm').value!=='direct';get('abs-fields').hidden=get('cm').value!=='abs';
    get('uniform-fields').hidden=get('pm').value!=='uniform';get('serial-fields').hidden=get('pm').value!=='serial';
    let html='', lines=[], errors=0;get('status').textContent='';
    function output(title,rows,notes=[]){if(rows.some(r=>typeof r[1]==='number'&&!Number.isFinite(r[1])))throw Error('計算範囲を超えています。');html+=`<div class="result-box"><h3>${esc(title)}</h3><table class="result-table">${rows.map(([k,n,u=''])=>`<tr><td>${esc(k)}</td><td>${esc(typeof n==='number'?fmt(n):n)} ${esc(u)}</td></tr>`).join('')}</table>${notes.map(n=>`<div class="warning-message">${esc(n)}</div>`).join('')}</div>`;lines.push(title,...rows.map(([k,n,u=''])=>`${k}: ${typeof n==='number'?fmt(n):n} ${u}`),...notes,'');}
    function attempt(title,fn){try{fn();}catch(e){errors++;html+=`<div class="error-message">${esc(title)}：${esc(e.message)}</div>`;}}
    function micro(n){return n>0&&n<1?['1 µL未満の分注量があります。ピペットの適正範囲・中間希釈を確認してください。']:[];}
    let f;try{f=1+num('extra')/100;}catch(e){get('results').textContent=e.message;get('copy').disabled=true;return;}
    if(on('coat')) attempt('固相化',()=>{const rows=[...get('antigens').querySelectorAll('.antigen')];if(!rows.length)throw Error('抗原を追加してください。');let buffer=0;rows.forEach(row=>{const i=row.dataset.index, c=positive('ac'+i)*1000,t=positive('ct'),v=wells('an'+i)*positive('cv')*f;if(t>c)throw Error('目的濃度が原液濃度を超えています。');const a=v*t/c;buffer+=v-a;output('固相化：'+row.querySelector('.antigen-name').value,[['調製量',v/1000,'mL'],['抗原原液',a,'µL'],['固相化用希釈液',(v-a)/1000,'mL']],micro(a));});output('固相化用希釈液 合計',[['必要量',buffer/1000,'mL']]);});
    if(on('block')||on('secondary')) attempt('共通バッファー',()=>{const b=on('block')?wells('bw')*positive('bv')*f:0,s=on('secondary')?wells('sw')*positive('sv')*f:0,a=on('secondary')?s/num('sd',1):0,buf=b+s-a,m=positive('milk');output('共通ブロッキングバッファー',[['調製量',buf/1000,'mL'],['スキムミルク',buf/1000*m/100,'g'],['PBST','上記の最終液量に調整'],['ブロッキング用',b/1000,'mL'],['二次抗体用',(s-a)/1000,'mL']]);if(on('secondary'))output('二次抗体溶液',[['共通バッファー',(s-a)/1000,'mL'],['Anti-His tag',a,'µL'],['最終液量',s/1000,'mL']],micro(a));});
    if(on('primary')) attempt('一次抗体',()=>{const c=get('cm').value==='direct'?positive('pc'):positive('abs')*positive('mw')*num('df',1)/(positive('eps')*positive('path'));const t=positive('pt'),v=positive('pv');if(!Number.isFinite(c)||c<=0||t>c*1000)throw Error('原液濃度と目的濃度を確認してください。');if(get('pm').value==='uniform'){const total=wells('pw')*v*f,a=total*t/(c*1000);output('一次抗体（同一濃度）',[['原液濃度',c,'mg/mL'],['調製量',total/1000,'mL'],['一次抗体原液',a,'µL'],['PBST',total-a,'µL']],micro(a));}else{const r=num('ratio',1,false,true),n=num('steps',1,true),keep=num('rep',1,true)*v*f;if(n>100)throw Error('段階数は100以下にしてください。');const vols=Array(n).fill(keep);for(let i=n-2;i>=0;i--)vols[i]+=vols[i+1]/r;const a=vols[0]*t/(c*1000);output('一次抗体（段階希釈）',[['原液濃度',c,'mg/mL'],['総ウェル数',n*num('rep',1,true),'well'],['各段階の分注用確保量',keep,'µL'],['最高濃度液の調製量',vols[0],'µL'],['一次抗体原液',a,'µL'],['PBST',vols[0]-a,'µL']],micro(a));for(let i=1;i<n;i++){const transfer=vols[i]/r;output('希釈段階 '+(i+1),[['目的濃度',t/Math.pow(r,i),'µg/mL'],['前段階から移す量',transfer,'µL'],['PBST',vols[i]-transfer,'µL'],['混合直後の液量',vols[i],'µL']],micro(transfer));}}});
    if(on('color')) attempt('発色液',()=>{const ab=wells('aw')*positive('av')*f/1000,h=ab*num('hp')/positive('ab');output('発色液',[['ABTS溶液',ab,'mL'],['過酸化水素水',h,'µL'],['混合後液量',ab+h/1000,'mL']],micro(h));});
    if(!ids.some(on))html='<p>計算する工程を選択してください。</p>';
    html+='<p>表示は有効数字3桁の概算値です。丸めにより必要量を下回ることがあります。実験条件・分注精度を確認してください。</p><details><summary>計算式</summary><p>原液量＝目的濃度×最終液量÷原液濃度（単位を統一）。吸光度からの質量濃度＝A280×分子量×測定希釈倍率÷（モル吸光係数×光路長）。段階希釈は最終段階から逆算。</p></details>';
    get('results').innerHTML=html;copyText=['ELISA 試薬調製（有効数字3桁の概算）','余分量: '+get('extra').value+'%',...lines].join('\n');get('copy').disabled=errors>0||!ids.some(on);
  }
  addAntigen();
  // Attach handlers to this rendering only; reset replaces the nodes.
  [...container.querySelectorAll('input,select')].forEach(el=>el.addEventListener('input',calculate));
  get('antigens').addEventListener('input',calculate);
  get('antigens').addEventListener('click',e=>{if(e.target.classList.contains('remove-antigen')){e.target.closest('.antigen').remove();calculate();}});
  get('add-antigen').onclick=()=>{addAntigen();calculate();};
  get('all').onclick=()=>{ids.forEach(id=>get('use-'+id).checked=true);calculate();};
  get('none').onclick=()=>{ids.forEach(id=>get('use-'+id).checked=false);calculate();};
  get('reset').onclick=()=>renderElisa(container);
  get('copy').onclick=async()=>{try{await navigator.clipboard.writeText(copyText);get('status').textContent='コピーしました。';}catch{get('status').textContent='コピーできませんでした。';}};
  calculate();
}
