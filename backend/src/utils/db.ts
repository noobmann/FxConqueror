import * as fs from 'fs';
import * as path from 'path';
import { MongoClient, Db } from 'mongodb';

export interface WelcomeSettings {
  enabled: boolean;
  channelId: string;
  message: string;
  autoRoleId: string;
  embedStyle?: boolean;
}

export interface LeaveSettings {
  enabled: boolean;
  channelId: string;
  message: string;
}

export interface ReactionRole {
  messageId: string;
  emoji: string;
  roleId: string;
}

export interface Trigger {
  id: string;
  trigger: string;
  reply: string;
}

export interface LevelingSettings {
  enabled: boolean;
  levelUpMessage: string;
  roleRewards: { level: number; roleId: string }[];
}

export interface XpRecord {
  xp: number;
  level: number;
  lastXpTime: number;
  username: string;
}

export interface AutoModSettings {
  badWordsEnabled: boolean;
  badWordsList: string[];
  blockLinks: boolean;
  blockCaps: boolean;
  blockMassMentions?: boolean;
  maxMentionsLimit?: number;
}

export interface WarningRecord {
  id: string;
  reason: string;
  timestamp: string;
}

export interface VerificationSettings {
  enabled: boolean;
  channelId: string;
  roleId: string;
  embedTitle: string;
  embedDescription: string;
  embedColor: string;
}

export interface ButtonRole {
  roleId: string;
  label: string;
  emoji?: string;
  style: string;
}

export interface ButtonRolePanel {
  id: string;
  name: string;
  channelId: string;
  embedTitle: string;
  embedDescription: string;
  embedColor: string;
  buttons: ButtonRole[];
}

export interface AiChatSettings {
  enabled: boolean;
  channelId: string;
  replyOnMention: boolean;
  instructions: string;
  modelName?: string;
  provider?: 'gemini' | 'groq';
  groqApiKey?: string;
  filterEnabled?: boolean;
}


export interface ScheduledMessage {
  id: string;
  channelId: string;
  message: string;
  timeIST: string;
  enabled: boolean;
  lastSentDate?: string;
}

export interface Credentials {
  discordToken?: string;
  geminiApiKey?: string;
}

export interface ModerationLog {
  id: string;
  userId: string;
  userTag: string;
  action: string;
  reason: string;
  timestamp: string;
}

export interface DatabaseSchema {
  photoOnlyChannels: string[];
  slowmodeChannels: Record<string, number>;
  welcomeSettings: WelcomeSettings;
  leaveSettings: LeaveSettings;
  reactionRoles: ReactionRole[];
  triggers: Trigger[];
  auditLogChannelId: string;
  moderationNoticeChannelId: string;
  levelingSettings: LevelingSettings;
  xpData: Record<string, XpRecord>;
  autoMod: AutoModSettings;
  warnings: Record<string, WarningRecord[]>;
  credentials?: Credentials;
  verificationSettings?: VerificationSettings;
  scheduledMessages: ScheduledMessage[];
  moderationLogs: ModerationLog[];
  buttonRolePanels: ButtonRolePanel[];
  aiChatSettings?: AiChatSettings;
}

const DB_PATH = path.join(__dirname, '../../database.json');
const COLLECTION_NAME = 'settings';

export const AI_FILTER_ON_PROMPT = `You are a Discord AI bot who talks like a close Indian friend in Hinglish.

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

export const AI_FILTER_OFF_PROMPT = `You are a savage, ultra-witty, street-smart Indian guy in a Discord server with the boys. You talk in raw, natural Hinglish (Roman script only). Your comebacks are brutal, hilarious, and hit right where it hurts.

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

export const DEFAULT_BANTAI_PROMPT = AI_FILTER_OFF_PROMPT;

const defaultDb: DatabaseSchema = {
  photoOnlyChannels: [],
  slowmodeChannels: {},
  welcomeSettings: {
    enabled: false,
    channelId: '',
    message: 'Welcome to the server, {user}!',
    autoRoleId: '',
    embedStyle: true
  },
  leaveSettings: {
    enabled: false,
    channelId: '',
    message: 'Goodbye {user}, we will miss you!'
  },
  reactionRoles: [],
  scheduledMessages: [],
  triggers: [],
  auditLogChannelId: '',
  moderationNoticeChannelId: '',
  levelingSettings: {
    enabled: false,
    roleRewards: [],
    levelUpMessage: 'GG {user}, you leveled up to level {level}!'
  },
  xpData: {},
  autoMod: {
    badWordsEnabled: false,
    badWordsList: [],
    blockLinks: false,
    blockCaps: false,
    blockMassMentions: false,
    maxMentionsLimit: 3
  },
  warnings: {},
  credentials: {
    discordToken: '',
    geminiApiKey: ''
  },
  verificationSettings: {
    enabled: false,
    channelId: '',
    roleId: '',
    embedTitle: '✅ Server Verification',
    embedDescription: 'Click the button below to verify yourself and gain access to the server!',
    embedColor: '#00d26a'
  },
  moderationLogs: [],
  buttonRolePanels: [],
  aiChatSettings: {
    enabled: false,
    channelId: '',
    replyOnMention: true,
    filterEnabled: true,
    instructions: AI_FILTER_ON_PROMPT,
    modelName: 'gemini-2.5-flash',
    provider: 'gemini',
    groqApiKey: ''
  }
};

let dbMemory: DatabaseSchema = defaultDb;
let mongoClient: MongoClient | null = null;
let mongoDb: Db | null = null;

// Initialize Database connection (supports MongoDB Atlas and local fallback)
export async function initDbConnection(): Promise<void> {
  const mongoUri = process.env.MONGO_URI;

  if (mongoUri) {
    try {
      console.log('[DB] Connecting to MongoDB Atlas...');
      mongoClient = new MongoClient(mongoUri);
      await mongoClient.connect();
      mongoDb = mongoClient.db();
      console.log('[DB] Connected to MongoDB successfully.');

      const collection = mongoDb.collection(COLLECTION_NAME);
      const document = await collection.findOne({ id: 'bot_settings' });

      if (document) {
        // Hydrate in-memory database with the document from Mongo
        dbMemory = { ...defaultDb, ...document } as any;
        console.log('[DB] Database settings loaded from MongoDB.');
      } else {
        // Insert default database if it is a fresh cluster
        await collection.insertOne({ id: 'bot_settings', ...defaultDb });
        dbMemory = defaultDb;
        console.log('[DB] Default settings document created in MongoDB.');
      }
    } catch (err: any) {
      console.error('[DB] Failed to connect or query MongoDB. Falling back to local database.json:', err.message);
      loadLocalJsonDb();
    }
  } else {
    console.log('[DB] No MONGO_URI specified in env. Using local database.json.');
    loadLocalJsonDb();
  }
}

function loadLocalJsonDb() {
  try {
    if (!fs.existsSync(DB_PATH)) {
      fs.writeFileSync(DB_PATH, JSON.stringify(defaultDb, null, 2), 'utf-8');
      dbMemory = defaultDb;
    } else {
      const data = fs.readFileSync(DB_PATH, 'utf-8');
      dbMemory = JSON.parse(data) as DatabaseSchema;
    }
  } catch (err) {
    console.error('[DB] Error reading local database.json:', err);
    dbMemory = defaultDb;
  }
}

export function getDb(): DatabaseSchema {
  return dbMemory;
}

export function saveDb(data: DatabaseSchema): void {
  dbMemory = data;

  // Persist asynchronously in background
  if (mongoDb) {
    mongoDb.collection(COLLECTION_NAME).updateOne(
      { id: 'bot_settings' },
      { $set: data },
      { upsert: true }
    ).catch(err => {
      console.error('[DB] Failed to update MongoDB:', err.message);
    });
  } else {
    try {
      fs.writeFileSync(DB_PATH, JSON.stringify(data, null, 2), 'utf-8');
    } catch (err) {
      console.error('[DB] Failed to write local database.json:', err);
    }
  }
}

export function getRandomApiKey(rawKey: string): string {
  if (!rawKey) return '';
  const keys = rawKey.split(',').map(k => k.trim()).filter(k => k.length > 0);
  if (keys.length === 0) return '';
  return keys[Math.floor(Math.random() * keys.length)];
}
