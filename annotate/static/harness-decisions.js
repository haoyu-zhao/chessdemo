import {t} from "./harness-language.js?v=1";

const labels = {
  A: t("A · 原始提示词", "A · Original prompt"),
  B: t("B · 决策解释提示词", "B · Decision-oriented prompt"),
  C: t("C · 决策提示词与结构化证据", "C · Decision prompt with structured evidence")
};
const categories = {
  primary_objective:t("主要目标假设", "Primary objective hypothesis"),
  immediate_benefits:t("直接收益", "Immediate benefits"),
  immediate_costs:t("直接代价", "Immediate costs"),
  relevant_concepts:t("相关棋理", "Relevant concepts"),
  strategic_mechanisms:t("战略机制假设", "Strategic mechanism hypotheses"),
  future_opportunities:t("后续机会", "Future opportunities"),
  opponent_countermeasures:t("对手的应对", "Opponent countermeasures"),
  alternative_comparison:t("替代着法对比", "Alternative comparison"),
  supporting_evidence:t("支持性证据", "Supporting evidence"),
  counterexamples:t("反例", "Counterexamples"),
  limitations:t("证据局限", "Limitations"),
};

function add(parent, tag, text) {
  const node = document.createElement(tag);
  node.textContent = text;
  parent.append(node);
  return node;
}

function witnessDetails(parent, refs, facts, showWitness) {
  const selected = [...new Set(refs)].map(key => facts[key]).filter(Boolean);
  if (!selected.length) return;
  const details = add(parent, "details", "");
  add(details, "summary", t("棋盘与搜索证据", "Board and search witnesses"));
  const list = add(details, "ul", "");
  for (const fact of selected) {
    const item = add(list, "li", fact.text + " ");
    const button = add(item, "button", t("查看", "Inspect"));
    button.className = "secondary";
    button.type = "button";
    button.onclick = () => showWitness(fact);
  }
}

function showAggregated(parent, data, facts, showWitness) {
  if (!data) return;
  const details = add(parent, "details", "");
  add(details, "summary", t("决策证据如何组织", "How evidence was organized"));
  const list = add(details, "dl", "");
  for (const [field, label] of Object.entries(categories)) {
    const entries = Array.isArray(data[field]) ? data[field] : [data[field]].filter(Boolean);
    add(list, "dt", label);
    const definition = add(list, "dd", "");
    if (!entries.length) add(definition, "p", t("证据不足", "No supporting evidence recorded"));
    for (const entry of entries) {
      add(definition, "p", entry.statement || entry);
      if (entry.evidence_ids) witnessDetails(definition, entry.evidence_ids, facts, showWitness);
    }
  }
}

export function renderDecisionComparison(result, showWitness) {
  const target = document.getElementById("decision-comparison");
  target.hidden = !result;
  const grid = document.getElementById("decision-comparison-grid");
  grid.replaceChildren();
  if (!result) return;
  for (const [arm, data] of Object.entries(result.arms)) {
    const card = add(grid, "article", "");
    add(card, "h3", labels[arm]);
    const status = add(card, "p", data.status === "accepted" ? t("通过自动核验", "Passed automated verification")
      : t("未通过自动核验", "Did not pass automated verification"));
    status.className = "harness-subtle";
    const draft = add(card, "p", data.text || t("没有可展示的模型输出。", "No model draft available."));
    if (data.text) draft.lang = "en";
    const review = add(card, "details", "");
    add(review, "summary", t("逐条核验", "Claim review"));
    add(review, "p", t("棋盘事实通过回放核验。战略判断仍需结合证据审阅。",
      "Board facts are checked by replay. Strategic interpretations receive an evidence-consistency review."));
    const list = add(review, "ul", "");
    for (const claim of data.claim_review) {
      const statusText = claim.verification_status === "unsupported" ? t("证据不足", "Unsupported")
        : claim.verification_status === "exact_board_replay_and_semantic_review" ? t("通过回放及审阅", "Replay and review passed")
        : t("通过证据审阅", "Evidence review passed");
      const item = add(list, "li", statusText + " · " + claim.claim);
      witnessDetails(item, claim.evidence_ids, result.evidence.facts, showWitness);
    }
    if (data.failures.length) {
      const failures = add(review, "ul", "");
      for (const error of data.failures) add(failures, "li", error.reason || error.error || error.stage);
    }
    witnessDetails(card, data.evidence_ids, result.evidence.facts, showWitness);
    showAggregated(card, data.decision_evidence, result.evidence.facts, showWitness);
  }
}
