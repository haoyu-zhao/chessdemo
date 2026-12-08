import {installLanguageToggle, t} from "./harness-language.js?v=1";
import {plainMove, plainEvaluation} from "./harness-chess-labels.js?v=1";
import {renderReplay} from "./harness-replay.js?v=2";
import {renderGuided} from "./harness-guided.js?v=1";
import {renderCoach} from "./harness-coach.js?v=3";
import {renderDecisionComparison} from "./harness-decisions.js?v=1";
import {renderKnowledge} from "./harness-knowledge.js?v=2";

installLanguageToggle();
document.title = t('棋局解释 · Chess Studio', 'Action Explanations · Chess Studio');
document.getElementById('knowledge-methods').setAttribute('aria-label', t('解释方法', 'Explanation methods'));
const methodLabels = {
  fixed24:t('固定概念库','Fixed Concept Library'),
  guided:t('迭代扩展概念库','Iteratively Expanded Library'),
  full:t('完整验证流程','Full Verification Harness')
};

const $ = id => document.getElementById(id);
const verificationNames = {
  board_verified:t("棋盘已核验","Board checked"), stored_engine_result:t("引擎实测","Engine result"), replayed_search_line:t("搜索变例","Search line"),
  detector_verified:t("谓词实测","Detector result"), empirical_association:t("样本关联","Empirical association"), llm_reviewed_interpretation:t("模型审阅的解释","Reviewed interpretation"),
  evidence_fallback:t("事实回退","Factual fallback")
};
let display, paths = [], selected = 0, ply = 0, generation = 0;
const cases = new Map();
const coachCases = new Map();
const knowledgeCases = new Map();
const decisionCases = new Map();
let knowledgeMethod = new URLSearchParams(location.search).get("method") || "full";
let coachResult = null;

async function get(name) {
  const response = await fetch('./harness-data/' + name + '.json', {cache:'no-cache'});
  if (!response.ok) throw Error(t("找不到冻结的棋局结果（HTTP ","Recorded case unavailable (HTTP ") + response.status + '）');
  return response.json();
}
function element(tag, content, className) {
  const node = document.createElement(tag);
  if (content) node.textContent = content;
  if (className) node.className = className;
  return node;
}
function score(data) {
  if (!data) return '—';
  const text = data.terminal ? (data.winner ? t("终局 · ","Terminal \u00b7 ") + (data.winner === 'white' ? t("白胜","White wins") : t("黑胜","Black wins")) : t("终局 · 和棋","Terminal \u00b7 Draw")) :
    data.mate !== null ? (data.mate > 0 ? '+' : '−') + 'M' + Math.abs(data.mate) :
    data.cp !== null ? (data.cp > 0 ? '+' : '') + data.cp + ' cp' : '—';
  return (data.bound === 'lower' ? '≥ ' : data.bound === 'upper' ? '≤ ' : '') + text;
}
function board(node) {
  const shown = $('board');
  shown.replaceChildren();
  shown.setAttribute('aria-label', node.fen);
  const ranks = node.fen.split(' ')[0].split('/');
  for (const [rank, row] of ranks.entries()) {
    const pieces = [...row.replace(/[1-8]/g, digit => ' '.repeat(Number(digit)))];
    for (const [file, symbol] of pieces.entries()) {
      const square = String.fromCharCode(97 + file) + (8 - rank);
      const marked = node.move_uci && [node.move_uci.slice(0, 2), node.move_uci.slice(2, 4)].includes(square);
      const cell = element('div', '', 'square' + ((file + rank) % 2 ? ' dark' : '') + (marked ? ' marked' : ''));
      cell.dataset.square = square;
      if (symbol !== ' ') {
        const image = element('img');
        image.alt = '';
        image.src = '../causal/static/pieces/' + (symbol === symbol.toUpperCase() ? 'w' : 'b') + symbol.toUpperCase() + '.svg';
        cell.append(image);
      }
      if (file === 0) cell.append(element('span', String(8 - rank), 'coordinate rank'));
      if (rank === 7) cell.append(element('span', square[0], 'coordinate file'));
      shown.append(cell);
    }
  }
}
function decisionLineIndex() {
  return paths.findIndex(line => display.nodes[line.nodes[1]]?.move_uci === display.target.uci);
}

function selectDecisionPly(after) {
  const line = decisionLineIndex();
  if (line === -1 && after) return;
  if (line !== -1) selected = line;
  ply = after ? 1 : 0;
  showPly();
}

function showPly() {
  const line = paths[selected];
  const nodeId = line.nodes[ply];
  const node = display.nodes[nodeId];
  $('evidence-panel').hidden = true;
  board(node);
  const atStart = ply === 0;
  const atTarget = ply === 1 && node.move_uci === display.target.uci;
  $('decision-before').setAttribute('aria-pressed', String(atStart));
  $('decision-after').setAttribute('aria-pressed', String(atTarget));
  $('decision-after').disabled = decisionLineIndex() === -1;
  $('board-position').textContent = atStart ? t('落子前的棋盘', 'Board before the move') :
    atTarget ? t('落子后的棋盘', 'Board after the move') : t('变例中的棋盘', 'Board in the variation');
  renderReplay({
    nodes:display.nodes, line, ply, target:display.target,
    facts:coachResult?.evidence.facts || display.mode_data.ours.facts,
    element
  });
  const evaluation = {cp:node.evaluation_cp, mate:node.mate_score, terminal:node.terminal_status,
    winner:node.winner, bound:node.evaluation_bound};
  const nextSide = node.side_to_move === 'white' ? t('轮到白方走', 'White to move') : t('轮到黑方走', 'Black to move');
  $('board-position').textContent += ' · ' + (node.terminal_status ? t('棋局结束', 'Game over') : nextSide);
  $('score').textContent = plainEvaluation(evaluation, display.perspective);
  const originalSide = display.perspective === 'white' ? t('白方', 'White') : t('黑方', 'Black');
  $('notation-details').textContent = t('棋谱：', 'Move notation: ') + (display.target.san || '—') + ' · ' +
    t('引擎原始评分（从' + originalSide + '角度）：', 'Engine score (from ' + originalSide + '’s perspective): ') + score(evaluation);
  $('ply').textContent = [`${ply} / ${line.nodes.length - 1}`, node.move_san, node.side_to_move === 'white' ? t("白走","White to move") : t("黑走","Black to move")]
    .filter(Boolean).join(' · ');
  $('fen').textContent = node.fen;
  $('start').disabled = $('prev').disabled = ply === 0;
  $('next').disabled = ply === line.nodes.length - 1;
  if (coachResult?.knowledge) renderKnowledgePosition(coachResult, nodeId, line);
  Array.from($('lines').children).forEach((button, index) => button.setAttribute('aria-pressed', String(selected === index)));
}
function showEvidence(ref, mode) {
  const fact = mode.facts[ref];
  const nodeId = fact?.nodes.at(-1) || ref;
  if (display.nodes[nodeId]) {
    const position = paths[selected].nodes.indexOf(nodeId);
    if (position >= 0) {
      ply = position;
    } else {
      const lineIndex = paths.findIndex(line => line.nodes.includes(nodeId));
      if (lineIndex >= 0) {
        selected = lineIndex;
        ply = paths[selected].nodes.indexOf(nodeId);
      } else {
        // Show the real ancestry even when this claim is on a different retained branch.
        const nodes = [];
        let current = nodeId;
        while (current && display.nodes[current]) {
          nodes.unshift(current);
          current = display.nodes[current].parent_id;
        }
        if (nodes[0] === display.root) {
          paths.push({nodes, outcome:'citation', action:null});
          selected = paths.length - 1;
          ply = nodes.length - 1;
          renderLines();
        }
      }
    }
    showPly();
  }
  $('evidence-text').textContent = fact?.text || display.nodes[ref]?.fen || t("由上方对应的棋盘局面核验。","Check the corresponding board above.");
  $('evidence-id').textContent = ref;
  $('evidence-panel').hidden = false;
}
function references(refs, mode) {
  const group = element('div', '', 'harness-refs');
  refs.forEach((ref, index) => {
    const button = element('button', t("证据 ","Evidence ") + (index + 1), 'text-button');
    button.title = ref;
    button.onclick = () => showEvidence(ref, mode);
    group.append(button);
  });
  return group;
}
function renderNarrative(mode) {
  const container = $('decision-explanation');
  container.replaceChildren();
  if (!mode.claims.length) {
    const message = element('p', t("本次没有可展示的核验解释。","No verified explanation is available."));
    message.lang = 'zh-CN';
    container.append(message);
    return;
  }

  const target = display.target.uci;
  const lineAction = claim => claim.refs.map(ref => mode.facts[ref]?.path?.[0]).find(Boolean);
  const remaining = new Set(mode.claims);
  const take = predicate => {
    const claim = [...remaining].find(predicate);
    if (claim) remaining.delete(claim);
    return claim;
  };
  const interpretation = take(claim => claim.status === 'llm_reviewed_interpretation');
  const evaluation = take(claim => mode.target_evaluation_ref && claim.refs.includes(mode.target_evaluation_ref));
  const introduction = interpretation || take(claim => claim.section === 'summary') || take(() => true);
  const mainLine = take(claim => lineAction(claim) === target);
  const concept = take(claim => claim.status === 'detector_verified' || claim.status === 'empirical_association');
  const transition = !mainLine ? take(claim => claim.section === 'tactics') : null;
  const alternative = take(claim => lineAction(claim) && lineAction(claim) !== target)
    || take(claim => claim.section === 'alternatives');
  const paragraphs = [[introduction, evaluation], [mainLine, concept, transition], [alternative]];
  const included = paragraphs.flat().filter(Boolean).length;
  if (included < 3) {
    for (let i = included; i < 3; i += 1) paragraphs[1].push(take(() => true));
  }

  const numbering = new Map();
  for (const sentences of paragraphs) {
    const paragraph = document.createElement('p');
    for (const sentence of sentences.filter(Boolean)) {
      const text = sentence.text.trim();
      paragraph.append(document.createTextNode((paragraph.hasChildNodes() ? ' ' : '') +
        (/[.!?]["”’)]?$/.test(text) ? text : text + '.')));
      for (const ref of sentence.refs) {
        if (!numbering.has(ref)) numbering.set(ref, numbering.size + 1);
        const number = numbering.get(ref);
        const citation = element('button', `[${number}]`, 'text-button narrative-citation');
        citation.type = 'button';
        citation.title = ref;
        citation.setAttribute('aria-label', t("查看证据 ","Show evidence ") + number);
        citation.onclick = () => showEvidence(ref, mode);
        paragraph.append(citation);
      }
    }
    if (paragraph.hasChildNodes()) container.append(paragraph);
  }
}
function renderKnowledgePosition(record, nodeId, line) {
  const current = $('knowledge-position-content');
  if (!current) return;
  current.replaceChildren();
  const label = key => record.concept_library[key]?.name || key;
  const node = record.nodes[nodeId];
  current.append(element('p', t("当前棋盘 · ","Shown position \u00b7 ") + (node.move_san || t("起始局面","Start position"))));
  const concepts = Object.entries(node.concept_vector).filter(([, value]) => value === 1).map(([key]) => label(key));
  current.append(element('p', t("检出的状态概念 · ","Detected state concepts \u00b7 ") + (concepts.join('、') || t("无","None"))));
  const detected = Object.entries(node.concept_evidence || {}).filter(([, value]) => value.detected &&
    (value.relevant_squares.length || value.evidence.length));
  if (detected.length) {
    const witnesses = element('details');
    witnesses.append(element('summary', t("检测函数返回的棋盘证据","Detector evidence on this board")));
    for (const [key, value] of detected) {
      witnesses.append(element('p', label(key) + ' · ' +
        [...value.relevant_squares, ...value.evidence].join('、')));
    }
    current.append(witnesses);
  }
  const edge = record.edges[nodeId] || {};
  for (const [field, text] of [['established_concepts',t("建立","Established")], ['removed_concepts',t("消除","Removed")], ['preserved_concepts',t("保持","Preserved")]]) {
    const names = edge[field]?.map(label);
    if (names?.length) current.append(element('p', text + ' · ' + names.join('、')));
  }
  const transition = Object.entries(edge.transition_concepts || {}).filter(([, value]) => value.detected)
    .map(([key]) => label(key));
  if (transition.length) current.append(element('p', t("转移概念 · ","Transition concepts \u00b7 ") + transition.join('、')));
  const future = Object.entries(record.trajectory_concepts[line.trajectory_id] || {})
    .filter(([, value]) => value.detected).map(([key]) => label(key));
  if (future.length) current.append(element('p', t("当前分支的轨迹概念 · ","Current line mechanisms \u00b7 ") + future.join('、')));
}

function renderExplanation() {
  $('evidence-panel').hidden = true;
  $('claim-details').open = false;
  const coached = Boolean(coachResult);
  $('coach-details').hidden = !coached;
  $('explanation-details').hidden = coached;
  $('knowledge-details').hidden = !coachResult?.knowledge;
  if (coached) {
    const helpers = {element, score, showEvidence, references};
    renderCoach(coachResult, helpers);
    if (coachResult.knowledge) {
      if (coachResult.evidence.concept_labels) renderGuided(coachResult, helpers);
      else renderKnowledge(coachResult, helpers);
      renderKnowledgePosition(coachResult, paths[selected].nodes[ply], paths[selected]);
    }
    return;
  }
  const mode = display.mode_data.ours;
  renderNarrative(mode);
  $('claims').replaceChildren();
  if (!mode.claims.length) $('claims').append(element('p', t("本次没有提交可展示的核验主张。","No reviewed claims are available.")));
  for (const claim of mode.claims) {
    const row = element('div', '', 'harness-claim');
    row.append(element('span', verificationNames[claim.status] || claim.status, 'claim-kind'),
      document.createTextNode(claim.text), references(claim.refs, mode));
    $('claims').append(row);
  }
  $('concepts').replaceChildren();
  if (!mode.concepts.length) $('concepts').append(element('p', t("当前局面没有可展示的对比概念。","No contrastive concepts are available for this position."), 'harness-subtle'));
  for (const concept of mode.concepts) {
    const row = element('div', '', 'concept-row');
    row.append(element('strong', concept.name), element('p', concept.description), element('p',
      t(`强线 ${Math.round(concept.positive_support * 100)}% · 弱线 ${Math.round(concept.negative_support * 100)}%`,
        `Strong ${Math.round(concept.positive_support * 100)}% · Weak ${Math.round(concept.negative_support * 100)}%`)),
      references(concept.evidence_ids, mode));
    $('concepts').append(row);
  }
  $('limitations').replaceChildren(...mode.limitations.map(text => element('li', text)));
  const verdict = mode.verified_summary === 'qualified' ? t("有限证据","Limited evidence") : t("核验完成","Verification complete");
  $('verification-status').textContent = mode.rejected
    ? t(`${verdict} · 已省略 ${mode.rejected} 条未获支持的主张`, `${verdict} · ${mode.rejected} unsupported claims withheld`)
    : verdict;
  $('metadata').textContent = [display.model, display.engine, display.tree_nodes + t(" 个搜索节点"," search nodes"),
    display.motifs_evaluated + t(" 个谓词"," detectors")].join(' · ');
}
function renderLines() {
  $('lines').replaceChildren();
  paths.forEach((line, index) => {
    const name = {strong:t("强线","Strong line"), weak:t("弱线","Weak line"), ambiguous:t("结果未定","Unclassified"), citation:t("引用分支","Cited branch")}[line.outcome] || t("起始局面","Start position");
    const label = [line.action === display.target.uci ? t("目标着法","Target") : null,
      line.deviation ? t("中途改走","Mid-line deviation") : null, name, line.nodes.slice(1).map(id => display.nodes[id].move_san).join(' ')].filter(Boolean);
    const button = element('button', label.join(' · '), 'secondary');
    button.type = 'button';
    button.onclick = () => {selected = index; ply = Math.min(1, line.nodes.length - 1); showPly();};
    $('lines').append(button);
  });
}
function renderCandidates(base, id, move, focusMove) {
  $('alternatives').replaceChildren();
  for (const action of Object.values(base.actions)) {
    const button = element('button', '', 'secondary');
    button.dataset.move = action.uci;
    button.type = 'button';
    button.setAttribute('aria-pressed', String(action.uci === move));
    button.disabled = !base.explained_actions.includes(action.uci);
    button.append(element('strong', plainMove(action.san, action.uci)),
      element('span', plainEvaluation({...action.evaluation, bound:action.bound}, base.perspective)));
    button.title = action.san + ' · ' + score({...action.evaluation, bound:action.bound});
    const tags = [];
    if (action.uci === base.engine_preferred) tags.push(t("电脑推荐","Engine recommendation"));
    if (button.disabled) tags.push(t("解释待生成","Explanation unavailable"));
    if (tags.length) button.append(element('span', tags.join(' · ')));
    button.onclick = () => void loadCase(id, action.uci, true);
    $('alternatives').append(button);
    if (focusMove && action.uci === move) button.focus();
  }
  $('candidate-panel').hidden = false;
}
async function loadCase(id, requestedMove = null, focusMove = false, method = knowledgeMethod) {
  const current = ++generation;
  $('status').textContent = t("正在打开棋题…","Opening puzzle…");
  try {
    const base = cases.get(id) || await get(id);
    cases.set(id, base);
    const move = base.explained_actions.includes(requestedMove) ? requestedMove : base.target.uci;
    const isPilotAction = move === base.target.uci;
    const result = isPilotAction ? base : {...base, ...await get(id + '/' + move)};
    const key = id + '/' + move;
    const sample = coachCases.get(key);
    const methods = knowledgeCases.get(key)?.methods || [];
    const selectedMethod = methods.find(row => row.arm === method) || methods.find(row => row.arm === 'full') || methods.find(row => row.arm === 'iterative') || methods[0];
    const coach = selectedMethod ? await get((selectedMethod.directory || 'knowledge') + '/' + selectedMethod.file) : sample ? await get('coach/' + sample.file) : null;
    const comparison = decisionCases.has(key) ? await get('decision/' + id).catch(() => null) : null;
    if (current !== generation) return;
    display = coach ? {...result, nodes:{...result.nodes, ...coach.nodes}} : result;
    coachResult = coach;
    if (selectedMethod) knowledgeMethod = selectedMethod.arm;
    const methodPanel = $('knowledge-methods');
    methodPanel.hidden = methods.length < 2;
    methodPanel.replaceChildren();
    for (const entry of methods) {
      const button = element('button', methodLabels[entry.arm] || entry.label, 'secondary');
      button.type = 'button';
      button.setAttribute('aria-pressed', String(entry.arm === selectedMethod?.arm));
      button.onclick = () => void loadCase(id, move, false, entry.arm);
      methodPanel.append(button);
    }
    const coachLines = coach?.evidence.branches.map(branch => ({
      nodes:[display.root, ...branch.node_ids], action:branch.action,
      outcome:branch.outcome, deviation:branch.deviation, trajectory_id:branch.trajectory_id
    }));
    paths = coachLines?.length ? coachLines : display.lines.length ?
      [...display.lines] : [{nodes:[display.root], outcome:'root'}];
    selected = Math.max(0, decisionLineIndex());
    ply = 0;
    $('action').textContent = display.target.san || t('终局', 'Terminal');
    $('decision-move-label').textContent = plainMove(display.target.san, display.target.uci);
    $('decision-explanation-title').textContent = display.target.san
      ? t('为什么这样走？', 'Why play this move?') : t('局面解释', 'Position explanation');
    $('source').textContent = display.source;
    renderCandidates(base, id, move, focusMove);
    renderLines();
    showPly();
    renderExplanation();
    $('results').hidden = false;
    $('decision-study-link').hidden = !comparison;
    renderDecisionComparison(comparison, fact => {
      const nodes = fact.nodes.slice(1);
      let found = -1;
      for (const node of [...nodes].reverse()) {
        found = paths.findIndex(path => path.nodes.includes(node));
        if (found !== -1) {
          selected = found;
          ply = paths[found].nodes.indexOf(node);
          renderLines();
          showPly();
          break;
        }
      }
      $('evidence-text').textContent = fact.text;
      $('evidence-id').textContent = fact.id;
      $('evidence-panel').hidden = false;
      $('evidence-panel').scrollIntoView({block: 'nearest'});
    });
    $('status').textContent = '';
    const url = new URL(location.href);
    url.searchParams.set('case', id);
    if (isPilotAction) url.searchParams.delete('move');
    else url.searchParams.set('move', move);
    if (selectedMethod) url.searchParams.set('method', selectedMethod.arm);
    else url.searchParams.delete('method');
    history.replaceState(null, '', url);
  } catch (error) {
    if (current === generation) $('status').textContent = error.message;
  }
}
async function init() {
  try {
    const catalog = await get('cases');
    const puzzleNumbers = new Map(catalog.cases.map((row, index) => [row.id, index + 1]));
    const puzzleName = id => t('第 ' + puzzleNumbers.get(id) + ' 题', 'Puzzle ' + puzzleNumbers.get(id));
    const ids = new Set(puzzleNumbers.keys());
    for (const row of catalog.cases) {
      const option = element('option', puzzleName(row.id) + ' · ' + plainMove(row.target));
      option.value = row.id;
      $('case').append(option);
    }
    const parameters = new URLSearchParams(location.search);
    const requested = parameters.get('case');
    const id = ids.has(requested) ? requested : ids.has('P13') ? 'P13' : catalog.cases[0].id;
    $('case').value = id;
    $('case').onchange = () => loadCase($('case').value);
    document.querySelector('.decision-transition').setAttribute('aria-label', t('落子前后的局面', 'Before and after the move'));
    $('decision-before').onclick = () => selectDecisionPly(false);
    $('decision-after').onclick = () => selectDecisionPly(true);
    $('start').onclick = () => {ply = 0; showPly();};
    $('prev').onclick = () => {ply -= 1; showPly();};
    $('next').onclick = () => {ply += 1; showPly();};
    const [coachIndex, knowledgeIndex, guidedIndex, decisionIndex] = await Promise.all([
      get('coach/index').catch(() => null), get('knowledge/index').catch(() => null),
      get('guided/index').catch(() => null), get('decision/index').catch(() => null)
    ]);
    for (const row of decisionIndex?.cases || []) decisionCases.set(row.id + '/' + row.move, row);
    for (const row of knowledgeIndex?.cases || []) knowledgeCases.set(row.id + '/' + row.move, row);
    for (const row of guidedIndex?.cases || []) knowledgeCases.set(row.id + '/' + row.move, row);
    if (guidedIndex?.cases.length) $('training-download').href = './harness-data/guided/training.jsonl';
    else if (knowledgeCases.size) $('training-download').href = './harness-data/knowledge/training.jsonl';
    const featured = new Map(knowledgeCases);
    for (const row of coachIndex?.cases || []) {
      const key = row.id + '/' + row.move;
      coachCases.set(key, row);
      if (!featured.has(key)) featured.set(key, row);
    }
    if (featured.size) {
      for (const row of featured.values()) {
        const link = element('a', puzzleName(row.id) + ' · ' + plainMove(row.san), 'secondary');
        const parameters = new URLSearchParams({case:row.id, move:row.move});
        link.href = '?' + parameters;
        link.onclick = event => {
          if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
          event.preventDefault();
          $('case').value = row.id;
          void loadCase(row.id, row.move);
        };
        $('coach-cases').append(link);
      }
      $('coach-pilot').hidden = false;
    }
    $('candidate-title').textContent = t('试试其他走法', 'Compare candidate moves');
    await loadCase(id, parameters.get('move'));
  } catch (error) {
    $('status').textContent = error.message;
  }
}
init();
