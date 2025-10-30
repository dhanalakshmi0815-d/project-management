/* Minimal test to create a GitHub Issue via our own API endpoint */
const url = process.env.TEST_GH_URL || 'http://localhost:5000/api/github/issues';

(async () => {
  try {
    const payload = {
      title: `Issue from create-issue.js ${new Date().toISOString()}`,
      body: 'Created via /api/github/issues minimal endpoint test',
      labels: ['Pending', 'Priority: High']
    };

    const res = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload)
    });

    const text = await res.text();
    try {
      const data = JSON.parse(text);
      if (!res.ok) throw new Error(`${res.status} ${data.message || res.statusText}`);
      console.log('Created Issue:', data);
    } catch (_) {
      if (!res.ok) throw new Error(`${res.status} ${text}`);
      console.log('Created Issue (raw):', text);
    }
  } catch (e) {
    console.error('Create issue test failed:', e.message || e);
    process.exitCode = 1;
  }
})();
