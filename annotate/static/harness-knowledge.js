import {t} from './harness-language.js?v=1';
const $ = id => document.getElementById(id);
const origin = {trace_seed:t("TRACE 种子概念","TRACE seed concepts"), binprop:t("BinProp 导入","BinProp imports"), discovered:t("自动发现","Discovered")};
const statuses = {accepted:t("已验证入库","Admitted"), rejected:t("未通过","Withheld"), local_hypothesis:t("局部假设","Local hypothesis")};
const cells = {support:t("支持证据","Support"), contrast:t("对比证据","Contrast"), necessity_counterexamples:t("必要性反例","Necessity counterexamples"),
  sufficiency_counterexamples:t("充分性反例","Sufficiency counterexamples")};
const searchStatuses = {found:t("已找到","Found"), not_found:t("预算内未找到","Not found in budget"), not_run:t("未执行","Not run")};
const percent = value => value == null ? '—' : Math.round(value * 100) + '%';

export function renderKnowledge(record, {element, showEvidence}) {
  const destination = $('knowledge-details');
  destination.replaceChildren();
  function section(parent, title) {
    const area = element('details');
    area.append(element('summary', title));
    parent.append(area);
    return area;
  }
  function code(parent, source) {
    const area = section(parent, t("Python 检测函数","Python detector"));
    area.append(element('pre', source));
  }
  function positionButton(node, label) {
    const button = element('button', label, 'text-button coach-node');
    button.type = 'button';
    button.onclick = () => showEvidence(node, {facts:{}});
    return button;
  }
  function evidenceLine(parent, event) {
    const row = event.trajectory;
    const pretty = row.node_ids.map(id => record.nodes[id]?.move_san).filter(Boolean).join(' ') || row.path.join(' ');
    const outcome = {strong:t("强轨迹","Strong line"), weak:t("弱轨迹","Weak line"), ambiguous:t("结果未定","Unclassified")}[row.outcome] || row.outcome;
    parent.append(element('span', outcome + ' · '), positionButton(row.node_ids.at(-1), pretty));
  }

  const cursor = section(destination, t("所示棋盘与转移的概念","Board and transition concepts"));
  const display = element('div');
  display.id = 'knowledge-position-content';
  cursor.append(display);

  const k = record.knowledge;
  if (record.arm === 'iterative') {
    const discovery = section(destination, t("候选棋理与验证","Candidate hypotheses and verification"));
    if (!k.proposals.length) {
      const messages = {insufficient_contrast:t("当前局面没有足够的强弱轨迹用于发现。","Insufficient contrasting lines for discovery."),
        completed:t("该局面没有返回可继续验证的候选。","No candidate was returned for verification."), not_run:t("该局面未运行概念发现。","Discovery was not run."), discovery_failed:t("概念发现调用失败。","Discovery failed.")};
      discovery.append(element('p', messages[k.status] || t("该局面没有候选棋理记录。","No candidate record for this case.")));
      if (k.error) discovery.append(element('p', k.error));
    }
    for (const event of k.proposals) {
      const concept = event.concept;
      const item = section(discovery, concept.name + ' · ' + (statuses[event.status] || event.status));
      item.className = 'knowledge-entry';
      item.append(element('p', concept.description), element('p', concept.metadata.mechanism));
      if (concept.applicability_conditions.length) {
        item.append(element('p', t("适用条件 · ","Applicability \u00b7 ") + concept.applicability_conditions.join('；')));
      }
      code(item, concept.predicate_code);
      const v = event.verification_statistics;
      if (v) item.append(element('p', t("独立棋局 ","Independent roots ") + v.roots + t(" · 强轨迹 "," \u00b7 Strong lines ") + percent(v.positive_support) +
        t(" · 弱轨迹 "," \u00b7 Weak lines ") + percent(v.negative_support) + t(" · 对比分数 "," \u00b7 Contrast ") + percent(v.contrastive_score)));
      const local = event.local_statistics;
      item.append(element('p', t("当前局面 · 强轨迹 ","Current position \u00b7 Strong lines ") + percent(local.positive_support) + t(" · 弱轨迹 "," \u00b7 Weak lines ") +
        percent(local.negative_support) + t(" · 对比分数 "," \u00b7 Contrast ") + percent(local.contrastive_score)));
      if (event.code_review) item.append(element('p', event.code_review.reason));
      const phases = section(item, t("发现、反例与修正记录","Discovery, counterexamples and refinement"));
      for (const round of event.refinement_history) {
        const stage = section(phases, round.round ? t("修正后核验 ","Refinement ") + round.round : t("首次检测","Initial check"));
        stage.append(element('p', round.proposal.definition));
        code(stage, round.proposal.predicate_code);
        for (const ref of round.detector_runs.filter(run => run.result.detected)) {
          const branch = record.evidence.branches.find(line => line.trajectory_id === ref.id);
          if (branch) stage.append(positionButton(branch.node_ids.at(-1), ref.moves.join(' ')));
        }
        for (const error of round.execution_errors) stage.append(element('p', error));
        if (round.refinement_error) stage.append(element('p', round.refinement_error));
        for (const group of round.active_search) {
          const name = cells[group.cell] + ' · ' + searchStatuses[group.status] + ' · ' +
            group.attempts.length + t(" 条新轨迹"," new lines");
          const cell = section(stage, name);
          if (group.eligible_branches != null) cell.append(element('p', t("尝试 ","Tested ") + group.attempts.length +
            t(" 条，候选分岔 "," lines, ") + group.eligible_branches + t(" 个。"," eligible branches.")));
          if (group.status === 'not_run') {
            cell.append(element('p', {disabled:t("搜索已关闭","Search disabled"), query_budget:t("搜索预算已用完","Search budget exhausted"),
              execution_error:t("检测函数执行失败","Detector execution failed")}[group.reason] || group.reason));
          }
          for (const attempt of group.attempts) {
            const row = element('div', '', 'knowledge-entry');
            evidenceLine(row, attempt);
            row.append(element('p', attempt.detection.detected == null ? t("检测不可用","Unavailable") :
              attempt.detection.detected ? t("检测到属性","Detected") : t("未检测到属性","Absent")));
            cell.append(row);
          }
        }
      }
    }
  }
  const library = section(destination, t("可执行知识库","Executable library"));
  const evolution = k.evolution;
  const previousUpdates = evolution.updates_at_start ?? evolution.known_at_start;
  const after = previousUpdates + evolution.accepted;
  if (record.arm === 'iterative') {
    const start = previousUpdates ? 'K₀ → K' + previousUpdates : 'K₀';
    const progression = evolution.accepted ? start + ' → K' + after : start + t(" · 本局无入库更新"," \u00b7 No admissions in this case");
    library.append(element('p', progression, 'knowledge-evolution'));
    const stats = element('div', '', 'knowledge-tags');
    for (const [key, label] of [['initial_concepts',t("种子","Seeds")], ['proposed',t("候选","Candidates")], ['accepted',t("入库","Admitted")],
      ['refined',t("已修正","Refined")], ['rejected',t("未通过","Withheld")], ['local',t("局部","Local")], ['reused',t("本局复用","Reused")]]) {
      const value = Array.isArray(evolution[key]) ? evolution[key].length : evolution[key];
      stats.append(element('span', label + ' ' + value));
    }
    library.append(stats);
  }
  const stored = Object.values(record.concept_library);
  for (const group of new Set(stored.map(item => item.origin))) {
    const concepts = stored.filter(item => item.origin === group);
    const category = section(library, origin[group] + ' · ' + concepts.length);
    for (const concept of concepts) {
      const row = section(category, concept.name);
      const kind = {state:t("局面","State"), transition:t("状态转移","Transition"), trajectory:t("轨迹","Trajectory")}[concept.concept_type];
      const reused = evolution.reused.includes(concept.concept_id) ? t(" · 本局复用"," \u00b7 Reused") : '';
      row.append(element('p', kind + reused), element('p', concept.description));
      for (const entry of record.library_records?.[concept.concept_id] || []) {
        row.append(element('p', entry.case_id + t(" · 检测定义 "," \u00b7 Definition ") + entry.version + ' · ' +
          (statuses[entry.status] || entry.status) + t(" · 独立棋局 "," \u00b7 Independent roots ") +
          (entry.verification_statistics.roots ?? '—') + t(" · 对比分数 "," \u00b7 Contrast ") +
          percent(entry.verification_statistics.contrastive_score)));
      }
      code(row, concept.predicate_code);
    }
  }
}
