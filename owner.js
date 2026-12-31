(() => {
  const tokenInput = document.querySelector("#owner-token");
  const runButton = document.querySelector("#run-audit");
  const clearButton = document.querySelector("#clear-token");
  const message = document.querySelector("#message");
  const results = document.querySelector("#results");
  const endpoint = "https://rudra-ai-bridge-83vs.onrender.com/internal/portfolio/audit";
  const tokenKey = "portfolio_owner_bridge_token_v1";

  tokenInput.value = sessionStorage.getItem(tokenKey) || "";

  function node(tag, className, content) {
    const element = document.createElement(tag);
    if (className) element.className = className;
    element.textContent = content;
    return element;
  }

  function render(data) {
    results.classList.remove("hidden");
    document.querySelector("#audit-time").textContent = "Checked " + new Date(data.audited_at).toLocaleString();
    const failures = data.checks.filter(item => item.status === "fail").length;
    const warnings = data.checks.filter(item => item.status === "warning").length;
    const overall = document.querySelector("#overall");
    overall.className = "status " + (failures ? "fail" : warnings ? "warning" : "pass");
    overall.textContent = failures ? failures + " issue(s)" : warnings ? warnings + " warning(s)" : "All basic checks passed";

    const metrics = document.querySelector("#metrics");
    metrics.replaceChildren(
      node("div", "metric", "HTTP status"),
      node("div", "metric", "Checks"),
      node("div", "metric", "Discovered links")
    );
    metrics.children[0].appendChild(node("strong", "", String(data.http_status)));
    metrics.children[1].appendChild(node("strong", "", String(data.checks.length)));
    metrics.children[2].appendChild(node("strong", "", String(data.links.length)));

    const checks = document.querySelector("#checks");
    checks.replaceChildren();
    data.checks.forEach(item => {
      const row = node("div", "check", "");
      const left = document.createElement("div");
      left.appendChild(node("strong", "", item.label));
      left.appendChild(node("small", "", item.detail));
      row.appendChild(left);
      row.appendChild(node("span", "status " + item.status, item.status.toUpperCase()));
      checks.appendChild(row);
    });

    const links = document.querySelector("#links");
    links.replaceChildren();
    data.links.forEach(item => {
      const row = node("div", "check", "");
      const left = document.createElement("div");
      left.appendChild(node("strong", "", item.href));
      left.appendChild(node("small", "", item.sameOrigin ? "Same-origin link; not crawled in this version" : "External link skipped"));
      row.appendChild(left);
      row.appendChild(node("span", "status " + (item.sameOrigin ? "warning" : "pass"), item.status.replaceAll("_", " ")));
      links.appendChild(row);
    });
    document.querySelector("#limits").textContent = data.note;
  }

  runButton.addEventListener("click", async () => {
    const token = tokenInput.value.trim();
    if (!token) {
      message.textContent = "Enter the private owner credential first.";
      message.className = "notice error";
      return;
    }
    sessionStorage.setItem(tokenKey, token);
    runButton.disabled = true;
    runButton.textContent = "Auditing…";
    message.textContent = "Checking the live portfolio…";
    message.className = "notice";
    try {
      const response = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: "Bearer " + token },
        body: "{}"
      });
      const data = await response.json();
      if (!response.ok || !data.ok) throw new Error(data.error || "Audit failed");
      render(data);
      message.textContent = "Audit completed successfully.";
      message.className = "notice";
    } catch (error) {
      message.textContent = error.message === "Failed to fetch"
        ? "Could not connect. The private audit API may not be deployed yet, or its CORS policy is blocking this page."
        : error.message;
      message.className = "notice error";
    } finally {
      runButton.disabled = false;
      runButton.textContent = "Run portfolio audit";
    }
  });

  clearButton.addEventListener("click", () => {
    sessionStorage.removeItem(tokenKey);
    tokenInput.value = "";
    results.classList.add("hidden");
    message.textContent = "Access cleared from this browser tab.";
    message.className = "notice";
  });
})();