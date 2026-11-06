import { Router, Request, Response, NextFunction } from 'express';
import { client, activityLogs, updateChannelSlowmode, addLog } from '../bot/bot';
import { getDb, saveDb, WarningRecord } from '../utils/db';
import { TextChannel, PermissionsBitField, EmbedBuilder, ActionRowBuilder, ButtonBuilder, ButtonStyle, AttachmentBuilder } from 'discord.js';
import { GoogleGenerativeAI } from '@google/generative-ai';

const router = Router();

type AIChannelPlan = {
  id: string;
  name: string;
  type: number;
  isNew: boolean;
};

type AICategoryPlan = {
  category: string;
  channels: AIChannelPlan[];
};

type AIOrganizationSnapshot = {
  id: string;
  name: string;
  parentId: string | null;
};

type AIOrganizationHistory = {
  createdAt: number;
  channels: AIOrganizationSnapshot[];
  createdChannelIds: string[];
  createdCategoryIds: string[];
};

const aiOrganizationHistory = new Map<string, AIOrganizationHistory>();

function validateOrganizationPlan(
  input: unknown,
  existingChannels: Map<string, { id: string; type: number }>
): { categories: AICategoryPlan[] } | null {
  if (!input || typeof input !== 'object' || !Array.isArray((input as { categories?: unknown }).categories)) {
    return null;
  }

  const categories: AICategoryPlan[] = [];
  const usedExistingIds = new Set<string>();

  for (const rawGroup of (input as { categories: unknown[] }).categories) {
    if (!rawGroup || typeof rawGroup !== 'object') return null;
    const { category, channels } = rawGroup as { category?: unknown; channels?: unknown };
    if (typeof category !== 'string' || !Array.isArray(channels)) return null;

    const categoryName = category.trim();
    if (!categoryName || categoryName.length > 100) return null;

    const validChannels: AIChannelPlan[] = [];
    for (const rawChannel of channels) {
      if (!rawChannel || typeof rawChannel !== 'object') return null;
      const { id, name, type, isNew } = rawChannel as {
        id?: unknown; name?: unknown; type?: unknown; isNew?: unknown;
      };
      if (typeof id !== 'string' || typeof name !== 'string' || typeof type !== 'number' || typeof isNew !== 'boolean') return null;

      const channelName = name.trim();
      if (!channelName || channelName.length > 100) return null;

      if (isNew) {
        if (!id.startsWith('new:') || (type !== 0 && type !== 2)) return null;
      } else {
        const existing = existingChannels.get(id);
        if (!existing || existing.type !== type || usedExistingIds.has(id)) return null;
        usedExistingIds.add(id);
      }

      validChannels.push({ id, name: channelName, type, isNew });
    }

    if (validChannels.length > 0) categories.push({ category: categoryName, channels: validChannels });
  }

  return categories.length > 0 && categories.length <= 25 ? { categories } : null;
}

// Multi-server session store: token -> guildId
const sessions = new Map<string, string>();

// Build admin accounts from environment variables
function getAdminAccounts() {
  const accounts: Array<{ username: string; password: string; guildId: string }> = [];
  const username = process.env.ADMIN_USERNAME || 'admin';

  if (process.env.ADMIN_PASSWORD) {
    accounts.push({ username, password: process.env.ADMIN_PASSWORD, guildId: process.env.GUILD_ID || '' });
  }
  if (process.env.ADMIN_PASSWORD_2) {
    accounts.push({ username, password: process.env.ADMIN_PASSWORD_2, guildId: process.env.GUILD_ID_2 || '' });
  }
  if (process.env.ADMIN_PASSWORD_3) {
    accounts.push({ username, password: process.env.ADMIN_PASSWORD_3, guildId: process.env.GUILD_ID_3 || '' });
  }

  // Fallback default if no env vars set
  if (accounts.length === 0) {
    accounts.push({ username: 'admin', password: 'conquerors123', guildId: '' });
  }

  return accounts;
}

function authMiddleware(req: Request, res: Response, next: NextFunction) {
  if (req.path === '/auth/login' || req.path === '/public/status' || req.path === '/' || req.path === '/health' || req.path === '/public/test-discord-connection') {
    return next();
  }

  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return res.status(401).json({ error: 'Unauthorized access: No token provided' });
  }

  const token = authHeader.split(' ')[1];
  if (sessions.has(token)) {
    (req as any).guildId = sessions.get(token);
    return next();
  }
  return res.status(401).json({ error: 'Unauthorized access: Invalid session token' });
}

router.use(authMiddleware);

// Find the target Guild by ID, name search, or fallback to first guild
function getGuild(guildId?: string) {
  // If a specific guildId is provided (from login session), only return that guild
  if (guildId) {
    return client.guilds.cache.get(guildId) || undefined;
  }
  // Fallback logic only when no specific guildId is set
  if (process.env.GUILD_ID) {
    const target = client.guilds.cache.get(process.env.GUILD_ID);
    if (target) return target;
  }
  const target = client.guilds.cache.find(g => g.name.toLowerCase().includes('conqueror'));
  if (target) return target;
  return client.guilds.cache.first();
}

function protectedRoleError(role: any): string | null {
  const name = role.name.toLowerCase().trim();
  if (role.managed) return 'Bot-managed roles cannot be changed here.';
  if (name === 'owner' || name.includes('core players')) return 'This protected founder role cannot be changed here.';
  if (!role.editable) return 'The bot must be above this role in Discord role hierarchy.';
  return null;
}

let lastMembersFetchTime = 0;
const MEMBERS_FETCH_COOLDOWN = 5 * 60 * 1000; // 5 minutes cache cooldown

async function ensureGuildMembers(guild: any) {
  const now = Date.now();
  // If members are already in cache and fetched recently, reuse cache
  if (guild.members.cache.size > 1 && (now - lastMembersFetchTime < MEMBERS_FETCH_COOLDOWN)) {
    return guild.members.cache;
  }

  try {
    const fetched = await guild.members.fetch();
    lastMembersFetchTime = Date.now();
    return fetched;
  } catch (err: any) {
    addLog(`Gateway member fetch skipped or rate limited (${err.message}). Trying REST fallback...`, 'warn');
    try {
      let lastId: string | undefined = undefined;
      while (true) {
        const chunk: any = await guild.members.list({ limit: 1000, after: lastId });
        if (!chunk || chunk.size === 0) break;
        lastId = chunk.lastKey();
        if (chunk.size < 1000) break;
      }
      lastMembersFetchTime = Date.now();
      return guild.members.cache;
    } catch (restErr: any) {
      addLog(`REST member list fallback failed: ${restErr.message}. Using cache (${guild.members.cache.size} members).`, 'warn');
      return guild.members.cache;
    }
  }
}

function hasValidAIPasscode(req: Request) {
  const required = process.env.AI_ORGANIZER_PASSCODE;
  return !required || req.body?.aiPasscode === required;
}

async function sendModerationNotice(userId: string, action: string, reason?: string) {
  const channelId = getDb().moderationNoticeChannelId;
  if (!channelId) return;
  try {
    const channel = await client.channels.fetch(channelId);
    if (channel && channel.isTextBased()) await (channel as TextChannel).send(`⚠️ <@${userId}> was **${action}**. Reason: ${reason || 'No reason provided'}`);
  } catch (err: any) { addLog(`Could not send moderation notice: ${err.message}`, 'warn'); }
}

// ----------------------------------------------------
// AUTHENTICATION & PUBLIC STATUS ROUTE
// ----------------------------------------------------
router.post('/auth/login', (req: Request, res: Response) => {
  const { username, password } = req.body;
  const accounts = getAdminAccounts();

  const matched = accounts.find(a => a.username === username && a.password === password);
  if (matched) {
    const token = Math.random().toString(36).substr(2) + Math.random().toString(36).substr(2);
    sessions.set(token, matched.guildId);
    const guild = getGuild(matched.guildId);
    addLog(`Successful login via Web Dashboard → ${guild?.name || 'Default Server'}`, 'info');
    return res.json({ token, guildName: guild?.name || 'Fx Conquerors' });
  }
  
  addLog(`Failed login attempt for user "${username}" from dashboard`, 'warn');
  return res.status(401).json({ error: 'Invalid username or password' });
});

router.get('/public/status', (req: Request, res: Response) => {
  const guild = getGuild((req as any).guildId);
  res.json({
    online: client.isReady(),
    guildName: guild?.name || 'Fx Conquerors',
    avatar: client.user?.displayAvatarURL() || null
  });
});

router.get('/', (req: Request, res: Response) => {
  res.json({ status: 'online', message: 'Fx Conquerors backend service is awake' });
});

router.get('/public/test-discord-connection', async (req: Request, res: Response) => {
  try {
    const response = await fetch('https://discord.com/api/v10/gateway', {
      headers: {
        'Authorization': `Bot ${process.env.DISCORD_TOKEN}`
      }
    });
    const status = response.status;
    const body = await response.text();
    res.json({ success: true, status, body });
  } catch (err: any) {
    res.json({ success: false, error: err.message, stack: err.stack });
  }
});

router.get('/health', (req: Request, res: Response) => {
  res.json({ status: 'ok', uptime: process.uptime() });
});

// ----------------------------------------------------
// GENERAL & CONFIG SYSTEM ROUTES
// ----------------------------------------------------

router.get('/status', (req: Request, res: Response) => {
  const db = getDb();
  const guild = getGuild((req as any).guildId);

  res.json({
    online: client.isReady(),
    tag: client.user?.tag || 'Offline',
    avatar: client.user?.displayAvatarURL() || null,
    ping: client.ws.ping || 0,
    guildName: guild?.name || 'Fx Conquerors',
    guildId: guild?.id || null,
    settings: db
  });
});

router.get('/guild/channels', async (req: Request, res: Response) => {
  const guild = getGuild((req as any).guildId);
  if (!guild) {
    return res.json([]);
  }

  try {
    const channels = await guild.channels.fetch();
    const sortedChannels = channels
      .filter(ch => ch !== null && (ch.type === 0 || ch.type === 2 || ch.type === 5)) 
      .map(ch => ({
        id: ch!.id,
        name: ch!.name,
        type: ch!.type,
        slowmode: (ch as any).rateLimitPerUser || 0
      }));
    res.json(sortedChannels);
  } catch (err: any) {
    res.status(500).json({ error: `Failed to fetch channels: ${err.message}` });
  }
});

router.get('/guild/roles', async (req: Request, res: Response) => {
  const guild = getGuild((req as any).guildId);
  if (!guild) {
    return res.json([]);
  }

  try {
    const roles = await guild.roles.fetch();
    const botMember = await guild.members.fetchMe();
    const botHighestPos = botMember.roles.highest.position;

    const sortedRoles = roles
      .filter(r => r.name !== '@everyone' && !r.managed)
      .map(r => {
        const isProtected = Boolean(protectedRoleError(r)) || r.position >= botHighestPos;
        let secondaryColor: string | null = null;
        let tertiaryColor: string | null = null;
        let roleStyle: 'solid' | 'gradient' | 'holographic' = 'solid';

        if (r.colors) {
          if (r.colors.secondaryColor) {
            secondaryColor = '#' + r.colors.secondaryColor.toString(16).padStart(6, '0');
            roleStyle = 'gradient';
          }
          if (r.colors.tertiaryColor) {
            tertiaryColor = '#' + r.colors.tertiaryColor.toString(16).padStart(6, '0');
            roleStyle = 'holographic';
          }
        }

        return {
          id: r.id,
          name: r.name,
          color: r.hexColor,
          secondaryColor,
          tertiaryColor,
          roleStyle,
          position: r.position,
          memberCount: r.members.size,
          protected: isProtected
        };
      })
      .sort((a, b) => b.position - a.position);

    res.json(sortedRoles);
  } catch (err: any) {
    res.status(500).json({ error: `Failed to fetch roles: ${err.message}` });
  }
});

router.post('/roles/create', async (req: Request, res: Response) => {
  const guild = getGuild((req as any).guildId);
  const name = typeof req.body.name === 'string' ? req.body.name.trim() : '';
  if (!guild || !name || name.length > 100) return res.status(400).json({ error: 'Enter a role name up to 100 characters.' });
  const { color, secondaryColor, roleStyle } = req.body;
  try {
    const createOptions: any = { name };
    const isHex = (h: string) => /^#[0-9a-f]{6}$/i.test(h || '');

    if (roleStyle === 'gradient' && isHex(color) && isHex(secondaryColor)) {
      createOptions.colors = {
        primaryColor: parseInt(color.replace('#', ''), 16),
        secondaryColor: parseInt(secondaryColor.replace('#', ''), 16)
      };
    } else if (roleStyle === 'holographic') {
      createOptions.colors = {
        primaryColor: 11127295,
        secondaryColor: 16759788,
        tertiaryColor: 16761760
      };
    } else if (isHex(color)) {
      createOptions.color = color;
    }

    const role = await guild.roles.create(createOptions);
    addLog(`Created role: ${role.name} (${roleStyle || 'solid'})`, 'info');
    res.json({ message: `Created ${role.name}` });
  } catch (err: any) { res.status(500).json({ error: err.message }); }
});

router.post('/roles/update', async (req: Request, res: Response) => {
  const guild = getGuild((req as any).guildId);
  if (!guild) return res.status(404).json({ error: 'Guild unavailable' });
  try {
    const role = await guild.roles.fetch(req.body.roleId);
    if (!role) return res.status(404).json({ error: 'Role not found' });
    const blocked = protectedRoleError(role); if (blocked) return res.status(403).json({ error: blocked });
    const name = typeof req.body.name === 'string' ? req.body.name.trim() : '';
    if (!name || name.length > 100) return res.status(400).json({ error: 'Enter a role name up to 100 characters.' });
    
    const { color, secondaryColor, roleStyle } = req.body;
    const editOptions: any = { name };
    const isHex = (h: string) => /^#[0-9a-f]{6}$/i.test(h || '');

    if (roleStyle === 'gradient' && isHex(color) && isHex(secondaryColor)) {
      editOptions.colors = {
        primaryColor: parseInt(color.replace('#', ''), 16),
        secondaryColor: parseInt(secondaryColor.replace('#', ''), 16)
      };
    } else if (roleStyle === 'holographic') {
      editOptions.colors = {
        primaryColor: 11127295,
        secondaryColor: 16759788,
        tertiaryColor: 16761760
      };
    } else if (isHex(color)) {
      editOptions.color = color;
      editOptions.colors = {
        primaryColor: parseInt(color.replace('#', ''), 16),
        secondaryColor: null,
        tertiaryColor: null
      };
    }

    await role.edit(editOptions);
    addLog(`Updated role: ${role.name} (${roleStyle || 'solid'})`, 'info');
    res.json({ message: 'Role updated.' });
  } catch (err: any) { res.status(500).json({ error: err.message }); }
});

router.post('/roles/move', async (req: Request, res: Response) => {
  const guild = getGuild((req as any).guildId);
  const { roleId, direction, targetRoleId } = req.body;
  if (!guild || !roleId || !['up', 'down', 'top', 'above'].includes(direction)) {
    return res.status(400).json({ error: 'Invalid move parameters.' });
  }
  try {
    const roles = await guild.roles.fetch();
    const role = roles.get(roleId);
    if (!role) return res.status(404).json({ error: 'Role not found.' });

    const blocked = protectedRoleError(role);
    if (blocked) return res.status(403).json({ error: blocked });

    const botMember = await guild.members.fetchMe();
    const botHighestPos = botMember.roles.highest.position;

    if (role.position >= botHighestPos) {
      return res.status(403).json({ error: 'Bot cannot move roles equal to or higher than its own role.' });
    }

    const list = Array.from(roles.values())
      .filter((r: any) => r.name !== '@everyone' && !r.managed)
      .sort((a: any, b: any) => b.position - a.position);

    const currentIndex = list.findIndex((r: any) => r.id === roleId);
    if (currentIndex === -1) return res.status(404).json({ error: 'Role not found in active list.' });

    if (direction === 'top') {
      const topAllowedIndex = list.findIndex((r: any) => r.position < botHighestPos && !protectedRoleError(r));
      if (topAllowedIndex === -1 || currentIndex <= topAllowedIndex) {
        return res.status(400).json({ error: `"${role.name}" is already at top priority.` });
      }
      const targetRole = list[topAllowedIndex];
      await guild.roles.setPositions([
        { role: role.id, position: targetRole.position }
      ]);
      addLog(`[Role Hierarchy] Moved "${role.name}" to top priority rank.`, 'info');
      return res.json({ message: `"${role.name}" is now at top priority!` });
    }

    if (direction === 'above' && targetRoleId) {
      const targetIndex = list.findIndex((r: any) => r.id === targetRoleId);
      if (targetIndex === -1) return res.status(404).json({ error: 'Target role not found.' });
      const targetRole = list[targetIndex];
      if (targetRole.position >= botHighestPos || protectedRoleError(targetRole)) {
        return res.status(403).json({ error: `Cannot move above "${targetRole.name}" (role is protected or higher than bot).` });
      }
      const newPos = Math.min(botHighestPos - 1, targetRole.position + 1);
      await guild.roles.setPositions([{ role: role.id, position: newPos }]);
      addLog(`[Role Hierarchy] Moved "${role.name}" above "${targetRole.name}".`, 'info');
      return res.json({ message: `"${role.name}" is now prioritized above "${targetRole.name}"!` });
    }

    const targetIndex = direction === 'up' ? currentIndex - 1 : currentIndex + 1;
    if (targetIndex < 0) {
      return res.status(400).json({ error: 'Role is already at the highest position in the list.' });
    }
    if (targetIndex >= list.length) {
      return res.status(400).json({ error: 'Role is already at the lowest position in the list.' });
    }

    const targetRole = list[targetIndex];

    if (direction === 'up' && (targetRole.position >= botHighestPos || protectedRoleError(targetRole))) {
      return res.status(403).json({ error: `Cannot move above "${targetRole.name}" (role is protected or higher than bot).` });
    }

    await guild.roles.setPositions([
      { role: role.id, position: targetRole.position },
      { role: targetRole.id, position: role.position }
    ]);

    addLog(`[Role Hierarchy] Moved "${role.name}" ${direction} (swapped with "${targetRole.name}").`, 'info');
    res.json({ message: `"${role.name}" moved ${direction}.` });
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

router.post('/roles/member', async (req: Request, res: Response) => {
  const guild = getGuild((req as any).guildId);
  if (!guild || !['add', 'remove'].includes(req.body.action)) return res.status(400).json({ error: 'Invalid role action.' });
  try {
    const role = await guild.roles.fetch(req.body.roleId);
    const member = await guild.members.fetch(req.body.memberId);
    if (!role || !member) return res.status(404).json({ error: 'Role or member not found.' });
    const blocked = protectedRoleError(role); if (blocked) return res.status(403).json({ error: blocked });
    if (req.body.action === 'add') await member.roles.add(role); else await member.roles.remove(role);
    res.json({ message: `Role ${req.body.action === 'add' ? 'added to' : 'removed from'} ${member.user.username}.` });
  } catch (err: any) { res.status(500).json({ error: err.message }); }
});

let roleReplacementStatus: {
  inProgress: boolean;
  total: number;
  processed: number;
  success: number;
  failed: number;
  fromRoleName?: string;
  toRoleName?: string;
  error?: string;
} = {
  inProgress: false,
  total: 0,
  processed: 0,
  success: 0,
  failed: 0
};

router.get('/roles/replace/status', (_req: Request, res: Response) => {
  res.json(roleReplacementStatus);
});

router.post('/roles/replace', async (req: Request, res: Response) => {
  const guild = getGuild((req as any).guildId);
  if (!guild) return res.status(404).json({ error: 'Guild unavailable' });

  if (roleReplacementStatus.inProgress) {
    return res.status(409).json({ error: 'A role replacement is already in progress. Please wait for it to finish.' });
  }

  try {
    const from = await guild.roles.fetch(req.body.fromRoleId);
    const to = await guild.roles.fetch(req.body.toRoleId);
    if (!from || !to || from.id === to.id) return res.status(400).json({ error: 'Select two different valid roles.' });
    const blocked = protectedRoleError(from) || protectedRoleError(to);
    if (blocked) return res.status(403).json({ error: blocked });

    await ensureGuildMembers(guild);

    const targetMembers = guild.members.cache.filter((m: any) => m.roles.cache.has(from.id));
    const totalCount = targetMembers.size;

    if (totalCount === 0) {
      return res.json({ message: `No members currently have the "${from.name}" role.` });
    }

    addLog(`[Role Replacer] Initiated replacement of "${from.name}" with "${to.name}" for ${totalCount} members.`, 'info');

    roleReplacementStatus = {
      inProgress: true,
      total: totalCount,
      processed: 0,
      success: 0,
      failed: 0,
      fromRoleName: from.name,
      toRoleName: to.name
    };

    res.json({
      message: `Role replacement started for ${totalCount} members in the background. Check logs or progress bar.`,
      inProgress: true,
      total: totalCount
    });

    (async () => {
      try {
        for (const member of targetMembers.values()) {
          try {
            if (!member.manageable) {
              roleReplacementStatus.failed++;
              roleReplacementStatus.processed++;
              continue;
            }

            const newRoles = member.roles.cache
              .filter((r: any) => r.id !== from.id)
              .map((r: any) => r.id);
            if (!newRoles.includes(to.id)) {
              newRoles.push(to.id);
            }

            await member.roles.set(newRoles, `Role replacement: ${from.name} -> ${to.name} via Dashboard`);
            roleReplacementStatus.success++;
          } catch (mErr: any) {
            roleReplacementStatus.failed++;
            addLog(`[Role Replacer] Member ${member.user?.tag || member.id} failed: ${mErr.message}`, 'warn');
          } finally {
            roleReplacementStatus.processed++;
          }

          // Throttle 120ms to avoid Discord REST rate limits
          await new Promise(resolve => setTimeout(resolve, 120));

          if (roleReplacementStatus.processed % 10 === 0 || roleReplacementStatus.processed === totalCount) {
            addLog(`[Role Replacer] Progress: ${roleReplacementStatus.processed}/${totalCount} members processed (${roleReplacementStatus.success} updated, ${roleReplacementStatus.failed} skipped).`, 'info');
          }
        }

        addLog(`[Role Replacer] Finished! Successfully replaced "${from.name}" with "${to.name}" for ${roleReplacementStatus.success} members (${roleReplacementStatus.failed} skipped).`, 'info');
      } catch (bgErr: any) {
        addLog(`[Role Replacer Error] Background task failed: ${bgErr.message}`, 'error');
        roleReplacementStatus.error = bgErr.message;
      } finally {
        roleReplacementStatus.inProgress = false;
      }
    })();
  } catch (err: any) {
    roleReplacementStatus.inProgress = false;
    res.status(500).json({ error: err.message });
  }
});

router.post('/roles/delete', async (req: Request, res: Response) => {
  const guild = getGuild((req as any).guildId);
  if (!guild) return res.status(404).json({ error: 'Guild unavailable' });
  try {
    const role = await guild.roles.fetch(req.body.roleId); if (!role) return res.status(404).json({ error: 'Role not found.' });
    const blocked = protectedRoleError(role); if (blocked) return res.status(403).json({ error: blocked });
    await role.delete('Deleted from dashboard role editor'); res.json({ message: 'Role deleted.' });
  } catch (err: any) { res.status(500).json({ error: err.message }); }
});

// --- Mention & Tag Permissions Endpoints ---
router.get('/guild/roles/mention-permissions', async (req: Request, res: Response) => {
  const guild = getGuild((req as any).guildId);
  if (!guild) return res.status(404).json({ error: 'Guild not found' });

  try {
    const roles = await guild.roles.fetch();
    const botMember = await guild.members.fetchMe();
    const botHighestPos = botMember.roles.highest.position;
    const botCanManageRoles = botMember.permissions.has(PermissionsBitField.Flags.ManageRoles);

    const auditList = roles
      .filter(r => !r.managed)
      .map(r => {
        const isEveryone = r.id === guild.id;
        const isAdmin = r.permissions.has(PermissionsBitField.Flags.Administrator);
        const canMentionEveryone = r.permissions.has(PermissionsBitField.Flags.MentionEveryone);
        const isMentionable = r.mentionable;
        const isProtected = Boolean(protectedRoleError(r)) || (!isEveryone && r.position >= botHighestPos);
        const canBotEdit = botCanManageRoles && (isEveryone || (r.position < botHighestPos && !protectedRoleError(r)));

        return {
          id: r.id,
          name: r.name,
          color: r.hexColor,
          position: r.position,
          memberCount: isEveryone ? (guild.memberCount || 0) : r.members.size,
          isEveryone,
          isAdmin,
          canMentionEveryone,
          isMentionable,
          canBotEdit,
          isProtected
        };
      })
      .sort((a, b) => b.position - a.position);

    res.json({
      botCanManageRoles,
      botHighestPos,
      roles: auditList
    });
  } catch (err: any) {
    res.status(500).json({ error: `Failed to fetch mention permissions: ${err.message}` });
  }
});

router.post('/roles/mention-permissions/toggle-mention-everyone', async (req: Request, res: Response) => {
  const guild = getGuild((req as any).guildId);
  if (!guild) return res.status(404).json({ error: 'Guild not found' });

  const { roleId, enabled } = req.body;
  if (!roleId || typeof enabled !== 'boolean') {
    return res.status(400).json({ error: 'Invalid parameters: roleId and enabled (boolean) are required' });
  }

  try {
    const botMember = await guild.members.fetchMe();
    if (!botMember.permissions.has(PermissionsBitField.Flags.ManageRoles)) {
      return res.status(403).json({ error: 'Bot lacks "Manage Roles" permission in Discord server settings.' });
    }

    const role = await guild.roles.fetch(roleId);
    if (!role) return res.status(404).json({ error: 'Role not found' });

    const isEveryone = role.id === guild.id;
    if (!isEveryone && role.position >= botMember.roles.highest.position) {
      return res.status(403).json({ error: `Cannot modify "${role.name}" because it is equal to or higher than the bot's highest role.` });
    }

    const currentPerms = new PermissionsBitField(role.permissions);
    if (enabled) {
      currentPerms.add(PermissionsBitField.Flags.MentionEveryone);
    } else {
      currentPerms.remove(PermissionsBitField.Flags.MentionEveryone);
    }

    await role.setPermissions(currentPerms);
    addLog(`[Mention Perms] Changed @everyone & @here tag permission for "${role.name}" to ${enabled ? 'ALLOWED' : 'REVOKED'}.`, enabled ? 'warn' : 'info');
    res.json({ success: true, roleId: role.id, canMentionEveryone: enabled });
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

router.post('/roles/mention-permissions/toggle-mentionable', async (req: Request, res: Response) => {
  const guild = getGuild((req as any).guildId);
  if (!guild) return res.status(404).json({ error: 'Guild not found' });

  const { roleId, mentionable } = req.body;
  if (!roleId || typeof mentionable !== 'boolean') {
    return res.status(400).json({ error: 'Invalid parameters: roleId and mentionable (boolean) are required' });
  }

  try {
    const botMember = await guild.members.fetchMe();
    if (!botMember.permissions.has(PermissionsBitField.Flags.ManageRoles)) {
      return res.status(403).json({ error: 'Bot lacks "Manage Roles" permission in Discord server settings.' });
    }

    const role = await guild.roles.fetch(roleId);
    if (!role) return res.status(404).json({ error: 'Role not found' });

    if (role.id === guild.id) {
      return res.status(400).json({ error: '@everyone role mentionability cannot be changed directly.' });
    }

    if (role.position >= botMember.roles.highest.position) {
      return res.status(403).json({ error: `Cannot modify "${role.name}" because it is equal to or higher than the bot's highest role.` });
    }

    await role.setMentionable(mentionable);
    addLog(`[Role Mentionable] Set mentionable to ${mentionable ? 'YES' : 'NO'} for role "${role.name}".`, 'info');
    res.json({ success: true, roleId: role.id, isMentionable: mentionable });
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

router.post('/roles/mention-permissions/lockdown', async (req: Request, res: Response) => {
  const guild = getGuild((req as any).guildId);
  if (!guild) return res.status(404).json({ error: 'Guild not found' });

  try {
    const botMember = await guild.members.fetchMe();
    if (!botMember.permissions.has(PermissionsBitField.Flags.ManageRoles)) {
      return res.status(403).json({ error: 'Bot lacks "Manage Roles" permission in Discord server settings.' });
    }

    const roles = await guild.roles.fetch();
    const botHighestPos = botMember.roles.highest.position;
    const modifiedRoles: string[] = [];

    for (const [, role] of roles) {
      if (role.managed) continue;
      const isEveryone = role.id === guild.id;
      if (!isEveryone && role.position >= botHighestPos) continue;

      const isAdmin = role.permissions.has(PermissionsBitField.Flags.Administrator);
      if (isAdmin) continue; // Keep Admins untouched

      if (role.permissions.has(PermissionsBitField.Flags.MentionEveryone)) {
        const currentPerms = new PermissionsBitField(role.permissions);
        currentPerms.remove(PermissionsBitField.Flags.MentionEveryone);
        await role.setPermissions(currentPerms);
        modifiedRoles.push(role.name);
      }
    }

    addLog(`[Mention Perms Lockdown] Revoked @everyone mention permission from ${modifiedRoles.length} roles: ${modifiedRoles.join(', ')}`, 'warn');
    res.json({ success: true, modifiedCount: modifiedRoles.length, modifiedRoles });
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

router.post('/ai/role-advice', async (req: Request, res: Response) => {
  const guild = getGuild((req as any).guildId);
  const apiKey = req.body.geminiApiKey || process.env.GEMINI_API_KEY;
  if (!guild || !apiKey) return res.status(400).json({ error: 'A Gemini API key is required for AI role advice.' });
  try {
    const roles = await guild.roles.fetch();
    const roleList = roles.filter(r => r.name !== '@everyone').map(r => ({ name: r.name, members: r.members.size, managed: r.managed }));
    const model = new GoogleGenerativeAI(apiKey).getGenerativeModel({ model: 'gemini-2.5-flash' });
    const result = await model.generateContent(`Review these Discord roles. Give a concise safe cleanup plan. Never advise deleting owner, founder/core, staff, or managed bot roles without confirmation. Roles: ${JSON.stringify(roleList)}`);
    res.json({ advice: result.response.text().trim() });
  } catch (err: any) { res.status(500).json({ error: err.message }); }
});

// AI Role Arranger: Suggest Hierarchy & Arrangement Plan (No passcode required to preview)
router.post('/ai/suggest-role-arrangement', async (req: Request, res: Response) => {
  const guild = getGuild((req as any).guildId);
  const apiKey = req.body.geminiApiKey || process.env.GEMINI_API_KEY;
  if (!guild) return res.status(404).json({ error: 'Guild connection not available' });

  try {
    const roles = await guild.roles.fetch();
    const botMember = await guild.members.fetchMe();
    const botHighestPos = botMember.roles.highest.position;

    const roleData = roles
      .filter(r => r.name !== '@everyone' && !r.managed)
      .map(r => {
        const isProtected = Boolean(protectedRoleError(r)) || r.position >= botHighestPos;
        return {
          id: r.id,
          name: r.name,
          color: r.hexColor,
          position: r.position,
          memberCount: r.members.size,
          isProtected
        };
      })
      .sort((a, b) => b.position - a.position);

    if (roleData.length === 0) {
      return res.status(400).json({ error: 'No custom roles found on server to organize.' });
    }

    const { autoEmoji = true, harmonizeColors = true } = req.body;

    if (!apiKey) {
      const mockPlan = {
        summary: 'Standard structured role hierarchy layout based on your current server roles.',
        tiers: [
          {
            tierName: '👑 Executive & Leadership',
            description: 'Top-tier founders and management roles',
            roles: roleData.slice(0, 2).map((r, i) => ({
              id: r.id,
              currentName: r.name,
              suggestedName: autoEmoji ? (r.name.includes('👑') ? r.name : `👑 ${r.name}`) : r.name,
              currentColor: r.color,
              suggestedColor: harmonizeColors ? '#f59e0b' : r.color,
              currentPosition: r.position,
              suggestedPositionRank: i + 1,
              isProtected: r.isProtected,
              reason: 'Highest administrative authority'
            }))
          },
          {
            tierName: '🛡️ Moderation & Security',
            description: 'Staff responsible for safety and support',
            roles: roleData.slice(2, 5).map((r, i) => ({
              id: r.id,
              currentName: r.name,
              suggestedName: autoEmoji ? (r.name.includes('🛡️') ? r.name : `🛡️ ${r.name}`) : r.name,
              currentColor: r.color,
              suggestedColor: harmonizeColors ? '#3b82f6' : r.color,
              currentPosition: r.position,
              suggestedPositionRank: i + 3,
              isProtected: r.isProtected,
              reason: 'Community moderation and user assistance'
            }))
          },
          {
            tierName: '💬 Community & Members',
            description: 'General members and active community',
            roles: roleData.slice(5).map((r, i) => ({
              id: r.id,
              currentName: r.name,
              suggestedName: autoEmoji ? (r.name.includes('💬') ? r.name : `💬 ${r.name}`) : r.name,
              currentColor: r.color,
              suggestedColor: harmonizeColors ? '#10b981' : r.color,
              currentPosition: r.position,
              suggestedPositionRank: i + 6,
              isProtected: r.isProtected,
              reason: 'Member tier participation'
            }))
          }
        ].filter(t => t.roles.length > 0),
        recommendations: [
          'Ensure bot role remains higher in Discord hierarchy than all manageable roles.',
          'Protected roles (Founder/Owner) cannot be edited by the bot.'
        ]
      };
      return res.json({ plan: mockPlan });
    }

    const genAI = new GoogleGenerativeAI(apiKey);
    const model = genAI.getGenerativeModel({ model: 'gemini-2.5-flash' });

    const systemPrompt = `You are a Discord server architect and hierarchy specialist.
Analyze these Discord server roles and propose an organized, beautiful, and functional role structure.

Input Roles (sorted currently by position):
${JSON.stringify(roleData, null, 2)}

Instructions:
1. Group roles into logical tiers ordered strictly from highest authority to lowest:
   - "👑 Leadership & Executives" (Owner, Founder, Executive, Director)
   - "🛡️ Staff & Moderation" (Admin, Mod, Support, Helper)
   - "📈 VIP & Premium Traders" (VIP, Signals, Pro Trader, Analyst)
   - "⭐ Community Badges" (Booster, Top Contributor, Level Milestones)
   - "💬 General Community" (Verified, Member)
   - "🎭 Vanity / Miscellaneous" (Pings, Colors, Dividers)

2. Role parameters:
   - "id": Exact ID string.
   - "currentName": Exact current name.
   - "suggestedName": ${autoEmoji ? 'Add an appropriate leading emoji (e.g. "Moderator" -> "🛡️ Moderator"). Keep clean and readable. Max 50 chars.' : 'Keep exact currentName.'}
   - "currentColor": Exact current color hex.
   - "suggestedColor": ${harmonizeColors ? 'Suggest a vibrant, coordinated hex color code fitting its tier palette (e.g. #f59e0b for leadership, #3b82f6 for staff, #8b5cf6 for VIP/crypto, #10b981 for members).' : 'Keep exact currentColor.'}
   - "currentPosition": Current position number.
   - "suggestedPositionRank": Integer ranking from 1 (highest hierarchy position on server) down to N (lowest rank). Smaller number = higher position on server.
   - "isProtected": Copy the isProtected boolean from input.
   - "reason": Concise 1-sentence reason.

3. Return ONLY a valid raw JSON object matching this schema without markdown:
{
  "summary": "Brief 1-2 sentence overview of proposed changes",
  "tiers": [
    {
      "tierName": "Tier Name with Emoji",
      "description": "Brief description of who belongs here",
      "roles": [
        {
          "id": "role-id",
          "currentName": "Role Name",
          "suggestedName": "Suggested Name",
          "currentColor": "#hex",
          "suggestedColor": "#hex",
          "currentPosition": 10,
          "suggestedPositionRank": 1,
          "isProtected": false,
          "reason": "Why this role is here"
        }
      ]
    }
  ],
  "recommendations": [
    "Short recommendation 1",
    "Short recommendation 2"
  ]
}`;

    const result = await model.generateContent(systemPrompt);
    let cleanJsonStr = result.response.text().trim();
    if (cleanJsonStr.startsWith('```')) {
      cleanJsonStr = cleanJsonStr.replace(/^```(json)?/, '').replace(/```$/, '').trim();
    }
    const plan = JSON.parse(cleanJsonStr);
    addLog(`[AI Role Arranger] Generated role reorganization plan for ${roleData.length} roles.`, 'info');
    res.json({ plan });
  } catch (err: any) {
    addLog(`[AI Role Arranger Error] Failed to generate plan: ${err.message}`, 'error');
    res.status(500).json({ error: `AI Role plan generation failed: ${err.message}` });
  }
});

// AI Role Arranger: Apply Hierarchy & Updates to Discord (Requires security passcode)
router.post('/ai/apply-role-arrangement', async (req: Request, res: Response) => {
  if (!hasValidAIPasscode(req)) {
    return res.status(403).json({ error: 'AI organizer passcode is incorrect.' });
  }

  const guild = getGuild((req as any).guildId);
  if (!guild) return res.status(404).json({ error: 'Guild connection not available' });

  const { plan, applyEmojis = true, applyColors = true, applyPositions = true } = req.body;
  if (!plan || !Array.isArray(plan.tiers)) {
    return res.status(400).json({ error: 'Invalid or missing role arrangement plan.' });
  }

  try {
    const roles = await guild.roles.fetch();
    const botMember = await guild.members.fetchMe();
    const botHighestPos = botMember.roles.highest.position;

    const allPlanRoles: any[] = [];
    for (const tier of plan.tiers) {
      if (Array.isArray(tier.roles)) {
        allPlanRoles.push(...tier.roles);
      }
    }

    allPlanRoles.sort((a, b) => (a.suggestedPositionRank || 999) - (b.suggestedPositionRank || 999));

    addLog(`[AI Role Arranger] Applying role arrangement plan (${allPlanRoles.length} roles evaluated)...`, 'info');

    let updatedCount = 0;
    let skippedCount = 0;

    // 1. Update Names & Colors for editable roles
    for (const pRole of allPlanRoles) {
      const liveRole = roles.get(pRole.id);
      if (!liveRole) {
        skippedCount++;
        continue;
      }

      if (pRole.isProtected || Boolean(protectedRoleError(liveRole)) || liveRole.position >= botHighestPos || liveRole.managed) {
        skippedCount++;
        continue;
      }

      const updates: { name?: string; color?: any } = {};
      if (applyEmojis && pRole.suggestedName && pRole.suggestedName.trim() && pRole.suggestedName.trim() !== liveRole.name) {
        updates.name = pRole.suggestedName.trim().slice(0, 100);
      }
      if (applyColors && pRole.suggestedColor && /^#[0-9a-f]{6}$/i.test(pRole.suggestedColor) && pRole.suggestedColor.toLowerCase() !== liveRole.hexColor.toLowerCase()) {
        updates.color = pRole.suggestedColor;
      }

      if (Object.keys(updates).length > 0) {
        try {
          await liveRole.edit({ ...updates, reason: 'AI Role Arranger Update' });
          updatedCount++;
          await new Promise(r => setTimeout(r, 150));
        } catch (e: any) {
          addLog(`[AI Role Arranger] Could not update role "${liveRole.name}": ${e.message}`, 'warn');
        }
      }
    }

    // 2. Re-order Positions if requested
    if (applyPositions) {
      const editableRoles = allPlanRoles.filter(pRole => {
        const liveRole = roles.get(pRole.id);
        return liveRole && !pRole.isProtected && !protectedRoleError(liveRole) && liveRole.position < botHighestPos && !liveRole.managed;
      });

      if (editableRoles.length > 0) {
        const positionPayload = editableRoles.map((pRole, idx) => {
          const targetPos = Math.max(1, botHighestPos - 1 - idx);
          return {
            role: pRole.id,
            position: targetPos
          };
        });

        try {
          await guild.roles.setPositions(positionPayload);
          addLog(`[AI Role Arranger] Successfully reorganized positions for ${positionPayload.length} roles.`, 'info');
        } catch (posErr: any) {
          addLog(`[AI Role Arranger] Position reordering note: ${posErr.message}`, 'warn');
        }
      }
    }

    addLog(`[AI Role Arranger] Role arrangement applied successfully! (${updatedCount} updated, ${skippedCount} protected/skipped).`, 'info');
    res.json({
      success: true,
      message: `Role arrangement applied! ${updatedCount} roles updated, protected roles preserved untouched.`,
      updatedCount,
      skippedCount
    });
  } catch (err: any) {
    addLog(`[AI Role Arranger Error] Failed to apply arrangement: ${err.message}`, 'error');
    res.status(500).json({ error: `Failed to apply role arrangement: ${err.message}` });
  }
});

router.get('/scheduled-messages', (_req: Request, res: Response) => res.json(getDb().scheduledMessages || []));

router.post('/scheduled-messages', (req: Request, res: Response) => {
  const { channelId, message, timeIST } = req.body;
  if (typeof channelId !== 'string' || typeof message !== 'string' || !message.trim() || message.length > 2000 || !/^([01]\d|2[0-3]):[0-5]\d$/.test(timeIST || '')) {
    return res.status(400).json({ error: 'Choose a channel, message, and valid IST time.' });
  }
  const db = getDb();
  db.scheduledMessages = db.scheduledMessages || [];
  db.scheduledMessages.push({ id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`, channelId, message: message.trim(), timeIST, enabled: true });
  saveDb(db); res.json({ message: 'Daily IST message scheduled.', schedules: db.scheduledMessages });
});

router.post('/scheduled-messages/toggle', (req: Request, res: Response) => {
  const db = getDb(); const schedule = (db.scheduledMessages || []).find(item => item.id === req.body.id);
  if (!schedule) return res.status(404).json({ error: 'Schedule not found.' });
  schedule.enabled = !schedule.enabled; saveDb(db); res.json({ message: `Schedule ${schedule.enabled ? 'enabled' : 'paused'}.`, schedules: db.scheduledMessages });
});

router.post('/scheduled-messages/update', (req: Request, res: Response) => {
  const { id, channelId, message, timeIST } = req.body;
  if (!id || typeof id !== 'string' || typeof channelId !== 'string' || typeof message !== 'string' || !message.trim() || message.length > 2000 || !/^([01]\d|2[0-3]):[0-5]\d$/.test(timeIST || '')) {
    return res.status(400).json({ error: 'Choose a channel, message, and valid IST time.' });
  }
  const db = getDb();
  const schedule = (db.scheduledMessages || []).find(item => item.id === id);
  if (!schedule) return res.status(404).json({ error: 'Schedule not found.' });

  schedule.channelId = channelId;
  schedule.message = message.trim();
  schedule.timeIST = timeIST;
  schedule.lastSentDate = undefined;
  saveDb(db);
  addLog(`Updated scheduled daily message for channel ID ${channelId} at ${timeIST} IST`, 'info');
  res.json({ message: 'Daily schedule updated successfully.', schedules: db.scheduledMessages });
});

router.put('/scheduled-messages', (req: Request, res: Response) => {
  const { id, channelId, message, timeIST } = req.body;
  if (!id || typeof id !== 'string' || typeof channelId !== 'string' || typeof message !== 'string' || !message.trim() || message.length > 2000 || !/^([01]\d|2[0-3]):[0-5]\d$/.test(timeIST || '')) {
    return res.status(400).json({ error: 'Choose a channel, message, and valid IST time.' });
  }
  const db = getDb();
  const schedule = (db.scheduledMessages || []).find(item => item.id === id);
  if (!schedule) return res.status(404).json({ error: 'Schedule not found.' });

  schedule.channelId = channelId;
  schedule.message = message.trim();
  schedule.timeIST = timeIST;
  schedule.lastSentDate = undefined;
  saveDb(db);
  addLog(`Updated scheduled daily message for channel ID ${channelId} at ${timeIST} IST`, 'info');
  res.json({ message: 'Daily schedule updated successfully.', schedules: db.scheduledMessages });
});

router.post('/scheduled-messages/delete', (req: Request, res: Response) => {
  const db = getDb(); const before = (db.scheduledMessages || []).length;
  db.scheduledMessages = (db.scheduledMessages || []).filter(item => item.id !== req.body.id);
  if (db.scheduledMessages.length === before) return res.status(404).json({ error: 'Schedule not found.' });
  saveDb(db); res.json({ message: 'Schedule deleted.', schedules: db.scheduledMessages });
});

router.post('/settings/moderation', async (req: Request, res: Response) => {
  const { photoOnlyChannels, slowmodeChannels, moderationNoticeChannelId } = req.body;
  if (!Array.isArray(photoOnlyChannels) || typeof slowmodeChannels !== 'object') {
    return res.status(400).json({ error: 'Invalid moderation configuration data' });
  }

  const db = getDb();
  db.photoOnlyChannels = photoOnlyChannels;
  if (typeof moderationNoticeChannelId === 'string') db.moderationNoticeChannelId = moderationNoticeChannelId;

  const oldSlowmodes = db.slowmodeChannels || {};
  db.slowmodeChannels = slowmodeChannels;
  saveDb(db);

  for (const [channelId, seconds] of Object.entries(slowmodeChannels)) {
    const currentSecs = oldSlowmodes[channelId];
    if (currentSecs !== seconds) {
      await updateChannelSlowmode(channelId, seconds as number);
    }
  }

  res.json({ message: 'Moderation settings saved successfully', settings: db });
});

router.post('/settings/welcome', (req: Request, res: Response) => {
  const { enabled, channelId, message, autoRoleId, embedStyle } = req.body;
  if (typeof enabled !== 'boolean' || typeof message !== 'string') {
    return res.status(400).json({ error: 'Invalid welcome settings data' });
  }

  const db = getDb();
  db.welcomeSettings = { enabled, channelId, message, autoRoleId, embedStyle: embedStyle !== false };
  saveDb(db);

  res.json({ message: 'Welcome settings saved successfully', settings: db });
});

router.post('/settings/leave', (req: Request, res: Response) => {
  const { enabled, channelId, message } = req.body;
  if (typeof enabled !== 'boolean' || typeof message !== 'string') {
    return res.status(400).json({ error: 'Invalid leave settings data' });
  }

  const db = getDb();
  db.leaveSettings = { enabled, channelId, message };
  saveDb(db);

  res.json({ message: 'Leave/Goodbye settings saved successfully', settings: db });
});

router.post('/settings/leveling', (req: Request, res: Response) => {
  const { enabled, levelUpMessage, roleRewards } = req.body;
  if (typeof enabled !== 'boolean' || typeof levelUpMessage !== 'string' || !Array.isArray(roleRewards)) {
    return res.status(400).json({ error: 'Invalid leveling settings data' });
  }

  const db = getDb();
  db.levelingSettings = { enabled, levelUpMessage, roleRewards };
  saveDb(db);

  res.json({ message: 'Leveling settings saved successfully', settings: db });
});

router.post('/settings/automod', (req: Request, res: Response) => {
  const { badWordsEnabled, badWordsList, blockLinks, blockCaps, blockMassMentions, maxMentionsLimit } = req.body;
  if (
    typeof badWordsEnabled !== 'boolean' || 
    !Array.isArray(badWordsList) || 
    typeof blockLinks !== 'boolean' || 
    typeof blockCaps !== 'boolean'
  ) {
    return res.status(400).json({ error: 'Invalid AutoMod settings data' });
  }

  const db = getDb();
  db.autoMod = {
    badWordsEnabled,
    badWordsList,
    blockLinks,
    blockCaps,
    blockMassMentions: typeof blockMassMentions === 'boolean' ? blockMassMentions : (db.autoMod?.blockMassMentions || false),
    maxMentionsLimit: typeof maxMentionsLimit === 'number' && maxMentionsLimit >= 1 ? maxMentionsLimit : (db.autoMod?.maxMentionsLimit || 3)
  };
  saveDb(db);

  res.json({ message: 'AutoMod configurations updated!', settings: db });
});

router.post('/settings/reaction-roles', (req: Request, res: Response) => {
  const { reactionRoles } = req.body;
  if (!Array.isArray(reactionRoles)) {
    return res.status(400).json({ error: 'Invalid reaction roles data' });
  }

  for (const item of reactionRoles) {
    if (!item.messageId || !item.emoji || !item.roleId) {
      return res.status(400).json({ error: 'Each reaction role must have messageId, emoji, and roleId' });
    }
  }

  const db = getDb();
  db.reactionRoles = reactionRoles;
  saveDb(db);

  res.json({ message: 'Reaction roles saved successfully', settings: db });
});

router.post('/settings/triggers', (req: Request, res: Response) => {
  const { triggers } = req.body;
  if (!Array.isArray(triggers)) {
    return res.status(400).json({ error: 'Invalid triggers data' });
  }

  for (const item of triggers) {
    if (!item.id || !item.trigger || !item.reply) {
      return res.status(400).json({ error: 'Each trigger must have id, trigger, and reply text' });
    }
  }

  const db = getDb();
  db.triggers = triggers;
  saveDb(db);

  res.json({ message: 'Auto-responders saved successfully', settings: db });
});

router.post('/settings/audit-log', (req: Request, res: Response) => {
  const { auditLogChannelId } = req.body;
  if (typeof auditLogChannelId !== 'string') {
    return res.status(400).json({ error: 'Invalid auditLogChannelId' });
  }

  const db = getDb();
  db.auditLogChannelId = auditLogChannelId;
  saveDb(db);

  res.json({ message: 'Audit log channel saved successfully', settings: db });
});

router.get('/logs', (req: Request, res: Response) => {
  res.json(activityLogs);
});

router.get('/guild/members', async (req: Request, res: Response) => {
  const guild = getGuild((req as any).guildId);
  if (!guild) {
    return res.json([]);
  }

  const db = getDb();

  try {
    const fetchedMembers = await ensureGuildMembers(guild);
    const membersData = fetchedMembers.map((m: any) => {
      const xpRecord = db.xpData[m.id] || { xp: 0, level: 0, username: m.user?.username || 'Unknown' };
      const userWarnings = db.warnings[m.id] || [];
      return {
        id: m.id,
        username: m.user?.username || 'Unknown',
        tag: m.user?.tag || m.user?.username || 'Unknown',
        avatar: m.user?.displayAvatarURL?.() || null,
        level: xpRecord.level,
        xp: xpRecord.xp,
        warnings: userWarnings,
        joinedAt: m.joinedAt?.toLocaleDateString() || 'Unknown',
        joinedAtTimestamp: m.joinedTimestamp || 0,
        isAdmin: Boolean(m.permissions?.has(PermissionsBitField.Flags.Administrator)),
        roles: m.roles ? Array.from(m.roles.cache.keys()) : []
      };
    });

    membersData.sort((a: any, b: any) => {
      if (b.level !== a.level) {
        return b.level - a.level;
      }
      return b.xp - a.xp;
    });

    res.json(membersData);
  } catch (err: any) {
    try {
      const cached = guild.members.cache.map((m: any) => ({
        id: m.id,
        username: m.user?.username || 'Unknown',
        tag: m.user?.tag || m.user?.username || 'Unknown',
        avatar: m.user?.displayAvatarURL?.() || null,
        level: db.xpData[m.id]?.level || 0,
        xp: db.xpData[m.id]?.xp || 0,
        warnings: db.warnings[m.id] || [],
        joinedAt: m.joinedAt?.toLocaleDateString() || 'Unknown',
        joinedAtTimestamp: m.joinedTimestamp || 0,
        isAdmin: Boolean(m.permissions?.has(PermissionsBitField.Flags.Administrator))
      }));
      return res.json(cached);
    } catch {
      res.status(500).json({ error: `Failed to fetch members: ${err.message}` });
    }
  }
});

router.post('/members/level', async (req: Request, res: Response) => {
  const { userId, level } = req.body;
  if (typeof userId !== 'string' || !Number.isInteger(level) || level < 0 || level > 1000) return res.status(400).json({ error: 'Enter a level between 0 and 1000.' });
  const guild = getGuild((req as any).guildId);
  if (!guild) return res.status(404).json({ error: 'Guild connection not available' });
  try {
    const member = await guild.members.fetch(userId);
    const db = getDb();
    const current = db.xpData[userId] || { xp: 0, level: 0, lastXpTime: 0, username: member.user.username };
    current.level = level; current.xp = level * 100; current.username = member.user.username;
    db.xpData[userId] = current; saveDb(db);
    addLog(`Updated ${member.user.tag} to level ${level} via dashboard`, 'info');
    res.json({ message: `${member.user.username} is now level ${level}.` });
  } catch (err: any) { res.status(500).json({ error: err.message }); }
});

// ----------------------------------------------------
// MODERATION ACTIONS
// ----------------------------------------------------

router.post('/moderation/purge', async (req: Request, res: Response) => {
  const { channelId, amount } = req.body;
  if (!channelId || typeof amount !== 'number' || amount < 1 || amount > 100) {
    return res.status(400).json({ error: 'Invalid channelId or amount (must be 1-100)' });
  }

  try {
    const channel = await client.channels.fetch(channelId);
    if (channel && channel.isTextBased()) {
      const deleted = await (channel as TextChannel).bulkDelete(amount);
      const msg = `Purged ${deleted.size} messages from channel #${(channel as TextChannel).name} via Web Dashboard.`;
      addLog(msg, 'warn');
      res.json({ message: msg });
    } else {
      res.status(404).json({ error: 'Text channel not found' });
    }
  } catch (err: any) {
    addLog(`Failed to purge messages: ${err.message}`, 'error');
    res.status(500).json({ error: `Failed to purge: ${err.message}` });
  }
});

router.post('/moderation/warn', async (req: Request, res: Response) => {
  const { userId, reason, noticeChannelId, announcementMessage } = req.body;
  if (!userId || !reason) {
    return res.status(400).json({ error: 'Missing userId or reason' });
  }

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
  try {
    const guild = getGuild((req as any).guildId);
    const member = await guild?.members.fetch(userId);
    if (member) tag = member.user.tag;
  } catch {}

  db.moderationLogs.push({
    id: record.id,
    userId,
    userTag: tag,
    action: 'warn',
    reason,
    timestamp: new Date().toLocaleString()
  });

  saveDb(db);

  addLog(`Warned user (${userId}) via Web Dashboard. Reason: ${reason}`, 'warn');
  
  if (noticeChannelId && announcementMessage) {
    try {
      const channel = await client.channels.fetch(noticeChannelId);
      if (channel && channel.isTextBased()) {
        const parsedMsg = announcementMessage.replace(/{user}/g, `<@${userId}>`);
        await (channel as TextChannel).send(parsedMsg);
      }
    } catch (err: any) {
      addLog(`Failed to send custom warn notice: ${err.message}`, 'warn');
    }
  } else {
    await sendModerationNotice(userId, 'warned', reason);
  }

  res.json({ message: 'User warned successfully', warnings: list });
});

router.post('/moderation/clearwarns', (req: Request, res: Response) => {
  const { userId } = req.body;
  if (!userId) {
    return res.status(400).json({ error: 'Missing userId' });
  }

  const db = getDb();
  db.warnings[userId] = [];
  saveDb(db);

  addLog(`Cleared all warnings for user (${userId}) via Web Dashboard`, 'info');
  res.json({ message: 'Warnings cleared successfully' });
});

router.post('/moderation/deletewarn', async (req: Request, res: Response) => {
  const { userId, warnId, noticeChannelId, announcementMessage } = req.body;
  if (!userId || !warnId) {
    return res.status(400).json({ error: 'Missing userId or warnId' });
  }

  const db = getDb();
  const list = db.warnings[userId] || [];
  const before = list.length;
  const filtered = list.filter(w => w.id !== warnId);
  
  if (filtered.length === before) {
    return res.status(404).json({ error: 'Warning not found' });
  }
  
  db.warnings[userId] = filtered;
  
  if (!db.moderationLogs) db.moderationLogs = [];
  
  let tag = userId;
  const cachedUser = client.users.cache.get(userId);
  if (cachedUser) tag = cachedUser.tag;
  
  db.moderationLogs.push({
    id: Math.random().toString(36).substr(2, 9),
    userId,
    userTag: tag,
    action: 'unwarn',
    reason: `Warning removed (${warnId})`,
    timestamp: new Date().toLocaleString()
  });
  
  saveDb(db);

  addLog(`Removed warning ${warnId} for user (${userId}) via Web Dashboard`, 'info');

  if (noticeChannelId && announcementMessage) {
    try {
      const channel = await client.channels.fetch(noticeChannelId);
      if (channel && channel.isTextBased()) {
        const parsedMsg = announcementMessage.replace(/{user}/g, `<@${userId}>`);
        await (channel as TextChannel).send(parsedMsg);
      }
    } catch (err: any) {
      addLog(`Failed to send custom unwarn notice: ${err.message}`, 'warn');
    }
  } else {
    await sendModerationNotice(userId, 'warning removed', `Warning ID: ${warnId}`);
  }

  res.json({ message: 'Warning removed successfully', warnings: filtered });
});

router.post('/moderation/kick', async (req: Request, res: Response) => {
  const { userId, reason, noticeChannelId, announcementMessage } = req.body;
  if (!userId) {
    return res.status(400).json({ error: 'Missing userId' });
  }

  const guild = getGuild((req as any).guildId);
  if (!guild) {
    return res.status(404).json({ error: 'Guild connection not available' });
  }

  try {
    const member = await guild.members.fetch(userId);
    if (!member) {
      return res.status(404).json({ error: 'Member not found in server' });
    }

    await member.kick(reason || 'Kicked via Web Dashboard');
    addLog(`Kicked user ${member.user.tag} via Web Dashboard. Reason: ${reason}`, 'warn');

    const db = getDb();
    if (!db.moderationLogs) db.moderationLogs = [];
    db.moderationLogs.push({
      id: Math.random().toString(36).substr(2, 9),
      userId,
      userTag: member.user.tag,
      action: 'kick',
      reason: reason || 'Kicked via Web Dashboard',
      timestamp: new Date().toLocaleString()
    });
    saveDb(db);

    if (noticeChannelId && announcementMessage) {
      try {
        const channel = await client.channels.fetch(noticeChannelId);
        if (channel && channel.isTextBased()) {
          const parsedMsg = announcementMessage.replace(/{user}/g, `**${member.user.tag}**`);
          await (channel as TextChannel).send(parsedMsg);
        }
      } catch (err: any) {
        addLog(`Failed to send custom kick notice: ${err.message}`, 'warn');
      }
    } else {
      await sendModerationNotice(userId, 'kicked', reason);
    }

    res.json({ message: `Successfully kicked ${member.user.username}` });
  } catch (err: any) {
    addLog(`Failed to kick member: ${err.message}`, 'error');
    res.status(500).json({ error: `Failed to kick: ${err.message}` });
  }
});

router.post('/moderation/ban', async (req: Request, res: Response) => {
  const { userId, reason, noticeChannelId, announcementMessage } = req.body;
  if (!userId) {
    return res.status(400).json({ error: 'Missing userId' });
  }

  const guild = getGuild((req as any).guildId);
  if (!guild) {
    return res.status(404).json({ error: 'Guild connection not available' });
  }

  try {
    const member = await guild.members.fetch(userId).catch(() => null);
    await guild.members.ban(userId, { reason: reason || 'Banned via Web Dashboard' });
    const tag = member ? member.user.tag : userId;
    addLog(`Banned user ${tag} via Web Dashboard. Reason: ${reason}`, 'warn');

    const db = getDb();
    if (!db.moderationLogs) db.moderationLogs = [];
    db.moderationLogs.push({
      id: Math.random().toString(36).substr(2, 9),
      userId,
      userTag: tag,
      action: 'ban',
      reason: reason || 'Banned via Web Dashboard',
      timestamp: new Date().toLocaleString()
    });
    saveDb(db);

    if (noticeChannelId && announcementMessage) {
      try {
        const channel = await client.channels.fetch(noticeChannelId);
        if (channel && channel.isTextBased()) {
          const parsedMsg = announcementMessage.replace(/{user}/g, `**${tag}**`);
          await (channel as TextChannel).send(parsedMsg);
        }
      } catch (err: any) {
        addLog(`Failed to send custom ban notice: ${err.message}`, 'warn');
      }
    } else {
      await sendModerationNotice(userId, 'banned', reason);
    }

    res.json({ message: `Successfully banned member` });
  } catch (err: any) {
    addLog(`Failed to ban member: ${err.message}`, 'error');
    res.status(500).json({ error: `Failed to ban: ${err.message}` });
  }
});

router.post('/moderation/unban', async (req: Request, res: Response) => {
  const { userId, reason, noticeChannelId, announcementMessage } = req.body;
  if (!userId) {
    return res.status(400).json({ error: 'Missing userId' });
  }

  const guild = getGuild((req as any).guildId);
  if (!guild) {
    return res.status(404).json({ error: 'Guild connection not available' });
  }

  try {
    await guild.bans.remove(userId, reason || 'Unbanned via Web Dashboard');
    addLog(`Unbanned user ID ${userId} via Web Dashboard`, 'info');

    const db = getDb();
    if (!db.moderationLogs) db.moderationLogs = [];
    db.moderationLogs.push({
      id: Math.random().toString(36).substr(2, 9),
      userId,
      userTag: userId,
      action: 'unban',
      reason: reason || 'Unbanned via Web Dashboard',
      timestamp: new Date().toLocaleString()
    });
    saveDb(db);

    if (noticeChannelId && announcementMessage) {
      try {
        const channel = await client.channels.fetch(noticeChannelId);
        if (channel && channel.isTextBased()) {
          const parsedMsg = announcementMessage.replace(/{user}/g, `<@${userId}>`);
          await (channel as TextChannel).send(parsedMsg);
        }
      } catch (err: any) {
        addLog(`Failed to send custom unban notice: ${err.message}`, 'warn');
      }
    } else {
      await sendModerationNotice(userId, 'unbanned', reason);
    }

    res.json({ message: `Successfully unbanned member` });
  } catch (err: any) {
    addLog(`Failed to unban member: ${err.message}`, 'error');
    res.status(500).json({ error: `Failed to unban: ${err.message}` });
  }
});

// ----------------------------------------------------
// AI CHANNEL & SERVER ORGANIZER ROUTES
// ----------------------------------------------------

// AI suggest sorting of existing channels & recommend missing ones
router.post('/ai/suggest-sorting', async (req: Request, res: Response) => {
  const guild = getGuild((req as any).guildId);
  if (!guild) {
    return res.status(404).json({ error: 'Guild connection not active' });
  }

  const { geminiApiKey, autoEmoji } = req.body;

  try {
    const channels = await guild.channels.fetch();
    const sortedChannels = channels
      .filter(ch => ch !== null && (ch.type === 0 || ch.type === 2 || ch.type === 5)) 
      .map(ch => ({
        id: ch!.id,
        name: ch!.name,
        type: ch!.type 
      }));

    if (sortedChannels.length === 0) {
      return res.status(400).json({ error: 'No text or voice channels found in server to organize.' });
    }

    const apiKey = geminiApiKey || process.env.GEMINI_API_KEY;

    if (!apiKey) {
      addLog('GEMINI_API_KEY is not configured. Serving mock channel sorting.', 'warn');
      
      const infoIds: any[] = [];
      const chatIds: any[] = [];
      const voiceIds: any[] = [];

      sortedChannels.forEach(ch => {
        let cleanName = ch.name;
        if (autoEmoji && !/^[^\w]/.test(cleanName)) {
          if (ch.type === 2) {
            cleanName = `🔊-${cleanName}`;
          } else {
            const n = ch.name.toLowerCase();
            if (n.includes('rules')) cleanName = `📜-${cleanName}`;
            else if (n.includes('announcement')) cleanName = `📢-${cleanName}`;
            else if (n.includes('alert')) cleanName = `🚨-${cleanName}`;
            else if (n.includes('signal')) cleanName = `📈-${cleanName}`;
            else if (n.includes('log')) cleanName = `📁-${cleanName}`;
            else cleanName = `💬-${cleanName}`;
          }
        }
        const item = { id: ch.id, name: cleanName, type: ch.type, isNew: false };
        if (ch.type === 2) {
          voiceIds.push(item);
        } else {
          const n = ch.name.toLowerCase();
          if (n.includes('rules') || n.includes('announcement') || n.includes('alert') || n.includes('signal') || n.includes('log')) {
            infoIds.push(item);
          } else {
            chatIds.push(item);
          }
        }
      });

      const mockSuggestion = {
        categories: [
          {
            category: '📢 INFORMATION & ALERTS',
            channels: [
              ...infoIds,
              { id: 'new:daily-signals', name: '📈-daily-signals', type: 0, isNew: true }
            ]
          },
          {
            category: '💬 COMMUNITY DISCUSSION',
            channels: [
              ...chatIds,
              { id: 'new:crypto-chat', name: '🪙-crypto-chat', type: 0, isNew: true }
            ]
          },
          {
            category: '🔊 VOICE CHANNELS',
            channels: [
              ...voiceIds,
              { id: 'new:lounge-voice', name: '🔊-lounge-voice', type: 2, isNew: true }
            ]
          }
        ]
      };

      return res.json({
        suggestion: mockSuggestion,
        note: 'Mock grouping served. Add GEMINI_API_KEY in backend/.env or input your personal AI key to use custom AI sorting.'
      });
    }

    const genAI = new GoogleGenerativeAI(apiKey);
    const model = genAI.getGenerativeModel({ model: 'gemini-2.5-flash' });

    const emojiPrompt = autoEmoji 
      ? `If autoEmoji is enabled, please suggest appropriate topic-related emojis to prepend to the names of existing channels as well (e.g. 'general' -> '💬-general'). If a channel already has an emoji, you can optimize it or keep it.`
      : `Do NOT change existing channel names, keep them exactly as they are.`;

    const systemPrompt = `You are an expert Discord community layout designer. 
    1. Organize this list of existing text and voice channels into clean, professional categories (e.g. "📢 INFO & LINKS", "💬 GENERAL CHAT", "🔊 VOICE CHATS", "📈 TRADING FLOORS"). 
    2. Additionally, suggest 3-5 high-value NEW channels that are highly beneficial for a premium trading & community server (e.g. "#📈-options-signals", "#🔊-trading-floor", "#💡-gems-chat") that are currently missing from the list.
    
    ${emojiPrompt}
    
    Format for channels inside the categories array:
    - For existing channels, use their exact ID (e.g. "1203912903") and set "isNew": false. If autoEmoji is true, set the "name" field to the suggested emoji-prefixed name; otherwise set it to their exact current name.
    - For new suggested channels, assign a unique ID starting with 'new:' followed by their name (e.g. 'new:options-signals'), set "isNew": true, and set "name" to a clean emoji-prefixed hyphenated string (e.g. "📈-options-signals").
    - Make sure "type" is correct (0 for text/news channels, 2 for voice channels).
    
    Here is the list of existing channels in JSON format (id, name, and type):
    ${JSON.stringify(sortedChannels)}

    Return ONLY a raw JSON object matching this schema:
    {
      "categories": [
        {
          "category": "Category Name",
          "channels": [
            { "id": "existing-id", "name": "existing-name", "type": 0, "isNew": false },
            { "id": "new:suggested-name", "name": "📈-suggested-name", "type": 0, "isNew": true }
          ]
        }
      ]
    }
    
    Do not wrap the response in markdown blocks like \`\`\`json. Return only the raw parseable JSON string.`;

    const result = await model.generateContent(systemPrompt);
    const responseText = result.response.text().trim();

    let cleanJsonStr = responseText;
    if (cleanJsonStr.startsWith('```')) {
      cleanJsonStr = cleanJsonStr.replace(/^```(json)?/, '').replace(/```$/, '').trim();
    }

    const suggestion = JSON.parse(cleanJsonStr);
    addLog(`AI suggested channel layout with recommendations`, 'info');
    res.json({ suggestion });
  } catch (err: any) {
    addLog(`AI sorting error: ${err.message}`, 'error');
    res.status(500).json({ error: `AI Sorting suggestion failed: ${err.message}` });
  }
});

// Apply sorting / move channels on Discord Guild, clean leftovers, duplicates, and create suggested new channels
router.post('/ai/apply-sorting', async (req: Request, res: Response) => {
  if (!hasValidAIPasscode(req)) return res.status(403).json({ error: 'AI organizer passcode is incorrect.' });
  const { suggestion, cleanLeftovers, removeDuplicates, createMissing } = req.body;

  const guild = getGuild((req as any).guildId);
  if (!guild) {
    return res.status(404).json({ error: 'Guild connection not available' });
  }

  try {
    const fetchedChannels = await guild.channels.fetch();
    const existingOrganizableChannels = new Map(
      fetchedChannels
        .filter(c => c !== null && (c.type === 0 || c.type === 2 || c.type === 5))
        .map(c => [c!.id, { id: c!.id, type: c!.type }])
    );
    const safeSuggestion = validateOrganizationPlan(suggestion, existingOrganizableChannels);
    if (!safeSuggestion) {
      return res.status(400).json({ error: 'Invalid or unsafe AI organization plan. Generate a new suggestion and review it before applying.' });
    }

    const history: AIOrganizationHistory | null = removeDuplicates
      ? null
      : {
          createdAt: Date.now(),
          channels: fetchedChannels
            .filter(c => c !== null && (c.type === 0 || c.type === 2 || c.type === 5))
            .map(c => ({ id: c!.id, name: c!.name, parentId: c!.parentId })),
          createdChannelIds: [],
          createdCategoryIds: []
        };
    if (history) aiOrganizationHistory.set(guild.id, history);

    if (removeDuplicates) {
      addLog('Scanning for duplicate channel names within the same category...', 'info');
      const allChannels = fetchedChannels;
      
      const textAndVoice = allChannels.filter(c => c !== null && (c.type === 0 || c.type === 2 || c.type === 5));
      const seenNames = new Map<string, string>(); 

      for (const ch of textAndVoice.values()) {
        if (!ch) continue;
        const cleanName = ch.name.toLowerCase().trim();
        const duplicateKey = `${ch.parentId || 'no-category'}:${cleanName}`;
        if (seenNames.has(duplicateKey)) {
          try {
            await ch.delete();
            addLog(`Deleted duplicate channel: #${ch.name}`, 'info');
          } catch (delChErr: any) {
            addLog(`Could not delete duplicate channel #${ch.name}: ${delChErr.message}`, 'warn');
          }
        } else {
          seenNames.set(duplicateKey, ch.id);
        }
      }
    }

    addLog('Applying AI channel sorting layout...', 'info');
    const createdCategoryIds = new Set<string>();

    for (const group of safeSuggestion.categories) {
      if (group.channels.length === 0) continue;

      let categoryChannel = guild.channels.cache.find(c => 
        c.name.toLowerCase() === group.category.toLowerCase() && c.type === 4 
      );

      if (!categoryChannel) {
        categoryChannel = await guild.channels.create({
          name: group.category,
          type: 4
        });
        createdCategoryIds.add(categoryChannel.id);
        history?.createdCategoryIds.push(categoryChannel.id);
        addLog(`Created category: "${group.category}"`, 'info');
      }

      for (const channelObj of group.channels) {
        if (channelObj.isNew) {
          if (createMissing) {
            const cleanTargetName = channelObj.name.replace(/^[^\w]*-?/, '').toLowerCase();
            const exists = guild.channels.cache.find(c => 
              c.parentId === categoryChannel!.id && 
              c.name.toLowerCase().replace(/^[^\w]*-?/, '') === cleanTargetName
            );

            if (!exists) {
              try {
                const cleanChanName = channelObj.type === 0
                  ? channelObj.name.toLowerCase().replace(/\s+/g, '-')
                  : channelObj.name;
                const newChan = await guild.channels.create({
                  name: cleanChanName,
                  type: channelObj.type,
                  parent: categoryChannel.id
                });
                history?.createdChannelIds.push((newChan as any).id);
                addLog(`Created new AI recommended channel: #${(newChan as any).name} under category "${group.category}"`, 'info');
              } catch (createErr: any) {
                addLog(`Failed to create recommended channel ${channelObj.name}: ${createErr.message}`, 'warn');
              }
            }
          }
        } else {
          try {
            const channel = await guild.channels.fetch(channelObj.id);
            if (channel && (channel.type === 0 || channel.type === 2 || channel.type === 5)) {
              await (channel as any).setParent(categoryChannel.id, { lockPermissions: false });
              
              // If name has changed (e.g. AI appended an emoji), rename it!
              // Only enforce lowercase/hyphenation for text channels (type 0 or 5)
              const cleanTargetName = (channel.type === 0 || channel.type === 5)
                ? channelObj.name.toLowerCase().replace(/\s+/g, '-')
                : channelObj.name;
                
              if (channel.name !== cleanTargetName) {
                const oldName = channel.name;
                await (channel as any).setName(cleanTargetName);
                addLog(`Moved & Renamed #${oldName} to #${cleanTargetName} under category "${group.category}"`, 'info');
              } else {
                addLog(`Moved #${(channel as any).name} under category "${group.category}"`, 'info');
              }
            }
          } catch (chErr: any) {
            addLog(`Skipped shifting channel ${channelObj.id} (might have been deleted as duplicate)`, 'info');
          }
        }
      }
    }

    if (cleanLeftovers) {
      addLog('Cleaning leftover empty categories...', 'info');
      const allChannels = await guild.channels.fetch();
      const categories = allChannels.filter(c => c !== null && c.type === 4);

      for (const cat of categories.values()) {
        if (!cat || !createdCategoryIds.has(cat.id)) continue;
        const children = allChannels.filter(c => c !== null && c.parentId === cat.id);
        
        if (children.size === 0) {
          try {
            await cat.delete();
            addLog(`Deleted empty leftover category: "${cat.name}"`, 'info');
          } catch (delErr: any) {
            addLog(`Could not delete category "${cat.name}": ${delErr.message}`, 'warn');
          }
        }
      }
    }

    res.json({
      message: 'Server channels successfully organized and sorted by AI!',
      undoAvailable: Boolean(history),
      note: history ? 'You can undo this AI organization from the dashboard.' : 'Undo is unavailable because duplicate deletion was enabled.'
    });
  } catch (err: any) {
    addLog(`Failed to apply channel sorting: ${err.message}`, 'error');
    res.status(500).json({ error: `Failed to organize channels: ${err.message}` });
  }
});

// Undo the most recent non-destructive AI organization for this server.
router.post('/ai/undo-sorting', async (req: Request, res: Response) => {
  const guild = getGuild((req as any).guildId);
  if (!guild) return res.status(404).json({ error: 'Guild connection not available' });

  const history = aiOrganizationHistory.get(guild.id);
  if (!history) return res.status(404).json({ error: 'No reversible AI organization was found for this server.' });

  try {
    for (const state of history.channels) {
      try {
        const channel = await guild.channels.fetch(state.id);
        if (!channel || !(channel.type === 0 || channel.type === 2 || channel.type === 5)) continue;
        await (channel as any).setParent(state.parentId, { lockPermissions: false });
        if (channel.name !== state.name) await (channel as any).setName(state.name);
      } catch (channelErr: any) {
        addLog(`Could not restore channel ${state.id}: ${channelErr.message}`, 'warn');
      }
    }

    for (const channelId of history.createdChannelIds) {
      try {
        const channel = await guild.channels.fetch(channelId);
        if (channel) await channel.delete('Undo AI organization');
      } catch (channelErr: any) {
        addLog(`Could not remove AI-created channel ${channelId}: ${channelErr.message}`, 'warn');
      }
    }

    const allChannels = await guild.channels.fetch();
    for (const categoryId of history.createdCategoryIds) {
      const category = allChannels.get(categoryId);
      if (!category || category.type !== 4) continue;
      const children = allChannels.filter(c => c !== null && c.parentId === categoryId);
      if (children.size === 0) await category.delete('Undo AI organization');
    }

    aiOrganizationHistory.delete(guild.id);
    addLog('Undid the most recent AI channel organization.', 'info');
    res.json({ message: 'AI organization was undone. Existing channels were restored and AI-created channels were removed.' });
  } catch (err: any) {
    addLog(`Failed to undo AI organization: ${err.message}`, 'error');
    res.status(500).json({ error: `Unable to undo AI organization: ${err.message}` });
  }
});

// AI rename individual existing channel
router.post('/ai/rename-channel', async (req: Request, res: Response) => {
  const { channelId, prompt, geminiApiKey } = req.body;
  if (!channelId || !prompt) {
    return res.status(400).json({ error: 'Missing channelId or prompt' });
  }

  const apiKey = geminiApiKey || process.env.GEMINI_API_KEY;

  if (!apiKey) {
    try {
      const channel = await client.channels.fetch(channelId);
      if (channel && channel.isTextBased()) {
        const mockName = `✨-${prompt.replace(/\s+/g, '-').toLowerCase()}`;
        await (channel as TextChannel).setName(mockName);
        const msg = `Mock AI Renamed channel to #${mockName}`;
        addLog(msg, 'info');
        return res.json({ message: msg, name: mockName });
      }
      return res.status(404).json({ error: 'Text channel not found' });
    } catch (err: any) {
      return res.status(500).json({ error: `Mock rename failed: ${err.message}` });
    }
  }

  try {
    const genAI = new GoogleGenerativeAI(apiKey);
    const model = genAI.getGenerativeModel({ model: 'gemini-2.5-flash' });

    const systemPrompt = `You are a professional Discord server architect. Suggest a cool, short, lowercase, hyphenated channel name based on this prompt/purpose: "${prompt}". 
    Optionally, prepend a single matching emoji at the start followed by a hyphen (for example: "📈-option-trading" or "🤪-memes" or "💬-general"). 
    Return ONLY the suggested name string (no quote marks, no markdown, no description, just the raw text name). Max 30 characters.`;

    const result = await model.generateContent(systemPrompt);
    const suggestedName = result.response.text().trim().replace(/[\"'`]/g, '').replace(/\s+/g, '-').toLowerCase();

    const channel = await client.channels.fetch(channelId);
    if (channel && channel.isTextBased()) {
      const oldName = (channel as TextChannel).name;
      await (channel as TextChannel).setName(suggestedName);
      const msg = `AI Renamed channel #${oldName} to #${suggestedName} based on prompt: "${prompt}"`;
      addLog(msg, 'info');
      res.json({ message: msg, name: suggestedName });
    } else {
      res.status(404).json({ error: 'Text channel not found' });
    }
  } catch (err: any) {
    addLog(`AI Channel Rename failed: ${err.message}`, 'error');
    res.status(500).json({ error: `AI Rename failed: ${err.message}` });
  }
});

// Draft a broadcaster post; the dashboard always lets the moderator review it before sending.
router.post('/ai/generate-post', async (req: Request, res: Response) => {
  const { prompt, postType, geminiApiKey } = req.body as {
    prompt?: unknown; postType?: unknown; geminiApiKey?: unknown;
  };
  if (typeof prompt !== 'string' || !prompt.trim() || (postType !== 'text' && postType !== 'embed')) {
    return res.status(400).json({ error: 'Provide a post idea and choose text or embed format.' });
  }

  const apiKey = (typeof geminiApiKey === 'string' && geminiApiKey) || process.env.GEMINI_API_KEY;
  if (!apiKey) return res.status(400).json({ error: 'Add a Gemini API key before generating a post.' });

  try {
    const model = new GoogleGenerativeAI(apiKey).getGenerativeModel({ model: 'gemini-2.5-flash' });
    const format = postType === 'text'
      ? '{"content":"Discord-ready post, maximum 1900 characters"}'
      : '{"title":"short title", "description":"Discord embed body, maximum 3900 characters", "color":"#2563eb"}';
    const result = await model.generateContent(
      `Write a concise, friendly Discord ${postType} post for this request: ${prompt.trim()}. ` +
      `Return only valid JSON matching: ${format}. Do not mention that AI wrote it.`
    );
    const raw = result.response.text().trim().replace(/^```(?:json)?\s*/, '').replace(/\s*```$/, '');
    const draft = JSON.parse(raw) as { content?: unknown; title?: unknown; description?: unknown; color?: unknown };

    if (postType === 'text') {
      if (typeof draft.content !== 'string' || !draft.content.trim()) throw new Error('AI returned an invalid text draft');
      return res.json({ draft: { content: draft.content.trim().slice(0, 1900) } });
    }

    if (typeof draft.title !== 'string' || typeof draft.description !== 'string') throw new Error('AI returned an invalid embed draft');
    const color = typeof draft.color === 'string' && /^#[0-9a-f]{6}$/i.test(draft.color) ? draft.color : '#2563eb';
    return res.json({ draft: { title: draft.title.trim().slice(0, 256), description: draft.description.trim().slice(0, 3900), color } });
  } catch (err: any) {
    addLog(`AI post generation failed: ${err.message}`, 'error');
    return res.status(500).json({ error: `AI post generation failed: ${err.message}` });
  }
});

// ----------------------------------------------------
// UNIVERSAL BROADCASTER / CHANNEL POSTER
// ----------------------------------------------------
router.post('/broadcaster/post', async (req: Request, res: Response) => {
  const { channelId, postType, textContent, embedTitle, embedColor, pollQuestion, pollOptions, pollDuration, imageUrl, imageBase64 } = req.body;
  if (!channelId || !postType) {
    return res.status(400).json({ error: 'Missing channelId or postType' });
  }

  try {
    const guild = getGuild((req as any).guildId);
    if (!guild) {
      return res.status(404).json({ error: 'Guild not connected' });
    }

    const channel = await guild.channels.fetch(channelId);
    if (!channel || !channel.isTextBased()) {
      return res.status(404).json({ error: 'Text channel not found or not text-based' });
    }

    let files: any[] = [];
    let embedImageUrl = imageUrl;

    if (imageBase64) {
      const matches = imageBase64.match(/^data:([A-Za-z-+\/]+);base64,(.+)$/);
      if (matches && matches.length === 3) {
        const type = matches[1];
        const base64Data = matches[2];
        const buffer = Buffer.from(base64Data, 'base64');
        const extension = type.split('/')[1] || 'png';
        const filename = `upload.${extension}`;
        
        const attachment = new AttachmentBuilder(buffer, { name: filename });
        files.push(attachment);
        embedImageUrl = `attachment://${filename}`;
      }
    }

    if (postType === 'text') {
      if (!textContent && files.length === 0 && !imageUrl) {
        return res.status(400).json({ error: 'Text content or image is required' });
      }
      const msgPayload: any = {};
      if (textContent) msgPayload.content = textContent;
      if (files.length > 0) {
        msgPayload.files = files;
      } else if (imageUrl) {
        msgPayload.embeds = [{ image: { url: imageUrl }, color: 0x2f3136 }];
      }
      await (channel as any).send(msgPayload);
      addLog(`Broadcaster: Sent message to #${(channel as any).name}`, 'info');
      return res.json({ message: 'Message posted successfully!' });
    }

    if (postType === 'embed') {
      if (!textContent) {
        return res.status(400).json({ error: 'Embed description (text content) is required' });
      }
      
      const embed: any = {
        description: textContent,
        color: parseInt(embedColor?.replace('#', '') || '3b82f6', 16),
        timestamp: new Date().toISOString()
      };
      if (embedTitle) {
        embed.title = embedTitle;
      }
      if (embedImageUrl) {
        embed.image = { url: embedImageUrl };
      }

      const msgPayload: any = { embeds: [embed] };
      if (files.length > 0) {
        msgPayload.files = files;
      }

      await (channel as any).send(msgPayload);
      addLog(`Broadcaster: Sent embed message to #${(channel as any).name}`, 'info');
      return res.json({ message: 'Rich Embed posted successfully!' });
    }

    if (postType === 'poll') {
      if (!pollQuestion || !Array.isArray(pollOptions) || pollOptions.length < 2) {
        return res.status(400).json({ error: 'Poll question and at least 2 options are required' });
      }

      const answers = pollOptions.map((opt: any) => ({
        text: typeof opt === 'string' ? opt : opt.text,
        emoji: typeof opt === 'string' ? undefined : opt.emoji || undefined
      }));

      // Send Native Discord Poll
      await (channel as any).send({
        poll: {
          question: { text: pollQuestion },
          answers: answers,
          duration: pollDuration || 24,
          allowMultiselect: false
        }
      });

      addLog(`Broadcaster: Created a poll in #${(channel as any).name}`, 'info');
      return res.json({ message: 'Poll posted successfully!' });
    }

    return res.status(400).json({ error: 'Invalid postType' });
  } catch (err: any) {
    addLog(`Broadcaster failed: ${err.message}`, 'error');
    res.status(500).json({ error: `Failed to broadcast message: ${err.message}` });
  }
});

// ----------------------------------------------------
// VERIFICATION SYSTEM ROUTES
// ----------------------------------------------------
router.post('/settings/verification', (req: Request, res: Response) => {
  const { enabled, channelId, roleId, embedTitle, embedDescription, embedColor } = req.body;
  const db = getDb();
  db.verificationSettings = { enabled, channelId, roleId, embedTitle, embedDescription, embedColor };
  saveDb(db);
  addLog(`Verification settings updated`, 'info');
  res.json({ message: 'Verification settings saved', settings: db });
});

router.post('/settings/ai-chatbot', (req: Request, res: Response) => {
  const { enabled, channelId, replyOnMention, instructions, modelName, provider, groqApiKey, filterEnabled } = req.body;
  if (typeof enabled !== 'boolean' || typeof replyOnMention !== 'boolean') {
    return res.status(400).json({ error: 'Invalid AI Chatbot configuration parameters' });
  }

  const db = getDb();
  db.aiChatSettings = { 
    enabled, 
    channelId, 
    replyOnMention, 
    instructions: instructions || '', 
    modelName: modelName || 'gemini-2.5-flash',
    provider: provider || 'gemini',
    groqApiKey: groqApiKey || '',
    filterEnabled: typeof filterEnabled === 'boolean' ? filterEnabled : true
  };
  saveDb(db);
  addLog(`AI Chatbot settings updated (Enabled: ${enabled}, Filter: ${db.aiChatSettings.filterEnabled ? 'ON' : 'OFF'}, Provider: ${provider}, Model: ${modelName})`, 'info');
  res.json({ message: 'AI Chatbot settings saved successfully!', settings: db });
});

router.post('/verification/send', async (req: Request, res: Response) => {
  const db = getDb();
  const vs = db.verificationSettings;
  if (!vs || !vs.enabled || !vs.channelId || !vs.roleId) {
    return res.status(400).json({ error: 'Verification is not fully configured' });
  }

  try {
    const guild = getGuild((req as any).guildId);
    if (!guild) return res.status(404).json({ error: 'Guild not connected' });

    const channel = await guild.channels.fetch(vs.channelId);
    if (!channel || !channel.isTextBased()) {
      return res.status(404).json({ error: 'Verification channel not found' });
    }

    const embed = new EmbedBuilder()
      .setTitle(vs.embedTitle || '✅ Server Verification')
      .setDescription(vs.embedDescription || 'Click the button below to verify!')
      .setColor(parseInt(vs.embedColor?.replace('#', '') || '00d26a', 16))
      .setTimestamp();

    const button = new ButtonBuilder()
      .setCustomId('verify_button')
      .setLabel('✅ Verify Me')
      .setStyle(ButtonStyle.Success);

    const row = new ActionRowBuilder<ButtonBuilder>().addComponents(button);

    await (channel as any).send({ embeds: [embed], components: [row] });
    addLog(`Verification embed sent to #${(channel as any).name}`, 'info');
    res.json({ message: 'Verification embed posted successfully!' });
  } catch (err: any) {
    addLog(`Failed to send verification embed: ${err.message}`, 'error');
    res.status(500).json({ error: `Failed to send verification embed: ${err.message}` });
  }
});

// ----------------------------------------------------
// BUTTON ROLE PANELS SYSTEM ROUTES
// ----------------------------------------------------
router.get('/settings/button-panels', (req: Request, res: Response) => {
  const db = getDb();
  res.json(db.buttonRolePanels || []);
});

router.post('/settings/button-panels', (req: Request, res: Response) => {
  const { panels } = req.body;
  if (!Array.isArray(panels)) {
    return res.status(400).json({ error: 'Invalid panels data' });
  }
  const db = getDb();
  db.buttonRolePanels = panels;
  saveDb(db);
  res.json({ message: 'Button panels saved successfully', settings: db });
});

router.post('/button-panels/send', async (req: Request, res: Response) => {
  const { id, name, channelId, embedTitle, embedDescription, embedColor, buttons } = req.body;
  if (!channelId || !buttons || !Array.isArray(buttons) || buttons.length === 0) {
    return res.status(400).json({ error: 'Channel and at least one button are required' });
  }

  const guild = getGuild((req as any).guildId);
  if (!guild) return res.status(404).json({ error: 'Guild not connected' });

  try {
    const channel = await guild.channels.fetch(channelId);
    if (!channel || !channel.isTextBased()) {
      return res.status(404).json({ error: 'Target channel not found or not text-based' });
    }

    const embed = new EmbedBuilder()
      .setTitle(embedTitle || '🎭 Self-Assign Roles')
      .setDescription(embedDescription || 'Click the buttons below to assign/remove roles!')
      .setColor(parseInt(embedColor?.replace('#', '') || '1687ff', 16))
      .setTimestamp();

    const rows: ActionRowBuilder<ButtonBuilder>[] = [];
    let currentRow = new ActionRowBuilder<ButtonBuilder>();

    for (let i = 0; i < buttons.length; i++) {
      if (i > 0 && i % 5 === 0) {
        rows.push(currentRow);
        currentRow = new ActionRowBuilder<ButtonBuilder>();
      }

      const btn = buttons[i];
      const buttonStyleMap = {
        Primary: ButtonStyle.Primary,
        Secondary: ButtonStyle.Secondary,
        Success: ButtonStyle.Success,
        Danger: ButtonStyle.Danger
      };
      
      const style = buttonStyleMap[btn.style as keyof typeof buttonStyleMap] || ButtonStyle.Primary;

      const button = new ButtonBuilder()
        .setCustomId(`btnrole:${btn.roleId}`)
        .setLabel(btn.label)
        .setStyle(style);

      if (btn.emoji) {
        button.setEmoji(btn.emoji);
      }

      currentRow.addComponents(button);
    }

    if (currentRow.components.length > 0) {
      rows.push(currentRow);
    }

    await (channel as any).send({ embeds: [embed], components: rows });
    addLog(`Sent button roles panel "${name}" to #${(channel as any).name}`, 'info');

    // Save panel setup in DB
    const db = getDb();
    if (!db.buttonRolePanels) db.buttonRolePanels = [];
    const idx = db.buttonRolePanels.findIndex(p => p.id === id);
    const newPanel = { id, name, channelId, embedTitle, embedDescription, embedColor, buttons };
    
    if (idx > -1) {
      db.buttonRolePanels[idx] = newPanel;
    } else {
      db.buttonRolePanels.push(newPanel);
    }
    
    saveDb(db);
    res.json({ message: 'Button roles panel sent successfully!', settings: db });
  } catch (err: any) {
    addLog(`Failed to send button roles panel: ${err.message}`, 'error');
    res.status(500).json({ error: `Failed to send button roles panel: ${err.message}` });
  }
});

// ----------------------------------------------------
// CHANNEL VISIBILITY/PERMISSION ROUTES
// ----------------------------------------------------
router.get('/guild/channels/:channelId/permissions', async (req: Request, res: Response) => {
  const guild = getGuild((req as any).guildId);
  if (!guild) return res.status(404).json({ error: 'Guild not connected' });

  const { channelId } = req.params;
  try {
    const channel = await guild.channels.fetch(channelId);
    if (!channel) return res.status(404).json({ error: 'Channel not found' });

    const chan = channel as any;
    if (!chan.permissionOverwrites) {
      return res.status(400).json({ error: 'This channel type does not support permission overwrites' });
    }

    const overwrites = chan.permissionOverwrites.cache;
    const everyoneOverwrite = overwrites.get(guild.id);
    const isPrivate = everyoneOverwrite ? everyoneOverwrite.deny.has(PermissionsBitField.Flags.ViewChannel) : false;

    const allowedRoles: string[] = [];
    for (const [id, overwrite] of overwrites) {
      if (overwrite.type === 0 && id !== guild.id) {
        if (overwrite.allow.has(PermissionsBitField.Flags.ViewChannel)) {
          allowedRoles.push(id);
        }
      }
    }

    res.json({ channelId, isPrivate, allowedRoles });
  } catch (err: any) {
    addLog(`Failed to fetch channel permissions: ${err.message}`, 'error');
    res.status(500).json({ error: `Failed to fetch permissions: ${err.message}` });
  }
});

router.post('/guild/channels/:channelId/permissions', async (req: Request, res: Response) => {
  const guild = getGuild((req as any).guildId);
  if (!guild) return res.status(404).json({ error: 'Guild not connected' });

  const { channelId } = req.params;
  const { isPrivate, allowedRoles } = req.body;

  if (typeof isPrivate !== 'boolean' || !Array.isArray(allowedRoles)) {
    return res.status(400).json({ error: 'Invalid permissions body' });
  }

  try {
    const channel = await guild.channels.fetch(channelId);
    if (!channel) return res.status(404).json({ error: 'Channel not found' });

    const chan = channel as any;
    if (!chan.permissionOverwrites) {
      return res.status(400).json({ error: 'This channel type does not support permission overwrites' });
    }

    // 1. Toggle @everyone
    if (isPrivate) {
      await chan.permissionOverwrites.edit(guild.id, {
        ViewChannel: false
      });
    } else {
      await chan.permissionOverwrites.edit(guild.id, {
        ViewChannel: null
      });
    }

    const overwrites = chan.permissionOverwrites.cache;

    // 2. Allow selected roles
    for (const roleId of allowedRoles) {
      await chan.permissionOverwrites.edit(roleId, {
        ViewChannel: true
      });
    }

    // 3. Reset roles no longer explicitly allowed
    for (const [id, overwrite] of overwrites) {
      if (overwrite.type === 0 && id !== guild.id) {
        if (!allowedRoles.includes(id) && overwrite.allow.has(PermissionsBitField.Flags.ViewChannel)) {
          await chan.permissionOverwrites.edit(id, {
            ViewChannel: null
          });
        }
      }
    }

    addLog(`Updated permissions for #${chan.name}: private=${isPrivate}, allowedRoles=${allowedRoles.length}`, 'info');
    res.json({ message: 'Permissions updated successfully!' });
  } catch (err: any) {
    addLog(`Failed to update channel permissions: ${err.message}`, 'error');
    res.status(500).json({ error: `Failed to update permissions: ${err.message}` });
  }
});

export default router;
