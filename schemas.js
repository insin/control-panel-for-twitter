import { arrayOf, boolean, object, oneOf, optional, string } from './shared/settings-schema.js'
import { createSettingsTransfer } from './shared/settings-transfer.js'

import { DEFAULT_SETTINGS } from './default-settings.js'

// Increment for incompatible changes only
export const SETTINGS_SCHEMA_VERSION = 1

const quotedTweet = object({
  quotedBy: string({ maxLength: 50 }),
  user: string({ maxLength: 30 }),
  time: string({ maxLength: 30 }),
  text: optional(string({ maxLength: 280 })),
})

/**
 * @type {Record<import('./types').UserSettingsKey, import('./shared/types').FieldDescriptor>}
 */
export const currentSettingsSchema = {
  // Pro
  customTheme: string(),
  mutedWords: string(),
  mutedWordsError: boolean(),
  // Shared
  addAddMutedWordMenuItem: boolean(),
  addFocusedTweetAccountLocation: boolean(),
  bypassAgeVerification: boolean(),
  bypassMediaContextMenu: boolean(),
  cleanTweetLinks: boolean(),
  darkModeTheme: oneOf(['lightsOut', 'dim', 'monokaiExtended', 'gruvboxDarkSoft']),
  defaultFollowingToRecent: boolean(),
  defaultToFollowing: boolean(),
  defaultToLatestSearch: boolean(),
  disableHomeTimeline: boolean(),
  disableTweetTextFormatting: boolean(),
  disableUsSportFeatures: boolean(),
  disableVideoLooping: boolean(),
  disableVideoScrolling: boolean(),
  disabledHomeTimelineRedirect: oneOf(['notifications', 'messages']),
  dontUseChirpFont: boolean(),
  dropdownMenuFontWeight: boolean(),
  fastBlock: boolean(),
  fontSize: oneOf(['xSmall', 'small', 'default', 'large', 'xLarge']),
  hideAdsNav: boolean(),
  hideAiTweets: boolean(),
  hideArticlesNav: boolean(),
  hideBookmarkButton: boolean(),
  hideBookmarkMetrics: boolean(),
  hideBusinessNav: boolean(),
  hideCalls: boolean(),
  hideChatNav: boolean(),
  hideCommunitiesNav: boolean(),
  hideComposeTweet: boolean(),
  hideConnectNav: boolean(),
  hideCreatorStudioNav: boolean(),
  hideDiscoverSuggestions: boolean(),
  hideEditImage: boolean(),
  hideExplorePageContents: boolean(),
  hideFollowingMenu: boolean(),
  hideFollowingMetrics: boolean(),
  hideForYouTimeline: boolean(),
  hideGrok: boolean(),
  hideGrokTweets: boolean(),
  hideHistoryNav: boolean(),
  hideInlinePrompts: boolean(),
  hideJobs: boolean(),
  hideLikeMetrics: boolean(),
  hideListRetweets: boolean(),
  hideListsNav: boolean(),
  hideManageTimelines: boolean(),
  hideMetrics: boolean(),
  hideMoney: boolean(),
  hideMoreFromThisAuthor: boolean(),
  hideNotificationLikes: boolean(),
  hideNotificationRecommendations: boolean(),
  hideNotificationRetweets: boolean(),
  hideNotifications: oneOf(['ignore', 'badges', 'hide']),
  hidePaidPartnerships: boolean(),
  hidePremiumReplies: boolean(),
  hidePremiumUpsells: boolean(),
  hideProfileHeaderMetrics: boolean(),
  hideProfileRetweets: boolean(),
  hideQuoteTweetMetrics: boolean(),
  hideQuotesFrom: arrayOf(string({ maxLength: 50 }), { maxLength: 10000 }),
  hideReplyMetrics: boolean(),
  hideRetweetMetrics: boolean(),
  hideSeeNewTweets: boolean(),
  hideShareTweetButton: boolean(),
  hideSortRepliesMenu: boolean(),
  hideSpacesNav: boolean(),
  hideSubscriptions: boolean(),
  hideSuggestedContentSearch: boolean(),
  hideSuggestedContentTimeline: boolean(),
  hideUnavailableQuoteTweets: boolean(),
  hideVerifiedTabs: boolean(),
  hideViewActivityLinks: boolean(),
  hideViews: boolean(),
  lightModeTheme: oneOf(['light', 'catppuccinLatte', 'solarizedLight', 'gruvboxLight']),
  mutableQuoteTweets: boolean(),
  mutedQuotes: arrayOf(quotedTweet, { maxLength: 10000 }),
  premiumBlueChecks: oneOf(['ignore', 'replace', 'hide']),
  quoteTweets: oneOf(['separate', 'hide', 'ignore']),
  reducedInteractionMode: boolean(),
  removeSidebarPanelGradients: boolean(),
  restoreLinkHeadlines: boolean(),
  restoreOtherInteractionLinks: boolean(),
  restoreQuoteTweetsLink: boolean(),
  retweets: oneOf(['separate', 'hide', 'ignore']),
  revertMediaCarousel: boolean(),
  revertProfileTabs: boolean(),
  revertTwemoji: boolean(),
  revertXBranding: boolean(),
  showBookmarkButtonUnderFocusedTweets: boolean(),
  showPremiumReplyBusiness: boolean(),
  showPremiumReplyFollowedBy: boolean(),
  showPremiumReplyFollowersCount: boolean(),
  showPremiumReplyFollowersCountAmount: oneOf(['1000', '10000', '100000', '1000000']),
  showPremiumReplyFollowing: boolean(),
  showPremiumReplyGovernment: boolean(),
  sortReplies: oneOf(['relevant', 'recent', 'liked']),
  themeFollowButtons: boolean(),
  tweetMediaGrid: boolean(),
  tweakQuoteTweetsPage: boolean(),
  unblurSensitiveContent: boolean(),
  uninvertFollowButtons: boolean(),
  // Desktop only
  addUserHoverCardAccountLocation: boolean(),
  fullWidthContent: boolean(),
  fullWidthMedia: boolean(),
  hideAccountSwitcher: boolean(),
  hideChatDrawer: boolean(),
  hideExploreNav: boolean(),
  hideExploreNavWithSidebar: boolean(),
  hideLiveBroadcasts: boolean(),
  hideSidebarContent: boolean(),
  hideSidebarSearch: boolean(),
  hideSuggestedFollows: boolean(),
  hideTimelineTweetBox: boolean(),
  hideTodaysNews: boolean(),
  hideWhatsHappening: boolean(),
  navBaseFontSize: boolean(),
  navDensity: oneOf(['default', 'comfortable', 'compact']),
  showRelevantPeople: boolean(),
  // Mobile only
  hideLiveBroadcastBar: boolean(),
  preventNextVideoAutoplay: boolean(),
  // Advancedd
  customCss: string({ maxLength: 50000 }),
  enableCustomCss: boolean(),
}

const transfer = createSettingsTransfer({
  extensionId: 'control-panel-for-twitter',
  schema: currentSettingsSchema,
  schemaVersion: SETTINGS_SCHEMA_VERSION,
  ignoreUnknown: true,
  legacyExportVersions: ['4.99.0', '4.99.1', '4.99.2'],
})

/** @type {typeof transfer} */
export const settingsTransfer = {
  ...transfer,
  createSettingsExport(settings, version) {
    const supported = Object.fromEntries(
      Object.entries(settings).filter(([key]) => Object.hasOwn(DEFAULT_SETTINGS, key)),
    )
    return transfer.createSettingsExport(supported, version)
  },
}

export const { createSettingsExport, validateSettingsExport, validateSettingsJson } =
  settingsTransfer
