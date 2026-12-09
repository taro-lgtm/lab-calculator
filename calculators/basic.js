
"use strict";

function renderBasic(container, tool) {
  const field = (id, label, value = '') =>
    `<div class="form-group">
      <label for="${id}">${label}</label>
      <input id="${id}" type="number" min="0" step="any" value="${value}">
    </div>`;

  const unit = (id, label) =>
    `<div class="form-group">
      <label for="${id}">${label}</label>
      <select id="${id}">
        <option>mg/mL</option>
        <option>µg/mL</option>
        <option>ng/mL</option>
        <option>M</option>
        <option>mM</option>
        <option>µM</option>
        <option>nM</option>
        <option>%</option>
      </select>
    </div>`;

  const units = {
    'mg/mL': {type: 'mass', factor: 1},
    'µg/mL': {type: 'mass', factor: 0.001},
    'ng/mL': {type: 'mass', factor: 0.000001},
    'M':     {type: 'molar', factor: 1},
    'mM':    {type: 'molar', factor: 0.001},
    'µM':    {type: 'molar', factor: 0.000001},
    'nM':    {type: 'molar', factor: 0.000000001},
    '%':     {type: 'percent', factor: 1}
  };

  const fields = {
    protein:
      field('a', '吸光度 A280')
      + field('e', 'モル吸光係数（M⁻¹ cm⁻¹）')
      + field('mw', '分子量（Da）')
      + field('l', '光路長（cm）', 1)
      + field('df', '測定時の希釈倍率', 1),

    dilution:
      field('c', '原液濃度')
      + unit('cu', '原液濃度単位')
      + field('t', '目的濃度')
      + unit('tu', '目的濃度単位')
      + field('v', '最終液量（µL）', 1000)
      + field('extra', '余分量（%）', 0),

    serial:
      field('c', '原液濃度')
      + unit('cu', '原液濃度単位')
      + field('t', '最高濃度')
      + unit('tu', '最高濃度単位')
      + field('r', '希釈倍率', 2)
      + field('n', '段階数', 8)
      + field('v', '各段階で確保する液量（µL）', 100)
      + field('extra', '余分量（%）', 0)
  };

  container.innerHTML = `
    <div class="calculator-panel">
      <div class="form-grid">${fields[tool]}</div>
      <p>${
        tool === 'protein'
          ? '吸光度はブランク補正済みの値を入力してください。'
          : '原液と目的濃度は異なる単位でも入力できます。ただし、質量濃度とモル濃度など、種類の異なる単位は組み合わせられません。%同士は同じ濃度の定義で入力してください。'
      }</p>
    </div>
    <div id="basic-result" aria-live="polite"></div>
    <div class="button-group">
      <button id="basic-copy" class="primary-button">
        結果をコピー
      </button>
      <button id="basic-reset" class="secondary-button">
        リセット
      </button>
    </div>
    <p id="basic-status" role="status"></p>
  `;

  const get = id => container.querySelector('#' + id);

  const fmt = n => Number(n.toPrecision(3)).toString();

  const read = (id, min = 0, strict = true) => {
    const el = get(id);
    const n = Number(el.value);

    if (
      !el.value.trim()
      || !Number.isFinite(n)
      || (strict ? n <= min : n < min)
    ) {
      throw Error(
        el.labels[0].textContent + ' を確認してください。'
      );
    }

    return n;
  };

  let copy = '';

  function calc() {
    let rows = [];
    let warnings = [];

    const add = (label, n, u) => {
      if (!Number.isFinite(n) || n < 0) {
        throw Error('計算範囲を超えています。');
      }

      rows.push([label, fmt(n) + ' ' + u]);
    };

    const micro = n => {
      if (n > 0 && n < 1) {
        warnings.push(
          '1 µL未満の分注量があります。中間希釈やピペットの適正範囲を確認してください。'
        );
      }
    };

    get('basic-status').textContent = '';

    try {
      // タンパク質濃度計算
      if (tool === 'protein') {
        const mol =
          read('a', 0, false)
          * read('df', 1, false)
          / (read('e') * read('l'));

        const mass = mol * read('mw');

        add('質量濃度', mass, 'mg/mL');
        add('質量濃度', mass * 1000, 'µg/mL');
        add('モル濃度', mol * 1e6, 'µM');
      }

      // 希釈計算・段階希釈計算
      else {
        const cu = get('cu').value;
        const u = get('tu').value;

        // 単位の種類を確認
        if (units[cu].type !== units[u].type) {
          throw Error(
            '換算可能な濃度単位を選択してください。質量濃度とモル濃度などは直接換算できません。'
          );
        }

        // 原液濃度を目的濃度の単位に換算
        const c =
          read('c')
          * (units[cu].factor / units[u].factor);

        const t = read('t');

        const v =
          read('v')
          * (1 + read('extra', 0, false) / 100);

        if (
          !Number.isFinite(c)
          || c <= 0
          || !Number.isFinite(v)
          || v <= 0
        ) {
          throw Error('計算可能な範囲を超えています。');
        }

        // 浮動小数点の微小な誤差を考慮
        if (t > c && (t - c) / c > 1e-12) {
          throw Error(
            '目的濃度が原液濃度を超えています。'
          );
        }

        const fraction = Math.min(t / c, 1);

        // 通常の希釈計算
        if (tool === 'dilution') {
          const a = v * fraction;

          if (a <= 0) {
            throw Error('原液量が計算可能な範囲を下回りました。');
          }

          add('原液', a, 'µL');
          add('希釈液', v - a, 'µL');
          add('最終液量', v, 'µL');
          add('希釈倍率', 1 / fraction, '倍');

          micro(a);
        }

        // 段階希釈計算
        else {
          const r = read('r', 1);
          const n = read('n');

          if (!Number.isInteger(n) || n > 100) {
            throw Error(
              '段階数は1〜100の整数にしてください。'
            );
          }

          const vols = Array(n).fill(v);

          // 最終段階から必要液量を逆算
          for (let i = n - 2; i >= 0; i--) {
            vols[i] += vols[i + 1] / r;
          }

          for (let i = 0; i < n; i++) {
            const a =
              i === 0
                ? vols[i] * fraction
                : vols[i] / r;

            const concentration =
              t / Math.pow(r, i);

            if (concentration <= 0 || a <= 0) {
              throw Error(
                '濃度または原液量が計算可能な範囲を下回りました。'
              );
            }

            add(
              '段階 ' + (i + 1) + '：濃度',
              concentration,
              u
            );

            add(
              i === 0
                ? '原液量'
                : '前段階から移す量',
              a,
              'µL'
            );

            add('希釈液量', vols[i] - a, 'µL');

            add(
              '混合直後の液量',
              vols[i],
              'µL'
            );

            add(
              '次段階への移送後の確保量',
              v,
              'µL'
            );

            micro(a);
          }
        }
      }

      const note =
        '表示は有効数字3桁の概算値です。丸めと分注精度を確認してください。';

      const formula = {
        protein:
          '質量濃度＝吸光度×分子量×測定希釈倍率÷（モル吸光係数×光路長）',

        dilution:
          '原液量＝目的濃度×最終液量÷原液濃度（濃度単位を統一）',

        serial:
          '各段階の調製量＝確保量＋次段階の調製量÷希釈倍率（最終段階から逆算）'
      }[tool];

      warnings = [...new Set(warnings)];

      // 計算結果と警告を画面に表示
      get('basic-result').innerHTML = `
        <div class="result-box">
          <h3>計算結果</h3>

          <table class="result-table">
            ${rows.map(([k, v]) =>
              `<tr><td>${k}</td><td>${v}</td></tr>`
            ).join('')}
          </table>

          ${warnings.map(w =>
            `<div class="warning-message">${w}</div>`
          ).join('')}

          <p>${note}</p>

          <details>
            <summary>計算式</summary>
            <p>${formula}</p>
          </details>
        </div>
      `;

      // コピー対象は計算結果のみ
      // 警告文と注意書きは含めない
      copy = rows.map(r => r.join(': ')).join('\n');

      get('basic-copy').disabled = false;

    } catch (e) {
      get('basic-result').replaceChildren();

      const p = document.createElement('div');
      p.className = 'error-message';
      p.textContent = e.message;

      get('basic-result').append(p);
      get('basic-copy').disabled = true;

      copy = '';
    }
  }

  // 入力値を変更した際に再計算
  container.querySelectorAll('input,select')
    .forEach(el =>
      el.addEventListener('input', calc)
    );

  // リセット
  get('basic-reset').onclick =
    () => renderBasic(container, tool);

  // 計算結果をコピー
  get('basic-copy').onclick = async () => {
    try {
      await navigator.clipboard.writeText(copy);

      get('basic-status').textContent =
        'コピーしました。';

    } catch {
      get('basic-status').textContent =
        'コピーできませんでした。';
    }
  };

  calc();
}

