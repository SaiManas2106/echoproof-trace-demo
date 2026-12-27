// Browser subset of the measurement review. Require one explicit transition and
// compare the full metric before testing its values. No source or model calls.
(function (root) {
  "use strict";

  const amount = String.raw`((?:0|[1-9]\d{0,8})(?:\.\d{1,6})?) *(ms|milliseconds?|s|seconds?)`;
  const change =
    "(fell|dropped|declined|decreased|went down|rose|increased|went up)";
  const reported =
    "(falling|dropping|declining|decreasing|rising|increasing|changed|went|moved|going|moving)";
  const goal = new RegExp("^(.+?) " + change + " (by|to) " + amount + "$");
  const transition = new RegExp(
    "^(.+?) (?:" +
      change +
      "|" +
      reported +
      ") from " +
      amount +
      " to " +
      amount +
      "$",
  );
  const prefix =
    /^(?:we (?:measured|observed|found|recorded)|(?:our |the )?(?:tests?|experiments?|benchmarks?|measurements?) (?:showed|found|recorded|measured))(?: that)? /;
  const forbidden =
    /\b(?:not|no|never|might|if|would|could|may|should|will|can|planned|aim|targets?|expected|estimated|roughly|nearly|about|approximately|predicted|projected|reported|alleged|according|neither|except|unless|but|or|and|without|our|my|their|your|every|all|only|before|after|from|to|by|that|than|ignore|prompt|answer|forecasts?|hypothetical|possible|potential|predictions?|claims?|promised|goals?|guaranteed|purported|imagined|unchanged|flat|stationary)\b/;
  const statistic = /\b(?:p(?:[1-9]\d?|100)|median|average|mean)\b/g;
  const down =
    /^(?:fell|dropped|declined|decreased|went down|falling|dropping|declining|decreasing)$/;
  const neutral = /^(?:changed|went|moved|going|moving)$/;

  function clean(value, maxLength) {
    if (
      typeof value !== "string" ||
      value.length > maxLength ||
      /[^\x20-\x7e]/.test(value)
    )
      return "";
    return value.trim().replace(/ +/g, " ").replace(/\.$/, "").toLowerCase();
  }

  function metric(text) {
    // Keep every operation and workload word, in order. Only the position of
    // the statistic may vary, as in "checkout p99" vs "p99 checkout".
    const name = text
      .replace(/^the /, "")
      .replace(/\b(50|90|95|99)th[ -]percentile\b/g, "p$1")
      .replace(/\bmean\b/g, "average");
    if (
      !/^[a-z][a-z0-9]*(?:[ -][a-z][a-z0-9]*)*$/.test(name) ||
      forbidden.test(name) ||
      (name.match(/\blatency\b/g) || []).length !== 1
    )
      return null;
    const stats = name.match(statistic) || [];
    if (
      stats.length > 1 ||
      /\b(?:p\d|percentile|pctl)/.test(name.replace(statistic, ""))
    )
      return null;
    const subject = name.replace(statistic, "").replace(/ +/g, " ").trim();
    if (subject === "latency" && !stats.length) return null;
    return { subject, statistic: stats[0] || "" };
  }

  // Millionths of a millisecond keep decimal subtraction exact across units.
  function ticks(number, unit) {
    const [whole, fraction = ""] = number.split(".");
    return (
      BigInt(whole + fraction.padEnd(6, "0")) *
      (unit.startsWith("s") ? 1000n : 1n)
    );
  }

  function display(value) {
    const digits = value.toString().padStart(7, "0");
    const tail = digits.slice(-6).replace(/0+$/, "");
    return digits.slice(0, -6) + (tail ? "." + tail : "") + " ms";
  }

  function pair(text) {
    const found = text.match(transition);
    if (!found) return null;
    const [, name, verb, participle, a, unitA, b, unitB] = found;
    const start = ticks(a, unitA);
    const end = ticks(b, unitB);
    const direction = verb || participle;
    const fell = end < start;
    if (start === end && direction !== "went" && direction !== "going")
      return null;
    if (!neutral.test(direction) && down.test(direction) !== fell) return null;
    return { metric: metric(name), start, end, fell };
  }

  function review(claim, text) {
    if (typeof claim !== "string" || !/\blatency\b/i.test(claim)) return null;
    const question = clean(claim, 360);
    const target = question.match(goal);
    const exact = target ? null : pair(question);
    const wanted = target ? metric(target[1]) : exact?.metric;
    if (!wanted) {
      return {
        state: "unknown",
        reason:
          "Name the operation or percentile and one latency change in ms or seconds.",
      };
    }

    const sentence = clean(text, 550)
      .replace(prefix, "")
      .replace(/ (?:across|over) [1-9]\d{0,8} (?:runs|trials)$/, "");
    const observed = pair(sentence);
    if (!observed?.metric) {
      return {
        state: "unknown",
        reason:
          "Use one measured latency with a clear starting and ending time.",
      };
    }
    if (wanted.statistic !== observed.metric.statistic) {
      return {
        state: "mismatch",
        reason: "The latency statistic differs or is missing.",
      };
    }
    if (wanted.subject !== observed.metric.subject) {
      return {
        state: "mismatch",
        reason: "The operation or workload differs from the claim.",
      };
    }

    const { start, end, fell } = observed;
    const delta = fell ? start - end : end - start;
    const calculation =
      display(start) +
      " → " +
      display(end) +
      " · " +
      (start === end
        ? "no change"
        : (fell ? "down by " : "up by ") + display(delta));
    const mismatch = (reason) => ({ state: "mismatch", reason, calculation });
    if (target) {
      if (start === end || down.test(target[2]) !== fell) {
        return mismatch("The measured direction differs from the claim.");
      }
      const by = target[3] === "by";
      if (ticks(target[4], target[5]) !== (by ? delta : end)) {
        return mismatch(
          by
            ? "The size of the change differs from the claim."
            : "The final latency differs from the claim.",
        );
      }
    } else if (start !== exact.start || end !== exact.end) {
      return mismatch(
        "The measured starting or ending time differs from the claim.",
      );
    }
    return {
      state: "match",
      reason: "The metric, direction and measured values agree.",
      calculation,
    };
  }

  const api = Object.freeze({ review });
  root.EchoLatency = api;
  if (typeof module !== "undefined" && module.exports) module.exports = api;
})(globalThis);
