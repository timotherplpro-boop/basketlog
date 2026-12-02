// Textes du parcours « Devenir créateur » (page /createurs), par langue. Français d'abord (02/12/2026) ; l'anglais et l'espagnol
// s'ajoutent ici sous la même forme (une clé de plus dans COPY), la page retombe sur le français tant qu'une langue manque.
// Les chiffres (40 %, 4,00 €, 40 €…) arrivent en paramètre depuis lib/createurs-onboarding.js : rien n'est écrit en dur ici.
// Aucune dépendance (tests sous Node : tests/createurs.mjs). Pas de vocabulaire de paris : Basketlog est un outil d'analyse.
const NB = " "; // espace insécable : « 40 % », « gagner ? », « 1 000 € » ne se coupent jamais en fin de ligne

export const COPY = {
  fr: {
    lang: "fr",
    locale: "fr-FR",
    dialog: "Parcours créateur Basketlog",
    back: "Retour",
    counters: { 1: "Q1", 2: "Q2", 3: "Q3", 4: "Q4", 5: "Final" },
    tiers: { rookie: "Rookie", titulaire: "Titulaire", allstar: "All-Star", mvp: "MVP" },
    tierWord: "Palier",
    eur: (s) => `${s}${NB}€`,

    q1: {
      eyebrow: "Q1 · Ton équipe",
      title: `Quelle équipe supportes-tu${NB}?`,
      sub: "On construit tes matchs et tes vidéos autour d'elle.",
      tabs: "Compétition",
      nba: "NBA",
      euro: "EuroLeague",
      search: "Rechercher une équipe",
      none: "Aucune équipe trouvée.",
      next: (team) => (team ? `Continuer avec ${team.nick}` : "Choisis une équipe"),
    },

    q2: {
      eyebrow: "Q2 · Ton objectif",
      title: `Combien d'euros souhaites-tu gagner${NB}?`,
      sub: (p) => `Par mois. Tu touches ${p.pct}${NB}% de chaque abonnement, chaque mois, tant que l'abonné reste.`,
      perMonth: "par mois",
      slider: "Montant souhaité par mois, en euros",
      chips: "Montants proposés",
      subs: "abonnés Pro actifs pour y arriver",
      perDay: "par jour en moyenne",
      next: "Valider mon objectif",
    },

    q3: {
      eyebrow: "Q3 · Ton style",
      title: `C'est quoi ton style de jeu${NB}?`,
      sub: "Choisis ton poste. On écrit tes accroches vidéo dans ce style.",
      sampleEmpty: "Choisis un poste pour voir ton accroche.",
      sampleCap: (style) => (style ? `Accroche vidéo · ${style}` : "Aperçu de ton accroche"),
      next: (style) => (style ? `Continuer avec ${style.art}` : "Choisis ton poste"),
    },

    q4: {
      eyebrow: "Q4 · Tes paiements",
      title: `Sur quoi veux-tu recevoir tes paiements${NB}?`,
      sub: "Choisis le moyen qui t'arrange.",
      note: "On ne te demande aucune coordonnée bancaire ici.",
      next: (pay) => (pay ? "Voir mon potentiel" : "Choisis un moyen de paiement"),
    },

    final: {
      eyebrow: "Final · Ton potentiel",
      title: "Ton potentiel avec Basketlog",
      sub: (p) => `Calculé à partir de ton objectif et de ta commission de ${p.pct}${NB}%.`,
      goal: "Ton objectif",
      perMonthCur: `€ / mois`,
      perDay: (n) => `soit environ ${n}${NB}€ par jour`,
      donut: (p) => `${p.pct} % de commission pour toi`,
      subs: "abonnés Pro actifs",
      revenue: "de CA HT par mois",
      perSub: "par abonné et par mois",
      recurringHead: `Récurrent${NB}:`,
      recurring: (money) => `${money} chaque mois pour chaque abonné Pro, tant qu'il reste abonné.`,
      lifetimeHead: `Lifetime${NB}:`,
      lifetime: (money) => `${money} pour chaque vente, versés en une seule fois.`,
      audienceHead: `Pour ton audience${NB}:`,
      audience: "ton code lui donne une remise sur son abonnement. Son pourcentage se règle avec nous.",
      style: (title) => `Style ${title}`,
      disclaimer: "Montants hors taxes. Estimation fondée sur ton objectif, pas une promesse de revenus.",
      next: "Générer mes matchs",
    },

    // Écran de recherche : les quatre réponses de la personne se valident une à une pendant l'attente (lignes « rows », dans
    // l'ordre des questions), puis deux étapes fixes. Un seuil de progression par ligne : LOAD_THRESHOLDS (lib/createurs-onboarding.js).
    load: {
      eyebrow: "Recherche · En cours",
      title: "On cherche tes matchs",
      titleAgain: "On relance la recherche",
      sub: "On croise tes 4 réponses, une par une.",
      live: "Recherche",
      shotClock: "Shot clock",
      bar: "Avancement de la recherche",
      phases: ["Lecture de tes réponses", "Analyse en cours", "Presque prêt", "Terminé"],
      states: { todo: "en attente", active: "en cours", done: "terminé" },
      goalValue: (money) => `${money}${NB}/${NB}mois`,
      rows: [
        { id: "team", label: "Équipe", doing: "Lecture du calendrier…" },
        { id: "goal", label: "Objectif", doing: "Calcul de l'objectif…" },
        { id: "style", label: "Style", doing: "Réglage de ton style…" },
        { id: "pay", label: "Paiement", doing: "Choix du paiement…" },
        { id: "odds", label: "Probabilités", doing: "Calcul des probabilités…", value: "Pour chaque match" },
        { id: "hooks", label: "Accroches", doing: "Écriture des accroches…", value: "Dans ton style" },
      ],
      cancel: "Annuler",
    },

    res: {
      eyebrow: "Prêt à jouer",
      title: "Tes matchs",
      sub: (team, style, gen) => `${team.nick} · style ${style.title} · version ${gen}`,
      regenerate: "Régénérer",
      previewBefore: `Aperçu${NB}: matchs et probabilités d'exemple. Les vrais matchs du jour sont sur `,
      previewLink: "Basketlog",
      previewAfter: ".",
      tabs: "Type de matchs",
      mine: "Mon équipe",
      others: "Autres matchs",
      confidence: "Confiance",
      hook: (style) => `Accroche vidéo · ${style}`,
      days: ["Demain", "Dans 2 jours", "Dans 3 jours", "Dans 4 jours", "Dans 5 jours", "Dans 6 jours"],
      home: "À domicile",
      away: "À l’extérieur",
      conf: { high: "élevée", mid: "moyenne", low: "prudente" },
      how: "Comment ça marche",
      steps: ["Tu rejoins le programme et tu reçois ton code créateur.", "Tu publies tes vidéos avec tes accroches.", "Tu suis tes gains sur ta page créateur."],
      join: "Rejoindre le programme créateurs",
      mailNote: (contact) => `Ton choix est déjà dans le mail. Écris-nous à ${contact}`,
    },

    // Corps du mail de « Rejoindre le programme ».
    mail: {
      subject: "Programme créateurs Basketlog",
      lines: (d) => [
        "Bonjour,",
        "",
        "Je souhaite rejoindre le programme créateurs Basketlog.",
        "",
        `Équipe : ${d.team}`,
        `Objectif : ${d.goal} € par mois`,
        `Style de jeu : ${d.style}`,
        `Paiement : ${d.pay}`,
        "",
        "Merci !",
      ],
    },

    // Six postes : le style des accroches vidéo. {T} = ton équipe, {O} = l'adversaire.
    styles: [
      { id: "meneur", num: "1", title: "Meneur", art: "le Meneur", desc: "Tu lis le jeu avant tout le monde : plan de jeu et tactique.", hooks: [
        "{T} – {O} : le plan de jeu en 30 secondes",
        "{T} – {O} : la clé tactique du match",
        "{T} contre {O} : le schéma à surveiller",
        "{T} – {O} : trois choses à regarder dès l’entre-deux",
      ] },
      { id: "arriere", num: "2", title: "Arrière", art: "l’Arrière", desc: "Tu vas droit au but : une idée, un chiffre, 20 secondes.", hooks: [
        "{T} – {O} : le chiffre à retenir avant le match",
        "{T} contre {O} : une seule stat, tout est dit",
        "20 secondes pour comprendre {T} – {O}",
        "{T} – {O} : un chiffre, un joueur, un match",
      ] },
      { id: "ailier", num: "3", title: "Ailier", art: "l’Ailier", desc: "Tu racontes le match : duels, rivalités et enjeux.", hooks: [
        "{T} – {O} : l’histoire derrière ce duel",
        "Ce qui se joue vraiment entre {T} et {O}",
        "{T} – {O} : le match raconté en 30 secondes",
        "{T} – {O} : les enjeux, simplement expliqués",
      ] },
      { id: "ailierfort", num: "4", title: "Ailier fort", art: "l’Ailier fort", desc: "Tu tranches : un avis net, assumé, sans détour.", hooks: [
        "{T} – {O} : mon avis, sans détour",
        "{T} contre {O} : je tranche, et j’assume",
        "{T} – {O} : ce que je pense vraiment",
        "{T} contre {O} : mon verdict avant le match",
      ] },
      { id: "pivot", num: "5", title: "Pivot", art: "le Pivot", desc: "Tu poses les faits : stats, historique, rien au hasard.", hooks: [
        "{T} – {O} : les chiffres qui comptent vraiment",
        "L’historique {T} – {O}, chiffres à l’appui",
        "{T} – {O} : ce que disent les 5 derniers matchs",
        "{T} – {O} : trois stats pour tout comprendre",
      ] },
      { id: "sixieme", num: "6", title: "Sixième homme", art: "le 6e homme", desc: "Tu sors du banc : l’outsider, le détail que tout le monde rate.", hooks: [
        "{T} – {O} : le détail que personne ne regarde",
        "L’outsider à surveiller dans {T} – {O}",
        "{T} – {O} : l’angle auquel personne ne pense",
        "{T} – {O} : le joueur du banc à surveiller",
      ] },
    ],
  },
};

// Textes de la langue demandée ; le français tant qu'une traduction n'existe pas.
export const copyFor = (lang) => COPY[lang] || COPY.fr;
