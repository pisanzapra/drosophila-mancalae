// Lessons for 3 to 5 players. Built and run by train/teach.js. The rules, senses and firing come from fast.c.
// play:  teach play <players> <seconds> <seed> <file>   every player imagines whole sets before each move, as in brain.js, and
//        the file keeps how well each possible move turned out
// learn: teach learn <wires> <weights out> <files...>   one fly's network learns to predict those results
#define main fast_main
#include "fast.c"
#undef main
enum { SIMS = 3000 };
typedef struct { uint8_t b[36], next; float v[6]; uint16_t n[6]; } Turn; // board, player, and for each pit its value (0 to 1) and visits
typedef struct { int kid[6], n; float win[6]; Board b; int8_t next; } Node; static Node T[SIMS + 10]; static int nt;
static int newnode(const Board *b, int nx) { Node *t = &T[nt]; memset(t, 0, sizeof *t); for (int i = 0; i < 6; i++) t->kid[i] = -1; t->b = *b; t->next = nx; return nt++; }
static int grab(const Board *b, int p) { int s = (p - 1) * 7, best = -1, c = 0, top = -999; // the move that takes the most seeds
  for (int i = 0; i < K; i++) if (b->c[s + i]) { Board d = *b; int h = d.c[p * 7 - 1], n = sow(&d, p, s + i), v = 2 * (n ? d.c[p * 7 - 1] - h : lead(&d, p) > 0 ? 50 : -50) + 3 * (n == p);
    if (v > top) { top = v; c = 0; } if (v == top && rnd() * ++c < 1) best = s + i; } return best; }
static int imagine(const Board *b, int p) { nt = 0; int root = newnode(b, p), path[300];
  for (int it = 0; it < SIMS; it++) { int d = 0, x = root; path[d++] = x;
    while (T[x].next && d < 290) { Node *t = &T[x]; int q = t->next, s = (q - 1) * 7, pick = -1, c = 0; double m = -1e9;
      for (int i = 0; i < K; i++) if (t->b.c[s + i]) { Node *k = &T[t->kid[i] < 0 ? 0 : t->kid[i]]; double v = t->kid[i] < 0 ? 1e6 : k->win[q - 1] / k->n + .25 * sqrt(log(t->n + 1) / k->n); if (v > m) { m = v; c = 0; } if (v == m && rnd() * ++c < 1) pick = i; }
      if (t->kid[pick] < 0) { Board nb = t->b; int n = sow(&nb, q, s + pick), k = newnode(&nb, n); T[x].kid[pick] = k; x = k; path[d++] = x; break; } x = t->kid[pick]; path[d++] = x; }
    Board e = T[x].b; int n = T[x].next, g = 0; while (n && g++ < 400) n = sow(&e, n, grab(&e, n));
    for (int q = 1; q <= N; q++) { float o = .5 + .5 * tanh(lead(&e, q) / 15.); for (int i = 0; i < d; i++) T[path[i]].win[q - 1] += o; } for (int i = 0; i < d; i++) T[path[i]].n++; }
  int s = (p - 1) * 7, best = -1, m = -1; for (int i = 0; i < K; i++) { int k = T[root].kid[i]; if (k >= 0 && T[k].n > m) { m = T[k].n; best = s + i; } } return best; }
static int play(char **v) { double sec = atof(v[3]), t0 = now(); FILE *f = fopen(v[5], "wb"); static Turn r[500];
  while (now() - t0 < sec) { Board b; fresh(&b); int p = 1 + (int)(rnd() * N), n = 0, k = 0, open = (int)(rnd() * 5); // a few random first moves, so that no two sets are alike
    while (p && n++ < 400) { int s = (p - 1) * 7, x = imagine(&b, p); Turn *z = &r[k++]; memset(z, 0, sizeof *z); memcpy(z->b, b.c, 36); z->next = p;
      for (int i = 0; i < K; i++) { int c = T[0].kid[i]; if (c >= 0) { z->n[i] = T[c].n; z->v[i] = T[c].win[p - 1] / T[c].n; } }
      if (n <= open || rnd() < .08) { int m = 0, mv[6]; for (int i = 0; i < K; i++) if (b.c[s + i]) mv[m++] = s + i; x = mv[(int)(rnd() * m)]; } p = sow(&b, p, x); }
    if (!p) fwrite(r, sizeof(Turn), k, f); }
  return fclose(f); }
static int teach(int c, char **v) { FILE *f = fopen(v[2], "rb"); int h[5]; if (!f || fread(h, 4, 5, f) != 5) return 1; N = h[0]; NKC = h[1]; PROBE = h[2]; ACTIVE = h[3]; int E = h[4]; setup();
  from = malloc(4 * (NKC + 1)); src = malloc(4 * E); syn = malloc(8 * E); w = calloc(NKC, 4); if (fread(from, 4, NKC + 1, f) + fread(src, 4, E, f) + fread(syn, 8, E, f) != (size_t)(NKC + 1 + 2 * E)) return 1; fclose(f);
  size_t n = 0, most = 1 << 20, m = 0; Turn *r = malloc(most * sizeof *r); for (int i = 4; i < c; i++) { if (!(f = fopen(v[i], "rb"))) return 1; n += fread(r + n, sizeof *r, most - n, f); fclose(f); }
  Fire *F = malloc(n * K * sizeof *F); float *y = malloc(4 * n * K), *now_ = malloc(4 * n * K); int *turn = malloc(4 * n * K); size_t held = 0;
  for (size_t i = 0; i < n; i++) { if (i == n / 10) held = m; Board b = {{0}}; memcpy(b.c, r[i].b, 36); int p = r[i].next; // the first tenth is kept for the test
    for (int a = 0; a < K; a++) if (r[i].n[a] > 20) { Board d = b; int q = sow(&d, p, (p - 1) * 7 + a); if (!q) continue; double u = 2 * r[i].v[a] - 1; u = u > .995 ? .995 : u < -.995 ? -.995 : u;
      fire(&d, p, q, &F[m]); now_[m] = lead(&d, p); y[m] = 15 * atanh(u) - now_[m]; turn[m++] = i; } }
  for (int e = 0; e < 12; e++) { double a = .03 * (1 - e / 12.) + .001; for (size_t k = held; k < m; k++) { size_t j = held + (size_t)(rnd() * (m - held)); learn(&F[j], y[j], a); } }
  int same = 0, all = 0; for (size_t a = 0; a < held;) { size_t e = a, t = a, o = a; for (; e < held && turn[e] == turn[a]; e++) { if (y[e] + now_[e] > y[t] + now_[t]) t = e; if (value(&F[e]) + now_[e] > value(&F[o]) + now_[o]) o = e; } same += t == o; all++; a = e; }
  f = fopen(v[3], "wb"); fwrite(w, 4, NKC, f); fclose(f); rs = 88172645463325252ull; double g = match(0, 1, 6000); printf("%zu %.1f %.1f\n", m - held, 100. * same / all, g); return 0; }
int main(int c, char **v) { int p = v[1][0] == 'p'; rs = 88172645463325252ull ^ ((p ? atoll(v[4]) : 5) * 2654435761ull); for (int i = 0; i < 20; i++) rnd(); if (!p) return teach(c, v); N = atoi(v[2]); setup(); return play(v); }
