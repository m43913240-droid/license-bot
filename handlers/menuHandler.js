const {
    EmbedBuilder,
    ActionRowBuilder,
    StringSelectMenuBuilder,
    ButtonBuilder,
    ButtonStyle,
    ChannelType,
    PermissionFlagsBits,
    AttachmentBuilder,
    ModalBuilder,
    TextInputBuilder,
    TextInputStyle
} = require('discord.js');
const config = require('../config');
const encryptionHandler = require('./encryptionHandler');
const axios = require('axios');

const userSessions = new Map();

module.exports = {

    async handleButton(interaction, client) {
        const { customId } = interaction;

        switch (customId) {
            case 'encrypt_lua':
                await this.createTicket(interaction, client, 'lua');
                break;

            case 'encrypt_js':
                await this.createTicket(interaction, client, 'javascript');
                break;

            case 'license_system':
                await interaction.reply({
                    embeds: [
                        new EmbedBuilder()
                            .setColor(config.colors.primary)
                            .setTitle('🔑 نظام الترخيص')
                            .setDescription(`
**نظام الترخيص متاح عبر لوحة التحكم فقط**

🌐 **رابط لوحة التحكم:**
${config.dashboard.url}

**الميزات المتاحة:**
> 🆕 إنشاء رخصة جديدة
> 🔍 التحقق من رخصة
> ⏰ تمديد رخصة
> ❌ إلغاء رخصة
> 📋 عرض جميع الرخص
                            `)
                            .setFooter({ text: config.store.footer })
                            .setTimestamp()
                    ],
                    ephemeral: true
                });
                break;

            case 'start_encryption':
                await this.showInfoModal(interaction);
                break;

            case 'close_ticket':
                await this.closeTicket(interaction);
                break;
        }
    },

    async createTicket(interaction, client, type) {
        await interaction.deferReply({ ephemeral: true });

        const guild = interaction.guild;
        const user = interaction.user;

        const ticketName = `${type}-${user.username}-${Date.now().toString().slice(-4)}`;

        const ticketChannel = await guild.channels.create({
            name: ticketName,
            type: ChannelType.GuildText,
            permissionOverwrites: [
                {
                    id: guild.id,
                    deny: [PermissionFlagsBits.ViewChannel],
                },
                {
                    id: user.id,
                    allow: [
                        PermissionFlagsBits.ViewChannel,
                        PermissionFlagsBits.SendMessages,
                        PermissionFlagsBits.AttachFiles,
                        PermissionFlagsBits.ReadMessageHistory
                    ],
                },
                {
                    id: config.permissions.adminRoleId,
                    allow: [
                        PermissionFlagsBits.ViewChannel,
                        PermissionFlagsBits.SendMessages,
                        PermissionFlagsBits.ManageChannels
                    ],
                },
            ],
        });

        userSessions.set(user.id, {
            type: type,
            channelId: ticketChannel.id,
            step: 'waiting'
        });

        const langName = type === 'lua' ? 'Lua 🟡' : 'JavaScript 🟢';
        
        const embed = new EmbedBuilder()
            .setColor(config.colors.primary)
            .setTitle(`تشفير ${langName}`)
            .setDescription(`
مرحباً ${user}

تم فتح تذكرة تشفير ${langName}

**الخطوات:**
> 1️⃣ اضغط على **بدء التشفير**
> 2️⃣ أدخل معلومات السكربت
> 3️⃣ اختر مستوى التشفير
> 4️⃣ أرسل الملف المطلوب
> 5️⃣ استلم الملف المشفر
            `)
            .setFooter({ text: config.store.footer })
            .setTimestamp();

        const buttons = new ActionRowBuilder().addComponents(
            new ButtonBuilder()
                .setCustomId('start_encryption')
                .setLabel('بدء التشفير')
                .setEmoji('🚀')
                .setStyle(ButtonStyle.Success),
            new ButtonBuilder()
                .setCustomId('close_ticket')
                .setLabel('إغلاق التذكرة')
                .setEmoji('🔒')
                .setStyle(ButtonStyle.Danger)
        );

        await ticketChannel.send({
            content: `${user}`,
            embeds: [embed],
            components: [buttons]
        });

        await interaction.editReply({
            content: `✅ تم إنشاء التذكرة! ${ticketChannel}`,
        });
    },

    async showInfoModal(interaction) {
        const modal = new ModalBuilder()
            .setCustomId('encryption_info_modal')
            .setTitle('معلومات السكربت');

        const programmerInput = new TextInputBuilder()
            .setCustomId('programmer_name')
            .setLabel('اسم المبرمج')
            .setPlaceholder('مثال: أحمد')
            .setStyle(TextInputStyle.Short)
            .setRequired(true)
            .setMaxLength(50);

        const serverNameInput = new TextInputBuilder()
            .setCustomId('server_name')
            .setLabel('اسم السيرفر')
            .setPlaceholder('مثال: سيرفر الأساطير')
            .setStyle(TextInputStyle.Short)
            .setRequired(true)
            .setMaxLength(50);

        const serverLinkInput = new TextInputBuilder()
            .setCustomId('server_link')
            .setLabel('رابط الديسكورد')
            .setPlaceholder('مثال: https://discord.gg/xxxxx')
            .setStyle(TextInputStyle.Short)
            .setRequired(true)
            .setMaxLength(100);

        modal.addComponents(
            new ActionRowBuilder().addComponents(programmerInput),
            new ActionRowBuilder().addComponents(serverNameInput),
            new ActionRowBuilder().addComponents(serverLinkInput)
        );

        await interaction.showModal(modal);
    },

    async handleModal(interaction, client) {
        const { customId } = interaction;

        if (customId === 'encryption_info_modal') {
            const session = userSessions.get(interaction.user.id) || {};
            
            session.programmerName = interaction.fields.getTextInputValue('programmer_name');
            session.serverName = interaction.fields.getTextInputValue('server_name');
            session.serverLink = interaction.fields.getTextInputValue('server_link');
            userSessions.set(interaction.user.id, session);

            const embed = new EmbedBuilder()
                .setColor(config.colors.info)
                .setTitle('📊 اختر مستوى التشفير')
                .setDescription(`
**✅ تم حفظ المعلومات:**
> 👨‍💻 المبرمج: \`${session.programmerName}\`
> 🖥️ السيرفر: \`${session.serverName}\`
> 🔗 الرابط: \`${session.serverLink}\`

**اختر مستوى التشفير:**
                `);

            const selectMenu = new StringSelectMenuBuilder()
                .setCustomId('encryption_level')
                .setPlaceholder('اختر مستوى التشفير...')
                .addOptions([
                    { label: 'خفيف', description: 'تشفير سريع', value: 'light', emoji: '🟢' },
                    { label: 'متوسط', description: 'تشفير متوازن', value: 'medium', emoji: '🟡' },
                    { label: 'قوي', description: 'تشفير قوي جداً', value: 'strong', emoji: '🔴' },
                    { label: 'خارق', description: 'أقوى تشفير', value: 'extreme', emoji: '⚫' }
                ]);

            await interaction.reply({
                embeds: [embed],
                components: [new ActionRowBuilder().addComponents(selectMenu)]
            });
        }
    },

    async handle(interaction, client) {
        const { customId, values } = interaction;

        if (customId === 'encryption_level') {
            await this.handleLevelSelect(interaction, values[0], client);
        }
    },

    async handleLevelSelect(interaction, level, client) {
        const session = userSessions.get(interaction.user.id);
        
        if (!session) {
            return interaction.reply({ content: '❌ لم يتم العثور على جلسة!', ephemeral: true });
        }

        session.level = level;
        session.step = 'awaiting_file';
        userSessions.set(interaction.user.id, session);

        const levelNames = { light: 'خفيف 🟢', medium: 'متوسط 🟡', strong: 'قوي 🔴', extreme: 'خارق ⚫' };

        const embed = new EmbedBuilder()
            .setColor(config.colors.success)
            .setTitle('📁 أرسل الملف')
            .setDescription(`
✅ **تم حفظ الإعدادات:**
> 📊 المستوى: \`${levelNames[level]}\`

**الآن أرسل الملف المطلوب تشفيره**
> ⏱️ لديك **60 ثانية**
> 📄 الامتداد: \`${session.type === 'lua' ? '.lua' : '.js'}\`
            `);

        await interaction.update({ embeds: [embed], components: [] });
        this.awaitEncryptionFile(interaction, client, session);
    },

    async awaitEncryptionFile(interaction, client, session) {
        const channel = interaction.channel;
        const userId = interaction.user.id;
        const filter = m => m.author.id === userId && m.attachments.size > 0;

        const collector = channel.createMessageCollector({ filter, time: 60000, max: 1 });

        collector.on('collect', async (message) => {
            const attachment = message.attachments.first();
            const validExt = session.type === 'lua' ? '.lua' : '.js';

            if (!attachment.name.endsWith(validExt)) {
                await channel.send({
                    embeds: [new EmbedBuilder().setColor(config.colors.error).setDescription(`❌ الملف يجب أن يكون بامتداد \`${validExt}\``)]
                });
                return;
            }

            await message.react('✅');
            const waitMsg = await channel.send({
                embeds: [new EmbedBuilder().setColor(config.colors.warning).setTitle('⏳ جاري التشفير...')]
            });

            try {
                const result = await encryptionHandler.encryptFile(
                    attachment.url, attachment.name, session.type, session.level,
                    { programmerName: session.programmerName, serverName: session.serverName, serverLink: session.serverLink }
                );

                const encryptedFile = new AttachmentBuilder(Buffer.from(result.code), { name: `encrypted_${attachment.name}` });
                await waitMsg.delete();

                await channel.send({
                    embeds: [
                        new EmbedBuilder()
                            .setColor(config.colors.success)
                            .setTitle('✅ تم التشفير بنجاح!')
                            .setDescription(`
> 📁 الملف: \`${attachment.name}\`
> 📊 المستوى: \`${session.level}\`
> 👨‍💻 المبرمج: \`${session.programmerName}\`
> 🖥️ السيرفر: \`${session.serverName}\`
                            `)
                            .setFooter({ text: config.store.footer })
                    ],
                    files: [encryptedFile]
                });

                client.db.logEncryption({ userId, fileName: attachment.name, language: session.type, hasLicense: false, licenseKey: null });
            } catch (error) {
                console.error('Encryption error:', error);
                await waitMsg.delete();
                await channel.send({
                    embeds: [new EmbedBuilder().setColor(config.colors.error).setTitle('❌ فشل التشفير').setDescription(`\`\`\`${error.message}\`\`\``)]
                });
            }

            userSessions.delete(userId);
        });

        collector.on('end', (collected, reason) => {
            if (reason === 'time' && collected.size === 0) {
                channel.send({ embeds: [new EmbedBuilder().setColor(config.colors.error).setDescription('❌ انتهى الوقت!')] });
                userSessions.delete(userId);
            }
        });
    },

    async closeTicket(interaction) {
        await interaction.reply({
            embeds: [new EmbedBuilder().setColor(config.colors.warning).setDescription('⏳ سيتم إغلاق التذكرة خلال 5 ثواني...')]
        });
        setTimeout(async () => {
            try { await interaction.channel.delete(); } catch (e) { console.error(e); }
        }, 5000);
    }
};