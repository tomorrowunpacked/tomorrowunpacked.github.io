(() => {
  const panel = document.getElementById("reply-clock");
  if (!panel) return;

  const input = panel.querySelector("input");
  const output = panel.querySelector("output");
  const early = { firstMs: 400, gapMs: 50 };
  const fast = { firstMs: 1600, gapMs: 10 };

  function finishTime(profile, tokens) {
    return profile.firstMs + (tokens - 1) * profile.gapMs;
  }

  function seconds(milliseconds) {
    return (milliseconds / 1000).toFixed(2);
  }

  function update() {
    const tokens = input.valueAsNumber;
    const label = tokens === 1 ? "1 token" : tokens + " tokens";
    const earlyMs = finishTime(early, tokens);
    const fastMs = finishTime(fast, tokens);
    input.setAttribute("aria-valuetext", label);
    output.textContent = earlyMs === fastMs
      ? label + ". Both finish in " + seconds(earlyMs) + " seconds."
      : label + ". Early start finishes in " + seconds(earlyMs) +
        " seconds. Fast stream finishes in " + seconds(fastMs) + " seconds.";
  }

  input.addEventListener("input", update);
  update();
  panel.hidden = false;
})();
