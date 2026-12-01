// Claude Accounts with Shared Memory
// Each account gets its own Claude config folder (CLAUDE_CONFIG_DIR), so each has its own login.
// The official Claude Code extension reads that folder from the claudeCode.environmentVariables setting.
// History, memory, skills and plugins can be shared (links to ~/.claude); settings and MCP servers
// are copied from the account you leave to the account you switch to.
const vscode = require('vscode');
const fs = require('fs');
const os = require('os');
const path = require('path');

const t = vscode.l10n.t;
const HOME = os.homedir();
const DEFAULT_DIR = path.join(HOME, '.claude');
const SHARED_FOLDERS = ['projects', 'skills', 'plugins', 'file-history'];
const COPIED_FILES = ['CLAUDE.md', 'settings.json', 'settings.local.json'];
const COPIED_GLOBAL_KEYS = ['mcpServers'];  // from .claude.json; login data stays per account

const cfg = () => vscode.workspace.getConfiguration('claudeAccountSwitcher');
const expand = p => p ? path.normalize(p.replace(/^~(?=$|[\\/])/, HOME)) : '';
const same = (a, b) => path.resolve(a).toLowerCase() === path.resolve(b).toLowerCase();
const folder = a => a.configDir || DEFAULT_DIR;
const globalFile = a => path.join(a.configDir || HOME, '.claude.json');

function accounts() {
  const list = (cfg().get('accounts') || []).filter(a => a && a.name)
    .map(a => ({ name: a.name, configDir: expand(a.configDir) }));
  if (!list.some(a => !a.configDir)) list.unshift({ name: t('Default'), configDir: '' });
  return list;
}

function readJson(p) {
  try { return JSON.parse(fs.readFileSync(p, 'utf8')); } catch { return null; }
}

function writeJson(p, data) {
  fs.writeFileSync(p + '.tmp', JSON.stringify(data, null, 2));
  fs.renameSync(p + '.tmp', p);
}

function claudeEnv() {
  return vscode.workspace.getConfiguration('claudeCode').inspect('environmentVariables')?.globalValue || [];
}

function current() {
  const list = accounts();
  const v = claudeEnv().find(e => e.name === 'CLAUDE_CONFIG_DIR')?.value;
  if (!v) return list.find(a => !a.configDir);
  return list.find(a => a.configDir && same(a.configDir, expand(v))) || { name: path.basename(v), configDir: expand(v) };
}

function login(a) {
  const o = readJson(globalFile(a))?.oauthAccount;
  return o?.emailAddress ? { email: o.emailAddress, org: o.organizationName || '' } : null;
}

function prepare(a) {
  if (!a.configDir) return;
  fs.mkdirSync(a.configDir, { recursive: true });
  if (!cfg().get('shareHistoryAndMemory')) return;
  for (const d of SHARED_FOLDERS) {
    const src = path.join(DEFAULT_DIR, d), dst = path.join(a.configDir, d);
    if (!fs.existsSync(src)) continue;
    let st = null;
    try { st = fs.lstatSync(dst); } catch { }
    if (!st) fs.symlinkSync(src, dst, 'junction');  // 'junction' is Windows only; elsewhere a normal symlink is made
    else if (!st.isSymbolicLink())
      vscode.window.showWarningMessage(t('{0} is a regular folder, not a link to {1}, so it is not shared.', dst, src));
  }
}

function copySettings(from, to) {
  if (!cfg().get('syncSettings')) return;
  for (const f of COPIED_FILES) {
    const src = path.join(folder(from), f);
    if (fs.existsSync(src)) fs.copyFileSync(src, path.join(folder(to), f));
  }
  const source = readJson(globalFile(from));
  if (!source) return;
  const target = readJson(globalFile(to)) || {};
  for (const k of COPIED_GLOBAL_KEYS) if (source[k] !== undefined) target[k] = source[k];
  writeJson(globalFile(to), target);
}

async function switchTo(to) {
  const from = current();
  if (from && from.configDir === to.configDir) return;
  prepare(to);
  if (from) copySettings(from, to);
  const env = claudeEnv().filter(e => e.name !== 'CLAUDE_CONFIG_DIR');
  if (to.configDir) env.push({ name: 'CLAUDE_CONFIG_DIR', value: to.configDir });
  await vscode.workspace.getConfiguration('claudeCode').update('environmentVariables', env, vscode.ConfigurationTarget.Global);
  const msg = t('Claude: switched to {0}.', to.name) + (login(to) ? '' : ' ' + t('Sign in once in the Claude panel.')) +
    ' ' + t('Reload the window so open sessions use this account?');
  const reload = t('Reload now');
  if (await vscode.window.showInformationMessage(msg, reload, t('Later')) === reload)
    vscode.commands.executeCommand('workbench.action.reloadWindow');
}

async function addAccount() {
  const name = await vscode.window.showInputBox({ prompt: t('Account name (e.g. Work, Team, Personal)') });
  if (!name?.trim()) return;
  const slug = name.trim().toLowerCase().normalize('NFKD').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'account';
  const dir = await vscode.window.showInputBox({ prompt: t('Config folder for this account'), value: path.join(HOME, '.claude-' + slug) });
  if (!dir?.trim()) return;
  const list = cfg().get('accounts') || [];
  await cfg().update('accounts', [...list, { name: name.trim(), configDir: dir.trim() }], vscode.ConfigurationTarget.Global);
  return accounts().find(a => a.configDir && same(a.configDir, expand(dir.trim())));
}

function activate(context) {
  const bar = vscode.window.createStatusBarItem(vscode.StatusBarAlignment.Right, 100);
  bar.command = 'claudeAccountSwitcher.switch';
  const refresh = () => {
    const a = current(), o = a && login(a);
    bar.text = `$(account) Claude: ${a ? a.name : '?'}`;
    bar.tooltip = (o ? `${o.email}\n${o.org}` : t('Not signed in')) + '\n\n' + t('Click to switch account');
    bar.show();
  };
  context.subscriptions.push(bar,
    vscode.workspace.onDidChangeConfiguration(e =>
      (e.affectsConfiguration('claudeCode.environmentVariables') || e.affectsConfiguration('claudeAccountSwitcher')) && refresh()),
    vscode.commands.registerCommand('claudeAccountSwitcher.add', async () => {
      const a = await addAccount();
      if (a) await switchTo(a).catch(e => vscode.window.showErrorMessage(e.message));
      refresh();
    }),
    vscode.commands.registerCommand('claudeAccountSwitcher.switch', async () => {
      const now = current();
      const items = accounts().map(a => {
        const o = login(a);
        return { label: (now && now.configDir === a.configDir ? '$(check) ' : '') + a.name,
                 description: o ? o.email : t('not signed in'), detail: o ? o.org : t('you will sign in once after switching'), account: a };
      });
      items.push({ label: '$(add) ' + t('Add account…'), add: true });
      const pick = await vscode.window.showQuickPick(items, { placeHolder: t('Claude account for VS Code') });
      if (!pick) return;
      try {
        const a = pick.add ? await addAccount() : pick.account;
        if (a) await switchTo(a);
      } catch (e) { vscode.window.showErrorMessage(e.message); }
      refresh();
    }));
  refresh();
}

module.exports = { activate, deactivate() { } };
