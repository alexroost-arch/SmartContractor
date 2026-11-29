/**
 * Registry of application pages (menus) and their available actions for permission management.
 */
module.exports = {
  pages: [
    // Notifications
    { key: 'notification-templates', name: 'Notification Templates', menu: 'Notifications', route: '/notifications/templates' },
    { key: 'notification-channels',  name: 'Notification Channels',  menu: 'Notifications', route: '/notifications/channels' },
    { key: 'notification-logs',      name: 'Notification Logs',      menu: 'Notifications', route: '/notifications/logs' },

    // SmartContractor
    { key: 'sm', name: 'Töölaud', menu: 'SM', route: '/sm' },
    { key: 'sm-objects', name: 'Objektid', menu: 'SM', route: '/sm/objects' },
    { key: 'sm-tenders', name: 'Hanked', menu: 'SM', route: '/sm/tenders' },
    { key: 'sm-tender-planner', name: 'Hanke planeerija', menu: 'SM', route: '/sm/tenders/planner' },
    { key: 'sm-contracts', name: 'Lepingud', menu: 'SM', route: '/sm/contracts' },
    { key: 'sm-standard-systems', name: 'Standardsüsteemid', menu: 'SM', route: '/sm/standard-systems' },
    { key: 'sm-standard-activities', name: 'Standardtegevused', menu: 'SM', route: '/sm/standard-activities' },
    { key: 'sm-standard-links', name: 'Standardseosed', menu: 'SM', route: '/sm/standard-links' },
    { key: 'sm-evs', name: 'EVS 807 koodid (alias)', menu: 'SM', route: '/sm/evs' },

    // Administration
    { key: 'accounts',    name: 'Accounts',         menu: 'Admin',        route: '/accounts' },
    { key: 'audit-logs',  name: 'Audit Logs',       menu: 'Admin',        route: '/audit-logs' },
    { key: 'roles',       name: 'Roles Management', menu: 'Admin',        route: '/roles' },
    { key: 'cron-jobs',   name: 'Cron Jobs',        menu: 'Admin',        route: '/cron-jobs' },
    { key: 'settings',    name: 'Settings',         menu: 'Admin',        route: '/settings' },

    // Account (static in navbar)
    { key: 'my-settings',  name: 'Settings',      menu: 'Account',      route: '/settings/my' },

  ],
  actions: {
    customers: [],
    accounts: [
      { key: 'accounts.create', name: 'Create Account' },
      { key: 'accounts.update', name: 'Edit Account' },
      { key: 'accounts.delete', name: 'Delete Account' }
    ],
    'notification-templates': [
      { key: 'notification-templates.create', name: 'Create Template' },
      { key: 'notification-templates.update', name: 'Edit Template' },
      { key: 'notification-templates.delete', name: 'Delete Template' }
    ],
    'notification-channels': [
      { key: 'notification-channels.create', name: 'Create Channel' },
      { key: 'notification-channels.update', name: 'Edit Channel' },
      { key: 'notification-channels.delete', name: 'Delete Channel' }
    ],
    'notification-logs': [],
    roles: [
      { key: 'roles.create', name: 'Create Role' },
      { key: 'roles.update', name: 'Edit Role' },
      { key: 'roles.delete', name: 'Delete Role' },
      { key: 'roles.permissions.update', name: 'Update Role Permissions' }
    ],
    'notification-placeholders': [],
    'import-products': [
      { key: 'import-products.create', name: 'Import Products' }
    ],
    'import-product-logs': [],
    // Sync logs delete actions moved from Search to Logs page
    logs: [
      { key: 'logs.deleteAll', name: 'Delete All' },
      { key: 'logs.delete',    name: 'Delete Selected' }
    ],
    'cron-jobs': [
      { key: 'cron-jobs.create', name: 'Create Cron Job' },
      { key: 'cron-jobs.update', name: 'Edit Cron Job' },
      { key: 'cron-jobs.delete', name: 'Delete Cron Job' },
      { key: 'cron-jobs.run',    name: 'Run Cron Job' }
    ],
    settings: [
      { key: 'settings.create', name: 'Create Setting' },
      { key: 'settings.update', name: 'Edit Setting' },
      { key: 'settings.delete', name: 'Delete Setting' }
    ],
    'audit-logs': [],
    sm: [],
    'sm-objects': [],
    'sm-tenders': [],
    'sm-tender-planner': [],
    'sm-contracts': [],
    'sm-standard-systems': [],
    'sm-standard-activities': [],
    'sm-standard-links': [],
    'sm-evs': [],
  }
};

// Add default "view" action for each page key to manage view permissions
const registry = module.exports;
registry.pages.forEach(page => {
  const key = page.key;
  const acts = registry.actions[key] || (registry.actions[key] = []);
  if (!acts.find(a => a.key === `${key}.view`)) {
    acts.unshift({ key: `${key}.view`, name: 'View' });
  }
});