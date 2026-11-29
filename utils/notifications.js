const nodemailer = require('nodemailer');
const db = require('../db');

/**
 * Send a notification based on a template name.
 * @param {string} templateName - The name of the notification template.
 * @param {object} variables - Variables for template interpolation and recipients mapping.
 * @param {object} [options] - Optional overrides.
 * @param {string[]} [options.channels] - Channel names to use instead of template defaults.
 * @param {string[]} [options.recipients] - Recipient emails to use instead of template defaults.
 */
async function sendNotification(templateName, variables = {}, options = {}) {
  // Load template
  const tplRows = await db.query(
    'SELECT * FROM notification_templates WHERE name = ?',
    [templateName]
  );
  if (!tplRows.length) {
    throw new Error(`Notification template not found: ${templateName}`);
  }
  const tpl = tplRows[0];
  // Parse JSON fields
  const defaultChannels =
    typeof tpl.default_channels === 'string'
      ? JSON.parse(tpl.default_channels)
      : tpl.default_channels || [];
  const defaultRecipients =
    typeof tpl.default_recipients === 'string'
      ? JSON.parse(tpl.default_recipients)
      : tpl.default_recipients || [];
  const channels = Array.isArray(options.channels)
    ? options.channels
    : defaultChannels;
  // Determine recipients (map placeholders if any)
  const recipients = (Array.isArray(options.recipients)
    ? options.recipients
    : defaultRecipients
  )
    .map(r => {
      const m = /^\{(.+)\}$/.exec(r);
      return m && variables[m[1]] ? variables[m[1]] : r;
    })
    .filter(r => r);
  // Render function for subject and body
  const render = str =>
    (str || '').replace(/\{([^}]+)\}/g, (_, k) => (variables[k] != null ? variables[k] : ''));
  const subject = render(tpl.subject);
  const body = render(tpl.body);
  // Load channel configurations
  const chRows =
    channels.length &&
    (await db.query(
      'SELECT * FROM notification_channels WHERE name IN (?) AND is_active = 1',
      [channels]
    ));
  if (!chRows || !chRows.length) {
    throw new Error(`No active channels for notification: ${templateName}`);
  }
  // Send via each channel and log
  for (const ch of chRows) {
    let status = 'success';
    let errorMessage = null;
    try {
      const cfg =
        typeof ch.config === 'string' ? JSON.parse(ch.config) : ch.config;
      if (!cfg || cfg.type !== 'smtp') {
        throw new Error(`Unsupported channel type: ${ch.name}`);
      }
      const transporter = nodemailer.createTransport(cfg);
      await transporter.sendMail({
        from: cfg.from || cfg.user,
        to: recipients,
        subject,
        text: body,
      });
    } catch (err) {
      status = 'failure';
      errorMessage = err.message;
    }
    // Log notification
    await db.query(
      `INSERT INTO notification_log
         (notification_template_id, recipients, channel, sent_at, status, content, error_message)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
      [
        tpl.id,
        JSON.stringify(recipients),
        ch.name,
        new Date(),
        status,
        JSON.stringify({ subject, body, variables }),
        errorMessage,
      ]
    );
  }
}

module.exports = { sendNotification };