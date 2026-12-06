// switches between Home, Database, and About pages
const navButtons = document.querySelectorAll(".nav-btn");
const pages = document.querySelectorAll(".page");

navButtons.forEach((btn) => {
  btn.addEventListener("click", () => {
    const targetId = btn.dataset.page;

    navButtons.forEach((b) => b.classList.remove("active"));
    btn.classList.add("active");

    pages.forEach((page) => {
      page.classList.toggle("active", page.id === targetId);
    });
  });
});

// toggles the state diagram space on or off
const toggleBtn = document.getElementById("toggle-diagram-btn");
const diagramSpace = document.getElementById("diagram-space");
let isDiagramVisible = true;

toggleBtn.addEventListener("click", () => {
  isDiagramVisible = !isDiagramVisible;
  diagramSpace.classList.toggle("hidden", !isDiagramVisible);
  toggleBtn.textContent = isDiagramVisible ? "Toggle Visual: ON" : "Toggle Visual: OFF";
});

// verify payment button & database sync
const API_BASE = "http://localhost:3001";
const claimForm = document.getElementById("claim-form");
const submitBtn = claimForm.querySelector('button[type="submit"]');
const transactionsBody = document.querySelector("#database tbody");

const fieldMap = {
  orderNumber: document.getElementById("order-no"),
  expectedAmount: document.getElementById("expected-amount"),
  amountPaid: document.getElementById("amount-paid"),
  recipientName: document.getElementById("recipient-name"),
  accountNumber: document.getElementById("account-no"),
  referenceNumber: document.getElementById("ref-no")
};

function clearFieldError(fieldKey) {
  const input = fieldMap[fieldKey];
  if (!input) return;

  const wrapper = input.closest(".field");
  const errorEl = wrapper.querySelector(".field-error");
  wrapper.classList.remove("has-error");
  errorEl.textContent = "";
}

function clearAllFieldErrors() {
  Object.keys(fieldMap).forEach(clearFieldError);
}

function showFieldErrors(errors = {}) {
  clearAllFieldErrors();

  Object.entries(errors).forEach(([fieldKey, message]) => {
    const input = fieldMap[fieldKey];
    if (!input) return;

    const wrapper = input.closest(".field");
    const errorEl = wrapper.querySelector(".field-error");
    wrapper.classList.add("has-error");
    errorEl.textContent = message;
  });
}

// Clear red error highlight as soon as the user edits that input
Object.entries(fieldMap).forEach(([fieldKey, input]) => {
  input.addEventListener("input", () => {
    clearFieldError(fieldKey);
  });
});

async function loadTransactions() {
  try {
    const res = await fetch(`${API_BASE}/api/transactions`);
    const result = await res.json();

    if (!res.ok || !result.success) {
      transactionsBody.innerHTML = `<tr><td colspan="6">Could not load transactions.</td></tr>`;
      return;
    }

    if (!result.data || result.data.length === 0) {
      transactionsBody.innerHTML = `<tr><td colspan="6">No transactions recorded yet.</td></tr>`;
      return;
    }

    transactionsBody.innerHTML = result.data
      .map((row) => {
        const badgeClass =
          row.status === "Verified"
            ? "clean"
            : row.status === "Duplicate"
              ? "dupe"
              : row.status === "Mismatch"
                ? "mismatch"
                : "";

        return `
          <tr>
            <td>${row.order_no}</td>
            <td>${row.reference_no}</td>
            <td>${row.recipient_name}</td>
            <td>₱${Number(row.expected_amount).toFixed(2)}</td>
            <td>₱${Number(row.amount_paid).toFixed(2)}</td>
            <td><span class="badge ${badgeClass}">${row.status}</span></td>
          </tr>
        `;
      })
      .join("");
  } catch (err) {
    console.error("Failed to fetch transactions:", err);
    transactionsBody.innerHTML = `<tr><td colspan="6">Backend unreachable on port 3001.</td></tr>`;
  }
}

document.querySelector('[data-page="database"]').addEventListener("click", () => {
  loadTransactions();
});

// Load existing transactions when the page first opens
loadTransactions();

// ======================================
// SUBMIT-TRIGGERED DFA ANIMATION (DROPDOWN)
// ======================================
const dfaFieldSelect = document.getElementById("dfa-field-select");
const dfaCanvas = document.getElementById("dfa-canvas");
const dfaTrace = document.getElementById("dfa-trace");
const dfaVerdict = document.getElementById("dfa-verdict");

const ASSIGNED_DFA_FIELDS = [
  "orderNumber",
  "expectedAmount",
  "amountPaid",
  "recipientName"
];

const DFA_STEP_DELAY_MS = 650;

let activeDfaField = dfaFieldSelect.value;
let dfaRunCounter = 0;
let lastSubmittedPayload = null;
const dfaResultsCache = {};
const delay = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

const DFA_SPECS = {
  orderNumber: {
    start: "Q15",
    accepting: ["Q21"],
    step(state, ch) {
      if (state === "Q15") return ch.toUpperCase() === "O" ? { next: "Q16", edge: "e_15_16" } : { next: "Q20", edge: "e_15_20" };
      if (state === "Q16") return ch.toUpperCase() === "R" ? { next: "Q17", edge: "e_16_17" } : { next: "Q20", edge: "e_16_20" };
      if (state === "Q17") return ch.toUpperCase() === "D" ? { next: "Q18", edge: "e_17_18" } : { next: "Q20", edge: "e_17_20" };
      if (state === "Q18") return ch === "-" ? { next: "Q19", edge: "e_18_19" } : { next: "Q20", edge: "e_18_20" };
      if (state === "Q19") return /\d/.test(ch) ? { next: "Q21", edge: "e_19_21" } : { next: "Q20", edge: "e_19_20" };
      if (state === "Q21") return /\d/.test(ch) ? { next: "Q21", edge: "e_21_21" } : { next: "Q20", edge: "e_21_20" };
      return { next: "Q20", edge: "e_20_20" };
    },
    renderSvg() {
      return `
        <svg viewBox="0 0 620 275">
          <defs>
            <marker id="arr" viewBox="0 0 10 10" refX="5" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
              <path d="M 0 1 L 10 5 L 0 9 z" fill="currentColor" />
            </marker>
          </defs>
          <text x="14" y="76" class="dfa-edge-label">START</text>
          <line id="e_start" x1="52" y1="72" x2="74" y2="72" class="dfa-edge" marker-end="url(#arr)" />

          <!-- Main row transitions (centers at x: 96, 180, 264, 348, 432, 522; y = 72) -->
          <line id="e_15_16" x1="115" y1="72" x2="158" y2="72" class="dfa-edge" marker-end="url(#arr)" />
          <text x="136.5" y="62" class="dfa-edge-label">O</text>

          <line id="e_16_17" x1="199" y1="72" x2="242" y2="72" class="dfa-edge" marker-end="url(#arr)" />
          <text x="220.5" y="62" class="dfa-edge-label">R</text>

          <line id="e_17_18" x1="283" y1="72" x2="326" y2="72" class="dfa-edge" marker-end="url(#arr)" />
          <text x="304.5" y="62" class="dfa-edge-label">D</text>

          <line id="e_18_19" x1="367" y1="72" x2="410" y2="72" class="dfa-edge" marker-end="url(#arr)" />
          <text x="388.5" y="62" class="dfa-edge-label">-</text>

          <line id="e_19_21" x1="451" y1="72" x2="497" y2="72" class="dfa-edge" marker-end="url(#arr)" />
          <text x="474" y="62" class="dfa-edge-label">0..9</text>

          <!-- Self-loop on Q21 (cx=522, cy=72, r=22) -->
          <path id="e_21_21" d="M 513 51 C 513 15, 551 15, 536 52" class="dfa-edge" marker-end="url(#arr)" />
          <text x="532" y="13" class="dfa-edge-label">0..9</text>

          <!-- Reject / Trap transitions to Q20 (cx=348, cy=205, r=19) -->
          <line id="e_15_20" x1="111" y1="86" x2="328" y2="193" class="dfa-edge" marker-end="url(#arr)" />
          <line id="e_16_20" x1="191" y1="88" x2="332" y2="189" class="dfa-edge" marker-end="url(#arr)" />
          <line id="e_17_20" x1="272" y1="90" x2="338" y2="186" class="dfa-edge" marker-end="url(#arr)" />
          <line id="e_18_20" x1="348" y1="91" x2="348" y2="183" class="dfa-edge" marker-end="url(#arr)" />
          <line id="e_19_20" x1="422" y1="89" x2="358" y2="186" class="dfa-edge" marker-end="url(#arr)" />
          <line id="e_21_20" x1="506" y1="89" x2="365" y2="192" class="dfa-edge" marker-end="url(#arr)" />
          <text x="195" y="152" class="dfa-edge-label">invalid</text>

          <!-- Self-loop on Q20 -->
          <path id="e_20_20" d="M 364 219 C 384 252, 312 252, 332 219" class="dfa-edge" marker-end="url(#arr)" />
          <text x="348" y="262" class="dfa-edge-label">invalid</text>

          <!-- State Nodes -->
          <g id="state_Q15" class="dfa-state"><circle cx="96" cy="72" r="19" class="dfa-node-outer" /><text x="96" y="72" class="dfa-node-label">Q15</text></g>
          <g id="state_Q16" class="dfa-state"><circle cx="180" cy="72" r="19" class="dfa-node-outer" /><text x="180" y="72" class="dfa-node-label">Q16</text></g>
          <g id="state_Q17" class="dfa-state"><circle cx="264" cy="72" r="19" class="dfa-node-outer" /><text x="264" y="72" class="dfa-node-label">Q17</text></g>
          <g id="state_Q18" class="dfa-state"><circle cx="348" cy="72" r="19" class="dfa-node-outer" /><text x="348" y="72" class="dfa-node-label">Q18</text></g>
          <g id="state_Q19" class="dfa-state"><circle cx="432" cy="72" r="19" class="dfa-node-outer" /><text x="432" y="72" class="dfa-node-label">Q19</text></g>
          <g id="state_Q21" class="dfa-state"><circle cx="522" cy="72" r="22" class="dfa-node-outer" /><circle cx="522" cy="72" r="17" class="dfa-node-inner" /><text x="522" y="72" class="dfa-node-label">Q21</text></g>
          <g id="state_Q20" class="dfa-state"><circle cx="348" cy="205" r="19" class="dfa-node-outer" /><text x="348" y="205" class="dfa-node-label">Q20</text></g>
        </svg>
      `;
    }
  },

  expectedAmount: buildAmountSpec("Q22", "Q23", "Q24", "Q25"),
  amountPaid: buildAmountSpec("Q22", "Q23", "Q24", "Q25"),

recipientName: {
    start: "Q39",
    accepting: ["Q40"],
    step(state, ch) {
      if (state === "Q39") {
        return /^[A-Za-z]$/.test(ch)
          ? { next: "Q40", edge: "e_39_40" }
          : { next: "Q41", edge: "e_39_inv" };
      }
      if (state === "Q40") {
        return /^[A-Za-z. ]$/.test(ch)
          ? { next: "Q40", edge: "e_40_40" }
          : { next: "Q41", edge: "e_40_inv" };
      }
      return { next: "Q41", edge: "e_inv_inv" };
    },
    renderSvg() {
      return `
        <svg viewBox="0 0 480 235">
          <defs>
            <marker id="arr-r" viewBox="0 0 10 10" refX="5" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
              <path d="M 0 1 L 10 5 L 0 9 z" fill="currentColor" />
            </marker>
          </defs>
          <text x="14" y="84" class="dfa-edge-label">START</text>
          <line id="e_start" x1="54" y1="80" x2="82" y2="80" class="dfa-edge" marker-end="url(#arr-r)" />

          <line id="e_39_40" x1="123" y1="80" x2="263" y2="80" class="dfa-edge" marker-end="url(#arr-r)" />
          <text x="193" y="68" class="dfa-edge-label">a..z, A..Z</text>

          <path id="e_40_40" d="M 278 57 C 278 14, 326 14, 307 57" class="dfa-edge" marker-end="url(#arr-r)" />
          <text x="302" y="11" class="dfa-edge-label">a..z, A..Z, ., &lt;space&gt;</text>

          <!-- Transitions into Q41 -->
          <line id="e_39_inv" x1="118" y1="97" x2="188" y2="165" class="dfa-edge" marker-end="url(#arr-r)" />
          <line id="e_40_inv" x1="276" y1="99" x2="216" y2="164" class="dfa-edge" marker-end="url(#arr-r)" />
          <text x="135" y="142" class="dfa-edge-label">invalid</text>

          <!-- Self-loop on Q41 -->
          <path id="e_inv_inv" d="M 218 193 C 238 224, 168 224, 188 193" class="dfa-edge" marker-end="url(#arr-r)" />

          <g id="state_Q39" class="dfa-state"><circle cx="103" cy="80" r="20" class="dfa-node-outer" /><text x="103" y="80" class="dfa-node-label">Q39</text></g>
          <g id="state_Q40" class="dfa-state"><circle cx="290" cy="80" r="24" class="dfa-node-outer" /><circle cx="290" cy="80" r="19" class="dfa-node-inner" /><text x="290" y="80" class="dfa-node-label">Q40</text></g>
          <g id="state_Q41" class="dfa-state"><circle cx="203" cy="179" r="20" class="dfa-node-outer" /><text x="203" y="179" class="dfa-node-label">Q41</text></g>
        </svg>
      `;
    }
  }
};

function buildAmountSpec(s0, s1, s2, s3) {
  return {
    start: s0,
    accepting: [s1, s3],
    step(state, ch, ctx) {
      if (state === s0) {
        return /\d/.test(ch) ? { next: s1, edge: `e_${s0}_${s1}` } : { next: s0, edge: null, reject: true };
      }
      if (state === s1) {
        if (/\d/.test(ch)) return { next: s1, edge: `e_${s1}_${s1}` };
        if (ch === ".") return { next: s2, edge: `e_${s1}_${s2}` };
        return { next: s1, edge: null, reject: true };
      }
      if (state === s2) {
        if (/\d/.test(ch)) {
          ctx.decCount = 1;
          return { next: s3, edge: `e_${s2}_${s3}` };
        }
        return { next: s2, edge: null, reject: true };
      }
      if (state === s3) {
        if (/\d/.test(ch) && ctx.decCount < 2) {
          ctx.decCount += 1;
          return { next: s3, edge: `e_${s3}_${s3}` };
        }
        return { next: s3, edge: null, reject: true };
      }
      return { next: state, edge: null, reject: true };
    },
    renderSvg() {
      return `
        <svg viewBox="0 0 520 190">
          <defs>
            <marker id="arr-a" viewBox="0 0 10 10" refX="5" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
              <path d="M 0 1 L 10 5 L 0 9 z" fill="currentColor" />
            </marker>
          </defs>
          <text x="12" y="114" class="dfa-edge-label">START</text>
          <line id="e_start" x1="52" y1="110" x2="76" y2="110" class="dfa-edge" marker-end="url(#arr-a)" />

          <line id="e_${s0}_${s1}" x1="116" y1="110" x2="187" y2="110" class="dfa-edge" marker-end="url(#arr-a)" />
          <text x="151.5" y="98" class="dfa-edge-label">0..9</text>

          <path id="e_${s1}_${s1}" d="M 206 88 C 206 46, 246 46, 229 88" class="dfa-edge" marker-end="url(#arr-a)" />
          <text x="226" y="40" class="dfa-edge-label">0..9</text>

          <line id="e_${s1}_${s2}" x1="236" y1="110" x2="307" y2="110" class="dfa-edge" marker-end="url(#arr-a)" />
          <text x="271.5" y="98" class="dfa-edge-label">.</text>

          <line id="e_${s2}_${s3}" x1="347" y1="110" x2="418" y2="110" class="dfa-edge" marker-end="url(#arr-a)" />
          <text x="382.5" y="98" class="dfa-edge-label">0..9</text>

          <path id="e_${s3}_${s3}" d="M 437 88 C 437 46, 477 46, 460 88" class="dfa-edge" marker-end="url(#arr-a)" />
          <text x="457" y="40" class="dfa-edge-label">0..9</text>

          <g id="state_${s0}" class="dfa-state"><circle cx="96" cy="110" r="20" class="dfa-node-outer" /><text x="96" y="110" class="dfa-node-label">${s0}</text></g>
          <g id="state_${s1}" class="dfa-state"><circle cx="214" cy="110" r="23" class="dfa-node-outer" /><circle cx="214" cy="110" r="18" class="dfa-node-inner" /><text x="214" y="110" class="dfa-node-label">${s1}</text></g>
          <g id="state_${s2}" class="dfa-state"><circle cx="327" cy="110" r="20" class="dfa-node-outer" /><text x="327" y="110" class="dfa-node-label">${s2}</text></g>
          <g id="state_${s3}" class="dfa-state"><circle cx="445" cy="110" r="23" class="dfa-node-outer" /><circle cx="445" cy="110" r="18" class="dfa-node-inner" /><text x="445" y="110" class="dfa-node-label">${s3}</text></g>
        </svg>
      `;
    }
  };
}

function paintDfaState(stateId, mode, edgeId = null) {
  dfaCanvas.querySelectorAll(".dfa-state").forEach((el) => {
    el.classList.remove("active", "accepted", "rejected");
  });
  dfaCanvas.querySelectorAll(".dfa-edge").forEach((el) => {
    el.classList.remove("active", "accepted", "rejected");
  });

  if (stateId) {
    const stateEl = dfaCanvas.querySelector(`#state_${stateId}`);
    if (stateEl) stateEl.classList.add(mode);
  }
  if (edgeId) {
    const edgeEl = dfaCanvas.querySelector(`#${edgeId}`);
    if (edgeEl) edgeEl.classList.add(mode);
  }
}

function renderDfaBase(fieldKey) {
  activeDfaField = fieldKey;
  dfaFieldSelect.value = fieldKey;

  const spec = DFA_SPECS[fieldKey];
  if (!spec) {
    dfaCanvas.innerHTML = `<p class="dfa-unassigned">DFA diagram for this field is not assigned to you yet.</p>`;
    dfaTrace.textContent = "No visual assigned for this field.";
    dfaVerdict.textContent = "N/A";
    dfaVerdict.className = "dfa-verdict idle";
    return false;
  }

  dfaCanvas.innerHTML = spec.renderSvg();
  paintDfaState(spec.start, "active", "e_start");
  dfaTrace.textContent = `Ready at ${spec.start}. Submit form to step through input.`;
  dfaVerdict.textContent = "Idle";
  dfaVerdict.className = "dfa-verdict idle";
  return true;
}

function computeDfaSteps(fieldKey, rawValue) {
  const spec = DFA_SPECS[fieldKey];
  const ctx = { decCount: 0 };
  let current = spec.start;
  const steps = [{ state: current, edge: "e_start", char: null, failed: false }];

  if (!rawValue.length) {
    return { steps, finalState: current, lastEdge: "e_start", accepted: false };
  }

  for (const ch of rawValue) {
    const res = spec.step(current, ch, ctx);
    if (res.reject) {
      steps.push({ state: current, edge: res.edge, char: ch, failed: true });
      return { steps, finalState: current, lastEdge: res.edge, accepted: false };
    }
    current = res.next;
    steps.push({ state: current, edge: res.edge, char: ch, failed: false });
  }

  const accepted = spec.accepting.includes(current);
  return {
    steps,
    finalState: current,
    lastEdge: steps[steps.length - 1].edge,
    accepted
  };
}

async function animateDfaField(fieldKey, rawValue, runId) {
  const hasSpec = renderDfaBase(fieldKey);
  if (!hasSpec) return;

  const { steps, finalState, lastEdge, accepted } = computeDfaSteps(fieldKey, rawValue);

  dfaVerdict.textContent = "Parsing...";
  dfaVerdict.className = "dfa-verdict running";

  for (let i = 0; i < steps.length; i++) {
    if (runId !== dfaRunCounter) return;
    const s = steps[i];
    paintDfaState(s.state, s.failed ? "rejected" : "active", s.edge);
    dfaTrace.textContent = s.char === null
      ? `Start at ${s.state}`
      : `Read '${s.char}' -> ${s.state}${s.failed ? " (stopped)" : ""}`;
    await delay(DFA_STEP_DELAY_MS);
  }

  if (runId !== dfaRunCounter) return;

  paintDfaState(finalState, accepted ? "accepted" : "rejected", lastEdge);
  const traceText = accepted
    ? `Accepted at ${finalState} ("${rawValue}")`
    : `Stopped at ${finalState} ("${rawValue || "empty"}")`;

  dfaResultsCache[fieldKey] = { finalState, lastEdge, accepted, traceText };
  dfaTrace.textContent = traceText;
  dfaVerdict.textContent = accepted ? "Accepted" : "Rejected";
  dfaVerdict.className = `dfa-verdict ${accepted ? "accepted" : "rejected"}`;
}

async function runAssignedDfaAnimations(payload) {
  lastSubmittedPayload = { ...payload };
  const runId = ++dfaRunCounter;

  for (const key of ASSIGNED_DFA_FIELDS) {
    const res = computeDfaSteps(key, payload[key] || "");
    dfaResultsCache[key] = {
      finalState: res.finalState,
      lastEdge: res.lastEdge,
      accepted: res.accepted,
      traceText: res.accepted
        ? `Accepted at ${res.finalState} ("${payload[key]}")`
        : `Stopped at ${res.finalState} ("${payload[key] || "empty"}")`
    };
  }

  const firstErrorField = ASSIGNED_DFA_FIELDS.find(
    (key) => fieldMap[key].closest(".field").classList.contains("has-error")
  );
  const targetField = ASSIGNED_DFA_FIELDS.includes(activeDfaField) && !firstErrorField
    ? activeDfaField
    : (firstErrorField || "orderNumber");

  await animateDfaField(targetField, payload[targetField] || "", runId);
}

dfaFieldSelect.addEventListener("change", () => {
  const chosenField = dfaFieldSelect.value;
  const runId = ++dfaRunCounter;

  if (lastSubmittedPayload && ASSIGNED_DFA_FIELDS.includes(chosenField)) {
    animateDfaField(chosenField, lastSubmittedPayload[chosenField] || "", runId);
  } else {
    renderDfaBase(chosenField);
  }
});

toggleBtn.addEventListener("click", () => {
  if (isDiagramVisible && lastSubmittedPayload && ASSIGNED_DFA_FIELDS.includes(activeDfaField)) {
    animateDfaField(activeDfaField, lastSubmittedPayload[activeDfaField] || "", ++dfaRunCounter);
  }
});

claimForm.addEventListener("reset", () => {
  clearAllFieldErrors();
  lastSubmittedPayload = null;
  dfaRunCounter += 1;
  Object.keys(dfaResultsCache).forEach((k) => delete dfaResultsCache[k]);
  renderDfaBase(activeDfaField);
});

claimForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  clearAllFieldErrors();
  submitBtn.disabled = true;

  const payload = {
    orderNumber: fieldMap.orderNumber.value.trim(),
    expectedAmount: fieldMap.expectedAmount.value.trim(),
    amountPaid: fieldMap.amountPaid.value.trim(),
    recipientName: fieldMap.recipientName.value.trim(),
    accountNumber: fieldMap.accountNumber.value.trim(),
    referenceNumber: fieldMap.referenceNumber.value.trim()
  };

  try {
    const res = await fetch(`${API_BASE}/api/claims/verify`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload)
    });

    const data = await res.json();

    if (data.errors) {
      showFieldErrors(data.errors);
    } else if (res.status === 409 || data.status === "Duplicate") {
      showFieldErrors({ referenceNumber: data.message });
    } else if (res.ok && data.success) {
      loadTransactions();
    }
  } catch (err) {
    console.error("Verify request failed:", err);
  } finally {
    submitBtn.disabled = false;
  }

  runAssignedDfaAnimations(payload);
});

renderDfaBase(activeDfaField);