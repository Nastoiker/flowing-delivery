import { execFileSync } from 'node:child_process';

const files = execFileSync('git', ['ls-files', '-z', '--full-name', '--', ':/'], { encoding: 'utf8' }).split('\0');
const blocked = files.filter(path =>
  /(?:^|\/)(?:codex\.md|dump\.sql|.*\.env|\.env\.(?!example$|sample$).+|.*\.(?:key|p12|pfx))$/i.test(path)
);
if (blocked.length) {
  console.error('Remove local files from the Git index before publishing:', blocked);
  process.exitCode = 1;
}
