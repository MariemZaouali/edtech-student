"""
Test de parité Python (vrai serveur MCP extrait du notebook) vs JavaScript (tools.js).
Exécute les fonctions exactes de TP4_mcp_langgraph_usecase.ipynb sur 3 textes de référence
(brouillon d'entreprise, texte académique de l'exercice 2, texte court avec répétitions et accents)
et vérifie que tools.js renvoie exactement les mêmes résultats.
"""

import json
import pathlib
import re
import subprocess
import sys
import types


ROOT = pathlib.Path(__file__).resolve().parents[3]
NB_PATH = ROOT / "teacher-dashboard" / "TP4_mcp_langgraph_usecase.ipynb"
TOOLS_JS_PATH = pathlib.Path(__file__).resolve().parents[1] / "tools.js"


def load_python_server_from_notebook():
    nb = json.loads(NB_PATH.read_text(encoding="utf-8"))
    cell25 = "".join(nb["cells"][25]["source"])
    cell44 = "".join(nb["cells"][44]["source"])

    # Retirer %%writefile writing_server.py et le bloc if __name__ == "__main__":
    lines = [ln for ln in cell25.splitlines() if not ln.strip().startswith("%%writefile")]
    base_code = "\n".join(lines).split('if __name__ == "__main__":')[0]

    # Extraire le code solution de l'Exercice 1 depuis la cellule 44
    m = re.search(r"```python\n(.*?)```", cell44, re.S)
    assert m, "Bloc python Exercice 1 introuvable dans la cellule 44"
    ex1_code = m.group(1)

    # Stub léger de mcp.server.fastmcp pour exécuter les fonctions pures sans dépendance réseau/stdio
    mcp_mod = types.ModuleType("mcp")
    mcp_srv = types.ModuleType("mcp.server")
    mcp_fast = types.ModuleType("mcp.server.fastmcp")

    class DummyFastMCP:
        def __init__(self, name):
            self.name = name

        def tool(self):
            def decorator(fn):
                return fn
            return decorator

        def run(self, transport="stdio"):
            pass

    mcp_fast.FastMCP = DummyFastMCP
    sys.modules["mcp"] = mcp_mod
    sys.modules["mcp.server"] = mcp_srv
    sys.modules["mcp.server.fastmcp"] = mcp_fast

    ns = {}
    exec(base_code + "\n" + ex1_code, ns)
    return ns


TEST_TEXTS = {
    "draft_cell_36": (
        "The thing is, our quarterly results were really quite good, and basically "
        "we exceeded our targets in just about every single category that we had set "
        "out at the beginning of the year, which is something that we are very proud "
        "of as a company because it really demonstrates our commitment to operational "
        "excellence and our ability to execute. We just want to thank our team for "
        "their hard work."
    ),
    "academic_cell_46": (
        "The implementation of large language models in production environments "
        "necessitates careful consideration of latency, cost, and quality tradeoffs, "
        "and practitioners must therefore systematically evaluate model selection "
        "in light of the specific requirements of the deployment context."
    ),
    "short_with_repeats_and_unicode": (
        "Café! Our team reviewed the model latency, model cost, and model quality. "
        "It is very simple and a lot better now."
    ),
}


def run_js_tools(texts: dict) -> dict:
    script = f"""
const tools = require({json.dumps(str(TOOLS_JS_PATH))});
const texts = {json.dumps(texts, ensure_ascii=False)};
const out = {{}};
for (const [k, txt] of Object.entries(texts)) {{
    out[k] = {{
        word_count: tools.word_count(txt),
        readability_score: tools.readability_score(txt),
        find_weak_words: tools.find_weak_words(txt),
        find_long_sentences: tools.find_long_sentences(txt),
        find_repeated_words: tools.find_repeated_words(txt),
    }};
}}
console.log(JSON.stringify(out));
"""
    res = subprocess.run(
        ["node", "-e", script],
        capture_output=True,
        text=True,
        encoding="utf-8",
        check=True,
    )
    return json.loads(res.stdout)


def main():
    ns = load_python_server_from_notebook()
    js_results = run_js_tools(TEST_TEXTS)

    for key, text in TEST_TEXTS.items():
        py_res = {
            "word_count": ns["word_count"](text),
            "readability_score": ns["readability_score"](text),
            "find_weak_words": ns["find_weak_words"](text),
            "find_long_sentences": ns["find_long_sentences"](text),
            "find_repeated_words": ns["find_repeated_words"](text),
        }
        js_res = js_results[key]
        assert py_res == js_res, (
            f"ÉCART DÉTECTÉ pour {key}:\nPYTHON={json.dumps(py_res, ensure_ascii=False, indent=2)}"
            f"\nJS={json.dumps(js_res, ensure_ascii=False, indent=2)}"
        )
        print(f"[OK] {key} -> word_count={py_res['word_count']['words']} mots, "
              f"Flesch={py_res['readability_score']['score']}, "
              f"weak={py_res['find_weak_words']['count']}, "
              f"long={py_res['find_long_sentences']['count']}, "
              f"repeated={py_res['find_repeated_words']['count']}")

    print("PARITE_PYTHON_JS_100%_VALIDEE")


if __name__ == "__main__":
    main()
