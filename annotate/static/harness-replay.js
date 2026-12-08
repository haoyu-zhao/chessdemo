import {t} from './harness-language.js?v=1';

const $ = id => document.getElementById(id);
const pieceNames = {pawn:'兵', knight:'马', bishop:'象', rook:'车', queen:'后', king:'王'};
const colors = {white:'白', black:'黑'};

function piece(name) {
  const [color, type] = name.split(' ');
  return (colors[color] || '') + (pieceNames[type] || name);
}

function factText(fact) {
  const data = fact.data;
  if (fact.kind === 'pressure_profile') {
    const contacts = (rows, color) => rows
      .map(row => row.square + ' 的' + colors[color] + pieceNames[row.piece]).join('、') || '无';
    const enemy = data.side === 'white' ? 'black' : 'white';
    return t(
      data.square + ' 的攻击方：' + contacts(data.attackers, enemy) + '。保护方：' +
        contacts(data.defenders, data.side) + '。',
      fact.text
    );
  }
  if (fact.kind === 'relation_change') {
    const origin = data.origin + ' 的' + piece(data.piece);
    const target = data.destination + ' 的' + piece(data.target);
    const relation = data.relation === 'attack' ? '攻击' : '保护';
    const continued = data.continued_square_control ? '，但仍控制 ' + data.destination : '';
    return t(data.change === 'gained' ? origin + '现在' + relation + ' ' + target + '。' :
      origin + '与' + target + '之间的' + relation + '关系消失' + continued + '。', fact.text);
  }
  if (fact.kind === 'line_access') {
    const from = data.origin + ' 的' + piece(data.piece);
    return t(from + '通往 ' + data.squares.join('、') +
      (data.change === 'opened' ? ' 的路线打开了。' : ' 的路线被挡住了。'), fact.text);
  }
  if (fact.kind === 'material') return t('这步吃掉了' + piece(data.captured) + '。', fact.text);
  if (fact.kind === 'pawn_cover') return t('从 ' + data.pawn_from + ' 移走的兵失去对 ' +
    data.lost_squares.join('、') + ' 的控制。', fact.text);
  if (fact.kind === 'terminal' && data.outcome === 'checkmate') return t('将死。', fact.text);
  return fact.text;
}

const mainKinds = new Set(['pressure_profile', 'relation_change', 'line_access', 'pawn_cover', 'material', 'terminal', 'promotion', 'sole_reply']);

function relevantFacts(facts, nodeId) {
  const local = Object.values(facts).filter(fact => mainKinds.has(fact.kind) &&
    fact.data && fact.nodes?.at(-1) === nodeId);
  const importantSquares = new Set(local.filter(fact => fact.kind === 'pressure_profile').map(fact => fact.data.square));
  function rank(fact) {
    const data = fact.data;
    if (fact.kind === 'terminal' || fact.kind === 'material') return 0;
    if (fact.kind === 'pressure_profile') return 1;
    if (fact.kind === 'relation_change' && data.relation === 'attack' &&
        /king|queen/.test(data.target)) return 2;
    if (fact.kind === 'line_access' || fact.kind === 'promotion' || fact.kind === 'sole_reply') return 3;
    return fact.kind === 'pawn_cover' ? 4 : 5;
  }
  return local.filter(fact => !(fact.kind === 'relation_change' && fact.data.change === 'gained' &&
    importantSquares.has(fact.data.destination)))
    .sort((left, right) => rank(left) - rank(right)).slice(0, 4);
}

export function renderReplay({nodes, line, ply, target, facts, element}) {
  const nodeId = line.nodes[ply];
  const current = nodes[nodeId];
  $('replay-title').textContent = ply ? t('当前一步 · ', 'Current move · ') + current.move_san :
    t('落子前的棋盘证据', 'Board evidence before the move');
  const path = line.nodes.slice(1, ply + 1).map(id => nodes[id].move_san).filter(Boolean);
  $('replay-path').textContent = ply ? path.join(' → ') : target.san
    ? t('左侧点击「落子后」，查看 ' + target.san + ' 带来的变化。', 'Select After to see what ' + target.san + ' changes.')
    : '';
  $('replay-path').hidden = !$('replay-path').textContent;
  const deviation = line.deviation;
  const deviated = deviation && ply === deviation.ply;
  $('replay-deviation').hidden = !deviated;
  if (deviated) {
    const alternative = Object.values(nodes).find(node => node.parent_id === current.parent_id &&
      node.move_uci === deviation.original_action);
    const original = alternative?.move_san || deviation.original_action;
    $('replay-deviation').textContent = t('分岔点：这条变例走 ' + current.move_san + '，对照变例走 ' + original + '。',
      'Branch point: this line plays ' + current.move_san + ' and the comparison line plays ' + original + '.');
  }
  const rows = relevantFacts(facts, nodeId);
  const list = $('replay-facts');
  list.replaceChildren(...rows.map(fact => element('li', factText(fact))));
  list.hidden = !rows.length;
  $('replay-empty').hidden = rows.length > 0;
  $('replay-empty').textContent = current.move_uci ?
    t('走法记录：' + current.move_uci.slice(0, 2) + ' → ' + current.move_uci.slice(2, 4) + '。该步没有额外的棋理证据。',
      'Recorded move: ' + current.move_uci.slice(0, 2) + ' → ' + current.move_uci.slice(2, 4) + '. No further evidence was recorded for this move.') :
    t('起始棋盘没有附加证据。', 'No additional evidence was recorded for the initial board.');
}
