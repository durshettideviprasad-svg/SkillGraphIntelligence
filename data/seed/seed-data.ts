import type { AppSettings } from "@/types/domain";

export interface SeedSkill {
  id: string;
  slug: string;
  name: string;
  category: string;
  description: string;
  demandScore: number;
  trendScore: number;
  learningWeeks: number;
  aliases: string[];
}

export interface SeedRole {
  id: string;
  slug: string;
  name: string;
  description: string;
  salaryGrowth: number;
  marketPercentile: number;
}

export interface SeedLearningPath {
  id: string;
  skillId: string;
  name: string;
  description: string;
}

export interface SeedTask {
  id: string;
  pathId: string;
  slug: string;
  title: string;
  description: string;
  priority: "high" | "medium" | "low";
  duration: number;
  xpReward: number;
  dependsOn?: string[];
}

export const defaultUser = {
  id: "alex-rivera",
  name: "Alex Rivera",
  role: "Senior Data Analyst",
  currentRoleSlug: "data-analyst",
  tagline: "Neural intelligence operator",
  xp: 1240,
  rank: "Elite Class B",
  certifications: 6
};

export const defaultSettings: AppSettings = {
  physicsEngineEnabled: true,
  glowIntensity: 85,
  pathOpacity: 40,
  defaultZoom: "focused",
  voiceSignature: "Aura (Androgynous / Calm)",
  proactiveAdvice: "high",
  personalitySpectrum: 0.34,
  emailNotifications: true,
  pushNotifications: true,
  weeklyDigest: true,
  targetRole: "senior-ai-engineer",
  geminiApiKey: "",
  hasGeminiApiKey: false
};

export const seedSkills: SeedSkill[] = [
  {
    id: "python",
    slug: "python",
    name: "Python",
    category: "Core",
    description: "Backend automation, ML orchestration, and data systems scripting.",
    demandScore: 94,
    trendScore: 81,
    learningWeeks: 2,
    aliases: ["python engineering", "python systems"]
  },
  {
    id: "sql",
    slug: "sql",
    name: "SQL",
    category: "Core",
    description: "Analytical querying, data modeling, and warehouse operations.",
    demandScore: 88,
    trendScore: 65,
    learningWeeks: 2,
    aliases: ["postgresql", "postgres", "mysql"]
  },
  {
    id: "statistics",
    slug: "statistics",
    name: "Statistics",
    category: "Core",
    description: "Inference, experimentation, and model evaluation foundations.",
    demandScore: 83,
    trendScore: 59,
    learningWeeks: 3,
    aliases: ["statistical modeling", "advanced statistics"]
  },
  {
    id: "linear-algebra",
    slug: "linear-algebra",
    name: "Linear Algebra",
    category: "ML Core",
    description: "Matrix operations and vector geometry for model optimization.",
    demandScore: 76,
    trendScore: 48,
    learningWeeks: 4,
    aliases: ["matrix math", "linear algebra foundations"]
  },
  {
    id: "calculus",
    slug: "calculus",
    name: "Calculus",
    category: "ML Core",
    description: "Gradients, optimization, and continuous change reasoning.",
    demandScore: 72,
    trendScore: 42,
    learningWeeks: 4,
    aliases: ["differential calculus"]
  },
  {
    id: "probability",
    slug: "probability",
    name: "Probability",
    category: "ML Core",
    description: "Distributions, uncertainty, and probabilistic machine learning.",
    demandScore: 80,
    trendScore: 55,
    learningWeeks: 3,
    aliases: ["probabilistic models", "probability theory"]
  },
  {
    id: "machine-learning",
    slug: "machine-learning",
    name: "Machine Learning",
    category: "ML Core",
    description: "Supervised and unsupervised modeling in production contexts.",
    demandScore: 96,
    trendScore: 84,
    learningWeeks: 6,
    aliases: ["ml", "machine learning engineering"]
  },
  {
    id: "deep-learning",
    slug: "deep-learning",
    name: "Deep Learning",
    category: "ML Core",
    description: "Neural architectures, optimization loops, and representation learning.",
    demandScore: 93,
    trendScore: 78,
    learningWeeks: 6,
    aliases: ["neural networks", "dl architectures"]
  },
  {
    id: "nlp",
    slug: "nlp",
    name: "NLP",
    category: "GenAI",
    description: "Text embeddings, semantic search, and language model applications.",
    demandScore: 91,
    trendScore: 76,
    learningWeeks: 5,
    aliases: ["natural language processing"]
  },
  {
    id: "transformers",
    slug: "transformers",
    name: "Transformers",
    category: "GenAI",
    description: "Sequence modeling and attention-driven model architectures.",
    demandScore: 90,
    trendScore: 85,
    learningWeeks: 5,
    aliases: ["transformer models", "attention models"]
  },
  {
    id: "pytorch",
    slug: "pytorch",
    name: "PyTorch",
    category: "ML Core",
    description: "Training deep learning systems and advanced model experimentation.",
    demandScore: 89,
    trendScore: 82,
    learningWeeks: 4,
    aliases: ["advanced pytorch", "torch"]
  },
  {
    id: "mlops",
    slug: "mlops",
    name: "MLOps",
    category: "Deployment",
    description: "Model deployment, monitoring, CI/CD, and experimentation pipelines.",
    demandScore: 92,
    trendScore: 79,
    learningWeeks: 6,
    aliases: ["ml ops", "mlops pipelines"]
  },
  {
    id: "kubernetes",
    slug: "kubernetes",
    name: "Kubernetes",
    category: "Deployment",
    description: "Container orchestration and scalable distributed deployment.",
    demandScore: 87,
    trendScore: 74,
    learningWeeks: 5,
    aliases: ["k8s", "kubernetes for ml"]
  },
  {
    id: "distributed-systems",
    slug: "distributed-systems",
    name: "Distributed Systems",
    category: "Architecture",
    description: "Resilience, messaging, scaling, and service boundaries.",
    demandScore: 95,
    trendScore: 80,
    learningWeeks: 6,
    aliases: ["distributed system design", "distributed computing"]
  },
  {
    id: "cloud-architecture",
    slug: "cloud-architecture",
    name: "Cloud Architecture",
    category: "Architecture",
    description: "Cloud-native systems design, observability, and platform choices.",
    demandScore: 90,
    trendScore: 72,
    learningWeeks: 5,
    aliases: ["aws cloud architecture", "cloud systems"]
  },
  {
    id: "system-design",
    slug: "system-design",
    name: "System Design",
    category: "Architecture",
    description: "Application topology, trade-offs, and performance reasoning.",
    demandScore: 94,
    trendScore: 77,
    learningWeeks: 5,
    aliases: ["technical architecture", "system design fundamentals"]
  },
  {
    id: "vector-databases",
    slug: "vector-databases",
    name: "Vector Databases",
    category: "GenAI",
    description: "Embedding storage, retrieval augmentation, and semantic recall.",
    demandScore: 86,
    trendScore: 91,
    learningWeeks: 4,
    aliases: ["vector db", "postgresql vector db", "pinecone", "pgvector"]
  },
  {
    id: "neo4j",
    slug: "neo4j",
    name: "Neo4j",
    category: "Graphs",
    description: "Property graph modeling, Cypher querying, and knowledge graph analytics.",
    demandScore: 79,
    trendScore: 68,
    learningWeeks: 3,
    aliases: ["neo4j desktop", "cypher"]
  },
  {
    id: "graph-databases",
    slug: "graph-databases",
    name: "Graph Databases",
    category: "Graphs",
    description: "Graph-native storage patterns and relationship-centric analysis.",
    demandScore: 82,
    trendScore: 73,
    learningWeeks: 4,
    aliases: ["graph database", "knowledge graph"]
  },
  {
    id: "data-engineering",
    slug: "data-engineering",
    name: "Data Engineering",
    category: "Core",
    description: "Data pipelines, batch and stream transformations, and reliability.",
    demandScore: 91,
    trendScore: 71,
    learningWeeks: 5,
    aliases: ["etl", "data pipelines"]
  },
  {
    id: "llm-orchestration",
    slug: "llm-orchestration",
    name: "LLM Orchestration",
    category: "GenAI",
    description: "Agent flows, prompt pipelines, and multi-step reasoning systems.",
    demandScore: 88,
    trendScore: 93,
    learningWeeks: 4,
    aliases: ["llmops", "agent orchestration", "ai orchestration"]
  },
  {
    id: "prompt-engineering",
    slug: "prompt-engineering",
    name: "Prompt Engineering",
    category: "GenAI",
    description: "Prompt design, evaluation harnesses, and instruction tuning strategy.",
    demandScore: 74,
    trendScore: 64,
    learningWeeks: 2,
    aliases: ["prompt design"]
  },
  {
    id: "rag",
    slug: "rag",
    name: "Retrieval Augmented Generation",
    category: "GenAI",
    description: "Retrieval pipelines combining search, ranking, and synthesis.",
    demandScore: 90,
    trendScore: 94,
    learningWeeks: 4,
    aliases: ["retrieval augmented generation", "rag pipelines"]
  },
  {
    id: "ethics",
    slug: "ethics",
    name: "AI Ethics",
    category: "Governance",
    description: "Safety, interpretability, policy constraints, and alignment trade-offs.",
    demandScore: 67,
    trendScore: 57,
    learningWeeks: 3,
    aliases: ["ethics", "responsible ai"]
  },
  {
    id: "graphql",
    slug: "graphql",
    name: "GraphQL",
    category: "Core",
    description: "Flexible API design and graph-shaped data access patterns.",
    demandScore: 71,
    trendScore: 52,
    learningWeeks: 2,
    aliases: ["apollo", "graphql apis"]
  },
  {
    id: "rust",
    slug: "rust",
    name: "Rust",
    category: "Architecture",
    description: "High-performance systems programming with strong correctness guarantees.",
    demandScore: 78,
    trendScore: 86,
    learningWeeks: 6,
    aliases: ["rust systems"]
  },
  {
    id: "product-architecture",
    slug: "product-architecture",
    name: "Product Architecture",
    category: "Architecture",
    description: "Cross-functional product systems planning and platform design.",
    demandScore: 75,
    trendScore: 61,
    learningWeeks: 5,
    aliases: ["product architect", "platform architecture"]
  }
];

export const skillRelationships = [
  ["python", "data-engineering", 0.89],
  ["python", "machine-learning", 0.93],
  ["python", "graphql", 0.42],
  ["sql", "data-engineering", 0.83],
  ["sql", "statistics", 0.67],
  ["statistics", "probability", 0.81],
  ["linear-algebra", "deep-learning", 0.87],
  ["calculus", "deep-learning", 0.75],
  ["probability", "machine-learning", 0.8],
  ["machine-learning", "deep-learning", 0.92],
  ["machine-learning", "mlops", 0.74],
  ["deep-learning", "pytorch", 0.91],
  ["deep-learning", "transformers", 0.84],
  ["nlp", "transformers", 0.92],
  ["transformers", "rag", 0.76],
  ["transformers", "llm-orchestration", 0.78],
  ["prompt-engineering", "llm-orchestration", 0.84],
  ["rag", "vector-databases", 0.91],
  ["vector-databases", "neo4j", 0.63],
  ["neo4j", "graph-databases", 0.94],
  ["graph-databases", "system-design", 0.61],
  ["distributed-systems", "system-design", 0.88],
  ["cloud-architecture", "distributed-systems", 0.86],
  ["mlops", "kubernetes", 0.81],
  ["mlops", "cloud-architecture", 0.74],
  ["distributed-systems", "kubernetes", 0.69],
  ["system-design", "product-architecture", 0.79],
  ["product-architecture", "tech-lead", 0.58],
  ["ethics", "llm-orchestration", 0.46],
  ["rust", "distributed-systems", 0.7]
] as const;

export const seedRoles: SeedRole[] = [
  {
    id: "data-analyst",
    slug: "data-analyst",
    name: "Data Analyst",
    description: "Owns dashboards, experimentation, and analytical decision support.",
    salaryGrowth: 8,
    marketPercentile: 72
  },
  {
    id: "ml-engineer",
    slug: "ml-engineer",
    name: "ML Engineer",
    description: "Builds, deploys, and scales machine learning systems in production.",
    salaryGrowth: 24,
    marketPercentile: 89
  },
  {
    id: "senior-ai-engineer",
    slug: "senior-ai-engineer",
    name: "Senior AI Engineer",
    description: "Leads AI platform architecture across modeling, data, and deployment layers.",
    salaryGrowth: 42,
    marketPercentile: 94
  },
  {
    id: "ai-researcher",
    slug: "ai-researcher",
    name: "AI Researcher",
    description: "Explores advanced architectures, model behavior, and experimental methods.",
    salaryGrowth: 45,
    marketPercentile: 92
  },
  {
    id: "product-architect",
    slug: "product-architect",
    name: "Product Architect",
    description: "Translates market opportunities into scalable technical product systems.",
    salaryGrowth: 15,
    marketPercentile: 84
  },
  {
    id: "graph-data-engineer",
    slug: "graph-data-engineer",
    name: "Graph Data Engineer",
    description: "Designs graph-backed intelligence systems and relationship-aware pipelines.",
    salaryGrowth: 19,
    marketPercentile: 83
  },
  {
    id: "tech-lead",
    slug: "tech-lead",
    name: "Tech Lead",
    description: "Guides execution, systems quality, and team-level technical direction.",
    salaryGrowth: 22,
    marketPercentile: 87
  }
];

export const roleRequirements: Record<string, Array<{ skillId: string; weight: number; target: number }>> = {
  "data-analyst": [
    { skillId: "sql", weight: 0.92, target: 0.88 },
    { skillId: "python", weight: 0.78, target: 0.78 },
    { skillId: "statistics", weight: 0.84, target: 0.82 },
    { skillId: "data-engineering", weight: 0.62, target: 0.58 }
  ],
  "ml-engineer": [
    { skillId: "python", weight: 0.94, target: 0.92 },
    { skillId: "machine-learning", weight: 0.96, target: 0.88 },
    { skillId: "probability", weight: 0.75, target: 0.72 },
    { skillId: "linear-algebra", weight: 0.73, target: 0.7 },
    { skillId: "mlops", weight: 0.78, target: 0.74 },
    { skillId: "pytorch", weight: 0.76, target: 0.72 }
  ],
  "senior-ai-engineer": [
    { skillId: "python", weight: 0.94, target: 0.92 },
    { skillId: "machine-learning", weight: 0.96, target: 0.9 },
    { skillId: "deep-learning", weight: 0.95, target: 0.84 },
    { skillId: "transformers", weight: 0.86, target: 0.8 },
    { skillId: "llm-orchestration", weight: 0.89, target: 0.82 },
    { skillId: "rag", weight: 0.88, target: 0.78 },
    { skillId: "distributed-systems", weight: 0.84, target: 0.76 },
    { skillId: "mlops", weight: 0.85, target: 0.78 },
    { skillId: "kubernetes", weight: 0.74, target: 0.66 },
    { skillId: "system-design", weight: 0.9, target: 0.84 }
  ],
  "ai-researcher": [
    { skillId: "deep-learning", weight: 0.95, target: 0.9 },
    { skillId: "transformers", weight: 0.9, target: 0.84 },
    { skillId: "pytorch", weight: 0.87, target: 0.82 },
    { skillId: "linear-algebra", weight: 0.8, target: 0.76 },
    { skillId: "calculus", weight: 0.74, target: 0.72 },
    { skillId: "probability", weight: 0.81, target: 0.78 },
    { skillId: "ethics", weight: 0.42, target: 0.48 }
  ],
  "product-architect": [
    { skillId: "product-architecture", weight: 0.92, target: 0.84 },
    { skillId: "system-design", weight: 0.88, target: 0.82 },
    { skillId: "cloud-architecture", weight: 0.76, target: 0.72 },
    { skillId: "distributed-systems", weight: 0.72, target: 0.68 },
    { skillId: "llm-orchestration", weight: 0.64, target: 0.58 }
  ],
  "graph-data-engineer": [
    { skillId: "neo4j", weight: 0.93, target: 0.88 },
    { skillId: "graph-databases", weight: 0.96, target: 0.86 },
    { skillId: "data-engineering", weight: 0.82, target: 0.76 },
    { skillId: "python", weight: 0.79, target: 0.74 },
    { skillId: "vector-databases", weight: 0.66, target: 0.62 }
  ],
  "tech-lead": [
    { skillId: "system-design", weight: 0.94, target: 0.88 },
    { skillId: "distributed-systems", weight: 0.88, target: 0.8 },
    { skillId: "product-architecture", weight: 0.73, target: 0.7 },
    { skillId: "cloud-architecture", weight: 0.75, target: 0.7 },
    { skillId: "python", weight: 0.62, target: 0.66 }
  ]
};

export const defaultUserSkills = [
  { skillId: "python", proficiency: 0.82, confidence: 0.94 },
  { skillId: "sql", proficiency: 0.87, confidence: 0.93 },
  { skillId: "statistics", proficiency: 0.78, confidence: 0.84 },
  { skillId: "data-engineering", proficiency: 0.72, confidence: 0.88 },
  { skillId: "distributed-systems", proficiency: 0.65, confidence: 0.74 },
  { skillId: "cloud-architecture", proficiency: 0.61, confidence: 0.76 },
  { skillId: "system-design", proficiency: 0.68, confidence: 0.72 },
  { skillId: "vector-databases", proficiency: 0.66, confidence: 0.77 },
  { skillId: "neo4j", proficiency: 0.59, confidence: 0.79 },
  { skillId: "graphql", proficiency: 0.71, confidence: 0.67 },
  { skillId: "machine-learning", proficiency: 0.52, confidence: 0.64 },
  { skillId: "llm-orchestration", proficiency: 0.49, confidence: 0.58 },
  { skillId: "prompt-engineering", proficiency: 0.57, confidence: 0.61 }
];

export const defaultUserInterests = ["senior-ai-engineer", "product-architect", "graph-data-engineer"];

export const seedLearningPaths: SeedLearningPath[] = [
  {
    id: "path-distributed-systems",
    skillId: "distributed-systems",
    name: "Distributed Systems Foundation",
    description: "Move from service intuition into production-grade distributed architecture."
  },
  {
    id: "path-mlops",
    skillId: "mlops",
    name: "MLOps Delivery Loop",
    description: "Turn models into monitored, repeatable production systems."
  },
  {
    id: "path-transformers",
    skillId: "transformers",
    name: "Transformer Systems Track",
    description: "Build practical command over attention-based model systems."
  },
  {
    id: "path-rag",
    skillId: "rag",
    name: "RAG Product Builder",
    description: "Bridge retrieval, ranking, and synthesis into a real AI product workflow."
  },
  {
    id: "path-system-design",
    skillId: "system-design",
    name: "System Design Escalation",
    description: "Translate technical depth into architecture-level decision making."
  }
];

export const seedTasks: SeedTask[] = [
  {
    id: "task-ds-failure-modes",
    pathId: "path-distributed-systems",
    slug: "distributed-failure-modes",
    title: "Map Failure Modes In A Multi-Service Workflow",
    description: "Document timeouts, retries, and backpressure decisions for a graph-backed service chain.",
    priority: "high",
    duration: 45,
    xpReward: 120
  },
  {
    id: "task-ds-queue-topology",
    pathId: "path-distributed-systems",
    slug: "queue-topology",
    title: "Design Queue And Event Topology",
    description: "Choose queue boundaries and event contracts for a high-volume skill intelligence pipeline.",
    priority: "high",
    duration: 60,
    xpReward: 160,
    dependsOn: ["task-ds-failure-modes"]
  },
  {
    id: "task-ds-resilience-review",
    pathId: "path-distributed-systems",
    slug: "resilience-review",
    title: "Run A Resilience Review",
    description: "Evaluate scaling, replay, and recovery tradeoffs for a production graph service.",
    priority: "medium",
    duration: 50,
    xpReward: 180,
    dependsOn: ["task-ds-queue-topology"]
  },
  {
    id: "task-mlops-metrics",
    pathId: "path-mlops",
    slug: "mlops-metrics",
    title: "Define Production Model Metrics",
    description: "Pick drift, latency, and business KPI measures for a deployed recommendation model.",
    priority: "high",
    duration: 40,
    xpReward: 110
  },
  {
    id: "task-mlops-release-plan",
    pathId: "path-mlops",
    slug: "mlops-release-plan",
    title: "Ship A Safe Model Release Plan",
    description: "Set rollback, shadow deployment, and validation checkpoints for model updates.",
    priority: "medium",
    duration: 55,
    xpReward: 150,
    dependsOn: ["task-mlops-metrics"]
  },
  {
    id: "task-mlops-monitoring",
    pathId: "path-mlops",
    slug: "mlops-monitoring",
    title: "Wire A Monitoring Loop",
    description: "Connect serving telemetry back into graph-driven skill recommendations.",
    priority: "medium",
    duration: 50,
    xpReward: 170,
    dependsOn: ["task-mlops-release-plan"]
  },
  {
    id: "task-transformers-attention",
    pathId: "path-transformers",
    slug: "attention-mechanics",
    title: "Explain Attention Mechanics In Product Terms",
    description: "Translate transformer attention into system-level behavior a team can design around.",
    priority: "high",
    duration: 35,
    xpReward: 105
  },
  {
    id: "task-transformers-eval",
    pathId: "path-transformers",
    slug: "transformer-eval",
    title: "Build A Lightweight Evaluation Harness",
    description: "Compare model outputs across prompts, retrieval context, and failure classes.",
    priority: "medium",
    duration: 55,
    xpReward: 145,
    dependsOn: ["task-transformers-attention"]
  },
  {
    id: "task-rag-context",
    pathId: "path-rag",
    slug: "rag-context-design",
    title: "Design Retrieval Context Windows",
    description: "Choose chunking, ranking, and context budgeting for a career intelligence assistant.",
    priority: "high",
    duration: 45,
    xpReward: 130
  },
  {
    id: "task-rag-quality",
    pathId: "path-rag",
    slug: "rag-quality-loop",
    title: "Close The Retrieval Quality Loop",
    description: "Measure hallucination reduction and answer usefulness against graph-aware retrieval.",
    priority: "medium",
    duration: 60,
    xpReward: 175,
    dependsOn: ["task-rag-context"]
  },
  {
    id: "task-design-tradeoffs",
    pathId: "path-system-design",
    slug: "system-tradeoffs",
    title: "Write A Tradeoff Memo",
    description: "Compare latency, complexity, and maintainability tradeoffs for the target architecture.",
    priority: "high",
    duration: 30,
    xpReward: 95
  },
  {
    id: "task-design-review",
    pathId: "path-system-design",
    slug: "system-design-review",
    title: "Lead A Technical Design Review",
    description: "Turn a proposed architecture into a review-ready artifact with explicit constraints.",
    priority: "medium",
    duration: 50,
    xpReward: 165,
    dependsOn: ["task-design-tradeoffs"]
  }
];

export const growthSeries = [
  { label: "Q1 2024", personalGrowth: 18, marketGrowth: 24 },
  { label: "Q2 2024", personalGrowth: 34, marketGrowth: 31 },
  { label: "Q3 2024", personalGrowth: 45, marketGrowth: 35 },
  { label: "Current", personalGrowth: 62, marketGrowth: 48 }
];
