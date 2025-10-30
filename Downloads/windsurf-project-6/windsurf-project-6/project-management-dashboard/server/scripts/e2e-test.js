/* Simple E2E test that hits the running API:
   1) Create task
   2) Update to InProgress
   3) Update to Completed
   4) Delete task
   Prints each step + GitHub info if available. */

const BASE = process.env.TEST_API_URL || 'http://localhost:5000/api/tasks';

async function sleep(ms) { return new Promise(r => setTimeout(r, ms)); }

async function jsonFetch(url, opts = {}) {
  const res = await fetch(url, {
    ...opts,
    headers: {
      'Content-Type': 'application/json',
      ...(opts.headers || {}),
    },
  });
  const text = await res.text();
  let data;
  try { data = text ? JSON.parse(text) : null; } catch (_) { data = text; }
  if (!res.ok) {
    const msg = (data && data.message) ? data.message : res.statusText;
    throw new Error(`${res.status} ${msg}`);
  }
  return data;
}

(async () => {
  try {
    const title = `Sync E2E Test ${new Date().toISOString()}`;
    const createBody = {
      title,
      description: 'Created by automated e2e-test.js script',
      priority: 'High',
      dueDate: new Date(Date.now() + 3*24*3600*1000).toISOString().slice(0,10),
      assignee: 'QA'
    };

    console.log('Creating task...');
    const created = await jsonFetch(BASE, { method: 'POST', body: JSON.stringify(createBody) });
    console.log('Created:', { id: created._id, status: created.status, github: created.githubIssueUrl || null });

    await sleep(1000);

    console.log('Updating to InProgress...');
    const afterInProgress = await jsonFetch(`${BASE}/${created._id}`, { method: 'PATCH', body: JSON.stringify({ status: 'InProgress' }) });
    console.log('Status now:', afterInProgress.status);

    await sleep(1000);

    console.log('Updating to Completed (will close GitHub Issue)...');
    const afterCompleted = await jsonFetch(`${BASE}/${created._id}`, { method: 'PATCH', body: JSON.stringify({ status: 'Completed' }) });
    console.log('Status now:', afterCompleted.status);

    await sleep(1000);

    console.log('Deleting task (issue stays closed)...');
    const del = await jsonFetch(`${BASE}/${created._id}`, { method: 'DELETE' });
    console.log('Delete result:', del.message);

    console.log('\nE2E test finished. If GitHub token is valid, an Issue should have been created, updated, and closed.');
  } catch (e) {
    console.error('E2E test failed:', e.message || e);
    process.exitCode = 1;
  }
})();
