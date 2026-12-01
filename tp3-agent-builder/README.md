# TP3 : Prompt Engineering & Agent ReAct Gemini (Activité Interactive)

Application web statique sans build ni backend accompagnant le notebook `TP3_Prompt_Engineering_Gemini.ipynb`.

## 1. Ouvrir l'activité

- **Mode autonome** : ouvrez directement `student-frontend/tp3-agent-builder/index.html` dans n'importe quel navigateur moderne (aucune clé API ni appel réseau requis ; toutes les sorties Gemini et Open-Meteo sont simulées).
- **Via la plateforme EdTech** : sélectionnez l'exercice **« TP3 : Agent ReAct Gemini »** dans la matière `GenAI` de l'interface étudiant. La progression et la note indicative sont automatiquement synchronisées vers Supabase.

## 2. Ajouter ou modifier une étape dans `steps.js`

Toutes les étapes se trouvent dans le tableau `window.TP3_DATA.steps` du fichier `steps.js` :

1. Ajoutez un objet avec `id`, `tpPart`, `title`, `objective`, `conceptBox`, `codeCumulative`, `svgUnlock`, `tasks` et `takeaway`.
2. Types d'exercices pris en charge dans `tasks` :
   - `fill-code` (`template`, `blanks`, `simOutput`)
   - `match-pairs` (`pairs`)
   - `order-items` (`items`, `correctOrder`)
   - `drag-buckets` (`buckets`, `items`)
   - `qcm` (`options`, `correctIndex`)
   - `checklist-prompt` (`defaultText`, `checks`)
   - `console-sim` (`codePreview`, `simOutput`, `followUpQuestion`, `options`, `correctOption`)
   - `debug-click` (`cases`)

## 3. Points de vigilance LangGraph (v1.2.x)

- `StateGraph`, `MessagesState`, `START`, `END` (`langgraph.graph`) et `ToolNode`, `tools_condition` (`langgraph.prebuilt`) sont conformes au code de référence.
- Dans `create_react_agent` (`langgraph.prebuilt`), l'ancien paramètre `state_modifier` du notebook a été remplacé par **`prompt`** dans les versions récentes de LangGraph (l'activité accepte les deux écritures `prompt` et `state_modifier` comme valides).
- Le modèle de référence utilisé dans la Partie 0 du notebook est `gemini-3.6-flash` (pour lequel `temperature` est ignorée par l'API, avertissement attendu).
