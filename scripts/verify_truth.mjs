import fs from 'node:fs';
import path from 'node:path';

const root = process.cwd();
const errors = [];

function walkFiles(dir) {
  if (!fs.existsSync(dir)) return [];
  const results = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      if (entry.name === 'node_modules' || entry.name === 'dist' || entry.name === '.git') continue;
      results.push(...walkFiles(full));
    } else {
      results.push(full);
    }
  }
  return results;
}

const sourceFiles = walkFiles(path.join(root, 'src'));

const forbiddenPatterns = [
  { name: 'Placeholder Lorem ipsum', regex: /lorem\s+ipsum/i },
  { name: 'Placeholder TBD', regex: /\bTBD\b/ },
  { name: 'Fake TX constant', regex: /fake_tx|mock_signature|DUMMY_HASH/i },
  { name: 'Hardcoded CoinGecko key', regex: /CG-[A-Za-z0-9]{20,}/ },
  { name: 'Hardcoded OpenAI key', regex: /sk-[A-Za-z0-9_-]{24,}/ },
  { name: 'Hardcoded Google key', regex: /AIza[0-9A-Za-z_-]{30,}/ },
];

for (const file of sourceFiles) {
  const rel = path.relative(root, file);
  const content = fs.readFileSync(file, 'utf8');
  for (const pattern of forbiddenPatterns) {
    if (pattern.regex.test(content)) {
      errors.push(`Forbidden ${pattern.name} found in ${rel}`);
    }
  }
}

// Ensure CoinGecko attribution and explicit provenance markers exist in src/
const allSrcText = sourceFiles.map((f) => fs.readFileSync(f, 'utf8')).join('\n');
if (!allSrcText.includes('coingecko.com')) {
  errors.push('Missing mandatory CoinGecko attribution link (coingecko.com) in src/');
}
if (!allSrcText.includes('LIVE_API') || !allSrcText.includes('OFFLINE_SANDBOX')) {
  errors.push('Missing explicit data provenance state handling (LIVE_API / OFFLINE_SANDBOX) in src/');
}

// Ensure README.md includes required hackathon attribution & architecture sections
const readmePath = path.join(root, 'README.md');
if (!fs.existsSync(readmePath)) {
  errors.push('Missing README.md in repository root');
} else {
  const readme = fs.readFileSync(readmePath, 'utf8');
  if (!readme.includes('How CoinGecko API Is Used')) {
    errors.push('README.md missing "How CoinGecko API Is Used" section');
  }
  if (!readme.includes('How Solana Is Used')) {
    errors.push('README.md missing "How Solana Is Used" section');
  }
  if (!readme.includes('coingecko.com')) {
    errors.push('README.md missing CoinGecko API attribution link');
  }
}

// Ensure .env.example exists and .env is excluded in .gitignore
if (!fs.existsSync(path.join(root, '.env.example'))) {
  errors.push('Missing .env.example in repository root');
}
const gitignore = fs.existsSync(path.join(root, '.gitignore'))
  ? fs.readFileSync(path.join(root, '.gitignore'), 'utf8')
  : '';
if (!gitignore.includes('.env')) {
  errors.push('.gitignore must exclude .env files');
}

// Ensure tracked .env does not exist
if (fs.existsSync(path.join(root, '.env'))) {
  errors.push('Unexpected .env file present in repository root; keys must remain untracked');
}

if (errors.length > 0) {
  console.error('verify:truth FAILED:\n' + errors.map((e) => `  - ${e}`).join('\n'));
  process.exit(1);
}

console.log(`verify:truth PASSED (${sourceFiles.length} source files audited, zero violations).`);
