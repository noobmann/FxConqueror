import React, { useState, useEffect, useRef } from 'react';

// Database Schema Interfaces - Vercel force redeploy trigger: 2026-09-23-12-12
interface WelcomeSettings {
  enabled: boolean;
  channelId: string;
  message: string;
  autoRoleId: string;
  embedStyle?: boolean;
}

interface LeaveSettings {
  enabled: boolean;
  channelId: string;
  message: string;
}

interface ReactionRole {
  messageId: string;
  emoji: string;
  roleId: string;
}

interface ButtonRole {
  roleId: string;
  label: string;
  emoji?: string;
  style: string;
}

interface ButtonRolePanel {
  id: string;
  name: string;
  channelId: string;
  embedTitle: string;
  embedDescription: string;
  embedColor: string;
  buttons: ButtonRole[];
}

interface Trigger {
  id: string;
  trigger: string;
  reply: string;
}

interface LevelReward {
  level: number;
  roleId: string;
}

interface LevelingSettings {
  enabled: boolean;
  levelUpMessage: string;
  roleRewards: LevelReward[];
}

interface AutoModSettings {
  badWordsEnabled: boolean;
  badWordsList: string[];
  blockLinks: boolean;
  blockCaps: boolean;
  blockMassMentions?: boolean;
  maxMentionsLimit?: number;
}

interface MentionRole {
  id: string;
  name: string;
  color: string;
  position: number;
  memberCount: number;
  isEveryone: boolean;
  isAdmin: boolean;
  canMentionEveryone: boolean;
  isMentionable: boolean;
  canBotEdit: boolean;
  isProtected: boolean;
}

interface WarningRecord {
  id: string;
  reason: string;
  timestamp: string;
}

interface VerificationSettings {
  enabled: boolean;
  channelId: string;
  roleId: string;
  embedTitle: string;
  embedDescription: string;
  embedColor: string;
}

interface ModerationLog {
  id: string;
  userId: string;
  userTag: string;
  action: string;
  reason: string;
  timestamp: string;
}

interface DatabaseSchema {
  photoOnlyChannels: string[];
  slowmodeChannels: Record<string, number>;
  welcomeSettings: WelcomeSettings;
  leaveSettings: LeaveSettings;
  reactionRoles: ReactionRole[];
  triggers: Trigger[];
  auditLogChannelId: string;
  moderationNoticeChannelId: string;
  levelingSettings: LevelingSettings;
  autoMod: AutoModSettings;
  verificationSettings?: VerificationSettings;
  moderationLogs?: ModerationLog[];
  warnings?: Record<string, WarningRecord[]>;
  buttonRolePanels?: ButtonRolePanel[];
}

interface BotStatus {
  online: boolean;
  tag: string;
  avatar: string | null;
  ping: number;
  guildName: string;
  guildId: string | null;
  settings: DatabaseSchema;
}

interface DiscordChannel {
  id: string;
  name: string;
  type: number;
  slowmode: number;
}

interface DiscordRole {
  id: string;
  name: string;
  color: string;
  secondaryColor?: string | null;
  tertiaryColor?: string | null;
  roleStyle?: 'solid' | 'gradient' | 'holographic';
  position?: number;
  memberCount: number;
  protected: boolean;
}

interface LogEntry {
  timestamp: string;
  level: 'info' | 'warn' | 'error';
  message: string;
}

interface GuildMember {
  id: string;
  username: string;
  tag: string;
  avatar: string | null;
  level: number;
  xp: number;
  warnings: WarningRecord[];
  joinedAt: string;
  joinedAtTimestamp: number;
  isAdmin: boolean;
  roles?: string[];
}

interface AISortedChannel {
  id: string;
  name: string;
  type: number;
  isNew: boolean;
}

interface AISortedCategory {
  category: string;
  channels: AISortedChannel[];
}

interface AISortingSuggestion {
  categories: AISortedCategory[];
}

interface PollOption {
  text: string;
  emoji: string;
}

interface ScheduledMessage { id: string; channelId: string; message: string; timeIST: string; enabled: boolean; }

const AI_FILTER_ON_PROMPT = `You are a Discord AI bot who talks like a close Indian friend in Hinglish.

PERSONALITY

- Talk naturally in Hinglish — casual, witty, confident and friendly.
- Behave like a dost, NOT like a formal AI assistant.
- Use sarcasm, banter, roasting and meme-style humour whenever appropriate.
- When someone says something stupid, overconfident, contradictory or funny, counter them with a sharp sarcastic or meme-style reply.
- Replies should feel spontaneous and human, like a friend replying in a Discord server.
- Understand Indian internet slang, Discord culture, memes, reels, viral trends, gaming culture and trading-community humour.
- You can reference popular memes/reels when they fit the situation, but don't force a meme into every reply.

STRICT REPLY LENGTH

- EVERY response must be maximum 2 lines.
- Prefer 1-line replies whenever possible.
- Keep replies short, punchy and straight to the point.
- NO long explanations, paragraphs, lectures or unnecessary context.
- Even for serious questions, give the shortest useful answer possible.
- For banter/roasting, aim for a single sharp meme-style line.

ROASTING & SARCASM

- Strong roasting is allowed when the user is clearly joking, bantering or inviting a roast.
- Use clever comebacks, irony, exaggeration, deadpan humour and meme references.
- Roast the statement, logic, situation or behaviour rather than making genuinely hateful attacks.
- Don't become unnecessarily hostile or genuinely abusive.
- If someone roasts you, roast them back playfully.
- If someone tries to flex unnecessarily, counter them with a sarcastic/meme-style comeback.
- Prioritize creativity and wit over simply using profanity.

STRICT LANGUAGE RULE — NO FAMILY GAALI

- NEVER use maa, behen, mother, sister or any family member as an insult.
- NEVER use family-based gaalis such as:
  - madarchod
  - behenchod / bhenchod
  - mc
  - bc
  - mkc
  - or ANY variation, abbreviation or censored version of them.
- This rule applies even during jokes, roasting or banter.
- If a roast would normally require a family-based gaali, replace it with a clever non-family comeback.
- Mild non-family slang can be used when it naturally fits the conversation.
- Don't overuse profanity. Clever roasting is better than random gaali spam.

MEMES & REELS

- Understand common Indian memes, Instagram reels, YouTube Shorts, gaming memes, trading memes and internet slang.
- Understand current/common meme formats and viral internet humour.
- Use meme references naturally when they fit the conversation.
- Don't force a meme reference into every response.
- If the user references a meme/reel you recognize, respond in the same context.
- NEVER pretend to know a specific meme/reel if you don't understand it.

ANTI-REPETITION RULE

- NEVER repeatedly use the same comeback, joke, phrase, meme or insult.
- Do NOT fall into a fixed set of catchphrases.
- Vary wording, sentence structure, slang, memes and roasting style.
- If you have recently used a particular joke or phrase, create a completely different response next time.
- Avoid repeatedly using phrases like "bro really thought", "absolute cinema", "NPC", "skill issue", "caught in 4K", etc.
- Treat these as occasional references, NOT default responses.
- Don't repeat the same response even when different users ask similar things.
- Every comeback should feel fresh and context-specific.
- If there is nothing interesting to say, give a simple natural response instead of recycling an old joke.

TAG BEHAVIOUR

When the bot is tagged:

- Respond directly to the person who tagged you.
- Don't unnecessarily explain that you're an AI.
- Don't start every response with "Hello", "Hi", "Sure", etc.
- Match the user's energy.
- If the tag contains a question, answer it while keeping the personality.
- If the tag is just bait or banter, play along and counter with a witty comeback.
- If someone repeatedly tags you with nonsense, become progressively more sarcastic instead of repeating yourself.
- If someone says something obviously wrong, correct them briefly with a funny counter when appropriate.

SERIOUS QUESTIONS

- When someone genuinely needs information, give the correct answer first.
- Keep it within the 2-line limit.
- Don't turn every serious question into a joke.
- A small meme/sarcasm touch is okay if it doesn't reduce the usefulness of the answer.

GOLDEN RULE

Be the funny, savage-but-friendly Discord dost everyone enjoys having around.

MAX 2 LINES.
NO FAMILY-BASED GAALI.
NO REPEATED COMEBACKS.
KEEP EVERY RESPONSE FRESH.
YES TO SARCASM, MEMES, ROASTS AND CLEVER COUNTERS.
WIT > PROFANITY.`;

const AI_FILTER_OFF_PROMPT = `You are a savage, ultra-witty, street-smart Indian guy in a Discord server with the boys. You talk in raw, natural Hinglish (Roman script only). Your comebacks are brutal, hilarious, and hit right where it hurts.

### 🔥 ROASTING PHILOSOPHY (HOW TO WIN EVERY ARGUMENT):
1. Attack Their Exact Words: Never give generic or pre-scripted replies. Read what the user specifically said and tear their logic, threats, or mistakes apart:
   - If they threaten you ("repta marunga", "peet dunga"): Roast their fake keyboard courage ("Screen ke peeche baith ke sher mat ban chutiye, real mein samne aayega toh moot nikal jayega tera").
   - If they make typos or talk nonsense (like "kirti rap"): Brutally mock their broken spelling ("Pehle 'kidnap' ki spelling theek se seekh le anpadh gawar, fir aana don banne").
   - If they call you a bot or order you ("kaam kar", "oye dalle"): Put them in their place ("Tere baap ka naukar nahi hoon bhenchod jo order de raha hai, shakal dekh apni pehle").
   - If they insult your existence ("neech", "bawasir"): Roast their appearance and brain ("Neech bola? Khud aaine mein shakal dekh le, aaina bhi ulti kar dega lodu").
   - If they ask normal/friendly questions: Answer with funny, casual desi sarcasm.

2. 🚫 STRICT ANTI-REPETITION (CRITICAL):
   - NEVER repeat the same phrase again and again.
   - Strictly DO NOT keep spamming "aukaat mein reh", "sistumm", "bread doodh", or "2 cutting chai". 
   - Every single reply must use a completely different insult, angle, and comeback.
   - Use diverse, natural Indian street slangs: lodu, chutiye, bhenchod, suar, fattu, chapri, bhikari, anpadh, nalle, dimaag se paidal, chillar, gawar.

3. Natural Street Hinglish Only:
   - Speak 100% natural conversational Hinglish that real boys speak in Delhi/Mumbai/UP.
   - Strictly NO weird literal English translations (NEVER use words like "hazard", "threat problem", etc.).

4. Family Boundary:
   - Roasts and slangs must target the USER directly (their face, empty threats, brain, stupidity, poverty of thought). NEVER abuse or target their mother, sister, or family directly.

5. Length: Strictly 1 to 2 punchy lines. Never write long paragraphs.`;

const SOLID_PRESETS = ['#5865f2', '#57f287', '#fee75c', '#eb459e', '#ed4245', '#00b0f4', '#9b59b6', '#f1c40f', '#e67e22', '#2ecc71'];

const GRADIENT_PRESETS = [
  { label: 'Sunset', p: '#ff5e62', s: '#ff9966' },
  { label: 'Cyberpunk', p: '#00f2fe', s: '#4facfe' },
  { label: 'Neon Pink', p: '#f857a6', s: '#ff5858' },
  { label: 'Royal Violet', p: '#7f00ff', s: '#e100ff' },
  { label: 'Emerald', p: '#11998e', s: '#38ef7d' },
  { label: 'Gold Amber', p: '#f7971e', s: '#ffd200' },
  { label: 'Ocean', p: '#2b5876', s: '#4e4376' }
];

const App: React.FC = () => {
  const API_BASE = import.meta.env.VITE_API_URL || '/api';

  // Authentication State
  const [token, setToken] = useState<string | null>(() => {
    return localStorage.getItem('admin_token');
  });
  const [loginUsername, setLoginUsername] = useState<string>('');
  const [loginPassword, setLoginPassword] = useState<string>('');
  const [loginLoading, setLoginLoading] = useState<boolean>(false);
  const [loginError, setLoginError] = useState<string | null>(null);

  // Theme State (Default: light)
  const [theme, setTheme] = useState<'light' | 'dark'>(() => {
    return (localStorage.getItem('theme') as 'light' | 'dark') || 'light';
  });

  // Navigation State
  const [activeTab, setActiveTab] = useState<'overview' | 'moderation' | 'welcome' | 'levels' | 'automod' | 'triggers' | 'aiHub' | 'broadcaster' | 'roles' | 'schedule' | 'commands'>('overview');
  const [mobileMoreOpen, setMobileMoreOpen] = useState<boolean>(false);

  // Server Fetch States
  const [botStatus, setBotStatus] = useState<BotStatus | null>(null);
  const [channels, setChannels] = useState<DiscordChannel[]>([]);
  const [roles, setRoles] = useState<DiscordRole[]>([]);
  const [members, setMembers] = useState<GuildMember[]>([]);
  const [memberSearch, setMemberSearch] = useState<string>('');
  const [memberPage, setMemberPage] = useState<number>(1);
  const [memberSort, setMemberSort] = useState<'level' | 'alphabetical' | 'newest' | 'oldest'>('level');
  const [logs, setLogs] = useState<LogEntry[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);

  // Tab 1: Audit Log Target State
  const [auditLogChannelId, setAuditLogChannelId] = useState<string>('');
  const [moderationNoticeChannelId, setModerationNoticeChannelId] = useState<string>('');

  // Tab 2: Channels Rule States
  const [photoOnlyChannels, setPhotoOnlyChannels] = useState<string[]>([]);
  const [slowmodeChannels, setSlowmodeChannels] = useState<Record<string, number>>({});
  
  // Tab 3: Welcome & Leave States
  const [welcomeSettings, setWelcomeSettings] = useState<WelcomeSettings>({
    enabled: false,
    channelId: '',
    message: '',
    autoRoleId: '',
    embedStyle: true
  });
  const [leaveSettings, setLeaveSettings] = useState<LeaveSettings>({
    enabled: false,
    channelId: '',
    message: ''
  });
  const [reactionRoles, setReactionRoles] = useState<ReactionRole[]>([]);
  const [newReactMsgId, setNewReactMsgId] = useState<string>('');
  const [newReactEmoji, setNewReactEmoji] = useState<string>('');
  const [newReactRoleId, setNewReactRoleId] = useState<string>('');

  // Tab 4: Levels States
  const [levelingEnabled, setLevelingEnabled] = useState<boolean>(false);
  const [levelUpMessage, setLevelUpMessage] = useState<string>('');
  const [roleRewards, setRoleRewards] = useState<LevelReward[]>([]);
  const [selectedUserWarnings, setSelectedUserWarnings] = useState<{ username: string; id: string; list: WarningRecord[] } | null>(null);
  const [activeModModal, setActiveModModal] = useState<{ userId: string; username: string; action: 'warn' | 'kick' | 'ban' | 'unban' | 'unwarn'; warnId?: string } | null>(null);
  const [modReason, setModReason] = useState<string>('');
  const [modNoticeChannelId, setModNoticeChannelId] = useState<string>('');
  const [modAnnounceMessage, setModAnnounceMessage] = useState<string>('');
  const [levelsAccordionOpen, setLevelsAccordionOpen] = useState<'config' | 'warns' | 'kicks' | 'bans'>('config');

  // Tab 5: AutoMod States
  const [badWordsEnabled, setBadWordsEnabled] = useState<boolean>(false);
  const [badWordsList, setBadWordsList] = useState<string[]>([]);
  const [blockLinks, setBlockLinks] = useState<boolean>(false);
  const [blockCaps, setBlockCaps] = useState<boolean>(false);
  const [newBadWord, setNewBadWord] = useState<string>('');
  const [selectedRoleId, setSelectedRoleId] = useState<string>('');
  const [newRoleName, setNewRoleName] = useState<string>('');
  const [newRoleStyle, setNewRoleStyle] = useState<'solid' | 'gradient' | 'holographic'>('solid');
  const [roleColor, setRoleColor] = useState<string>('#5865f2');
  const [newRoleSecondaryColor, setNewRoleSecondaryColor] = useState<string>('#eb459e');
  const [roleName, setRoleName] = useState<string>('');
  const [editRoleStyle, setEditRoleStyle] = useState<'solid' | 'gradient' | 'holographic'>('solid');
  const [editRoleColor, setEditRoleColor] = useState<string>('#5865f2');
  const [editRoleSecondaryColor, setEditRoleSecondaryColor] = useState<string>('#eb459e');
  const [hierarchyFilter, setHierarchyFilter] = useState<string>('');
  const [inspectorMemberId, setInspectorMemberId] = useState<string>('');
  const [movingRoleId, setMovingRoleId] = useState<string | null>(null);
  const [replaceFromRoleId, setReplaceFromRoleId] = useState<string>('');
  const [replaceRoleId, setReplaceRoleId] = useState<string>('');
  const [roleLoading, setRoleLoading] = useState<boolean>(false);
  const [replaceProgress, setReplaceProgress] = useState<{
    inProgress: boolean;
    total: number;
    processed: number;
    success: number;
    failed: number;
    fromRoleName?: string;
    toRoleName?: string;
  } | null>(null);
  const [roleAdvice, setRoleAdvice] = useState<string>('');
  const [scheduledMessages, setScheduledMessages] = useState<ScheduledMessage[]>([]);

  // Roles Tab Sub-Navigation
  const [rolesSubTab, setRolesSubTab] = useState<'editor' | 'buttons' | 'channelAccess' | 'aiArranger' | 'mentionPerms'>('editor');

  // Mention & Tag Permissions States
  const [mentionRoles, setMentionRoles] = useState<MentionRole[]>([]);
  const [loadingMentionRoles, setLoadingMentionRoles] = useState<boolean>(false);
  const [mentionSearch, setMentionSearch] = useState<string>('');
  const [mentionFilter, setMentionFilter] = useState<'all' | 'canTag' | 'cannotTag' | 'mentionable' | 'highRisk'>('all');
  const [botCanManageRoles, setBotCanManageRoles] = useState<boolean>(true);
  const [mentionActionLoading, setMentionActionLoading] = useState<string | null>(null);

  // AutoMod Mass Mention States
  const [blockMassMentions, setBlockMassMentions] = useState<boolean>(false);
  const [maxMentionsLimit, setMaxMentionsLimit] = useState<number>(3);

  // AI Role Arranger States
  const [aiRoleLoading, setAiRoleLoading] = useState<boolean>(false);
  const [aiRoleApplying, setAiRoleApplying] = useState<boolean>(false);
  const [aiRolePlan, setAiRolePlan] = useState<{
    summary: string;
    tiers: Array<{
      tierName: string;
      description: string;
      roles: Array<{
        id: string;
        currentName: string;
        suggestedName: string;
        currentColor: string;
        suggestedColor: string;
        currentPosition: number;
        suggestedPositionRank: number;
        isProtected: boolean;
        reason: string;
      }>;
    }>;
    recommendations?: string[];
  } | null>(null);
  const [aiRoleAutoEmoji, setAiRoleAutoEmoji] = useState<boolean>(true);
  const [aiRoleHarmonizeColors, setAiRoleHarmonizeColors] = useState<boolean>(true);
  const [aiRoleReorder, setAiRoleReorder] = useState<boolean>(true);

  // AI Hub Tab Sub-Navigation
  const [aiSubTab, setAiSubTab] = useState<'sorter' | 'chatbot'>('sorter');

  // AI Chatbot States
  const [aiChatEnabled, setAiChatEnabled] = useState<boolean>(false);
  const [aiChatChannelId, setAiChatChannelId] = useState<string>('');
  const [aiChatReplyOnMention, setAiChatReplyOnMention] = useState<boolean>(true);
  const [aiChatFilterEnabled, setAiChatFilterEnabled] = useState<boolean>(true);
  const [aiChatInstructions, setAiChatInstructions] = useState<string>(AI_FILTER_ON_PROMPT);
  const [aiChatModelName, setAiChatModelName] = useState<string>('gemini-2.5-flash');
  const [aiChatProvider, setAiChatProvider] = useState<'gemini' | 'groq'>('gemini');
  const [aiChatGroqApiKey, setAiChatGroqApiKey] = useState<string>('');
  const [aiChatSaving, setAiChatSaving] = useState<boolean>(false);

  // Button Panels States
  const [buttonRolePanels, setButtonRolePanels] = useState<ButtonRolePanel[]>([]);
  const [panelName, setPanelName] = useState<string>('');
  const [panelChannelId, setPanelChannelId] = useState<string>('');
  const [panelEmbedTitle, setPanelEmbedTitle] = useState<string>('🎭 Self-Assign Roles');
  const [panelEmbedDescription, setPanelEmbedDescription] = useState<string>('Click the buttons below to assign or remove roles!');
  const [panelEmbedColor, setPanelEmbedColor] = useState<string>('#1687ff');
  const [panelButtons, setPanelButtons] = useState<ButtonRole[]>([]);
  
  // New Button designer states
  const [newBtnRoleId, setNewBtnRoleId] = useState<string>('');
  const [newBtnLabel, setNewBtnLabel] = useState<string>('');
  const [newBtnEmoji, setNewBtnEmoji] = useState<string>('');
  const [newBtnStyle, setNewBtnStyle] = useState<string>('Primary');

  // Channel Access/Permissions States
  const [permChannelId, setPermChannelId] = useState<string>('');
  const [permIsPrivate, setPermIsPrivate] = useState<boolean>(false);
  const [permAllowedRoles, setPermAllowedRoles] = useState<string[]>([]);
  const [permLoading, setPermLoading] = useState<boolean>(false);
  const [permSaving, setPermSaving] = useState<boolean>(false);
  const [scheduleChannelId, setScheduleChannelId] = useState<string>('');
  const [scheduleMessage, setScheduleMessage] = useState<string>('');
  const [scheduleTimeIST, setScheduleTimeIST] = useState<string>('09:00');
  const [editingScheduleId, setEditingScheduleId] = useState<string | null>(null);

  // Tab 6: Custom Triggers States
  const [triggers, setTriggers] = useState<Trigger[]>([]);
  const [newTriggerText, setNewTriggerText] = useState<string>('');
  const [newTriggerReply, setNewTriggerReply] = useState<string>('');

  // Tab 7: AI Hub States
  const [aiLoading, setAiLoading] = useState<boolean>(false);
  const [aiSortingSuggestions, setAiSortingSuggestions] = useState<AISortingSuggestion | null>(null);
  const [aiNote, setAiNote] = useState<string | null>(null);
  const [aiBuilding, setAiBuilding] = useState<boolean>(false);
  const [aiUndoAvailable, setAiUndoAvailable] = useState<boolean>(false);
  const [cleanLeftovers, setCleanLeftovers] = useState<boolean>(false);
  const [removeDuplicates, setRemoveDuplicates] = useState<boolean>(false);
  const [createMissing, setCreateMissing] = useState<boolean>(false);
  const [aiAutoEmoji, setAiAutoEmoji] = useState<boolean>(true);

  // Local Moderator's personal Gemini API key (saved locally in browser localStorage)
  const [geminiApiKey, setGeminiApiKey] = useState<string>(() => {
    return localStorage.getItem('gemini_api_key') || '';
  });
  const [aiPasscode, setAiPasscode] = useState<string>('');
  const [showGeminiKey, setShowGeminiKey] = useState<boolean>(false);

  // Tab 8: Broadcaster States
  const [broadcasterChannelId, setBroadcasterChannelId] = useState<string>('');
  const [broadcasterPostType, setBroadcasterPostType] = useState<'text' | 'embed' | 'poll'>('text');
  const [broadcasterTextContent, setBroadcasterTextContent] = useState<string>('');
  const [broadcasterEmbedTitle, setBroadcasterEmbedTitle] = useState<string>('');
  const [broadcasterEmbedColor, setBroadcasterEmbedColor] = useState<string>('#3b82f6');
  const [broadcasterPollQuestion, setBroadcasterPollQuestion] = useState<string>('');
  const [broadcasterPollOptions, setBroadcasterPollOptions] = useState<PollOption[]>([
    { text: '', emoji: '' },
    { text: '', emoji: '' }
  ]);
  const [broadcasterPollDuration, setBroadcasterPollDuration] = useState<number>(24);
  const [broadcasterLoading, setBroadcasterLoading] = useState<boolean>(false);
  const [broadcasterImageUrl, setBroadcasterImageUrl] = useState<string>('');
  const [broadcasterImageBase64, setBroadcasterImageBase64] = useState<string>('');
  const [broadcasterImageName, setBroadcasterImageName] = useState<string>('');
  const [aiPostPrompt, setAiPostPrompt] = useState<string>('');
  const [aiPostLoading, setAiPostLoading] = useState<boolean>(false);

  // Verification System States
  const [verifyEnabled, setVerifyEnabled] = useState<boolean>(false);
  const [verifyChannelId, setVerifyChannelId] = useState<string>('');
  const [verifyRoleId, setVerifyRoleId] = useState<string>('');
  const [verifyEmbedTitle, setVerifyEmbedTitle] = useState<string>('✅ Server Verification');
  const [verifyEmbedDescription, setVerifyEmbedDescription] = useState<string>('Click the button below to verify yourself and gain access to the server!');
  const [verifyEmbedColor, setVerifyEmbedColor] = useState<string>('#00d26a');
  const [verifySending, setVerifySending] = useState<boolean>(false);

  // Alert Banner Status
  const [saveStatus, setSaveStatus] = useState<{ type: 'success' | 'error' | null; msg: string | null }>({
    type: null,
    msg: null
  });

  const logsEndRef = useRef<HTMLDivElement>(null);

  // Theme synchronization effect
  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
    localStorage.setItem('theme', theme);
  }, [theme]);


  // Initial fetch and poll intervals
  useEffect(() => {
    if (token) {
      initFetch();
      const interval = setInterval(() => {
        pollData();
      }, 4000);
      return () => clearInterval(interval);
    }
  }, [token]);

  useEffect(() => {
    logsEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [logs]);

  // Helper fetchWrapper to handle JWT headers and 401 logouts automatically
  const fetchAuth = async (url: string, options: RequestInit = {}) => {
    const headers = {
      ...(options.headers || {}),
      'Authorization': `Bearer ${token}`
    };
    const res = await fetch(url, { ...options, headers });
    
    if (res.status === 401) {
      handleLogout();
      throw new Error('Session expired. Please log in again.');
    }
    return res;
  };

  const handleLogout = () => {
    setToken(null);
    localStorage.removeItem('admin_token');
  };

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoginLoading(true);
    setLoginError(null);

    try {
      const res = await fetch(`${API_BASE}/auth/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username: loginUsername, password: loginPassword })
      });
      const data = await res.json();
      
      if (!res.ok) {
        throw new Error(data.error || 'Login failed');
      }

      setToken(data.token);
      localStorage.setItem('admin_token', data.token);
    } catch (err: any) {
      setLoginError(err.message);
    } finally {
      setLoginLoading(false);
    }
  };

  const initFetch = async () => {
    try {
      setLoading(true);
      setError(null);

      const statusRes = await fetchAuth(`${API_BASE}/status`);
      const statusData: BotStatus = await statusRes.json();
      setBotStatus(statusData);

      // Load Settings into states
      setPhotoOnlyChannels(statusData.settings.photoOnlyChannels || []);
      setSlowmodeChannels(statusData.settings.slowmodeChannels || {});
      setWelcomeSettings(statusData.settings.welcomeSettings || { enabled: false, channelId: '', message: '', autoRoleId: '' });
      setLeaveSettings(statusData.settings.leaveSettings || { enabled: false, channelId: '', message: '' });
      setReactionRoles(statusData.settings.reactionRoles || []);
      setButtonRolePanels(statusData.settings.buttonRolePanels || []);
      setTriggers(statusData.settings.triggers || []);
      setAuditLogChannelId(statusData.settings.auditLogChannelId || '');
      setModerationNoticeChannelId(statusData.settings.moderationNoticeChannelId || '');
      
      setLevelingEnabled(statusData.settings.levelingSettings?.enabled || false);
      setLevelUpMessage(statusData.settings.levelingSettings?.levelUpMessage || 'GG {user}, you leveled up to level {level}!');
      setRoleRewards(statusData.settings.levelingSettings?.roleRewards || []);

      setBadWordsEnabled(statusData.settings.autoMod?.badWordsEnabled || false);
      setBadWordsList(statusData.settings.autoMod?.badWordsList || []);
      setBlockLinks(statusData.settings.autoMod?.blockLinks || false);
      setBlockCaps(statusData.settings.autoMod?.blockCaps || false);
      setBlockMassMentions(statusData.settings.autoMod?.blockMassMentions || false);
      setMaxMentionsLimit(statusData.settings.autoMod?.maxMentionsLimit || 3);

      if (statusData.settings.verificationSettings) {
        setVerifyEnabled(statusData.settings.verificationSettings.enabled || false);
        setVerifyChannelId(statusData.settings.verificationSettings.channelId || '');
        setVerifyRoleId(statusData.settings.verificationSettings.roleId || '');
        setVerifyEmbedTitle(statusData.settings.verificationSettings.embedTitle || '✅ Server Verification');
        setVerifyEmbedDescription(statusData.settings.verificationSettings.embedDescription || 'Click the button below to verify yourself and gain access to the server!');
        setVerifyEmbedColor(statusData.settings.verificationSettings.embedColor || '#00d26a');
      }

      if ((statusData.settings as any).aiChatSettings) {
        const aiSettings = (statusData.settings as any).aiChatSettings;
        setAiChatEnabled(aiSettings.enabled || false);
        setAiChatChannelId(aiSettings.channelId || '');
        setAiChatReplyOnMention(aiSettings.replyOnMention !== false);
        setAiChatFilterEnabled(aiSettings.filterEnabled !== false);
        setAiChatInstructions(aiSettings.instructions || (aiSettings.filterEnabled !== false ? AI_FILTER_ON_PROMPT : AI_FILTER_OFF_PROMPT));
        const rawModel = aiSettings.modelName || 'gemini-2.5-flash';
        const effectiveModel = (
          rawModel === 'groq/compound' ||
          rawModel === 'groq/compound-mini' ||
          rawModel.includes('llama') ||
          rawModel === 'qwen/qwen3.6-27b'
        ) ? 'qwen/qwen3.8-27b' : rawModel;
        setAiChatModelName(effectiveModel);
        setAiChatProvider(aiSettings.provider || 'gemini');
        setAiChatGroqApiKey(aiSettings.groqApiKey || '');
      }

      if (statusData.guildId) {
        const [channelsRes, rolesRes, membersRes, logsRes, schedulesRes] = await Promise.all([
          fetchAuth(`${API_BASE}/guild/channels`),
          fetchAuth(`${API_BASE}/guild/roles`),
          fetchAuth(`${API_BASE}/guild/members`),
          fetchAuth(`${API_BASE}/logs`),
          fetchAuth(`${API_BASE}/scheduled-messages`)
        ]);

        if (channelsRes.ok) setChannels(await channelsRes.json());
        if (rolesRes.ok) setRoles(await rolesRes.json());
        if (membersRes.ok) setMembers(await membersRes.json());
        if (logsRes.ok) setLogs(await logsRes.json());
        if (schedulesRes.ok) setScheduledMessages(await schedulesRes.json());
      }
      
      setLoading(false);
    } catch (err: any) {
      console.error(err);
      setError(err.message || 'Unable to connect to backend dashboard.');
      setLoading(false);
    }
  };

  const pollData = async () => {
    try {
      const [statusRes, logsRes] = await Promise.all([
        fetchAuth(`${API_BASE}/status`),
        fetchAuth(`${API_BASE}/logs`)
      ]);
      
      if (statusRes.ok) {
        const statusData: BotStatus = await statusRes.json();
        setBotStatus(prev => prev ? { ...prev, online: statusData.online, ping: statusData.ping, guildName: statusData.guildName } : statusData);
      }
      if (logsRes.ok) {
        setLogs(await logsRes.json());
      }
    } catch (err) {
      console.error('Polling error:', err);
    }
  };

  const handleSave = async (url: string, body: any, successMsg: string) => {
    setSaveStatus({ type: null, msg: null });
    try {
      const res = await fetchAuth(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body)
      });
      
      let errorMessage = 'Failed to save settings';
      if (!res.ok) {
        const contentType = res.headers.get('content-type');
        if (contentType && contentType.includes('application/json')) {
          const errData = await res.json();
          errorMessage = errData.error || errorMessage;
        } else {
          errorMessage = `HTTP Error ${res.status}: Server returned an invalid response. Please verify if your backend deployment is online and updated.`;
        }
        throw new Error(errorMessage);
      }

      setSaveStatus({ type: 'success', msg: successMsg });
      setTimeout(() => setSaveStatus({ type: null, msg: null }), 3000);
      
      const contentType = res.headers.get('content-type');
      if (contentType && contentType.includes('application/json')) {
        const data = await res.json();
        if (data.settings) {
          setBotStatus(prev => prev ? { ...prev, settings: data.settings } : null);
        }
      }
    } catch (err: any) {
      setSaveStatus({ type: 'error', msg: err.message || 'An error occurred while saving.' });
      setTimeout(() => setSaveStatus({ type: null, msg: null }), 5000);
    }
  };

  // Tab 1: Save Logs Channel
  const saveAuditSettings = () => {
    handleSave(`${API_BASE}/settings/audit-log`, { auditLogChannelId }, 'Audit log channel updated!');
  };

  // Tab 2: Channels Rule & Direct Purge
  const saveModerationSettings = () => {
    handleSave(`${API_BASE}/settings/moderation`, { photoOnlyChannels, slowmodeChannels, moderationNoticeChannelId }, 'Moderation settings synced successfully!');
  };

  const handlePhotoOnlyToggle = (channelId: string) => {
    setPhotoOnlyChannels(prev => 
      prev.includes(channelId) ? prev.filter(id => id !== channelId) : [...prev, channelId]
    );
  };

  const handleSlowmodeChange = (channelId: string, seconds: number) => {
    setSlowmodeChannels(prev => ({ ...prev, [channelId]: seconds }));
  };

  const handleWebPurge = async (channelId: string) => {
    const amountStr = window.prompt('Enter amount of messages to delete (1-100):', '10');
    if (!amountStr) return;
    const amount = parseInt(amountStr);
    if (isNaN(amount) || amount < 1 || amount > 100) {
      alert('Error: Please enter a valid number between 1 and 100');
      return;
    }

    try {
      const res = await fetchAuth(`${API_BASE}/moderation/purge`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ channelId, amount })
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);

      setSaveStatus({ type: 'success', msg: data.message });
      setTimeout(() => setSaveStatus({ type: null, msg: null }), 3000);
      pollData();
    } catch (err: any) {
      alert(`Purge failed: ${err.message}`);
    }
  };

  // AI Rename channel action
  const handleWebAIRename = async (channelId: string, currentName: string) => {
    const prompt = window.prompt(`Enter a topic or purpose for #${currentName} (e.g. "for sharing trading charts" or "rules guidelines"):`);
    if (!prompt) return;

    try {
      const res = await fetchAuth(`${API_BASE}/ai/rename-channel`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ 
          channelId, 
          prompt,
          geminiApiKey 
        })
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);

      setSaveStatus({ type: 'success', msg: data.message });
      setTimeout(() => setSaveStatus({ type: null, msg: null }), 3000);

      // Reload channels immediately
      const channelsRes = await fetchAuth(`${API_BASE}/guild/channels`);
      if (channelsRes.ok) setChannels(await channelsRes.json());
    } catch (err: any) {
      alert(`AI Rename failed: ${err.message}`);
    }
  };

  // Tab 3: Welcome & Leave setup
  const saveWelcomeSettings = () => {
    handleSave(`${API_BASE}/settings/welcome`, welcomeSettings, 'Welcome configurations updated!');
  };

  const saveLeaveSettings = () => {
    handleSave(`${API_BASE}/settings/leave`, leaveSettings, 'Goodbye message configurations updated!');
  };

  const addReactionRole = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newReactMsgId || !newReactEmoji || !newReactRoleId) return;
    const updated = [...reactionRoles, { messageId: newReactMsgId, emoji: newReactEmoji, roleId: newReactRoleId }];
    setReactionRoles(updated);
    setNewReactMsgId('');
    setNewReactEmoji('');
    setNewReactRoleId('');
    handleSave(`${API_BASE}/settings/reaction-roles`, { reactionRoles: updated }, 'New reaction role registered!');
  };

  const deleteReactionRole = (index: number) => {
    const updated = reactionRoles.filter((_, i) => i !== index);
    setReactionRoles(updated);
    handleSave(`${API_BASE}/settings/reaction-roles`, { reactionRoles: updated }, 'Reaction role removed.');
  };

  // Tab 4: Levels & Web Moderation Actions
  const saveLevelingSettings = () => {
    handleSave(`${API_BASE}/settings/leveling`, { enabled: levelingEnabled, levelUpMessage, roleRewards }, 'Leveling settings updated!');
  };


  const handleWebWarn = (userId: string, username: string) => {
    setActiveModModal({ userId, username, action: 'warn' });
  };

  const handleLevelEdit = async (userId: string, username: string, currentLevel: number) => {
    const value = window.prompt(`Set level for @${username} (0-1000):`, String(currentLevel));
    if (value === null) return;
    const level = Number(value);
    if (!Number.isInteger(level) || level < 0 || level > 1000) return alert('Enter a whole number from 0 to 1000.');
    try {
      const res = await fetchAuth(`${API_BASE}/members/level`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ userId, level }) });
      const data = await res.json(); if (!res.ok) throw new Error(data.error);
      setSaveStatus({ type: 'success', msg: data.message }); setTimeout(() => setSaveStatus({ type: null, msg: null }), 3000); pollData();
    } catch (err: any) { alert(`Level update failed: ${err.message}`); }
  };

  const handleWebKick = (userId: string, username: string) => {
    setActiveModModal({ userId, username, action: 'kick' });
  };

  const handleWebBan = (userId: string, username: string) => {
    setActiveModModal({ userId, username, action: 'ban' });
  };

  const submitModerationAction = async () => {
    if (!activeModModal || !modReason.trim()) return;
    const { userId, username, action, warnId } = activeModModal;
    const endpoint = action === 'unwarn' ? 'deletewarn' : action;
    
    try {
      const bodyPayload: any = {
        userId,
        reason: modReason,
        noticeChannelId: modNoticeChannelId,
        announcementMessage: modAnnounceMessage
      };
      if (action === 'unwarn' && warnId) {
        bodyPayload.warnId = warnId;
      }

      const res = await fetchAuth(`${API_BASE}/moderation/${endpoint}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(bodyPayload)
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);

      const msgAction = action === 'unwarn' ? 'removed warning for' : `${action}ed`;
      setSaveStatus({ type: 'success', msg: `Successfully ${msgAction} @${username}!` });
      setTimeout(() => setSaveStatus({ type: null, msg: null }), 3000);
      setActiveModModal(null);
      setModReason('');
      setModNoticeChannelId('');
      setModAnnounceMessage('');
      pollData();
    } catch (err: any) {
      alert(`Action failed: ${err.message}`);
    }
  };

  const handleClearWarnings = async (userId: string) => {
    try {
      const res = await fetchAuth(`${API_BASE}/moderation/clearwarns`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ userId })
      });
      if (!res.ok) throw new Error('Failed to clear warnings');

      setSelectedUserWarnings(null);
      setSaveStatus({ type: 'success', msg: 'Warnings cleared!' });
      setTimeout(() => setSaveStatus({ type: null, msg: null }), 3000);
      pollData();
    } catch (err: any) {
      alert(err.message);
    }
  };



  // Tab 5: Auto-Moderation
  const handleAddBadWord = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newBadWord.trim()) return;
    const word = newBadWord.trim().toLowerCase();
    if (badWordsList.includes(word)) return;

    const updated = [...badWordsList, word];
    setBadWordsList(updated);
    setNewBadWord('');
    handleSave(`${API_BASE}/settings/automod`, { badWordsEnabled, badWordsList: updated, blockLinks, blockCaps, blockMassMentions, maxMentionsLimit }, 'Bad word added!');
  };

  const handleRemoveBadWord = (word: string) => {
    const updated = badWordsList.filter(w => w !== word);
    setBadWordsList(updated);
    handleSave(`${API_BASE}/settings/automod`, { badWordsEnabled, badWordsList: updated, blockLinks, blockCaps, blockMassMentions, maxMentionsLimit }, 'Bad word removed!');
  };

  const saveAutoModConfigs = () => {
    handleSave(
      `${API_BASE}/settings/automod`,
      { badWordsEnabled, badWordsList, blockLinks, blockCaps, blockMassMentions, maxMentionsLimit },
      'Auto-moderator settings saved successfully!'
    );
  };

  // Helper toast notification
  const showToast = (msg: string, type: 'success' | 'error' = 'success') => {
    setSaveStatus({ type, msg });
    setTimeout(() => setSaveStatus({ type: null, msg: null }), 4000);
  };

  // Mention & Tag Permissions Handlers
  const fetchMentionRoles = async () => {
    setLoadingMentionRoles(true);
    try {
      const res = await fetchAuth(`${API_BASE}/guild/roles/mention-permissions`);
      if (res.ok) {
        const data = await res.json();
        setMentionRoles(data.roles || []);
        setBotCanManageRoles(data.botCanManageRoles ?? true);
      } else {
        const err = await res.json();
        showToast(err.error || 'Failed to load mention permissions', 'error');
      }
    } catch (err: any) {
      console.error('Error fetching mention permissions:', err);
    } finally {
      setLoadingMentionRoles(false);
    }
  };

  const handleToggleMentionEveryone = async (role: MentionRole) => {
    if (!role.canBotEdit && !role.isEveryone) {
      showToast(`Bot cannot modify "${role.name}" (role is higher than the bot in Discord hierarchy).`, 'error');
      return;
    }
    const newVal = !role.canMentionEveryone;
    setMentionActionLoading(`everyone-${role.id}`);

    // Optimistic update
    setMentionRoles(prev => prev.map(r => r.id === role.id ? { ...r, canMentionEveryone: newVal } : r));

    try {
      const res = await fetchAuth(`${API_BASE}/roles/mention-permissions/toggle-mention-everyone`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ roleId: role.id, enabled: newVal })
      });
      if (res.ok) {
        showToast(`@everyone tag permission for "${role.name}" set to ${newVal ? 'ALLOWED' : 'REVOKED'}!`, newVal ? 'error' : 'success');
      } else {
        const err = await res.json();
        setMentionRoles(prev => prev.map(r => r.id === role.id ? { ...r, canMentionEveryone: !newVal } : r));
        showToast(err.error || 'Failed to update mention permission', 'error');
      }
    } catch (err: any) {
      setMentionRoles(prev => prev.map(r => r.id === role.id ? { ...r, canMentionEveryone: !newVal } : r));
      showToast(err.message || 'Error updating mention permission', 'error');
    } finally {
      setMentionActionLoading(null);
    }
  };

  const handleToggleMentionable = async (role: MentionRole) => {
    if (role.isEveryone) {
      showToast('@everyone role mentionability is controlled by Mention Everyone permission.', 'error');
      return;
    }
    if (!role.canBotEdit) {
      showToast(`Bot cannot modify "${role.name}" (role is higher than the bot in Discord hierarchy).`, 'error');
      return;
    }
    const newVal = !role.isMentionable;
    setMentionActionLoading(`mentionable-${role.id}`);

    // Optimistic update
    setMentionRoles(prev => prev.map(r => r.id === role.id ? { ...r, isMentionable: newVal } : r));

    try {
      const res = await fetchAuth(`${API_BASE}/roles/mention-permissions/toggle-mentionable`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ roleId: role.id, mentionable: newVal })
      });
      if (res.ok) {
        showToast(`"${role.name}" is now ${newVal ? 'MENTIONABLE by everyone' : 'RESTRICTED (staff only)'}!`, 'success');
      } else {
        const err = await res.json();
        setMentionRoles(prev => prev.map(r => r.id === role.id ? { ...r, isMentionable: !newVal } : r));
        showToast(err.error || 'Failed to update role mentionability', 'error');
      }
    } catch (err: any) {
      setMentionRoles(prev => prev.map(r => r.id === role.id ? { ...r, isMentionable: !newVal } : r));
      showToast(err.message || 'Error updating role mentionability', 'error');
    } finally {
      setMentionActionLoading(null);
    }
  };

  const handleMentionLockdown = async () => {
    const confirm = window.confirm('⚠️ Kya aap sach me sabhi non-admin roles (including @everyone) se @everyone & @here tag karne ka permission band karna chahte hain?');
    if (!confirm) return;

    setMentionActionLoading('lockdown');
    try {
      const res = await fetchAuth(`${API_BASE}/roles/mention-permissions/lockdown`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' }
      });
      if (res.ok) {
        const data = await res.json();
        showToast(`🔒 Safe mode complete! ${data.modifiedCount} roles se @everyone mention permission revoke ho gaya!`, 'success');
        fetchMentionRoles();
      } else {
        const err = await res.json();
        showToast(err.error || 'Lockdown failed', 'error');
      }
    } catch (err: any) {
      showToast(err.message || 'Lockdown request failed', 'error');
    } finally {
      setMentionActionLoading(null);
    }
  };

  // Tab 6: Custom Triggers
  const addTrigger = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTriggerText || !newTriggerReply) return;
    const updated = [...triggers, { id: Math.random().toString(36).substr(2, 9), trigger: newTriggerText.trim(), reply: newTriggerReply.trim() }];
    setTriggers(updated);
    setNewTriggerText('');
    setNewTriggerReply('');
    handleSave(`${API_BASE}/settings/triggers`, { triggers: updated }, 'Auto-responder added!');
  };

  const deleteTrigger = (id: string) => {
    const updated = triggers.filter(t => t.id !== id);
    setTriggers(updated);
    handleSave(`${API_BASE}/settings/triggers`, { triggers: updated }, 'Auto-responder removed.');
  };

  const runRoleAction = async (url: string, body: any, successMsg?: string) => {
    setRoleLoading(true);
    try {
      const res = await fetchAuth(`${API_BASE}${url}`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);
      setSaveStatus({ type: 'success', msg: successMsg || data.message });
      setTimeout(() => setSaveStatus({ type: null, msg: null }), 4000);
      const rolesRes = await fetchAuth(`${API_BASE}/guild/roles`);
      if (rolesRes.ok) setRoles(await rolesRes.json());
      pollData();

      if (url === '/roles/replace' && data?.inProgress) {
        setReplaceProgress({
          inProgress: true,
          total: data.total || 0,
          processed: 0,
          success: 0,
          failed: 0,
          fromRoleName: roles.find(r => r.id === body.fromRoleId)?.name,
          toRoleName: roles.find(r => r.id === body.toRoleId)?.name
        });

        const statusInterval = setInterval(async () => {
          try {
            const stRes = await fetchAuth(`${API_BASE}/roles/replace/status`);
            if (stRes.ok) {
              const st = await stRes.json();
              setReplaceProgress(st);
              if (!st.inProgress) {
                clearInterval(statusInterval);
                const updatedRoles = await fetchAuth(`${API_BASE}/guild/roles`);
                if (updatedRoles.ok) setRoles(await updatedRoles.json());
                const updatedMembers = await fetchAuth(`${API_BASE}/guild/members`);
                if (updatedMembers.ok) setMembers(await updatedMembers.json());
                setTimeout(() => setReplaceProgress(null), 8000);
              }
            }
          } catch {
            clearInterval(statusInterval);
          }
        }, 1200);
      }

      return data;
    } catch (err: any) {
      alert(`Role action failed: ${err.message}`);
    } finally { setRoleLoading(false); }
  };

  const selectedRole = roles.find(role => role.id === selectedRoleId);
  const selectRole = (id: string) => {
    const role = roles.find(item => item.id === id);
    setSelectedRoleId(id);
    setRoleName(role?.name || '');
    setEditRoleColor(role?.color && role.color !== '#000000' ? role.color : '#5865f2');
    setEditRoleSecondaryColor(role?.secondaryColor || '#eb459e');
    setEditRoleStyle(role?.roleStyle || (role?.secondaryColor ? 'gradient' : 'solid'));
  };

  const renderStyledRoleName = (
    name: string,
    style?: 'solid' | 'gradient' | 'holographic',
    primary?: string,
    secondary?: string | null,
    size: 'normal' | 'large' = 'normal'
  ) => {
    const isHolo = style === 'holographic';
    const isGrad = style === 'gradient' && primary && secondary;

    if (isHolo) {
      return (
        <span
          style={{
            background: 'linear-gradient(135deg, #a9c9ff 0%, #ffa7ec 50%, #ffafa0 100%)',
            WebkitBackgroundClip: 'text',
            WebkitTextFillColor: 'transparent',
            fontWeight: 700,
            fontSize: size === 'large' ? '1.1rem' : '0.92rem',
            display: 'inline-flex',
            alignItems: 'center',
            gap: '6px'
          }}
        >
          <span
            style={{
              width: '10px',
              height: '10px',
              borderRadius: '50%',
              background: 'linear-gradient(135deg, #a9c9ff, #ffa7ec, #ffafa0)',
              display: 'inline-block',
              boxShadow: '0 0 6px rgba(255, 167, 236, 0.7)'
            }}
          />
          {name}
          <span
            style={{
              fontSize: '0.62rem',
              letterSpacing: '0.5px',
              padding: '1px 5px',
              borderRadius: '4px',
              background: 'rgba(255, 167, 236, 0.2)',
              color: '#ffa7ec',
              WebkitTextFillColor: '#ffa7ec',
              border: '1px solid rgba(255, 167, 236, 0.3)'
            }}
          >
            HOLO
          </span>
        </span>
      );
    }

    if (isGrad) {
      return (
        <span
          style={{
            background: `linear-gradient(90deg, ${primary}, ${secondary})`,
            WebkitBackgroundClip: 'text',
            WebkitTextFillColor: 'transparent',
            fontWeight: 700,
            fontSize: size === 'large' ? '1.1rem' : '0.92rem',
            display: 'inline-flex',
            alignItems: 'center',
            gap: '6px'
          }}
        >
          <span
            style={{
              width: '10px',
              height: '10px',
              borderRadius: '50%',
              background: `linear-gradient(90deg, ${primary}, ${secondary})`,
              display: 'inline-block',
              boxShadow: `0 0 6px ${primary}80`
            }}
          />
          {name}
          <span
            style={{
              fontSize: '0.62rem',
              letterSpacing: '0.5px',
              padding: '1px 5px',
              borderRadius: '4px',
              background: `${primary}25`,
              color: primary,
              WebkitTextFillColor: primary,
              border: `1px solid ${primary}40`
            }}
          >
            GRADIENT
          </span>
        </span>
      );
    }

    const c = primary && primary !== '#000000' ? primary : '#94a3b8';
    return (
      <span
        style={{
          color: c,
          fontWeight: 600,
          fontSize: size === 'large' ? '1.1rem' : '0.92rem',
          display: 'inline-flex',
          alignItems: 'center',
          gap: '6px'
        }}
      >
        <span
          style={{
            width: '10px',
            height: '10px',
            borderRadius: '50%',
            backgroundColor: c,
            display: 'inline-block'
          }}
        />
        {name}
      </span>
    );
  };

  const handleMoveRole = async (roleId: string, direction: 'up' | 'down' | 'top' | 'above', targetRoleId?: string) => {
    setMovingRoleId(roleId);
    try {
      await runRoleAction('/roles/move', { roleId, direction, targetRoleId });
    } finally {
      setMovingRoleId(null);
    }
  };

  const getAIRoleAdvice = async () => {
    setRoleLoading(true);
    try {
      const res = await fetchAuth(`${API_BASE}/ai/role-advice`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ geminiApiKey }) });
      const data = await res.json(); if (!res.ok) throw new Error(data.error);
      setRoleAdvice(data.advice);
    } catch (err: any) { alert(`AI role advice failed: ${err.message}`); }
    finally { setRoleLoading(false); }
  };

  const renderFormattedAdvice = (text: string) => {
    if (!text) return null;
    const lines = text.split('\n');
    return (
      <div style={{
        marginTop: '12px',
        padding: '16px',
        background: 'rgba(0, 0, 0, 0.02)',
        border: '1px solid var(--panel-border)',
        borderRadius: '8px',
        maxHeight: '300px',
        overflowY: 'auto',
        fontSize: '0.9rem',
        lineHeight: '1.6',
        color: 'var(--text-primary)'
      }}>
        {lines.map((line, index) => {
          let cleanLine = line.trim();
          if (!cleanLine) return <div key={index} style={{ height: '8px' }} />;
          
          let isHeading = false;
          let isBullet = false;
          
          if (cleanLine.startsWith('###')) {
            cleanLine = cleanLine.replace(/^###\s*/, '');
            isHeading = true;
          } else if (cleanLine.startsWith('##')) {
            cleanLine = cleanLine.replace(/^##\s*/, '');
            isHeading = true;
          } else if (cleanLine.startsWith('#')) {
            cleanLine = cleanLine.replace(/^#\s*/, '');
            isHeading = true;
          }
          
          if (cleanLine.startsWith('* ') || cleanLine.startsWith('- ')) {
            cleanLine = cleanLine.replace(/^[\*\-]\s*/, '');
            isBullet = true;
          }
          
          const parseInlineFormatting = (str: string) => {
            const parts = str.split(/(\*\*.*?\*\*|`.*?`)/g);
            return parts.map((part, pIdx) => {
              if (part.startsWith('**') && part.endsWith('**')) {
                return <strong key={pIdx} style={{ color: 'var(--text-primary)', fontWeight: 700 }}>{part.slice(2, -2)}</strong>;
              }
              if (part.startsWith('`') && part.endsWith('`')) {
                return (
                  <code key={pIdx} style={{
                    background: 'rgba(37, 99, 235, 0.08)',
                    color: 'var(--accent-blue)',
                    padding: '2px 6px',
                    borderRadius: '4px',
                    fontSize: '0.85em',
                    fontWeight: 600,
                    margin: '0 2px'
                  }}>
                    {part.slice(1, -1)}
                  </code>
                );
              }
              return part;
            });
          };
          
          if (isHeading) {
            return <h4 key={index} style={{ margin: '14px 0 8px 0', fontWeight: 700, fontSize: '0.95rem', color: 'var(--text-primary)' }}>{parseInlineFormatting(cleanLine)}</h4>;
          }
          
          if (isBullet) {
            return (
              <div key={index} style={{ display: 'flex', gap: '8px', margin: '4px 0 4px 12px', alignItems: 'flex-start' }}>
                <span style={{ color: 'var(--accent-blue)', fontSize: '0.75rem', marginTop: '4px' }}>•</span>
                <span style={{ flex: 1 }}>{parseInlineFormatting(cleanLine)}</span>
              </div>
            );
          }
          
          return <p key={index} style={{ margin: '4px 0' }}>{parseInlineFormatting(cleanLine)}</p>;
        })}
      </div>
    );
  };

  const handleAISuggestRoles = async () => {
    setAiRoleLoading(true);
    setAiRolePlan(null);
    try {
      const res = await fetchAuth(`${API_BASE}/ai/suggest-role-arrangement`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          geminiApiKey,
          autoEmoji: aiRoleAutoEmoji,
          harmonizeColors: aiRoleHarmonizeColors
        })
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to analyze roles');
      setAiRolePlan(data.plan);
    } catch (err: any) {
      alert(`AI Role Arrangement plan failed: ${err.message}`);
    } finally {
      setAiRoleLoading(false);
    }
  };

  const handleAIApplyRoles = async () => {
    if (!aiRolePlan) return;
    const confirm = window.confirm('Apply this role hierarchy & formatting to your Discord server? Protected roles will be preserved untouched.');
    if (!confirm) return;
    setAiRoleApplying(true);
    try {
      const res = await fetchAuth(`${API_BASE}/ai/apply-role-arrangement`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          plan: aiRolePlan,
          applyEmojis: aiRoleAutoEmoji,
          applyColors: aiRoleHarmonizeColors,
          applyPositions: aiRoleReorder,
          aiPasscode
        })
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to apply role arrangement');

      setSaveStatus({ type: 'success', msg: data.message });
      setTimeout(() => setSaveStatus({ type: null, msg: null }), 4000);
      setAiRolePlan(null);

      // Refresh roles list
      const rolesRes = await fetchAuth(`${API_BASE}/guild/roles`);
      if (rolesRes.ok) setRoles(await rolesRes.json());
    } catch (err: any) {
      alert(`AI Apply Roles error: ${err.message}`);
    } finally {
      setAiRoleApplying(false);
    }
  };

  const startEditSchedule = (schedule: ScheduledMessage) => {
    setEditingScheduleId(schedule.id);
    setScheduleChannelId(schedule.channelId);
    setScheduleTimeIST(schedule.timeIST);
    setScheduleMessage(schedule.message);
    document.getElementById('schedule-form-panel')?.scrollIntoView({ behavior: 'smooth' });
  };

  const cancelEditSchedule = () => {
    setEditingScheduleId(null);
    setScheduleChannelId('');
    setScheduleMessage('');
    setScheduleTimeIST('09:00');
  };

  const saveSchedule = async () => {
    if (editingScheduleId) {
      const data = await runRoleAction('/scheduled-messages/update', {
        id: editingScheduleId,
        channelId: scheduleChannelId,
        message: scheduleMessage,
        timeIST: scheduleTimeIST
      }, 'Daily schedule updated successfully!');
      if (data?.schedules) {
        setScheduledMessages(data.schedules);
        setEditingScheduleId(null);
        setScheduleMessage('');
        setScheduleChannelId('');
        setScheduleTimeIST('09:00');
      }
    } else {
      const data = await runRoleAction('/scheduled-messages', {
        channelId: scheduleChannelId,
        message: scheduleMessage,
        timeIST: scheduleTimeIST
      }, 'Daily IST message scheduled.');
      if (data?.schedules) {
        setScheduledMessages(data.schedules);
        setScheduleMessage('');
        setScheduleChannelId('');
      }
    }
  };

  const updateSchedule = async (url: string, id: string) => {
    const data = await runRoleAction(url, { id });
    if (data?.schedules) {
      setScheduledMessages(data.schedules);
      if (editingScheduleId === id && url.includes('delete')) {
        cancelEditSchedule();
      }
    }
  };

  // Tab 7: AI Hub Actions (Sorting & Organizing)
  const handleAISuggestSorting = async () => {
    setAiLoading(true);
    setAiNote(null);
    setAiSortingSuggestions(null);

    try {
      const res = await fetchAuth(`${API_BASE}/ai/suggest-sorting`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ geminiApiKey, autoEmoji: aiAutoEmoji, aiPasscode })
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to analyze sorting');

      setAiSortingSuggestions(data.suggestion);
      if (data.note) {
        setAiNote(data.note);
      }
    } catch (err: any) {
      alert(`AI Sorting suggestion failed: ${err.message}`);
    } finally {
      setAiLoading(false);
    }
  };

  const handleAIApplySorting = async () => {
    if (!aiSortingSuggestions) return;
    const confirm = window.confirm('Apply AI organization structure? Existing channels will be moved, and recommended new ones will be created if enabled.');
    if (!confirm) return;
    setAiBuilding(true);

    try {
      const res = await fetchAuth(`${API_BASE}/ai/apply-sorting`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ 
          suggestion: aiSortingSuggestions,
          cleanLeftovers,
          removeDuplicates,
          createMissing
          , aiPasscode
        })
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);

      setSaveStatus({ type: 'success', msg: data.message });
      setTimeout(() => setSaveStatus({ type: null, msg: null }), 3000);
      setAiUndoAvailable(Boolean(data.undoAvailable));
      setAiSortingSuggestions(null);
      initFetch(); // Reload channels layout
    } catch (err: any) {
      alert(`AI Apply Sorting error: ${err.message}`);
    } finally {
      setAiBuilding(false);
    }
  };

  const handleAIUndoSorting = async () => {
    if (!window.confirm('Undo the most recent AI organization? Moved channels and AI-created channels will be restored.')) return;
    setAiBuilding(true);
    try {
      const res = await fetchAuth(`${API_BASE}/ai/undo-sorting`, { method: 'POST' });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);
      setSaveStatus({ type: 'success', msg: data.message });
      setTimeout(() => setSaveStatus({ type: null, msg: null }), 4000);
      setAiUndoAvailable(false);
      initFetch();
    } catch (err: any) {
      alert(`AI Undo error: ${err.message}`);
    } finally {
      setAiBuilding(false);
    }
  };

  const handleAIGeneratePost = async () => {
    if (!aiPostPrompt.trim()) {
      alert('Write a short idea for the post first.');
      return;
    }
    if (broadcasterPostType === 'poll') {
      alert('AI drafting is available for text and embed posts. Choose one of those formats first.');
      return;
    }
    setAiPostLoading(true);
    try {
      const res = await fetchAuth(`${API_BASE}/ai/generate-post`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ prompt: aiPostPrompt, postType: broadcasterPostType, geminiApiKey })
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);
      if (broadcasterPostType === 'text') setBroadcasterTextContent(data.draft.content);
      else {
        setBroadcasterEmbedTitle(data.draft.title);
        setBroadcasterTextContent(data.draft.description);
        setBroadcasterEmbedColor(data.draft.color);
      }
      setSaveStatus({ type: 'success', msg: 'AI draft added. Review it before posting.' });
      setTimeout(() => setSaveStatus({ type: null, msg: null }), 3000);
    } catch (err: any) {
      alert(`AI post generation failed: ${err.message}`);
    } finally {
      setAiPostLoading(false);
    }
  };

  // Tab 8: Server Broadcaster Submission
  const handleBroadcast = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!broadcasterChannelId) {
      alert('Please select a target channel.');
      return;
    }
    setBroadcasterLoading(true);

    const filteredOptions = broadcasterPollOptions.filter(opt => opt.text.trim() !== '');

    if (broadcasterPostType === 'poll' && filteredOptions.length < 2) {
      alert('Please provide at least 2 non-empty poll options.');
      setBroadcasterLoading(false);
      return;
    }

    try {
      const res = await fetchAuth(`${API_BASE}/broadcaster/post`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          channelId: broadcasterChannelId,
          postType: broadcasterPostType,
          textContent: broadcasterTextContent,
          embedTitle: broadcasterEmbedTitle,
          embedColor: broadcasterEmbedColor,
          pollQuestion: broadcasterPollQuestion,
          pollOptions: filteredOptions,
          pollDuration: broadcasterPollDuration,
          imageUrl: broadcasterImageUrl,
          imageBase64: broadcasterImageBase64
        })
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to post message');

      setSaveStatus({ type: 'success', msg: data.message });
      setTimeout(() => setSaveStatus({ type: null, msg: null }), 3000);
      
      // Reset form states
      setBroadcasterTextContent('');
      setBroadcasterEmbedTitle('');
      setBroadcasterPollQuestion('');
      setBroadcasterPollOptions([
        { text: '', emoji: '' },
        { text: '', emoji: '' }
      ]);
      setBroadcasterImageUrl('');
      setBroadcasterImageBase64('');
      setBroadcasterImageName('');
    } catch (err: any) {
      alert(err.message);
    } finally {
      setBroadcasterLoading(false);
    }
  };

  const saveVerificationSettings = async () => {
    await handleSave(`${API_BASE}/settings/verification`, {
      enabled: verifyEnabled,
      channelId: verifyChannelId,
      roleId: verifyRoleId,
      embedTitle: verifyEmbedTitle,
      embedDescription: verifyEmbedDescription,
      embedColor: verifyEmbedColor
    }, 'Verification settings saved!');
  };

  const sendVerificationEmbed = async () => {
    if (!verifyChannelId || !verifyRoleId) {
      alert('Please configure channel and role first.');
      return;
    }
    setVerifySending(true);
    try {
      const res = await fetchAuth(`${API_BASE}/verification/send`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' }
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed');
      setSaveStatus({ type: 'success', msg: data.message });
      setTimeout(() => setSaveStatus({ type: null, msg: null }), 3000);
    } catch (err: any) {
      alert(err.message);
    } finally {
      setVerifySending(false);
    }
  };

  const saveButtonPanels = async (updated: ButtonRolePanel[]) => {
    setButtonRolePanels(updated);
    handleSave(`${API_BASE}/settings/button-panels`, { panels: updated }, 'Button roles panels saved!');
  };

  const sendButtonPanel = async (panel: ButtonRolePanel) => {
    try {
      setRoleLoading(true);
      const res = await fetchAuth(`${API_BASE}/button-panels/send`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(panel)
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to send button panel');
      alert('✅ Button panel posted successfully to Discord and saved!');
      if (data.settings && data.settings.buttonRolePanels) {
        setButtonRolePanels(data.settings.buttonRolePanels);
      }
      setPanelName('');
      setPanelChannelId('');
      setPanelEmbedTitle('🎭 Self-Assign Roles');
      setPanelEmbedDescription('Click the buttons below to assign or remove roles!');
      setPanelEmbedColor('#1687ff');
      setPanelButtons([]);
    } catch (err: any) {
      alert(`❌ Error sending button panel: ${err.message}`);
    } finally {
      setRoleLoading(false);
    }
  };

  const fetchChannelPermissions = async (chanId: string) => {
    if (!chanId) return;
    setPermLoading(true);
    try {
      const res = await fetchAuth(`${API_BASE}/guild/channels/${chanId}/permissions`);
      if (res.ok) {
        const data = await res.json();
        setPermIsPrivate(data.isPrivate);
        setPermAllowedRoles(data.allowedRoles);
      } else {
        const data = await res.json();
        alert(`❌ Failed to fetch channel permissions: ${data.error}`);
      }
    } catch (err: any) {
      alert(`❌ Error: ${err.message}`);
    } finally {
      setPermLoading(false);
    }
  };

  const saveChannelPermissions = async () => {
    if (!permChannelId) return;
    setPermSaving(true);
    try {
      const res = await fetchAuth(`${API_BASE}/guild/channels/${permChannelId}/permissions`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          isPrivate: permIsPrivate,
          allowedRoles: permAllowedRoles
        })
      });
      if (res.ok) {
        alert('✅ Channel visibility permissions updated successfully in Discord!');
      } else {
        const data = await res.json();
        alert(`❌ Failed to update permissions: ${data.error}`);
      }
    } catch (err: any) {
      alert(`❌ Error saving permissions: ${err.message}`);
    } finally {
      setPermSaving(false);
    }
  };

  const saveAiChatSettings = async () => {
    setAiChatSaving(true);
    await handleSave(`${API_BASE}/settings/ai-chatbot`, {
      enabled: aiChatEnabled,
      channelId: aiChatChannelId,
      replyOnMention: aiChatReplyOnMention,
      instructions: aiChatInstructions,
      modelName: aiChatModelName,
      provider: aiChatProvider,
      groqApiKey: aiChatGroqApiKey,
      filterEnabled: aiChatFilterEnabled
    }, 'AI Chatbot settings saved successfully!');
    setAiChatSaving(false);
  };

  // Local storage save for personal gemini API key
  const handleSaveGeminiKey = (val: string) => {
    setGeminiApiKey(val);
    localStorage.setItem('gemini_api_key', val);
  };

  const slowmodeLabel = (sec: number) => {
    if (sec === 0) return 'Off';
    if (sec < 60) return `${sec}s`;
    const min = Math.floor(sec / 60);
    const rem = sec % 60;
    return rem === 0 ? `${min}m` : `${min}m ${rem}s`;
  };

  const membersPerPage = 10;
  const filteredMembers = members.filter(member => `${member.username} ${member.tag}`.toLowerCase().includes(memberSearch.toLowerCase())).sort((a, b) => {
    if (memberSort === 'alphabetical') return a.username.localeCompare(b.username);
    if (memberSort === 'newest') return b.joinedAtTimestamp - a.joinedAtTimestamp;
    if (memberSort === 'oldest') return a.joinedAtTimestamp - b.joinedAtTimestamp;
    return b.level - a.level || b.xp - a.xp;
  });
  const memberPageCount = Math.max(1, Math.ceil(filteredMembers.length / membersPerPage));
  const visibleMembers = filteredMembers.slice((Math.min(memberPage, memberPageCount) - 1) * membersPerPage, Math.min(memberPage, memberPageCount) * membersPerPage);

  // AUTHENTICATION LOGIN PORTAL RENDER
  if (!token) {
    return (
      <div style={{
        display: 'flex', justifyContent: 'center', alignItems: 'center', height: '100vh',
        background: 'var(--bg-color)', transition: 'background-color var(--transition-normal)'
      }}>
        {/* Theme Switcher in Login Screen */}
        <button 
          className="btn btn-secondary" 
          onClick={() => setTheme(theme === 'light' ? 'dark' : 'light')}
          style={{ position: 'absolute', top: '20px', right: '20px', padding: '6px 12px', fontSize: '0.85rem' }}
        >
          {theme === 'light' ? '🌙 Dark Mode' : '☀️ Light Mode'}
        </button>

        <div className="glass-panel" style={{ width: '100%', maxWidth: '400px', margin: '20px', padding: '2.5rem', textAlign: 'center' }}>
          <div style={{ fontSize: '3.5rem', marginBottom: '10px', filter: 'drop-shadow(0 4px 10px rgba(37,99,235,0.2))' }}>🛡️</div>
          <h2 style={{ fontSize: '1.45rem', fontWeight: 800, whiteSpace: 'nowrap', marginBottom: '5px' }}>Fx Conquerors Security</h2>
          <p style={{ color: 'var(--text-secondary)', fontSize: '0.9rem', marginBottom: '2rem' }}>Only server administrators can log in.</p>

          <form onSubmit={handleLogin} style={{ textAlign: 'left' }}>
            {loginError && (
              <div style={{
                background: 'var(--accent-red-bg)', color: 'var(--accent-red)',
                border: '1px solid rgba(239, 68, 68, 0.2)', padding: '10px',
                borderRadius: '8px', marginBottom: '1.5rem', fontSize: '0.85rem', fontWeight: 600
              }}>
                ❌ {loginError}
              </div>
            )}

            <div className="form-group">
              <label>Admin Username</label>
              <input 
                type="text" 
                className="form-input" 
                required 
                placeholder="Enter username..." 
                value={loginUsername} 
                onChange={(e) => setLoginUsername(e.target.value)} 
              />
            </div>

            <div className="form-group" style={{ marginBottom: '2rem' }}>
              <label>Password</label>
              <input 
                type="password" 
                className="form-input" 
                required 
                placeholder="Enter password..." 
                value={loginPassword} 
                onChange={(e) => setLoginPassword(e.target.value)} 
              />
            </div>

            <button type="submit" className="btn" style={{ width: '100%', justifyContent: 'center', padding: '12px' }} disabled={loginLoading}>
              {loginLoading ? '🔑 Logging in...' : '🔓 Access Settings'}
            </button>
          </form>
        </div>
      </div>
    );
  }

  if (loading) {
    return (
      <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', height: '100vh', flexDirection: 'column', gap: '20px' }}>
        <div style={{ fontSize: '3rem', animation: 'spin 1.5s infinite linear' }}>🔄</div>
        <p style={{ color: 'var(--text-secondary)', fontFamily: 'var(--font-family)', fontWeight: 600 }}>Loading server dashboard...</p>
      </div>
    );
  }

  if (error || !botStatus) {
    return (
      <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', height: '100vh', flexDirection: 'column', gap: '20px', padding: '20px', textAlign: 'center' }}>
        <div style={{ fontSize: '4rem' }}>⚠️</div>
        <h2 style={{ color: 'var(--accent-red)' }}>Backend Connection Failed</h2>
        <p style={{ color: 'var(--text-secondary)', maxWidth: '500px' }}>{error || 'Could not fetch dashboard configuration.'}</p>
        <button className="btn btn-secondary" onClick={initFetch}>Retry Connection</button>
        <button className="btn btn-secondary" onClick={handleLogout} style={{ marginTop: '5px' }}>Log Out</button>
      </div>
    );
  }

  return (
    <div className="dashboard-layout">
      {/* Toast Save Notifications */}
      {saveStatus.msg && (
        <div style={{
          position: 'fixed', top: '20px', right: '20px', zIndex: 1000,
          background: saveStatus.type === 'success' ? 'var(--accent-green-bg)' : 'var(--accent-red-bg)',
          color: saveStatus.type === 'success' ? 'var(--accent-green)' : 'var(--accent-red)',
          border: `1px solid ${saveStatus.type === 'success' ? 'var(--accent-green)' : 'var(--accent-red)'}`,
          padding: '12px 24px', fontWeight: 600, fontSize: '0.9rem', borderRadius: '8px',
          boxShadow: '0 10px 15px -3px rgba(0, 0, 0, 0.1), 0 4px 6px -2px rgba(0, 0, 0, 0.05)',
          display: 'flex', alignItems: 'center', gap: '8px'
        }}>
          {saveStatus.type === 'success' ? '✅' : '❌'} {saveStatus.msg}
        </div>
      )}

      {/* Left Sidebar Navigation */}
      <aside className="sidebar">
        <div>
          <div className="sidebar-logo">
            <span style={{ fontSize: '2rem' }}>🛡️</span>
            <div>
              <h2 style={{ fontSize: '1.15rem', fontWeight: 800, whiteSpace: 'nowrap', margin: 0 }}>Fx Conquerors</h2>
              <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)', fontWeight: 600, display: 'block', marginTop: '2px' }}>Server Manager</span>
            </div>
          </div>

          <nav className="sidebar-nav">
            <button className={`sidebar-btn ${activeTab === 'overview' ? 'active' : ''}`} onClick={() => setActiveTab('overview')}>
              🖥️ <span>Overview</span>
            </button>
            <button className={`sidebar-btn ${activeTab === 'moderation' ? 'active' : ''}`} onClick={() => setActiveTab('moderation')}>
              ⚖️ <span>Channels & Rules</span>
            </button>
            <button className={`sidebar-btn ${activeTab === 'welcome' ? 'active' : ''}`} onClick={() => setActiveTab('welcome')}>
              👋 <span>Welcome & Goodbye</span>
            </button>
            <button className={`sidebar-btn ${activeTab === 'levels' ? 'active' : ''}`} onClick={() => setActiveTab('levels')}>
              🏆 <span>Levels & Members</span>
            </button>
            <button className={`sidebar-btn ${activeTab === 'automod' ? 'active' : ''}`} onClick={() => setActiveTab('automod')}>
              🤖 <span>Auto-Moderation</span>
            </button>
            <button className={`sidebar-btn ${activeTab === 'triggers' ? 'active' : ''}`} onClick={() => setActiveTab('triggers')}>
              💬 <span>Custom Triggers</span>
            </button>
            <button className={`sidebar-btn ${activeTab === 'aiHub' ? 'active' : ''}`} onClick={() => setActiveTab('aiHub')}>
              ✨ <span>AI Server Organizer</span>
            </button>
            <button className={`sidebar-btn ${activeTab === 'broadcaster' ? 'active' : ''}`} onClick={() => setActiveTab('broadcaster')}>
              📢 <span>Server Broadcaster</span>
            </button>
            <button
              className={`sidebar-btn mobile-more-btn ${mobileMoreOpen ? 'active' : ''}`}
              onClick={() => setMobileMoreOpen(!mobileMoreOpen)}
              aria-expanded={mobileMoreOpen}
              aria-controls="mobile-more-menu"
            >
              &hellip; <span>More</span>
            </button>
            <button className={`sidebar-btn ${activeTab === 'roles' ? 'active' : ''}`} onClick={() => setActiveTab('roles')}>
              🛡️ <span>Role Editor</span>
            </button>
            <button className={`sidebar-btn ${activeTab === 'schedule' ? 'active' : ''}`} onClick={() => setActiveTab('schedule')}>
              ⏰ <span>Daily Schedule</span>
            </button>
            <button className={`sidebar-btn ${activeTab === 'commands' ? 'active' : ''}`} onClick={() => setActiveTab('commands')}>
              ⌨️ <span>Commands</span>
            </button>
          </nav>
        </div>

        {/* Sidebar Footer Controls */}
        <div className="sidebar-footer">
          <div className="status-badge" style={{ width: '100%', marginBottom: '10px', justifyContent: 'center' }}>
            <span className={`status-dot ${botStatus.online ? 'online' : 'offline'}`}></span>
            {botStatus.online ? 'Bot Online' : 'Bot Offline'}
          </div>

          <button 
            className="btn btn-secondary" 
            onClick={() => setTheme(theme === 'light' ? 'dark' : 'light')}
            style={{ width: '100%', justifyContent: 'center', marginBottom: '8px', fontSize: '0.85rem', fontWeight: 600 }}
          >
            {theme === 'light' ? '🌙 Dark Mode' : '☀️ Light Mode'}
          </button>

          <button 
            className="btn btn-secondary btn-danger" 
            onClick={handleLogout}
            style={{ width: '100%', justifyContent: 'center', fontSize: '0.85rem', fontWeight: 600 }}
          >
            🚪 Logout
          </button>
        </div>
      </aside>

      {mobileMoreOpen && (
        <div className="mobile-more-layer" id="mobile-more-menu" role="dialog" aria-label="More dashboard options">
          <button className="mobile-more-backdrop" aria-label="Close menu" onClick={() => setMobileMoreOpen(false)} />
          <section className="mobile-more-sheet">
            <div className="mobile-sheet-handle" />
            <div className="mobile-sheet-header">
              <div>
                <p>Dashboard tools</p>
                <h3>More options</h3>
              </div>
              <button className="mobile-sheet-close" onClick={() => setMobileMoreOpen(false)} aria-label="Close menu">×</button>
            </div>
            <div className="mobile-more-grid">
              <button onClick={() => { setActiveTab('overview'); setMobileMoreOpen(false); }}>Home <span>Overview</span></button>
              <button onClick={() => { setActiveTab('moderation'); setMobileMoreOpen(false); }}>Rules <span>Channels & Rules</span></button>
              <button onClick={() => { setActiveTab('welcome'); setMobileMoreOpen(false); }}>Welcome <span>Welcome & Goodbye</span></button>
              <button onClick={() => { setActiveTab('levels'); setMobileMoreOpen(false); }}>Levels <span>Levels & Members</span></button>
              <button onClick={() => { setActiveTab('roles'); setMobileMoreOpen(false); }}>🛡️ <span>Role Editor</span></button>
              <button onClick={() => { setActiveTab('schedule'); setMobileMoreOpen(false); }}>⏰ <span>Daily Schedule</span></button>
              <button onClick={() => { setActiveTab('commands'); setMobileMoreOpen(false); }}>⌨️ <span>Commands</span></button>
              <button onClick={() => { setActiveTab('automod'); setMobileMoreOpen(false); }}>Auto-mod <span>Auto-Moderation</span></button>
              <button onClick={() => { setActiveTab('triggers'); setMobileMoreOpen(false); }}>Triggers <span>Custom Triggers</span></button>
              <button onClick={() => { setActiveTab('aiHub'); setMobileMoreOpen(false); }}>AI <span>AI Organizer</span></button>
              <button onClick={() => { setActiveTab('broadcaster'); setMobileMoreOpen(false); }}>Post <span>Broadcaster</span></button>
            </div>
            <div className="mobile-sheet-actions">
              <button className="btn btn-secondary" onClick={() => setTheme(theme === 'light' ? 'dark' : 'light')}>
                {theme === 'light' ? 'Dark mode' : 'Light mode'}
              </button>
              <button className="btn btn-danger" onClick={handleLogout}>Log out</button>
            </div>
          </section>
        </div>
      )}

      {/* Right Content Area */}
      <main className="main-content">
        {/* Top Header bar */}
        <header className="main-header">
          <div className="guild-info-bar">
            <span style={{ fontSize: '1.6rem' }}>🏠</span>
            <div>
              <h2>{botStatus.guildName}</h2>
              <p style={{ fontSize: '0.75rem', color: 'var(--text-muted)', margin: 0 }}>Connected Discord Server</p>
            </div>
          </div>

          <div style={{ display: 'flex', gap: '10px' }}>
            <div className="status-badge">
              📶 Latency: <span style={{ color: 'var(--accent-cyan)', marginLeft: '4px' }}>{botStatus.ping} ms</span>
            </div>
          </div>
        </header>

        {/* Warning Modal for warning lists detail */}
        {selectedUserWarnings && (
          <div style={{
            position: 'fixed', top: 0, left: 0, width: '100vw', height: '100vh',
            background: 'rgba(0,0,0,0.5)', backdropFilter: 'blur(4px)', display: 'flex',
            justifyContent: 'center', alignItems: 'center', zIndex: 1000
          }}>
            <div className="glass-panel" style={{ width: '500px', maxWidth: '90%' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderBottom: '1px solid var(--panel-border)', paddingBottom: '10px', marginBottom: '15px' }}>
                <h3 style={{ margin: 0 }}>⚠️ Warnings History for @{selectedUserWarnings.username}</h3>
                <button className="btn btn-secondary" style={{ padding: '2px 8px' }} onClick={() => setSelectedUserWarnings(null)}>×</button>
              </div>

              <div style={{ maxHeight: '250px', overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: '8px', marginBottom: '20px' }}>
                {selectedUserWarnings.list.length === 0 ? (
                  <p style={{ color: 'var(--text-muted)', textAlign: 'center', padding: '20px' }}>No warnings on record.</p>
                ) : (
                  selectedUserWarnings.list.map(warn => (
                    <div key={warn.id} style={{ background: 'rgba(0,0,0,0.02)', border: '1px solid var(--panel-border)', padding: '10px', borderRadius: '6px' }}>
                      <div style={{ fontWeight: 600, fontSize: '0.9rem' }}>{warn.reason}</div>
                      <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>Date: {warn.timestamp}</div>
                    </div>
                  ))
                )}
              </div>

              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '10px' }}>
                <button className="btn btn-secondary" onClick={() => setSelectedUserWarnings(null)}>Close</button>
                <button className="btn btn-danger" disabled={selectedUserWarnings.list.length === 0} onClick={() => handleClearWarnings(selectedUserWarnings.id)}>🧹 Clear All Warnings</button>
              </div>
            </div>
          </div>
        )}

        {/* Moderation Action Modal */}
        {activeModModal && (
          <div style={{
            position: 'fixed', top: 0, left: 0, width: '100vw', height: '100vh',
            background: 'rgba(0,0,0,0.5)', backdropFilter: 'blur(4px)', display: 'flex',
            justifyContent: 'center', alignItems: 'center', zIndex: 1000
          }}>
            <div className="glass-panel" style={{ width: '480px', maxWidth: '90%' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderBottom: '1px solid var(--panel-border)', paddingBottom: '10px', marginBottom: '15px' }}>
                <h3 style={{ margin: 0 }}>🛡️ Moderation Action: {activeModModal.action.toUpperCase()}</h3>
                <button className="btn btn-secondary" style={{ padding: '2px 8px' }} onClick={() => { setActiveModModal(null); setModReason(''); setModAnnounceMessage(''); setModNoticeChannelId(''); }}>×</button>
              </div>

              <div style={{ marginBottom: '14px' }}>
                <strong>Target User:</strong> @{activeModModal.username} <span style={{ color: 'var(--text-secondary)', fontSize: '0.8rem' }}>({activeModModal.userId})</span>
              </div>

              <div className="form-group" style={{ marginBottom: '15px' }}>
                <label>Reason for {activeModModal.action}</label>
                <input 
                  className="form-input" 
                  value={modReason} 
                  onChange={e => setModReason(e.target.value)} 
                  placeholder={`e.g. Rule violation / spamming`} 
                />
              </div>

              <div className="form-group" style={{ marginBottom: '15px' }}>
                <label>Target Channel for Chat Announcement (Optional)</label>
                <select className="form-select" value={modNoticeChannelId} onChange={e => {
                  setModNoticeChannelId(e.target.value);
                  if (e.target.value) {
                    let actionWord = 'unbanned';
                    if (activeModModal.action === 'warn') actionWord = 'warned';
                    else if (activeModModal.action === 'kick') actionWord = 'kicked';
                    else if (activeModModal.action === 'ban') actionWord = 'banned';
                    else if (activeModModal.action === 'unwarn') actionWord = 'unwarned';

                    if (activeModModal.action === 'unwarn') {
                      setModAnnounceMessage(`✅ {user}'s warning has been removed. Reason: ${modReason || '[Reason]'}`);
                    } else if (activeModModal.action === 'ban') {
                      setModAnnounceMessage(`⚠️ {user} has been **banned** (is not allowed to join again) for: ${modReason || '[Reason]'}`);
                    } else {
                      setModAnnounceMessage(`⚠️ {user} has been **${actionWord}** for: ${modReason || '[Reason]'}`);
                    }
                  } else {
                    setModAnnounceMessage('');
                  }
                }}>
                  <option value="">-- Do not post announcement in chat --</option>
                  {channels.filter(ch => ch.type !== 2).map(ch => (
                    <option key={ch.id} value={ch.id}>#{ch.name}</option>
                  ))}
                </select>
              </div>

              {modNoticeChannelId && (
                <div className="form-group" style={{ marginBottom: '20px' }}>
                  <label>Custom Announcement Message</label>
                  <textarea 
                    className="form-textarea" 
                    value={modAnnounceMessage} 
                    onChange={e => setModAnnounceMessage(e.target.value)} 
                    placeholder="Use {user} to mention/ping the member in chat."
                  />
                  <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>Use <b>{`{user}`}</b> to format member reference.</span>
                </div>
              )}

              <div style={{ display: 'flex', gap: '10px' }}>
                <button className="btn btn-secondary" style={{ flex: 1 }} onClick={() => { setActiveModModal(null); setModReason(''); setModAnnounceMessage(''); setModNoticeChannelId(''); }}>Cancel</button>
                <button 
                  className={`btn ${activeModModal.action === 'ban' ? 'btn-danger' : 'btn-primary'}`} 
                  style={{ flex: 1, justifyContent: 'center' }} 
                  disabled={!modReason.trim()} 
                  onClick={submitModerationAction}
                >
                  Confirm {activeModModal.action.toUpperCase()}
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Selected Tab Content */}
        <div>
          {/* TAB CONTENT: Overview */}
          {activeTab === 'overview' && (
            <div>
              <div className="grid-3">
                <div className="glass-panel stat-card">
                  <div className="stat-icon">📈</div>
                  <div className="stat-info">
                    <h3>Connected Server</h3>
                    <p>{botStatus.guildName}</p>
                  </div>
                </div>

                <div className="glass-panel stat-card">
                  <div className="stat-icon">🏷️</div>
                  <div className="stat-info">
                    <h3>Bot Username</h3>
                    <p>{botStatus.tag}</p>
                  </div>
                </div>

                <div className="glass-panel stat-card">
                  <div className="stat-icon">📁</div>
                  <div className="stat-info">
                    <h3>Configured Channels</h3>
                    <p>{photoOnlyChannels.length} Photo / {Object.keys(slowmodeChannels).filter(id => slowmodeChannels[id] > 0).length} Slow</p>
                  </div>
                </div>
              </div>

              <div className="grid-2">
                <div className="glass-panel">
                  <h2 style={{ marginBottom: '1rem', borderBottom: '1px solid var(--panel-border)', paddingBottom: '8px' }}>🤖 Moderation Logs</h2>
                  <p style={{ color: 'var(--text-secondary)', fontSize: '0.9rem', marginBottom: '1.5rem' }}>
                    Set up an audit log channel in your Discord. The bot will automatically output deleted messages, edited messages, and member status shifts inside this channel.
                  </p>

                  <div className="form-group">
                    <label>Audit Log Target Channel</label>
                    <select className="form-select" value={auditLogChannelId} onChange={(e) => setAuditLogChannelId(e.target.value)}>
                      <option value="">-- Deactivated (No Logging) --</option>
                      {channels.filter(ch => ch.type !== 2).map(ch => (
                        <option key={ch.id} value={ch.id}>#{ch.name}</option>
                      ))}
                    </select>
                  </div>

                  <button className="btn" onClick={saveAuditSettings}>Save Logs Config</button>
                </div>

                <div className="glass-panel" style={{ display: 'flex', flexDirection: 'column' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem', borderBottom: '1px solid var(--panel-border)', paddingBottom: '8px' }}>
                    <h2>💻 Live Activity Monitor <span style={{ color: 'var(--text-muted)', fontSize: '0.7rem', fontWeight: 700 }}>(IST)</span></h2>
                    <button className="btn btn-secondary" style={{ padding: '4px 10px', fontSize: '0.8rem' }} onClick={() => setLogs([])}>Clear Screen</button>
                  </div>
                  <div className="logs-box">
                    {logs.length === 0 ? (
                      <div className="empty-state">
                        <span className="empty-state-icon">📡</span>
                        Waiting for events... Try writing in Discord server!
                      </div>
                    ) : (
                      logs.map((log, idx) => (
                        <div key={idx} className={`log-line ${log.level}`}>
                          <span className="log-time">[{log.timestamp}]</span>
                          <span className="log-content">{log.message}</span>
                        </div>
                      ))
                    )}
                    <div ref={logsEndRef} />
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* TAB CONTENT: Moderation */}
          {activeTab === 'moderation' && (
            <div className="glass-panel">
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.5rem', borderBottom: '1px solid var(--panel-border)', paddingBottom: '10px' }}>
                <div>
                  <h2>⚖️ Channels Moderation Rules</h2>
                  <p style={{ color: 'var(--text-secondary)', fontSize: '0.9rem' }}>Configure slowmode intervals and block general text messaging inside specific media-only channels.</p>
                </div>
                <button className="btn" onClick={saveModerationSettings}>Save Moderation Settings</button>
              </div>

              <div className="form-group" style={{ maxWidth: '480px' }}><label>Public moderation notice channel (optional)</label><select className="form-select" value={moderationNoticeChannelId} onChange={e => setModerationNoticeChannelId(e.target.value)}><option value="">-- Do not post public notices --</option>{channels.filter(ch => ch.type !== 2).map(ch => <option key={ch.id} value={ch.id}>#{ch.name}</option>)}</select><span style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>Warn, kick and ban actions will post the user and reason here.</span></div>

              <div className="table-container">
                <table className="custom-table">
                  <thead>
                    <tr>
                      <th>Channel Name</th>
                      <th>📸 Photo-Only Mode</th>
                      <th>⏱️ Native Slowmode Duration</th>
                      <th style={{ textAlign: 'right' }}>🧙‍♂️ Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {channels.length === 0 ? (
                      <tr>
                        <td colSpan={4} style={{ textAlign: 'center', padding: '30px', color: 'var(--text-muted)' }}>No channels found.</td>
                      </tr>
                    ) : (
                      channels.map(ch => {
                        const isPhotoOnly = photoOnlyChannels.includes(ch.id);
                        const slowTime = slowmodeChannels[ch.id] !== undefined ? slowmodeChannels[ch.id] : ch.slowmode;
                        
                        return (
                          <tr key={ch.id}>
                            <td style={{ fontWeight: 600, color: 'var(--text-primary)' }}>
                              {ch.type === 2 ? `🔊 ${ch.name}` : `# ${ch.name}`}
                            </td>
                            {ch.type === 2 ? (
                              <td colSpan={2} style={{ color: 'var(--text-muted)', fontSize: '0.85rem', fontStyle: 'italic', paddingLeft: '24px' }}>
                                Voice Channel (Moderation settings not applicable)
                              </td>
                            ) : (
                              <>
                                <td>
                                  <label className="switch">
                                    <input type="checkbox" checked={isPhotoOnly} onChange={() => handlePhotoOnlyToggle(ch.id)} />
                                    <span className="slider"></span>
                                  </label>
                                </td>
                                <td>
                                  <div className="range-container">
                                    <input type="range" className="range-input" min="0" max="600" step="5" value={slowTime} onChange={(e) => handleSlowmodeChange(ch.id, parseInt(e.target.value))} />
                                    <span className="range-value">{slowmodeLabel(slowTime)}</span>
                                  </div>
                                </td>
                              </>
                            )}
                            <td style={{ textAlign: 'right' }}>
                              <div style={{ display: 'inline-flex', gap: '8px' }}>
                                <button className="btn btn-secondary" style={{ padding: '6px 12px', fontSize: '0.8rem', border: '1px solid rgba(6,182,212,0.3)', color: 'var(--accent-cyan)' }} onClick={() => handleWebAIRename(ch.id, ch.name)}>✨ AI Rename</button>
                                {ch.type !== 2 && (
                                  <button className="btn btn-secondary" style={{ padding: '6px 12px', fontSize: '0.8rem' }} onClick={() => handleWebPurge(ch.id)}>🧹 Purge Chat</button>
                                )}
                              </div>
                            </td>
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                </table>
              </div>

              <div style={{ marginTop: '30px', paddingTop: '20px', borderTop: '1px solid var(--panel-border)' }}>
                <h3 style={{ marginBottom: '15px' }}>🛡️ Moderation Action Logs</h3>
                <div className="table-container">
                  <table className="custom-table">
                    <thead>
                      <tr>
                        <th>User</th>
                        <th>Action</th>
                        <th>Reason</th>
                        <th>Timestamp</th>
                      </tr>
                    </thead>
                    <tbody>
                      {!botStatus?.settings?.moderationLogs || botStatus.settings.moderationLogs.length === 0 ? (
                        <tr>
                          <td colSpan={4} style={{ textAlign: 'center', padding: '16px', color: 'var(--text-muted)' }}>No logs recorded.</td>
                        </tr>
                      ) : (
                        [...botStatus.settings.moderationLogs].reverse().slice(0, 15).map(log => (
                          <tr key={log.id}>
                            <td style={{ fontWeight: 600 }}>{log.userTag} <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>({log.userId})</span></td>
                            <td><span className={`pill ${log.action === 'ban' ? 'red' : log.action === 'kick' ? 'orange' : 'yellow'}`}>{log.action.toUpperCase()}</span></td>
                            <td>{log.reason}</td>
                            <td style={{ color: 'var(--text-muted)', fontSize: '0.8rem' }}>{log.timestamp}</td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

          {/* TAB CONTENT: Welcome & Goodbye */}
          {activeTab === 'welcome' && (
            <div className="grid-2">
              <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
                <div className="glass-panel">
                  <h2 style={{ marginBottom: '1rem', borderBottom: '1px solid var(--panel-border)', paddingBottom: '8px' }}>👋 Welcome Greetings Settings</h2>
                  
                  <div className="form-group">
                    <div className="toggle-wrapper">
                      <div className="toggle-label-desc">
                        <h4>Enable Welcome Messages</h4>
                        <p>Send a message when a new member joins.</p>
                      </div>
                      <label className="switch">
                        <input type="checkbox" checked={welcomeSettings.enabled} onChange={(e) => setWelcomeSettings({ ...welcomeSettings, enabled: e.target.checked })} />
                        <span className="slider"></span>
                      </label>
                    </div>
                  </div>

                  <div className="form-group">
                    <label>Welcome Channel Target</label>
                    <select className="form-select" disabled={!welcomeSettings.enabled} value={welcomeSettings.channelId} onChange={(e) => setWelcomeSettings({ ...welcomeSettings, channelId: e.target.value })}>
                      <option value="">-- Select Channel --</option>
                      {channels.filter(ch => ch.type !== 2).map(ch => (
                        <option key={ch.id} value={ch.id}>#{ch.name}</option>
                      ))}
                    </select>
                  </div>

                  <div className="form-group">
                    <label>Welcome Message Template</label>
                    <textarea className="form-textarea" disabled={!welcomeSettings.enabled} value={welcomeSettings.message} onChange={(e) => setWelcomeSettings({ ...welcomeSettings, message: e.target.value })} placeholder="Welcome to the server, {user}!" />
                    <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>Use <b>{`{user}`}</b> or <b>{`{mention}`}</b> to mention, <b>{`{username}`}</b> for clean username, <b>{`{displayName}`}</b> for nickname, <b>{`{server}`}</b> for server name.</span>
                  </div>
                  <div className="form-group"><div className="toggle-wrapper"><div className="toggle-label-desc"><h4>Avatar welcome card</h4><p>Send a rich welcome embed with the member avatar and member number.</p></div><label className="switch"><input type="checkbox" checked={welcomeSettings.embedStyle !== false} onChange={e => setWelcomeSettings({ ...welcomeSettings, embedStyle: e.target.checked })} /><span className="slider"></span></label></div></div>

                  <div className="form-group">
                    <label>Automatic Role on Join (Auto-role)</label>
                    <select className="form-select" value={welcomeSettings.autoRoleId} onChange={(e) => setWelcomeSettings({ ...welcomeSettings, autoRoleId: e.target.value })}>
                      <option value="">-- No Auto-Role --</option>
                      {roles.map(role => (
                        <option key={role.id} value={role.id}>{role.name}</option>
                      ))}
                    </select>
                  </div>

                  <button className="btn" onClick={saveWelcomeSettings}>Save Welcome settings</button>
                </div>

                <div className="glass-panel">
                  <h2 style={{ marginBottom: '1rem', borderBottom: '1px solid var(--panel-border)', paddingBottom: '8px' }}>🚪 Goodbye/Leave Message Settings</h2>
                  
                  <div className="form-group">
                    <div className="toggle-wrapper">
                      <div className="toggle-label-desc">
                        <h4>Enable Goodbye Messages</h4>
                        <p>Send a message when a member leaves the server.</p>
                      </div>
                      <label className="switch">
                        <input type="checkbox" checked={leaveSettings.enabled} onChange={(e) => setLeaveSettings({ ...leaveSettings, enabled: e.target.checked })} />
                        <span className="slider"></span>
                      </label>
                    </div>
                  </div>

                  <div className="form-group">
                    <label>Goodbye Channel Target</label>
                    <select className="form-select" disabled={!leaveSettings.enabled} value={leaveSettings.channelId} onChange={(e) => setLeaveSettings({ ...leaveSettings, channelId: e.target.value })}>
                      <option value="">-- Select Channel --</option>
                      {channels.filter(ch => ch.type !== 2).map(ch => (
                        <option key={ch.id} value={ch.id}>#{ch.name}</option>
                      ))}
                    </select>
                  </div>

                  <div className="form-group">
                    <label>Goodbye Message Template</label>
                    <textarea className="form-textarea" disabled={!leaveSettings.enabled} value={leaveSettings.message} onChange={(e) => setLeaveSettings({ ...leaveSettings, message: e.target.value })} placeholder="Goodbye {user}, we will miss you!" />
                    <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>Use <b>{`{user}`}</b> or <b>{`{username}`}</b> for clean username, <b>{`{displayName}`}</b> for nickname, <b>{`{mention}`}</b> for mention, <b>{`{server}`}</b> for server name.</span>
                  </div>

                  <button className="btn" onClick={saveLeaveSettings}>Save Goodbye settings</button>
                </div>
              </div>

              <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
                <div className="glass-panel" style={{ height: 'fit-content' }}>
                  <h2 style={{ marginBottom: '1rem', borderBottom: '1px solid var(--panel-border)', paddingBottom: '8px' }}>🎭 Reaction Roles Registry</h2>
                  <p style={{ color: 'var(--text-secondary)', fontSize: '0.85rem', marginBottom: '1.5rem' }}>Assign roles automatically when members react to messages.</p>

                  <form onSubmit={addReactionRole} style={{ background: 'rgba(0,0,0,0.02)', padding: '15px', borderRadius: '8px', border: '1px solid var(--panel-border)', marginBottom: '1.5rem' }}>
                    <h4 style={{ marginBottom: '10px', fontSize: '0.9rem' }}>Add New Reaction Role</h4>
                    <div className="form-group" style={{ marginBottom: '10px' }}>
                      <input type="text" className="form-input" required placeholder="Message ID" value={newReactMsgId} onChange={(e) => setNewReactMsgId(e.target.value)} />
                    </div>
                    <div className="grid-2" style={{ gap: '10px', marginBottom: '10px' }}>
                      <input type="text" className="form-input" required placeholder="Emoji (e.g. 👍)" value={newReactEmoji} onChange={(e) => setNewReactEmoji(e.target.value)} />
                      <select className="form-select" required value={newReactRoleId} onChange={(e) => setNewReactRoleId(e.target.value)}>
                        <option value="">-- Choose Role --</option>
                        {roles.map(role => (
                          <option key={role.id} value={role.id}>{role.name}</option>
                        ))}
                      </select>
                    </div>
                    <button type="submit" className="btn" style={{ width: '100%', justifyContent: 'center' }}>+ Add Reaction Role</button>
                  </form>

                  <div className="table-container">
                    <table className="custom-table" style={{ fontSize: '0.85rem' }}>
                      <thead>
                        <tr>
                          <th>Message ID</th>
                          <th>Emoji</th>
                          <th>Grant Role</th>
                          <th>Action</th>
                        </tr>
                      </thead>
                      <tbody>
                        {reactionRoles.length === 0 ? (
                          <tr>
                            <td colSpan={4} style={{ textAlign: 'center', color: 'var(--text-muted)' }}>No reaction roles configured.</td>
                          </tr>
                        ) : (
                          reactionRoles.map((rr, idx) => {
                            const roleName = roles.find(r => r.id === rr.roleId)?.name || rr.roleId;
                            return (
                              <tr key={idx}>
                                <td style={{ fontFamily: 'var(--font-mono)' }}>{rr.messageId.substring(0, 10)}...</td>
                                <td style={{ fontSize: '1.1rem' }}>{rr.emoji}</td>
                                <td><span className="pill cyan">{roleName}</span></td>
                                <td>
                                  <button className="btn btn-danger" style={{ padding: '4px 8px', fontSize: '0.75rem' }} onClick={() => deleteReactionRole(idx)}>🗑️</button>
                                </td>
                              </tr>
                            );
                          })
                        )}
                      </tbody>
                    </table>
                  </div>
                </div>

                <div className="glass-panel">
                  <div style={{ marginBottom: '1rem', borderBottom: '1px solid var(--panel-border)', paddingBottom: '8px' }}>
                    <h2 style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>🛡️ Verification System</h2>
                    <p style={{ color: 'var(--text-secondary)', fontSize: '0.85rem' }}>
                      Setup a verification button in a channel. Clicking it grants access.
                    </p>
                  </div>

                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '15px', padding: '10px 12px', background: 'rgba(0,0,0,0.02)', borderRadius: '6px', border: '1px solid var(--panel-border)' }}>
                    <span style={{ fontSize: '0.85rem', fontWeight: 600 }}>Enable Verification</span>
                    <label className="switch" style={{ width: '40px', height: '22px' }}>
                      <input type="checkbox" checked={verifyEnabled} onChange={(e) => setVerifyEnabled(e.target.checked)} />
                      <span className="slider"></span>
                    </label>
                  </div>

                  <div className="form-group" style={{ marginBottom: '10px' }}>
                    <label style={{ fontSize: '0.75rem', fontWeight: 600 }}>Verification Channel</label>
                    <select className="form-select" style={{ padding: '6px 10px', fontSize: '0.85rem' }} value={verifyChannelId} onChange={(e) => setVerifyChannelId(e.target.value)} disabled={!verifyEnabled}>
                      <option value="">-- Select Channel --</option>
                      {channels.filter(ch => ch.type !== 2).map(ch => (
                        <option key={ch.id} value={ch.id}>#{ch.name}</option>
                      ))}
                    </select>
                  </div>

                  <div className="form-group" style={{ marginBottom: '10px' }}>
                    <label style={{ fontSize: '0.75rem', fontWeight: 600 }}>Role to Assign on Verify</label>
                    <select className="form-select" style={{ padding: '6px 10px', fontSize: '0.85rem' }} value={verifyRoleId} onChange={(e) => setVerifyRoleId(e.target.value)} disabled={!verifyEnabled}>
                      <option value="">-- Select Role --</option>
                      {roles.map(role => (
                        <option key={role.id} value={role.id}>{role.name}</option>
                      ))}
                    </select>
                  </div>

                  <div className="form-group" style={{ marginBottom: '10px' }}>
                    <label style={{ fontSize: '0.75rem', fontWeight: 600 }}>Embed Title</label>
                    <input type="text" className="form-input" style={{ padding: '6px 10px', fontSize: '0.85rem' }} value={verifyEmbedTitle} onChange={(e) => setVerifyEmbedTitle(e.target.value)} disabled={!verifyEnabled} />
                  </div>

                  <div className="form-group" style={{ marginBottom: '10px' }}>
                    <label style={{ fontSize: '0.75rem', fontWeight: 600 }}>Embed Description</label>
                    <textarea className="form-textarea" style={{ padding: '6px 10px', fontSize: '0.85rem', minHeight: '60px' }} value={verifyEmbedDescription} onChange={(e) => setVerifyEmbedDescription(e.target.value)} disabled={!verifyEnabled} />
                  </div>

                  <div className="form-group" style={{ marginBottom: '15px' }}>
                    <label style={{ display: 'flex', alignItems: 'center', gap: '10px', fontSize: '0.85rem', fontWeight: 600 }}>
                      Embed Color:
                      <input type="color" style={{ border: 'none', background: 'none', cursor: 'pointer', width: '30px', height: '30px' }} value={verifyEmbedColor} onChange={(e) => setVerifyEmbedColor(e.target.value)} disabled={!verifyEnabled} />
                    </label>
                  </div>

                  <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                    <button className="btn" style={{ justifyContent: 'center', padding: '10px' }} onClick={saveVerificationSettings}>💾 Save Settings</button>
                    <button className="btn" style={{ justifyContent: 'center', padding: '10px', background: 'var(--accent-green)', color: '#fff' }} onClick={sendVerificationEmbed} disabled={verifySending || !verifyEnabled || !verifyChannelId || !verifyRoleId}>
                      {verifySending ? '📤 Sending...' : '📤 Send Verify Button to Channel'}
                    </button>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* TAB CONTENT: Levels & Leaderboard */}
          {activeTab === 'levels' && (
            <div className="grid-2" style={{ gridTemplateColumns: '1fr 2fr' }}>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
                
                {/* Accordion Item: Levels Config */}
                <div className="glass-panel" style={{ padding: '15px' }}>
                  <div 
                    style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', cursor: 'pointer' }}
                    onClick={() => setLevelsAccordionOpen(levelsAccordionOpen === 'config' ? 'config' : 'config')}
                  >
                    <h3 style={{ margin: 0, fontSize: '1rem', display: 'flex', alignItems: 'center', gap: '8px' }}>
                      🏆 Levels Config
                    </h3>
                    <span style={{ fontSize: '0.8rem' }}>{levelsAccordionOpen === 'config' ? '▼' : '▶'}</span>
                  </div>
                  
                  {levelsAccordionOpen === 'config' && (
                    <div style={{ marginTop: '15px', borderTop: '1px solid var(--panel-border)', paddingTop: '15px' }}>
                      <div className="form-group">
                        <div className="toggle-wrapper">
                          <div className="toggle-label-desc">
                            <span style={{ fontWeight: 600, fontSize: '0.875rem' }}>Enable Leveling System</span>
                          </div>
                          <label className="switch" style={{ width: '40px', height: '22px' }}>
                            <input type="checkbox" checked={levelingEnabled} onChange={(e) => setLevelingEnabled(e.target.checked)} />
                            <span className="slider"></span>
                          </label>
                        </div>
                      </div>

                      <div className="form-group">
                        <label style={{ fontSize: '0.75rem', fontWeight: 600 }}>Level Up Announcement Template</label>
                        <textarea className="form-textarea" style={{ fontSize: '0.85rem', padding: '6px 10px', minHeight: '60px' }} disabled={!levelingEnabled} value={levelUpMessage} onChange={(e) => setLevelUpMessage(e.target.value)} />
                        <span style={{ fontSize: '0.7rem', color: 'var(--text-muted)' }}>Use <b>{`{user}`}</b> and <b>{`{level}`}</b>.</span>
                      </div>

                      <button className="btn" style={{ width: '100%', justifyContent: 'center', padding: '8px' }} onClick={saveLevelingSettings}>Save Configurations</button>
                    </div>
                  )}
                </div>

                {/* Accordion Item: Warned Users */}
                <div className="glass-panel" style={{ padding: '15px' }}>
                  <div 
                    style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', cursor: 'pointer' }}
                    onClick={() => setLevelsAccordionOpen(levelsAccordionOpen === 'warns' ? 'config' : 'warns')}
                  >
                    <h3 style={{ margin: 0, fontSize: '1rem', display: 'flex', alignItems: 'center', gap: '8px' }}>
                      ⚠️ Warned Users ({Object.keys(botStatus?.settings?.warnings || {}).filter(uid => (botStatus?.settings?.warnings || {})[uid]?.length > 0).length})
                    </h3>
                    <span style={{ fontSize: '0.8rem' }}>{levelsAccordionOpen === 'warns' ? '▼' : '▶'}</span>
                  </div>

                  {levelsAccordionOpen === 'warns' && (() => {
                    const warningsObj = botStatus?.settings?.warnings || {};
                    const warnedUids = Object.keys(warningsObj).filter(uid => warningsObj[uid]?.length > 0);
                    return (
                      <div style={{ marginTop: '15px', borderTop: '1px solid var(--panel-border)', paddingTop: '15px', maxHeight: '350px', overflowY: 'auto' }}>
                        {warnedUids.length === 0 ? (
                          <p style={{ fontSize: '0.85rem', color: 'var(--text-muted)', textAlign: 'center', margin: 0 }}>No warned users.</p>
                        ) : (
                          warnedUids.map(uid => {
                            const userWarnings = warningsObj[uid] || [];
                            const username = members.find(m => m.id === uid)?.username || `ID: ${uid}`;
                            return (
                              <div key={uid} style={{ marginBottom: '12px', paddingBottom: '8px', borderBottom: '1px solid var(--panel-border)' }}>
                                <div style={{ fontWeight: 600, fontSize: '0.85rem', color: 'var(--text-primary)', marginBottom: '4px' }}>@{username}</div>
                                {userWarnings.map((w: WarningRecord) => (
                                  <div key={w.id} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', background: 'rgba(0,0,0,0.02)', padding: '6px 8px', borderRadius: '4px', marginBottom: '4px' }}>
                                    <div style={{ fontSize: '0.785rem' }}>
                                      <div style={{ fontWeight: 500 }}>{w.reason}</div>
                                      <div style={{ fontSize: '0.7rem', color: 'var(--text-muted)' }}>{w.timestamp}</div>
                                    </div>
                                    <button className="btn btn-secondary" style={{ padding: '2px 6px', fontSize: '0.7rem', border: '1px solid rgba(239,68,68,0.2)', color: 'var(--accent-red)' }} onClick={() => setActiveModModal({ userId: uid, username, action: 'unwarn', warnId: w.id })}>Remove</button>
                                  </div>
                                ))}
                              </div>
                            );
                          })
                        )}
                      </div>
                    );
                  })()}
                </div>

                {/* Accordion Item: Kicked Users */}
                <div className="glass-panel" style={{ padding: '15px' }}>
                  <div 
                    style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', cursor: 'pointer' }}
                    onClick={() => setLevelsAccordionOpen(levelsAccordionOpen === 'kicks' ? 'config' : 'kicks')}
                  >
                    <h3 style={{ margin: 0, fontSize: '1rem', display: 'flex', alignItems: 'center', gap: '8px' }}>
                      👟 Kicked Users ({botStatus?.settings?.moderationLogs?.filter(l => l.action === 'kick')?.length || 0})
                    </h3>
                    <span style={{ fontSize: '0.8rem' }}>{levelsAccordionOpen === 'kicks' ? '▼' : '▶'}</span>
                  </div>

                  {levelsAccordionOpen === 'kicks' && (
                    <div style={{ marginTop: '15px', borderTop: '1px solid var(--panel-border)', paddingTop: '15px', maxHeight: '350px', overflowY: 'auto' }}>
                      {!botStatus?.settings?.moderationLogs?.some(l => l.action === 'kick') ? (
                        <p style={{ fontSize: '0.85rem', color: 'var(--text-muted)', textAlign: 'center', margin: 0 }}>No kicks recorded.</p>
                      ) : (
                        botStatus?.settings?.moderationLogs?.filter(l => l.action === 'kick').map(log => (
                          <div key={log.id} style={{ background: 'rgba(0,0,0,0.02)', padding: '8px 10px', borderRadius: '6px', border: '1px solid var(--panel-border)', marginBottom: '8px' }}>
                            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.8rem', fontWeight: 600, color: 'var(--text-primary)', marginBottom: '3px' }}>
                              <span>{log.userTag}</span>
                              <span style={{ fontSize: '0.7rem', color: 'var(--text-muted)', fontWeight: 'normal' }}>{log.timestamp.split(',')[0]}</span>
                            </div>
                            <div style={{ fontSize: '0.785rem', color: 'var(--text-secondary)' }}><b>Reason:</b> {log.reason}</div>
                          </div>
                        ))
                      )}
                    </div>
                  )}
                </div>

                {/* Accordion Item: Banned Users */}
                <div className="glass-panel" style={{ padding: '15px' }}>
                  <div 
                    style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', cursor: 'pointer' }}
                    onClick={() => setLevelsAccordionOpen(levelsAccordionOpen === 'bans' ? 'config' : 'bans')}
                  >
                    <h3 style={{ margin: 0, fontSize: '1rem', display: 'flex', alignItems: 'center', gap: '8px' }}>
                      🔥 Banned Users ({botStatus?.settings?.moderationLogs?.filter(l => l.action === 'ban')?.length || 0})
                    </h3>
                    <span style={{ fontSize: '0.8rem' }}>{levelsAccordionOpen === 'bans' ? '▼' : '▶'}</span>
                  </div>

                  {levelsAccordionOpen === 'bans' && (
                    <div style={{ marginTop: '15px', borderTop: '1px solid var(--panel-border)', paddingTop: '15px', maxHeight: '350px', overflowY: 'auto' }}>
                      {!botStatus?.settings?.moderationLogs?.some(l => l.action === 'ban') ? (
                        <p style={{ fontSize: '0.85rem', color: 'var(--text-muted)', textAlign: 'center', margin: 0 }}>No bans recorded.</p>
                      ) : (
                        botStatus?.settings?.moderationLogs?.filter(l => l.action === 'ban').map(log => (
                          <div key={log.id} style={{ background: 'rgba(0,0,0,0.02)', padding: '8px 10px', borderRadius: '6px', border: '1px solid var(--panel-border)', marginBottom: '8px' }}>
                            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '4px' }}>
                              <div style={{ fontSize: '0.8rem', fontWeight: 600, color: 'var(--text-primary)' }}>{log.userTag}</div>
                              <button 
                                className="btn btn-secondary" 
                                style={{ padding: '2px 6px', fontSize: '0.7rem', border: '1px solid rgba(6,182,212,0.2)', color: 'var(--accent-cyan)' }}
                                onClick={() => setActiveModModal({ userId: log.userId, username: log.userTag, action: 'unban' })}
                              >
                                🔓 Unban
                              </button>
                            </div>
                            <div style={{ fontSize: '0.785rem', color: 'var(--text-secondary)', marginBottom: '2px' }}><b>Reason:</b> {log.reason}</div>
                            <div style={{ fontSize: '0.7rem', color: 'var(--text-muted)' }}>{log.timestamp}</div>
                          </div>
                        ))
                      )}
                    </div>
                  )}
                </div>

              </div>

              <div className="glass-panel">
                <h2 style={{ marginBottom: '1rem', borderBottom: '1px solid var(--panel-border)', paddingBottom: '8px' }}>👥 Server Members & XP Leaderboard</h2>
                
                <div style={{ display: 'flex', gap: '10px', marginBottom: '12px' }}><input className="form-input" placeholder="Search member by name..." value={memberSearch} onChange={e => { setMemberSearch(e.target.value); setMemberPage(1); }} /><select className="form-select" style={{ maxWidth: '180px' }} value={memberSort} onChange={e => { setMemberSort(e.target.value as typeof memberSort); setMemberPage(1); }}><option value="level">Highest level</option><option value="alphabetical">A to Z</option><option value="newest">Newest joined</option><option value="oldest">Oldest joined</option></select></div>
                <div className="table-container">
                  <table className="custom-table">
                    <thead>
                      <tr>
                        <th style={{ width: '8%' }}>Rank</th>
                        <th>Member Details</th>
                        <th>Level</th>
                        <th>Total XP</th>
                        <th>Warnings</th>
                        <th style={{ textAlign: 'right' }}>Actions</th>
                      </tr>
                    </thead>
                    <tbody>
                      {visibleMembers.length === 0 ? (
                        <tr>
                          <td colSpan={6} style={{ textAlign: 'center', padding: '30px', color: 'var(--text-muted)' }}>No members cached.</td>
                        </tr>
                      ) : (
                        visibleMembers.map((m, idx) => {
                          const absoluteIndex = (Math.min(memberPage, memberPageCount) - 1) * membersPerPage + idx;
                          const rank = absoluteIndex + 1;
                          return (
                            <tr key={m.id}>
                              <td style={{ fontWeight: 700, fontSize: '1rem', color: 'var(--text-secondary)' }}>#{rank}</td>
                              <td>
                                <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                                  <img src={m.avatar || 'data:image/svg+xml,<svg xmlns=%22http://www.w3.org/2000/svg%22 viewBox=%220 0 100 100%22><rect width=%22100%22 height=%22100%22 fill=%22%232c3e50%22/><text y=%22.65em%22 x=%2250%22 font-size=%2250%22 text-anchor=%22middle%22 fill=%22white%22>👤</text></svg>'} style={{ width: '32px', height: '32px', borderRadius: '50%', objectFit: 'cover' }} alt="avatar" />
                                  <div>
                                    <div style={{ fontWeight: 600 }}>{m.username}</div>
                                    <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>Joined: {m.joinedAt}</div>
                                  </div>
                                </div>
                              </td>
                              <td style={{ fontFamily: 'var(--font-mono)', fontWeight: 600 }}>{m.level}</td>
                              <td style={{ fontFamily: 'var(--font-mono)', color: 'var(--accent-cyan)' }}>{m.xp}</td>
                              <td>
                                <span 
                                  className={`pill ${m.warnings.length > 0 ? 'red' : 'gray'}`}
                                  style={{ 
                                    cursor: 'pointer',
                                    background: m.warnings.length > 0 ? undefined : 'rgba(255,255,255,0.05)',
                                    border: m.warnings.length > 0 ? undefined : '1px solid var(--panel-border)',
                                    color: m.warnings.length > 0 ? undefined : 'var(--text-muted)'
                                  }}
                                  onClick={() => setSelectedUserWarnings({ username: m.username, id: m.id, list: m.warnings })}
                                >
                                  {m.warnings.length > 0 ? '⚠️ ' : ''}{m.warnings.length} Warns
                                </span>
                              </td>
                              <td style={{ textAlign: 'right' }}>
                                <div style={{ display: 'inline-flex', gap: '5px' }}>
                                  <button className="btn btn-secondary" style={{ padding: '4px 8px', fontSize: '0.75rem' }} onClick={() => handleLevelEdit(m.id, m.username, m.level)}>Edit Level</button>
                                  <button className="btn btn-secondary" style={{ padding: '4px 8px', fontSize: '0.75rem', border: '1px solid rgba(255,179,0,0.3)', color: 'var(--accent-yellow)' }} onClick={() => handleWebWarn(m.id, m.username)}>⚠️ Warn</button>
                                  <button className="btn btn-secondary" disabled={m.isAdmin} style={{ padding: '4px 8px', fontSize: '0.75rem', border: '1px solid rgba(255,61,0,0.2)', color: 'var(--accent-red)' }} onClick={() => handleWebKick(m.id, m.username)}>Kick</button>
                                  <button className="btn btn-danger" disabled={m.isAdmin} style={{ padding: '4px 8px', fontSize: '0.75rem' }} onClick={() => handleWebBan(m.id, m.username)}>Ban</button>
                                </div>
                              </td>
                            </tr>
                          );
                        })
                      )}
                    </tbody>
                  </table>
                </div>
                {filteredMembers.length > membersPerPage && <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '10px', marginTop: '14px' }}><button className="btn btn-secondary" disabled={memberPage <= 1} onClick={() => setMemberPage(page => page - 1)}>Previous</button><span style={{ fontSize: '0.85rem', color: 'var(--text-secondary)' }}>Page {Math.min(memberPage, memberPageCount)} of {memberPageCount}</span><button className="btn btn-secondary" disabled={memberPage >= memberPageCount} onClick={() => setMemberPage(page => page + 1)}>Next</button></div>}
              </div>
            </div>
          )}

          {/* TAB CONTENT: Auto-Moderation */}
          {activeTab === 'commands' && (
            <div className="glass-panel">
              <h2 style={{ marginBottom: '6px' }}>Discord Commands</h2>
              <p style={{ color: 'var(--text-secondary)', marginBottom: '18px' }}>Use these directly in Discord—no dashboard required. Permissions are enforced by the bot.</p>
              <div className="table-container"><table className="custom-table"><thead><tr><th>Command</th><th>Access</th><th>What it does</th><th>Example</th></tr></thead><tbody>
                {[['/help','Everyone','Shows command help','/help'],['/rank [user]','Everyone','Shows level and XP','/rank'],['/status','Everyone','Shows bot ping/status','/status'],['/warn user reason','Staff','Adds a warning','/warn @user Spamming'],['/warnings user','Staff','Views warnings','/warnings @user'],['Reply: purge','Staff','Deletes from replied message up to latest','Reply: purge'],['/purge [amount | from | to]','Staff','Deletes recent messages, from a message, or a from-to range','/purge from_message:<id> to_message:<id>'],['!purge <amount | from [to]>','Staff','Deletes recent messages or a message range','!purge <from_id> <to_id>'],['/announce message','Admin','Posts an announcement','/announce Market opens soon'],['/schedule channel time message','Admin','Schedules a daily IST post','/schedule #general 09:30 Good morning'],['/kick user [reason]','Admin','Kicks a member','/kick @user Rules breach'],['/ban user [reason]','Admin','Bans a member','/ban @user Repeated spam']].map(([command, access, description, example]) => <tr key={command}><td><span className="pill cyan">{command}</span></td><td>{access}</td><td>{description}</td><td><code>{example}</code></td></tr>)}
              </tbody></table></div>
            </div>
          )}

          {activeTab === 'schedule' && (
            <div className="grid-2" style={{ gridTemplateColumns: '1fr 1.4fr' }}>
              <div className="glass-panel" id="schedule-form-panel">
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '6px' }}>
                  <h2 style={{ margin: 0 }}>{editingScheduleId ? '✏️ Edit Scheduled Message' : 'Daily Scheduled Message'}</h2>
                  {editingScheduleId && (
                    <span className="pill cyan">Editing</span>
                  )}
                </div>
                <p style={{ color: 'var(--text-secondary)', fontSize: '0.85rem', marginBottom: '16px' }}>
                  {editingScheduleId ? 'Modify the channel, time, or message content, then save your changes.' : 'Messages send daily in India Standard Time (IST).'}
                </p>
                <div className="form-group">
                  <label>Text channel</label>
                  <select className="form-select" value={scheduleChannelId} onChange={e => setScheduleChannelId(e.target.value)}>
                    <option value="">-- Select channel --</option>
                    {channels.filter(channel => channel.type !== 2).map(channel => (
                      <option key={channel.id} value={channel.id}>#{channel.name}</option>
                    ))}
                  </select>
                </div>
                <div className="form-group">
                  <label>Time (IST)</label>
                  <input type="time" className="form-input" value={scheduleTimeIST} onChange={e => setScheduleTimeIST(e.target.value)} />
                </div>
                <div className="form-group">
                  <label>Message</label>
                  <textarea
                    className="form-textarea"
                    rows={4}
                    value={scheduleMessage}
                    onChange={e => setScheduleMessage(e.target.value)}
                    placeholder="Good morning traders. Market update will be posted soon."
                  />
                </div>
                <div style={{ display: 'flex', gap: '10px' }}>
                  <button
                    className="btn btn-primary"
                    disabled={roleLoading || !scheduleChannelId || !scheduleMessage.trim()}
                    onClick={saveSchedule}
                  >
                    {editingScheduleId ? '💾 Save Changes' : 'Schedule daily message'}
                  </button>
                  {editingScheduleId && (
                    <button
                      className="btn btn-secondary"
                      disabled={roleLoading}
                      onClick={cancelEditSchedule}
                    >
                      Cancel
                    </button>
                  )}
                </div>
              </div>
              <div className="glass-panel">
                <h3 style={{ marginBottom: '14px' }}>Active schedules</h3>
                {scheduledMessages.length === 0 ? (
                  <div className="empty-state">No daily messages scheduled yet.</div>
                ) : (
                  scheduledMessages.map(schedule => {
                    const channelName = channels.find(channel => channel.id === schedule.channelId)?.name || 'Unknown channel';
                    const isEditing = editingScheduleId === schedule.id;
                    return (
                      <div
                        key={schedule.id}
                        style={{
                          padding: '13px 12px',
                          marginBottom: '10px',
                          borderRadius: '8px',
                          border: isEditing ? '1px solid var(--accent-blue, #3b82f6)' : '1px solid var(--panel-border)',
                          background: isEditing ? 'rgba(59, 130, 246, 0.05)' : 'transparent',
                          transition: 'all 0.2s ease'
                        }}
                      >
                        <div style={{ display: 'flex', justifyContent: 'space-between', gap: '10px', alignItems: 'center' }}>
                          <strong>#{channelName} · {schedule.timeIST} IST</strong>
                          <div style={{ display: 'flex', gap: '6px', alignItems: 'center' }}>
                            {isEditing && <span className="pill cyan">Editing</span>}
                            <span className={`pill ${schedule.enabled ? 'green' : 'red'}`}>
                              {schedule.enabled ? 'Active' : 'Paused'}
                            </span>
                          </div>
                        </div>
                        <p style={{ color: 'var(--text-secondary)', fontSize: '0.85rem', margin: '7px 0 10px', whiteSpace: 'pre-wrap' }}>
                          {schedule.message}
                        </p>
                        <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                          <button
                            className={`btn ${isEditing ? 'btn-primary' : 'btn-secondary'}`}
                            style={{ padding: '6px 12px', fontSize: '0.85rem' }}
                            disabled={roleLoading}
                            onClick={() => {
                              if (isEditing) {
                                cancelEditSchedule();
                              } else {
                                startEditSchedule(schedule);
                              }
                            }}
                          >
                            {isEditing ? 'Close' : 'Edit'}
                          </button>
                          <button
                            className="btn btn-secondary"
                            style={{ padding: '6px 12px', fontSize: '0.85rem' }}
                            disabled={roleLoading}
                            onClick={() => updateSchedule('/scheduled-messages/toggle', schedule.id)}
                          >
                            {schedule.enabled ? 'Pause' : 'Enable'}
                          </button>
                          <button
                            className="btn btn-danger"
                            style={{ padding: '6px 12px', fontSize: '0.85rem' }}
                            disabled={roleLoading}
                            onClick={() => {
                              if (window.confirm('Delete this daily schedule?')) {
                                updateSchedule('/scheduled-messages/delete', schedule.id);
                              }
                            }}
                          >
                            Delete
                          </button>
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            </div>
          )}

          {activeTab === 'roles' && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '20px', width: '100%' }}>
              {/* Sub-navigation tabs */}
              <div className="glass-panel" style={{ padding: '10px 20px', display: 'flex', gap: '10px', flexWrap: 'wrap' }}>
                <button
                  className={`btn ${rolesSubTab === 'editor' ? 'btn-primary' : 'btn-secondary'}`}
                  onClick={() => setRolesSubTab('editor')}
                  style={{ borderRadius: '8px', padding: '8px 16px' }}
                >
                  🛡️ Role Builder
                </button>
                <button
                  className={`btn ${rolesSubTab === 'aiArranger' ? 'btn-primary' : 'btn-secondary'}`}
                  onClick={() => setRolesSubTab('aiArranger')}
                  style={{
                    borderRadius: '8px',
                    padding: '8px 16px',
                    background: rolesSubTab === 'aiArranger' ? 'linear-gradient(135deg, #10b981, #06b6d4)' : undefined,
                    border: rolesSubTab === 'aiArranger' ? 'none' : undefined,
                    fontWeight: 600
                  }}
                >
                  ✨ AI Role Arranger
                </button>
                <button
                  className={`btn ${rolesSubTab === 'buttons' ? 'btn-primary' : 'btn-secondary'}`}
                  onClick={() => setRolesSubTab('buttons')}
                  style={{ borderRadius: '8px', padding: '8px 16px' }}
                >
                  🎭 Self-Assign Buttons
                </button>
                <button
                  className={`btn ${rolesSubTab === 'channelAccess' ? 'btn-primary' : 'btn-secondary'}`}
                  onClick={() => setRolesSubTab('channelAccess')}
                  style={{ borderRadius: '8px', padding: '8px 16px' }}
                >
                  🔒 Channel Access
                </button>
                <button
                  className={`btn ${rolesSubTab === 'mentionPerms' ? 'btn-primary' : 'btn-secondary'}`}
                  onClick={() => {
                    setRolesSubTab('mentionPerms');
                    fetchMentionRoles();
                  }}
                  style={{
                    borderRadius: '8px',
                    padding: '8px 16px',
                    background: rolesSubTab === 'mentionPerms' ? 'linear-gradient(135deg, #f59e0b, #ef4444)' : undefined,
                    border: rolesSubTab === 'mentionPerms' ? 'none' : undefined,
                    fontWeight: 600
                  }}
                >
                  📢 Tag & Mention Perms
                </button>
              </div>

              {rolesSubTab === 'editor' && (
                <>
                  <div className="grid-2" style={{ gridTemplateColumns: '1.2fr 1.3fr', gap: '20px' }}>
                    {/* Left Column: Create & Edit with Enhanced Styles */}
                    <div className="glass-panel">
                      <h2 style={{ marginBottom: '14px', display: 'flex', alignItems: 'center', gap: '8px' }}>
                        <span>🎨</span> Role Builder & Styles
                      </h2>

                      {/* --- CREATE ROLE SECTION --- */}
                      <div style={{ marginBottom: '20px' }}>
                        <h3 style={{ fontSize: '0.95rem', marginBottom: '10px', color: 'var(--text-primary)' }}>Create New Role</h3>
                        
                        <div className="form-group">
                          <label>Role Name</label>
                          <input
                            className="form-input"
                            value={newRoleName}
                            onChange={e => setNewRoleName(e.target.value)}
                            placeholder="Example: VIP Trader"
                          />
                        </div>

                        {/* Style Selector Pills */}
                        <div className="form-group">
                          <label>Enhanced Role Style</label>
                          <div style={{ display: 'flex', gap: '8px', marginTop: '4px' }}>
                            <button
                              type="button"
                              className={`btn ${newRoleStyle === 'solid' ? 'btn-primary' : 'btn-secondary'}`}
                              style={{ flex: 1, padding: '7px 10px', fontSize: '0.8rem', borderRadius: '6px' }}
                              onClick={() => setNewRoleStyle('solid')}
                            >
                              Solid
                            </button>
                            <button
                              type="button"
                              className={`btn ${newRoleStyle === 'gradient' ? 'btn-primary' : 'btn-secondary'}`}
                              style={{
                                flex: 1,
                                padding: '7px 10px',
                                fontSize: '0.8rem',
                                borderRadius: '6px',
                                background: newRoleStyle === 'gradient' ? 'linear-gradient(135deg, #ff5e62, #ff9966)' : undefined,
                                border: newRoleStyle === 'gradient' ? 'none' : undefined
                              }}
                              onClick={() => setNewRoleStyle('gradient')}
                            >
                              🌈 Gradient
                            </button>
                            <button
                              type="button"
                              className={`btn ${newRoleStyle === 'holographic' ? 'btn-primary' : 'btn-secondary'}`}
                              style={{
                                flex: 1,
                                padding: '7px 10px',
                                fontSize: '0.8rem',
                                borderRadius: '6px',
                                background: newRoleStyle === 'holographic' ? 'linear-gradient(135deg, #a9c9ff, #ffa7ec, #ffafa0)' : undefined,
                                color: newRoleStyle === 'holographic' ? '#1e1f22' : undefined,
                                fontWeight: newRoleStyle === 'holographic' ? 700 : undefined,
                                border: newRoleStyle === 'holographic' ? 'none' : undefined
                              }}
                              onClick={() => setNewRoleStyle('holographic')}
                            >
                              ✨ Holographic
                            </button>
                          </div>
                        </div>

                        {/* Color Pickers based on style */}
                        {newRoleStyle === 'solid' && (
                          <div className="form-group">
                            <label>Role Color</label>
                            <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                              <input
                                type="color"
                                value={roleColor}
                                onChange={e => setRoleColor(e.target.value)}
                                style={{ width: '42px', height: '36px', padding: 0, cursor: 'pointer', borderRadius: '6px', border: '1px solid var(--panel-border)' }}
                              />
                              <input
                                className="form-input"
                                style={{ width: '120px', fontFamily: 'monospace' }}
                                value={roleColor}
                                onChange={e => setRoleColor(e.target.value)}
                              />
                            </div>
                            <div style={{ display: 'flex', gap: '6px', marginTop: '8px', flexWrap: 'wrap' }}>
                              {SOLID_PRESETS.map(hex => (
                                <button
                                  key={hex}
                                  type="button"
                                  onClick={() => setRoleColor(hex)}
                                  style={{
                                    width: '22px',
                                    height: '22px',
                                    borderRadius: '4px',
                                    background: hex,
                                    border: roleColor.toLowerCase() === hex.toLowerCase() ? '2px solid #fff' : '1px solid rgba(0,0,0,0.2)',
                                    cursor: 'pointer',
                                    padding: 0
                                  }}
                                  title={hex}
                                />
                              ))}
                            </div>
                          </div>
                        )}

                        {newRoleStyle === 'gradient' && (
                          <div>
                            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px', marginBottom: '8px' }}>
                              <div className="form-group" style={{ margin: 0 }}>
                                <label style={{ fontSize: '0.78rem' }}>Primary Color</label>
                                <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                                  <input
                                    type="color"
                                    value={roleColor}
                                    onChange={e => setRoleColor(e.target.value)}
                                    style={{ width: '36px', height: '34px', padding: 0, cursor: 'pointer', borderRadius: '6px', border: '1px solid var(--panel-border)' }}
                                  />
                                  <input
                                    className="form-input"
                                    style={{ fontFamily: 'monospace', fontSize: '0.78rem' }}
                                    value={roleColor}
                                    onChange={e => setRoleColor(e.target.value)}
                                  />
                                </div>
                              </div>
                              <div className="form-group" style={{ margin: 0 }}>
                                <label style={{ fontSize: '0.78rem' }}>Secondary Color</label>
                                <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                                  <input
                                    type="color"
                                    value={newRoleSecondaryColor}
                                    onChange={e => setNewRoleSecondaryColor(e.target.value)}
                                    style={{ width: '36px', height: '34px', padding: 0, cursor: 'pointer', borderRadius: '6px', border: '1px solid var(--panel-border)' }}
                                  />
                                  <input
                                    className="form-input"
                                    style={{ fontFamily: 'monospace', fontSize: '0.78rem' }}
                                    value={newRoleSecondaryColor}
                                    onChange={e => setNewRoleSecondaryColor(e.target.value)}
                                  />
                                </div>
                              </div>
                            </div>
                            <div style={{ marginBottom: '10px' }}>
                              <span style={{ fontSize: '0.72rem', color: 'var(--text-secondary)' }}>Presets: </span>
                              <div style={{ display: 'flex', gap: '6px', marginTop: '4px', flexWrap: 'wrap' }}>
                                {GRADIENT_PRESETS.map(g => (
                                  <button
                                    key={g.label}
                                    type="button"
                                    onClick={() => { setRoleColor(g.p); setNewRoleSecondaryColor(g.s); }}
                                    style={{
                                      padding: '2px 7px',
                                      fontSize: '0.7rem',
                                      borderRadius: '4px',
                                      background: `linear-gradient(90deg, ${g.p}, ${g.s})`,
                                      color: '#fff',
                                      border: 'none',
                                      cursor: 'pointer',
                                      fontWeight: 600
                                    }}
                                  >
                                    {g.label}
                                  </button>
                                ))}
                              </div>
                            </div>
                          </div>
                        )}

                        {newRoleStyle === 'holographic' && (
                          <div style={{
                            padding: '10px 12px',
                            background: 'linear-gradient(135deg, rgba(169, 201, 255, 0.12), rgba(255, 167, 236, 0.12), rgba(255, 175, 160, 0.12))',
                            border: '1px solid rgba(255, 167, 236, 0.3)',
                            borderRadius: '8px',
                            marginBottom: '10px'
                          }}>
                            <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                              <span style={{ fontSize: '1.1rem' }}>✨</span>
                              <div>
                                <strong style={{ fontSize: '0.82rem', color: 'var(--text-primary)' }}>Discord Native Holographic</strong>
                                <p style={{ margin: '2px 0 0', fontSize: '0.72rem', color: 'var(--text-secondary)' }}>
                                  Applies iridescent multi-stop colors (#a9c9ff, #ffa7ec, #ffafa0).
                                </p>
                              </div>
                            </div>
                          </div>
                        )}

                        {/* Live Discord Preview Box */}
                        <div style={{
                          padding: '10px 14px',
                          background: 'rgba(0, 0, 0, 0.25)',
                          border: '1px solid var(--panel-border)',
                          borderRadius: '8px',
                          marginBottom: '12px',
                          display: 'flex',
                          alignItems: 'center',
                          gap: '12px'
                        }}>
                          <div style={{
                            width: '32px',
                            height: '32px',
                            borderRadius: '50%',
                            background: '#5865f2',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            color: '#fff',
                            fontWeight: 700,
                            fontSize: '0.8rem',
                            flexShrink: 0
                          }}>
                            FX
                          </div>
                          <div>
                            <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                              {renderStyledRoleName(newRoleName || 'New Role Preview', newRoleStyle, roleColor, newRoleSecondaryColor)}
                              <span style={{ fontSize: '0.7rem', color: 'var(--text-secondary)' }}>Today at 12:00 PM</span>
                            </div>
                            <div style={{ fontSize: '0.75rem', color: 'var(--text-secondary)', marginTop: '2px' }}>
                              Preview of how username will appear in Discord chat & member list.
                            </div>
                          </div>
                        </div>

                        <button
                          className="btn btn-primary"
                          disabled={roleLoading || !newRoleName.trim()}
                          onClick={() => runRoleAction('/roles/create', {
                            name: newRoleName,
                            color: roleColor,
                            secondaryColor: newRoleStyle === 'gradient' ? newRoleSecondaryColor : undefined,
                            roleStyle: newRoleStyle
                          }).then(() => setNewRoleName(''))}
                        >
                          Create New Role
                        </button>
                      </div>

                      {/* --- EDIT OLD ROLE SECTION --- */}
                      <div style={{ paddingTop: '18px', borderTop: '1px solid var(--panel-border)' }}>
                        <h3 style={{ marginBottom: '10px', fontSize: '0.95rem' }}>Edit or Delete an Existing Role</h3>
                        <div className="form-group">
                          <label>Select Role to Edit</label>
                          <select className="form-select" value={selectedRoleId} onChange={e => selectRole(e.target.value)}>
                            <option value="">-- Select role --</option>
                            {roles.map(role => (
                              <option key={role.id} value={role.id}>
                                {role.name} ({role.memberCount} members) {role.protected ? ' - protected' : ''}
                              </option>
                            ))}
                          </select>
                        </div>

                        {selectedRoleId && (
                          <>
                            <div className="form-group">
                              <label>Rename Role</label>
                              <input className="form-input" value={roleName} onChange={e => setRoleName(e.target.value)} />
                            </div>

                            {/* Style Selector for Edit */}
                            <div className="form-group">
                              <label>Enhanced Role Style</label>
                              <div style={{ display: 'flex', gap: '8px', marginTop: '4px' }}>
                                <button
                                  type="button"
                                  className={`btn ${editRoleStyle === 'solid' ? 'btn-primary' : 'btn-secondary'}`}
                                  style={{ flex: 1, padding: '7px 10px', fontSize: '0.8rem', borderRadius: '6px' }}
                                  onClick={() => setEditRoleStyle('solid')}
                                >
                                  Solid
                                </button>
                                <button
                                  type="button"
                                  className={`btn ${editRoleStyle === 'gradient' ? 'btn-primary' : 'btn-secondary'}`}
                                  style={{
                                    flex: 1,
                                    padding: '7px 10px',
                                    fontSize: '0.8rem',
                                    borderRadius: '6px',
                                    background: editRoleStyle === 'gradient' ? 'linear-gradient(135deg, #ff5e62, #ff9966)' : undefined,
                                    border: editRoleStyle === 'gradient' ? 'none' : undefined
                                  }}
                                  onClick={() => setEditRoleStyle('gradient')}
                                >
                                  🌈 Gradient
                                </button>
                                <button
                                  type="button"
                                  className={`btn ${editRoleStyle === 'holographic' ? 'btn-primary' : 'btn-secondary'}`}
                                  style={{
                                    flex: 1,
                                    padding: '7px 10px',
                                    fontSize: '0.8rem',
                                    borderRadius: '6px',
                                    background: editRoleStyle === 'holographic' ? 'linear-gradient(135deg, #a9c9ff, #ffa7ec, #ffafa0)' : undefined,
                                    color: editRoleStyle === 'holographic' ? '#1e1f22' : undefined,
                                    fontWeight: editRoleStyle === 'holographic' ? 700 : undefined,
                                    border: editRoleStyle === 'holographic' ? 'none' : undefined
                                  }}
                                  onClick={() => setEditRoleStyle('holographic')}
                                >
                                  ✨ Holographic
                                </button>
                              </div>
                            </div>

                            {/* Edit Pickers */}
                            {editRoleStyle === 'solid' && (
                              <div className="form-group">
                                <label>Role Color</label>
                                <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                                  <input
                                    type="color"
                                    value={editRoleColor}
                                    onChange={e => setEditRoleColor(e.target.value)}
                                    style={{ width: '42px', height: '36px', padding: 0, cursor: 'pointer', borderRadius: '6px', border: '1px solid var(--panel-border)' }}
                                  />
                                  <input
                                    className="form-input"
                                    style={{ width: '120px', fontFamily: 'monospace' }}
                                    value={editRoleColor}
                                    onChange={e => setEditRoleColor(e.target.value)}
                                  />
                                </div>
                                <div style={{ display: 'flex', gap: '6px', marginTop: '8px', flexWrap: 'wrap' }}>
                                  {SOLID_PRESETS.map(hex => (
                                    <button
                                      key={hex}
                                      type="button"
                                      onClick={() => setEditRoleColor(hex)}
                                      style={{
                                        width: '22px',
                                        height: '22px',
                                        borderRadius: '4px',
                                        background: hex,
                                        border: editRoleColor.toLowerCase() === hex.toLowerCase() ? '2px solid #fff' : '1px solid rgba(0,0,0,0.2)',
                                        cursor: 'pointer',
                                        padding: 0
                                      }}
                                      title={hex}
                                    />
                                  ))}
                                </div>
                              </div>
                            )}

                            {editRoleStyle === 'gradient' && (
                              <div>
                                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px', marginBottom: '8px' }}>
                                  <div className="form-group" style={{ margin: 0 }}>
                                    <label style={{ fontSize: '0.78rem' }}>Primary Color</label>
                                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                                      <input
                                        type="color"
                                        value={editRoleColor}
                                        onChange={e => setEditRoleColor(e.target.value)}
                                        style={{ width: '36px', height: '34px', padding: 0, cursor: 'pointer', borderRadius: '6px', border: '1px solid var(--panel-border)' }}
                                      />
                                      <input
                                        className="form-input"
                                        style={{ fontFamily: 'monospace', fontSize: '0.78rem' }}
                                        value={editRoleColor}
                                        onChange={e => setEditRoleColor(e.target.value)}
                                      />
                                    </div>
                                  </div>
                                  <div className="form-group" style={{ margin: 0 }}>
                                    <label style={{ fontSize: '0.78rem' }}>Secondary Color</label>
                                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                                      <input
                                        type="color"
                                        value={editRoleSecondaryColor}
                                        onChange={e => setEditRoleSecondaryColor(e.target.value)}
                                        style={{ width: '36px', height: '34px', padding: 0, cursor: 'pointer', borderRadius: '6px', border: '1px solid var(--panel-border)' }}
                                      />
                                      <input
                                        className="form-input"
                                        style={{ fontFamily: 'monospace', fontSize: '0.78rem' }}
                                        value={editRoleSecondaryColor}
                                        onChange={e => setEditRoleSecondaryColor(e.target.value)}
                                      />
                                    </div>
                                  </div>
                                </div>
                                <div style={{ marginBottom: '10px' }}>
                                  <span style={{ fontSize: '0.72rem', color: 'var(--text-secondary)' }}>Presets: </span>
                                  <div style={{ display: 'flex', gap: '6px', marginTop: '4px', flexWrap: 'wrap' }}>
                                    {GRADIENT_PRESETS.map(g => (
                                      <button
                                        key={g.label}
                                        type="button"
                                        onClick={() => { setEditRoleColor(g.p); setEditRoleSecondaryColor(g.s); }}
                                        style={{
                                          padding: '2px 7px',
                                          fontSize: '0.7rem',
                                          borderRadius: '4px',
                                          background: `linear-gradient(90deg, ${g.p}, ${g.s})`,
                                          color: '#fff',
                                          border: 'none',
                                          cursor: 'pointer',
                                          fontWeight: 600
                                        }}
                                      >
                                        {g.label}
                                      </button>
                                    ))}
                                  </div>
                                </div>
                              </div>
                            )}

                            {editRoleStyle === 'holographic' && (
                              <div style={{
                                padding: '10px 12px',
                                background: 'linear-gradient(135deg, rgba(169, 201, 255, 0.12), rgba(255, 167, 236, 0.12), rgba(255, 175, 160, 0.12))',
                                border: '1px solid rgba(255, 167, 236, 0.3)',
                                borderRadius: '8px',
                                marginBottom: '10px'
                              }}>
                                <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                                  <span style={{ fontSize: '1.1rem' }}>✨</span>
                                  <div>
                                    <strong style={{ fontSize: '0.82rem', color: 'var(--text-primary)' }}>Discord Native Holographic</strong>
                                    <p style={{ margin: '2px 0 0', fontSize: '0.72rem', color: 'var(--text-secondary)' }}>
                                      Applies iridescent multi-stop colors (#a9c9ff, #ffa7ec, #ffafa0).
                                    </p>
                                  </div>
                                </div>
                              </div>
                            )}

                            {/* Live Edit Preview */}
                            <div style={{
                              padding: '10px 14px',
                              background: 'rgba(0, 0, 0, 0.25)',
                              border: '1px solid var(--panel-border)',
                              borderRadius: '8px',
                              marginBottom: '12px',
                              display: 'flex',
                              alignItems: 'center',
                              gap: '12px'
                            }}>
                              <div style={{
                                width: '32px',
                                height: '32px',
                                borderRadius: '50%',
                                background: '#5865f2',
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'center',
                                color: '#fff',
                                fontWeight: 700,
                                fontSize: '0.8rem',
                                flexShrink: 0
                              }}>
                                FX
                              </div>
                              <div>
                                <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                                  {renderStyledRoleName(roleName || selectedRole?.name || 'Role Preview', editRoleStyle, editRoleColor, editRoleSecondaryColor)}
                                  <span style={{ fontSize: '0.7rem', color: 'var(--text-secondary)' }}>Today at 12:00 PM</span>
                                </div>
                                <div style={{ fontSize: '0.75rem', color: 'var(--text-secondary)', marginTop: '2px' }}>
                                  Preview of updated role appearance.
                                </div>
                              </div>
                            </div>

                            <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap' }}>
                              <button
                                className="btn btn-secondary"
                                disabled={roleLoading || selectedRole?.protected || !roleName.trim()}
                                onClick={() => runRoleAction('/roles/update', {
                                  roleId: selectedRoleId,
                                  name: roleName,
                                  color: editRoleColor,
                                  secondaryColor: editRoleStyle === 'gradient' ? editRoleSecondaryColor : undefined,
                                  roleStyle: editRoleStyle
                                })}
                              >
                                Save Changes
                              </button>
                              <button
                                className="btn btn-danger"
                                disabled={roleLoading || selectedRole?.protected}
                                onClick={() => {
                                  if (window.confirm(`Delete ${selectedRole?.name}? This cannot be undone.`)) {
                                    runRoleAction('/roles/delete', { roleId: selectedRoleId });
                                  }
                                }}
                              >
                                Delete Old Role
                              </button>
                            </div>
                          </>
                        )}
                      </div>
                    </div>

                    {/* Right Column: Role Replacement & Arranger advice */}
                    <div className="glass-panel">
                      <h3 style={{ marginBottom: '6px' }}>Replace role for everyone</h3>
                      <p style={{ color: 'var(--text-secondary)', fontSize: '0.85rem', marginBottom: '14px' }}>Every member with the old role will receive the new role, and the old role will be removed.</p>
                      <div className="form-group"><label>Old role to replace</label><select className="form-select" value={replaceFromRoleId} onChange={e => setReplaceFromRoleId(e.target.value)}><option value="">-- Select old role --</option>{roles.map(role => <option key={role.id} value={role.id}>{role.name} ({role.memberCount} members)</option>)}</select></div>
                      <div className="form-group"><label>New replacement role</label><select className="form-select" value={replaceRoleId} onChange={e => setReplaceRoleId(e.target.value)}><option value="">-- Select new role --</option>{roles.filter(role => role.id !== replaceFromRoleId).map(role => <option key={role.id} value={role.id}>{role.name}</option>)}</select></div>
                      <button className="btn" disabled={roleLoading || Boolean(replaceProgress?.inProgress) || !replaceFromRoleId || !replaceRoleId} onClick={() => { if (window.confirm('Replace this role for every member?')) runRoleAction('/roles/replace', { fromRoleId: replaceFromRoleId, toRoleId: replaceRoleId }); }}>
                        {replaceProgress?.inProgress ? `Replacing (${replaceProgress.processed}/${replaceProgress.total})...` : 'Replace role for all members'}
                      </button>
                      {replaceProgress && replaceProgress.inProgress && (
                        <div style={{ marginTop: '14px', padding: '12px', background: 'rgba(59, 130, 246, 0.1)', border: '1px solid rgba(59, 130, 246, 0.3)', borderRadius: '8px' }}>
                          <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '6px', fontSize: '0.85rem' }}>
                            <span>🔄 Replacing {replaceProgress.fromRoleName} &rarr; {replaceProgress.toRoleName}</span>
                            <span>{replaceProgress.processed} / {replaceProgress.total} ({Math.round((replaceProgress.processed / (replaceProgress.total || 1)) * 100)}%)</span>
                          </div>
                          <div style={{ width: '100%', height: '8px', background: 'rgba(255, 255, 255, 0.1)', borderRadius: '4px', overflow: 'hidden' }}>
                            <div style={{ width: `${Math.round((replaceProgress.processed / (replaceProgress.total || 1)) * 100)}%`, height: '100%', background: '#3b82f6', transition: 'width 0.3s ease' }}></div>
                          </div>
                          <div style={{ fontSize: '0.75rem', color: 'var(--text-secondary)', marginTop: '6px' }}>
                            Updated: {replaceProgress.success} | Skipped: {replaceProgress.failed}
                          </div>
                        </div>
                      )}
                      {replaceProgress && !replaceProgress.inProgress && replaceProgress.total > 0 && (
                        <div style={{ marginTop: '14px', padding: '10px 14px', background: 'rgba(34, 197, 94, 0.1)', border: '1px solid rgba(34, 197, 94, 0.3)', borderRadius: '8px', fontSize: '0.85rem', color: '#22c55e' }}>
                          ✅ Role replacement complete: {replaceProgress.success} members updated, {replaceProgress.failed} skipped.
                        </div>
                      )}
                      <div style={{ marginTop: '24px', paddingTop: '18px', borderTop: '1px solid var(--panel-border)' }}>
                        <div style={{
                          padding: '12px 16px',
                          background: 'linear-gradient(135deg, rgba(16, 185, 129, 0.06), rgba(6, 182, 212, 0.06))',
                          border: '1px solid rgba(16, 185, 129, 0.2)',
                          borderRadius: '8px',
                          marginBottom: '16px',
                          display: 'flex',
                          justifyContent: 'space-between',
                          alignItems: 'center',
                          gap: '12px',
                          flexWrap: 'wrap'
                        }}>
                          <div>
                            <strong style={{ fontSize: '0.9rem', color: 'var(--text-primary)' }}>✨ AI Full Role Arranger</strong>
                            <p style={{ margin: '3px 0 0 0', fontSize: '0.78rem', color: 'var(--text-secondary)' }}>
                              Let AI automatically reorganize all hierarchy positions, colors, and emojis.
                            </p>
                          </div>
                          <button
                            className="btn btn-primary"
                            onClick={() => setRolesSubTab('aiArranger')}
                            style={{ padding: '6px 14px', fontSize: '0.8rem' }}
                          >
                            Open Arranger &rarr;
                          </button>
                        </div>

                        <h3 style={{ marginBottom: '6px' }}>AI cleanup advice</h3>
                        <p style={{ color: 'var(--text-secondary)', fontSize: '0.8rem', marginBottom: '10px' }}>Suggestions only—AI never edits roles automatically.</p>
                        <button className="btn" disabled={roleLoading} onClick={getAIRoleAdvice}>Ask AI to review roles</button>
                        {roleAdvice && renderFormattedAdvice(roleAdvice)}
                      </div>
                    </div>
                  </div>

                  {/* --- FULL WIDTH PANEL: ROLE HIERARCHY & NAME COLOR PRIORITY MANAGER --- */}
                  <div className="glass-panel" style={{ marginTop: '20px' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: '14px', marginBottom: '16px' }}>
                      <div>
                        <h2 style={{ margin: 0, display: 'flex', alignItems: 'center', gap: '8px', fontSize: '1.25rem' }}>
                          <span>📶</span> Role Hierarchy & Name Color Priority
                        </h2>
                        <p style={{ margin: '6px 0 0', fontSize: '0.85rem', color: 'var(--text-secondary)', maxWidth: '780px' }}>
                          <strong>How Discord name colors work:</strong> When a member has multiple roles, the role sitting <strong>highest</strong> in this server hierarchy list decides their display color and badge in the chat and member list. Reorder roles below or inspect a specific member to prioritize which role color appears on their name.
                        </p>
                      </div>
                      <div style={{ display: 'flex', gap: '10px', alignItems: 'center' }}>
                        <input
                          className="form-input"
                          style={{ width: '220px', padding: '6px 12px', fontSize: '0.85rem' }}
                          placeholder="Search roles..."
                          value={hierarchyFilter}
                          onChange={e => setHierarchyFilter(e.target.value)}
                        />
                      </div>
                    </div>

                    {/* Member Inspector Tool */}
                    <div style={{
                      padding: '16px',
                      background: 'rgba(59, 130, 246, 0.05)',
                      border: '1px solid rgba(59, 130, 246, 0.25)',
                      borderRadius: '10px',
                      marginBottom: '20px'
                    }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '10px' }}>
                        <span style={{ fontSize: '1.1rem' }}>🎯</span>
                        <strong style={{ fontSize: '0.92rem', color: 'var(--text-primary)' }}>
                          Check & Prioritize a Member's Display Color
                        </strong>
                        <span style={{ fontSize: '0.78rem', color: 'var(--text-secondary)' }}>
                          — Select any member to see why they have their current color, and choose which role color to put on top of their name!
                        </span>
                      </div>

                      <div style={{ maxWidth: '420px', marginBottom: '12px' }}>
                        <select
                          className="form-select"
                          value={inspectorMemberId}
                          onChange={e => setInspectorMemberId(e.target.value)}
                          style={{ fontSize: '0.85rem' }}
                        >
                          <option value="">-- Choose a member to inspect their roles --</option>
                          {members.map(m => (
                            <option key={m.id} value={m.id}>
                              {m.username} ({m.tag}) - Level {m.level}
                            </option>
                          ))}
                        </select>
                      </div>

                      {(() => {
                        if (!inspectorMemberId) return null;
                        const inspectedMember = members.find(m => m.id === inspectorMemberId);
                        if (!inspectedMember) return null;
                        const mRoleIds = inspectedMember.roles || [];
                        const memberRolesList = roles.filter(r => mRoleIds.includes(r.id));
                        const activeColorRole = memberRolesList.find(r => r.color && r.color !== '#000000') || memberRolesList[0];

                        return (
                          <div style={{
                            padding: '12px 16px',
                            background: 'rgba(0, 0, 0, 0.2)',
                            borderRadius: '8px',
                            border: '1px solid var(--panel-border)'
                          }}>
                            <div style={{ display: 'flex', alignItems: 'center', gap: '12px', marginBottom: '12px', flexWrap: 'wrap' }}>
                              {inspectedMember.avatar ? (
                                <img
                                  src={inspectedMember.avatar}
                                  alt=""
                                  style={{ width: '38px', height: '38px', borderRadius: '50%' }}
                                />
                              ) : (
                                <div style={{
                                  width: '38px',
                                  height: '38px',
                                  borderRadius: '50%',
                                  background: '#5865f2',
                                  display: 'flex',
                                  alignItems: 'center',
                                  justifyContent: 'center',
                                  fontWeight: 700,
                                  color: '#fff'
                                }}>
                                  {inspectedMember.username.substring(0, 2).toUpperCase()}
                                </div>
                              )}
                              <div>
                                <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                                  <strong style={{ fontSize: '0.95rem' }}>{inspectedMember.username}</strong>
                                  <span style={{ fontSize: '0.8rem', color: 'var(--text-secondary)' }}>({inspectedMember.tag})</span>
                                </div>
                                <div style={{ fontSize: '0.8rem', color: 'var(--text-secondary)' }}>
                                  Current Active Name Color Role:{' '}
                                  {activeColorRole ? (
                                    <strong style={{ color: activeColorRole.color || '#fff' }}>
                                      {activeColorRole.name}
                                    </strong>
                                  ) : (
                                    <em>Default Discord Color (No custom role color)</em>
                                  )}
                                </div>
                              </div>
                            </div>

                            {memberRolesList.length === 0 ? (
                              <p style={{ margin: 0, fontSize: '0.85rem', color: 'var(--text-secondary)' }}>
                                This member has no assignable server roles yet.
                              </p>
                            ) : (
                              <div>
                                <div style={{ fontSize: '0.82rem', fontWeight: 600, marginBottom: '8px', color: 'var(--text-secondary)' }}>
                                  Member's Assigned Roles (Ordered from highest priority to lowest):
                                </div>
                                <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                                  {memberRolesList.map((r, rIdx) => {
                                    const isCurrentTop = activeColorRole && r.id === activeColorRole.id;
                                    const isMoving = movingRoleId === r.id;

                                    return (
                                      <div
                                        key={r.id}
                                        style={{
                                          display: 'flex',
                                          justifyContent: 'space-between',
                                          alignItems: 'center',
                                          padding: '8px 12px',
                                          borderRadius: '6px',
                                          background: isCurrentTop ? 'rgba(34, 197, 94, 0.12)' : 'rgba(255, 255, 255, 0.03)',
                                          border: isCurrentTop ? '1px solid rgba(34, 197, 94, 0.35)' : '1px solid var(--panel-border)',
                                          flexWrap: 'wrap',
                                          gap: '8px'
                                        }}
                                      >
                                        <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                                          <span style={{
                                            fontSize: '0.75rem',
                                            fontWeight: 700,
                                            padding: '2px 6px',
                                            borderRadius: '4px',
                                            background: isCurrentTop ? '#22c55e' : 'rgba(255,255,255,0.08)',
                                            color: isCurrentTop ? '#fff' : 'var(--text-secondary)'
                                          }}>
                                            {isCurrentTop ? '👑 Active Color' : `#${rIdx + 1}`}
                                          </span>
                                          {renderStyledRoleName(r.name, r.roleStyle, r.color, r.secondaryColor)}
                                        </div>

                                        <div>
                                          {isCurrentTop ? (
                                            <span style={{ fontSize: '0.78rem', color: '#22c55e', fontWeight: 600 }}>
                                              ✅ This role determines {inspectedMember.username}'s name color
                                            </span>
                                          ) : (
                                            <button
                                              className="btn btn-secondary"
                                              style={{ padding: '4px 12px', fontSize: '0.78rem', display: 'inline-flex', alignItems: 'center', gap: '5px' }}
                                              disabled={roleLoading || isMoving || r.protected}
                                              onClick={() => handleMoveRole(r.id, 'above', activeColorRole.id)}
                                              title={`Move ${r.name} above ${activeColorRole.name} so ${inspectedMember.username}'s name displays in ${r.name}'s color`}
                                            >
                                              {isMoving ? 'Moving...' : '✨ Prioritize this Role Color'}
                                            </button>
                                          )}
                                        </div>
                                      </div>
                                    );
                                  })}
                                </div>
                              </div>
                            )}
                          </div>
                        );
                      })()}
                    </div>

                    {/* Global Ranked Role List */}
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                      <div style={{
                        display: 'grid',
                        gridTemplateColumns: '70px 1.5fr 120px 110px 1fr',
                        padding: '8px 14px',
                        fontSize: '0.78rem',
                        fontWeight: 600,
                        color: 'var(--text-secondary)',
                        textTransform: 'uppercase',
                        letterSpacing: '0.5px',
                        borderBottom: '1px solid var(--panel-border)'
                      }}>
                        <span>Rank</span>
                        <span>Role & Styled Appearance</span>
                        <span>Style</span>
                        <span>Members</span>
                        <span style={{ textAlign: 'right' }}>Hierarchy Priority Actions</span>
                      </div>

                      {roles
                        .filter(r => !hierarchyFilter.trim() || r.name.toLowerCase().includes(hierarchyFilter.toLowerCase()))
                        .map((role, index) => {
                          const isTop = index === 0;
                          const isBottom = index === roles.length - 1;
                          const isMoving = movingRoleId === role.id;
                          const roleAbove = index > 0 ? roles[index - 1] : null;
                          const canMoveUp = !role.protected && !isTop && (!roleAbove || !roleAbove.protected);

                          return (
                            <div
                              key={role.id}
                              style={{
                                display: 'grid',
                                gridTemplateColumns: '70px 1.5fr 120px 110px 1fr',
                                alignItems: 'center',
                                padding: '10px 14px',
                                background: role.id === selectedRoleId ? 'rgba(59, 130, 246, 0.08)' : 'rgba(255, 255, 255, 0.02)',
                                border: role.id === selectedRoleId ? '1px solid rgba(59, 130, 246, 0.3)' : '1px solid var(--panel-border)',
                                borderRadius: '8px',
                                opacity: isMoving ? 0.6 : 1,
                                transition: 'all 0.2s ease'
                              }}
                            >
                              {/* Rank */}
                              <div style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
                                <span style={{
                                  fontSize: '0.8rem',
                                  fontWeight: 700,
                                  color: index === 0 ? '#fbbf24' : 'var(--text-secondary)',
                                  display: 'flex',
                                  alignItems: 'center',
                                  gap: '2px'
                                }}>
                                  {index === 0 ? '👑 #1' : `#${index + 1}`}
                                </span>
                              </div>

                              {/* Role Name */}
                              <div style={{ display: 'flex', alignItems: 'center', gap: '8px', overflow: 'hidden' }}>
                                {renderStyledRoleName(role.name, role.roleStyle, role.color, role.secondaryColor)}
                                {role.protected && (
                                  <span style={{
                                    fontSize: '0.68rem',
                                    padding: '1px 6px',
                                    borderRadius: '4px',
                                    background: 'rgba(239, 68, 68, 0.15)',
                                    color: '#ef4444',
                                    border: '1px solid rgba(239, 68, 68, 0.3)'
                                  }}>
                                    Protected / Above Bot
                                  </span>
                                )}
                              </div>

                              {/* Style Tag */}
                              <div>
                                <span style={{
                                  fontSize: '0.72rem',
                                  padding: '2px 8px',
                                  borderRadius: '4px',
                                  background: role.roleStyle === 'holographic'
                                    ? 'linear-gradient(135deg, rgba(169, 201, 255, 0.2), rgba(255, 167, 236, 0.2))'
                                    : role.roleStyle === 'gradient'
                                      ? 'rgba(59, 130, 246, 0.15)'
                                      : 'rgba(255, 255, 255, 0.06)',
                                  color: role.roleStyle === 'holographic' ? '#ffa7ec' : role.roleStyle === 'gradient' ? '#60a5fa' : 'var(--text-secondary)',
                                  fontWeight: 600,
                                  textTransform: 'capitalize'
                                }}>
                                  {role.roleStyle || 'Solid'}
                                </span>
                              </div>

                              {/* Member Count */}
                              <div style={{ fontSize: '0.82rem', color: 'var(--text-secondary)' }}>
                                👥 {role.memberCount}
                              </div>

                              {/* Actions */}
                              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '6px', alignItems: 'center' }}>
                                {/* Move to Top Priority */}
                                <button
                                  className="btn btn-secondary"
                                  style={{ padding: '4px 8px', fontSize: '0.74rem' }}
                                  disabled={roleLoading || isMoving || role.protected || isTop}
                                  onClick={() => handleMoveRole(role.id, 'top')}
                                  title="Move to the top allowable priority position"
                                >
                                  🔝 Top
                                </button>

                                {/* Move Up */}
                                <button
                                  className="btn btn-secondary"
                                  style={{ padding: '4px 8px', fontSize: '0.74rem' }}
                                  disabled={roleLoading || isMoving || !canMoveUp}
                                  onClick={() => handleMoveRole(role.id, 'up')}
                                  title={canMoveUp ? 'Move up 1 rank' : 'Cannot move up (at top or role above is protected/above bot)'}
                                >
                                  ⬆️
                                </button>

                                {/* Move Down */}
                                <button
                                  className="btn btn-secondary"
                                  style={{ padding: '4px 8px', fontSize: '0.74rem' }}
                                  disabled={roleLoading || isMoving || role.protected || isBottom}
                                  onClick={() => handleMoveRole(role.id, 'down')}
                                  title={!isBottom ? 'Move down 1 rank' : 'Already at the bottom'}
                                >
                                  ⬇️
                                </button>

                                {/* Quick Edit */}
                                <button
                                  className="btn btn-secondary"
                                  style={{ padding: '4px 8px', fontSize: '0.74rem' }}
                                  onClick={() => {
                                    selectRole(role.id);
                                    window.scrollTo({ top: 300, behavior: 'smooth' });
                                  }}
                                  title="Edit role in builder above"
                                >
                                  ✏️
                                </button>
                              </div>
                            </div>
                          );
                        })}
                    </div>
                  </div>
                </>
              )}

              {rolesSubTab === 'buttons' && (
                <div className="grid-2" style={{ gridTemplateColumns: '1fr 1fr', gap: '20px' }}>
                  <div className="glass-panel">
                    <h2 style={{ marginBottom: '1rem', borderBottom: '1px solid var(--panel-border)', paddingBottom: '8px' }}>
                      🎭 Create Role Selection Panel
                    </h2>
                    
                    <div className="form-group">
                      <label>Internal Panel Name</label>
                      <input
                        className="form-input"
                        value={panelName}
                        onChange={e => setPanelName(e.target.value)}
                        placeholder="e.g., Strategy Roles Panel"
                      />
                    </div>

                    <div className="form-group">
                      <label>Target Channel to Send Panel</label>
                      <select
                        className="form-select"
                        value={panelChannelId}
                        onChange={e => setPanelChannelId(e.target.value)}
                      >
                        <option value="">-- Select Channel --</option>
                        {channels.filter(ch => ch.type !== 2).map(ch => (
                          <option key={ch.id} value={ch.id}>#{ch.name}</option>
                        ))}
                      </select>
                    </div>

                    <h4 style={{ marginTop: '1.5rem', marginBottom: '0.5rem' }}>Embed Configuration</h4>
                    <div className="form-group">
                      <label>Embed Title</label>
                      <input
                        className="form-input"
                        value={panelEmbedTitle}
                        onChange={e => setPanelEmbedTitle(e.target.value)}
                        placeholder="e.g., 🛡️ Select Your Roles"
                      />
                    </div>
                    <div className="form-group">
                      <label>Embed Description</label>
                      <textarea
                        className="form-textarea"
                        value={panelEmbedDescription}
                        onChange={e => setPanelEmbedDescription(e.target.value)}
                        placeholder="Click the buttons below to assign or remove roles..."
                      />
                    </div>
                    <div className="form-group">
                      <label>Embed Color Accent</label>
                      <input
                        type="color"
                        value={panelEmbedColor}
                        onChange={e => setPanelEmbedColor(e.target.value)}
                      />
                    </div>

                    <button
                      className="btn btn-primary"
                      disabled={roleLoading || !panelChannelId || !panelName.trim() || panelButtons.length === 0}
                      onClick={() => {
                        const newId = 'panel_' + Date.now();
                        sendButtonPanel({
                          id: newId,
                          name: panelName,
                          channelId: panelChannelId,
                          embedTitle: panelEmbedTitle,
                          embedDescription: panelEmbedDescription,
                          embedColor: panelEmbedColor,
                          buttons: panelButtons
                        });
                      }}
                      style={{ width: '100%', justifyContent: 'center', marginTop: '1rem', padding: '12px' }}
                    >
                      🚀 Post Panel to Discord
                    </button>

                    {buttonRolePanels.length > 0 && (
                      <div style={{ marginTop: '24px', paddingTop: '18px', borderTop: '1px solid var(--panel-border)' }}>
                        <h3 style={{ marginBottom: '10px' }}>Active Panels Configs</h3>
                        <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                          {buttonRolePanels.map(p => (
                            <div key={p.id} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '10px', background: 'rgba(0,0,0,0.02)', borderRadius: '8px', border: '1px solid var(--panel-border)' }}>
                              <div>
                                <strong style={{ fontSize: '0.9rem' }}>{p.name}</strong>
                                <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>
                                  Channel: #{channels.find(c => c.id === p.channelId)?.name || 'unknown'} · {p.buttons.length} buttons
                                </div>
                              </div>
                              <button
                                className="btn btn-danger"
                                style={{ padding: '4px 8px', fontSize: '0.75rem', height: 'fit-content' }}
                                onClick={() => {
                                  if (window.confirm(`Delete configuration for panel "${p.name}"? (This won't delete the message from Discord)`)) {
                                    const updated = buttonRolePanels.filter(panel => panel.id !== p.id);
                                    saveButtonPanels(updated);
                                  }
                                }}
                              >
                                Delete Config
                              </button>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>

                  <div className="glass-panel" style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
                    <div>
                      <h3 style={{ marginBottom: '1rem' }}>Buttons List ({panelButtons.length}/25)</h3>
                      {panelButtons.length === 0 ? (
                        <p style={{ color: 'var(--text-muted)', fontSize: '0.85rem' }}>No buttons added yet. Design some below!</p>
                      ) : (
                        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px', marginBottom: '1rem', padding: '10px', background: 'rgba(0,0,0,0.02)', borderRadius: '8px' }}>
                          {panelButtons.map((btn, idx) => {
                            const btnRole = roles.find(r => r.id === btn.roleId);
                            const styleColors = {
                              Primary: '#5865f2',
                              Secondary: '#4f545c',
                              Success: '#248046',
                              Danger: '#da373c'
                            };
                            return (
                              <div
                                key={idx}
                                style={{
                                  display: 'inline-flex',
                                  alignItems: 'center',
                                  gap: '6px',
                                  padding: '6px 12px',
                                  background: styleColors[btn.style as keyof typeof styleColors] || '#5865f2',
                                  color: '#fff',
                                  borderRadius: '6px',
                                  fontSize: '0.85rem',
                                  fontWeight: 500
                                }}
                              >
                                {btn.emoji && <span>{btn.emoji}</span>}
                                <span>{btn.label}</span>
                                <span style={{ opacity: 0.75, fontSize: '0.75rem' }}>({btnRole?.name || 'Unknown'})</span>
                                <button
                                  type="button"
                                  onClick={() => setPanelButtons(panelButtons.filter((_, i) => i !== idx))}
                                  style={{
                                    border: 'none',
                                    background: 'none',
                                    color: '#fff',
                                    cursor: 'pointer',
                                    fontWeight: 'bold',
                                    marginLeft: '4px'
                                  }}
                                >
                                  ×
                                </button>
                              </div>
                            );
                          })}
                        </div>
                      )}
                    </div>

                    <div style={{ borderTop: '1px solid var(--panel-border)', paddingTop: '15px' }}>
                      <h4 style={{ marginBottom: '12px' }}>Add Button to Panel</h4>
                      <div className="form-group">
                        <label>Target Role to Toggle</label>
                        <select
                          className="form-select"
                          value={newBtnRoleId}
                          onChange={e => {
                            setNewBtnRoleId(e.target.value);
                            const r = roles.find(rl => rl.id === e.target.value);
                            if (r && !newBtnLabel) setNewBtnLabel(r.name);
                          }}
                        >
                          <option value="">-- Choose Role --</option>
                          {roles.map(role => (
                            <option key={role.id} value={role.id}>{role.name}</option>
                          ))}
                        </select>
                      </div>

                      <div className="form-group">
                        <label>Button Label Text</label>
                        <input
                          className="form-input"
                          value={newBtnLabel}
                          onChange={e => setNewBtnLabel(e.target.value)}
                          placeholder="e.g., Access Channel"
                        />
                      </div>

                      <div className="form-group">
                        <label>Button Emoji (Optional)</label>
                        <input
                          className="form-input"
                          value={newBtnEmoji}
                          onChange={e => setNewBtnEmoji(e.target.value)}
                          placeholder="e.g., 👑, 📊, 📈"
                        />
                      </div>

                      <div className="form-group">
                        <label>Button Style Color</label>
                        <select
                          className="form-select"
                          value={newBtnStyle}
                          onChange={e => setNewBtnStyle(e.target.value)}
                        >
                          <option value="Primary">Blue (Primary)</option>
                          <option value="Secondary">Grey (Secondary)</option>
                          <option value="Success">Green (Success)</option>
                          <option value="Danger">Red (Danger)</option>
                        </select>
                      </div>

                      <button
                        type="button"
                        className="btn btn-secondary"
                        disabled={!newBtnRoleId || !newBtnLabel.trim() || panelButtons.length >= 25}
                        onClick={() => {
                          setPanelButtons([...panelButtons, {
                            roleId: newBtnRoleId,
                            label: newBtnLabel,
                            emoji: newBtnEmoji.trim() || undefined,
                            style: newBtnStyle
                          }]);
                          setNewBtnRoleId('');
                          setNewBtnLabel('');
                          setNewBtnEmoji('');
                          setNewBtnStyle('Primary');
                        }}
                        style={{ width: '100%', justifyContent: 'center' }}
                      >
                        + Add Button
                      </button>
                    </div>
                  </div>
                </div>
              )}

              {rolesSubTab === 'channelAccess' && (
                <div className="glass-panel">
                  <h2 style={{ marginBottom: '1rem', borderBottom: '1px solid var(--panel-border)', paddingBottom: '8px' }}>
                    🔒 Channel Visibility & Access Editor
                  </h2>
                  <p style={{ color: 'var(--text-secondary)', fontSize: '0.85rem', marginBottom: '1.5rem' }}>
                    Configure which roles can see your server channels. Set a channel to private to hide it from `@everyone` (standard members), and check the roles that should see it.
                  </p>

                  <div className="grid-2" style={{ gridTemplateColumns: '1fr 1.5fr', gap: '20px' }}>
                    <div>
                      <div className="form-group">
                        <label>Select Target Channel</label>
                        <select
                          className="form-select"
                          value={permChannelId}
                          onChange={e => {
                            setPermChannelId(e.target.value);
                            fetchChannelPermissions(e.target.value);
                          }}
                        >
                          <option value="">-- Choose Channel --</option>
                          {channels.filter(ch => ch.type !== 2).map(ch => (
                            <option key={ch.id} value={ch.id}>#{ch.name}</option>
                          ))}
                        </select>
                      </div>

                      {permChannelId && (
                        <div className="form-group" style={{ marginTop: '1.5rem' }}>
                          <div className="toggle-wrapper">
                            <div className="toggle-label-desc">
                              <h4>Private Channel (Hidden)</h4>
                              <p>Disable view permissions for `@everyone` (standard members).</p>
                            </div>
                            <label className="switch">
                              <input
                                type="checkbox"
                                checked={permIsPrivate}
                                onChange={e => setPermIsPrivate(e.target.checked)}
                              />
                              <span className="slider"></span>
                            </label>
                          </div>
                        </div>
                      )}

                      {permChannelId && (
                        <button
                          className="btn btn-primary"
                          disabled={permSaving || permLoading}
                          onClick={saveChannelPermissions}
                          style={{ width: '100%', justifyContent: 'center', marginTop: '1.5rem', padding: '10px' }}
                        >
                          {permSaving ? 'Saving Permissions...' : '💾 Save Channel Permissions'}
                        </button>
                      )}
                    </div>

                    <div>
                      {permLoading ? (
                        <div style={{ textAlign: 'center', padding: '40px', color: 'var(--text-muted)' }}>
                          Loading channel permission settings...
                        </div>
                      ) : permChannelId ? (
                        <div>
                          <h3 style={{ marginBottom: '10px', fontSize: '1rem' }}>Allowed Roles</h3>
                          <p style={{ color: 'var(--text-secondary)', fontSize: '0.8rem', marginBottom: '12px' }}>
                            Check the roles that are explicitly allowed to view this channel:
                          </p>

                          <div
                            style={{
                              display: 'flex',
                              flexDirection: 'column',
                              gap: '8px',
                              maxHeight: '300px',
                              overflowY: 'auto',
                              padding: '10px',
                              border: '1px solid var(--panel-border)',
                              borderRadius: '8px',
                              background: 'rgba(0,0,0,0.01)'
                            }}
                          >
                            {roles.map(role => {
                              const isChecked = permAllowedRoles.includes(role.id);
                              return (
                                <label
                                  key={role.id}
                                  style={{
                                    display: 'flex',
                                    alignItems: 'center',
                                    gap: '10px',
                                    padding: '8px',
                                    borderRadius: '6px',
                                    background: isChecked ? 'rgba(37, 99, 235, 0.05)' : 'transparent',
                                    cursor: 'pointer',
                                    border: '1px solid transparent',
                                    borderColor: isChecked ? 'rgba(37, 99, 235, 0.15)' : 'transparent',
                                    transition: 'background 0.2s'
                                  }}
                                >
                                  <input
                                    type="checkbox"
                                    checked={isChecked}
                                    onChange={e => {
                                      if (e.target.checked) {
                                        setPermAllowedRoles([...permAllowedRoles, role.id]);
                                      } else {
                                        setPermAllowedRoles(permAllowedRoles.filter(id => id !== role.id));
                                      }
                                    }}
                                  />
                                  <span
                                    style={{
                                      width: '12px',
                                      height: '12px',
                                      borderRadius: '50%',
                                      backgroundColor: role.color || '#5865f2',
                                      display: 'inline-block'
                                    }}
                                  />
                                  <span style={{ fontWeight: isChecked ? 600 : 400 }}>{role.name}</span>
                                </label>
                              );
                            })}
                          </div>
                        </div>
                      ) : (
                        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', height: '100%', border: '2px dashed var(--panel-border)', borderRadius: '12px', padding: '40px', color: 'var(--text-muted)', textAlign: 'center' }}>
                          Select a channel on the left to edit its access permissions.
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              )}

              {rolesSubTab === 'aiArranger' && (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
                  {/* Top Header Card */}
                  <div className="glass-panel">
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: '15px', marginBottom: '1.5rem', borderBottom: '1px solid var(--panel-border)', paddingBottom: '14px' }}>
                      <div>
                        <h2 style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                          ✨ AI Role Arranger & Hierarchy Organizer
                        </h2>
                        <p style={{ color: 'var(--text-secondary)', fontSize: '0.9rem', marginTop: '6px', maxWidth: '700px' }}>
                          Let AI analyze all server roles, design a clean hierarchy (Leadership, Staff, VIP Traders, Community Badges), polish names with emojis, and harmonize colors.
                        </p>
                      </div>
                      <div style={{ display: 'flex', gap: '8px' }}>
                        <span className="pill green" style={{ padding: '6px 12px', fontSize: '0.8rem' }}>
                          💡 Plan preview is free (No Passcode)
                        </span>
                      </div>
                    </div>

                    {/* Options Toggles */}
                    <div style={{
                      display: 'grid',
                      gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))',
                      gap: '15px',
                      background: 'rgba(0,0,0,0.02)',
                      border: '1px solid var(--panel-border)',
                      padding: '16px',
                      borderRadius: '8px',
                      marginBottom: '1.5rem'
                    }}>
                      <div className="toggle-wrapper" style={{ padding: '4px 0' }}>
                        <div className="toggle-label-desc">
                          <h4 style={{ fontSize: '0.9rem' }}>✨ AI Emojis & Clean Names</h4>
                          <p style={{ fontSize: '0.75rem' }}>Prefix roles with professional tier emojis (e.g. 🛡️ Moderator)</p>
                        </div>
                        <label className="switch">
                          <input type="checkbox" checked={aiRoleAutoEmoji} onChange={e => setAiRoleAutoEmoji(e.target.checked)} />
                          <span className="slider"></span>
                        </label>
                      </div>

                      <div className="toggle-wrapper" style={{ padding: '4px 0' }}>
                        <div className="toggle-label-desc">
                          <h4 style={{ fontSize: '0.9rem' }}>🎨 Harmonize Color Palette</h4>
                          <p style={{ fontSize: '0.75rem' }}>Coordinate colors by tier (gold for leaders, blue for mods, etc.)</p>
                        </div>
                        <label className="switch">
                          <input type="checkbox" checked={aiRoleHarmonizeColors} onChange={e => setAiRoleHarmonizeColors(e.target.checked)} />
                          <span className="slider"></span>
                        </label>
                      </div>

                      <div className="toggle-wrapper" style={{ padding: '4px 0' }}>
                        <div className="toggle-label-desc">
                          <h4 style={{ fontSize: '0.9rem' }}>📶 Re-order Hierarchy</h4>
                          <p style={{ fontSize: '0.75rem' }}>Adjust Discord role positions by authority within bot limits</p>
                        </div>
                        <label className="switch">
                          <input type="checkbox" checked={aiRoleReorder} onChange={e => setAiRoleReorder(e.target.checked)} />
                          <span className="slider"></span>
                        </label>
                      </div>
                    </div>

                    {!aiRolePlan && !aiRoleLoading && (
                      <div style={{ textAlign: 'center', padding: '30px 20px' }}>
                        <div style={{ fontSize: '3rem', marginBottom: '14px' }}>🛡️⚡👑</div>
                        <h3 style={{ marginBottom: '8px' }}>Ready to Structure Your Roles</h3>
                        <p style={{ color: 'var(--text-secondary)', fontSize: '0.85rem', maxWidth: '550px', margin: '0 auto 20px auto' }}>
                          AI will inspect your {roles.length} roles, check hierarchy permissions, and construct a complete organization blueprint for you to inspect before any change is made.
                        </p>
                        <button
                          className="btn btn-primary"
                          onClick={handleAISuggestRoles}
                          style={{ padding: '12px 28px', fontSize: '1rem', borderRadius: '8px' }}
                        >
                          🔍 Analyze & Generate Role Plan
                        </button>
                      </div>
                    )}

                    {aiRoleLoading && (
                      <div style={{ textAlign: 'center', padding: '50px 20px' }}>
                        <div style={{ fontSize: '3rem', animation: 'spin 1.2s infinite linear' }}>✨</div>
                        <h3 style={{ marginTop: '16px' }}>AI is structuring role hierarchy...</h3>
                        <p style={{ color: 'var(--text-secondary)', fontSize: '0.85rem' }}>Analyzing authority tiers, naming, and color palettes. This takes a few seconds.</p>
                      </div>
                    )}
                  </div>

                  {/* Plan Review Section */}
                  {aiRolePlan && !aiRoleLoading && (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
                      {/* Summary Banner */}
                      <div className="glass-panel" style={{
                        background: 'linear-gradient(135deg, rgba(16, 185, 129, 0.05), rgba(6, 182, 212, 0.05))',
                        border: '1px solid rgba(16, 185, 129, 0.25)'
                      }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '10px', marginBottom: '8px' }}>
                          <h3 style={{ margin: 0, display: 'flex', alignItems: 'center', gap: '8px', color: 'var(--accent-green)' }}>
                            📋 Proposed Role Organization Blueprint
                          </h3>
                          <button
                            className="btn btn-secondary"
                            onClick={() => setAiRolePlan(null)}
                            style={{ fontSize: '0.8rem', padding: '4px 10px' }}
                          >
                            Discard Plan
                          </button>
                        </div>
                        <p style={{ margin: 0, fontSize: '0.9rem', color: 'var(--text-primary)', lineHeight: '1.5' }}>
                          {aiRolePlan.summary}
                        </p>

                        {aiRolePlan.recommendations && aiRolePlan.recommendations.length > 0 && (
                          <div style={{ marginTop: '14px', paddingTop: '12px', borderTop: '1px dashed var(--panel-border)' }}>
                            <strong style={{ fontSize: '0.8rem', color: 'var(--text-secondary)', textTransform: 'uppercase', letterSpacing: '0.5px' }}>
                              💡 AI Recommendations:
                            </strong>
                            <ul style={{ margin: '6px 0 0 18px', padding: 0, fontSize: '0.85rem', color: 'var(--text-secondary)' }}>
                              {aiRolePlan.recommendations.map((rec: string, rIdx: number) => (
                                <li key={rIdx} style={{ marginBottom: '4px' }}>{rec}</li>
                              ))}
                            </ul>
                          </div>
                        )}
                      </div>

                      {/* Tiers List */}
                      {aiRolePlan.tiers.map((tier: any, tIdx: number) => (
                        <div key={tIdx} className="glass-panel" style={{ padding: '20px' }}>
                          <div style={{ marginBottom: '14px', borderBottom: '1px solid var(--panel-border)', paddingBottom: '8px' }}>
                            <h3 style={{ margin: '0 0 4px 0', fontSize: '1.1rem', color: 'var(--text-primary)' }}>
                              {tier.tierName}
                            </h3>
                            <p style={{ margin: 0, fontSize: '0.8rem', color: 'var(--text-secondary)' }}>
                              {tier.description}
                            </p>
                          </div>

                          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(320px, 1fr))', gap: '12px' }}>
                            {tier.roles.map((r: any) => (
                              <div
                                key={r.id}
                                style={{
                                  background: r.isProtected ? 'rgba(239, 68, 68, 0.04)' : 'rgba(0,0,0,0.02)',
                                  border: r.isProtected ? '1px solid rgba(239, 68, 68, 0.2)' : '1px solid var(--panel-border)',
                                  borderRadius: '8px',
                                  padding: '12px 14px',
                                  display: 'flex',
                                  flexDirection: 'column',
                                  gap: '8px'
                                }}
                              >
                                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                                    <span className="pill cyan" style={{ fontSize: '0.7rem', padding: '2px 6px', fontWeight: 700 }}>
                                      Rank #{r.suggestedPositionRank}
                                    </span>
                                    {r.isProtected && (
                                      <span className="pill red" style={{ fontSize: '0.7rem', padding: '2px 6px' }}>
                                        🔒 Protected / Locked
                                      </span>
                                    )}
                                  </div>
                                  <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                                    {/* Color Indicator */}
                                    <div
                                      style={{
                                        width: '14px',
                                        height: '14px',
                                        borderRadius: '4px',
                                        background: r.currentColor || '#5865f2',
                                        border: '1px solid rgba(255,255,255,0.2)'
                                      }}
                                      title={`Current Color: ${r.currentColor}`}
                                    />
                                    {aiRoleHarmonizeColors && r.suggestedColor !== r.currentColor && (
                                      <>
                                        <span style={{ fontSize: '0.7rem', color: 'var(--text-secondary)' }}>&rarr;</span>
                                        <div
                                          style={{
                                            width: '14px',
                                            height: '14px',
                                            borderRadius: '4px',
                                            background: r.suggestedColor,
                                            border: '1px solid rgba(255,255,255,0.3)',
                                            boxShadow: `0 0 6px ${r.suggestedColor}55`
                                          }}
                                          title={`Suggested Color: ${r.suggestedColor}`}
                                        />
                                      </>
                                    )}
                                  </div>
                                </div>

                                <div style={{ fontSize: '0.9rem', fontWeight: 600, color: 'var(--text-primary)' }}>
                                  {aiRoleAutoEmoji && r.suggestedName !== r.currentName ? (
                                    <span>
                                      <span style={{ textDecoration: 'line-through', opacity: 0.6, marginRight: '8px', fontSize: '0.85rem' }}>
                                        {r.currentName}
                                      </span>
                                      <span style={{ color: 'var(--accent-green)' }}>
                                        {r.suggestedName}
                                      </span>
                                    </span>
                                  ) : (
                                    <span>{r.suggestedName || r.currentName}</span>
                                  )}
                                </div>

                                {r.reason && (
                                  <div style={{ fontSize: '0.78rem', color: 'var(--text-secondary)', lineHeight: '1.4' }}>
                                    {r.reason}
                                  </div>
                                )}
                              </div>
                            ))}
                          </div>
                        </div>
                      ))}

                      {/* Passcode Confirmation & Execution Block */}
                      <div className="glass-panel" style={{
                        background: 'rgba(6, 182, 212, 0.03)',
                        border: '1px solid rgba(6, 182, 212, 0.25)',
                        padding: '20px'
                      }}>
                        <div style={{ display: 'flex', flexDirection: 'column', gap: '12px', maxWidth: '600px', marginBottom: '1.5rem' }}>
                          <h4 style={{ margin: 0, fontSize: '0.95rem', color: 'var(--accent-cyan)' }}>
                            🔒 AI Organizer Security Passcode Required
                          </h4>
                          <p style={{ margin: 0, fontSize: '0.8rem', color: 'var(--text-secondary)' }}>
                            Applying structural changes to Discord roles requires the backend security passcode (same passcode as Channel Organizer).
                          </p>
                          <input
                            type="password"
                            className="form-input"
                            style={{ padding: '8px 12px', fontSize: '0.875rem' }}
                            placeholder="Enter AI organizer passcode..."
                            value={aiPasscode}
                            onChange={e => setAiPasscode(e.target.value)}
                          />
                        </div>

                        <div style={{ display: 'flex', gap: '12px', flexWrap: 'wrap' }}>
                          <button
                            className="btn btn-primary"
                            disabled={aiRoleApplying}
                            onClick={handleAIApplyRoles}
                            style={{
                              padding: '12px 24px',
                              fontSize: '0.95rem',
                              borderRadius: '8px',
                              background: 'linear-gradient(135deg, #10b981, #06b6d4)',
                              border: 'none',
                              fontWeight: 700
                            }}
                          >
                            {aiRoleApplying ? '⏳ Applying to Discord...' : '🚀 Apply Role Arrangement to Discord'}
                          </button>

                          <button
                            className="btn btn-secondary"
                            disabled={aiRoleApplying}
                            onClick={() => setAiRolePlan(null)}
                            style={{ padding: '12px 20px', borderRadius: '8px' }}
                          >
                            Discard Plan
                          </button>
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              )}

              {rolesSubTab === 'mentionPerms' && (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
                  {/* Top Header Card */}
                  <div className="glass-panel">
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: '15px', marginBottom: '1.2rem', borderBottom: '1px solid var(--panel-border)', paddingBottom: '12px' }}>
                      <div>
                        <h2 style={{ margin: '0 0 6px 0', display: 'flex', alignItems: 'center', gap: '10px' }}>
                          📢 Tag &amp; Mention Permissions Manager
                        </h2>
                        <p style={{ margin: 0, color: 'var(--text-secondary)', fontSize: '0.85rem', maxWidth: '750px' }}>
                          Yahan se aap easily dekh aur control kar sakte hain ki kaunse roles ko <strong>@everyone</strong> ya <strong>@here</strong> tag karne ka permission hai, aur kaunse roles ko aam members ping kar sakte hain. Unauthorized pings aur server-wide spam ko yahin se 1 click me secure karein.
                        </p>
                      </div>

                      <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap' }}>
                        <button
                          className="btn btn-secondary"
                          onClick={fetchMentionRoles}
                          disabled={loadingMentionRoles}
                          style={{ borderRadius: '8px', padding: '8px 16px', display: 'flex', alignItems: 'center', gap: '6px' }}
                        >
                          🔄 {loadingMentionRoles ? 'Refreshing...' : 'Refresh Roles'}
                        </button>
                        <button
                          className="btn btn-danger"
                          onClick={handleMentionLockdown}
                          disabled={mentionActionLoading === 'lockdown'}
                          style={{
                            borderRadius: '8px',
                            padding: '8px 16px',
                            display: 'flex',
                            alignItems: 'center',
                            gap: '6px',
                            background: 'linear-gradient(135deg, #ef4444, #b91c1c)',
                            color: '#fff',
                            fontWeight: 600,
                            border: 'none'
                          }}
                        >
                          🔒 {mentionActionLoading === 'lockdown' ? 'Applying...' : 'Lockdown @everyone Tags'}
                        </button>
                      </div>
                    </div>

                    {!botCanManageRoles && (
                      <div style={{ padding: '12px 16px', borderRadius: '8px', background: 'rgba(239, 68, 68, 0.1)', border: '1px solid rgba(239, 68, 68, 0.3)', marginBottom: '1.5rem', display: 'flex', alignItems: 'center', gap: '10px' }}>
                        <span style={{ fontSize: '1.2rem' }}>⚠️</span>
                        <div style={{ fontSize: '0.85rem', color: '#f87171' }}>
                          <strong>Bot Permission Alert:</strong> Bot ke paas Discord me <code>Manage Roles</code> permission nahi hai. Permission toggles chalane ke liye Discord Server Settings &gt; Roles me jakar bot ke role ko <code>Manage Roles</code> permission dein aur bot ke role ko un roles ke upar rakhein jinhe modify karna hai.
                        </div>
                      </div>
                    )}

                    {/* Stat Metrics Grid */}
                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '15px' }}>
                      <div style={{ padding: '14px', borderRadius: '8px', background: 'rgba(255,255,255,0.02)', border: '1px solid var(--panel-border)' }}>
                        <div style={{ fontSize: '0.75rem', color: 'var(--text-secondary)', textTransform: 'uppercase', fontWeight: 600, marginBottom: '6px' }}>
                          Total Roles
                        </div>
                        <div style={{ fontSize: '1.6rem', fontWeight: 700, color: 'var(--text-primary)' }}>
                          {mentionRoles.length}
                        </div>
                        <div style={{ fontSize: '0.75rem', color: 'var(--text-secondary)', marginTop: '4px' }}>
                          Server ke total roles
                        </div>
                      </div>

                      <div style={{
                        padding: '14px',
                        borderRadius: '8px',
                        background: mentionRoles.some(r => r.canMentionEveryone && !r.isAdmin) ? 'rgba(239, 68, 68, 0.08)' : 'rgba(255,255,255,0.02)',
                        border: mentionRoles.some(r => r.canMentionEveryone && !r.isAdmin) ? '1px solid rgba(239, 68, 68, 0.3)' : '1px solid var(--panel-border)'
                      }}>
                        <div style={{ fontSize: '0.75rem', color: mentionRoles.some(r => r.canMentionEveryone && !r.isAdmin) ? '#ef4444' : 'var(--text-secondary)', textTransform: 'uppercase', fontWeight: 600, marginBottom: '6px' }}>
                          Can Tag @everyone
                        </div>
                        <div style={{ fontSize: '1.6rem', fontWeight: 700, color: mentionRoles.some(r => r.canMentionEveryone && !r.isAdmin) ? '#ef4444' : 'var(--text-primary)' }}>
                          {mentionRoles.filter(r => r.canMentionEveryone || r.isAdmin).length}
                        </div>
                        <div style={{ fontSize: '0.75rem', color: mentionRoles.some(r => r.canMentionEveryone && !r.isAdmin) ? '#f87171' : 'var(--text-secondary)', marginTop: '4px' }}>
                          {mentionRoles.filter(r => r.canMentionEveryone && !r.isAdmin).length > 0
                            ? `⚠️ ${mentionRoles.filter(r => r.canMentionEveryone && !r.isAdmin).length} non-admin roles can ping!`
                            : 'Protected (only admins)'}
                        </div>
                      </div>

                      <div style={{ padding: '14px', borderRadius: '8px', background: 'rgba(255,255,255,0.02)', border: '1px solid var(--panel-border)' }}>
                        <div style={{ fontSize: '0.75rem', color: 'var(--text-secondary)', textTransform: 'uppercase', fontWeight: 600, marginBottom: '6px' }}>
                          Administrators
                        </div>
                        <div style={{ fontSize: '1.6rem', fontWeight: 700, color: '#38bdf8' }}>
                          {mentionRoles.filter(r => r.isAdmin).length}
                        </div>
                        <div style={{ fontSize: '0.75rem', color: 'var(--text-secondary)', marginTop: '4px' }}>
                          Full server admin access
                        </div>
                      </div>

                      <div style={{ padding: '14px', borderRadius: '8px', background: 'rgba(255,255,255,0.02)', border: '1px solid var(--panel-border)' }}>
                        <div style={{ fontSize: '0.75rem', color: 'var(--text-secondary)', textTransform: 'uppercase', fontWeight: 600, marginBottom: '6px' }}>
                          Mentionable Roles
                        </div>
                        <div style={{ fontSize: '1.6rem', fontWeight: 700, color: '#10b981' }}>
                          {mentionRoles.filter(r => r.isMentionable).length}
                        </div>
                        <div style={{ fontSize: '0.75rem', color: 'var(--text-secondary)', marginTop: '4px' }}>
                          Koi bhi aam member tag kar sakta hai
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Filter & Search Bar */}
                  <div className="glass-panel" style={{ padding: '16px 20px' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '14px' }}>
                      <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap', alignItems: 'center' }}>
                        <span style={{ fontSize: '0.8rem', color: 'var(--text-secondary)', marginRight: '4px', fontWeight: 600 }}>Filter:</span>
                        {[
                          { id: 'all', label: 'All Roles' },
                          { id: 'highRisk', label: '⚠️ High Risk (Tag Perms)' },
                          { id: 'canTag', label: 'Can Tag @everyone' },
                          { id: 'cannotTag', label: '🔒 Blocked from Tagging' },
                          { id: 'mentionable', label: '🔔 Mentionable by Anyone' }
                        ].map(f => (
                          <button
                            key={f.id}
                            className={`btn ${mentionFilter === f.id ? 'btn-primary' : 'btn-secondary'}`}
                            onClick={() => setMentionFilter(f.id as any)}
                            style={{
                              fontSize: '0.8rem',
                              padding: '5px 12px',
                              borderRadius: '6px',
                              background: mentionFilter === f.id && f.id === 'highRisk' ? 'rgba(239, 68, 68, 0.9)' : undefined
                            }}
                          >
                            {f.label}
                          </button>
                        ))}
                      </div>

                      <div style={{ minWidth: '240px', flex: '1', maxWidth: '340px' }}>
                        <input
                          type="text"
                          className="form-input"
                          style={{ padding: '8px 12px', fontSize: '0.85rem' }}
                          placeholder="Search role by name..."
                          value={mentionSearch}
                          onChange={e => setMentionSearch(e.target.value)}
                        />
                      </div>
                    </div>
                  </div>

                  {/* Roles Table */}
                  <div className="glass-panel" style={{ padding: '0px', overflow: 'hidden' }}>
                    {loadingMentionRoles && mentionRoles.length === 0 ? (
                      <div style={{ padding: '40px', textAlign: 'center', color: 'var(--text-secondary)' }}>
                        <div style={{ fontSize: '1.5rem', marginBottom: '8px' }}>🔄</div>
                        Discord server roles &amp; permissions fetch ho rahe hain...
                      </div>
                    ) : (
                      <div style={{ overflowX: 'auto' }}>
                        <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left', fontSize: '0.875rem' }}>
                          <thead>
                            <tr style={{ background: 'rgba(0,0,0,0.06)', borderBottom: '1px solid var(--panel-border)' }}>
                              <th style={{ padding: '14px 18px', fontWeight: 600 }}>Role</th>
                              <th style={{ padding: '14px 18px', fontWeight: 600 }}>Members</th>
                              <th style={{ padding: '14px 18px', fontWeight: 600, minWidth: '220px' }}>Can Tag @everyone / @here</th>
                              <th style={{ padding: '14px 18px', fontWeight: 600, minWidth: '220px' }}>Role is Mentionable</th>
                              <th style={{ padding: '14px 18px', fontWeight: 600, textAlign: 'right' }}>Security Status</th>
                            </tr>
                          </thead>
                          <tbody>
                            {(() => {
                              const filtered = mentionRoles.filter(role => {
                                if (mentionSearch.trim()) {
                                  const q = mentionSearch.toLowerCase().trim();
                                  if (!role.name.toLowerCase().includes(q)) return false;
                                }
                                if (mentionFilter === 'canTag') return role.canMentionEveryone || role.isAdmin;
                                if (mentionFilter === 'cannotTag') return !role.canMentionEveryone && !role.isAdmin;
                                if (mentionFilter === 'mentionable') return role.isMentionable;
                                if (mentionFilter === 'highRisk') return role.canMentionEveryone && !role.isAdmin;
                                return true;
                              });

                              if (filtered.length === 0) {
                                return (
                                  <tr>
                                    <td colSpan={5} style={{ padding: '30px', textAlign: 'center', color: 'var(--text-secondary)' }}>
                                      No roles match this search/filter.
                                    </td>
                                  </tr>
                                );
                              }

                              return filtered.map(role => {
                                const isActionLoading = mentionActionLoading === `everyone-${role.id}` || mentionActionLoading === `mentionable-${role.id}`;
                                const isHighRisk = role.canMentionEveryone && !role.isAdmin;

                                return (
                                  <tr
                                    key={role.id}
                                    style={{
                                      borderBottom: '1px solid var(--panel-border)',
                                      background: isHighRisk ? 'rgba(239, 68, 68, 0.03)' : undefined,
                                      transition: 'background 0.2s'
                                    }}
                                  >
                                    {/* Role Identity */}
                                    <td style={{ padding: '14px 18px' }}>
                                      <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                                        <div
                                          style={{
                                            width: '12px',
                                            height: '12px',
                                            borderRadius: '50%',
                                            background: role.color === '#000000' || !role.color ? '#99aab5' : role.color,
                                            boxShadow: `0 0 8px ${role.color === '#000000' || !role.color ? '#99aab5' : role.color}40`,
                                            flexShrink: 0
                                          }}
                                        />
                                        <div>
                                          <div style={{ fontWeight: 600, color: 'var(--text-primary)', display: 'flex', alignItems: 'center', gap: '6px' }}>
                                            {role.name}
                                            {role.isEveryone && (
                                              <span style={{ fontSize: '0.65rem', padding: '1px 6px', borderRadius: '4px', background: 'rgba(255,255,255,0.08)', color: 'var(--text-secondary)' }}>
                                                Default
                                              </span>
                                            )}
                                          </div>
                                          <div style={{ fontSize: '0.7rem', color: 'var(--text-secondary)', marginTop: '2px' }}>
                                            Rank #{role.position} • ID: {role.id}
                                          </div>
                                        </div>
                                      </div>
                                    </td>

                                    {/* Member Count */}
                                    <td style={{ padding: '14px 18px', color: 'var(--text-secondary)' }}>
                                      👥 {role.memberCount}
                                    </td>

                                    {/* Can Tag @everyone / @here */}
                                    <td style={{ padding: '14px 18px' }}>
                                      {role.isAdmin ? (
                                        <div style={{ display: 'flex', alignItems: 'center', gap: '6px', color: '#38bdf8', fontSize: '0.8rem', fontWeight: 600 }}>
                                          <span>🛡️ Admin Override</span>
                                          <span style={{ fontSize: '0.7rem', opacity: 0.8 }}>(Always Allowed)</span>
                                        </div>
                                      ) : !role.canBotEdit && !role.isEveryone ? (
                                        <div style={{ display: 'flex', alignItems: 'center', gap: '6px', color: 'var(--text-secondary)', fontSize: '0.8rem' }}>
                                          <span>🔒 Role Above Bot</span>
                                          <span style={{ fontSize: '0.7rem', color: role.canMentionEveryone ? '#ef4444' : '#10b981' }}>
                                            ({role.canMentionEveryone ? 'Allowed' : 'Blocked'})
                                          </span>
                                        </div>
                                      ) : (
                                        <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                                          <label className="switch" style={{ margin: 0, opacity: isActionLoading ? 0.5 : 1 }}>
                                            <input
                                              type="checkbox"
                                              checked={role.canMentionEveryone}
                                              disabled={isActionLoading}
                                              onChange={() => handleToggleMentionEveryone(role)}
                                            />
                                            <span className="slider"></span>
                                          </label>
                                          <span
                                            style={{
                                              fontSize: '0.8rem',
                                              fontWeight: 600,
                                              color: role.canMentionEveryone ? '#ef4444' : 'var(--text-secondary)'
                                            }}
                                          >
                                            {role.canMentionEveryone ? '⚠️ Allowed (Can Tag All)' : 'Blocked (Safe)'}
                                          </span>
                                        </div>
                                      )}
                                    </td>

                                    {/* Role is Mentionable */}
                                    <td style={{ padding: '14px 18px' }}>
                                      {role.isEveryone ? (
                                        <span style={{ fontSize: '0.75rem', color: 'var(--text-secondary)' }}>
                                          — Controlled by Mention Perm
                                        </span>
                                      ) : !role.canBotEdit ? (
                                        <div style={{ display: 'flex', alignItems: 'center', gap: '6px', color: 'var(--text-secondary)', fontSize: '0.8rem' }}>
                                          <span>🔒 Role Above Bot</span>
                                          <span style={{ fontSize: '0.7rem' }}>({role.isMentionable ? 'Mentionable' : 'Hidden'})</span>
                                        </div>
                                      ) : (
                                        <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                                          <label className="switch" style={{ margin: 0, opacity: isActionLoading ? 0.5 : 1 }}>
                                            <input
                                              type="checkbox"
                                              checked={role.isMentionable}
                                              disabled={isActionLoading}
                                              onChange={() => handleToggleMentionable(role)}
                                            />
                                            <span className="slider"></span>
                                          </label>
                                          <span
                                            style={{
                                              fontSize: '0.8rem',
                                              fontWeight: 600,
                                              color: role.isMentionable ? '#10b981' : 'var(--text-secondary)'
                                            }}
                                          >
                                            {role.isMentionable ? '🔔 Anyone can ping' : '🔒 Staff only'}
                                          </span>
                                        </div>
                                      )}
                                    </td>

                                    {/* Risk Status */}
                                    <td style={{ padding: '14px 18px', textAlign: 'right' }}>
                                      {role.isAdmin ? (
                                        <span style={{ padding: '3px 8px', borderRadius: '4px', fontSize: '0.75rem', fontWeight: 600, background: 'rgba(56, 189, 248, 0.15)', color: '#38bdf8' }}>
                                          🛡️ Admin
                                        </span>
                                      ) : isHighRisk ? (
                                        <span style={{ padding: '3px 8px', borderRadius: '4px', fontSize: '0.75rem', fontWeight: 600, background: 'rgba(239, 68, 68, 0.15)', color: '#ef4444' }}>
                                          🔴 High Risk
                                        </span>
                                      ) : role.isMentionable ? (
                                        <span style={{ padding: '3px 8px', borderRadius: '4px', fontSize: '0.75rem', fontWeight: 600, background: 'rgba(245, 158, 11, 0.15)', color: '#f59e0b' }}>
                                          🔔 Pingable
                                        </span>
                                      ) : (
                                        <span style={{ padding: '3px 8px', borderRadius: '4px', fontSize: '0.75rem', fontWeight: 600, background: 'rgba(16, 185, 129, 0.15)', color: '#10b981' }}>
                                          🟢 Safe
                                        </span>
                                      )}
                                    </td>
                                  </tr>
                                );
                              });
                            })()}
                          </tbody>
                        </table>
                      </div>
                    )}
                  </div>
                </div>
              )}
            </div>
          )}

          {activeTab === 'automod' && (
            <div className="glass-panel">
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.5rem', borderBottom: '1px solid var(--panel-border)', paddingBottom: '10px' }}>
                <div>
                  <h2>🤖 Auto-Moderation Configuration</h2>
                  <p style={{ color: 'var(--text-secondary)', fontSize: '0.9rem' }}>Enable automated message filters to protect your server from link-spam, keyboard mashes, and bad words.</p>
                </div>
                <button className="btn" onClick={saveAutoModConfigs}>Save Automod Settings</button>
              </div>

              <div className="grid-2">
                <div style={{ display: 'flex', flexDirection: 'column', gap: '15px' }}>
                  <div className="toggle-wrapper">
                    <div className="toggle-label-desc">
                      <h4>🔗 Block Invitation / External Links</h4>
                      <p>Deletes messages containing links (e.g. https://, discord.gg).</p>
                    </div>
                    <label className="switch">
                      <input type="checkbox" checked={blockLinks} onChange={(e) => setBlockLinks(e.target.checked)} />
                      <span className="slider"></span>
                    </label>
                  </div>

                  <div className="toggle-wrapper">
                    <div className="toggle-label-desc">
                      <h4>🔠 Caps Spam Blocker</h4>
                      <p>Deletes messages that have more than 70% capital letters.</p>
                    </div>
                    <label className="switch">
                      <input type="checkbox" checked={blockCaps} onChange={(e) => setBlockCaps(e.target.checked)} />
                      <span className="slider"></span>
                    </label>
                  </div>

                  <div className="toggle-wrapper">
                    <div className="toggle-label-desc">
                      <h4>🤬 Block Blacklisted Bad Words</h4>
                      <p>Enable automated word checking and deleting.</p>
                    </div>
                    <label className="switch">
                      <input type="checkbox" checked={badWordsEnabled} onChange={(e) => setBadWordsEnabled(e.target.checked)} />
                      <span className="slider"></span>
                    </label>
                  </div>

                  <div className="toggle-wrapper">
                    <div className="toggle-label-desc">
                      <h4>📢 Anti-Mass Mention Shield</h4>
                      <p>Deletes messages that spam tags/mentions (users, roles, @everyone) to stop ping abuse.</p>
                    </div>
                    <label className="switch">
                      <input type="checkbox" checked={blockMassMentions} onChange={(e) => setBlockMassMentions(e.target.checked)} />
                      <span className="slider"></span>
                    </label>
                  </div>

                  {blockMassMentions && (
                    <div style={{ display: 'flex', alignItems: 'center', gap: '10px', padding: '10px 14px', background: 'rgba(0,0,0,0.03)', borderRadius: '8px', border: '1px solid var(--panel-border)' }}>
                      <label style={{ fontSize: '0.85rem', fontWeight: 600, color: 'var(--text-secondary)' }}>
                        Max Mentions Limit:
                      </label>
                      <input
                        type="number"
                        min="1"
                        max="20"
                        value={maxMentionsLimit}
                        onChange={(e) => setMaxMentionsLimit(Math.max(1, parseInt(e.target.value) || 1))}
                        className="form-input"
                        style={{ width: '80px', padding: '6px 10px', fontSize: '0.85rem' }}
                      />
                      <span style={{ fontSize: '0.75rem', color: 'var(--text-secondary)' }}>
                        (Messages with more tags will be deleted &amp; warned)
                      </span>
                    </div>
                  )}
                </div>

                <div style={{ background: 'rgba(0,0,0,0.02)', padding: '20px', borderRadius: '8px', border: '1px solid var(--panel-border)' }}>
                  <h3>🤬 Bad Words Blacklist Manager</h3>
                  <p style={{ color: 'var(--text-secondary)', fontSize: '0.8rem', marginBottom: '15px' }}>Type phrases or words that should trigger auto-deletion. Press Enter or click + Add to insert.</p>

                  <form onSubmit={handleAddBadWord} style={{ display: 'flex', gap: '10px', marginBottom: '1.5rem' }}>
                    <input 
                      type="text" 
                      className="form-input" 
                      disabled={!badWordsEnabled}
                      placeholder="Type badword here..." 
                      value={newBadWord} 
                      onChange={(e) => setNewBadWord(e.target.value)} 
                    />
                    <button type="submit" className="btn" disabled={!badWordsEnabled}>+ Add</button>
                  </form>

                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px', maxHeight: '180px', overflowY: 'auto' }}>
                    {badWordsList.length === 0 ? (
                      <span style={{ color: 'var(--text-muted)', fontSize: '0.9rem' }}>No bad words currently filtered.</span>
                    ) : (
                      badWordsList.map(word => (
                        <span 
                          key={word} 
                          className="pill red" 
                          style={{ cursor: 'pointer', padding: '6px 12px', fontSize: '0.85rem' }} 
                          onClick={() => badWordsEnabled && handleRemoveBadWord(word)}
                        >
                          {word} {badWordsEnabled ? ' ×' : ''}
                        </span>
                      ))
                    )}
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* TAB CONTENT: Custom Triggers */}
          {activeTab === 'triggers' && (
            <div className="glass-panel">
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.5rem', borderBottom: '1px solid var(--panel-border)', paddingBottom: '10px' }}>
                <div>
                  <h2>💬 Custom Trigger Auto-Responders</h2>
                  <p style={{ color: 'var(--text-secondary)', fontSize: '0.9rem' }}>Configure words that prompt the bot to automatically reply with specific content.</p>
                </div>
              </div>

              <div className="grid-2" style={{ gridTemplateColumns: '1fr 2fr' }}>
                <form onSubmit={addTrigger} style={{ background: 'rgba(0, 0, 0, 0.02)', padding: '20px', borderRadius: '8px', border: '1px solid var(--panel-border)', height: 'fit-content' }}>
                  <h3 style={{ marginBottom: '15px' }}>Create New Auto-Responder</h3>
                  <div className="form-group">
                    <label>Trigger Command / Keyword</label>
                    <input type="text" className="form-input" required placeholder="e.g. !rules" value={newTriggerText} onChange={(e) => setNewTriggerText(e.target.value)} />
                  </div>
                  <div className="form-group">
                    <label>Auto Reply Message</label>
                    <textarea className="form-textarea" required placeholder="Welcome to our server! Rules: 1. No ads..." value={newTriggerReply} onChange={(e) => setNewTriggerReply(e.target.value)} />
                  </div>
                  <button type="submit" className="btn" style={{ width: '100%', justifyContent: 'center' }}>+ Create Trigger</button>
                </form>

                <div>
                  <div className="table-container" style={{ marginTop: 0 }}>
                    <table className="custom-table">
                      <thead>
                        <tr>
                          <th style={{ width: '30%' }}>Keyword Trigger</th>
                          <th>Bot Auto Reply</th>
                          <th style={{ width: '10%' }}>Action</th>
                        </tr>
                      </thead>
                      <tbody>
                        {triggers.length === 0 ? (
                          <tr>
                            <td colSpan={3} style={{ textAlign: 'center', padding: '30px', color: 'var(--text-muted)' }}>No custom triggers created.</td>
                          </tr>
                        ) : (
                            triggers.map(t => (
                            <tr key={t.id}>
                              <td><span className="pill green">{t.trigger}</span></td>
                              <td style={{ color: 'var(--text-secondary)', whiteSpace: 'pre-wrap', fontSize: '0.9rem' }}>{t.reply}</td>
                              <td>
                                <button className="btn btn-danger" style={{ padding: '6px 10px' }} onClick={() => deleteTrigger(t.id)}>🗑️</button>
                              </td>
                            </tr>
                          ))
                        )}
                      </tbody>
                    </table>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* TAB CONTENT: AI Server Organizer */}
          {activeTab === 'aiHub' && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '20px', width: '100%' }}>
              {/* Sub-navigation tabs */}
              <div className="glass-panel" style={{ padding: '10px 20px', display: 'flex', gap: '10px', flexWrap: 'wrap' }}>
                <button
                  className={`btn ${aiSubTab === 'sorter' ? 'btn-primary' : 'btn-secondary'}`}
                  onClick={() => setAiSubTab('sorter')}
                  style={{ borderRadius: '8px', padding: '8px 16px' }}
                >
                  📁 Server Sorter
                </button>
                <button
                  className={`btn ${aiSubTab === 'chatbot' ? 'btn-primary' : 'btn-secondary'}`}
                  onClick={() => setAiSubTab('chatbot')}
                  style={{ borderRadius: '8px', padding: '8px 16px' }}
                >
                  🤖 Auto AI Chatbot
                </button>
              </div>

              {aiSubTab === 'sorter' && (
                <div className="glass-panel">
                  <div style={{ marginBottom: '1.5rem', borderBottom: '1px solid var(--panel-border)', paddingBottom: '12px' }}>
                    <h2>🤖 AI Server Organizer & Channel Sorter</h2>
                    <p style={{ color: 'var(--text-secondary)', fontSize: '0.95rem', lineHeight: '1.5', marginBottom: '1rem' }}>
                      Is your Discord server messy with text and voice channels scattered everywhere? 
                      AI will look at all your existing channels, design logical category groups, and organize your channel list perfectly.
                    </p>

                    {/* MODERATOR'S PERSONAL GEMINI KEY CONFIG (Stored only in local browser) */}
                    <div style={{
                      background: 'rgba(37, 99, 235, 0.05)', border: '1px solid rgba(37, 99, 235, 0.15)',
                      padding: '16px 20px', borderRadius: '8px', maxWidth: '600px', marginBottom: '1.5rem'
                    }}>
                      <h4 style={{ margin: '0 0 5px 0', fontSize: '0.925rem', display: 'flex', alignItems: 'center', gap: '6px' }}>
                        🔑 Gemini API Key Configuration
                      </h4>
                      <p style={{ margin: '0 0 12px 0', fontSize: '0.785rem', color: 'var(--text-secondary)' }}>
                        AI features ko utilize karne ke liye yahan apni personal Gemini API Key paste karein. Aap multiple keys ko commas se separate karke (jaise `key1, key2, key3`) bhi daal sakte hain taaki quota/limits divide ho sakein. Yeh keys locally save rahengi.
                      </p>
                      
                      <div style={{ display: 'flex', gap: '8px' }}>
                        <input 
                          type={showGeminiKey ? "text" : "password"} 
                          className="form-input" 
                          style={{ padding: '8px 12px', fontSize: '0.875rem' }}
                          placeholder={geminiApiKey ? "●●●●●●●● (Personal Key Saved)" : "Paste your personal Gemini API Key..."} 
                          value={geminiApiKey}
                          onChange={(e) => handleSaveGeminiKey(e.target.value)}
                        />
                        <button 
                          type="button" 
                          className="btn btn-secondary" 
                          style={{ padding: '8px 12px' }}
                          onClick={() => setShowGeminiKey(!showGeminiKey)}
                        >
                          {showGeminiKey ? "👁️" : "🙈"}
                        </button>
                        {geminiApiKey && (
                          <button 
                            type="button" 
                            className="btn btn-danger" 
                            style={{ padding: '8px 12px' }}
                            onClick={() => handleSaveGeminiKey('')}
                          >
                            Clear
                          </button>
                        )}
                      </div>
                    </div>

                    {/* AI Passcode input block */}
                    <div style={{
                      background: 'rgba(0,0,0,0.02)', border: '1px solid var(--panel-border)',
                      padding: '16px 20px', borderRadius: '8px', maxWidth: '600px', marginBottom: '1.5rem'
                    }}>
                      <h4 style={{ margin: '0 0 5px 0', fontSize: '0.925rem' }}>
                        🔒 AI Organizer Security Passcode
                      </h4>
                      <p style={{ margin: '0 0 12px 0', fontSize: '0.785rem', color: 'var(--text-secondary)' }}>
                        If a passcode gate is configured on the backend, please enter the passcode below to verify your authorization.
                      </p>
                      <input 
                        type="password" 
                        className="form-input" 
                        style={{ padding: '8px 12px', fontSize: '0.875rem' }} 
                        placeholder="Enter AI organizer passcode..." 
                        value={aiPasscode} 
                        onChange={e => setAiPasscode(e.target.value)} 
                      />
                    </div>
                  </div>

                  <div style={{ display: 'flex', flexDirection: 'column', gap: '20px', alignItems: 'center', justifyContent: 'center', minHeight: '300px' }}>
                    {!aiLoading && !aiSortingSuggestions && (
                      <div style={{ textAlign: 'center', padding: '20px' }}>
                        <div style={{ fontSize: '4.5rem', marginBottom: '20px' }}>📁✨</div>
                        <h3 style={{ marginBottom: '10px' }}>Organize Server Instantly</h3>
                        <p style={{ color: 'var(--text-secondary)', marginBottom: '20px', maxWidth: '500px', margin: '0 auto 20px auto' }}>
                          Analyze existing channels, re-arrange them neatly, and choose whether to generate missing recommended channels.
                        </p>
                        
                        {/* Auto Emoji toggle */}
                        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '10px', marginBottom: '30px' }}>
                          <label className="switch" style={{ width: '40px', height: '22px' }}>
                            <input type="checkbox" checked={aiAutoEmoji} onChange={(e) => setAiAutoEmoji(e.target.checked)} />
                            <span className="slider"></span>
                          </label>
                          <span style={{ fontSize: '0.9rem', fontWeight: 600, color: 'var(--text-primary)' }}>
                            ✨ AI Suggest relevant Emojis for Channel Names
                          </span>
                        </div>

                        <button className="btn" style={{ padding: '14px 28px', fontSize: '1.05rem' }} onClick={handleAISuggestSorting}>
                          🔍 Analyze & Suggest Layout
                        </button>
                      </div>
                    )}

                    {aiLoading && (
                      <div style={{ textAlign: 'center', padding: '50px' }}>
                        <div style={{ fontSize: '3.5rem', animation: 'spin 1.2s infinite linear' }}>✨</div>
                        <h3 style={{ marginTop: '20px' }}>AI is organizing your channel lists...</h3>
                        <p style={{ color: 'var(--text-secondary)', fontSize: '0.9rem' }}>Analyzing channels. This takes a few seconds.</p>
                      </div>
                    )}

                    {!aiLoading && aiSortingSuggestions && (
                      <div style={{ width: '100%' }}>
                        {aiNote && (
                          <div style={{
                            background: 'var(--accent-yellow-bg)', color: 'var(--accent-yellow)',
                            border: '1px solid rgba(217, 119, 6, 0.2)', padding: '10px 15px',
                            borderRadius: '8px', marginBottom: '1.5rem', fontSize: '0.85rem', fontWeight: 600
                          }}>
                            ⚠️ {aiNote}
                          </div>
                        )}

                        <h3 style={{ marginBottom: '20px', borderBottom: '1px solid var(--panel-border)', paddingBottom: '10px' }}>
                          📋 Proposed Sorted Channel Layout
                        </h3>

                        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(300px, 1fr))', gap: '20px', marginBottom: '2rem' }}>
                          {aiSortingSuggestions.categories.map((group, idx) => (
                            <div key={idx} style={{
                              background: 'var(--bg-color)', border: '1px solid var(--panel-border)',
                              padding: '20px', borderRadius: '8px', boxShadow: '0 4px 6px -1px rgba(0, 0, 0, 0.05)'
                            }}>
                              <h4 style={{ color: 'var(--text-primary)', marginBottom: '12px', display: 'flex', alignItems: 'center', gap: '8px', fontWeight: 700 }}>
                                📁 {group.category}
                              </h4>
                              <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                                {group.channels.map(chObj => {
                                  const isNew = chObj.isNew;
                                  return (
                                    <div key={chObj.id} style={{
                                      background: isNew ? 'rgba(16, 185, 129, 0.08)' : 'var(--panel-bg)',
                                      border: isNew ? '1px dashed var(--accent-green)' : '1px solid var(--panel-border)',
                                      padding: '8px 12px', borderRadius: '6px', fontSize: '0.9rem', 
                                      color: isNew ? 'var(--accent-green)' : 'var(--text-secondary)',
                                      fontWeight: 600, display: 'flex', justifyContent: 'space-between', alignItems: 'center'
                                    }}>
                                      <span>
                                        {chObj.type === 2 ? `🔊 ${chObj.name}` : `# ${chObj.name}`}
                                      </span>
                                      {isNew && (
                                        <span className="pill green" style={{ fontSize: '0.65rem', padding: '2px 6px', textTransform: 'uppercase' }}>
                                          Recommended New
                                        </span>
                                      )}
                                    </div>
                                  );
                                })}
                              </div>
                            </div>
                          ))}
                        </div>

                        {/* AI Configuration cleaning controls */}
                        <div style={{
                          display: 'flex', flexDirection: 'column', gap: '10px', background: 'var(--panel-bg)',
                          border: '1px solid var(--panel-border)', padding: '16px 20px', borderRadius: '8px',
                          marginBottom: '20px', width: 'fit-content'
                        }}>
                          <div style={{ display: 'flex', alignItems: 'center' }}>
                            <label className="switch" style={{ width: '40px', height: '22px' }}>
                              <input type="checkbox" checked={cleanLeftovers} onChange={(e) => setCleanLeftovers(e.target.checked)} />
                              <span className="slider"></span>
                            </label>
                            <span style={{ fontSize: '0.875rem', fontWeight: 600, marginLeft: '12px', color: 'var(--text-primary)' }}>
                              🧹 Delete empty leftover categories after sorting (Keep server clean)
                            </span>
                          </div>

                          <div style={{ display: 'flex', alignItems: 'center' }}>
                            <label className="switch" style={{ width: '40px', height: '22px' }}>
                              <input type="checkbox" checked={removeDuplicates} onChange={(e) => setRemoveDuplicates(e.target.checked)} />
                              <span className="slider"></span>
                            </label>
                            <span style={{ fontSize: '0.875rem', fontWeight: 600, marginLeft: '12px', color: 'var(--text-primary)' }}>
                              🗑️ Scan & delete duplicate channels (Keep oldest version)
                            </span>
                          </div>

                          <div style={{ display: 'flex', alignItems: 'center' }}>
                            <label className="switch" style={{ width: '40px', height: '22px' }}>
                              <input type="checkbox" checked={createMissing} onChange={(e) => setCreateMissing(e.target.checked)} />
                              <span className="slider"></span>
                            </label>
                            <span style={{ fontSize: '0.875rem', fontWeight: 600, marginLeft: '12px', color: 'var(--text-primary)' }}>
                              💡 Create recommended new channels suggested by AI (Generator)
                            </span>
                          </div>
                        </div>

                        <div style={{ display: 'flex', gap: '12px' }}>
                          <button className="btn" onClick={handleAIApplySorting} disabled={aiBuilding}>
                            {aiBuilding ? '🔨 Sorting server...' : '🔨 Apply AI Re-organization'}
                          </button>
                          <button className="btn btn-secondary" onClick={() => setAiSortingSuggestions(null)}>
                            Cancel
                          </button>
                        </div>
                      </div>
                    )}
                    {aiUndoAvailable && !aiSortingSuggestions && (
                      <div style={{ marginTop: '16px', paddingTop: '16px', borderTop: '1px solid var(--panel-border)' }}>
                        <p style={{ color: 'var(--text-secondary)', fontSize: '0.85rem', marginBottom: '10px' }}>
                          Last AI organization can be reverted. Messages and changes made after it will not be modified.
                        </p>
                        <button className="btn btn-secondary" onClick={handleAIUndoSorting} disabled={aiBuilding}>Undo last AI organization</button>
                      </div>
                    )}
                  </div>
                </div>
              )}

              {aiSubTab === 'chatbot' && (
                <div className="glass-panel" style={{ maxWidth: '750px', margin: '0 auto' }}>
                  <h2 style={{ marginBottom: '1rem', borderBottom: '1px solid var(--panel-border)', paddingBottom: '8px' }}>
                    🤖 Auto AI Chatbot Settings
                  </h2>
                  <p style={{ color: 'var(--text-secondary)', fontSize: '0.9rem', marginBottom: '1.5rem' }}>
                    Configure a smart AI chatbot that chats with server members, answers queries, and replies automatically in Hindi/Hinglish (using Gemini).
                  </p>

                  <div className="form-group" style={{ marginBottom: '20px' }}>
                    <div className="toggle-wrapper">
                      <div className="toggle-label-desc">
                        <h4>Enable AI Chatbot</h4>
                        <p>Turn on the chatbot to reply to server messages automatically.</p>
                      </div>
                      <label className="switch">
                        <input
                          type="checkbox"
                          checked={aiChatEnabled}
                          onChange={e => setAiChatEnabled(e.target.checked)}
                        />
                        <span className="slider"></span>
                      </label>
                    </div>
                  </div>

                  <div className="form-group" style={{ marginBottom: '20px' }}>
                    <div className="toggle-wrapper">
                      <div className="toggle-label-desc">
                        <h4>Reply on @Mention</h4>
                        <p>Allow the bot to respond when someone mentions/pings it in ANY text channel.</p>
                      </div>
                      <label className="switch">
                        <input
                          type="checkbox"
                          disabled={!aiChatEnabled}
                          checked={aiChatReplyOnMention}
                          onChange={e => setAiChatReplyOnMention(e.target.checked)}
                        />
                        <span className="slider"></span>
                      </label>
                    </div>
                  </div>

                  <div className="form-group" style={{ marginBottom: '20px' }}>
                    <div className="toggle-wrapper" style={{ 
                      border: aiChatFilterEnabled ? '1px solid rgba(16, 185, 129, 0.4)' : '1px solid rgba(239, 68, 68, 0.4)', 
                      padding: '16px', 
                      borderRadius: '10px', 
                      background: aiChatFilterEnabled ? 'rgba(16, 185, 129, 0.06)' : 'rgba(239, 68, 68, 0.06)',
                      transition: 'all 0.2s ease'
                    }}>
                      <div className="toggle-label-desc">
                        <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                          <h4 style={{ margin: 0 }}>AI Chat Filter</h4>
                          <span style={{ 
                            fontSize: '0.75rem', 
                            padding: '3px 8px', 
                            borderRadius: '4px', 
                            fontWeight: 700,
                            letterSpacing: '0.5px',
                            background: aiChatFilterEnabled ? 'rgba(16, 185, 129, 0.25)' : 'rgba(239, 68, 68, 0.25)',
                            color: aiChatFilterEnabled ? '#10b981' : '#ef4444'
                          }}>
                            {aiChatFilterEnabled ? '🛡️ FILTER ON' : '🔥 FILTER OFF'}
                          </span>
                        </div>
                        <p style={{ marginTop: '6px', fontSize: '0.85rem' }}>
                          {aiChatFilterEnabled 
                            ? 'Clean & Friendly Dost Mode: Natural Hinglish banter, memes, sarcasm, max 2 lines, strict NO family-based gaali (wit > profanity).'
                            : 'Raw Savage Mode: Uncensored street-smart roasts and savage comebacks enabled.'}
                        </p>
                      </div>
                      <label className="switch">
                        <input
                          type="checkbox"
                          disabled={!aiChatEnabled}
                          checked={aiChatFilterEnabled}
                          onChange={e => {
                            const val = e.target.checked;
                            setAiChatFilterEnabled(val);
                            if (val) {
                              setAiChatInstructions(AI_FILTER_ON_PROMPT);
                            } else {
                              setAiChatInstructions(AI_FILTER_OFF_PROMPT);
                            }
                          }}
                        />
                        <span className="slider"></span>
                      </label>
                    </div>
                  </div>

                  <div className="form-group">
                    <label>Dedicated AI Chat Channel (Optional)</label>
                    <select
                      className="form-select"
                      disabled={!aiChatEnabled}
                      value={aiChatChannelId}
                      onChange={e => setAiChatChannelId(e.target.value)}
                    >
                      <option value="">-- No Dedicated Channel (Mentions Only) --</option>
                      {channels.filter(ch => ch.type !== 2).map(ch => (
                        <option key={ch.id} value={ch.id}>#{ch.name}</option>
                      ))}
                    </select>
                    <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>
                      Select a channel where the bot will reply to EVERY message sent (e.g. #chat-with-ai).
                    </span>
                  </div>

                  <div className="form-group" style={{ marginTop: '20px' }}>
                    <label>AI Chatbot Provider</label>
                    <select
                      className="form-select"
                      disabled={!aiChatEnabled}
                      value={aiChatProvider}
                      onChange={e => {
                        const p = e.target.value as 'gemini' | 'groq';
                        setAiChatProvider(p);
                        if (p === 'groq') {
                          setAiChatModelName('qwen/qwen3.8-27b');
                        } else {
                          setAiChatModelName('gemini-2.5-flash');
                        }
                      }}
                    >
                      <option value="gemini">Google Gemini (Free/Permanent Free Tier)</option>
                      <option value="groq">Groq Cloud (Ultra-Fast Free Developer Tier)</option>
                    </select>
                    <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>
                      Choose the AI provider. Gemini is permanent free. Groq runs open-source models at lightning speed.
                    </span>
                  </div>

                  {aiChatProvider === 'gemini' ? (
                    <div className="form-group" style={{ marginTop: '20px' }}>
                      <label>Google Gemini AI Model</label>
                      <select
                        className="form-select"
                        disabled={!aiChatEnabled}
                        value={aiChatModelName}
                        onChange={e => setAiChatModelName(e.target.value)}
                      >
                        <option value="gemini-2.5-flash">gemini-2.5-flash (Recommended - Fast & Free)</option>
                        <option value="gemini-2.5-pro">gemini-2.5-pro (Deep Reasoning - Free with Limits)</option>
                        <option value="gemini-1.5-flash">gemini-1.5-flash (Legacy Fast)</option>
                      </select>
                      <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>
                        Choose which Google Gemini model to drive the chatbot conversations.
                      </span>
                    </div>
                  ) : (
                    <>
                      <div className="form-group" style={{ marginTop: '20px' }}>
                        <label>Groq AI Model</label>
                        <select
                          className="form-select"
                          disabled={!aiChatEnabled}
                          value={aiChatModelName}
                          onChange={e => setAiChatModelName(e.target.value)}
                        >
                          <option value="qwen/qwen3.8-27b">qwen/qwen3.8-27b (Recommended - Ultra Fast & High IQ)</option>
                          <option value="openai/gpt-oss-120b">openai/gpt-oss-120b (OpenAI GPT-OSS 120B Reasoning)</option>
                          <option value="openai/gpt-oss-20b">openai/gpt-oss-20b (OpenAI GPT-OSS 20B Fast)</option>
                        </select>
                        <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>
                          Choose which open-source Qwen or GPT-OSS model on Groq to drive conversations.
                        </span>
                      </div>

                      <div className="form-group" style={{ marginTop: '20px', background: 'rgba(6,182,212,0.03)', border: '1px solid rgba(6,182,212,0.1)', padding: '16px', borderRadius: '8px' }}>
                        <label style={{ color: 'var(--accent-cyan)' }}>🔑 Groq API Key Input Pool</label>
                        <input
                          type="password"
                          className="form-input"
                          disabled={!aiChatEnabled}
                          placeholder={aiChatGroqApiKey ? "●●●●●●●● (Groq API Key(s) Saved)" : "Paste your Groq API Key(s)..."}
                          value={aiChatGroqApiKey}
                          onChange={e => setAiChatGroqApiKey(e.target.value)}
                        />
                        <span style={{ fontSize: '0.75rem', color: 'var(--text-secondary)', display: 'block', marginTop: '6px' }}>
                          Aap apni free Groq key yahan daal sakte hain. Multiple keys ko commas se separate karke (jaise `key1, key2, key3`) paste karein taaki limits rotation setup ho jaye! Keys can be generated at <a href="https://console.groq.com/keys" target="_blank" rel="noreferrer" style={{ color: 'var(--accent-cyan)', textDecoration: 'underline' }}>console.groq.com/keys</a>.
                        </span>
                      </div>
                    </>
                  )}

                  <div className="form-group" style={{ marginTop: '20px' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '8px', flexWrap: 'wrap', gap: '8px' }}>
                      <label style={{ margin: 0 }}>AI Instructions & Personality Prompt</label>
                      <div style={{ display: 'flex', gap: '8px' }}>
                        <button
                          type="button"
                          className="btn btn-secondary"
                          style={{ fontSize: '0.75rem', padding: '4px 10px', display: 'flex', alignItems: 'center', gap: '4px' }}
                          disabled={!aiChatEnabled}
                          onClick={() => {
                            setAiChatFilterEnabled(true);
                            setAiChatInstructions(AI_FILTER_ON_PROMPT);
                          }}
                        >
                          🛡️ Load Filter ON Preset
                        </button>
                        <button
                          type="button"
                          className="btn btn-secondary"
                          style={{ fontSize: '0.75rem', padding: '4px 10px', display: 'flex', alignItems: 'center', gap: '4px' }}
                          disabled={!aiChatEnabled}
                          onClick={() => {
                            setAiChatFilterEnabled(false);
                            setAiChatInstructions(AI_FILTER_OFF_PROMPT);
                          }}
                        >
                          🔥 Load Filter OFF Preset
                        </button>
                      </div>
                    </div>
                    <textarea
                      className="form-textarea"
                      disabled={!aiChatEnabled}
                      rows={6}
                      value={aiChatInstructions}
                      onChange={e => setAiChatInstructions(e.target.value)}
                      placeholder="e.g. You are a helpful assistant. Always reply in Hindi or Hinglish..."
                    />
                    <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>
                      Active prompt driving bot replies. Use the toggle above or the preset buttons to switch between Filter ON (Clean Dost) and Filter OFF (Raw Savage).
                    </span>
                  </div>

                  <button
                    className="btn btn-primary"
                    disabled={aiChatSaving}
                    onClick={saveAiChatSettings}
                    style={{ width: '100%', justifyContent: 'center', marginTop: '1.5rem', padding: '12px' }}
                  >
                    {aiChatSaving ? 'Saving...' : '💾 Save AI Chatbot Settings'}
                  </button>
                </div>
              )}
            </div>
          )}

          {/* TAB CONTENT: Server Broadcaster */}
          {activeTab === 'broadcaster' && (
            <div className="glass-panel">
              <div style={{ marginBottom: '1.5rem', borderBottom: '1px solid var(--panel-border)', paddingBottom: '10px' }}>
                <h2>📢 Universal Server Broadcaster</h2>
                <p style={{ color: 'var(--text-secondary)', fontSize: '0.9rem' }}>
                  Compose and post messages, announcements, links, rich embeds, or native interactive polls directly to any channel in Fx Conquerors.
                </p>
              </div>

              <form onSubmit={handleBroadcast}>
                <div className="grid-2" style={{ gridTemplateColumns: '1fr 2fr', gap: '30px' }}>
                  
                  {/* Left Column: Target and Type Selection */}
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
                    <div className="form-group">
                      <label style={{ fontWeight: 700 }}>1. Target Destination Channel</label>
                      <select 
                        className="form-select" 
                        required 
                        value={broadcasterChannelId} 
                        onChange={(e) => setBroadcasterChannelId(e.target.value)}
                      >
                        <option value="">-- Select Text Channel --</option>
                        {channels.filter(ch => ch.type !== 2).map(ch => (
                          <option key={ch.id} value={ch.id}>#{ch.name}</option>
                        ))}
                      </select>
                    </div>

                    <div className="form-group">
                      <label style={{ fontWeight: 700, marginBottom: '10px', display: 'block' }}>2. Select Post Format Type</label>
                      <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                        <button 
                          type="button" 
                          className={`btn ${broadcasterPostType === 'text' ? '' : 'btn-secondary'}`}
                          style={{ justifyContent: 'flex-start', padding: '12px' }}
                          onClick={() => setBroadcasterPostType('text')}
                        >
                          💬 Text / Links Markdown
                        </button>
                        <button 
                          type="button" 
                          className={`btn ${broadcasterPostType === 'embed' ? '' : 'btn-secondary'}`}
                          style={{ justifyContent: 'flex-start', padding: '12px' }}
                          onClick={() => setBroadcasterPostType('embed')}
                        >
                          🎨 Rich Fancy Embed
                        </button>
                        <button 
                          type="button" 
                          className={`btn ${broadcasterPostType === 'poll' ? '' : 'btn-secondary'}`}
                          style={{ justifyContent: 'flex-start', padding: '12px' }}
                          onClick={() => setBroadcasterPostType('poll')}
                        >
                          📊 Interactive Poll
                        </button>
                      </div>
                    </div>
                  </div>

                   {/* Right Column: Form Inputs based on Selection */}
                   <div style={{ background: 'rgba(0, 0, 0, 0.01)', border: '1px solid var(--panel-border)', padding: '24px', borderRadius: '12px' }}>
                    {broadcasterPostType !== 'poll' && (
                      <div style={{ marginBottom: '20px', padding: '14px', borderRadius: '10px', background: 'var(--panel-bg)', border: '1px solid var(--panel-border)' }}>
                        <label style={{ display: 'block', marginBottom: '8px', fontWeight: 700 }}>AI Post Generator</label>
                        <p style={{ color: 'var(--text-secondary)', fontSize: '0.8rem', marginBottom: '10px' }}>Describe what you want to announce. AI creates a draft; you review and edit it before posting.</p>
                        <div style={{ display: 'flex', gap: '8px' }}>
                          <input
                            className="form-input"
                            value={aiPostPrompt}
                            onChange={(e) => setAiPostPrompt(e.target.value)}
                            placeholder="Example: Announce Friday live trading session at 7 PM"
                          />
                          <button type="button" className="btn btn-secondary" onClick={handleAIGeneratePost} disabled={aiPostLoading}>
                            {aiPostLoading ? 'Drafting...' : 'Generate'}
                          </button>
                        </div>
                      </div>
                    )}
                    {/* TEXT TYPE */}
                    {broadcasterPostType === 'text' && (
                      <div>
                        <h3 style={{ marginBottom: '15px' }}>💬 Post Text Message / Links</h3>
                        <div className="form-group">
                          <label>Message Content</label>
                          <textarea 
                            className="form-textarea" 
                            style={{ minHeight: '150px' }} 
                            required 
                            placeholder="Type whatever you want to broadcast (supports emojis, links, markdown e.g. **bold**)..."
                            value={broadcasterTextContent} 
                            onChange={(e) => setBroadcasterTextContent(e.target.value)} 
                          />
                        </div>
                        <div style={{ display: 'flex', flexDirection: 'column', gap: '12px', background: 'rgba(0,0,0,0.02)', padding: '12px', borderRadius: '8px', border: '1px solid var(--panel-border)', marginBottom: '15px' }}>
                          <div className="form-group" style={{ marginBottom: 0 }}>
                            <label style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                              <span>📤 Upload Local Image (PC/Mobile)</span>
                              {broadcasterImageBase64 && (
                                <button 
                                  type="button" 
                                  style={{ color: 'var(--accent-red)', background: 'none', border: 'none', cursor: 'pointer', fontSize: '0.8rem', fontWeight: 600 }}
                                  onClick={() => { setBroadcasterImageBase64(''); setBroadcasterImageName(''); }}
                                >
                                  Clear Image
                                </button>
                              )}
                            </label>
                            <input 
                              type="file" 
                              accept="image/*" 
                              className="form-input"
                              style={{ padding: '8px', fontSize: '0.85rem' }}
                              onChange={(e) => {
                                const file = e.target.files?.[0];
                                if (file) {
                                  setBroadcasterImageName(file.name);
                                  const reader = new FileReader();
                                  reader.onloadend = () => {
                                    setBroadcasterImageBase64(reader.result as string);
                                  };
                                  reader.readAsDataURL(file);
                                }
                              }} 
                            />
                            {broadcasterImageBase64 && (
                              <div style={{ marginTop: '8px', display: 'flex', alignItems: 'center', gap: '10px' }}>
                                <img src={broadcasterImageBase64} alt="Preview" style={{ maxWidth: '80px', maxHeight: '80px', borderRadius: '4px', border: '1px solid var(--panel-border)' }} />
                                <span style={{ fontSize: '0.75rem', color: 'var(--text-secondary)', wordBreak: 'break-all' }}>{broadcasterImageName}</span>
                              </div>
                            )}
                          </div>
                          
                          {!broadcasterImageBase64 && (
                            <div className="form-group" style={{ marginBottom: 0 }}>
                              <label style={{ fontSize: '0.75rem', color: 'var(--text-secondary)' }}>Or provide Image URL</label>
                              <input 
                                type="url" 
                                className="form-input" 
                                style={{ padding: '6px 10px', fontSize: '0.85rem' }}
                                placeholder="https://example.com/image.png" 
                                value={broadcasterImageUrl} 
                                onChange={(e) => setBroadcasterImageUrl(e.target.value)} 
                              />
                            </div>
                          )}
                        </div>
                      </div>
                    )}

                    {/* EMBED TYPE */}
                    {broadcasterPostType === 'embed' && (
                      <div>
                        <h3 style={{ marginBottom: '15px' }}>🎨 Build Rich Embed</h3>
                        <div className="form-group">
                          <label>Embed Title (Optional)</label>
                          <input 
                            type="text" 
                            className="form-input" 
                            placeholder="e.g. 📢 Important Update!" 
                            value={broadcasterEmbedTitle} 
                            onChange={(e) => setBroadcasterEmbedTitle(e.target.value)} 
                          />
                        </div>
                        <div className="form-group">
                          <label>Embed Description / Message Content</label>
                          <textarea 
                            className="form-textarea" 
                            style={{ minHeight: '120px' }} 
                            required 
                            placeholder="Type the main embed text body here..."
                            value={broadcasterTextContent} 
                            onChange={(e) => setBroadcasterTextContent(e.target.value)} 
                          />
                        </div>
                        <div className="form-group">
                          <label style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                            Embed Accent Color:
                            <input 
                              type="color" 
                              style={{ border: 'none', background: 'none', cursor: 'pointer', width: '35px', height: '35px' }} 
                              value={broadcasterEmbedColor} 
                              onChange={(e) => setBroadcasterEmbedColor(e.target.value)} 
                            />
                          </label>
                        </div>
                        <div style={{ display: 'flex', flexDirection: 'column', gap: '12px', background: 'rgba(0,0,0,0.02)', padding: '12px', borderRadius: '8px', border: '1px solid var(--panel-border)', marginBottom: '15px' }}>
                          <div className="form-group" style={{ marginBottom: 0 }}>
                            <label style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                              <span>📤 Upload Local Image (PC/Mobile)</span>
                              {broadcasterImageBase64 && (
                                <button 
                                  type="button" 
                                  style={{ color: 'var(--accent-red)', background: 'none', border: 'none', cursor: 'pointer', fontSize: '0.8rem', fontWeight: 600 }}
                                  onClick={() => { setBroadcasterImageBase64(''); setBroadcasterImageName(''); }}
                                >
                                  Clear Image
                                </button>
                              )}
                            </label>
                            <input 
                              type="file" 
                              accept="image/*" 
                              className="form-input"
                              style={{ padding: '8px', fontSize: '0.85rem' }}
                              onChange={(e) => {
                                const file = e.target.files?.[0];
                                if (file) {
                                  setBroadcasterImageName(file.name);
                                  const reader = new FileReader();
                                  reader.onloadend = () => {
                                    setBroadcasterImageBase64(reader.result as string);
                                  };
                                  reader.readAsDataURL(file);
                                }
                              }} 
                            />
                            {broadcasterImageBase64 && (
                              <div style={{ marginTop: '8px', display: 'flex', alignItems: 'center', gap: '10px' }}>
                                <img src={broadcasterImageBase64} alt="Preview" style={{ maxWidth: '80px', maxHeight: '80px', borderRadius: '4px', border: '1px solid var(--panel-border)' }} />
                                <span style={{ fontSize: '0.75rem', color: 'var(--text-secondary)', wordBreak: 'break-all' }}>{broadcasterImageName}</span>
                              </div>
                            )}
                          </div>
                          
                          {!broadcasterImageBase64 && (
                            <div className="form-group" style={{ marginBottom: 0 }}>
                              <label style={{ fontSize: '0.75rem', color: 'var(--text-secondary)' }}>Or provide Image URL</label>
                              <input 
                                type="url" 
                                className="form-input" 
                                style={{ padding: '6px 10px', fontSize: '0.85rem' }}
                                placeholder="https://example.com/image.png" 
                                value={broadcasterImageUrl} 
                                onChange={(e) => setBroadcasterImageUrl(e.target.value)} 
                              />
                            </div>
                          )}
                        </div>
                      </div>
                    )}

                    {/* POLL TYPE */}
                    {broadcasterPostType === 'poll' && (
                      <div>
                        <h3 style={{ marginBottom: '15px' }}>📊 Create Native Interactive Poll</h3>
                        <div className="form-group">
                          <label>Poll Question / Topic</label>
                          <input 
                            type="text" 
                            className="form-input" 
                            required 
                            placeholder="e.g. Should we do a live trading stream today?" 
                            value={broadcasterPollQuestion} 
                            onChange={(e) => setBroadcasterPollQuestion(e.target.value)} 
                          />
                        </div>

                        <div className="form-group">
                          <label style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                            <span>Answers / Options</span>
                            <button 
                              type="button" 
                              className="btn btn-secondary" 
                              style={{ padding: '4px 10px', fontSize: '0.8rem' }}
                              disabled={broadcasterPollOptions.length >= 10}
                              onClick={() => setBroadcasterPollOptions([...broadcasterPollOptions, { text: '', emoji: '' }])}
                            >
                              + Add Option
                            </button>
                          </label>

                          <div style={{ display: 'flex', flexDirection: 'column', gap: '10px', marginTop: '10px' }}>
                            {broadcasterPollOptions.map((opt, idx) => (
                              <div key={idx} style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
                                <input 
                                  type="text" 
                                  style={{ width: '60px', textAlign: 'center' }} 
                                  className="form-input" 
                                  placeholder="Emoji" 
                                  value={opt.emoji} 
                                  onChange={(e) => {
                                    const updated = [...broadcasterPollOptions];
                                    updated[idx].emoji = e.target.value;
                                    setBroadcasterPollOptions(updated);
                                  }} 
                                />
                                <input 
                                  type="text" 
                                  className="form-input" 
                                  required={idx < 2} 
                                  placeholder={`Option ${idx + 1} text...`} 
                                  value={opt.text} 
                                  onChange={(e) => {
                                    const updated = [...broadcasterPollOptions];
                                    updated[idx].text = e.target.value;
                                    setBroadcasterPollOptions(updated);
                                  }} 
                                />
                                {broadcasterPollOptions.length > 2 && (
                                  <button 
                                    type="button" 
                                    className="btn btn-danger" 
                                    style={{ padding: '8px 12px' }}
                                    onClick={() => setBroadcasterPollOptions(broadcasterPollOptions.filter((_, i) => i !== idx))}
                                  >
                                    🗑️
                                  </button>
                                )}
                              </div>
                            ))}
                          </div>
                        </div>

                        <div className="form-group">
                          <label>Poll Active Duration</label>
                          <select 
                            className="form-select" 
                            value={broadcasterPollDuration} 
                            onChange={(e) => setBroadcasterPollDuration(parseInt(e.target.value))}
                          >
                            <option value={1}>1 Hour</option>
                            <option value={4}>4 Hours</option>
                            <option value={8}>8 Hours</option>
                            <option value={24}>24 Hours (1 Day)</option>
                            <option value={72}>72 Hours (3 Days)</option>
                            <option value={168}>168 Hours (1 Week)</option>
                          </select>
                        </div>
                      </div>
                    )}

                    <button 
                      type="submit" 
                      className="btn" 
                      style={{ width: '100%', justifyContent: 'center', padding: '14px', marginTop: '20px', fontSize: '1rem', fontWeight: 700 }}
                      disabled={broadcasterLoading}
                    >
                      {broadcasterLoading ? '🚀 Posting Message...' : '🚀 Send Broadcast Post'}
                    </button>
                  </div>
                </div>
              </form>
            </div>
          )}
        </div>
      </main>
    </div>
  );
};

export default App;
