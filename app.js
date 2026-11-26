// ===== SYNTHÉTISEUR AUDIO MINITEL / MODEM =====
class MinitelAudio {
  constructor() {
    this.enabled = true;
    this.ctx = null;
  }

  ensureCtx() {
    if (!this.ctx) {
      this.ctx = new (window.AudioContext || window.webkitAudioContext)();
    }
    if (this.ctx.state === "suspended") this.ctx.resume();
  }

  beep(freq = 1200, duration = 0.08, type = "square", gainVal = 0.05) {
    if (!this.enabled) return;
    this.ensureCtx();
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = type;
    osc.frequency.value = freq;
    gain.gain.value = gainVal;
    osc.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start();
    osc.stop(this.ctx.currentTime + duration);
  }

  keyClick() {
    this.beep(720, 0.015, "triangle", 0.025);
  }

  modemHandshake() {
    if (!this.enabled) return;
    this.ensureCtx();
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = "sine";
    gain.gain.setValueAtTime(0.05, now);

    osc.frequency.setValueAtTime(2100, now);
    for (let i = 0; i < 12; i++) {
      osc.frequency.setValueAtTime(i % 2 === 0 ? 1300 : 2100, now + 0.25 + i * 0.04);
    }
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.8);
    osc.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start(now);
    osc.stop(now + 0.82);
  }

  jingleBells() {
    if (!this.enabled) return;
    this.ensureCtx();
    // "Vive le vent" façon buzzer Minitel
    const notes = [
      [659, 0.14], [659, 0.14], [659, 0.28],
      [659, 0.14], [659, 0.14], [659, 0.28],
      [659, 0.14], [784, 0.14], [523, 0.2], [587, 0.1], [659, 0.42],
    ];
    let t = this.ctx.currentTime + 0.03;
    for (const [freq, dur] of notes) {
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = "square";
      osc.frequency.setValueAtTime(freq, t);
      gain.gain.setValueAtTime(0.035, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + dur * 0.92);
      osc.connect(gain);
      gain.connect(this.ctx.destination);
      osc.start(t);
      osc.stop(t + dur);
      t += dur + 0.03;
    }
  }
}

// ===== ENCODEUR UTILITAIRE VIDEOTEX =====
const VTX = {
  bytes: [],
  clear() {
    this.bytes = [];
    return this;
  },
  raw(...vals) {
    this.bytes.push(...vals);
    return this;
  },
  cls() {
    return this.raw(0x0c);
  },
  pos(row, col) {
    return this.raw(0x1f, 0x40 + row, 0x41 + col);
  },
  fg(c) {
    return this.raw(0x1b, 0x40 + c);
  },
  bg(c) {
    return this.raw(0x1b, 0x50 + c);
  },
  size(mode) {
    return this.raw(0x1b, 0x4c + mode);
  },
  blink(on) {
    return this.raw(0x1b, on ? 0x48 : 0x49);
  },
  invert(on) {
    return this.raw(0x1b, on ? 0x5d : 0x5c);
  },
  underline(on) {
    return this.raw(0x1b, on ? 0x5f : 0x5e);
  },
  mosaic(on) {
    return this.raw(on ? 0x0e : 0x0f);
  },
  disjoint(on) {
    return this.raw(0x1b, on ? 0x59 : 0x5a);
  },
  cursor(on) {
    return this.raw(on ? 0x11 : 0x14);
  },
  repeat(n) {
    return this.raw(0x12, 0x40 + n);
  },
  text(str) {
    const clean = String(str)
      .replace(/[’‘]/g, "'")
      .replace(/[«»“”]/g, '"')
      .replace(/[–—]/g, "-")
      .replace(/…/g, "...")
      .replace(/€/g, "EUR")
      .replace(/\u00a0/g, " ");

    const accents = {
      à: [0x41, "a"], è: [0x41, "e"], ù: [0x41, "u"],
      À: [0x41, "A"], È: [0x41, "E"], Ù: [0x41, "U"],
      é: [0x42, "e"], É: [0x42, "E"],
      â: [0x43, "a"], ê: [0x43, "e"], î: [0x43, "i"], ô: [0x43, "o"], û: [0x43, "u"],
      ä: [0x48, "a"], ë: [0x48, "e"], ï: [0x48, "i"], ö: [0x48, "o"], ü: [0x48, "u"],
      ç: [0x4b, "c"], Ç: [0x4b, "C"],
    };
    const fallbackUpper = {
      Â: "A", Ê: "E", Î: "I", Ô: "O", Û: "U",
      Ä: "A", Ë: "E", Ï: "I", Ö: "O", Ü: "U", Ÿ: "Y",
    };
    const specials = {
      "°": 0x30, "£": 0x23, "§": 0x27, "²": 0x32,
      "→": 0x2e, "←": 0x2c, "±": 0x31, "œ": 0x7a, "Œ": 0x6a,
    };

    for (const ch of clean) {
      if (accents[ch]) {
        const [acc, base] = accents[ch];
        this.raw(0x19, acc, base.charCodeAt(0));
      } else if (fallbackUpper[ch]) {
        this.raw(fallbackUpper[ch].charCodeAt(0));
      } else if (specials[ch]) {
        this.raw(0x19, specials[ch]);
      } else {
        const code = ch.charCodeAt(0);
        this.raw(code >= 0x20 && code <= 0x7e ? code : 0x20);
      }
    }
    return this;
  },
  build() {
    return new Uint8Array(this.bytes);
  },
};

// ===== DÉCODAGE CODES MÉTÉO WMO (OPEN-METEO) =====
function decodeWMO(code) {
  if (code === 0) return { label: "Ciel degage", short: "Soleil", icon: "SUN", color: 3 };
  if (code <= 2) return { label: "Peu nuageux", short: "Eclaircies", icon: "PARTIAL", color: 3 };
  if (code === 3) return { label: "Couvert", short: "Couvert", icon: "CLOUD", color: 7 };
  if (code === 45 || code === 48) return { label: "Brouillard", short: "Brouillard", icon: "FOG", color: 6 };
  if (code >= 51 && code <= 57) return { label: "Bruine", short: "Bruine", icon: "RAIN", color: 6 };
  if (code >= 61 && code <= 67) return { label: "Pluie", short: "Pluie", icon: "RAIN", color: 4 };
  if (code >= 71 && code <= 77) return { label: "Neige", short: "Neige", icon: "SNOW", color: 7 };
  if (code >= 80 && code <= 82) return { label: "Averses", short: "Averses", icon: "RAIN", color: 6 };
  if (code >= 85 && code <= 86) return { label: "Averses neige", short: "Neige", icon: "SNOW", color: 7 };
  if (code >= 95) return { label: "Orage", short: "Orage", icon: "STORM", color: 1 };
  return { label: "Variable", short: "Variable", icon: "CLOUD", color: 7 };
}

function drawWeatherIcon(vtx, type, row, col) {
  const icons = {
    SUN: {
      fg: 3,
      rows: [
        [0x28, 0x3c, 0x7f, 0x3c, 0x24],
        [0x3a, 0x7f, 0x7f, 0x7f, 0x35],
        [0x22, 0x6f, 0x7f, 0x6f, 0x21],
      ],
    },
    PARTIAL: {
      fg: 3,
      rows: [
        [0x28, 0x3c, 0x34, 0x20, 0x20],
        [0x3a, 0x7f, 0x7c, 0x7c, 0x30],
        [0x20, 0x7f, 0x7f, 0x7f, 0x7f],
      ],
    },
    CLOUD: {
      fg: 7,
      rows: [
        [0x20, 0x38, 0x7f, 0x34, 0x20],
        [0x3c, 0x7f, 0x7f, 0x7f, 0x7c],
        [0x2f, 0x2f, 0x2f, 0x2f, 0x2f],
      ],
    },
    RAIN: {
      fg: 6,
      rows: [
        [0x20, 0x38, 0x7f, 0x34, 0x20],
        [0x7c, 0x7f, 0x7f, 0x7f, 0x7c],
        [0x26, 0x38, 0x26, 0x38, 0x26],
      ],
    },
    SNOW: {
      fg: 7,
      rows: [
        [0x20, 0x38, 0x7f, 0x34, 0x20],
        [0x7c, 0x7f, 0x7f, 0x7f, 0x7c],
        [0x25, 0x62, 0x25, 0x62, 0x25],
      ],
    },
    STORM: {
      fg: 3,
      rows: [
        [0x20, 0x38, 0x7f, 0x34, 0x20],
        [0x7c, 0x7f, 0x7f, 0x7f, 0x7c],
        [0x26, 0x20, 0x3e, 0x20, 0x26],
      ],
    },
    FOG: {
      fg: 6,
      rows: [
        [0x2c, 0x2c, 0x2c, 0x2c, 0x2c],
        [0x20, 0x2c, 0x2c, 0x2c, 0x2c],
        [0x2c, 0x2c, 0x2c, 0x2c, 0x20],
      ],
    },
  };

  const spec = icons[type] || icons.CLOUD;
  vtx.fg(spec.fg).mosaic(true);
  spec.rows.forEach((bytes, idx) => {
    vtx.pos(row + idx, col).raw(...bytes);
  });
  vtx.mosaic(false);
}

function drawChristmasTree(vtx, row, col) {
  // Étoile clignotante
  vtx.pos(row, col + 2).fg(3).blink(true).text("*").blink(false);
  // Sapin semi-graphique vert
  vtx.fg(2).mosaic(true);
  vtx.pos(row + 1, col).raw(0x20, 0x68, 0x7f, 0x34, 0x20);
  vtx.pos(row + 2, col).raw(0x20, 0x7f, 0x7f, 0x7f, 0x20);
  vtx.pos(row + 3, col).raw(0x68, 0x7f, 0x7f, 0x7f, 0x34);
  vtx.pos(row + 4, col).raw(0x7f, 0x7f, 0x7f, 0x7f, 0x7f);
  // Tronc rouge/brun
  vtx.fg(1).pos(row + 5, col).raw(0x20, 0x20, 0x7f, 0x20, 0x20);
  vtx.mosaic(false);
}

function daysUntilChristmas() {
  const now = new Date();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  let xmas = new Date(now.getFullYear(), 11, 25);
  if (today > xmas) xmas = new Date(now.getFullYear() + 1, 11, 25);
  return Math.round((xmas - today) / (1000 * 60 * 60 * 24));
}

function wrapText(text, maxWidth = 38) {
  const words = text.replace(/\s+/g, " ").trim().split(" ");
  const lines = [];
  let current = "";
  for (const word of words) {
    if (!current) {
      current = word.slice(0, maxWidth);
    } else if (current.length + 1 + word.length <= maxWidth) {
      current += " " + word;
    } else {
      lines.push(current);
      current = word.slice(0, maxWidth);
    }
  }
  if (current) lines.push(current);
  return lines;
}

// ===== SERVEUR TÉLÉTEL LOCAL COMPLET =====
class LocalTeletelServer {
  constructor(sendToScreen, audioRef) {
    this.send = sendToScreen;
    this.audio = audioRef;
    this.page = "ACCUEIL";
    this.input = "";
    this.inputMax = 16;
    this.requestId = 0;
    this.clockInterval = null;

    // État Wikipédia
    this.wikiTitle = "";
    this.wikiLines = [];
    this.wikiPageIdx = 0;

    // État Météo
    this.meteoSubMode = "NATIONAL";
    this.lastCity = "Bordeaux";

    // État Père Noël
    this.noelState = null;

    // État Pendu
    this.penduWords = [
      "MINITEL", "VIDEOTEX", "TELETEL", "MODEM", "FRANCE", "BORDEAUX",
      "ANNUAIRE", "CLAVIER", "ECRAN", "RESEAU", "ALGORITHME", "TELEPHONE",
      "ORDINATEUR", "SATELLITE", "CATHODIQUE", "METEOROLOGIE", "CYCLOMOTEUR",
      "PHOTOGRAPHIE", "CYBERSECURITE", "INFORMATIQUE",
    ];
    this.penduState = null;

    this.annuaireData = [
      { nom: "DUPONT JEAN", ville: "BORDEAUX", tel: "05 56 12 34 56" },
      { nom: "MARTIN CLAIRE", ville: "PARIS", tel: "01 42 68 55 10" },
      { nom: "FRANCE TELECOM", ville: "LYON", tel: "04 72 00 36 11" },
      { nom: "GARAGE MODERNE", ville: "BORDEAUX", tel: "05 56 50 91 33" },
      { nom: "OBSERVATOIRE METEO", ville: "TOULOUSE", tel: "05 61 07 80 80" },
      { nom: "MAIRIE D'EYSINES", ville: "EYSINES", tel: "05 56 16 18 00" },
      { nom: "MUSEE TELECOM", ville: "PLEUMEUR", tel: "02 96 46 63 80" },
    ];
  }

  stopBackgroundTasks() {
    this.requestId++;
    if (this.clockInterval) {
      clearInterval(this.clockInterval);
      this.clockInterval = null;
    }
  }

  boot() {
    this.stopBackgroundTasks();
    this.page = "ACCUEIL";
    this.input = "";
    this.inputMax = 16;
    this.renderAccueil();
  }

  updateStatusBar(text) {
    VTX.clear()
      .pos(0, 0).bg(0).fg(7)
      .text(text.slice(0, 37).padEnd(38, " "))
      .fg(2).invert(true).text("C ").invert(false);
    this.send(VTX.build());
  }

  showLoading(title, subtitle = "Interrogation du serveur...") {
    this.updateStatusBar(title);
    VTX.clear()
      .cls()
      .pos(10, 4).fg(3).size(1).text("CONNEXION EN COURS...")
      .pos(13, 4).fg(6).size(0).blink(true).text(subtitle).blink(false)
      .cursor(false);
    this.send(VTX.build());
  }

  // ---------- 1. ACCUEIL 3615 ----------
  renderAccueil() {
    this.updateStatusBar("3615 TELETEL • PORTAIL MULTISERVICES");
    VTX.clear()
      .cls()
      .pos(1, 0).bg(4).fg(7).mosaic(true).raw(0x7f).repeat(39).mosaic(false)
      .pos(3, 5).bg(0).fg(6).size(3).text("MINITEL 1B")
      .pos(5, 6).fg(3).size(0).text("PORTAIL 3615 CONNECTE")
      .pos(6, 0).fg(4).mosaic(true).raw(0x2c).repeat(39).mosaic(false)

      .pos(8, 2).fg(2).invert(true).text(" METEO  ").invert(false).fg(7).text(" Vraie meteo en direct")
      .pos(9, 2).fg(1).invert(true).text(" NOEL   ").invert(false).fg(3).text(" Hallo Pere Noel (3615!)")
      .pos(10, 2).fg(6).invert(true).text(" WIKI   ").invert(false).fg(7).text(" Wikipedia 40 colonnes")
      .pos(11, 2).fg(3).invert(true).text(" BOURSE ").invert(false).fg(7).text(" Devises & Crypto live")
      .pos(12, 2).fg(5).invert(true).text(" JEUX   ").invert(false).fg(7).text(" Jeu du Pendu")
      .pos(13, 2).fg(7).invert(true).text(" 3611   ").invert(false).fg(7).text(" Annuaire  ")
      .fg(2).invert(true).text(" 3699 ").invert(false).fg(7).text(" Horloge")
      .pos(14, 2).fg(4).invert(true).text(" DEMO   ").invert(false).fg(7).text(" Test attributs Videotex")

      .pos(17, 2).fg(7).text("SERVICE : ")
      .bg(4).fg(7).text(".".repeat(16))
      .bg(0).text(" ").fg(2).invert(true).text(" ENVOI ").invert(false)
      .pos(23, 0).bg(0).fg(6).text("SOMMAIRE:Menu  CORRECTION:Effacer")
      .pos(17, 12).bg(4).fg(7).cursor(true);

    this.send(VTX.build());
  }

  // ---------- 2. 3615 PERE NOEL (HALLO PERE NOEL) ----------
  openPereNoel() {
    this.stopBackgroundTasks();
    this.page = "NOEL";
    this.input = "";
    this.inputMax = 16;
    this.noelState = {
      step: "NAME", // NAME -> SAGE -> GIFT -> RESULT
      name: "",
      sage: true,
      gift: "",
      dossier: "LUTIN-" + Math.floor(1000 + Math.random() * 9000),
      laplandTemp: null,
    };

    const reqId = ++this.requestId;
    this.audio.jingleBells();
    this.renderPereNoel();

    // Récupère discrètement la vraie météo de Rovaniemi (village du Père Noël)
    fetch("https://api.open-meteo.com/v1/forecast?latitude=66.5039&longitude=25.7294&current=temperature_2m,weather_code")
      .then((r) => r.json())
      .then((data) => {
        if (reqId !== this.requestId || this.page !== "NOEL" || !data.current) return;
        const t = Math.round(data.current.temperature_2m);
        const w = decodeWMO(data.current.weather_code).short;
        this.noelState.laplandTemp = `${t}°C (${w})`;
        if (this.noelState.step === "NAME") {
          VTX.clear()
            .pos(13, 2).bg(0).fg(6).text(`Rovaniemi (direct) : ${this.noelState.laplandTemp}`.slice(0, 36))
            .pos(17, 15 + this.input.length).bg(4).fg(7).cursor(true);
          this.send(VTX.build());
        }
      })
      .catch(() => {});
  }

  renderPereNoel() {
    const s = this.noelState;
    const days = daysUntilChristmas();
    const countdown =
      days === 0
        ? "C'EST NOEL AUJOURD'HUI !"
        : `J-${days} avant le passage du traineau !`;

    this.updateStatusBar("3615 PERE NOEL • LIAISON LAPONIE");
    VTX.clear()
      .cls()
      .pos(1, 0).bg(1).fg(7).text("  *  3615 HALLO PERE NOEL  *  LAPONIE  ")
      .pos(3, 1).bg(0).fg(3).text(countdown);

    drawChristmasTree(VTX, 5, 33);

    if (s.step === "NAME") {
      this.inputMax = 16;
      VTX.pos(6, 2).fg(1).size(1).text("HO ! HO ! HO !")
        .pos(8, 2).fg(7).size(0).text("Bienvenue sur la ligne directe")
        .pos(9, 2).fg(7).text("du Pere Noel en Laponie !")
        .pos(11, 2).fg(2).text("Les lutins sont prets a noter")
        .pos(12, 2).fg(2).text("ta commande dans le Grand Livre.")
        .pos(13, 2).fg(6).text(
          s.laplandTemp ? `Rovaniemi (direct) : ${s.laplandTemp}` : "Liaison satellite Pole Nord..."
        )
        .pos(17, 2).fg(7).text("TON PRENOM : ").bg(4).text(".".repeat(16))
        .pos(19, 2).bg(0).fg(3).text("Valide avec ")
        .fg(2).invert(true).text(" ENVOI ").invert(false)
        .pos(23, 0).fg(7)
        .invert(true).text(" GUIDE ").invert(false).text(" Musique  ")
        .invert(true).text(" SOMMAIRE ").invert(false).text(" Menu")
        .pos(17, 15).bg(4).fg(7).cursor(true);
    } else if (s.step === "SAGE") {
      this.inputMax = 8;
      VTX.pos(6, 2).fg(2).size(1).text(`BONJOUR ${s.name.toUpperCase().slice(0, 14)} !`)
        .pos(8, 2).fg(7).size(0).text("Avant d'ouvrir la hotte,")
        .pos(9, 2).fg(7).text("question tres serieuse des lutins :")
        .pos(12, 2).fg(3).text("As-tu ete sage cette annee ?")
        .pos(16, 2).fg(7).text("OUI ou NON : ").bg(4).text(".".repeat(8))
        .pos(18, 2).bg(0).fg(6).text("(Reponds franchement, le Pere")
        .pos(19, 2).fg(6).text("Noel voit tout par satellite !)")
        .pos(23, 0).fg(7)
        .invert(true).text(" ENVOI ").invert(false).text(" Valider  ")
        .invert(true).text(" SOMMAIRE ").invert(false).text(" Menu")
        .pos(16, 15).bg(4).fg(7).cursor(true);
    } else if (s.step === "GIFT") {
      this.inputMax = 20;
      const reaction1 = s.sage
        ? "Hum... tres bien, je verifie ca"
        : "Ha ha ! Au moins tu es honnete,";
      const reaction2 = s.sage
        ? "tout de suite dans mon Grand Livre !"
        : "les lutins adorent la franchise !";

      VTX.pos(6, 2).fg(3).text(reaction1)
        .pos(7, 2).fg(3).text(reaction2)
        .pos(10, 2).fg(7).text("Maintenant, dis-moi tout :")
        .pos(11, 2).fg(2).text("Quel cadeau veux-tu sous le sapin ?")
        .pos(16, 2).fg(7).text("TON CADEAU : ").bg(4).text(".".repeat(20))
        .pos(23, 0).fg(7)
        .invert(true).text(" ENVOI ").invert(false).text(" Envoyer au Pole Nord")
        .pos(16, 15).bg(4).fg(7).cursor(true);
    } else if (s.step === "RESULT") {
      const statut = s.sage ? "SAGE (A CONFIRMER)" : "FRIPON HONNETE";
      const conseil = s.sage
        ? "Pense aux biscuits le 24 au soir !"
        : "Tu as encore quelques jours pour te rattraper !";

      VTX.pos(5, 1).fg(2).invert(true).text(" CERTIFICAT TELEMATIQUE OFFICIEL ").invert(false)
        .pos(7, 2).fg(7).text("DOSSIER : ").fg(3).text(s.dossier)
        .pos(8, 2).fg(7).text("PRENOM  : ").fg(6).text(s.name.slice(0, 19))
        .pos(9, 2).fg(7).text("STATUT  : ").fg(s.sage ? 2 : 1).text(statut)
        .pos(11, 2).fg(7).text("CADEAU ENREGISTRE :")
        .pos(12, 2).fg(3).size(1).text(s.gift.slice(0, 29))
        .pos(15, 2).fg(7).size(0).text("Message du Pere Noel :")
        .pos(16, 2).fg(6).text("Ta commande est transmise a l'atelier.")
        .pos(17, 2).fg(6).text(conseil.slice(0, 38))
        .pos(19, 2).fg(2).blink(true).text("JOYEUSES FETES SUR 3615 !").blink(false)
        .pos(23, 0).fg(7)
        .invert(true).text(" SUITE ").invert(false).text(" Autre souhait ")
        .invert(true).text(" GUIDE ").invert(false).text(" Musique ")
        .invert(true).text(" SOMMAIRE ").invert(false)
        .cursor(false);
    }

    this.send(VTX.build());
  }

  handlePereNoelEnvoi() {
    const s = this.noelState;
    const val = this.input.trim();
    this.input = "";

    if (s.step === "NAME") {
      s.name = val || "Ami du Minitel";
      s.step = "SAGE";
      this.renderPereNoel();
    } else if (s.step === "SAGE") {
      const upper = val.toUpperCase();
      s.sage = !(upper.startsWith("N") || upper.includes("PAS"));
      s.step = "GIFT";
      this.renderPereNoel();
    } else if (s.step === "GIFT") {
      s.gift = val || "Une belle surprise";
      s.step = "RESULT";
      this.audio.jingleBells();
      this.renderPereNoel();
    } else if (s.step === "RESULT") {
      this.openPereNoel();
    }
  }

  // ---------- 3. 3615 METEO (OPEN-METEO LIVE) ----------
  async openMeteoNational() {
    this.stopBackgroundTasks();
    this.page = "METEO";
    this.meteoSubMode = "NATIONAL";
    this.input = "";
    this.inputMax = 18;
    const reqId = ++this.requestId;

    this.showLoading("3615 METEO • OPEN-METEO EN DIRECT", "Reception bulletin national...");

    const cities = [
      { name: "PARIS", lat: 48.8566, lon: 2.3522 },
      { name: "BORDEAUX", lat: 44.8378, lon: -0.5792 },
      { name: "LYON", lat: 45.764, lon: 4.8357 },
      { name: "MARSEILLE", lat: 43.2965, lon: 5.3698 },
      { name: "LILLE", lat: 50.6292, lon: 3.0573 },
      { name: "STRASBOURG", lat: 48.5734, lon: 7.7521 },
    ];

    try {
      const results = await Promise.all(
        cities.map(async (c) => {
          const url = `https://api.open-meteo.com/v1/forecast?latitude=${c.lat}&longitude=${c.lon}&current=temperature_2m,weather_code,wind_speed_10m&timezone=Europe%2FParis`;
          const res = await fetch(url);
          if (!res.ok) throw new Error("HTTP " + res.status);
          const data = await res.json();
          return { ...c, current: data.current };
        })
      );

      if (reqId !== this.requestId) return;

      const now = new Date();
      const timeStr = now.toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" });

      this.updateStatusBar(`3615 METEO FRANCE • REEL (${timeStr})`);
      VTX.clear()
        .cls()
        .pos(2, 1).fg(6).size(1).text("3615 METEO - EN DIRECT")
        .pos(3, 1).fg(3).size(0).text(`Bulletin national releve a ${timeStr}`)
        .pos(4, 0).fg(4).mosaic(true).raw(0x2c).repeat(39).mosaic(false);

      results.forEach((item, idx) => {
        const y = 6 + idx * 2;
        const w = decodeWMO(item.current.weather_code);
        const temp = `${Math.round(item.current.temperature_2m)}°C`.padStart(5, " ");
        const wind = `${Math.round(item.current.wind_speed_10m)}km/h`;

        VTX.pos(y, 1)
          .fg(7).text(item.name.padEnd(11, " "))
          .fg(w.color).text(temp + " ")
          .fg(6).text(w.short.padEnd(12, " "))
          .fg(7).text(wind);
      });

      VTX.pos(19, 1).fg(3).text("CHERCHER UNE VILLE (France/Monde) :")
        .pos(20, 1).fg(7).text("VILLE : ").bg(4).text(".".repeat(18))
        .bg(0).text(" ").fg(2).invert(true).text(" ENVOI ").invert(false)
        .pos(23, 0).fg(7).invert(true).text(" SOMMAIRE ").invert(false).text(" Menu  ")
        .invert(true).text(" REPETITION ").invert(false).text(" Maj")
        .pos(20, 9).bg(4).fg(7).cursor(true);

      this.send(VTX.build());
    } catch (err) {
      if (reqId !== this.requestId) return;
      this.renderApiError("3615 METEO", "Impossible de joindre Open-Meteo.", "Verifiez votre connexion Internet.");
    }
  }

  async openMeteoCity(cityQuery) {
    const query = cityQuery.trim();
    if (!query) {
      this.openMeteoNational();
      return;
    }

    this.stopBackgroundTasks();
    this.page = "METEO";
    this.meteoSubMode = "CITY";
    this.lastCity = query;
    this.input = "";
    this.inputMax = 18;
    const reqId = ++this.requestId;

    this.showLoading("3615 METEO • RECHERCHE", `Localisation de ${query.toUpperCase()}...`);

    try {
      const geoRes = await fetch(
        `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(query)}&count=1&language=fr&format=json`
      );
      if (!geoRes.ok) throw new Error("Geo HTTP error");
      const geoData = await geoRes.json();

      if (reqId !== this.requestId) return;

      if (!geoData.results || geoData.results.length === 0) {
        this.updateStatusBar("3615 METEO • VILLE INTROUVABLE");
        VTX.clear()
          .cls()
          .pos(4, 2).fg(1).size(1).text("VILLE INTROUVABLE")
          .pos(7, 2).fg(7).size(0).text(`Aucun resultat pour "${query.slice(0, 16)}"`)
          .pos(11, 2).fg(7).text("AUTRE VILLE : ").bg(4).text(".".repeat(18))
          .pos(23, 0).bg(0).fg(7).invert(true).text(" SUITE ").invert(false).text(" National  ")
          .invert(true).text(" SOMMAIRE ").invert(false).text(" Menu")
          .pos(11, 16).bg(4).fg(7).cursor(true);
        this.send(VTX.build());
        return;
      }

      const place = geoData.results[0];
      const wxRes = await fetch(
        `https://api.open-meteo.com/v1/forecast?latitude=${place.latitude}&longitude=${place.longitude}` +
        `&current=temperature_2m,relative_humidity_2m,apparent_temperature,weather_code,wind_speed_10m` +
        `&daily=weather_code,temperature_2m_max,temperature_2m_min&timezone=auto&forecast_days=3`
      );
      if (!wxRes.ok) throw new Error("Weather HTTP error");
      const wx = await wxRes.json();

      if (reqId !== this.requestId) return;

      const cur = wx.current;
      const w = decodeWMO(cur.weather_code);
      const cityLabel = `${place.name.toUpperCase()} (${place.country_code || ""})`.slice(0, 36);

      this.updateStatusBar(`3615 METEO • ${place.name.toUpperCase()}`);
      VTX.clear()
        .cls()
        .pos(2, 1).fg(6).size(1).text(cityLabel.slice(0, 38))
        .pos(3, 1).fg(3).size(0).text((place.admin1 || "").slice(0, 38))
        .pos(4, 0).fg(4).mosaic(true).raw(0x2c).repeat(39).mosaic(false);

      drawWeatherIcon(VTX, w.icon, 6, 31);

      VTX.pos(7, 2).fg(w.color).size(3).text(`${Math.round(cur.temperature_2m)}°C`)
        .pos(9, 2).fg(7).size(0).text(w.label)
        .pos(10, 2).fg(6).text(`Ressenti : ${Math.round(cur.apparent_temperature)}°C  Hum. : ${cur.relative_humidity_2m}%`)
        .pos(11, 2).fg(6).text(`Vent     : ${Math.round(cur.wind_speed_10m)} km/h`)
        .pos(13, 1).fg(3).text("PREVISIONS 3 JOURS :");

      const dayNames = ["Dim", "Lun", "Mar", "Mer", "Jeu", "Ven", "Sam"];
      for (let i = 0; i < 3; i++) {
        const d = new Date(wx.daily.time[i] + "T12:00:00");
        const dayLabel = i === 0 ? "Auj." : dayNames[d.getDay()];
        const dw = decodeWMO(wx.daily.weather_code[i]);
        const tMin = Math.round(wx.daily.temperature_2m_min[i]);
        const tMax = Math.round(wx.daily.temperature_2m_max[i]);
        VTX.pos(14 + i, 2)
          .fg(7).text(dayLabel.padEnd(6, " "))
          .fg(6).text(`${tMin}°/`.padStart(5, " "))
          .fg(3).text(`${tMax}°C `.padEnd(6, " "))
          .fg(dw.color).text(dw.short);
      }

      VTX.pos(19, 1).fg(7).text("AUTRE VILLE : ").bg(4).text(".".repeat(18))
        .pos(23, 0).bg(0).fg(7)
        .invert(true).text(" SUITE ").invert(false).text(" National  ")
        .invert(true).text(" SOMMAIRE ").invert(false).text(" Menu")
        .pos(19, 15).bg(4).fg(7).cursor(true);

      this.send(VTX.build());
    } catch (err) {
      if (reqId !== this.requestId) return;
      this.renderApiError("3615 METEO", "Erreur lors de la requete meteo.", "Appuyez sur REPETITION pour reessayer.");
    }
  }

  // ---------- 4. 3615 WIKI (WIKIPEDIA FR LIVE) ----------
  openWikiPrompt() {
    this.stopBackgroundTasks();
    this.page = "WIKI";
    this.input = "";
    this.inputMax = 22;
    this.wikiTitle = "";
    this.wikiLines = [];
    this.wikiPageIdx = 0;

    this.updateStatusBar("3615 WIKI • ENCYCLOPEDIE EN DIRECT");
    VTX.clear()
      .cls()
      .pos(2, 2).fg(6).size(1).text("3615 WIKI - WIKIPEDIA")
      .pos(4, 0).fg(4).mosaic(true).raw(0x2c).repeat(39).mosaic(false)
      .pos(6, 2).fg(7).text("Recherchez un article encyclopedique")
      .pos(7, 2).fg(7).text("en direct depuis Wikipedia France.")
      .pos(10, 2).fg(3).text("Exemples : Minitel, Bordeaux,")
      .pos(11, 2).fg(3).text("Solex, Tour Eiffel, Informatique...")
      .pos(15, 2).fg(7).text("SUJET : ").bg(4).text(".".repeat(22))
      .pos(17, 2).bg(0).fg(6).text("Puis appuyez sur ")
      .fg(2).invert(true).text(" ENVOI ").invert(false)
      .pos(23, 0).fg(7).invert(true).text(" SOMMAIRE ").invert(false).text(" Retour accueil")
      .pos(15, 10).bg(4).fg(7).cursor(true);

    this.send(VTX.build());
  }

  async searchWiki(query) {
    const q = query.trim();
    if (!q) return;
    const reqId = ++this.requestId;
    this.input = "";
    this.showLoading("3615 WIKI • RECHERCHE", `Consultation de "${q.slice(0, 20)}"...`);

    try {
      const searchRes = await fetch(
        `https://fr.wikipedia.org/w/api.php?action=opensearch&search=${encodeURIComponent(q)}&limit=1&namespace=0&format=json&origin=*`
      );
      const searchJson = await searchRes.json();
      if (reqId !== this.requestId) return;

      const title = searchJson[1] && searchJson[1][0];
      if (!title) {
        this.wikiTitle = "AUCUN RESULTAT";
        this.wikiLines = [`Aucun article trouve pour "${q}".`, "", "Essayez un autre mot-cle ci-dessous."];
        this.wikiPageIdx = 0;
        this.renderWikiPage();
        return;
      }

      const sumRes = await fetch(
        `https://fr.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(title)}`
      );
      const sumData = await sumRes.json();
      if (reqId !== this.requestId) return;

      this.wikiTitle = sumData.title || title;
      const body = sumData.extract || "Resume non disponible pour cet article.";
      this.wikiLines = wrapText(body, 38);
      this.wikiPageIdx = 0;
      this.renderWikiPage();
    } catch (err) {
      if (reqId !== this.requestId) return;
      this.renderApiError("3615 WIKI", "Wikipedia injoignable.", "Verifiez votre connexion Internet.");
    }
  }

  renderWikiPage() {
    const perPage = 12;
    const totalPages = Math.max(1, Math.ceil(this.wikiLines.length / perPage));
    this.wikiPageIdx = Math.max(0, Math.min(totalPages - 1, this.wikiPageIdx));

    this.updateStatusBar(`3615 WIKI • PAGE ${this.wikiPageIdx + 1}/${totalPages}`);
    VTX.clear()
      .cls()
      .pos(2, 1).fg(6).size(1).text(this.wikiTitle.slice(0, 38))
      .pos(3, 0).fg(4).mosaic(true).raw(0x2c).repeat(39).mosaic(false);

    const slice = this.wikiLines.slice(this.wikiPageIdx * perPage, (this.wikiPageIdx + 1) * perPage);
    slice.forEach((line, idx) => {
      VTX.pos(5 + idx, 1).fg(7).text(line);
    });

    VTX.pos(19, 1).fg(3).text("NOUVEAU SUJET : ").bg(4).fg(7).text(".".repeat(22))
      .pos(22, 0).bg(0).fg(6)
      .text(`Page ${this.wikiPageIdx + 1}/${totalPages}  `)
      .fg(7).invert(true).text(" SUITE ").invert(false).text(" ")
      .invert(true).text(" RETOUR ").invert(false)
      .pos(23, 0).fg(7).invert(true).text(" SOMMAIRE ").invert(false).text(" Menu  ")
      .invert(true).text(" ENVOI ").invert(false).text(" Chercher")
      .pos(19, 17).bg(4).fg(7).cursor(true);

    this.send(VTX.build());
  }

  // ---------- 5. 3615 BOURSE (DEVISES BCE + CRYPTO LIVE) ----------
  async openBourse() {
    this.stopBackgroundTasks();
    this.page = "BOURSE";
    this.input = "";
    const reqId = ++this.requestId;

    this.showLoading("3615 BOURSE • COTATIONS LIVE", "Interrogation des marches...");

    try {
      const [fxResult, cryptoResult] = await Promise.allSettled([
        fetch("https://api.frankfurter.app/latest?from=EUR&to=USD,GBP,CHF,JPY,CAD").then((r) => r.json()),
        fetch("https://api.coingecko.com/api/v3/simple/price?ids=bitcoin,ethereum,solana&vs_currencies=eur&include_24hr_change=true").then((r) => r.json()),
      ]);

      if (reqId !== this.requestId) return;

      const fx = fxResult.status === "fulfilled" ? fxResult.value : null;
      const crypto = cryptoResult.status === "fulfilled" ? cryptoResult.value : null;

      this.updateStatusBar("3615 BOURSE • COTATIONS EN DIRECT");
      VTX.clear()
        .cls()
        .pos(2, 1).fg(3).size(1).text("3615 BOURSE & CHANGE")
        .pos(3, 0).fg(4).mosaic(true).raw(0x2c).repeat(39).mosaic(false)
        .pos(5, 1).fg(6).text("TAUX DE CHANGE (1 EUR - BCE) :");

      if (fx && fx.rates) {
        const pairs = [
          ["USD  Dollar US", fx.rates.USD, 4],
          ["GBP  Livre UK", fx.rates.GBP, 4],
          ["CHF  Franc suisse", fx.rates.CHF, 4],
          ["JPY  Yen japonais", fx.rates.JPY, 2],
          ["CAD  Dollar can.", fx.rates.CAD, 4],
        ];
        pairs.forEach(([label, val, dec], i) => {
          VTX.pos(6 + i, 2)
            .fg(7).text(label.padEnd(22, " "))
            .fg(3).text(val ? val.toFixed(dec) : "N/A");
        });
      } else {
        VTX.pos(7, 2).fg(1).text("Flux devises indisponible.");
      }

      VTX.pos(13, 1).fg(6).text("CRYPTO-ACTIFS (EN EUR / 24H) :");

      if (crypto && crypto.bitcoin) {
        const coins = [
          ["BITCOIN  (BTC)", crypto.bitcoin],
          ["ETHEREUM (ETH)", crypto.ethereum],
          ["SOLANA   (SOL)", crypto.solana],
        ];
        coins.forEach(([label, info], i) => {
          const price = info && info.eur ? `${Math.round(info.eur).toLocaleString("fr-FR")} EUR` : "N/A";
          const chg = info && typeof info.eur_24h_change === "number" ? info.eur_24h_change : 0;
          const sign = chg >= 0 ? "+" : "";
          VTX.pos(15 + i, 2)
            .fg(7).text(label.padEnd(16, " "))
            .fg(3).text(price.padStart(11, " ") + " ")
            .fg(chg >= 0 ? 2 : 1).text(`${sign}${chg.toFixed(1)}%`);
        });
      } else {
        VTX.pos(15, 2).fg(1).text("Flux crypto temporairement limite.");
      }

      VTX.pos(23, 0).fg(7)
        .invert(true).text(" REPETITION ").invert(false).text(" Actualiser  ")
        .invert(true).text(" SOMMAIRE ").invert(false).text(" Menu")
        .cursor(false);

      this.send(VTX.build());
    } catch (err) {
      if (reqId !== this.requestId) return;
      this.renderApiError("3615 BOURSE", "Erreur de recuperation des cours.", "Appuyez sur REPETITION pour reessayer.");
    }
  }

  // ---------- 6. 3615 JEUX (LE PENDU) ----------
  startPendu() {
    this.stopBackgroundTasks();
    this.page = "JEUX";
    this.input = "";
    const word = this.penduWords[Math.floor(Math.random() * this.penduWords.length)];
    this.penduState = {
      word,
      guessed: new Set(),
      errors: 0,
      maxErrors: 6,
      status: "PLAYING",
    };
    this.renderPendu();
  }

  handlePenduLetter(ch) {
    const s = this.penduState;
    if (!s || s.status !== "PLAYING") return;
    const letter = ch.toUpperCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
    if (!/^[A-Z]$/.test(letter) || s.guessed.has(letter)) return;

    s.guessed.add(letter);
    if (!s.word.includes(letter)) {
      s.errors++;
      this.audio.beep(320, 0.1, "sawtooth", 0.04);
      if (s.errors >= s.maxErrors) s.status = "LOST";
    } else {
      this.audio.beep(980, 0.06, "triangle", 0.04);
      const allFound = [...s.word].every((l) => s.guessed.has(l));
      if (allFound) s.status = "WON";
    }
    this.renderPendu();
  }

  renderPendu() {
    const s = this.penduState;
    this.updateStatusBar("3615 JEUX • LE PENDU VIDEOTEX");

    const e = s.errors;
    const gallows = [
      "  +----+  ",
      "  |    |  ",
      `  |    ${e >= 1 ? "O" : " "}  `,
      `  |   ${e >= 3 ? "/" : " "}${e >= 2 ? "|" : " "}${e >= 4 ? "\\" : " "} `,
      `  |   ${e >= 5 ? "/" : " "} ${e >= 6 ? "\\" : " "} `,
      "  |       ",
      " ===      ",
    ];

    const displayWord = [...s.word]
      .map((l) => (s.guessed.has(l) || s.status === "LOST" ? l : "_"))
      .join(" ");

    const tried = [...s.guessed].sort().join(" ");

    VTX.clear()
      .cls()
      .pos(2, 2).fg(5).size(1).text("3615 JEUX - LE PENDU")
      .pos(3, 0).fg(4).mosaic(true).raw(0x2c).repeat(39).mosaic(false);

    gallows.forEach((line, idx) => {
      VTX.pos(5 + idx, 2).fg(e >= 5 ? 1 : 3).text(line);
    });

    VTX.pos(6, 15).fg(7).text(`Erreurs : ${e} / ${s.maxErrors}`)
      .pos(8, 15).fg(6).text("Lettres jouees :")
      .pos(9, 15).fg(7).text(tried.slice(0, 23))
      .pos(10, 15).fg(7).text(tried.slice(23))
      .pos(14, 2).fg(2).size(1).text(displayWord.slice(0, 36));

    if (s.status === "WON") {
      VTX.pos(17, 2).fg(2).size(0).blink(true).text("BRAVO ! VOUS AVEZ TROUVE LE MOT !").blink(false)
        .pos(19, 2).fg(7).text("Appuyez sur ").invert(true).text(" ENVOI ").invert(false).text(" pour rejouer.");
    } else if (s.status === "LOST") {
      VTX.pos(17, 2).fg(1).size(0).blink(true).text(`PERDU ! Le mot etait : ${s.word}`).blink(false)
        .pos(19, 2).fg(7).text("Appuyez sur ").invert(true).text(" ENVOI ").invert(false).text(" pour rejouer.");
    } else {
      VTX.pos(18, 2).fg(6).size(0).text("Tapez directement une lettre (A-Z)...");
    }

    VTX.pos(23, 0).fg(7)
      .invert(true).text(" ENVOI ").invert(false).text(" Nouveau mot  ")
      .invert(true).text(" SOMMAIRE ").invert(false).text(" Menu")
      .cursor(false);

    this.send(VTX.build());
  }

  // ---------- 7. 3699 HORLOGE PARLANTE ----------
  openHorloge() {
    this.stopBackgroundTasks();
    this.page = "HEURE";
    this.input = "";

    const renderTick = () => {
      if (this.page !== "HEURE") return;
      const now = new Date();
      const heure = now.toLocaleTimeString("fr-FR", { hour12: false });
      const dateStr = now.toLocaleDateString("fr-FR", {
        weekday: "long",
        day: "numeric",
        month: "long",
        year: "numeric",
      });
      const fmtZone = (tz) =>
        now.toLocaleTimeString("fr-FR", { timeZone: tz, hour: "2-digit", minute: "2-digit" });

      if (now.getSeconds() === 0) {
        this.audio.beep(1000, 0.15, "sine", 0.05);
      }

      this.updateStatusBar("3699 HORLOGE PARLANTE • TEMPS REEL");
      VTX.clear()
        .cls()
        .pos(2, 2).fg(2).size(1).text("3699 - HORLOGE PARLANTE")
        .pos(3, 0).fg(4).mosaic(true).raw(0x2c).repeat(39).mosaic(false)
        .pos(8, 10).fg(3).size(3).text(heure)
        .pos(11, 2).fg(7).size(0).text(dateStr.charAt(0).toUpperCase() + dateStr.slice(1))
        .pos(14, 2).fg(6).text("HEURES DU MONDE :")
        .pos(16, 4).fg(7).text(`UTC / Londres : ${fmtZone("UTC")}`)
        .pos(17, 4).fg(7).text(`New York      : ${fmtZone("America/New_York")}`)
        .pos(18, 4).fg(7).text(`Tokyo         : ${fmtZone("Asia/Tokyo")}`)
        .pos(23, 0).fg(7).invert(true).text(" SOMMAIRE ").invert(false).text(" Retour au portail 3615")
        .cursor(false);

      this.send(VTX.build());
    };

    renderTick();
    this.clockInterval = setInterval(renderTick, 1000);
  }

  // ---------- 8. 3611 ANNUAIRE ----------
  renderAnnuaire(query = "") {
    this.stopBackgroundTasks();
    this.page = "ANNUAIRE";
    this.input = "";
    this.inputMax = 18;
    this.updateStatusBar("3611 ANNUAIRE ELECTRONIQUE");
    const q = query.trim().toUpperCase();
    const results = q
      ? this.annuaireData.filter((e) => e.nom.includes(q) || e.ville.includes(q))
      : this.annuaireData;

    VTX.clear()
      .cls()
      .pos(2, 2).fg(3).size(1).text("3611 - ANNUAIRE")
      .pos(4, 0).fg(6).text("-".repeat(40))
      .pos(6, 2).fg(7).text("NOM ou VILLE : ").bg(4).text(".".repeat(18))
      .pos(8, 2).fg(2).text(`RESULTATS (${results.length}) :`);

    results.slice(0, 5).forEach((entry, idx) => {
      const y = 10 + idx * 2;
      VTX.pos(y, 2).fg(7).text(entry.nom.padEnd(19, " "))
        .fg(6).text(entry.ville)
        .pos(y + 1, 4).fg(3).text("Tel : " + entry.tel);
    });

    if (results.length === 0) {
      VTX.pos(11, 2).fg(1).blink(true).text("AUCUN ABONNE TROUVE").blink(false);
    }

    VTX.pos(23, 0).fg(7).invert(true).text(" SOMMAIRE ").invert(false).text(" Retour menu  ")
      .invert(true).text(" ENVOI ").invert(false).text(" Chercher")
      .pos(6, 17).bg(4).fg(7).cursor(true);

    this.send(VTX.build());
  }

  // ---------- 9. 3615 DEMO VIDEOTEX ----------
  renderDemo() {
    this.stopBackgroundTasks();
    this.page = "DEMO";
    this.updateStatusBar("3615 DEMO • TEST VIDEOTEX COMPLET");
    VTX.clear()
      .cls()
      .pos(2, 1).fg(7).size(1).text("TEST ATTRIBUTS VIDEOTEX")
      .pos(4, 1).fg(7).text("Palette 8 couleurs (ou N&B) :")
      .pos(5, 1);

    for (let c = 0; c < 8; c++) {
      VTX.bg(c).fg(c === 7 || c === 3 ? 0 : 7).text(` C${c} `);
    }

    VTX.pos(7, 1).bg(0).fg(7).text("Normal   ")
      .invert(true).text(" Inversion ").invert(false).text(" ")
      .underline(true).text("Souligne").underline(false).text(" ")
      .blink(true).fg(1).text("CLIGNOTE").blink(false)

      .pos(10, 1).fg(6).size(1).text("Double Hauteur")
      .pos(12, 1).fg(3).size(2).text("Double Larg.")
      .pos(15, 1).fg(2).size(3).text("2x2 TAILLE")

      .pos(17, 1).fg(7).size(0).text("Semi-graphique jointif / disjoint :")
      .pos(18, 1).fg(5).mosaic(true).disjoint(false).raw(0x7f, 0x55, 0x6a, 0x7f, 0x5f, 0x7a).repeat(4)
      .pos(19, 1).fg(6).disjoint(true).raw(0x7f, 0x55, 0x6a, 0x7f, 0x5f, 0x7a).repeat(4)
      .disjoint(false).mosaic(false)

      .pos(23, 0).fg(7).invert(true).text(" SOMMAIRE ").invert(false).text(" Retour accueil")
      .cursor(false);

    this.send(VTX.build());
  }

  renderApiError(barTitle, msg1, msg2) {
    this.updateStatusBar(barTitle + " • ERREUR RESEAU");
    VTX.clear()
      .cls()
      .pos(6, 2).fg(1).size(1).text("ERREUR DE TRANSMISSION")
      .pos(9, 2).fg(7).size(0).text(msg1)
      .pos(11, 2).fg(6).text(msg2)
      .pos(23, 0).fg(7)
      .invert(true).text(" REPETITION ").invert(false).text(" Reessayer  ")
      .invert(true).text(" SOMMAIRE ").invert(false).text(" Menu")
      .cursor(false);
    this.send(VTX.build());
  }

  // ---------- GESTION CLAVIER ----------
  handleInputChar(char) {
    if (this.page === "JEUX") {
      this.handlePenduLetter(char);
      return;
    }
    if (this.page === "NOEL" && this.noelState && this.noelState.step === "RESULT") {
      return;
    }
    if (!["ACCUEIL", "ANNUAIRE", "METEO", "WIKI", "NOEL"].includes(this.page)) return;
    if (this.input.length >= this.inputMax) return;
    this.input += char;
    this.send(VTX.clear().text(char).build());
  }

  handleFunctionKey(key) {
    if (key === "SOMMAIRE" || key === "CXFIN") {
      this.boot();
      return;
    }

    if (key === "GUIDE" && this.page === "NOEL") {
      this.audio.jingleBells();
      return;
    }

    if (key === "SUITE") {
      if (this.page === "METEO" && this.meteoSubMode === "CITY") {
        this.openMeteoNational();
      } else if (this.page === "WIKI" && this.wikiLines.length > 0) {
        this.wikiPageIdx++;
        this.renderWikiPage();
      } else if (this.page === "NOEL" && this.noelState && this.noelState.step === "RESULT") {
        this.noelState.step = "GIFT";
        this.input = "";
        this.renderPereNoel();
      }
      return;
    }

    if (key === "RETOUR") {
      if (this.page === "WIKI" && this.wikiLines.length > 0) {
        this.wikiPageIdx--;
        this.renderWikiPage();
      } else if (this.page === "METEO" && this.meteoSubMode === "CITY") {
        this.openMeteoNational();
      }
      return;
    }

    if (key === "REPETITION") {
      if (this.page === "ACCUEIL") this.renderAccueil();
      else if (this.page === "ANNUAIRE") this.renderAnnuaire();
      else if (this.page === "NOEL") this.renderPereNoel();
      else if (this.page === "METEO") {
        if (this.meteoSubMode === "CITY") this.openMeteoCity(this.lastCity);
        else this.openMeteoNational();
      } else if (this.page === "BOURSE") this.openBourse();
      else if (this.page === "WIKI") {
        if (this.wikiLines.length > 0) this.renderWikiPage();
        else this.openWikiPrompt();
      } else if (this.page === "JEUX") this.renderPendu();
      else if (this.page === "DEMO") this.renderDemo();
      return;
    }

    if (key === "CORRECTION") {
      if (this.input.length > 0) {
        this.input = this.input.slice(0, -1);
        this.send(new Uint8Array([0x08, 0x2e, 0x08]));
      }
      return;
    }

    if (key === "ANNULATION") {
      while (this.input.length > 0) {
        this.input = this.input.slice(0, -1);
        this.send(new Uint8Array([0x08, 0x2e, 0x08]));
      }
      return;
    }

    if (key === "ENVOI") {
      if (this.page === "ANNUAIRE") {
        this.renderAnnuaire(this.input);
      } else if (this.page === "METEO") {
        this.openMeteoCity(this.input);
      } else if (this.page === "WIKI") {
        this.searchWiki(this.input);
      } else if (this.page === "NOEL") {
        this.handlePereNoelEnvoi();
      } else if (this.page === "JEUX") {
        this.startPendu();
      } else if (this.page === "ACCUEIL") {
        const cmd = this.input.trim().toUpperCase().replace(/^3615\s*/, "");
        this.input = "";
        if (cmd === "3611" || cmd === "ANNUAIRE") this.renderAnnuaire();
        else if (cmd === "METEO") this.openMeteoNational();
        else if (cmd.includes("NOEL") || cmd === "ALLO" || cmd === "HALLO" || cmd === "SANTA") {
          this.openPereNoel();
        } else if (cmd === "WIKI" || cmd === "WIKIPEDIA") this.openWikiPrompt();
        else if (cmd === "BOURSE" || cmd === "CRYPTO") this.openBourse();
        else if (cmd === "JEUX" || cmd === "PENDU") this.startPendu();
        else if (cmd === "3699" || cmd === "HEURE" || cmd === "HORLOGE") this.openHorloge();
        else if (cmd === "DEMO") this.renderDemo();
        else {
          this.send(
            VTX.clear()
              .pos(19, 1).fg(1).blink(true)
              .text("INCONNU (METEO,NOEL,WIKI,BOURSE,JEUX)")
              .blink(false)
              .pos(17, 12).bg(4).fg(7).text(".".repeat(16))
              .pos(17, 12).build()
          );
        }
      }
    }
  }
}

// ===== CONTRÔLEUR PRINCIPAL =====
const canvas = document.getElementById("minitel-screen");
const audio = new MinitelAudio();
const terminal = new VideotexTerminal(canvas, () => audio.beep());
const localServer = new LocalTeletelServer((bytes) => terminal.writeBytes(bytes), audio);

let ws = null;
let mode = "LOCAL";

const FUNCTION_CODES = {
  ENVOI: [0x13, 0x41],
  RETOUR: [0x13, 0x42],
  REPETITION: [0x13, 0x43],
  GUIDE: [0x13, 0x44],
  ANNULATION: [0x13, 0x45],
  SOMMAIRE: [0x13, 0x46],
  CORRECTION: [0x13, 0x47],
  SUITE: [0x13, 0x48],
  CXFIN: [0x13, 0x49],
};

const ledPower = document.getElementById("led-power");
const ledLine = document.getElementById("led-line");
const lineLabel = document.getElementById("line-label");

function sendFunctionKey(name) {
  if (!terminal.powered) return;
  audio.keyClick();
  if (mode === "WS" && ws && ws.readyState === WebSocket.OPEN) {
    ws.send(new Uint8Array(FUNCTION_CODES[name]));
  } else {
    localServer.handleFunctionKey(name);
  }
}

function sendChar(ch) {
  if (!terminal.powered) return;
  audio.keyClick();
  if (mode === "WS" && ws && ws.readyState === WebSocket.OPEN) {
    ws.send(VTX.clear().text(ch).build());
  } else {
    localServer.handleInputChar(ch);
  }
}

function connectWebSocket(url) {
  localServer.stopBackgroundTasks();
  if (ws) ws.close();
  mode = "WS";
  terminal.clearScreen(true);
  terminal.writeBytes(VTX.clear().pos(1, 0).fg(3).text("APPEL EN COURS : " + url).build());
  audio.modemHandshake();

  try {
    ws = new WebSocket(url);
    ws.binaryType = "arraybuffer";

    ws.onopen = () => {
      ledLine.classList.add("online");
      lineLabel.textContent = "EN LIGNE (WS)";
      terminal.clearScreen(false);
    };

    ws.onmessage = (evt) => {
      if (evt.data instanceof ArrayBuffer) {
        terminal.writeBytes(new Uint8Array(evt.data));
      } else if (typeof evt.data === "string") {
        const arr = new Uint8Array(evt.data.length);
        for (let i = 0; i < evt.data.length; i++) arr[i] = evt.data.charCodeAt(i);
        terminal.writeBytes(arr);
      }
    };

    ws.onerror = () => {
      terminal.writeBytes(
        VTX.clear().pos(3, 0).fg(1).text("ERREUR DE CONNEXION WEBSOCKET.").build()
      );
    };

    ws.onclose = () => {
      ledLine.classList.remove("online");
      lineLabel.textContent = "DECONNECTE";
    };
  } catch (e) {
    terminal.writeBytes(VTX.clear().pos(3, 0).fg(1).text("URL INVALIDE.").build());
  }
}

function switchToLocal() {
  if (ws) {
    ws.close();
    ws = null;
  }
  mode = "LOCAL";
  ledLine.classList.remove("online");
  lineLabel.textContent = "LOCAL";
  localServer.boot();
}

document.getElementById("btn-power").addEventListener("click", (e) => {
  terminal.powered = !terminal.powered;
  e.target.classList.toggle("active", terminal.powered);
  ledPower.classList.toggle("on", terminal.powered);
  if (terminal.powered) {
    audio.beep(1000, 0.12);
    if (mode === "LOCAL") localServer.boot();
  } else {
    localServer.stopBackgroundTasks();
  }
  terminal.render();
});

document.getElementById("btn-color").addEventListener("click", (e) => {
  terminal.colorMode = !terminal.colorMode;
  e.target.textContent = terminal.colorMode ? "🌈 Couleur" : "◐ N&B";
  e.target.classList.toggle("active", terminal.colorMode);
  terminal.render();
});

document.getElementById("btn-sound").addEventListener("click", (e) => {
  audio.enabled = !audio.enabled;
  e.target.textContent = audio.enabled ? "🔊 Son" : "🔇 Muet";
  e.target.classList.toggle("active", audio.enabled);
});

document.getElementById("btn-ws-connect").addEventListener("click", () => {
  const url = document.getElementById("ws-url").value.trim();
  if (url) connectWebSocket(url);
});

document.getElementById("btn-local").addEventListener("click", switchToLocal);

document.querySelectorAll(".mkey").forEach((btn) => {
  btn.addEventListener("click", () => sendFunctionKey(btn.dataset.key));
});

window.addEventListener("keydown", (e) => {
  if (document.activeElement.tagName === "INPUT") return;

  if (e.key === "Enter") {
    e.preventDefault();
    sendFunctionKey("ENVOI");
  } else if (e.key === "Backspace") {
    e.preventDefault();
    sendFunctionKey("CORRECTION");
  } else if (e.key === "Escape") {
    e.preventDefault();
    sendFunctionKey("SOMMAIRE");
  } else if (e.key === "Tab") {
    e.preventDefault();
    sendFunctionKey("SUITE");
  } else if (e.key === "PageUp") {
    e.preventDefault();
    sendFunctionKey("RETOUR");
  } else if (e.key.length === 1 && !e.ctrlKey && !e.metaKey && !e.altKey) {
    e.preventDefault();
    sendChar(e.key);
  }
});

// Démarrage initial
localServer.boot();