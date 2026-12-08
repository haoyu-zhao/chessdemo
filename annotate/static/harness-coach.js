import {currentLanguage, t} from './harness-language.js?v=1';
const $ = id => document.getElementById(id);
const kinds = {absolute:t("着法解释","Explanation"), contrastive:t("着法对比","Move comparison"), 'trade-off':t("同等候选的取舍","Trade-offs between close candidates")};

export function renderCoach(record, {element, score, showEvidence, references}) {
  const {coach, evidence, nodes} = record;
  const mode = {facts:evidence.facts};
  const panel = $('coach-details');
  panel.replaceChildren();
  const narrative = $('decision-explanation');
  narrative.replaceChildren();
  const admitted = coach.verification_status === 'accepted';
  const draft = coach.attempts.at(-1);
  const n = document.createElement('p');
  n.textContent = coach.final_explanation || t("证据不足，未生成可导出的解释。可展开查看核验反馈。","Evidence was insufficient for export. Open claim verification to inspect the draft and feedback.");
  n.lang = admitted ? 'en' : currentLanguage();
  narrative.append(n);
  $('verification-status').textContent = (kinds[coach.explanation_type] || '') +
    (admitted ? t(" · 已通过自动核验，待棋手复审"," \u00b7 Passed automated checks") : t(" · 证据不足"," \u00b7 Insufficient evidence"));
  $('metadata').textContent = record.model + t(" · 冻结搜索树 "," \u00b7 Frozen search tree \u00b7 ") + Object.keys(nodes).length + t(" 个节点"," nodes");

  function details(label) {
    const area = element('details');
    area.append(element('summary', label));
    panel.append(area);
    return area;
  }
  function row(parent, label, content, refs = []) {
    const card = element('div', '', 'harness-claim');
    if (label) card.append(element('span', label, 'claim-kind'));
    card.append(element('span', content));
    if (refs.length) card.append(references([...new Set(refs)], mode));
    parent.append(card);
    return card;
  }
  const tree = details(t("对比搜索树和两类评估","Search tree and engine evaluations"));
  tree.append(element('p', t("候选着法评估来自单独约束首着的搜索。下方记录的是具体分支各状态的评估。","Root scores use searches restricted to one candidate. The tree shows scores for individual positions."), 'harness-subtle'));
  for (const action of Object.values(evidence.candidates)) {
    row(tree, action.san, t("候选着法评估 ","Root evaluation ") + score({...action.evaluation, bound:action.bound}));
  }
  function nodeButton(id, label) {
    const button = element('button', label, 'text-button coach-node');
    button.type = 'button';
    button.onclick = () => showEvidence(id, mode);
    return button;
  }
  const parentMap = new Map();
  for (const [id, node] of Object.entries(nodes)) {
    if (!parentMap.has(node.parent_id)) parentMap.set(node.parent_id, []);
    parentMap.get(node.parent_id).push(id);
  }
  function treeList(ancestors) {
    const list = element('ul', '', 'coach-tree');
    for (const id of ancestors) {
      const node = nodes[id];
      const li = element('li');
      li.append(nodeButton(id, node.move_san || t("起始局面","Start position")),
        element('span', score({cp:node.evaluation_cp, mate:node.mate_score, terminal:node.terminal_status,
          winner:node.winner, bound:node.evaluation_bound}), 'harness-subtle'));
      const replies = parentMap.get(id);
      if (replies?.length) li.append(treeList(replies));
      list.append(li);
    }
    return list;
  }
  tree.append(treeList([evidence.root]));

  const motifs = details(t("概念检测、轨迹对比与谓词执行","Concept detections across lines"));
  motifs.append(element('p', t("概念结果绑定到具体棋盘。执行行与棋盘查询用于追踪，关联统计用于筛选。","Detections are tied to specific positions. Line associations guide evidence selection."), 'harness-subtle'));
  for (const concept of evidence.concepts) {
    const item = row(motifs, concept.name, concept.description);
    item.append(element('p', t("强线 ","Strong lines ") + Math.round(100 * concept.positive_support) + t("% · 弱线 ","% \u00b7 Weak lines ") +
      Math.round(100 * concept.negative_support) + t("% · 相近前缀已分组","% \u00b7 Prefixes grouped"), 'harness-subtle'));
    for (const [id, value] of Object.entries(concept.presence)) {
      const trace = concept.traces[id];
      const position = element('div', '', 'coach-concept-state');
      position.append(nodeButton(id, nodes[id].move_san || t("起始局面","Start position")),
        element('small', value === null ? t("不可用","Unavailable") : value ? t("检出","Detected") : t("未检出","Absent")));
      if (trace?.executed_source_lines?.length) {
        const hint = element('details');
        hint.append(element('summary', t("谓词执行明细","Detector execution")));
        hint.append(element('p', t("执行源码行 ","Executed code lines ") + trace.executed_source_lines.join(', ')));
        hint.append(element('p', t("棋盘查询 ","Board queries ") + (trace.board_queries.map(query => query.join(' ')).join(', ') || '—')));
        position.append(hint);
      }
      item.append(position);
    }
  }
  if (!evidence.concepts.length) motifs.append(element('p', t("当前轨迹没有满足筛选条件的概念。","No concept meets the contrast selection criteria.")));

  const facts = details(t("具体棋盘事实","Concrete board facts"));
  const cited = new Set((draft?.claim_review || []).flatMap(claim => claim.evidence_ids));
  const witnesses = Object.values(evidence.facts).filter(fact => fact.kind !== 'detected_concept');
  witnesses.sort((a, b) => Number(cited.has(b.id)) - Number(cited.has(a.id)));
  for (const fact of witnesses) row(facts, nodes[fact.nodes.at(-1)]?.move_san || t("起始局面","Start position"), fact.text, [fact.id]);

  const abstractions = details(t("递归中间解释","Recursive summaries"));
  for (const [group, label] of [['leaves',t("分支","Line")], ['intermediate',t("候选着法汇总","Candidate summary")]]) {
    for (const note of coach.abstracted_knowledge[group]) {
      row(abstractions, label, note.explanation, note.evidence_ids);
    }
  }
  abstractions.append(element('p', t("中间解释是模型生成的草稿。最终解释另行审阅和核验。","These summaries are model drafts. The final explanation is checked separately."), 'harness-subtle'));

  const audit = details(t("逐条主张核验","Claim-level verification"));
  coach.attempts.forEach((attempt, index) => {
    const section = element('details');
    section.open = index === coach.attempts.length - 1;
    section.append(element('summary', t("第 ","Attempt ") + (index + 1) + t(" 次 · "," \u00b7 ") + attempt.failures.length + t(" 项反馈"," findings")));
    for (const claim of attempt.claim_review) {
      const status = {unsupported:t("未通过","Withheld"), evidence_consistency_review:t("解释一致性审阅","Evidence consistency"),
        exact_board_replay_and_semantic_review:t('精确棋盘核验','Exact board replay'), semantic_review_of_executable_evidence:t("棋盘证据语义审阅","Semantic evidence review")};
      row(section, status[claim.verification_status], claim.claim + ' — ' + claim.reason, claim.evidence_ids);
    }
    if (attempt.failures.length && attempt.draft?.sentences) {
      row(section, t('待修正的草稿','Withheld draft'),
        attempt.draft.sentences.map(sentence => sentence.text).join(' '));
    }
    for (const failure of attempt.failures) row(section, t("核验反馈","Verification feedback"), failure.reason);
    audit.append(section);
  });
  for (const issue of coach.operational_errors) row(audit, issue.stage, issue.error);
  for (const note of record.follow_up_review?.notes || []) {
    row(audit, record.follow_up_review.withhold ? t("复核未通过","Replay correction") : t("复盘","Board review"), note);
  }
  if (coach.automated_disposition?.explanation) {
    row(audit, t("自动核验曾放行的草稿","Automatically approved draft"), coach.automated_disposition.explanation);
  }
}
