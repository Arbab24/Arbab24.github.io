/**
 * Main Application Controller for "Pforzheim AI Course Islands" (by Prof Luarn).
 * Manages state persistence, 3D world coordination, Course Dashboards,
 * Moodle PDF/PPTX slide uploads, Unit4_8SKILL overviews, AI Assistant chat, and Student Dashboard.
 */

(function () {
  const STORAGE_KEYS = {
    COURSES: 'pforzheim_islands_courses_v1',
    AI_CONFIG: 'pforzheim_islands_ai_cfg_v1',
    CHATS: 'pforzheim_islands_chats_v1'
  };

  const DEFAULT_AI_CONFIG = {
    provider: 'local', // 'local' | 'gemini' | 'openai' | 'ollama'
    endpoint: '',
    model: '',
    apiKey: ''
  };

  const PROVIDER_DEFAULTS = {
    local: { endpoint: '', model: '' },
    gemini: {
      endpoint: 'https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent',
      model: 'gemini-2.5-flash'
    },
    openai: {
      endpoint: 'https://api.openai.com/v1/chat/completions',
      model: 'gpt-4o-mini'
    },
    ollama: {
      endpoint: 'http://localhost:11434/v1/chat/completions',
      model: 'llama3.1'
    }
  };

  const state = {
    view: 'world', // 'world' | 'course' | 'student'
    activeCourseId: 'ai-frontiers',
    activeTab: 'all', // 'all' | 'topics' | 'terms' | 'plan' | 'outline'
    courses: [],
    aiConfig: { ...DEFAULT_AI_CONFIG },
    chats: {},
    isProcessingUpload: false,
    isAskingAssistant: false,
    world: null
  };

  // ---------- Safe Formatting & Persistence ----------
  function escapeHtml(str) {
    return String(str || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function formatNotStated(htmlText) {
    return htmlText.replace(
      /\[Not stated in source\]/gi,
      '<span class="not-stated-tag">[Not stated in source]</span>'
    );
  }

  function renderSimpleMarkdown(raw) {
    const escaped = escapeHtml(raw);
    const withFormatting = escaped
      .replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')
      .replace(/(^|[\s(])_([^_\n]+?)_(?=[\s).,!?:;]|$)/g, '$1<em>$2</em>')
      .replace(/`([^`]+)`/g, '<code>$1</code>');

    const lines = withFormatting.split('\n');
    let out = [];
    let inList = false;

    for (const line of lines) {
      const trimmed = line.trim();
      if (/^[-*]\s+/.test(trimmed)) {
        if (!inList) {
          out.push('<ul>');
          inList = true;
        }
        out.push(`<li>${trimmed.replace(/^[-*]\s+/, '')}</li>`);
      } else {
        if (inList) {
          out.push('</ul>');
          inList = false;
        }
        if (trimmed) {
          out.push(`<p>${trimmed}</p>`);
        }
      }
    }
    if (inList) out.push('</ul>');
    return formatNotStated(out.join(''));
  }

  function cloneSampleCourses() {
    return JSON.parse(JSON.stringify(window.SAMPLE_COURSES || []));
  }

  function loadState() {
    try {
      const savedCourses = localStorage.getItem(STORAGE_KEYS.COURSES);
      state.courses = savedCourses ? JSON.parse(savedCourses) : cloneSampleCourses();
    } catch {
      state.courses = cloneSampleCourses();
    }

    try {
      const savedCfg = localStorage.getItem(STORAGE_KEYS.AI_CONFIG);
      state.aiConfig = savedCfg ? { ...DEFAULT_AI_CONFIG, ...JSON.parse(savedCfg) } : { ...DEFAULT_AI_CONFIG };
    } catch {
      state.aiConfig = { ...DEFAULT_AI_CONFIG };
    }

    try {
      const savedChats = localStorage.getItem(STORAGE_KEYS.CHATS);
      state.chats = savedChats ? JSON.parse(savedChats) : {};
    } catch {
      state.chats = {};
    }
  }

  function saveCourses() {
    try {
      localStorage.setItem(STORAGE_KEYS.COURSES, JSON.stringify(state.courses));
    } catch {
      showToast('Storage limit reached in browser localStorage; uploaded deck kept for this session.', 'warning');
    }
    renderWorldQuickCards();
    if (state.world) state.world.updateCourses(state.courses);
  }

  function saveAiConfig() {
    try {
      localStorage.setItem(STORAGE_KEYS.AI_CONFIG, JSON.stringify(state.aiConfig));
    } catch {
      // Ignore storage error
    }
  }

  function saveChats() {
    try {
      localStorage.setItem(STORAGE_KEYS.CHATS, JSON.stringify(state.chats));
    } catch {
      // Ignore storage error
    }
  }

  function getActiveCourse() {
    return state.courses.find((c) => c.id === state.activeCourseId) || state.courses[0];
  }

  function isLiveAiConfigured() {
    if (!state.aiConfig || state.aiConfig.provider === 'local') return false;
    if (state.aiConfig.provider === 'ollama') return true;
    return Boolean(state.aiConfig.apiKey && state.aiConfig.apiKey.trim().length > 4);
  }

  function computeCourseProgress(course) {
    const topics = (course.analysis && course.analysis.lectureTopics) || [];
    const plan = (course.analysis && course.analysis.studyPlan) || [];
    const total = topics.length + plan.length;
    if (!total) return { percent: 0, done: 0, total: 0, topicsDone: 0, topicsTotal: 0, planDone: 0, planTotal: 0 };
    const topicsDone = topics.filter((t) => t.completed).length;
    const planDone = plan.filter((s) => s.completed).length;
    const done = topicsDone + planDone;
    return {
      percent: Math.round((done / total) * 100),
      done,
      total,
      topicsDone,
      topicsTotal: topics.length,
      planDone,
      planTotal: plan.length
    };
  }

  // ---------- Toast Notifications ----------
  function showToast(message, type = 'info') {
    const container = document.getElementById('toast-container');
    if (!container) return;
    const toast = document.createElement('div');
    toast.className = `toast toast-${type}`;
    toast.textContent = message;
    container.appendChild(toast);
    setTimeout(() => {
      toast.style.opacity = '0';
      toast.style.transform = 'translateY(8px)';
      setTimeout(() => toast.remove(), 260);
    }, 3800);
  }

  // ---------- View Routing ----------
  function switchView(viewName, courseId = null) {
    state.view = viewName;
    if (courseId) state.activeCourseId = courseId;

    const coursePanel = document.getElementById('course-dashboard-view');
    const studentPanel = document.getElementById('student-dashboard-view');
    const worldBottom = document.getElementById('world-bottom-bar');

    coursePanel.classList.toggle('hidden', viewName !== 'course');
    studentPanel.classList.toggle('hidden', viewName !== 'student');
    worldBottom.classList.toggle('hidden', viewName !== 'world');

    // Update top nav active pills
    document.getElementById('nav-world-btn').classList.toggle('active', viewName === 'world');
    document.getElementById('nav-student-btn').classList.toggle('active', viewName === 'student');
    document.querySelectorAll('.course-quick-btn').forEach((btn) => {
      btn.classList.toggle('active', viewName === 'course' && btn.dataset.course === state.activeCourseId);
    });

    if (state.world) {
      state.world.setPaused(viewName !== 'world');
      if (viewName === 'course' && courseId) {
        state.world.focusIsland(courseId);
      } else if (viewName === 'world') {
        state.world.resetCamera();
      }
    }

    if (viewName === 'course') {
      renderCourseDashboard();
    } else if (viewName === 'student') {
      renderStudentDashboard();
    } else {
      renderWorldQuickCards();
    }
  }

  function updateAiStatusBadge() {
    const dot = document.getElementById('ai-status-dot');
    const label = document.getElementById('ai-status-label');
    const pill = document.getElementById('open-ai-settings-btn');
    const live = isLiveAiConfigured();

    if (live) {
      dot.className = 'status-dot live';
      const provName = state.aiConfig.provider.toUpperCase();
      label.textContent = `Live AI (${provName})`;
      pill.classList.add('is-live');
    } else {
      dot.className = 'status-dot simulated';
      label.textContent = 'Simulated AI (Local)';
      pill.classList.remove('is-live');
    }
  }

  // ---------- World Bottom Quick Cards ----------
  function renderWorldQuickCards() {
    const container = document.getElementById('world-quick-cards');
    if (!container) return;

    container.innerHTML = state.courses
      .map((c) => {
        const prog = computeCourseProgress(c);
        const badgeText = c.isSampleData ? 'Sample Data' : `${c.decks.length} Uploaded`;
        const dotClass = c.id === 'ai-frontiers' ? 'dot-blue' : 'dot-emerald';
        return `
          <button class="world-island-card" data-open-course="${escapeHtml(c.id)}">
            <div class="wic-top">
              <span class="course-dot ${dotClass}"></span>
              <span class="wic-code">${escapeHtml(c.code)}</span>
              <span class="wic-tag ${c.isSampleData ? 'tag-sample' : 'tag-uploaded'}">${escapeHtml(badgeText)}</span>
            </div>
            <div class="wic-title">${escapeHtml(c.title)}</div>
            <div class="wic-progress">
              <div class="mini-progress-track">
                <div class="mini-progress-fill" style="width:${prog.percent}%; background:${escapeHtml(c.themeColor)}"></div>
              </div>
              <span>${prog.percent}%</span>
            </div>
          </button>
        `;
      })
      .join('');

    container.querySelectorAll('[data-open-course]').forEach((btn) => {
      btn.addEventListener('click', () => {
        switchView('course', btn.dataset.openCourse);
      });
    });
  }

  // ---------- Course Dashboard Rendering ----------
  function getCourseChatMessages(course) {
    if (!state.chats[course.id] || !state.chats[course.id].length) {
      const modeHint = isLiveAiConfigured()
        ? `Live AI (${state.aiConfig.provider}) is connected.`
        : `No Live AI API is connected — running in **Local Grounded Analyzer (Simulated AI)** mode.`;
      state.chats[course.id] = [
        {
          role: 'assistant',
          mode: isLiveAiConfigured() ? 'live' : 'simulated',
          content: `Hello! I am your grounded course assistant for **${course.code} — ${course.title}**. ${modeHint}\n\nAsk me anything about your uploaded lecture slides, terminology, takeaways, or deadlines. If a detail is absent from the course documents, I will explicitly report \`[Not stated in source]\`.`
        }
      ];
    }
    return state.chats[course.id];
  }

  function renderCourseDashboard() {
    const course = getActiveCourse();
    const container = document.getElementById('course-dashboard-content');
    if (!course || !container) return;

    const prog = computeCourseProgress(course);
    const live = isLiveAiConfigured();
    const analysis = course.analysis || {};
    const totalSlides = (course.decks || []).reduce((acc, d) => acc + (d.slideCount || d.slides?.length || 0), 0);

    let dataBadgeHtml = '';
    if (course.isSampleData) {
      dataBadgeHtml = `<span class="badge badge-sample">Sample Preloaded Data</span>`;
    } else {
      dataBadgeHtml = `<span class="badge badge-uploaded">Analyzed from Uploaded Slides (${course.decks.length} file${course.decks.length === 1 ? '' : 's'}, ${totalSlides} slides)</span>`;
    }

    const aiModeBanner = live
      ? `<div class="transparency-banner is-live">
           <span class="tb-icon">✦</span>
           <div>
             <strong>Live AI Active (${escapeHtml(state.aiConfig.provider.toUpperCase())} · ${escapeHtml(state.aiConfig.model || 'default')})</strong>
             <span>Processing slides with <code>Unit4_8SKILL (study-brief-deck)</code>. Strict source grounding enabled.</span>
           </div>
           <button class="btn btn-xs btn-secondary" id="reanalyze-course-btn">Re-analyze Slides</button>
         </div>`
      : `<div class="transparency-banner is-simulated">
           <span class="tb-icon">⚙</span>
           <div>
             <strong>Simulated AI Mode (Offline Grounded Analyzer — No API Key Configured)</strong>
             <span>PDF/PPTX slide text extraction is 100% real in-browser; summaries, study plans, and Q&amp;A use local extractive rules following <code>Unit4_8SKILL</code> without inventing facts.</span>
           </div>
           <button class="btn btn-xs btn-primary" id="banner-connect-ai-btn">Connect Live AI</button>
         </div>`;

    const decksHtml = (course.decks || [])
      .map(
        (d) => `
        <div class="deck-item">
          <div class="deck-info">
            <span class="deck-ext">${escapeHtml((d.fileType || 'FILE').toUpperCase())}</span>
            <div>
              <div class="deck-name">${escapeHtml(d.fileName)}</div>
              <div class="deck-meta">${d.slideCount || (d.slides ? d.slides.length : 0)} slides/pages · ${escapeHtml(d.uploadedAt)}</div>
            </div>
          </div>
          <div class="deck-actions">
            <button class="btn btn-xs btn-secondary" data-inspect-deck="${escapeHtml(d.id)}">Inspect Text</button>
            <button class="btn btn-xs btn-ghost-danger" data-remove-deck="${escapeHtml(d.id)}" title="Remove deck">✕</button>
          </div>
        </div>
      `
      )
      .join('');

    const messages = getCourseChatMessages(course);
    const chatHtml = messages
      .map(
        (m) => `
        <div class="chat-msg ${m.role === 'user' ? 'msg-user' : 'msg-assistant'}">
          <div class="msg-meta">
            <span>${m.role === 'user' ? 'You' : 'Course AI Assistant'}</span>
            ${
              m.role === 'assistant'
                ? `<span class="msg-mode-tag ${m.mode === 'live' ? 'live' : 'sim'}">${m.mode === 'live' ? 'Live AI' : 'Local Grounded'}</span>`
                : ''
            }
          </div>
          <div class="msg-body">${renderSimpleMarkdown(m.content)}</div>
        </div>
      `
      )
      .join('');

    container.innerHTML = `
      <!-- Course Header -->
      <div class="dashboard-header">
        <div class="dh-left">
          <button class="btn btn-secondary btn-back" id="course-back-world-btn">← Back to 3D Islands</button>
          <div class="dh-title-block">
            <div class="dh-badges">
              <span class="course-code-pill" style="background:${escapeHtml(course.themeColor)}">${escapeHtml(course.code)}</span>
              ${dataBadgeHtml}
              <span class="badge badge-skill">Skill: Unit4_8SKILL</span>
            </div>
            <h2>${escapeHtml(course.title)}</h2>
            <p class="dh-sub">${escapeHtml(course.subtitle)} · ${escapeHtml(course.instructor)} · ${escapeHtml(course.semester)}</p>
          </div>
        </div>
        <div class="dh-right">
          <div class="progress-summary-chip">
            <span>Course Progress</span>
            <strong>${prog.percent}%</strong>
            <div class="mini-progress-track wide">
              <div class="mini-progress-fill" style="width:${prog.percent}%; background:${escapeHtml(course.themeColor)}"></div>
            </div>
          </div>
          <button class="btn btn-secondary" id="course-to-student-btn">🎓 Student Dashboard</button>
        </div>
      </div>

      ${aiModeBanner}

      <!-- Upload Lecture Slides Card -->
      <section class="upload-section card-surface" aria-label="Upload Lecture Slides">
        <div class="upload-grid">
          <div class="upload-dropzone" id="slide-dropzone" tabindex="0" role="button" aria-label="Drop PDF or PowerPoint slides here or click to browse">
            <input type="file" id="slide-file-input" accept=".pdf,.pptx,.ppt,.txt,.md" multiple hidden />
            <div class="dropzone-icon">📤</div>
            <div class="dropzone-text">
              <strong>Upload Lecture Slides from Moodle</strong>
              <span>Drag &amp; drop <strong>.pdf</strong> or <strong>.pptx</strong> files here, or click to browse</span>
              <small>Processed locally in your browser via PDF.js &amp; JSZip · Zero hallucination mode</small>
            </div>
            <button type="button" class="btn btn-primary" id="browse-slides-btn">Select Slides</button>
          </div>

          <div class="uploaded-decks-box">
            <div class="decks-box-header">
              <h3>Course Materials (${(course.decks || []).length})</h3>
              ${
                !course.isSampleData
                  ? `<button class="btn btn-xs btn-ghost" id="restore-sample-course-btn">Restore Sample Data</button>`
                  : `<span class="sample-note">Uploading replaces sample demo</span>`
              }
            </div>
            <div class="decks-list">
              ${decksHtml || '<p class="empty-muted">No slide decks loaded yet. Upload a PDF or PPTX from Moodle.</p>'}
            </div>
          </div>
        </div>
        <div class="upload-status-bar hidden" id="upload-status-bar">
          <div class="spinner"></div>
          <span id="upload-status-text">Extracting slides...</span>
        </div>
      </section>

      <!-- Main Workspace: Structured Overview + AI Assistant -->
      <div class="course-workspace-grid">
        <!-- Left: Unit4_8SKILL Structured Course Overview -->
        <div class="overview-column">
          <div class="overview-tabs" role="tablist">
            <button class="tab-btn ${state.activeTab === 'all' ? 'active' : ''}" data-tab="all">Full Overview</button>
            <button class="tab-btn ${state.activeTab === 'topics' ? 'active' : ''}" data-tab="topics">Topics &amp; Takeaways</button>
            <button class="tab-btn ${state.activeTab === 'terms' ? 'active' : ''}" data-tab="terms">Concepts &amp; Terminology</button>
            <button class="tab-btn ${state.activeTab === 'plan' ? 'active' : ''}" data-tab="plan">Study Plan &amp; Deadlines</button>
            <button class="tab-btn ${state.activeTab === 'outline' ? 'active' : ''}" data-tab="outline">Slide Outline</button>
          </div>

          <div class="overview-sections">
            ${renderOverviewSections(course, analysis, state.activeTab)}
          </div>
        </div>

        <!-- Right: Grounded Course AI Assistant -->
        <aside class="assistant-column card-surface" aria-label="Course AI Assistant">
          <div class="assistant-header">
            <div>
              <div class="assistant-title-row">
                <span class="assistant-avatar">🤖</span>
                <h3>Course AI Assistant</h3>
              </div>
              <span class="assistant-mode-sub ${live ? 'live' : 'sim'}">
                ${live ? `Connected: ${escapeHtml(state.aiConfig.provider)} (${escapeHtml(state.aiConfig.model || 'default')})` : 'Simulated AI · Local Grounded Search'}
              </span>
            </div>
            <button class="btn btn-xs btn-ghost" id="clear-chat-btn" title="Clear conversation">Clear</button>
          </div>

          <div class="assistant-prompts">
            <button class="prompt-chip" data-prompt="What are the main lecture topics covered?">Lecture topics?</button>
            <button class="prompt-chip" data-prompt="List all deadlines, exam dates, and grading weights.">Deadlines &amp; weights?</button>
            <button class="prompt-chip" data-prompt="Explain the important terminology from the slides.">Key terms?</button>
            <button class="prompt-chip" data-prompt="What are the main learning takeaways?">Main takeaways?</button>
          </div>

          <div class="chat-messages" id="chat-messages-box">
            ${chatHtml}
          </div>

          <form class="chat-input-form" id="chat-form">
            <input
              type="text"
              id="chat-input"
              placeholder="Ask a question grounded in your slides..."
              autocomplete="off"
              ${state.isAskingAssistant ? 'disabled' : ''}
            />
            <button type="submit" class="btn btn-primary" ${state.isAskingAssistant ? 'disabled' : ''}>
              ${state.isAskingAssistant ? '...' : 'Ask'}
            </button>
          </form>
        </aside>
      </div>
    `;

    bindCourseDashboardEvents(course);
    const chatBox = document.getElementById('chat-messages-box');
    if (chatBox) chatBox.scrollTop = chatBox.scrollHeight;
  }

  function renderOverviewSections(course, analysis, tab) {
    const showAll = tab === 'all';
    const blocks = [];

    // 1. Summary
    if (showAll || tab === 'topics') {
      blocks.push(`
        <article class="card-surface section-card">
          <div class="section-head">
            <h3>Executive Course Summary</h3>
            <span class="section-tag">${escapeHtml(analysis.skillUsed || 'Unit4_8SKILL')}</span>
          </div>
          <p class="summary-text">${formatNotStated(escapeHtml(analysis.summary || '[Not stated in source]'))}</p>
        </article>
      `);
    }

    // 2. Lecture Topics (interactive checkboxes)
    if (showAll || tab === 'topics') {
      const topics = analysis.lectureTopics || [];
      const topicsHtml = topics.length
        ? topics
            .map(
              (t) => `
            <label class="check-card ${t.completed ? 'is-done' : ''}">
              <input type="checkbox" data-toggle-topic="${escapeHtml(t.id)}" ${t.completed ? 'checked' : ''} />
              <div class="check-card-body">
                <div class="cc-top">
                  <strong>${escapeHtml(t.title)}</strong>
                  <span class="citation-pill">${escapeHtml(t.deckName)} · ${escapeHtml(t.slideRange)}</span>
                </div>
                <p>${formatNotStated(escapeHtml(t.summary))}</p>
              </div>
            </label>
          `
            )
            .join('')
        : '<p class="empty-muted">No lecture topics extracted yet.</p>';

      blocks.push(`
        <article class="card-surface section-card">
          <div class="section-head">
            <h3>Lecture Topics</h3>
            <span class="section-count">${topics.filter((t) => t.completed).length}/${topics.length} studied</span>
          </div>
          <div class="check-list">${topicsHtml}</div>
        </article>
      `);
    }

    // 3. Learning Takeaways
    if (showAll || tab === 'topics') {
      const takeaways = analysis.takeaways || [];
      const takeawaysHtml = takeaways.length
        ? `<ul class="takeaways-list">
            ${takeaways
              .map(
                (tk) => `
              <li>
                <span>${formatNotStated(escapeHtml(tk.text))}</span>
                <span class="citation-pill">${escapeHtml(tk.citation || '')}</span>
              </li>
            `
              )
              .join('')}
          </ul>`
        : '<p class="empty-muted">[Not stated in source]</p>';

      blocks.push(`
        <article class="card-surface section-card">
          <div class="section-head">
            <h3>Learning Takeaways &amp; Research Notes</h3>
            <span class="section-tag">Unit4_8SKILL Step 3</span>
          </div>
          ${takeawaysHtml}
        </article>
      `);
    }

    // 4. Key Concepts & Important Terminology
    if (showAll || tab === 'terms') {
      const concepts = analysis.keyConcepts || [];
      const conceptsHtml = concepts.length
        ? `<div class="concepts-grid">
            ${concepts
              .map(
                (c) => `
              <div class="concept-tile">
                <div class="ct-title">${escapeHtml(c.name)}</div>
                <p>${formatNotStated(escapeHtml(c.explanation))}</p>
                <span class="citation-pill">${escapeHtml(c.citation || '')}</span>
              </div>
            `
              )
              .join('')}
          </div>`
        : '<p class="empty-muted">[Not stated in source]</p>';

      const terms = analysis.terminology || [];
      const termsHtml = terms.length
        ? `<div class="terms-list">
            ${terms
              .map(
                (tm) => `
              <div class="term-row">
                <div class="term-name">${escapeHtml(tm.term)}</div>
                <div class="term-def">
                  ${formatNotStated(escapeHtml(tm.definition))}
                  <span class="citation-pill">${escapeHtml(tm.citation || '')}</span>
                </div>
              </div>
            `
              )
              .join('')}
          </div>`
        : '<p class="empty-muted">[Not stated in source]</p>';

      blocks.push(`
        <article class="card-surface section-card">
          <div class="section-head">
            <h3>Key Concepts</h3>
            <span class="section-count">${concepts.length} concepts</span>
          </div>
          ${conceptsHtml}
        </article>

        <article class="card-surface section-card">
          <div class="section-head">
            <h3>Important Terminology</h3>
            <span class="section-count">${terms.length} terms</span>
          </div>
          ${termsHtml}
        </article>
      `);
    }

    // 5. Deadline Audit & Study Plan (Unit4_8SKILL Steps 1 & 2)
    if (showAll || tab === 'plan') {
      const audit = analysis.deadlineAudit || [];
      const auditHtml = audit.length
        ? `<div class="table-wrap">
            <table class="audit-table">
              <thead>
                <tr>
                  <th>Deliverable / Exam</th>
                  <th>Due Date</th>
                  <th>Weight</th>
                  <th>Source</th>
                </tr>
              </thead>
              <tbody>
                ${audit
                  .map(
                    (row) => `
                  <tr>
                    <td><strong>${escapeHtml(row.deliverable)}</strong></td>
                    <td>${formatNotStated(escapeHtml(row.dueDate))}</td>
                    <td>${formatNotStated(escapeHtml(row.weight))}</td>
                    <td><span class="citation-pill">${escapeHtml(row.citation || '')}</span></td>
                  </tr>
                `
                  )
                  .join('')}
              </tbody>
            </table>
          </div>`
        : '<p class="empty-muted">[Not stated in source]</p>';

      const plan = analysis.studyPlan || [];
      const planHtml = plan.length
        ? plan
            .map(
              (sp) => `
            <label class="check-card ${sp.completed ? 'is-done' : ''}">
              <input type="checkbox" data-toggle-plan="${escapeHtml(sp.id)}" ${sp.completed ? 'checked' : ''} />
              <div class="check-card-body">
                <div class="cc-top">
                  <div>
                    <span class="phase-tag">${escapeHtml(sp.phase)}</span>
                    <strong>${escapeHtml(sp.milestone)}</strong>
                  </div>
                  <span class="date-pill">${formatNotStated(escapeHtml(sp.targetDate))}</span>
                </div>
                <p>${formatNotStated(escapeHtml(sp.details))}</p>
                ${sp.citation ? `<span class="citation-pill">${escapeHtml(sp.citation)}</span>` : ''}
              </div>
            </label>
          `
            )
            .join('')
        : '<p class="empty-muted">No study plan items generated yet.</p>';

      blocks.push(`
        <article class="card-surface section-card">
          <div class="section-head">
            <h3>Deadline &amp; Deliverable Audit</h3>
            <span class="section-tag">Unit4_8SKILL Step 1</span>
          </div>
          ${auditHtml}
        </article>

        <article class="card-surface section-card">
          <div class="section-head">
            <h3>Master Study Plan</h3>
            <span class="section-count">${plan.filter((p) => p.completed).length}/${plan.length} completed</span>
          </div>
          <div class="check-list">${planHtml}</div>
        </article>
      `);
    }

    // 6. Presentation Slide Outline (Unit4_8SKILL Step 4)
    if (showAll || tab === 'outline') {
      const outline = analysis.slideOutline || [];
      const outlineHtml = outline.length
        ? `<div class="outline-grid">
            ${outline
              .map(
                (sl) => `
              <div class="outline-card">
                <div class="oc-head">
                  <span class="oc-num">Slide ${sl.slideNumber}</span>
                  <span class="citation-pill">${escapeHtml(sl.citation || '')}</span>
                </div>
                <h4>${escapeHtml(sl.title)}</h4>
                <ul class="oc-bullets">
                  ${(sl.bullets || []).map((b) => `<li>${formatNotStated(escapeHtml(b))}</li>`).join('')}
                </ul>
                <div class="oc-meta">
                  <div><strong>Visual:</strong> ${formatNotStated(escapeHtml(sl.visual || '[Not stated in source]'))}</div>
                  <div><strong>Notes:</strong> ${formatNotStated(escapeHtml(sl.speakerNotes || ''))}</div>
                </div>
              </div>
            `
              )
              .join('')}
          </div>`
        : '<p class="empty-muted">Upload slides to generate a presentation outline.</p>';

      blocks.push(`
        <article class="card-surface section-card">
          <div class="section-head">
            <h3>Presentation Slide Outline</h3>
            <span class="section-tag">Unit4_8SKILL Step 4</span>
          </div>
          ${outlineHtml}
        </article>
      `);
    }

    return blocks.join('');
  }

  function bindCourseDashboardEvents(course) {
    document.getElementById('course-back-world-btn')?.addEventListener('click', () => switchView('world'));
    document.getElementById('course-to-student-btn')?.addEventListener('click', () => switchView('student'));
    document.getElementById('banner-connect-ai-btn')?.addEventListener('click', openAiSettingsModal);

    document.getElementById('reanalyze-course-btn')?.addEventListener('click', async () => {
      await runCourseAnalysis(course);
    });

    document.getElementById('restore-sample-course-btn')?.addEventListener('click', () => {
      const sampleMatch = cloneSampleCourses().find((s) => s.id === course.id);
      if (!sampleMatch) return;
      const idx = state.courses.findIndex((c) => c.id === course.id);
      state.courses[idx] = sampleMatch;
      delete state.chats[course.id];
      saveCourses();
      saveChats();
      renderCourseDashboard();
      showToast(`Restored sample data for ${course.code}.`, 'info');
    });

    // Sub-tabs
    document.querySelectorAll('.overview-tabs .tab-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        state.activeTab = btn.dataset.tab;
        renderCourseDashboard();
      });
    });

    // Topic checkboxes
    document.querySelectorAll('[data-toggle-topic]').forEach((cb) => {
      cb.addEventListener('change', () => {
        const topic = (course.analysis.lectureTopics || []).find((t) => t.id === cb.dataset.toggleTopic);
        if (topic) {
          topic.completed = cb.checked;
          saveCourses();
          renderCourseDashboard();
        }
      });
    });

    // Study plan checkboxes
    document.querySelectorAll('[data-toggle-plan]').forEach((cb) => {
      cb.addEventListener('change', () => {
        const item = (course.analysis.studyPlan || []).find((s) => s.id === cb.dataset.togglePlan);
        if (item) {
          item.completed = cb.checked;
          saveCourses();
          renderCourseDashboard();
        }
      });
    });

    // Deck inspect & remove
    document.querySelectorAll('[data-inspect-deck]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const deck = (course.decks || []).find((d) => d.id === btn.dataset.inspectDeck);
        if (deck) openSlideInspector(deck);
      });
    });

    document.querySelectorAll('[data-remove-deck]').forEach((btn) => {
      btn.addEventListener('click', async () => {
        course.decks = (course.decks || []).filter((d) => d.id !== btn.dataset.removeDeck);
        if (!course.decks.length) {
          course.isSampleData = false;
        }
        await runCourseAnalysis(course);
        showToast('Removed slide deck and updated course overview.', 'info');
      });
    });

    // File Upload Dropzone
    const dropzone = document.getElementById('slide-dropzone');
    const fileInput = document.getElementById('slide-file-input');
    const browseBtn = document.getElementById('browse-slides-btn');

    browseBtn?.addEventListener('click', (e) => {
      e.stopPropagation();
      fileInput?.click();
    });
    dropzone?.addEventListener('click', () => fileInput?.click());
    dropzone?.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        fileInput?.click();
      }
    });

    dropzone?.addEventListener('dragover', (e) => {
      e.preventDefault();
      dropzone.classList.add('is-dragover');
    });
    dropzone?.addEventListener('dragleave', () => dropzone.classList.remove('is-dragover'));
    dropzone?.addEventListener('drop', (e) => {
      e.preventDefault();
      dropzone.classList.remove('is-dragover');
      if (e.dataTransfer?.files?.length) {
        handleUploadedFiles(course, Array.from(e.dataTransfer.files));
      }
    });

    fileInput?.addEventListener('change', (e) => {
      if (e.target.files?.length) {
        handleUploadedFiles(course, Array.from(e.target.files));
      }
    });

    // AI Assistant Chat
    document.querySelectorAll('.prompt-chip').forEach((chip) => {
      chip.addEventListener('click', () => {
        const input = document.getElementById('chat-input');
        if (input) {
          input.value = chip.dataset.prompt;
          document.getElementById('chat-form')?.dispatchEvent(new Event('submit', { cancelable: true }));
        }
      });
    });

    document.getElementById('clear-chat-btn')?.addEventListener('click', () => {
      delete state.chats[course.id];
      saveChats();
      renderCourseDashboard();
    });

    document.getElementById('chat-form')?.addEventListener('submit', async (e) => {
      e.preventDefault();
      const input = document.getElementById('chat-input');
      const question = (input?.value || '').trim();
      if (!question || state.isAskingAssistant) return;

      const history = getCourseChatMessages(course);
      history.push({ role: 'user', content: question });
      input.value = '';
      state.isAskingAssistant = true;
      renderCourseDashboard();

      try {
        const res = await window.CourseAIProcessor.askCourseAssistant(question, course, state.aiConfig, history);
        history.push({
          role: 'assistant',
          mode: res.mode,
          content: res.answer
        });
      } catch (err) {
        const fallback = await window.CourseAIProcessor.askCourseAssistant(question, course, { provider: 'local' });
        history.push({
          role: 'assistant',
          mode: 'simulated',
          content: `Live AI request failed (${err.message}). Local Grounded Fallback:\n\n${fallback.answer}`
        });
      } finally {
        state.isAskingAssistant = false;
        saveChats();
        renderCourseDashboard();
      }
    });
  }

  // ---------- Upload & Analysis Pipeline ----------
  async function handleUploadedFiles(course, files) {
    const statusBar = document.getElementById('upload-status-bar');
    const statusText = document.getElementById('upload-status-text');

    const setStatus = (msg) => {
      if (statusBar && statusText) {
        statusBar.classList.remove('hidden');
        statusText.textContent = msg;
      }
    };

    try {
      state.isProcessingUpload = true;
      const parsedDecks = [];
      const allWarnings = [];

      for (let i = 0; i < files.length; i++) {
        const file = files[i];
        setStatus(`Extracting slides (${i + 1}/${files.length}): ${file.name}...`);
        const parsed = await window.CourseAIProcessor.parseSlideFile(file);
        if (parsed.warnings && parsed.warnings.length) {
          allWarnings.push(...parsed.warnings);
        }
        parsedDecks.push({
          id: `deck-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
          fileName: parsed.fileName,
          fileType: parsed.fileType,
          uploadedAt: new Date().toLocaleString([], { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' }),
          slideCount: parsed.slideCount,
          isSample: false,
          slides: parsed.slides
        });
      }

      if (course.isSampleData) {
        // First real Moodle upload replaces the preloaded sample deck so analysis stays strictly grounded in student's files
        course.decks = parsedDecks;
        course.isSampleData = false;
        delete state.chats[course.id];
      } else {
        course.decks = [...(course.decks || []), ...parsedDecks];
      }

      setStatus(
        isLiveAiConfigured()
          ? `Running Unit4_8SKILL (study-brief-deck) with Live AI (${state.aiConfig.provider})...`
          : 'Running Unit4_8SKILL (study-brief-deck) via Local Grounded Analyzer...'
      );

      await runCourseAnalysis(course, true);

      if (allWarnings.length) {
        showToast(allWarnings[0], 'warning');
      } else {
        showToast(
          `Processed ${parsedDecks.length} slide deck(s) into ${course.code} overview!`,
          'success'
        );
      }
    } catch (err) {
      showToast(err.message || 'Failed to parse slide file.', 'error');
    } finally {
      state.isProcessingUpload = false;
      if (statusBar) statusBar.classList.add('hidden');
    }
  }

  async function runCourseAnalysis(course, skipToast = false) {
    try {
      const result = await window.CourseAIProcessor.analyzeCourseWithAI(course, state.aiConfig);
      course.analysis = result.analysis;
      course.analysisMode = result.mode;
      course.lastUpdated = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
      saveCourses();
      saveChats();
      renderCourseDashboard();
      if (!skipToast) {
        showToast(
          result.mode === 'live'
            ? `Updated ${course.code} overview using Live AI!`
            : `Updated ${course.code} overview using Local Grounded Analyzer.`,
          'success'
        );
      }
    } catch (err) {
      showToast(`Live AI analysis error: ${err.message}. Falling back to Local Grounded Analyzer.`, 'warning');
      course.analysis = window.CourseAIProcessor.analyzeCourseLocally(course);
      course.analysisMode = 'local';
      saveCourses();
      renderCourseDashboard();
    }
  }

  // ---------- Student Dashboard ----------
  function renderStudentDashboard() {
    const container = document.getElementById('student-dashboard-content');
    if (!container) return;

    const stats = state.courses.map((c) => ({ course: c, prog: computeCourseProgress(c) }));
    const totalDone = stats.reduce((a, s) => a + s.prog.done, 0);
    const totalItems = stats.reduce((a, s) => a + s.prog.total, 0);
    const overallPct = totalItems ? Math.round((totalDone / totalItems) * 100) : 0;
    const totalDecks = state.courses.reduce((a, c) => a + (c.decks ? c.decks.length : 0), 0);

    const courseCardsHtml = stats
      .map(({ course, prog }) => {
        const nextCheckpoint = (course.analysis?.studyPlan || []).find((p) => !p.completed);
        const upcomingDeadlines = (course.analysis?.deadlineAudit || []).slice(0, 2);

        return `
          <article class="card-surface student-course-card">
            <div class="scc-header">
              <div>
                <div class="dh-badges">
                  <span class="course-code-pill" style="background:${escapeHtml(course.themeColor)}">${escapeHtml(course.code)}</span>
                  <span class="badge ${course.isSampleData ? 'badge-sample' : 'badge-uploaded'}">
                    ${course.isSampleData ? 'Sample Data' : `${course.decks.length} Uploaded Deck(s)`}
                  </span>
                </div>
                <h3>${escapeHtml(course.title)}</h3>
                <p class="scc-sub">${escapeHtml(course.islandName)} · ${escapeHtml(course.instructor)}</p>
              </div>
              <div class="scc-pct" style="color:${escapeHtml(course.themeColor)}">${prog.percent}%</div>
            </div>

            <div class="progress-bar-lg">
              <div class="progress-fill-lg" style="width:${prog.percent}%; background:${escapeHtml(course.themeColor)}"></div>
            </div>

            <div class="scc-metrics">
              <div><span>Topics Studied</span><strong>${prog.topicsDone} / ${prog.topicsTotal}</strong></div>
              <div><span>Study Checkpoints</span><strong>${prog.planDone} / ${prog.planTotal}</strong></div>
              <div><span>Materials</span><strong>${course.decks.length} deck(s)</strong></div>
            </div>

            <div class="scc-next">
              <strong>Next Study Milestone:</strong>
              <p>${nextCheckpoint ? `${escapeHtml(nextCheckpoint.milestone)} (${formatNotStated(escapeHtml(nextCheckpoint.targetDate))})` : 'All current checkpoints completed!'}</p>
            </div>

            <div class="scc-deadlines">
              <strong>Extracted Deadlines:</strong>
              <ul>
                ${
                  upcomingDeadlines.length
                    ? upcomingDeadlines
                        .map(
                          (d) =>
                            `<li>${escapeHtml(d.deliverable)} — ${formatNotStated(escapeHtml(d.dueDate))}</li>`
                        )
                        .join('')
                    : '<li><span class="not-stated-tag">[Not stated in source]</span></li>'
                }
              </ul>
            </div>

            <div class="scc-actions">
              <button class="btn btn-primary" data-student-open="${escapeHtml(course.id)}">Open Course Dashboard</button>
              <button class="btn btn-secondary" data-student-fly="${escapeHtml(course.id)}">🏝️ Visit Island</button>
            </div>
          </article>
        `;
      })
      .join('');

    // Cross-course checklist
    const allMilestones = [];
    for (const c of state.courses) {
      for (const sp of c.analysis?.studyPlan || []) {
        allMilestones.push({ course: c, sp });
      }
    }

    const checklistHtml = allMilestones.length
      ? allMilestones
          .map(
            ({ course, sp }) => `
          <label class="check-card ${sp.completed ? 'is-done' : ''}">
            <input type="checkbox" data-student-plan="${escapeHtml(course.id)}::${escapeHtml(sp.id)}" ${sp.completed ? 'checked' : ''} />
            <div class="check-card-body">
              <div class="cc-top">
                <div>
                  <span class="course-code-pill sm" style="background:${escapeHtml(course.themeColor)}">${escapeHtml(course.code)}</span>
                  <strong>${escapeHtml(sp.milestone)}</strong>
                </div>
                <span class="date-pill">${formatNotStated(escapeHtml(sp.targetDate))}</span>
              </div>
              <p>${formatNotStated(escapeHtml(sp.details))}</p>
            </div>
          </label>
        `
          )
          .join('')
      : '<p class="empty-muted">No study plan milestones available yet.</p>';

    container.innerHTML = `
      <div class="dashboard-header">
        <div class="dh-left">
          <button class="btn btn-secondary btn-back" id="student-back-world-btn">← Back to 3D Islands</button>
          <div class="dh-title-block">
            <div class="dh-badges">
              <span class="badge badge-skill">Hochschule Pforzheim · Student Portal</span>
            </div>
            <h2>Student Learning Dashboard</h2>
            <p class="dh-sub">Enrolled Courses with Prof. Luarn · Overall Progress &amp; Milestone Tracker</p>
          </div>
        </div>
      </div>

      <div class="student-kpi-strip">
        <div class="card-surface kpi-card">
          <span>Overall Semester Progress</span>
          <strong>${overallPct}%</strong>
          <small>${totalDone} of ${totalItems} topics &amp; checkpoints completed</small>
        </div>
        <div class="card-surface kpi-card">
          <span>Enrolled Course Islands</span>
          <strong>${state.courses.length}</strong>
          <small>AI-501 &amp; DS-504</small>
        </div>
        <div class="card-surface kpi-card">
          <span>Loaded Lecture Decks</span>
          <strong>${totalDecks}</strong>
          <small>${state.courses.some((c) => !c.isSampleData) ? 'Includes uploaded Moodle slides' : 'Currently showing sample demo data'}</small>
        </div>
        <div class="card-surface kpi-card">
          <span>AI Processing Engine</span>
          <strong>${isLiveAiConfigured() ? 'Live AI' : 'Local Simulated'}</strong>
          <small>Unit4_8SKILL zero-invention grounding</small>
        </div>
      </div>

      <h3 class="section-subheading">Enrolled Courses</h3>
      <div class="student-courses-grid">
        ${courseCardsHtml}
      </div>

      <article class="card-surface section-card" style="margin-top: 20px;">
        <div class="section-head">
          <h3>Cross-Course Study Plan Checklist</h3>
          <span class="section-count">${allMilestones.filter((m) => m.sp.completed).length}/${allMilestones.length} done</span>
        </div>
        <div class="check-list">${checklistHtml}</div>
      </article>
    `;

    document.getElementById('student-back-world-btn')?.addEventListener('click', () => switchView('world'));

    container.querySelectorAll('[data-student-open]').forEach((btn) => {
      btn.addEventListener('click', () => switchView('course', btn.dataset.studentOpen));
    });

    container.querySelectorAll('[data-student-fly]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const cid = btn.dataset.studentFly;
        switchView('world');
        if (state.world) state.world.focusIsland(cid);
      });
    });

    container.querySelectorAll('[data-student-plan]').forEach((cb) => {
      cb.addEventListener('change', () => {
        const [cid, spId] = cb.dataset.studentPlan.split('::');
        const c = state.courses.find((x) => x.id === cid);
        const item = c?.analysis?.studyPlan?.find((s) => s.id === spId);
        if (item) {
          item.completed = cb.checked;
          saveCourses();
          renderStudentDashboard();
        }
      });
    });
  }

  // ---------- Modals: AI Settings & Slide Inspector ----------
  function openAiSettingsModal() {
    const modal = document.getElementById('ai-settings-modal');
    const providerSel = document.getElementById('ai-provider-select');
    const endpointInput = document.getElementById('ai-endpoint-input');
    const modelInput = document.getElementById('ai-model-input');
    const keyInput = document.getElementById('ai-apikey-input');
    const liveFields = document.getElementById('live-ai-fields');
    const explainer = document.getElementById('ai-mode-explainer');
    const testStatus = document.getElementById('test-ai-status');

    providerSel.value = state.aiConfig.provider || 'local';
    endpointInput.value = state.aiConfig.endpoint || '';
    modelInput.value = state.aiConfig.model || '';
    keyInput.value = state.aiConfig.apiKey || '';
    testStatus.textContent = '';

    const syncVisibility = () => {
      const prov = providerSel.value;
      const showLive = prov !== 'local';
      liveFields.classList.toggle('hidden', !showLive);
      if (showLive) {
        explainer.innerHTML = `<strong>Live AI Mode Selected:</strong> Your uploaded Moodle slides are extracted locally in-browser and sent directly from your browser to your selected AI endpoint using the <code>Unit4_8SKILL</code> prompt.`;
      } else {
        explainer.innerHTML = `<strong>Simulated AI / Offline Mode:</strong> No external API calls are made. Slide extraction (.pdf &amp; .pptx) is real; summaries, study plans, and Q&amp;A use deterministic local text extraction and never invent missing dates or facts.`;
      }
    };

    providerSel.onchange = () => {
      const prov = providerSel.value;
      const defaults = PROVIDER_DEFAULTS[prov] || PROVIDER_DEFAULTS.local;
      endpointInput.value = defaults.endpoint;
      modelInput.value = defaults.model;
      syncVisibility();
    };

    syncVisibility();
    modal.classList.remove('hidden');
  }

  function closeAiSettingsModal() {
    document.getElementById('ai-settings-modal')?.classList.add('hidden');
  }

  function openSlideInspector(deck) {
    const modal = document.getElementById('slide-inspector-modal');
    const title = document.getElementById('inspector-title');
    const body = document.getElementById('inspector-body');

    title.textContent = `${deck.fileName} (${deck.slides?.length || 0} slides/pages)`;
    body.innerHTML = (deck.slides || [])
      .map(
        (s) => `
      <div class="inspector-slide-box">
        <div class="isb-head">
          <span>Slide / Page ${s.index}</span>
          <strong>${escapeHtml(s.title)}</strong>
        </div>
        <pre class="isb-text">${escapeHtml(s.text)}</pre>
        ${s.notes ? `<div class="isb-notes"><strong>Speaker Notes:</strong> ${escapeHtml(s.notes)}</div>` : ''}
      </div>
    `
      )
      .join('');
    modal.classList.remove('hidden');
  }

  function bindGlobalEvents() {
    document.getElementById('brand-home-btn')?.addEventListener('click', () => switchView('world'));
    document.getElementById('nav-world-btn')?.addEventListener('click', () => switchView('world'));
    document.getElementById('nav-student-btn')?.addEventListener('click', () => switchView('student'));
    document.getElementById('reset-camera-btn')?.addEventListener('click', () => {
      if (state.world) state.world.resetCamera();
    });

    document.querySelectorAll('.course-quick-btn').forEach((btn) => {
      btn.addEventListener('click', () => switchView('course', btn.dataset.course));
    });

    // AI Settings Modal
    document.getElementById('open-ai-settings-btn')?.addEventListener('click', openAiSettingsModal);
    document.getElementById('close-ai-settings-btn')?.addEventListener('click', closeAiSettingsModal);
    document.getElementById('cancel-ai-settings-btn')?.addEventListener('click', closeAiSettingsModal);
    document.getElementById('close-inspector-btn')?.addEventListener('click', () => {
      document.getElementById('slide-inspector-modal')?.classList.add('hidden');
    });

    document.getElementById('test-ai-connection-btn')?.addEventListener('click', async () => {
      const testStatus = document.getElementById('test-ai-status');
      const tempCfg = {
        provider: document.getElementById('ai-provider-select').value,
        endpoint: document.getElementById('ai-endpoint-input').value.trim(),
        model: document.getElementById('ai-model-input').value.trim(),
        apiKey: document.getElementById('ai-apikey-input').value.trim()
      };
      testStatus.textContent = 'Testing connection...';
      testStatus.className = 'test-status-msg';
      try {
        const res = await window.CourseAIProcessor.testAiConnection(tempCfg);
        testStatus.textContent = res.message;
        testStatus.className = res.ok ? 'test-status-msg ok' : 'test-status-msg err';
      } catch (err) {
        testStatus.textContent = err.message;
        testStatus.className = 'test-status-msg err';
      }
    });

    document.getElementById('ai-settings-form')?.addEventListener('submit', async (e) => {
      e.preventDefault();
      state.aiConfig = {
        provider: document.getElementById('ai-provider-select').value,
        endpoint: document.getElementById('ai-endpoint-input').value.trim(),
        model: document.getElementById('ai-model-input').value.trim(),
        apiKey: document.getElementById('ai-apikey-input').value.trim()
      };
      saveAiConfig();
      updateAiStatusBadge();
      closeAiSettingsModal();
      showToast(
        isLiveAiConfigured() ? `Live AI (${state.aiConfig.provider}) saved!` : 'Switched to Local Simulated AI mode.',
        'success'
      );
      if (state.view === 'course') {
        renderCourseDashboard();
      }
    });

    document.getElementById('reset-demo-data-btn')?.addEventListener('click', () => {
      state.courses = cloneSampleCourses();
      state.chats = {};
      saveCourses();
      saveChats();
      closeAiSettingsModal();
      if (state.view === 'course') renderCourseDashboard();
      if (state.view === 'student') renderStudentDashboard();
      showToast('All courses reset to preloaded sample data.', 'info');
    });

    // Close modals on Escape or backdrop click
    document.querySelectorAll('.modal-backdrop').forEach((backdrop) => {
      backdrop.addEventListener('click', (e) => {
        if (e.target === backdrop) backdrop.classList.add('hidden');
      });
    });
    window.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') {
        document.querySelectorAll('.modal-backdrop').forEach((m) => m.classList.add('hidden'));
      }
    });
  }

  // ---------- Bootstrap ----------
  function init() {
    loadState();
    updateAiStatusBadge();
    renderWorldQuickCards();
    bindGlobalEvents();

    const canvasContainer = document.getElementById('canvas-container');
    const labelsLayer = document.getElementById('island-labels-layer');

    if (window.THREE && window.CourseIslandsWorld) {
      state.world = new window.CourseIslandsWorld(canvasContainer, labelsLayer, {
        courses: state.courses,
        onSelectIsland: (courseId) => {
          switchView('course', courseId);
        }
      });
    } else {
      canvasContainer.innerHTML =
        '<div style="padding:120px 24px;text-align:center;color:#0f172a;">Three.js failed to load. Please use the navigation bar above to access both courses.</div>';
    }
  }

  document.addEventListener('DOMContentLoaded', init);
})();
