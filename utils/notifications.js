const cron = require('node-cron');
const config = require('../config');
const { EmbedBuilder } = require('discord.js');

module.exports = {
    startLicenseChecker(client) {
        // فحص كل يوم الساعة 9 صباحاً
        cron.schedule('0 9 * * *', async () => {
            console.log('🔍 Checking expiring licenses...');
            
            const expiringLicenses = client.db.getExpiringLicenses(config.notifications.reminderDays);
            
            for (const license of expiringLicenses) {
                try {
                    const user = await client.users.fetch(license.userId);
                    
                    const embed = new EmbedBuilder()
                        .setColor(config.colors.warning)
                        .setTitle('⚠️ تنبيه: اشتراكك على وشك الانتهاء!')
                        .setDescription(`
مرحباً ${user.username}،

رخصتك ستنتهي قريباً!

**📋 تفاصيل الرخصة:**
> 🔑 المفتاح: \`${license.key}\`
> 📁 الملف: \`${license.fileName}\`
> ⏰ تاريخ الانتهاء: \`${license.expiresAt}\`
> ⏳ المتبقي: \`${this.getRemainingDays(license.expiresAt)} أيام\`

**🔄 لتجديد الاشتراك:**
> افتح تذكرة في قناة الدعم أو تواصل مع الإدارة
                        `)
                        .setFooter({ text: config.store.footer })
                        .setTimestamp();

                    await user.send({ embeds: [embed] }).catch(() => {
                        console.log(`Could not send DM to ${user.tag}`);
                    });

                } catch (error) {
                    console.error(`Error notifying user ${license.userId}:`, error);
                }
            }
        });

        // فحص التراخيص المنتهية كل ساعة
        cron.schedule('0 * * * *', async () => {
            const expired = client.db.db.prepare(`
                SELECT * FROM licenses 
                WHERE isActive = 1 
                AND expiresAt IS NOT NULL 
                AND expiresAt <= datetime('now')
            `).all();

            for (const license of expired) {
                client.db.revokeLicense(license.key);
                console.log(`🔴 License expired: ${license.key}`);
            }
        });

        console.log('✅ License checker started');
    },

    getRemainingDays(expiresAt) {
        const now = new Date();
        const expiry = new Date(expiresAt);
        const diff = expiry - now;
        return Math.ceil(diff / (1000 * 60 * 60 * 24));
    }
};