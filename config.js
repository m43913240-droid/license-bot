module.exports = {
    bot: {
        token: process.env.BOT_TOKEN || "YOUR_BOT_TOKEN",
        clientId: process.env.CLIENT_ID || "1467627561264877844",
    },

    oauth: {
        clientId: process.env.CLIENT_ID || "1467627561264877844",
        clientSecret: process.env.CLIENT_SECRET || "ldFx7kCFl63SjTqIWyigYcIRrwggq0kd",
        redirectUri: process.env.REDIRECT_URI || "http://localhost:3000/auth/discord/callback"
    },

    permissions: {
        ownerId: "1417450379867586702",
        adminRoleId: "1448764714799726622",
        allowedUsers: []
    },

    license: {
        prefix: "BOTFY",
        keyLength: 16,
        apiUrl: process.env.API_URL || "http://localhost:3000/api/verify",
    },

    store: {
        name: "متجري",
        watermark: "محمي بواسطة متجري",
        footer: "2024 متجري - جميع الحقوق محفوظة"
    },

    dashboard: {
        port: process.env.PORT || 3000,
        secret: process.env.SESSION_SECRET || "سر_قوي_جداً_234567890",
        url: process.env.DASHBOARD_URL || "http://localhost:3000"
    },

    notifications: {
        reminderDays: 3,
        ticketChannelId: "1454843285335048285",
        logsChannelId: "1465182242241249383"
    },

    colors: {
        primary: 0x5865F2,
        success: 0x57F287,
        warning: 0xFEE75C,
        error: 0xED4245,
        info: 0x5865F2
    },

    encryption: {
        javascript: {
            compact: true,
            controlFlowFlattening: true,
            controlFlowFlatteningThreshold: 1,
            deadCodeInjection: true,
            deadCodeInjectionThreshold: 1,
            debugProtection: true,
            debugProtectionInterval: 4000,
            disableConsoleOutput: true,
            identifierNamesGenerator: "hexadecimal",
            log: false,
            numbersToExpressions: true,
            renameGlobals: true,
            selfDefending: true,
            simplify: true,
            splitStrings: true,
            splitStringsChunkLength: 5,
            stringArray: true,
            stringArrayCallsTransform: true,
            stringArrayEncoding: ["rc4"],
            stringArrayIndexShift: true,
            stringArrayRotate: true,
            stringArrayShuffle: true,
            stringArrayWrappersCount: 5,
            stringArrayWrappersChainedCalls: true,
            stringArrayWrappersParametersMaxCount: 5,
            stringArrayWrappersType: "function",
            stringArrayThreshold: 1,
            transformObjectKeys: true,
            unicodeEscapeSequence: true
        },
        lua: {
            encryptStrings: true,
            encryptNumbers: true,
            addAntiTamper: true,
            addVMCheck: true,
            obfuscateFlow: true
        },
        python: {
            encryptStrings: true,
            addAntiDebug: true,
            obfuscateNames: true,
            compressCode: true
        }
    }
};