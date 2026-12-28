// Classic Turkish Mangala, extended to 2 or more players around one ring.
// Board: each player has K pits, then a treasury on their right. Sowing goes anticlockwise.
// 1. Leave one seed in the pit and sow the rest; a single seed just moves on. Other treasuries are skipped.
//    Last seed in your own treasury: play again.
// 2. Last seed makes a rival's pit even: take that pit.
// 3. Last seed lands in your own empty pit and the pit opposite has seeds: take both.
// 4. As soon as anyone's pits are all empty the set ends, and that player takes every seed left in the others' pits.
// With 2 players the opposite pit is the facing one. With more, it is the one straight across the board.
function makeConfig({ numPlayers: N, pitsPerPlayer: K, stonesPerPit: S }) {
  const W = K + 1, SIZE = N * W;
  const pitStart = p => (p - 1) * W, ownStoreIdx = p => p * W - 1;
  const isStore = i => i % W === K, playerOfIdx = i => 1 + (i - i % W) / W;
  const isOwnPit = (p, i) => playerOfIdx(i) === p && !isStore(i);
  const nextIndex = i => i + 1 === SIZE ? 0 : i + 1;
  const pits = p => Array.from({ length: K }, (_, k) => pitStart(p) + k);
  const opposite = Array.from({ length: SIZE }, (_, i) => {
    if (isStore(i)) return -1;
    const q = playerOfIdx(i) - 1, l = i % W;
    if (N % 2 === 0) return ((q + N / 2) % N) * W + K - 1 - l;
    const r = (q * K + l + N * K / 2) % (N * K); return Math.floor(r / K) * W + r % K;
  });
  const newBoard = () => Array.from({ length: SIZE }, (_, i) => isStore(i) ? 0 : S);
  const getValidMoves = (b, p) => pits(p).filter(i => b[i]);
  const getScores = b => b.reduce((s, v, i) => { if (isStore(i)) s[playerOfIdx(i)] = v; return s; }, Array(N + 1).fill(0));
  const totalPitStones = b => b.reduce((t, v, i) => isStore(i) ? t : t + v, 0);

  // Changes the board in place. takenFrom: pits emptied by a capture. finisher: who ended the set, or 0.
  function applyMove(b, p, from) {
    if (!isOwnPit(p, from) || !b[from]) throw new Error(`Player ${p} cannot play ${from}`);
    const home = ownStoreIdx(p), stay = b[from] > 1 ? 1 : 0;
    let hand = b[from] - stay, last = from, takenFrom = [], finisher = 0;
    b[from] = stay;
    while (hand) {
      last = nextIndex(last);
      if (isStore(last) && last !== home) continue;
      b[last]++; hand--;
    }
    if (!isStore(last)) {
      if (playerOfIdx(last) !== p) { if (b[last] % 2 === 0) takenFrom = [last]; }
      else if (b[last] === 1 && b[opposite[last]]) takenFrom = [last, opposite[last]];
    }
    let capturedAmount = 0;
    for (const i of takenFrom) { capturedAmount += b[i]; b[i] = 0; }
    b[home] += capturedAmount;
    for (let k = 0; k < N && !finisher; k++) { const q = (p - 1 + k) % N + 1; if (!getValidMoves(b, q).length) finisher = q; }
    if (finisher) for (let i = 0; i < SIZE; i++) if (!isStore(i)) { b[ownStoreIdx(finisher)] += b[i]; b[i] = 0; }
    const extraTurn = last === home && !finisher;
    return { nextPlayer: finisher ? -1 : extraTurn ? p : p % N + 1, gameOver: !!finisher, finisher, extraTurn,
      captured: capturedAmount > 0, capturedAmount, takenFrom, lastIndex: last };
  }
  return { N, K, TOTAL_POS: SIZE, cfg: { numPlayers: N, pitsPerPlayer: K, stonesPerPit: S }, opposite,
    pitStart, ownStoreIdx, isStore, playerOfIdx, isOwnPit, nextIndex, newBoard, getValidMoves, getScores, totalPitStones, applyMove };
}
module.exports = { makeConfig };
