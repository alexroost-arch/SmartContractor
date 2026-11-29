/**
 * Cron Job Management Service
 * Handles scheduling, execution, and lifecycle management of cron jobs
 */

const cron = require('node-cron');
const { exec } = require('child_process');
const path = require('path');
const fs = require('fs');
const { AppError, ErrorService } = require('./ErrorService');

class CronService {
  constructor(db, config = {}) {
    this.db = db;
    this.runningJobs = new Set();
    this.scheduledTasks = new Map();
    this.runningTasks = new Map(); // Track running processes
    this.flagsDir = config.flagsDir || path.join(__dirname, '..', 'cron_enabled');

    // Ensure flags directory exists
    if (!fs.existsSync(this.flagsDir)) {
      fs.mkdirSync(this.flagsDir, { recursive: true });
    }
  }

  /**
   * Schedule a cron job based on its configuration
   */
  async scheduleJob(job) {
    try {
      // Validate cron rule
      if (!cron.validate(job.cron_rule)) {
        throw new AppError(`Invalid cron rule: ${job.cron_rule}`, 400, 'INVALID_CRON_RULE');
      }

      // Check if job should be scheduled
      if (!job.is_active) {
        console.log(`[CronService] Not scheduling job ${job.id}: global is_active=false`);
        return;
      }

      const flagFile = path.join(this.flagsDir, `${job.id}.enabled`);
      if (!fs.existsSync(flagFile)) {
        console.log(`[CronService] Not scheduling job ${job.id}: local flag missing (${flagFile})`);
        return;
      }

      // Stop existing task if running
      if (this.scheduledTasks.has(job.id)) {
        this.scheduledTasks.get(job.id).stop();
        this.scheduledTasks.delete(job.id);
      }

      // Create new scheduled task
      const task = cron.schedule(job.cron_rule, () => {
        this.executeJob(job).catch(error => {
          console.error(`[CronService] Error executing job ${job.id}:`, error);
        });
      });

      this.scheduledTasks.set(job.id, task);
      console.log(`[CronService] Scheduled job ${job.id} with rule: ${job.cron_rule}`);

    } catch (error) {
      console.error(`[CronService] Failed to schedule job ${job.id}:`, error);
      throw AppError(`Failed to schedule job: ${error.message}`, 500, 'SCHEDULE_JOB_ERROR');
    }
  }

  /**
   * Execute a cron job
   */
  async executeJob(job) {
    const startTime = new Date();
    let logId;

    try {
      // Check for overlap prevention
      if (job.prevent_overlap && this.runningJobs.has(job.id)) {
        console.log(`[CronService] Skipping job ${job.id}: previous run still in progress`);
        return;
      }

      // Add to running jobs set
      if (job.prevent_overlap) {
        this.runningJobs.add(job.id);
      }

      // Create log entry
      const result = await this.db.query(
        'INSERT INTO cron_job_logs (cron_job_id, started_at, status) VALUES (?, ?, ?)',
        [job.id, startTime, 'pending']
      );
      logId = result.insertId;

      // Update job status
      await this.db.query(
        'UPDATE cron_jobs SET last_run = ?, last_status = ? WHERE id = ?',
        [startTime, 'pending', job.id]
      );

      console.log(`[CronService] Starting execution of job ${job.id}`);

      // Execute the job
      await this.runJobCommand(job, logId);

    } catch (error) {
      console.error(`[CronService] Failed to execute job ${job.id}:`, error);

      await this.updateJobLog(logId, {
        status: 'error',
        error: error.message
      });

      await this.updateJobStatus(job.id, 'error');

      if (job.prevent_overlap) {
        this.runningJobs.delete(job.id);
      }
      this.runningTasks.delete(logId);
    }
  }

  /**
   * Run the actual job command
   */
  async runJobCommand(job, logId) {
    return new Promise((resolve, reject) => {
      try {
        // Parse and validate parameters
        const params = this.parseJobParams(job.params);
        const command = this.buildCommand(job.script, params);

        console.log(`[CronService] Executing job ${job.id}: ${command}`);

        const child = exec(command, { shell: true }, async (error, stdout, stderr) => {
          const finishTime = new Date();
          const result = {
            finishedAt: finishTime,
            status: error ? (error.signal ? 'killed' : 'error') : 'success',
            output: stdout,
            error: error ? error.message : stderr
          };

          try {
            await this.updateJobLog(logId, result);
            await this.updateJobStatus(job.id, result.status);

            console.log(`[CronService] Job ${job.id} completed with status: ${result.status}`);

            if (job.prevent_overlap) {
              this.runningJobs.delete(job.id);
            }
            this.runningTasks.delete(logId);

            resolve(result);
          } catch (updateError) {
            console.error(`[CronService] Failed to update job status:`, updateError);
            reject(updateError);
          }
        });

        // Store running task reference
        this.runningTasks.set(logId, {
          jobId: job.id,
          child: child,
          startTime: new Date()
        });

        // Update log with process ID (async in callback)
        this.db.query('UPDATE cron_job_logs SET pid = ? WHERE id = ?', [child.pid, logId])
          .catch(dbError => {
            console.error('[CronService] Failed to update log with PID:', dbError);
          });

      } catch (error) {
        reject(new AppError(`Failed to run command: ${error.message}`, 500, 'COMMAND_ERROR'));
      }
    });
  }

  /**
   * Parse job parameters from JSON string or object
   */
  parseJobParams(params) {
    if (typeof params === 'string') {
      try {
        params = JSON.parse(params);
      } catch (error) {
        console.warn('[CronService] Invalid JSON in params, using empty array');
        params = [];
      }
    }

    if (!Array.isArray(params)) {
      params = [];
    }

    return params;
  }

  /**
   * Build command string from script and parameters
   */
  buildCommand(script, params) {
    const paramParts = params.map(param =>
      param.type === 'pair' ? `${param.key}:${param.value}` : param.value
    );

    return [script, ...paramParts].join(' ');
  }

  /**
   * Update job log entry
   */
  async updateJobLog(logId, data) {
    await this.db.query(
      'UPDATE cron_job_logs SET finished_at = ?, status = ?, output = ?, error = ? WHERE id = ?',
      [data.finishedAt, data.status, data.output, data.error, logId]
    );
  }

  /**
   * Update job status
   */
  async updateJobStatus(jobId, status) {
    await this.db.query(
      'UPDATE cron_jobs SET last_run = ?, last_status = ? WHERE id = ?',
      [new Date(), status, jobId]
    );
  }

  /**
   * Get all active cron jobs from database
   */
  async loadActiveJobs() {
    try {
      const jobs = await this.db.query('SELECT * FROM cron_jobs WHERE is_active = 1');

      for (const job of jobs) {
        try {
          // Ensure params is a valid array
          if (typeof job.params === 'string') {
            try {
              job.params = JSON.parse(job.params);
            } catch {
              job.params = [];
            }
          }
          if (!Array.isArray(job.params)) {
            job.params = [];
          }

          await this.scheduleJob(job);
        } catch (error) {
          console.error(`[CronService] Failed to load job ${job.id}:`, error);
        }
      }

      console.log(`[CronService] Loaded ${jobs.length} active cron jobs`);
    } catch (error) {
      console.error('[CronService] Failed to load cron jobs:', error);
      throw new AppError('Failed to load cron jobs', 500, 'LOAD_JOBS_ERROR');
    }
  }

  /**
   * Stop all running jobs (for graceful shutdown)
   */
  async stopAllJobs() {
    console.log('[CronService] Stopping all scheduled jobs...');

    // Stop scheduled tasks
    for (const [jobId, task] of this.scheduledTasks) {
      task.stop();
      console.log(`[CronService] Stopped scheduled task for job ${jobId}`);
    }
    this.scheduledTasks.clear();

    // Kill running processes
    for (const [logId, taskInfo] of this.runningTasks) {
      if (taskInfo.child && !taskInfo.child.killed) {
        taskInfo.child.kill();
        console.log(`[CronService] Killed running process for job ${taskInfo.jobId} (log ${logId})`);
      }
    }
    this.runningTasks.clear();
    this.runningJobs.clear();

    console.log('[CronService] All jobs stopped');
  }

  /**
   * Get status of all jobs
   */
  getStatus() {
    return {
      scheduledTasks: this.scheduledTasks.size,
      runningJobs: this.runningJobs.size,
      runningProcesses: this.runningTasks.size,
      jobIds: Array.from(this.runningJobs)
    };
  }
}

module.exports = CronService;
