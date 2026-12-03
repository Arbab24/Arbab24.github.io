/**
 * Sample course datasets for "Pforzheim AI Course Islands" (by Prof Luarn).
 * Clearly flagged as Sample Data until replaced or supplemented by real uploaded Moodle slides.
 */

window.SAMPLE_COURSES = [
  {
    id: 'ai-frontiers',
    code: 'AI-501',
    title: 'New Frontiers of AI & Agentic Systems',
    shortTitle: 'AI Frontiers',
    subtitle: 'LLM Reasoning, Multi-Agent Workflows & Responsible Deployment',
    instructor: 'Prof. Luarn',
    semester: 'Master Digital Transformation · Hochschule Pforzheim',
    themeColor: '#2563eb',
    accentColor: '#06b6d4',
    islandName: 'Aetheris Lab Island',
    islandDescription: 'AI Innovation Dome, Solar Observatory & Coastal Research Pier',
    isSampleData: true,
    analysisMode: 'sample',
    lastUpdated: 'Sample Preload',
    decks: [
      {
        id: 'sample-deck-ai-1',
        fileName: 'Sample_AI501_Week01_02_Agentic_Systems.pptx',
        fileType: 'pptx (Sample)',
        uploadedAt: 'Sample Preload',
        slideCount: 5,
        isSample: true,
        slides: [
          {
            index: 1,
            title: 'AI-501: New Frontiers of AI & Agentic Systems',
            text: 'Course Instructor: Prof. Luarn | Hochschule Pforzheim\nSyllabus Overview: This module explores Large Language Models, Retrieval-Augmented Generation (RAG), Tool-Using Agents, and Evaluation.\nDeliverables: Case Study Presentation due 2026-12-18 (30% weight). Final Project Report due 2027-01-22 (50% weight). Class participation (20% weight). Final written exam date: not scheduled in this deck.',
            notes: 'Welcome to Pforzheim AI Frontiers. Emphasize strict source grounding when building AI study assistants.'
          },
          {
            index: 2,
            title: 'From Prompting to Agentic Workflows',
            text: 'Zero-shot and Few-shot prompting rely on single-pass token prediction.\nAgentic Workflow: An architecture where an LLM iteratively plans, invokes external tools, observes outputs, and refines actions.\nCore Loop: Thought -> Tool Call -> Observation -> Synthesis.\nLimitation: Cascading errors occur when early planning steps hallucinate parameters.',
            notes: 'Contrast single-turn chatbots with multi-step tool-calling agents.'
          },
          {
            index: 3,
            title: 'Retrieval-Augmented Generation (RAG) & Grounding',
            text: 'RAG (Retrieval-Augmented Generation): Combines a dense/sparse retriever with a generative model so responses are anchored in verified source documents.\nChunking Strategy: Splitting lecture PDFs into overlapping passages preserves context.\nCitation Grounding: Every claim should reference [File, Slide X] or mark missing facts as [Not stated in source].',
            notes: 'Key takeaway for Master thesis and enterprise deployments: grounding reduces hallucination.'
          },
          {
            index: 4,
            title: 'Multi-Agent Orchestration & Guardrails',
            text: 'Orchestrator-Worker Pattern: A coordinator decomposes complex goals and delegates subtasks to specialized agents (Researcher, Verifier, Synthesizer).\nHuman-in-the-Loop (HITL): Checkpoint approvals before high-impact actions.\nEvaluation Metrics: Faithfulness, Answer Relevance, and Context Recall.',
            notes: 'Highlight the trade-off between autonomy, latency, and cost.'
          },
          {
            index: 5,
            title: 'Case Study Brief & Presentation Guidelines',
            text: 'Case Study Presentation (due 2026-12-18): Teams of 3 analyze a real enterprise AI deployment.\nSlide Structure: Problem framing, architecture diagram, failure modes, and governance plan.\nReading Assignment: Read Lecture Notes Ch. 1-3 before Dec 11.',
            notes: 'Remind students that exact presentation time slots will be posted later on Moodle.'
          }
        ]
      }
    ],
    analysis: {
      skillUsed: 'Unit4_8SKILL (study-brief-deck)',
      summary:
        'This sample module introduces modern agentic AI architectures—moving from single-pass prompting to iterative tool-using loops, Retrieval-Augmented Generation (RAG), and multi-agent orchestration—while emphasizing citation grounding and human-in-the-loop guardrails for enterprise deployment.',
      lectureTopics: [
        {
          id: 'ai-t1',
          title: 'Course Scope & Assessment Structure',
          slideRange: 'Slide 1',
          deckName: 'Sample_AI501_Week01_02_Agentic_Systems.pptx',
          summary: 'Covers LLMs, RAG, tool-using agents, evaluation, and semester deliverables.',
          completed: true
        },
        {
          id: 'ai-t2',
          title: 'Prompting vs. Iterative Agentic Workflows',
          slideRange: 'Slide 2',
          deckName: 'Sample_AI501_Week01_02_Agentic_Systems.pptx',
          summary: 'Compares zero/few-shot prompting against Thought -> Tool Call -> Observation -> Synthesis loops.',
          completed: true
        },
        {
          id: 'ai-t3',
          title: 'Retrieval-Augmented Generation (RAG) & Grounding',
          slideRange: 'Slide 3',
          deckName: 'Sample_AI501_Week01_02_Agentic_Systems.pptx',
          summary: 'Anchoring LLM outputs in retrieved document chunks with explicit slide/page citations.',
          completed: false
        },
        {
          id: 'ai-t4',
          title: 'Multi-Agent Orchestration & Guardrails',
          slideRange: 'Slides 4–5',
          deckName: 'Sample_AI501_Week01_02_Agentic_Systems.pptx',
          summary: 'Orchestrator-worker delegation, Human-in-the-Loop approvals, evaluation metrics, and case study brief.',
          completed: false
        }
      ],
      keyConcepts: [
        {
          name: 'Agentic Core Loop',
          explanation: 'Iterative cycle of Thought -> Tool Call -> Observation -> Synthesis that enables models to act and verify.',
          citation: 'Sample_AI501_Week01_02_Agentic_Systems.pptx · Slide 2'
        },
        {
          name: 'Citation Grounding & Anti-Hallucination',
          explanation: 'Anchoring answers to retrieved source passages with explicit citations and flagging missing facts as [Not stated in source].',
          citation: 'Sample_AI501_Week01_02_Agentic_Systems.pptx · Slide 3'
        },
        {
          name: 'Orchestrator-Worker Pattern',
          explanation: 'A coordinator decomposes goals into subtasks handled by specialized Researcher, Verifier, and Synthesizer agents.',
          citation: 'Sample_AI501_Week01_02_Agentic_Systems.pptx · Slide 4'
        },
        {
          name: 'Cascading Planning Errors',
          explanation: 'Failure mode where an early planning hallucination propagates erroneous tool parameters downstream.',
          citation: 'Sample_AI501_Week01_02_Agentic_Systems.pptx · Slide 2'
        }
      ],
      terminology: [
        {
          term: 'Agentic Workflow',
          definition: 'An architecture where an LLM iteratively plans, invokes external tools, observes outputs, and refines actions.',
          citation: 'Sample_AI501_Week01_02_Agentic_Systems.pptx · Slide 2'
        },
        {
          term: 'RAG (Retrieval-Augmented Generation)',
          definition: 'Combines a dense/sparse retriever with a generative model so responses are anchored in verified source documents.',
          citation: 'Sample_AI501_Week01_02_Agentic_Systems.pptx · Slide 3'
        },
        {
          term: 'Human-in-the-Loop (HITL)',
          definition: 'Checkpoint approvals inserted before high-impact agent actions.',
          citation: 'Sample_AI501_Week01_02_Agentic_Systems.pptx · Slide 4'
        },
        {
          term: 'Evaluation Metrics (Faithfulness, Answer Relevance, Context Recall)',
          definition: 'Criteria listed for evaluating RAG and agentic outputs; exact scoring formulas are [Not stated in source].',
          citation: 'Sample_AI501_Week01_02_Agentic_Systems.pptx · Slide 4'
        }
      ],
      takeaways: [
        {
          text: 'Single-pass prompting struggles on multi-step tasks; iterative tool-calling loops let agents verify intermediate results.',
          citation: 'Sample_AI501_Week01_02_Agentic_Systems.pptx · Slide 2'
        },
        {
          text: 'Overlapping chunking and citation grounding in RAG directly mitigate hallucinations in academic and enterprise settings.',
          citation: 'Sample_AI501_Week01_02_Agentic_Systems.pptx · Slide 3'
        },
        {
          text: 'Multi-agent systems trade higher latency and token cost for modular specialization and human checkpoint safety.',
          citation: 'Sample_AI501_Week01_02_Agentic_Systems.pptx · Slide 4'
        }
      ],
      deadlineAudit: [
        {
          deliverable: 'Reading Assignment: Lecture Notes Ch. 1–3',
          dueDate: '2026-12-11',
          weight: '[Not stated in source]',
          status: 'Upcoming',
          citation: 'Sample_AI501_Week01_02_Agentic_Systems.pptx · Slide 5'
        },
        {
          deliverable: 'Case Study Presentation (Teams of 3)',
          dueDate: '2026-12-18 (exact time slot [Not stated in source])',
          weight: '30%',
          status: 'Scheduled',
          citation: 'Sample_AI501_Week01_02_Agentic_Systems.pptx · Slides 1 & 5'
        },
        {
          deliverable: 'Final Project Report',
          dueDate: '2027-01-22',
          weight: '50%',
          status: 'Scheduled',
          citation: 'Sample_AI501_Week01_02_Agentic_Systems.pptx · Slide 1'
        },
        {
          deliverable: 'Class Participation',
          dueDate: '[Not stated in source]',
          weight: '20%',
          status: 'Ongoing',
          citation: 'Sample_AI501_Week01_02_Agentic_Systems.pptx · Slide 1'
        },
        {
          deliverable: 'Final Written Exam',
          dueDate: '[Not stated in source]',
          weight: '[Not stated in source]',
          status: 'Not scheduled in deck',
          citation: 'Sample_AI501_Week01_02_Agentic_Systems.pptx · Slide 1'
        }
      ],
      studyPlan: [
        {
          id: 'ai-sp1',
          phase: 'Checkpoint 1 · Foundation',
          milestone: 'Complete Ch. 1–3 readings & review Agentic Loop notes',
          targetDate: 'By 2026-12-11',
          details: 'Focus on zero-shot vs. iterative Thought-Tool-Observation-Synthesis loops and cascading error risks.',
          completed: true,
          citation: 'Slides 2 & 5'
        },
        {
          id: 'ai-sp2',
          phase: 'Checkpoint 2 · Team Prep',
          milestone: 'Draft Case Study architecture & failure modes (Teams of 3)',
          targetDate: 'By 2026-12-15',
          details: 'Include problem framing, architecture diagram, failure modes, and governance plan for Dec 18 presentation.',
          completed: false,
          citation: 'Slide 5'
        },
        {
          id: 'ai-sp3',
          phase: 'Checkpoint 3 · Delivery',
          milestone: 'Deliver Case Study Presentation (30% weight)',
          targetDate: '2026-12-18',
          details: 'Exact room and time slot [Not stated in source] — verify on Moodle.',
          completed: false,
          citation: 'Slides 1 & 5'
        },
        {
          id: 'ai-sp4',
          phase: 'Checkpoint 4 · Final Report',
          milestone: 'Finalize RAG & Multi-Agent Evaluation for Final Project Report (50%)',
          targetDate: 'By 2027-01-22',
          details: 'Evaluate Faithfulness, Answer Relevance, and Context Recall with strict citation grounding.',
          completed: false,
          citation: 'Slides 1, 3 & 4'
        }
      ],
      slideOutline: [
        {
          slideNumber: 1,
          title: 'Why Move Beyond Single-Pass Prompting?',
          bullets: [
            'Single-pass token prediction limitations',
            'Iterative Thought -> Tool -> Observation loop',
            'Risk of cascading planning hallucinations'
          ],
          visual: 'Flowchart comparing linear prompting vs. cyclic agentic loop',
          speakerNotes: 'Open by contrasting static chatbots with tool-using agents that observe real outputs before answering.',
          citation: 'Slide 2'
        },
        {
          slideNumber: 2,
          title: 'Grounding Decisions with RAG',
          bullets: [
            'Dense + sparse document retrieval',
            'Overlapping chunking preserves context',
            'Mandatory [File, Slide X] citations'
          ],
          visual: 'Pipeline diagram: PDF/PPTX -> Chunks -> Retriever -> Grounded Answer',
          speakerNotes: 'Explain why enterprise AI at Pforzheim case studies requires verifiable evidence and [Not stated in source] fallbacks.',
          citation: 'Slide 3'
        },
        {
          slideNumber: 3,
          title: 'Multi-Agent Orchestration & Governance',
          bullets: [
            'Coordinator + Researcher/Verifier workers',
            'Human-in-the-Loop safety gates',
            'Metrics: Faithfulness, Relevance, Recall'
          ],
          visual: 'Hub-and-spoke agent diagram with HITL checkpoint gate',
          speakerNotes: 'Tie directly to the Dec 18 case study rubric: architecture, failure modes, and governance.',
          citation: 'Slides 4 & 5'
        }
      ]
    }
  },
  {
    id: 'applied-ml',
    code: 'DS-504',
    title: 'Applied Machine Learning & Decision Analytics',
    shortTitle: 'Applied ML',
    subtitle: 'Supervised Modeling, Feature Pipelines & Business Decision Evaluation',
    instructor: 'Prof. Luarn',
    semester: 'Master Digital Transformation · Hochschule Pforzheim',
    themeColor: '#059669',
    accentColor: '#d97706',
    islandName: 'Veritas Analytics Isle',
    islandDescription: 'Clocktower Library, Decision Hall & Harbor Lighthouse',
    isSampleData: true,
    analysisMode: 'sample',
    lastUpdated: 'Sample Preload',
    decks: [
      {
        id: 'sample-deck-ml-1',
        fileName: 'Sample_DS504_Week01_ML_Pipelines.pdf',
        fileType: 'pdf (Sample)',
        uploadedAt: 'Sample Preload',
        slideCount: 4,
        isSample: true,
        slides: [
          {
            index: 1,
            title: 'DS-504: Applied Machine Learning & Decision Analytics',
            text: 'Instructor: Prof. Luarn · Hochschule Pforzheim\nFocus: Translating predictive models into measurable business decisions.\nAssessments: Kaggle-style Lab Notebook due 2026-12-20 (40% weight). Final Oral Defense scheduled for 2027-01-29 (60% weight).',
            notes: 'Emphasize avoiding data leakage in preprocessing pipelines.'
          },
          {
            index: 2,
            title: 'Data Leakage & Cross-Validation Discipline',
            text: 'Data Leakage: Occurs when information from the validation or test set unintentionally influences training preprocessing (e.g., scaling before splitting).\nStratified k-Fold CV: Preserves class balance across folds for imbalanced classification.\nBest Practice: Fit scalers and encoders exclusively inside sklearn Pipeline objects.',
            notes: 'Common pitfall in student lab submissions.'
          },
          {
            index: 3,
            title: 'Model Selection & Calibration',
            text: 'Gradient Boosted Trees (XGBoost, LightGBM) excel on heterogeneous tabular business data.\nProbability Calibration: Ensures predicted scores reflect true empirical risk for cost-sensitive decision thresholds.\nSHAP Values: Local and global feature attributions explaining model predictions to stakeholders.',
            notes: 'Connect model explainability to managerial decision trust.'
          },
          {
            index: 4,
            title: 'Cost-Sensitive Decision Thresholds',
            text: 'ROC-AUC measures ranking quality independent of threshold, whereas business ROI depends on False Positive vs. False Negative costs.\nExpected Value Framework: Select classification threshold maximizing net utility.\nDataset specifics and GPU cluster rules are not included in this introductory deck.',
            notes: 'Wrap up with Lab 1 checklist.'
          }
        ]
      }
    ],
    analysis: {
      skillUsed: 'Unit4_8SKILL (study-brief-deck)',
      summary:
        'This sample course focuses on disciplined end-to-end ML pipelines for tabular business decisions—preventing data leakage with Stratified k-Fold CV, calibrating Gradient Boosted Tree probabilities, explaining predictions via SHAP, and optimizing thresholds with Expected Value.',
      lectureTopics: [
        {
          id: 'ml-t1',
          title: 'Course Objectives & Grading Overview',
          slideRange: 'Slide 1',
          deckName: 'Sample_DS504_Week01_ML_Pipelines.pdf',
          summary: 'Aligns predictive modeling with measurable business outcomes and outlines lab/oral weights.',
          completed: true
        },
        {
          id: 'ml-t2',
          title: 'Data Leakage & Stratified Cross-Validation',
          slideRange: 'Slide 2',
          deckName: 'Sample_DS504_Week01_ML_Pipelines.pdf',
          summary: 'Preventing train-test contamination via Pipeline encapsulation and stratified folds.',
          completed: false
        },
        {
          id: 'ml-t3',
          title: 'Gradient Boosted Trees, Calibration & SHAP',
          slideRange: 'Slide 3',
          deckName: 'Sample_DS504_Week01_ML_Pipelines.pdf',
          summary: 'Tabular modeling with XGBoost/LightGBM, calibrated probabilities, and SHAP explanations.',
          completed: false
        },
        {
          id: 'ml-t4',
          title: 'Cost-Sensitive Threshold Optimization',
          slideRange: 'Slide 4',
          deckName: 'Sample_DS504_Week01_ML_Pipelines.pdf',
          summary: 'Moving beyond ROC-AUC to net utility maximization under asymmetric error costs.',
          completed: false
        }
      ],
      keyConcepts: [
        {
          name: 'Pipeline Encapsulation Against Leakage',
          explanation: 'Fitting scalers and encoders solely within cross-validation folds inside Pipeline objects prevents test information from leaking.',
          citation: 'Sample_DS504_Week01_ML_Pipelines.pdf · Slide 2'
        },
        {
          name: 'Probability Calibration for Decisions',
          explanation: 'Aligning predicted probabilities with empirical risk so downstream expected-value thresholds are mathematically valid.',
          citation: 'Sample_DS504_Week01_ML_Pipelines.pdf · Slide 3'
        },
        {
          name: 'Expected Value Thresholding',
          explanation: 'Choosing classification cutoffs by weighing False Positive vs. False Negative costs rather than relying on a default 0.50.',
          citation: 'Sample_DS504_Week01_ML_Pipelines.pdf · Slide 4'
        }
      ],
      terminology: [
        {
          term: 'Data Leakage',
          definition: 'Information from validation or test sets unintentionally influencing training preprocessing (e.g., scaling before splitting).',
          citation: 'Sample_DS504_Week01_ML_Pipelines.pdf · Slide 2'
        },
        {
          term: 'Stratified k-Fold CV',
          definition: 'Cross-validation method that preserves class balance across folds for imbalanced classification.',
          citation: 'Sample_DS504_Week01_ML_Pipelines.pdf · Slide 2'
        },
        {
          term: 'SHAP Values',
          definition: 'Local and global feature attributions explaining model predictions to stakeholders.',
          citation: 'Sample_DS504_Week01_ML_Pipelines.pdf · Slide 3'
        },
        {
          term: 'ROC-AUC',
          definition: 'Metric measuring ranking quality independent of classification threshold.',
          citation: 'Sample_DS504_Week01_ML_Pipelines.pdf · Slide 4'
        }
      ],
      takeaways: [
        {
          text: 'Never fit scalers or encoders before splitting train/validation folds; encapsulate transforms in sklearn Pipelines.',
          citation: 'Sample_DS504_Week01_ML_Pipelines.pdf · Slide 2'
        },
        {
          text: 'On tabular business data, calibrated Gradient Boosted Trees paired with SHAP satisfy both accuracy and stakeholder explainability.',
          citation: 'Sample_DS504_Week01_ML_Pipelines.pdf · Slide 3'
        },
        {
          text: 'High ROC-AUC alone does not guarantee ROI; thresholds must be tuned to asymmetric error costs.',
          citation: 'Sample_DS504_Week01_ML_Pipelines.pdf · Slide 4'
        }
      ],
      deadlineAudit: [
        {
          deliverable: 'Kaggle-style Lab Notebook',
          dueDate: '2026-12-20',
          weight: '40%',
          status: 'Scheduled',
          citation: 'Sample_DS504_Week01_ML_Pipelines.pdf · Slide 1'
        },
        {
          deliverable: 'Final Oral Defense',
          dueDate: '2027-01-29',
          weight: '60%',
          status: 'Scheduled',
          citation: 'Sample_DS504_Week01_ML_Pipelines.pdf · Slide 1'
        },
        {
          deliverable: 'Dataset Specifics & GPU Cluster Rules',
          dueDate: '[Not stated in source]',
          weight: '[Not stated in source]',
          status: 'Omitted in intro deck',
          citation: 'Sample_DS504_Week01_ML_Pipelines.pdf · Slide 4'
        }
      ],
      studyPlan: [
        {
          id: 'ml-sp1',
          phase: 'Checkpoint 1 · Pipeline Hygiene',
          milestone: 'Implement leak-free sklearn Pipeline + Stratified k-Fold CV',
          targetDate: 'By 2026-12-12',
          details: 'Verify no preprocessing runs outside CV folds before tuning boosted trees.',
          completed: true,
          citation: 'Slide 2'
        },
        {
          id: 'ml-sp2',
          phase: 'Checkpoint 2 · Lab Submission',
          milestone: 'Train XGBoost/LightGBM, calibrate & submit Lab Notebook (40%)',
          targetDate: 'By 2026-12-20',
          details: 'Include SHAP global/local explanations and expected-value threshold analysis.',
          completed: false,
          citation: 'Slides 1, 3 & 4'
        },
        {
          id: 'ml-sp3',
          phase: 'Checkpoint 3 · Oral Prep',
          milestone: 'Prepare defense narrative for Final Oral Defense (60%)',
          targetDate: 'By 2027-01-29',
          details: 'Practice justifying business cost matrix and calibration trade-offs.',
          completed: false,
          citation: 'Slides 1 & 4'
        }
      ],
      slideOutline: [
        {
          slideNumber: 1,
          title: 'Leak-Free ML Pipelines',
          bullets: [
            'Scaling before split causes leakage',
            'Encapsulate preprocessing in Pipelines',
            'Use Stratified k-Fold for imbalance'
          ],
          visual: 'Side-by-side diagram: Leaky preprocessing vs. CV-contained Pipeline',
          speakerNotes: 'Demonstrate why leakage inflates validation scores while failing in production.',
          citation: 'Slide 2'
        },
        {
          slideNumber: 2,
          title: 'Explainable & Calibrated Tabular Models',
          bullets: [
            'XGBoost / LightGBM for tabular data',
            'Probability calibration aligns true risk',
            'SHAP explains drivers to managers'
          ],
          visual: 'Calibration curve paired with a SHAP summary bar plot',
          speakerNotes: 'Show how calibrated scores feed directly into decision economics.',
          citation: 'Slide 3'
        },
        {
          slideNumber: 3,
          title: 'From ROC-AUC to Business Utility',
          bullets: [
            'ROC-AUC ignores threshold cost ratio',
            'Asymmetric FP vs. FN penalties',
            'Expected Value picks optimal cutoff'
          ],
          visual: 'Threshold vs. Net Expected Value curve highlighting optimal operating point',
          speakerNotes: 'Note that specific dataset cost matrices are [Not stated in source] in the intro deck.',
          citation: 'Slide 4'
        }
      ]
    }
  }
];
