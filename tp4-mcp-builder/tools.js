/**
 * PORT JAVASCRIPT DÉTERMINISTE DES OUTILS MCP DE writing_server.py
 * Conforme cellule 25 et cellule 44 de TP4_mcp_langgraph_usecase.ipynb.
 * Toutes les mesures sont calculées réellement et sans appel LLM ni réseau.
 */
(function (root, factory) {
    if (typeof module === "object" && module.exports) {
        module.exports = factory();
    } else {
        root.TP4_TOOLS = factory();
    }
}(typeof self !== "undefined" ? self : this, function () {
    "use strict";

    // Mots faibles exacts du serveur MCP (Cellule 25)
    // Note pédagogique : "a lot" est présent dans l'ensemble du notebook, mais
    // re.findall(r"\b\w+\b", ...) découpe en mots simples ("a", "lot") donc ne le matche pas.
    const WEAK_WORDS = new Set([
        "very", "really", "just", "quite", "actually", "basically",
        "literally", "perhaps", "somewhat", "rather", "slightly",
        "that", "things", "stuff", "a lot"
    ]);

    // Stopwords exacts de l'Exercice 1 (Cellule 44)
    const STOPWORDS = new Set([
        "the", "a", "an", "and", "or", "but", "of", "to", "in", "on",
        "is", "are", "was", "were", "be", "been", "it", "that", "this",
        "for", "with", "as", "at", "by", "from", "i", "you", "we", "they",
        "he", "she", "his", "her", "our", "their", "my", "your"
    ]);

    const WORD_RE = /[\p{L}\p{N}_]+/gu;

    function extractWords(text) {
        const str = String(text || "");
        return str.match(WORD_RE) || [];
    }

    function round1(value) {
        const scaled = value * 10;
        const floored = Math.floor(scaled);
        const diff = scaled - floored;
        // Arrondi half-to-even cohérent avec Python round(x, 1)
        if (Math.abs(diff - 0.5) < 1e-9) {
            return (floored % 2 === 0 ? floored : floored + 1) / 10;
        }
        return Math.round(scaled) / 10;
    }

    function _splitSentences(text) {
        const trimmed = String(text || "").trim();
        if (!trimmed) return [];
        return trimmed.split(/(?<=[.!?])\s+/).filter(Boolean);
    }

    function _countSyllables(word) {
        const w = String(word || "").toLowerCase();
        if (!w) return 0;
        const vowels = "aeiouy";
        let count = 0;
        let prevWasVowel = false;
        for (let i = 0; i < w.length; i += 1) {
            const isVowel = vowels.includes(w[i]);
            if (isVowel && !prevWasVowel) {
                count += 1;
            }
            prevWasVowel = isVowel;
        }
        if (w.endsWith("e") && count > 1) {
            count -= 1;
        }
        return Math.max(count, 1);
    }

    function word_count(text) {
        const str = String(text || "");
        const words = extractWords(str);
        const sentences = _splitSentences(str);
        const avg = sentences.length > 0 ? round1(words.length / sentences.length) : 0;
        return {
            words: words.length,
            sentences: sentences.length,
            characters: str.length,
            avg_sentence_length: avg
        };
    }

    function readability_score(text) {
        const str = String(text || "");
        const words = extractWords(str);
        const sentences = _splitSentences(str);
        if (words.length === 0 || sentences.length === 0) {
            return {
                score: 0,
                interpretation: "Texte insuffisant pour être évalué."
            };
        }
        const syllables = words.reduce((acc, w) => acc + _countSyllables(w), 0);
        const raw = 206.835 - 1.015 * (words.length / sentences.length) - 84.6 * (syllables / words.length);
        const score = round1(raw);

        let interpretation;
        if (score >= 70) {
            interpretation = "Facile à lire (environ niveau 7e).";
        } else if (score >= 60) {
            interpretation = "Anglais courant (environ niveau 8e-9e).";
        } else if (score >= 50) {
            interpretation = "Assez difficile (10e-12e).";
        } else if (score >= 30) {
            interpretation = "Difficile (niveau universitaire).";
        } else {
            interpretation = "Très difficile (niveau troisième cycle).";
        }
        return { score, interpretation };
    }

    function find_weak_words(text) {
        const words = extractWords(String(text || "").toLowerCase());
        const occurrences = {};
        let total = 0;
        for (const w of words) {
            if (WEAK_WORDS.has(w)) {
                occurrences[w] = (occurrences[w] || 0) + 1;
                total += 1;
            }
        }
        return {
            count: total,
            occurrences
        };
    }

    function find_long_sentences(text, max_words = 25) {
        const threshold = Number.isFinite(Number(max_words)) ? Number(max_words) : 25;
        const flagged = [];
        for (const s of _splitSentences(text)) {
            const wc = extractWords(s).length;
            if (wc > threshold) {
                flagged.push({ sentence: s, word_count: wc });
            }
        }
        return {
            count: flagged.length,
            sentences: flagged
        };
    }

    function find_repeated_words(text, min_repeats = 3) {
        const threshold = Number.isFinite(Number(min_repeats)) ? Number(min_repeats) : 3;
        const words = extractWords(String(text || "").toLowerCase());
        const counts = {};
        for (const w of words) {
            if (STOPWORDS.has(w) || w.length < 3) {
                continue;
            }
            counts[w] = (counts[w] || 0) + 1;
        }
        const repeated = {};
        for (const [w, n] of Object.entries(counts)) {
            if (n >= threshold) {
                repeated[w] = n;
            }
        }
        return {
            count: Object.keys(repeated).length,
            words: repeated
        };
    }

    function runAllTools(text, options = {}) {
        const maxWords = options.max_words !== undefined ? options.max_words : 25;
        const minRepeats = options.min_repeats !== undefined ? options.min_repeats : 3;
        return {
            word_count: word_count(text),
            readability_score: readability_score(text),
            find_weak_words: find_weak_words(text),
            find_long_sentences: find_long_sentences(text, maxWords),
            find_repeated_words: find_repeated_words(text, minRepeats)
        };
    }

    return {
        WEAK_WORDS: Array.from(WEAK_WORDS),
        STOPWORDS: Array.from(STOPWORDS),
        _splitSentences,
        _countSyllables,
        word_count,
        readability_score,
        find_weak_words,
        find_long_sentences,
        find_repeated_words,
        runAllTools
    };
}));
