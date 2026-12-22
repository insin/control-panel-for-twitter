import { createFeatureSearchController } from './shared/feature-search-controller.js'
import { detectBrowser, resolveOptionsStyle } from './shared/options-theme.js'
import { get, set, setSettings } from './shared/settings.js'
import { isObject } from './shared/settings-schema.js'
import { createSettingsTransferController } from './shared/settings-transfer-controller.js'

import { DEFAULT_SETTINGS } from './default-settings.js'
import { settingsTransfer } from './schemas.js'

import './shared/options-components.js'

const $body = document.body
document.getElementById('version').textContent = `v${chrome.runtime.getManifest().version}`
const isBrowserAction = $body.classList.contains('browserAction')

//#region Theme hooks
const browser = detectBrowser()
/** @type {import('./shared/options-theme').OptionsStyle} */
let theme = browser
$body.classList.add(`browser-${browser}`, theme)

function updateOptionsStyle() {
  const next = resolveOptionsStyle(config.optionsStyle, browser)
  if (next == theme) return
  $body.classList.remove(theme)
  theme = next
  $body.classList.add(theme)
}
//#endregion

//#region Localisation
// Only switch to RTL for locales we have translations for, otherwise an RTL
// browser UI language would get RTL layout with English fallback text.
if (/^ar\b/.test(chrome.i18n.getUILanguage())) {
  document.documentElement.lang = 'ar'
  document.documentElement.dir = 'rtl'
}
document.title = chrome.i18n.getMessage('extensionName')

//#region Ids
for (const translationId of [
  'advancedOptions',
  'appearanceOptions',
  'backupAndRestoreOptions',
  'developerOptions',
  'features',
  'featuresDisabledInfo',
  'hideNavigationItemsOptions',
  'homeTimelineOptions',
  'mediaOptions',
  'needMoreRoom',
  'openInTabLink',
  'otherPagesOptions',
  'reduceEngagementOptions',
  'settings',
  'sidebar',
  'sortRepliesInfo',
  'timelineContentOptions',
  'tweetActionsOptions',
  'tweetPageOptions',
  'xFeaturesOptions',
]) {
  const $el = document.getElementById(translationId)
  if ($el) {
    $el.textContent = chrome.i18n.getMessage(translationId)
  } else {
    console.warn('could not find element for translationId', translationId)
  }
}
//#endregion

//#region Classes
for (const translationClass of ['saveAndApply']) {
  const translation = chrome.i18n.getMessage(translationClass)
  for (const $el of document.querySelectorAll(`.${translationClass}`)) {
    $el.textContent = translation
  }
}
//#endregion

//#region Option values
for (const amount of [1_000, 10_000, 100_000, 1_000_000]) {
  document.querySelector(`option[value="${amount}"]`).textContent = formatFollowerCount(amount)
}
//#endregion

for (const id of ['featureSearchToggle', 'featureSearchInput']) {
  document.getElementById(id).setAttribute('aria-label', chrome.i18n.getMessage('searchFeatures'))
}
document.getElementById('featureSearchToggle').title = chrome.i18n.getMessage('searchFeatures')
document
  .getElementById('enabledToggle')
  .setAttribute('aria-label', chrome.i18n.getMessage('extensionName'))
document
  .getElementById('featureSearchInput')
  .setAttribute('placeholder', chrome.i18n.getMessage('searchFeatures'))
document
  .getElementById('featureSearchClear')
  .setAttribute('aria-label', chrome.i18n.getMessage('clearFeatureSearch'))
document.getElementById('featureSearchEmpty').textContent =
  chrome.i18n.getMessage('noMatchingFeatures')
//#endregion

/**
 * Internal options which map directly to a form element.
 * @type {import('./types').StoredConfigKey[]}
 */
const INTERNAL_CONFIG_FORM_KEYS = [
  'debug',
  'debugLogGetElementStats',
  'debugLogTimelineStats',
  'optionsStyle',
]
/** @type {Set<string>} */
const INTERNAL_CONFIG_FORM_KEYSET = new Set(INTERNAL_CONFIG_FORM_KEYS)

//#region Default config
/** @type {import("./types").StoredConfig} */
const defaultConfig = {
  collapsedGroups: ['advanced', 'developer'],
  debug: false,
  debugLogGetElementStats: false,
  debugLogTimelineStats: false,
  enabled: true,
  optionsStyle: 'automatic',
  tab: 'features',
  // Default based on the platform if the oage script hasn't run yet
  lastLayout: /(Android|iP(ad|hone))/.test(navigator.userAgent) ? 'mobile' : 'desktop',
  lastSiteVersion: 'rweb',
}
//#endregion

//#region Config & variables
/** @type {import("./types").StoredConfig} */
let config

/** @type {import('./types').PageContext | null} */
let activeTabContext = null
let activeTabContextRequest = 0
let activeTabId = null

/**
 * Checkbox group configuration for the layout being used (mobile or desktop).
 * @type {Map<string, string[]>}
 */
let checkboxGroups

// Page elements
const $collapsibleLabels = document.querySelectorAll(
  'section.labelled.collapsible > label[data-collapse-id]',
)
const $customCss = /** @type {HTMLTextAreaElement} */ (document.querySelector('textarea#customCss'))
const $enabledLabel = document.querySelector('#enabled')
const $enabledToggle = document.getElementById('enabledToggle')
const $exportSettingsButton = document.querySelector('button#exportSettings')
const $fileInput = /** @type {HTMLInputElement} */ (document.querySelector('input[type="file"]'))
const $form = document.querySelector('form')
const $hideQuotesFrom = /** @type {HTMLDivElement} */ (document.querySelector('#hideQuotesFrom'))
const $hideQuotesFromCount = /** @type {HTMLElement} */ (
  document.querySelector('#hideQuotesFromCount')
)
const $hideQuotesFromDetails = /** @type {HTMLDetailsElement} */ (
  document.querySelector('details#hideQuotesFromDetails')
)
const $importMessages = /** @type {HTMLElement} */ (document.querySelector('#importMessages'))
const $importSettingsButton = /** @type {HTMLButtonElement} */ (
  document.querySelector('button#importSettings')
)
const $mutedQuotes = /** @type {HTMLDivElement} */ (document.querySelector('#mutedQuotes'))
const $mutedQuotesCount = /** @type {HTMLElement} */ (document.querySelector('#mutedQuotesCount'))
const $mutedQuotesDetails = /** @type {HTMLDetailsElement} */ (
  document.querySelector('details#mutedQuotesDetails')
)
const $panels = /** @type {NodeListOf<HTMLElement>} */ (document.querySelectorAll('.panel'))
const $saveCustomCssButton = document.querySelector('button#saveCustomCss')
const $showPremiumReplyFollowersCount = /** @type {HTMLElement} */ (
  document.querySelector('#showPremiumReplyFollowersCount')
)
const $featurePanel = document.querySelector('.panel[data-tab="features"]')
const $featureSearchToggle = document.getElementById('featureSearchToggle')
const $featureSearchRow = document.getElementById('featureSearchRow')
const $featureSearchInput = /** @type {HTMLInputElement} */ (
  document.getElementById('featureSearchInput')
)
const $featureSearchClear = document.getElementById('featureSearchClear')
const $featureSearchEmpty = document.getElementById('featureSearchEmpty')
const $tablist = /** @type {HTMLElement} */ (document.querySelector('.tabs'))
const $tabs = Array.from($tablist.querySelectorAll('button'))
//#endregion

//#region Feature search
const featureSearchController = createFeatureSearchController({
  panel: $featurePanel,
  input: $featureSearchInput,
  row: $featureSearchRow,
  toggle: $featureSearchToggle,
  clear: $featureSearchClear,
  empty: $featureSearchEmpty,
  normalizeTerms: (text) =>
    text
      .replace(/\b(?:reposts?|retweets?)\b/g, 'retweet')
      .replace(/\b(?:posts?|tweets?)\b/g, 'tweet'),
  onOpen: () => {
    if (config.tab != 'features') selectOptionsTab('features')
  },
  onFilteringChange: updateCollapsedOptionGroupsDisplay,
})
//#endregion

//#region Settings transfer
const settingsTransferController = createSettingsTransferController({
  transfer: settingsTransfer,
  filenamePrefix: 'control-panel-for-twitter',
  browser,
  isBrowserAction,
  importButton: $importSettingsButton,
  exportButton: $exportSettingsButton,
  fileInput: $fileInput,
  onImportResult: renderSettingsImportResult,
  onExportError: () => {
    const message = document.getElementById('exportMessages')
    message.textContent = chrome.i18n.getMessage('settingsExportFailed')
    message.classList.add('text-error')
  },
})
if (settingsTransferController.importRequiresTab) {
  $importSettingsButton.textContent = chrome.i18n.getMessage('openOptionsPage')
  $importMessages.textContent = chrome.i18n.getMessage('optionsPageImportSettingsNote')
}
if (settingsTransferController.exportRequiresTab) {
  $exportSettingsButton.textContent = chrome.i18n.getMessage('openOptionsPage')
  document.getElementById('exportMessages').textContent = chrome.i18n.getMessage(
    'optionsPageExportSettingsNote',
  )
}
//#endregion

//#region Utility functions
function autoResize($textarea) {
  if (!$textarea.offsetParent) return
  if (!$textarea.hasAttribute('data-border-height')) {
    const { borderBottomWidth, borderTopWidth } = getComputedStyle($textarea)
    $textarea.setAttribute(
      'data-border-height',
      parseFloat(borderBottomWidth) + parseFloat(borderTopWidth),
    )
  }
  $textarea.style.height = 'auto'
  $textarea.style.height =
    Math.ceil($textarea.scrollHeight) +
    parseFloat($textarea.getAttribute('data-border-height')) +
    'px'
}

function formatFollowerCount(num) {
  const numFormat = Intl.NumberFormat(undefined, {
    notation: 'compact',
    compactDisplay: num < 1_000_000 ? 'short' : 'long',
  })
  return numFormat.format(num)
}

/**
 * @param {keyof HTMLElementTagNameMap} tagName
 * @param {({[key: string]: any} | null)?} attributes
 * @param {...any} children
 * @returns {HTMLElement}
 */
function h(tagName, attributes, ...children) {
  const $el = document.createElement(tagName)

  if (attributes) {
    for (const [prop, value] of Object.entries(attributes)) {
      if (value == null) continue
      if (prop.startsWith('on') && typeof value == 'function') {
        $el.addEventListener(prop.slice(2).toLowerCase(), value)
        continue
      }
      if (prop == 'class') {
        $el.className = Array.isArray(value) ? value.join(' ') : value
        continue
      }
      if (prop == 'style') {
        if (!isObject(value)) continue
        for (const [name, styleValue] of Object.entries(value)) {
          if (styleValue == null) continue
          if (name.startsWith('--')) {
            $el.style.setProperty(name, String(styleValue))
          } else {
            $el.style[name] = styleValue
          }
        }
        continue
      }
      $el[prop] = value
    }
  }

  for (const child of children.flat()) {
    if (child == null || child === false) continue
    if (child instanceof Node) {
      $el.appendChild(child)
    } else {
      $el.insertAdjacentText('beforeend', String(child))
    }
  }

  return $el
}

//#endregion

//#region Options page functions
/** Use the popup's active tab when available */
async function refreshActiveTabContext() {
  if (!isBrowserAction) return
  const request = ++activeTabContextRequest
  const context = await new Promise((resolve) => {
    // A loading/discarded/unresponsive tab must not hold up the popup
    const timer = setTimeout(() => resolve(null), 500)
    function finish(value) {
      clearTimeout(timer)
      resolve(value)
    }
    try {
      chrome.tabs.query({ active: true, currentWindow: true }, ([tab]) => {
        if (chrome.runtime.lastError || tab?.id == null) return finish(null)
        if (request != activeTabContextRequest) return finish(null)
        activeTabId = tab.id
        try {
          chrome.tabs.sendMessage(
            tab.id,
            { type: 'cpft:get-page-context' },
            { frameId: 0 },
            (value) => {
              if (chrome.runtime.lastError || !['rweb', 'xweb'].includes(value?.siteVersion)) {
                return finish(null)
              }
              finish({
                siteVersion: value.siteVersion,
                ...(['desktop', 'mobile'].includes(value.layout) && { layout: value.layout }),
              })
            },
          )
        } catch {
          finish(null)
        }
      })
    } catch {
      finish(null)
    }
  })
  if (request != activeTabContextRequest) return
  activeTabContext = context
  if (config) applyConfig()
}

function watchActiveTabContext() {
  if (!isBrowserAction) return
  chrome.tabs.onActivated?.addListener(() => {
    void refreshActiveTabContext()
  })
  chrome.tabs.onUpdated?.addListener((tabId, change) => {
    if (tabId == activeTabId && change.status) void refreshActiveTabContext()
  })
}

/**
 * Update the options page to match the current config.
 */
function applyConfig() {
  const layout = activeTabContext?.layout || config.lastLayout
  $body.classList.toggle('mobile', layout == 'mobile')
  $body.classList.toggle('desktop', layout == 'desktop')
  const siteVersion = activeTabContext?.siteVersion || config.lastSiteVersion || 'rweb'
  $body.classList.toggle('rweb', siteVersion == 'rweb')
  $body.classList.toggle('xweb', siteVersion == 'xweb')
  checkboxGroups = new Map(
    Object.entries({
      hideAllMetrics: [
        'hideBookmarkMetrics',
        'hideFollowingMetrics',
        'hideLikeMetrics',
        'hideReplyMetrics',
        'hideRetweetMetrics',
        'hideQuoteTweetMetrics',
        'hideProfileHeaderMetrics',
      ],
    }),
  )
  updateFormControls()
  updateCheckboxGroups()
  updateDisplay()
}

/** @param {import('./shared/types').SettingsImportResult | null} result */
function renderSettingsImportResult(result) {
  if (!result) {
    $importMessages.replaceChildren()
    return
  }
  const messages = result.issues.map(({ code, detail }) => chrome.i18n.getMessage(code, detail))
  $importMessages.replaceChildren(
    h(
      'span',
      { class: 'whitespace-pre-line' },
      h(
        'span',
        { class: ['font-bold', result.success ? 'text-success' : 'text-error'] },
        chrome.i18n.getMessage(result.success ? 'settingsImported' : 'settingsNotImported'),
      ),
      messages.length > 0 && [
        '\n\n',
        h(
          'span',
          { class: result.success ? 'text-secondary' : 'text-error' },
          messages.join('\n\n'),
        ),
      ],
    ),
  )
}

function onFormChanged(/** @type {Event} */ e) {
  if (
    e.target instanceof HTMLTextAreaElement ||
    (e.target instanceof HTMLInputElement && ['file', 'text', 'search'].includes(e.target.type))
  )
    return

  /** @type {Partial<import("./types").StoredConfig>} */
  const changedConfig = {}
  /** @type {Partial<import("./types").UserSettings>} */
  const changedSettings = {}

  // Handle input
  const $el = /** @type {HTMLInputElement} */ (e.target)
  if (INTERNAL_CONFIG_FORM_KEYSET.has($el.name)) {
    config[$el.name] = changedConfig[$el.name] = $el.type == 'checkbox' ? $el.checked : $el.value
  } else if ($el.type == 'checkbox') {
    // Checkbox group toggle
    if (checkboxGroups.has($el.name)) {
      checkboxGroups.get($el.name).forEach((checkboxName) => {
        config.settings[checkboxName] = changedSettings[checkboxName] = $el.checked
        updateFormControl($form.elements[checkboxName], $el.checked)
      })
      $el.indeterminate = false
    }
    // Individual checkbox toggle
    else {
      config.settings[$el.name] = changedSettings[$el.name] = $el.checked
      updateCheckboxGroups()
    }
  } else {
    config.settings[$el.name] = changedSettings[$el.name] = $el.value
  }

  // Apply other settings changes based on input
  // Pick Chat when Notifications is fully hidden
  if (
    changedSettings.hideNotifications == 'hide' &&
    config.settings.disabledHomeTimelineRedirect == 'notifications'
  ) {
    const key = 'disabledHomeTimelineRedirect'
    $form.elements[key].value = config.settings[key] = changedSettings[key] = 'messages'
  }

  updateDisplay()
  if (Object.keys(changedSettings).length > 0) {
    changedConfig.settings = changedSettings
  }
  storeConfigChanges(changedConfig)
}

/**
 * Listen for storage changes while the options page is open and update its
 * controls to reflect them. We only store settings the user has interacted
 * with.
 * @param {{[key: string]: chrome.storage.StorageChange}} storageChanges
 */
function onStorageChanged(storageChanges) {
  const changes = Object.fromEntries(
    Object.entries(storageChanges).map(([key, { newValue }]) => [key, newValue]),
  )
  const { settings: settingsChanges, ...configChanges } = changes
  Object.assign(config, configChanges)
  if (Object.hasOwn(storageChanges, 'settings')) {
    config.settings = {
      ...DEFAULT_SETTINGS,
      .../** @type {Partial<import('./types').UserSettings>} */ (settingsChanges),
    }
  }
  applyConfig()
  if (
    Object.hasOwn(storageChanges, 'lastLayout') ||
    Object.hasOwn(storageChanges, 'lastSiteVersion')
  ) {
    void refreshActiveTabContext()
  }
}

function onToggleEnabled() {
  config.enabled = !config.enabled
  storeConfigChanges({ enabled: config.enabled })
  updateDisplay()
}

/** @param {import('./types').StoredConfig['tab']} tab */
function selectOptionsTab(tab) {
  config.tab = tab
  storeConfigChanges({ tab })
  window.scrollTo({ top: 0 })
  updateDisplay()
}

function onTabClick(e) {
  // Start the segmented indicator animation only after interaction
  $tablist.classList.add('animate')
  selectOptionsTab(e.currentTarget.getAttribute('data-tab'))
}

function onTabKeyDown(e) {
  if (!['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(e.key)) return
  const tabs = $tabs.filter(($tab) => getComputedStyle($tab).display != 'none')
  const current = tabs.indexOf(e.currentTarget)
  const direction = getComputedStyle($tablist).direction == 'rtl' ? -1 : 1
  let next = current + (e.key == 'ArrowRight' ? direction : -direction)
  if (e.key == 'Home') next = 0
  else if (e.key == 'End') next = tabs.length - 1
  const $next = tabs[(next + tabs.length) % tabs.length]
  e.preventDefault()
  $next.click()
  $next.focus()
}

function onToggleCollapse(e) {
  if (theme == 'ios' || featureSearchController.isFiltering) return
  const collapsedGroups = config.collapsedGroups.slice()
  const collapseId = e.currentTarget.getAttribute('data-collapse-id')
  const index = collapsedGroups.indexOf(collapseId)
  if (index == -1) {
    collapsedGroups.push(collapseId)
  } else {
    collapsedGroups.splice(index, 1)
  }
  config.collapsedGroups = collapsedGroups
  storeConfigChanges({ collapsedGroups })
  updateDisplay()
}

function saveCustomCss() {
  const customCss = /** @type {HTMLTextAreaElement} */ ($form.elements.namedItem('customCss')).value
  if (config.settings.customCss == customCss) return
  config.settings.customCss = customCss
  storeConfigChanges({ settings: { customCss } })
}

function openCustomCssInTab(e) {
  e.preventDefault()
  chrome.tabs.create(
    { url: chrome.runtime.getURL('options.html#customCssSection'), active: true },
    () => window.close(),
  )
}

function focusCustomCss() {
  config.tab = 'features'
  config.collapsedGroups = config.collapsedGroups.filter((id) => id != 'advanced')
  updateDisplay()
  autoResize($customCss)
  $customCss.scrollIntoView({ block: 'center' })
  $customCss.focus({ preventScroll: true })
}

function shouldDisplayHideQuotesFrom() {
  return config.settings.mutableQuoteTweets && config.settings.hideQuotesFrom.length > 0
}

function shouldDisplayMutedQuotes() {
  return config.settings.mutableQuoteTweets && config.settings.mutedQuotes.length > 0
}

/**
 * @param {Partial<import("./types").StoredConfig>} changes
 */
async function storeConfigChanges(changes) {
  /** @type {Partial<import("./types").StoredConfig>} */
  const internalConfig = {}
  for (const key of Object.keys(defaultConfig)) {
    if (Object.hasOwn(changes, key)) {
      internalConfig[key] = changes[key]
    }
  }

  chrome.storage.onChanged.removeListener(onStorageChanged)
  try {
    if (changes.settings && Object.keys(changes.settings).length > 0) {
      await setSettings(changes.settings)
    }
    if (Object.keys(internalConfig).length > 0) {
      await set(internalConfig)
    }
  } catch (e) {
    console.error('[options] error storing config change', e)
  } finally {
    chrome.storage.onChanged.addListener(onStorageChanged)
  }
}

function updateCheckboxGroups() {
  for (const [group, checkboxNames] of checkboxGroups.entries()) {
    const checkedCount = checkboxNames.filter((name) => config.settings[name]).length
    $form.elements[group].checked = checkedCount == checkboxNames.length
    $form.elements[group].indeterminate = checkedCount > 0 && checkedCount < checkboxNames.length
  }
}

function updateCollapsedOptionGroupsDisplay() {
  for (const $label of $collapsibleLabels) {
    $label.parentElement.classList.toggle(
      'collapsed',
      !(featureSearchController.isFiltering && $featurePanel.contains($label)) &&
        config.collapsedGroups.includes($label.getAttribute('data-collapse-id')),
    )
  }
}

function updateDisplay() {
  updateOptionsStyle()
  $body.classList.toggle('debugging', config.debug)
  $body.classList.toggle('defaultingFollowingToRecent', config.settings.defaultFollowingToRecent)
  $body.classList.toggle('defaultingToFollowing', config.settings.defaultToFollowing)
  $body.classList.toggle('disabled', !config.enabled)
  $enabledLabel.textContent = chrome.i18n.getMessage(config.enabled ? 'enabled' : 'disabled')
  $enabledToggle.setAttribute('aria-pressed', String(config.enabled))
  $enabledToggle.title = `${chrome.i18n.getMessage('extensionName')}: ${$enabledLabel.textContent}`
  $body.classList.toggle('disabledHomeTimeline', config.settings.disableHomeTimeline)
  $body.classList.toggle('fullWidthContent', config.settings.fullWidthContent)
  $body.classList.toggle('hidingBookmarkButton', config.settings.hideBookmarkButton)
  $body.classList.toggle('hidingExploreNav', config.settings.hideExploreNav)
  $body.classList.toggle('hidingMetrics', config.settings.hideMetrics)
  $body.classList.toggle('hidingNotifications', config.settings.hideNotifications == 'hide')
  $body.classList.toggle('hidingPremiumReplies', config.settings.hidePremiumReplies)
  $body.classList.toggle('hidingQuotesFrom', shouldDisplayHideQuotesFrom())
  $body.classList.toggle(
    'hidingSuggestedFollows',
    config.settings.hideSidebarContent || config.settings.hideSuggestedFollows,
  )
  $body.classList.toggle('mutingQuotes', shouldDisplayMutedQuotes())
  $body.classList.toggle(
    'showingBlueReplyFollowersCount',
    config.settings.showPremiumReplyFollowersCount,
  )
  $body.classList.toggle('showingSidebarContent', !config.settings.hideSidebarContent)
  $body.classList.toggle('sortingRepliesByLikes', config.settings.sortReplies == 'liked')
  $body.classList.toggle('restoringTwitterBranding', config.settings.revertXBranding)
  $body.classList.toggle('uninvertedFollowButtons', config.settings.uninvertFollowButtons)
  const $sensitiveContentInfo = document.getElementById('unblurSensitiveContentInfo')
  $sensitiveContentInfo.classList.add('xweb')
  $sensitiveContentInfo.textContent = chrome.i18n.getMessage('refreshRequired')
  $showPremiumReplyFollowersCount.textContent = chrome.i18n.getMessage(
    'showPremiumReplyFollowersCount',
    formatFollowerCount(Number(config.settings.showPremiumReplyFollowersCountAmount)),
  )
  updateCollapsedOptionGroupsDisplay()
  updateHideQuotesFromDisplay()
  updateMutedQuotesDisplay()
  updateTabsDisplay()
  featureSearchController.update()
}

function updateHideQuotesFromDisplay() {
  if (!shouldDisplayHideQuotesFrom()) return

  $hideQuotesFromCount.textContent = chrome.i18n.getMessage(
    'hideQuotesFromCount',
    String(config.settings.hideQuotesFrom.length),
  )

  if (!$hideQuotesFromDetails.open) return

  while ($hideQuotesFrom.hasChildNodes()) $hideQuotesFrom.firstChild.remove()
  for (const user of config.settings.hideQuotesFrom) {
    $hideQuotesFrom.appendChild(
      h(
        'section',
        null,
        h(
          'div',
          { class: 'option-row button muted-entry' },
          h('span', { class: 'muted-entry-content' }, `@${user}`),
          h(
            'button',
            {
              type: 'button',
              class: 'unmute-button',
              onclick() {
                config.settings.hideQuotesFrom = config.settings.hideQuotesFrom.filter(
                  (u) => u != user,
                )
                updateDisplay()
                storeConfigChanges({ settings: { hideQuotesFrom: config.settings.hideQuotesFrom } })
              },
            },
            chrome.i18n.getMessage('unmuteButtonText'),
          ),
        ),
      ),
    )
  }
}

function updateMutedQuotesDisplay() {
  if (!shouldDisplayMutedQuotes()) return

  $mutedQuotesCount.textContent = chrome.i18n.getMessage(
    'mutedTweetsCount',
    String(config.settings.mutedQuotes.length),
  )

  if (!$mutedQuotesDetails.open) return

  while ($mutedQuotes.hasChildNodes()) $mutedQuotes.firstChild.remove()

  config.settings.mutedQuotes.forEach(({ user, time, text }, index) => {
    $mutedQuotes.appendChild(
      h(
        'section',
        null,
        h(
          'div',
          { class: 'option-row button muted-entry mutedQuote' },
          h(
            'div',
            { class: 'muted-entry-content' },
            user,
            ' – ',
            new Intl.DateTimeFormat([], { dateStyle: 'medium' }).format(new Date(time)),
            text && h('p', { class: 'mb-0 whitespace-pre-line muted-entry-description' }, text),
          ),
          h(
            'button',
            {
              type: 'button',
              class: 'unmute-button',
              onclick: () => {
                config.settings.mutedQuotes = config.settings.mutedQuotes.filter(
                  (_, i) => i != index,
                )
                storeConfigChanges({ settings: { mutedQuotes: config.settings.mutedQuotes } })
                updateDisplay()
              },
            },
            chrome.i18n.getMessage('unmuteButtonText'),
          ),
        ),
      ),
    )
  })
}

function updateFormControls() {
  for (const key of INTERNAL_CONFIG_FORM_KEYSET) {
    if (key in $form.elements) {
      updateFormControl($form.elements[key], config[key] ?? defaultConfig[key])
    }
  }
  for (const key of Object.keys(config.settings)) {
    if (key in $form.elements) {
      updateFormControl($form.elements[key], config.settings[key])
    }
  }
}

function updateFormControl($control, value) {
  if ($control instanceof RadioNodeList) {
    // If a checkbox displays in multiple sections, update them all
    $control.forEach((input) => {
      /** @type {HTMLInputElement} */
      input.checked = value
    })
  } else if ($control.type == 'checkbox') {
    $control.checked = value
  } else {
    $control.value = value
  }
}

function updateTabsDisplay() {
  const visibleTabs = $tabs.filter(($tab) => getComputedStyle($tab).display != 'none')
  if (
    !visibleTabs.some(($tab) => $tab.getAttribute('data-tab') == config.tab) &&
    visibleTabs.length
  ) {
    config.tab = /** @type {import('./types').StoredConfig['tab']} */ (
      visibleTabs[0].getAttribute('data-tab')
    )
  }
  $tablist.style.setProperty('--tab-count', String(visibleTabs.length || 1))
  $tablist.style.setProperty(
    '--selected-tab-index',
    String(visibleTabs.findIndex(($tab) => $tab.getAttribute('data-tab') == config.tab)),
  )
  for (const $tab of $tabs) {
    const selected = $tab.getAttribute('data-tab') == config.tab
    $tab.setAttribute('aria-selected', String(selected))
    $tab.tabIndex = selected ? 0 : -1
  }
  featureSearchController.updateDisplay(config.tab == 'features')
  for (const $panel of $panels) {
    $panel.style.display = config.tab == $panel.getAttribute('data-tab') ? 'block' : 'none'
  }
  if (config.tab == 'features') {
    autoResize($customCss)
  }
}

//#endregion

//#region Main
async function main() {
  watchActiveTabContext()
  const [stored] = await Promise.all([get(), refreshActiveTabContext()])
  /** @type {Partial<import("./types").StoredConfig>} */
  const { settings: storedSettings = {}, ...storedConfig } = stored
  config = {
    ...defaultConfig,
    ...storedConfig,
    settings: { ...DEFAULT_SETTINGS, ...storedSettings },
  }

  for (const $label of $collapsibleLabels) {
    $label.addEventListener('click', onToggleCollapse)
  }
  $enabledToggle.addEventListener('click', onToggleEnabled)
  featureSearchController.connect()
  $customCss.addEventListener('input', () => autoResize($customCss))
  $customCss.addEventListener('keydown', (e) => {
    if (!e.isComposing && e.key == 'Enter' && (e.ctrlKey || e.metaKey)) {
      e.preventDefault()
      saveCustomCss()
    }
  })
  document.getElementById('openInTabLink').addEventListener('click', openCustomCssInTab)
  settingsTransferController.connect()
  $form.addEventListener('change', onFormChanged)
  $hideQuotesFromDetails.addEventListener('toggle', updateHideQuotesFromDisplay)
  $mutedQuotesDetails.addEventListener('toggle', updateMutedQuotesDisplay)
  $saveCustomCssButton.addEventListener('click', saveCustomCss)
  for (const $tab of $tabs) {
    $tab.addEventListener('click', onTabClick)
    $tab.addEventListener('keydown', onTabKeyDown)
  }

  chrome.storage.onChanged.addListener(onStorageChanged)

  applyConfig()
  if (location.hash == '#customCssSection') focusCustomCss()
}

main()

//#endregion
