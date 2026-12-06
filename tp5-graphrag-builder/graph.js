/**
 * PORT JAVASCRIPT RÉEL DE LA LOGIQUE GRAPHE, FEATURES, CIBLE, GCN & LANGGRAPH
 * Fidèle à TP5 Agentic applied to GraphRAG for social network usecase.ipynb.
 * - PageRank (alpha=0.85, nstart uniforme, redistribution uniforme des puits)
 * - k-core & clustering sur graphe non dirigé
 * - Normalisation par colonne (écart-type de population)
 * - InfluenceGCN (2 couches GCNConv fidèles à PyTorch Geometric + Linear, hid=8)
 * - Entraînement pairwise réel en JS (loss = -log(sigmoid(s_i - s_j))) + Spearman
 */
(function (root, factory) {
    if (typeof module === "object" && module.exports) {
        module.exports = factory();
    } else {
        root.TP5_GRAPH = factory();
    }
}(typeof self !== "undefined" ? self : this, function () {
    "use strict";

    function mulberry32(seed) {
        let a = seed >>> 0;
        return function () {
            let t = (a += 0x6D2B79F5);
            t = Math.imul(t ^ (t >>> 15), t | 1);
            t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
            return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
        };
    }

    // -------------------------------------------------------------------------
    // 1. PRÉTRAITEMENT DES THÈMES (Cellule 16)
    // -------------------------------------------------------------------------
    function _topics_field(v) {
        if (Array.isArray(v)) {
            return v.map(x => String(x).toLowerCase());
        }
        if (typeof v === "string" && v.startsWith("[")) {
            try {
                const parsed = JSON.parse(v);
                if (Array.isArray(parsed)) {
                    return parsed.map(x => String(x).toLowerCase());
                }
            } catch (_) {
                // fallback sur split("|")
            }
        }
        return String(v || "")
            .split("|")
            .map(t => t.trim().toLowerCase())
            .filter(Boolean);
    }

    // -------------------------------------------------------------------------
    // 2. CONSTRUCTION DU GRAPHE DIRIGÉ ET STATISTIQUES (Cellule 18)
    // -------------------------------------------------------------------------
    function build_graph(usersRows, edgesRows, applyTopicsNormalization = true) {
        const nodeOrder = [];
        const nodes = {};
        const adjOut = {};
        const adjIn = {};
        const edgeKeys = new Set();
        const edges = [];

        for (const r of usersRows) {
            const login = r.login;
            if (!login) continue;
            if (!Object.prototype.hasOwnProperty.call(nodes, login)) {
                nodeOrder.push(login);
                adjOut[login] = [];
                adjIn[login] = [];
            }
            const rawTopics = r.topics !== undefined ? r.topics : [];
            const topics = applyTopicsNormalization
                ? _topics_field(rawTopics)
                : (Array.isArray(rawTopics) ? rawTopics.map(String) : String(rawTopics).split("|").map(s => s.trim()).filter(Boolean));

            nodes[login] = {
                name: r.name || login,
                company: String(r.company || ""),
                followers: parseInt(r.followers || 0, 10) || 0,
                following: parseInt(r.following || 0, 10) || 0,
                posts_30d: parseInt(r.posts_30d || 0, 10) || 0,
                topics,
                bio: String(r.bio || ""),
                primaryTopic: r.primaryTopic || (topics[0] || "community")
            };
        }

        for (const e of edgesRows) {
            const s = e.src;
            const d = e.dst;
            if (Object.prototype.hasOwnProperty.call(nodes, s) && Object.prototype.hasOwnProperty.call(nodes, d) && s !== d) {
                const k = `${s}\0${d}`;
                if (!edgeKeys.has(k)) {
                    edgeKeys.add(k);
                    edges.push({ src: s, dst: d, etype: e.etype || "FOLLOW" });
                    adjOut[s].push(d);
                    adjIn[d].push(s);
                }
            }
        }

        return {
            nodeOrder,
            nodes,
            adjOut,
            adjIn,
            edges,
            numberOfNodes() { return nodeOrder.length; },
            numberOfEdges() { return edges.length; },
            inDegree(u) { return (adjIn[u] || []).length; },
            outDegree(u) { return (adjOut[u] || []).length; },
            successors(u) { return adjOut[u] || []; },
            predecessors(u) { return adjIn[u] || []; },
            subgraph(nodeList) {
                const keep = new Set(nodeList.filter(n => Object.prototype.hasOwnProperty.call(nodes, n)));
                const subUsers = [];
                for (const u of nodeOrder) {
                    if (keep.has(u)) {
                        subUsers.push({ login: u, ...nodes[u] });
                    }
                }
                const subEdges = edges.filter(e => keep.has(e.src) && keep.has(e.dst));
                return build_graph(subUsers, subEdges, false);
            }
        };
    }

    function graphStats(G) {
        const V = G.numberOfNodes();
        const E = G.numberOfEdges();

        // Test DAG via tri topologique de Kahn
        const indeg = {};
        const queue = [];
        for (const u of G.nodeOrder) {
            indeg[u] = G.inDegree(u);
            if (indeg[u] === 0) queue.push(u);
        }
        let visited = 0;
        let head = 0;
        while (head < queue.length) {
            const u = queue[head++];
            visited += 1;
            for (const v of G.successors(u)) {
                indeg[v] -= 1;
                if (indeg[v] === 0) queue.push(v);
            }
        }
        const isDAG = visited === V;

        // Composantes faiblement connexes (BFS sur graphe non dirigé)
        const seen = new Set();
        let wcc = 0;
        for (const start of G.nodeOrder) {
            if (seen.has(start)) continue;
            wcc += 1;
            const q = [start];
            seen.add(start);
            let qh = 0;
            while (qh < q.length) {
                const cur = q[qh++];
                for (const nb of G.successors(cur)) {
                    if (!seen.has(nb)) { seen.add(nb); q.push(nb); }
                }
                for (const nb of G.predecessors(cur)) {
                    if (!seen.has(nb)) { seen.add(nb); q.push(nb); }
                }
            }
        }

        return { V, E, isDAG, weaklyConnectedComponents: wcc };
    }

    // -------------------------------------------------------------------------
    // 3. ALGORITHMES STRUCTURELS (PageRank, k-core, Clustering)
    // -------------------------------------------------------------------------
    function toUndirectedAdj(G) {
        const adj = {};
        for (const u of G.nodeOrder) {
            adj[u] = new Set();
        }
        for (const e of G.edges) {
            if (e.src !== e.dst) {
                adj[e.src].add(e.dst);
                adj[e.dst].add(e.src);
            }
        }
        return adj;
    }

    function computePageRank(G, alpha = 0.85, maxIter = 200, tol = 1e-6) {
        const N = G.numberOfNodes();
        const pr = {};
        if (N === 0) return pr;

        let x = new Float64Array(N);
        const idxMap = {};
        G.nodeOrder.forEach((n, i) => {
            idxMap[n] = i;
            x[i] = 1.0 / N;
        });

        const outIdx = G.nodeOrder.map(n => G.successors(n).map(v => idxMap[v]));
        const dangling = [];
        for (let i = 0; i < N; i++) {
            if (outIdx[i].length === 0) dangling.push(i);
        }

        for (let iter = 0; iter < maxIter; iter++) {
            const xlast = x;
            const xnext = new Float64Array(N);

            let danglesum = 0.0;
            for (const d of dangling) danglesum += xlast[d];
            const base = alpha * (danglesum / N) + (1.0 - alpha) / N;
            for (let j = 0; j < N; j++) xnext[j] = base;

            for (let i = 0; i < N; i++) {
                const nbrs = outIdx[i];
                if (nbrs.length === 0) continue;
                const share = (alpha * xlast[i]) / nbrs.length;
                for (const j of nbrs) {
                    xnext[j] += share;
                }
            }

            let err = 0.0;
            for (let i = 0; i < N; i++) err += Math.abs(xnext[i] - xlast[i]);
            x = xnext;
            if (err < N * tol) break;
        }

        G.nodeOrder.forEach((n, i) => { pr[n] = x[i]; });
        return pr;
    }

    function computeCoreNumber(G) {
        const core = {};
        const N = G.numberOfNodes();
        if (N === 0) return core;

        const adj = toUndirectedAdj(G);
        const deg = {};
        const removed = new Set();
        for (const u of G.nodeOrder) deg[u] = adj[u].size;

        for (let step = 0; step < N; step++) {
            let bestU = null;
            let bestDeg = Infinity;
            for (const u of G.nodeOrder) {
                if (!removed.has(u) && deg[u] < bestDeg) {
                    bestDeg = deg[u];
                    bestU = u;
                }
            }
            removed.add(bestU);
            core[bestU] = bestDeg;
            for (const v of adj[bestU]) {
                if (!removed.has(v) && deg[v] > bestDeg) {
                    deg[v] -= 1;
                }
            }
        }
        return core;
    }

    function computeClustering(G) {
        const clust = {};
        if (G.numberOfNodes() === 0) return clust;
        const adj = toUndirectedAdj(G);

        for (const u of G.nodeOrder) {
            const nbrs = Array.from(adj[u]);
            const k = nbrs.length;
            if (k < 2) {
                clust[u] = 0.0;
                continue;
            }
            let triangles = 0;
            for (let i = 0; i < k; i++) {
                const a = nbrs[i];
                for (let j = i + 1; j < k; j++) {
                    if (adj[a].has(nbrs[j])) triangles += 1;
                }
            }
            clust[u] = (2.0 * triangles) / (k * (k - 1));
        }
        return clust;
    }

    // -------------------------------------------------------------------------
    // 4. VECTEURS THÉMATIQUES, MAKE_FEATURES & SIMPLE_TARGET (Cellules 20-24)
    // -------------------------------------------------------------------------
    function topic_vector(ts, vocab) {
        const v = new Float64Array(vocab.length);
        const idx = {};
        vocab.forEach((t, i) => { idx[t] = i; });
        for (const t of (ts || [])) {
            if (Object.prototype.hasOwnProperty.call(idx, t)) {
                v[idx[t]] = 1.0;
            }
        }
        return v;
    }

    function cosine(a, b) {
        let dot = 0.0, na = 0.0, nb = 0.0;
        for (let i = 0; i < a.length; i++) {
            dot += a[i] * b[i];
            na += a[i] * a[i];
            nb += b[i] * b[i];
        }
        const denom = Math.sqrt(na) * Math.sqrt(nb);
        return denom === 0 ? 0.0 : dot / denom;
    }

    function make_features(G, qtopics = null, normalize = true) {
        const vocabSet = new Set();
        for (const n of G.nodeOrder) {
            for (const t of (G.nodes[n].topics || [])) vocabSet.add(t);
        }
        const vocab = Array.from(vocabSet).sort();
        const qv = topic_vector((qtopics || []).map(t => String(t).toLowerCase()), vocab);

        const pr = computePageRank(G);
        const core = computeCoreNumber(G);
        const clust = computeClustering(G);

        const nodes = [];
        const rawX = [];
        for (const n of G.nodeOrder) {
            nodes.push(n);
            const d = G.nodes[n];
            const tv = topic_vector(d.topics || [], vocab);
            const topicality = vocab.length ? cosine(tv, qv) : 0.0;
            rawX.push([
                pr[n] || 0.0,
                G.inDegree(n),
                G.outDegree(n),
                core[n] || 0,
                clust[n] || 0.0,
                d.posts_30d || 0,
                topicality
            ]);
        }

        const X = rawX.map(row => row.slice());
        const cols = 7;
        if (normalize && X.length > 0) {
            for (let j = 0; j < cols; j++) {
                let sum = 0.0;
                for (let i = 0; i < X.length; i++) sum += X[i][j];
                const mean = sum / X.length;

                let sq = 0.0;
                for (let i = 0; i < X.length; i++) {
                    const diff = X[i][j] - mean;
                    sq += diff * diff;
                }
                const std = Math.sqrt(sq / X.length);
                const denom = std + 1e-6;
                for (let i = 0; i < X.length; i++) {
                    X[i][j] = (X[i][j] - mean) / denom;
                }
            }
        }

        const names = ["pagerank", "deg_in", "deg_out", "kcore", "clust", "posts_30d", "topic_sim"];
        return { nodes, X, rawX, names };
    }

    function simple_target(G, nodes, X, names, weights = null) {
        const w = weights || { pr: 0.45, deg: 0.25, posts: 0.15, topic: 0.15 };
        const idx = {};
        names.forEach((f, i) => { idx[f] = i; });
        if (X.length === 0) return [];

        const s = new Array(X.length);
        let minV = Infinity;
        let maxV = -Infinity;
        for (let i = 0; i < X.length; i++) {
            const val =
                w.pr * X[i][idx.pagerank] +
                w.deg * (X[i][idx.deg_in] / (1.0 + Math.max(1.0, X[i][idx.deg_out]))) +
                w.posts * X[i][idx.posts_30d] +
                w.topic * X[i][idx.topic_sim];
            s[i] = val;
            if (val < minV) minV = val;
            if (val > maxV) maxV = val;
        }
        const span = 1e-8 + (maxV - minV);
        return s.map(v => (v - minV) / span);
    }

    // -------------------------------------------------------------------------
    // 5. INFLUENCE GCN FIDÈLE À PYTORCH GEOMETRIC + ENTRAÎNEMENT PAIRWISE
    // -------------------------------------------------------------------------
    // Prépare edge_index avec boucles propres + normalisation symétrique PyG :
    // flow="source_to_target" -> deg = in_degree (incluant boucle propre)
    // norm(u -> v) = deg_inv_sqrt[u] * deg_inv_sqrt[v]
    function buildGcnNormalizedEdges(G, nodeOrderOverride = null) {
        const nodes = nodeOrderOverride || G.nodeOrder;
        const N = nodes.length;
        const n2i = {};
        nodes.forEach((n, i) => { n2i[n] = i; });

        const edges = [];
        const inDeg = new Float64Array(N);

        // Arêtes dirigées originales u -> v
        for (const e of G.edges) {
            if (Object.prototype.hasOwnProperty.call(n2i, e.src) && Object.prototype.hasOwnProperty.call(n2i, e.dst)) {
                const u = n2i[e.src];
                const v = n2i[e.dst];
                edges.push([u, v]);
                inDeg[v] += 1;
            }
        }
        // add_self_loops(edge_index, num_nodes=N) : une boucle propre (i -> i) par nœud
        for (let i = 0; i < N; i++) {
            edges.push([i, i]);
            inDeg[i] += 1;
        }

        const degInvSqrt = new Float64Array(N);
        for (let i = 0; i < N; i++) {
            degInvSqrt[i] = inDeg[i] > 0 ? 1.0 / Math.sqrt(inDeg[i]) : 0.0;
        }

        const normEdges = edges.map(([u, v]) => ({
            u,
            v,
            w: degInvSqrt[u] * degInvSqrt[v]
        }));

        return { N, n2i, normEdges, inDeg, degInvSqrt };
    }

    function gcnLayerForward(H, N, inDim, outDim, W, b, normEdges) {
        // Z = H @ W  [N x outDim]
        const Z = Array.from({ length: N }, () => new Float64Array(outDim));
        for (let i = 0; i < N; i++) {
            const hi = H[i];
            const zi = Z[i];
            for (let k = 0; k < inDim; k++) {
                const hk = hi[k];
                const wk = W[k];
                for (let f = 0; f < outDim; f++) {
                    zi[f] += hk * wk[f];
                }
            }
        }
        // Y[v] = b + sum_{u->v} w_{uv} * Z[u]
        const Y = Array.from({ length: N }, () => Float64Array.from(b));
        for (let e = 0; e < normEdges.length; e++) {
            const { u, v, w } = normEdges[e];
            const zu = Z[u];
            const yv = Y[v];
            for (let f = 0; f < outDim; f++) {
                yv[f] += w * zu[f];
            }
        }
        return { Z, Y };
    }

    function createInfluenceGCN(inDim = 7, hid = 8, seed = 42) {
        const rand = mulberry32(seed);
        function initMatrix(rows, cols) {
            const scale = Math.sqrt(2.0 / (rows + cols));
            return Array.from({ length: rows }, () =>
                Float64Array.from({ length: cols }, () => (rand() * 2 - 1) * scale)
            );
        }

        const params = {
            W1: initMatrix(inDim, hid),
            b1: new Float64Array(hid),
            W2: initMatrix(hid, hid),
            b2: new Float64Array(hid),
            Wout: new Float64Array(hid).map(() => (rand() * 2 - 1) * Math.sqrt(2.0 / (hid + 1))),
            bout: 0.0
        };

        function forward(G, X, returnCache = false) {
            const prep = buildGcnNormalizedEdges(G);
            const { N, normEdges } = prep;

            const l1 = gcnLayerForward(X, N, inDim, hid, params.W1, params.b1, normEdges);
            const h1 = l1.Y.map(row => row.map(v => (v > 0 ? v : 0)));

            const l2 = gcnLayerForward(h1, N, hid, hid, params.W2, params.b2, normEdges);
            const h2 = l2.Y.map(row => row.map(v => (v > 0 ? v : 0)));

            const scores = new Float64Array(N);
            for (let i = 0; i < N; i++) {
                let s = params.bout;
                for (let f = 0; f < hid; f++) s += h2[i][f] * params.Wout[f];
                scores[i] = s;
            }

            if (!returnCache) return Array.from(scores);
            return { scores, prep, X, l1, h1, l2, h2 };
        }

        // Propagation d'un pas unique normalisé sur une colonne de features (pour animation pédagogique)
        function propagateOneStep(G, featureMatrix) {
            const { N, normEdges } = buildGcnNormalizedEdges(G);
            const cols = featureMatrix[0].length;
            const out = Array.from({ length: N }, () => new Float64Array(cols));
            for (const { u, v, w } of normEdges) {
                for (let c = 0; c < cols; c++) {
                    out[v][c] += w * featureMatrix[u][c];
                }
            }
            return out.map(row => Array.from(row));
        }

        return { inDim, hid, params, forward, propagateOneStep };
    }

    function spearmanCorrelation(xs, ys) {
        const n = xs.length;
        if (n < 2 || ys.length !== n) return 0.0;

        function averageRanks(arr) {
            const indexed = arr.map((v, i) => ({ v, i })).sort((a, b) => a.v - b.v);
            const ranks = new Float64Array(n);
            let i = 0;
            while (i < n) {
                let j = i;
                while (j + 1 < n && indexed[j + 1].v === indexed[i].v) j += 1;
                const avgRank = (i + j) / 2.0 + 1.0;
                for (let k = i; k <= j; k++) ranks[indexed[k].i] = avgRank;
                i = j + 1;
            }
            return ranks;
        }

        const rx = averageRanks(xs);
        const ry = averageRanks(ys);
        let mx = 0, my = 0;
        for (let i = 0; i < n; i++) { mx += rx[i]; my += ry[i]; }
        mx /= n; my /= n;
        let num = 0, dx = 0, dy = 0;
        for (let i = 0; i < n; i++) {
            const ax = rx[i] - mx;
            const ay = ry[i] - my;
            num += ax * ay;
            dx += ax * ax;
            dy += ay * ay;
        }
        const denom = Math.sqrt(dx * dy);
        return denom === 0 ? 0.0 : num / denom;
    }

    function train_ranker(G, qtopics, options = {}) {
        const epochs = options.epochs || 45;
        const lr = options.lr || 0.035;
        const pairsPerEpoch = options.pairsPerEpoch || 256;
        const weightDecay = options.weightDecay || 1e-4;
        const seed = options.seed || 42;

        const { nodes, X, names } = make_features(G, qtopics, true);
        const y = simple_target(G, nodes, X, names);
        const model = createInfluenceGCN(X[0].length, options.hid || 8, seed);
        const rand = mulberry32(seed);
        const N = nodes.length;

        // État Adam minimal
        const m = {
            W1: model.params.W1.map(r => new Float64Array(r.length)),
            b1: new Float64Array(model.hid),
            W2: model.params.W2.map(r => new Float64Array(r.length)),
            b2: new Float64Array(model.hid),
            Wout: new Float64Array(model.hid),
            bout: 0.0
        };
        const v = {
            W1: model.params.W1.map(r => new Float64Array(r.length)),
            b1: new Float64Array(model.hid),
            W2: model.params.W2.map(r => new Float64Array(r.length)),
            b2: new Float64Array(model.hid),
            Wout: new Float64Array(model.hid),
            bout: 0.0
        };
        const beta1 = 0.9, beta2 = 0.999, eps = 1e-8;
        let stepT = 0;

        function adamScalar(val, grad, mVal, vVal, decay = 0) {
            const g = grad + decay * val;
            const mNext = beta1 * mVal + (1 - beta1) * g;
            const vNext = beta2 * vVal + (1 - beta2) * g * g;
            const mHat = mNext / (1 - Math.pow(beta1, stepT));
            const vHat = vNext / (1 - Math.pow(beta2, stepT));
            return [val - lr * (mHat / (Math.sqrt(vHat) + eps)), mNext, vNext];
        }

        const lossHistory = [];

        for (let ep = 0; ep < epochs; ep++) {
            const cache = model.forward(G, X, true);
            const { scores, prep, l1, h1, l2, h2 } = cache;
            const dScores = new Float64Array(N);

            const pairs = [];
            for (let p = 0; p < pairsPerEpoch; p++) {
                const i = Math.floor(rand() * N);
                const j = Math.floor(rand() * N);
                if (y[i] > y[j]) pairs.push([i, j]);
            }

            let loss = 0.0;
            if (pairs.length > 0) {
                const invP = 1.0 / pairs.length;
                for (const [i, j] of pairs) {
                    const diff = Math.max(-20, Math.min(20, scores[i] - scores[j]));
                    const sig = 1.0 / (1.0 + Math.exp(-diff));
                    loss += -Math.log(Math.max(1e-12, sig)) * invP;
                    const gDiff = -(1.0 - sig) * invP;
                    dScores[i] += gDiff;
                    dScores[j] -= gDiff;
                }
            }
            lossHistory.push({ epoch: ep, loss: Math.round(loss * 10000) / 10000 });

            // Backprop linéaire finale
            const gWout = new Float64Array(model.hid);
            let gbout = 0.0;
            const dh2 = Array.from({ length: N }, () => new Float64Array(model.hid));
            for (let i = 0; i < N; i++) {
                const gs = dScores[i];
                gbout += gs;
                for (let f = 0; f < model.hid; f++) {
                    gWout[f] += gs * h2[i][f];
                    dh2[i][f] = l2.Y[i][f] > 0 ? gs * model.params.Wout[f] : 0.0;
                }
            }

            // Backprop GCN couche 2
            const gb2 = new Float64Array(model.hid);
            const dZ2 = Array.from({ length: N }, () => new Float64Array(model.hid));
            for (let i = 0; i < N; i++) {
                for (let f = 0; f < model.hid; f++) gb2[f] += dh2[i][f];
            }
            for (const { u, v: tgt, w } of prep.normEdges) {
                for (let f = 0; f < model.hid; f++) dZ2[u][f] += w * dh2[tgt][f];
            }
            const gW2 = model.params.W2.map(r => new Float64Array(r.length));
            const dh1 = Array.from({ length: N }, () => new Float64Array(model.hid));
            for (let i = 0; i < N; i++) {
                for (let k = 0; k < model.hid; k++) {
                    for (let f = 0; f < model.hid; f++) {
                        gW2[k][f] += h1[i][k] * dZ2[i][f];
                        if (l1.Y[i][k] > 0) dh1[i][k] += dZ2[i][f] * model.params.W2[k][f];
                    }
                }
            }

            // Backprop GCN couche 1
            const gb1 = new Float64Array(model.hid);
            const dZ1 = Array.from({ length: N }, () => new Float64Array(model.hid));
            for (let i = 0; i < N; i++) {
                for (let f = 0; f < model.hid; f++) gb1[f] += dh1[i][f];
            }
            for (const { u, v: tgt, w } of prep.normEdges) {
                for (let f = 0; f < model.hid; f++) dZ1[u][f] += w * dh1[tgt][f];
            }
            const gW1 = model.params.W1.map(r => new Float64Array(r.length));
            for (let i = 0; i < N; i++) {
                for (let k = 0; k < model.inDim; k++) {
                    for (let f = 0; f < model.hid; f++) {
                        gW1[k][f] += X[i][k] * dZ1[i][f];
                    }
                }
            }

            // Mise à jour Adam
            stepT += 1;
            [model.params.bout, m.bout, v.bout] = adamScalar(model.params.bout, gbout, m.bout, v.bout, 0);
            for (let f = 0; f < model.hid; f++) {
                [model.params.Wout[f], m.Wout[f], v.Wout[f]] = adamScalar(model.params.Wout[f], gWout[f], m.Wout[f], v.Wout[f], weightDecay);
                [model.params.b2[f], m.b2[f], v.b2[f]] = adamScalar(model.params.b2[f], gb2[f], m.b2[f], v.b2[f], 0);
                [model.params.b1[f], m.b1[f], v.b1[f]] = adamScalar(model.params.b1[f], gb1[f], m.b1[f], v.b1[f], 0);
                for (let k = 0; k < model.hid; k++) {
                    [model.params.W2[k][f], m.W2[k][f], v.W2[k][f]] = adamScalar(model.params.W2[k][f], gW2[k][f], m.W2[k][f], v.W2[k][f], weightDecay);
                }
                for (let k = 0; k < model.inDim; k++) {
                    [model.params.W1[k][f], m.W1[k][f], v.W1[k][f]] = adamScalar(model.params.W1[k][f], gW1[k][f], m.W1[k][f], v.W1[k][f], weightDecay);
                }
            }
        }

        const finalScores = model.forward(G, X);
        const spearman = spearmanCorrelation(finalScores, y);
        return { model, nodes, y, finalScores, lossHistory, spearman };
    }

    // -------------------------------------------------------------------------
    // 6. LINK_ENTITIES, GRAPH_RETRIEVE, SCORE_SUBGRAPH, PIPELINE LANGGRAPH
    // -------------------------------------------------------------------------
    const DEFAULT_CAND_TOPICS = ["politician", "company", "tv_show", "news", "brand", "community", "sports", "music"];

    function link_entities(q, cand = DEFAULT_CAND_TOPICS) {
        const lower = String(q || "").toLowerCase();
        const matched = cand.filter(t => lower.includes(t));
        const fallbackUsed = matched.length === 0;
        const topics = matched.length > 0 ? matched : ["politician", "company", "tv_show"];
        return { topics, matched, fallbackUsed };
    }

    function graph_retrieve(G, ents, options = {}) {
        const k = options.k !== undefined ? options.k : 2;
        const top_n = options.top_n !== undefined ? options.top_n : 40;
        const fallbackLimit = options.fallbackSeedLimit !== undefined ? options.fallbackSeedLimit : 20;
        const topics = ents.topics || [];
        const topicSet = new Set(topics);

        const matchedSeeds = G.nodeOrder.filter(n => (G.nodes[n].topics || []).some(t => topicSet.has(t)));
        const seeds = matchedSeeds.length > 0 ? matchedSeeds : G.nodeOrder.slice(0, fallbackLimit);

        const S = new Set();
        const hopLayers = [seeds.slice(0, 100)];
        for (const s of seeds.slice(0, 100)) {
            S.add(s);
            let fringe = new Set([s]);
            for (let hop = 0; hop < k; hop++) {
                const nxt = new Set();
                for (const u of fringe) {
                    for (const v of G.successors(u)) nxt.add(v);
                    for (const p of G.predecessors(u)) nxt.add(p);
                }
                nxt.forEach(x => S.add(x));
                fringe = nxt;
            }
        }

        const sortedAll = Array.from(S).sort();
        const selected = sortedAll.slice(0, top_n);
        const Gsub = G.subgraph(selected);
        return {
            Gsub,
            seedsUsed: seeds.slice(0, 100),
            matchedSeedsCount: matchedSeeds.length,
            usedFallbackSeeds: matchedSeeds.length === 0,
            totalDiscoveredBeforeTopN: sortedAll.length,
            hopLayers
        };
    }

    function score_subgraph(Gsub, qtopics, model) {
        const { nodes, X } = make_features(Gsub, qtopics, true);
        if (nodes.length === 0) return {};
        const rawScores = model.forward(Gsub, X);
        const out = {};
        nodes.forEach((n, i) => { out[n] = rawScores[i]; });
        return out;
    }

    function runAgentPipeline(G, query, model, options = {}) {
        const cand = options.candTopics || DEFAULT_CAND_TOPICS;
        const k = options.k !== undefined ? options.k : 2;
        const top_n = options.top_n !== undefined ? options.top_n : 40;
        const validateMinNodes = options.validateMinNodes || 0;

        // 1. _plan
        const entities = link_entities(query, cand);
        const planState = { query, plan: "rank_influencers_and_explain", entities };

        // 2. _retrieve
        const ret = graph_retrieve(G, entities, { k, top_n, fallbackSeedLimit: options.fallbackSeedLimit || 20 });
        const Gsub = ret.Gsub;
        const retrieveState = { ...planState, subgraphNodes: Gsub.numberOfNodes(), subgraphEdges: Gsub.numberOfEdges() };

        // 3. _score
        const allScores = score_subgraph(Gsub, entities.topics, model);
        const scoreState = { ...retrieveState, scoredCount: Object.keys(allScores).length };

        // Validation optionnelle (Exercice 2)
        if (validateMinNodes > 0 && Gsub.numberOfNodes() < validateMinNodes) {
            return {
                error: `ValueError: Sous-graphe trop petit pour la synthèse : ${Gsub.numberOfNodes()} nœuds (< ${validateMinNodes}). Vérifiez la requête ou élargissez la récupération.`,
                failedAt: "validate",
                states: { plan: planState, retrieve: retrieveState, score: scoreState },
                Gsub,
                ret
            };
        }

        // 4. _synthesize
        const pr = computePageRank(Gsub);
        const triples = Gsub.nodeOrder.map((u) => {
            const sc = allScores[u] || 0.0;
            const d = Gsub.nodes[u];
            return {
                node: u,
                score: sc,
                inDeg: Gsub.inDegree(u),
                outDeg: Gsub.outDegree(u),
                pr: pr[u] || 0,
                posts_30d: d.posts_30d || 0,
                topics: d.topics || []
            };
        });
        triples.sort((a, b) => (b.score - a.score) || String(a.node).localeCompare(String(b.node)));
        const topk = triples.slice(0, 10);

        const bullets = topk.slice(0, 8).map((t, idx) =>
            `${idx + 1}. node=${t.node} | score=${t.score.toFixed(2)} | in=${t.inDeg} out=${t.outDeg} | topics=${t.topics.join(",")} | posts_30d=${t.posts_30d}`
        );

        const top3 = topk.slice(0, 4);
        const simulatedAnswer = top3.length > 0
            ? [
                `Classement (thèmes : ${entities.topics.join(", ")}) :`,
                ...top3.map((t, i) =>
                    `${i + 1}. **${t.node}** (score=${t.score.toFixed(2)}) — Fort impact structurel avec ${t.inDeg} abonnés entrants dans le sous-graphe, ${t.posts_30d} publications/30j et thèmes [${t.topics.join(", ")}].`
                ),
                `Plan d'action : Collaborer en priorité avec ${top3[0].node}${top3[1] ? ` et ${top3[1].node}` : ""} pour diffuser les contenus vers les communautés adjacentes.`
            ].join("\n")
            : "Aucun influenceur disponible dans le sous-graphe.";

        const topScoresObj = {};
        topk.forEach(t => { topScoresObj[t.node] = t.score; });

        return {
            error: null,
            states: {
                plan: planState,
                retrieve: retrieveState,
                score: scoreState,
                synthesize: { ...scoreState, topScores: topScoresObj, bullets, answer: simulatedAnswer }
            },
            Gsub,
            ret,
            topk,
            bullets,
            answer: simulatedAnswer
        };
    }

    return {
        DEFAULT_CAND_TOPICS,
        _topics_field,
        build_graph,
        graphStats,
        toUndirectedAdj,
        computePageRank,
        computeCoreNumber,
        computeClustering,
        topic_vector,
        cosine,
        make_features,
        simple_target,
        buildGcnNormalizedEdges,
        createInfluenceGCN,
        spearmanCorrelation,
        train_ranker,
        link_entities,
        graph_retrieve,
        score_subgraph,
        runAgentPipeline
    };
}));
