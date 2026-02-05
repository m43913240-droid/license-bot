// ==================== تحميل المتغيرات ====================
require('dotenv').config();

const {
    Client,
    GatewayIntentBits,
    Collection,
    REST,
    Routes,
    Partials
} = require('discord.js');
const config = require('./config');
const Database = require('./database/database');
const { startLicenseChecker } = require('./utils/notifications');
const chalk = require('chalk');
const path = require('path');
const fs = require('fs');

// ==================== تشغيل لوحة التحكم ====================
require('./dashboard/server');

// ==================== إنشاء الكلاينت ====================
const client = new Client({
    intents: [
        GatewayIntentBits.Guilds,
        GatewayIntentBits.GuildMessages,
        GatewayIntentBits.MessageContent,
        GatewayIntentBits.GuildMembers,
        GatewayIntentBits.DirectMessages
    ],
    partials: [Partials.Channel, Partials.Message]
});

client.commands = new Collection();
client.db = new Database();

// ==================== تحميل الأوامر ====================
const commands = [];
const commandsPath = path.join(__dirname, 'commands');
const commandFiles = fs.readdirSync(commandsPath).filter(file => file.endsWith('.js'));

for (const file of commandFiles) {
    const filePath = path.join(commandsPath, file);
    const command = require(filePath);
    if ('data' in command && 'execute' in command) {
        client.commands.set(command.data.name, command);
        commands.push(command.data.toJSON());
        console.log(chalk.green(`✅ تم تحميل الأمر: ${command.data.name}`));
    }
}

// ==================== تسجيل الأوامر ====================
const rest = new REST().setToken(config.bot.token);

(async () => {
    try {
        console.log(chalk.yellow('🔄 جاري تحديث الأوامر...'));
        await rest.put(
            Routes.applicationCommands(config.bot.clientId),
            { body: commands },
        );
        console.log(chalk.green('✅ تم تحديث الأوامر بنجاح!'));
    } catch (error) {
        console.error(chalk.red('❌ خطأ في تسجيل الأوامر:'), error);
    }
})();

// ==================== الأحداث ====================
client.once('ready', () => {
    console.log(chalk.cyan(`
╔══════════════════════════════════════════════════════════╗
║                                                          ║
║   ███████╗███╗   ██╗ ██████╗██████╗ ██╗   ██╗██████╗     ║
║   ██╔════╝████╗  ██║██╔════╝██╔══██╗╚██╗ ██╔╝██╔══██╗    ║
║   █████╗  ██╔██╗ ██║██║     ██████╔╝ ╚████╔╝ ██████╔╝    ║
║   ██╔══╝  ██║╚██╗██║██║     ██╔══██╗  ╚██╔╝  ██╔═══╝     ║
║   ███████╗██║ ╚████║╚██████╗██║  ██║   ██║   ██║         ║
║   ╚══════╝╚═╝  ╚═══╝ ╚═════╝╚═╝  ╚═╝   ╚═╝   ╚═╝         ║
║                                                          ║
║   🤖 البوت: ${client.user.tag.padEnd(41)}║
║   📊 السيرفرات: ${String(client.guilds.cache.size).padEnd(38)}║
║   👥 المستخدمين: ${String(client.users.cache.size).padEnd(37)}║
║   🌐 الموقع: ${config.dashboard.url.padEnd(40)}║
║   🔐 Encryption Bot v2.0                                 ║
║                                                          ║
╚══════════════════════════════════════════════════════════╝
    `));

    // بدء فحص التراخيص
    startLicenseChecker(client);
});

// ==================== معالجة التفاعلات ====================
client.on('interactionCreate', async (interaction) => {
    // التحقق من الصلاحيات
    const hasPermission = checkPermissions(interaction.user.id, interaction.member);
    
    if (!hasPermission) {
        return interaction.reply({
            content: '❌ ليس لديك صلاحية استخدام هذا البوت!',
            ephemeral: true
        });
    }

    // معالجة الأوامر
    if (interaction.isChatInputCommand()) {
        const command = client.commands.get(interaction.commandName);
        if (!command) return;

        try {
            await command.execute(interaction, client);
        } catch (error) {
            console.error(error);
            const reply = {
                content: '❌ حدث خطأ أثناء تنفيذ الأمر!',
                ephemeral: true
            };
            if (interaction.replied || interaction.deferred) {
                await interaction.followUp(reply);
            } else {
                await interaction.reply(reply);
            }
        }
    }

    // معالجة القوائم
    if (interaction.isStringSelectMenu()) {
        const menuHandler = require('./handlers/menuHandler');
        await menuHandler.handle(interaction, client);
    }

    // معالجة الأزرار
    if (interaction.isButton()) {
        const menuHandler = require('./handlers/menuHandler');
        await menuHandler.handleButton(interaction, client);
    }

    // معالجة النوافذ المنبثقة
    if (interaction.isModalSubmit()) {
        const menuHandler = require('./handlers/menuHandler');
        await menuHandler.handleModal(interaction, client);
    }
});

// ==================== دالة التحقق من الصلاحيات ====================
function checkPermissions(userId, member) {
    // المالك دائماً له صلاحية
    if (userId === config.permissions.ownerId) return true;
    
    // التحقق من المستخدمين المسموح لهم
    if (config.permissions.allowedUsers.includes(userId)) return true;
    
    // التحقق من الرتبة
    if (member && member.roles.cache.has(config.permissions.adminRoleId)) return true;
    
    return false;
}

// ==================== تشغيل البوت ====================
client.login(config.bot.token);

module.exports = client;