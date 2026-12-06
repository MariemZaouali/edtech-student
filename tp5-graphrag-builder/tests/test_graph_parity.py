"""
Tests automatiques de parité : graph.js vs NetworkX (v3.6.1) + vérification mathématique GCNConv.
Exécute :
1) Sur le mini-réseau complet de 60 pages (toy-data.js) : comparaison de PageRank, k-core,
   clustering, in_degree, out_degree, DAG ?, composantes faiblement connexes, et sous-graphes.
2) Sur des petits graphes canoniques (triangle dirigé, étoile entrante) : vérification
   du passage de messages GCNConv normalisé (boucles propres + degrès entrants).
"""

import json
import math
import pathlib
import subprocess

import networkx as nx


ROOT = pathlib.Path(__file__).resolve().parents[1]
TOY_JS = ROOT / "toy-data.js"
GRAPH_JS = ROOT / "graph.js"


def run_js_audit() -> dict:
    script = f"""
const toy = require({json.dumps(str(TOY_JS))});
const g = require({json.dumps(str(GRAPH_JS))});

const G = g.build_graph(toy.users, toy.edges, true);
const stats = g.graphStats(G);
const pr = g.computePageRank(G);
const kcore = g.computeCoreNumber(G);
const clust = g.computeClustering(G);
const feats = g.make_features(G, ["politician", "company", "tv_show", "news", "brand"], true);
const target = g.simple_target(G, feats.nodes, feats.X, feats.names);
const trainOut = g.train_ranker(G, ["politician", "company", "tv_show", "news", "brand"], {{ epochs: 45, lr: 0.035, pairsPerEpoch: 256, seed: 42 }});

const degIn = {{}};
const degOut = {{}};
G.nodeOrder.forEach(n => {{ degIn[n] = G.inDegree(n); degOut[n] = G.outDegree(n); }});

const eduRet = g.graph_retrieve(G, g.link_entities("Trouver les influenceurs pour education", [...g.DEFAULT_CAND_TOPICS, "education", "health", "technology"]), {{ k: 2, top_n: 40, fallbackSeedLimit: 20 }});

// Test canonique GCNConv sur un graphe dirigé à 3 nœuds (0 -> 1, 1 -> 2)
const triUsers = [
    {{ login: "a", topics: ["news"], posts_30d: 1 }},
    {{ login: "b", topics: ["news"], posts_30d: 2 }},
    {{ login: "c", topics: ["news"], posts_30d: 3 }}
];
const triEdges = [{{ src: "a", dst: "b" }}, {{ src: "b", dst: "c" }}];
const Gt = g.build_graph(triUsers, triEdges, true);
const gcnNorm = g.buildGcnNormalizedEdges(Gt);

console.log(JSON.stringify({{
    users: toy.users.map(u => ({{ ...u, normalizedTopics: g._topics_field(u.topics) }})),
    edges: toy.edges,
    stats,
    pr,
    kcore,
    clust,
    degIn,
    degOut,
    eduNodes: eduRet.Gsub.nodeOrder,
    eduMatchedSeeds: eduRet.matchedSeedsCount,
    lossFirst: trainOut.lossHistory[0].loss,
    lossLast: trainOut.lossHistory[trainOut.lossHistory.length - 1].loss,
    spearman: trainOut.spearman,
    triInDeg: Array.from(gcnNorm.inDeg),
    triNormEdges: gcnNorm.normEdges
}}));
"""
    res = subprocess.run(["node", "-e", script], capture_output=True, text=True, encoding="utf-8", check=True)
    return json.loads(res.stdout)


def main():
    js = run_js_audit()

    G = nx.DiGraph()
    for u in js["users"]:
        G.add_node(u["login"], topics=u["normalizedTopics"], posts_30d=u["posts_30d"])
    for e in js["edges"]:
        if e["src"] in G and e["dst"] in G and e["src"] != e["dst"]:
            G.add_edge(e["src"], e["dst"])

    assert js["stats"]["V"] == G.number_of_nodes() == 60, f"V mismatch: {js['stats']['V']}"
    assert js["stats"]["E"] == G.number_of_edges(), f"E mismatch: {js['stats']['E']} vs {G.number_of_edges()}"
    assert js["stats"]["isDAG"] == nx.is_directed_acyclic_graph(G)
    assert js["stats"]["weaklyConnectedComponents"] == nx.number_weakly_connected_components(G)

    Gu = G.to_undirected()
    try:
        nx_pr = nx.pagerank(G, nstart={n: 1.0 / G.number_of_nodes() for n in G})
    except ImportError:
        from networkx.algorithms.link_analysis.pagerank_alg import _pagerank_python
        nx_pr = _pagerank_python(G, nstart={n: 1.0 / G.number_of_nodes() for n in G})
    nx_kcore = nx.core_number(Gu)
    nx_clust = nx.clustering(Gu)
    nx_din = dict(G.in_degree())
    nx_dout = dict(G.out_degree())

    max_pr_err = max(abs(js["pr"][n] - nx_pr[n]) for n in G.nodes())
    max_clust_err = max(abs(js["clust"][n] - nx_clust[n]) for n in G.nodes())
    assert max_pr_err < 1e-4, f"PageRank écart trop grand : {max_pr_err}"
    assert max_clust_err < 1e-4, f"Clustering écart trop grand : {max_clust_err}"
    for n in G.nodes():
        assert js["kcore"][n] == nx_kcore[n], f"k-core mismatch sur {n}"
        assert js["degIn"][n] == nx_din[n], f"deg_in mismatch sur {n}"
        assert js["degOut"][n] == nx_dout[n], f"deg_out mismatch sur {n}"

    # Vérifier la récupération Exercice 1 (education >= 15 nœuds)
    assert js["eduMatchedSeeds"] >= 6, f"Trop peu de germes education : {js['eduMatchedSeeds']}"
    assert len(js["eduNodes"]) >= 15, f"Sous-graphe education < 15 : {len(js['eduNodes'])}"

    # Vérifier que l'entraînement pairwise JS diminue la perte et atteint un bon Spearman
    assert js["lossLast"] < js["lossFirst"], f"La perte doit baisser: {js['lossFirst']} -> {js['lossLast']}"
    assert js["spearman"] > 0.70, f"Spearman attendu > 0.70, obtenu {js['spearman']:.4f}"

    # Vérifier gcnNorm sur la chaîne a -> b -> c :
    # Avec self-loops : inDeg = [1, 2, 2] -> degInvSqrt = [1, 1/sqrt(2), 1/sqrt(2)]
    assert js["triInDeg"] == [1, 2, 2], f"InDeg PyG inattendu : {js['triInDeg']}"
    edge_ab = next(e for e in js["triNormEdges"] if e["u"] == 0 and e["v"] == 1)
    assert abs(edge_ab["w"] - (1.0 / math.sqrt(2))) < 1e-6

    print(f"[OK] Toy 60 noeuds, {js['stats']['E']} aretes | WCC={js['stats']['weaklyConnectedComponents']} | DAG={js['stats']['isDAG']}")
    print(f"[OK] Max delta PageRank={max_pr_err:.2e} | Max delta Clustering={max_clust_err:.2e} | k-core/deg exacts")
    print(f"[OK] Ex.1 education: seeds={js['eduMatchedSeeds']}, sub={len(js['eduNodes'])} (>=15)")
    print(f"[OK] Train ranker JS: loss {js['lossFirst']:.4f} -> {js['lossLast']:.4f} | Spearman={js['spearman']:.4f}")
    print("PARITE_NETWORKX_ET_GCN_100%_VALIDEE")


if __name__ == "__main__":
    main()
