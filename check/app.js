(function () {
  "use strict";
  const $ = (id) => document.getElementById(id);
  const by = (node, cls) => node.querySelector("." + cls);
  const fields = () => Array.from($("reports").children);
  const make = (tag, text, cls) => {
    const n = document.createElement(tag);
    if (text != null) n.textContent = text;
    if (cls) n.className = cls;
    return n;
  };
  const examples = {
    time: {
      name: "Synthetic example",
      variants: [
        ["By 50 ms", "Checkout p99 latency fell by 50 ms."],
        ["By 200 ms", "Checkout p99 latency fell by 200 ms."],
        ["To 200 ms", "Checkout p99 latency fell to 200 ms."],
      ],
      rows: [
        [
          "Checkout team",
          "We measured checkout p99 latency falling from 250 ms to 200 ms across 20 runs.",
        ],
        ["Search team", "Search p99 latency fell from 250 ms to 200 ms."],
      ],
    },
    python: {
      name: "Public summaries",
      variants: [
        [
          "25% average",
          "CPython 3.11 was 25% faster on average than 3.10 in benchmarks.",
        ],
        ["Any gain", "CPython 3.11 ran faster than 3.10 on tested workloads."],
        ["Our traffic", "CPython 3.11 ran faster than 3.10 on our workloads."],
      ],
      rows: [
        [
          "Python documentation",
          "The CPython team measured a 25% average speedup for CPython 3.11 over 3.10 on pyperformance using GCC builds on Ubuntu Linux.",
        ],
        [
          "AWS Compute Blog",
          "AWS cites the Python community's benchmarks in the Python documentation for a 25% average speedup in CPython 3.11 over 3.10.",
          "p1",
        ],
        [
          "Real Python",
          "Real Python attributes the 25% average performance gain for CPython 3.11 over 3.10 to the Python documentation and recommends testing your own code.",
          "p1",
        ],
        [
          "Phoronix",
          "Phoronix ran fresh benchmarks on a Ryzen 9 5950X with GCC 12 and Ubuntu 22.10. CPython 3.11.0 was faster than 3.10.6 in these tests.",
        ],
      ],
    },
  };
  let example = null,
    current = null,
    job = null,
    live = false,
    native = false;
  const loopback =
    ["127.0.0.1", "localhost", "[::1]"].includes(location.hostname) &&
    /^https?:$/.test(location.protocol);
  const id = (i) => "p" + (i + 1);
  const reports = $("reports");
  function redraw(removed = -1) {
    const cards = fields();
    cards.forEach((card, i) => {
      const label = "Report " + (i + 1);
      card.querySelector("legend").textContent = label;
      by(card, "remove").setAttribute("aria-label", "Remove report " + (i + 1));
      by(card, "remove").hidden = cards.length === 1;
      const sel = by(card, "link");
      let target = sel.value ? Number(sel.value.slice(1)) - 1 : -1;
      if (removed >= 0) {
        if (target === removed) target = -2;
        else if (target > removed) target--;
      }
      const opts = [new Option("Original or unknown source", "")];
      cards.forEach((other, k) => {
        if (k !== i)
          opts.push(
            new Option(
              "Cites report " +
                (k + 1) +
                (by(other, "publisher").value.trim()
                  ? " · " + by(other, "publisher").value.trim().slice(0, 35)
                  : ""),
              id(k),
            ),
          );
      });
      if (target === -2 || sel.value === "missing")
        opts.push(new Option("Source removed. Choose again", "missing"));
      const old = sel.value;
      sel.replaceChildren(...opts);
      sel.value =
        target === -2 || old === "missing"
          ? "missing"
          : target < 0
            ? ""
            : id(target);
    });
    $("add").disabled = cards.length >= 8;
    $("limit").textContent = cards.length + " of 8";
  }
  function append(name = "", text = "") {
    const row = $("report").content.firstElementChild.cloneNode(true);
    by(row, "publisher").value = name;
    by(row, "excerpt").value = text;
    by(row, "publisher").addEventListener("change", () => redraw());
    by(row, "remove").onclick = () => {
      if (fields().length === 1) return;
      const pos = fields().indexOf(row);
      row.remove();
      redraw(pos);
      invalidate();
      by(fields()[Math.min(pos, fields().length - 1)], "excerpt").focus();
    };
    reports.append(row);
    return row;
  }
  function clearExtra() {
    if (job) job.abort();
    job = null;
    $("extra").replaceChildren();
    $("stop").hidden = true;
    $("review").disabled = false;
  }
  function status() {
    for (const key of Object.keys(examples))
      $("sample-" + key).setAttribute("aria-pressed", String(example === key));
    for (const b of $("variants").children)
      b.setAttribute(
        "aria-pressed",
        String($("claim").value === b.dataset.claim),
      );
    $("origin").textContent = example ? examples[example].name : "Custom input";
  }
  function invalidate(keepVariants = false) {
    clearExtra();
    current = null;
    example = null;
    $("rows").replaceChildren();
    $("next").hidden = true;
    $("error").hidden = true;
    $("outcome").textContent = "Ready to check";
    $("verdict").textContent =
      "Enter a claim and at least one report, then choose Check claim.";
    if (!keepVariants) $("variants").replaceChildren();
    status();
  }
  $("form").addEventListener("input", (e) =>
    invalidate(e.target === $("claim")),
  );
  reports.addEventListener("change", (e) => {
    if (e.target.matches("select")) invalidate();
  });
  $("add").onclick = () => {
    if (fields().length >= 8) return;
    const row = append();
    redraw();
    invalidate();
    by(row, "publisher").focus();
  };
  function load(key) {
    if (
      !example &&
      fields().length &&
      ($("claim").value.trim() ||
        entries().some((r) => r.publisher || r.text.trim())) &&
      !confirm(
        "Replace your current claim and reports? Unsaved text will be lost.",
      )
    )
      return;
    invalidate();
    reports.replaceChildren();
    example = key;
    const sample = examples[key];
    $("claim").value = sample?.variants[0][1] || "";
    if (!sample) {
      append();
      redraw();
      status();
      $("claim").focus();
      return;
    }
    for (const [name, text] of sample.rows) append(name, text);
    redraw();
    sample.rows.forEach((r, i) => {
      if (r[2]) by(fields()[i], "link").value = r[2];
    });
    for (const [label, claim] of sample.variants) {
      const button = make("button", label);
      button.type = "button";
      button.dataset.claim = claim;
      button.onclick = () => {
        $("claim").value = claim;
        check(true);
      };
      $("variants").append(button);
    }
    check(false);
  }
  $("clear").onclick = () => load(null);
  $("edit").onclick = () => {
    $("claim").focus({ preventScroll: true });
    document.querySelector(".samples").scrollIntoView({ block: "start" });
  };
  for (const key of Object.keys(examples))
    $("sample-" + key).onclick = () => load(key);
  function entries() {
    return fields().map((f) => ({
      publisher: by(f, "publisher").value.trim(),
      text: by(f, "excerpt").value,
      reference: by(f, "link").value,
    }));
  }
  function localOptions() {
    if (!current) return;
    $("optional").hidden = !live && !native;
    $("method").textContent = live
      ? "Send this packet to your local EchoProof server for a separate Llama 3.2 3B review with local trace details."
      : "Your browser has an on-device model. Ask it to highlight passages. Suggestions can be wrong and never change the rule count.";
    $("review").textContent = live ? "Run local Llama" : "Ask device AI";
    $("transfer").querySelector("summary").textContent = live
      ? "Export to the Evidence Lab"
      : "Use the full Llama agent";
  }
  function check(focus) {
    clearExtra();
    $("error").hidden = true;
    const values = entries();
    try {
      if (values.some((v) => v.reference === "missing"))
        throw Error(
          "A cited report was removed. Select the correct evidence source again.",
        );
      current = EchoCheck.packet($("claim").value, values);
    } catch (e) {
      invalidate();
      $("error").hidden = false;
      $("error").textContent = e.message;
      $("error").scrollIntoView({ block: "nearest" });
      return;
    }
    status();
    const results = EchoCheck.analyze(current),
      count = (state) => results.filter((r) => r.state === state).length;
    const matches = count("match"),
      repeats = count("repeat"),
      unclear = count("unknown"),
      different = count("mismatch");
    const parts = [];
    if (repeats) parts.push(repeats + " repeated");
    if (different) parts.push(different + " different");
    if (unclear) parts.push(unclear + " to review");
    $("outcome").textContent = matches
      ? matches + (matches === 1 ? " matching report" : " matching reports")
      : unclear
        ? "Needs review"
        : "No matching report";
    $("verdict").textContent =
      results.length +
      (results.length === 1 ? " report checked" : " reports checked") +
      (parts.length ? " · " + parts.join(" · ") : "") +
      ". " +
      (!matches
        ? "The supplied text does not establish this claim."
        : matches === 1
          ? "Look for an independent measurement before relying on this result."
          : "Check whether the matching reports used separate experiments.");
    const labels = {
      repeat: "Repeat",
      match: "Matches",
      unknown: "Review",
      mismatch: "No match",
    };
    $("rows").replaceChildren(
      ...results.map((r, i) => {
        const row = make("section", null, "item " + r.state),
          head = make("div", null, "itemHead");
        head.append(
          make("strong", current.passages[i].publisher),
          make("span", labels[r.state]),
        );
        row.append(head, make("p", r.reason));
        if (r.calculation) row.append(make("b", r.calculation));
        return row;
      }),
    );
    $("next").hidden = false;
    localOptions();
    if (focus) {
      $("result").focus({ preventScroll: true });
      $("result").scrollIntoView({
        block: matchMedia("(max-width: 820px)").matches ? "start" : "nearest",
      });
    }
  }
  $("form").addEventListener("submit", (e) => {
    e.preventDefault();
    check(true);
  });
  $("download").onclick = () => {
    if (!current) return;
    const url = URL.createObjectURL(
      new Blob([JSON.stringify(current, null, 2)], {
        type: "application/json",
      }),
    );
    const link = make("a");
    link.href = url;
    link.download = "echoproof-claim.json";
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 2000);
  };
  async function runLocal(packet, signal) {
    if (!loopback) throw Error();
    const response = await fetch("/api/investigate", {
      method: "POST",
      mode: "same-origin",
      redirect: "error",
      credentials: "omit",
      signal,
      headers: {
        "Content-Type": "application/json",
        "X-EchoProof-Timing": "1",
      },
      body: JSON.stringify({ packet, policy: "echoproof" }),
    });
    if (!response.ok) throw Error();
    const data = await response.json();
    const all = [
      ...data.groups.flat(),
      ...data.unresolved,
      ...data.opposing,
      ...data.irrelevant,
    ];
    if (
      data.mode !== "local" ||
      data.case_id !== packet.id ||
      data.policy !== "echoproof" ||
      data.error ||
      data.model !== "llama3.2:3b" ||
      !/^[a-f0-9]{32}$/i.test(data.trace_id) ||
      all.length !== packet.passages.length ||
      packet.passages.some(
        (p) => !all.includes(p.id) || typeof data.notes[p.id] !== "string",
      ) ||
      !Number.isFinite(data.latency_ms) ||
      data.latency_ms < 0 ||
      !data.steps.some((s) => s.kind === "model")
    )
      throw Error();
    const card = make("section");
    const title = {
      single: "One origin",
      unresolved: "Unresolved",
      corroborated: "Corroborated",
      disputed: "Disputed",
    }[data.verdict];
    if (typeof title !== "string") throw Error();
    card.append(make("strong", "Local Llama review · " + title));
    const tokens = [data.input_tokens, data.output_tokens].every(
      (t) => Number.isSafeInteger(t) && t >= 0,
    )
      ? data.input_tokens + data.output_tokens + " tokens"
      : "Tokens unavailable";
    card.append(
      make(
        "p",
        tokens +
          " · " +
          (data.latency_ms / 1000).toFixed(2) +
          " s · " +
          data.steps.filter((s) => s.kind === "tool").length +
          " tool calls",
      ),
    );
    for (const p of packet.passages)
      card.append(make("p", p.publisher + " · " + data.notes[p.id]));
    card.append(make("p", "Local trace ID"), make("code", data.trace_id));
    return [card];
  }
  $("stop").onclick = () => {
    clearExtra();
    $("extra").textContent = "Review cancelled.";
  };
  $("review").onclick = async () => {
    if (!current || job) return;
    const snapshot = current,
      local = live;
    const controller = (job = new AbortController());
    const timer = setTimeout(() => controller.abort(), local ? 110000 : 30000);
    $("review").disabled = true;
    $("stop").hidden = false;
    $("extra").textContent = local
      ? "Waiting for your local agent…"
      : "Reading on this device…";
    try {
      const rows = local
        ? await runLocal(snapshot, controller.signal)
        : (await EchoDevice.review(snapshot, controller.signal)).map((r, i) => {
            const s = make("section"),
              label = {
                candidate: "Possible match",
                different: "Different result",
                unclear: "Unclear",
              }[r.relation];
            s.append(
              make("strong", snapshot.passages[i].publisher + " · " + label),
              make("blockquote", "“" + r.quote + "”"),
            );
            return s;
          });
      if (job === controller && !controller.signal.aborted)
        $("extra").replaceChildren(...rows);
    } catch {
      if (job === controller)
        $("extra").textContent =
          (local
            ? "Local review unavailable. Check Ollama and try again."
            : "No reliable device reading was returned.") +
          " Browser results are unchanged.";
    } finally {
      clearTimeout(timer);
      if (job === controller) {
        job = null;
        $("review").disabled = false;
        $("stop").hidden = true;
        localOptions();
      }
    }
  };
  load("time");
  async function detect() {
    if (loopback) {
      try {
        const response = await fetch("/api/health", {
          mode: "same-origin",
          redirect: "error",
          credentials: "omit",
          signal: AbortSignal.timeout(3000),
        });
        const info = await response.json();
        live = info.live === true && info.trace === "local";
      } catch {}
    }
    if (!live && globalThis.EchoDevice) native = await EchoDevice.available();
    localOptions();
  }
  detect();
})();
