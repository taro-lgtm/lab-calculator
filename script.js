
// ========================================
// Lab Calculator
// 画面切り替え・検索・計算処理
// ========================================

"use strict";


// 1. HTMLの要素を取得

const home = document.getElementById("home");
const calculator = document.getElementById("calculator");
const calculatorTitle = document.getElementById("calculator-title");
const calculatorContent = document.getElementById("calculator-content");

const searchInput = document.getElementById("search");
const categoryButtons = document.querySelectorAll(".category");
const toolCards = document.querySelectorAll(".tool-card");
const noResults = document.getElementById("no-results");
const backButton = document.getElementById("back-button");


// 2. 計算ツールの情報

const tools = {
    elisa: {
        title: "ELISA",
        description: "固相化・ブロッキング・抗体・発色液の調製"
    },
    sdspage: {
        title: "SDS-PAGE",
        description: "分離ゲル・濃縮ゲルの調製"
    },
    protein: {
        title: "タンパク質濃度",
        description: "吸光度・吸光係数から濃度を算出"
    },
    serial: {
        title: "段階希釈",
        description: "希釈系列・各段階の必要量"
    },
    reagent: {
        title: "試薬調製",
        description: "目的濃度・液量から秤量値を算出"
    },
    conversion: {
        title: "濃度換算",
        description: "モル濃度・質量濃度の単位変換"
    },
    dilution: {
        title: "希釈計算",
        description: "原液量・希釈液量の算出"
    }
};


// 3. 現在選択されているカテゴリー

let currentCategory = "all";


// 4. 検索・絞り込み機能

function filterTools() {

    const keyword = searchInput.value
        .trim()
        .toLowerCase();

    let visibleCount = 0;

    toolCards.forEach(card => {

        const category = card.dataset.category;
        const text = card.textContent.toLowerCase();

        const matchesCategory =
            currentCategory === "all" ||
            category === currentCategory;

        const matchesKeyword =
            text.includes(keyword);

        const isVisible =
            matchesCategory && matchesKeyword;

        card.hidden = !isVisible;

        if (isVisible) {
            visibleCount++;
        }
    });

    noResults.hidden = visibleCount !== 0;
}


// 5. 検索欄への入力を監視

searchInput.addEventListener("input", filterTools);


// 6. カテゴリーボタンの操作

categoryButtons.forEach(button => {

    button.addEventListener("click", () => {

        currentCategory = button.dataset.category;

        categoryButtons.forEach(item => {
            item.classList.remove("active");
            item.setAttribute("aria-pressed", "false");
        });

        button.classList.add("active");
        button.setAttribute("aria-pressed", "true");

        filterTools();
    });
});

categoryButtons.forEach(button => {
    button.setAttribute(
        "aria-pressed",
        String(button.dataset.category === currentCategory)
    );
});


// 7. 計算画面を開く

function openCalculator(toolId) {

    const tool = tools[toolId];

    if (!tool) {
        return;
    }

    calculatorTitle.textContent = tool.title;
    if (["reagent", "conversion"].includes(toolId)) {
    renderReagent(calculatorContent, toolId);
    home.hidden = true;
    calculator.hidden = false;
    window.scrollTo(0, 0);
    return;
}
    if (["protein", "serial", "dilution"].includes(toolId)) {
    renderBasic(calculatorContent, toolId);
    home.hidden = true;
    calculator.hidden = false;
    window.scrollTo(0, 0);
    return;
}
if (toolId === "elisa") {

    renderElisa(calculatorContent);

    home.hidden = true;
    calculator.hidden = false;

    window.scrollTo(0, 0);

    return;
}
    calculatorContent.innerHTML = `
        <div class="calculator-panel">
            <p>${tool.description}</p>

            <div class="warning-message">
                この計算機能は現在開発中です。
            </div>
        </div>
    `;

    home.hidden = true;
    calculator.hidden = false;

    window.scrollTo(0, 0);
}


// 8. 計算ツールのボタン操作

toolCards.forEach(card => {

    card.addEventListener("click", () => {
        openCalculator(card.dataset.tool);
    });
});


// 9. ホーム画面に戻る

function showHome() {

    calculator.hidden = true;
    home.hidden = false;

    calculatorContent.replaceChildren();

    window.scrollTo(0, 0);
}

backButton.addEventListener("click", showHome);


// 10. 初期表示

filterTools();
