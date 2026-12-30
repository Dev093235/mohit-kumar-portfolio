(() => {
  const menu = document.querySelector(".menu");
  const nav = document.querySelector("#primary-nav");
  if (!menu || !nav) return;

  const closeMenu = () => {
    menu.setAttribute("aria-expanded", "false");
    menu.setAttribute("aria-label", "Open navigation");
    nav.classList.remove("open");
  };

  menu.addEventListener("click", () => {
    const isOpen = menu.getAttribute("aria-expanded") === "true";
    menu.setAttribute("aria-expanded", String(!isOpen));
    menu.setAttribute("aria-label", isOpen ? "Open navigation" : "Close navigation");
    nav.classList.toggle("open", !isOpen);
  });

  nav.querySelectorAll('a[href^="#"]').forEach((link) => {
    link.addEventListener("click", closeMenu);
  });

  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape") {
      closeMenu();
      menu.focus();
    }
  });

  document.addEventListener("click", (event) => {
    if (nav.classList.contains("open") &&
        !nav.contains(event.target) &&
        !menu.contains(event.target)) {
      closeMenu();
    }
  });

  const assistant = document.querySelector(".ai-assistant");
  if (assistant) {
    const launcher = assistant.querySelector(".ai-launcher");
    const panel = assistant.querySelector(".ai-panel");
    const closeButton = assistant.querySelector(".ai-close");
    const form = assistant.querySelector("#ai-form");
    const input = assistant.querySelector("#ai-input");
    const messagesBox = assistant.querySelector("#ai-messages");
    const endpoint = "https://rudra-ai-bridge-83vs.onrender.com/v1/portfolio/chat";
    const sessionId = crypto.randomUUID();
    let sessionStarted = false;
    const conversation = [];
    let busy = false;

    const systemPrompt = `You are the portfolio assistant for Mohit Kumar, an independent software developer from India.
Answer visitors clearly, warmly and accurately in the language they use (English or Hindi/Hinglish).
Only use these verified facts:
- Mohit builds responsive websites, web applications, business-focused software and SaaS product concepts.
- His portfolio projects are Grewal Protection Hub (a concept website demo for car discovery, selling enquiries and loan assistance, with clearly marked sample listings), BrewTon Cafe (a pure-vegetarian cafe website with brand story, menu area, opening hours, location and customer order flow), and TR Sawariya Studio (a digital studio website presenting web development, AI solutions, automation, branding and project enquiries).
- His working approach: understand the need, shape a clear experience, build, test and improve.
- His contact links are email Mohitrangi387@gmail.com, LinkedIn https://www.linkedin.com/in/mohit-kumar-software/, and WhatsApp https://wa.me/918168812507.
Do not invent client names, revenue, years of experience, qualifications, team size, prices, availability, project outcomes or technical features not listed here.
Do not claim to be Mohit. Say you are the AI assistant on his portfolio.
For detailed, private or uncertain questions, invite the visitor to contact Mohit directly.
When a visitor wants to hire Mohit or discuss a project, switch into a structured project-discovery conversation:
1. Ask what they want to build or improve and what problem it should solve.
2. Clarify the platform (website, web app, SaaS or other software), target users, and essential features.
3. Ask for their approximate budget and preferred deadline, one question at a time. If they do not know, accept that.
4. Summarize the requirements and identify any assumptions or unanswered questions. Never invent a price, delivery date, availability or commitment.
5. Present a preliminary project brief, not a binding quote. Explain that Mohit must review scope, feasibility, price and timeline.
6. Ask explicitly whether the visitor approves sending this project brief to Mohit for review. Do not treat silence or vague agreement as approval.
7. When the brief is complete and you ask for explicit approval, append the exact marker [[MOHIT_APPROVAL_REQUIRED]] at the very end of that response. Do not show the marker as ordinary prose. If approved, wait for the website approval control to submit the approval. Never claim delivery before the system confirms it.
Collect only project-related contact details if the visitor voluntarily offers them; never ask for passwords, payment card details, identity documents or other sensitive information.
Keep answers concise, friendly and useful. Ask only one question at a time.`;

    function renderAssistantText(element, text) {
      element.replaceChildren();
      const lines = String(text).split("\\n");
      lines.forEach((line, index) => {
        if (index) element.appendChild(document.createElement("br"));
        const parts = line.split(/(\\*\\*[^*]+\\*\\*)/g);
        parts.forEach((part) => {
          if (part.startsWith("**") && part.endsWith("**") && part.length > 4) {
            const strong = document.createElement("strong");
            strong.textContent = part.slice(2, -2);
            element.appendChild(strong);
          } else {
            element.appendChild(document.createTextNode(part));
          }
        });
      });
    }

    function addMessage(text, kind) {
      const item = document.createElement("div");
      item.className = "ai-message ai-message-" + kind;
      item.textContent = text;
      messagesBox.appendChild(item);
      messagesBox.scrollTop = messagesBox.scrollHeight;
      return item;
    }

    function setOpen(open) {
      panel.classList.toggle("open", open);
      panel.setAttribute("aria-hidden", String(!open));
      launcher.setAttribute("aria-expanded", String(open));
      launcher.setAttribute("aria-label", open ? "Close AI assistant" : "Open AI assistant");
      if (open) input.focus();
      else launcher.focus();
    }

    launcher.addEventListener("click", () => setOpen(!panel.classList.contains("open")));
    closeButton.addEventListener("click", () => setOpen(false));
    document.addEventListener("keydown", (event) => {
      if (event.key === "Escape" && panel.classList.contains("open")) setOpen(false);
    });

    form.addEventListener("submit", async (event) => {
      event.preventDefault();
      const question = input.value.trim();
      if (!question || busy) return;
      addMessage(question, "user");
      input.value = "";
      busy = true;
      const typing = addMessage("Thinking…", "assistant");
      typing.classList.add("ai-typing");
      const sendButton = form.querySelector("button");
      sendButton.disabled = true;
      conversation.push({ role: "user", content: question });

      try {
        const response = await fetch(endpoint, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            session_id: sessionId,
            message: question,
            ...(sessionStarted ? {} : { system_prompt: systemPrompt })
          })
        });
        const data = await response.json();
        if (!response.ok) throw new Error(data?.error || "The assistant is temporarily unavailable.");
        sessionStarted = true;
        const answer = data?.answer;
        if (typeof answer !== "string" || !answer.trim()) throw new Error("I couldn't prepare a reply. Please try again.");
        conversation.push({ role: "assistant", content: answer.trim() });
        renderAssistantText(typing, answer.trim());
        typing.classList.remove("ai-typing");
        if (data.approval_required) {
          const approve = document.createElement("button");
          approve.type = "button";
          approve.className = "ai-send";
          approve.textContent = "Approve & send project brief to Mohit";
          approve.addEventListener("click", async () => {
            approve.disabled = true;
            approve.textContent = "Sending securely…";
            try {
              const handoff = await fetch(endpoint, {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ session_id: sessionId, message: "APPROVE_SEND_TO_MOHIT" })
              });
              const result = await handoff.json();
              if (!handoff.ok || !result.delivered) throw new Error(result.error || "Delivery could not be confirmed.");
              addMessage("Your project brief has been sent to Mohit for review. He will review the scope, feasibility, pricing and timeline.", "assistant");
              approve.remove();
            } catch (error) {
              addMessage("The brief could not be sent yet. Please try again or contact Mohit directly at Mohitrangi387@gmail.com or https://wa.me/918168812507.", "assistant");
              approve.disabled = false;
              approve.textContent = "Retry sending approved brief";
            }
          });
          messagesBox.appendChild(approve);
        }
      } catch (error) {
        conversation.pop();
        typing.textContent = "Sorry, the assistant couldn't connect right now. Please try again in a moment, or contact Mohit directly.";
        typing.classList.remove("ai-typing");
        typing.classList.add("ai-message-error");
      } finally {
        busy = false;
        sendButton.disabled = false;
        input.focus();
        messagesBox.scrollTop = messagesBox.scrollHeight;
      }
    });
  }

})();
