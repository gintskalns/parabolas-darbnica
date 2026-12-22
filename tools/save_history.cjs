// Read a pinned release from Git or from an offline audit bundle. Both paths
// require the same bytes. Historical pages run only in test browser contexts.
const {execFileSync} = require('node:child_process');
const {readFileSync} = require('node:fs');
const {join} = require('node:path');
const {createHash} = require('node:crypto');
const releases = {
  150: ['1cbe571f2fc7f2acfefd7190fd6276aeb0cc0e5a',
    '7b81cada4d8bf0149196a14ccd1e1f696cfd7436d84bf313ff9bc93d79b1594f'],
  138: ['4cbdd89054a4b4b60e5a2b4e5e35dbcc24f2d40a',
    '834cf4058d4647ea15a0a70486b119038d1f102907427b3ee6d8fc5d69e14782'],
  139: ['4212be59dd73e871855f4fffda1f83a92986bd8b',
    'b8707077d2bb3f30f5bc9e2dd5d728c19c4c1d41ea5e8b2339d75baf3490415d'],
  140: ['b5d6fd58ef642f3d5ef6444a73d09bc64c2fd08c',
    'b8707077d2bb3f30f5bc9e2dd5d728c19c4c1d41ea5e8b2339d75baf3490415d'],
  141: ['4e74a0cb6f5c54852723f467779fbc3ee79a3831',
    '9d5162bce1ace05843b36065c487a8e1128bf297a9b7b96fa367f67cc925d057'],
};
module.exports = release=>{
  const [commit,digest] = releases[release];
  const dir = process.env.MATHLAB_HISTORY;
  const html = dir ? readFileSync(join(dir,release+'.html')) :
    execFileSync('git',['show',commit+':index.html'],{cwd:__dirname,maxBuffer:8*1024*1024});
  if (createHash('sha256').update(html).digest('hex')!==digest)
    throw Error('Unexpected control HTML for #'+release);
  return html;
};
