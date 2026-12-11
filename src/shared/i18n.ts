export type Locale = "es" | "en" | "pt-BR" | "fr" | "de" | "zh-CN";

export interface LocaleOption {
  code: Locale;
  label: string;
  short: string;
}

export const LOCALE_OPTIONS: LocaleOption[] = [
  { code: "es", label: "Español", short: "ES" },
  { code: "en", label: "English", short: "EN" },
  { code: "pt-BR", label: "Português (Brasil)", short: "PT-BR" },
  { code: "fr", label: "Français", short: "FR" },
  { code: "de", label: "Deutsch", short: "DE" },
  { code: "zh-CN", label: "简体中文", short: "中文" },
];

export const STORAGE_LOCALE_KEY = "dicelayer_locale";

export function normalizeLocale(raw?: string | null): Locale {
  if (!raw) return "es";
  const lower = raw.toLowerCase();
  if (lower.startsWith("pt")) return "pt-BR";
  if (lower.startsWith("en")) return "en";
  if (lower.startsWith("fr")) return "fr";
  if (lower.startsWith("de")) return "de";
  if (lower.startsWith("zh")) return "zh-CN";
  if (lower.startsWith("es")) return "es";
  return "en";
}

export function getInitialLocale(): Locale {
  if (typeof window === "undefined") return "es";
  const saved = window.localStorage.getItem(STORAGE_LOCALE_KEY);
  if (saved && LOCALE_OPTIONS.some((o) => o.code === saved)) {
    return saved as Locale;
  }
  return normalizeLocale(window.navigator.language);
}

export function saveLocale(locale: Locale): void {
  if (typeof window !== "undefined") {
    window.localStorage.setItem(STORAGE_LOCALE_KEY, locale);
  }
}

export interface Translations {
  // Common / Dice
  appSubtitleDm: string;
  qrTvShort: string;
  showQrTv: string;
  hideQrTv: string;
  clearTvDiceTitle: string;
  muteSoundTitle: string;
  unmuteSoundTitle: string;
  tabRoll: string;
  tabTvLan: string;
  tabHistory: string;
  diceHint: string;
  clear: string;
  onlyShort: string;
  quickShort: string;
  modifier: string;
  d20Mode: string;
  disadvantageShort: string;
  disadvantage: string;
  normal: string;
  advantage: string;
  whoRolls: string;
  labelOptional: string;
  labelPlaceholder: string;
  diceColor: string;
  rollOnTv: string;
  selectADie: string;
  selectAtLeastOneDie: string;
  rollingOnTv: string;
  rollingStatus: string;
  total: string;
  critBadge: string;
  fumbleBadge: string;
  // TV & LAN settings
  overlayScreenTitle: string;
  detectMonitors: string;
  primaryMonitorFallback: string;
  screenPrimaryLabel: (idx: number, w: number, h: number) => string;
  screenSecondaryLabel: (idx: number, w: number, h: number) => string;
  overlayActive: string;
  overlayHidden: string;
  clickThroughOn: string;
  clickThroughOff: string;
  autoFadeLabel: string;
  diceScaleLabel: string;
  languageLabel: string;
  mobileLanTitle: string;
  stopServer: string;
  startWifi: string;
  lanDescription: string;
  copyLinkTitle: string;
  copyLinkError: string;
  rollsEnabled: string;
  rollsPaused: string;
  firewallHint: string;
  connectedPlayers: (count: number) => string;
  nobodyConnected: string;
  // History
  sessionHistoryTitle: string;
  clearAll: string;
  noRollsYet: string;
  // Overlay QR card
  qrCardTitle: string;
  qrCardSubtitle: string;
  // Mobile UI
  mobileProfileSubtitle: string;
  playerNameLabel: string;
  playerNamePlaceholder: string;
  yourDiceColor: string;
  enterNameError: string;
  joinTable: string;
  connectedToTv: string;
  reconnecting: string;
  tableHistoryBtn: string;
  recentTableRolls: string;
  backToDice: string;
  noRecordedRolls: string;
  yourLastResult: string;
  chooseYourDice: string;
  mobileLabelPlaceholder: string;
  dmPausedBanner: string;
  wsErrPaused: string;
  wsErrInvalidDice: string;
  wsErrInvalidMsg: string;
  // Quick labels & Color names
  quickLabels: string[];
  colorNames: Record<string, string>;
}

export const TRANSLATIONS: Record<Locale, Translations> = {
  es: {
    appSubtitleDm: "Panel del Master",
    qrTvShort: "QR TV",
    showQrTv: "Mostrar QR en la TV",
    hideQrTv: "Ocultar QR de la TV",
    clearTvDiceTitle: "Limpiar dados de la TV",
    muteSoundTitle: "Silenciar sonido",
    unmuteSoundTitle: "Activar sonido",
    tabRoll: "Lanzar",
    tabTvLan: "TV y Celulares",
    tabHistory: "Historial",
    diceHint: "Dados (clic suma · clic der. resta)",
    clear: "Limpiar",
    onlyShort: "Solo",
    quickShort: "Rápido",
    modifier: "Modificador",
    d20Mode: "Modo d20",
    disadvantageShort: "Desvent.",
    disadvantage: "Desventaja",
    normal: "Normal",
    advantage: "Ventaja",
    whoRolls: "Quién tira",
    labelOptional: "Etiqueta (opcional)",
    labelPlaceholder: "Ej: Ataque, Sigilo…",
    diceColor: "Color del dado",
    rollOnTv: "Lanzar en TV",
    selectADie: "Selecciona algún dado",
    selectAtLeastOneDie: "Elige al menos un dado antes de lanzar.",
    rollingOnTv: "Rodando en la TV…",
    rollingStatus: "Lanzando…",
    total: "Total",
    critBadge: "¡Crítico Natural!",
    fumbleBadge: "¡Pifia Natural!",
    overlayScreenTitle: "Pantalla del Overlay (TV)",
    detectMonitors: "Detectar",
    primaryMonitorFallback: "Monitor principal",
    screenPrimaryLabel: (i, w, h) => `Pantalla ${i} (Principal) — ${w}×${h}`,
    screenSecondaryLabel: (i, w, h) =>
      `Pantalla ${i} (Secundaria / TV) — ${w}×${h}`,
    overlayActive: "Overlay Activo",
    overlayHidden: "Oculto",
    clickThroughOn: "Click-through: ON",
    clickThroughOff: "Click-through: OFF",
    autoFadeLabel: "Desvanecer tras tirada",
    diceScaleLabel: "Tamaño de dados 3D",
    languageLabel: "Idioma",
    mobileLanTitle: "Modo Celulares (Wi-Fi Local)",
    stopServer: "Detener",
    startWifi: "Activar Wi-Fi",
    lanDescription:
      "Activa el servidor local para que tus jugadores escaneen un código QR en la TV y lancen dados desde sus celulares con su nombre y color.",
    copyLinkTitle: "Copiar enlace",
    copyLinkError: "No se pudo copiar la URL.",
    rollsEnabled: "Tiradas habilitadas",
    rollsPaused: "Tiradas pausadas",
    firewallHint:
      "Asegúrate de estar en el mismo Wi-Fi. Si Windows pide permiso de Firewall, acepta en red privada.",
    connectedPlayers: (n) => `Jugadores conectados (${n})`,
    nobodyConnected: "Nadie conectado todavía…",
    sessionHistoryTitle: "Últimas tiradas de la sesión",
    clearAll: "Borrar todo",
    noRollsYet: "Todavía no se ha lanzado ningún dado en esta sesión.",
    qrCardTitle: "¡Lanza desde tu celular!",
    qrCardSubtitle: "Conéctate al mismo Wi-Fi y escanea el código",
    mobileProfileSubtitle:
      "Configura tu nombre y color para lanzar dados en la TV",
    playerNameLabel: "Nombre del personaje o jugador",
    playerNamePlaceholder: "Ej: Lyra, Thorin, Marcos…",
    yourDiceColor: "Color de tus dados",
    enterNameError: "Escribe tu nombre o el de tu personaje.",
    joinTable: "Entrar a la mesa",
    connectedToTv: "Conectado a la TV",
    reconnecting: "Reconectando…",
    tableHistoryBtn: "Mesa",
    recentTableRolls: "Tiradas recientes en la mesa",
    backToDice: "Volver a dados",
    noRecordedRolls: "Aún no hay tiradas registradas.",
    yourLastResult: "Tu último resultado",
    chooseYourDice: "Elige tus dados",
    mobileLabelPlaceholder: "Etiqueta opcional (ej: Ataque con Espada…)",
    dmPausedBanner:
      "El DM ha pausado temporalmente las tiradas de jugadores.",
    wsErrPaused: "El DM ha pausado las tiradas de jugadores.",
    wsErrInvalidDice: "Elige entre 1 y 25 dados válidos.",
    wsErrInvalidMsg: "Mensaje inválido.",
    quickLabels: [
      "Ataque",
      "Daño",
      "Iniciativa",
      "Salvación",
      "Percepción",
      "Sigilo",
    ],
    colorNames: {
      "#dc2626": "Carmesí",
      "#d97706": "Ámbar",
      "#059669": "Esmeralda",
      "#2563eb": "Zafiro",
      "#7c3aed": "Amatista",
      "#db2777": "Fucsia",
      "#0891b2": "Turquesa",
      "#334155": "Obsidiana",
    },
  },

  en: {
    appSubtitleDm: "GM Control Panel",
    qrTvShort: "TV QR",
    showQrTv: "Show QR on TV",
    hideQrTv: "Hide QR from TV",
    clearTvDiceTitle: "Clear dice from TV",
    muteSoundTitle: "Mute sound",
    unmuteSoundTitle: "Unmute sound",
    tabRoll: "Roll",
    tabTvLan: "TV & Phones",
    tabHistory: "History",
    diceHint: "Dice (left-click +1 · right-click −1)",
    clear: "Clear",
    onlyShort: "Only",
    quickShort: "Quick",
    modifier: "Modifier",
    d20Mode: "d20 Mode",
    disadvantageShort: "Disadv.",
    disadvantage: "Disadvantage",
    normal: "Normal",
    advantage: "Advantage",
    whoRolls: "Roller name",
    labelOptional: "Label (optional)",
    labelPlaceholder: "e.g. Attack, Stealth…",
    diceColor: "Dice color",
    rollOnTv: "Roll on TV",
    selectADie: "Select a die",
    selectAtLeastOneDie: "Choose at least one die before rolling.",
    rollingOnTv: "Rolling on TV…",
    rollingStatus: "Rolling…",
    total: "Total",
    critBadge: "Natural Critical!",
    fumbleBadge: "Natural Fumble!",
    overlayScreenTitle: "Overlay Display (TV)",
    detectMonitors: "Detect",
    primaryMonitorFallback: "Primary display",
    screenPrimaryLabel: (i, w, h) => `Display ${i} (Primary) — ${w}×${h}`,
    screenSecondaryLabel: (i, w, h) =>
      `Display ${i} (Secondary / TV) — ${w}×${h}`,
    overlayActive: "Overlay Active",
    overlayHidden: "Hidden",
    clickThroughOn: "Click-through: ON",
    clickThroughOff: "Click-through: OFF",
    autoFadeLabel: "Auto-fade after roll",
    diceScaleLabel: "3D dice scale",
    languageLabel: "Language",
    mobileLanTitle: "Mobile Players (Local Wi-Fi)",
    stopServer: "Stop",
    startWifi: "Start Wi-Fi",
    lanDescription:
      "Start the local server so players can scan a QR code on the TV and roll dice from their phones with their own name and color.",
    copyLinkTitle: "Copy link",
    copyLinkError: "Could not copy URL.",
    rollsEnabled: "Player rolls enabled",
    rollsPaused: "Player rolls paused",
    firewallHint:
      "Make sure devices are on the same Wi-Fi. If Windows prompts for Firewall access, allow private networks.",
    connectedPlayers: (n) => `Connected players (${n})`,
    nobodyConnected: "Nobody connected yet…",
    sessionHistoryTitle: "Recent session rolls",
    clearAll: "Clear all",
    noRollsYet: "No dice have been rolled in this session yet.",
    qrCardTitle: "Roll from your phone!",
    qrCardSubtitle: "Join the same Wi-Fi and scan the QR code",
    mobileProfileSubtitle:
      "Set your name and dice color to roll onto the TV",
    playerNameLabel: "Character or player name",
    playerNamePlaceholder: "e.g. Lyra, Thorin, Alex…",
    yourDiceColor: "Your dice color",
    enterNameError: "Enter your name or character name.",
    joinTable: "Join the table",
    connectedToTv: "Connected to TV",
    reconnecting: "Reconnecting…",
    tableHistoryBtn: "Table",
    recentTableRolls: "Recent table rolls",
    backToDice: "Back to dice",
    noRecordedRolls: "No rolls recorded yet.",
    yourLastResult: "Your last result",
    chooseYourDice: "Choose your dice",
    mobileLabelPlaceholder: "Optional label (e.g. Sword Attack…)",
    dmPausedBanner: "The GM has temporarily paused player rolls.",
    wsErrPaused: "The GM has paused player rolls.",
    wsErrInvalidDice: "Choose between 1 and 25 valid dice.",
    wsErrInvalidMsg: "Invalid message.",
    quickLabels: [
      "Attack",
      "Damage",
      "Initiative",
      "Saving Throw",
      "Perception",
      "Stealth",
    ],
    colorNames: {
      "#dc2626": "Crimson",
      "#d97706": "Amber",
      "#059669": "Emerald",
      "#2563eb": "Sapphire",
      "#7c3aed": "Amethyst",
      "#db2777": "Fuchsia",
      "#0891b2": "Turquoise",
      "#334155": "Obsidian",
    },
  },

  "pt-BR": {
    appSubtitleDm: "Painel do Mestre",
    qrTvShort: "QR TV",
    showQrTv: "Mostrar QR na TV",
    hideQrTv: "Ocultar QR da TV",
    clearTvDiceTitle: "Limpar dados da TV",
    muteSoundTitle: "Silenciar som",
    unmuteSoundTitle: "Ativar som",
    tabRoll: "Rolar",
    tabTvLan: "TV e Celulares",
    tabHistory: "Histórico",
    diceHint: "Dados (clique soma · dir. subtrai)",
    clear: "Limpar",
    onlyShort: "Só",
    quickShort: "Rápido",
    modifier: "Modificador",
    d20Mode: "Modo d20",
    disadvantageShort: "Desvant.",
    disadvantage: "Desvantagem",
    normal: "Normal",
    advantage: "Vantagem",
    whoRolls: "Quem rola",
    labelOptional: "Rótulo (opcional)",
    labelPlaceholder: "Ex: Ataque, Furtividade…",
    diceColor: "Cor do dado",
    rollOnTv: "Rolar na TV",
    selectADie: "Selecione um dado",
    selectAtLeastOneDie: "Escolha pelo menos um dado antes de rolar.",
    rollingOnTv: "Rolando na TV…",
    rollingStatus: "Rolando…",
    total: "Total",
    critBadge: "Crítico Natural!",
    fumbleBadge: "Falha Crítica!",
    overlayScreenTitle: "Tela do Overlay (TV)",
    detectMonitors: "Detectar",
    primaryMonitorFallback: "Monitor principal",
    screenPrimaryLabel: (i, w, h) => `Tela ${i} (Principal) — ${w}×${h}`,
    screenSecondaryLabel: (i, w, h) =>
      `Tela ${i} (Secundária / TV) — ${w}×${h}`,
    overlayActive: "Overlay Ativo",
    overlayHidden: "Oculto",
    clickThroughOn: "Click-through: ON",
    clickThroughOff: "Click-through: OFF",
    autoFadeLabel: "Sumir após a rolagem",
    diceScaleLabel: "Tamanho dos dados 3D",
    languageLabel: "Idioma",
    mobileLanTitle: "Modo Celulares (Wi-Fi Local)",
    stopServer: "Parar",
    startWifi: "Ativar Wi-Fi",
    lanDescription:
      "Ative o servidor local para que os jogadores escaneiem o QR na TV e rolem dados pelo celular com seu nome e cor.",
    copyLinkTitle: "Copiar link",
    copyLinkError: "Não foi possível copiar a URL.",
    rollsEnabled: "Rolagens liberadas",
    rollsPaused: "Rolagens pausadas",
    firewallHint:
      "Use o mesmo Wi-Fi. Se o Windows pedir permissão do Firewall, permita em redes privadas.",
    connectedPlayers: (n) => `Jogadores conectados (${n})`,
    nobodyConnected: "Ninguém conectado ainda…",
    sessionHistoryTitle: "Últimas rolagens da sessão",
    clearAll: "Apagar tudo",
    noRollsYet: "Nenhum dado foi rolado nesta sessão ainda.",
    qrCardTitle: "Role pelo celular!",
    qrCardSubtitle: "Conecte-se ao mesmo Wi-Fi e escaneie o código",
    mobileProfileSubtitle:
      "Configure seu nome e cor para rolar dados na TV",
    playerNameLabel: "Nome do personagem ou jogador",
    playerNamePlaceholder: "Ex: Lyra, Thorin, Lucas…",
    yourDiceColor: "Cor dos seus dados",
    enterNameError: "Digite seu nome ou o do seu personagem.",
    joinTable: "Entrar na mesa",
    connectedToTv: "Conectado à TV",
    reconnecting: "Reconectando…",
    tableHistoryBtn: "Mesa",
    recentTableRolls: "Rolagens recentes da mesa",
    backToDice: "Voltar aos dados",
    noRecordedRolls: "Nenhuma rolagem registrada ainda.",
    yourLastResult: "Seu último resultado",
    chooseYourDice: "Escolha seus dados",
    mobileLabelPlaceholder: "Rótulo opcional (ex: Ataque com Espada…)",
    dmPausedBanner:
      "O Mestre pausou temporariamente as rolagens dos jogadores.",
    wsErrPaused: "O Mestre pausou as rolagens dos jogadores.",
    wsErrInvalidDice: "Escolha entre 1 e 25 dados válidos.",
    wsErrInvalidMsg: "Mensagem inválida.",
    quickLabels: [
      "Ataque",
      "Dano",
      "Iniciativa",
      "Salvaguarda",
      "Percepção",
      "Furtividade",
    ],
    colorNames: {
      "#dc2626": "Carmesim",
      "#d97706": "Âmbar",
      "#059669": "Esmeralda",
      "#2563eb": "Safira",
      "#7c3aed": "Ametista",
      "#db2777": "Fúcsia",
      "#0891b2": "Turquesa",
      "#334155": "Obsidiana",
    },
  },

  fr: {
    appSubtitleDm: "Panneau du MJ",
    qrTvShort: "QR TV",
    showQrTv: "Afficher le QR sur la TV",
    hideQrTv: "Masquer le QR de la TV",
    clearTvDiceTitle: "Effacer les dés de la TV",
    muteSoundTitle: "Couper le son",
    unmuteSoundTitle: "Activer le son",
    tabRoll: "Lancer",
    tabTvLan: "TV & Mobiles",
    tabHistory: "Historique",
    diceHint: "Dés (clic +1 · clic droit −1)",
    clear: "Vider",
    onlyShort: "Seul",
    quickShort: "Rapide",
    modifier: "Modificateur",
    d20Mode: "Mode d20",
    disadvantageShort: "Désav.",
    disadvantage: "Désavantage",
    normal: "Normal",
    advantage: "Avantage",
    whoRolls: "Lanceur",
    labelOptional: "Libellé (optionnel)",
    labelPlaceholder: "Ex : Attaque, Discrétion…",
    diceColor: "Couleur du dé",
    rollOnTv: "Lancer sur la TV",
    selectADie: "Sélectionnez un dé",
    selectAtLeastOneDie: "Choisissez au moins un dé avant de lancer.",
    rollingOnTv: "Lancer sur la TV…",
    rollingStatus: "Lancer…",
    total: "Total",
    critBadge: "Critique Naturel !",
    fumbleBadge: "Échec Critique !",
    overlayScreenTitle: "Écran de l'Overlay (TV)",
    detectMonitors: "Détecter",
    primaryMonitorFallback: "Écran principal",
    screenPrimaryLabel: (i, w, h) => `Écran ${i} (Principal) — ${w}×${h}`,
    screenSecondaryLabel: (i, w, h) =>
      `Écran ${i} (Secondaire / TV) — ${w}×${h}`,
    overlayActive: "Overlay Actif",
    overlayHidden: "Masqué",
    clickThroughOn: "Click-through : ON",
    clickThroughOff: "Click-through : OFF",
    autoFadeLabel: "Effacement auto",
    diceScaleLabel: "Taille des dés 3D",
    languageLabel: "Langue",
    mobileLanTitle: "Mode Mobiles (Wi-Fi Local)",
    stopServer: "Arrêter",
    startWifi: "Activer Wi-Fi",
    lanDescription:
      "Activez le serveur local pour que vos joueurs scannent un QR code sur la TV et lancent des dés depuis leur téléphone.",
    copyLinkTitle: "Copier le lien",
    copyLinkError: "Impossible de copier l'URL.",
    rollsEnabled: "Lancers autorisés",
    rollsPaused: "Lancers en pause",
    firewallHint:
      "Connectez-vous au même Wi-Fi. Si Windows affiche le pare-feu, autorisez les réseaux privés.",
    connectedPlayers: (n) => `Joueurs connectés (${n})`,
    nobodyConnected: "Personne connecté pour l'instant…",
    sessionHistoryTitle: "Derniers lancers de la session",
    clearAll: "Tout effacer",
    noRollsYet: "Aucun dé n'a encore été lancé dans cette session.",
    qrCardTitle: "Lancez depuis votre mobile !",
    qrCardSubtitle: "Rejoignez le même Wi-Fi et scannez le code",
    mobileProfileSubtitle:
      "Choisissez votre nom et votre couleur pour lancer sur la TV",
    playerNameLabel: "Nom du personnage ou joueur",
    playerNamePlaceholder: "Ex : Lyra, Thorin, Camille…",
    yourDiceColor: "Couleur de vos dés",
    enterNameError: "Entrez votre nom ou celui de votre personnage.",
    joinTable: "Rejoindre la table",
    connectedToTv: "Connecté à la TV",
    reconnecting: "Reconnexion…",
    tableHistoryBtn: "Table",
    recentTableRolls: "Lancers récents de la table",
    backToDice: "Retour aux dés",
    noRecordedRolls: "Aucun lancer enregistré.",
    yourLastResult: "Votre dernier résultat",
    chooseYourDice: "Choisissez vos dés",
    mobileLabelPlaceholder: "Libellé optionnel (ex : Attaque à l'épée…)",
    dmPausedBanner:
      "Le MJ a temporairement mis en pause les lancers des joueurs.",
    wsErrPaused: "Le MJ a mis en pause les lancers des joueurs.",
    wsErrInvalidDice: "Choisissez entre 1 et 25 dés valides.",
    wsErrInvalidMsg: "Message invalide.",
    quickLabels: [
      "Attaque",
      "Dégâts",
      "Initiative",
      "Sauvegarde",
      "Perception",
      "Discrétion",
    ],
    colorNames: {
      "#dc2626": "Cramoisi",
      "#d97706": "Ambre",
      "#059669": "Émeraude",
      "#2563eb": "Saphir",
      "#7c3aed": "Améthyste",
      "#db2777": "Fuchsia",
      "#0891b2": "Turquoise",
      "#334155": "Obsidienne",
    },
  },

  de: {
    appSubtitleDm: "Spielleiter-Panel",
    qrTvShort: "TV-QR",
    showQrTv: "QR auf dem TV zeigen",
    hideQrTv: "QR vom TV ausblenden",
    clearTvDiceTitle: "Würfel vom TV entfernen",
    muteSoundTitle: "Ton stummschalten",
    unmuteSoundTitle: "Ton aktivieren",
    tabRoll: "Würfeln",
    tabTvLan: "TV & Handys",
    tabHistory: "Verlauf",
    diceHint: "Würfel (Linksklick +1 · Rechts −1)",
    clear: "Leeren",
    onlyShort: "Nur",
    quickShort: "Schnell",
    modifier: "Modifikator",
    d20Mode: "W20-Modus",
    disadvantageShort: "Nachteil",
    disadvantage: "Nachteil",
    normal: "Normal",
    advantage: "Vorteil",
    whoRolls: "Wer würfelt",
    labelOptional: "Bezeichnung (optional)",
    labelPlaceholder: "z. B. Angriff, Heimlichkeit…",
    diceColor: "Würfelfarbe",
    rollOnTv: "Auf TV würfeln",
    selectADie: "Würfel auswählen",
    selectAtLeastOneDie: "Wähle mindestens einen Würfel aus.",
    rollingOnTv: "Würfelt auf dem TV…",
    rollingStatus: "Würfelt…",
    total: "Gesamt",
    critBadge: "Kritischer Treffer!",
    fumbleBadge: "Kritischer Patzer!",
    overlayScreenTitle: "Overlay-Bildschirm (TV)",
    detectMonitors: "Erkennen",
    primaryMonitorFallback: "Hauptbildschirm",
    screenPrimaryLabel: (i, w, h) => `Bildschirm ${i} (Primär) — ${w}×${h}`,
    screenSecondaryLabel: (i, w, h) =>
      `Bildschirm ${i} (Sekundär / TV) — ${w}×${h}`,
    overlayActive: "Overlay Aktiv",
    overlayHidden: "Versteckt",
    clickThroughOn: "Click-through: AN",
    clickThroughOff: "Click-through: AUS",
    autoFadeLabel: "Ausblenden nach Wurf",
    diceScaleLabel: "3D-Würfelgröße",
    languageLabel: "Sprache",
    mobileLanTitle: "Handy-Modus (Lokales WLAN)",
    stopServer: "Stoppen",
    startWifi: "WLAN starten",
    lanDescription:
      "Starte den lokalen Server, damit Spieler den QR-Code am TV scannen und mit eigenem Namen und eigener Farbe würfeln können.",
    copyLinkTitle: "Link kopieren",
    copyLinkError: "URL konnte nicht kopiert werden.",
    rollsEnabled: "Spielerwürfe aktiv",
    rollsPaused: "Spielerwürfe pausiert",
    firewallHint:
      "Alle Geräte müssen im selben WLAN sein. Falls Windows die Firewall meldet, private Netzwerke erlauben.",
    connectedPlayers: (n) => `Verbundene Spieler (${n})`,
    nobodyConnected: "Noch niemand verbunden…",
    sessionHistoryTitle: "Letzte Würfe der Sitzung",
    clearAll: "Alles löschen",
    noRollsYet: "In dieser Sitzung wurde noch nicht gewürfelt.",
    qrCardTitle: "Vom Handy würfeln!",
    qrCardSubtitle: "Mit demselben WLAN verbinden und QR scannen",
    mobileProfileSubtitle:
      "Wähle deinen Namen und deine Würfelfarbe für den TV",
    playerNameLabel: "Charakter- oder Spielername",
    playerNamePlaceholder: "z. B. Lyra, Thorin, Max…",
    yourDiceColor: "Deine Würfelfarbe",
    enterNameError: "Bitte gib deinen Namen oder Charakternamen ein.",
    joinTable: "Dem Tisch beitreten",
    connectedToTv: "Mit TV verbunden",
    reconnecting: "Verbinde neu…",
    tableHistoryBtn: "Tisch",
    recentTableRolls: "Letzte Tischwürfe",
    backToDice: "Zurück zu Würfeln",
    noRecordedRolls: "Noch keine Würfe vorhanden.",
    yourLastResult: "Dein letztes Ergebnis",
    chooseYourDice: "Wähle deine Würfel",
    mobileLabelPlaceholder: "Optionale Bezeichnung (z. B. Schwertangriff…)",
    dmPausedBanner:
      "Der Spielleiter hat Spielerwürfe vorübergehend pausiert.",
    wsErrPaused: "Der Spielleiter hat Spielerwürfe pausiert.",
    wsErrInvalidDice: "Wähle zwischen 1 und 25 gültigen Würfeln.",
    wsErrInvalidMsg: "Ungültige Nachricht.",
    quickLabels: [
      "Angriff",
      "Schaden",
      "Initiative",
      "Rettungswurf",
      "Wahrnehmung",
      "Heimlichkeit",
    ],
    colorNames: {
      "#dc2626": "Karmesin",
      "#d97706": "Bernstein",
      "#059669": "Smaragd",
      "#2563eb": "Saphir",
      "#7c3aed": "Amethyst",
      "#db2777": "Fuchsie",
      "#0891b2": "Türkis",
      "#334155": "Obsidian",
    },
  },

  "zh-CN": {
    appSubtitleDm: "主持人控制面板",
    qrTvShort: "电视二维码",
    showQrTv: "在电视上显示二维码",
    hideQrTv: "隐藏电视上的二维码",
    clearTvDiceTitle: "清除电视上的骰子",
    muteSoundTitle: "静音",
    unmuteSoundTitle: "开启音效",
    tabRoll: "掷骰",
    tabTvLan: "电视与手机",
    tabHistory: "历史记录",
    diceHint: "骰子（左键 +1 · 右键 −1）",
    clear: "清空",
    onlyShort: "仅",
    quickShort: "快捷",
    modifier: "修正值",
    d20Mode: "d20 模式",
    disadvantageShort: "劣势",
    disadvantage: "劣势",
    normal: "普通",
    advantage: "优势",
    whoRolls: "掷骰者",
    labelOptional: "标签（可选）",
    labelPlaceholder: "例如：攻击、隐匿…",
    diceColor: "骰子颜色",
    rollOnTv: "在电视上掷骰",
    selectADie: "请选择骰子",
    selectAtLeastOneDie: "掷骰前请至少选择一颗骰子。",
    rollingOnTv: "正在电视上滚动…",
    rollingStatus: "掷骰中…",
    total: "总计",
    critBadge: "大成功！",
    fumbleBadge: "大失败！",
    overlayScreenTitle: "透明叠加层屏幕（电视）",
    detectMonitors: "刷新屏幕",
    primaryMonitorFallback: "主显示器",
    screenPrimaryLabel: (i, w, h) => `屏幕 ${i}（主屏）— ${w}×${h}`,
    screenSecondaryLabel: (i, w, h) => `屏幕 ${i}（副屏 / 电视）— ${w}×${h}`,
    overlayActive: "叠加层已开启",
    overlayHidden: "已隐藏",
    clickThroughOn: "鼠标穿透：开",
    clickThroughOff: "鼠标穿透：关",
    autoFadeLabel: "掷骰后自动淡出",
    diceScaleLabel: "3D 骰子大小",
    languageLabel: "语言",
    mobileLanTitle: "手机联机模式（局域网 Wi-Fi）",
    stopServer: "停止服务",
    startWifi: "开启 Wi-Fi",
    lanDescription:
      "开启本地服务器后，玩家可通过手机扫描电视上的二维码，使用自己的名字和颜色在电视上掷骰。",
    copyLinkTitle: "复制链接",
    copyLinkError: "无法复制链接。",
    rollsEnabled: "已允许玩家掷骰",
    rollsPaused: "已暂停玩家掷骰",
    firewallHint:
      "请确保手机与电脑连接同一 Wi-Fi。如 Windows 弹出防火墙提示，请允许专用网络访问。",
    connectedPlayers: (n) => `已连接玩家 (${n})`,
    nobodyConnected: "暂无玩家连接…",
    sessionHistoryTitle: "本次跑团最近掷骰",
    clearAll: "全部清空",
    noRollsYet: "本次跑团还没有任何掷骰记录。",
    qrCardTitle: "用手机一起掷骰！",
    qrCardSubtitle: "连接同一 Wi-Fi 并扫描二维码",
    mobileProfileSubtitle: "设置你的名字和骰子颜色，直接掷到电视上",
    playerNameLabel: "角色名或玩家名",
    playerNamePlaceholder: "例如：莱拉、索林、小明…",
    yourDiceColor: "你的骰子颜色",
    enterNameError: "请输入你的名字或角色名。",
    joinTable: "加入跑团桌",
    connectedToTv: "已连接到电视",
    reconnecting: "正在重连…",
    tableHistoryBtn: "记录",
    recentTableRolls: "桌面最近掷骰",
    backToDice: "返回掷骰",
    noRecordedRolls: "暂无掷骰记录。",
    yourLastResult: "你的上次结果",
    chooseYourDice: "选择骰子",
    mobileLabelPlaceholder: "可选标签（例如：长剑攻击…）",
    dmPausedBanner: "主持人已暂时暂停玩家掷骰。",
    wsErrPaused: "主持人已暂停玩家掷骰。",
    wsErrInvalidDice: "请选择 1 到 25 颗有效骰子。",
    wsErrInvalidMsg: "无效的消息。",
    quickLabels: ["攻击", "伤害", "先攻", "豁免", "察觉", "隐匿"],
    colorNames: {
      "#dc2626": "绯红",
      "#d97706": "琥珀",
      "#059669": "翡翠",
      "#2563eb": "蓝宝",
      "#7c3aed": "紫晶",
      "#db2777": "洋红",
      "#0891b2": "青玉",
      "#334155": "黑曜",
    },
  },
};
