const JavaScriptObfuscator = require('javascript-obfuscator');
const config = require('../config');

module.exports = {
    async obfuscate(code) {
        // إضافة طبقات حماية إضافية
        const protectedCode = this.addProtectionLayers(code);
        
        // التشفير الأساسي
        const obfuscationResult = JavaScriptObfuscator.obfuscate(
            protectedCode,
            config.encryption.javascript
        );

        return obfuscationResult.getObfuscatedCode();
    },

    addProtectionLayers(code) {
        // Anti-Debug Layer
        const antiDebug = `
(function() {
    const _0x = setInterval(function() {
        const _0xa = new Date();
        debugger;
        if (new Date() - _0xa > 100) {
            clearInterval(_0x);
            while(1) {}
        }
    }, 1000);
    
    // Console protection
    const _c = console;
    Object.defineProperty(window, 'console', {
        get: function() {
            throw new Error('Console access denied');
        },
        set: function() {
            throw new Error('Console modification denied');
        }
    });
})();
`;

        // Self-Defending Layer
        const selfDefend = `
(function() {
    const _self = arguments.callee.toString();
    setInterval(function() {
        if (arguments.callee.toString() !== _self) {
            while(1) {}
        }
    }, 500);
})();
`;

        // Domain Lock (optional - يمكن تفعيله)
        const domainLock = `
(function() {
    // Add domain lock here if needed
})();
`;

        return antiDebug + selfDefend + code;
    }
};