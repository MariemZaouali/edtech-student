/**
 * MINI JEU DE DONNÉES PÉDAGOGIQUE (60 PAGES, ~220 ARÊTES DIRIGÉES)
 * Génération 100 % déterministe via PRNG mulberry32(42).
 * Schéma conforme à users.csv et edges_follow.csv du TP5 (MUSAE Facebook).
 */
(function (root, factory) {
    if (typeof module === "object" && module.exports) {
        module.exports = factory();
    } else {
        root.TP5_TOY_DATA = factory();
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

    const ALL_TOPICS = [
        "politician", "company", "tv_show", "news", "brand",
        "community", "sports", "music", "education", "health", "technology"
    ];

    const TOPIC_COLORS = {
        politician: "#f43f5e",
        company: "#38bdf8",
        tv_show: "#a855f7",
        news: "#f59e0b",
        brand: "#ec4899",
        community: "#10b981",
        sports: "#22c55e",
        music: "#8b5cf6",
        education: "#06b6d4",
        health: "#14b8a6",
        technology: "#6366f1"
    };

    function generateToyDataset(seed = 42) {
        const rand = mulberry32(seed);

        // Profils structurés : garantie des 11 thèmes (dont 7 pages 'education'),
        // hubs influents et pages périphériques.
        const blueprints = [
            // Politician & News cluster (14 pages)
            { login: "senat_officiel", name: "Sénat Officiel", primary: "politician", extra: ["news"], hub: true },
            { login: "maire_metropole", name: "Maire Métropole", primary: "politician", extra: ["community"], hub: true },
            { login: "depute_centre", name: "Député Centre", primary: "politician", extra: [], hub: false },
            { login: "parlement_direct", name: "Parlement Direct", primary: "politician", extra: ["tv_show"], hub: false },
            { login: "ministre_numerique", name: "Ministre Numérique", primary: "politician", extra: ["technology"], hub: true },
            { login: "observatoire_public", name: "Observatoire Public", primary: "politician", extra: ["education"], hub: false },
            { login: "info_24h", name: "Info 24h", primary: "news", extra: ["politician"], hub: true },
            { login: "gazette_nationale", name: "Gazette Nationale", primary: "news", extra: ["company"], hub: false },
            { login: "radio_matin", name: "Radio Matin", primary: "news", extra: ["music"], hub: false },
            { login: "revue_eco", name: "Revue Économie", primary: "news", extra: ["company"], hub: false },
            { login: "journal_local", name: "Journal Local", primary: "news", extra: ["community"], hub: false },

            // Company & Brand cluster (13 pages)
            { login: "nova_corp", name: "Nova Corp", primary: "company", extra: ["technology"], hub: true },
            { login: "alpha_ventures", name: "Alpha Ventures", primary: "company", extra: ["brand"], hub: true },
            { login: "atelier_industrie", name: "Atelier Industrie", primary: "company", extra: [], hub: false },
            { login: "logistique_nord", name: "Logistique Nord", primary: "company", extra: [], hub: false },
            { login: "banque_horizon", name: "Banque Horizon", primary: "company", extra: ["news"], hub: false },
            { login: "energie_verte", name: "Énergie Verte SA", primary: "company", extra: ["community"], hub: false },
            { login: "maison_lumiere", name: "Maison Lumière", primary: "brand", extra: ["company"], hub: true },
            { login: "sportwear_pro", name: "SportWear Pro", primary: "brand", extra: ["sports"], hub: false },
            { login: "cafe_etoile", name: "Café Étoile", primary: "brand", extra: [], hub: false },
            { login: "studio_son", name: "Studio Son", primary: "brand", extra: ["music"], hub: false },
            { login: "montres_alpin", name: "Montres Alpin", primary: "brand", extra: [], hub: false },

            // TV Show, Music, Sports & Community (17 pages)
            { login: "serie_horizons", name: "Série Horizons", primary: "tv_show", extra: ["music"], hub: true },
            { login: "show_soir", name: "Le Show du Soir", primary: "tv_show", extra: ["news"], hub: false },
            { login: "documentaire_tv", name: "Documentaire TV", primary: "tv_show", extra: ["education"], hub: false },
            { login: "cinema_hebdo", name: "Cinéma Hebdo", primary: "tv_show", extra: ["brand"], hub: false },
            { login: "orchestre_live", name: "Orchestre Live", primary: "music", extra: ["tv_show"], hub: true },
            { login: "label_indie", name: "Label Indie", primary: "music", extra: ["community"], hub: false },
            { login: "festival_ete", name: "Festival Été", primary: "music", extra: [], hub: false },
            { login: "club_football", name: "Club Football", primary: "sports", extra: ["community"], hub: true },
            { login: "marathon_ville", name: "Marathon Ville", primary: "sports", extra: ["health"], hub: false },
            { login: "basket_pro", name: "Basket Pro", primary: "sports", extra: ["brand"], hub: false },
            { login: "voile_atlantique", name: "Voile Atlantique", primary: "sports", extra: [], hub: false },
            { login: "forum_citoyen", name: "Forum Citoyen", primary: "community", extra: ["politician"], hub: true },
            { login: "benevoles_unis", name: "Bénévoles Unis", primary: "community", extra: ["health"], hub: false },
            { login: "club_jardinage", name: "Club Jardinage", primary: "community", extra: [], hub: false },
            { login: "collectif_quartier", name: "Collectif Quartier", primary: "community", extra: [], hub: false },

            // Education (7 pages garanties), Health & Technology (22 pages au total sur les 3 derniers blocs -> ajustons exactement à 60)
            { login: "univ_enit_sciences", name: "Université ENIT Sciences", primary: "education", extra: ["technology"], hub: true },
            { login: "academie_ia", name: "Académie IA", primary: "education", extra: ["technology"], hub: true },
            { login: "lycee_pilote", name: "Lycée Pilote", primary: "education", extra: ["community"], hub: false },
            { login: "mooc_ouvert", name: "MOOC Ouvert", primary: "education", extra: [], hub: false },
            { login: "labo_pedagogie", name: "Labo Pédagogie", primary: "education", extra: ["health"], hub: false },
            { login: "bibliotheque_uni", name: "Bibliothèque Universitaire", primary: "education", extra: [], hub: false },
            { login: "ecole_codeurs", name: "École des Codeurs", primary: "education", extra: ["technology"], hub: false },

            // Health & Technology (16 pages -> total = 11+11+15+7+16 = 60 !)
            { login: "hopital_central", name: "Hôpital Central", primary: "health", extra: ["community"], hub: true },
            { login: "institut_sante", name: "Institut Santé", primary: "health", extra: ["education"], hub: false },
            { login: "nutrition_info", name: "Nutrition Info", primary: "health", extra: [], hub: false },
            { login: "medtech_care", name: "MedTech Care", primary: "health", extra: ["technology"], hub: false },
            { login: "sport_sante", name: "Sport & Santé", primary: "health", extra: ["sports"], hub: false },
            { login: "cloud_compute", name: "Cloud Compute", primary: "technology", extra: ["company"], hub: true },
            { login: "open_data_lab", name: "Open Data Lab", primary: "technology", extra: ["education"], hub: false },
            { login: "cyber_defense", name: "Cyber Défense", primary: "technology", extra: ["news"], hub: false },
            { login: "robotique_atelier", name: "Robotique Atelier", primary: "technology", extra: [], hub: false },
            { login: "ai_research_hub", name: "AI Research Hub", primary: "technology", extra: ["company"], hub: true },

            // 6 pages supplémentaires (mix thèmes + nœuds périphériques)
            { login: "web_radio_jeune", name: "Web Radio Jeune", primary: "music", extra: [], peripheral: true },
            { login: "startup_locale", name: "Startup Locale", primary: "company", extra: ["technology"], peripheral: true },
            { login: "gazette_campus", name: "Gazette Campus", primary: "news", extra: ["education"], peripheral: true },
            { login: "conseil_regional", name: "Conseil Régional", primary: "politician", extra: [], peripheral: true },
            { login: "clinique_parc", name: "Clinique du Parc", primary: "health", extra: [], peripheral: true },
            { login: "club_echecs", name: "Club Échecs", primary: "community", extra: [], peripheral: true }
        ];

        const users = blueprints.map((bp, idx) => {
            const rawList = [bp.primary, ...bp.extra];
            // Mélanger volontairement majuscules et 3 formats bruts comme dans users.csv réel
            let topicsRaw;
            const cased = rawList.map((t, k) => (k === 0 && idx % 3 === 0) ? t.charAt(0).toUpperCase() + t.slice(1) : t);
            if (idx % 3 === 0) {
                topicsRaw = cased; // format liste
            } else if (idx % 3 === 1) {
                topicsRaw = JSON.stringify(cased); // format JSON string '["..."]'
            } else {
                topicsRaw = cased.join(" | "); // format pipe "a|b"
            }

            const basePosts = bp.hub ? 28 + Math.floor(rand() * 35) : bp.peripheral ? 2 + Math.floor(rand() * 6) : 8 + Math.floor(rand() * 20);
            const followers = bp.hub ? 40000 + Math.floor(rand() * 90000) : bp.peripheral ? 400 + Math.floor(rand() * 1800) : 4000 + Math.floor(rand() * 22000);
            const following = 20 + Math.floor(rand() * 320);

            return {
                login: bp.login,
                name: bp.name,
                company: bp.primary === "company" ? bp.name : `${bp.primary.toUpperCase()} Org`,
                followers,
                following,
                posts_30d: basePosts,
                topics: topicsRaw,
                primaryTopic: bp.primary,
                bio: `Page officielle ${bp.name} (${rawList.join(", ")}).`,
                isHub: Boolean(bp.hub),
                isPeripheral: Boolean(bp.peripheral)
            };
        });

        const edgeSet = new Set();
        const edges = [];

        function addEdge(src, dst) {
            if (!src || !dst || src === dst) return;
            const key = `${src}=>${dst}`;
            if (edgeSet.has(key)) return;
            edgeSet.add(key);
            edges.push({ src, dst, etype: "FOLLOW" });
        }

        const hubs = users.filter(u => u.isHub).map(u => u.login);
        const nonPeripherals = users.filter(u => !u.isPeripheral).map(u => u.login);
        const byTopic = {};
        users.forEach(u => {
            if (!byTopic[u.primaryTopic]) byTopic[u.primaryTopic] = [];
            byTopic[u.primaryTopic].push(u.login);
        });

        // 1. Liens intra-thèmes (renforce k-core et clustering)
        Object.values(byTopic).forEach((group) => {
            for (let i = 0; i < group.length; i++) {
                const a = group[i];
                const b = group[(i + 1) % group.length];
                addEdge(a, b);
                if (group.length >= 3 && i % 2 === 0) {
                    addEdge(a, group[(i + 2) % group.length]);
                }
            }
        });

        // 2. Attachement préférentiel vers les hubs (crée de forts degrés entrants + cycles)
        users.forEach((u, idx) => {
            if (u.isPeripheral) {
                // Chaque nœud périphérique n'a qu'1 ou 2 arêtes vers un pair thématique ou un hub
                const targetPool = byTopic[u.primaryTopic] || hubs;
                addEdge(u.login, targetPool[0]);
                return;
            }
            const h1 = hubs[idx % hubs.length];
            const h2 = hubs[(idx * 3 + 5) % hubs.length];
            addEdge(u.login, h1);
            if (rand() > 0.25) addEdge(u.login, h2);
        });

        // 3. Compléter jusqu'à ~220 arêtes dirigées inter-communautés
        let guard = 0;
        while (edges.length < 220 && guard < 2000) {
            guard += 1;
            const s = nonPeripherals[Math.floor(rand() * nonPeripherals.length)];
            const pickHub = rand() < 0.45;
            const pool = pickHub ? hubs : nonPeripherals;
            const d = pool[Math.floor(rand() * pool.length)];
            addEdge(s, d);
        }

        // Coordonnées 2D déterministes pré-positionnées en anneaux communautaires
        // (évite toute superposition et rend le SVG lisible instantanément)
        const topicIndex = {};
        ALL_TOPICS.forEach((t, i) => { topicIndex[t] = i; });
        const topicOffsets = {};

        const positions = {};
        users.forEach((u) => {
            const tIdx = topicIndex[u.primaryTopic] || 0;
            const localIdx = topicOffsets[u.primaryTopic] || 0;
            topicOffsets[u.primaryTopic] = localIdx + 1;

            const sectorAngle = (tIdx / ALL_TOPICS.length) * Math.PI * 2 - Math.PI / 2;
            const baseR = u.isHub ? 105 : u.isPeripheral ? 175 : 142;
            const jitterA = ((localIdx - 2.2) * 0.14) + (rand() - 0.5) * 0.06;
            const jitterR = (rand() - 0.5) * 20;
            const angle = sectorAngle + jitterA;
            const r = baseR + jitterR;

            positions[u.login] = {
                x: Math.round((220 + r * Math.cos(angle)) * 10) / 10,
                y: Math.round((185 + r * Math.sin(angle)) * 10) / 10
            };
        });

        return {
            seed,
            note: "Mini-réseau pédagogique de 60 pages ; le TP réel utilise le réseau MUSAE Facebook (22 000+ pages, 300 000+ arêtes).",
            scaleConfig: {
                toyFallbackSeeds: 20,
                toyTopN: 40,
                toyEx1MinNodes: 15,
                ex2MinNodes: 3
            },
            allTopics: ALL_TOPICS.slice(),
            topicColors: { ...TOPIC_COLORS },
            users,
            edges,
            positions
        };
    }

    return generateToyDataset(42);
}));
