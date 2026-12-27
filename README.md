# EchoProof AI demo

**Did latency fall by 200 ms, or did it fall to 200 ms?** Try both claims against the same reports. A change from 250 ms to 200 ms is a drop of 50 ms.

**[Check a claim](https://saimanas2106.github.io/echoproof-trace-demo/check/index.html)** · [Compare recorded runs](https://saimanas2106.github.io/echoproof-trace-demo/#compare) · [Watch 90 seconds](https://saimanas2106.github.io/echoproof-trace-demo/#film)

[![EchoProof AI. Three sources cite one Python benchmark. A fourth reports a different experiment.](media/cover.png)](https://saimanas2106.github.io/echoproof-trace-demo/)

## Explore the investigation

- **Try your own example.** In the checker, choose **Start blank** and add a claim and up to eight short reports. The browser checks the numbers and skips declared citations and duplicate text. It cannot establish independence on its own.
- **Follow the evidence.** In the recorded comparison, switch from **Baseline** to **Checked · 25% average**, then **Checked · Any gain**. Open a trace ID to see the Sentry evidence behind the decision.
- **Reproduce the results.** The [Python agent, tests and replay](https://github.com/SaiManas2106/echoproof-ai#verify-the-recorded-results) are in the main repository. The [DEV investigation](https://dev.to/sai_manas/how-sentry-caught-my-agent-turning-faster-into-25-faster-4f1f) explains how the traces exposed a counting error and a timer that missed all six checks.

This repository serves the static GitHub Pages demo. The browser checker runs on your device. The Llama runs and Sentry traces shown in the comparison are recorded. For fresh inference, [run EchoProof locally with Ollama](https://github.com/SaiManas2106/echoproof-ai#run-locally).
