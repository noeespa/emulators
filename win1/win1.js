const speaker = new PCSpeaker();

const APP_CATALOG = {
  msdos:   { title: "MS-DOS Executive", icon: "💾", short: "MS-DOS" },
  clock:   { title: "Clock",            icon: "🕒", short: "Clock" },
  calc:    { title: "Calculator",       icon: "🧮", short: "Calc" },
  notepad: { title: "Notepad",          icon: "📝", short: "Notepad" },
  paint:   { title: "Paint",            icon: "🎨", short: "Paint" },
  reversi: { title: "Reversi",          icon: "⚫", short: "Reversi" },
  control: { title: "Control Panel",    icon: "⚙",  short: "Control" },
  dos:     { title: "COMMAND.COM",      icon: "C:", short: "DOS" },
};

// ===== BOÎTE DE DIALOGUE WINDOWS 1.0 =====
const modalBackdrop = document.getElementById("modal-backdrop");
const modalTitleEl  = document.getElementById("modal-title");
const modalBodyEl   = document.getElementById("modal-body");

function showDialog(title, message) {
  modalTitleEl.textContent = title;
  modalBodyEl.textContent = message;
  modalBackdrop.classList.remove("hidden");
  speaker.click();
}

document.getElementById("modal-ok").addEventListener("click", () => {
  modalBackdrop.classList.add("hidden");
  speaker.click();
});

// ===== GESTIONNAIRE DE FENÊTRES EN MOSAÏQUE (WINDOWS 1.01) =====
class Win1Desktop {
  constructor() {
    this.workspace = document.getElementById("tile-workspace");
    this.iconBar   = document.getElementById("icon-bar");
    this.windows   = []; // { id, app, title, minimized, el, cleanup }
    this.nextId    = 1;
    this.activeId  = null;
    this.zoomedId  = null;
    this.currentTheme = "theme-ega";

    // Ferme les menus déroulants au clic extérieur
    document.addEventListener("click", (e) => {
      if (!e.target.closest(".w1-menu-wrap") && !e.target.closest(".w1-sysbtn")) {
        this.closeAllDropdowns();
      }
    });
  }

  closeAllDropdowns() {
    document.querySelectorAll(".w1-dropdown").forEach((d) => d.remove());
    document.querySelectorAll(".w1-menu-trigger.open").forEach((b) => b.classList.remove("open"));
  }

  launch(appKey, options = {}) {
    flashDriveLed();
    speaker.click();

    // Évite les doublons pour les utilitaires uniques (sauf Notepad qui peut changer de fichier)
    if (["msdos", "clock", "calc", "control", "reversi", "paint", "dos"].includes(appKey)) {
      const existing = this.windows.find((w) => w.app === appKey);
      if (existing) {
        existing.minimized = false;
        this.zoomedId = null;
        this.setActive(existing.id);
        this.renderLayout();
        return existing;
      }
    }

    const meta = APP_CATALOG[appKey];
    if (!meta) return null;

    const id = this.nextId++;
    const win = {
      id,
      app: appKey,
      title: options.title || meta.title,
      minimized: Boolean(options.minimized),
      options,
      el: null,
      cleanup: null,
    };

    win.el = this.buildWindowElement(win);
    this.windows.push(win);

    if (!win.minimized) {
      this.zoomedId = null;
      this.activeId = id;
    }

    this.renderLayout();
    return win;
  }

  setActive(id) {
    this.activeId = id;
    this.windows.forEach((w) => {
      if (w.el) w.el.classList.toggle("active", w.id === id);
    });
  }

  minimize(id) {
    const win = this.windows.find((w) => w.id === id);
    if (!win) return;
    win.minimized = true;
    if (this.zoomedId === id) this.zoomedId = null;
    if (this.activeId === id) {
      const open = this.windows.find((w) => !w.minimized);
      this.activeId = open ? open.id : null;
    }
    speaker.click();
    this.renderLayout();
  }

  restore(id) {
    const win = this.windows.find((w) => w.id === id);
    if (!win) return;
    win.minimized = false;
    this.zoomedId = null;
    this.activeId = id;
    speaker.click();
    this.renderLayout();
  }

  toggleZoom(id) {
    this.zoomedId = this.zoomedId === id ? null : id;
    this.activeId = id;
    speaker.click();
    this.renderLayout();
  }

  close(id) {
    const idx = this.windows.findIndex((w) => w.id === id);
    if (idx === -1) return;
    const win = this.windows[idx];
    if (win.cleanup) win.cleanup();
    if (win.el) win.el.remove();
    this.windows.splice(idx, 1);
    if (this.zoomedId === id) this.zoomedId = null;
    if (this.activeId === id) {
      const open = this.windows.find((w) => !w.minimized);
      this.activeId = open ? open.id : null;
    }
    speaker.click();
    this.renderLayout();
  }

  closeAll() {
    while (this.windows.length > 0) {
      this.close(this.windows[0].id);
    }
  }

  setTheme(themeClass) {
    const screen = document.getElementById("ega-screen");
    screen.classList.remove("theme-ega", "theme-mono", "theme-cga", "theme-green");
    screen.classList.add(themeClass);
    this.currentTheme = themeClass;
  }

  renderLayout() {
    this.closeAllDropdowns();
    this.workspace.innerHTML = "";
    this.iconBar.innerHTML = "";

    const openWins = this.windows.filter((w) => !w.minimized);
    const minWins  = this.windows.filter((w) => w.minimized);

    // Si une fenêtre est zoomée, elle occupe 100 % de la zone de travail
    const visibleWins = this.zoomedId
      ? openWins.filter((w) => w.id === this.zoomedId)
      : openWins;

    this.workspace.className = "tile-workspace";
    if (visibleWins.length === 0) this.workspace.classList.add("count-0");
    else if (visibleWins.length === 1) this.workspace.classList.add("count-1");
    else if (visibleWins.length === 2) this.workspace.classList.add("count-2");
    else if (visibleWins.length === 3) this.workspace.classList.add("count-3");
    else if (visibleWins.length === 4) this.workspace.classList.add("count-4");
    else this.workspace.classList.add("count-many");

    visibleWins.forEach((w) => {
      w.el.classList.toggle("active", w.id === this.activeId);
      const zoomBtn = w.el.querySelector(".btn-zoom");
      if (zoomBtn) zoomBtn.textContent = this.zoomedId === w.id ? "↕" : "▲";
      this.workspace.appendChild(w.el);
    });

    if (minWins.length === 0) {
      const hint = document.createElement("span");
      hint.className = "icon-bar-hint";
      hint.textContent = "Zone d'icônes Windows 1.01 — Cliquez sur ▼ dans une fenêtre pour la ranger ici";
      this.iconBar.appendChild(hint);
    } else {
      minWins.forEach((w) => {
        const meta = APP_CATALOG[w.app];
        const btn = document.createElement("button");
        btn.className = "tray-icon";
        btn.title = `Restaurer ${w.title}`;
        btn.innerHTML = `<span class="tray-glyph">${meta.icon}</span><span>${meta.short}</span>`;
        btn.addEventListener("click", () => this.restore(w.id));
        this.iconBar.appendChild(btn);
      });
    }
  }

  buildWindowElement(win) {
    const el = document.createElement("div");
    el.className = "w1-window";
    el.addEventListener("mousedown", () => this.setActive(win.id));

    // Barre de titre Windows 1.01
    const titlebar = document.createElement("div");
    titlebar.className = "w1-titlebar";

    const sysBtn = document.createElement("button");
    sysBtn.className = "w1-sysbtn";
    sysBtn.textContent = "≡";
    sysBtn.title = "Menu Système";
    sysBtn.addEventListener("click", (e) => {
      e.stopPropagation();
      this.openDropdown(titlebar, [
        { label: this.zoomedId === win.id ? "Restore Tile" : "Zoom Full Screen", action: () => this.toggleZoom(win.id) },
        { label: "Icon (Minimize)", action: () => this.minimize(win.id) },
        { sep: true },
        { label: "Close", action: () => this.close(win.id) },
      ], 0, 24);
    });

    const titleText = document.createElement("div");
    titleText.className = "w1-title-text";
    titleText.textContent = win.title;
    titleText.addEventListener("dblclick", () => this.toggleZoom(win.id));

    const minBtn = document.createElement("button");
    minBtn.className = "w1-ctrlbtn";
    minBtn.textContent = "▼";
    minBtn.title = "Réduire en icône";
    minBtn.addEventListener("click", (e) => {
      e.stopPropagation();
      this.minimize(win.id);
    });

    const zoomBtn = document.createElement("button");
    zoomBtn.className = "w1-ctrlbtn btn-zoom";
    zoomBtn.textContent = "▲";
    zoomBtn.title = "Zoom / Mosaïque";
    zoomBtn.addEventListener("click", (e) => {
      e.stopPropagation();
      this.toggleZoom(win.id);
    });

    const closeBtn = document.createElement("button");
    closeBtn.className = "w1-ctrlbtn";
    closeBtn.textContent = "×";
    closeBtn.title = "Fermer";
    closeBtn.addEventListener("click", (e) => {
      e.stopPropagation();
      this.close(win.id);
    });

    titlebar.append(sysBtn, titleText, minBtn, zoomBtn, closeBtn);

    const menubar = document.createElement("div");
    menubar.className = "w1-menubar";

    const body = document.createElement("div");
    body.className = "w1-body";

    el.append(titlebar, menubar, body);

    const setTitle = (t) => {
      win.title = t;
      titleText.textContent = t;
    };

    const setMenus = (menus) => {
      menubar.innerHTML = "";
      if (!menus || menus.length === 0) {
        menubar.style.display = "none";
        return;
      }
      menus.forEach((m) => {
        const wrap = document.createElement("div");
        wrap.className = "w1-menu-wrap";
        wrap.style.position = "relative";

        const trig = document.createElement("button");
        trig.className = "w1-menu-trigger";
        trig.textContent = m.label;
        trig.addEventListener("click", (e) => {
          e.stopPropagation();
          const alreadyOpen = trig.classList.contains("open");
          this.closeAllDropdowns();
          if (!alreadyOpen) {
            trig.classList.add("open");
            this.openDropdown(wrap, m.items, 0, 21);
          }
        });
        wrap.appendChild(trig);
        menubar.appendChild(wrap);
      });
    };

    // Instanciation de l'application
    const ctx = { win, body, setMenus, setTitle, desktop: this };
    if (win.app === "msdos")   mountMsDosExec(ctx);
    if (win.app === "clock")   mountClock(ctx);
    if (win.app === "calc")    mountCalc(ctx);
    if (win.app === "notepad") mountNotepad(ctx);
    if (win.app === "paint")   mountPaint(ctx);
    if (win.app === "reversi") mountReversi(ctx);
    if (win.app === "control") mountControlPanel(ctx);
    if (win.app === "dos")     mountDosPrompt(ctx);

    return el;
  }

  openDropdown(anchor, items, left = 0, top = 22) {
    this.closeAllDropdowns();
    const menu = document.createElement("div");
    menu.className = "w1-dropdown";
    menu.style.left = `${left}px`;
    menu.style.top = `${top}px`;

    items.forEach((item) => {
      if (item.sep) {
        menu.appendChild(document.createElement("hr"));
        return;
      }
      const btn = document.createElement("button");
      btn.textContent = item.label;
      btn.addEventListener("click", (e) => {
        e.stopPropagation();
        this.closeAllDropdowns();
        item.action();
      });
      menu.appendChild(btn);
    });

    anchor.appendChild(menu);
  }
}

// ===== 1. MS-DOS EXECUTIVE =====
function mountMsDosExec({ body, setMenus, desktop }) {
  let currentDrive = "C:";
  let selectedName = null;

  const wrap = document.createElement("div");
  wrap.className = "msdos-wrap";

  const driveRow = document.createElement("div");
  driveRow.className = "msdos-drives";

  const fileList = document.createElement("div");
  fileList.className = "msdos-files";

  const footer = document.createElement("div");
  footer.className = "msdos-footer";

  const openSelected = (name) => {
    if (!name) return;
    const file = VFS.drives[currentDrive].files[name];
    if (!file) return;
    if (file.type === "exe") {
      desktop.launch(file.app);
    } else {
      desktop.launch("notepad", { drive: currentDrive, filename: name });
    }
  };

  const render = () => {
    const drive = VFS.drives[currentDrive];
    driveRow.innerHTML = "";
    Object.keys(VFS.drives).forEach((d) => {
      const b = document.createElement("button");
      b.className = "drive-btn" + (d === currentDrive ? " active" : "");
      b.textContent = `[ ${d} ]`;
      b.addEventListener("click", () => {
        currentDrive = d;
        selectedName = null;
        flashDriveLed();
        speaker.click();
        render();
      });
      driveRow.appendChild(b);
    });

    const pathEl = document.createElement("span");
    pathEl.className = "msdos-path";
    pathEl.textContent = drive.path;
    driveRow.appendChild(pathEl);

    fileList.innerHTML = "";
    const names = Object.keys(drive.files).sort();
    names.forEach((name) => {
      const f = drive.files[name];
      const item = document.createElement("div");
      item.className = "file-item" + (f.type === "exe" ? " exe" : "") + (selectedName === name ? " selected" : "");
      item.textContent = name;
      item.addEventListener("click", () => {
        selectedName = name;
        render();
      });
      item.addEventListener("dblclick", () => openSelected(name));
      fileList.appendChild(item);
    });

    const selInfo = selectedName
      ? `${selectedName} (${drive.files[selectedName].size} bytes)`
      : `${names.length} fichiers — Double-clic pour ouvrir`;

    footer.innerHTML = `<span>${selInfo}</span>`;
    const runBtn = document.createElement("button");
    runBtn.className = "w1-btn";
    runBtn.textContent = "Run / Open";
    runBtn.addEventListener("click", () => openSelected(selectedName || names[0]));
    footer.appendChild(runBtn);
  };

  setMenus([
    {
      label: "File",
      items: [
        { label: "Run Selected", action: () => openSelected(selectedName) },
        { label: "Launch Notepad", action: () => desktop.launch("notepad") },
        { label: "Launch Paint", action: () => desktop.launch("paint") },
        { label: "Launch Reversi", action: () => desktop.launch("reversi") },
        { sep: true },
        { label: "End Session (Reboot)", action: () => startBootSequence() },
      ],
    },
    {
      label: "View",
      items: [
        { label: "Drive C: (WINDOWS)", action: () => { currentDrive = "C:"; render(); } },
        { label: "Drive A: (FLOPPY)",  action: () => { currentDrive = "A:"; render(); } },
      ],
    },
    {
      label: "Special",
      items: [
        { label: "Control Panel...", action: () => desktop.launch("control") },
        { label: "MS-DOS Prompt", action: () => desktop.launch("dos") },
        { sep: true },
        {
          label: "About Windows 1.01...",
          action: () => showDialog(
            "About MS-DOS Executive",
            "Microsoft Windows\nVersion 1.01 (November 20, 1985)\n\nFree Memory: 512 KB\nWindow Mode: Tiling (Non-Overlapping)\n\nEmulateur web HTML/CSS/JS pur."
          ),
        },
      ],
    },
  ]);

  wrap.append(driveRow, fileList, footer);
  body.appendChild(wrap);
  render();
}

// ===== 2. CLOCK (HORLOGE ANALOGIQUE 1985) =====
function mountClock({ win, body, setMenus }) {
  setMenus([]);
  const wrap = document.createElement("div");
  wrap.className = "clock-wrap";

  const canvas = document.createElement("canvas");
  canvas.width = 180;
  canvas.height = 180;
  const ctx = canvas.getContext("2d");

  const digital = document.createElement("div");
  digital.className = "clock-digital";

  const draw = () => {
    const now = new Date();
    const w = canvas.width;
    const h = canvas.height;
    const cx = w / 2;
    const cy = h / 2;
    const r = 78;

    const styles = getComputedStyle(document.getElementById("ega-screen"));
    const bg = styles.getPropertyValue("--win-bg").trim() || "#ffffff";
    const fg = styles.getPropertyValue("--win-fg").trim() || "#000000";

    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, w, h);

    // 12 marques carrées style Windows 1.0
    for (let i = 0; i < 60; i++) {
      const ang = (i * Math.PI) / 30 - Math.PI / 2;
      const isHour = i % 5 === 0;
      const px = cx + Math.cos(ang) * r;
      const py = cy + Math.sin(ang) * r;
      ctx.fillStyle = fg;
      if (isHour) {
        ctx.fillRect(Math.round(px - 3), Math.round(py - 3), 6, 6);
      } else {
        ctx.fillRect(Math.round(px - 1), Math.round(py - 1), 2, 2);
      }
    }

    const sec = now.getSeconds();
    const min = now.getMinutes() + sec / 60;
    const hr  = (now.getHours() % 12) + min / 60;

    const drawHand = (angle, length, width) => {
      ctx.strokeStyle = fg;
      ctx.lineWidth = width;
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.lineTo(cx + Math.cos(angle) * length, cy + Math.sin(angle) * length);
      ctx.stroke();
    };

    drawHand((hr * Math.PI) / 6 - Math.PI / 2, r * 0.52, 4);
    drawHand((min * Math.PI) / 30 - Math.PI / 2, r * 0.78, 3);
    drawHand((sec * Math.PI) / 30 - Math.PI / 2, r * 0.84, 1.5);

    ctx.fillStyle = fg;
    ctx.beginPath();
    ctx.arc(cx, cy, 4, 0, Math.PI * 2);
    ctx.fill();

    digital.textContent = now.toLocaleTimeString("fr-FR");
  };

  wrap.append(canvas, digital);
  body.appendChild(wrap);
  draw();
  const timer = setInterval(draw, 1000);
  win.cleanup = () => clearInterval(timer);
}

// ===== 3. CALCULATOR =====
function mountCalc({ body, setMenus }) {
  let display = "0";
  let acc = null;
  let op = null;
  let waiting = false;
  let memory = 0;

  const wrap = document.createElement("div");
  wrap.className = "calc-wrap";

  const screen = document.createElement("div");
  screen.className = "calc-display";
  screen.textContent = display;

  const grid = document.createElement("div");
  grid.className = "calc-grid";

  const update = () => {
    screen.textContent = display.slice(0, 14);
  };

  const compute = (a, b, operator) => {
    if (operator === "+") return a + b;
    if (operator === "-") return a - b;
    if (operator === "*") return a * b;
    if (operator === "/") return b === 0 ? NaN : a / b;
    return b;
  };

  const press = (k) => {
    speaker.click();
    if (/^[0-9]$/.test(k)) {
      if (waiting || display === "0") {
        display = k;
        waiting = false;
      } else {
        display += k;
      }
    } else if (k === ".") {
      if (waiting) {
        display = "0.";
        waiting = false;
      } else if (!display.includes(".")) {
        display += ".";
      }
    } else if (k === "C") {
      display = "0";
      acc = null;
      op = null;
      waiting = false;
    } else if (k === "±") {
      display = String(-parseFloat(display || "0"));
    } else if (k === "√") {
      const v = parseFloat(display);
      display = v < 0 ? "Error" : String(Math.sqrt(v));
      waiting = true;
    } else if (k === "%") {
      display = String(parseFloat(display) / 100);
      waiting = true;
    } else if (k === "MC") {
      memory = 0;
    } else if (k === "MR") {
      display = String(memory);
      waiting = true;
    } else if (k === "M+") {
      memory += parseFloat(display || "0");
      waiting = true;
    } else if (["+", "-", "*", "/"].includes(k)) {
      const cur = parseFloat(display);
      if (acc === null) {
        acc = cur;
      } else if (!waiting && op) {
        acc = compute(acc, cur, op);
        display = Number.isNaN(acc) ? "Error" : String(acc);
      }
      op = k;
      waiting = true;
    } else if (k === "=") {
      if (op && acc !== null) {
        const res = compute(acc, parseFloat(display), op);
        display = Number.isNaN(res) ? "Error" : String(res);
        acc = null;
        op = null;
        waiting = true;
      }
    }
    update();
  };

  const keys = [
    "MC", "MR", "M+", "C",
    "7",  "8",  "9",  "/",
    "4",  "5",  "6",  "*",
    "1",  "2",  "3",  "-",
    "0",  ".",  "±",  "+",
    "√",  "%",  "=",
  ];

  keys.forEach((k) => {
    const b = document.createElement("button");
    b.className = "calc-key";
    b.textContent = k;
    if (k === "=") b.style.gridColumn = "span 2";
    b.addEventListener("click", () => press(k));
    grid.appendChild(b);
  });

  setMenus([
    {
      label: "Edit",
      items: [
        { label: "Copy Result", action: () => navigator.clipboard?.writeText(display).catch(() => {}) },
        { label: "Clear All", action: () => press("C") },
      ],
    },
  ]);

  wrap.append(screen, grid);
  body.appendChild(wrap);
}

// ===== 4. NOTEPAD =====
function mountNotepad({ win, body, setMenus, setTitle }) {
  let drive = win.options.drive || "C:";
  let filename = win.options.filename || "README.TXT";

  const wrap = document.createElement("div");
  wrap.className = "notepad-wrap";

  const area = document.createElement("textarea");
  area.className = "notepad-area";
  area.spellcheck = false;

  const status = document.createElement("div");
  status.className = "notepad-status";

  const loadFile = (drv, fname) => {
    drive = drv;
    filename = fname;
    const entry = VFS.drives[drv]?.files[fname];
    area.value = entry ? entry.content || "" : "";
    setTitle(`Notepad - ${fname}`);
    updateStatus();
  };

  const saveFile = () => {
    flashDriveLed();
    const files = VFS.drives[drive].files;
    files[filename] = {
      type: "txt",
      size: area.value.length,
      date: "11-20-85",
      content: area.value,
    };
    speaker.click();
    updateStatus("Enregistré !");
  };

  const updateStatus = (extra = "") => {
    const lines = area.value.split("\n").length;
    status.innerHTML = `<span>${drive}\\${filename} — ${area.value.length} car., ${lines} lignes</span><span>${extra}</span>`;
  };

  area.addEventListener("input", () => updateStatus("Modifié"));

  setMenus([
    {
      label: "File",
      items: [
        {
          label: "New (UNTITLED.TXT)",
          action: () => {
            drive = "C:";
            filename = "UNTITLED.TXT";
            area.value = "";
            setTitle("Notepad - UNTITLED.TXT");
            updateStatus();
          },
        },
        { label: "Open README.TXT",   action: () => loadFile("C:", "README.TXT") },
        { label: "Open WIN.INI",      action: () => loadFile("C:", "WIN.INI") },
        { label: "Open AUTOEXEC.BAT", action: () => loadFile("C:", "AUTOEXEC.BAT") },
        { sep: true },
        { label: "Save", action: saveFile },
      ],
    },
    {
      label: "Edit",
      items: [
        {
          label: "Time/Date",
          action: () => {
            area.value += `\n${new Date().toLocaleString("fr-FR")}`;
            updateStatus("Modifié");
          },
        },
        { label: "Clear", action: () => { area.value = ""; updateStatus("Modifié"); } },
      ],
    },
  ]);

  wrap.append(area, status);
  body.appendChild(wrap);
  loadFile(drive, filename);
}

// ===== 5. WINDOWS PAINT (1-BIT MONOCHROME) =====
function mountPaint({ body, setMenus }) {
  let tool = "pencil";
  let brushSize = 2;
  let drawing = false;
  let startX = 0;
  let startY = 0;
  let snapshot = null;

  const wrap = document.createElement("div");
  wrap.className = "paint-wrap";

  const toolbar = document.createElement("div");
  toolbar.className = "paint-tools";

  const host = document.createElement("div");
  host.className = "paint-canvas-host";

  const canvas = document.createElement("canvas");
  canvas.className = "paint-canvas";
  canvas.width = 460;
  canvas.height = 280;
  const ctx = canvas.getContext("2d", { willReadFrequently: true });

  const clearCanvas = () => {
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, canvas.width, canvas.height);
  };

  const invertCanvas = () => {
    const img = ctx.getImageData(0, 0, canvas.width, canvas.height);
    for (let i = 0; i < img.data.length; i += 4) {
      img.data[i]     = 255 - img.data[i];
      img.data[i + 1] = 255 - img.data[i + 1];
      img.data[i + 2] = 255 - img.data[i + 2];
    }
    ctx.putImageData(img, 0, 0);
  };

  clearCanvas();

  // Petit motif d'accueil 1985
  ctx.fillStyle = "#000000";
  ctx.font = "bold 14px Courier New";
  ctx.fillText("WINDOWS 1.01 PAINT (1-BIT)", 14, 24);
  ctx.strokeRect(14, 34, 224, 2);

  const toolsDef = [
    { id: "pencil", label: "✏ Pencil" },
    { id: "brush",  label: "🖌 Brush" },
    { id: "spray",  label: "💨 Spray" },
    { id: "line",   label: "／ Line" },
    { id: "rect",   label: "▭ Rect" },
    { id: "oval",   label: "◯ Oval" },
    { id: "eraser", label: "⌫ Eraser" },
  ];

  const toolBtns = {};
  toolsDef.forEach((t) => {
    const b = document.createElement("button");
    b.className = "paint-tool" + (t.id === tool ? " active" : "");
    b.textContent = t.label;
    b.addEventListener("click", () => {
      tool = t.id;
      Object.values(toolBtns).forEach((el) => el.classList.remove("active"));
      b.classList.add("active");
      speaker.click();
    });
    toolBtns[t.id] = b;
    toolbar.appendChild(b);
  });

  const getPos = (e) => {
    const rect = canvas.getBoundingClientRect();
    return {
      x: Math.round((e.clientX - rect.left) * (canvas.width / rect.width)),
      y: Math.round((e.clientY - rect.top) * (canvas.height / rect.height)),
    };
  };

  canvas.addEventListener("mousedown", (e) => {
    drawing = true;
    const p = getPos(e);
    startX = p.x;
    startY = p.y;
    snapshot = ctx.getImageData(0, 0, canvas.width, canvas.height);

    ctx.strokeStyle = tool === "eraser" ? "#ffffff" : "#000000";
    ctx.fillStyle = tool === "eraser" ? "#ffffff" : "#000000";
    ctx.lineWidth = tool === "brush" ? 6 : tool === "eraser" ? 14 : brushSize;
    ctx.lineCap = "square";

    if (tool === "pencil" || tool === "brush" || tool === "eraser") {
      ctx.beginPath();
      ctx.moveTo(p.x, p.y);
      ctx.lineTo(p.x + 0.1, p.y + 0.1);
      ctx.stroke();
    }
  });

  canvas.addEventListener("mousemove", (e) => {
    if (!drawing) return;
    const p = getPos(e);

    if (tool === "pencil" || tool === "brush" || tool === "eraser") {
      ctx.lineTo(p.x, p.y);
      ctx.stroke();
    } else if (tool === "spray") {
      for (let i = 0; i < 16; i++) {
        const dx = (Math.random() - 0.5) * 18;
        const dy = (Math.random() - 0.5) * 18;
        if (dx * dx + dy * dy <= 81) {
          ctx.fillRect(Math.round(p.x + dx), Math.round(p.y + dy), 1, 1);
        }
      }
    } else if (snapshot) {
      ctx.putImageData(snapshot, 0, 0);
      ctx.beginPath();
      if (tool === "line") {
        ctx.moveTo(startX, startY);
        ctx.lineTo(p.x, p.y);
        ctx.stroke();
      } else if (tool === "rect") {
        ctx.strokeRect(startX, startY, p.x - startX, p.y - startY);
      } else if (tool === "oval") {
        const rx = Math.abs(p.x - startX) / 2;
        const ry = Math.abs(p.y - startY) / 2;
        ctx.ellipse((startX + p.x) / 2, (startY + p.y) / 2, rx, ry, 0, 0, Math.PI * 2);
        ctx.stroke();
      }
    }
  });

  window.addEventListener("mouseup", () => {
    drawing = false;
  });

  setMenus([
    {
      label: "File",
      items: [
        { label: "New / Clear Canvas", action: clearCanvas },
        { label: "Invert Colors", action: invertCanvas },
      ],
    },
    {
      label: "Size",
      items: [
        { label: "Thin (1 px)",   action: () => { brushSize = 1; } },
        { label: "Medium (2 px)", action: () => { brushSize = 2; } },
        { label: "Thick (4 px)",  action: () => { brushSize = 4; } },
      ],
    },
  ]);

  host.appendChild(canvas);
  wrap.append(toolbar, host);
  body.appendChild(wrap);
}

// ===== 6. REVERSI (JEU HISTORIQUE WINDOWS 1.0 AVEC IA) =====
function mountReversi({ body, setMenus }) {
  // 0 = vide, 1 = Joueur (Rouge), 2 = Ordinateur (Bleu)
  let board = [];
  let turn = 1;
  let showHints = true;
  let gameOver = false;
  let statusText = "À vous (Rouge)";

  const WEIGHTS = [
    [100, -20, 10,  5,  5, 10, -20, 100],
    [-20, -40, -2, -2, -2, -2, -40, -20],
    [ 10,  -2,  5,  1,  1,  5,  -2,  10],
    [  5,  -2,  1,  0,  0,  1,  -2,   5],
    [  5,  -2,  1,  0,  0,  1,  -2,   5],
    [ 10,  -2,  5,  1,  1,  5,  -2,  10],
    [-20, -40, -2, -2, -2, -2, -40, -20],
    [100, -20, 10,  5,  5, 10, -20, 100],
  ];

  const DIRS = [
    [-1, -1], [-1, 0], [-1, 1],
    [ 0, -1],          [ 0, 1],
    [ 1, -1], [ 1, 0], [ 1, 1],
  ];

  const wrap = document.createElement("div");
  wrap.className = "reversi-wrap";

  const hud = document.createElement("div");
  hud.className = "reversi-hud";

  const gridEl = document.createElement("div");
  gridEl.className = "reversi-board";

  const getFlips = (r, c, player) => {
    if (board[r][c] !== 0) return [];
    const opp = player === 1 ? 2 : 1;
    const all = [];
    for (const [dr, dc] of DIRS) {
      const line = [];
      let nr = r + dr, nc = c + dc;
      while (nr >= 0 && nr < 8 && nc >= 0 && nc < 8 && board[nr][nc] === opp) {
        line.push([nr, nc]);
        nr += dr;
        nc += dc;
      }
      if (line.length > 0 && nr >= 0 && nr < 8 && nc >= 0 && nc < 8 && board[nr][nc] === player) {
        all.push(...line);
      }
    }
    return all;
  };

  const getValidMoves = (player) => {
    const moves = [];
    for (let r = 0; r < 8; r++) {
      for (let c = 0; c < 8; c++) {
        const flips = getFlips(r, c, player);
        if (flips.length > 0) moves.push({ r, c, flips });
      }
    }
    return moves;
  };

  const countScores = () => {
    let p = 0, a = 0;
    for (let r = 0; r < 8; r++) {
      for (let c = 0; c < 8; c++) {
        if (board[r][c] === 1) p++;
        else if (board[r][c] === 2) a++;
      }
    }
    return { p, a };
  };

  const applyMove = (move, player) => {
    board[move.r][move.c] = player;
    move.flips.forEach(([fr, fc]) => {
      board[fr][fc] = player;
    });
    speaker.click();
  };

  const checkEnd = () => {
    const m1 = getValidMoves(1);
    const m2 = getValidMoves(2);
    if (m1.length === 0 && m2.length === 0) {
      gameOver = true;
      const { p, a } = countScores();
      statusText = p > a ? `Gagné ! (${p}–${a})` : a > p ? `PC gagne (${a}–${p})` : `Égalité (${p}–${a})`;
      return true;
    }
    return false;
  };

  const aiMove = () => {
    if (gameOver) return;
    const moves = getValidMoves(2);
    if (moves.length === 0) {
      if (!checkEnd()) {
        turn = 1;
        statusText = "PC passe — À vous";
        render();
      }
      return;
    }
    moves.sort((a, b) => (WEIGHTS[b.r][b.c] + b.flips.length * 2) - (WEIGHTS[a.r][a.c] + a.flips.length * 2));
    applyMove(moves[0], 2);

    if (checkEnd()) {
      render();
      return;
    }
    if (getValidMoves(1).length === 0) {
      statusText = "Aucun coup — PC rejoue...";
      render();
      setTimeout(aiMove, 450);
    } else {
      turn = 1;
      statusText = "À vous (Rouge)";
      render();
    }
  };

  const render = () => {
    const { p, a } = countScores();
    hud.innerHTML = `<span>🔴 Vous : ${p}</span><span>🔵 PC : ${a}</span><span>${statusText}</span>`;

    const validMap = new Map();
    if (!gameOver && turn === 1) {
      getValidMoves(1).forEach((m) => validMap.set(`${m.r},${m.c}`, m));
    }

    gridEl.innerHTML = "";
    for (let r = 0; r < 8; r++) {
      for (let c = 0; c < 8; c++) {
        const cell = document.createElement("div");
        cell.className = "rev-cell";
        const move = validMap.get(`${r},${c}`);
        if (showHints && move) cell.classList.add("hint");

        if (board[r][c] !== 0) {
          const disc = document.createElement("div");
          disc.className = "rev-disc " + (board[r][c] === 1 ? "player" : "ai");
          cell.appendChild(disc);
        }

        cell.addEventListener("click", () => {
          if (gameOver || turn !== 1 || !move) return;
          applyMove(move, 1);
          if (checkEnd()) {
            render();
            return;
          }
          turn = 2;
          statusText = "PC réfléchit...";
          render();
          setTimeout(aiMove, 380);
        });
        gridEl.appendChild(cell);
      }
    }
  };

  const newGame = () => {
    board = Array.from({ length: 8 }, () => Array(8).fill(0));
    board[3][3] = 2;
    board[4][4] = 2;
    board[3][4] = 1;
    board[4][3] = 1;
    turn = 1;
    gameOver = false;
    statusText = "À vous (Rouge)";
    render();
  };

  setMenus([
    {
      label: "Game",
      items: [
        { label: "New Game", action: newGame },
        { label: "Toggle Move Hints", action: () => { showHints = !showHints; render(); } },
      ],
    },
  ]);

  wrap.append(hud, gridEl);
  body.appendChild(wrap);
  newGame();
}

// ===== 7. CONTROL PANEL =====
function mountControlPanel({ body, setMenus, desktop }) {
  setMenus([]);
  const wrap = document.createElement("div");
  wrap.className = "control-wrap";

  const themeBox = document.createElement("div");
  themeBox.className = "ctrl-box";
  themeBox.innerHTML = `<h3>Screen Colors (EGA / CGA)</h3>`;

  const btns = document.createElement("div");
  btns.className = "theme-buttons";

  const themes = [
    { id: "theme-ega",   label: "EGA 1985 (Défaut)" },
    { id: "theme-mono",  label: "Hercules Mono" },
    { id: "theme-cga",   label: "CGA Cyan/Magenta" },
    { id: "theme-green", label: "Phosphore Vert" },
  ];

  const renderThemes = () => {
    btns.innerHTML = "";
    themes.forEach((t) => {
      const b = document.createElement("button");
      b.className = "w1-btn" + (desktop.currentTheme === t.id ? " selected" : "");
      b.textContent = t.label;
      b.addEventListener("click", () => {
        desktop.setTheme(t.id);
        speaker.click();
        renderThemes();
      });
      btns.appendChild(b);
    });
  };
  renderThemes();
  themeBox.appendChild(btns);

  const sysBox = document.createElement("div");
  sysBox.className = "ctrl-box";
  sysBox.innerHTML = `
    <h3>System Preferences</h3>
    <div>Date système : <strong>${new Date().toLocaleDateString("fr-FR")}</strong></div>
    <div>CPU émulé : <strong>Intel 80286 @ 6 MHz (Mode Réel)</strong></div>
    <div>Mémoire conventionnelle : <strong>640 KB RAM</strong></div>
  `;

  const beepBtn = document.createElement("button");
  beepBtn.className = "w1-btn";
  beepBtn.textContent = "Tester le PC Speaker (Beep)";
  beepBtn.style.alignSelf = "flex-start";
  beepBtn.addEventListener("click", () => speaker.bootBeep());
  sysBox.appendChild(beepBtn);

  wrap.append(themeBox, sysBox);
  body.appendChild(wrap);
}

// ===== 8. COMMAND.COM (INVITE MS-DOS 3.10) =====
function mountDosPrompt({ win, body, setMenus, desktop }) {
  setMenus([]);
  const wrap = document.createElement("div");
  wrap.className = "dos-wrap";

  const out = document.createElement("div");
  out.className = "dos-output";
  out.textContent =
`IBM Personal Computer DOS Version 3.10
(C) Copyright IBM Corp 1981, 1985
Tape HELP pour la liste des commandes.\n\n`;

  const row = document.createElement("div");
  row.className = "dos-input-row";
  row.innerHTML = `<span>C:\\WINDOWS&gt;</span>`;

  const inp = document.createElement("input");
  inp.className = "dos-input";
  inp.type = "text";
  inp.spellcheck = false;

  const print = (txt) => {
    out.textContent += txt + "\n";
    out.scrollTop = out.scrollHeight;
  };

  const exec = (raw) => {
    const line = raw.trim();
    print(`C:\\WINDOWS>${line}`);
    if (!line) return;
    const parts = line.split(/\s+/);
    const cmd = parts[0].toUpperCase();
    const arg = (parts[1] || "").toUpperCase();

    if (cmd === "HELP") {
      print("Commandes : DIR, VER, CLS, TYPE <fichier>, DATE, TIME, EXIT");
      print("Apps      : CALC, CLOCK, NOTEPAD, PAINT, REVERSI, CONTROL, MSDOS");
    } else if (cmd === "VER") {
      print("IBM Personal Computer DOS Version 3.10 / Windows 1.01");
    } else if (cmd === "CLS") {
      out.textContent = "";
    } else if (cmd === "DATE") {
      print("Current date is " + new Date().toLocaleDateString("fr-FR"));
    } else if (cmd === "TIME") {
      print("Current time is " + new Date().toLocaleTimeString("fr-FR"));
    } else if (cmd === "DIR") {
      flashDriveLed();
      print(" Volume in drive C is MS-DOS_310");
      print(" Directory of  C:\\WINDOWS\n");
      Object.entries(VFS.drives["C:"].files).forEach(([name, f]) => {
        print(` ${name.padEnd(14, " ")} ${String(f.size).padStart(8, " ")}  ${f.date}`);
      });
    } else if (cmd === "TYPE") {
      const f = VFS.drives["C:"].files[arg];
      if (!f || f.type !== "txt") print("File not found - " + arg);
      else print(f.content);
    } else if (cmd === "EXIT") {
      desktop.close(win.id);
    } else {
      const appMap = {
        CALC: "calc", CLOCK: "clock", NOTEPAD: "notepad",
        PAINT: "paint", REVERSI: "reversi", CONTROL: "control", MSDOS: "msdos",
      };
      const key = appMap[cmd.replace(".EXE", "")];
      if (key) {
        desktop.launch(key);
        print(`Launching ${cmd}...`);
      } else {
        speaker.error();
        print("Bad command or file name");
      }
    }
  };

  inp.addEventListener("keydown", (e) => {
    if (e.key === "Enter") {
      exec(inp.value);
      inp.value = "";
    }
  });

  wrap.addEventListener("click", () => inp.focus());
  row.appendChild(inp);
  wrap.append(out, row);
  body.appendChild(wrap);
  setTimeout(() => inp.focus(), 40);
}

// ===== DÉMARRAGE MS-DOS -> WINDOWS 1.01 =====
const desktop = new Win1Desktop();
const bootOverlay = document.getElementById("boot-overlay");
const bootDos     = document.getElementById("boot-dos");
const bootSplash  = document.getElementById("boot-splash");
const winDesktop  = document.getElementById("win-desktop");

let bootTimers = [];

function finishBoot() {
  bootTimers.forEach(clearTimeout);
  bootTimers = [];
  bootOverlay.classList.add("hidden");
  winDesktop.classList.remove("hidden");

  desktop.closeAll();
  // Ouvre MS-DOS Executive + Horloge en mosaïque, et range Reversi + Paint dans la barre d'icônes
  desktop.launch("msdos");
  desktop.launch("clock");
  desktop.launch("reversi", { minimized: true });
  desktop.launch("paint",   { minimized: true });
  desktop.setActive(desktop.windows[0].id);
  desktop.renderLayout();
}

function startBootSequence() {
  bootTimers.forEach(clearTimeout);
  bootTimers = [];

  winDesktop.classList.add("hidden");
  bootSplash.classList.add("hidden");
  bootOverlay.classList.remove("hidden");
  bootDos.textContent = "";

  const lines = [
    "640 KB RAM OK",
    "",
    "IBM Personal Computer DOS Version 3.10",
    "(C)Copyright International Business Machines Corp 1981, 1985",
    "(C)Copyright Microsoft Corp 1981, 1985",
    "",
    "C:\\>CD WINDOWS",
    "C:\\WINDOWS>WIN",
  ];

  lines.forEach((line, idx) => {
    bootTimers.push(setTimeout(() => {
      bootDos.textContent += line + "\n";
      flashDriveLed();
      if (idx === 0) speaker.bootBeep();
    }, idx * 140));
  });

  bootTimers.push(setTimeout(() => {
    bootSplash.classList.remove("hidden");
  }, lines.length * 140 + 220));

  bootTimers.push(setTimeout(() => {
    finishBoot();
  }, lines.length * 140 + 1350));
}

bootOverlay.addEventListener("click", finishBoot);
window.addEventListener("keydown", () => {
  if (!bootOverlay.classList.contains("hidden")) finishBoot();
});

// Contrôles de la façade du moniteur
document.getElementById("btn-reboot").addEventListener("click", startBootSequence);

document.getElementById("btn-crt").addEventListener("click", (e) => {
  const scr = document.getElementById("ega-screen");
  const on = scr.classList.toggle("crt-on");
  e.target.classList.toggle("active", on);
});

document.getElementById("btn-sound").addEventListener("click", (e) => {
  speaker.enabled = !speaker.enabled;
  e.target.classList.toggle("active", speaker.enabled);
  e.target.textContent = speaker.enabled ? "🔊 Speaker" : "🔇 Muet";
});

startBootSequence();