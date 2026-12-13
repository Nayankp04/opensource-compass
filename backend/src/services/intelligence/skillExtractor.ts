const SKILL_CATALOG: Array<{
  canonical: string;
  category: 'language' | 'framework' | 'database' | 'concept';
  aliases: string[];
}> = [
  // Languages
  { canonical: 'TypeScript', category: 'language', aliases: ['typescript', 'ts', 'tsx'] },
  { canonical: 'JavaScript', category: 'language', aliases: ['javascript', 'js', 'jsx', 'ecmascript'] },
  { canonical: 'Python', category: 'language', aliases: ['python', 'py', 'python3'] },
  { canonical: 'Java', category: 'language', aliases: ['java', 'jvm'] },
  { canonical: 'Go', category: 'language', aliases: ['golang', 'go'] },
  { canonical: 'Rust', category: 'language', aliases: ['rust', 'cargo', 'rustc'] },
  { canonical: 'C', category: 'language', aliases: ['c99', 'c11', 'gcc', 'clang', 'libc'] },
  { canonical: 'C++', category: 'language', aliases: ['c++', 'cpp', 'cmake'] },
  { canonical: 'C#', category: 'language', aliases: ['c#', 'csharp', 'dotnet', '.net'] },
  { canonical: 'Kotlin', category: 'language', aliases: ['kotlin', 'kt', 'kmp'] },
  { canonical: 'Swift', category: 'language', aliases: ['swift', 'swiftui', 'xcode'] },
  { canonical: 'Ruby', category: 'language', aliases: ['ruby', 'rb'] },
  { canonical: 'PHP', category: 'language', aliases: ['php'] },
  { canonical: 'Dart', category: 'language', aliases: ['dart', 'flutter'] },
  { canonical: 'Scala', category: 'language', aliases: ['scala', 'sbt', 'akka'] },
  { canonical: 'Elixir', category: 'language', aliases: ['elixir', 'phoenix', 'erlang', 'otp'] },
  { canonical: 'Haskell', category: 'language', aliases: ['haskell', 'ghc', 'cabal', 'stack'] },
  { canonical: 'R', category: 'language', aliases: ['rstudio', 'cran', 'tidyverse', 'ggplot'] },
  { canonical: 'Lua', category: 'language', aliases: ['lua', 'luajit', 'neovim'] },
  { canonical: 'Solidity', category: 'language', aliases: ['solidity', 'evm', 'foundry', 'hardhat'] },
  { canonical: 'Zig', category: 'language', aliases: ['zig', 'ziglang'] },
  { canonical: 'Shell', category: 'language', aliases: ['bash', 'shell', 'zsh', 'powershell'] },

  // Frameworks & Ecosystems
  { canonical: 'React', category: 'framework', aliases: ['react', 'reactjs', 'react.js', 'hooks'] },
  { canonical: 'Next.js', category: 'framework', aliases: ['nextjs', 'next.js'] },
  { canonical: 'Vue', category: 'framework', aliases: ['vue', 'vuejs', 'vue.js', 'nuxt'] },
  { canonical: 'Svelte', category: 'framework', aliases: ['svelte', 'sveltekit'] },
  { canonical: 'Angular', category: 'framework', aliases: ['angular'] },
  { canonical: 'Node.js', category: 'framework', aliases: ['node', 'nodejs', 'node.js'] },
  { canonical: 'Express', category: 'framework', aliases: ['express', 'expressjs', 'express.js'] },
  { canonical: 'NestJS', category: 'framework', aliases: ['nestjs'] },
  { canonical: 'FastAPI', category: 'framework', aliases: ['fastapi', 'starlette', 'pydantic'] },
  { canonical: 'Flask', category: 'framework', aliases: ['flask'] },
  { canonical: 'Django', category: 'framework', aliases: ['django', 'drf'] },
  { canonical: 'Spring Boot', category: 'framework', aliases: ['spring', 'spring boot', 'springboot', 'maven', 'gradle'] },
  { canonical: 'ASP.NET Core', category: 'framework', aliases: ['asp.net', 'aspnet', 'blazor', 'entity framework'] },
  { canonical: 'Ruby on Rails', category: 'framework', aliases: ['rails', 'ruby on rails'] },
  { canonical: 'Laravel', category: 'framework', aliases: ['laravel', 'composer', 'symfony'] },
  { canonical: 'Flutter', category: 'framework', aliases: ['flutter', 'pubspec'] },
  { canonical: 'Android SDK', category: 'framework', aliases: ['android', 'jetpack compose', 'apk', 'gradle'] },
  { canonical: 'Tokio / Actix', category: 'framework', aliases: ['tokio', 'actix', 'axum', 'serde'] },
  { canonical: 'Gin / Echo', category: 'framework', aliases: ['gin', 'echo', 'fiber', 'cobra'] },
  { canonical: 'PyTorch', category: 'framework', aliases: ['pytorch', 'torch'] },
  { canonical: 'TensorFlow', category: 'framework', aliases: ['tensorflow', 'keras', 'jax'] },
  { canonical: 'Apache Spark', category: 'framework', aliases: ['spark', 'pyspark', 'kafka', 'airflow', 'flink'] },
  { canonical: 'Unity / Godot', category: 'framework', aliases: ['unity', 'unreal', 'godot', 'opengl', 'vulkan', 'webgl'] },
  { canonical: 'Tailwind CSS', category: 'framework', aliases: ['tailwind', 'tailwindcss'] },

  // Databases & Storage
  { canonical: 'PostgreSQL', category: 'database', aliases: ['postgres', 'postgresql', 'pg'] },
  { canonical: 'MongoDB', category: 'database', aliases: ['mongodb', 'mongo', 'mongoose'] },
  { canonical: 'Redis', category: 'database', aliases: ['redis'] },
  { canonical: 'ClickHouse', category: 'database', aliases: ['clickhouse', 'duckdb', 'snowflake', 'bigquery'] },
  { canonical: 'Elasticsearch', category: 'database', aliases: ['elasticsearch', 'opensearch', 'solr'] },
  { canonical: 'SQL', category: 'database', aliases: ['sql', 'sqlite', 'mysql', 'mariadb'] },
  { canonical: 'Firestore', category: 'database', aliases: ['firestore', 'firebase'] },

  // Engineering Concepts & Domains
  { canonical: 'REST APIs', category: 'concept', aliases: ['rest', 'rest api', 'api', 'endpoint', 'http', 'openapi', 'swagger'] },
  { canonical: 'GraphQL', category: 'concept', aliases: ['graphql'] },
  { canonical: 'gRPC', category: 'concept', aliases: ['grpc', 'protobuf'] },
  {
    canonical: 'Testing',
    category: 'concept',
    aliases: [
      'test',
      'tests',
      'testing',
      'vitest',
      'jest',
      'pytest',
      'unittest',
      'mocha',
      'junit',
      'rspec',
      'phpunit',
      'playwright',
      'cypress',
      'xunit',
      'gtest',
      'unit test',
      'integration test',
    ],
  },
  { canonical: 'Docker', category: 'concept', aliases: ['docker', 'container', 'dockerfile'] },
  { canonical: 'Kubernetes', category: 'concept', aliases: ['kubernetes', 'k8s', 'helm'] },
  { canonical: 'Terraform', category: 'concept', aliases: ['terraform', 'iac', 'hcl', 'ansible'] },
  { canonical: 'CI/CD', category: 'concept', aliases: ['ci', 'cd', 'ci/cd', 'github actions', 'workflow'] },
  { canonical: 'Embedded & Systems', category: 'concept', aliases: ['embedded', 'firmware', 'rtos', 'llvm', 'kernel', 'wasm', 'webassembly'] },
  { canonical: 'Accessibility', category: 'concept', aliases: ['a11y', 'accessibility', 'aria', 'keyboard', 'wcag'] },
  { canonical: 'Authentication', category: 'concept', aliases: ['auth', 'oauth', 'jwt', 'authentication', 'rbac', 'sso'] },
  { canonical: 'Security', category: 'concept', aliases: ['security', 'xss', 'csrf', 'sanitization', 'vulnerability', 'cve', 'cryptography'] },
  { canonical: 'RAG & AI', category: 'concept', aliases: ['rag', 'llm', 'embedding', 'vector', 'ai', 'ml', 'nlp', 'langchain', 'huggingface'] },
  { canonical: 'CLI & Systems', category: 'concept', aliases: ['cli', 'command-line', 'terminal', 'stdin', 'stdout', 'concurrency', 'async'] },
  { canonical: 'CSS & UI', category: 'concept', aliases: ['css', 'ui', 'responsive', 'animation', 'svg'] },
  { canonical: 'Documentation', category: 'concept', aliases: ['docs', 'documentation', 'readme', 'markdown'] },
  { canonical: 'Git', category: 'concept', aliases: ['git', 'github', 'branch', 'pull request'] },
];

function escapeRegex(str: string): string {
  return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

export function extractSkillsFromText(text: string): {
  languages: string[];
  frameworks: string[];
  databases: string[];
  concepts: string[];
  allSkills: string[];
} {
  const lower = text.toLowerCase();
  const languages = new Set<string>();
  const frameworks = new Set<string>();
  const databases = new Set<string>();
  const concepts = new Set<string>();

  for (const entry of SKILL_CATALOG) {
    const matched = entry.aliases.some((alias) => {
      const pattern = new RegExp(`(^|[^a-z0-9+#.])${escapeRegex(alias)}([^a-z0-9+#]|$)`, 'i');
      return pattern.test(lower);
    });

    if (matched) {
      if (entry.category === 'language') languages.add(entry.canonical);
      else if (entry.category === 'framework') frameworks.add(entry.canonical);
      else if (entry.category === 'database') databases.add(entry.canonical);
      else concepts.add(entry.canonical);
    }
  }

  const allSkills = Array.from(
    new Set([...languages, ...frameworks, ...databases, ...concepts])
  );

  return {
    languages: Array.from(languages),
    frameworks: Array.from(frameworks),
    databases: Array.from(databases),
    concepts: Array.from(concepts),
    allSkills,
  };
}

export function normalizeSkillName(skill: string): string {
  const trimmed = skill.trim();
  const lower = trimmed.toLowerCase();
  for (const entry of SKILL_CATALOG) {
    if (entry.canonical.toLowerCase() === lower || entry.aliases.includes(lower)) {
      return entry.canonical;
    }
  }
  return trimmed;
}
