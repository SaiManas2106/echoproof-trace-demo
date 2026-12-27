// Deliberately narrow, inspectable rules for comparing short benchmark excerpts.
// A match describes the supplied words. It cannot certify independent replication.
(function (root) {
  "use strict";
  const norm = (v) =>
    v.toLowerCase().trim().replace(/\s+/g, " ").replace(/\.$/, "");
  const stop =
    /\b(?:no|not|never|failed|cannot|without|neither|unless|except|if|but|nor|or|forecast\w*|goal|estimate\w*|up to|at (?:least|most)|less than|more than|nearly|roughly|around|approximately|about|project(?:s|ed|ing|ion)?|expect\w*|target\w*|could|can|would|should|may|might|will|hope\w*|plan\w*|predic\w*|simulate\w*|modelled|modeled|potential\w*|promis\w*|claimed|alleged|possibly|theoretical|hypothetical|ignore|prompt|answer|suggest(?:s|ed|ing)?|aim\w*|only|contradict\w*|retract\w*|unverified|unconfirmed|denied|deny)\b|\bover \d+(?:\.\d+)?%|n['’]t\b|[~≈±<>!?]|[–—−]/;
  const attribution =
    /\b(?:cit(?:e|es|ed|ing)|echo(?:es|ed)?|repeats?|summari[sz]\w*|according to|based on|attributes?|quot(?:es|ing|ed)|quote(?! (?:retrieval|lookup|generation|processing|request|search|service|pricing)\b)|reposts?|reported by|reports? that|per the|reprints?|reproduces? the (?:figure|claim))\b/;
  const size = "(?:[1-9]\\d{0,3}(?:\\.\\d{1,6})?|0\\.\\d{1,6})";
  const study = String.raw`(?:[a-z][a-z0-9+_-]*)(?: (?:[a-z][a-z0-9+_-]*|v?\d+(?:\.\d+)*)){0,6}?`;
  const version = "v?\\d+(?:\\.\\d+)*";
  const ref = "(?:" + study + "|" + version + ")";
  const speed = new RegExp(
    "^(" +
      study +
      ") (?:(?:is|was|ran|runs|performed) )?(?:(" +
      size +
      ") ?(?:%|percent) )?(faster|slower)( on average)? (?:than|versus|vs\\.?|compared (?:to|with)) (" +
      ref +
      ")$",
  );
  const gain = new RegExp(
    "^(?:a |an )?(" +
      size +
      ") ?(?:%|percent) (average |mean )?(?:speedup|speed-up|performance gain) (?:for|in|of) (" +
      study +
      ") (?:over|versus|vs\\.?|compared (?:to|with)) (" +
      ref +
      ")$",
  );
  const throughput = new RegExp(
    "^(" +
      study +
      ") throughput (increased|rose|grew|improved|decreased|fell|dropped)(?: by)? (" +
      size +
      ") ?(?:%|percent)( on average)?$",
  );
  const rate = new RegExp(
    "^(" +
      study +
      ") (?:had |showed |delivered |achieved |saw )?(" +
      size +
      ") ?(?:%|percent) (higher|lower|more|less) throughput( on average)?(?: than (" +
      ref +
      "))?$",
  );
  const context =
    /\b(?:our|my|their|your|every|all|production|actual|future|live|will|customer|customers|everywhere)\b/;
  const qualifiers =
    /\b(?:median|p\d+|peak|maximum|best|minimum|worst|geometric|mean|average|meanwhile|only|estimated|since|across|measured|benchmark|benchmarks|faster|slower|higher|lower|than|from|to|on|over|for|in|by|during|except|new|versus|vs|compared|and|under|was|were|ran|the|is|of|as|at|with)\b/;
  const amount = (s) => (s === undefined ? null : Number(s));
  function reading(sentence) {
    let s = sentence
      .replace(
        / (?:in (?:the )?benchmarks|on tested workloads|in (?:these|the) tests)$/,
        "",
      )
      .replace(/^the /, "");
    s = s
      .replace(
        /\bon average,? (\d+(?:\.\d+)? ?(?:%|percent) (?:faster|slower)) /,
        "$1 on average ",
      )
      .replace(
        /^(?:an? )?(\d+(?:\.\d+)? ?(?:%|percent)) (increase|decrease) in (.+ throughput)$/,
        "$3 $2d by $1",
      )
      .replace(
        /^(increased|decreased) (.+ throughput) by (\d+(?:\.\d+)? ?(?:%|percent))$/,
        "$2 $1 by $3",
      );
    let type = "speed",
      side,
      name,
      other = "",
      pct,
      avg,
      m;
    if ((m = s.match(speed))) {
      [, name, pct, side, avg, other] = m;
    } else if ((m = s.match(gain))) {
      [, pct, avg, name, other] = m;
      side = "faster";
    } else if ((m = s.match(throughput))) {
      [, name, side, pct, avg] = m;
      type = "throughput";
      side = /^(increased|rose|grew|improved)$/.test(side) ? "higher" : "lower";
    } else if ((m = s.match(rate))) {
      [, name, pct, side, avg, other = ""] = m;
      type = "throughput";
      side = /^(higher|more)$/.test(side) ? "higher" : "lower";
    } else return null;
    if (qualifiers.test(name + " " + other) || (pct && !amount(pct)))
      return null;
    // Expand a version-only comparator, e.g. ‘Runner 2 … than 1’.
    if (other && new RegExp("^" + version + "$").test(other)) {
      if (!/\sv?\d+(?:\.\d+)*$/.test(name)) return null;
      other = name.replace(/\sv?\d+(?:\.\d+)*$/, " " + other);
    }
    if (
      normVersion(name) === normVersion(other) ||
      (["lower", "slower"].includes(side) && amount(pct) > 100)
    )
      return null;
    return { type, side, name, other, pct: amount(pct), avg: Boolean(avg) };
  }
  function observed(s) {
    // Strip one bounded method preamble only when the remaining sentence
    // identifies the measured product independently. Never splice two results.
    const methods = s.match(
      /^(?:we|our lab|our team) (?:measured|tested|benchmarked) ([a-z0-9 ._-]{1,125})\. ([a-z].*)$/,
    );
    if (
      methods &&
      !methods[1].includes(". ") &&
      !/\b(?:higher|lower|faster|slower|than|unchanged|fell|gain|increased|dropped|decreased|cited|failed|reduced)\b/.test(
        methods[1],
      )
    ) {
      const [subject, other] = methods[1]
        .split(/ (?:on|across|over|in) /)[0]
        .split(" against ");
      if (
        methods[2].startsWith(subject + " ") &&
        (!other || methods[2].endsWith(" than " + other))
      )
        s = methods[2];
    }
    const clean = s
      .replace(
        /^(?:(?:we|(?:the )?[a-z0-9_-]+ (?:team|lab)) (?:measured|found|observed|recorded|showed|confirmed)|(?:our |the )?(?:[a-z]+ )?(?:tests?|experiments?|benchmarks?|trials?|measurements?) (?:showed|found|recorded|measured))(?: that)? /,
        "",
      )
      .replace(/^in [1-9]\d* (?:runs|trials|tests),? /, "")
      .replace(
        / (?:across|over|in) [1-9]\d* (?:(?:benchmark|repeated|sorting|independent) )?(?:runs|trials|tests)(?: on linux)?$/,
        "",
      )
      .replace(
        / (?:across|on|over) [1-9]\d* (?:(?:input|test|sample|animation|output|benchmark) )?(?:files|archives|frames|downloads|requests|images|scenes|builds|transactions|maps|samples|tasks|pages|jobs|iterations|datasets)$/,
        "",
      )
      .replace(
        / after (?:(?:[a-z]+ ){1,3}was enabled|enabling (?:[a-z]+ ){0,2}[a-z]+)$/,
        (suffix) =>
          /\b(?:and|withdrawn|invalidated|rejected|refuted|failed|denied|disputed|reversed|rescinded|decreased|improved|increased|dropped)\b/.test(
            suffix,
          )
            ? suffix
            : "",
      )
      .replace(/^enabling (?:[a-z]+ ){1,3}(?=(?:increased|decreased) )/, "")
      .replace(
        / with the new (?:scheduler|implementation|release|update|patch|version)$/,
        "",
      )
      .replace(/ on pyperformance(?: using gcc builds on ubuntu linux)?$/, "");
    return reading(clean);
  }
  const unknown = (reason) => ({ state: "unknown", reason });
  const mismatch = (reason) => ({ state: "mismatch", reason });
  const normVersion = (s) => s.replace(/ v(?=\d)/g, " ");
  function same(wanted, actual) {
    let a = normVersion(wanted),
      b = normVersion(actual);
    // A minor-version question can be addressed by tests on its patch releases.
    return (
      a === b ||
      (/\s\d+\.\d+$/.test(a) &&
        b.startsWith(a + ".") &&
        /^\d+$/.test(b.slice(a.length + 1)))
    );
  }
  function review(claim, text) {
    if (
      typeof claim !== "string" ||
      typeof text !== "string" ||
      claim.length > 240 ||
      text.length > 420
    )
      return unknown("Shorten the claim or the report.");
    let c = norm(claim),
      s = norm(text);
    if (!c || !s) return unknown("Supply a claim and a measurement.");
    if (context.test(c))
      return unknown(
        "A general benchmark cannot establish the result for a particular workload. Check that traffic separately.",
      );
    if (
      stop.test(c) ||
      stop.test(s) ||
      /\b(?:none|zero|nobody|simulation|model|fabricated|fictional|fake|didn't|invalid|disproved|denies|doubt|unproven|disputed)\b/.test(
        s,
      )
    )
      return unknown(
        "A qualification, prediction or denial needs a closer reading.",
      );
    if (attribution.test(s))
      return unknown(
        "This appears to cite another report. Identify the original experiment.",
      );
    // Keep unit case intact (MB and Mb differ). Only remove bounded descriptions
    // of the measurement process, never rankings or a second numerical outcome.
    const report = text
      .trim()
      .replace(/\s+/g, " ")
      .replace(
        /^in (?:our|the|an?) (?:(?:load|performance|query|stress|micro|integration|speed|throughput|latency) )?(?:benchmarks?|trials?|tests?), /i,
        "",
      )
      .replace(
        /^(?:across|over|in) [1-9]\d* (?:(?:independent|repeated|benchmark|replay|clean|test|identical|consecutive) )?(?:runs|trials|tests|builds|simulations|iterations|requests|samples|jobs|queries)(?: (?:under the same load|on identical machines))?, /i,
        "",
      )
      .replace(
        /^we (?:timed|measured|ran|tested) [1-9]\d* (?:(?:clean|repeated|independent|benchmark|test|identical|consecutive) )?(?:runs|trials|tests|builds|simulations|iterations|requests|samples|jobs|queries) and (?:found|observed|measured|recorded) (?:that )?/i,
        "",
      );
    const rateCheck = root.EchoThroughput?.review(claim, report);
    if (rateCheck) return rateCheck;
    s = norm(report)
      .replace(
        /^(?:we|our team) (?:tested|benchmarked|timed) ([a-z0-9_-]+(?: v?\d+(?:\.\d+)*)?) and (?:found|observed|measured) (?:that )?it (was|ran) /,
        "$1 $2 ",
      )
      .replace(
        /^(?:our|the) (?:load|performance|stress) tests? (?:showed|found|recorded) (?:that )?/,
        "",
      )
      .replace(
        / (?:on the same (?:input|hardware|machine|dataset)|under (?:the same )?load)$/,
        "",
      );
    // Only strip a method sentence when it contains no outcome. Keep ranges,
    // uncertainty, subjects and statistics attached to the measured value.
    s = s
      .replace(
        /^we ran the (?:[a-z]+ ){1,3}suite on [a-z]+ with both (?:builds|versions|releases)\. /,
        "",
      )
      .replace(
        /^(?:on an? (?:[a-z]+ ){1,3}(?:workstation|machine|server), )?we timed [1-9]\d* [a-z]+ with both (?:builds|versions|releases)\. /,
        "",
      )
      .replace(
        /^we measured ([a-z0-9_-]+ throughput) over (?:[a-z]+|\d+) repeated trials\. (?=enabling )/,
        (prefix, subject) => (s.includes(" " + subject + " by ") ? "" : prefix),
      )
      .replace(
        /^(we benchmarked ([a-z -]+) at \d+ requests per second\. )the (p\d+|mean|median|average) latency for \2 /,
        "$2 $3 latency ",
      )
      .replace(
        /^(?:the )?(p\d+|mean|median|average) latency for ([a-z][a-z0-9 -]{0,62}?) (fell|dropped|rose|increased|decreased) from /,
        "$2 $1 latency $3 from ",
      )
      .replace(
        / (across|over) (\d+) (?:independent|repeated|benchmark) (runs|trials)$/,
        " $1 $2 $3",
      );
    const latency = root.EchoLatency.review(claim, s);
    if (latency) return latency;
    const want = reading(c);
    if (!want)
      return unknown(
        "Try a direct comparison such as “Atlas 2 was 18% faster than Atlas 1” or a latency change in ms.",
      );
    // A short methods sentence can precede the measurement. Do not mix multiple claims.
    s = s.replace(
      /^[a-z][\w-]* ran (?:fresh )?benchmarks on (?:[a-z0-9 ,/-]|\.(?=\d)){1,120}\. (?=[a-z][\w-]* \d)/,
      "",
    );
    const got = observed(s);
    if (!got)
      return unknown(
        "Use a single measured result with the subject, comparator and metric stated together.",
      );
    if (
      got.type !== want.type ||
      !same(want.name, got.name) ||
      !same(want.other, got.other)
    )
      return mismatch("The subject, versions or metric differ.");
    if (got.side !== want.side)
      return mismatch("The reported change goes in the opposite direction.");
    if (want.pct !== null && got.pct === null)
      return unknown("The report gives the direction but no percentage.");
    if (want.pct !== null && want.pct !== got.pct)
      return mismatch(
        "The report gives " +
          got.pct +
          "%. The claim asks for " +
          want.pct +
          "%.",
      );
    if (want.avg && !got.avg)
      return unknown("The report does not say this is an average.");
    return {
      state: "match",
      reason:
        want.pct === null
          ? "The comparison supports the direction of change."
          : "The report gives " +
            want.pct +
            "%" +
            (want.avg ? " on average." : "."),
    };
  }
  function analyze(packet) {
    const seen = new Map();
    return packet.passages.map((p) => {
      if (p.links.length) {
        const original = packet.passages.find((row) => row.id === p.links[0]);
        return original
          ? {
              state: "repeat",
              reason:
                "Cites " +
                original.publisher +
                ". This does not add another experiment.",
            }
          : unknown("The cited source is missing.");
      }
      const key = norm(p.text).normalize("NFKC");
      if (seen.has(key))
        return {
          state: "repeat",
          reason: "Same text as " + seen.get(key) + ". Counted at most once.",
        };
      seen.set(key, p.publisher);
      return review(packet.claim, p.text);
    });
  }
  function packet(claim, entries) {
    if (!Array.isArray(entries) || !entries.length || entries.length > 8)
      throw Error("Include one to eight reports.");
    const clean = (v, n, label) => {
      const s = typeof v === "string" ? v.trim() : "";
      if (
        s.length < 1 ||
        s.length > n ||
        !/[\p{L}]/u.test(s) ||
        /[\u0000-\u0008\u000B-\u001F\u007F\u202A-\u202E\u2066-\u2069]/.test(s)
      )
        throw Error("Enter " + label + " using up to " + n + " characters.");
      return s;
    };
    claim = clean(claim, 240, "a claim");
    const passages = entries.map(({ publisher, text, reference }, i) => {
      const id = "p" + (i + 1),
        links = reference ? [reference] : [];
      if (
        reference &&
        !entries.some((_, idx) => reference === "p" + (idx + 1) && idx !== i)
      )
        throw Error("Choose a different source for report " + (i + 1) + ".");
      return {
        id,
        publisher: clean(publisher || "Report " + (i + 1), 90, "a source name"),
        text: clean(text, 420, "the text for report " + (i + 1)),
        url: "https://example.org/reports/" + id,
        links,
      };
    });
    const bytes = new TextEncoder().encode(
      claim + passages.map((p) => p.publisher + p.text).join(""),
    ).length;
    if (bytes > 2300)
      throw Error(
        "Shorten the evidence by " +
          (bytes - 2300) +
          " UTF-8 bytes for the local agent.",
      );
    for (const p of passages) {
      const path = new Set();
      let node = p;
      while (node.links.length) {
        if (path.has(node.id))
          throw Error(
            "These reports cite each other in a circle. Choose an original source.",
          );
        path.add(node.id);
        node = passages.find((item) => item.id === node.links[0]);
      }
    }
    const scope =
      /[%]|\b(?:percent|ms|milliseconds?|seconds?|s)\b|\d(?:ms|s)\b/i.test(
        claim,
      )
        ? "exact"
        : "direction";
    return {
      id: "custom-check",
      title: "Custom benchmark review",
      claim,
      kind: "synthetic",
      scope,
      passages,
    };
  }
  root.EchoCheck = Object.freeze({ review, analyze, packet });
})(globalThis);
