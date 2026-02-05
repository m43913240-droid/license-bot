const express = require('express');
const path = require('path');
const session = require('express-session');
const axios = require('axios');
const config = require('../config');
const { v4: uuidv4 } = require('uuid');

const app = express();

// ==================== قاعدة البيانات ====================
let db;
try {
    const Database = require('../database/database');
    db = new Database();
    console.log('✅ تم الاتصال بقاعدة البيانات');
} catch (e) {
    console.log('❌ خطأ في قاعدة البيانات:', e.message);
}

// ==================== الإعدادات الأساسية ====================
app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(express.static(path.join(__dirname, 'public')));
app.set('view engine', 'ejs');
app.set('views', path.join(__dirname, 'views'));

// ✅ مهم للاستضافة السحابية
app.set('trust proxy', 1);

// ==================== إعدادات الجلسات ====================
app.use(session({
    secret: config.dashboard.secret || 'secret123',
    resave: false,
    saveUninitialized: false,
    cookie: { 
        maxAge: 7 * 24 * 60 * 60 * 1000,
        secure: process.env.NODE_ENV === 'production',
        httpOnly: true,
        sameSite: 'lax'
    }
}));

// ==================== حماية إضافية ====================
app.use((req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('X-Frame-Options', 'DENY');
    res.setHeader('X-XSS-Protection', '1; mode=block');
    next();
});

// ==================== التحقق من تسجيل الدخول ====================
function requireLogin(req, res, next) {
    if (req.session && req.session.user) {
        next();
    } else {
        res.redirect('/login');
    }
}

// ==================== صفحة تسجيل الدخول ====================
app.get('/login', (req, res) => {
    if (req.session && req.session.user) {
        return res.redirect('/');
    }
    
    const authUrl = `https://discord.com/api/oauth2/authorize?client_id=${config.oauth.clientId}&redirect_uri=${encodeURIComponent(config.oauth.redirectUri)}&response_type=code&scope=identify`;
    
    res.render('login', { authUrl, config });
});

// ==================== معالجة تسجيل الدخول من Discord ====================
app.get('/auth/discord/callback', async (req, res) => {
    const { code } = req.query;
    
    if (!code) {
        console.log('❌ لم يتم استلام الكود');
        return res.redirect('/login');
    }

    try {
        console.log('🔄 جاري الحصول على التوكن...');
        
        const tokenResponse = await axios.post('https://discord.com/api/oauth2/token', 
            new URLSearchParams({
                client_id: config.oauth.clientId,
                client_secret: config.oauth.clientSecret,
                grant_type: 'authorization_code',
                code: code,
                redirect_uri: config.oauth.redirectUri
            }), {
                headers: { 'Content-Type': 'application/x-www-form-urlencoded' }
            }
        );

        const accessToken = tokenResponse.data.access_token;
        console.log('✅ تم الحصول على التوكن');

        const userResponse = await axios.get('https://discord.com/api/users/@me', {
            headers: { Authorization: `Bearer ${accessToken}` }
        });

        const discordUser = userResponse.data;
        console.log('✅ المستخدم:', discordUser.username);

        let user = null;
        try {
            user = db.db.prepare('SELECT * FROM users WHERE oderId = ?').get(discordUser.id);
        } catch (e) {
            console.log('المستخدم غير موجود في قاعدة البيانات');
        }

        if (!user) {
            console.log('🆕 إنشاء مستخدم جديد...');
            const isAdmin = discordUser.id === config.permissions.ownerId ? 1 : 0;
            
            try {
                db.db.prepare(`
                    INSERT INTO users (oderId, username, avatarUrl, isAdmin, createdAt)
                    VALUES (?, ?, ?, ?, ?)
                `).run(
                    discordUser.id,
                    discordUser.username,
                    discordUser.avatar ? `https://cdn.discordapp.com/avatars/${discordUser.id}/${discordUser.avatar}.png` : null,
                    isAdmin,
                    new Date().toISOString()
                );
                
                user = db.db.prepare('SELECT * FROM users WHERE oderId = ?').get(discordUser.id);
                console.log('✅ تم إنشاء المستخدم');
            } catch (e) {
                console.log('❌ خطأ في إنشاء المستخدم:', e.message);
            }
        }

        if (user) {
            req.session.user = {
                id: user.id,
                oderId: user.oderId,
                username: user.username,
                avatar: user.avatarUrl,
                isAdmin: user.isAdmin === 1
            };
            
            req.session.save((err) => {
                if (err) console.log('خطأ في حفظ الجلسة:', err);
                console.log('✅ تم حفظ الجلسة');
                res.redirect('/');
            });
        } else {
            console.log('❌ المستخدم فارغ');
            res.redirect('/login');
        }

    } catch (error) {
        console.error('❌ خطأ OAuth:', error.response?.data || error.message);
        res.redirect('/login');
    }
});

// ==================== تسجيل الخروج ====================
app.get('/logout', (req, res) => {
    req.session.destroy();
    res.redirect('/login');
});

// ==================== الصفحة الرئيسية ====================
app.get('/', requireLogin, (req, res) => {
    const user = req.session.user;
    let stats = { activeLicenses: 0, expiredLicenses: 0, totalEncryptions: 0, luaCount: 0, jsCount: 0 };
    let licenses = [];
    
    try {
        if (user.isAdmin) {
            stats = db.getStatistics();
            licenses = db.db.prepare('SELECT * FROM licenses ORDER BY createdAt DESC').all();
        } else {
            const userLicenses = db.db.prepare('SELECT * FROM licenses WHERE oderId = ? ORDER BY createdAt DESC').all(user.oderId);
            stats = {
                activeLicenses: userLicenses.filter(l => l.isActive).length,
                expiredLicenses: userLicenses.filter(l => l.expiresAt && new Date(l.expiresAt) < new Date()).length,
                totalEncryptions: 0,
                luaCount: 0,
                jsCount: 0
            };
            licenses = userLicenses;
        }
    } catch (e) {
        console.log('خطأ في تحميل البيانات:', e.message);
    }
    
    res.render('dashboard', { page: 'home', stats, licenses, user, config });
});

// ==================== صفحة التراخيص ====================
app.get('/licenses', requireLogin, (req, res) => {
    const user = req.session.user;
    let licenses = [];
    
    try {
        if (user.isAdmin) {
            licenses = db.db.prepare('SELECT * FROM licenses ORDER BY createdAt DESC').all();
        } else {
            licenses = db.db.prepare('SELECT * FROM licenses WHERE oderId = ? ORDER BY createdAt DESC').all(user.oderId);
        }
    } catch (e) {}
    
    res.render('dashboard', { page: 'licenses', licenses, user, config });
});

// ==================== صفحة إنشاء ترخيص جديد ====================
app.get('/licenses/new', requireLogin, (req, res) => {
    res.render('dashboard', { page: 'new-license', user: req.session.user, config });
});

// ==================== صفحة التشفيرات ====================
app.get('/encryptions', requireLogin, (req, res) => {
    if (!req.session.user.isAdmin) return res.redirect('/');
    
    let encryptions = [];
    try {
        encryptions = db.db.prepare('SELECT * FROM encryptions ORDER BY createdAt DESC').all();
    } catch (e) {}
    
    res.render('dashboard', { page: 'encryptions', encryptions, user: req.session.user, config });
});

// ==================== صفحة المستخدمين ====================
app.get('/users', requireLogin, (req, res) => {
    if (!req.session.user.isAdmin) return res.redirect('/');
    
    let users = [];
    try {
        users = db.db.prepare('SELECT * FROM users ORDER BY createdAt DESC').all();
    } catch (e) {}
    
    res.render('dashboard', { page: 'users', users, user: req.session.user, config });
});

// ==================== API: التحقق من الترخيص ====================
app.get('/api/verify', (req, res) => {
    const { key, server } = req.query;
    
    if (!key) return res.json({ valid: false, error: 'No key' });

    try {
        const license = db.db.prepare('SELECT * FROM licenses WHERE key = ?').get(key);
        
        if (!license) return res.json({ valid: false, error: 'Not found' });
        if (!license.isActive) return res.json({ valid: false, error: 'Revoked' });
        if (license.expiresAt && new Date(license.expiresAt) < new Date()) {
            return res.json({ valid: false, error: 'Expired' });
        }
        if (server && license.serverId && server !== license.serverId) {
            return res.json({ valid: false, error: 'Server mismatch' });
        }

        res.json({ 
            valid: true, 
            clientName: license.clientName, 
            productName: license.productName, 
            serverId: license.serverId, 
            expiresAt: license.expiresAt 
        });
    } catch (e) {
        res.json({ valid: false, error: 'Error' });
    }
});

// ==================== API: إنشاء ترخيص ====================
app.post('/api/licenses', requireLogin, (req, res) => {
    const { clientName, productName, serverId, duration } = req.body;
    const user = req.session.user;
    
    if (!clientName || !productName || !serverId) {
        return res.json({ success: false, error: 'حقول ناقصة' });
    }

    try {
        const key = `${config.license.prefix}-${uuidv4().substring(0, 4).toUpperCase()}-${uuidv4().substring(0, 4).toUpperCase()}-${uuidv4().substring(0, 4).toUpperCase()}-${uuidv4().substring(0, 4).toUpperCase()}`;
        
        const expiresAt = parseInt(duration) === 0 ? null : 
            new Date(Date.now() + parseInt(duration) * 24 * 60 * 60 * 1000).toISOString();

        db.db.prepare(`
            INSERT INTO licenses (key, oderId, clientName, productName, serverId, duration, createdAt, expiresAt, isActive)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
        `).run(key, user.oderId, clientName, productName, serverId, parseInt(duration), new Date().toISOString(), expiresAt, 1);

        res.json({ success: true, key, expiresAt });
    } catch (e) {
        res.json({ success: false, error: e.message });
    }
});

// ==================== API: حذف ترخيص ====================
app.delete('/api/licenses/:key', requireLogin, (req, res) => {
    const { key } = req.params;
    const user = req.session.user;
    
    try {
        if (user.isAdmin) {
            db.db.prepare('UPDATE licenses SET isActive = 0 WHERE key = ?').run(key);
        } else {
            db.db.prepare('UPDATE licenses SET isActive = 0 WHERE key = ? AND oderId = ?').run(key, user.oderId);
        }
        res.json({ success: true });
    } catch (e) {
        res.json({ success: false, error: e.message });
    }
});

// ==================== API: تمديد ترخيص ====================
app.patch('/api/licenses/:key/extend', requireLogin, (req, res) => {
    const { key } = req.params;
    const { days } = req.body;
    const user = req.session.user;
    
    try {
        let license;
        if (user.isAdmin) {
            license = db.db.prepare('SELECT * FROM licenses WHERE key = ?').get(key);
        } else {
            license = db.db.prepare('SELECT * FROM licenses WHERE key = ? AND oderId = ?').get(key, user.oderId);
        }
        
        if (!license) return res.json({ success: false, error: 'Not found' });

        const currentExpiry = license.expiresAt ? new Date(license.expiresAt) : new Date();
        const newExpiry = new Date(currentExpiry.getTime() + parseInt(days) * 24 * 60 * 60 * 1000);

        db.db.prepare('UPDATE licenses SET expiresAt = ? WHERE key = ?').run(newExpiry.toISOString(), key);
        
        res.json({ success: true, newExpiry: newExpiry.toISOString() });
    } catch (e) {
        res.json({ success: false, error: e.message });
    }
});

// ==================== صفحة 404 ====================
app.use((req, res) => {
    res.status(404).send(`
        <!DOCTYPE html>
        <html lang="ar" dir="rtl">
        <head>
            <meta charset="UTF-8">
            <title>404 - الصفحة غير موجودة</title>
            <style>
                * { margin: 0; padding: 0; box-sizing: border-box; }
                body { 
                    font-family: 'Segoe UI', Tahoma, sans-serif;
                    min-height: 100vh;
                    display: flex;
                    align-items: center;
                    justify-content: center;
                    background: linear-gradient(135deg, #1a1a2e 0%, #16213e 100%);
                    color: white;
                }
                .container { text-align: center; }
                h1 { font-size: 150px; color: #5865F2; text-shadow: 0 0 50px rgba(88,101,242,0.5); }
                p { font-size: 24px; margin: 20px 0; opacity: 0.8; }
                a { 
                    display: inline-block;
                    margin-top: 30px;
                    padding: 15px 40px;
                    background: #5865F2;
                    color: white;
                    text-decoration: none;
                    border-radius: 10px;
                    font-size: 18px;
                    transition: transform 0.3s, box-shadow 0.3s;
                }
                a:hover { 
                    transform: translateY(-3px);
                    box-shadow: 0 10px 30px rgba(88,101,242,0.4);
                }
            </style>
        </head>
        <body>
            <div class="container">
                <h1>404</h1>
                <p>عذراً، الصفحة التي تبحث عنها غير موجودة</p>
                <a href="/">العودة للرئيسية</a>
            </div>
        </body>
        </html>
    `);
});

// ==================== تشغيل السيرفر ====================
const PORT = process.env.PORT || config.dashboard.port || 3000;
const HOST = '0.0.0.0';

app.listen(PORT, HOST, () => {
    console.log('');
    console.log('╔══════════════════════════════════════════════════════════╗');
    console.log('║              🌐 تم تشغيل لوحة التحكم                      ║');
    console.log('╠══════════════════════════════════════════════════════════╣');
    console.log(`║   🚀 البورت: ${String(PORT).padEnd(43)}║`);
    console.log(`║   🔗 الرابط: ${config.dashboard.url.padEnd(43)}║`);
    console.log('║   📊 الحالة: يعمل ✅                                      ║');
    console.log('╚══════════════════════════════════════════════════════════╝');
    console.log('');
});

module.exports = app;