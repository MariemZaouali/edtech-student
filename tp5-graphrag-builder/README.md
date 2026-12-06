# TP5 : Graph-RAG Agentique sur Réseaux Sociaux

Application web statique sans build ni clé API, conforme au notebook [`TP5 Agentic applied to GraphRAG for social network usecase.ipynb`](../../teacher-dashboard/TP5%20Agentic%20applied%20to%20GraphRAG%20for%20social%20network%20usecase.ipynb).

## Ouvrir l'activité et modifier une étape

- **Ouvrir localement** : servez `student-frontend/` (ex. `python -m http.server 8080` puis ouvrez `/tp5-graphrag-builder/index.html`) ou lancez-la depuis la carte **TP5 : Graph-RAG Agentique** du portail étudiant.
- **Ajouter / modifier une étape** : éditez uniquement [`steps.js`](steps.js) (`window.TP5_DATA.steps`) ; la navigation et le rendu de [`app.js`](app.js) s'adaptent automatiquement.
- **Lancer les tests de `graph.js` vs `networkx`** :
  ```bash
  python student-frontend/tp5-graphrag-builder/tests/test_graph_parity.py
  ```

## Stack & versions de référence du notebook

- `torch==2.8.0+cpu`, `torch_geometric==2.6.1`, `networkx`, `pandas`, `langgraph`, `google-genai` (`gemini-3-flash-preview`), `SEED = 42`.
- Conformité `GCNConv` vérifiée : `add_self_loops=False` sur les deux couches avec `add_self_loops` dans `forward`, `flow="source_to_target"` (normalisation symétrique $\text{deg}^{-1/2}[u] \cdot \text{deg}^{-1/2}[v]$ utilisant le degré entrant + boucle propre). Dans le navigateur, `InfluenceGCN(in_dim=7, hid=8)` est **réellement entraîné en JavaScript** par descente Adam pairwise (graine 42).

## Anomalies et particularités relevées dans le notebook (documentées sans modifier le code de référence)

1. **`score_subgraph` ignore son paramètre `model`** (cellule 33) : la fonction accepte `model` en signature mais appelle directement la variable globale `trained_model`.
2. **`graph_retrieve` tronque par ordre alphabétique** (cellule 32) : `sorted(list(S))[:top_n]` coupe selon le nom lexicographique des identifiants plutôt que par score ou degré.
3. **`simple_target` divise sur des valeurs normalisées** (cellule 24) : le ratio `deg_in / (1 + max(1.0, deg_out))` est calculé après normalisation Z-score de `deg_in` et `deg_out`.
4. **Changement de domaine de normalisation** : `make_features` normalise sur le graphe complet à l'entraînement (cellule 28) et sur le sous-graphe `Gsub` à l'inférence (cellule 33).
5. **Repli silencieux de l'Exercice 2 avec `"xyz_absent"`** (cellule 48) : `link_entities` bascule sur `["politician", "company", "tv_show"]` lorsqu'aucun thème ne correspond ; la requête `"xyz_absent"` ne déclenche donc pas la `ValueError` (< 3 nœuds) sans réduire `k`/`top_n` ou supprimer le repli.
6. **Aucune métrique d'évaluation d'entraînement** dans le notebook : l'activité ajoute la corrélation de rang de **Spearman** entre scores du GCN et `simple_target`.
7. **`max_output_tokens=500`** (cellule 35) : peut tronquer la réponse d'un modèle à raisonnement (*thinking model*) si des jetons de réflexion consomment ce budget.
