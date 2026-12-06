# TP4 : Assistant de Rédaction Transparent (MCP & LangGraph)

Application web statique sans build ni appel réseau, fidèle au notebook [`TP4_mcp_langgraph_usecase.ipynb`](../../teacher-dashboard/TP4_mcp_langgraph_usecase.ipynb).

## Architecture

- [`index.html`](index.html) : Squelette 3 zones (Feuille de route 12 étapes, Espace de travail, Assistant en construction + 2 onglets `writing_server.py` et `Notebook`).
- [`style.css`](style.css) : Design system partagé avec TP3 (thème clair/sombre, navigation clavier, contrastes).
- [`tools.js`](tools.js) : Port JavaScript **déterministe et exact** des 5 outils MCP de `writing_server.py` (`word_count`, `readability_score`, `find_weak_words`, `find_long_sentences`, `find_repeated_words`).
- [`steps.js`](steps.js) : Données pédagogiques des 12 étapes conformes aux 7 sections et 2 exercices du notebook.
- [`app.js`](app.js) : Moteur d'exercices interactifs (QCM, association, drag & drop + alternative clavier, code à trous, simulation ReAct, banc d'essai réel `tools-lab`) + sauvegarde `localStorage` et pont `postMessage` vers EdTech.
- [`tests/test_tools_parity.py`](tests/test_tools_parity.py) : Vérification automatique de parité bit-à-bit entre les fonctions Python extraites du notebook et `tools.js`.

## Points notables du notebook documentés

1. **`"a lot"` dans `WEAK_WORDS`** : dans le notebook (`cellule 25`), `"a lot"` figure dans l'ensemble `WEAK_WORDS`, mais la regex `re.findall(r"\b\w+\b", text.lower())` découpe le texte en mots isolés (`"a"`, `"lot"`). Par fidélité, `tools.js` reproduit ce comportement exact.
2. **Calibration anglaise de Flesch** : `_count_syllables` retire le `"e"` muet final et `readability_score` cible les textes anglais du TP (`draft`, `academic_text`).
3. **Adaptation `langchain-mcp-adapters >= 0.1.0`** : `MultiServerMCPClient({...})` s'instancie directement suivi de `await mcp_client.get_tools()`, sans gestionnaire `async with`. En environnement Jupyter/Colab (`cellule 30`), `errlog = open(os.devnull, "w")` contourne l'absence de `fileno()`.

## Lancer les tests de parité Python vs JS

```bash
python student-frontend/tp4-mcp-builder/tests/test_tools_parity.py
```
