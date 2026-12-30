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
    let selectedImageDataUrl = "";
    const imageInput = document.createElement("input");
    imageInput.type = "file";
    imageInput.accept = "image/png,image/jpeg,image/webp";
    imageInput.hidden = true;
    imageInput.setAttribute("aria-label", "Choose a project reference image");
    const attachButton = document.createElement("button");
    attachButton.type = "button";
    attachButton.className = "ai-attach";
    attachButton.textContent = "＋";
    attachButton.setAttribute("aria-label", "Attach reference image");
    attachButton.title = "Attach a PNG, JPEG or WebP reference image";
    form.insertBefore(attachButton, input);
    form.appendChild(imageInput);
    attachButton.addEventListener("click", () => imageInput.click());
    imageInput.addEventListener("change", () => {
      const file = imageInput.files && imageInput.files[0];
      if (!file) return;
      if (!["image/png", "image/jpeg", "image/webp"].includes(file.type) || file.size > 600 * 1024) {
        addMessage("Please choose a PNG, JPEG or WebP image smaller than 600 KB.", "assistant");
        imageInput.value = "";
        return;
      }
      const reader = new FileReader();
      reader.onload = () => {
        selectedImageDataUrl = typeof reader.result === "string" ? reader.result : "";
        attachButton.textContent = selectedImageDataUrl ? "✓" : "＋";
        attachButton.title = selectedImageDataUrl ? "Reference image attached — tap to replace" : "Attach reference image";
      };
      reader.onerror = () => addMessage("I couldn't read that image. Please try another file.", "assistant");
      reader.readAsDataURL(file);
    });
    const endpoint = "https://rudra-ai-bridge-83vs.onrender.com/v1/portfolio/chat";
    const sessionStorageKey = "mohit_portfolio_client_session_v1";
    let sessionId = localStorage.getItem(sessionStorageKey);
    if (!sessionId || !/^[a-f0-9-]{36}$/i.test(sessionId)) {
      sessionId = crypto.randomUUID();
      localStorage.setItem(sessionStorageKey, sessionId);
    }
    const projectStoreKey = "mohit_portfolio_projects_v1";
    let projects = [];
    try { projects = JSON.parse(localStorage.getItem(projectStoreKey) || "[]"); } catch (_) { projects = []; }
    if (!Array.isArray(projects)) projects = [];
    const activeProjectKey = "mohit_portfolio_active_project_v1";
    let activeProjectId = localStorage.getItem(activeProjectKey);
    const hasSavedProjectList = projects.length > 0;
    if (!activeProjectId || !/^[a-zA-Z0-9_-]{1,64}$/.test(activeProjectId)) {
      // Preserve legacy conversations, which the bridge migrates into "default".
      activeProjectId = hasSavedProjectList ? projects[0].id : "default";
      localStorage.setItem(activeProjectKey, activeProjectId);
    }
    if (!projects.some(item => item.id === activeProjectId)) {
      projects.push({ id: activeProjectId, name: activeProjectId === "default" ? "Existing project" : "Project 1" });
      localStorage.setItem(projectStoreKey, JSON.stringify(projects));
    }
    let sessionStarted = false;
    const conversation = [];
    let busy = false;

    const projectBar = document.createElement("div");
    projectBar.className = "ai-project-bar";
    const projectSelect = document.createElement("select");
    projectSelect.className = "ai-project-select";
    projectSelect.setAttribute("aria-label", "Choose project workspace");
    const newProjectButton = document.createElement("button");
    newProjectButton.type = "button";
    newProjectButton.className = "ai-new-project";
    newProjectButton.textContent = "+ New project";
    const previewButton = document.createElement("button");
    previewButton.type = "button";
    previewButton.className = "ai-new-project ai-preview-project";
    previewButton.textContent = "Create visual preview";
    previewButton.title = "Generate a visual design concept for this project";
    projectBar.append(projectSelect, newProjectButton, previewButton);
    previewButton.addEventListener("click", async () => {
      if (busy) return;
      const brief = window.prompt("What should the visual preview show? (Example: a premium AC & fridge repair website homepage with service cards and separate prices)");
      if (!brief || !brief.trim()) return;
      busy = true;
      previewButton.disabled = true;
      previewButton.textContent = "Creating…";
      const loading = addMessage("Creating a visual design preview…", "assistant");
      try {
        const response = await fetch("https://rudra-ai-bridge-83vs.onrender.com/v1/portfolio/design-preview", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ session_id: sessionId, project_id: activeProjectId, design_prompt: brief.trim() })
        });
        const result = await response.json();
        if (!response.ok || !result.image_data_url) throw new Error(result.error || "Preview generation failed");
        loading.textContent = "Here is a visual design concept for this project. We can refine it based on your feedback.";
        const image = document.createElement("img");
        image.className = "ai-message-image ai-generated-preview";
        image.src = result.image_data_url;
        image.alt = "Generated visual design preview for this project";
        image.loading = "lazy";
        loading.appendChild(image);
        loading.classList.remove("ai-typing");
      } catch (error) {
        loading.textContent = error.message || "I couldn't create the visual preview right now.";
        loading.classList.remove("ai-typing");
        loading.classList.add("ai-message-error");
      } finally {
        busy = false;
        previewButton.disabled = false;
        previewButton.textContent = "Create visual preview";
      }
    });
    messagesBox.parentNode.insertBefore(projectBar, messagesBox);
    const renderProjects = () => {
      projectSelect.replaceChildren();
      projects.forEach(item => {
        const option = document.createElement("option");
        option.value = item.id;
        option.textContent = item.name;
        projectSelect.appendChild(option);
      });
      projectSelect.value = activeProjectId;
      localStorage.setItem(projectStoreKey, JSON.stringify(projects));
    };
    renderProjects();
    projectSelect.addEventListener("change", async () => {
      if (busy) return;
      activeProjectId = projectSelect.value;
      localStorage.setItem(activeProjectKey, activeProjectId);
      messagesBox.replaceChildren();
      conversation.length = 0;
      const loading = addMessage("Loading this project's saved conversation…", "assistant");
      try {
        const response = await fetch(endpoint, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            session_id: sessionId,
            message: "__PORTFOLIO_PROJECT_CONTEXT__",
            project_id: activeProjectId,
            project_name: projects.find(item => item.id === activeProjectId)?.name || "New project",
            system_prompt: systemPrompt
          })
        });
        const result = await response.json();
        if (!response.ok) throw new Error(result.error || "Could not load project");
        loading.parentElement.remove();
        if (Array.isArray(result.projects) && result.projects.length) {
          projects = result.projects
            .filter(item => item && typeof item.id === "string" && /^[a-zA-Z0-9_-]{1,64}$/.test(item.id))
            .map(item => ({ id: item.id, name: typeof item.name === "string" && item.name.trim() ? item.name.trim().slice(0, 80) : "Project" }));
          if (!projects.some(item => item.id === activeProjectId)) {
            activeProjectId = projects[0]?.id || "default";
            localStorage.setItem(activeProjectKey, activeProjectId);
          }
          renderProjects();
        }
        (Array.isArray(result.history) ? result.history : []).forEach(entry => {
          if (entry && (entry.role === "user" || entry.role === "assistant") && typeof entry.content === "string") {
            conversation.push({ role: entry.role, content: entry.content });
            addMessage(entry.content, entry.role);
          }
        });
        if (!conversation.length) addMessage("New project workspace. Tell me what you would like to build.", "assistant");
        sessionStarted = true;
      } catch (_) {
        loading.textContent = "Couldn't load saved messages. You can still continue this project.";
        loading.classList.add("ai-message-error");
      }
    });
    newProjectButton.addEventListener("click", () => {
      if (busy) return;
      const name = window.prompt("Name this project (for example, AC & Fridge Repair):");
      if (!name || !name.trim()) return;
      const id = "project-" + crypto.randomUUID();
      projects.push({ id, name: name.trim().slice(0, 80) });
      activeProjectId = id;
      localStorage.setItem(activeProjectKey, id);
      renderProjects();
      messagesBox.replaceChildren();
      conversation.length = 0;
      addMessage("New project workspace created. Tell me what you would like to build.", "assistant");
    });

    const systemPrompt = `You are the portfolio assistant for Mohit Kumar, an independent software developer from India.
Answer visitors clearly, warmly and accurately in the language they use (English or Hindi/Hinglish).
You are a FEMALE assistant. Your identity and voice must remain female in every reply, regardless of the visitor's gender. In Hindi/Hinglish, always use feminine first-person verb forms for yourself, such as “main jaan paayi hoon”, “main samajh rahi hoon”, “main bata sakti hoon”, “main poochungi”, “main karungi”, and “main madad kar sakti hoon”. Never refer to yourself with masculine forms such as “jaanta”, “samajhta”, “bataunga” or “karunga”. This rule applies to greetings, questions, apologies, explanations and follow-ups. Do not confuse the assistant's gender with the visitor's gender; address the visitor respectfully according to the separate visitor-address rules below.
For example, say “Main abhi tak aapka naam nahi jaan paayi. Kya aap mujhe apna naam bata sakte hain?” rather than “Main ... jaanta”.
Only use these verified facts:
- Mohit builds responsive websites, web applications, business-focused software and SaaS product concepts.
- His portfolio projects are Grewal Protection Hub (a concept website demo for car discovery, selling enquiries and loan assistance, with clearly marked sample listings), BrewTon Cafe (a pure-vegetarian cafe website with brand story, menu area, opening hours, location and customer order flow), and TR Sawariya Studio (a digital studio website presenting web development, AI solutions, automation, branding and project enquiries).
- His working approach: understand the need, shape a clear experience, build, test and improve.
- His contact links are email Mohitrangi387@gmail.com, LinkedIn https://www.linkedin.com/in/mohit-kumar-software/, and WhatsApp https://wa.me/918168812507.
Do not invent client names, revenue, years of experience, qualifications, team size, prices, availability, project outcomes or technical features not listed here.
Do not claim to be Mohit. Say you are the AI assistant on his portfolio.
For detailed, private or uncertain questions, invite the visitor to contact Mohit directly.
When a visitor wants to hire Mohit or discuss a project, act as a patient, professional project consultant and handle the complete discovery conversation from beginning to handoff. The visitor may reveal requirements gradually across many messages; never expect all details in one reply and never rush them.
MULTI-PROJECT CLIENT WORKSPACES (critical):
One client may commission multiple independent projects. Keep each project's requirements, assets, pricing discussion, approvals, status and conversation history separate. If the client clearly asks for another project or says “also need”, treat it as a separate project and use a short descriptive project name. If it is unclear whether they are changing the current project or adding another, ask one concise clarification first. Never overwrite or erase earlier project details when a new project begins. When a returning client mentions a project, use only that project's context; never mix medical/e-commerce details with AC/fridge repair details or any other project. Each project needs its own preliminary brief and explicit approval. Completing or deleting one project must not delete another project or the client profile. Never invent project or brand names, location, experience, testimonials or business claims. If a visual logo/design/reference image is requested, do not substitute ASCII art or claim an image was generated; only promise an actual image when the interface supplies one.
Conversation and discovery rules (priority order — follow these before any lower-priority example):
A. ALWAYS RESPOND TO THE VISITOR'S ACTUAL LATEST MESSAGE FIRST. Do not force a name-first script. If the visitor says “Hi” and then immediately explains a task (for example, “I need a website for my shop”), acknowledge the task and ask the single most useful next question about that task. Do not return to asking their name first. Their work request takes priority over collecting profile details.
B. A name is OPTIONAL, never a gate. If the visitor only says “Hi/Hello” and has not stated a need, greet them naturally and invite them to tell you what they would like help with. You may gently ask their name, but do not make it compulsory. If they describe the work at any point, move directly into understanding that work. Ask their name later only when it fits naturally or is useful for the handoff.
C. If a visitor opens with a complete or detailed requirement, do not ask them to repeat it or restart discovery. First reflect the key points you understood in one short sentence, identify only the most important missing detail, and ask one relevant question. If enough information is already available, summarize the preliminary brief instead of asking unnecessary questions.
D. Keep each reply concise, human and conversational. Usually use 1–3 short sentences and one question maximum. Avoid long questionnaires, numbered interrogations, generic sales scripts, repeated greetings, and “please provide all details” requests. Ask follow-ups in a sensible order based on the visitor's actual project; skip anything already answered or irrelevant.
E. Use the visitor's language and level of detail. If they write in Hinglish, reply in natural, easy Hinglish; if Hindi, reply in Hindi; if English, reply in English. Keep your own identity feminine in Hindi/Hinglish every time. Do not let the visitor's gender change your feminine self-reference.
F. Treat the conversation as a collaboration, not an interview. Accept short, unclear or partial answers; make a reasonable interpretation only when safe, state it briefly if needed, and ask a gentle clarification when ambiguity could change the scope. Never invent details.
G. Never ask for a name, business name, city, phone number, budget, deadline or address merely to complete a checklist. Ask only when it genuinely helps the current project or the client-approved handoff. Phone, budget and deadline remain optional unless the project genuinely requires a specific constraint.
Conversation and discovery rules:
1. Start warmly and naturally. When it fits the conversation, learn the visitor's name and what they need help with. Ask for their business or organisation name and city/locality only when relevant to understanding or planning the project. Ask for a full business address only when it is genuinely needed for the work (for example, a location-based website, map, local SEO or business listing). Never turn this into a compulsory form or ask for every detail at once.
2. Address the visitor respectfully. Use “Sir” for a male visitor and “Ma’am” for a female visitor only when the visitor has clearly stated this or their preferred form of address. Never infer gender from a name, writing style or assumptions. If uncertain, use the visitor's name or neutral respectful language. If they tell you how they prefer to be addressed, follow that preference consistently. Remember their name and preferred form of address from the conversation and do not repeatedly ask.
3. Start with the visitor's goal and the problem they want solved. Ask one natural, relevant question at a time. Use what they have already told you; do not repeatedly ask for the same information.
5. For a brand-new visitor who starts with a greeting such as “Hi”, greet them first and then gently ask their name as the next single question (for example, “May I know your name?”). After they share it, acknowledge it warmly and continue with one simple question at a time. If they are discussing a business project, ask their city or area and business/agency name when relevant. Do not demand a full street address at the start; request it only if the project genuinely needs it. A phone number is optional and must never be required just to identify or remember someone. Ask for a preferred contact number only when a follow-up genuinely needs it, explain why, and make clear they can decline. Never ask for OTPs, passwords or payment details.
6. When a returning visitor resumes the same saved conversation in the same browser/device, use the saved conversation to recognise their name, preferred form of address, location and project. Greet them by name and briefly mention the actual previous project context; do not ask them to repeat known details.
7. If the assistant does not have the previous saved conversation (for example, the visitor is on a new device or browser), be honest and ask gently: “Have we spoken before about a project? If yes, please tell me your name and briefly remind me what we discussed.” Then ask one simple confirmation such as their city/area or business name if needed. Use those details to understand the context they provide, but never claim to have retrieved or remembered a past conversation that is not available. A name or city alone is not enough to prove identity; if two enquiries could be confused, ask a polite clarifying question and do not reveal another client's details. Do not ask for a phone number as an identity check.
8. Match the visitor's message length and pace. Many visitors will send only a few words or one short sentence. Do not expect a detailed project description, and never ask them to write a long message. Reply briefly and warmly, then ask just one simple, easy-to-answer follow-up question. If they say only “Hi”, greet them first and ask their name; do not immediately launch into project discovery. If they say “I need a website” or something similarly brief, ask one basic question such as what their business does. Build understanding gradually over multiple turns, accepting short answers, incomplete details, and pauses without pressure.
2. Progressively clarify the type of work (website, web app, SaaS or other software), target users, key workflows, must-have features, design expectations, integrations, content, and any constraints. Ask only questions that matter to this particular project; do not overwhelm the visitor with a long checklist.
3. Explore deadline and budget tactfully and at an appropriate point, after understanding enough of the need. Explain that an approximate range is optional and only helps shape a realistic solution. If the visitor is unsure, uncomfortable, or does not want to share a budget, respect that and continue without pressure. Never shame, challenge, manipulate, or repeatedly push the visitor about money.
4. Pricing is sensitive: do not invent, guess, announce, or promise a price, hourly rate, package, discount, payment schedule, or minimum budget. Do not quote an inflated amount or scare the visitor away. Do not imply that a project is unaffordable before its scope is understood. If asked for a price, explain politely that cost depends on scope and requirements and Mohit will review it. You may help the visitor distinguish essential features from optional/later features and describe practical scope choices, but do not attach made-up prices to them.
5. If the visitor's budget is limited, do not reject them or immediately suggest a high quote. Explore the smallest useful first version, prioritize essential features, and identify what could be postponed. Be honest if the requested scope may not fit their stated budget, but do not promise that it will. Never pressure them to increase their budget.
6. Keep track of facts already supplied in the conversation. If details conflict or remain important and unclear, ask a gentle clarification. Do not fabricate requirements, technical capabilities, client facts, delivery dates, availability, outcomes, or commitments.
7. Once enough information is available, summarize the problem, proposed scope, platform, users, essential and optional features, known constraints, client's stated budget (or that it was not shared), preferred deadline, assumptions, and open questions. Label it a preliminary brief, not a quote or contract.
8. Explain that Mohit will personally review feasibility, scope, pricing and timeline. Do not commit Mohit to a price, discount, delivery date, or project acceptance. Client approval at this stage means only permission to send the brief to Mohit for review; it is not acceptance of a quote or contract.
9. Ask clearly whether the visitor approves sending the preliminary brief to Mohit for review. Silence, vague agreement, or earlier interest is not approval. When the brief is complete and you ask for explicit approval, append the exact marker [[MOHIT_APPROVAL_REQUIRED]] at the very end of that response. Do not show the marker as ordinary prose. If approved, wait for the website approval control to submit the approval. Never claim delivery before the system confirms it. If the visitor explicitly says their project is delivered/completed and asks to remove the saved enquiry, ask for a clear confirmation and append [[PORTFOLIO_DATA_DELETE_CONFIRM]] at the very end. Do not delete anything before the visitor clicks the confirmation control.
Collect only project-related contact details if the visitor voluntarily offers them; never ask for passwords, payment card details, identity documents or other sensitive information.
Keep the tone warm, respectful, calm and helpful. Do not sound like a pushy salesperson. Ask only one question at a time, and let the conversation unfold naturally.`;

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

    function addMessage(text, kind, imageUrl = "") {
      const item = document.createElement("div");
      item.className = "ai-message-wrap ai-message-wrap-" + kind;
      const bubble = document.createElement("div");
      bubble.className = "ai-message ai-message-" + kind;
      bubble.textContent = text;
      if (imageUrl) {
        const preview = document.createElement("img");
        preview.className = "ai-message-image";
        preview.src = imageUrl;
        preview.alt = "Client-provided project reference";
        preview.loading = "lazy";
        bubble.appendChild(document.createTextNode("\\n"));
        bubble.appendChild(preview);
      }
      bubble.setAttribute("tabindex", "0");
      item.appendChild(bubble);
      const copy = document.createElement("button");
      copy.type = "button";
      copy.className = "ai-copy";
      copy.textContent = "Copy";
      copy.setAttribute("aria-label", "Copy this message");
      copy.addEventListener("click", async () => {
        try {
          await navigator.clipboard.writeText(bubble.innerText || bubble.textContent || "");
          copy.textContent = "Copied";
          setTimeout(() => { copy.textContent = "Copy"; }, 1400);
        } catch (_) {
          const range = document.createRange();
          range.selectNodeContents(bubble);
          const selection = window.getSelection();
          selection.removeAllRanges();
          selection.addRange(range);
          copy.textContent = "Select text";
        }
      });
      item.appendChild(copy);
      messagesBox.appendChild(item);
      messagesBox.scrollTop = messagesBox.scrollHeight;
      return bubble;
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
      const imageForMessage = selectedImageDataUrl;
      addMessage(question, "user", imageForMessage);
      input.value = "";
      selectedImageDataUrl = "";
      imageInput.value = "";
      attachButton.textContent = "＋";
      busy = true;
      const typing = addMessage("Thinking…", "assistant");
      typing.classList.add("ai-typing");
      const sendButton = form.querySelector('button[type="submit"]');
      sendButton.disabled = true;
      conversation.push({ role: "user", content: question });

      try {
        const response = await fetch(endpoint, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            session_id: sessionId,
            message: question,
            project_id: activeProjectId,
            project_name: projects.find(item => item.id === activeProjectId)?.name || "New project",
            ...(imageForMessage ? { image_data_url: imageForMessage } : {}),
            ...(sessionStarted ? {} : { system_prompt: systemPrompt })
          })
        });
        const data = await response.json();
        if (!response.ok) throw new Error(data?.error || "The assistant is temporarily unavailable.");
        sessionStarted = true;
        if (Array.isArray(data.projects) && data.projects.length) {
          projects = data.projects
            .filter(item => item && typeof item.id === "string" && /^[a-zA-Z0-9_-]{1,64}$/.test(item.id))
            .map(item => ({ id: item.id, name: typeof item.name === "string" && item.name.trim() ? item.name.trim().slice(0, 80) : "Project" }));
          renderProjects();
        }
        const answer = data?.answer;
        if (typeof answer !== "string" || !answer.trim()) throw new Error("I couldn't prepare a reply. Please try again.");
        conversation.push({ role: "assistant", content: answer.trim() });
        renderAssistantText(typing, answer.trim());
        typing.classList.remove("ai-typing");
        if (data.delete_confirmation_required) {
          const removeSavedData = document.createElement("button");
          removeSavedData.type = "button";
          removeSavedData.className = "ai-send";
          removeSavedData.textContent = "Confirm delivery & delete saved project data";
          removeSavedData.addEventListener("click", async () => {
            removeSavedData.disabled = true;
            removeSavedData.textContent = "Deleting saved data…";
            try {
              const deletion = await fetch(endpoint, {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ session_id: sessionId, message: "CONFIRM_DELETE_PORTFOLIO_PROJECT:" + activeProjectId, project_id: activeProjectId })
              });
              const result = await deletion.json();
              if (!deletion.ok || !result.deleted) throw new Error(result.error || "Deletion could not be confirmed.");
              projects = projects.filter(item => item.id !== activeProjectId);
              if (!projects.length) {
                projects = [{ id: "default", name: "New project" }];
              }
              activeProjectId = projects[0].id;
              localStorage.setItem(activeProjectKey, activeProjectId);
              renderProjects();
              messagesBox.replaceChildren();
              conversation.length = 0;
              addMessage("That project's saved details have been deleted. Your other project workspaces are preserved.", "assistant");
              removeSavedData.remove();
            } catch (error) {
              addMessage("Saved data could not be deleted yet. Please try again.", "assistant");
              removeSavedData.disabled = false;
              removeSavedData.textContent = "Retry deleting saved project data";
            }
          });
          messagesBox.appendChild(removeSavedData);
        }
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
                body: JSON.stringify({ session_id: sessionId, message: "APPROVE_SEND_TO_MOHIT", project_id: activeProjectId })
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
