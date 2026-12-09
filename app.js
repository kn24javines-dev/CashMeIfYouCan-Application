
(() => {
  "use strict";

  const initializeApp = () => {
    // Navigation: Home, Database, and About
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

    // DFA visual toggle
    const toggleBtn = document.getElementById("toggle-diagram-btn");
    const toggleLabel = document.getElementById("toggle-diagram-label");
    const diagramSpace = document.getElementById("diagram-space");
    const dfaTableStage = document.getElementById("dfa-table-stage");

    let isDiagramVisible = true;

    // Backend configuration
    // For deployment, set window.CMIYC_API_BASE to your hosted backend URL.
    const configuredApiBase =
      typeof window.CMIYC_API_BASE === "string"
        ? window.CMIYC_API_BASE.trim()
        : "";

    const API_BASE = (
      configuredApiBase || "http://localhost:3001"
    ).replace(/\/+$/, "");

    const claimForm = document.getElementById("claim-form");
    const submitBtn =
      claimForm?.querySelector('button[type="submit"]') || null;

    const transactionsBody = document.querySelector(
      "#database .db-table tbody"
    );

    const fieldMap = {
      orderNumber: document.getElementById("order-no"),
      expectedAmount: document.getElementById("expected-amount"),
      amountPaid: document.getElementById("amount-paid"),
      recipientName: document.getElementById("recipient-name"),
      accountNumber: document.getElementById("account-no"),
      referenceNumber: document.getElementById("ref-no")
    };

    // Field validation
    function clearFieldError(fieldKey) {
      const input = fieldMap[fieldKey];
      if (!input) return;

      const wrapper = input.closest(".field");
      if (!wrapper) return;

      const errorEl = wrapper.querySelector(".field-error");

      wrapper.classList.remove("has-error");

      if (errorEl) {
        errorEl.textContent = "";
      }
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
        if (!wrapper) return;

        const errorEl = wrapper.querySelector(".field-error");

        wrapper.classList.add("has-error");

        if (errorEl) {
          errorEl.textContent = String(
            message ?? "Please check this field."
          );
        }
      });
    }

    // Clear errors when users edit their inputs
    Object.entries(fieldMap).forEach(([fieldKey, input]) => {
      if (!input) return;

      input.addEventListener("input", () => {
        clearFieldError(fieldKey);
      });
    });

    // Database variables
    let allTransactions = [];
    let activeTransactionFilter = "all";

    const totalClaimsEl = document.getElementById("total-claims");
    const verifiedCountEl = document.getElementById("verified-count");
    const mismatchCountEl = document.getElementById("mismatch-count");

    const databaseAlert = document.getElementById("database-alert");
    const databaseAlertText = document.getElementById(
      "database-alert-text"
    );

    const connectionDot = document.getElementById("connection-dot");
    const connectionLabel = document.getElementById("connection-label");

    const filterButtons = document.querySelectorAll(
      "[data-status-filter]"
    );

    const retryDatabaseBtn = document.getElementById(
      "retry-database-btn"
    );

    // Verification result elements
    const verificationResult = document.getElementById(
      "verification-result"
    );

    const verificationResultIcon = document.getElementById(
      "verification-result-icon"
    );

    const verificationResultTitle = document.getElementById(
      "verification-result-title"
    );

    const verificationResultMessage = document.getElementById(
      "verification-result-message"
    );

    function showVerificationResult(type, title, message) {
      if (!verificationResult) return;

      verificationResult.hidden = false;

      verificationResult.className =
        `result-banner ${type || ""}`.trim();

      if (verificationResultIcon) {
        verificationResultIcon.textContent =
          type === "success"
            ? "check_circle"
            : type === "warning"
              ? "warning"
              : type === "error"
                ? "error"
                : "info";
      }

      if (verificationResultTitle) {
        verificationResultTitle.textContent = title || "";
      }

      if (verificationResultMessage) {
        verificationResultMessage.textContent = message || "";
      }
    }

    function clearVerificationResult() {
      if (!verificationResult) return;

      verificationResult.hidden = true;
      verificationResult.className = "result-banner";
    }

    // Prevent HTML injection when displaying database records
    function escapeHTML(value) {
      return String(value ?? "").replace(/[&<>"']/g, (character) => ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#39;"
      })[character]);
    }

    // Database connection indicator
    function setDatabaseConnection(isOnline, message = "") {
      if (connectionDot) {
        connectionDot.classList.toggle("online", isOnline);
        connectionDot.classList.toggle("offline", !isOnline);
        connectionDot.classList.remove("checking");
      }

      if (connectionLabel) {
        connectionLabel.textContent = isOnline
          ? "Connected to Supabase"
          : "Backend unavailable";
      }

      if (databaseAlert) {
        databaseAlert.classList.toggle("hidden", isOnline);
      }

      if (!isOnline && databaseAlertText) {
        databaseAlertText.textContent =
          message ||
          "Backend unreachable on port 3001. Start the backend and try again.";
      }
    }

    // Update transaction statistics
    function updateTransactionSummary() {
      const verified = allTransactions.filter(
        (row) => row.status === "Verified"
      ).length;

      const mismatches = allTransactions.filter(
        (row) => row.status === "Mismatch"
      ).length;

      if (totalClaimsEl) {
        totalClaimsEl.textContent = allTransactions.length;
      }

      if (verifiedCountEl) {
        verifiedCountEl.textContent = verified;
      }

      if (mismatchCountEl) {
        mismatchCountEl.textContent = mismatches;
      }
    }

    // Currency formatting
    function formatPHP(value) {
      if (value === null || value === undefined || value === "") {
        return "—";
      }

      const amount = Number(value);

      if (!Number.isFinite(amount)) {
        return "—";
      }

      return `PHP ${amount.toLocaleString("en-PH", {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2
      })}`;
    }

    // Render transaction records
    function renderTransactions() {
      if (!transactionsBody) return;

      const filteredRows = allTransactions.filter((row) => {
        if (activeTransactionFilter === "verified") {
          return row.status === "Verified";
        }

        if (activeTransactionFilter === "mismatch") {
          return row.status === "Mismatch";
        }

        return true;
      });

      if (!filteredRows.length) {
        const message = allTransactions.length
          ? "No transactions match this filter."
          : "No transactions recorded yet.";

        transactionsBody.innerHTML = `
          <tr>
            <td colspan="6" class="table-message">
              ${message}
            </td>
          </tr>
        `;

        return;
      }

      transactionsBody.innerHTML = filteredRows.map((row) => {
        const badgeClass =
          row.status === "Verified"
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
            <td>${formatPHP(row.expected_amount)}</td>
            <td>${formatPHP(row.amount_paid)}</td>
            <td>
              <span class="badge ${badgeClass}">
                ${escapeHTML(row.status)}
              </span>
            </td>
          </tr>
        `;
      }).join("");
    }

    // Load transactions from backend
    async function loadTransactions() {
      if (!transactionsBody) {
        console.warn(
          "Transaction table was not found. Skipping database loading."
        );
        return;
      }

      if (connectionLabel) {
        connectionLabel.textContent = "Checking connection";
      }

      if (connectionDot) {
        connectionDot.classList.remove("online", "offline");
        connectionDot.classList.add("checking");
      }

      try {
        const res = await fetch(
          `${API_BASE}/api/transactions`,
          {
            headers: {
              Accept: "application/json"
            },
            cache: "no-store"
          }
        );

        const result = await res.json().catch(() => ({}));

        if (!res.ok || !result.success) {
          throw new Error(
            result.message || "Could not load transactions."
          );
        }

        allTransactions = Array.isArray(result.data)
          ? result.data
          : [];

        updateTransactionSummary();
        renderTransactions();
        setDatabaseConnection(true);

      } catch (err) {
        console.error("Failed to fetch transactions:", err);

        allTransactions = [];

        updateTransactionSummary();

        setDatabaseConnection(
          false,
          "Could not reach the backend. Check that it is running and that the API URL is configured correctly."
        );

        transactionsBody.innerHTML = `
          <tr>
            <td colspan="6" class="table-message">
              Unable to load transactions.
              Check that the backend is running.
            </td>
          </tr>
        `;
      }
    }

    // Transaction filters
    filterButtons.forEach((button) => {
      button.addEventListener("click", () => {
        activeTransactionFilter = button.dataset.statusFilter;

        filterButtons.forEach((filterButton) => {
          const isActive = filterButton === button;

          filterButton.classList.toggle("active", isActive);

          filterButton.setAttribute(
            "aria-pressed",
            String(isActive)
          );
        });

        renderTransactions();
      });
    });

    // Retry database connection
    if (retryDatabaseBtn) {
      retryDatabaseBtn.addEventListener("click", loadTransactions);
    }

    // Refresh records when Database page opens
    document
      .querySelector('[data-page="database"]')
      ?.addEventListener("click", () => {
        loadTransactions();
      });

    // Initial database loading
    if (transactionsBody) {
      loadTransactions();
    }

    // ======================================
    // DFA STATE TRANSITION DIAGRAMS
    // ======================================

    const dfaFieldSelect = document.getElementById(
      "dfa-field-select"
    );

    const dfaCanvas = document.getElementById("dfa-canvas");
    const dfaTrace = document.getElementById("dfa-trace");
    const dfaVerdict = document.getElementById("dfa-verdict");

    const dfaInputTape = document.getElementById(
      "dfa-input-tape"
    );

    const ASSIGNED_DFA_FIELDS = [
      "orderNumber",
      "expectedAmount",
      "amountPaid",
      "recipientName",
      "accountNumber",
      "referenceNumber"
    ];

    const DFA_STEP_DELAY_MS = 650;

    let activeDfaField =
      dfaFieldSelect?.value || "orderNumber";

    let dfaRunCounter = 0;
    let lastSubmittedPayload = null;

    const dfaResultsCache = {};

    const delay = (ms) =>
      new Promise((resolve) => setTimeout(resolve, ms));

    // Ignore spaces in GCash account and reference numbers
    const WHITESPACE_IGNORED_FIELDS = [
      "accountNumber",
      "referenceNumber"
    ];

    function normalizeFieldValue(fieldKey, rawValue) {
      const value = rawValue || "";

      return WHITESPACE_IGNORED_FIELDS.includes(fieldKey)
        ? value.replace(/\s+/g, "")
        : value;
    }

    // DFA specifications
    const DFA_SPECS = {

      // ORDER NUMBER DFA
      // Q0 start, Q5 accepting, Q6 trap

      orderNumber: {
        start: "Q0",
        accepting: ["Q5"],

        step(state, ch) {
          if (state === "Q0") {
            return ch.toUpperCase() === "O"
              ? { next: "Q1", edge: "e_0_1" }
              : { next: "Q6", edge: "e_0_6" };
          }

          if (state === "Q1") {
            return ch.toUpperCase() === "R"
              ? { next: "Q2", edge: "e_1_2" }
              : { next: "Q6", edge: "e_1_6" };
          }

          if (state === "Q2") {
            return ch.toUpperCase() === "D"
              ? { next: "Q3", edge: "e_2_3" }
              : { next: "Q6", edge: "e_2_6" };
          }

          if (state === "Q3") {
            return ch === "-"
              ? { next: "Q4", edge: "e_3_4" }
              : { next: "Q6", edge: "e_3_6" };
          }

          if (state === "Q4") {
            return /\d/.test(ch)
              ? { next: "Q5", edge: "e_4_5" }
              : { next: "Q6", edge: "e_4_6" };
          }

          if (state === "Q5") {
            return /\d/.test(ch)
              ? { next: "Q5", edge: "e_5_5" }
              : { next: "Q6", edge: "e_5_6" };
          }

          return {
            next: "Q6",
            edge: "e_6_6"
          };
        },

        renderSvg() {
          return `
            <svg viewBox="0 0 620 275">
              <defs>
                <marker id="arr" viewBox="0 0 10 10"
                  refX="5" refY="5"
                  markerWidth="6" markerHeight="6"
                  orient="auto-start-reverse">
                  <path d="M 0 1 L 10 5 L 0 9 z"
                    fill="currentColor" />
                </marker>
              </defs>

              <text x="14" y="76" class="dfa-edge-label">START</text>

              <line id="e_start"
                x1="52" y1="72" x2="74" y2="72"
                class="dfa-edge"
                marker-end="url(#arr)" />

              <line id="e_0_1"
                x1="115" y1="72" x2="158" y2="72"
                class="dfa-edge"
                marker-end="url(#arr)" />
              <text x="136.5" y="62" class="dfa-edge-label">O</text>

              <line id="e_1_2"
                x1="199" y1="72" x2="242" y2="72"
                class="dfa-edge"
                marker-end="url(#arr)" />
              <text x="220.5" y="62" class="dfa-edge-label">R</text>

              <line id="e_2_3"
                x1="283" y1="72" x2="326" y2="72"
                class="dfa-edge"
                marker-end="url(#arr)" />
              <text x="304.5" y="62" class="dfa-edge-label">D</text>

              <line id="e_3_4"
                x1="367" y1="72" x2="410" y2="72"
                class="dfa-edge"
                marker-end="url(#arr)" />
              <text x="388.5" y="62" class="dfa-edge-label">-</text>

              <line id="e_4_5"
                x1="451" y1="72" x2="497" y2="72"
                class="dfa-edge"
                marker-end="url(#arr)" />
              <text x="474" y="62" class="dfa-edge-label">0..9</text>

              <path id="e_5_5"
                d="M 513 51 C 513 15, 551 15, 536 52"
                class="dfa-edge"
                marker-end="url(#arr)" />
              <text x="532" y="13" class="dfa-edge-label">0..9</text>

              <line id="e_0_6"
                x1="111" y1="86" x2="328" y2="193"
                class="dfa-edge"
                marker-end="url(#arr)" />

              <line id="e_1_6"
                x1="191" y1="88" x2="332" y2="189"
                class="dfa-edge"
                marker-end="url(#arr)" />

              <line id="e_2_6"
                x1="272" y1="90" x2="338" y2="186"
                class="dfa-edge"
                marker-end="url(#arr)" />

              <line id="e_3_6"
                x1="348" y1="91" x2="348" y2="183"
                class="dfa-edge"
                marker-end="url(#arr)" />

              <line id="e_4_6"
                x1="422" y1="89" x2="358" y2="186"
                class="dfa-edge"
                marker-end="url(#arr)" />

              <line id="e_5_6"
                x1="506" y1="89" x2="365" y2="192"
                class="dfa-edge"
                marker-end="url(#arr)" />

              <text x="195" y="152" class="dfa-edge-label">invalid</text>

              <path id="e_6_6"
                d="M 364 219 C 384 252, 312 252, 332 219"
                class="dfa-edge"
                marker-end="url(#arr)" />

              <text x="348" y="262" class="dfa-edge-label">invalid</text>

              <g id="state_Q0" class="dfa-state">
                <circle cx="96" cy="72" r="19" class="dfa-node-outer" />
                <text x="96" y="72" class="dfa-node-label">Q0</text>
              </g>

              <g id="state_Q1" class="dfa-state">
                <circle cx="180" cy="72" r="19" class="dfa-node-outer" />
                <text x="180" y="72" class="dfa-node-label">Q1</text>
              </g>

              <g id="state_Q2" class="dfa-state">
                <circle cx="264" cy="72" r="19" class="dfa-node-outer" />
                <text x="264" y="72" class="dfa-node-label">Q2</text>
              </g>

              <g id="state_Q3" class="dfa-state">
                <circle cx="348" cy="72" r="19" class="dfa-node-outer" />
                <text x="348" y="72" class="dfa-node-label">Q3</text>
              </g>

              <g id="state_Q4" class="dfa-state">
                <circle cx="432" cy="72" r="19" class="dfa-node-outer" />
                <text x="432" y="72" class="dfa-node-label">Q4</text>
              </g>

              <g id="state_Q5" class="dfa-state">
                <circle cx="522" cy="72" r="22" class="dfa-node-outer" />
                <circle cx="522" cy="72" r="17" class="dfa-node-inner" />
                <text x="522" y="72" class="dfa-node-label">Q5</text>
              </g>

              <g id="state_Q6" class="dfa-state">
                <circle cx="348" cy="205" r="19" class="dfa-node-outer" />
                <text x="348" y="205" class="dfa-node-label">Q6</text>
              </g>
            </svg>
          `;
        }
      },

      // EXPECTED AMOUNT DFA
      expectedAmount: buildAmountSpec("Q7", "Q8", "Q9", "Q10"),

      // AMOUNT PAID DFA
      amountPaid: buildAmountSpec("Q11", "Q12", "Q13", "Q14"),

      // RECIPIENT NAME DFA
      recipientName: {
        start: "Q15",
        accepting: ["Q16"],

        step(state, ch) {
          if (state === "Q15") {
            return /^[A-Za-z]$/.test(ch)
              ? { next: "Q16", edge: "e_15_16" }
              : { next: "Q17", edge: "e_15_inv" };
          }

          if (state === "Q16") {
            return /^[A-Za-z. ]$/.test(ch)
              ? { next: "Q16", edge: "e_16_16" }
              : { next: "Q17", edge: "e_16_inv" };
          }

          return {
            next: "Q17",
            edge: "e_inv_inv"
          };
        },

        renderSvg() {
          return `
            <svg viewBox="0 0 480 245">
              <defs>
                <marker id="arr-r" viewBox="0 0 10 10"
                  refX="5" refY="5"
                  markerWidth="6" markerHeight="6"
                  orient="auto-start-reverse">
                  <path d="M 0 1 L 10 5 L 0 9 z"
                    fill="currentColor" />
                </marker>
              </defs>

              <text x="14" y="84" class="dfa-edge-label">START</text>

              <line id="e_start"
                x1="54" y1="80" x2="82" y2="80"
                class="dfa-edge"
                marker-end="url(#arr-r)" />

              <line id="e_15_16"
                x1="123" y1="80" x2="263" y2="80"
                class="dfa-edge"
                marker-end="url(#arr-r)" />

              <text x="193" y="68" class="dfa-edge-label">
                a..z, A..Z
              </text>

              <path id="e_16_16"
                d="M 278 57 C 278 14, 326 14, 307 57"
                class="dfa-edge"
                marker-end="url(#arr-r)" />

              <text x="302" y="11" class="dfa-edge-label">
                a..z, A..Z, ., &lt;space&gt;
              </text>

              <line id="e_15_inv"
                x1="118" y1="97" x2="188" y2="165"
                class="dfa-edge"
                marker-end="url(#arr-r)" />

              <line id="e_16_inv"
                x1="276" y1="99" x2="216" y2="164"
                class="dfa-edge"
                marker-end="url(#arr-r)" />

              <text x="135" y="142" class="dfa-edge-label">invalid</text>
              <text x="268" y="148" class="dfa-edge-label">invalid</text>

              <path id="e_inv_inv"
                d="M 218 193 C 238 224, 168 224, 188 193"
                class="dfa-edge"
                marker-end="url(#arr-r)" />

              <text x="203" y="234" class="dfa-edge-label">invalid</text>

              <g id="state_Q15" class="dfa-state">
                <circle cx="103" cy="80" r="20" class="dfa-node-outer" />
                <text x="103" y="80" class="dfa-node-label">Q15</text>
              </g>

              <g id="state_Q16" class="dfa-state">
                <circle cx="290" cy="80" r="24" class="dfa-node-outer" />
                <circle cx="290" cy="80" r="19" class="dfa-node-inner" />
                <text x="290" y="80" class="dfa-node-label">Q16</text>
              </g>

              <g id="state_Q17" class="dfa-state">
                <circle cx="203" cy="179" r="20" class="dfa-node-outer" />
                <text x="203" y="179" class="dfa-node-label">Q17</text>
              </g>
            </svg>
          `;
        }
      },

      // GCASH ACCOUNT NUMBER DFA
      // 09 + 9 digits (11 total)
      accountNumber: buildChainSpec({
        states: Array.from(
          { length: 12 },
          (_, i) => `Q${18 + i}`
        ),

        trap: "Q30",

        trapEdges: {
          Q18: "1-9",
          Q19: "0-8",
          Q29: "0-9"
        },

        transitions: [
          {
            label: "0",
            test: (ch) => ch === "0"
          },
          {
            label: "9",
            test: (ch) => ch === "9"
          },
          ...Array(9).fill({
            label: "0-9",
            test: (ch) => /^\d$/.test(ch)
          })
        ],

        loopLabel: "0-9"
      }),

      // GCASH REFERENCE NUMBER DFA
      // Exactly 13 digits
      referenceNumber: buildChainSpec({
        states: Array.from(
          { length: 14 },
          (_, i) => `Q${31 + i}`
        ),

        trap: "Q45",

        trapEdges: {
          Q44: "0-9 (extra digit)"
        },

        transitions: Array(13).fill({
          label: "0-9",
          test: (ch) => /^\d$/.test(ch)
        }),

        loopLabel: "0-9 (extra digit)"
      })
    };

    // Amount DFA builder
    function buildAmountSpec(s0, s1, s2, s3) {
      return {
        start: s0,
        accepting: [s1, s3],

        step(state, ch, ctx) {
          if (state === s0) {
            return /\d/.test(ch)
              ? { next: s1, edge: `e_${s0}_${s1}` }
              : {
                  next: s0,
                  edge: null,
                  reject: true
                };
          }

          if (state === s1) {
            if (/\d/.test(ch)) {
              return {
                next: s1,
                edge: `e_${s1}_${s1}`
              };
            }

            if (ch === ".") {
              return {
                next: s2,
                edge: `e_${s1}_${s2}`
              };
            }

            return {
              next: s1,
              edge: null,
              reject: true
            };
          }

          if (state === s2) {
            if (/\d/.test(ch)) {
              ctx.decCount = 1;

              return {
                next: s3,
                edge: `e_${s2}_${s3}`
              };
            }

            return {
              next: s2,
              edge: null,
              reject: true
            };
          }

          if (state === s3) {
            if (/\d/.test(ch) && ctx.decCount < 2) {
              ctx.decCount += 1;

              return {
                next: s3,
                edge: `e_${s3}_${s3}`
              };
            }

            return {
              next: s3,
              edge: null,
              reject: true
            };
          }

          return {
            next: state,
            edge: null,
            reject: true
          };
        },

        renderSvg() {
          return `
            <svg viewBox="0 0 520 190">
              <defs>
                <marker id="arr-a" viewBox="0 0 10 10"
                  refX="5" refY="5"
                  markerWidth="6" markerHeight="6"
                  orient="auto-start-reverse">
                  <path d="M 0 1 L 10 5 L 0 9 z"
                    fill="currentColor" />
                </marker>
              </defs>

              <text x="12" y="114" class="dfa-edge-label">START</text>

              <line id="e_start"
                x1="52" y1="110" x2="76" y2="110"
                class="dfa-edge"
                marker-end="url(#arr-a)" />

              <line id="e_${s0}_${s1}"
                x1="116" y1="110" x2="187" y2="110"
                class="dfa-edge"
                marker-end="url(#arr-a)" />

              <text x="151.5" y="98" class="dfa-edge-label">0..9</text>

              <path id="e_${s1}_${s1}"
                d="M 206 88 C 206 46, 246 46, 229 88"
                class="dfa-edge"
                marker-end="url(#arr-a)" />

              <text x="226" y="40" class="dfa-edge-label">0..9</text>

              <line id="e_${s1}_${s2}"
                x1="236" y1="110" x2="307" y2="110"
                class="dfa-edge"
                marker-end="url(#arr-a)" />

              <text x="271.5" y="98" class="dfa-edge-label">.</text>

              <line id="e_${s2}_${s3}"
                x1="347" y1="110" x2="418" y2="110"
                class="dfa-edge"
                marker-end="url(#arr-a)" />

              <text x="382.5" y="98" class="dfa-edge-label">0..9</text>

              <path id="e_${s3}_${s3}"
                d="M 437 88 C 437 46, 477 46, 460 88"
                class="dfa-edge"
                marker-end="url(#arr-a)" />

              <text x="457" y="40" class="dfa-edge-label">0..9</text>

              <g id="state_${s0}" class="dfa-state">
                <circle cx="96" cy="110" r="20" class="dfa-node-outer" />
                <text x="96" y="110" class="dfa-node-label">${s0}</text>
              </g>

              <g id="state_${s1}" class="dfa-state">
                <circle cx="214" cy="110" r="23" class="dfa-node-outer" />
                <circle cx="214" cy="110" r="18" class="dfa-node-inner" />
                <text x="214" y="110" class="dfa-node-label">${s1}</text>
              </g>

              <g id="state_${s2}" class="dfa-state">
                <circle cx="327" cy="110" r="20" class="dfa-node-outer" />
                <text x="327" y="110" class="dfa-node-label">${s2}</text>
              </g>

              <g id="state_${s3}" class="dfa-state">
                <circle cx="445" cy="110" r="23" class="dfa-node-outer" />
                <circle cx="445" cy="110" r="18" class="dfa-node-inner" />
                <text x="445" y="110" class="dfa-node-label">${s3}</text>
              </g>
            </svg>
          `;
        }
      };
    }

    // Generic linear-chain DFA builder
    function buildChainSpec({
      states,
      trap,
      transitions,
      trapEdges,
      loopLabel = "any"
    }) {
      const trapFrom = Object.keys(trapEdges);
      const n = states.length;
      const last = states[n - 1];

      return {
        start: states[0],
        accepting: [last],

        step(state, ch) {
          const idx = states.indexOf(state);

          if (idx === -1) {
            return {
              next: trap,
              edge: `e_${trap}_${trap}`
            };
          }

          if (
            idx < transitions.length &&
            transitions[idx].test(ch)
          ) {
            const next = states[idx + 1];

            return {
              next,
              edge: `e_${state}_${next}`
            };
          }

          if (trapFrom.includes(state)) {
            return {
              next: trap,
              edge: `e_${state}_${trap}`
            };
          }

          return {
            next: state,
            edge: null,
            reject: true
          };
        },

        // Snake layout: five states per row.
        // Rows alternate left-to-right and right-to-left.
        renderSvg() {
          const PER_ROW = 5;
          const gap = 100;
          const x0 = 80;
          const rowGap = 90;
          const r = 17;

          const n = states.length;
          const lastRow = Math.floor((n - 1) / PER_ROW);

          const colOf = (i) => {
            const row = Math.floor(i / PER_ROW);
            const c = i % PER_ROW;

            return row % 2 === 0
              ? c
              : PER_ROW - 1 - c;
          };

          const rowOf = (i) => Math.floor(i / PER_ROW);

          const trapIdx = Object.keys(trapEdges)
            .map((st) => states.indexOf(st))
            .sort((p, q) => p - q);

          const elbows = trapIdx.filter(
            (i) => rowOf(i) !== lastRow
          );

          const straight = trapIdx.filter(
            (i) => rowOf(i) === lastRow
          );

          const m = elbows.length;

          const routeY = (k) => 20 + k * 22;

          const rowY = (row) =>
            (m > 0 ? routeY(m - 1) + 55 : 50) +
            row * rowGap;

          const trapCol = Math.max(
            PER_ROW - 1,
            colOf(n - 1) + 2
          );

          const cxMax = x0 + trapCol * gap;

          const width =
            m > 0
              ? cxMax + 36 + m * 26 + 24
              : cxMax + 60;

          const px = (i) => x0 + colOf(i) * gap;
          const py = (i) => rowY(rowOf(i));

          const rad = (i) =>
            i === n - 1 ? r + 3 : r;

          const tx = cxMax;
          const ty = rowY(lastRow);
          const tr = r;

          const height = ty + 95;

          const lbl = (x, y, text) =>
            `<text x="${x}" y="${y}" class="dfa-edge-label" style="text-anchor:middle">${text}</text>`;

          let svg = `
            <svg viewBox="0 0 ${width} ${height}">
              <defs>
                <marker id="arr-d" viewBox="0 0 10 10"
                  refX="5" refY="5"
                  markerWidth="6" markerHeight="6"
                  orient="auto-start-reverse">
                  <path d="M 0 1 L 10 5 L 0 9 z"
                    fill="currentColor" />
                </marker>
              </defs>

              <text x="8" y="${py(0) + 4}"
                class="dfa-edge-label">START</text>

              <line id="e_start"
                x1="42" y1="${py(0)}"
                x2="${px(0) - r - 3}"
                y2="${py(0)}"
                class="dfa-edge"
                marker-end="url(#arr-d)" />
          `;

          // Main snake chain
          for (let i = 0; i < transitions.length; i++) {
            const ax = px(i);
            const ay = py(i);

            const bx = px(i + 1);
            const by = py(i + 1);

            const len =
              Math.hypot(bx - ax, by - ay) || 1;

            const ux = (bx - ax) / len;
            const uy = (by - ay) / len;

            const x1 = ax + ux * rad(i);
            const y1 = ay + uy * rad(i);

            const x2 =
              bx - ux * (rad(i + 1) + 2);

            const y2 =
              by - uy * (rad(i + 1) + 2);

            svg += `
              <line
                id="e_${states[i]}_${states[i + 1]}"
                x1="${x1}" y1="${y1}"
                x2="${x2}" y2="${y2}"
                class="dfa-edge"
                marker-end="url(#arr-d)"
              />
            `;

            if (uy === 0) {
              svg += lbl(
                (x1 + x2) / 2,
                y1 - 10,
                transitions[i].label
              );
            } else {
              svg += `
                <text
                  x="${x1 + 10}"
                  y="${(y1 + y2) / 2 + 4}"
                  class="dfa-edge-label"
                  style="text-anchor:start">
                  ${transitions[i].label}
                </text>
              `;
            }
          }

          // Trap edges from states in the last row
          straight.forEach((i) => {
            const x1 = px(i) + rad(i);
            const x2 = tx - tr - 3;
            const y = ty;

            svg += `
              <line
                id="e_${states[i]}_${trap}"
                x1="${x1}" y1="${y}"
                x2="${x2}" y2="${y}"
                class="dfa-edge"
                marker-end="url(#arr-d)"
              />
            `;

            svg += lbl(
              (x1 + x2) / 2,
              y - 10,
              trapEdges[states[i]]
            );
          });

          // Trap edges from earlier states
          elbows.forEach((i, k) => {
            const yk = routeY(k);

            const xm =
              cxMax + 36 + (m - 1 - k) * 26 + 26;

            const yEnd =
              ty + ((m - 1) / 2 - k) * 16;

            const xEnd =
              tx +
              Math.sqrt(
                tr * tr - (yEnd - ty) * (yEnd - ty)
              ) +
              3;

            svg += `
              <path
                id="e_${states[i]}_${trap}"
                d="
                  M ${px(i)} ${py(i) - rad(i)}
                  L ${px(i)} ${yk}
                  L ${xm} ${yk}
                  L ${xm} ${yEnd}
                  L ${xEnd} ${yEnd}
                "
                class="dfa-edge"
                style="fill:none"
                marker-end="url(#arr-d)"
              />
            `;

            svg += lbl(
              px(i) + 40,
              yk - 5,
              trapEdges[states[i]]
            );
          });

          // Trap self-loop
          svg += `
            <path
              id="e_${trap}_${trap}"
              d="
                M ${tx + 12} ${ty + 14}
                C ${tx + 34} ${ty + 50},
                  ${tx - 34} ${ty + 50},
                  ${tx - 12} ${ty + 14}
              "
              class="dfa-edge"
              marker-end="url(#arr-d)"
            />

            ${lbl(tx, ty + 62, loopLabel)}
          `;

          // State nodes
          states.forEach((st, i) => {
            const isFinal = i === n - 1;

            svg += `
              <g id="state_${st}" class="dfa-state">
                <circle
                  cx="${px(i)}"
                  cy="${py(i)}"
                  r="${rad(i)}"
                  class="dfa-node-outer"
                />

                ${
                  isFinal
                    ? `<circle
                        cx="${px(i)}"
                        cy="${py(i)}"
                        r="${r - 2}"
                        class="dfa-node-inner"
                      />`
                    : ""
                }

                <text
                  x="${px(i)}"
                  y="${py(i)}"
                  class="dfa-node-label">
                  ${st}
                </text>
              </g>
            `;
          });

          svg += `
            <g id="state_${trap}" class="dfa-state">
              <circle
                cx="${tx}"
                cy="${ty}"
                r="${tr}"
                class="dfa-node-outer"
              />

              <text
                x="${tx}"
                y="${ty}"
                class="dfa-node-label">
                ${trap}
              </text>
            </g>
            </svg>
          `;

          return svg;
        }
      };
    }

    // Paint DFA states and transitions
    function paintDfaState(stateId, mode, edgeId = null) {
      if (!dfaCanvas) return;

      dfaCanvas
        .querySelectorAll(".dfa-state")
        .forEach((el) => {
          el.classList.remove(
            "active",
            "accepted",
            "rejected"
          );
        });

      dfaCanvas
        .querySelectorAll(".dfa-edge")
        .forEach((el) => {
          el.classList.remove(
            "active",
            "accepted",
            "rejected"
          );
        });

      if (stateId) {
        const stateEl = dfaCanvas.querySelector(
          `#state_${stateId}`
        );

        if (stateEl) {
          stateEl.classList.add(mode);
        }
      }

      if (edgeId) {
        const edgeEl = dfaCanvas.querySelector(
          `#${edgeId}`
        );

        if (edgeEl) {
          edgeEl.classList.add(mode);
        }
      }
    }

    // Render initial DFA diagram
    function renderDfaBase(fieldKey) {
      activeDfaField = fieldKey;

      if (!dfaCanvas) return false;

      if (dfaFieldSelect) {
        dfaFieldSelect.value = fieldKey;
      }

      const spec = DFA_SPECS[fieldKey];

      if (!spec) {
        dfaCanvas.innerHTML = `
          <p class="dfa-unassigned">
            DFA diagram for this field is not assigned to you yet.
          </p>
        `;

        if (dfaTrace) {
          dfaTrace.textContent =
            "No visual assigned for this field.";
        }

        if (dfaVerdict) {
          dfaVerdict.textContent = "N/A";
          dfaVerdict.className = "dfa-verdict idle";
        }

        return false;
      }

      dfaCanvas.innerHTML = spec.renderSvg();

      paintDfaState(
        spec.start,
        "active",
        "e_start"
      );

      if (dfaInputTape) {
        dfaInputTape.textContent = "(empty)";
      }

      if (dfaTrace) {
        dfaTrace.textContent =
          `Ready at ${spec.start}. Submit form to step through input.`;
      }

      if (dfaVerdict) {
        dfaVerdict.textContent = "Idle";
        dfaVerdict.className = "dfa-verdict idle";
      }

      return true;
    }

    // Calculate DFA transitions
    function computeDfaSteps(fieldKey, rawInput) {
      const rawValue = normalizeFieldValue(
        fieldKey,
        rawInput
      );

      const spec = DFA_SPECS[fieldKey];

      if (!spec) {
        return {
          steps: [],
          finalState: null,
          lastEdge: null,
          accepted: false
        };
      }

      const ctx = {
        decCount: 0
      };

      let current = spec.start;

      const steps = [
        {
          state: current,
          edge: "e_start",
          char: null,
          failed: false
        }
      ];

      if (!rawValue.length) {
        return {
          steps,
          finalState: current,
          lastEdge: "e_start",
          accepted: false
        };
      }

      for (const ch of rawValue) {
        const res = spec.step(current, ch, ctx);

        if (res.reject) {
          steps.push({
            state: current,
            edge: res.edge,
            char: ch,
            failed: true
          });

          return {
            steps,
            finalState: current,
            lastEdge: res.edge,
            accepted: false
          };
        }

        current = res.next;

        steps.push({
          state: current,
          edge: res.edge,
          char: ch,
          failed: false
        });
      }

      const accepted = spec.accepting.includes(current);

      return {
        steps,
        finalState: current,
        lastEdge: steps[steps.length - 1].edge,
        accepted
      };
    }

    // Animate DFA execution
    async function animateDfaField(
      fieldKey,
      rawInput,
      runId
    ) {
      const rawValue = normalizeFieldValue(
        fieldKey,
        rawInput
      );

      const hasSpec = renderDfaBase(fieldKey);

      if (!hasSpec) return;

      if (dfaInputTape) {
        dfaInputTape.textContent = rawValue || "(empty)";
      }

      const {
        steps,
        finalState,
        lastEdge,
        accepted
      } = computeDfaSteps(fieldKey, rawValue);

      if (dfaVerdict) {
        dfaVerdict.textContent = "Parsing...";
        dfaVerdict.className = "dfa-verdict running";
      }

      for (let i = 0; i < steps.length; i++) {
        if (runId !== dfaRunCounter) return;

        const s = steps[i];

        paintDfaState(
          s.state,
          s.failed ? "rejected" : "active",
          s.edge
        );

        if (dfaTrace) {
          dfaTrace.textContent =
            s.char === null
              ? `Start at ${s.state}`
              : `Read '${s.char}' -> ${s.state}${
                  s.failed ? " (stopped)" : ""
                }`;
        }

        await delay(DFA_STEP_DELAY_MS);
      }

      if (runId !== dfaRunCounter) return;

      paintDfaState(
        finalState,
        accepted ? "accepted" : "rejected",
        lastEdge
      );

      const traceText = accepted
        ? `Accepted at ${finalState} ("${rawValue}")`
        : `Stopped at ${finalState} ("${rawValue || "empty"}")`;

      dfaResultsCache[fieldKey] = {
        finalState,
        lastEdge,
        accepted,
        traceText
      };

      if (dfaTrace) {
        dfaTrace.textContent = traceText;
      }

      if (dfaVerdict) {
        dfaVerdict.textContent = accepted
          ? "Accepted"
          : "Rejected";

        dfaVerdict.className =
          `dfa-verdict ${accepted ? "accepted" : "rejected"}`;
      }
    }

    // Run assigned DFA animations after form submission
    async function runAssignedDfaAnimations(payload) {
      lastSubmittedPayload = { ...payload };

      const runId = ++dfaRunCounter;

      for (const key of ASSIGNED_DFA_FIELDS) {
        const res = computeDfaSteps(
          key,
          payload[key] || ""
        );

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
        (key) =>
          fieldMap[key]
            ?.closest(".field")
            ?.classList.contains("has-error")
      );

      const targetField =
        ASSIGNED_DFA_FIELDS.includes(activeDfaField) &&
        !firstErrorField
          ? activeDfaField
          : firstErrorField || "orderNumber";

      await animateDfaField(
        targetField,
        payload[targetField] || "",
        runId
      );
    }

    // DFA dropdown selection
    dfaFieldSelect?.addEventListener("change", () => {
      const chosenField = dfaFieldSelect.value;

      const runId = ++dfaRunCounter;

      if (
        lastSubmittedPayload &&
        ASSIGNED_DFA_FIELDS.includes(chosenField)
      ) {
        animateDfaField(
          chosenField,
          lastSubmittedPayload[chosenField] || "",
          runId
        );
      } else {
        renderDfaBase(chosenField);
      }
    });

    // Toggle DFA diagram
    toggleBtn?.addEventListener("click", () => {
      isDiagramVisible = !isDiagramVisible;

      diagramSpace?.classList.toggle(
        "hidden",
        !isDiagramVisible
      );

      if (dfaTableStage) {
        dfaTableStage.hidden = isDiagramVisible;
      }

      toggleBtn.setAttribute(
        "aria-pressed",
        String(isDiagramVisible)
      );

      if (toggleLabel) {
        toggleLabel.textContent = isDiagramVisible
          ? "Toggle Visual: ON"
          : "Toggle Visual: OFF";
      }

      if (
        isDiagramVisible &&
        lastSubmittedPayload &&
        ASSIGNED_DFA_FIELDS.includes(activeDfaField)
      ) {
        animateDfaField(
          activeDfaField,
          lastSubmittedPayload[activeDfaField] || "",
          ++dfaRunCounter
        );
      }
    });

    // Reset form
    claimForm?.addEventListener("reset", () => {
      clearAllFieldErrors();
      clearVerificationResult();

      lastSubmittedPayload = null;
      dfaRunCounter += 1;

      Object.keys(dfaResultsCache).forEach((key) => {
        delete dfaResultsCache[key];
      });

      renderDfaBase(activeDfaField);
    });

    // ======================================
    // PAYMENT VERIFICATION
    // ======================================

    claimForm?.addEventListener(
      "submit",
      async (event) => {
        event.preventDefault();

        clearAllFieldErrors();
        clearVerificationResult();

        if (submitBtn) {
          submitBtn.disabled = true;
        }

        const payload = {
          orderNumber:
            fieldMap.orderNumber?.value.trim() || "",

          expectedAmount:
            fieldMap.expectedAmount?.value.trim() || "",

          amountPaid:
            fieldMap.amountPaid?.value.trim() || "",

          recipientName:
            fieldMap.recipientName?.value.trim() || "",

          accountNumber: normalizeFieldValue(
            "accountNumber",
            fieldMap.accountNumber?.value || ""
          ),

          referenceNumber: normalizeFieldValue(
            "referenceNumber",
            fieldMap.referenceNumber?.value || ""
          )
        };

        try {
          const res = await fetch(
            `${API_BASE}/api/claims/verify`,
            {
              method: "POST",

              headers: {
                "Content-Type": "application/json"
              },

              body: JSON.stringify(payload)
            }
          );

          const data = await res.json().catch(() => ({}));

          // Duplicate reference number
          if (
            res.status === 409 ||
            data.status === "Duplicate"
          ) {
            showFieldErrors({
              referenceNumber:
                data.message ||
                "This reference number has already been recorded."
            });

            showVerificationResult(
              "error",
              "Duplicate reference number",
              data.message ||
                "This reference number has already been recorded."
            );

          // Validation errors
          } else if (data.errors) {
            showFieldErrors(data.errors);

            showVerificationResult(
              "error",
              "Please review the highlighted fields",
              data.message ||
                "Some payment details do not match the required format."
            );

          // Successful verification
          } else if (res.ok && data.success) {

            if (data.status === "Mismatch") {
              showVerificationResult(
                "warning",
                "Claim recorded, but payment amounts do not match",
                data.message ||
                  "The claim was saved, but the order must not be approved."
              );

            } else {
              showVerificationResult(
                "success",
                "Payment claim verified",
                data.message ||
                  "The payment claim passed validation and was saved."
              );
            }

            await loadTransactions();

          // Other server errors
          } else {
            showVerificationResult(
              "error",
              "Unable to verify payment",
              data.message ||
                "The server could not verify this payment claim."
            );
          }

        } catch (err) {
          console.error("Verify request failed:", err);

          showVerificationResult(
            "error",
            "Backend connection unavailable",
            "Could not reach the verification server. Check that the backend is running and that the API URL is correct."
          );

        } finally {
          if (submitBtn) {
            submitBtn.disabled = false;
          }
        }

        // Run DFA animations after submission
        if (dfaCanvas && dfaFieldSelect) {
          runAssignedDfaAnimations(payload);
        }
      }
    );

    // Initial DFA rendering
    if (dfaCanvas && dfaFieldSelect) {
      renderDfaBase(activeDfaField);
    }
  };

  // Initialize after the HTML document is ready
  if (document.readyState === "loading") {
    document.addEventListener(
      "DOMContentLoaded",
      initializeApp,
      { once: true }
    );
  } else {
    initializeApp();
  }
})();
