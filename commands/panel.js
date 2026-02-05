const {
    SlashCommandBuilder,
    EmbedBuilder,
    ActionRowBuilder,
    ButtonBuilder,
    ButtonStyle
} = require('discord.js');
const config = require('../config');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('panel')
        .setDescription('لوحة التحكم الرئيسية'),

    async execute(interaction, client) {
        const embed = new EmbedBuilder()
            .setColor(config.colors.primary)
            .setTitle('🔐 نظام التشفير والترخيص')
            .setDescription(`
مرحباً بك في **${config.store.name}**

اختر الخدمة المطلوبة من الأزرار أدناه:

> 🟡 **تشفير Lua** - تشفير ملفات لوا
> 🟢 **تشفير JavaScript** - تشفير ملفات جافاسكربت  
> 🔑 **ترخيص** - إنشاء وإدارة التراخيص
            `)
            .setThumbnail(interaction.guild.iconURL({ dynamic: true }))
            .setFooter({ 
                text: config.store.footer,
                iconURL: client.user.displayAvatarURL()
            })
            .setTimestamp();

        const buttons = new ActionRowBuilder()
            .addComponents(
                new ButtonBuilder()
                    .setCustomId('encrypt_lua')
                    .setLabel('تشفير Lua')
                    .setEmoji('🟡')
                    .setStyle(ButtonStyle.Primary),
                new ButtonBuilder()
                    .setCustomId('encrypt_js')
                    .setLabel('تشفير JavaScript')
                    .setEmoji('🟢')
                    .setStyle(ButtonStyle.Success),
                new ButtonBuilder()
                    .setCustomId('license_system')
                    .setLabel('ترخيص')
                    .setEmoji('🔑')
                    .setStyle(ButtonStyle.Secondary)
            );

        await interaction.reply({
            embeds: [embed],
            components: [buttons]
        });
    }
};