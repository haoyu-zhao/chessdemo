import {t} from './harness-language.js?v=1';

const pieces = {
  K:['王', 'King'], Q:['后', 'Queen'], R:['车', 'Rook'],
  B:['象', 'Bishop'], N:['马', 'Knight'], P:['兵', 'Pawn']
};

export function plainMove(san, uci) {
  if (!san) return t('棋盘局面', 'Position');

  const suffix = san.endsWith('#') ? t('，将死', ', checkmate') :
    san.endsWith('+') ? t('，将军', ', check') : '';
  const clean = san.replace(/[+#]$/, '');
  if (clean === 'O-O' || clean === 'O-O-O') {
    return (clean === 'O-O' ? t('王翼易位', 'Castle kingside') : t('后翼易位', 'Castle queenside')) + suffix;
  }

  const piece = pieces[clean[0]] || pieces.P;
  const move = clean.match(/([a-h][1-8])(?:=([QRBN]))?$/);
  if (!move) return san;
  const [, destination, promotion] = move;
  const origin = uci?.slice(0, 2);
  const capture = clean.includes('x');
  const prefix = t(piece[0] + (origin ? '从 ' + origin + ' ' : ''),
    piece[1] + (origin ? ' from ' + origin : ''));
  const action = capture ? t('吃掉 ' + destination + ' 的棋子', ' captures on ' + destination) :
    t('走到 ' + destination, ' moves to ' + destination);
  const promoted = promotion ? t('，升为' + pieces[promotion][0], ', promotes to ' + pieces[promotion][1].toLowerCase()) : '';
  return prefix + action + promoted + suffix;
}

export function plainEvaluation(data, perspective) {
  if (!data) return t('暂无评估', 'No evaluation');
  const namedSide = side => side === 'white' ? t('白方', 'White') : t('黑方', 'Black');
  const opposite = perspective === 'white' ? 'black' : 'white';
  if (data.terminal) return data.winner ? t(namedSide(data.winner) + '获胜', namedSide(data.winner) + ' wins') : t('和棋', 'Draw');
  if (data.bound) return t('局势暂未评定', 'Evaluation is only a bound');
  if (Number.isFinite(data.mate) && data.mate !== 0) {
    const side = namedSide(data.mate > 0 ? perspective : opposite);
    const moves = Math.abs(data.mate);
    return t('引擎预计' + side + '可在 ' + moves + ' 步内将死对手',
      'Engine finds mate in ' + moves + ' for ' + side);
  }
  if (!Number.isFinite(data.cp)) return t('暂无评估', 'No evaluation');
  if (Math.abs(data.cp) <= 35) return t('引擎判断双方接近均势', 'Engine sees a roughly even position');
  const side = namedSide(data.cp > 0 ? perspective : opposite);
  return t('引擎判断' + side + '更有利', 'Engine favors ' + side);
}
