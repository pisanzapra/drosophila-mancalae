// Mancala for 2 or more players around one ring. Board: each player has K pits, then one store.
// Sow counter-clockwise: leave one seed behind (a single seed just moves on), skip other players' stores.
// Make an opponent's pit even with the last seed: take it. If the next player has no seeds, everyone keeps their own.
function makeConfig({ numPlayers: N, pitsPerPlayer: K, stonesPerPit: S, grantExtraTurn = true }) {
  const W = K + 1, SIZE = N * W;
  const pitStart = p => (p - 1) * W, ownStoreIdx = p => p * W - 1;
  const isStore = i => i % W === K, playerOfIdx = i => 1 + (i - i % W) / W;
  const isOwnPit = (p, i) => playerOfIdx(i) === p && !isStore(i);
  const nextIndex = i => i + 1 === SIZE ? 0 : i + 1;
  const pits = p => Array.from({ length: K }, (_, k) => pitStart(p) + k);
  const newBoard = () => Array.from({ length: SIZE }, (_, i) => isStore(i) ? 0 : S);
  const getValidMoves = (b, p) => pits(p).filter(i => b[i]);
  const getScores = b => b.reduce((s, v, i) => { if (isStore(i)) s[playerOfIdx(i)] = v; return s; }, Array(N + 1).fill(0));
  const totalPitStones = b => b.reduce((t, v, i) => isStore(i) ? t : t + v, 0);

  // Changes the board in place.
  function applyMove(b, p, from) {
    if (!isOwnPit(p, from) || !b[from]) throw new Error(`Player ${p} cannot play ${from}`);
    const home = ownStoreIdx(p), stay = b[from] > 1 ? 1 : 0;
    let hand = b[from] - stay, last = from, taken = 0;
    b[from] = stay;
    while (hand) {
      last = nextIndex(last);
      if (isStore(last) && last !== home) continue;
      b[last]++; hand--;
    }
    if (!isStore(last) && playerOfIdx(last) !== p && b[last] % 2 === 0) { taken = b[last]; b[home] += taken; b[last] = 0; }
    const extraTurn = grantExtraTurn && last === home, next = extraTurn ? p : p % N + 1;
    const gameOver = !getValidMoves(b, next).length;
    if (gameOver) for (let q = 1; q <= N; q++) for (const i of pits(q)) { b[ownStoreIdx(q)] += b[i]; b[i] = 0; }
    return { nextPlayer: gameOver ? -1 : next, gameOver, extraTurn, captured: taken > 0, capturedAmount: taken, lastIndex: last };
  }
  return { N, K, TOTAL_POS: SIZE, cfg: { numPlayers: N, pitsPerPlayer: K, stonesPerPit: S, grantExtraTurn },
    pitStart, ownStoreIdx, isStore, playerOfIdx, isOwnPit, nextIndex, newBoard, getValidMoves, getScores, totalPitStones, applyMove };
}
module.exports = { makeConfig };
