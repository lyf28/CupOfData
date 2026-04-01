/**
 * 🧋 extractors.js（第 8 關：Hybrid Extractor）
 */

import { extractDrinksAI } from "./ai/extractDrinksAI.js";

// ===== 原本的規則抽取（保留） =====

const DRINK_WORDS = [
  // 奶類
  "奶茶", "鮮奶茶", "珍珠奶茶", "黑糖奶茶", "奶蓋", "鮮奶",
  // 茶類
  "紅茶", "綠茶", "烏龍", "烏龍茶", "四季春", "鐵觀音", "翠玉", "高山茶",
  "台灣茶", "青茶", "白茶", "東方美人", "蜜香紅茶", "茉莉", "茉莉綠茶",
  "桂花", "桂花烏龍", "玫瑰", "菊花", "花茶",
  // 特色飲品
  "冬瓜茶", "冬瓜", "水果茶", "芭樂", "百香果", "洛神", "梅子",
  "蜜桃", "荔枝", "芒果", "檸檬", "青檸", "檸檬綠",
  // 其他
  "凍飲", "冰茶", "黑糖", "燕麥", "豆漿", "可可", "抹茶",
  "拿鐵", "美式", "咖啡", "多多",
];

export function extractMentions(text) {
  const ruleHits = [];

  for (const w of DRINK_WORDS) {
    if (text.includes(w)) {
      ruleHits.push({
        drink: w,
        sugar: extractSugar(text),
        ice: extractIce(text),
      });
    }
  }

  let aiDrinks = [];
  return (async () => {
    try {
      aiDrinks = await extractDrinksAI(text); // AI 補強
    } catch {
      aiDrinks = [];
    }

    for (const d of aiDrinks) {
      ruleHits.push({
        drink: d,
        sugar: extractSugar(text),
        ice: extractIce(text),
      });
    }

    // 移除重複飲料
    const seen = new Set();
    const unique = [];
    for (const m of ruleHits) {
      if (!seen.has(m.drink)) {
        unique.push(m);
        seen.add(m.drink);
      }
    }

    return unique;
  })();
}

// ===== 甜度冰量抽取（保留） =====

function extractSugar(s) {
  const re = /(無糖|微糖|半糖|正常糖)/;
  const m = s.match(re);
  return m ? m[1] : null;
}

function extractIce(s) {
  const re = /(去冰|微冰|少冰|正常冰|熱)/;
  const m = s.match(re);
  return m ? m[1] : null;
}