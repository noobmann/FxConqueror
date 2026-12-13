import { 
  Client, 
  GatewayIntentBits, 
  Partials, 
  TextChannel, 
  EmbedBuilder, 
  PermissionsBitField,
  GuildMember,
  ButtonInteraction,
  SlashCommandBuilder,
  ContextMenuCommandBuilder,
  ApplicationCommandType,
  ChatInputCommandInteraction,
  MessageContextMenuCommandInteraction,
  Message,
  ChannelType
} from 'discord.js';
import { getDb, saveDb, XpRecord, WarningRecord, getRandomApiKey, DEFAULT_BANTAI_PROMPT, AI_FILTER_ON_PROMPT, AI_FILTER_OFF_PROMPT } from '../utils/db';
import { GoogleGenerativeAI, HarmCategory, HarmBlockThreshold } from '@google/generative-ai';

export interface LogEntry {
  timestamp: string;
  level: 'info' | 'warn' | 'error';
  message: string;
}

export const activityLogs: LogEntry[] = [];

export function addLog(message: string, level: 'info' | 'warn' | 'error' = 'info') {
  const entry: LogEntry = {
    timestamp: new Date().toLocaleTimeString('en-IN', { timeZone: 'Asia/Kolkata', hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: false }),
    level,
    message
  };
  activityLogs.push(entry);
  if (activityLogs.length > 50) {
    activityLogs.shift();
  }
  console.log(`[${entry.timestamp}] [${level.toUpperCase()}] ${message}`);
}

export const client = new Client({
  intents: [
    GatewayIntentBits.Guilds,
    GatewayIntentBits.GuildMessages,
    GatewayIntentBits.MessageContent,
    GatewayIntentBits.GuildMembers,
    GatewayIntentBits.GuildMessageReactions
  ],
  partials: [
    Partials.Message,
    Partials.Channel,
    Partials.Reaction,
    Partials.User
  ]
});

// Enable detailed Discord debug/warn/error listeners to trace Render gateway issues
client.on('debug', (info) => {
  if (info.includes('Gateway') || info.includes('RateLimit') || info.includes('Session') || info.includes('connect') || info.includes('heartbeat')) {
    addLog(`[Discord Debug] ${info}`, 'info');
  }
});
client.on('error', (err) => addLog(`[Discord Error] ${err.message}`, 'error'));
client.on('warn', (info) => addLog(`[Discord Warn] ${info}`, 'warn'));

const slashCommands = [
  new SlashCommandBuilder().setName('help').setDescription('Show available bot commands'),
  new SlashCommandBuilder().setName('rank').setDescription('Show a member rank').addUserOption(option => option.setName('user').setDescription('Member to check')),
  new SlashCommandBuilder().setName('status').setDescription('Show bot status'),
  new SlashCommandBuilder().setName('announce').setDescription('Send an announcement').addStringOption(option => option.setName('message').setDescription('Announcement text').setRequired(true)).addChannelOption(option => option.setName('channel').setDescription('Target text channel').addChannelTypes(ChannelType.GuildText)),
  new SlashCommandBuilder().setName('schedule').setDescription('Schedule a daily IST message').addChannelOption(option => option.setName('channel').setDescription('Target text channel').addChannelTypes(ChannelType.GuildText).setRequired(true)).addStringOption(option => option.setName('time').setDescription('IST time, e.g. 09:30').setRequired(true)).addStringOption(option => option.setName('message').setDescription('Daily message').setRequired(true)),
  new SlashCommandBuilder().setName('warn').setDescription('Warn a member').addUserOption(option => option.setName('user').setDescription('Member to warn').setRequired(true)).addStringOption(option => option.setName('reason').setDescription('Warning reason').setRequired(true)),
  new SlashCommandBuilder().setName('warnings').setDescription('View member warnings').addUserOption(option => option.setName('user').setDescription('Member to check').setRequired(true)),
  new SlashCommandBuilder().setName('purge').setDescription('Delete recent messages or a range of messages').addIntegerOption(option => option.setName('amount').setDescription('1 to 100 messages').setMinValue(1).setMaxValue(100).setRequired(false)).addStringOption(option => option.setName('from_message').setDescription('Start message ID or Discord link (deletes from this message)').setRequired(false)).addStringOption(option => option.setName('to_message').setDescription('Optional end message ID or Discord link (deletes up to this message)').setRequired(false)).addChannelOption(option => option.setName('channel').setDescription('Target channel (defaults to current channel or link channel)').addChannelTypes(ChannelType.GuildText).setRequired(false)),
  new SlashCommandBuilder().setName('kick').setDescription('Kick a member').addUserOption(option => option.setName('user').setDescription('Member to kick').setRequired(true)).addStringOption(option => option.setName('reason').setDescription('Reason')),
  new SlashCommandBuilder().setName('filter').setDescription('Toggle AI chat filter on or off directly').addStringOption(option => 
    option.setName('status').setDescription('Set filter to on, off, or leave empty to toggle').setRequired(false).addChoices(
      { name: 'On (Clean Dost - No family gaali, wit > profanity)', value: 'on' },
      { name: 'Off (Raw Savage - Uncensored street roasts)', value: 'off' },
      { name: 'Toggle (Switch state)', value: 'toggle' }
    )
  ),
  new SlashCommandBuilder().setName('aifilter').setDescription('Toggle AI chat filter on or off directly').addStringOption(option => 
    option.setName('status').setDescription('Set filter to on, off, or leave empty to toggle').setRequired(false).addChoices(
      { name: 'On (Clean Dost - No family gaali, wit > profanity)', value: 'on' },
      { name: 'Off (Raw Savage - Uncensored street roasts)', value: 'off' },
      { name: 'Toggle (Switch state)', value: 'toggle' }
    )
  ),
  new ContextMenuCommandBuilder().setName('Purge from here').setType(ApplicationCommandType.Message)
].map(command => command.toJSON());

function hasStaffPermission(interaction: ChatInputCommandInteraction | MessageContextMenuCommandInteraction, permission: bigint) {
  return Boolean(interaction.memberPermissions?.has(permission));
}

/**
 * Extracts a message ID (and channel ID for links) from a raw snowflake or Discord message link.
 */
function parseMessageReference(input: string, expectedChannelId?: string): { messageId?: string; channelId?: string; error?: string } {
  const trimmed = input.trim();
  const linkMatch = trimmed.match(/https?:\/\/(?:ptb\.|canary\.)?discord(?:app)?\.com\/channels\/\d+\/(\d+)\/(\d+)/i);
  if (linkMatch) {
    const [, linkChannelId, messageId] = linkMatch;
    if (expectedChannelId && linkChannelId !== expectedChannelId) {
      return { error: `That message link belongs to <#${linkChannelId}>, not <#${expectedChannelId}>.` };
    }
    return { messageId, channelId: linkChannelId };
  }
  if (/^\d{17,22}$/.test(trimmed)) {
    return { messageId: trimmed };
  }
  return { error: `Invalid message ID or Discord link: \`${trimmed}\`` };
}

/**
 * Purges messages from `targetMessageId` up to `endMessageId` (if provided) or the latest message in the channel.
 */
export async function purgeFromMessage(
  channel: TextChannel,
  targetMessageId: string,
  triggerMessage?: Message,
  executor?: { id: string; tag: string },
  endMessageId?: string
): Promise<{ success: boolean; deletedCount: number; oldSkippedCount: number; error?: string }> {
  const botMember = channel.guild?.members.me;
  if (!botMember || !botMember.permissionsIn(channel).has(PermissionsBitField.Flags.ManageMessages)) {
    return { success: false, deletedCount: 0, oldSkippedCount: 0, error: 'I need Manage Messages permission to purge messages.' };
  }

  if (!/^\d+$/.test(targetMessageId) || (endMessageId && !/^\d+$/.test(endMessageId))) {
    return { success: false, deletedCount: 0, oldSkippedCount: 0, error: 'Invalid message ID provided.' };
  }

  let startId = targetMessageId;
  let endId = endMessageId;
  if (endId && BigInt(startId) > BigInt(endId)) {
    [startId, endId] = [endId, startId];
  }

  try {
    let targetMsg: Message | null = null;
    try {
      targetMsg = await channel.messages.fetch(startId);
    } catch {
      // Target message may already be deleted, snowflake is still valid for `after` query
    }

    let endMsg: Message | null = null;
    if (endId && endId !== startId) {
      try {
        endMsg = await channel.messages.fetch(endId);
      } catch {
        // End message may already be deleted, snowflake is still valid as upper bound
      }
    }

    const toDeleteMap = new Map<string, Message>();
    if (targetMsg) {
      toDeleteMap.set(targetMsg.id, targetMsg);
    }
    if (endMsg) {
      toDeleteMap.set(endMsg.id, endMsg);
    }
    if (triggerMessage) {
      toDeleteMap.set(triggerMessage.id, triggerMessage);
    }

    let lastId = startId;
    let keepFetching = !(endId && endId === startId);
    const MAX_PURGE = 500;

    while (keepFetching && toDeleteMap.size < MAX_PURGE) {
      const fetchLimit = Math.min(100, MAX_PURGE - toDeleteMap.size);
      const fetched = await channel.messages.fetch({
        after: lastId,
        limit: fetchLimit
      });

      if (fetched.size === 0) {
        break;
      }

      // Sort ascending by snowflake ID (oldest to newest)
      const sorted = Array.from(fetched.values()).sort((a, b) => 
        BigInt(a.id) > BigInt(b.id) ? 1 : -1
      );

      for (const msg of sorted) {
        if (endId && BigInt(msg.id) > BigInt(endId)) {
          keepFetching = false;
          break;
        }
        toDeleteMap.set(msg.id, msg);
        if (endId && msg.id === endId) {
          keepFetching = false;
          break;
        }
      }

      lastId = sorted[sorted.length - 1].id;

      if (fetched.size < fetchLimit) {
        keepFetching = false;
      }
    }

    const allMessages = Array.from(toDeleteMap.values());
    if (allMessages.length === 0) {
      return { success: true, deletedCount: 0, oldSkippedCount: 0 };
    }

    const now = Date.now();
    const FOURTEEN_DAYS_MS = 14 * 24 * 60 * 60 * 1000 - 60000;
    const recentMessages = allMessages.filter(m => (now - m.createdTimestamp) < FOURTEEN_DAYS_MS);
    const oldMessages = allMessages.filter(m => (now - m.createdTimestamp) >= FOURTEEN_DAYS_MS);

    // Sort recent messages newest to oldest (so trigger/latest message deletes first)
    recentMessages.sort((a, b) => (BigInt(b.id) > BigInt(a.id) ? 1 : -1));

    let totalDeleted = 0;

    for (let i = 0; i < recentMessages.length; i += 100) {
      const chunk = recentMessages.slice(i, i + 100);
      if (chunk.length === 1) {
        try {
          await chunk[0].delete();
          totalDeleted += 1;
        } catch {}
      } else {
        try {
          const deleted = await channel.bulkDelete(chunk, true);
          totalDeleted += deleted.size;
        } catch (err: any) {
          addLog(`Bulk delete chunk error: ${err.message}`, 'warn');
        }
      }
    }

    let oldSkippedCount = oldMessages.length;
    if (oldMessages.length > 0 && oldMessages.length <= 5) {
      for (const msg of oldMessages) {
        try {
          await msg.delete();
          totalDeleted += 1;
          oldSkippedCount -= 1;
        } catch {}
      }
    }

    const userTag = executor ? executor.tag : 'Staff';
    const userId = executor ? executor.id : 'unknown';
    const rangeDesc = endId ? `from message ${startId} to ${endId}` : `from message ${startId} to latest`;
    addLog(`Purged ${totalDeleted} messages in #${channel.name} (${rangeDesc}) by ${userTag}`, 'info');

    const db = getDb();
    if (!db.moderationLogs) db.moderationLogs = [];
    db.moderationLogs.push({
      id: Math.random().toString(36).substr(2, 9),
      userId,
      userTag,
      action: 'purge',
      reason: `Purged ${totalDeleted} messages ${rangeDesc}`,
      timestamp: new Date().toLocaleString()
    });
    saveDb(db);

    return { success: true, deletedCount: totalDeleted, oldSkippedCount };
  } catch (err: any) {
    addLog(`purgeFromMessage error: ${err.message}`, 'error');
    return { success: false, deletedCount: 0, oldSkippedCount: 0, error: err.message };
  }
}

async function sendScheduledMessages() {
  const now = new Date();
  const parts = new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Kolkata', hour: '2-digit', minute: '2-digit', hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit' }).formatToParts(now);
  const part = (type: string) => parts.find(item => item.type === type)?.value || '';
  const timeIST = `${part('hour')}:${part('minute')}`;
  const dateIST = `${part('year')}-${part('month')}-${part('day')}`;
  const db = getDb();
  let changed = false;

  for (const schedule of db.scheduledMessages || []) {
    if (!schedule.enabled || schedule.timeIST !== timeIST || schedule.lastSentDate === dateIST) continue;
    try {
      const channel = await client.channels.fetch(schedule.channelId);
      if (!channel || !channel.isTextBased()) throw new Error('Text channel not found');
      await (channel as TextChannel).send(schedule.message);
      schedule.lastSentDate = dateIST;
      changed = true;
      addLog(`Sent scheduled IST message to #${(channel as any).name}`, 'info');
    } catch (err: any) {
      addLog(`Scheduled message failed: ${err.message}`, 'warn');
    }
  }
  if (changed) saveDb(db);
}

async function postModerationNotice(userId: string, action: string, reason?: string) {
  const channelId = getDb().moderationNoticeChannelId;
  if (!channelId) return;
  try {
    const channel = await client.channels.fetch(channelId);
    if (channel && channel.isTextBased()) await (channel as TextChannel).send(`⚠️ <@${userId}> was **${action}**. Reason: ${reason || 'No reason provided'}`);
  } catch (err: any) { addLog(`Could not post moderation notice: ${err.message}`, 'warn'); }
}

// Event: Bot Ready
client.once('ready', () => {
  addLog(`Bot is logged in as ${client.user?.tag}!`, 'info');
  for (const guild of client.guilds.cache.values()) {
    guild.commands.set(slashCommands).catch((err: any) => addLog(`Failed to register commands: ${err.message}`, 'error'));
  }
  sendScheduledMessages();
  setInterval(sendScheduledMessages, 30_000);
});

client.on('interactionCreate', async (interaction) => {
  if (interaction.isMessageContextMenuCommand() && interaction.commandName === 'Purge from here') {
    const staff = () => hasStaffPermission(interaction, PermissionsBitField.Flags.ManageMessages);
    const deny = async () => interaction.reply({ content: 'You do not have permission to use this command.', ephemeral: true });
    if (!staff()) return void await deny();
    if (!interaction.channel?.isTextBased() || !('bulkDelete' in interaction.channel)) {
      return void await interaction.reply({ content: 'Use this in a server text channel.', ephemeral: true });
    }

    await interaction.deferReply({ ephemeral: true });
    const targetMsg = interaction.targetMessage;
    const result = await purgeFromMessage(interaction.channel as TextChannel, targetMsg.id, undefined, {
      id: interaction.user.id,
      tag: interaction.user.tag
    });

    if (!result.success) {
      return void await interaction.editReply({ content: `❌ ${result.error || 'Failed to purge messages.'}` });
    }

    let replyMsg = `🗑️ Purged **${result.deletedCount}** message(s) from selected message to latest.`;
    if (result.oldSkippedCount > 0) {
      replyMsg += `\n⚠️ *${result.oldSkippedCount} message(s) older than 14 days were skipped (Discord API limitation).*`;
    }
    return void await interaction.editReply({ content: replyMsg });
  }

  if (!interaction.isChatInputCommand()) return;
  const staff = () => hasStaffPermission(interaction, PermissionsBitField.Flags.ManageMessages);
  const admin = () => hasStaffPermission(interaction, PermissionsBitField.Flags.Administrator);
  const deny = async () => interaction.reply({ content: 'You do not have permission to use this command.', ephemeral: true });

  try {
    if (interaction.commandName === 'help') {
      return void interaction.reply({ ephemeral: true, content: '**Everyone:** `/help`, `/rank`, `/status`\n**Staff:** `/warn`, `/warnings`, `/purge`, `/filter` *(or type `!filter` to toggle directly)*\n**Admin:** `/announce`, `/schedule`, `/kick`, `/ban`' });
    }
    if (interaction.commandName === 'status') return void interaction.reply(`Bot is online. Ping: ${client.ws.ping}ms`);
    if (interaction.commandName === 'rank') {
      const user = interaction.options.getUser('user') || interaction.user;
      const xp = getDb().xpData[user.id]; const level = xp?.level || 0; const points = xp?.xp || 0;
      return void interaction.reply(`**${user.username}** — Level ${level}, ${points} XP`);
    }
    if (interaction.commandName === 'announce') {
      if (!admin()) return void await deny();
      const target = interaction.options.getChannel('channel') || interaction.channel;
      if (!target || !('send' in target)) return void await interaction.reply({ content: 'Choose a text channel.', ephemeral: true });
      await (target as TextChannel).send(interaction.options.getString('message', true));
      return void interaction.reply({ content: 'Announcement sent.', ephemeral: true });
    }
    if (interaction.commandName === 'schedule') {
      if (!admin()) return void await deny();
      const timeIST = interaction.options.getString('time', true); const message = interaction.options.getString('message', true); const channel = interaction.options.getChannel('channel', true);
      if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(timeIST)) return void await interaction.reply({ content: 'Use IST time in HH:MM format, e.g. `09:30`.', ephemeral: true });
      const db = getDb(); db.scheduledMessages = db.scheduledMessages || [];
      db.scheduledMessages.push({ id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`, channelId: channel.id, message, timeIST, enabled: true }); saveDb(db);
      return void interaction.reply({ content: `Daily message scheduled in <#${channel.id}> at ${timeIST} IST.`, ephemeral: true });
    }
    if (interaction.commandName === 'warnings') {
      if (!staff()) return void await deny();
      const user = interaction.options.getUser('user', true); const warnings = getDb().warnings[user.id] || [];
      return void interaction.reply({ ephemeral: true, content: warnings.length ? `**${user.username}** has ${warnings.length} warning(s):\n${warnings.map((w, i) => `${i + 1}. ${w.reason}`).join('\n')}` : `${user.username} has no warnings.` });
    }
    if (interaction.commandName === 'warn') {
      if (!staff()) return void await deny();
      const user = interaction.options.getUser('user', true); const reason = interaction.options.getString('reason', true);
      addWarningToDb(user.id, reason); await postModerationNotice(user.id, 'warned', reason); return void interaction.reply(`${user} has been warned: ${reason}`);
    }
    if (interaction.commandName === 'purge') {
      if (!staff()) return void await deny();
      const amount = interaction.options.getInteger('amount');
      const fromMessage = interaction.options.getString('from_message');
      const toMessage = interaction.options.getString('to_message');
      const explicitChannel = interaction.options.getChannel('channel');

      if (toMessage && !fromMessage) {
        return void interaction.reply({ content: 'Please also provide `from_message` when using `to_message`.', ephemeral: true });
      }

      if (fromMessage) {
        const parsedFrom = parseMessageReference(fromMessage, explicitChannel?.id);
        if (!parsedFrom.messageId) {
          return void interaction.reply({ content: `❌ ${parsedFrom.error}`, ephemeral: true });
        }

        let targetChannel: any = explicitChannel || interaction.channel;
        if (!explicitChannel && parsedFrom.channelId && parsedFrom.channelId !== interaction.channel?.id) {
          try {
            targetChannel = await interaction.guild?.channels.fetch(parsedFrom.channelId);
          } catch {
            targetChannel = null;
          }
        }

        if (!targetChannel?.isTextBased() || !('bulkDelete' in targetChannel)) {
          return void interaction.reply({ content: 'Target channel must be a server text channel.', ephemeral: true });
        }

        let endId: string | undefined;
        if (toMessage) {
          const parsedTo = parseMessageReference(toMessage, targetChannel.id);
          if (!parsedTo.messageId) {
            return void interaction.reply({ content: `❌ ${parsedTo.error}`, ephemeral: true });
          }
          endId = parsedTo.messageId;
        }

        await interaction.deferReply({ ephemeral: true });
        const result = await purgeFromMessage(targetChannel as TextChannel, parsedFrom.messageId, undefined, {
          id: interaction.user.id,
          tag: interaction.user.tag
        }, endId);
        if (!result.success) {
          return void await interaction.editReply({ content: `❌ ${result.error || 'Failed to purge messages.'}` });
        }
        const channelSuffix = targetChannel.id !== interaction.channel?.id ? ` in <#${targetChannel.id}>` : '';
        let replyMsg = endId
          ? `🗑️ Purged **${result.deletedCount}** message(s) in the selected range${channelSuffix}.`
          : `🗑️ Purged **${result.deletedCount}** message(s) from that message to latest${channelSuffix}.`;
        if (result.oldSkippedCount > 0) {
          replyMsg += `\n⚠️ *${result.oldSkippedCount} message(s) older than 14 days were skipped (Discord API limitation).*`;
        }
        return void await interaction.editReply({ content: replyMsg });
      }

      const targetChannel = (explicitChannel || interaction.channel) as TextChannel | null;
      if (!targetChannel?.isTextBased() || !('bulkDelete' in targetChannel)) {
        return void await interaction.reply({ content: 'Use this in (or select) a server text channel.', ephemeral: true });
      }

      if (amount) {
        await targetChannel.bulkDelete(amount, true);
        const channelSuffix = targetChannel.id !== interaction.channel?.id ? ` in <#${targetChannel.id}>` : '';
        return void interaction.reply({ content: `Deleted up to ${amount} recent messages${channelSuffix}.`, ephemeral: true });
      }

      return void interaction.reply({ content: 'Please provide an `amount` (1-100), `from_message` (ID/link), or `from_message` + `to_message` range, or reply to any message with `purge`!', ephemeral: true });
    }
    if (interaction.commandName === 'kick' || interaction.commandName === 'ban') {
      if (!admin()) return void await deny();
      const user = interaction.options.getUser('user', true); const member = await interaction.guild?.members.fetch(user.id); const reason = interaction.options.getString('reason') || 'Moderation action';
      if (!member || !member.moderatable) return void await interaction.reply({ content: 'I cannot moderate that member.', ephemeral: true });
      
      const db = getDb();
      if (!db.moderationLogs) db.moderationLogs = [];
      
      if (interaction.commandName === 'kick') {
        await member.kick(reason);
        db.moderationLogs.push({
          id: Math.random().toString(36).substr(2, 9),
          userId: user.id,
          userTag: user.tag,
          action: 'kick',
          reason,
          timestamp: new Date().toLocaleString()
        });
      } else {
        await member.ban({ reason });
        db.moderationLogs.push({
          id: Math.random().toString(36).substr(2, 9),
          userId: user.id,
          userTag: user.tag,
          action: 'ban',
          reason,
          timestamp: new Date().toLocaleString()
        });
      }
      saveDb(db);
      await postModerationNotice(user.id, interaction.commandName === 'kick' ? 'kicked' : 'banned', reason);
      return void interaction.reply(`${interaction.commandName === 'kick' ? 'Kicked' : 'Banned'} ${user.tag}.`);
    }
    if (interaction.commandName === 'filter' || interaction.commandName === 'aifilter') {
      if (!staff()) return void await deny();
      const status = interaction.options.getString('status');
      const db = getDb();
      if (!db.aiChatSettings) {
        db.aiChatSettings = {
          enabled: true,
          channelId: '',
          replyOnMention: true,
          instructions: AI_FILTER_ON_PROMPT,
          filterEnabled: true
        };
      }

      const current = db.aiChatSettings.filterEnabled !== false;
      let isFilterOn: boolean;
      if (status === 'on') {
        isFilterOn = true;
      } else if (status === 'off') {
        isFilterOn = false;
      } else {
        // Toggle when status is omitted or 'toggle'
        isFilterOn = !current;
      }

      db.aiChatSettings.filterEnabled = isFilterOn;
      db.aiChatSettings.instructions = isFilterOn ? AI_FILTER_ON_PROMPT : AI_FILTER_OFF_PROMPT;
      saveDb(db);
      addLog(`AI Chat Filter set to ${isFilterOn ? 'ON' : 'OFF'} by ${interaction.user.tag} (/${interaction.commandName})`, 'info');
      const responseMsg = isFilterOn
        ? '🛡️ **AI Chat Filter is now ON!** (Clean Dost Mode)\n• Natural Hinglish banter, memes, sarcasm\n• Maximum 2 lines\n• Strict NO family-based gaali (wit > profanity)\n\n*Type `/filter` or `!filter` anytime to toggle back to Raw Savage Mode.*'
        : '🔥 **AI Chat Filter is now OFF!** (Raw Savage Mode)\n• Uncensored street roasts & savage comebacks enabled\n• Maximum 2 lines\n\n*Type `/filter` or `!filter` anytime to toggle back to Clean Dost Mode.*';
      return void interaction.reply({ content: responseMsg });
    }
  } catch (err: any) {
    addLog(`Command ${interaction.commandName} failed: ${err.message}`, 'error');
    if (interaction.replied || interaction.deferred) await interaction.followUp({ content: 'Command failed. Please try again.', ephemeral: true });
    else await interaction.reply({ content: 'Command failed. Please try again.', ephemeral: true });
  }
});

// Event: Button Interaction (Verification & Custom Button Roles)
client.on('interactionCreate', async (interaction) => {
  if (!interaction.isButton()) return;
  
  if (interaction.customId === 'verify_button') {
    const db = getDb();
    const verifyRoleId = db.verificationSettings?.roleId;
    
    if (!verifyRoleId) {
      await interaction.reply({ content: '❌ Verification is not configured yet.', ephemeral: true });
      return;
    }
    
    try {
      const member = interaction.member as GuildMember;
      
      if (member.roles.cache.has(verifyRoleId)) {
        await interaction.reply({ content: '✅ You are already verified!', ephemeral: true });
        return;
      }
      
      await member.roles.add(verifyRoleId);
      addLog(`Verified user ${member.user.tag} via button click`, 'info');
      await interaction.reply({ content: '✅ You have been verified! Welcome to the server! 🎉', ephemeral: true });
    } catch (err: any) {
      addLog(`Verification failed for ${interaction.user.tag}: ${err.message}`, 'error');
      await interaction.reply({ content: '❌ Verification failed. Please contact an admin.', ephemeral: true });
    }
  }

  // Self-Assign Roles via Button Roles Panel
  if (interaction.customId.startsWith('btnrole:')) {
    const roleId = interaction.customId.split(':')[1];
    try {
      const member = interaction.member as GuildMember;
      const role = interaction.guild?.roles.cache.get(roleId);
      
      if (!role) {
        await interaction.reply({ content: '❌ That role no longer exists in this server.', ephemeral: true });
        return;
      }

      // Check role hierarchy (bot permission check)
      const botMember = interaction.guild?.members.me;
      if (botMember && role.position >= botMember.roles.highest.position) {
        await interaction.reply({ content: `❌ I cannot assign this role because it is higher than my highest role. Please move my role higher in the Discord Server Settings!`, ephemeral: true });
        return;
      }
      
      if (member.roles.cache.has(roleId)) {
        await member.roles.remove(roleId);
        addLog(`Removed role ${role.name} from ${member.user.tag}`, 'info');
        await interaction.reply({ content: `✅ Removed role **${role.name}** from you!`, ephemeral: true });
      } else {
        await member.roles.add(roleId);
        addLog(`Assigned role ${role.name} to ${member.user.tag}`, 'info');
        await interaction.reply({ content: `✅ Assigned role **${role.name}** to you!`, ephemeral: true });
      }
    } catch (err: any) {
      addLog(`Role button assignment failed for ${interaction.user.tag}: ${err.message}`, 'error');
      await interaction.reply({ content: '❌ Failed to update your roles. Please contact an admin.', ephemeral: true });
    }
  }
});

// Helper to identify the target/managed guild ID (e.g. Fx Conquerors)
export function getManagedGuildId(): string | null {
  if (process.env.GUILD_ID) {
    return process.env.GUILD_ID;
  }
  const db = getDb();
  if (db.auditLogChannelId) {
    const ch = client.channels.cache.get(db.auditLogChannelId);
    const gid = ch && 'guildId' in ch ? (ch as any).guildId : (ch as any)?.guild?.id;
    if (gid) return gid;
  }
  if (db.welcomeSettings?.channelId) {
    const ch = client.channels.cache.get(db.welcomeSettings.channelId);
    const gid = ch && 'guildId' in ch ? (ch as any).guildId : (ch as any)?.guild?.id;
    if (gid) return gid;
  }
  const fxGuild = client.guilds.cache.find(g => /fx\s*conquerors?/i.test(g.name));
  if (fxGuild) return fxGuild.id;
  return null;
}

// Event: Member Joins (Welcome & Auto-role)
client.on('guildMemberAdd', async (member) => {
  const db = getDb();
  addLog(`Member joined: ${member.user.tag} in ${member.guild.name}`, 'info');

  // Welcome Message
  if (db.welcomeSettings.enabled && db.welcomeSettings.channelId) {
    try {
      const cachedChannel = client.channels.cache.get(db.welcomeSettings.channelId);
      const cachedGuildId = cachedChannel && 'guildId' in cachedChannel ? (cachedChannel as any).guildId : (cachedChannel as any)?.guild?.id;
      if (cachedGuildId && member.guild.id !== cachedGuildId) {
        return;
      }

      const channel = await client.channels.fetch(db.welcomeSettings.channelId);
      if (channel && channel.isTextBased()) {
        const channelGuildId = 'guildId' in channel ? (channel as any).guildId : (channel as any).guild?.id;
        if (channelGuildId && member.guild.id !== channelGuildId) return;

        const messageTemplate = db.welcomeSettings.message || "Welcome to the server, {user}!";
        const welcomeText = messageTemplate
          .replace(/{user}/g, `<@${member.id}>`)
          .replace(/{mention}/g, `<@${member.id}>`)
          .replace(/{username}/g, member.user.username)
          .replace(/{displayName}/g, member.displayName || member.user.username)
          .replace(/{server}/g, member.guild.name);

        if (db.welcomeSettings.embedStyle !== false) {
          const memberNumber = member.guild.memberCount;
          const embed = new EmbedBuilder()
            .setColor(0x1687ff)
            .setAuthor({ name: `Member #${memberNumber}` })
            .setThumbnail(member.user.displayAvatarURL({ size: 256 }))
            .setDescription(`${welcomeText}\n\n**Welcome ${member.user.username}**\nWelcome to **${member.guild.name}**`)
            .setFooter({ text: `Member #${memberNumber}` });
          await (channel as TextChannel).send({ embeds: [embed] });
        } else {
          await (channel as TextChannel).send(welcomeText);
        }
        addLog(`Sent welcome message for ${member.user.username}`, 'info');
      }
    } catch (err: any) {
      addLog(`Failed to send welcome message: ${err.message}`, 'error');
    }
  }

  // Auto Role
  if (db.welcomeSettings.autoRoleId) {
    try {
      const cachedChannel = db.welcomeSettings.channelId ? client.channels.cache.get(db.welcomeSettings.channelId) : null;
      const targetGuildId = cachedChannel && 'guildId' in cachedChannel ? (cachedChannel as any).guildId : (cachedChannel as any)?.guild?.id;
      if (targetGuildId && member.guild.id !== targetGuildId) {
        return;
      }

      const role = member.guild.roles.cache.get(db.welcomeSettings.autoRoleId);
      if (role) {
        await member.roles.add(role);
        addLog(`Assigned auto-role (${role.name}) to ${member.user.username}`, 'info');
      } else {
        addLog(`Auto-role with ID ${db.welcomeSettings.autoRoleId} not found in ${member.guild.name}`, 'warn');
      }
    } catch (err: any) {
      addLog(`Failed to assign auto-role to ${member.user.username}: ${err.message}`, 'error');
    }
  }
});

// Event: Member Leaves (Goodbye Message)
client.on('guildMemberRemove', async (member) => {
  const db = getDb();
  addLog(`Member left: ${member.user.tag} from ${member.guild.name}`, 'info');

  if (db.leaveSettings && db.leaveSettings.enabled && db.leaveSettings.channelId) {
    try {
      const cachedChannel = client.channels.cache.get(db.leaveSettings.channelId);
      const cachedGuildId = cachedChannel && 'guildId' in cachedChannel ? (cachedChannel as any).guildId : (cachedChannel as any)?.guild?.id;
      if (cachedGuildId && member.guild.id !== cachedGuildId) {
        return;
      }

      const channel = await client.channels.fetch(db.leaveSettings.channelId);
      if (channel && channel.isTextBased()) {
        const channelGuildId = 'guildId' in channel ? (channel as any).guildId : (channel as any).guild?.id;
        if (channelGuildId && member.guild.id !== channelGuildId) return;

        const messageTemplate = db.leaveSettings.message || "Goodbye {user}, we will miss you!";
        const goodbyeText = messageTemplate
          .replace(/{user}/g, member.user.username)
          .replace(/{username}/g, member.user.username)
          .replace(/{displayName}/g, member.displayName || member.user.username)
          .replace(/{mention}/g, `<@${member.id}>`)
          .replace(/{server}/g, member.guild.name);

        await (channel as TextChannel).send(goodbyeText);
        addLog(`Sent goodbye message for ${member.user.username}`, 'info');
      }
    } catch (err: any) {
      addLog(`Failed to send goodbye message: ${err.message}`, 'error');
    }
  }
});

// Event: Message Deleted (Logging)
client.on('messageDelete', async (message) => {
  if (message.partial) return; 
  if (message.author?.bot) return;
  if (!message.guildId) return;

  const db = getDb();
  if (!db.auditLogChannelId) return;

  // Fast check: ignore if audit log channel is cached and belongs to a different server
  const cachedLogChannel = client.channels.cache.get(db.auditLogChannelId);
  const cachedGuildId = cachedLogChannel && 'guildId' in cachedLogChannel ? (cachedLogChannel as any).guildId : (cachedLogChannel as any)?.guild?.id;
  if (cachedGuildId && message.guildId !== cachedGuildId) {
    return;
  }

  try {
    const logChannel = await client.channels.fetch(db.auditLogChannelId);
    if (logChannel && logChannel.isTextBased()) {
      const logGuildId = 'guildId' in logChannel ? (logChannel as any).guildId : (logChannel as any).guild?.id;
      // Strictly ignore deletions that occurred in any other server
      if (!logGuildId || message.guildId !== logGuildId) return;

      let contentValue = message.content || '*No text content (likely an attachment)*';
      if (message.attachments && message.attachments.size > 0) {
        const fileNames = message.attachments.map(a => a.name || 'attachment').join(', ');
        contentValue = message.content ? `${message.content}\n📎 **Attachments:** ${fileNames}` : `📎 **Attachments:** ${fileNames}`;
      }

      const embed = new EmbedBuilder()
        .setTitle('🗑️ Message Deleted')
        .setColor(0xE74C3C) // Red
        .addFields(
          { name: 'Author', value: `${message.author} (${message.author.tag})`, inline: true },
          { name: 'Channel', value: `${message.channel}`, inline: true },
          { name: 'Content', value: contentValue.slice(0, 1024) }
        )
        .setTimestamp();
      
      await (logChannel as TextChannel).send({ embeds: [embed], flags: ['SuppressNotifications'] });
    }
  } catch (err: any) {
    console.error('Audit log delete error:', err.message);
  }
});

// Event: Message Edited (Logging)
client.on('messageUpdate', async (oldMessage, newMessage) => {
  if (oldMessage.partial || newMessage.partial) return;
  if (oldMessage.author?.bot) return;
  if (oldMessage.content === newMessage.content) return; 
  if (!oldMessage.guildId) return;

  const db = getDb();
  if (!db.auditLogChannelId) return;

  // Fast check: ignore if audit log channel is cached and belongs to a different server
  const cachedLogChannel = client.channels.cache.get(db.auditLogChannelId);
  const cachedGuildId = cachedLogChannel && 'guildId' in cachedLogChannel ? (cachedLogChannel as any).guildId : (cachedLogChannel as any)?.guild?.id;
  if (cachedGuildId && oldMessage.guildId !== cachedGuildId) {
    return;
  }

  try {
    const logChannel = await client.channels.fetch(db.auditLogChannelId);
    if (logChannel && logChannel.isTextBased()) {
      const logGuildId = 'guildId' in logChannel ? (logChannel as any).guildId : (logChannel as any).guild?.id;
      // Strictly ignore edits that occurred in any other server
      if (!logGuildId || oldMessage.guildId !== logGuildId) return;

      const beforeContent = (oldMessage.content || '*Empty*').slice(0, 1024);
      const afterContent = (newMessage.content || '*Empty*').slice(0, 1024);

      const embed = new EmbedBuilder()
        .setTitle('✏️ Message Edited')
        .setColor(0xF39C12) // Orange
        .addFields(
          { name: 'Author', value: `${oldMessage.author} (${oldMessage.author.tag})`, inline: true },
          { name: 'Channel', value: `${oldMessage.channel}`, inline: true },
          { name: 'Before', value: beforeContent },
          { name: 'After', value: afterContent }
        )
        .setTimestamp();

      await (logChannel as TextChannel).send({ embeds: [embed], flags: ['SuppressNotifications'] });
    }
  } catch (err: any) {
    console.error('Audit log edit error:', err.message);
  }
});

// Event: Message Create (Photo-only, Auto-Mod, leveling, rank check)
client.on('messageCreate', async (message) => {
  if (message.author.bot) return;

  const db = getDb();
  const channelId = message.channel.id;
  const userId = message.author.id;
  const member = message.member;

  // Check if sender is Administrator
  const isAdmin = member?.permissions.has(PermissionsBitField.Flags.Administrator) || false;

  // Check if message belongs to the managed/target guild (e.g. Fx Conquerors)
  const managedGuildId = getManagedGuildId();
  const isManagedGuild = !managedGuildId || !message.guildId || message.guildId === managedGuildId;

  // 1. Photo-Only Channels Enforcement
  if (db.photoOnlyChannels.includes(channelId)) {
    const hasImage = message.attachments.some(attachment => 
      attachment.contentType?.startsWith('image/')
    );

    if (!hasImage && !isAdmin) {
      try {
        await message.delete();
        addLog(`Deleted non-photo message by ${message.author.tag} in photo-only channel`, 'warn');
        
        const warning = await message.channel.send(
          `⚠️ <@${message.author.id}>, is channel mein sirf screenshots/photos allowed hain!`
        );
        setTimeout(() => warning.delete().catch(() => {}), 5000);
      } catch (err: any) {
        addLog(`Failed to delete non-photo message: ${err.message}`, 'error');
      }
      return; 
    }
  }

  // 2. Auto-Moderation Checks (Ignore Admins, only in managed guild)
  if (!isAdmin && isManagedGuild) {
    // A. Link Blocker
    if (db.autoMod.blockLinks) {
      const containsLink = /(https?:\/\/[^\s]+|discord\.gg\/[^\s]+)/gi.test(message.content);
      if (containsLink) {
        try {
          await message.delete();
          addLog(`Deleted link from ${message.author.tag} (Link Blocker)`, 'warn');
          
          const warning = await message.channel.send(`⚠️ <@${userId}>, links post karna allowed nahi hai!`);
          setTimeout(() => warning.delete().catch(() => {}), 5000);

          // Add warning record
          addWarningToDb(userId, 'Sharing links (Auto-Mod)');
        } catch (err: any) {
          addLog(`Link blocker error: ${err.message}`, 'error');
        }
        return;
      }
    }

    // B. Caps Blocker
    if (db.autoMod.blockCaps && message.content.length >= 10) {
      const letters = message.content.replace(/[^a-zA-Z]/g, '');
      const uppercase = message.content.replace(/[^A-Z]/g, '');
      if (letters.length > 0 && (uppercase.length / letters.length) > 0.7) {
        try {
          await message.delete();
          addLog(`Deleted CAPS spam from ${message.author.tag} (Caps Blocker)`, 'warn');
          
          const warning = await message.channel.send(`⚠️ <@${userId}>, don't spam in ALL CAPS!`);
          setTimeout(() => warning.delete().catch(() => {}), 5000);

          // Add warning record
          addWarningToDb(userId, 'CAPS spam (Auto-Mod)');
        } catch (err: any) {
          addLog(`Caps blocker error: ${err.message}`, 'error');
        }
        return;
      }
    }

    // C. Bad Words Filter
    if (db.autoMod.badWordsEnabled && db.autoMod.badWordsList.length > 0) {
      const contentLower = message.content.toLowerCase();
      const hasBadWord = db.autoMod.badWordsList.some(word => 
        contentLower.includes(word.toLowerCase())
      );

      if (hasBadWord) {
        try {
          await message.delete();
          addLog(`Deleted message with blacklisted word from ${message.author.tag}`, 'warn');
          
          const warning = await message.channel.send(`⚠️ <@${userId}>, bad words use karna allowed nahi hai!`);
          setTimeout(() => warning.delete().catch(() => {}), 5000);

          // Add warning record
          addWarningToDb(userId, 'Used blacklisted word (Auto-Mod)');
        } catch (err: any) {
          addLog(`Bad words blocker error: ${err.message}`, 'error');
        }
        return;
      }
    }

    // D. Mass Mentions / Tag Spam Blocker
    if (db.autoMod?.blockMassMentions) {
      const mentionCount = message.mentions.users.size + message.mentions.roles.size + (message.mentions.everyone ? 1 : 0);
      const limit = db.autoMod.maxMentionsLimit || 3;
      if (mentionCount > limit) {
        try {
          await message.delete();
          addLog(`Deleted mass mention from ${message.author.tag} (${mentionCount} tags, limit: ${limit})`, 'warn');
          
          const warning = await message.channel.send(`⚠️ <@${userId}>, mass mentions / tag spam allowed nahi hai! (${mentionCount} tags detected, max limit: ${limit})`);
          setTimeout(() => warning.delete().catch(() => {}), 5000);

          // Add warning record
          addWarningToDb(userId, `Mass mention spam (${mentionCount} tags, Auto-Mod)`);
        } catch (err: any) {
          addLog(`Mass mention blocker error: ${err.message}`, 'error');
        }
        return;
      }
    }
  }

  // 3. Optional: Chat-based Rank command
  if (message.content.trim().toLowerCase() === '!rank' && isManagedGuild) {
    if (db.levelingSettings.enabled) {
      const userXp = db.xpData[userId];
      const level = userXp?.level || 0;
      const xp = userXp?.xp || 0;
      const needed = (level + 1) * 100;
      await message.reply(`⭐ **Rank Card** | Level ${level} | XP: ${xp}/${needed}`);
    }
    return;
  }

  // 3b. Purge Commands:
  // - Replying to any message with "purge" or "!purge" deletes from that message to latest
  // - Prefix "!purge <amount>" (e.g. !purge 20)
  // - Prefix "!purge <from> <to>" or "!purge <from>" (message IDs or Discord links)
  const rawContent = message.content.trim();
  const lowerContent = rawContent.toLowerCase();
  const isPurgeKeyword = /^[!.]?purge(\s+(here|all|this))?$/i.test(lowerContent);
  const isPurgeAmount = /^[!.]purge\s+(\d{1,3})$/i.exec(rawContent);
  const isPurgeRange = /^[!.]purge\s+(\S+)\s+(\S+)$/i.exec(rawContent);
  const isPurgeSingleRef = !isPurgeAmount ? /^[!.]purge\s+(https?:\/\/\S+|\d{17,22})$/i.exec(rawContent) : null;

  if (isPurgeKeyword || isPurgeAmount || isPurgeRange || isPurgeSingleRef) {
    const hasPermission = Boolean(
      member?.permissions.has(PermissionsBitField.Flags.ManageMessages) ||
      member?.permissions.has(PermissionsBitField.Flags.Administrator)
    );

    // If non-staff uses explicit !purge, give a friendly self-deleting warning
    if (!hasPermission) {
      if (rawContent.startsWith('!') || rawContent.startsWith('.')) {
        try {
          const warn = await message.reply('❌ You do not have permission to purge messages.');
          setTimeout(() => {
            warn.delete().catch(() => {});
            message.delete().catch(() => {});
          }, 4000);
        } catch {}
      }
      return;
    }

    if (!message.channel?.isTextBased() || !('bulkDelete' in message.channel)) {
      return;
    }
    const textChannel = message.channel as TextChannel;

    // Case 1: Replying to a message with "purge" -> delete from replied message to latest
    if (message.reference?.messageId && isPurgeKeyword) {
      const targetMessageId = message.reference.messageId;
      const result = await purgeFromMessage(textChannel, targetMessageId, message, {
        id: message.author.id,
        tag: message.author.tag
      });

      if (!result.success && result.error) {
        try {
          const errMsg = await textChannel.send(`❌ ${result.error}`);
          setTimeout(() => errMsg.delete().catch(() => {}), 5000);
        } catch {}
        return;
      }

      let confirmText = `🗑️ Purged **${result.deletedCount}** message(s) from replied message to latest.`;
      if (result.oldSkippedCount > 0) {
        confirmText += `\n⚠️ *${result.oldSkippedCount} message(s) older than 14 days were skipped (Discord API limitation).*`;
      }
      try {
        const confirmMsg = await textChannel.send(confirmText);
        setTimeout(() => confirmMsg.delete().catch(() => {}), 4000);
      } catch {}
      return;
    }

    // Case 2: Prefix command "!purge <amount>" (e.g. !purge 20)
    if (isPurgeAmount) {
      const count = Math.min(100, Math.max(1, parseInt(isPurgeAmount[1], 10)));
      try {
        const deleted = await textChannel.bulkDelete(count + 1, true);
        const actualCount = Math.max(0, deleted.size - 1);
        const confirmMsg = await textChannel.send(`🗑️ Purged **${actualCount}** recent message(s).`);
        setTimeout(() => confirmMsg.delete().catch(() => {}), 4000);

        addLog(`Purged ${actualCount} messages in #${textChannel.name} (!purge) by ${message.author.tag}`, 'info');
        if (!db.moderationLogs) db.moderationLogs = [];
        db.moderationLogs.push({
          id: Math.random().toString(36).substr(2, 9),
          userId: message.author.id,
          userTag: message.author.tag,
          action: 'purge',
          reason: `Purged ${actualCount} messages via !purge command`,
          timestamp: new Date().toLocaleString()
        });
        saveDb(db);
      } catch (err: any) {
        addLog(`!purge error: ${err.message}`, 'error');
        try {
          const errMsg = await textChannel.send(`❌ Failed to purge messages: ${err.message}`);
          setTimeout(() => errMsg.delete().catch(() => {}), 5000);
        } catch {}
      }
      return;
    }

    // Case 2b: Prefix command "!purge <from> <to>" or "!purge <from>" (IDs or links)
    if (isPurgeRange || isPurgeSingleRef) {
      const fromInput = isPurgeRange ? isPurgeRange[1] : isPurgeSingleRef![1];
      const toInput = isPurgeRange ? isPurgeRange[2] : undefined;

      const parsedFrom = parseMessageReference(fromInput);
      if (!parsedFrom.messageId) {
        try {
          const errMsg = await textChannel.send(`❌ ${parsedFrom.error}`);
          setTimeout(() => errMsg.delete().catch(() => {}), 5000);
        } catch {}
        return;
      }

      let targetChannel: TextChannel | null = textChannel;
      if (parsedFrom.channelId && parsedFrom.channelId !== textChannel.id) {
        try {
          const fetchedCh = await message.guild?.channels.fetch(parsedFrom.channelId);
          targetChannel = fetchedCh?.isTextBased() && 'bulkDelete' in fetchedCh ? (fetchedCh as TextChannel) : null;
        } catch {
          targetChannel = null;
        }
      }

      if (!targetChannel) {
        try {
          const errMsg = await textChannel.send('❌ Target channel not found or is not a text channel.');
          setTimeout(() => errMsg.delete().catch(() => {}), 5000);
        } catch {}
        return;
      }

      let endId: string | undefined;
      if (toInput) {
        const parsedTo = parseMessageReference(toInput, targetChannel.id);
        if (!parsedTo.messageId) {
          try {
            const errMsg = await textChannel.send(`❌ ${parsedTo.error}`);
            setTimeout(() => errMsg.delete().catch(() => {}), 5000);
          } catch {}
          return;
        }
        endId = parsedTo.messageId;
      }

      const isSameChannel = targetChannel.id === textChannel.id;
      const result = await purgeFromMessage(
        targetChannel,
        parsedFrom.messageId,
        isSameChannel ? message : undefined,
        {
          id: message.author.id,
          tag: message.author.tag
        },
        endId
      );

      if (!result.success && result.error) {
        try {
          const errMsg = await textChannel.send(`❌ ${result.error}`);
          setTimeout(() => errMsg.delete().catch(() => {}), 5000);
        } catch {}
        return;
      }

      let confirmText = endId
        ? `🗑️ Purged **${result.deletedCount}** message(s) in the selected range.`
        : `🗑️ Purged **${result.deletedCount}** message(s) from that message to latest.`;
      if (result.oldSkippedCount > 0) {
        confirmText += `\n⚠️ *${result.oldSkippedCount} message(s) older than 14 days were skipped (Discord API limitation).*`;
      }
      try {
        const confirmMsg = await textChannel.send(confirmText);
        setTimeout(() => confirmMsg.delete().catch(() => {}), 4000);
      } catch {}
      return;
    }

    // Case 3: Staff typed "!purge" without replying to any message
    if (isPurgeKeyword && !message.reference?.messageId) {
      if (rawContent.startsWith('!') || rawContent.startsWith('.')) {
        try {
          const tipMsg = await message.reply('💡 **Purge Tip:** Reply to a message with `purge` to delete from that message to latest, type `!purge <number>` (e.g. `!purge 20`), or `!purge <from_id/link> <to_id/link>` for a range.');
          setTimeout(() => {
            tipMsg.delete().catch(() => {});
            message.delete().catch(() => {});
          }, 6000);
        } catch {}
        return;
      }
    }
  }

  // 3c. Direct AI Filter command from Discord (!filter, !filter on, !filter off, !aifilter, .filter, .aifilter)
  const isAiFilterCmd = /^[!.]?(filter|aifilter)(\s+(on|off|toggle))?$/i.exec(lowerContent);
  if (isAiFilterCmd) {
    const hasPermission = Boolean(
      member?.permissions.has(PermissionsBitField.Flags.ManageMessages) ||
      member?.permissions.has(PermissionsBitField.Flags.Administrator) ||
      message.guild?.ownerId === message.author.id
    );
    if (!hasPermission) {
      if (rawContent.startsWith('!') || rawContent.startsWith('.')) {
        try {
          const warn = await message.reply('❌ You do not have permission to configure AI Chat Filter.');
          setTimeout(() => {
            warn.delete().catch(() => {});
            message.delete().catch(() => {});
          }, 4000);
        } catch {}
      }
      return;
    }

    const db = getDb();
    if (!db.aiChatSettings) {
      db.aiChatSettings = {
        enabled: true,
        channelId: '',
        replyOnMention: true,
        instructions: AI_FILTER_ON_PROMPT,
        filterEnabled: true
      };
    }

    const action = isAiFilterCmd[2]?.toLowerCase();
    const current = db.aiChatSettings.filterEnabled !== false;

    let isFilterOn: boolean;
    if (action === 'on') {
      isFilterOn = true;
    } else if (action === 'off') {
      isFilterOn = false;
    } else {
      // Direct toggle! If current is on, switch to off. If current is off, switch to on.
      isFilterOn = !current;
    }

    db.aiChatSettings.filterEnabled = isFilterOn;
    db.aiChatSettings.instructions = isFilterOn ? AI_FILTER_ON_PROMPT : AI_FILTER_OFF_PROMPT;
    saveDb(db);
    addLog(`AI Chat Filter set to ${isFilterOn ? 'ON' : 'OFF'} by ${message.author.tag} (${rawContent})`, 'info');

    const responseMsg = isFilterOn
      ? '🛡️ **AI Chat Filter is now ON!** (Clean Dost Mode)\n• Natural Hinglish banter, memes, sarcasm\n• Maximum 2 lines\n• Strict NO family-based gaali (wit > profanity)\n\n*Type `!filter` anytime to toggle back to Raw Savage Mode.*'
      : '🔥 **AI Chat Filter is now OFF!** (Raw Savage Mode)\n• Uncensored street roasts & savage comebacks enabled\n• Maximum 2 lines\n\n*Type `!filter` anytime to toggle back to Clean Dost Mode.*';
    return void message.reply(responseMsg);
  }

  // 4. Custom Triggers (Auto-responders - managed guild only)
  if (isManagedGuild) {
    const contentTrim = message.content.trim().toLowerCase();
    const matchedTrigger = db.triggers.find(t => contentTrim === t.trigger.toLowerCase());
    
    if (matchedTrigger) {
      try {
        await message.channel.send(matchedTrigger.reply);
        addLog(`Trigger matched: "${matchedTrigger.trigger}" in #${(message.channel as TextChannel).name}`, 'info');
      } catch (err: any) {
        addLog(`Failed to send trigger reply: ${err.message}`, 'error');
      }
    }
  }

  // 5. Leveling & XP system (No Cooldown for Admins, 1 min cooldown for normal users - managed guild only)
  if (db.levelingSettings.enabled && isManagedGuild) {
    const now = Date.now();
    const userXp: XpRecord = db.xpData[userId] || {
      xp: 0,
      level: 0,
      lastXpTime: 0,
      username: message.author.username
    };

    // Cooldown verification (60 seconds)
    if (now - userXp.lastXpTime >= 60000 || isAdmin) {
      const xpToGive = Math.floor(Math.random() * 11) + 15; // 15 - 25 XP
      userXp.xp += xpToGive;
      userXp.lastXpTime = now;
      userXp.username = message.author.username;

      // Check level up
      const neededXp = (userXp.level + 1) * 100;
      if (userXp.xp >= neededXp) {
        userXp.level += 1;
        
        // Send level up announcement
        try {
          const channel = message.channel as TextChannel;
          const levelUpMsg = db.levelingSettings.levelUpMessage
            .replace(/{user}/g, `<@${userId}>`)
            .replace(/{level}/g, userXp.level.toString());
          await channel.send(levelUpMsg);
          addLog(`${message.author.username} leveled up to Level ${userXp.level}!`, 'info');
        } catch (err: any) {
          console.error('Level up announce error:', err.message);
        }

        // Award level-roles
        const reward = db.levelingSettings.roleRewards.find(r => r.level === userXp.level);
        if (reward && member) {
          try {
            const role = member.guild.roles.cache.get(reward.roleId);
            if (role) {
              await member.roles.add(role);
              addLog(`Assigned Level Reward Role (${role.name}) to ${message.author.username}`, 'info');
            }
          } catch (err: any) {
            addLog(`Failed to grant reward role: ${err.message}`, 'error');
          }
        }
      }

      db.xpData[userId] = userXp;
      saveDb(db);
    }
  }

  // 6. AI Chatbot
  const aiSettings = db.aiChatSettings || { enabled: false, channelId: '', replyOnMention: true, instructions: '' };
  if (aiSettings.enabled) {
    const isTargetChannel = aiSettings.channelId === channelId;
    const isMentioned = message.mentions.has(client.user!.id);
    
    if (isTargetChannel || (aiSettings.replyOnMention && isMentioned)) {
      try {
        let cleanContent = message.content;
        if (client.user) {
          // Remove the bot mention from the prompt content
          cleanContent = cleanContent.replace(new RegExp(`<@!?${client.user.id}>`, 'g'), '').trim();
        }

        if (cleanContent.length > 0) {
          // Show typing indicator in the channel
          await message.channel.sendTyping();

          const isFilterOn = aiSettings.filterEnabled !== false;
          const defaultPrompt = isFilterOn ? AI_FILTER_ON_PROMPT : AI_FILTER_OFF_PROMPT;
          const rawInstructions = aiSettings.instructions?.trim();
          
          let systemPrompt = defaultPrompt;
          if (rawInstructions && 
              rawInstructions !== AI_FILTER_ON_PROMPT && 
              rawInstructions !== AI_FILTER_OFF_PROMPT && 
              rawInstructions !== DEFAULT_BANTAI_PROMPT &&
              !rawInstructions.includes("Le re lund ke") && 
              !rawInstructions.includes("Bantai") && 
              rawInstructions !== "Always reply in Hindi or Hinglish." && 
              rawInstructions !== "You are a helpful assistant. Always reply in Hindi or Hinglish. Keep it friendly and concise.") {
            systemPrompt = rawInstructions;
          } else {
            systemPrompt = defaultPrompt;
          }

          // Contextual thread awareness: check if user is replying to a previous message
          let userPromptText = `User @${message.author.username} says: ${cleanContent}`;
          if (message.reference?.messageId) {
            try {
              const ref = await message.channel.messages.fetch(message.reference.messageId);
              if (ref && ref.content) {
                const authorLabel = ref.author.id === client.user?.id ? 'You (Bot)' : `@${ref.author.username}`;
                userPromptText = `[In reply to ${authorLabel}: "${ref.content.slice(0, 150)}"]\nUser @${message.author.username} says: ${cleanContent}`;
              }
            } catch {}
          }

          let replyText = '';
          const provider = aiSettings.provider || 'gemini';

          if (provider === 'groq') {
            const rawGroqKey = aiSettings.groqApiKey || process.env.GROQ_API_KEY || process.env.GROK_API_KEY || '';
            const groqKey = getRandomApiKey(rawGroqKey);
            if (!groqKey) {
              addLog('AI Chat failed: No Groq API Key configured.', 'error');
              return;
            }

            let modelName = aiSettings.modelName || 'qwen/qwen3.8-27b';
            // Auto-migrate decommissioned or unavailable Groq models to verified active qwen/qwen3.8-27b
            if (
              modelName === 'groq/compound' ||
              modelName === 'groq/compound-mini' ||
              modelName.includes('llama') ||
              modelName === 'qwen/qwen3.6-27b'
            ) {
              modelName = 'qwen/qwen3.8-27b';
            }

            const response = await fetch('https://api.groq.com/openai/v1/chat/completions', {
              method: 'POST',
              headers: {
                'Content-Type': 'application/json',
                'Authorization': `Bearer ${groqKey}`
              },
              body: JSON.stringify({
                model: modelName,
                messages: [
                  {
                    role: 'system',
                    content: systemPrompt
                  },
                  {
                    role: 'user',
                    content: userPromptText
                  }
                ],
                temperature: 0.7,
                max_tokens: 150,
                max_completion_tokens: 150
              })
            });

            if (!response.ok) {
              const errBody = await response.text();
              throw new Error(`Groq API error (HTTP ${response.status}): ${errBody}`);
            }

            const data = await response.json() as any;
            replyText = data.choices?.[0]?.message?.content?.trim() || '';
          } else {
            // Gemini flow
            const rawApiKey = db.credentials?.geminiApiKey || process.env.GEMINI_API_KEY || '';
            const apiKey = getRandomApiKey(rawApiKey);
            if (!apiKey) {
              addLog('AI Chat failed: No Gemini API Key configured.', 'error');
              return;
            }

            const genAI = new GoogleGenerativeAI(apiKey);
            const modelName = aiSettings.modelName || 'gemini-2.5-flash';
            const model = genAI.getGenerativeModel({
              model: modelName,
              systemInstruction: systemPrompt,
              generationConfig: {
                temperature: 0.7,
                maxOutputTokens: 150
              },
              safetySettings: [
                { category: HarmCategory.HARM_CATEGORY_HARASSMENT, threshold: HarmBlockThreshold.BLOCK_NONE },
                { category: HarmCategory.HARM_CATEGORY_HATE_SPEECH, threshold: HarmBlockThreshold.BLOCK_NONE },
                { category: HarmCategory.HARM_CATEGORY_SEXUALLY_EXPLICIT, threshold: HarmBlockThreshold.BLOCK_NONE },
                { category: HarmCategory.HARM_CATEGORY_DANGEROUS_CONTENT, threshold: HarmBlockThreshold.BLOCK_NONE }
              ]
            });
            
            const result = await model.generateContent(userPromptText);
            replyText = result.response.text().trim();
          }

          if (replyText) {
            // Safe guard against Discord's 2000 character limit per message
            const safeReply = replyText.length > 1950 ? replyText.substring(0, 1950) + '...' : replyText;
            await message.reply(safeReply);
            addLog(`AI Chat reply sent via ${provider.toUpperCase()} to ${message.author.username} in #${(message.channel as any).name}`, 'info');
          }
        }
      } catch (err: any) {
        addLog(`AI Chat error: ${err.message}`, 'error');
      }
    }
  }
});

// Helper: Add warning to Database
function addWarningToDb(userId: string, reason: string) {
  const db = getDb();
  const list = db.warnings[userId] || [];
  
  const record: WarningRecord = {
    id: Math.random().toString(36).substr(2, 9),
    reason,
    timestamp: new Date().toLocaleString()
  };
  list.push(record);
  db.warnings[userId] = list;
  
  if (!db.moderationLogs) db.moderationLogs = [];
  
  let tag = userId;
  const cachedUser = client.users.cache.get(userId);
  if (cachedUser) {
    tag = cachedUser.tag;
  }
  
  db.moderationLogs.push({
    id: record.id,
    userId,
    userTag: tag,
    action: 'warn',
    reason,
    timestamp: new Date().toLocaleString()
  });
  
  saveDb(db);
  addLog(`Moderation warning added to ${userId}: ${reason}`, 'warn');
}

// Event: Reaction Added (Reaction Roles)
client.on('messageReactionAdd', async (reaction, user) => {
  if (user.bot) return;

  if (reaction.partial) {
    try {
      await reaction.fetch();
    } catch (err) {
      addLog(`Failed to fetch reaction: ${err}`, 'error');
      return;
    }
  }

  const db = getDb();
  const messageId = reaction.message.id;
  const emojiName = reaction.emoji.name;

  const rule = db.reactionRoles.find(r => 
    r.messageId === messageId && (r.emoji === emojiName || r.emoji === reaction.emoji.toString())
  );

  if (rule) {
    try {
      const guild = reaction.message.guild;
      if (!guild) return;

      const member = await guild.members.fetch(user.id);
      const role = guild.roles.cache.get(rule.roleId);

      if (role && member) {
        await member.roles.add(role);
        addLog(`Reaction Role: Assigned ${role.name} to ${user.username}`, 'info');
      }
    } catch (err: any) {
      addLog(`Failed to assign reaction role: ${err.message}`, 'error');
    }
  }
});

// Event: Reaction Removed (Reaction Roles)
client.on('messageReactionRemove', async (reaction, user) => {
  if (user.bot) return;

  if (reaction.partial) {
    try {
      await reaction.fetch();
    } catch (err) {
      addLog(`Failed to fetch reaction: ${err}`, 'error');
      return;
    }
  }

  const db = getDb();
  const messageId = reaction.message.id;
  const emojiName = reaction.emoji.name;

  const rule = db.reactionRoles.find(r => 
    r.messageId === messageId && (r.emoji === emojiName || r.emoji === reaction.emoji.toString())
  );

  if (rule) {
    try {
      const guild = reaction.message.guild;
      if (!guild) return;

      const member = await guild.members.fetch(user.id);
      const role = guild.roles.cache.get(rule.roleId);

      if (role && member) {
        await member.roles.remove(role);
        addLog(`Reaction Role: Removed ${role.name} from ${user.username}`, 'info');
      }
    } catch (err: any) {
      addLog(`Failed to remove reaction role: ${err.message}`, 'error');
    }
  }
});

/**
 * Updates the native slowmode for a Discord channel.
 */
export async function updateChannelSlowmode(channelId: string, seconds: number): Promise<boolean> {
  try {
    const channel = await client.channels.fetch(channelId);
    if (channel && channel.isTextBased() && 'setRateLimitPerUser' in channel) {
      await (channel as any).setRateLimitPerUser(seconds);
      addLog(`Updated slowmode for #${(channel as any).name} to ${seconds} seconds`, 'info');
      return true;
    }
    return false;
  } catch (err: any) {
    addLog(`Failed to update slowmode for channel ${channelId}: ${err.message}`, 'error');
    return false;
  }
}

/**
 * Creates Discord Category and Text Channels based on suggested JSON array.
 */
export async function createSuggestedChannels(
  suggestion: { category: string; channels: string[] }[]
): Promise<boolean> {
  const guild = client.guilds.cache.first();
  if (!guild) {
    addLog('Failed to build suggested channels: Guild not connected', 'error');
    return false;
  }

  try {
    for (const group of suggestion) {
      // Create Category
      const categoryChannel = await guild.channels.create({
        name: group.category,
        type: 4 // ChannelType.GuildCategory is 4
      });

      for (const channelName of group.channels) {
        // Create Text Channel under the category
        await guild.channels.create({
          name: channelName.replace(/\s+/g, '-').toLowerCase(),
          type: 0, // ChannelType.GuildText is 0
          parent: categoryChannel.id
        });
      }
    }
    addLog(`Successfully built suggested categories and channels on the server!`, 'info');
    return true;
  } catch (err: any) {
    addLog(`Failed to build suggested channels: ${err.message}`, 'error');
    return false;
  }
}

/**
 * Reconnects the Discord client with a new token dynamically.
 */
export async function reconnectBot(newToken: string): Promise<void> {
  addLog('Reconnecting Discord bot client with new credentials...', 'info');
  try {
    await client.destroy();
    await client.login(newToken);
    addLog(`Discord bot client successfully reconnected!`, 'info');
  } catch (err: any) {
    addLog(`Failed to reconnect Discord bot: ${err.message}`, 'error');
    throw err;
  }
}
