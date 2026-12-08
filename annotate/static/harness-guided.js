import {t} from './harness-language.js?v=1';

const statuses = {
  accepted:t('全局可复用','Globally reusable'), rejected:t('未通过','Rejected'),
  requires_refinement:t('待修正','Requires refinement'), correct_detector:t('代码正确','Correct detector'),
  local_hypothesis:t('局部假设','Local hypothesis')
};
const cells = {
  support:t('支持证据','Support'), contrast:t('对比证据','Contrast'),
  necessity_counterexamples:t('必要性反例','Necessity counterexamples'),
  sufficiency_counterexamples:t('充分性反例','Sufficiency counterexamples')
};
const activeStatuses = {found:t('已找到','Found'), not_found:t('预算内未找到','Not found in budget'), not_run:t('未执行','Not run')};
const format = n => n == null ? '—' : Number(n).toFixed(2);

export function renderGuided(record, {element, showEvidence}) {
  const panel = document.getElementById('knowledge-details');
  panel.replaceChildren();
  function detail(parent, label) {
    const item = element('details');
    item.append(element('summary', label));
    parent.append(item);
    return item;
  }
  const category = Object.fromEntries(record.taxonomy.map(row => [row.id, t(row.name, row.name_en)]));
  const groupNames = [...new Set(record.taxonomy.map(row => t(row.group, row.group_en)))];
  const lines = record.trajectory_index;
  function cue(parent, ref, label) {
    const trail = lines[ref];
    const end = trail?.nodes.at(-1) || ref;
    if (!record.nodes[end]) return;
    const button = element('button', label + ' · ' + (trail?.san.join(' ') || record.nodes[end].move_san ||
      t('起始局面','Start')), 'text-button coach-node');
    button.type = 'button';
    button.onclick = () => showEvidence(end, {facts:{}});
    parent.append(button);
  }
  const position = detail(panel, t('当前棋盘的检测结果','Detections on the shown board'));
  const target = element('div');
  target.id = 'knowledge-position-content';
  position.append(target);

  const relevance = detail(panel, t('本着法的 24 个棋理标签与证据','24 decision labels and move evidence'));
  const concepts = element('div', '', 'guided-labels');
  for (const name of groupNames) {
    const item = element('div', '', 'knowledge-entry');
    item.append(element('strong', name));
    for (const row of record.taxonomy.filter(row => t(row.group, row.group_en) === name)) {
      const label = record.evidence.concept_labels[row.id];
      const state = label === true ? t('有对比证据','Supported') : label === false
        ? t('无相关证据','Not relevant') : t('证据不足','Insufficient evidence');
      const heading = detail(item, category[row.id] + ' · ' + state);
      heading.append(element('p', t(row.description,row.description_en)));
      for (const mechanism of record.evidence.decision_mechanisms.filter(item => item.parent_concept_ids.includes(row.id))) {
        const data = detail(heading, mechanism.name);
        data.append(element('p', mechanism.definition));
        for (const id of mechanism.evidence_ids) cue(data, id, t('目标','Target'));
        for (const id of mechanism.contrast_ids) cue(data, id, t('对比','Contrast'));
      }
    }
    concepts.append(item);
  }
  relevance.append(concepts);

  if (record.arm !== 'fixed24') {
    const proposals = detail(panel, t('候选机制与验证','Candidate mechanisms and verification'));
    if (!record.knowledge.proposals.length) proposals.append(element('p',
      t('该局面没有通过入口检查的候选记录。','No candidate passed the input checks for this position.')));
    if (record.knowledge.error) proposals.append(element('p', record.knowledge.error));
    for (const error of record.knowledge.input_errors || []) {
      const item = detail(proposals, error.proposal.mechanism_name + ' · ' + t('输入未通过','Input rejected'));
      item.append(element('p', error.error), element('pre', error.proposal.predicate_code));
    }
    for (const entry of record.knowledge.proposals) {
      const item = detail(proposals, entry.concept.name + ' · ' + (statuses[entry.status] || entry.status));
      item.append(element('p', entry.concept.description), element('p', entry.concept.parent_concept_ids.map(id => category[id]).join(' · ')));
      for (const condition of entry.concept.applicability_conditions) item.append(element('p', condition));
      detail(item, t('Python 检测器','Python detector')).append(element('pre', entry.concept.predicate_code));
      for (const [field, label] of [['correctness_tests',t('检测正确性','Detector correctness')],
        ['generalization_results',t('独立棋局有效性','Independent validity')]]) {
        const test = entry[field];
        const proof = detail(item, label);
        if (!test) {
          proof.append(element('p', t('未执行','Not run')));
          continue;
        }
        proof.append(element('p', (test.passed ? t('通过','Passed') : t('未通过','Failed')) +
          ` · ${test.matched}/${test.total} · ` + t('含黑白镜像检查','includes color mirrors')));
        proof.append(element('p', test.semantic_review), element('p', test.code_review));
        for (const row of test.fixtures) {
          const example = detail(proof, row.example_id + ' · ' + (row.passed ? t('通过','Passed') : t('未通过','Failed')));
          example.append(element('p', t('预期 / 实际 / 镜像','Expected / observed / mirrored') +
            ` · ${row.expected} / ${row.actual} / ${row.mirrored}`), element('pre', row.root));
          example.append(element('pre', JSON.stringify(row.evidence, null, 2)));
        }
      }
      const data = entry.decision_relevance_results;
      item.append(element('p', t('局部对比','Local contrast') + ' ' + format(data.local.score) + ' · ' +
        t('适用范围内','Within applicability') + ' ' + format(data.conditioned.score)));
      if (data.target_support?.length) item.append(element('p', t('目标分支有检出','Detected on target line')));
      for (const revision of entry.refinement_history) {
        const step = detail(item, (revision.round ? t('修正后','After refinement') : t('初始候选','Initial candidate')) +
          ' · ' + revision.split);
        step.append(element('p', revision.proposal.natural_language_definition));
        detail(step, t('该轮检测代码','Detector code for this round')).append(element('pre', revision.proposal.predicate_code));
        for (const message of revision.runtime_errors) step.append(element('p', message));
        if (revision.refinement_error) step.append(element('p', revision.refinement_error));
        for (const search of revision.active_search) {
          const cell = detail(step, cells[search.cell] + ' · ' + activeStatuses[search.status] + ' · ' + search.attempts.length);
          for (const attempt of search.attempts) cue(cell, attempt.trajectory.trajectory_id,
            attempt.detection.detected ? t('属性存在','Detected') : t('属性未确认','Not confirmed'));
        }
      }
    }
  }
  const history = detail(panel, t('知识库演化与机制目录','Library evolution and mechanisms'));
  const k = record.knowledge.evolution;
  history.append(element('p', (k.updates_at_start ? 'K₀ → K' + k.updates_at_start : 'K₀') +
    (k.accepted ? ' → K' + (k.updates_at_start + k.accepted) : ''), 'knowledge-evolution'));
  history.append(element('p', t('高层概念','Parent concepts') + ' ' + Object.keys(category).length + ' · ' +
    t('当前检测器','Active detectors') + ' ' + k.final_concepts + ' · ' + t('入库','Admitted') + ' ' +
    k.accepted + ' · ' + t('修正','Refined') + ' ' + k.refined + ' · ' + t('复用','Reused') + ' ' + k.reused.length));
  for (const row of record.taxonomy) {
    const parent = detail(history, category[row.id]);
    parent.append(element('p', t(row.description,row.description_en)));
    for (const detector of Object.values(record.concept_library).filter(item => item.parent_concept_ids.includes(row.id))) {
      const code = detail(parent, `${detector.name} · ${detector.concept_type} · v${detector.version}`);
      code.append(element('p', detector.description), element('pre', detector.predicate_code));
    }
  }
}
