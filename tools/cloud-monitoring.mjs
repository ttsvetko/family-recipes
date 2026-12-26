// Print configuration for review. This tool cannot change billing or alert policies.
const [currency, channel, amount] = process.argv.slice(2);
if (
  !/^[1-9][0-9]*(\.[0-9]{1,2})?$/.test(amount ?? '') ||
  !/^[A-Z]{3}$/.test(currency ?? '') ||
  !/^projects\/[\w-]+\/notificationChannels\/\d+$/.test(channel ?? '')
) {
  throw Error('Expected ISO currency and a Cloud Monitoring channel resource name and amount');
}
const projects = ['projects/13942649473', 'projects/915824296357'];
const budget = {
  displayName: 'Family Recipes · production + dev',
  budgetFilter: { projects, calendarPeriod: 'MONTH' },
  amount: { specifiedAmount: { currencyCode: currency, units: amount.split('.')[0], nanos: Number((amount.split('.')[1] ?? '').padEnd(9,'0')) } },
  thresholdRules: [0.5, 0.8, 1].map((thresholdPercent) => ({
    thresholdPercent,
    spendBasis: 'CURRENT_SPEND',
  })),
  notificationsRule: { monitoringNotificationChannels: [channel], disableDefaultIamRecipients: false },
};
const policy = {
  displayName: 'Family Recipes · backup and function failures',
  combiner: 'OR',
  conditions: [
    {
      displayName: 'Failed function or stale backup',
      conditionMatchedLog: {
        filter:
          'resource.type="cloud_run_revision" AND severity>=ERROR AND resource.labels.service_name=~"^(dailybackup|checkbackups|managebackups)$"',
      },
    },
  ],
  notificationChannels: [channel],
  alertStrategy: { notificationRateLimit: { period: '3600s' }, autoClose: '86400s' },
};
console.log(JSON.stringify({ budget, policy }, null, 2));
