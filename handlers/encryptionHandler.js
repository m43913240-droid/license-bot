const config = require('../config');
const axios = require('axios');
const { v4: uuidv4 } = require('uuid');

let jsObfuscator, luaObfuscator;

try {
    jsObfuscator = require('./jsObfuscator');
} catch (e) {
    jsObfuscator = { obfuscate: async (code, level) => code };
}

try {
    luaObfuscator = require('../obfuscators/luaObfuscator');
} catch (e) {
    luaObfuscator = { obfuscate: async (code, level) => code };
}

module.exports = {

    async encryptFile(url, fileName, language, level, info) {
        const code = await this.downloadFile(url);
        
        // الهيدر مع معلومات المبرمج
        const header = this.getHeader(language, info);
        
        let encryptedCode;
        
        if (language === 'javascript') {
            encryptedCode = await jsObfuscator.obfuscate(code, level);
        } else if (language === 'lua') {
            encryptedCode = await luaObfuscator.obfuscate(code, level);
        }

        return {
            code: header + encryptedCode,
            fileName: `encrypted_${fileName}`
        };
    },

    async downloadFile(url) {
        const response = await axios.get(url, { responseType: 'text' });
        return response.data;
    },

    // الهيدر مع المعلومات
    getHeader(language, info) {
        const comment = {
            javascript: '//',
            lua: '--'
        };

        const c = comment[language];
        const date = new Date().toISOString().split('T')[0];
        const time = new Date().toLocaleTimeString('ar-SA');
        
        return `${c} ╔════════════════════════════════════════════════════════╗
${c} ║                                                        ║
${c} ║   ${config.store.name.padEnd(50)} ║
${c} ║                                                        ║
${c} ╠════════════════════════════════════════════════════════╣
${c} ║                                                        ║
${c} ║   👨‍💻 المبرمج: ${(info.programmerName || 'غير محدد').padEnd(38)} ║
${c} ║   🖥️ السيرفر: ${(info.serverName || 'غير محدد').padEnd(38)} ║
${c} ║   🔗 الرابط: ${(info.serverLink || 'غير محدد').padEnd(39)} ║
${c} ║                                                        ║
${c} ╠════════════════════════════════════════════════════════╣
${c} ║                                                        ║
${c} ║   📅 التاريخ: ${date.padEnd(40)} ║
${c} ║   ⏰ الوقت: ${time.padEnd(42)} ║
${c} ║                                                        ║
${c} ║   🔐 محمي ومشفر - لا تحاول التعديل                      ║
${c} ║                                                        ║
${c} ╚════════════════════════════════════════════════════════╝

`;
    },

    generateLicenseKey() {
        const prefix = config.license.prefix;
        const segments = [];
        
        for (let i = 0; i < 4; i++) {
            segments.push(uuidv4().substring(0, 4).toUpperCase());
        }

        return `${prefix}-${segments.join('-')}`;
    }
};