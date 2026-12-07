/*
 * The Landlord Portfolio Health Check - user interface.
 * Content, scoring rules and branding live in js/config.js.
 * Personal data is held in memory only: nothing is written to
 * localStorage, cookies or any shared storage.
 */
{
  const CFG = window.FORTIFY_CONFIG;
  const S = window.FortifyScoring;
  const RT = window.FORTIFY_RUNTIME || {}; // optional overrides injected by the artifact build
  const ENDPOINT = "endpoint" in RT ? RT.endpoint : CFG.submission.endpoint;
  const CAN_PRINT = RT.enablePrint !== false;
  const app = document.getElementById("app");

  const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const fill = (t, vars) => String(t).replace(/\{(\w+)\}/g, (m, k) => (k in vars ? vars[k] : m));

  // ---------------------------------------------------------------- branding
  function applyBrand() {
    const c = CFG.brand.colors, st = document.documentElement.style;
    const ld = (a, b) => `light-dark(${a}, ${b})`;
    if (CSS.supports("color", "light-dark(#000,#fff)")) {
      st.setProperty("--primary", ld(c.primary, c.primaryOnDark));
      st.setProperty("--accent", ld(c.accent, c.accentOnDark));
      st.setProperty("--good", ld(c.good, c.goodOnDark));
    }
    document.querySelectorAll("[data-brand]").forEach((el) => (el.textContent = CFG.brand[el.dataset.brand]));
    document.getElementById("footer-disclaimer").textContent = CFG.copy.disclaimer;
    document.getElementById("footer-contact").innerHTML =
      `© ${new Date().getFullYear()} ${esc(CFG.brand.company)} · ${esc(CFG.brand.email)} · ${esc(CFG.brand.phone)} · ` +
      `<a href="${esc(CFG.brand.privacyPolicyUrl)}">Privacy policy</a>`;
  }

  // ------------------------------------------------------------------- state
  const steps = [
    ...CFG.profile.map((q) => ({ kind: "profile", q, section: "about" })),
    ...CFG.questions.map((q) => ({ kind: "scored", q, section: q.category }))
  ];
  const sections = [{ id: "about", short: "About you" }, ...CFG.categories.map((c) => ({ id: c.id, short: c.short, label: c.label }))];

  const fresh = () => ({
    view: "landing", step: 0, profile: {}, answers: {}, results: null, unlocked: false,
    lead: { firstName: "", email: "", marketing: false, status: "idle", message: "" }
  });
  let state = fresh();
  let advanceTimer = null;

  // -------------------------------------------------------------- components
  function ring(score, big) {
    const r = 52, C = 2 * Math.PI * r;
    return `<div class="ring${big ? " big" : ""}" role="img" aria-label="Score ${score} out of 100">
      <svg viewBox="0 0 120 120" aria-hidden="true">
        <circle cx="60" cy="60" r="${r}" fill="none" stroke="var(--track)" stroke-width="10"/>
        <circle class="arc" cx="60" cy="60" r="${r}" fill="none" stroke="var(--primary)" stroke-width="10"
          stroke-linecap="${score > 0 ? "round" : "butt"}" stroke-dasharray="${C}" stroke-dashoffset="${C}" data-target="${C * (1 - score / 100)}"/>
      </svg>
      <div class="num">${score}<small>out of 100</small></div>
    </div>`;
  }

  function bars(cats) {
    const strong = CFG.categoryBands[0].min;
    return `<ul class="cats">${cats.map((c) => `
      <li class="bar-row">
        <span class="name">${esc(c.label)}</span><span class="val">${c.score}</span>
        <span class="track" aria-hidden="true"><span class="fill ${c.band === "priority" ? "priority" : ""}" data-w="${c.score}"></span><span class="tick" style="left:${strong}%"></span></span>
        ${c.bandLabel ? `<span class="meta">${esc(c.bandLabel)}</span>` : ""}
      </li>`).join("")}</ul>`;
  }

  function animate() {
    requestAnimationFrame(() => requestAnimationFrame(() => {
      app.querySelectorAll(".fill[data-w]").forEach((el) => (el.style.width = el.dataset.w + "%"));
      app.querySelectorAll(".arc[data-target]").forEach((el) => (el.style.strokeDashoffset = el.dataset.target));
    }));
  }

  // ----------------------------------------------------------------- landing
  function renderLanding() {
    const example = CFG.categories.map((c, i) => ({ label: c.label, score: [72, 45, 64, 58, 80][i] ?? 60, band: "" }));
    app.innerHTML = `
      <div class="land q-enter">
        <div>
          <h1>${esc(CFG.copy.headline)}</h1>
          <p class="lead">${esc(CFG.copy.intro)}</p>
          <ul class="points">${CFG.copy.landingPoints.map((p) => `<li>${esc(p)}</li>`).join("")}</ul>
          <div class="start-row">
            <button class="btn" id="start">${esc(CFG.copy.startButton)}</button>
            <span class="small">${esc(CFG.copy.timeNote)}</span>
          </div>
        </div>
        <aside class="preview" aria-label="Example of the results you will see">
          <span class="tag">Example results</span>
          <div class="ring-wrap">${ring(64)}<div><strong>Sound, with gaps</strong><br><span class="small">Your overall score, with a plain-English interpretation</span></div></div>
          ${bars(example)}
        </aside>
      </div>`;
    document.getElementById("start").onclick = () => { state.view = "question"; state.step = 0; render(true); };
    animate();
  }

  // --------------------------------------------------------------- questions
  function currentQuestion() {
    const st = steps[state.step];
    if (st.kind === "profile") {
      const many = state.profile.size && state.profile.size !== "1";
      return {
        kind: "profile", id: st.q.id, text: many && st.q.textMany ? st.q.textMany : st.q.text,
        options: st.q.options.map((o) => ({ label: o.label, key: o.value, checked: state.profile[st.q.id] === o.value }))
      };
    }
    const rq = S.resolveQuestion(CFG, st.q, state.profile);
    const a = state.answers[rq.id];
    return {
      kind: "scored", id: rq.id, variant: rq.variant, text: rq.text, type: rq.type,
      options: rq.options.map((o) => ({ label: o.label, key: String(o.score), score: o.score, checked: !!a && a.variant === rq.variant && a.score === o.score }))
    };
  }

  function renderQuestion() {
    const q = currentQuestion();
    const st = steps[state.step];
    const secIdx = sections.findIndex((s) => s.id === st.section);
    const sec = sections[secIdx];
    const answered = q.options.some((o) => o.checked);
    const last = state.step === steps.length - 1;
    const pct = Math.round((state.step / steps.length) * 100);

    app.innerHTML = `
      <div class="q-shell">
        <div class="progress"><span>Question ${state.step + 1} of ${steps.length}</span><span>${esc(sec.label || sec.short)}</span></div>
        <div class="pbar" role="progressbar" aria-label="Progress" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${pct}"><span style="width:${pct}%"></span></div>
        <div class="sections" aria-hidden="true">${sections.map((s, i) => `<span class="${i === secIdx ? "on" : i < secIdx ? "done" : ""}">${esc(s.short)}</span>`).join("")}</div>
        <form id="qform" class="q-enter" novalidate>
          <fieldset>
            <legend id="qtext">${esc(q.text)}</legend>
            ${q.kind === "profile" ? `<p class="q-type">Not scored. This helps us tailor your results.</p>` : ""}
            <div class="opts">
              ${q.options.map((o, i) => `
                <label class="opt"><input type="radio" name="q" value="${esc(o.key)}" ${o.checked ? "checked" : ""} ${i === 0 ? 'aria-describedby="qtext"' : ""}>
                <span class="dot"></span><span>${esc(o.label)}</span></label>`).join("")}
            </div>
          </fieldset>
          <div class="nav">
            <button type="button" class="btn ghost" id="back">Back</button>
            <button type="submit" class="btn" id="next" ${answered ? "" : "disabled"}>${last ? "See my results" : "Next"}</button>
          </div>
        </form>
      </div>`;

    const form = document.getElementById("qform");
    form.addEventListener("change", (e) => {
      const v = e.target.value;
      if (q.kind === "profile") state.profile[q.id] = v;
      else state.answers[q.id] = { variant: q.variant, score: Number(v) };
      document.getElementById("next").disabled = false;
      clearTimeout(advanceTimer);
      // Auto-advance only for mouse/touch picks, so keyboard users can move between options freely.
      if (CFG.ui.autoAdvance && e.target.dataset.pointer === "1") advanceTimer = setTimeout(next, CFG.ui.autoAdvanceDelayMs);
    });
    form.querySelectorAll(".opt").forEach((l) => l.addEventListener("pointerup", () => (l.querySelector("input").dataset.pointer = "1")));
    form.addEventListener("submit", (e) => { e.preventDefault(); next(); });
    document.getElementById("back").onclick = back;
  }

  function next() {
    clearTimeout(advanceTimer);
    if (!currentQuestion().options.some((o) => o.checked)) return;
    if (state.step < steps.length - 1) { state.step++; render(true); return; }
    state.results = S.computeResults(CFG, state.profile, state.answers);
    if (!state.results.complete) {
      // A profile change made an earlier answer obsolete: jump to the first one that needs answering again.
      const id = state.results.missing[0];
      state.step = steps.findIndex((s) => s.kind === "scored" && s.q.id === id);
      render(true);
      return;
    }
    state.view = "results";
    render(true);
  }

  function back() {
    clearTimeout(advanceTimer);
    if (state.step === 0) state.view = "landing"; else state.step--;
    render(true);
  }

  // ----------------------------------------------------------------- results
  function renderResults() {
    const r = state.results;
    const one = state.profile.size === "1";
    const L = state.lead;
    const sending = L.status === "sending";

    app.innerHTML = `
      <div class="res-hero q-enter">
        <div>
          <span class="band-label">${esc(r.bandLabel)}</span>
          <h1>Your ${one ? "property" : "portfolio"} health score</h1>
          <div class="ring-wrap">${ring(r.overall, true)}</div>
          <p>${esc(r.summary)}</p>
          <p class="small">Indicative only, based on your answers. It does not verify legal compliance.</p>
        </div>
        <div class="panel">
          <h3>Score by category</h3>
          ${bars(r.categories)}
          <p class="legend-note"><i></i>The marker shows ${CFG.categoryBands[0].min}, the threshold for a strong score.</p>
        </div>
      </div>

      ${state.unlocked ? "" : `
      <section class="lead-card" aria-labelledby="lead-h">
        <div>
          <h2 id="lead-h">${esc(CFG.copy.reportOfferTitle)}</h2>
          <p>${esc(CFG.copy.reportOfferText)}</p>
          <ul class="points">
            <li>${r.priorities.length ? `Your ${r.priorities.length === 1 ? "priority area" : r.priorities.length + " priority areas"}, in order` : "Confirmation of your strongest areas"}</li>
            <li>${r.actions.length ? `${r.actions.length} specific action${r.actions.length === 1 ? "" : "s"} based on your answers` : "Practical steps to keep things on track"}</li>
            <li>Advice for each of the five categories</li>
          </ul>
        </div>
        <form id="lead" novalidate>
          ${L.status === "error" ? `<div class="notice warn" role="alert">${esc(L.message)}</div>` : ""}
          <div class="field"><label for="fn">First name</label>
            <input id="fn" name="firstName" autocomplete="given-name" maxlength="80" required value="${esc(L.firstName)}">
            <span class="err" id="fn-err"></span></div>
          <div class="field"><label for="em">Email address</label>
            <input id="em" name="email" type="email" autocomplete="email" maxlength="254" required value="${esc(L.email)}">
            <span class="err" id="em-err"></span></div>
          <div class="hp" aria-hidden="true"><label for="website">Leave this empty</label><input id="website" name="website" tabindex="-1" autocomplete="off"></div>
          <label class="check"><input type="checkbox" id="mk" ${L.marketing ? "checked" : ""}><span>${esc(CFG.copy.marketingConsentLabel)} <em>(optional)</em></span></label>
          <p class="small">${esc(CFG.copy.reportConsentText)} See our <a href="${esc(CFG.brand.privacyPolicyUrl)}">privacy policy</a>.</p>
          <button class="btn" type="submit" ${sending ? "disabled" : ""}>${sending ? "Sending…" : "Show my detailed report"}</button>
        </form>
      </section>`}

      ${state.unlocked ? renderReport(r) : ""}
    `;

    const form = document.getElementById("lead");
    if (form) form.addEventListener("submit", submitLead);
    const t = document.getElementById("tools");
    if (t) t.addEventListener("click", tools);
    animate();
  }

  function renderReport(r) {
    const L = state.lead;
    const cat = Object.fromEntries(r.categories.map((c) => [c.id, c]));
    const noteClass = L.status === "prototype" ? "warn" : "ok";
    const services = r.services.map((id) => CFG.services.find((s) => s.id === id));
    return `
      <div class="report" id="report">
        <div class="notice ${noteClass}" role="status">${esc(L.message)}</div>
        <h2>${esc(L.firstName ? `${L.firstName}, here is your detailed report` : "Your detailed report")}</h2>

        <section>
          <h3>What your score means</h3>
          <p>Your overall score is <strong>${r.overall} out of 100</strong>: ${esc(r.bandLabel.toLowerCase())}. ${esc(r.summary)}</p>
          ${r.contextNotes.map((n) => `<p>${esc(n)}</p>`).join("")}
        </section>

        <section>
          <h3>Your priority areas</h3>
          ${r.priorities.length ? `<ol class="prio-list">${r.priorities.map((id) => `
            <li><div><strong>${esc(cat[id].label)} · ${cat[id].score}/100</strong><br>${esc(cat[id].advice)}</div></li>`).join("")}</ol>`
            : `<p>No category scored below ${CFG.categoryBands[0].min}. You have no priority areas at the moment; the advice below focuses on keeping things that way.</p>`}
        </section>

        <section>
          <h3>Category by category</h3>
          ${r.categories.map((c) => {
            const acts = r.actions.filter((a) => a.category === c.id);
            return `<div style="margin:22px 0 28px">
              <div class="sec-head"><strong>${esc(c.label)}</strong><span><span class="pill ${c.band}">${esc(c.bandLabel)}</span> &nbsp;<strong>${c.score}</strong>/100</span></div>
              <p class="small" style="margin:4px 0 8px">${esc(c.about)}</p>
              <p>${esc(c.advice)}</p>
              ${acts.length ? `<p style="margin:0"><strong>Recommended actions</strong></p><ul class="actions">${acts.map((a) => `<li>${esc(a.text)}</li>`).join("")}</ul>` : ""}
            </div>`;
          }).join("")}
        </section>

        <section>
          <h3>Where ${esc(CFG.brand.company.replace(/ Ltd$/, ""))} could help</h3>
          ${services.length ? `
            <p>We help landlords who want to keep control of their properties and tenants, but hand over the admin and compliance work to a professional team of people, not just software. Based on your answers, these may be relevant:</p>
            <div class="svc-grid">${services.map((s) => `
              <div class="svc"><h3 style="margin-bottom:8px">${esc(s.name)}</h3>
                ${CFG.brand.showPrices && s.price ? `<span class="price">${esc(s.price)}</span>` : ""}
                <p>${esc(s.summary)}</p><p class="why">Why this is suggested: ${esc(s.reason)}</p></div>`).join("")}</div>
            <p style="margin-top:18px">To talk it through, with no obligation, visit <a href="${esc(CFG.brand.bookingUrl)}">${esc(CFG.brand.bookingUrl.replace(/^https?:\/\//, ""))}</a> or email ${esc(CFG.brand.email)}.</p>`
            : `<p>${esc(CFG.copy.noServicesNeeded)}</p>`}
        </section>

        <section>
          <h3>Important</h3>
          <p class="small">${esc(CFG.copy.disclaimer)}</p>
          <div class="report-tools" id="tools">
            ${CAN_PRINT ? `<button class="btn ghost" data-act="print">Print or save as PDF</button>` : ""}
            <button class="btn ghost" data-act="copy">Copy summary</button>
            <button class="btn link" data-act="restart">Start again</button>
          </div>
        </section>
      </div>`;
  }

  // ------------------------------------------------------------ lead capture
  function buildPayload() {
    const r = state.results;
    return {
      contact: { firstName: state.lead.firstName, email: state.lead.email, marketingConsent: state.lead.marketing },
      consent: {
        reportConsentText: CFG.copy.reportConsentText,
        marketingConsentText: state.lead.marketing ? CFG.copy.marketingConsentLabel : null,
        privacyPolicyUrl: CFG.brand.privacyPolicyUrl
      },
      profile: state.profile,
      answers: state.answers,
      // Sent for convenience; the server recalculates these from the answers.
      clientResults: {
        overall: r.overall, band: r.band,
        categories: r.categories.map((c) => ({ id: c.id, score: c.score })),
        services: r.services
      },
      configVersion: CFG.version,
      website: document.getElementById("website")?.value || "" // honeypot
    };
  }

  async function submitLead(e) {
    e.preventDefault();
    const L = state.lead;
    L.firstName = document.getElementById("fn").value.trim();
    L.email = document.getElementById("em").value.trim();
    L.marketing = document.getElementById("mk").checked;
    const fnErr = document.getElementById("fn-err"), emErr = document.getElementById("em-err");
    fnErr.textContent = L.firstName ? "" : "Please enter your first name.";
    emErr.textContent = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(L.email) ? "" : "Please enter a valid email address.";
    if (fnErr.textContent || emErr.textContent) {
      (fnErr.textContent ? document.getElementById("fn") : document.getElementById("em")).focus();
      return;
    }
    const vars = { email: L.email, company_email: CFG.brand.email };

    if (!ENDPOINT) {
      // Prototype: be explicit that nothing was sent.
      L.status = "prototype"; L.message = CFG.submission.messages.prototype; state.unlocked = true;
      render(false); document.getElementById("report").scrollIntoView({ behavior: "smooth" });
      return;
    }

    L.status = "sending"; render(false);
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), CFG.submission.timeoutMs);
    try {
      const res = await fetch(ENDPOINT, {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify(buildPayload()), signal: ctrl.signal
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.ok) throw new Error(data.error || "HTTP " + res.status);
      L.status = "sent";
      L.message = fill(data.emailSent ? CFG.submission.messages.successEmailed : CFG.submission.messages.successStored, vars);
      state.unlocked = true;
      render(false);
      document.getElementById("report").scrollIntoView({ behavior: "smooth" });
    } catch (err) {
      L.status = "error"; L.message = fill(CFG.submission.messages.error, vars);
      render(false);
    } finally { clearTimeout(timer); }
  }

  // ------------------------------------------------------------ report tools
  function summaryText() {
    const r = state.results;
    return [
      `${CFG.brand.product}: ${r.overall}/100 (${r.bandLabel})`,
      ...r.categories.map((c) => `${c.label}: ${c.score}/100 (${c.bandLabel})`),
      r.priorities.length ? `Priority areas: ${r.priorities.map((id) => r.categories.find((c) => c.id === id).label).join(", ")}` : "No priority areas",
      "", "Recommended actions:", ...(r.actions.length ? r.actions.map((a) => "- " + a.text) : ["- None flagged"]),
      "", CFG.copy.disclaimer
    ].join("\n");
  }

  async function tools(e) {
    const b = e.target.closest("button[data-act]"); if (!b) return;
    if (b.dataset.act === "print") { try { window.print(); } catch (_) {} }
    if (b.dataset.act === "copy") {
      try { await navigator.clipboard.writeText(summaryText()); b.textContent = "Copied"; }
      catch (_) { b.textContent = "Copy not available here"; }
      setTimeout(() => (b.textContent = "Copy summary"), 2200);
    }
    if (b.dataset.act === "restart") {
      if (b.dataset.armed) { state = fresh(); render(true); }
      else { b.dataset.armed = "1"; b.textContent = "Click again to clear all answers"; }
    }
  }

  // ------------------------------------------------------------------ render
  function render(moveFocus) {
    if (state.view === "landing") renderLanding();
    else if (state.view === "question") renderQuestion();
    else renderResults();
    if (moveFocus) {
      window.scrollTo({ top: 0 });
      const target = document.getElementById("qtext") || app.querySelector("h1");
      if (target) { target.setAttribute("tabindex", "-1"); target.style.outline = "none"; target.focus({ preventScroll: true }); }
    }
  }

  applyBrand();
  render(false);
}
