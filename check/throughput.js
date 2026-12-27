// Compare one observed rate transition with a throughput claim. Percentage-only
// reports belong to the separate direct-comparison checker.
(function (root) {
  "use strict";

  const number =
    /^(0|[1-9]\d{0,2}(?:,\d{3}){1,2}|[1-9]\d{0,8})(\.\d{1,6})? *(.*)$/;
  const count =
    /^(records?|requests?|transactions?|events?|messages?|files?|tokens?|images?|items?|rows?|operations?|queries|query|samples?|pages?|tasks?|jobs?|frames?|packets?|bytes?|bits?)(?: *\/ *(s|sec|min|h)| per (second|minute|hour))$/i;
  const binary =
    /^([kKMGT]i?[Bb]|[Bb])(?: *\/ *(s|sec|min|h)| per (second|minute|hour))$/;
  const verbs =
    "(increased|rose|grew|improved|went up|decreased|fell|dropped|declined|went down)";
  const target = new RegExp(
    "^(.+? throughput) " + verbs + " (?:(by|to) )?(.+)$",
    "i",
  );
  const pair = new RegExp(
    "^(.+? throughput) (?:" +
      verbs +
      "|(rising|growing|increasing|improving|decreasing|falling|dropping|declining|went|going|changed|moving|moved)) from (.+?) to (.+)$",
    "i",
  );
  const lower =
    /^(decreased|fell|dropped|declined|went down|decreasing|falling|dropping|declining|lower|less)$/i;
  const neutral = /^(went|going|changed|moving|moved)$/i;
  const blocked =
    /\b(?:not|no|never|none|might|if|would|could|may|should|will|can|planned|aim|targets?|expected|estimated|roughly|nearly|about|approximately|predicted|projected|reported|alleged|neither|except|unless|but|or|and|without|our|my|their|your|every|all|only|before|after|from|to|by|that|than|ignore|prompt|answer|forecasts?|hypothetical|possible|potential|predictions?|claims?|promised|goals?|guaranteed|unchanged|flat|stationary|simulated|invalid|fabricated)\b/;
  const statistic =
    /\b(?:p(?:[1-9]\d?|100)|median|average|mean|peak|maximum|minimum)\b/g;
  const scale = 1000000n;
  const unknown = (reason) => ({ state: "unknown", reason });
  const mismatch = (reason) => ({ state: "mismatch", reason });

  function norm(text) {
    return text.trim().replace(/ +/g, " ").replace(/\.$/, "");
  }
  function quantity(text) {
    const parts = text.match(number);
    if (!parts) return null;
    const [, whole, decimal = "", raw] = parts;
    const value = BigInt(
      whole.replaceAll(",", "") + decimal.slice(1).padEnd(6, "0"),
    );
    if (/^(%|percent)$/i.test(raw)) return { value, unit: "%" };
    const bytes = raw.match(binary);
    const unit = bytes || raw.match(count);
    if (!unit) return null;
    let name = unit[1];
    if (!bytes) {
      name = name.toLowerCase().replace(/^query$/, "queries");
      if (!name.endsWith("s")) name += "s";
    }
    const time = { second: "s", sec: "s", minute: "min", hour: "h" };
    const period = (unit[2] || unit[3]).toLowerCase();
    return { value, unit: name + "/" + (time[period] || period) };
  }
  function metric(text, average) {
    const name = text
      .toLowerCase()
      .replace(/^the /, "")
      .replace(/ throughput$/, "")
      .replace(/\bmean\b/g, "average");
    const stats = name.match(statistic) || [];
    if (average) stats.push("average");
    const subject = name.replace(statistic, "").replace(/ +/g, " ").trim();
    if (
      stats.length > 1 ||
      blocked.test(name) ||
      /\b(?:p\d|percentile|throughput)/.test(subject) ||
      !/^[a-z][a-z0-9_-]*(?: (?:[a-z][a-z0-9_-]*|v?\d+(?:\.\d+)*))*$/.test(
        subject,
      )
    )
      return null;
    return { subject, stat: stats[0] || "" };
  }
  function readPair(text, average) {
    const found = text.match(pair);
    if (!found) return null;
    const [, name, verb, participle, a, b] = found;
    const start = quantity(a),
      end = quantity(b);
    const operation = metric(name, average);
    if (!operation || !start || !end || start.unit === "%" || end.unit === "%")
      return null;
    return { operation, direction: verb || participle, start, end };
  }
  function readGoal(text, average) {
    const direct = text.match(target);
    const rate = text.match(
      /^(.+?) (?:had |showed |delivered |achieved |saw )?(\d+(?:\.\d+)? ?(?:%|percent)) (higher|lower|more|less) throughput$/i,
    );
    if (!direct && !rate) return null;
    const operation = metric(
      rate ? rate[1] + " throughput" : direct[1],
      average,
    );
    const goal = quantity(rate ? rate[2] : direct[4]);
    const direction = rate ? rate[3] : direct[2];
    const role = rate ? "by" : direct[3]?.toLowerCase();
    if (!operation || !goal) return null;
    if (goal.unit === "%") {
      if (role === "to" || (lower.test(direction) && goal.value > 100n * scale))
        return null;
    } else if (!role) return null;
    if (goal.value === 0n && role !== "to") return null;
    return { operation, direction, role, goal };
  }
  function decimal(value) {
    const digits = value.toString().padStart(7, "0");
    const tail = digits.slice(-6).replace(/0+$/, "");
    return digits.slice(0, -6) + (tail ? "." + tail : "");
  }
  function review(claim, text) {
    if (
      typeof claim !== "string" ||
      typeof text !== "string" ||
      !/\bthroughput\b/i.test(claim)
    )
      return null;
    if (
      claim.length > 240 ||
      text.length > 420 ||
      /[^\x20-\x7e]/.test(claim + text)
    )
      return unknown("Use one short, single-line throughput measurement.");
    if (!/\bfrom +\S*\d.*\bto +\S*\d/i.test(text)) return null;
    const question = norm(claim)
      .replace(
        /^(?:an? )?(\d+(?:\.\d+)? ?(?:%|percent)) (increase|decrease) in (.+ throughput)$/i,
        "$3 $2d by $1",
      )
      .replace(
        /^(increased|decreased) (.+ throughput) by (\d+(?:\.\d+)? ?(?:%|percent))$/i,
        "$2 $1 by $3",
      );
    const report = norm(text)
      .replace(
        /^(?:we (?:measured|observed|found|recorded)|(?:our |the )?(?:tests?|experiments?|benchmarks?|measurements?) (?:showed|found|recorded|measured))(?: that)? /i,
        "",
      )
      .replace(/ on the same host$/i, "")
      .replace(/ (?:across|over) [1-9]\d{0,8} (?:runs|trials)$/i, "");
    const average = / on average$/i;
    const q = question.replace(average, "");
    const wanted =
      readPair(q, average.test(question)) ||
      readGoal(q, average.test(question));
    const observed = readPair(
      report.replace(average, ""),
      average.test(report),
    );
    if (!wanted || !observed)
      return unknown(
        "Name one operation and supply a rate with units for both measurements.",
      );
    if (wanted.operation.subject !== observed.operation.subject)
      return mismatch("The operation or workload differs from the claim.");
    if (wanted.operation.stat !== observed.operation.stat)
      return mismatch("The throughput statistic differs or is missing.");

    const { start, end } = observed;
    const unit = start.unit;
    if (
      unit !== end.unit ||
      (wanted.goal && wanted.goal.unit !== "%" && wanted.goal.unit !== unit) ||
      (wanted.start && (wanted.start.unit !== unit || wanted.end.unit !== unit))
    )
      return mismatch("The rate units differ. Use the same unit throughout.");
    if (!start.value || (wanted.start && !wanted.start.value))
      return unknown("A positive starting rate is required.");
    const fell = end.value < start.value;
    if (
      !neutral.test(observed.direction) &&
      (start.value === end.value || lower.test(observed.direction) !== fell)
    )
      return unknown("The report's direction disagrees with its rates.");
    const delta = fell ? start.value - end.value : end.value - start.value;
    const numerator = delta * 100n * scale;
    const percent =
      numerator % start.value === 0n
        ? decimal(numerator / start.value) + "%"
        : decimal(delta) + " " + unit;
    const calculation =
      decimal(start.value) +
      " → " +
      decimal(end.value) +
      " " +
      unit +
      " · " +
      (delta === 0n ? "no change" : (fell ? "down by " : "up by ") + percent);
    const different = (reason) => ({ ...mismatch(reason), calculation });
    if (
      delta === 0n ||
      (!neutral.test(wanted.direction) && lower.test(wanted.direction) !== fell)
    )
      return different("The measured direction differs from the claim.");
    if (wanted.start) {
      if (start.value !== wanted.start.value || end.value !== wanted.end.value)
        return different(
          "The measured starting or ending rate differs from the claim.",
        );
    } else if (wanted.goal.unit === "%") {
      // Cross-multiply to avoid rounding a near miss into an exact match.
      if (numerator !== start.value * wanted.goal.value)
        return different(
          "The measured percentage change differs from the claim.",
        );
    } else if (wanted.goal.value !== (wanted.role === "by" ? delta : end.value))
      return different(
        "The measured rate change or endpoint differs from the claim.",
      );
    return {
      state: "match",
      reason: "The throughput measurement agrees with the claim.",
      calculation,
    };
  }
  const api = Object.freeze({ review });
  root.EchoThroughput = api;
  if (typeof module !== "undefined" && module.exports) module.exports = api;
})(globalThis);
