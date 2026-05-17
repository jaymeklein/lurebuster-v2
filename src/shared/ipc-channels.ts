export const IPC = {
  ATTACK_START:       'attack:start',
  ATTACK_STOP:        'attack:stop',
  ATTACK_METRICS:     'attack:metrics',
  ATTACK_LOG:         'attack:log',

  TEMPLATE_LIST:      'template:list',
  TEMPLATE_SAVE:      'template:save',
  TEMPLATE_DELETE:    'template:delete',
  TEMPLATE_LOAD:      'template:load',

  SCRAPER_ANALYZE:    'scraper:analyze',

  AI_MAP_FIELDS:      'ai:map-fields',
  AI_SET_PROVIDER:    'ai:set-provider',
  AI_PROVIDER_STATUS: 'ai:provider-status',

  EVOLUTION_START:    'evolution:start',
  EVOLUTION_STOP:     'evolution:stop',
  EVOLUTION_UPDATE:   'evolution:update',

  PROXY_TEST:         'proxy:test',
  ATTACK_PROXY_DEAD:  'attack:proxy-dead',

  BROWSER_ATTACH:     'browser:attach-debugger',
  BROWSER_DETACH:     'browser:detach-debugger',
  BROWSER_SUBMISSION: 'browser:submission-captured',
  BROWSER_GET_COOKIES:'browser:get-cookies',
  BROWSER_GEN_FILL:   'browser:generate-fill-values',

  FAKER_LIST:         'faker:list',
} as const
