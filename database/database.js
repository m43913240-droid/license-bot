const Database = require('better-sqlite3');
const path = require('path');

class LicenseDatabase {
    constructor() {
        this.db = new Database(path.join(__dirname, 'licenses.db'));
        this.init();
    }

    init() {
        this.db.exec(`
            CREATE TABLE IF NOT EXISTS users (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                oderId TEXT UNIQUE,
                username TEXT,
                avatarUrl TEXT,
                isAdmin INTEGER DEFAULT 0,
                createdAt TEXT
            )
        `);

        this.db.exec(`
            CREATE TABLE IF NOT EXISTS licenses (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                key TEXT UNIQUE NOT NULL,
                oderId TEXT,
                clientName TEXT,
                productName TEXT,
                serverId TEXT,
                duration INTEGER,
                createdAt TEXT NOT NULL,
                expiresAt TEXT,
                isActive INTEGER DEFAULT 1
            )
        `);

        this.db.exec(`
            CREATE TABLE IF NOT EXISTS encryptions (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                oderId TEXT,
                fileName TEXT NOT NULL,
                language TEXT NOT NULL,
                hasLicense INTEGER DEFAULT 0,
                licenseKey TEXT,
                createdAt TEXT DEFAULT CURRENT_TIMESTAMP
            )
        `);

        console.log('✅ Database initialized');
    }

    logEncryption(data) {
        try {
            this.db.prepare(`INSERT INTO encryptions (oderId, fileName, language, hasLicense, licenseKey) VALUES (?, ?, ?, ?, ?)`).run(
                data.oderId, data.fileName, data.language, data.hasLicense ? 1 : 0, data.licenseKey
            );
        } catch (e) {}
    }

    getStatistics() {
        try {
            return {
                totalEncryptions: this.db.prepare(`SELECT COUNT(*) as c FROM encryptions`).get().c,
                activeLicenses: this.db.prepare(`SELECT COUNT(*) as c FROM licenses WHERE isActive = 1`).get().c,
                expiredLicenses: this.db.prepare(`SELECT COUNT(*) as c FROM licenses WHERE expiresAt IS NOT NULL AND expiresAt <= datetime('now')`).get().c,
                luaCount: this.db.prepare(`SELECT COUNT(*) as c FROM encryptions WHERE language = 'lua'`).get().c,
                jsCount: this.db.prepare(`SELECT COUNT(*) as c FROM encryptions WHERE language = 'javascript'`).get().c
            };
        } catch (e) {
            return { totalEncryptions: 0, activeLicenses: 0, expiredLicenses: 0, luaCount: 0, jsCount: 0 };
        }
    }

    getActiveLicenses() {
        try {
            return this.db.prepare(`SELECT * FROM licenses WHERE isActive = 1 ORDER BY createdAt DESC`).all();
        } catch (e) {
            return [];
        }
    }
}

module.exports = LicenseDatabase;