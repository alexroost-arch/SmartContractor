const express = require('express');
const router = express.Router();
const db = require('../db');
const cron = require('node-cron');
const { spawn, exec } = require('child_process');
const path = require('path');
const fs = require('fs');

// Directory for per-machine cron job enable flags
const FLAGS_DIR = process.env.CRON_FLAGS_DIR || path.join(__dirname, '../../../cron_enabled');

// Global variables for cron management
const runningJobs = new Set();
const scheduledTasks = new Map();
const runningTasks = new Map();

/**
 * Schedule a cron job based on its cron_rule
 */
function scheduleJob(job) {
  if (!cron.validate(job.cron_rule)) {
    console.error(`[CronScheduler] Invalid cron rule for job ${job.id}: ${job.cron_rule}`);
    return;
  }
  // Skip scheduling if job disabled globally or local flag missing
  console.log(`[CronScheduler] scheduleJob: id=${job.id}, cron_rule="${job.cron_rule}", params=${JSON.stringify(job.params)}`);
  if (!job.is_active) {
    console.log(`[CronScheduler] Not scheduling job ${job.id}: global is_active=false`);
    return;
  }
  const flagFile = path.join(FLAGS_DIR, `${job.id}.enabled`);
  if (!fs.existsSync(flagFile)) {
    console.log(`[CronScheduler] Not scheduling job ${job.id}: local flag missing (${flagFile})`);
    return;
  }
  if (scheduledTasks.has(job.id)) {
    scheduledTasks.get(job.id).stop();
    scheduledTasks.delete(job.id);
  }
  const task = cron.schedule(job.cron_rule, () => {
    if (job.prevent_overlap && runningJobs.has(job.id)) {
      console.log(`[CronScheduler] Skipping job ${job.id} because previous run still in progress`);
      return;
    }
    executeCronJob(job);
  });
  scheduledTasks.set(job.id, task);
}

/**
 * Execute a cron job: log start, spawn process, capture output, update log and job status
 */
async function executeCronJob(job) {
  const startTime = new Date();
  let logId;
  if (job.prevent_overlap) {
    console.log(`[CronScheduler] Adding job ${job.id} to running jobs set before execution`);
    runningJobs.add(job.id);
  }
  try {
    const result = await db.query(
      'INSERT INTO cron_job_logs (cron_job_id, started_at, status) VALUES (?, ?, ?)',
      [job.id, startTime, 'pending']
    );
    logId = result.insertId;
    // Märgi töö ka cron_jobs tabelis pendinguks ja uuenda last_run
    await db.query(
      'UPDATE cron_jobs SET last_run = ?, last_status = ? WHERE id = ?',
      [startTime, 'pending', job.id]
    );
  } catch (err) {
    console.error('[CronScheduler] Failed to create cron_job_logs entry', err);
    if (job.prevent_overlap) {
      runningJobs.delete(job.id);
    }
    return;
  }
  try {
    // Build shell command with parameters
    let params = job.params;
    // Ensure params is an array (handles startup sanitization too)
    if (typeof params === 'string') {
      try {
        params = JSON.parse(params);
      } catch {
        params = [];
      }
    }
    if (!Array.isArray(params)) {
      params = [];
    }
    const parts = params.map(p =>
      p.type === 'pair' ? `${p.key}:${p.value}` : p.value
    );
    const cmd = [job.script, ...parts].join(' ');
    console.log(`[CronScheduler] Executing job ${job.id}: ${cmd}`);
    const child = exec(cmd, { shell: true }, async (error, stdout, stderr) => {
      const finishTime = new Date();
      let status;
      if (error) {
        status = error.signal ? 'killed' : 'error';
      } else {
        status = 'success';
      }
      console.log(
        `[CronScheduler] Exec callback for job ${job.id}: status=${status}, error=${error ? error.message : '<none>'}`
      );
      console.log(`[CronScheduler] stdout: ${stdout}`);
      console.log(`[CronScheduler] stderr: ${stderr}`);
      try {
        await db.query(
          'UPDATE cron_job_logs SET finished_at = ?, status = ?, output = ?, error = ? WHERE id = ?',
          [finishTime, status, stdout, stderr, logId]
        );
        await db.query(
          'UPDATE cron_jobs SET last_run = ?, last_status = ? WHERE id = ?',
          [finishTime, status, job.id]
        );
      } catch (e) {
        console.error('[CronScheduler] Failed to update cron job status', e);
      }
      if (job.prevent_overlap) {
        runningJobs.delete(job.id);
      }
      runningTasks.delete(logId);
    });
    runningTasks.set(logId, { jobId: job.id, child });
    await db.query('UPDATE cron_job_logs SET pid = ? WHERE id = ?', [child.pid, logId]);
  } catch (err) {
    console.error('[CronScheduler] Error executing cron job', err);
    if (job.prevent_overlap) {
      runningJobs.delete(job.id);
    }
    runningTasks.delete(logId);
  }
}

// Cron Jobs management API
router.get('/cron-jobs', async (req, res) => {
  try {
    const rows = await db.query('SELECT * FROM cron_jobs ORDER BY id');
    // Convert tinyint flags to boolean for client-side convenience
    rows.forEach(r => {
      r.is_active = Boolean(r.is_active);
      r.prevent_overlap = Boolean(r.prevent_overlap);
      r.enabled = fs.existsSync(path.join(FLAGS_DIR, `${r.id}.enabled`));
      // Ensure params is valid JSON array
      try {
        r.params = JSON.parse(r.params || '[]');
        if (!Array.isArray(r.params)) throw new Error();
      } catch {
        r.params = [];
      }
    });
    res.json(rows);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.get('/cron-jobs/:id', async (req, res) => {
  const { id } = req.params;
  try {
    const rows = await db.query('SELECT * FROM cron_jobs WHERE id = ?', [id]);
    if (!rows.length) return res.status(404).json({ error: 'Cron job not found' });
    const job = rows[0];
    job.is_active = Boolean(job.is_active);
    job.prevent_overlap = Boolean(job.prevent_overlap);
    job.enabled = fs.existsSync(path.join(FLAGS_DIR, `${job.id}.enabled`));
    // Ensure params is valid JSON array
    try {
      job.params = JSON.parse(job.params || '[]');
      if (!Array.isArray(job.params)) throw new Error();
    } catch {
      job.params = [];
    }
    res.json(job);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.post('/cron-jobs', async (req, res) => {
  const { name, script, cron_rule, is_active, params, prevent_overlap } = req.body;
  if (!cron.validate(cron_rule)) {
    return res.status(400).json({ error: 'Invalid cron expression' });
  }
  // Validate params is array (or reject)
  let cleanParams;
  if (Array.isArray(params)) {
    cleanParams = params;
  } else {
    return res.status(400).json({ error: 'Invalid params format; must be array' });
  }
  try {
    const result = await db.query(
      'INSERT INTO cron_jobs (name, script, cron_rule, is_active, params, prevent_overlap) VALUES (?, ?, ?, ?, ?, ?)',
      [
        name,
        script,
        cron_rule,
        is_active ? 1 : 0,
        JSON.stringify(cleanParams),
        prevent_overlap ? 1 : 0
      ]
    );
    const newJobId = result.insertId;
  // Schedule immediately with parsed params if active
    if (is_active) {
      scheduleJob({ id: newJobId, name, script, cron_rule, is_active: true, params: cleanParams, prevent_overlap });
    }
    res.status(201).json({ id: newJobId });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.put('/cron-jobs/:id', async (req, res) => {
  const { id } = req.params;
  const { name, script, cron_rule, is_active, params, prevent_overlap } = req.body;
  if (!cron.validate(cron_rule)) {
    return res.status(400).json({ error: 'Invalid cron expression' });
  }
  // Validate params format
  let cleanParams;
  if (Array.isArray(params)) {
    cleanParams = params;
  } else {
    return res.status(400).json({ error: 'Invalid params format; must be array' });
  }
  try {
    await db.query(
      'UPDATE cron_jobs SET name = ?, script = ?, cron_rule = ?, is_active = ?, params = ?, prevent_overlap = ? WHERE id = ?',
      [
        name,
        script,
        cron_rule,
        is_active ? 1 : 0,
        JSON.stringify(cleanParams),
        prevent_overlap ? 1 : 0,
        id
      ]
    );
    // Mirror activation to local flag file so scheduling honors Edit view toggles
    const flagFile = path.join(FLAGS_DIR, `${id}.enabled`);
    if (is_active) {
      if (!fs.existsSync(flagFile)) fs.writeFileSync(flagFile, '');
    } else {
      if (fs.existsSync(flagFile)) fs.unlinkSync(flagFile);
    }
    const jobData = { id: Number(id), name, script, cron_rule, is_active: Boolean(is_active), params: cleanParams, prevent_overlap };
    if (is_active) {
      scheduleJob(jobData);
    } else {
      const task = scheduledTasks.get(Number(id));
      if (task) {
        task.stop();
        scheduledTasks.delete(Number(id));
      }
    }
    res.json({});
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Toggle per-machine enable flag for a cron job (does not change DB)
router.post('/cron-jobs/:id/local', async (req, res) => {
  const { id } = req.params;
  const enabled = Boolean(req.body.enabled);
  const flagFile = path.join(FLAGS_DIR, `${id}.enabled`);
  try {
    if (enabled) {
      // Ensure global activation and local flag, then schedule
      await db.query('UPDATE cron_jobs SET is_active = 1 WHERE id = ?', [id]);
      fs.writeFileSync(flagFile, '');
      const rows = await db.query('SELECT * FROM cron_jobs WHERE id = ?', [id]);
      if (rows.length && rows[0].is_active) {
        scheduleJob({ ...rows[0], id: Number(id), is_active: Boolean(rows[0].is_active) });
      }
    } else {
      // Disable globally and remove local flag and any scheduled task
      await db.query('UPDATE cron_jobs SET is_active = 0 WHERE id = ?', [id]);
      if (scheduledTasks.has(Number(id))) {
        scheduledTasks.get(Number(id)).stop();
        scheduledTasks.delete(Number(id));
      }
      if (fs.existsSync(flagFile)) fs.unlinkSync(flagFile);
    }
    res.json({ enabled });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.delete('/cron-jobs/:id', async (req, res) => {
  const { id } = req.params;
  try {
    await db.query('DELETE FROM cron_jobs WHERE id = ?', [id]);
    res.json({});
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.post('/cron-jobs/:id/run', async (req, res) => {
  const { id } = req.params;
  try {
    const rows = await db.query('SELECT * FROM cron_jobs WHERE id = ?', [id]);
    if (!rows.length) return res.status(404).json({ error: 'Cron job not found' });
    executeCronJob(rows[0]);
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.get('/cron-jobs/:id/logs', async (req, res) => {
  const { id } = req.params;
  const filters = ['cron_job_id = ?'];
  const params = [id];
  const page = parseInt(req.query.page, 10) || 1;
  const pageSize = parseInt(req.query.pageSize, 10) || 25;
  if (req.query.status) {
    filters.push('status = ?');
    params.push(req.query.status);
  }
  if (req.query.from) {
    filters.push('started_at >= ?');
    params.push(req.query.from);
  }
  if (req.query.to) {
    filters.push('started_at <= ?');
    params.push(req.query.to);
  }
  const whereSql = filters.length ? 'WHERE ' + filters.join(' AND ') : '';
  try {
    const countRes = await db.query(
      `SELECT COUNT(*) AS total FROM cron_job_logs ${whereSql}`,
      params
    );
    const total = countRes[0].total;
    const offset = (page - 1) * pageSize;
    const rows = await db.query(
      `SELECT * FROM cron_job_logs ${whereSql} ORDER BY started_at DESC LIMIT ? OFFSET ?`,
      [...params, pageSize, offset]
    );
    res.json({ rows, total, page, pageSize });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

/**
 * Kill a specific cron job execution by log ID
 */
router.post('/cron-jobs/:jobId/logs/:logId/kill', async (req, res) => {
  const jobId = Number(req.params.jobId);
  const logId = Number(req.params.logId);
  const rec = runningTasks.get(logId);
  if (rec && rec.jobId === jobId) {
    try {
      rec.child.kill();
    } catch (killErr) {
      if (killErr.code !== 'ESRCH') {
        console.error('[CronScheduler] Failed to kill in-memory child', killErr);
        return res.status(500).json({ error: killErr.message });
      }
      console.warn(
        `[CronScheduler] In-memory kill ESRCH for job ${jobId}, log ${logId}`
      );
    }
    const finishTime = new Date();
    await db.query(
      'UPDATE cron_job_logs SET finished_at = ?, status = ? WHERE id = ?',
      [finishTime, 'killed', logId]
    );
    await db.query(
      'UPDATE cron_jobs SET last_run = ?, last_status = ? WHERE id = ?',
      [finishTime, 'killed', jobId]
    );
    runningTasks.delete(logId);
    if (runningJobs.has(jobId)) runningJobs.delete(jobId);
    return res.json({ success: true });
  }
  // Fallback: try killing by stored pid or just mark killed if no pid/ESRCH
  try {
    const rows = await db.query('SELECT pid FROM cron_job_logs WHERE id = ?', [logId]);
    const pid = rows.length && rows[0].pid;
    if (pid) {
      try {
        process.kill(pid);
      } catch (killErr) {
        if (killErr.code !== 'ESRCH') throw killErr;
        console.warn(
          `[CronScheduler] kill pid ${pid} returned ESRCH (process not found); marking log ${logId} as killed anyway`
        );
      }
    } else {
      console.warn(`[CronScheduler] No pid for log ${logId}; marking killed without kill attempt`);
    }
    const finishTime = new Date();
    await db.query(
      'UPDATE cron_job_logs SET finished_at = ?, status = ? WHERE id = ?',
      [finishTime, 'killed', logId]
    );
    await db.query(
      'UPDATE cron_jobs SET last_run = ?, last_status = ? WHERE id = ?',
      [finishTime, 'killed', jobId]
    );
    return res.json({ success: true });
  } catch (err) {
    console.error('[CronScheduler] Failed to kill log job by pid or update status', err);
    return res.status(500).json({ error: err.message });
  }
});

/**
 * Kill all running cron job executions for a given job ID
 */
router.post('/cron-jobs/:id/kill', async (req, res) => {
  const jobId = Number(req.params.id);
  let killed = false;
  // kill in-memory running tasks first
  for (const [logId, rec] of runningTasks) {
    if (rec.jobId === jobId) {
      rec.child.kill();
      killed = true;
    }
  }
  // fallback: kill by pid from db for any pending logs not yet in memory
  if (!killed) {
    try {
      const rows = await db.query(
        'SELECT id, pid FROM cron_job_logs WHERE cron_job_id = ? AND status = ?',
        [jobId, 'pending']
      );
      for (const r of rows) {
        if (r.pid) {
          try { process.kill(r.pid); killed = true; } catch {}
        }
      }
    } catch (e) {
      console.error('[CronScheduler] Failed to kill fallback pids', e);
    }
  }
  if (!killed) return res.status(400).json({ error: 'No running job to kill' });
  res.json({ success: true });
});

module.exports = router;
