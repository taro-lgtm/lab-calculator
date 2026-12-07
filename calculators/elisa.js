
// ========================================
// ELISA Calculator
// ブロッキング・二次抗体溶液の一括計算
// ========================================

"use strict";

function renderElisa(container) {

    // 1. 入力画面の作成

    container.innerHTML = `
        <div class="calculator-panel">

            <h3>基本設定</h3>

            <div class="form-grid">

                <div class="form-group">
                    <label for="elisa-wells">
                        使用ウェル数
                    </label>
                    <input id="elisa-wells"
                           type="number"
                           min="1"
                           step="1"
                           value="96">
                </div>

                <div class="form-group">
                    <label for="elisa-extra">
                        余分量（%）
                    </label>
                    <input id="elisa-extra"
                           type="number"
                           min="0"
                           step="any"
                           value="0">
                </div>

            </div>

            <h3>実施する工程</h3>

            <p>
                <label>
                    <input type="checkbox"
                           id="use-blocking" checked>
                    ブロッキング
                </label>
            </p>

            <p>
                <label>
                    <input type="checkbox"
                           id="use-secondary" checked>
                    二次抗体反応
                </label>
            </p>

            <h3>ブロッキング条件</h3>

            <div class="form-grid">

                <div class="form-group">
                    <label for="blocking-volume">
                        液量（µL/well）
                    </label>
                    <input id="blocking-volume"
                           type="number"
                           value="350"
                           min="0"
                           step="any">
                </div>

                <div class="form-group">
                    <label for="milk-concentration">
                        スキムミルク濃度（% w/v）
                    </label>
                    <input id="milk-concentration"
                           type="number"
                           value="5"
                           min="0"
                           step="any">
                </div>

            </div>

            <h3>二次抗体条件</h3>

            <div class="form-grid">

                <div class="form-group">
                    <label for="secondary-volume">
                        液量（µL/well）
                    </label>
                    <input id="secondary-volume"
                           type="number"
                           value="50"
                           min="0"
                           step="any">
                </div>

                <div class="form-group">
                    <label for="secondary-dilution">
                        Anti-His tag 希釈倍率
                    </label>
                    <input id="secondary-dilution"
                           type="number"
                           value="5000"
                           min="1"
                           step="any">
                </div>

            </div>

            <div class="warning-message">
                初期設定は暫定値です。
                実際の実験条件を確認してください。
            </div>

            <div id="elisa-result"
                 aria-live="polite">
            </div>

            <div class="button-group">
                <button id="elisa-copy"
                        class="primary-button">
                    結果をコピー
                </button>

                <button id="elisa-reset"
                        class="secondary-button">
                    リセット
                </button>
            </div>

            <p id="elisa-status"
               role="status"></p>

        </div>
    `;


    // 2. 共通関数

    const get = id => container.querySelector("#" + id);

    const read = id => {
        const value = get(id).value.trim();
        return value === "" ? NaN : Number(value);
    };

    const format = number => {
        return Number(number.toPrecision(8)).toString();
    };

    let copyText = "";


    // 3. 計算処理

    function calculate() {

        const wells = read("elisa-wells");
        const extra = read("elisa-extra");

        const blockingVolume = read("blocking-volume");
        const milk = read("milk-concentration");

        const secondaryVolume = read("secondary-volume");
        const dilution = read("secondary-dilution");

        const useBlocking = get("use-blocking").checked;
        const useSecondary = get("use-secondary").checked;

        const result = get("elisa-result");

        copyText = "";
        get("elisa-copy").disabled = true;
        get("elisa-status").textContent = "";


        // 4. 入力値のチェック

        const valid =

            Number.isInteger(wells) &&
            wells > 0 &&

            Number.isFinite(extra) &&
            extra >= 0 &&

            Number.isFinite(milk) &&
            milk > 0 &&

            (!useBlocking || (
                Number.isFinite(blockingVolume) &&
                blockingVolume > 0
            )) &&

            (!useSecondary || (
                Number.isFinite(secondaryVolume) &&
                secondaryVolume > 0 &&
                Number.isFinite(dilution) &&
                dilution >= 1
            )) &&

            (useBlocking || useSecondary);

        if (!valid) {

            result.innerHTML = `
                <div class="error-message">
                    入力値または実施する工程を
                    確認してください。
                </div>
            `;

            return;
        }


        // 5. 理論必要量の計算

        const exactBlocking = useBlocking
            ? wells * blockingVolume
            : 0;

        const exactSecondary = useSecondary
            ? wells * secondaryVolume
            : 0;

        const exactAntibody = useSecondary
            ? exactSecondary / dilution
            : 0;

        const exactBuffer =
            exactBlocking +
            exactSecondary -
            exactAntibody;


        // 6. 余分量を反映

        const factor = 1 + extra / 100;

        const blockingTotal =
            exactBlocking * factor;

        const secondaryTotal =
            exactSecondary * factor;

        const antibodyVolume =
            exactAntibody * factor;

        const secondaryBuffer =
            secondaryTotal - antibodyVolume;


        // 7. ブロッキングバッファーの合算

        const totalBuffer =
            blockingTotal + secondaryBuffer;

        const totalBufferMl =
            totalBuffer / 1000;

        const milkWeight =
            totalBufferMl * milk / 100;

        if (![totalBuffer, milkWeight, secondaryTotal,
              antibodyVolume].every(Number.isFinite)) {
            result.innerHTML = `
                <div class="error-message">
                    入力値が大きすぎます。
                </div>
            `;
            return;
        }


        // 8. 警告の作成

        let warnings = "";

        if (useSecondary && antibodyVolume < 1) {

            warnings += `
                <div class="warning-message">
                    Anti-His tagの必要量が1 µL未満です。
                    ピペットの適正範囲を確認し、
                    必要に応じて中間希釈を検討してください。
                </div>
            `;
        }

        if (extra > 30) {

            warnings += `
                <div class="warning-message">
                    余分量が30%を超えています。
                    設定値を確認してください。
                </div>
            `;
        }

        if (milk > 10) {

            warnings += `
                <div class="warning-message">
                    スキムミルク濃度が10%を超えています。
                    実験条件を確認してください。
                </div>
            `;
        }


        // 9. 計算結果の表示

        result.innerHTML = `

            <div class="result-box">

                <h3>調製量の概要</h3>

                <table class="result-table">
                    <tr>
                        <td>理論必要量</td>
                        <td>
                            ${format(exactBuffer / 1000)} mL
                        </td>
                    </tr>
                    <tr>
                        <td>余分量</td>
                        <td>${format(extra)} %</td>
                    </tr>
                    <tr>
                        <td>実際のバッファー調製量</td>
                        <td>${format(totalBufferMl)} mL</td>
                    </tr>
                </table>

            </div>

            <div class="result-box">

                <h3>STEP 1：共通バッファーの調製</h3>

                <div class="result-value">
                    ${format(totalBufferMl)} mL
                </div>

                <table class="result-table">

                    <tr>
                        <td>スキムミルク</td>
                        <td>${format(milkWeight)} g</td>
                    </tr>

                    <tr>
                        <td>PBST</td>
                        <td>
                            最終液量
                            ${format(totalBufferMl)} mL
                            に調整
                        </td>
                    </tr>

                </table>

                <h4>バッファーの使用内訳</h4>

                <table class="result-table">

                    <tr>
                        <td>ブロッキング用</td>
                        <td>
                            ${format(blockingTotal / 1000)} mL
                        </td>
                    </tr>

                    <tr>
                        <td>二次抗体調製用</td>
                        <td>
                            ${format(secondaryBuffer / 1000)} mL
                        </td>
                    </tr>

                </table>

            </div>

            ${useBlocking ? `

                <div class="result-box">

                    <h3>STEP 2：ブロッキング用</h3>

                    <div class="result-value">
                        ${format(blockingTotal / 1000)} mL
                    </div>

                    <p>
                        STEP 1で調製したバッファーから
                        必要量を取り分ける。
                    </p>

                </div>

            ` : ""}

            ${useSecondary ? `

                <div class="result-box">

                    <h3>
                        STEP ${useBlocking ? 3 : 2}：
                        二次抗体溶液の調製
                    </h3>

                    <table class="result-table">

                        <tr>
                            <td>ブロッキングバッファー</td>
                            <td>
                                ${format(secondaryBuffer / 1000)}
                                mL
                            </td>
                        </tr>

                        <tr>
                            <td>Anti-His tag</td>
                            <td>
                                ${format(antibodyVolume)} µL
                            </td>
                        </tr>

                        <tr>
                            <td>最終液量</td>
                            <td>
                                ${format(secondaryTotal / 1000)}
                                mL
                            </td>
                        </tr>

                    </table>

                </div>

            ` : ""}

            ${warnings}

            <details class="calculator-panel">

                <summary>計算式を確認する</summary>

                <p>
                    調製量 =
                    ウェル数 × 1ウェル当たりの液量
                    × (1 + 余分量 / 100)
                </p>

                <p>
                    二次抗体量 =
                    二次抗体溶液の調製量 ÷ 希釈倍率
                </p>

                <p>
                    共通バッファー量 =
                    ブロッキング用液量
                    + 二次抗体溶液量
                    − 二次抗体原液量
                </p>

                <p>
                    スキムミルク重量（g）=
                    共通バッファー量（mL）
                    × 濃度（% w/v）÷ 100
                </p>

            </details>
        `;


        // 10. コピー用の結果

        copyText = [
            "ELISA 試薬調製",
            "使用ウェル数: " + wells,
            "余分量: " + extra + "%",
            "",
            "共通バッファー調製量: "
                + format(totalBufferMl) + " mL",
            "スキムミルク: "
                + format(milkWeight) + " g",
            "PBST: 最終液量 "
                + format(totalBufferMl) + " mL に調整",
            "",
            "ブロッキング用: "
                + format(blockingTotal / 1000) + " mL",
            "二次抗体用バッファー: "
                + format(secondaryBuffer / 1000) + " mL",
            "Anti-His tag: "
                + format(antibodyVolume) + " µL",
            "二次抗体溶液: "
                + format(secondaryTotal / 1000) + " mL"
        ].join("\n");

        get("elisa-copy").disabled = false;
    }


    // 11. リアルタイム計算

    container.querySelectorAll("input")
        .forEach(input => {
            input.addEventListener("input", calculate);
        });


    // 12. コピー機能

    get("elisa-copy").addEventListener("click", async () => {

        try {

            await navigator.clipboard.writeText(copyText);

            get("elisa-status").textContent =
                "計算結果をコピーしました。";

        } catch {

            get("elisa-status").textContent =
                "コピーできませんでした。";
        }
    });


    // 13. リセット機能

    get("elisa-reset").addEventListener("click", () => {
        renderElisa(container);
    });


    // 14. 初期計算

    calculate();
}
