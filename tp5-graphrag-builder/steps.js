/**
 * DONNÉES PÉDAGOGIQUES DES 13 ÉTAPES — TP5 GRAPH-RAG AGENTIQUE (RÉSEAUX SOCIAUX)
 * Conforme au notebook « TP5 Agentic applied to GraphRAG for social network usecase.ipynb ».
 */

window.TP5_DATA = {
    summaryRows: [
        { concept: "Graph-RAG", role: "Récupéré des sous-graphes relationnels au lieu de fragments de texte isolés" },
        { concept: "GCN de classement", role: "Entraîné un modèle pairwise pour ordonner les nœuds par influence relative" },
        { concept: "Récupération structurée", role: "Extrait des voisinages à k sauts depuis des germes thématiques (link_entities + graph_retrieve)" },
        { concept: "Agent LangGraph", role: "Composé plan → retrieve → score → synthesize avec un AgentState typé" },
        { concept: "Synthèse LLM ancrée", role: "Généré des explications et un plan d'action à partir des preuves mesurées du sous-graphe" },
        { concept: "Extension & validation", role: "Étendu link_entities (Exercice 1) et inséré un nœud validate avant synthesize (Exercice 2)" }
    ],

    steps: [
        // =====================================================================
        // ÉTAPE 1 : INTRODUCTION ET VUE D'ENSEMBLE
        // =====================================================================
        {
            id: 1,
            tpSection: "Section 1 & 2 — Introduction & Vue d'ensemble",
            exerciseLabel: null,
            title: "Du RAG classique au Graph-RAG agentique",
            objective: "Comprendre comment le pipeline Graph-RAG associe récupération structurelle de sous-graphes, classement par GCN et explication générative par LLM.",
            conceptBox: `
                <p>Contrairement au RAG classique (recherche vectorielle sur texte isolé), le <strong>Graph-RAG</strong> extrait des <strong>sous-graphes</strong> pour capturer connectivité, centralité et chemins multi-sauts.</p>
                <p><strong>Message directeur :</strong> <em>apprendre l'influence avec un GCN, l'expliquer avec un LLM</em>.</p>
                <div class="security-note">
                    🧪 <strong>Cadre de l'atelier :</strong> Mini-réseau pédagogique de <strong>60 pages</strong> (~220 arêtes) ; le TP réel exploite le réseau <strong>MUSAE Facebook</strong> (22 000+ pages, 300 000+ arêtes). Les calculs de graphe et de GCN sont réels en JS ; le LLM Gemini est simulé (0 clé API).
                </div>
            `,
            svgUnlock: ["node-query"],
            codeCumulative: `# Pipeline Graph-RAG agentique (TP5) :
# Requête -> PLAN -> RETRIEVE -> SCORE -> SYNTHESIZE -> Réponse`,
            tasks: [
                {
                    id: "1A",
                    title: "Ordonner les étapes du pipeline Graph-RAG",
                    type: "order-items",
                    prompt: "Remettez dans l'ordre exact le flux de données du pipeline décrit dans la section Vue d'ensemble.",
                    data: {
                        items: [
                            { id: "p3", label: "SCORE (Classement des nœuds par le GCN)" },
                            { id: "p1", label: "PLAN (Inférence des thèmes via LangGraph)" },
                            { id: "p5", label: "Sortie finale lisible et actionnable" },
                            { id: "p2", label: "RETRIEVE (Extraction du sous-graphe à k sauts)" },
                            { id: "p4", label: "SYNTHESIZE (Explication ancrée par le LLM)" }
                        ],
                        correctOrder: ["p1", "p2", "p3", "p4", "p5"]
                    },
                    hints: [
                        "On commence par planifier (PLAN), puis récupérer le sous-graphe (RETRIEVE).",
                        "Le LLM (SYNTHESIZE) n'intervient qu'après que le GCN (SCORE) ait produit ses preuves numériques."
                    ],
                    explanation: "Le workflow enchaîne strictement PLAN -> RETRIEVE -> SCORE -> SYNTHESIZE -> Sortie finale."
                },
                {
                    id: "1B",
                    title: "Associer chaque module à sa responsabilité",
                    type: "match-pairs",
                    prompt: "Reliez chaque brique à son rôle dans le TP5.",
                    data: {
                        pairs: [
                            { left: "LangGraph (plan)", right: "Planifie l'action et infère les thèmes de la requête" },
                            { left: "Récupération (retrieve)", right: "Extrait le sous-graphe pertinent à k sauts" },
                            { left: "GCN (score)", right: "Estime un score d'influence relatif par passage de messages" },
                            { left: "LLM Gemini (synthesize)", right: "Explique les classements à partir des preuves mesurées" }
                        ]
                    },
                    hints: [
                        "Récupération = structurelle ; Classement = appris (GCN) ; Raisonnement = génératif (LLM).",
                        "LangGraph orchestre l'ensemble et débute par plan."
                    ],
                    explanation: "Chaque composant a une responsabilité claire : structure, classement neuronal et synthèse linguistique."
                },
                {
                    id: "1C",
                    title: "Rôle des scores produits par le GCN",
                    type: "qcm",
                    prompt: "Pourquoi les scores numériques du GCN ne constituent-ils pas l'objectif final du pipeline ?",
                    data: {
                        options: [
                            "Parce qu'ils servent de signal intermédiaire pour ancrer le raisonnement du LLM dans des preuves du graphe",
                            "Parce qu'un score GCN est toujours égal à 0 ou 1 comme une classification binaire",
                            "Parce que le LLM recalcule ensuite son propre PageRank sans lire les scores"
                        ],
                        correctIndex: 0
                    },
                    hints: [
                        "Relisez la sous-section « Des scores d'influence au raisonnement agentique » du TP.",
                        "Les scores filtrent le bruit et fournissent des preuves classées au LLM."
                    ],
                    explanation: "Exact : le GCN ancre la synthèse du LLM dans des mesures structurelles objectives."
                }
            ],
            takeaway: [
                "Graph-RAG récupère des sous-graphes (connectivité, centralité, multi-sauts) plutôt que des documents texte isolés.",
                "Les scores GCN guident et ancrent l'explication du LLM : la récupération est structurelle, le classement est appris et le raisonnement génératif."
            ]
        },

        // =====================================================================
        // ÉTAPE 2 : INSTALLATION, IMPORTATIONS, REPRODUCTIBILITÉ
        // =====================================================================
        {
            id: 2,
            tpSection: "Section 3 — Installation, Importations & Reproductibilité",
            exerciseLabel: null,
            title: "Bibliothèques Graph/GNN et contrôle de reproductibilité",
            objective: "Importer torch, GCNConv, add_self_loops, StateGraph et verrouiller SEED = 42 sur CPU pour des résultats déterministes.",
            conceptBox: `
                <p>Le notebook installe <code>torch</code> (version CPU), <code>torch_geometric</code>, <code>langgraph</code>, <code>networkx</code> et <code>google-genai</code>. La clé API est saisie via <code>getpass</code> dans le notebook réel (jamais en dur).</p>
                <p>Fixer <code>SEED = 42</code>, <code>PYTHONHASHSEED</code>, <code>torch.use_deterministic_algorithms(True)</code> et rester sur <code>cpu</code> garantit que l'entraînement du GCN est reproductible d'une exécution à l'autre.</p>
            `,
            svgUnlock: ["node-query"],
            codeCumulative: `import os, json, random
import numpy as np, pandas as pd, networkx as nx
import torch, torch.nn as nn, torch.nn.functional as F
from torch_geometric.utils import from_networkx as pyg_from_nx, add_self_loops
from torch_geometric.nn import GCNConv
from langgraph.graph import StateGraph, START, END

SEED = 42
os.environ["PYTHONHASHSEED"] = str(SEED)
random.seed(SEED)
np.random.seed(SEED)
torch.manual_seed(SEED)
torch.use_deterministic_algorithms(True)
device = torch.device("cpu")`,
            tasks: [
                {
                    id: "2A",
                    title: "Compléter les importations et le verrouillage SEED = 42",
                    type: "fill-code",
                    prompt: "Complétez les 5 trous correspondant aux cellules 8–9 du notebook.",
                    data: {
                        template: `from torch_geometric.utils import from_networkx as pyg_from_nx, {{b1}}
from torch_geometric.nn import {{b2}}
from langgraph.graph import {{b3}}, START, END

SEED = 42
os.environ["{{b4}}"] = str(SEED)
torch.manual_seed(SEED)
torch.use_deterministic_algorithms(True)
device = torch.device("{{b5}}")`,
                        blanks: [
                            { id: "b1", width: 130, placeholder: "self loops...", accepted: ["add_self_loops"] },
                            { id: "b2", width: 95, placeholder: "couche...", accepted: ["GCNConv"] },
                            { id: "b3", width: 110, placeholder: "graphe...", accepted: ["StateGraph"] },
                            { id: "b4", width: 145, placeholder: "env hash...", accepted: ["PYTHONHASHSEED"] },
                            { id: "b5", width: 60, placeholder: "cpu?", accepted: ["cpu"] }
                        ],
                        simOutput: "✅ Importations terminées | Périphérique : cpu"
                    },
                    hints: [
                        "Les utilitaires PyG sont add_self_loops et GCNConv.",
                        "LangGraph utilise StateGraph ; la variable d'environnement Python pour le hachage est PYTHONHASHSEED.",
                        "Le notebook force device = torch.device(\"cpu\")."
                    ],
                    explanation: "Le déterminisme strict (SEED=42 + CPU + use_deterministic_algorithms) évite les variations aléatoires lors de l'échantillonnage des paires d'entraînement."
                }
            ],
            takeaway: [
                "On verrouille random, numpy, torch, PYTHONHASHSEED et torch.use_deterministic_algorithms(True) sur CPU avec SEED=42.",
                "Dans le notebook réel, torch est installé en version CPU et GOOGLE_API_KEY est lue via getpass (jamais en dur)."
            ]
        },

        // =====================================================================
        // ÉTAPE 3 : CHARGEMENT ET PRÉTRAITEMENT DES DONNÉES
        // =====================================================================
        {
            id: 3,
            tpSection: "Section 3 — Chargement & Prétraitement des données",
            exerciseLabel: null,
            title: "Charger users / edges_follow et normaliser _topics_field",
            objective: "Charger les CSV uniquement s'ils sont absents localement, explorer le mini-réseau toy et unifier les 3 formats de topics.",
            conceptBox: `
                <p>Le champ <code>topics</code> apparaît sous <strong>3 formats</strong> dans <code>users.csv</code> : liste Python, chaîne JSON <code>'["a","b"]'</code> ou chaîne séparée par <code>"|"</code>. <code>_topics_field</code> convertit tout en liste de minuscules.</p>
            `,
            svgUnlock: ["node-query"],
            codeCumulative: `def _topics_field(v):
    if isinstance(v, list): return [str(x).lower() for x in v]
    if isinstance(v, str) and v.startswith("["):
        try: return [str(x).lower() for x in json.loads(v)]
        except Exception: pass
    return [t.strip().lower() for t in str(v).split("|") if t.strip()]

df_users["topics"] = df_users["topics"].apply(_topics_field)`,
            tasks: [
                {
                    id: "3A",
                    title: "Compléter _topics_field pour les 3 formats d'entrée",
                    type: "fill-code",
                    prompt: "Complétez les 4 trous de la fonction de normalisation des thèmes (cellule 16).",
                    data: {
                        template: `if not USERS_CSV.exists():
    pd.{{b1}}(USERS_URL).to_csv(USERS_CSV, index=False)

def _topics_field(v):
    if isinstance(v, list): return [str(x).{{b2}}() for x in v]
    if isinstance(v, str) and v.startswith("["):
        try: return [str(x).lower() for x in {{b3}}.loads(v)]
        except Exception: pass
    return [t.strip().lower() for t in str(v).split("{{b4}}") if t.strip()]`,
                        blanks: [
                            { id: "b1", width: 95, placeholder: "pandas...", accepted: ["read_csv"] },
                            { id: "b2", width: 70, placeholder: "casse...", accepted: ["lower"] },
                            { id: "b3", width: 65, placeholder: "module...", accepted: ["json"] },
                            { id: "b4", width: 45, placeholder: "sep...", accepted: ["|"] }
                        ],
                        simOutput: "✅ utilisateurs=60 (toy) | topics normalisés en minuscules."
                    },
                    hints: [
                        "On lit les CSV avec pd.read_csv(...).",
                        "Les chaînes JSON sont parsées via json.loads(v) et le séparateur texte est '|'."
                    ],
                    explanation: "Tous les thèmes deviennent des listes propres en minuscules, indispensables pour comparer ensuite aux requêtes."
                },
                {
                    id: "3B",
                    title: "Explorer le jeu toy (head, comptes, formats _topics_field)",
                    type: "data-explore",
                    prompt: "Inspectez les 3 premières lignes de users/edges du mini-réseau et vérifiez la sortie de _topics_field sur les 3 formats.",
                    data: {},
                    hints: ["Cliquez simplement sur le bouton de validation après lecture des extraits et conversions réelles."],
                    explanation: "Les 60 pages et 220 arêtes suivent exactement le schéma MUSAE Facebook du notebook."
                }
            ],
            takeaway: [
                "Les CSV ne sont téléchargés qu'en cas d'absence locale via Path.exists(), évitant des téléchargements répétés.",
                "_topics_field unifie listes Python, chaînes JSON et chaînes avec '|' en minuscules pour éviter des échecs de correspondance."
            ]
        },

        // =====================================================================
        // ÉTAPE 4 : CONSTRUCTION DU GRAPHE
        // =====================================================================
        {
            id: 4,
            tpSection: "Section 3 — Construction du graphe",
            exerciseLabel: null,
            title: "Construire le DiGraph avec attributs et gardes d'arêtes",
            objective: "Assembler nx.DiGraph via build_graph et calculer |V|, |E|, acyclicité (DAG ?) et composantes faiblement connexes.",
            conceptBox: `
                <p>Sur le mini-réseau pédagogique (calculé en direct par <code>graph.js</code>) : <code>|V| = 60</code>, <code>|E| = 220</code>, <code>DAG ? False</code> (il existe des suivis mutuels/cycles), <code>Composantes faiblement connexes = 1</code>.</p>
            `,
            svgUnlock: ["node-query"],
            codeCumulative: `def build_graph(users_df: pd.DataFrame, edges_df: pd.DataFrame):
    G = nx.DiGraph()
    for _, r in users_df.iterrows():
        G.add_node(r["login"], name=r.get("name") or r["login"], posts_30d=int(r.get("posts_30d", 0)), topics=r.get("topics", []))
    for _, e in edges_df.iterrows():
        s, d = e["src"], e["dst"]
        if s in G and d in G and s != d:
            G.add_edge(s, d, etype=e.get("etype", "FOLLOW"))
    return G, users_df`,
            tasks: [
                {
                    id: "4A",
                    title: "Compléter build_graph et les 3 gardes d'intégrité",
                    type: "fill-code",
                    prompt: "Complétez l'instanciation du graphe dirigé et la condition de filtrage des arêtes (cellule 18).",
                    data: {
                        template: `def build_graph(users_df, edges_df):
    G = nx.{{b1}}()
    for _, r in users_df.iterrows():
        G.add_node(r["login"], posts_30d=int(r.get("posts_30d", 0)), topics=r.get("topics", []))
    for _, e in edges_df.iterrows():
        s, d = e["src"], e["dst"]
        if {{b2}} and {{b3}} and {{b4}}:
            G.add_edge(s, d, etype=e.get("etype", "FOLLOW"))
    return G, users_df`,
                        blanks: [
                            { id: "b1", width: 85, placeholder: "DiGraph?", accepted: ["DiGraph"] },
                            { id: "b2", width: 70, placeholder: "s in G", accepted: ["s in G"] },
                            { id: "b3", width: 70, placeholder: "d in G", accepted: ["d in G"] },
                            { id: "b4", width: 75, placeholder: "s != d", accepted: ["s != d", "d != s"] }
                        ],
                        simOutput: () => {
                            const st = window.TP5_RUNTIME.FULL_STATS;
                            return `[graphe toy calculé en direct] |V|=${st.V} |E|=${st.E}\nDAG ? ${st.isDAG ? "True" : "False"}\nComposantes faiblement connexes : ${st.weaklyConnectedComponents}`;
                        }
                    },
                    hints: [
                        "NetworkX représente un graphe dirigé avec nx.DiGraph().",
                        "On vérifie que source et destination existent dans G (s in G, d in G) et ne forment pas de boucle propre (s != d)."
                    ],
                    explanation: "Les 3 gardes empêchent les nœuds fantômes et les auto-boucles avant la phase GNN (qui ajoutera ses propres self-loops contrôlés)."
                },
                {
                    id: "4B",
                    title: "Pourquoi modéliser le réseau en graphe DIRIGÉ ?",
                    type: "qcm",
                    prompt: "Pourquoi build_graph utilise-t-il nx.DiGraph plutôt qu'un graphe non dirigé ?",
                    data: {
                        options: [
                            "Pour préserver l'asymétrie « qui suit qui » : recevoir beaucoup de followers (deg_in) diffère de suivre beaucoup de comptes (deg_out)",
                            "Parce que NetworkX interdit de calculer k-core sur un graphe non dirigé",
                            "Parce que torch_geometric refuse tout graphe ayant plus de 2 composantes connexes"
                        ],
                        correctIndex: 0
                    },
                    hints: [
                        "L'influence dépend fortement du sens des arêtes FOLLOW (abonnés entrants vs abonnements sortants).",
                        "Note : k-core et clustering seront ensuite calculés sur Gu = G.to_undirected()."
                    ],
                    explanation: "Le sens FOLLOW distingue les pages suivies (autorité, deg_in) des comptes qui suivent les autres (deg_out)."
                }
            ],
            takeaway: [
                "build_graph construit un nx.DiGraph en vérifiant s in G, d in G et s != d pour garantir la cohérence topologique.",
                "L'orientation FOLLOW préserve la distinction cruciale entre degré entrant (abonnés) et degré sortant."
            ]
        },

        // =====================================================================
        // ÉTAPE 5 : CARACTÉRISTIQUES DES NŒUDS
        // =====================================================================
        {
            id: 5,
            tpSection: "Section 3 — Ingénierie des caractéristiques",
            exerciseLabel: null,
            title: "Calculer et normaliser les 7 caractéristiques de nœuds",
            objective: "Associer chaque caractéristique structurelle/sémantique, implémenter topic_vector, cosine et make_features, puis inspecter les vraies valeurs du jeu toy.",
            conceptBox: `
                <p>Ordre exact des 7 colonnes produites par <code>make_features</code> : <code>["pagerank", "deg_in", "deg_out", "kcore", "clust", "posts_30d", "topic_sim"]</code>.</p>
                <p><code>kcore</code> et <code>clust</code> sont calculés sur <code>Gu = G.to_undirected()</code>. La normalisation standardise chaque colonne : <code>(X - moyenne) / (écart-type + 1e-6)</code>.</p>
            `,
            svgUnlock: ["node-query"],
            codeCumulative: `def topic_vector(ts, vocab):
    v = np.zeros(len(vocab), dtype=np.float32)
    idx = {t: i for i, t in enumerate(vocab)}
    for t in ts:
        if t in idx: v[idx[t]] = 1.0
    return v

def cosine(a, b):
    na, nb = np.linalg.norm(a), np.linalg.norm(b)
    return 0.0 if na == 0 or nb == 0 else float(np.dot(a, b) / (na * nb))

def make_features(G: nx.DiGraph, qtopics=None, normalize=True):
    # [pagerank, deg_in, deg_out, kcore, clust, posts_30d, topic_sim] + Z-score colonne`,
            tasks: [
                {
                    id: "5A",
                    title: "Associer les 7 caractéristiques à ce qu'elles mesurent",
                    type: "match-pairs",
                    prompt: "Reliez chaque colonne de make_features à sa signification.",
                    data: {
                        pairs: [
                            { left: "pagerank", right: "Centralité globale par marche aléatoire sur G dirigé (alpha=0.85)" },
                            { left: "deg_in", right: "Nombre d'arêtes entrantes (popularité / abonnés directs)" },
                            { left: "deg_out", right: "Nombre d'arêtes sortantes (pages suivies)" },
                            { left: "kcore", right: "Cohésion structurelle maximale dans Gu non dirigé" },
                            { left: "clust", right: "Proportion de triangles fermés autour du nœud dans Gu" },
                            { left: "posts_30d", right: "Activité de publication récente sur 30 jours" },
                            { left: "topic_sim", right: "Similarité cosinus entre les thèmes du nœud et ceux de la requête" }
                        ]
                    },
                    hints: [
                        "kcore et clust utilisent G.to_undirected().",
                        "topic_sim dépend de qtopics via topic_vector + cosine."
                    ],
                    explanation: "Ces 7 signaux combinent topologie globale, voisinage local, activité et pertinence thématique."
                },
                {
                    id: "5B",
                    title: "Compléter topic_vector, cosine et make_features",
                    type: "fill-code",
                    prompt: "Complétez les 4 points clés de vectorisation et normalisation (cellules 20 & 22).",
                    data: {
                        template: `def cosine(a, b):
    na, nb = np.linalg.norm(a), np.linalg.norm(b)
    return 0.0 if na == 0 or nb == 0 else float(np.{{b1}}(a, b) / (na * nb))

Gu = G.{{b2}}()
kcore = nx.core_number(Gu)
clust = nx.{{b3}}(Gu)
if normalize and len(X):
    X = (X - X.mean(axis=0, keepdims=True)) / (X.{{b4}}(axis=0, keepdims=True) + 1e-6)`,
                        blanks: [
                            { id: "b1", width: 55, placeholder: "dot?", accepted: ["dot"] },
                            { id: "b2", width: 120, placeholder: "non dirigé...", accepted: ["to_undirected"] },
                            { id: "b3", width: 100, placeholder: "clustering...", accepted: ["clustering"] },
                            { id: "b4", width: 55, placeholder: "std?", accepted: ["std"] }
                        ],
                        simOutput: "Matrice X calculée (60 x 7) et normalisée par colonne."
                    },
                    hints: [
                        "Produit scalaire numpy : np.dot(a, b).",
                        "Méthodes NetworkX : G.to_undirected() et nx.clustering(Gu)."
                    ],
                    explanation: "La standardisation (Z-score par colonne) évite que posts_30d ou deg_in n'écrasent PageRank (~0.01) et clustering ([0,1])."
                },
                {
                    id: "5C",
                    title: "Inspecter les 7 caractéristiques réelles sur un nœud du toy",
                    type: "features-table",
                    prompt: "Cliquez sur n'importe quelle ligne du tableau pour comparer ses 7 caractéristiques avant et après normalisation.",
                    data: {},
                    hints: ["Cliquez sur un nœud (par exemple senat_officiel ou nova_corp) puis validez."],
                    explanation: "Vous observez en direct le vecteur d'entrée exact transmis au GCN pour chaque nœud."
                }
            ],
            takeaway: [
                "make_features produit exactement 7 colonnes [pagerank, deg_in, deg_out, kcore, clust, posts_30d, topic_sim] avec kcore/clust sur graphe non dirigé.",
                "La normalisation par colonne met toutes les grandeurs à la même échelle avant d'entrer dans le GCN."
            ]
        },

        // =====================================================================
        // ÉTAPE 6 : CIBLE D'INFLUENCE HEURISTIQUE
        // =====================================================================
        {
            id: 6,
            tpSection: "Section 3 — Cible d'influence heuristique",
            exerciseLabel: null,
            title: "Construire simple_target et comprendre ses limites",
            objective: "Implémenter l'heuristique simple_target, tester l'impact de ses 4 poids en direct et analyser le biais lié à l'absence de vérité terrain.",
            conceptBox: `
                <p>Faute d'étiquettes réelles d'influence sur Facebook, le TP définit une heuristique pondérée puis normalisée Min-Max sur <code>[0, 1]</code>.</p>
                <div class="security-note">
                    ⚠️ <strong>Point critique :</strong> la cible <code>simple_target</code> est calculée à partir des <strong>mêmes caractéristiques normalisées</strong> <code>X</code> données en entrée au modèle (et applique un ratio <code>deg_in / (1 + max(1, deg_out))</code> sur valeurs centrées-réduites).
                </div>
            `,
            svgUnlock: ["node-query"],
            codeCumulative: `def simple_target(G, nodes, X, names):
    idx = {f: i for i, f in enumerate(names)}
    s = (0.45 * X[:, idx["pagerank"]] +
         0.25 * (X[:, idx["deg_in"]] / (1 + np.maximum(1.0, X[:, idx["deg_out"]]))) +
         0.15 * X[:, idx["posts_30d"]] +
         0.15 * X[:, idx["topic_sim"]])
    s = (s - s.min()) / (1e-8 + (s.max() - s.min()))
    return s.astype(np.float32)`,
            tasks: [
                {
                    id: "6A",
                    title: "Compléter la formule de simple_target",
                    type: "fill-code",
                    prompt: "Complétez les 4 poids et noms de colonnes de simple_target (cellule 24).",
                    data: {
                        template: `s = ({{b1}} * X[:, idx["pagerank"]] +
     0.25 * (X[:, idx["{{b2}}"]] / (1 + np.maximum(1.0, X[:, idx["deg_out"]]))) +
     {{b3}} * X[:, idx["posts_30d"]] +
     0.15 * X[:, idx["{{b4}}"]])
s = (s - s.min()) / (1e-8 + (s.max() - s.min()))`,
                        blanks: [
                            { id: "b1", width: 60, placeholder: "0.45?", accepted: ["0.45"] },
                            { id: "b2", width: 85, placeholder: "deg_in?", accepted: ["deg_in"] },
                            { id: "b3", width: 60, placeholder: "0.15?", accepted: ["0.15"] },
                            { id: "b4", width: 95, placeholder: "topic_sim?", accepted: ["topic_sim"] }
                        ],
                        simOutput: "Cible y calculée dans [0.0000, 1.0000]."
                    },
                    hints: [
                        "Les 4 coefficients sont 0.45 (pagerank), 0.25 (ratio degrés), 0.15 (posts_30d), 0.15 (topic_sim).",
                        "Le numérateur du ratio est deg_in."
                    ],
                    explanation: "La somme des poids vaut 1.0 et la mise à l'échelle min-max place y dans [0, 1]."
                },
                {
                    id: "6B",
                    title: "Explorer la sensibilité du classement aux 4 poids",
                    type: "target-sliders",
                    prompt: "Modifiez les 4 curseurs ci-dessous pour observer le Top 6 du réseau toy se recalculer en direct.",
                    data: {},
                    hints: ["Déplacez un curseur (ex. augmentez posts_30d ou topic_sim) puis cliquez Valider."],
                    explanation: "Le GCN apprendra ensuite à approcher cet ordre heuristique tout en intégrant la structure multi-sauts."
                }
            ],
            takeaway: [
                "En l'absence de vérité terrain, simple_target combine PageRank (0.45), ratio degrés (0.25), activité (0.15) et thème (0.15).",
                "Puisqu'elle utilise les mêmes variables normalisées que X, l'évaluation mesure l'alignement à cette heuristique."
            ]
        },

        // =====================================================================
        // ÉTAPE 7 : LE GCN D'INFLUENCE
        // =====================================================================
        {
            id: 7,
            tpSection: "Section 3 — Classificateur d'influence basé sur le GCN",
            exerciseLabel: null,
            title: "Architecture InfluenceGCN et passage de messages",
            objective: "Implémenter la classe InfluenceGCN (deux GCNConv avec add_self_loops=False + add_self_loops dans forward + Linear) et visualiser le passage de messages.",
            conceptBox: `
                <p><code>InfluenceGCN</code> est utilisé comme <strong>modèle de classement (ranker)</strong> et non comme classificateur : la couche finale <code>Linear(hid, 1)</code> produit un <strong>score scalaire continu</strong> par nœud.</p>
                <p>Conformément à PyTorch Geometric (<code>flow="source_to_target"</code>), <code>add_self_loops</code> ajoute une boucle propre à chaque nœud et chaque message <code>u → v</code> est pondéré par <code>deg_in_tilde[u]^(-1/2) * deg_in_tilde[v]^(-1/2)</code>.</p>
            `,
            svgUnlock: ["node-query"],
            codeCumulative: `class InfluenceGCN(nn.Module):
    def __init__(self, in_dim, hid=64, p_drop=0.1):
        super().__init__()
        self.gc1 = GCNConv(in_dim, hid, add_self_loops=False)
        self.gc2 = GCNConv(hid, hid, add_self_loops=False)
        self.out = nn.Linear(hid, 1)
        self.drop = nn.Dropout(p_drop)

    def forward(self, x, edge_index):
        edge_index, _ = add_self_loops(edge_index, num_nodes=x.size(0))
        h = self.drop(F.relu(self.gc1(x, edge_index)))
        h = self.drop(F.relu(self.gc2(h, edge_index)))
        return self.out(h).squeeze(-1)`,
            tasks: [
                {
                    id: "7A",
                    title: "Compléter InfluenceGCN et add_self_loops",
                    type: "fill-code",
                    prompt: "Complétez les 4 trous de la définition PyTorch Geometric (cellule 26).",
                    data: {
                        template: `self.gc1 = GCNConv(in_dim, hid, add_self_loops={{b1}})
self.gc2 = GCNConv(hid, hid, add_self_loops=False)
self.out = nn.Linear(hid, {{b2}})

def forward(self, x, edge_index):
    edge_index, _ = {{b3}}(edge_index, num_nodes=x.size(0))
    h = self.drop(F.relu(self.gc1(x, edge_index)))
    h = self.drop(F.{{b4}}(self.gc2(h, edge_index)))
    return self.out(h).squeeze(-1)`,
                        blanks: [
                            { id: "b1", width: 70, placeholder: "False?", accepted: ["False"] },
                            { id: "b2", width: 45, placeholder: "1?", accepted: ["1"] },
                            { id: "b3", width: 130, placeholder: "add_self_loops", accepted: ["add_self_loops"] },
                            { id: "b4", width: 65, placeholder: "relu?", accepted: ["relu"] }
                        ],
                        simOutput: "InfluenceGCN prêt : 2 couches GCNConv + ReLU + Dropout + Linear(hid, 1)."
                    },
                    hints: [
                        "On passe add_self_loops=False à GCNConv car forward ajoute lui-même add_self_loops(edge_index, ...).",
                        "Linear(hid, 1) suivie de squeeze(-1) produit un score scalaire par nœud."
                    ],
                    explanation: "Désactiver add_self_loops dans GCNConv évite d'ajouter les boucles propres deux fois."
                },
                {
                    id: "7B",
                    title: "Observer le passage de messages à 1 saut puis 2 sauts",
                    type: "gcn-propagation",
                    prompt: "Sélectionnez un nœud du jeu toy pour visualiser comment ses caractéristiques agrègent son voisinage entrant à 1 saut puis 2 sauts.",
                    data: {},
                    hints: ["Changez de nœud dans la liste et comparez Saut 0, Saut 1 et Saut 2."],
                    explanation: "Avec 2 couches GCNConv, chaque nœud intègre l'information structurelle jusqu'à 2 sauts dans le graphe."
                }
            ],
            takeaway: [
                "InfluenceGCN empile 2 couches GCNConv(add_self_loops=False) avec ajout explicite des boucles propres dans forward.",
                "C'est un ranker produisant un score continu (Linear -> 1), pas un classificateur à classes discrètes."
            ]
        },

        // =====================================================================
        // ÉTAPE 8 : ENTRAÎNEMENT PAR CLASSEMENT PAIRWISE
        // =====================================================================
        {
            id: 8,
            tpSection: "Section 3 — Entraînement par classement pairwise",
            exerciseLabel: null,
            title: "Perte pairwise, train_ranker et corrélation de Spearman",
            objective: "Expérimenter la perte pairwise -log(sigmoid(s_i - s_j)), compléter train_ranker et lancer un entraînement réel en JS sur le jeu toy.",
            conceptBox: `
                <p>L'entraînement pairwise pénalise le modèle dès que <code>y[i] &gt; y[j]</code> mais que <code>s[i] &lt;= s[j]</code> grâce à la perte : <code>-log(sigmoid(s_i - s_j))</code>.</p>
                <p>En bonus pédagogique (absent du notebook), nous calculons la <strong>corrélation de rang de Spearman</strong> réelle entre les scores appris et la cible <code>y</code>.</p>
            `,
            svgUnlock: ["node-query"],
            codeCumulative: `def train_ranker(G, qtopics, epochs=100, lr=2e-3, pairs_per_epoch=1024):
    nodes, X, names = make_features(G, qtopics, normalize=True)
    y = simple_target(G, nodes, X, names)
    # ... conversion pyg_from_nx, Adam, générateur pré-tiré SEED ...
    mask = (d.y[idx] > d.y[jdx])
    if mask.any():
        loss = -torch.log(torch.sigmoid(s[idx[mask]] - s[jdx[mask]])).mean()
        loss.backward()
        opt.step()`,
            tasks: [
                {
                    id: "8A",
                    title: "Mini-labo : comprendre la perte pairwise -log(sigmoid(s_i - s_j))",
                    type: "pairwise-lab",
                    prompt: "Ajustez s_i et s_j pour voir comment la perte récompense s_i > s_j et pénalise l'inversion s_i <= s_j.",
                    data: { mode: "loss-sliders" },
                    hints: ["Faites passer s_i au-dessus de s_j puis en dessous pour observer la chute/hausse de la perte."],
                    explanation: "Plus l'écart positif s_i - s_j grandit, plus sigmoid -> 1 et donc -log(sigmoid) -> 0."
                },
                {
                    id: "8B",
                    title: "Compléter le cœur de train_ranker",
                    type: "fill-code",
                    prompt: "Complétez les 4 lignes clés de la boucle d'entraînement pairwise (cellule 28).",
                    data: {
                        template: `g = torch.{{b1}}(device="cpu").manual_seed(SEED)
mask = (d.y[idx] {{b2}} d.y[jdx])
if mask.any():
    loss = -torch.log(torch.{{b3}}(s[idx[mask]] - s[jdx[mask]])).mean()
    loss.{{b4}}()
    opt.step()`,
                        blanks: [
                            { id: "b1", width: 105, placeholder: "Generator?", accepted: ["Generator"] },
                            { id: "b2", width: 45, placeholder: ">", accepted: [">"] },
                            { id: "b3", width: 90, placeholder: "sigmoid?", accepted: ["sigmoid"] },
                            { id: "b4", width: 95, placeholder: "backward?", accepted: ["backward"] }
                        ],
                        simOutput: "Boucle train_ranker prête avec générateur déterministe."
                    },
                    hints: [
                        "torch.Generator(device='cpu').manual_seed(SEED) fige les paires pré-tirées.",
                        "On ne retient que les paires où d.y[idx] > d.y[jdx], puis loss.backward()."
                    ],
                    explanation: "Le masque ne conserve que les paires ordonnées y_i > y_j pour apprendre un classement relatif."
                },
                {
                    id: "8C",
                    title: "Entraîner réellement InfluenceGCN(hid=8) sur le jeu toy",
                    type: "pairwise-lab",
                    prompt: "Lancez l'entraînement pairwise réel en JavaScript (45 époques, graine 42) et observez la courbe de perte et le Spearman final.",
                    data: { mode: "train-js" },
                    hints: ["Cliquez sur « ▶ Entraîner réellement InfluenceGCN » pour exécuter la descente de gradient Adam."],
                    explanation: "La perte décroît nettement (~0.70 → ~0.19) et le modèle atteint un Spearman > 0.90 sur le mini-réseau."
                }
            ],
            takeaway: [
                "La perte pairwise -log(sigmoid(s_i - s_j)) sur mask=(y_i > y_j) optimise directement l'ordre de classement relatif.",
                "L'utilisation de torch.Generator(seed=42) assure le tirage reproductible des paires à chaque époque."
            ]
        },

        // =====================================================================
        // ÉTAPE 9 : RÉCUPÉRATION DE GRAPHE
        // =====================================================================
        {
            id: 9,
            tpSection: "Section 3 — Récupération de graphe pour une requête",
            exerciseLabel: null,
            title: "link_entities et graph_retrieve (expansion à k sauts)",
            objective: "Implémenter la détection de thèmes par sous-chaîne et l'expansion bidirectionnelle à k sauts avec troncature top_n.",
            conceptBox: `
                <p><strong>Trois points subtils à connaître (cellules 31–32) :</strong></p>
                <ol style="margin:4px 0 0 18px;font-size:0.84rem">
                    <li><code>link_entities</code> teste par <strong>sous-chaîne</strong> : <code>"tv show"</code> (avec espace) ne matche pas <code>"tv_show"</code> !</li>
                    <li>Si rien ne correspond, <code>link_entities</code> bascule <strong>silencieusement</strong> sur <code>["politician", "company", "tv_show"]</code> (et <code>graph_retrieve</code> utilise les 200 premiers nœuds en repli ; 20 ici).</li>
                    <li><code>sorted(list(S))[:top_n]</code> tronque par <strong>ordre alphabétique des identifiants</strong> (<code>top_n=40</code> ici au lieu de <code>800</code> sur MUSAE).</li>
                </ol>
            `,
            svgUnlock: ["node-query", "node-plan", "node-retrieve"],
            codeCumulative: `def link_entities(q: str):
    q = (q or "").lower()
    cand = ["politician", "company", "tv_show", "news", "brand", "community", "sports", "music"]
    topics = [t for t in cand if t in q] or ["politician", "company", "tv_show"]
    return {"topics": topics}

def graph_retrieve(G, ents, k=2, top_n=800):
    topics = ents.get("topics", [])
    seeds = [n for n, d in G.nodes(data=True) if set(d.get("topics", [])) & set(topics)] or list(G)[:200]
    S = set()
    for s in seeds[:100]:
        S.add(s)
        fringe = {s}
        for _ in range(k):
            nxt = set()
            for u in list(fringe):
                nxt |= set(G.successors(u))
                nxt |= set(G.predecessors(u))
            S |= nxt
            fringe = nxt
    return G.subgraph(sorted(list(S))[:top_n]).copy()`,
            tasks: [
                {
                    id: "9A",
                    title: "Compléter link_entities et graph_retrieve",
                    type: "fill-code",
                    prompt: "Complétez les thèmes par défaut, l'expansion bidirectionnelle et la troncature (cellules 31–32).",
                    data: {
                        template: `topics = [t for t in cand if t in q] or {{b1}}

for u in list(fringe):
    nxt |= set(G.{{b2}}(u))
    nxt |= set(G.{{b3}}(u))
return G.subgraph({{b4}}(list(S))[:top_n]).copy()`,
                        blanks: [
                            { id: "b1", width: 235, placeholder: '["politician", ...]', accepted: ['["politician", "company", "tv_show"]', "['politician', 'company', 'tv_show']"] },
                            { id: "b2", width: 100, placeholder: "successors?", accepted: ["successors"] },
                            { id: "b3", width: 115, placeholder: "predecessors?", accepted: ["predecessors"] },
                            { id: "b4", width: 70, placeholder: "sorted?", accepted: ["sorted"] }
                        ],
                        simOutput: "Récupération prête : germes -> k sauts (successeurs ∪ prédécesseurs) -> sorted[:top_n]."
                    },
                    hints: [
                        "Repli par défaut : [\"politician\", \"company\", \"tv_show\"].",
                        "L'expansion suit à la fois G.successors(u) et G.predecessors(u), puis tronque via sorted(list(S))[:top_n]."
                    ],
                    explanation: "Suivre successeurs ET prédécesseurs garantit d'inclure à la fois qui suit le germe et qui le germe suit."
                },
                {
                    id: "9B",
                    title: "Visualiser la récupération par sauts sur le graphe toy",
                    type: "retrieve-animator",
                    prompt: "Testez différentes requêtes (notamment « tv show » vs « tv_show ») et ajustez k (0..3) et top_n (5..40).",
                    data: {},
                    hints: ["Essayez « Chercher un tv show populaire » pour constater le repli silencieux !"],
                    explanation: "Le sous-graphe surligné à droite montre concrètement les germes (bordure ambre) et l'élargissement à k sauts."
                }
            ],
            takeaway: [
                "graph_retrieve part de germes thématiques (<= 100), s'étend à k sauts via successeurs et prédécesseurs, et tronque via sorted(S)[:top_n].",
                "link_entities repose sur une recherche de sous-chaîne : « tv show » ne matche pas « tv_show » et déclenche un repli silencieux."
            ]
        },

        // =====================================================================
        // ÉTAPE 10 : SCORING DU SOUS-GRAPHE ET SYNTHÈSE LLM
        // =====================================================================
        {
            id: 10,
            tpSection: "Section 3 — Scoring du sous-graphe & Synthèse LLM",
            exerciseLabel: null,
            title: "score_subgraph et llm_summarize (preuves & Gemini)",
            objective: "Recalculer et normaliser les features sur le sous-graphe extrait, formater les lignes de preuve et appeler Gemini de façon déterministe.",
            conceptBox: `
                <p><strong>Pourquoi renormaliser dans <code>score_subgraph</code> ?</strong> Les échelles locales du sous-graphe (PageRank relatif, degrés locaux) diffèrent du graphe complet de 22 000 nœuds.</p>
                <p>Note : le code du notebook passe <code>model</code> en paramètre de <code>score_subgraph</code> mais appelle en interne la variable globale <code>trained_model</code>. La synthèse ci-dessous utilise un gabarit simulé rempli avec les <strong>vraies métriques calculées</strong>.</p>
            `,
            svgUnlock: ["node-query", "node-plan", "node-retrieve", "node-score", "node-synth"],
            codeCumulative: `def score_subgraph(Gsub, qtopics, model):
    nodes, X, names = make_features(Gsub, qtopics, normalize=True)
    # ... conversion PyG -> with torch.no_grad(): trained_model(d.x, d.edge_index) ...
    return {n: float(s[n2i[n]]) for n in nodes if n in n2i}

def llm_summarize(query, topk, Gsub):
    # formatte "node=... | score=... | in=... out=... | topics=... | posts_30d=..."
    resp = client.models.generate_content(
        model=GEMINI_MODEL,
        contents=prompt,
        config=types.GenerateContentConfig(
            system_instruction=system_instruction,
            temperature=0.0, top_p=1.0, max_output_tokens=500,
        ),
    )
    return resp.text.strip()`,
            tasks: [
                {
                    id: "10A",
                    title: "Compléter score_subgraph et l'appel client.models.generate_content",
                    type: "fill-code",
                    prompt: "Complétez les 4 trous correspondant aux cellules 33 & 35.",
                    data: {
                        template: `def score_subgraph(Gsub, qtopics, model):
    nodes, X, names = {{b1}}(Gsub, qtopics, normalize=True)
    ...
    resp = client.models.generate_content(
        model=GEMINI_MODEL, contents=prompt,
        config=types.{{b2}}(
            system_instruction=system_instruction,
            temperature={{b3}}, top_p=1.0, max_output_tokens={{b4}},
        ),
    )`,
                        blanks: [
                            { id: "b1", width: 120, placeholder: "make_features", accepted: ["make_features"] },
                            { id: "b2", width: 185, placeholder: "GenerateContentConfig", accepted: ["GenerateContentConfig"] },
                            { id: "b3", width: 55, placeholder: "0.0?", accepted: ["0.0", "0"] },
                            { id: "b4", width: 65, placeholder: "500?", accepted: ["500"] }
                        ],
                        simOutput: "Lignes de preuve formatées et appel Gemini configuré (temperature=0.0, max_output_tokens=500)."
                    },
                    hints: [
                        "score_subgraph rappelle make_features(Gsub, qtopics, normalize=True).",
                        "La configuration GenAI est types.GenerateContentConfig(..., temperature=0.0, max_output_tokens=500)."
                    ],
                    explanation: "temperature=0.0 force Gemini à s'appuyer exclusivement sur les lignes de preuve structurées sans inventer de faits."
                },
                {
                    id: "10B",
                    title: "Comprendre la renormalisation et les lignes de preuve",
                    type: "qcm",
                    prompt: "Que contient chaque ligne de preuve transmise à llm_summarize ?",
                    data: {
                        options: [
                            "node, score GCN, degrés in/out dans Gsub, topics et posts_30d",
                            "Uniquement l'URL de la page Facebook et sa bio complète",
                            "Les 64 dimensions brutes de la couche cachée du GCN"
                        ],
                        correctIndex: 0
                    },
                    hints: [
                        "Consultez le format f\"{i}. node={u} | score={sc:.2f} | ...\" dans la cellule 35."
                    ],
                    explanation: "Ces indicateurs compacts et vérifiables permettent au LLM de justifier chaque influenceur en une phrase."
                }
            ],
            takeaway: [
                "score_subgraph recalcule et renormalise les 7 caractéristiques sur le sous-graphe récupéré avant l'inférence GCN.",
                "llm_summarize ancre Gemini via des lignes de preuve compactes (score, in/out, topics, posts_30d) et temperature=0.0."
            ]
        },

        // =====================================================================
        // ÉTAPE 11 : AGENT LANGGRAPH ET VISUALISATION
        // =====================================================================
        {
            id: 11,
            tpSection: "Section 3 — Agent LangGraph & plot_top3",
            exerciseLabel: null,
            title: "Orchestrer AgentState dans StateGraph et afficher plot_top3",
            objective: "Assembler StateGraph(AgentState) avec 4 nœuds linéaires (_plan, _retrieve, _score, _synthesize), comparer avec la Passerelle TP3 et visualiser plot_top3.",
            conceptBox: `
                <p><strong>Lien avec la Passerelle du TP3 :</strong> c'est la même API <code>StateGraph</code> / <code>START</code> / <code>END</code>, mais ici l'état est un <code>TypedDict(total=False)</code> personnalisé (<code>AgentState</code>, pas <code>MessagesState</code>) et le graphe est <strong>linéaire</strong> sans arête conditionnelle.</p>
            `,
            svgUnlock: ["node-query", "node-plan", "node-retrieve", "node-score", "node-synth", "node-answer"],
            codeCumulative: `class AgentState(TypedDict, total=False):
    query: str
    plan: str
    entities: Dict[str, Any]
    subgraph: nx.DiGraph
    scores: Dict[str, float]
    answer: str

graph = StateGraph(AgentState)
graph.add_node("plan", _plan)
graph.add_node("retrieve", _retrieve)
graph.add_node("score", _score)
graph.add_node("synthesize", _synthesize)
graph.add_edge(START, "plan")
graph.add_edge("plan", "retrieve")
graph.add_edge("retrieve", "score")
graph.add_edge("score", "synthesize")
graph.add_edge("synthesize", END)
app = graph.compile()`,
            tasks: [
                {
                    id: "11A",
                    title: "Compléter AgentState et l'assemblage StateGraph",
                    type: "fill-code",
                    prompt: "Complétez les 5 emplacements de la cellule 37.",
                    data: {
                        template: `class AgentState({{b1}}, total=False):
    query: str; plan: str; entities: Dict[str, Any]
    subgraph: nx.DiGraph; scores: Dict[str, float]; answer: str

graph = StateGraph(AgentState)
graph.add_node("plan", {{b2}})
graph.add_node("retrieve", _retrieve)
graph.add_node("score", _score)
graph.add_node("synthesize", _synthesize)
graph.add_edge({{b3}}, "plan")
graph.add_edge("plan", "retrieve")
graph.add_edge("retrieve", "score")
graph.add_edge("score", "synthesize")
graph.add_edge("synthesize", {{b4}})
app = graph.{{b5}}()`,
                        blanks: [
                            { id: "b1", width: 95, placeholder: "TypedDict?", accepted: ["TypedDict"] },
                            { id: "b2", width: 70, placeholder: "_plan?", accepted: ["_plan"] },
                            { id: "b3", width: 70, placeholder: "START?", accepted: ["START"] },
                            { id: "b4", width: 65, placeholder: "END?", accepted: ["END"] },
                            { id: "b5", width: 85, placeholder: "compile?", accepted: ["compile"] }
                        ],
                        simOutput: "✅ Agent LangGraph compilé."
                    },
                    hints: [
                        "AgentState hérite de TypedDict avec total=False.",
                        "Les bornes LangGraph sont START et END, et l'assemblage se termine par graph.compile()."
                    ],
                    explanation: "Chaque nœud lit l'état partagé AgentState, le met à jour puis renvoie s."
                },
                {
                    id: "11B",
                    title: "Exécuter app.invoke(...) et inspecter plot_top3",
                    type: "agent-runner",
                    prompt: "Lancez le pipeline complet sur « Trouver les influenceurs pour politician et company » pour voir l'état après chaque nœud et la vue Voisinages Top 3.",
                    data: {},
                    hints: ["Cliquez sur « ▶ Exécuter app.invoke(...) » puis observez la zone graphe à droite basculer sur les 3 centres (#E76F51)."],
                    explanation: "L'agent passe les états intermédiaires de bout en bout et affiche les voisinages à 1 saut des 3 meilleurs influenceurs."
                }
            ],
            takeaway: [
                "Contrairement à MessagesState + boucle conditionnelle du TP3, ce pipeline utilise un TypedDict personnalisé AgentState sur un flux linéaire START -> END.",
                "plot_top3 isole le voisinage à 1 saut (max 25 voisins) des 3 premiers scores pour rendre les connexions lisibles."
            ]
        },

        // =====================================================================
        // ÉTAPE 12 : EXERCICE 1 — ADAPTER LA RÉCUPÉRATION À UN NOUVEAU THÈME
        // =====================================================================
        {
            id: 12,
            tpSection: "Section 4 — Exercices d'application",
            exerciseLabel: "Exercice 1",
            title: "Étendre link_entities à education, health et technology",
            objective: "Ajouter au moins trois nouveaux thèmes dans cand (dont education, health, technology) et valider le sous-graphe pour education.",
            conceptBox: `
                <p><strong>Adaptation d'échelle :</strong> sur le jeu MUSAE réel (22 000 pages), l'Exercice 1 exige <code>&gt;= 50</code> nœuds ; sur notre mini-réseau pédagogique de 60 pages, le critère est adapté à <code>&gt;= 15</code> nœuds.</p>
                <div class="security-note">
                    ⚠️ <strong>Piège silencieux :</strong> même si vous tapez un thème inexistant, le repli de <code>link_entities</code> renvoie quand même un sous-graphe non vide ! Nous vérifions donc aussi que les germes correspondent réellement à <code>education</code>.
                </div>
            `,
            svgUnlock: ["node-query", "node-plan", "node-retrieve", "node-score", "node-synth", "node-answer"],
            codeCumulative: `# Exercice 1 : extension de link_entities
def link_entities(q: str):
    q = (q or "").lower()
    cand = [
        "politician", "company", "tv_show", "news", "brand",
        "community", "sports", "music",
        "education", "health", "technology",
    ]
    topics = [t for t in cand if t in q] or ["politician", "company", "tv_show"]
    return {"topics": topics}`,
            tasks: [
                {
                    id: "12A",
                    title: "Étendre la liste cand et vérifier la requête education",
                    type: "ex1-tester",
                    prompt: "Complétez la liste cand ci-dessous avec au moins 3 nouveaux thèmes (dont education, health, technology) puis cliquez sur Tester & Valider.",
                    data: {},
                    hints: [
                        "Ajoutez « education, health, technology » à la suite de la liste séparée par des virgules.",
                        "Sur le mini-réseau, education génère 12 germes directs et un sous-graphe de 40 nœuds (>= 15)."
                    ],
                    explanation: "Le thème education est désormais reconnu nativement sans modifier graph_retrieve, score_subgraph ni LangGraph !"
                }
            ],
            takeaway: [
                "Étendre cand dans link_entities adapte immédiatement le pipeline à de nouveaux domaines sans toucher aux nœuds suivants.",
                "Il faut vérifier la correspondance directe des germes pour ne pas se laisser tromper par le repli silencieux."
            ]
        },

        // =====================================================================
        // ÉTAPE 13 : EXERCICE 2 — VALIDATE, MODE DÉBOGAGE ET BILAN
        // =====================================================================
        {
            id: 13,
            tpSection: "Section 4 & 5 — Exercice 2, Mode Débogage & Bilan",
            exerciseLabel: "Exercice 2",
            title: "Nœud validate (< 3 nœuds), Mode Débogage et Synthèse",
            objective: "Insérer _validate entre score et synthesize (ValueError si < 3 nœuds), provoquer l'erreur via curseurs et diagnostiquer 4 scénarios cassés.",
            conceptBox: `
                <p>L'Exercice 2 ajoute un garde-fou <code>_validate</code> entre <code>score</code> et <code>synthesize</code> : si <code>s["subgraph"].number_of_nodes() &lt; 3</code>, une <code>ValueError</code> stoppe le graphe avant d'appeler le LLM.</p>
                <p><strong>Attention :</strong> dans la solution du notebook, la requête <code>"xyz_absent"</code> seule ne lève pas cette erreur à cause du repli silencieux de <code>link_entities</code> !</p>
            `,
            svgUnlock: ["node-query", "node-plan", "node-retrieve", "node-score", "node-validate", "node-synth", "node-answer"],
            codeCumulative: `# Exercice 2 : ajout du nœud validate entre score et synthesize
def _validate(s: AgentState) -> AgentState:
    n = s["subgraph"].number_of_nodes()
    if n < 3:
        raise ValueError(f"Sous-graphe trop petit pour la synthèse : {n} nœuds (< 3).")
    return s

graph_v2 = StateGraph(AgentState)
graph_v2.add_node("plan", _plan)
graph_v2.add_node("retrieve", _retrieve)
graph_v2.add_node("score", _score)
graph_v2.add_node("validate", _validate)
graph_v2.add_node("synthesize", _synthesize)
graph_v2.add_edge(START, "plan")
graph_v2.add_edge("plan", "retrieve")
graph_v2.add_edge("retrieve", "score")
graph_v2.add_edge("score", "validate")
graph_v2.add_edge("validate", "synthesize")
graph_v2.add_edge("synthesize", END)
app_v2 = graph_v2.compile()`,
            tasks: [
                {
                    id: "13A",
                    title: "Compléter _validate et le câblage graph_v2",
                    type: "fill-code",
                    prompt: "Complétez les 4 trous de la solution de l'Exercice 2 (cellule 48).",
                    data: {
                        template: `def _validate(s: AgentState) -> AgentState:
    n = s["subgraph"].number_of_nodes()
    if n < {{b1}}:
        raise {{b2}}(f"Sous-graphe trop petit : {n} (< 3)")
    return s

graph_v2.add_edge("score", "{{b3}}")
graph_v2.add_edge("validate", "{{b4}}")`,
                        blanks: [
                            { id: "b1", width: 45, placeholder: "3?", accepted: ["3"] },
                            { id: "b2", width: 105, placeholder: "ValueError?", accepted: ["ValueError"] },
                            { id: "b3", width: 85, placeholder: "validate?", accepted: ["validate"] },
                            { id: "b4", width: 100, placeholder: "synthesize?", accepted: ["synthesize"] }
                        ],
                        simOutput: "app_v2 compilé avec validate placé entre score et synthesize."
                    },
                    hints: [
                        "Le seuil de l'Exercice 2 reste inchangé : n < 3 lève ValueError.",
                        "L'ordre exact des arêtes est score -> validate -> synthesize."
                    ],
                    explanation: "Le nœud validate intercepte les sous-graphes insuffisants avant la synthèse LLM."
                },
                {
                    id: "13B",
                    title: "Provoquer la ValueError en réduisant k et top_n",
                    type: "validate-sliders",
                    prompt: "Ajustez k et top_n (< 3) pour observer _validate lever ValueError avant d'atteindre synthesize.",
                    data: {},
                    hints: ["Laissez top_n à 1 ou 2 (< 3) puis validez."],
                    explanation: "Le garde-fou empêche bien le LLM de générer une réponse sans données suffisantes."
                },
                {
                    id: "13C",
                    title: "MODE DÉBOGAGE : identifier la ligne fautive et corriger 4 cas cassés",
                    type: "debug-click",
                    prompt: "Pour chacun des 4 scénarios ci-dessous, cliquez sur la ligne responsable du bug puis choisissez la bonne correction.",
                    data: {
                        cases: [
                            {
                                id: "dbg_a",
                                title: "Scénario A — État non transmis par un nœud LangGraph",
                                lines: [
                                    "def _score(s: AgentState) -> AgentState:",
                                    "    q = s.get('entities', {}).get('topics', [])",
                                    "    s['scores'] = score_subgraph(s['subgraph'], q, model=trained_model)",
                                    "    # fin de fonction sans return"
                                ],
                                faultyLineIndex: 3,
                                fixes: [
                                    "Ajouter `return s` à la fin de `_score` pour renvoyer l'état mis à jour à LangGraph",
                                    "Remplacer StateGraph(AgentState) par StateGraph(str)"
                                ],
                                correctFixIndex: 0
                            },
                            {
                                id: "dbg_b",
                                title: "Scénario B — Erreur levée trop tard après appel LLM",
                                lines: [
                                    "graph_v2.add_edge('score', 'synthesize')",
                                    "graph_v2.add_edge('synthesize', 'validate')",
                                    "graph_v2.add_edge('validate', END)"
                                ],
                                faultyLineIndex: 1,
                                fixes: [
                                    "Inverser les arêtes pour placer `validate` AVANT `synthesize` (score -> validate -> synthesize -> END)",
                                    "Supprimer le nœud `score` pour accélérer l'agent"
                                ],
                                correctFixIndex: 0
                            },
                            {
                                id: "dbg_c",
                                title: "Scénario C — Plus aucun germe trouvé (repli silencieux permanent)",
                                lines: [
                                    "df_users = pd.read_csv(USERS_CSV)",
                                    "# Oubli d'appliquer _topics_field : les topics restent 'Education | News' en majuscules",
                                    "G, users_df = build_graph(df_users, df_edges)"
                                ],
                                faultyLineIndex: 1,
                                fixes: [
                                    "Appliquer `df_users['topics'] = df_users['topics'].apply(_topics_field)` avant build_graph",
                                    "Passer qtopics en majuscules dans score_subgraph uniquement"
                                ],
                                correctFixIndex: 0
                            },
                            {
                                id: "dbg_d",
                                title: "Scénario D — Le test « xyz_absent » de l'Exercice 2 ne déclenche pas ValueError",
                                lines: [
                                    "app_v2.invoke({'query': 'Trouver les influenceurs pour xyz_absent'})",
                                    "# link_entities bascule sur ['politician','company','tv_show'] -> 40 nœuds !",
                                    "except ValueError as e: print('Erreur attendue:', e)"
                                ],
                                faultyLineIndex: 1,
                                fixes: [
                                    "Réduire k/top_n (< 3) ou supprimer le repli par défaut dans link_entities pour forcer 0 germe et faire échouer le sous-graphe",
                                    "Augmenter top_n à 2000 pour obtenir plus de nœuds"
                                ],
                                correctFixIndex: 0
                            }
                        ]
                    },
                    hints: [
                        "Cas A : sans `return s`, LangGraph ne reçoit pas l'état ; Cas B : `validate` doit précéder `synthesize`.",
                        "Cas C : `_topics_field` normalise les formats et la casse ; Cas D : le repli silencieux produit un grand sous-graphe malgré 'xyz_absent'."
                    ],
                    explanation: "Tous les 4 pièges classiques de ce notebook (état manquant, ordre d'arête, normalisation topics, repli silencieux) sont maîtrisés !"
                }
            ],
            takeaway: [
                "Placer validate entre score et synthesize protège le LLM contre les sous-graphes trop petits (< 3 nœuds).",
                "Le Mode Débogage montre l'importance des retours d'état (return s), de la normalisation _topics_field et des replis explicites."
            ]
        }
    ]
};
