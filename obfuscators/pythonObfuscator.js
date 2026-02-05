const config = require('../config');

module.exports = {
    async obfuscate(code) {
        let obfuscated = code;

        obfuscated = this.addAntiDebug(obfuscated);
        obfuscated = this.compressAndEncode(obfuscated);

        return obfuscated;
    },

    addAntiDebug(code) {
        const antiDebug = `
import sys
import os

def _anti_debug():
    try:
        if sys.gettrace() is not None:
            sys.exit(1)
    except:
        pass

_anti_debug()

`;
        return antiDebug + code;
    },

    compressAndEncode(code) {
        const encoded = Buffer.from(code).toString('base64');
        
        return `
# Protected by Encryption Bot
import base64
exec(base64.b64decode("${encoded}").decode())
`;
    }
};