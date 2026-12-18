import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

test('Supabase Environment: .env.local exists in project root with valid keys', () => {
  const envPath = path.resolve(process.cwd(), '.env.local');
  assert.ok(fs.existsSync(envPath), '.env.local must exist in project root');

  const content = fs.readFileSync(envPath, 'utf-8');
  assert.ok(content.includes('NEXT_PUBLIC_SUPABASE_URL='), 'Must define NEXT_PUBLIC_SUPABASE_URL');
  assert.ok(content.includes('NEXT_PUBLIC_SUPABASE_ANON_KEY='), 'Must define NEXT_PUBLIC_SUPABASE_ANON_KEY');

  const urlMatch = content.match(/NEXT_PUBLIC_SUPABASE_URL=(https:\/\/[^\s]+)/);
  assert.ok(urlMatch && urlMatch[1], 'Must have valid https URL');
  assert.notEqual(urlMatch[1], 'https://placeholder.supabase.co', 'URL must not be placeholder');
});
