// Self-play training in C: the same rules, senses, firing and learning as rules.js, brain.js and train.js, only faster.
// Built and run by train/train.js. Input: the wires of one fly. Output: its weights and test results.
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include <math.h>
#include <time.h>
#include <stdint.h>
#define K 6
static int N, SIZE, NKC, PROBE, ACTIVE, *from, *src, opp[64]; static double *syn; static float *w, *act;
typedef struct { uint8_t c[48]; } Board; typedef struct { int n; uint16_t k[300]; } Fire;
static uint64_t rs; static double rnd(void) { rs ^= rs << 13; rs ^= rs >> 7; rs ^= rs << 17; return (rs >> 11) / 9007199254740992.0; }
static double now(void) { struct timespec t; clock_gettime(CLOCK_MONOTONIC, &t); return t.tv_sec + t.tv_nsec * 1e-9; }
static void setup(void) { SIZE = N * 7; for (int i = 0; i < SIZE; i++) { int q = i / 7, l = i % 7; if (l == K) { opp[i] = -1; continue; }
  if (N % 2 == 0) opp[i] = ((q + N / 2) % N) * 7 + K - 1 - l; else { int r = (q * K + l + N * K / 2) % (N * K); opp[i] = r / K * 7 + r % K; } } }
static void fresh(Board *b) { memset(b, 0, sizeof *b); for (int i = 0; i < SIZE; i++) b->c[i] = i % 7 == K ? 0 : 4; }
static int sow(Board *B, int p, int i) {
  uint8_t *b = B->c; int home = p * 7 - 1, s = home - K, h = b[i], l = i; if (h > 1) { b[i] = 1; h--; } else b[i] = 0;
  while (h) { if (++l == SIZE) l = 0; if (l % 7 == K && l != home) continue; b[l]++; h--; }
  if (l != home) { if (l < s || l > home) { if (!(b[l] & 1)) { b[home] += b[l]; b[l] = 0; } } else if (b[l] == 1 && b[opp[l]]) { b[home] += 1 + b[opp[l]]; b[l] = b[opp[l]] = 0; } }
  for (int k = 0; k < N; k++) { uint8_t *t = b + ((p - 1 + k) % N) * 7; if (!(t[0] | t[1] | t[2] | t[3] | t[4] | t[5])) { int z = 0; for (int j = 0; j < SIZE; j++) if (j % 7 != K) { z += b[j]; b[j] = 0; } t[K] += z; return 0; } }
  return l == home ? p : p % N + 1; }
static int lead(const Board *b, int p) { int o = -1; for (int q = 1; q <= N; q++) if (q != p && b->c[q * 7 - 1] > o) o = b->c[q * 7 - 1]; return b->c[p * 7 - 1] - o; }
static int landing(const uint8_t *b, int q, int i) { int c = b[(q - 1) * 7 + i]; if (!c) return -1; int pos = (i + (c == 1 ? 1 : c - 1)) % (N * K + 1); if (pos == K) return q * 7 - 1;
  int pit = pos < K ? pos : pos - 1; return (q - 1 + pit / K) % N * 7 + pit % K; }
static double cap(int v, int m) { return (double)(v < m ? v : m) / m; }
static int mx(int a, int b) { return a > b ? a : b; }
static void senses(const Board *B, int p, int next, double *x) {
  const uint8_t *b = B->c; int n = 0, s = (p - 1) * 7, nx = p % N * 7, home = p * 7 - 1;
  for (int i = 0; i < K; i++) x[n++] = cap(b[s + i], 12); for (int i = 0; i < K; i++) x[n++] = b[s + i] % 2;
  for (int r = 1; r < N; r++) { int t = (p - 1 + r) % N * 7, z = 0; for (int i = 0; i < K; i++) z += b[t + i]; x[n++] = cap(z, 36); }
  for (int i = 0; i < K; i++) x[n++] = cap(b[nx + i], 12);
  int own = 0, empty = 0, danger = 0, sum = 0, chance = 0, store = 0, tot = 0; for (int i = 0; i < K; i++) { own += b[s + i]; empty += !b[s + i]; } for (int i = 0; i < SIZE; i++) if (i % 7 != K) tot += b[i];
  for (int q = 1; q <= N; q++) for (int i = 0; i < K; i++) { int l = landing(b, q, i); if (l < 0) continue; int st = l % 7 == K, mine = !st && l / 7 == p - 1;
    if (q == p) { if (l == home) store++; else if (!mine && b[l] % 2) chance = mx(chance, b[l] + 1); else if (mine && !b[l] && b[opp[l]]) chance = mx(chance, b[opp[l]] + 1); }
    else if (!st) { int o = opp[l], loss = mine ? (b[l] % 2 ? b[l] + 1 : 0) : l / 7 == q - 1 && !b[l] && o / 7 == p - 1 ? b[o] : 0; danger = mx(danger, loss); sum += loss; } }
  double L = lead(B, p) / 30.0; if (L > 1) L = 1; if (L < -1) L = -1;
  x[n++] = cap(own, 36); x[n++] = empty / (double)K; x[n++] = cap(danger, 12); x[n++] = cap(sum, 36); x[n++] = cap(chance, 12); x[n++] = cap(store, 3); x[n++] = (L + 1) / 2; x[n++] = tot / (double)(N * K * 4); x[n++] = next == p;
  for (int i = 0, m = n; i < m; i++) x[n++] = 1 - x[i]; }
static int bin(double v) { int b = (int)((v + 2) * 128); return b < 0 ? 0 : b > 511 ? 511 : b; }
static void fire(const Board *b, int p, int next, Fire *f) {
  double x[80]; int hist[512] = {0}; static int16_t bn[8192]; senses(b, p, next, x); for (int i = 0; i < PROBE; i++) x[i] -= .5;
  for (int k = 0; k < NKC; k++) { if (from[k] == from[k + 1]) { bn[k] = -1; continue; } double v = 0; for (int j = from[k]; j < from[k + 1]; j++) v += x[src[j]] * syn[j]; bn[k] = bin((float)v); hist[bn[k]]++; }
  int cut = 511, n = 0; while (cut > 0 && n + hist[cut] < ACTIVE) n += hist[cut--];
  f->n = 0; for (int k = 0; k < NKC; k++) if (bn[k] >= cut && f->n < ACTIVE * 1.3) f->k[f->n++] = k; }
static double value(const Fire *f) { double v = 0; for (int i = 0; i < f->n; i++) v += w[f->k[i]]; return v * 10 / f->n; }
static void learn(const Fire *f, double target, double a) { double e = (target - value(f)) / 10; for (int i = 0; i < f->n; i++) w[f->k[i]] += a * e; }
// kind: 0 trained, 1 greedy, 2 random. Returns the pit; nb, next, f describe the chosen move.
static int choose(const Board *b, int p, int kind, double eps, Board *nb, int *next, Fire *f) {
  int s = (p - 1) * 7, best = -1, c = 0, mv[6], m = 0; for (int i = 0; i < K; i++) if (b->c[s + i]) mv[m++] = s + i;
  if (kind == 2 || rnd() < eps) { best = mv[(int)(rnd() * m)]; *nb = *b; *next = sow(nb, p, best); if (!kind && *next) fire(nb, p, *next, f); return best; }
  double top = -1e9; Fire g; for (int i = 0; i < m; i++) { Board q = *b; int n = sow(&q, p, mv[i]); double v = lead(&q, p); if (!kind && n) { fire(&q, p, n, &g); v += value(&g); }
    if (v > top + 1e-9) { top = v; c = 0; } if (v > top - 1e-9 && rnd() * ++c < 1) { best = mv[i]; *nb = q; *next = n; if (!kind && n) *f = g; } }
  return best; }
typedef struct { Fire f; int now; } Step; static Step lg[6][402];
static void selfplay(double alpha, double eps) {
  Board b, nb; fresh(&b); int p = 1 + (int)(rnd() * N), n = 0, next, len[6] = {0}; Fire f;
  while (p && n++ < 400) { choose(&b, p, 0, eps, &nb, &next, &f); if (next) { Step *s = &lg[p][len[p]++]; s->f = f; s->now = lead(&nb, p); } b = nb; p = next; }
  if (p) return;
  for (int q = 1; q <= N; q++) { double later = lead(&b, q), G = 0; for (int i = len[q] - 1; i >= 0; i--) { Step *s = &lg[q][i]; int end = i == len[q] - 1;
    double t = later - s->now + (end ? 0 : .2 * value(&s[1].f) + .8 * G); learn(&s->f, t, alpha); G = t; later = s->now; } } }
static double match(int hero, int foe, int games) { double win = 0; for (int g = 0; g < games; g++) { Board b, nb; Fire f; fresh(&b); int h = 1 + g % N, p = 1 + g / N % N, n = 0, next;
    while (p && n++ < 400) { choose(&b, p, p == h ? hero : foe, .02, &nb, &next, &f); b = nb; p = next; }
    int m = 0, t = 0; for (int q = 1; q <= N; q++) m = mx(m, b.c[q * 7 - 1]); for (int q = 1; q <= N; q++) t += b.c[q * 7 - 1] == m; if (b.c[h * 7 - 1] == m) win += 1.0 / t; } return 100 * win / games; }
int main(int c, char **v) { // wires.bin out.bin seconds seed | wires.bin check
  FILE *f = fopen(v[1], "rb"); int h[5]; if (!f || fread(h, 4, 5, f) != 5) return 1; N = h[0]; NKC = h[1]; PROBE = h[2]; ACTIVE = h[3]; int E = h[4];
  from = malloc(4 * (NKC + 1)); src = malloc(4 * E); syn = malloc(8 * E); w = calloc(NKC, 4); if (fread(from, 4, NKC + 1, f) + fread(src, 4, E, f) + fread(syn, 8, E, f) != (size_t)(NKC + 1 + 2 * E)) return 1; fclose(f); setup();
  if (!strcmp(v[2], "check")) { int p, n, z; while (scanf("%d %d", &p, &n) == 2) { Board b = {{0}}; for (int i = 0; i < SIZE; i++) { if (scanf("%d", &z) != 1) return 1; b.c[i] = z; } Fire g; fire(&b, p, n, &g); long s = g.n; for (int i = 0; i < g.n; i++) s = (s * 31 + g.k[i]) % 1000003; printf("%ld\n", s); } return 0; }
  double sec = atof(v[3]), t0 = now(), x; long g = 0; rs = 88172645463325252ull ^ (atoll(v[4]) * 2654435761ull); for (int i = 0; i < 20; i++) rnd();
  while ((x = (now() - t0) / sec) < 1) { selfplay(.05 * (1 - x) + .002, .12 * (1 - x) + .02); g++; }
  double a = match(0, 1, 6000), b = match(0, 2, 3000), d = match(1, 2, 3000); f = fopen(v[2], "wb"); fwrite(w, 4, NKC, f); fclose(f); printf("%ld %.1f %.1f %.1f\n", g, a, b, d); return 0; }
