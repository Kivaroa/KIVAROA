/* KIVAROA product hardening — account-backed modules and honest feature states. */
(function () {
  "use strict";

  const $ = (selector) => document.querySelector(selector);
  const esc = (value) => String(value ?? "").replace(/[&<>"']/g, (char) => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
  })[char]);
  const accountKey = (name) => "kivaroa:" + name + ":" + (currentUser?.id || "guest");
  const modal = (eyebrow, title, body) => {
    $("#modalEyebrow").textContent = eyebrow;
    $("#modalTitle").textContent = title;
    $("#modalBody").innerHTML = body;
    $("#modal").style.display = "flex";
  };
  const requireAccount = () => {
    if (!sb) {
      modal("KIVAROA ACCOUNT", "Pripojenie nie je dostupné",
        '<div class="output">Databázové pripojenie nie je nakonfigurované. Skús to neskôr.</div>');
      return false;
    }
    if (!currentUser) {
      $("#modal").style.display = "none";
      showAuth();
      return false;
    }
    return true;
  };
  const readLocal = (key, fallback) => {
    try { return JSON.parse(localStorage.getItem(key) || "null") ?? fallback; }
    catch { return fallback; }
  };
  const writeLocal = (key, value) => {
    try { localStorage.setItem(key, JSON.stringify(value)); return true; }
    catch { toast("Úložisko zariadenia nie je dostupné."); return false; }
  };

  async function renderGoals() {
    if (!requireAccount()) return;
    modal("SMART GOALS", "Tvoje finančné ciele",
      '<div class="module-loading">Načítavam tvoje ciele…</div>');
    const { data, error } = await sb.from("goals")
      .select("id,title,target_amount,saved_amount,currency,target_date,status,created_at")
      .eq("user_id", currentUser.id).neq("status", "archived")
      .order("created_at", { ascending: false });
    if (error) {
      $("#modalBody").innerHTML = '<div class="output">Ciele sa nepodarilo načítať. Skontroluj pripojenie a oprávnenia účtu.</div>';
      return;
    }
    const rows = data || [];
    $("#modalBody").innerHTML =
      '<form id="goalCreateForm" class="form-grid">' +
      '<div class="field full"><label for="goalTitle">Názov cieľa</label><input id="goalTitle" maxlength="120" placeholder="Napr. Nový notebook" required></div>' +
      '<div class="field"><label for="goalTarget">Cieľová suma (€)</label><input id="goalTarget" type="number" min="1" step="0.01" required></div>' +
      '<div class="field"><label for="goalSaved">Už nasporené (€)</label><input id="goalSaved" type="number" min="0" step="0.01" value="0" required></div>' +
      '<div class="field full"><label for="goalDate">Cieľový dátum</label><input id="goalDate" type="date"></div>' +
      '<div class="full"><button class="btn" type="submit">Pridať cieľ</button></div></form>' +
      '<div class="module-list">' + (rows.map((goal) => {
        const pct = Math.min(100, Math.round(Number(goal.saved_amount) / Number(goal.target_amount) * 100));
        return '<article class="module-row"><div class="module-row-top"><strong>' + esc(goal.title) + '</strong><span>' + pct + '%</span></div>' +
          '<div class="progress"><span style="width:' + pct + '%"></span></div>' +
          '<small>' + esc(goal.saved_amount) + ' € z ' + esc(goal.target_amount) + ' €' +
          (goal.target_date ? ' · termín ' + esc(goal.target_date) : '') + '</small>' +
          '<form class="goal-update-form" data-goal-id="' + esc(goal.id) + '">' +
          '<label>Aktualizovať nasporenú sumu (€)</label><div class="inline-form"><input type="number" min="0" step="0.01" value="' + esc(goal.saved_amount) + '" aria-label="Nasporená suma"><button class="btn secondary small" type="submit">Uložiť</button></div></form></article>';
      }).join("") || '<div class="workspace-empty">Zatiaľ nemáš žiadny aktívny cieľ.</div>') + '</div>';

    $("#goalCreateForm").onsubmit = async (event) => {
      event.preventDefault();
      const title = $("#goalTitle").value.trim();
      const target = Number($("#goalTarget").value);
      const saved = Number($("#goalSaved").value);
      if (!title || !Number.isFinite(target) || target <= 0 || !Number.isFinite(saved) || saved < 0) {
        toast("Skontroluj názov a sumy cieľa."); return;
      }
      const payload = { user_id: currentUser.id, title, target_amount: target, saved_amount: saved,
        currency: "EUR", target_date: $("#goalDate").value || null,
        status: saved >= target ? "completed" : "active" };
      const { error: insertError } = await sb.from("goals").insert(payload);
      if (insertError) { toast("Cieľ sa nepodarilo uložiť."); return; }
      toast("Cieľ bol uložený.");
      renderGoals();
    };
    $("#modalBody").querySelectorAll(".goal-update-form").forEach((form) => {
      form.onsubmit = async (event) => {
        event.preventDefault();
        const value = Number(form.querySelector("input").value);
        if (!Number.isFinite(value) || value < 0) { toast("Zadaj platnú sumu."); return; }
        const goal = rows.find((item) => item.id === form.dataset.goalId);
        if (!goal) return;
        const { error: updateError } = await sb.from("goals").update({
          saved_amount: value, status: value >= Number(goal.target_amount) ? "completed" : "active"
        }).eq("id", goal.id).eq("user_id", currentUser.id);
        if (updateError) { toast("Zmenu sa nepodarilo uložiť."); return; }
        toast("Pokrok cieľa aktualizovaný.");
        renderGoals();
      };
    });
  }

  async function renderPlanner() {
    if (!requireAccount()) return;
    modal("DAILY PLANNER", "Tvoj plánovač",
      '<div class="module-loading">Načítavam úlohy…</div>');
    const { data, error } = await sb.from("planner_tasks")
      .select("id,title,notes,due_at,priority,completed_at,created_at")
      .eq("user_id", currentUser.id).order("due_at", { ascending: true, nullsFirst: false })
      .order("created_at", { ascending: false }).limit(100);
    if (error) {
      $("#modalBody").innerHTML = '<div class="output">Úlohy sa nepodarilo načítať. Skontroluj pripojenie a oprávnenia účtu.</div>';
      return;
    }
    const tasks = data || [];
    $("#modalBody").innerHTML =
      '<form id="taskCreateForm" class="form-grid">' +
      '<div class="field full"><label for="taskTitle">Čo potrebuješ vybaviť?</label><input id="taskTitle" maxlength="180" placeholder="Napr. Dokončiť prezentáciu" required></div>' +
      '<div class="field"><label for="taskDue">Termín</label><input id="taskDue" type="datetime-local"></div>' +
      '<div class="field"><label for="taskPriority">Priorita</label><select id="taskPriority"><option value="normal">Normálna</option><option value="high">Vysoká</option><option value="low">Nízka</option></select></div>' +
      '<div class="field full"><label for="taskNotes">Poznámka</label><textarea id="taskNotes" maxlength="2000" placeholder="Voliteľné detaily…"></textarea></div>' +
      '<div class="full"><button class="btn" type="submit">Pridať úlohu</button></div></form>' +
      '<div class="module-list">' + (tasks.map((task) =>
        '<article class="module-row ' + (task.completed_at ? "is-complete" : "") + '">' +
        '<div class="module-row-top"><strong>' + esc(task.title) + '</strong><span class="priority-' + esc(task.priority) + '">' + esc(task.priority === "high" ? "Vysoká" : task.priority === "low" ? "Nízka" : "Normálna") + '</span></div>' +
        (task.notes ? '<p>' + esc(task.notes) + '</p>' : '') +
        '<small>' + (task.due_at ? 'Termín: ' + esc(new Date(task.due_at).toLocaleString("sk-SK")) : "Bez termínu") + '</small>' +
        '<button class="btn secondary small task-toggle" data-task-id="' + esc(task.id) + '" data-completed="' + (task.completed_at ? "true" : "false") + '">' +
        (task.completed_at ? "Vrátiť medzi aktívne" : "Označiť ako hotové") + '</button></article>'
      ).join("") || '<div class="workspace-empty">Zatiaľ nemáš naplánované úlohy.</div>') + '</div>';

    $("#taskCreateForm").onsubmit = async (event) => {
      event.preventDefault();
      const title = $("#taskTitle").value.trim();
      if (!title) return;
      const due = $("#taskDue").value;
      const { error: insertError } = await sb.from("planner_tasks").insert({
        user_id: currentUser.id, title, notes: $("#taskNotes").value.trim() || null,
        due_at: due ? new Date(due).toISOString() : null, priority: $("#taskPriority").value
      });
      if (insertError) { toast("Úlohu sa nepodarilo uložiť."); return; }
      toast("Úloha pridaná.");
      renderPlanner();
    };
    $("#modalBody").querySelectorAll(".task-toggle").forEach((button) => {
      button.onclick = async () => {
        const completed = button.dataset.completed === "true";
        const { error: updateError } = await sb.from("planner_tasks").update({
          completed_at: completed ? null : new Date().toISOString()
        }).eq("id", button.dataset.taskId).eq("user_id", currentUser.id);
        if (updateError) { toast("Stav úlohy sa nepodarilo uložiť."); return; }
        renderPlanner();
      };
    });
  }

  function buildFitnessPlan(input) {
    const split = [
      { day: "Tréning A — vrch tela", exercises: [
        ["Bench press / kliky", "3 × 8–12"], ["Príťahy na kladke / hrazda", "3 × 8–12"],
        ["Tlaky na ramená", "3 × 8–10"], ["Veslovanie", "3 × 10–12"],
        ["Bicepsový zdvih", "2 × 10–15"], ["Tricepsové stláčanie", "2 × 10–15"]
      ]},
      { day: "Tréning B — spodok tela", exercises: [
        ["Drep / leg press", "3 × 8–12"], ["Rumunský mŕtvy ťah", "3 × 8–10"],
        ["Výpady", "3 × 10 na nohu"], ["Zakopávanie", "3 × 10–15"],
        ["Výpony lýtok", "3 × 12–15"], ["Plank", "3 × 30–45 s"]
      ]},
      { day: "Tréning C — celé telo", exercises: [
        ["Goblet drep", "3 × 10–12"], ["Tlaky s jednoručkami", "3 × 8–12"],
        ["Jednoručné príťahy", "3 × 10 na stranu"], ["Hip thrust", "3 × 10–12"],
        ["Face pulls", "2 × 12–15"], ["Dead bug", "3 × 10 na stranu"]
      ]}
    ];
    const count = Number(input.days);
    const sessions = count <= 2 ? split.slice(0, 2) : count <= 4 ? [...split, split[0]] : [...split, split[0], split[1]];
    return {
      title: "Tréningový plán — " + input.goal,
      summary: "Orientačný " + count + "-dňový plán pre úroveň " + input.level +
        ". Čas na tréning: " + input.duration + ". Vybavenie: " + input.equipment + ".",
      days: sessions.map((session, index) => ({
        day: "Deň " + (index + 1) + " · " + session.day,
        meals: [],
        exercises: session.exercises.map(([name, reps]) => ({ name, sets_reps: reps }))
      })),
      notes: [
        "Pred tréningom sa 5–10 minút zahrej a použi ľahšie rozcvičovacie série.",
        "Vyber variant cviku, ktorý zodpovedá tvojmu vybaveniu a technike.",
        "Ukonči sériu s rezervou 1–3 opakovaní; pri bolesti cvik prerušíš.",
        "Plán je všeobecná šablóna, nie individuálne zdravotné alebo rehabilitačné odporúčanie."
      ]
    };
  }

  async function renderFitness() {
    if (!requireAccount()) return;
    modal("FITNESS", "Tréningový plán",
      '<p class="sub">Vytvoríš si štruktúrovanú tréningovú šablónu. Nejde o AI generovanie a neúčtujú sa kredity. Cieľ a obmedzenia sa uložia do poznámok; šablóna automaticky neupravuje cviky podľa zdravotných obmedzení.</p>' +
      '<form id="fitnessForm" class="form-grid">' +
      '<div class="field full"><label for="fitGoal">Cieľ</label><select id="fitGoal"><option>Naberanie svalov</option><option>Sila</option><option>Kondícia</option><option>Chudnutie</option></select></div>' +
      '<div class="field"><label for="fitLevel">Skúsenosti</label><select id="fitLevel"><option>Začiatočník</option><option selected>Mierne pokročilý</option><option>Pokročilý</option></select></div>' +
      '<div class="field"><label for="fitDays">Tréningy za týždeň</label><select id="fitDays"><option>2</option><option selected>3</option><option>4</option><option>5</option></select></div>' +
      '<div class="field"><label for="fitDuration">Dĺžka tréningu</label><select id="fitDuration"><option>30 min</option><option>45 min</option><option selected>60 min</option><option>90 min</option></select></div>' +
      '<div class="field"><label for="fitEquipment">Vybavenie</label><input id="fitEquipment" value="Fitko"></div>' +
      '<div class="field full"><label for="fitLimitations">Obmedzenia / cviky, ktorým sa chceš vyhnúť</label><textarea id="fitLimitations" maxlength="500"></textarea></div>' +
      '<div class="full"><button class="btn" type="submit">Vytvoriť a uložiť plán</button></div></form><div id="fitnessResult"></div>');
    $("#fitnessForm").onsubmit = async (event) => {
      event.preventDefault();
      const input = { goal: $("#fitGoal").value, level: $("#fitLevel").value,
        days: $("#fitDays").value, duration: $("#fitDuration").value,
        equipment: $("#fitEquipment").value.trim(), limitations: $("#fitLimitations").value.trim() };
      const plan = buildFitnessPlan(input);
      plan.notes.push(input.limitations ? "Používateľ uviedol obmedzenia: " + input.limitations : "Pred tréningom zváž vlastné obmedzenia.");
      const { data, error } = await sb.from("plans").insert({
        user_id: currentUser.id, module: "fitness", title: plan.title,
        input, content: plan, status: "active"
      }).select("id,title").single();
      if (error) { $("#fitnessResult").innerHTML = '<div class="output">Plán sa nepodarilo uložiť.</div>'; return; }
      $("#fitnessResult").innerHTML = '<div class="output"><strong>Plán bol uložený.</strong><p>' + esc(data.title) + '</p><p>V sekcii Moje plány ho nájdeš aj pri ďalšom prihlásení.</p></div>';
      if (window.workspaceRefreshPlans) await window.workspaceRefreshPlans();
      toast("Tréningový plán uložený.");
    };
  }

  function renderShopping() {
    const offers = readLocal(accountKey("shopping-offers"), []);
    modal("SMART SHOPPING", "Porovnávač ponúk",
      '<p class="sub">Pridaj ceny z obchodov, ktoré si našiel. KIVAROA vypočíta cenu vrátane dopravy. Živé ceny a skladová dostupnosť zatiaľ nie sú pripojené.</p>' +
      '<form id="offerForm" class="form-grid">' +
      '<div class="field full"><label for="offerProduct">Produkt</label><input id="offerProduct" maxlength="120" placeholder="Napr. Bezdrôtové slúchadlá" required></div>' +
      '<div class="field"><label for="offerShop">Obchod</label><input id="offerShop" maxlength="100" placeholder="Názov obchodu" required></div>' +
      '<div class="field"><label for="offerPrice">Cena (€)</label><input id="offerPrice" type="number" min="0.01" step="0.01" required></div>' +
      '<div class="field"><label for="offerShipping">Doprava (€)</label><input id="offerShipping" type="number" min="0" step="0.01" value="0" required></div>' +
      '<div class="field"><label for="offerUrl">Odkaz na produkt</label><input id="offerUrl" type="url" placeholder="https://…"></div>' +
      '<div class="full"><button class="btn" type="submit">Pridať ponuku</button></div></form>' +
      '<div class="module-list">' + (offers.length ? offers.slice().sort((a,b) => a.total - b.total).map((offer) =>
        '<article class="module-row"><div class="module-row-top"><strong>' + esc(offer.product) + '</strong><strong>' + offer.total.toFixed(2) + ' €</strong></div>' +
        '<small>' + esc(offer.shop) + ' · produkt ' + offer.price.toFixed(2) + ' € · doprava ' + offer.shipping.toFixed(2) + ' €</small>' +
        (offer.url ? '<p><a href="' + esc(offer.url) + '" target="_blank" rel="noopener noreferrer">Otvoriť ponuku ↗</a></p>' : '') +
        '</article>').join("") : '<div class="workspace-empty">Zatiaľ nemáš porovnávané ponuky.</div>') + '</div>' +
      '<button class="btn secondary small" id="clearOffers" type="button">Vymazať porovnanie</button>');
    $("#offerForm").onsubmit = (event) => {
      event.preventDefault();
      const price = Number($("#offerPrice").value), shipping = Number($("#offerShipping").value);
      const url = $("#offerUrl").value.trim();
      if (!Number.isFinite(price) || price <= 0 || !Number.isFinite(shipping) || shipping < 0) { toast("Skontroluj cenu a dopravu."); return; }
      if (url && !/^https?:\/\//i.test(url)) { toast("Odkaz musí začínať https:// alebo http://."); return; }
      const next = readLocal(accountKey("shopping-offers"), []);
      next.push({ product: $("#offerProduct").value.trim(), shop: $("#offerShop").value.trim(),
        price, shipping, total: price + shipping, url, createdAt: new Date().toISOString() });
      writeLocal(accountKey("shopping-offers"), next);
      renderShopping();
    };
    $("#clearOffers").onclick = () => { writeLocal(accountKey("shopping-offers"), []); renderShopping(); };
  }

  function renderFinance() {
    const saved = readLocal(accountKey("finance-budget"), { income: 1800, fixed: 650, variable: 350, savings: 200 });
    modal("SMART FINANCE", "Mesačný rozpočet",
      '<p class="sub">Jednoduchý kalkulátor cash-flow. Údaje zostávajú uložené v tomto zariadení; bankové účty nie sú pripojené.</p>' +
      '<form id="financeForm" class="form-grid">' +
      '<div class="field"><label for="finIncome">Mesačný príjem (€)</label><input id="finIncome" type="number" min="0" step="0.01" value="' + esc(saved.income) + '" required></div>' +
      '<div class="field"><label for="finFixed">Fixné výdavky (€)</label><input id="finFixed" type="number" min="0" step="0.01" value="' + esc(saved.fixed) + '" required></div>' +
      '<div class="field"><label for="finVariable">Variabilné výdavky (€)</label><input id="finVariable" type="number" min="0" step="0.01" value="' + esc(saved.variable) + '" required></div>' +
      '<div class="field"><label for="finSavings">Plánovaná úspora (€)</label><input id="finSavings" type="number" min="0" step="0.01" value="' + esc(saved.savings) + '" required></div>' +
      '<div class="full"><button class="btn" type="submit">Vypočítať rozpočet</button></div></form><div id="financeResult"></div>');
    const calculate = () => {
      const income = Number($("#finIncome").value), fixed = Number($("#finFixed").value),
        variable = Number($("#finVariable").value), savings = Number($("#finSavings").value);
      if ([income,fixed,variable,savings].some((v) => !Number.isFinite(v) || v < 0)) { toast("Zadaj platné nezáporné sumy."); return; }
      const remainder = income - fixed - variable - savings;
      writeLocal(accountKey("finance-budget"), { income, fixed, variable, savings });
      $("#financeResult").innerHTML = '<div class="output"><strong>' + (remainder >= 0 ? "Rozpočet je v pluse." : "Pozor: rozpočet je v mínuse.") + '</strong>' +
        '<p>Po výdavkoch a plánovanej úspore ti zostane <strong>' + remainder.toFixed(2) + ' €</strong>.</p>' +
        '<p>Úspora tvorí ' + (income > 0 ? (savings / income * 100).toFixed(1) : "0.0") + ' % príjmu.</p></div>';
    };
    $("#financeForm").onsubmit = (event) => { event.preventDefault(); calculate(); };
    calculate();
  }

  window.openModule = function (key) {
    if (key === "food") {
      if (window.workspaceSetPage) window.workspaceSetPage("food");
      return;
    }
    if (key === "goals") return renderGoals();
    if (key === "planner") return renderPlanner();
    if (key === "fitness") return renderFitness();
    if (key === "shopping") return renderShopping();
    if (key === "finance") return renderFinance();
    toast("Tento modul zatiaľ nie je dostupný.");
  };

  const askButton = $("#askBtn");
  if (askButton) askButton.onclick = () => {
    const prompt = $("#assistantPrompt").value.trim();
    if (!prompt) { toast("Napíš, čo potrebuješ vyriešiť."); return; }
    modal("KIVAROA ASSISTANT", "Asistent je vo vývoji",
      '<div class="output">Samostatný AI asistent ešte nie je pripojený. Vyber konkrétny modul, v ktorom môžeš úlohu vykonať.</div>' +
      '<button class="btn secondary small" id="assistantGoExplore">Otvoriť moduly</button>');
    $("#assistantGoExplore").onclick = () => {
      $("#modal").style.display = "none";
      if (window.workspaceSetPage) window.workspaceSetPage("explore");
    };
  };
})();
