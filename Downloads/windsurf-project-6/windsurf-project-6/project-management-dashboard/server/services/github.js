const { Octokit } = require('@octokit/rest');

const owner = process.env.GITHUB_OWNER;
const repo = process.env.GITHUB_REPO;
const token = process.env.GITHUB_TOKEN;

// Lazily create Octokit to avoid requiring token at boot
const getOctokit = () => {
  if (!token || !owner || !repo) return null;
  return new Octokit({ auth: token });
};

const buildLabels = ({ status, priority }) => {
  const statusLabel = status === 'InProgress' ? 'In Progress' : status;
  const priorityLabel = `Priority: ${priority}`;
  return [statusLabel, priorityLabel];
};

const buildIssueBody = (task) => {
  return `Title: ${task.title}\n\nDescription: ${task.description || '-'}\n\nAssignee: ${task.assignee}\nPriority: ${task.priority}\nStatus: ${task.status}\nDue Date: ${new Date(task.dueDate).toISOString().substring(0,10)}\n\nThis issue is managed by the Project Management Dashboard.`;
};

const REQUIRED_LABELS = [
  { name: 'Pending', color: 'f9a825', description: 'Task pending' },
  { name: 'In Progress', color: 'fdd835', description: 'Task in progress' },
  { name: 'Completed', color: '43a047', description: 'Task completed' },
  { name: 'Priority: High', color: 'd32f2f', description: 'High priority' },
  { name: 'Priority: Medium', color: 'ffa000', description: 'Medium priority' },
  { name: 'Priority: Low', color: '0288d1', description: 'Low priority' },
];

async function ensureLabelsExist() {
  const octokit = getOctokit();
  if (!octokit) {
    console.warn('[GitHub] Skipping label setup: missing token/owner/repo');
    return;
  }
  try {
    const existing = await octokit.paginate(octokit.issues.listLabelsForRepo, { owner, repo, per_page: 100 });
    const existingNames = new Set(existing.map(l => l.name));
    for (const label of REQUIRED_LABELS) {
      if (!existingNames.has(label.name)) {
        try {
          await octokit.issues.createLabel({ owner, repo, name: label.name, color: label.color, description: label.description });
          console.log(`[GitHub] Created label: ${label.name}`);
        } catch (e) {
          // If label exists (race condition) ignore
          if (e?.status !== 422) throw e;
        }
      }
    }
  } catch (e) {
    console.warn('[GitHub] Could not ensure labels exist:', e?.message || e);
  }
}

async function initGithubIntegration() {
  if (!token) {
    console.warn('[GitHub] GITHUB_TOKEN not set. GitHub syncing will be skipped.');
    return;
  }
  if (!owner || !repo) {
    console.warn('[GitHub] GITHUB_OWNER or GITHUB_REPO not set. GitHub syncing will be skipped.');
    return;
  }
  await ensureLabelsExist();
}

async function createIssueForTask(task) {
  const octokit = getOctokit();
  if (!octokit) return null;
  const labels = buildLabels({ status: task.status, priority: task.priority });

  const res = await octokit.issues.create({
    owner,
    repo,
    title: task.title,
    body: buildIssueBody(task),
    labels,
  });
  return { number: res.data.number, url: res.data.html_url };
}

async function updateIssueForTask(task) {
  const octokit = getOctokit();
  if (!octokit || !task.githubIssueNumber) return null;

  // Update labels
  const labels = buildLabels({ status: task.status, priority: task.priority });

  await octokit.issues.update({
    owner,
    repo,
    issue_number: task.githubIssueNumber,
    title: task.title,
    body: buildIssueBody(task),
  });

  await octokit.issues.setLabels({
    owner,
    repo,
    issue_number: task.githubIssueNumber,
    labels,
  });

  // Close if Completed; open otherwise
  const state = task.status === 'Completed' ? 'closed' : 'open';
  await octokit.issues.update({
    owner,
    repo,
    issue_number: task.githubIssueNumber,
    state,
  });
}

async function closeIssueForTask(task) {
  const octokit = getOctokit();
  if (!octokit || !task.githubIssueNumber) return null;
  await octokit.issues.update({
    owner,
    repo,
    issue_number: task.githubIssueNumber,
    state: 'closed',
  });
}

// Create a GitHub Issue directly (no DB), returning { number, url }
async function createIssue({ title, body, labels = [] }) {
  const octokit = getOctokit();
  if (!octokit) throw new Error('GitHub not configured');
  const res = await octokit.issues.create({ owner, repo, title, body, labels });
  return { number: res.data.number, url: res.data.html_url };
}

module.exports = {
  createIssueForTask,
  updateIssueForTask,
  closeIssueForTask,
  initGithubIntegration,
  createIssue,
};
