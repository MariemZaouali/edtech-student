/**
 * DONNÉES PÉDAGOGIQUES DES 12 ÉTAPES — TP4 ASSISTANT DE RÉDACTION MCP & LANGGRAPH
 * Conforme au notebook TP4_mcp_langgraph_usecase.ipynb (Sections 1 à 7).
 * Chaque étape peut être modifiée ou étendue ici sans toucher au moteur dans app.js.
 */

window.TP4_DATA = {
    sampleTexts: {
        draft:
            "The thing is, our quarterly results were really quite good, and basically " +
            "we exceeded our targets in just about every single category that we had set " +
            "out at the beginning of the year, which is something that we are very proud " +
            "of as a company because it really demonstrates our commitment to operational " +
            "excellence and our ability to execute. We just want to thank our team for " +
            "their hard work.",
        academic:
            "The implementation of large language models in production environments " +
            "necessitates careful consideration of latency, cost, and quality tradeoffs, " +
            "and practitioners must therefore systematically evaluate model selection " +
            "in light of the specific requirements of the deployment context.",
        repeatedDemo:
            "Our engineering team reviewed the model latency, model cost, and model quality " +
            "before releasing the assistant. The assistant checks clarity and helps writers improve structure."
    },

    summaryRows: [
        { concept: "Model Context Protocol", role: "Construit un serveur connectable par tout client MCP (« USB-C des outils IA »)" },
        { concept: "Serveur FastMCP", role: "Utilisé @mcp.tool() pour transformer des fonctions Python en outils" },
        { concept: "Transport stdio", role: "Lancé le serveur en sous-processus et communiqué en stdin/stdout" },
        { concept: "Adaptateurs client MCP", role: "Converti les outils MCP en objets LangChain Tool via langchain-mcp-adapters" },
        { concept: "Pattern ReAct", role: "Utilisé create_react_agent pour une boucle raisonnement + outils" },
        { concept: "Prompting outillé", role: "Rédigé des prompts système qui forcent l'agent à citer les mesures" },
        { concept: "Extension & adaptation", role: "Ajouté un outil (find_repeated_words) et créé un agent spécialisé style blog" }
    ],

    steps: [
        // =====================================================================
        // ÉTAPE 1 : VUE D'ENSEMBLE, DICTIONNAIRE ET ARCHITECTURE MCP
        // =====================================================================
        {
            id: 1,
            tpSection: "Sections 1, 3 & 4 — Vue d'ensemble & Architecture",
            exerciseLabel: null,
            title: "Vue d'ensemble et architecture MCP + LangGraph",
            objective: "Comprendre le défi de la plateforme « Drafted » : remplacer une réécriture opaque par des outils déterministes exposés via MCP et orchestrés par LangGraph.",
            conceptBox: `
                <p><strong>Problème posé par « Drafted » :</strong> au lieu de demander à un LLM de réécrire un texte à l'aveugle, on lui fournit une boîte à outils de mesures <strong>déterministes et inspectables</strong>.</p>
                <pre class="mini-arch-pre">[ Agent LangGraph ]  &lt;--&gt;  [ Client MCP ]  &lt;--&gt;  [ Serveur MCP (FastMCP) ]
   (cerveau LLM)          (langchain-mcp-          (outils de rédaction)
                           adapters)</pre>
                <div class="security-note">
                    🧪 <strong>Simulation transparente :</strong> le raisonnement Gemini 3 Flash Preview est simulé localement (0 clé API, 0 appel réseau), mais <strong>tous les calculs d'outils</strong> (<code>word_count</code>, <code>readability_score</code>, etc.) sont exécutés en direct par <code>tools.js</code>, fidèle à <code>writing_server.py</code>.
                </div>
            `,
            svgUnlock: ["box-agent", "box-client", "box-server"],
            serverCode: "",
            notebookCode: `# Vue d'ensemble TP4 : Assistant de rédaction MCP + LangGraph
# L'agent raisonne -> Le client parle MCP -> Le serveur exécute les outils Python.`,
            tasks: [
                {
                    id: "1A",
                    title: "Associer chaque composant à son rôle",
                    type: "match-pairs",
                    prompt: "Reliez chacun des 3 maillons de l'architecture du TP à sa responsabilité exacte.",
                    data: {
                        pairs: [
                            { left: "Agent LangGraph (cerveau LLM)", right: "L'agent raisonne : décide quels outils appeler et interprète les mesures" },
                            { left: "Client MCP (langchain-mcp-adapters)", right: "Le client parle MCP : lance le sous-processus et convertit les outils MCP" },
                            { left: "Serveur MCP (FastMCP)", right: "Le serveur exécute les outils Python déterministes et renvoie les résultats" }
                        ]
                    },
                    hints: [
                        "Retenez la phrase clé du notebook : « L'agent raisonne. Le client parle MCP. Le serveur exécute les outils. »",
                        "langchain-mcp-adapters sert de passerelle entre le protocole MCP et les objets Tool LangChain.",
                        "FastMCP héberge et exécute les fonctions décorées @mcp.tool()."
                    ],
                    explanation: "L'architecture découple le raisonnement (Agent LangGraph), le transport/protocole (Client MCP) et l'exécution pure (Serveur FastMCP)."
                },
                {
                    id: "1B",
                    title: "Maîtriser le dictionnaire de mots-clés (8 termes)",
                    type: "match-pairs",
                    prompt: "Associez chacun des 8 termes du lexique du notebook à sa définition.",
                    data: {
                        pairs: [
                            { left: "MCP", right: "Standard ouvert d'Anthropic pour connecter des apps IA à des outils (« USB-C des outils IA »)" },
                            { left: "Serveur MCP", right: "Programme qui expose des outils, ressources ou prompts découverts sans code spécifique" },
                            { left: "Client MCP", right: "Programme qui se connecte à un serveur MCP et donne au LLM l'accès à ses outils" },
                            { left: "FastMCP", right: "Framework Python haut niveau (paquet mcp) à base de décorateurs, équivalent de FastAPI" },
                            { left: "Transport stdio", right: "Communication client/serveur via entrée et sortie standard d'un sous-processus" },
                            { left: "Outil (Tool)", right: "Fonction exposée avec nom, description, schéma d'entrée et valeur de retour" },
                            { left: "LangGraph", right: "Framework pour workflows IA avec état en graphe dirigé (create_react_agent)" },
                            { left: "Agent ReAct", right: "Agent (Reason + Act) alternant raisonnement et appels d'outils jusqu'à la réponse" }
                        ]
                    },
                    hints: [
                        "FastMCP est présenté comme « l'équivalent MCP de FastAPI » grâce aux décorateurs Python.",
                        "Transport stdio utilise stdin/stdout d'un sous-processus lancé localement.",
                        "ReAct signifie Reason + Act."
                    ],
                    explanation: "Ces 8 notions forment le vocabulaire de référence utilisé dans tout le notebook TP4."
                },
                {
                    id: "1C",
                    title: "Identifier les 3 avantages clés de MCP",
                    type: "drag-buckets",
                    prompt: "Classez ces affirmations entre les 3 vrais avantages de MCP cités dans le TP et les affirmations fausses.",
                    data: {
                        buckets: [
                            { id: "adv", label: "✅ Les 3 vrais avantages de MCP" },
                            { id: "not", label: "❌ Faux / Hors sujet" }
                        ],
                        items: [
                            { id: "i1", label: "Découplage des outils (réutilisables par Claude Desktop ou Cursor)", bucket: "adv" },
                            { id: "i2", label: "Découverte automatique des schémas d'outils via le protocole", bucket: "adv" },
                            { id: "i3", label: "Isolation des processus (un plantage d'outil ne tue pas l'agent)", bucket: "adv" },
                            { id: "i4", label: "Suppression complète du LLM au profit d'un script sans modèle", bucket: "not" },
                            { id: "i5", label: "Remplacement des définitions par un copier-coller manuel dans chaque client", bucket: "not" }
                        ]
                    },
                    hints: [
                        "Relisez la section « Architecture MCP + LangGraph » : trois puces en gras y sont détaillées.",
                        "Un client compatible demande « quels outils as-tu ? » sans définitions codées en dur.",
                        "Le serveur tourne dans un sous-processus distinct via stdio."
                    ],
                    explanation: "Les 3 piliers de MCP mis en avant sont : découplage des outils, découverte automatique et isolation des processus."
                }
            ],
            takeaway: [
                "MCP sépare l'agent de raisonnement (LangGraph) des outils exécutables (FastMCP) via un protocole standardisé.",
                "Cette séparation garantit découplage, découverte automatique des schémas et isolation dans un sous-processus."
            ]
        },

        // =====================================================================
        // ÉTAPE 2 : CONFIGURATION (PACKAGES & IMPORTS)
        // =====================================================================
        {
            id: 2,
            tpSection: "Section 2 — Configuration",
            exerciseLabel: null,
            title: "Installation et importation des bibliothèques",
            objective: "Identifier les paquets Python du laboratoire et importer les classes clés de langchain-google-genai, langchain-mcp-adapters et langgraph.",
            conceptBox: `
                <p>Le notebook installe les bibliothèques avec contrainte de version sur le SDK MCP (<code>"mcp&gt;=1.28,&lt;2"</code>) puis importe les briques côté client LangGraph.</p>
                <div class="security-note">
                    ⚠️ Note : <code>pydantic</code>, <code>langchain-core</code> et <code>google-genai</code> complètent la pile avec <code>websockets</code> et <code>tenacity</code>.
                </div>
            `,
            svgUnlock: ["box-agent", "box-client"],
            serverCode: "",
            notebookCode: `%pip install --upgrade pip
%pip install "websockets>=15.0.1,<16" "tenacity>=8.2.3,<9.2.0"
%pip install --upgrade pydantic langchain-core langchain-google-genai langgraph langchain-mcp-adapters "mcp>=1.28,<2" google-genai

import warnings
warnings.filterwarnings('ignore')

import os, sys, asyncio
from pathlib import Path

from langchain_google_genai import ChatGoogleGenerativeAI
from langchain_mcp_adapters.client import MultiServerMCPClient
from langgraph.prebuilt import create_react_agent`,
            tasks: [
                {
                    id: "2A",
                    title: "Compléter les dépendances et importations du TP4",
                    type: "fill-code",
                    prompt: "Complétez les 4 emplacements manquants conformément aux cellules 8 et 11 du notebook.",
                    data: {
                        template: `%pip install --upgrade pydantic langchain-core langchain-google-genai langgraph {{b1}} "{{b2}}" google-genai

from langchain_google_genai import {{b3}}
from langchain_mcp_adapters.client import {{b4}}
from langgraph.prebuilt import create_react_agent`,
                        blanks: [
                            { id: "b1", width: 175, placeholder: "paquet adaptateur...", accepted: ["langchain-mcp-adapters"] },
                            { id: "b2", width: 115, placeholder: "mcp>=...", accepted: ["mcp>=1.28,<2", "mcp>=1.28, <2"] },
                            { id: "b3", width: 195, placeholder: "wrapper Gemini...", accepted: ["ChatGoogleGenerativeAI"] },
                            { id: "b4", width: 165, placeholder: "client MCP...", accepted: ["MultiServerMCPClient"] }
                        ],
                        simOutput: "Successfully verified: langchain-mcp-adapters, mcp>=1.28,<2, langgraph, langchain-google-genai."
                    },
                    hints: [
                        "L'adaptateur qui relie LangChain/LangGraph à MCP s'appelle langchain-mcp-adapters.",
                        "Le paquet MCP est borné strictement à mcp>=1.28,<2.",
                        "Les classes importées sont ChatGoogleGenerativeAI et MultiServerMCPClient."
                    ],
                    explanation: "Ces 4 bibliothèques (langchain-google-genai, langchain-mcp-adapters, langgraph et mcp>=1.28,<2) constituent tout le socle du TP4."
                }
            ],
            takeaway: [
                "mcp fournit FastMCP côté serveur tandis que langchain-mcp-adapters fournit MultiServerMCPClient côté agent.",
                "create_react_agent est importé depuis langgraph.prebuilt pour orchestrer le modèle ChatGoogleGenerativeAI."
            ]
        },

        // =====================================================================
        // ÉTAPE 3 : CONFIGURATION & TEST DU LLM GEMINI
        // =====================================================================
        {
            id: 3,
            tpSection: "Section 5 — Configuration & Test du LLM",
            exerciseLabel: null,
            title: "Initialisation de Gemini 3 Flash Preview",
            objective: "Configurer ChatGoogleGenerativeAI avec le modèle gemini-3-flash-preview et une température basse (0.2) adaptée aux appels d'outils.",
            conceptBox: `
                <p>Dans le notebook réel, la clé API est saisie via <code>getpass</code> dans <code>os.environ["GOOGLE_API_KEY"]</code>.</p>
                <div class="security-note">
                    🔒 <strong>Simulation locale :</strong> ici, aucune clé API réelle n'est demandée ni stockée. Nous simulons uniquement l'appel de vérification du modèle.
                </div>
            `,
            svgUnlock: ["box-agent"],
            serverCode: "",
            notebookCode: `from getpass import getpass
os.environ["GOOGLE_API_KEY"] = getpass("Entrez votre clé API Google : ")

llm = ChatGoogleGenerativeAI(
    model="gemini-3-flash-preview",
    temperature=0.2,
)
test_response = llm.invoke("Répondez exactement par deux mots : connection successful")
print(f"Réponse LLM : {test_response.content}")`,
            tasks: [
                {
                    id: "3A",
                    title: "Configurer le modèle et la température du LLM",
                    type: "fill-code",
                    prompt: "Complétez l'instanciation de ChatGoogleGenerativeAI avec le modèle exact du notebook et sa température recommandée.",
                    data: {
                        template: `os.environ["{{b1}}"] = getpass("Entrez votre clé API Google : ")

llm = ChatGoogleGenerativeAI(
    model="{{b2}}",
    temperature={{b3}},
)`,
                        blanks: [
                            { id: "b1", width: 150, placeholder: "variable env...", accepted: ["GOOGLE_API_KEY"] },
                            { id: "b2", width: 185, placeholder: "modèle Gemini...", accepted: ["gemini-3-flash-preview"] },
                            { id: "b3", width: 70, placeholder: "0.?", accepted: ["0.2"] }
                        ],
                        simOutput: "Client ChatGoogleGenerativeAI initialisé (mode simulation)."
                    },
                    hints: [
                        "La variable d'environnement attendue par langchain-google-genai est GOOGLE_API_KEY.",
                        "Le modèle utilisé dans la cellule 19 est gemini-3-flash-preview.",
                        "La cellule 16 précise temperature = 0.2 pour des appels d'outils cohérents."
                    ],
                    explanation: "Une température basse (0.2) stabilise le choix d'outils et la structure des arguments JSON générés par Gemini."
                },
                {
                    id: "3B",
                    title: "Tester la connexion simulée au LLM",
                    type: "console-sim",
                    prompt: "Lancez le test de connexion de la cellule 21 et identifiez la raison du choix de temperature=0.2.",
                    data: {
                        codePreview: `test_response = llm.invoke("Répondez exactement par deux mots : connection successful")\nprint(f"Réponse LLM : {test_response.content}")`,
                        buttonLabel: "▶ Simuler llm.invoke(...)",
                        simOutput: "[SIMULATION GEMINI 3 FLASH PREVIEW]\nRéponse LLM : connection successful",
                        followUpQuestion: "Pourquoi fixe-t-on temperature=0.2 dans ce TP d'assistant outillé ?",
                        options: [
                            "Pour rendre les appels d'outils cohérents et prévisibles plutôt que créatifs/aléatoires",
                            "Parce que le protocole MCP refuse toute température supérieure à 0.5",
                            "Pour désactiver automatiquement les docstrings des fonctions Python"
                        ],
                        correctOption: 0
                    },
                    hints: [
                        "Consultez le texte explicatif juste avant la cellule 17 du notebook.",
                        "On veut des appels d'outils fiables et reproductibles."
                    ],
                    explanation: "Avec temperature=0.2, le LLM reste discipliné lors de la génération des appels d'outils et de l'exploitation des mesures."
                }
            ],
            takeaway: [
                "On ne met jamais une clé API en dur : le notebook passe par getpass + GOOGLE_API_KEY, tandis que cet atelier simule Gemini sans réseau.",
                "temperature=0.2 favorise des appels d'outils réguliers et prévisibles."
            ]
        },

        // =====================================================================
        // ÉTAPE 4 : COMPRENDRE MCP & CONCEPTION DES OUTILS
        // =====================================================================
        {
            id: 4,
            tpSection: "Section 5 — Conception des outils de rédaction",
            exerciseLabel: null,
            title: "Conception d'outils déterministes et primitives MCP",
            objective: "Distinguer les 3 primitives exposables par un serveur MCP et définir le contrat exact des 4 outils de rédaction initiaux.",
            conceptBox: `
                <p>Un serveur MCP peut exposer trois types d'éléments : <strong>Tools</strong> (fonctions appelables), <strong>Resources</strong> (données lisibles) et <strong>Prompts</strong> (modèles réutilisables). Ce TP construit des <strong>Tools</strong> en Python pur.</p>
                <p>Pourquoi des <strong>docstrings</strong> claires ? C'est ce que le LLM lit dans le schéma d'outil pour décider d'appeler la fonction.</p>
            `,
            svgUnlock: ["box-agent", "box-client", "box-server"],
            serverCode: "",
            notebookCode: `# Rappel : les 4 outils initiaux du serveur writing_server.py
# 1. word_count(text: str) -> dict
# 2. readability_score(text: str) -> dict
# 3. find_weak_words(text: str) -> dict
# 4. find_long_sentences(text: str, max_words: int = 25) -> dict`,
            tasks: [
                {
                    id: "4A",
                    title: "Associer chaque outil à son rôle de mesure",
                    type: "match-pairs",
                    prompt: "Reliez chaque outil MCP conçu dans la cellule 23 à la mesure qu'il produit.",
                    data: {
                        pairs: [
                            { left: "word_count(text)", right: "Renvoie words, sentences, characters et avg_sentence_length" },
                            { left: "readability_score(text)", right: "Calcule le score Flesch Reading Ease et son niveau de lecture" },
                            { left: "find_weak_words(text)", right: "Repère les mots faibles (very, really, just, quite...) et compte leurs occurrences" },
                            { left: "find_long_sentences(text, max_words=25)", right: "Signale chaque phrase dépassant le seuil de mots (25 par défaut)" }
                        ]
                    },
                    hints: [
                        "Chaque outil a un seul rôle focalisé.",
                        "Seul find_long_sentences accepte un second paramètre optionnel max_words (défaut 25)."
                    ],
                    explanation: "Aucun de ces outils n'appelle un LLM : ce sont des instruments de mesure déterministes."
                },
                {
                    id: "4B",
                    title: "Critères d'un bon outil MCP",
                    type: "drag-buckets",
                    prompt: "Triez ces caractéristiques selon qu'elles respectent ou non la philosophie d'outil du TP.",
                    data: {
                        buckets: [
                            { id: "good", label: "✅ Bon outil MCP" },
                            { id: "bad", label: "❌ À éviter dans un outil de mesure" }
                        ],
                        items: [
                            { id: "g1", label: "Déterministe : même entrée → même sortie", bucket: "good" },
                            { id: "g2", label: "Inspectable : vérifiable par un humain", bucket: "good" },
                            { id: "g3", label: "Docstring explicite décrivant Args et Returns", bucket: "good" },
                            { id: "b1", label: "Appeler un second LLM à l'intérieur de la fonction", bucket: "bad" },
                            { id: "b2", label: "Mélanger comptage, traduction et réécriture dans une seule fonction", bucket: "bad" }
                        ]
                    },
                    hints: [
                        "Relisez les 4 qualités citées dans la cellule 23 : Déterministe, Inspectable, Focalisé, Bien décrit.",
                        "Le raisonnement appartient à l'agent, pas à l'outil."
                    ],
                    explanation: "Un outil MCP focalisé et déterministe rend les diagnostics auditables par l'utilisateur."
                }
            ],
            takeaway: [
                "Un bon outil d'agent est déterministe, inspectable, focalisé sur un rôle unique et doté d'une docstring claire.",
                "FastMCP génère automatiquement le schéma d'outil (nom, types, description) à partir de la signature Python et de sa docstring."
            ]
        },

        // =====================================================================
        // ÉTAPE 5 : SERVEUR MCP (1/2) — FASTMCP, WORD_COUNT & READABILITY
        // =====================================================================
        {
            id: 5,
            tpSection: "Section 5 — Construction du serveur MCP (1/2)",
            exerciseLabel: null,
            title: "Écrire le serveur FastMCP : comptage et lisibilité Flesch",
            objective: "Construire le début de writing_server.py avec FastMCP(\"WritingAssistant\"), _split_sentences, _count_syllables, word_count et readability_score.",
            conceptBox: `
                <p>Le serveur est écrit dans un fichier séparé <code>writing_server.py</code> (via <code>%%writefile</code> dans le notebook) parce qu'il s'exécutera dans son propre sous-processus.</p>
                <p>La formule <strong>Flesch Reading Ease</strong> utilisée est : <code>206.835 - 1.015 * (mots / phrases) - 84.6 * (syllabes / mots)</code>.</p>
            `,
            svgUnlock: ["box-agent", "box-client", "box-server", "tool-word_count", "tool-readability_score"],
            serverCode: `"""Serveur MCP exposant des outils d'analyse de rédaction."""
import re
from mcp.server.fastmcp import FastMCP

mcp = FastMCP("WritingAssistant")


def _split_sentences(text: str) -> list[str]:
    """Découpe le texte en phrases via une regex simple."""
    parts = re.split(r'(?<=[.!?])\\s+', text.strip())
    return [p for p in parts if p]


def _count_syllables(word: str) -> int:
    """Approxime le nombre de syllabes par groupes de voyelles."""
    word = word.lower()
    if not word:
        return 0
    vowels = "aeiouy"
    count = 0
    prev_was_vowel = False
    for ch in word:
        is_vowel = ch in vowels
        if is_vowel and not prev_was_vowel:
            count += 1
        prev_was_vowel = is_vowel
    if word.endswith("e") and count > 1:
        count -= 1
    return max(count, 1)


@mcp.tool()
def word_count(text: str) -> dict:
    """Compte les mots, phrases et caractères d'un texte."""
    words = re.findall(r"\\b\\w+\\b", text)
    sentences = _split_sentences(text)
    avg = round(len(words) / len(sentences), 1) if sentences else 0
    return {
        "words": len(words),
        "sentences": len(sentences),
        "characters": len(text),
        "avg_sentence_length": avg,
    }


@mcp.tool()
def readability_score(text: str) -> dict:
    """Calcule le score Flesch Reading Ease d'un texte."""
    words = re.findall(r"\\b\\w+\\b", text)
    sentences = _split_sentences(text)
    if not words or not sentences:
        return {"score": 0, "interpretation": "Texte insuffisant pour être évalué."}
    syllables = sum(_count_syllables(w) for w in words)
    score = 206.835 - 1.015 * (len(words) / len(sentences)) - 84.6 * (syllables / len(words))
    score = round(score, 1)
    if score >= 70:
        interp = "Facile à lire (environ niveau 7e)."
    elif score >= 60:
        interp = "Anglais courant (environ niveau 8e-9e)."
    elif score >= 50:
        interp = "Assez difficile (10e-12e)."
    elif score >= 30:
        interp = "Difficile (niveau universitaire)."
    else:
        interp = "Très difficile (niveau troisième cycle)."
    return {"score": score, "interpretation": interp}`,
            notebookCode: `# Cellule 25 (partie 1/2) : %%writefile writing_server.py
# Les outils word_count et readability_score sont exposés via @mcp.tool().`,
            tasks: [
                {
                    id: "5A",
                    title: "Compléter FastMCP, _count_syllables et word_count",
                    type: "fill-code",
                    prompt: "Remplissez les 4 éléments essentiels du serveur et de l'outil word_count.",
                    data: {
                        template: `from mcp.server.fastmcp import {{b1}}
mcp = FastMCP("WritingAssistant")

def _count_syllables(word: str) -> int:
    ...
    if word.endswith("e") and count > 1:
        count -= 1
    return {{b2}}(count, 1)

{{b3}}
def word_count(text: str) -> dict:
    words = re.findall(r"\\b\\w+\\b", text)
    sentences = _split_sentences(text)
    avg = round(len(words) / len(sentences), 1) if sentences else 0
    return {"words": len(words), "sentences": len(sentences), "characters": len(text), "{{b4}}": avg}`,
                        blanks: [
                            { id: "b1", width: 95, placeholder: "classe...", accepted: ["FastMCP"] },
                            { id: "b2", width: 65, placeholder: "fn...", accepted: ["max"] },
                            { id: "b3", width: 115, placeholder: "décorateur...", accepted: ["@mcp.tool()"] },
                            { id: "b4", width: 165, placeholder: "clé dict...", accepted: ["avg_sentence_length"] }
                        ],
                        simOutput: "Outils enregistrés sur FastMCP('WritingAssistant') : word_count, readability_score."
                    },
                    hints: [
                        "On importe FastMCP depuis mcp.server.fastmcp.",
                        "Un mot non vide compte au moins 1 syllabe (max(count, 1)).",
                        "Le décorateur FastMCP est @mcp.tool() et la 4e clé retournée est avg_sentence_length."
                    ],
                    explanation: "FastMCP transforme automatiquement toute fonction annotée @mcp.tool() en outil MCP inspectable."
                },
                {
                    id: "5B",
                    title: "Tester réellement word_count et readability_score (tools.js)",
                    type: "tools-lab",
                    prompt: "Exécutez les vrais calculs sur le brouillon d'entreprise du TP (ou testez votre texte), puis sélectionnez les valeurs exactes obtenues sur le brouillon.",
                    data: {
                        defaultTextKey: "draft",
                        toolsToRun: ["word_count", "readability_score"],
                        question: "Sur le brouillon initial du TP (« The thing is, our quarterly results... »), quels sont les résultats réels calculés ?",
                        options: [
                            "70 mots, 2 phrases (moyenne 35.0 mots/phrase) et score Flesch = 37.2 (Difficile)",
                            "52 mots, 4 phrases (moyenne 13.0 mots/phrase) et score Flesch = 68.4 (Anglais courant)",
                            "70 mots, 1 phrase (moyenne 70.0 mots/phrase) et score Flesch = -12.0 (Très difficile)"
                        ],
                        correctOption: 0
                    },
                    hints: [
                        "Cliquez sur « ▶ Exécuter les outils MCP » sans modifier le brouillon par défaut.",
                        "Observez les champs words, sentences, avg_sentence_length et score dans le JSON affiché."
                    ],
                    explanation: "Le brouillon compte bien 70 mots répartis en 2 phrases seulement (moyenne 35.0) et obtient un score Flesch de 37.2 (« Difficile (niveau universitaire). »)."
                }
            ],
            takeaway: [
                "@mcp.tool() enregistre automatiquement word_count et readability_score dans le serveur FastMCP(\"WritingAssistant\").",
                "_count_syllables compte les groupes de voyelles 'aeiouy', retire le 'e' final muet si count > 1 et garantit au moins 1 syllabe."
            ]
        },

        // =====================================================================
        // ÉTAPE 6 : SERVEUR MCP (2/2) — WEAK WORDS, LONG SENTENCES & STDIO
        // =====================================================================
        {
            id: 6,
            tpSection: "Section 5 — Construction du serveur MCP (2/2)",
            exerciseLabel: null,
            title: "Détection de mots faibles, phrases longues et point d'entrée stdio",
            objective: "Finaliser writing_server.py avec find_weak_words, find_long_sentences (seuil 25 mots) et le lancement stdio, puis vérifier le fichier serveur.",
            conceptBox: `
                <p>Note de fidélité sur <code>WEAK_WORDS</code> : l'ensemble du notebook contient <code>"a lot"</code>, mais <code>re.findall(r"\\b\\w+\\b", ...)</code> extrait des mots isolés (<code>"a"</code>, <code>"lot"</code>), donc <code>"a lot"</code> n'est jamais capturé comme token unique.</p>
            `,
            svgUnlock: ["box-agent", "box-client", "box-server", "tool-word_count", "tool-readability_score", "tool-find_weak_words", "tool-find_long_sentences"],
            serverCode: `"""Serveur MCP exposant des outils d'analyse de rédaction.

Lancement : python writing_server.py
Parle MCP sur stdio. Les outils sont découverts automatiquement par tout client MCP.
"""
import re
from mcp.server.fastmcp import FastMCP

mcp = FastMCP("WritingAssistant")

WEAK_WORDS = {
    "very", "really", "just", "quite", "actually", "basically",
    "literally", "perhaps", "somewhat", "rather", "slightly",
    "that", "things", "stuff", "a lot",
}


def _split_sentences(text: str) -> list[str]:
    """Découpe le texte en phrases via une regex simple."""
    parts = re.split(r'(?<=[.!?])\\s+', text.strip())
    return [p for p in parts if p]


def _count_syllables(word: str) -> int:
    """Approxime le nombre de syllabes par groupes de voyelles."""
    word = word.lower()
    if not word:
        return 0
    vowels = "aeiouy"
    count = 0
    prev_was_vowel = False
    for ch in word:
        is_vowel = ch in vowels
        if is_vowel and not prev_was_vowel:
            count += 1
        prev_was_vowel = is_vowel
    if word.endswith("e") and count > 1:
        count -= 1
    return max(count, 1)


@mcp.tool()
def word_count(text: str) -> dict:
    """Compte les mots, phrases et caractères d'un texte."""
    words = re.findall(r"\\b\\w+\\b", text)
    sentences = _split_sentences(text)
    avg = round(len(words) / len(sentences), 1) if sentences else 0
    return {
        "words": len(words),
        "sentences": len(sentences),
        "characters": len(text),
        "avg_sentence_length": avg,
    }


@mcp.tool()
def readability_score(text: str) -> dict:
    """Calcule le score Flesch Reading Ease d'un texte."""
    words = re.findall(r"\\b\\w+\\b", text)
    sentences = _split_sentences(text)
    if not words or not sentences:
        return {"score": 0, "interpretation": "Texte insuffisant pour être évalué."}
    syllables = sum(_count_syllables(w) for w in words)
    score = 206.835 - 1.015 * (len(words) / len(sentences)) - 84.6 * (syllables / len(words))
    score = round(score, 1)
    if score >= 70:
        interp = "Facile à lire (environ niveau 7e)."
    elif score >= 60:
        interp = "Anglais courant (environ niveau 8e-9e)."
    elif score >= 50:
        interp = "Assez difficile (10e-12e)."
    elif score >= 30:
        interp = "Difficile (niveau universitaire)."
    else:
        interp = "Très difficile (niveau troisième cycle)."
    return {"score": score, "interpretation": interp}


@mcp.tool()
def find_weak_words(text: str) -> dict:
    """Repère les mots de remplissage / faibles qui affaiblissent souvent la prose."""
    words = re.findall(r"\\b\\w+\\b", text.lower())
    occurrences: dict[str, int] = {}
    for w in words:
        if w in WEAK_WORDS:
            occurrences[w] = occurrences.get(w, 0) + 1
    return {"count": sum(occurrences.values()), "occurrences": occurrences}


@mcp.tool()
def find_long_sentences(text: str, max_words: int = 25) -> dict:
    """Identifie les phrases dépassant un seuil de mots."""
    flagged = []
    for s in _split_sentences(text):
        wc = len(re.findall(r"\\b\\w+\\b", s))
        if wc > max_words:
            flagged.append({"sentence": s, "word_count": wc})
    return {"count": len(flagged), "sentences": flagged}


if __name__ == "__main__":
    mcp.run(transport="stdio")`,
            notebookCode: `# Vérification du fichier serveur généré par %%writefile
server_path = Path("writing_server.py").resolve()
print(f"Fichier serveur : {server_path}")
print(f"Existe : {server_path.exists()}")
print(f"Taille : {server_path.stat().st_size} octets")`,
            tasks: [
                {
                    id: "6A",
                    title: "Compléter find_long_sentences et le point d'entrée stdio",
                    type: "fill-code",
                    prompt: "Complétez le seuil par défaut de find_long_sentences et l'appel de démarrage du serveur MCP.",
                    data: {
                        template: `@mcp.tool()
def find_long_sentences(text: str, max_words: int = {{b1}}) -> dict:
    flagged = []
    for s in _split_sentences(text):
        wc = len(re.findall(r"\\b\\w+\\b", s))
        if wc {{b2}} max_words:
            flagged.append({"sentence": s, "word_count": wc})
    return {"count": len(flagged), "sentences": flagged}

if __name__ == "__main__":
    mcp.{{b3}}(transport="{{b4}}")`,
                        blanks: [
                            { id: "b1", width: 55, placeholder: "25?", accepted: ["25"] },
                            { id: "b2", width: 45, placeholder: ">", accepted: [">"] },
                            { id: "b3", width: 65, placeholder: "run?", accepted: ["run"] },
                            { id: "b4", width: 75, placeholder: "stdio?", accepted: ["stdio"] }
                        ],
                        simOutput: "Fichier serveur : /workspace/writing_server.py\nExiste : True"
                    },
                    hints: [
                        "Dans la cellule 25, max_words vaut 25 par défaut et la comparaison est stricte (wc > max_words).",
                        "Le serveur FastMCP se lance via mcp.run(transport=\"stdio\")."
                    ],
                    explanation: "Le bloc __main__ lance la boucle JSON-RPC MCP sur stdin/stdout lorsque le client démarre writing_server.py en sous-processus."
                },
                {
                    id: "6B",
                    title: "Observer find_weak_words et find_long_sentences sur le brouillon",
                    type: "tools-lab",
                    prompt: "Exécutez ces 2 outils sur le brouillon via tools.js et vérifiez ce qu'ils détectent réellement.",
                    data: {
                        defaultTextKey: "draft",
                        toolsToRun: ["find_weak_words", "find_long_sentences"],
                        question: "Combien de mots faibles (count) et de phrases dépassant 25 mots (count) sont signalés sur le brouillon du TP ?",
                        options: [
                            "9 mots faibles (really:2, just:2, that:2, quite:1, basically:1, very:1) et 1 phrase longue de 61 mots",
                            "10 mots faibles (dont 'thing') et 2 phrases longues",
                            "4 mots faibles et 0 phrase longue"
                        ],
                        correctOption: 0
                    },
                    hints: [
                        "Regardez bien : 'thing' (au singulier) n'est pas dans WEAK_WORDS — c'est 'things' (pluriel) qui y figure.",
                        "La première phrase du brouillon fait à elle seule 61 mots, bien au-dessus du seuil de 25."
                    ],
                    explanation: "On obtient exactement 9 mots faibles au total (occurrences sur 6 mots distincts) et 1 phrase géante de 61 mots."
                }
            ],
            takeaway: [
                "find_long_sentences utilise max_words=25 par défaut et compare strictement wc > max_words.",
                "if __name__ == '__main__': mcp.run(transport='stdio') permet au client LangGraph de piloter le serveur via un sous-processus."
            ]
        },

        // =====================================================================
        // ÉTAPE 7 : CONNEXION DE LANGGRAPH AU SERVEUR MCP
        // =====================================================================
        {
            id: 7,
            tpSection: "Section 5 — Connexion de LangGraph au serveur MCP",
            exerciseLabel: null,
            title: "Connecter MultiServerMCPClient et découvrir les outils",
            objective: "Configurer MultiServerMCPClient avec le transport stdio et appeler await mcp_client.get_tools() pour découvrir dynamiquement les outils.",
            conceptBox: `
                <p>Avec <code>langchain-mcp-adapters &gt;= 0.1.0</code>, on instancie directement <code>MultiServerMCPClient({...})</code> (sans bloc <code>async with</code>) puis on appelle <code>await mcp_client.get_tools()</code>.</p>
                <div class="security-note">
                    🛠️ <strong>Spécificité Jupyter/Colab (Cellule 30) :</strong> le notebook redirige <code>errlog = open(os.devnull, "w")</code> sur <code>sessions.stdio_client</code> car les flux Jupyter ne possèdent pas de vrai <code>fileno()</code> OS.
                </div>
            `,
            svgUnlock: ["box-agent", "box-client", "box-server", "edge-client-server", "tool-word_count", "tool-readability_score", "tool-find_weak_words", "tool-find_long_sentences"],
            serverCode: null, // Conserve le code serveur cumulé de l'étape 6
            notebookCode: `server_path = str(Path("writing_server.py").resolve())
assert Path(server_path).exists(), f"Fichier serveur introuvable : {server_path}"

mcp_client = MultiServerMCPClient({
    "writing": {
        "transport": "stdio",
        "command": sys.executable,
        "args": [server_path],
    }
})

# Cellule 30 : contournement errlog Jupyter/Colab
import langchain_mcp_adapters.sessions as sessions
_original_stdio_client = sessions.stdio_client
_mcp_errlog = open(os.devnull, "w")
def _notebook_stdio_client(server_params, **kwargs):
    kwargs["errlog"] = _mcp_errlog
    return _original_stdio_client(server_params, **kwargs)
sessions.stdio_client = _notebook_stdio_client

tools = await mcp_client.get_tools()
print(f"{len(tools)} outils découverts :")`,
            tasks: [
                {
                    id: "7A",
                    title: "Configurer MultiServerMCPClient et appeler get_tools()",
                    type: "fill-code",
                    prompt: "Complétez la configuration du client MCP et la découverte asynchrone des 4 outils.",
                    data: {
                        template: `mcp_client = MultiServerMCPClient({
    "writing": {
        "transport": "{{b1}}",
        "command": {{b2}},
        "args": [server_path],
    }
})

tools = {{b3}} mcp_client.{{b4}}()`,
                        blanks: [
                            { id: "b1", width: 70, placeholder: "transport...", accepted: ["stdio"] },
                            { id: "b2", width: 130, placeholder: "exécutable...", accepted: ["sys.executable"] },
                            { id: "b3", width: 70, placeholder: "async...", accepted: ["await"] },
                            { id: "b4", width: 95, placeholder: "méthode...", accepted: ["get_tools"] }
                        ],
                        simOutput: "4 outils découverts :\n- word_count: Compte les mots, phrases et caractères d'un texte.\n- readability_score: Calcule le score Flesch Reading Ease d'un texte.\n- find_weak_words: Repère les mots de remplissage / faibles...\n- find_long_sentences: Identifie les phrases dépassant un seuil de mots."
                    },
                    hints: [
                        "On passe sys.executable pour être sûr d'utiliser le même environnement Python que le notebook.",
                        "get_tools() est une coroutine asynchrone : elle s'appelle avec await mcp_client.get_tools()."
                    ],
                    explanation: "MultiServerMCPClient lance python writing_server.py, lit la liste des outils MCP et les transforme en objets LangChain Tool."
                },
                {
                    id: "7B",
                    title: "Ordonner les étapes de connexion MCP",
                    type: "order-items",
                    prompt: "Replacez dans l'ordre chronologique les 4 actions réalisées entre le client LangGraph et le serveur MCP.",
                    data: {
                        items: [
                            { id: "o3", label: "Le client enveloppe chaque outil MCP dans un objet LangChain Tool" },
                            { id: "o1", label: "MultiServerMCPClient lance le sous-processus python writing_server.py" },
                            { id: "o4", label: "create_react_agent reçoit la liste tools prête à l'emploi" },
                            { id: "o2", label: "Le client demande « quels outils as-tu ? » via stdin/stdout (get_tools)" }
                        ],
                        correctOrder: ["o1", "o2", "o3", "o4"]
                    },
                    hints: [
                        "Tout commence par le démarrage du sous-processus serveur.",
                        "L'agent ReAct ne reçoit les outils qu'après leur conversion en objets LangChain Tool."
                    ],
                    explanation: "Aucune définition d'outil n'a été dupliquée côté client : tout passe par la découverte MCP."
                }
            ],
            takeaway: [
                "MultiServerMCPClient connecte le serveur via transport stdio et convertit ses outils en objets LangChain par await mcp_client.get_tools().",
                "Le patch errlog=open(os.devnull, 'w') évite une erreur de descripteur stdout/stderr sous Jupyter ou Colab."
            ]
        },

        // =====================================================================
        // ÉTAPE 8 : CRÉATION DE L'AGENT LANGGRAPH
        // =====================================================================
        {
            id: 8,
            tpSection: "Section 5 — Création de l'agent LangGraph",
            exerciseLabel: null,
            title: "Prompt système strict et création de l'agent ReAct",
            objective: "Rédiger le prompt système guidant le raisonnement outillé et instancier l'agent avec create_react_agent(llm, tools, prompt=system_prompt).",
            conceptBox: `
                <p>En LangGraph récent, le prompt système est transmis via le paramètre nommé <code>prompt=system_prompt</code> à <code>create_react_agent</code>.</p>
                <p>L'agent alterne ensuite automatiquement raisonnement LLM et exécution d'outils (boucle <strong>ReAct</strong>).</p>
            `,
            svgUnlock: ["box-agent", "box-client", "box-server", "edge-agent-client", "edge-client-server", "tool-word_count", "tool-readability_score", "tool-find_weak_words", "tool-find_long_sentences"],
            serverCode: null,
            notebookCode: `system_prompt = (
    "Vous êtes un assistant de rédaction. L'utilisateur vous donne un texte "
    "et demande un retour. Vous disposez d'outils qui mesurent le nombre de "
    "mots, la lisibilité, l'usage de mots faibles et la longueur des phrases.\\n\\n"
    "Pour chaque texte examiné, vous DEVEZ :\\n"
    "1. Appeler les outils pertinents pour recueillir des mesures concrètes.\\n"
    "2. Citer les chiffres précis issus des résultats dans votre retour.\\n"
    "3. Formuler 2 à 4 suggestions actionnables fondées sur ces chiffres.\\n"
    "4. Rester concis et spécifique. Pas de conseils vagues."
)

agent = create_react_agent(llm, tools, prompt=system_prompt)
print("Agent ReAct LangGraph créé.")`,
            tasks: [
                {
                    id: "8A",
                    title: "Instancier create_react_agent avec le bon paramètre de prompt",
                    type: "fill-code",
                    prompt: "Complétez la ligne de création de l'agent ReAct (cellule 34).",
                    data: {
                        template: `agent = {{b1}}({{b2}}, {{b3}}, {{b4}}=system_prompt)`,
                        blanks: [
                            { id: "b1", width: 170, placeholder: "constructeur...", accepted: ["create_react_agent"] },
                            { id: "b2", width: 55, placeholder: "llm...", accepted: ["llm"] },
                            { id: "b3", width: 65, placeholder: "tools...", accepted: ["tools"] },
                            { id: "b4", width: 80, placeholder: "kwarg...", accepted: ["prompt"] }
                        ],
                        simOutput: "Agent ReAct LangGraph créé.\n  Outils disponibles : 4\n  Modèle de raisonnement : gemini-3-flash-preview"
                    },
                    hints: [
                        "La fonction importée depuis langgraph.prebuilt est create_react_agent.",
                        "Dans ce TP, le prompt système est passé via prompt=system_prompt."
                    ],
                    explanation: "create_react_agent relie en une ligne le cerveau Gemini, les 4 outils MCP et les consignes de transparence."
                },
                {
                    id: "8B",
                    title: "Vérifier les 4 règles d'or du system_prompt",
                    type: "checklist-prompt",
                    prompt: "Adaptez ou complétez ce system_prompt pour qu'il impose bien les 4 règles obligatoires de la cellule 34.",
                    data: {
                        defaultText: "Vous êtes un assistant de rédaction.\nPour chaque texte :\n1. Appeler les outils pertinents pour mesurer le texte.\n2. ",
                        checks: [
                            { label: "Exiger d'appeler les outils de mesure", regex: "(outil|mesur)" },
                            { label: "Exiger de citer les chiffres précis dans le retour", regex: "(chiffre|valeur|précis|résultat)" },
                            { label: "Demander 2 à 4 suggestions actionnables", regex: "(2|4).*(suggestion|actionnable|recommand)" },
                            { label: "Interdire les conseils vagues / rester concis", regex: "(concis|spécifique|vague)" }
                        ]
                    },
                    hints: [
                        "Ajoutez « Citer les chiffres précis », « Formuler 2 à 4 suggestions actionnables » et « Rester concis, pas de conseils vagues ».",
                        "Les 4 indicateurs ci-dessous passent au vert dès que chaque règle est couverte."
                    ],
                    explanation: "Un prompt système contraint par des règles chiffrées garantit un diagnostic vérifiable plutôt qu'un avis générique."
                }
            ],
            takeaway: [
                "create_react_agent(llm, tools, prompt=system_prompt) câble en une instruction l'agent LangGraph et les outils découverts via MCP.",
                "Le system_prompt oblige l'agent à appeler les outils et à citer leurs mesures exactes."
            ]
        },

        // =====================================================================
        // ÉTAPE 9 : EXÉCUTION DE L'AGENT REACT & ESSAI LIBRE (my_writing)
        // =====================================================================
        {
            id: 9,
            tpSection: "Section 5 — Exécution de l'agent",
            exerciseLabel: null,
            title: "Exécuter l'agent sur le brouillon et votre propre texte",
            objective: "Observer l'enchaînement HumanMessage → AIMessage(tool_calls) → ToolMessage → AIMessage final avec extract_text(), puis tester votre texte (my_writing).",
            conceptBox: `
                <p>Avec Gemini, <code>msg.content</code> peut être soit une chaîne, soit une liste de dictionnaires <code>[{"type": "text", "text": "..."}]</code> : d'où le helper <code>extract_text(content)</code> (cellule 36).</p>
                <p>Ci-dessous, la trace LLM est simulée, mais <strong>les 4 ToolMessages</strong> sont calculés en direct par <code>tools.js</code>.</p>
            `,
            svgUnlock: ["box-agent", "box-client", "box-server", "edge-agent-client", "edge-client-server", "tool-word_count", "tool-readability_score", "tool-find_weak_words", "tool-find_long_sentences"],
            serverCode: null,
            notebookCode: `def extract_text(content):
    """Extrait le texte d'un contenu Gemini (liste de blocs) ou d'une chaîne."""
    if isinstance(content, list):
        return "\\n".join(
            block["text"] for block in content
            if isinstance(block, dict) and "text" in block
        )
    return content

result = await agent.ainvoke({"messages": [("user", f"Merci de relire ce paragraphe :\\n\\n{draft}")]})
display(Markdown(extract_text(result["messages"][-1].content)))`,
            tasks: [
                {
                    id: "9A",
                    title: "Inspecter la trace complète de la boucle ReAct sur draft",
                    type: "console-sim",
                    prompt: "Déroulez la trace d'exécution simulée de agent.ainvoke() sur le brouillon d'entreprise (cellule 36) et identifiez le rôle d'extract_text.",
                    data: {
                        codePreview: `for msg in result["messages"]:\n    role = msg.__class__.__name__\n    # HumanMessage -> AIMessage (tool_calls) -> ToolMessage (4 résultats) -> AIMessage final`,
                        buttonLabel: "▶ Simuler la trace ReAct complète (avec calculs réels tools.js)",
                        useLiveTraceOnDraft: true,
                        simOutput: "",
                        followUpQuestion: "Pourquoi utilise-t-on extract_text(final_message.content) lors de l'affichage ?",
                        options: [
                            "Parce que Gemini peut renvoyer content soit comme str, soit comme liste de blocs [{'type': 'text', 'text': ...}]",
                            "Parce que LangGraph chiffre les résultats ToolMessage en base64",
                            "Pour convertir automatiquement l'anglais en français via FastMCP"
                        ],
                        correctOption: 0
                    },
                    hints: [
                        "Lisez la docstring de extract_text dans la cellule 36.",
                        "Sans extract_text, afficher une liste de dicts produirait du texte brut illisible."
                    ],
                    explanation: "L'agent a appelé les 4 outils MCP, reçu les valeurs exactes (70 mots, Flesch 37.2, 9 mots faibles, 1 phrase de 61 mots) puis synthétisé 3 suggestions ciblées."
                },
                {
                    id: "9B",
                    title: "Essayer l'assistant sur votre propre texte (my_writing)",
                    type: "tools-lab",
                    prompt: "Remplacez le texte ci-dessous par un brouillon personnel (ou laissez l'exemple) et lancez l'assistant : les mesures sont calculées réellement par tools.js et commentées.",
                    data: {
                        defaultTextKey: "customPlaceholder",
                        customDefaultText:
                            "Our team is really happy to share that we basically finished the migration very quickly and we just noticed that the new latency is quite low.",
                        toolsToRun: ["word_count", "readability_score", "find_weak_words", "find_long_sentences"],
                        requireRunOnly: true
                    },
                    hints: [
                        "Saisissez un texte en anglais (2 phrases ou plus) et cliquez sur « ▶ Exécuter les outils MCP ».",
                        "Dès que l'analyse réelle s'affiche, cette tâche est validée."
                    ],
                    explanation: "Vous avez exécuté l'assistant complet sur un texte libre (my_writing) avec des mesures déterministes réelles."
                }
            ],
            takeaway: [
                "result['messages'] rend transparente toute la boucle ReAct : requête humaine, appels d'outils, sorties brutes et réponse finale.",
                "extract_text() sécurise l'affichage des réponses Gemini qu'elles arrivent sous forme de chaîne ou de blocs structurés."
            ]
        },

        // =====================================================================
        // ÉTAPE 10 : EXERCICE 1 — AJOUTER UN NOUVEL OUTIL MCP
        // =====================================================================
        {
            id: 10,
            tpSection: "Section 6 — Exercices d'application",
            exerciseLabel: "Exercice 1",
            title: "Ajouter l'outil MCP find_repeated_words",
            objective: "Étendre writing_server.py avec @mcp.tool() def find_repeated_words(text, min_repeats=3) qui ignore STOPWORDS et mots courts (< 3 lettres).",
            conceptBox: `
                <p><strong>Exigences de l'Exercice 1 (Cellules 42–44) :</strong></p>
                <ul>
                    <li>Nom : <code>find_repeated_words(text: str, min_repeats: int = 3) -&gt; dict</code></li>
                    <li>Ignorer les mots présents dans <code>STOPWORDS</code> et tout mot de longueur <code>&lt; 3</code>.</li>
                    <li>Renvoyer <code>{"count": len(repeated), "words": repeated}</code>.</li>
                </ul>
                <p>Après modification de <code>writing_server.py</code>, il suffit de redémarrer le noyau : le client MCP découvrira ce 5e outil sans aucune modification côté agent !</p>
            `,
            svgUnlock: ["box-agent", "box-client", "box-server", "edge-agent-client", "edge-client-server", "tool-word_count", "tool-readability_score", "tool-find_weak_words", "tool-find_long_sentences", "tool-find_repeated_words"],
            serverCodeAppendBeforeMain: `STOPWORDS = {
    "the", "a", "an", "and", "or", "but", "of", "to", "in", "on",
    "is", "are", "was", "were", "be", "been", "it", "that", "this",
    "for", "with", "as", "at", "by", "from", "i", "you", "we", "they",
    "he", "she", "his", "her", "our", "their", "my", "your",
}


@mcp.tool()
def find_repeated_words(text: str, min_repeats: int = 3) -> dict:
    """Trouve les mots de contenu utilisés \`min_repeats\` fois ou plus."""
    words = re.findall(r"\\b\\w+\\b", text.lower())
    counts: dict[str, int] = {}
    for w in words:
        if w in STOPWORDS or len(w) < 3:
            continue
        counts[w] = counts.get(w, 0) + 1
    repeated = {w: n for w, n in counts.items() if n >= min_repeats}
    return {"count": len(repeated), "words": repeated}`,
            notebookCode: `# Exercice 1 : après ajout de find_repeated_words dans writing_server.py,
# redémarrer le noyau puis réexécuter get_tools() -> 5 outils découverts !`,
            tasks: [
                {
                    id: "10A",
                    title: "Compléter l'implémentation de find_repeated_words",
                    type: "fill-code",
                    prompt: "Complétez les 4 trous de la solution de l'Exercice 1 (cellule 44).",
                    data: {
                        template: `{{b1}}
def find_repeated_words(text: str, min_repeats: int = {{b2}}) -> dict:
    words = re.findall(r"\\b\\w+\\b", text.lower())
    counts: dict[str, int] = {}
    for w in words:
        if w in STOPWORDS or len(w) < {{b3}}:
            continue
        counts[w] = counts.get(w, 0) + 1
    repeated = {w: n for w, n in counts.items() if n >= min_repeats}
    return {"count": len(repeated), "{{b4}}": repeated}`,
                        blanks: [
                            { id: "b1", width: 115, placeholder: "décorateur...", accepted: ["@mcp.tool()"] },
                            { id: "b2", width: 45, placeholder: "3?", accepted: ["3"] },
                            { id: "b3", width: 45, placeholder: "3?", accepted: ["3"] },
                            { id: "b4", width: 75, placeholder: "clé dict...", accepted: ["words"] }
                        ],
                        simOutput: "Redécouverte MCP : 5 outils actifs (+ find_repeated_words)."
                    },
                    hints: [
                        "min_repeats vaut 3 par défaut et on ignore aussi len(w) < 3.",
                        "Les deux clés du dictionnaire renvoyé sont 'count' et 'words'."
                    ],
                    explanation: "Le 5e outil est désormais exposé dans writing_server.py et la tuile find_repeated_words s'allume à droite."
                },
                {
                    id: "10B",
                    title: "Tester find_repeated_words en direct via tools.js",
                    type: "tools-lab",
                    prompt: "Exécutez le nouvel outil sur le texte de démonstration contenant le mot « model » 3 fois et constatez le filtrage des stopwords.",
                    data: {
                        defaultTextKey: "repeatedDemo",
                        toolsToRun: ["find_repeated_words"],
                        question: "Pourquoi le client LangGraph n'a-t-il besoin d'aucune modification de code pour utiliser find_repeated_words ?",
                        options: [
                            "Parce que await mcp_client.get_tools() redécouvre dynamiquement les schémas exposés par le serveur MCP",
                            "Parce que LangGraph lit directement le code source via une regex hardcodée",
                            "Parce que STOPWORDS remplace automatiquement create_react_agent"
                        ],
                        correctOption: 0
                    },
                    hints: [
                        "Le texte contient 'model' 3 fois ('model latency, model cost, and model quality') : find_repeated_words renvoie {'count': 1, 'words': {'model': 3}}.",
                        "Relisez la dernière phrase de la cellule 44."
                    ],
                    explanation: "C'est l'un des atouts majeurs de MCP : étendre le serveur enrichit automatiquement l'agent sans toucher au code client."
                }
            ],
            takeaway: [
                "find_repeated_words filtre STOPWORDS et len(w) < 3, puis retourne les mots apparaissant au moins min_repeats (3) fois.",
                "Ajouter un outil au serveur MCP ne demande aucune modification du client LangGraph grâce à la découverte automatique."
            ]
        },

        // =====================================================================
        // ÉTAPE 11 : EXERCICE 2 — ADAPTER L'AGENT AU STYLE BLOG TECHNIQUE
        // =====================================================================
        {
            id: 11,
            tpSection: "Section 6 — Exercices d'application",
            exerciseLabel: "Exercice 2",
            title: "Adapter un second agent pour un blog technique (blog_agent)",
            objective: "Créer blog_agent avec des cibles chiffrées strictes (Flesch ≥ 60, phrase ≤ 22 mots, zéro mot faible) et l'évaluer sur academic_text.",
            conceptBox: `
                <p>Le même <code>llm</code> et les mêmes <code>tools</code> MCP servent à créer un second agent spécialisé en changeant uniquement le <code>prompt</code> :</p>
                <p><strong>Cibles blog technique :</strong> Score Flesch <strong>≥ 60</strong> • Longueur moyenne <strong>≤ 22 mots</strong> • <strong>0</strong> mot faible.</p>
            `,
            svgUnlock: ["box-agent", "box-client", "box-server", "edge-agent-client", "edge-client-server", "tool-word_count", "tool-readability_score", "tool-find_weak_words", "tool-find_long_sentences", "tool-find_repeated_words"],
            serverCode: null,
            notebookCode: `blog_prompt = (
    "Vous êtes éditeur d'un blog technique. Utilisez les outils, puis évaluez selon ces cibles :\\n"
    "  - Score Flesch Reading Ease : 60 ou plus\\n"
    "  - Longueur moyenne de phrase : 22 mots ou moins\\n"
    "  - Zéro mot faible / de remplissage\\n"
    "Indiquez la valeur mesurée, si elle est atteinte, comment corriger, et un verdict global en une phrase."
)

blog_agent = create_react_agent(llm, tools, prompt=blog_prompt)
blog_result = await blog_agent.ainvoke(
    {"messages": [("user", f"Relis pour publication sur le blog :\\n\\n{academic_text}")]}
)`,
            tasks: [
                {
                    id: "11A",
                    title: "Rédiger blog_prompt avec les cibles numériques exigées",
                    type: "checklist-prompt",
                    prompt: "Complétez le prompt système de blog_agent pour qu'il impose toutes les cibles de la cellule 45/47.",
                    data: {
                        defaultText: "Vous êtes éditeur d'un blog technique. Utilisez les outils de rédaction puis évaluez ces cibles :\n- Score Flesch : 60 ou plus\n",
                        checks: [
                            { label: "Cible Score Flesch >= 60", regex: "(flesch|60)" },
                            { label: "Cible longueur moyenne de phrase <= 22 mots", regex: "22" },
                            { label: "Cible zéro mot faible", regex: "(zéro|0).*mot(s)?\\s*faible" },
                            { label: "Exiger valeur mesurée, correction et verdict en une phrase", regex: "(verdict|mesuré|corriger)" }
                        ]
                    },
                    hints: [
                        "Incluez explicitement les nombres 60, 22 et « zéro mot faible » (ou « 0 mot faible »).",
                        "Terminez en demandant un verdict global en une phrase."
                    ],
                    explanation: "blog_prompt transforme les mêmes mesures MCP en critères d'acceptation éditoriaux chiffrés."
                },
                {
                    id: "11B",
                    title: "Auditer academic_text avec tools.js face aux cibles du blog",
                    type: "tools-lab",
                    prompt: "Exécutez les 5 outils sur academic_text (cellule 46) et comparez les mesures obtenues aux 3 cibles blog.",
                    data: {
                        defaultTextKey: "academic",
                        toolsToRun: ["word_count", "readability_score", "find_weak_words", "find_long_sentences", "find_repeated_words"],
                        question: "Quel est le verdict exact pour academic_text face aux 3 cibles (Flesch ≥ 60, phrase ≤ 22 mots, 0 mot faible) ?",
                        options: [
                            "Échec sur la lisibilité (Flesch = -29.5 < 60) et la longueur (36.0 > 22 mots), mais cible mots faibles atteinte (0 mot faible)",
                            "Toutes les 3 cibles sont atteintes (Flesch = 65.0, 18 mots/phrase, 0 mot faible)",
                            "Échec uniquement sur les mots faibles (6 occurrences) et réussite en lisibilité"
                        ],
                        correctOption: 0
                    },
                    hints: [
                        "academic_text est une seule phrase de 36 mots sans mots faibles familiers, mais avec de longs mots latins/techniques.",
                        "Cliquez sur « ▶ Exécuter les outils MCP » et lisez readability_score.score (-29.5) et avg_sentence_length (36.0)."
                    ],
                    explanation: "Exact ! academic_text obtient 0 mot faible mais échoue lourdement sur Flesch (-29.5) et la longueur de phrase (36 mots en une seule phrase)."
                }
            ],
            takeaway: [
                "Adapter l'assistant à un nouveau style rédactionnel (blog, académique, email) ne nécessite ni nouveau serveur ni nouveaux outils : seul le prompt change.",
                "Sur academic_text, Flesch vaut -29.5 et la phrase fait 36 mots : deux cibles du blog échouent malgré 0 mot faible."
            ]
        },

        // =====================================================================
        // ÉTAPE 12 : RÉSUMÉ, CONCEPTS APPLIQUÉS & PROCHAINES ÉTAPES
        // =====================================================================
        {
            id: 12,
            tpSection: "Section 7 — Résumé & Prochaines étapes",
            exerciseLabel: null,
            title: "Synthèse du TP4 et pistes d'extension",
            objective: "Consolider les 7 concepts appliqués du tableau récapitulatif et identifier les extensions possibles de votre architecture MCP.",
            conceptBox: `
                <p>Bravo ! Vous avez parcouru l'ensemble de <code>TP4_mcp_langgraph_usecase.ipynb</code> : conception d'outils déterministes, serveur FastMCP, connexion <code>MultiServerMCPClient</code>, agent ReAct et exercices d'extension.</p>
            `,
            svgUnlock: ["box-agent", "box-client", "box-server", "edge-agent-client", "edge-client-server", "tool-word_count", "tool-readability_score", "tool-find_weak_words", "tool-find_long_sentences", "tool-find_repeated_words"],
            serverCode: null,
            notebookCode: `# 🎉 Parcours TP4 complet !
# Vous disposez maintenant de writing_server.py (5 outils MCP)
# et du code complet client + ReAct + blog_agent dans l'onglet Notebook.`,
            tasks: [
                {
                    id: "12A",
                    title: "Synthèse des 7 concepts appliqués du TP4",
                    type: "match-pairs",
                    prompt: "Associez chaque concept de la cellule 48 à ce que vous avez concrètement réalisé.",
                    data: {
                        pairs: [
                            { left: "Model Context Protocol", right: "Construit un serveur connectable par tout client MCP" },
                            { left: "Serveur FastMCP", right: "Utilisé @mcp.tool() pour transformer des fonctions Python en outils" },
                            { left: "Transport stdio", right: "Lancé le serveur en sous-processus et communiqué en stdin/stdout" },
                            { left: "Adaptateurs client MCP", right: "Converti les outils MCP en objets LangChain Tool" },
                            { left: "Pattern ReAct", right: "Utilisé create_react_agent pour une boucle raisonnement + outils" },
                            { left: "Prompting outillé", right: "Rédigé des prompts système qui forcent l'agent à citer les mesures" },
                            { left: "Extension & adaptation", right: "Ajouté un outil et créé un agent spécialisé style blog" }
                        ]
                    },
                    hints: [
                        "Consultez le tableau « Concepts appliqués » à la fin du notebook (cellule 48).",
                        "Chaque concept correspond mot pour mot à une des étapes que vous venez de valider."
                    ],
                    explanation: "Vous maîtrisez désormais la chaîne complète MCP + LangGraph de bout en bout."
                },
                {
                    id: "12B",
                    title: "Aller plus loin avec votre serveur MCP (Prochaines étapes)",
                    type: "qcm",
                    prompt: "Laquelle de ces affirmations décrit correctement une extension fidèle à la section « Prochaines étapes » du TP ?",
                    data: {
                        options: [
                            "On peut pointer Claude Desktop ou connecter d'autres serveurs MCP vers le même writing_server.py, ou ajouter des Resources (ex. guide de style)",
                            "Pour utiliser Claude Desktop, il faut réécrire les 5 fonctions en JavaScript sans FastMCP",
                            "Un client MCP ne peut jamais se connecter à plus d'un serveur MCP simultanément"
                        ],
                        correctIndex: 0
                    },
                    hints: [
                        "MultiServerMCPClient porte bien son nom : il peut connecter plusieurs serveurs MCP en parallèle.",
                        "Claude Desktop parle nativement MCP sur stdio."
                    ],
                    explanation: "MultiServerMCPClient supporte plusieurs serveurs simultanés, et tout client MCP compatible (Claude Desktop, Cursor) réutilise writing_server.py tel quel."
                }
            ],
            takeaway: [
                "Vous disposez d'un assistant transparent où chaque diagnostic s'appuie sur des outils Python déterministes exposés via MCP.",
                "Le même serveur MCP peut être enrichi (ressources, détection de voix passive) et branché à plusieurs clients sans réécriture."
            ]
        }
    ]
};
