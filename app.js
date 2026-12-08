// switches between Home, Database, and About pages
const navButtons = document.querySelectorAll(".nav-btn");
const pages = document.querySelectorAll(".page");

navButtons.forEach((btn) => {
  btn.addEventListener("click", () => {
    const targetId = btn.dataset.page;

    navButtons.forEach((button) => {
      const isActive = button.dataset.page === targetId;
      button.classList.toggle("active", isActive);
      if (isActive) {
        button.setAttribute("aria-current", "page");
      } else {
        button.removeAttribute("aria-current");
      }
    });

    pages.forEach((page) => {
      page.classList.toggle("active", page.id === targetId);
    });

    window.scrollTo({ top: 0, behavior: "smooth" });
  });
});

// toggles the state diagram space on or off
const toggleBtn = document.getElementById("toggle-diagram-btn");
const toggleLabel = document.getElementById("toggle-diagram-label");
const diagramSpace = document.getElementById("diagram-space");
const dfaTableStage = document.getElementById("dfa-table-stage");
let isDiagramVisible = true;

toggleBtn.addEventListener("click", () => {
  isDiagramVisible = !isDiagramVisible;
  diagramSpace.classList.toggle("hidden", !isDiagramVisible);

  if (dfaTableStage) {
    dfaTableStage.hidden = isDiagramVisible;
  }

  toggleBtn.setAttribute("aria-pressed", String(isDiagramVisible));
  if (toggleLabel) {
    toggleLabel.textContent = isDiagramVisible ? "Toggle Visual: ON" : "Toggle Visual: OFF";
  }
});

// verify payment button & database sync
const API_BASE = window.CMIYC_API_BASE || "http://localhost:3001";
const claimForm = document.getElementById("claim-form");
const submitBtn = claimForm.querySelector('button[type="submit"]');
const transactionsBody = document.querySelector("#database .db-table tbody");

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

let allTransactions = [];
let activeTransactionFilter = "all";

const totalClaimsEl = document.getElementById("total-claims");
const verifiedCountEl = document.getElementById("verified-count");
const mismatchCountEl = document.getElementById("mismatch-count");
const databaseAlert = document.getElementById("database-alert");
const databaseAlertText = document.getElementById("database-alert-text");
const connectionDot = document.getElementById("connection-dot");
const connectionLabel = document.getElementById("connection-label");
const filterButtons = document.querySelectorAll("[data-status-filter]");
const retryDatabaseBtn = document.getElementById("retry-database-btn");

const verificationResult = document.getElementById("verification-result");
const verificationResultIcon = document.getElementById("verification-result-icon");
const verificationResultTitle = document.getElementById("verification-result-title");
const verificationResultMessage = document.getElementById("verification-result-message");

function showVerificationResult(type, title, message) {
  if (!verificationResult) return;

  verificationResult.hidden = false;
  verificationResult.className = `result-banner ${type || ""}`.trim();

  if (verificationResultIcon) {
    verificationResultIcon.textContent =
      type === "success" ? "check_circle" :
      type === "warning" ? "warning" :
      type === "error" ? "error" : "info";
  }

  if (verificationResultTitle) verificationResultTitle.textContent = title || "";
  if (verificationResultMessage) verificationResultMessage.textContent = message || "";
}

function clearVerificationResult() {
  if (verificationResult) verificationResult.hidden = true;
}

function escapeHTML(value) {
  return String(value ?? "").replace(/[&<>"']/g, (character) => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;"
  })[character]);
}

function setDatabaseConnection(isOnline, message = "") {
  if (connectionDot) {
    connectionDot.classList.toggle("online", isOnline);
    connectionDot.classList.toggle("offline", !isOnline);
    connectionDot.classList.remove("checking");
  }
  if (connectionLabel) {
    connectionLabel.textContent = isOnline ? "Connected to Supabase" : "Backend unavailable";
  }
  if (databaseAlert) {
    databaseAlert.classList.toggle("hidden", isOnline);
  }
  if (!isOnline && databaseAlertText) {
    databaseAlertText.textContent = message || "Backend unreachable on port 3001. Start the backend and try again.";
  }
}

function updateTransactionSummary() {
  const verified = allTransactions.filter((row) => row.status === "Verified").length;
  const mismatches = allTransactions.filter((row) => row.status === "Mismatch").length;

  if (totalClaimsEl) totalClaimsEl.textContent = allTransactions.length;
  if (verifiedCountEl) verifiedCountEl.textContent = verified;
  if (mismatchCountEl) mismatchCountEl.textContent = mismatches;
}

function renderTransactions() {
  const filteredRows = allTransactions.filter((row) => {
    if (activeTransactionFilter === "verified") return row.status === "Verified";
    if (activeTransactionFilter === "mismatch") return row.status === "Mismatch";
    return true;
  });

  if (!filteredRows.length) {
    const message = allTransactions.length
      ? "No transactions match this filter."
      : "No transactions recorded yet.";
    transactionsBody.innerHTML = `<tr><td colspan="6" class="table-message">${message}</td></tr>`;
    return;
  }

  transactionsBody.innerHTML = filteredRows.map((row) => {
    const badgeClass = row.status === "Verified"
      ? "clean"
      : row.status === "Duplicate"
        ? "dupe"
        : row.status === "Mismatch"
          ? "mismatch"
          : "other";

    return `
      <tr>
        <td>${escapeHTML(row.order_no)}</td>
        <td>${escapeHTML(row.reference_no)}</td>
        <td>${escapeHTML(row.recipient_name)}</td>
        <td>PHP ${Number(row.expected_amount).toFixed(2)}</td>
        <td>PHP ${Number(row.amount_paid).toFixed(2)}</td>
        <td><span class="badge ${badgeClass}">${escapeHTML(row.status)}</span></td>
      </tr>
    `;
  }).join("");
}

async function loadTransactions() {
  if (connectionLabel) connectionLabel.textContent = "Checking connection";
  if (connectionDot) {
    connectionDot.classList.remove("online", "offline");
    connectionDot.classList.add("checking");
  }

  try {
    const res = await fetch(`${API_BASE}/api/transactions`);
    const result = await res.json();

    if (!res.ok || !result.success) {
      throw new Error(result.message || "Could not load transactions.");
    }

    allTransactions = Array.isArray(result.data) ? result.data : [];
    updateTransactionSummary();
    renderTransactions();
    setDatabaseConnection(true);
  } catch (err) {
    console.error("Failed to fetch transactions:", err);
    allTransactions = [];
    updateTransactionSummary();
    setDatabaseConnection(false, "Backend unreachable on port 3001. Start the backend and retry the connection.");
    transactionsBody.innerHTML = '<tr><td colspan="6" class="table-message">Unable to load transactions. Check that the backend is running.</td></tr>';
  }
}

filterButtons.forEach((button) => {
  button.addEventListener("click", () => {
    activeTransactionFilter = button.dataset.statusFilter;
    filterButtons.forEach((filterButton) => {
      const isActive = filterButton === button;
      filterButton.classList.toggle("active", isActive);
      filterButton.setAttribute("aria-pressed", String(isActive));
    });
    renderTransactions();
  });
});

if (retryDatabaseBtn) {
  retryDatabaseBtn.addEventListener("click", loadTransactions);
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
const dfaInputTape = document.getElementById("dfa-input-tape");

const ASSIGNED_DFA_FIELDS = [
  "orderNumber",
  "expectedAmount",
  "amountPaid",
  "recipientName",
  "accountNumber",
  "referenceNumber"
];

const DFA_STEP_DELAY_MS = 650;

let activeDfaField = dfaFieldSelect.value;
let dfaRunCounter = 0;
let lastSubmittedPayload = null;
const dfaResultsCache = {};
const delay = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

// Fields whose whitespace is ignored (e.g. "0917 123 4567" is treated as "09171234567")
const WHITESPACE_IGNORED_FIELDS = ["accountNumber", "referenceNumber"];
function normalizeFieldValue(fieldKey, rawValue) {
  const value = rawValue || "";
  return WHITESPACE_IGNORED_FIELDS.includes(fieldKey) ? value.replace(/\s+/g, "") : value;
}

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
        return /^\p{L}$/u.test(ch)
          ? { next: "Q40", edge: "e_39_40" }
          : { next: "Q41", edge: "e_39_inv" };
      }
      if (state === "Q40") {
        return /^[\p{L}. ]$/u.test(ch)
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
  },

  // GCash account number: 09 + 9 digits (11 total). Q42 start, Q53 accepting, Q54 trap
  accountNumber: buildChainSpec({
    states: Array.from({ length: 12 }, (_, i) => `Q${42 + i}`),
    trap: "Q54",
    trapEdges: { Q42: "1-9", Q43: "0-8", Q53: "0-9" },
    transitions: [
      { label: "0", test: (ch) => ch === "0" },
      { label: "9", test: (ch) => ch === "9" },
      ...Array(9).fill({ label: "0-9", test: (ch) => /^\d$/.test(ch) })
    ],
    loopLabel: "0-9"
  }),

  // GCash reference number: exactly 13 digits. Q55 start, Q68 accepting, Q69 trap
  referenceNumber: buildChainSpec({
    states: Array.from({ length: 14 }, (_, i) => `Q${55 + i}`),
    trap: "Q69",
    trapEdges: { Q68: "0-9 (extra digit)" },
    transitions: Array(13).fill({ label: "0-9", test: (ch) => /^\d$/.test(ch) }),
    loopLabel: "0-9 (extra digit)"
  })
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

// Generic linear-chain DFA builder.
// states      = ordered chain of states; the last one is the accepting state
// trap        = the invalid/trap state
// transitions = one { label, test(ch) } per chain edge (states[i] -> states[i+1])
// trapEdges   = { state: edgeLabel } for the ONLY chain states that have an edge to the trap. A failed read from
//               one of these goes to the trap; from any other state the DFA just stops (rejects).
function buildChainSpec({ states, trap, transitions, trapEdges, loopLabel = "any" }) {
  const trapFrom = Object.keys(trapEdges);
  const n = states.length;
  const last = states[n - 1];

  return {
    start: states[0],
    accepting: [last],

    step(state, ch) {
      const idx = states.indexOf(state);
      if (idx === -1) return { next: trap, edge: `e_${trap}_${trap}` }; // already in trap
      if (idx < transitions.length && transitions[idx].test(ch)) {
        const next = states[idx + 1];
        return { next, edge: `e_${state}_${next}` };
      }
      if (trapFrom.includes(state)) return { next: trap, edge: `e_${state}_${trap}` };
      return { next: state, edge: null, reject: true }; // no outgoing edge for this input
    },

    // Snake layout: 5 states per row, rows alternate left->right / right->left.
    // The trap sits on the LAST row at column 4 (or further right if needed). A trap edge from a state on that row is drawn
    // straight; trap edges from earlier states (row 0) are routed over the top and down the right side.
    renderSvg() {
      const PER_ROW = 5, gap = 100, x0 = 80, rowGap = 90, r = 17;
      const n = states.length;
      const lastRow = Math.floor((n - 1) / PER_ROW);
      const colOf = (i) => {
        const row = Math.floor(i / PER_ROW), c = i % PER_ROW;
        return row % 2 === 0 ? c : PER_ROW - 1 - c;
      };
      const rowOf = (i) => Math.floor(i / PER_ROW);

      const trapIdx = Object.keys(trapEdges).map((st) => states.indexOf(st)).sort((p, q) => p - q);
      const elbows = trapIdx.filter((i) => rowOf(i) !== lastRow);   // routed over the top
      const straight = trapIdx.filter((i) => rowOf(i) === lastRow); // same row as the trap
      const m = elbows.length;

      const routeY = (k) => 20 + k * 22;
      const rowY = (row) => (m > 0 ? routeY(m - 1) + 55 : 50) + row * rowGap;
      // trap column: normally column 4, pushed right when the last chain state is too close to it
      const trapCol = Math.max(PER_ROW - 1, colOf(n - 1) + 2);
      const cxMax = x0 + trapCol * gap;
      const width = m > 0 ? cxMax + 36 + m * 26 + 24 : cxMax + 60;

      const px = (i) => x0 + colOf(i) * gap;
      const py = (i) => rowY(rowOf(i));
      const rad = (i) => (i === n - 1 ? r + 3 : r);
      const tx = cxMax, ty = rowY(lastRow), tr = r;
      const height = ty + 95;
      const lbl = (x, y, text) =>
        `<text x="${x}" y="${y}" class="dfa-edge-label" style="text-anchor:middle">${text}</text>`;

      let svg = `
        <svg viewBox="0 0 ${width} ${height}">
          <defs>
            <marker id="arr-d" viewBox="0 0 10 10" refX="5" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
              <path d="M 0 1 L 10 5 L 0 9 z" fill="currentColor" />
            </marker>
          </defs>
          <text x="8" y="${py(0) + 4}" class="dfa-edge-label">START</text>
          <line id="e_start" x1="42" y1="${py(0)}" x2="${px(0) - r - 3}" y2="${py(0)}" class="dfa-edge" marker-end="url(#arr-d)" />
      `;

      // main snake chain
      for (let i = 0; i < transitions.length; i++) {
        const ax = px(i), ay = py(i), bx = px(i + 1), by = py(i + 1);
        const len = Math.hypot(bx - ax, by - ay) || 1;
        const ux = (bx - ax) / len, uy = (by - ay) / len;
        const x1 = ax + ux * rad(i), y1 = ay + uy * rad(i);
        const x2 = bx - ux * (rad(i + 1) + 2), y2 = by - uy * (rad(i + 1) + 2);
        svg += `<line id="e_${states[i]}_${states[i + 1]}" x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" class="dfa-edge" marker-end="url(#arr-d)" />`;
        if (uy === 0) {
          svg += lbl((x1 + x2) / 2, y1 - 10, transitions[i].label);              // horizontal step: label above
        } else {
          svg += `<text x="${x1 + 10}" y="${(y1 + y2) / 2 + 4}" class="dfa-edge-label" style="text-anchor:start">${transitions[i].label}</text>`; // turn: label beside
        }
      }

      // trap edges from states in the last row: straight line into the trap
      straight.forEach((i) => {
        const x1 = px(i) + rad(i), x2 = tx - tr - 3, y = ty;
        svg += `<line id="e_${states[i]}_${trap}" x1="${x1}" y1="${y}" x2="${x2}" y2="${y}" class="dfa-edge" marker-end="url(#arr-d)" />`;
        svg += lbl((x1 + x2) / 2, y - 10, trapEdges[states[i]]);
      });

      // trap edges from earlier states: over the top, down the right margin, into the trap from the right
      elbows.forEach((i, k) => {
        const yk = routeY(k);
        const xm = cxMax + 36 + (m - 1 - k) * 26 + 26;
        const yEnd = ty + ((m - 1) / 2 - k) * 16;
        const xEnd = tx + Math.sqrt(tr * tr - (yEnd - ty) * (yEnd - ty)) + 3;
        svg += `<path id="e_${states[i]}_${trap}" d="M ${px(i)} ${py(i) - rad(i)} L ${px(i)} ${yk} L ${xm} ${yk} L ${xm} ${yEnd} L ${xEnd} ${yEnd}" class="dfa-edge" style="fill:none" marker-end="url(#arr-d)" />`;
        svg += lbl(px(i) + 40, yk - 5, trapEdges[states[i]]);
      });

      // trap self-loop
      svg += `
        <path id="e_${trap}_${trap}" d="M ${tx + 12} ${ty + 14} C ${tx + 34} ${ty + 50}, ${tx - 34} ${ty + 50}, ${tx - 12} ${ty + 14}" class="dfa-edge" marker-end="url(#arr-d)" />
        ${lbl(tx, ty + 62, loopLabel)}
      `;

      // states
      states.forEach((st, i) => {
        const isFinal = i === n - 1;
        svg += `
          <g id="state_${st}" class="dfa-state">
            <circle cx="${px(i)}" cy="${py(i)}" r="${rad(i)}" class="dfa-node-outer" />
            ${isFinal ? `<circle cx="${px(i)}" cy="${py(i)}" r="${r - 2}" class="dfa-node-inner" />` : ""}
            <text x="${px(i)}" y="${py(i)}" class="dfa-node-label">${st}</text>
          </g>`;
      });
      svg += `
          <g id="state_${trap}" class="dfa-state">
            <circle cx="${tx}" cy="${ty}" r="${tr}" class="dfa-node-outer" />
            <text x="${tx}" y="${ty}" class="dfa-node-label">${trap}</text>
          </g>
        </svg>`;
      return svg;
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
  if (dfaInputTape) dfaInputTape.textContent = "(empty)";
  dfaTrace.textContent = `Ready at ${spec.start}. Submit form to step through input.`;
  dfaVerdict.textContent = "Idle";
  dfaVerdict.className = "dfa-verdict idle";
  return true;
}

function computeDfaSteps(fieldKey, rawInput) {
  const rawValue = normalizeFieldValue(fieldKey, rawInput);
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

async function animateDfaField(fieldKey, rawInput, runId) {
  const rawValue = normalizeFieldValue(fieldKey, rawInput);
  const hasSpec = renderDfaBase(fieldKey);
  if (!hasSpec) return;
  if (dfaInputTape) dfaInputTape.textContent = rawValue || "(empty)";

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
  clearVerificationResult();
  lastSubmittedPayload = null;
  dfaRunCounter += 1;
  Object.keys(dfaResultsCache).forEach((k) => delete dfaResultsCache[k]);
  renderDfaBase(activeDfaField);
});

claimForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  clearAllFieldErrors();
  clearVerificationResult();
  submitBtn.disabled = true;

  const payload = {
    orderNumber: fieldMap.orderNumber.value.trim(),
    expectedAmount: fieldMap.expectedAmount.value.trim(),
    amountPaid: fieldMap.amountPaid.value.trim(),
    recipientName: fieldMap.recipientName.value.trim(),
    accountNumber: normalizeFieldValue("accountNumber", fieldMap.accountNumber.value),
    referenceNumber: normalizeFieldValue("referenceNumber", fieldMap.referenceNumber.value)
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
      showVerificationResult(
        "error",
        "Please review the highlighted fields",
        data.message || "Some payment details do not match the required format."
      );
    } else if (res.status === 409 || data.status === "Duplicate") {
      showFieldErrors({ referenceNumber: data.message });
      showVerificationResult(
        "error",
        "Duplicate reference number",
        data.message || "This reference number has already been recorded."
      );
    } else if (res.ok && data.success) {
      if (data.status === "Mismatch") {
        showVerificationResult(
          "warning",
          "Claim recorded, but payment amounts do not match",
          data.message || "The claim was saved, but the order must not be approved."
        );
      } else {
        showVerificationResult(
          "success",
          "Payment claim verified",
          data.message || "The payment claim passed validation and was saved."
        );
      }
      await loadTransactions();
    } else {
      showVerificationResult(
        "error",
        "Unable to verify payment",
        data.message || "The server could not verify this payment claim."
      );
    }
  } catch (err) {
    console.error("Verify request failed:", err);
    showVerificationResult(
      "error",
      "Backend connection unavailable",
      "Could not reach the verification server. Make sure the backend is running, then try again."
    );
  } finally {
    submitBtn.disabled = false;
  }

  runAssignedDfaAnimations(payload);
});

renderDfaBase(activeDfaField);