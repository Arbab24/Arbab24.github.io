/**
 * Document Parser, Unit4_8SKILL (study-brief-deck) Prompt Engine,
 * Live AI Client (Gemini / OpenAI / Ollama), and Honest Local Grounded Analyzer (Simulated AI).
 */

(function () {
  const UNIT4_8_SKILL_RULES = `
You are executing the Unit4_8SKILL ("study-brief-deck") workflow for Master's coursework at Hochschule Pforzheim.
STRICT GROUNDING RULES:
1. Base EVERY statement strictly on the provided uploaded course materials.
2. NEVER invent dates, deadlines, grading weights, citations, statistics, definitions, or facts not explicitly present in the source text.
3. If any expected item (e.g., exam date, assignment due date, grading weight, formal definition) is missing from the documents, write "[Not stated in source]".
4. Cite exact sources using [FileName · Slide/Page X] wherever possible.
5. Follow the 4 Unit4_8SKILL steps:
   - Step 1: Audit Uploaded Materials & Deadlines (extract exam dates, assignment due dates, presentation dates, readings, deliverables, weights; mark missing dates/weights as "[Not stated in source]").
   - Step 2: Build the Subject Master Plan (chronological milestone & study schedule working backward from deadlines, or clearly mark target dates "[Not stated in source]" when absent).
   - Step 3: Summarize Core Takeaways & Research Notes (key arguments, frameworks, methods, limitations, important terminology strictly grounded in sources).
   - Step 4: Draft Presentation Slide Outline (slide-by-slide outline with clear title, 3-4 short keyword bullets, suggested visual/chart, and brief speaker notes).
`.trim();

  // ---------- Utility Helpers ----------
  function cleanText(str) {
    return (str || '')
      .replace(/\r\n/g, '\n')
      .replace(/\u00a0/g, ' ')
      .replace(/[ \t]+\n/g, '\n')
      .replace(/\n{3,}/g, '\n\n')
      .trim();
  }

  function truncate(str, max) {
    if (!str) return '';
    return str.length > max ? str.slice(0, max - 1).trimEnd() + '…' : str;
  }

  function tokenize(text) {
    return (text || '')
      .toLowerCase()
      .replace(/[^a-z0-9äöüß\-\s]/gi, ' ')
      .split(/\s+/)
      .filter((w) => w.length > 2 && !STOP_WORDS.has(w));
  }

  const STOP_WORDS = new Set([
    'the', 'and', 'for', 'that', 'this', 'with', 'from', 'are', 'was', 'were',
    'will', 'have', 'has', 'had', 'not', 'but', 'can', 'could', 'would', 'should',
    'into', 'about', 'which', 'when', 'where', 'what', 'who', 'how', 'why',
    'their', 'there', 'these', 'those', 'then', 'than', 'also', 'such', 'more',
    'most', 'some', 'many', 'each', 'other', 'only', 'very', 'using', 'used',
    'use', 'based', 'slide', 'page', 'lecture', 'course', 'between', 'through'
  ]);

  // ---------- 1. Client-Side Slide / Document Parsing ----------
  async function parsePdfFile(file) {
    if (!window.pdfjsLib) {
      throw new Error('PDF.js library did not load. Please check vendor/pdf.min.js.');
    }
    const arrayBuffer = await file.arrayBuffer();
    const loadingTask = window.pdfjsLib.getDocument({
      data: arrayBuffer,
      disableWorker: window.location.protocol === 'file:' && !window.pdfjsWorker
    });
    const pdf = await loadingTask.promise;
    const slides = [];
    let emptyPages = 0;

    for (let p = 1; p <= pdf.numPages; p++) {
      const page = await pdf.getPage(p);
      const textContent = await page.getTextContent();
      const items = textContent.items || [];

      // Group text fragments by baseline Y coordinate to preserve lines/bullets
      const lines = [];
      let currentLine = [];
      let lastY = null;

      for (const item of items) {
        const str = (item.str || '').trim();
        if (!str) continue;
        const y = item.transform ? item.transform[5] : 0;
        if (lastY !== null && Math.abs(y - lastY) > 4) {
          if (currentLine.length) lines.push(currentLine.join(' '));
          currentLine = [str];
        } else {
          currentLine.push(str);
        }
        lastY = y;
      }
      if (currentLine.length) lines.push(currentLine.join(' '));

      const pageText = cleanText(lines.join('\n'));
      if (!pageText) emptyPages++;

      const firstLine = lines.find((l) => l.trim().length > 2) || `Page ${p}`;
      const bodyLines = lines.slice(lines.indexOf(firstLine) + 1);
      slides.push({
        index: p,
        title: truncate(firstLine, 110),
        text: cleanText(bodyLines.join('\n')) || pageText || '[No extractable text on this page]',
        notes: ''
      });
    }

    const warnings = [];
    if (emptyPages === pdf.numPages) {
      warnings.push('No selectable text was found in this PDF (it may be scanned images). OCR is not available locally.');
    } else if (emptyPages > 0) {
      warnings.push(`${emptyPages} page(s) contained no selectable text (likely diagrams or scanned images).`);
    }

    return {
      fileName: file.name,
      fileType: 'PDF',
      slideCount: slides.length,
      slides,
      warnings
    };
  }

  function extractTextFromXmlDoc(xmlDoc) {
    // Extract paragraphs (<a:p>) and text runs (<a:t>) safely regardless of XML namespace prefix
    const allElements = xmlDoc.getElementsByTagName('*');
    const paragraphs = [];
    let currentPara = [];
    let inParagraph = false;

    // Walk <a:p> blocks cleanly
    const pNodes = [];
    for (let i = 0; i < allElements.length; i++) {
      if (allElements[i].localName === 'p') {
        pNodes.push(allElements[i]);
      }
    }

    for (const pNode of pNodes) {
      const descendants = pNode.getElementsByTagName('*');
      let lineParts = [];
      for (let j = 0; j < descendants.length; j++) {
        if (descendants[j].localName === 't' && descendants[j].textContent) {
          lineParts.push(descendants[j].textContent);
        }
      }
      const line = lineParts.join('').trim();
      if (line) paragraphs.push(line);
    }

    if (!paragraphs.length) {
      // Fallback: collect any 't' nodes
      for (let i = 0; i < allElements.length; i++) {
        if (allElements[i].localName === 't' && allElements[i].textContent) {
          currentPara.push(allElements[i].textContent.trim());
        }
      }
      return cleanText(currentPara.join(' '));
    }

    return cleanText(paragraphs.join('\n'));
  }

  async function parsePptxFile(file) {
    if (!window.JSZip) {
      throw new Error('JSZip library did not load. Please check vendor/jszip.min.js.');
    }
    const arrayBuffer = await file.arrayBuffer();
    const zip = await window.JSZip.loadAsync(arrayBuffer);

    const slidePaths = Object.keys(zip.files)
      .filter((name) => /^ppt\/slides\/slide\d+\.xml$/i.test(name))
      .sort((a, b) => {
        const na = parseInt(a.match(/slide(\d+)\.xml/i)[1], 10);
        const nb = parseInt(b.match(/slide(\d+)\.xml/i)[1], 10);
        return na - nb;
      });

    if (!slidePaths.length) {
      throw new Error('No slides found inside this .pptx archive. Verify the file is a valid PowerPoint (.pptx) deck.');
    }

    const parser = new DOMParser();
    const slides = [];

    for (const slidePath of slidePaths) {
      const slideNum = parseInt(slidePath.match(/slide(\d+)\.xml/i)[1], 10);
      const xmlStr = await zip.files[slidePath].async('string');
      const xmlDoc = parser.parseFromString(xmlStr, 'application/xml');
      const fullSlideText = extractTextFromXmlDoc(xmlDoc);

      // Look for speaker notes via relationship file or standard notesSlide path
      let notesText = '';
      const relPath = `ppt/slides/_rels/slide${slideNum}.xml.rels`;
      let notesTargetPath = null;

      if (zip.files[relPath]) {
        const relStr = await zip.files[relPath].async('string');
        const relDoc = parser.parseFromString(relStr, 'application/xml');
        const rels = relDoc.getElementsByTagName('*');
        for (let i = 0; i < rels.length; i++) {
          if (rels[i].localName === 'Relationship') {
            const target = rels[i].getAttribute('Target') || '';
            if (target.includes('notesSlide')) {
              const fileName = target.split('/').pop();
              notesTargetPath = `ppt/notesSlides/${fileName}`;
              break;
            }
          }
        }
      } else if (zip.files[`ppt/notesSlides/notesSlide${slideNum}.xml`]) {
        notesTargetPath = `ppt/notesSlides/notesSlide${slideNum}.xml`;
      }

      if (notesTargetPath && zip.files[notesTargetPath]) {
        const notesXmlStr = await zip.files[notesTargetPath].async('string');
        const notesDoc = parser.parseFromString(notesXmlStr, 'application/xml');
        // Remove standalone slide-number footer digits if isolated
        notesText = cleanText(
          extractTextFromXmlDoc(notesDoc)
            .split('\n')
            .filter((l) => !/^\d+$/.test(l.trim()))
            .join('\n')
        );
      }

      const lines = fullSlideText.split('\n').filter(Boolean);
      const title = lines.length ? truncate(lines[0], 110) : `Slide ${slideNum}`;
      const body = lines.length > 1 ? lines.slice(1).join('\n') : fullSlideText;

      slides.push({
        index: slideNum,
        title,
        text: body || '[Visual / empty text slide]',
        notes: notesText
      });
    }

    return {
      fileName: file.name,
      fileType: 'PPTX',
      slideCount: slides.length,
      slides,
      warnings: []
    };
  }

  async function parseTextFile(file) {
    const raw = cleanText(await file.text());
    const rawSections = raw.split(/\n---+\n|(?=^#{1,2}\s)/m).filter((s) => s.trim().length > 0);
    const sections = rawSections.length ? rawSections : [raw];
    const slides = sections.map((sec, idx) => {
      const lines = sec.trim().split('\n').filter(Boolean);
      const title = truncate((lines[0] || `Section ${idx + 1}`).replace(/^#+\s*/, ''), 110);
      const body = lines.slice(1).join('\n') || sec.trim();
      return {
        index: idx + 1,
        title,
        text: body,
        notes: ''
      };
    });
    return {
      fileName: file.name,
      fileType: file.name.split('.').pop().toUpperCase(),
      slideCount: slides.length,
      slides,
      warnings: []
    };
  }

  async function parseSlideFile(file) {
    const lower = file.name.toLowerCase();
    if (lower.endsWith('.pdf')) {
      return parsePdfFile(file);
    }
    if (lower.endsWith('.pptx')) {
      return parsePptxFile(file);
    }
    if (lower.endsWith('.ppt')) {
      throw new Error(
        `Legacy binary .ppt ("${file.name}") cannot be parsed directly in a browser without a server converter. Please open it in PowerPoint / LibreOffice / Moodle and export as .pptx or .pdf.`
      );
    }
    if (lower.endsWith('.txt') || lower.endsWith('.md')) {
      return parseTextFile(file);
    }
    throw new Error(`Unsupported file format for "${file.name}". Please upload .pdf or .pptx slides (or .txt / .md notes).`);
  }

  // ---------- 2. Local Grounded Extractive Analyzer (Simulated AI) ----------
  function buildSlideCorpus(decks) {
    const entries = [];
    for (const deck of decks) {
      for (const s of deck.slides || []) {
        const combined = [s.title, s.text, s.notes ? `Speaker Notes: ${s.notes}` : ''].filter(Boolean).join('\n');
        entries.push({
          deckId: deck.id,
          fileName: deck.fileName,
          slideIndex: s.index,
          title: s.title || `Slide ${s.index}`,
          text: s.text || '',
          notes: s.notes || '',
          combined,
          citation: `${deck.fileName} · Slide ${s.index}`
        });
      }
    }
    return entries;
  }

  function extractDeadlinesAndWeights(entries) {
    const deliverableRegex = /\b(exam|midterm|final|assignment|homework|quiz|project|presentation|paper|report|submission|deadline|due|reading|lab|defense|milestone|deliverable)\b/i;
    const dateRegex = /\b(\d{4}-\d{2}-\d{2}|\d{1,2}\.\d{1,2}\.\d{2,4}|\d{1,2}\/\d{1,2}\/\d{2,4}|(?:jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|jun(?:e)?|jul(?:y)?|aug(?:ust)?|sep(?:t(?:ember)?)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)\s+\d{1,2}(?:,?\s*\d{4})?|week\s+\d{1,2})\b/i;
    const weightRegex = /\b(\d{1,3}\s*%|weighting?\s*[:=]?\s*\d{1,3}\s*%|\d+\s*ects\b)/i;

    const results = [];
    const seen = new Set();

    for (const entry of entries) {
      const lines = entry.combined.split(/\n|(?<=[.!?])\s+/);
      for (const rawLine of lines) {
        const line = rawLine.trim();
        if (line.length < 8) continue;
        if (deliverableRegex.test(line)) {
          const dateMatch = line.match(dateRegex);
          const weightMatch = line.match(weightRegex);
          // Only keep lines that either contain a date/weight OR explicitly mention a schedule/deliverable requirement
          if (dateMatch || weightMatch || /\b(due|deadline|exam|scheduled|assignment|presentation|project|report|quiz|defense)\b/i.test(line)) {
            const key = line.toLowerCase().slice(0, 65);
            if (seen.has(key)) continue;
            seen.add(key);

            results.push({
              deliverable: truncate(line.replace(/\s+/g, ' '), 95),
              dueDate: dateMatch ? dateMatch[0] : '[Not stated in source]',
              weight: weightMatch ? weightMatch[0] : '[Not stated in source]',
              status: dateMatch ? 'Mentioned in slides' : 'Date [Not stated in source]',
              citation: entry.citation
            });
          }
        }
      }
    }

    if (!results.length) {
      results.push({
        deliverable: 'Exams, Assignments & Submission Deadlines',
        dueDate: '[Not stated in source]',
        weight: '[Not stated in source]',
        status: 'No explicit dates or weights detected in uploaded slides',
        citation: entries.length ? `Scanned ${entries.length} slide(s)` : '[Not stated in source]'
      });
    }

    return results.slice(0, 10);
  }

  function extractTerminology(entries) {
    const terms = [];
    const seenTerms = new Set();

    // Pattern 1: "Term: definition" or "Term - definition" or "Term is defined as..."
    const colonDefRegex = /^([A-Z][A-Za-z0-9\-\/\s\(\)]{2,42}?)\s*(?::|—|–|-)\s+(.{18,220})$/;
    const isDefRegex = /^([A-Z][A-Za-z0-9\-\/\s\(\)]{2,40}?)\s+(?:is defined as|refers to|means|is a|are)\s+(.{15,200})$/i;
    const acronymRegex = /\b([A-Z]{2,6})\s*\(([A-Z][a-zA-Z\-\s]{4,55})\)/g;

    for (const entry of entries) {
      const lines = entry.combined.split(/\n/);
      for (const rawLine of lines) {
        const line = rawLine.replace(/^[•\-*]\s*/, '').trim();
        if (!line) continue;

        let match = line.match(colonDefRegex) || line.match(isDefRegex);
        if (match) {
          const term = match[1].trim();
          const def = truncate(match[2].trim(), 180);
          const norm = term.toLowerCase();
          if (!seenTerms.has(norm) && !/^(speaker notes|slide|note|agenda|outline|week|chapter|section)$/i.test(term)) {
            seenTerms.add(norm);
            terms.push({
              term,
              definition: def,
              citation: entry.citation
            });
          }
        }

        let acr;
        acronymRegex.lastIndex = 0;
        while ((acr = acronymRegex.exec(line)) !== null) {
          const term = `${acr[1]} (${acr[2].trim()})`;
          const norm = acr[1].toLowerCase();
          if (!seenTerms.has(norm)) {
            seenTerms.add(norm);
            terms.push({
              term,
              definition: truncate(line, 180),
              citation: entry.citation
            });
          }
        }
      }
    }

    // Fallback: extract high-frequency domain terms with verbatim context if fewer than 4 explicit definitions found
    if (terms.length < 4) {
      const freq = new Map();
      for (const entry of entries) {
        const words = tokenize(entry.combined);
        for (const w of new Set(words)) {
          freq.set(w, (freq.get(w) || 0) + 1);
        }
      }
      const topWords = [...freq.entries()]
        .sort((a, b) => b[1] - a[1])
        .map(([w]) => w)
        .filter((w) => w.length > 3 && !seenTerms.has(w));

      for (const w of topWords) {
        if (terms.length >= 6) break;
        const hit = entries.find((e) => e.combined.toLowerCase().includes(w));
        if (hit) {
          const sentence = hit.combined
            .split(/\n|(?<=[.!?])\s+/)
            .find((s) => s.toLowerCase().includes(w) && s.trim().length > 15);
          if (sentence) {
            seenTerms.add(w);
            terms.push({
              term: w.charAt(0).toUpperCase() + w.slice(1),
              definition: `Context from slides: "${truncate(sentence.trim(), 130)}" (Formal definition [Not stated in source])`,
              citation: hit.citation
            });
          }
        }
      }
    }

    if (!terms.length) {
      terms.push({
        term: 'Course Terminology',
        definition: '[Not stated in source] — No extractable terms were found in the uploaded file.',
        citation: entries.length ? entries[0].citation : '[Not stated in source]'
      });
    }

    return terms.slice(0, 10);
  }

  function scoreSentence(sentence, wordFreq) {
    const words = tokenize(sentence);
    if (words.length < 4) return 0;
    let score = 0;
    for (const w of words) {
      score += Math.min(wordFreq.get(w) || 1, 5);
    }
    score = score / Math.sqrt(words.length + 2);
    if (/\b(key|important|framework|method|model|architecture|limitation|challenge|risk|takeaway|summary|goal|evaluate|metric|benefit|therefore|because)\b/i.test(sentence)) {
      score += 4.5;
    }
    if (sentence.length > 260) score *= 0.7;
    return score;
  }

  function analyzeCourseLocally(course) {
    const decks = course.decks || [];
    const entries = buildSlideCorpus(decks);

    if (!entries.length) {
      return {
        skillUsed: 'Unit4_8SKILL (study-brief-deck) · Local Extractive Mode',
        summary: '[Not stated in source] — Upload PDF or PowerPoint slides to generate a grounded course overview.',
        lectureTopics: [],
        keyConcepts: [],
        terminology: [],
        takeaways: [],
        deadlineAudit: [
          {
            deliverable: 'Course Materials',
            dueDate: '[Not stated in source]',
            weight: '[Not stated in source]',
            status: 'No slides uploaded',
            citation: '[Not stated in source]'
          }
        ],
        studyPlan: [],
        slideOutline: []
      };
    }

    // Word frequency across corpus
    const wordFreq = new Map();
    for (const e of entries) {
      for (const w of tokenize(e.combined)) {
        wordFreq.set(w, (wordFreq.get(w) || 0) + 1);
      }
    }

    // 1. Lecture Topics (grounded in slide titles)
    const lectureTopics = entries
      .filter((e) => e.title && !/^\[No extractable text/i.test(e.text))
      .slice(0, 14)
      .map((e, idx) => {
        const firstLine = (e.text || '')
          .split('\n')
          .map((l) => l.trim())
          .find((l) => l.length > 10 && l !== e.title);
        return {
          id: `${course.id}-topic-${idx + 1}`,
          title: e.title,
          slideRange: `Slide ${e.slideIndex}`,
          deckName: e.fileName,
          summary: firstLine ? truncate(firstLine, 140) : 'Topic header extracted from slide.',
          completed: false
        };
      });

    // 2. Ranked sentences for Key Concepts & Takeaways
    const candidateLines = [];
    const seenLine = new Set();
    for (const e of entries) {
      const chunks = e.text.split(/\n|(?<=[.!?])\s+/);
      for (const raw of chunks) {
        const line = raw.replace(/^[•\-*]\s*/, '').trim();
        if (line.length < 22 || line === e.title) continue;
        const norm = line.toLowerCase().slice(0, 60);
        if (seenLine.has(norm)) continue;
        seenLine.add(norm);
        candidateLines.push({
          line,
          score: scoreSentence(line, wordFreq),
          slideTitle: e.title,
          citation: e.citation
        });
      }
    }
    candidateLines.sort((a, b) => b.score - a.score);

    const keyConcepts = candidateLines.slice(0, 5).map((item) => {
      const colonIdx = item.line.indexOf(':');
      const conceptName =
        colonIdx > 2 && colonIdx < 48
          ? item.line.slice(0, colonIdx).trim()
          : truncate(item.slideTitle, 52);
      const explanation =
        colonIdx > 2 && colonIdx < 48
          ? truncate(item.line.slice(colonIdx + 1).trim(), 190)
          : truncate(item.line, 190);
      return {
        name: conceptName,
        explanation,
        citation: item.citation
      };
    });

    const takeaways = candidateLines.slice(0, 6).map((item) => ({
      text: truncate(item.line, 190),
      citation: item.citation
    }));

    // 3. Terminology
    const terminology = extractTerminology(entries);

    // 4. Deadline Audit
    const deadlineAudit = extractDeadlinesAndWeights(entries);

    // 5. Summary (strictly composed from deck count, top slide titles, and top extracted fact)
    const topicSample = lectureTopics
      .slice(0, 4)
      .map((t) => `"${t.title}"`)
      .join(', ');
    const leadFact = takeaways.length ? ` Key focus from slides: ${takeaways[0].text}` : '';
    const summary = `Analyzed ${decks.length} uploaded deck(s) (${entries.length} total slides/pages) using the local grounded Unit4_8SKILL analyzer. Extracted topics include ${topicSample}.${leadFact}`;

    // 6. Study Plan (anchored to discovered deadlines or explicitly marked [Not stated in source])
    const datedDeadlines = deadlineAudit.filter((d) => d.dueDate !== '[Not stated in source]');
    const studyPlan = [];
    const chunkSize = Math.max(1, Math.ceil(lectureTopics.length / 3));
    for (let i = 0; i < lectureTopics.length; i += chunkSize) {
      const group = lectureTopics.slice(i, i + chunkSize);
      const stepNum = studyPlan.length + 1;
      const linkedDeadline = datedDeadlines[stepNum - 1];
      studyPlan.push({
        id: `${course.id}-sp-${stepNum}`,
        phase: `Checkpoint ${stepNum} · Study Block`,
        milestone: `Review & summarize: ${group.map((g) => truncate(g.title, 34)).join(' + ')}`,
        targetDate: linkedDeadline ? `Before ${linkedDeadline.dueDate}` : '[Not stated in source]',
        details: `Cover ${group.map((g) => `${g.deckName} (${g.slideRange})`).join(', ')}. Verify terminology and practice key concepts.`,
        completed: false,
        citation: group.map((g) => g.slideRange).join(', ')
      });
    }
    if (datedDeadlines.length) {
      datedDeadlines.slice(0, 2).forEach((d, idx) => {
        studyPlan.push({
          id: `${course.id}-sp-dl-${idx + 1}`,
          phase: `Deliverable Milestone`,
          milestone: `Complete: ${truncate(d.deliverable, 70)}`,
          targetDate: d.dueDate,
          details: `Weight: ${d.weight}. Source-grounded deliverable audit item.`,
          completed: false,
          citation: d.citation
        });
      });
    }

    // 7. Presentation Slide Outline (Unit4_8SKILL Step 4)
    const slideOutline = entries.slice(0, 6).map((e, idx) => {
      const bullets = e.text
        .split(/\n|(?<=[.!?])\s+/)
        .map((l) => l.replace(/^[•\-*]\s*/, '').trim())
        .filter((l) => l.length > 6 && l !== e.title)
        .slice(0, 4)
        .map((l) => truncate(l, 72));

      return {
        slideNumber: idx + 1,
        title: e.title,
        bullets: bullets.length ? bullets : ['[No bullet details extracted — review source slide]'],
        visual: `Suggested visual for "${truncate(e.title, 36)}" (diagram/chart not verified in source text)`,
        speakerNotes: e.notes
          ? truncate(e.notes, 200)
          : truncate(e.text.replace(/\n+/g, ' '), 180),
        citation: e.citation
      };
    });

    return {
      skillUsed: 'Unit4_8SKILL (study-brief-deck) · Local Extractive Mode (Simulated AI)',
      summary,
      lectureTopics,
      keyConcepts,
      terminology,
      takeaways,
      deadlineAudit,
      studyPlan,
      slideOutline
    };
  }

  // ---------- 3. Local Grounded Q&A (Simulated AI) ----------
  function answerQuestionLocal(question, course) {
    const decks = course.decks || [];
    const entries = buildSlideCorpus(decks);
    if (!entries.length) {
      return {
        mode: 'simulated',
        answer: '[Not stated in source] — No slides have been uploaded or loaded for this course yet.'
      };
    }

    const qLower = question.toLowerCase();

    // Direct intent: Deadlines / exams / weights
    if (/\b(deadline|due|exam|midterm|final|weight|grading|grade|when is|schedule|submission)\b/i.test(qLower)) {
      const audit = (course.analysis && course.analysis.deadlineAudit) || extractDeadlinesAndWeights(entries);
      const realHits = audit.filter((d) => d.dueDate !== '[Not stated in source]' || d.weight !== '[Not stated in source]');
      if (!realHits.length) {
        return {
          mode: 'simulated',
          answer: `**Deadlines, Exam Dates & Grading Weights: \`[Not stated in source]\`**\n\nI searched all ${entries.length} slide(s)/page(s) across ${decks.length} document(s) in **${course.title}**, and no explicit due dates, exam dates, or grading percentages were found.`
        };
      }
      const lines = realHits.map(
        (d) => `- **${d.deliverable}** — Due: \`${d.dueDate}\` · Weight: \`${d.weight}\` _(${d.citation})_`
      );
      return {
        mode: 'simulated',
        answer: `Here is what the uploaded materials state about deadlines and deliverables:\n\n${lines.join('\n')}\n\nAny dates or weights not listed above are \`[Not stated in source]\`.`
      };
    }

    // Direct intent: Topic list / overview
    if (/\b(topics|syllabus|what is covered|overview|chapters|modules)\b/i.test(qLower)) {
      const topics = (course.analysis && course.analysis.lectureTopics) || [];
      if (topics.length) {
        const list = topics.slice(0, 10).map((t) => `- **${t.title}** _(${t.deckName} · ${t.slideRange})_: ${t.summary}`);
        return {
          mode: 'simulated',
          answer: `Extracted lecture topics from **${course.title}**:\n\n${list.join('\n')}`
        };
      }
    }

    // BM25-like relevance scoring across slides
    const qTokens = tokenize(question);
    const scored = entries.map((e) => {
      const titleLower = e.title.toLowerCase();
      const bodyLower = e.combined.toLowerCase();
      let score = 0;
      let matchedTerms = 0;

      for (const tok of qTokens) {
        if (titleLower.includes(tok)) {
          score += 4;
          matchedTerms++;
        } else if (bodyLower.includes(tok)) {
          // count occurrences capped at 3
          const count = Math.min(bodyLower.split(tok).length - 1, 3);
          score += count * 1.6;
          matchedTerms++;
        }
      }
      // Phrase boost
      if (qTokens.length >= 2) {
        const bigram = qTokens.slice(0, 2).join(' ');
        if (bodyLower.includes(bigram)) score += 3;
      }
      return { entry: e, score, matchedTerms };
    });

    scored.sort((a, b) => b.score - a.score);
    const topHits = scored.filter((s) => s.score >= 1.6).slice(0, 3);

    if (!topHits.length) {
      return {
        mode: 'simulated',
        answer: `**\`[Not stated in source]\`**\n\nI searched all ${entries.length} slide(s) in **${course.title}** for your question, and found no supporting statements matching those terms. Try asking about one of the extracted topics or upload additional Moodle slides.`
      };
    }

    const excerpts = topHits.map(({ entry }) => {
      const relevantLines = entry.combined
        .split('\n')
        .filter((l) => qTokens.some((t) => l.toLowerCase().includes(t)))
        .slice(0, 3);
      const snippet = relevantLines.length ? relevantLines.join(' ') : truncate(entry.text.replace(/\n+/g, ' '), 220);
      return `- **${entry.title}** _([${entry.citation}])_:\n  ${truncate(snippet, 260)}`;
    });

    return {
      mode: 'simulated',
      answer: `Based strictly on your course slides:\n\n${excerpts.join('\n\n')}`
    };
  }

  // ---------- 4. Live AI API Integration (Gemini / OpenAI / Ollama) ----------
  function buildCourseContextForLLM(course, maxChars = 28000) {
    const entries = buildSlideCorpus(course.decks || []);
    let buffer = '';
    for (const e of entries) {
      const block = `\n--- [${e.citation}] TITLE: ${e.title} ---\n${e.text}${e.notes ? `\nSpeaker Notes: ${e.notes}` : ''}\n`;
      if (buffer.length + block.length > maxChars) {
        buffer += `\n[...Additional slides truncated to fit context window...]`;
        break;
      }
      buffer += block;
    }
    return buffer.trim();
  }

  function extractJsonFromText(rawText) {
    const cleaned = rawText
      .replace(/^```json\s*/i, '')
      .replace(/^```\s*/i, '')
      .replace(/```$/i, '')
      .trim();
    const firstBrace = cleaned.indexOf('{');
    const lastBrace = cleaned.lastIndexOf('}');
    if (firstBrace !== -1 && lastBrace !== -1) {
      return JSON.parse(cleaned.slice(firstBrace, lastBrace + 1));
    }
    return JSON.parse(cleaned);
  }

  async function callLiveAI(config, systemPrompt, userPrompt, expectJson = false) {
    const provider = config.provider;
    if (provider === 'gemini') {
      const model = config.model || 'gemini-2.5-flash';
      const baseUrl =
        config.endpoint && config.endpoint.includes('generativelanguage')
          ? config.endpoint
          : `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`;
      const url = baseUrl.includes('key=')
        ? baseUrl
        : `${baseUrl}${baseUrl.includes('?') ? '&' : '?'}key=${encodeURIComponent(config.apiKey)}`;

      const body = {
        systemInstruction: { parts: [{ text: systemPrompt }] },
        contents: [{ role: 'user', parts: [{ text: userPrompt }] }],
        generationConfig: {
          temperature: 0.15,
          ...(expectJson ? { responseMimeType: 'application/json' } : {})
        }
      };

      const res = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body)
      });

      if (!res.ok) {
        const errText = await res.text();
        throw new Error(`Gemini API Error (${res.status}): ${truncate(errText, 240)}`);
      }
      const data = await res.json();
      const text = data?.candidates?.[0]?.content?.parts?.map((p) => p.text).join('') || '';
      if (!text) throw new Error('Gemini returned an empty response.');
      return text;
    }

    // OpenAI / OpenAI-Compatible / Local Ollama
    const endpoint =
      config.endpoint ||
      (provider === 'ollama' ? 'http://localhost:11434/v1/chat/completions' : 'https://api.openai.com/v1/chat/completions');
    const model = config.model || (provider === 'ollama' ? 'llama3.1' : 'gpt-4o-mini');

    const headers = { 'Content-Type': 'application/json' };
    if (config.apiKey) {
      headers['Authorization'] = `Bearer ${config.apiKey}`;
    }

    const payload = {
      model,
      temperature: 0.15,
      messages: [
        { role: 'system', content: systemPrompt },
        { role: 'user', content: userPrompt }
      ]
    };
    if (expectJson && provider === 'openai') {
      payload.response_format = { type: 'json_object' };
    }

    const res = await fetch(endpoint, {
      method: 'POST',
      headers,
      body: JSON.stringify(payload)
    });
    if (!res.ok) {
      const errText = await res.text();
      throw new Error(`API Error (${res.status}): ${truncate(errText, 240)}`);
    }
    const data = await res.json();
    const text = data?.choices?.[0]?.message?.content || '';
    if (!text) throw new Error('Model returned an empty response.');
    return text;
  }

  async function analyzeCourseWithAI(course, aiConfig) {
    const isLive = aiConfig && aiConfig.provider && aiConfig.provider !== 'local';
    if (!isLive) {
      return {
        mode: 'local',
        analysis: analyzeCourseLocally(course)
      };
    }

    const context = buildCourseContextForLLM(course);
    if (!context) {
      return {
        mode: 'local',
        analysis: analyzeCourseLocally(course)
      };
    }

    const userPrompt = `
Analyze the following course materials for "${course.code} — ${course.title}" (${course.instructor}).
Return ONLY a valid JSON object matching this exact schema (no markdown commentary outside JSON):
{
  "summary": "string (concise overview grounded strictly in the slides)",
  "lectureTopics": [
    { "id": "t1", "title": "string", "slideRange": "e.g. Slides 1-2", "deckName": "filename", "summary": "string", "completed": false }
  ],
  "keyConcepts": [
    { "name": "string", "explanation": "string", "citation": "[FileName · Slide X]" }
  ],
  "terminology": [
    { "term": "string", "definition": "string (or [Not stated in source] if undefined)", "citation": "[FileName · Slide X]" }
  ],
  "takeaways": [
    { "text": "string", "citation": "[FileName · Slide X]" }
  ],
  "deadlineAudit": [
    { "deliverable": "string", "dueDate": "string or [Not stated in source]", "weight": "string or [Not stated in source]", "status": "string", "citation": "[FileName · Slide X]" }
  ],
  "studyPlan": [
    { "id": "sp1", "phase": "Checkpoint 1 · ...", "milestone": "string", "targetDate": "string or [Not stated in source]", "details": "string", "completed": false, "citation": "Slides ..." }
  ],
  "slideOutline": [
    { "slideNumber": 1, "title": "string", "bullets": ["short keyword bullet (3-4 max)"], "visual": "suggested visual/chart", "speakerNotes": "brief speaker notes", "citation": "[FileName · Slide X]" }
  ]
}

COURSE SOURCE DOCUMENTS:
${context}
`.trim();

    const raw = await callLiveAI(aiConfig, UNIT4_8_SKILL_RULES, userPrompt, true);
    const parsed = extractJsonFromText(raw);

    // Normalize arrays safely
    return {
      mode: 'live',
      analysis: {
        skillUsed: `Unit4_8SKILL (study-brief-deck) · Live AI (${aiConfig.provider}: ${aiConfig.model || 'default'})`,
        summary: parsed.summary || '[Not stated in source]',
        lectureTopics: Array.isArray(parsed.lectureTopics)
          ? parsed.lectureTopics.map((t, i) => ({
              id: t.id || `${course.id}-topic-${i + 1}`,
              title: t.title || `Topic ${i + 1}`,
              slideRange: t.slideRange || '[Not stated in source]',
              deckName: t.deckName || (course.decks[0] ? course.decks[0].fileName : 'Uploaded Deck'),
              summary: t.summary || '',
              completed: Boolean(t.completed)
            }))
          : [],
        keyConcepts: Array.isArray(parsed.keyConcepts) ? parsed.keyConcepts : [],
        terminology: Array.isArray(parsed.terminology) ? parsed.terminology : [],
        takeaways: Array.isArray(parsed.takeaways) ? parsed.takeaways : [],
        deadlineAudit: Array.isArray(parsed.deadlineAudit) ? parsed.deadlineAudit : [],
        studyPlan: Array.isArray(parsed.studyPlan)
          ? parsed.studyPlan.map((s, i) => ({
              id: s.id || `${course.id}-sp-${i + 1}`,
              phase: s.phase || `Checkpoint ${i + 1}`,
              milestone: s.milestone || '',
              targetDate: s.targetDate || '[Not stated in source]',
              details: s.details || '',
              completed: Boolean(s.completed),
              citation: s.citation || ''
            }))
          : [],
        slideOutline: Array.isArray(parsed.slideOutline) ? parsed.slideOutline : []
      }
    };
  }

  async function askCourseAssistant(question, course, aiConfig, chatHistory = []) {
    const isLive = aiConfig && aiConfig.provider && aiConfig.provider !== 'local';
    if (!isLive) {
      return answerQuestionLocal(question, course);
    }

    const context = buildCourseContextForLLM(course, 26000);
    if (!context) {
      return {
        mode: 'live',
        answer: '[Not stated in source] — No slides have been uploaded for this course yet.'
      };
    }

    const recentTurns = chatHistory
      .slice(-4)
      .map((m) => `${m.role === 'user' ? 'Student' : 'Assistant'}: ${m.content}`)
      .join('\n');

    const userPrompt = `
Course: ${course.code} — ${course.title} (${course.instructor})
Recent Conversation:
${recentTurns || '(none)'}

Student Question: ${question}

Answer using ONLY the course source documents below. Cite [FileName · Slide X] for every factual claim. If the answer is not present in the documents, explicitly state "[Not stated in source]".

SOURCE DOCUMENTS:
${context}
`.trim();

    const answer = await callLiveAI(aiConfig, UNIT4_8_SKILL_RULES, userPrompt, false);
    return {
      mode: 'live',
      answer: answer.trim()
    };
  }

  async function testAiConnection(aiConfig) {
    if (!aiConfig || aiConfig.provider === 'local') {
      return { ok: true, message: 'Local Grounded Analyzer active (offline simulated AI).' };
    }
    if (aiConfig.provider !== 'ollama' && !aiConfig.apiKey) {
      return { ok: false, message: 'Please enter an API key first.' };
    }
    const reply = await callLiveAI(
      aiConfig,
      'You are a connectivity test.',
      'Reply strictly with: CONNECTION_OK',
      false
    );
    return { ok: true, message: `Connected! Model responded: ${truncate(reply.trim(), 50)}` };
  }

  window.CourseAIProcessor = {
    parseSlideFile,
    analyzeCourseLocally,
    analyzeCourseWithAI,
    askCourseAssistant,
    testAiConnection,
    UNIT4_8_SKILL_RULES
  };
})();
